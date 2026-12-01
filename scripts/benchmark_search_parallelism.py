#!/usr/bin/env python3
"""Measure sequential vs parallel timeline searches on isolated synthetic replicas.

Descriptive Engineering/QA tooling only. The command never builds, installs, or
changes production code. A failed postcondition blocks the measurement instead
of producing a partial performance claim.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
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
MAX_EVENTS = 20_000
MAX_STDOUT_BYTES = 16 * 1024 * 1024
MAX_STDERR_BYTES = 64 * 1024


class BenchmarkBlocked(RuntimeError):
    pass


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    position = (len(ordered) - 1) * fraction
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    weight = position - lower
    return ordered[lower] * (1 - weight) + ordered[upper] * weight


def summarize_seconds(samples: list[float], query_count: int) -> dict:
    if not samples:
        raise BenchmarkBlocked("no measured rounds")
    median = statistics.median(samples)
    return {
        "rounds": len(samples),
        "wall_seconds_samples": samples,
        "median_wall_seconds": median,
        "observed_interval_seconds": [min(samples), max(samples)],
        "iqr_seconds": percentile(samples, 0.75) - percentile(samples, 0.25),
        "median_throughput_queries_per_second": query_count / median,
        "throughput_samples_queries_per_second": [query_count / value for value in samples],
    }


def corpus_line(index: int) -> str:
    second, microsecond = divmod(index, 1_000_000)
    timestamp = f"2026-01-01T00:00:{second:02d}.{microsecond:06d}Z"
    event = {
        "timestamp": timestamp,
        "data": {
            "message": f"synthetic timeline benchmark record {index}",
            "event_id": 4624 if index % 2 else 4625,
            "user": f"benchmark-user-{index % 32}",
            "host": "SYNTHETIC-HOST",
            "record": index,
        },
    }
    return json.dumps(event, separators=(",", ":"), sort_keys=True) + "\n"


def write_corpus(path: Path, events: int) -> str:
    digest = hashlib.sha256()
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        for index in range(events):
            line = corpus_line(index)
            stream.write(line)
            digest.update(line.encode("utf-8"))
    return digest.hexdigest()


def environment(data_root: Path, engine: Path) -> dict[str, str]:
    env = os.environ.copy()
    for key in list(env):
        if key.startswith("DFIR_"):
            env.pop(key)
    env.update({
        "DFIR_DATA_ROOT": str(data_root),
        "DFIR_ENGINE_PATH": str(engine),
        "DFIR_ENGINE_SANDBOX": "required",
        "DFIR_ENGINE_MAX_CONCURRENT_JOBS": "1",
    })
    return env


def run_process(arguments: list[str], env: dict[str, str], timeout: float, operation: str) -> bytes:
    process = subprocess.Popen(
        arguments,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
        cwd=ROOT,
        start_new_session=True,
    )
    try:
        stdout, stderr = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired as error:
        os.killpg(process.pid, signal.SIGKILL)
        process.communicate()
        raise BenchmarkBlocked(f"{operation}: timeout after {timeout:g}s") from error
    if len(stdout) > MAX_STDOUT_BYTES or len(stderr) > MAX_STDERR_BYTES:
        raise BenchmarkBlocked(f"{operation}: output safety limit exceeded")
    if process.returncode != 0:
        diagnostic = stderr.decode("utf-8", errors="replace")[-2000:].replace("\x00", "")
        raise BenchmarkBlocked(f"{operation}: exit {process.returncode}: {diagnostic}")
    return stdout


def run_json(arguments: list[str], env: dict[str, str], timeout: float, operation: str) -> dict:
    stdout = run_process(arguments, env, timeout, operation)
    try:
        value = json.loads(stdout)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise BenchmarkBlocked(f"{operation}: invalid JSON stdout") from error
    if not isinstance(value, dict):
        raise BenchmarkBlocked(f"{operation}: JSON stdout is not an object")
    return value


def query(app: Path, engine: Path, replica: dict, record: int, timeout: float) -> float:
    expected = f"record:{record}"
    started = time.perf_counter_ns()
    page = run_json(
        [str(app), "results", replica["job_id"], "--limit", "10", "--filter", f"ref:{expected}"],
        environment(replica["data_root"], engine),
        timeout,
        "timeline query",
    )
    events = page.get("events")
    if page.get("total") != 1 or not isinstance(events, list) or len(events) != 1:
        raise BenchmarkBlocked("timeline query returned an unexpected total/page size")
    if events[0].get("raw_reference") != expected or page.get("job", {}).get("status") != "COMPLETED":
        raise BenchmarkBlocked("timeline query returned the wrong record or job state")
    return (time.perf_counter_ns() - started) / 1_000_000_000


def run_batch(app: Path, engine: Path, replicas: list[dict], records: list[int], mode: str, timeout: float) -> tuple[float, list[float]]:
    started = time.perf_counter_ns()
    if mode == "sequential":
        latencies = [query(app, engine, replica, record, timeout) for replica, record in zip(replicas, records)]
    elif mode == "parallel":
        with ThreadPoolExecutor(max_workers=len(replicas)) as pool:
            futures = [pool.submit(query, app, engine, replica, record, timeout) for replica, record in zip(replicas, records)]
            latencies = [future.result() for future in futures]
    else:
        raise ValueError(mode)
    wall = (time.perf_counter_ns() - started) / 1_000_000_000
    return wall, latencies


def prepare_replica(app: Path, engine: Path, run_root: Path, index: int, events: int, timeout: float) -> dict:
    prefix = f"replica-{index:02d}"
    input_path = run_root / "inputs" / f"{prefix}.jsonl"
    data_root = run_root / prefix / "data"
    data_root.mkdir(parents=True, exist_ok=True)
    corpus_sha256 = write_corpus(input_path, events)
    env = environment(data_root, engine)
    imported = run_json([str(app), "import", str(input_path)], env, timeout, f"{prefix} import")
    evidence_id = imported.get("id")
    if not isinstance(evidence_id, str) or not evidence_id:
        raise BenchmarkBlocked(f"{prefix} import returned no evidence id")
    analyzed = run_json(
        [str(app), "analyze", evidence_id, "--kind", "JSONL_TIMELINE"],
        env,
        timeout,
        f"{prefix} analysis",
    )
    job_id = analyzed.get("job_id")
    if analyzed.get("status") != "COMPLETED" or analyzed.get("item_count") != events or not isinstance(job_id, str):
        raise BenchmarkBlocked(f"{prefix} analysis postcondition failed")
    reference = analyzed.get("output_reference")
    if not isinstance(reference, str):
        raise BenchmarkBlocked(f"{prefix} analysis returned no output reference")
    output_path = (data_root / reference).resolve()
    if data_root.resolve() not in output_path.parents or output_path.name.startswith("."):
        raise BenchmarkBlocked(f"{prefix} output reference escaped its data root")
    with output_path.open("r", encoding="utf-8") as stream:
        first_line = stream.readline(1024 * 1024)
    engine_envelope = json.loads(first_line)
    return {
        "data_root": data_root,
        "evidence_id": evidence_id,
        "job_id": job_id,
        "corpus_sha256": corpus_sha256,
        "events": events,
        "engine_protocol_version": engine_envelope.get("protocol_version"),
        "engine_schema_version": engine_envelope.get("schema_version"),
    }


def public_replica(replica: dict) -> dict:
    return {key: (str(value) if isinstance(value, Path) else value) for key, value in replica.items() if key not in {"evidence_id", "job_id"}}


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", type=Path, default=ROOT / "target/debug/dfir-app")
    parser.add_argument("--engine", type=Path, default=ROOT / "target/debug/dfir-engine")
    parser.add_argument("--events", type=int, default=MAX_EVENTS)
    parser.add_argument("--replicas", type=int, default=2)
    parser.add_argument("--warmup", type=int, default=1)
    parser.add_argument("--repetitions", type=int, default=5)
    parser.add_argument("--setup-timeout", type=float, default=180.0)
    parser.add_argument("--query-timeout", type=float, default=30.0)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    scratch = Path(os.environ.get("JCODE_SCRATCH_DIR", str(Path.home() / ".jcode" / "scratch")))
    benchmark_root = (scratch / "lume-response" / "benchmark").resolve()
    report = {
        "schema_version": 1,
        "status": "BLOCKED",
        "started_at": datetime.now(timezone.utc).isoformat(),
        "head": None,
        "worktree_dirty": None,
        "configuration": vars(args).copy(),
        "benchmark_root": str(benchmark_root),
        "python": sys.version,
        "platform": platform.platform(),
    }
    run_root = None
    try:
        if not 1 <= args.events <= MAX_EVENTS:
            raise BenchmarkBlocked(f"events must be between 1 and {MAX_EVENTS}")
        if not 2 <= args.replicas <= 8 or args.warmup < 0 or args.repetitions < 1:
            raise BenchmarkBlocked("require replicas 2..8, warmup >= 0 and repetitions >= 1")
        if args.setup_timeout <= 0 or args.query_timeout <= 0:
            raise BenchmarkBlocked("timeouts must be positive")
        app = args.app.resolve()
        engine = args.engine.resolve()
        if not app.is_file() or not os.access(app, os.X_OK) or not engine.is_file() or not os.access(engine, os.X_OK):
            raise BenchmarkBlocked("app/engine binary missing or not executable")
        report["configuration"] = {key: str(value) if isinstance(value, Path) else value for key, value in vars(args).items()}
        report["head"] = run_process(["git", "rev-parse", "HEAD"], os.environ.copy(), 10, "git HEAD").decode().strip()
        report["worktree_dirty"] = bool(run_process(["git", "status", "--short"], os.environ.copy(), 10, "git status").strip())
        report["script_sha256"] = sha256_file(Path(__file__).resolve())
        report["binaries"] = {
            "app": {"path": str(app), "sha256": sha256_file(app)},
            "engine": {"path": str(engine), "sha256": sha256_file(engine), "version": "not exposed; identified by hash and emitted protocol"},
        }
        benchmark_root.mkdir(parents=True, exist_ok=True)
        run_root = Path(tempfile.mkdtemp(prefix="run-", dir=benchmark_root))
        (run_root / "inputs").mkdir()
        report["run_root"] = str(run_root)
        first_env = environment(run_root / "replica-00" / "data", engine)
        diagnostics = run_json([str(app), "diagnostics"], first_env, args.setup_timeout, "app diagnostics")
        report["app"] = diagnostics.get("app")
        replicas = [prepare_replica(app, engine, run_root, index, args.events, args.setup_timeout) for index in range(args.replicas)]
        if len({replica["corpus_sha256"] for replica in replicas}) != 1:
            raise BenchmarkBlocked("replica corpus hashes differ")
        report["replicas"] = [public_replica(replica) for replica in replicas]
        for mode in ("sequential", "parallel"):
            for _ in range(args.warmup):
                run_batch(app, engine, replicas, [1] * len(replicas), mode, args.query_timeout)
        measurements = {"sequential": [], "parallel": []}
        latencies = {"sequential": [], "parallel": []}
        for repetition in range(args.repetitions):
            records = [1 + ((repetition * len(replicas) + index) % args.events) for index in range(len(replicas))]
            modes = ("sequential", "parallel") if repetition % 2 == 0 else ("parallel", "sequential")
            for mode in modes:
                wall, query_latencies = run_batch(app, engine, replicas, records, mode, args.query_timeout)
                measurements[mode].append(wall)
                latencies[mode].extend(query_latencies)
        if run_process(["git", "rev-parse", "HEAD"], os.environ.copy(), 10, "git HEAD recheck").decode().strip() != report["head"]:
            raise BenchmarkBlocked("HEAD changed during measurement")
        for name, key in (("app", app), ("engine", engine)):
            if sha256_file(key) != report["binaries"][name]["sha256"]:
                raise BenchmarkBlocked(f"{name} binary changed during measurement")
        report["measurement"] = {
            "warmup_rounds_per_mode": args.warmup,
            "measured_repetitions_per_mode": args.repetitions,
            "queries_per_repetition_per_mode": len(replicas),
            "order": "alternating; identical record targets in both modes",
            "modes": {mode: summarize_seconds(samples, len(replicas)) for mode, samples in measurements.items()},
            "individual_query_latency_ms": {
                mode: {
                    "median": statistics.median(values) * 1000,
                    "observed_interval": [min(values) * 1000, max(values) * 1000],
                }
                for mode, values in latencies.items()
            },
        }
        sequential = report["measurement"]["modes"]["sequential"]["median_wall_seconds"]
        parallel = report["measurement"]["modes"]["parallel"]["median_wall_seconds"]
        report["measurement"]["descriptive_median_speedup"] = sequential / parallel
        report["status"] = "MEASURED"
        report["finished_at"] = datetime.now(timezone.utc).isoformat()
    except Exception as error:
        report["status"] = "BLOCKED"
        report["error"] = f"{type(error).__name__}: {error}"[-4000:]
        report["finished_at"] = datetime.now(timezone.utc).isoformat()
    if run_root is not None:
        output = run_root / "results.json"
        output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(f"results={output}")
    print(f"status={report['status']}")
    if report["status"] == "MEASURED":
        for mode, summary in report["measurement"]["modes"].items():
            print(f"{mode}: median={summary['median_wall_seconds']:.6f}s interval={summary['observed_interval_seconds']} throughput={summary['median_throughput_queries_per_second']:.3f} queries/s")
        print(f"descriptive_median_speedup={report['measurement']['descriptive_median_speedup']:.3f}x")
        return 0
    print(report.get("error", "invalid configuration"), file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
