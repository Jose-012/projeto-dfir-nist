#!/usr/bin/env python3
"""Run a headless watcher until one Cargo Finished marker, then stop its process group."""
import argparse
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument("--cwd", required=True)
parser.add_argument("--log", required=True, type=Path)
parser.add_argument("--json", required=True, dest="json_path", type=Path)
parser.add_argument("--timeout", type=float, default=900.0)
parser.add_argument("command", nargs=argparse.REMAINDER)
args = parser.parse_args()
command = args.command[1:] if args.command[:1] == ["--"] else args.command
if not command:
    parser.error("missing command after --")
args.log.parent.mkdir(parents=True, exist_ok=True)
started = time.monotonic()
ansi_csi = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
ansi_osc = re.compile(r"\x1b\][^\x1b\x07]*(?:\x07|\x1b\\)")
result = {"argv": command, "cwd": args.cwd, "marker": False, "exit": 124}
with args.log.open("wb") as stream:
    proc = subprocess.Popen(
        command,
        cwd=args.cwd,
        stdin=subprocess.DEVNULL,
        stdout=stream,
        stderr=subprocess.STDOUT,
        start_new_session=True,
        env={**os.environ, "NO_COLOR": "1"},
    )
    try:
        while time.monotonic() - started < args.timeout:
            if proc.poll() is not None:
                result["exit"] = proc.returncode if proc.returncode and proc.returncode > 0 else 1
                break
            try:
                text = args.log.read_text(encoding="utf-8", errors="replace")
            except FileNotFoundError:
                text = ""
            clean_text = ansi_osc.sub("", ansi_csi.sub("", text))
            if "Finished `dev` profile" in clean_text:
                result["marker"] = True
                result["exit"] = 0
                os.killpg(proc.pid, signal.SIGTERM)
                break
            time.sleep(1.0)
        else:
            os.killpg(proc.pid, signal.SIGTERM)
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.wait(timeout=5)
    finally:
        if proc.poll() is None:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.wait(timeout=5)
result["elapsedSeconds"] = round(time.monotonic() - started, 3)
result["watcherReturncode"] = proc.returncode
args.json_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
print(json.dumps(result))
raise SystemExit(result["exit"])
