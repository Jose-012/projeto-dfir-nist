#!/usr/bin/env python3
"""Sanitized single-process utility measurements for public Lume fixtures.

No event values, matched text, error messages, or source paths are written to the
report. This is engineering QA, not a production invocation or a statistical
benchmark. Each timing is one fresh engine process with sandbox explicitly off,
matching the public direct-engine fixture harness rather than supervised app I/O.
"""

import argparse
import collections
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time

MAX_SAFE_INTEGER = (1 << 53) - 1


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def semantic_timeline_digest(items):
    semantic = []
    for item in items:
        value = dict(item)
        for identity_field in ("evidence_id", "event_record_id", "raw_reference", "source_type"):
            value.pop(identity_field, None)
        semantic.append(value)
    encoded = json.dumps(
        semantic, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    return sha256_bytes(encoded)


class Engine:
    def __init__(self, binary, input_root, timeout):
        self.binary = str(binary.resolve())
        self.input_root = str(input_root.resolve())
        self.timeout = timeout
        self.serial = 0

    def run(self, dataset, representation, reference, analysis_kind):
        self.serial += 1
        path = Path(self.input_root) / reference
        request = {
            "protocol_version": "1",
            "schema_version": "5",
            "message_type": "REQUEST",
            "request_id": f"utility-{self.serial}",
            "job_id": "public-utility",
            "input_reference": reference,
            "output_reference": None,
            "max_output_bytes": MAX_SAFE_INTEGER,
            "max_items": MAX_SAFE_INTEGER,
            "analysis_kind": analysis_kind,
        }
        env = dict(os.environ)
        env["DFIR_ENGINE_INPUT_ROOT"] = self.input_root
        env["DFIR_ENGINE_SANDBOX"] = "off"
        env.pop("DFIR_ENGINE_INPUT_FILE", None)
        started = time.perf_counter()
        try:
            completed = subprocess.run(
                [self.binary],
                input=json.dumps(request, separators=(",", ":")).encode() + b"\n",
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                env=env,
                timeout=self.timeout,
                check=False,
            )
            timed_out = False
        except subprocess.TimeoutExpired as error:
            completed = error
            timed_out = True
        elapsed_ms = round((time.perf_counter() - started) * 1000, 3)
        stdout = completed.stdout or b""
        stderr = completed.stderr or b""
        items = []
        error_codes = collections.Counter()
        statuses = collections.Counter()
        malformed_lines = 0
        for raw_line in stdout.splitlines():
            try:
                message = json.loads(raw_line)
            except (UnicodeDecodeError, json.JSONDecodeError):
                malformed_lines += 1
                continue
            message_type = message.get("message_type")
            if message_type == "RESULT":
                statuses[str(message.get("status"))] += 1
                if isinstance(message.get("items"), list):
                    items.extend(message["items"])
            elif message_type == "ERROR":
                error_codes[str(message.get("code"))] += 1
        yara_items = [item for item in items if item.get("kind") == "YARA_MATCH"]
        detection_items = [
            item for item in items if item.get("kind") == "DETECTION_CANDIDATE"
        ]
        timeline_items = [
            item
            for item in items
            if item.get("kind") in (None, "NORMALIZED_EVENT")
            and "timestamp" in item
            and "data" in item
        ]
        pattern_counts = [
            count
            for item in yara_items
            for count in item.get("pattern_match_counts", [])
            if isinstance(count, dict)
        ]
        summary = {
            "dataset": dataset,
            "representation": representation,
            "analysis_kind": analysis_kind,
            "size_bytes": path.stat().st_size,
            "sha256": sha256_file(path),
            "elapsed_ms": elapsed_ms,
            "timed_out": timed_out,
            "process_exit": None if timed_out else completed.returncode,
            "stderr_bytes": len(stderr),
            "protocol_error_codes": dict(sorted(error_codes.items())),
            "result_statuses": dict(sorted(statuses.items())),
            "malformed_output_lines": malformed_lines,
            "item_count": len(items),
            "timeline_event_count": len(timeline_items),
            "timeline_semantic_sha256": semantic_timeline_digest(timeline_items),
            "semantic_comparison": "all item fields except evidence identity, record identity and intentional source_type",
            "source_types": sorted(
                {str(item.get("source_type")) for item in timeline_items}
            ),
            "detection_candidate_count": len(detection_items),
            "detection_rule_counts": dict(
                sorted(collections.Counter(item.get("rule_id") for item in detection_items).items())
            ),
            "yara_matching_rule_count": len(yara_items),
            "yara_rule_counts": dict(
                sorted(collections.Counter(item.get("rule_id") for item in yara_items).items())
            ),
            "yara_total_pattern_matches": sum(
                int(count.get("total_matches", 0)) for count in pattern_counts
            ),
            "yara_reported_pattern_matches": sum(
                int(count.get("reported_matches", 0)) for count in pattern_counts
            ),
            "yara_truncated_rule_count": sum(
                bool(item.get("matches_truncated")) for item in yara_items
            ),
            "ruleset_versions": sorted(
                {str(item.get("ruleset_version")) for item in yara_items}
            ),
            "ruleset_min_engine_versions": sorted(
                {str(item.get("ruleset_min_engine_version")) for item in yara_items}
            ),
            "engine_versions": sorted(
                {str(item.get("engine_version")) for item in yara_items}
            ),
        }
        return summary, timeline_items


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--datasets", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--timeout", type=float, default=180)
    args = parser.parse_args()
    engine = Engine(args.engine, args.datasets, args.timeout)
    report = {
        "method": "single fresh engine process per measurement; sandbox off; public QA only",
        "engine_binary_sha256": sha256_file(args.engine),
        "datasets": {},
        "runs": [],
        "roundtrip_checks": [],
    }
    failed = False
    for dataset in ("credential", "lateral"):
        evtx = f"{dataset}.evtx"
        report["datasets"][dataset] = {
            "sha256": sha256_file(args.datasets / evtx),
            "size_bytes": (args.datasets / evtx).stat().st_size,
        }
        original_timeline, original_items = engine.run(
            dataset, "original_evtx", evtx, "EVTX_TIMELINE"
        )
        report["runs"].append(original_timeline)
        jsonl_path = args.datasets / f"{dataset}.jsonl"
        text_path = args.datasets / f"{dataset}.txt"
        with jsonl_path.open("w", encoding="utf-8", newline="\n") as jsonl, text_path.open(
            "w", encoding="utf-8", newline="\n"
        ) as text:
            for item in original_items:
                envelope = {"timestamp": item["timestamp"], "data": item["data"]}
                jsonl.write(json.dumps(envelope, ensure_ascii=False, separators=(",", ":")) + "\n")
                text.write(
                    f"{item.get('event_record_id')}\t{item.get('timestamp')}\t"
                    + json.dumps(item.get("data"), ensure_ascii=False, separators=(",", ":"))
                    + "\n"
                )
        for reference, representation, kinds in (
            (evtx, "original_evtx", ("EVTX_DETECTION", "YARA_SCAN")),
            (jsonl_path.name, "derived_normalized_jsonl", ("JSONL_TIMELINE", "YARA_SCAN")),
            (text_path.name, "derived_plain_text", ("YARA_SCAN",)),
        ):
            for kind in kinds:
                summary, items = engine.run(dataset, representation, reference, kind)
                report["runs"].append(summary)
                if kind == "JSONL_TIMELINE":
                    report["roundtrip_checks"].append(
                        {
                            "dataset": dataset,
                            "original_event_count": original_timeline["timeline_event_count"],
                            "roundtrip_event_count": summary["timeline_event_count"],
                            "original_semantic_sha256": original_timeline[
                                "timeline_semantic_sha256"
                            ],
                            "roundtrip_semantic_sha256": summary["timeline_semantic_sha256"],
                            "equal": original_timeline["timeline_semantic_sha256"]
                            == summary["timeline_semantic_sha256"],
                        }
                    )
    for run in report["runs"]:
        if (
            run["timed_out"]
            or run["process_exit"] != 0
            or run["protocol_error_codes"]
            or run["malformed_output_lines"]
            or run["result_statuses"].get("COMPLETED") != 1
        ):
            failed = True
    if not all(check["equal"] for check in report["roundtrip_checks"]):
        failed = True
    args.output.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output), "runs": len(report["runs"]), "failed": failed}))
    raise SystemExit(1 if failed else 0)


if __name__ == "__main__":
    main()
