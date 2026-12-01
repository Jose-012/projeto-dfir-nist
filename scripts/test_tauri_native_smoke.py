import importlib.util
import json
import os
from pathlib import Path
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time
import unittest

SPEC = importlib.util.spec_from_file_location(
    "tauri_native_smoke", Path(__file__).with_name("tauri_native_smoke.py")
)
smoke = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(smoke)
sys.modules["tauri_native_smoke"] = smoke
WORKFLOW_SPEC = importlib.util.spec_from_file_location(
    "tauri_workflow_smoke", Path(__file__).with_name("tauri_workflow_smoke.py")
)
workflow = importlib.util.module_from_spec(WORKFLOW_SPEC)
WORKFLOW_SPEC.loader.exec_module(workflow)


class NativeSmokeGuardTests(unittest.TestCase):
    def test_bwrap_child_lookup_uses_the_real_executable_pid(self):
        child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
        try:
            deadline = time.monotonic() + 5
            while True:
                try:
                    resolved = smoke.child_executable_pid(
                        os.getpid(), Path(sys.executable).resolve()
                    )
                    break
                except RuntimeError:
                    if time.monotonic() >= deadline:
                        raise
                    time.sleep(0.05)
            self.assertEqual(resolved, child.pid)
        finally:
            child.terminate()
            child.wait(timeout=5)

    def test_storage_path_accepts_only_a_contained_regular_file(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            stored = root / "evidence" / "item.evtx"
            stored.parent.mkdir()
            stored.write_bytes(b"evidence")
            self.assertEqual(smoke.safe_storage_path(root, "evidence/item.evtx"), stored)
            for reference in ("../outside", "/absolute", "evidence/../../outside"):
                with self.subTest(reference=reference), self.assertRaises(ValueError):
                    smoke.safe_storage_path(root, reference)
            with self.assertRaises(ValueError):
                smoke.safe_storage_path(root, "evidence/missing.evtx")

    def test_empty_directory_guard_preserves_existing_content(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "keep").write_text("do not delete", encoding="utf-8")
            with self.assertRaises(ValueError):
                smoke.prepare_empty_directory(root)
            self.assertEqual((root / "keep").read_text(encoding="utf-8"), "do not delete")

    def test_json_output_is_private_and_never_overwritten(self):
        with tempfile.TemporaryDirectory() as temporary:
            result = Path(temporary) / "result.json"
            smoke.write_json_new(result, {"ok": True})
            self.assertEqual(json.loads(result.read_text(encoding="utf-8")), {"ok": True})
            if os.name == "posix":
                self.assertEqual(stat.S_IMODE(result.stat().st_mode), 0o600)
            with self.assertRaises(FileExistsError):
                smoke.write_json_new(result, {"ok": False})

    def make_sources(self, root):
        source = root / "source.evtx"
        stored = root / "data" / "evidence" / "copy.evtx"
        stored.parent.mkdir(parents=True)
        source.write_bytes(b"two synthetic events")
        stored.write_bytes(source.read_bytes())
        record = {
            "label": "small",
            "path": source,
            "size": source.stat().st_size,
            "sha256": smoke.sha256_file(source),
        }
        return source, stored, record

    def test_custody_checks_database_and_stored_bytes(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source, stored, record = self.make_sources(root)
            data = root / "data"
            (data / "db").mkdir()
            with sqlite3.connect(data / "db" / "dfir.sqlite") as connection:
                connection.execute(
                    "CREATE TABLE evidence(id TEXT,storage_reference TEXT,size_bytes INTEGER,sha256 TEXT,imported_at TEXT)"
                )
                connection.execute("CREATE TABLE analysis_jobs(id TEXT)")
                connection.execute(
                    "INSERT INTO evidence VALUES('ev-safe','evidence/copy.evtx',?,?,'2026-01-01')",
                    (record["size"], record["sha256"]),
                )
                connection.execute("INSERT INTO analysis_jobs VALUES('job-safe')")
            with self.assertRaises(RuntimeError):
                smoke.validate_custody(data, [record])
            with sqlite3.connect(data / "db" / "dfir.sqlite") as connection:
                connection.execute(
                    "INSERT INTO evidence VALUES('ev-safe-2','evidence/copy.evtx',?,?,'2026-01-02')",
                    (record["size"], record["sha256"]),
                )
            forbidden = smoke.validate_custody(data, [record])
            self.assertIn("ev-safe", forbidden)
            self.assertIn("job-safe", forbidden)
            stored.write_bytes(b"tampered")
            with self.assertRaises(RuntimeError):
                smoke.validate_custody(data, [record])
            self.assertEqual(smoke.sha256_file(source), record["sha256"])

    def safe_events(self):
        events = [{"fields": {"message": "workbench starting"}} for _ in range(2)]
        for operation in ("evidence-list", "import", "analyze", "results", "custody-verify", "audit"):
            events.append(
                {
                    "fields": {
                        "message": "local service call started",
                        "operation": operation,
                    }
                }
            )
            events.append(
                {
                    "fields": {
                        "message": "local service call succeeded",
                        "operation": operation,
                    }
                }
            )
        return events

    def test_log_guard_accepts_safe_events_and_rejects_sensitive_data(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            data = root / "data"
            logs = data / "logs"
            logs.mkdir(parents=True)
            source = root / "secret-name.evtx"
            source.write_bytes(b"fixture")
            sources = [{"path": source}]
            log = logs / "workbench.log"
            log.write_text(
                "".join(json.dumps(event) + "\n" for event in self.safe_events()),
                encoding="utf-8",
            )
            log.chmod(0o600)
            result = smoke.validate_sanitized_log(data, sources, {"job-secret"})
            self.assertTrue(result["sanitized"])
            self.assertEqual(result["events"], 14)
            with log.open("a", encoding="utf-8") as output:
                output.write(json.dumps({"fields": {"message": str(source)}}) + "\n")
            with self.assertRaises(RuntimeError):
                smoke.validate_sanitized_log(data, sources, {"job-secret"})


class WorkflowSmokeGuardTests(unittest.TestCase):
    def test_operation_counts_require_exact_explicit_starts(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            logs = data / "logs"
            logs.mkdir()
            events = [
                {"fields": {"message": "local service call started", "operation": "incident-list"}},
                {"fields": {"message": "local service call started", "operation": "incident-list"}},
                {"fields": {"message": "local service call succeeded", "operation": "analyze"}},
            ]
            log = logs / "workbench.log"
            log.write_text("".join(json.dumps(event) + "\n" for event in events), encoding="utf-8")
            expected = {"incident-list": 2, "analyze": 0}
            self.assertEqual(workflow.require_operation_counts(data, expected), expected)
            with log.open("a", encoding="utf-8") as output:
                output.write(json.dumps({"fields": {"message": "local service call started", "operation": "analyze"}}) + "\n")
            with self.assertRaises(RuntimeError):
                workflow.require_operation_counts(data, expected)

    def test_analysis_guard_requires_exactly_one_completed_additional_job(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            database = data / "db"
            database.mkdir()
            with sqlite3.connect(database / "dfir.sqlite") as connection:
                connection.execute(
                    "CREATE TABLE analysis_jobs (kind TEXT,status TEXT,item_count INTEGER,evidence_id TEXT)"
                )
                connection.executemany(
                    "INSERT INTO analysis_jobs VALUES (?,?,?,?)",
                    [("EVTX_TIMELINE", "COMPLETED", 12, "ev-1"), ("YARA_SCAN", "COMPLETED", 0, "ev-1"), ("EVTX_DETECTION", "COMPLETED", 5, "ev-1")],
                )
                with self.assertRaises(RuntimeError):
                    workflow.validate_analysis(data, "ev-1")
                connection.execute("INSERT INTO analysis_jobs VALUES (?,?,?,?)", ("EVTX_TIMELINE", "COMPLETED", 12, "ev-1"))
            result = workflow.validate_analysis(data, "ev-1")
            self.assertEqual(result["jobs"], 4)
            self.assertEqual(result["timelineJobs"], 2)
            with sqlite3.connect(database / "dfir.sqlite") as connection:
                connection.execute("UPDATE analysis_jobs SET item_count=11 WHERE kind='EVTX_TIMELINE'")
            with self.assertRaises(RuntimeError):
                workflow.validate_analysis(data, "ev-1")


if __name__ == "__main__":
    unittest.main()
