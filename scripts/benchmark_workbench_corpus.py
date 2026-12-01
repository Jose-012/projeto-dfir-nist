#!/usr/bin/env python3
"""Generate and exercise a sanitized Workbench stress corpus in scratch only."""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import platform
import signal
import statistics
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
EVENTS = 20_000
MIB = 1024 * 1024
MARKDOWN_LIMIT = MIB
TOTAL_MARKDOWN_LIMIT = 5 * MIB
MARKDOWN_TARGET = MIB - 1024
DOCUMENT_IDS = ("E1", "E2", "E3", "E4", "E5")
BASE_TIME = datetime(2026, 1, 1, tzinfo=timezone.utc)


class Blocked(RuntimeError):
    pass


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(MIB), b""):
            digest.update(chunk)
    return digest.hexdigest()


def timeline_event(line_index: int) -> dict:
    logical = (line_index * 7919) % EVENTS
    if logical < 10_000:
        timestamp = BASE_TIME + timedelta(seconds=logical % 60)
        distribution = "burst-60s"
    elif logical < 18_000:
        timestamp = BASE_TIME + timedelta(days=1, seconds=(logical - 10_000) * 3600)
        distribution = "hourly-8000"
    else:
        timestamp = BASE_TIME + timedelta(days=400, seconds=(logical - 18_000) * 3 * 86400)
        distribution = "sparse-2000"
    markers = (
        "<script>alert('inerte')</script> **markup** [exemplo](https://example.invalid) "
        "acentos çãõ, 中文, 😀"
        if logical % 97 == 0 else f"mensagem sintética {logical}"
    )
    return {
        "timestamp": timestamp.isoformat().replace("+00:00", "Z"),
        "data": {"Event": {
            "System": {
                "EventID": (4624, 4625, 4688, 7045)[logical % 4],
                "Provider": {"#attributes": {"Name": "Lume-Synthetic-Benchmark"}},
                "Channel": "Security",
                "Computer": f"SYNTHETIC-HOST-{logical % 8:02d}",
            },
            "EventData": {
                "TargetUserName": f"user-{logical % 64:02d}",
                "Message": f"{distribution}: {markers}",
            },
        }},
    }


def timeline_lines():
    for index in range(EVENTS):
        yield json.dumps(timeline_event(index), ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n"


def timeline_stats(lines=None) -> dict:
    if lines is None:
        lines = timeline_lines()
    hosts, users, event_ids, timestamps, distributions = Counter(), Counter(), Counter(), Counter(), Counter()
    previous = None
    inversions = 0
    count = 0
    markup = False
    unicode_text = False
    for line in lines:
        event = json.loads(line)
        data = event["data"]["Event"]
        system = data["System"]
        hosts[system["Computer"]] += 1
        users[data["EventData"]["TargetUserName"]] += 1
        event_ids[str(system["EventID"])] += 1
        stamp = event["timestamp"]
        timestamps[stamp] += 1
        distributions[data["EventData"]["Message"].split(":", 1)[0]] += 1
        if previous is not None and stamp < previous:
            inversions += 1
        previous = stamp
        markup |= "<script>" in line and "**markup**" in line
        unicode_text |= "中文" in line and "😀" in line and "çãõ" in line
        count += 1
    return {
        "events": count,
        "hosts": dict(sorted(hosts.items())),
        "users": len(users),
        "event_ids": dict(sorted(event_ids.items())),
        "distinct_timestamps": len(timestamps),
        "max_events_in_one_second": max(timestamps.values()),
        "distributions": dict(sorted(distributions.items())),
        "input_timestamp_inversions": inversions,
        "inert_markup_present": markup,
        "unicode_present": unicode_text,
    }


def markdown_document(document_id: str, target_bytes: int = MARKDOWN_TARGET) -> str:
    prefix = f"# {document_id} sintético\n\n{chr(96) * 3}text\n"
    suffix = f"\n{chr(96) * 3}\n"
    unit = "Unicode çãõ 中文 😀; <script>alert('inerte')</script>; **markup**; [link](https://example.invalid)\n"
    body_budget = target_bytes - len(prefix.encode()) - len(suffix.encode())
    if body_budget < 0:
        raise ValueError("target too small")
    repeated = (unit * (body_budget // len(unit.encode()) + 2)).encode()
    cut = body_budget
    while cut > 0 and repeated[cut:cut + 1] and (repeated[cut] & 0xC0) == 0x80:
        cut -= 1
    body = repeated[:cut].decode("utf-8", errors="strict")
    body += "x" * (body_budget - len(body.encode()))
    text = prefix + body + suffix
    if len(text.encode()) != target_bytes:
        raise AssertionError("Markdown target size was not reached")
    return text


def validate_markdown_documents(documents: dict[str, str], individual_limit=MARKDOWN_LIMIT, total_limit=TOTAL_MARKDOWN_LIMIT) -> dict:
    sizes = {key: len(value.encode("utf-8")) for key, value in documents.items()}
    if any(size > individual_limit for size in sizes.values()):
        raise ValueError("individual Markdown limit exceeded")
    if sum(sizes.values()) > total_limit:
        raise ValueError("total Markdown limit exceeded")
    if set(sizes) != set(DOCUMENT_IDS):
        raise ValueError("exactly E1..E5 are required")
    return {"individual_bytes": sizes, "total_bytes": sum(sizes.values())}


def generate_corpus(run_root: Path) -> dict:
    inputs = run_root / "inputs"
    markdown_dir = inputs / "markdown"
    markdown_dir.mkdir(parents=True)
    timeline_path = inputs / "timeline-20000.jsonl"
    with timeline_path.open("x", encoding="utf-8", newline="\n") as stream:
        stream.writelines(timeline_lines())
    documents = {document_id: markdown_document(document_id) for document_id in DOCUMENT_IDS}
    markdown_validation = validate_markdown_documents(documents)
    markdown_hashes = {}
    for document_id, text in documents.items():
        path = markdown_dir / f"{document_id}.md"
        path.write_text(text, encoding="utf-8", newline="\n")
        markdown_hashes[document_id] = sha256_file(path)
    return {
        "timeline_path": timeline_path,
        "timeline_sha256": sha256_file(timeline_path),
        "timeline": timeline_stats(),
        "markdown": {**markdown_validation, "sha256": markdown_hashes},
    }


def environment(data_root: Path, engine: Path) -> dict[str, str]:
    env = os.environ.copy()
    for key in list(env):
        if key.startswith("DFIR_"):
            env.pop(key)
    env.update({"DFIR_DATA_ROOT": str(data_root), "DFIR_ENGINE_PATH": str(engine),
                "DFIR_ENGINE_SANDBOX": "required", "DFIR_ENGINE_MAX_CONCURRENT_JOBS": "1"})
    return env


def run_process(arguments: list[str], env: dict[str, str], timeout: float, operation: str) -> bytes:
    process = subprocess.Popen(arguments, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, env=env, cwd=ROOT, start_new_session=True)
    try:
        stdout, stderr = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired as error:
        os.killpg(process.pid, signal.SIGKILL)
        process.communicate()
        raise Blocked(f"{operation}: timeout after {timeout:g}s") from error
    if len(stdout) > 16 * MIB or len(stderr) > 64 * 1024:
        raise Blocked(f"{operation}: output limit exceeded")
    if process.returncode:
        diagnostic = stderr.decode("utf-8", errors="replace")[-2000:].replace("\x00", "")
        raise Blocked(f"{operation}: exit {process.returncode}: {diagnostic}")
    return stdout


def run_json(arguments, env, timeout, operation) -> dict:
    try:
        value = json.loads(run_process(arguments, env, timeout, operation))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise Blocked(f"{operation}: invalid JSON") from error
    if not isinstance(value, dict):
        raise Blocked(f"{operation}: expected JSON object")
    return value


def summarize(samples: list[float]) -> dict:
    return {"samples_seconds": samples, "median_seconds": statistics.median(samples),
            "observed_interval_seconds": [min(samples), max(samples)],
            "median_throughput_queries_per_second": 1 / statistics.median(samples)}


def query(app, engine, data_root, job_id, filter_text, expected, timeout) -> float:
    started = time.perf_counter_ns()
    page = run_json([str(app), "results", job_id, "--limit", "10", "--filter", filter_text],
                    environment(data_root, engine), timeout, "timeline query")
    if page.get("total") != expected or len(page.get("events", [])) != min(10, expected):
        raise Blocked(f"unexpected query total for {filter_text}")
    if page.get("job", {}).get("status") != "COMPLETED":
        raise Blocked("query job is not complete")
    return (time.perf_counter_ns() - started) / 1_000_000_000


def measure_runtime(app: Path, engine: Path, run_root: Path, corpus: dict, warmup: int, repetitions: int, timeout: float) -> dict:
    data_root = run_root / "data"
    data_root.mkdir()
    env = environment(data_root, engine)
    diagnostics = run_json([str(app), "diagnostics"], env, timeout, "diagnostics")
    started = time.perf_counter_ns()
    imported = run_json([str(app), "import", str(corpus["timeline_path"])], env, timeout, "import")
    import_seconds = time.perf_counter_ns() - started
    evidence_id = imported.get("id")
    if not isinstance(evidence_id, str):
        raise Blocked("import returned no id")
    started = time.perf_counter_ns()
    analyzed = run_json([str(app), "analyze", evidence_id, "--kind", "JSONL_TIMELINE"], env, timeout, "analysis")
    analysis_seconds = time.perf_counter_ns() - started
    job_id = analyzed.get("job_id")
    if analyzed.get("status") != "COMPLETED" or analyzed.get("item_count") != EVENTS or not isinstance(job_id, str):
        raise Blocked("analysis postcondition failed")
    output_reference = analyzed.get("output_reference")
    output_path = (data_root / output_reference).resolve()
    if data_root.resolve() not in output_path.parents:
        raise Blocked("output reference escaped data root")
    with output_path.open(encoding="utf-8") as stream:
        envelope = json.loads(stream.readline(MIB))
    filters = (("event:4625", 5000), ("host:SYNTHETIC-HOST-03", 2500))
    for _ in range(warmup):
        for filter_text, expected in filters:
            query(app, engine, data_root, job_id, filter_text, expected, timeout)
    timings = {filter_text: [] for filter_text, _ in filters}
    for _ in range(repetitions):
        for filter_text, expected in filters:
            timings[filter_text].append(query(app, engine, data_root, job_id, filter_text, expected, timeout))
    return {
        "status": "MEASURED",
        "app": diagnostics.get("app"),
        "engine_protocol_version": envelope.get("protocol_version"),
        "engine_schema_version": envelope.get("schema_version"),
        "import_seconds": import_seconds / 1_000_000_000,
        "analysis_seconds": analysis_seconds / 1_000_000_000,
        "warmup_per_filter": warmup,
        "repetitions_per_filter": repetitions,
        "queries": {name: {**summarize(samples), "expected_total": dict(filters)[name]} for name, samples in timings.items()},
        "markdown_runtime": {"status": "PENDING", "reason": "existing headless binaries do not accept arbitrary synthetic Markdown for the Workbench parser"},
    }


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, default=ROOT / "target/debug/dfir-app")
    parser.add_argument("--engine", type=Path, default=ROOT / "target/debug/dfir-engine")
    parser.add_argument("--warmup", type=int, default=1)
    parser.add_argument("--repetitions", type=int, default=5)
    parser.add_argument("--timeout", type=float, default=240.0)
    parser.add_argument("--generate-only", action="store_true")
    return parser.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)
    scratch = Path(os.environ.get("JCODE_SCRATCH_DIR", str(Path.home() / ".jcode" / "scratch")))
    benchmark_root = (scratch / "lume-response" / "workbench-corpus-benchmark").resolve()
    report = {"schema_version": 1, "status": "BLOCKED", "head": None,
              "started_at": datetime.now(timezone.utc).isoformat(), "python": sys.version,
              "platform": platform.platform(), "benchmark_root": str(benchmark_root)}
    run_root = None
    try:
        if args.warmup < 0 or args.repetitions < 1 or args.timeout <= 0:
            raise Blocked("invalid warmup/repetitions/timeout")
        report["head"] = run_process(["git", "rev-parse", "HEAD"], os.environ.copy(), 10, "git HEAD").decode().strip()
        report["script_sha256"] = sha256_file(Path(__file__).resolve())
        benchmark_root.mkdir(parents=True, exist_ok=True)
        run_root = Path(tempfile.mkdtemp(prefix="run-", dir=benchmark_root))
        report["run_root"] = str(run_root)
        corpus = generate_corpus(run_root)
        report["corpus"] = {key: (str(value) if isinstance(value, Path) else value) for key, value in corpus.items()}
        app, engine = args.app.resolve(), args.engine.resolve()
        binaries = {}
        for name, path in (("app", app), ("engine", engine)):
            if path.is_file() and os.access(path, os.X_OK):
                binaries[name] = {"path": str(path), "sha256": sha256_file(path)}
        report["binaries"] = binaries
        if args.generate_only or len(binaries) != 2:
            report["status"] = "GENERATED_RUNTIME_PENDING"
            report["pending"] = "generate-only requested" if args.generate_only else "app/engine executable missing; no build attempted"
        else:
            report["runtime"] = measure_runtime(app, engine, run_root, corpus, args.warmup, args.repetitions, args.timeout)
            report["status"] = "MEASURED_MARKDOWN_PENDING"
        if run_process(["git", "rev-parse", "HEAD"], os.environ.copy(), 10, "HEAD recheck").decode().strip() != report["head"]:
            raise Blocked("HEAD changed during benchmark")
    except Exception as error:
        report["status"] = "BLOCKED"
        report["error"] = f"{type(error).__name__}: {error}"[-4000:]
    report["finished_at"] = datetime.now(timezone.utc).isoformat()
    if run_root:
        output = run_root / "results.json"
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"results={output}")
    print(f"status={report['status']}")
    if report["status"] == "BLOCKED":
        print(report.get("error"), file=sys.stderr)
        return 1
    if "runtime" in report:
        print(f"import_seconds={report['runtime']['import_seconds']:.6f}")
        print(f"analysis_seconds={report['runtime']['analysis_seconds']:.6f}")
        for name, summary in report["runtime"]["queries"].items():
            print(f"{name}: median={summary['median_seconds']:.6f}s interval={summary['observed_interval_seconds']} throughput={summary['median_throughput_queries_per_second']:.3f}/s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
