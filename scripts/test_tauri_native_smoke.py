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
from types import SimpleNamespace
import unittest
from unittest import mock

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


class _SqliteConnectionCleanup:
    def setUp(self):
        super().setUp()
        self._real_sqlite_connect = sqlite3.connect
        patcher = mock.patch.object(
            sqlite3, "connect", side_effect=self._track_sqlite_connection
        )
        patcher.start()
        self.addCleanup(patcher.stop)

    def _track_sqlite_connection(self, *args, **kwargs):
        connection = self._real_sqlite_connect(*args, **kwargs)
        self.addCleanup(connection.close)
        return connection


class NativeSmokeGuardTests(_SqliteConnectionCleanup, unittest.TestCase):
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

    def test_bwrap_overlays_sysroot_libraries_after_dev_bind(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            helpers = root / "usr/lib/x86_64-linux-gnu/webkit2gtk-4.1"
            helpers.mkdir(parents=True)
            command = smoke.bwrap_command(
                {"LUME_NATIVE_SYSROOT": str(root)}, "/opt/lume/workbench", "status"
            )
            self.assertEqual(command[:5], ["bwrap", "--unshare-net", "--dev-bind", "/", "/"])
            self.assertEqual(
                command[5:12],
                [
                    "--overlay-src",
                    "/usr/lib/x86_64-linux-gnu",
                    "--overlay-src",
                    str(helpers.parent),
                    "--ro-overlay",
                    "/usr/lib/x86_64-linux-gnu",
                    "--",
                ],
            )
            self.assertEqual(command[12:], ["/opt/lume/workbench", "status"])

    def test_bwrap_rejects_missing_sysroot_helpers(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaises(ValueError):
                smoke.bwrap_command({"LUME_NATIVE_SYSROOT": temporary}, "/opt/lume/workbench")
        command = smoke.bwrap_command({}, "/opt/lume/workbench")
        self.assertNotIn("--ro-overlay", command)

    def test_timeline_expectations_use_the_full_index_contract(self):
        root = Path(__file__).resolve().parent.parent
        source = (root / "scripts/tauri_native_smoke.py").read_text(encoding="utf-8")
        dictionary = (root / "apps/lume-workbench/src/i18n/pt-BR.ts").read_text(encoding="utf-8")
        self.assertIn("correspondências no índice completo", dictionary)
        for visible, total in ((12, 12), (200, 20000), (200, 5000)):
            expected = (
                f"{visible} eventos reais nesta página · "
                f"{total} correspondências no índice completo."
            )
            with self.subTest(visible=visible, total=total):
                self.assertTrue(
                    f'"{expected}"' in source,
                    f"missing full-index timeline expectation: {expected}",
                )
        self.assertNotIn("eventos reais nesta página de", source)

    def test_timeline_reference_guard_requires_200_unique_events(self):
        nodes = [SimpleNamespace(name=f"Marcar evento record:{index}") for index in range(200)]
        with (
            mock.patch.object(smoke, "application", return_value=SimpleNamespace()),
            mock.patch.object(smoke, "walk", return_value=nodes),
        ):
            self.assertEqual(len(smoke.timeline_event_references()), 200)
            nodes[-1].name = nodes[0].name
            with self.assertRaisesRegex(RuntimeError, "found 199"):
                smoke.timeline_event_references()

    def test_timeline_reference_wait_skips_loading_and_the_previous_page(self):
        first = {f"Marcar evento record:{index}" for index in range(200)}
        second = {f"Marcar evento record:{index + 200}" for index in range(200)}
        with (
            mock.patch.object(
                smoke,
                "timeline_event_references",
                side_effect=[RuntimeError("loading"), first, second],
            ),
            mock.patch.object(smoke.time, "sleep"),
        ):
            self.assertEqual(
                smoke.wait_for_timeline_references(different_from=first, timeout=1),
                second,
            )
        with (
            mock.patch.object(smoke, "timeline_event_references", side_effect=[second, first]),
            mock.patch.object(smoke.time, "sleep"),
        ):
            self.assertEqual(smoke.wait_for_timeline_references(expected=first, timeout=1), first)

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


class WorkflowSmokeGuardTests(_SqliteConnectionCleanup, unittest.TestCase):
    def workflow_arguments(self, installed=False):
        arguments = [
            "--app", "/opt/lume/workbench",
            "--dfir-app", "/seed/dfir-app",
            "--dfir-engine", "/seed/dfir-engine",
            "--data-root", "/scratch/data",
            "--output-dir", "/scratch/output",
            "--source-evtx", "/scratch/source.evtx",
        ]
        return arguments + (["--installed"] if installed else [])

    def test_installed_mode_is_opt_in(self):
        self.assertFalse(workflow.parse_args(self.workflow_arguments()).installed)
        self.assertTrue(workflow.parse_args(self.workflow_arguments(installed=True)).installed)

    def test_decision_reason_fields_match_the_native_contract(self):
        root = Path(__file__).resolve().parent.parent
        source = (root / "scripts/tauri_workflow_smoke.py").read_text(encoding="utf-8")
        dictionary = (root / "apps/lume-workbench/src/i18n/pt-BR.ts").read_text(encoding="utf-8")
        for key, label in (
            ("confirmationReason", "Evidência para confirmar"),
            ("rejectionReason", "Motivo para rejeitar"),
        ):
            with self.subTest(key=key, label=label):
                self.assertTrue(f'{key}: "{label}"' in dictionary, f"missing dictionary label: {label}")
                self.assertTrue(f'native.set_text("{label}"' in source, f"missing workflow input: {label}")
        self.assertFalse(
            'native.set_text("Motivo da decisão ou rejeição"' in source,
            "workflow still uses the legacy shared decision reason",
        )

    def test_installed_scope_does_not_disclaim_the_package_exercise(self):
        self.assertIn("installed synthetic package workflow", workflow.workflow_scope(True))
        self.assertNotIn("not packaging", workflow.workflow_scope(True))
        self.assertIn("not release", workflow.workflow_scope(True))
        self.assertEqual(
            workflow.workflow_scope(False),
            "synthetic native workflow; not release, packaging or human accessibility acceptance",
        )

    def test_installed_shell_drops_overrides_but_seed_keeps_explicit_backend(self):
        logical, seed, shell = workflow.backend_environments(
            {"SENTINEL": "preserved", "DFIR_DATA_ROOT": "/ambient"},
            Path("/seed/dfir-app"),
            Path("/seed/dfir-engine"),
            Path("/legacy/data"),
            Path("/scratch/xdg"),
            True,
        )
        self.assertEqual(logical, Path("/scratch/xdg/dev.lume.workbench"))
        self.assertEqual(seed["DFIR_DATA_ROOT"], str(logical))
        self.assertEqual(seed["DFIR_ENGINE_PATH"], "/seed/dfir-engine")
        self.assertEqual(seed["LUME_DFIR_APP"], "/seed/dfir-app")
        self.assertEqual(seed["XDG_DATA_HOME"], "/scratch/xdg")
        for name in workflow.BACKEND_OVERRIDE_VARIABLES:
            self.assertIn(name, seed)
            self.assertNotIn(name, shell)
        self.assertEqual(shell["SENTINEL"], "preserved")
        self.assertEqual(shell["DFIR_ENGINE_SANDBOX"], "required")
        self.assertTrue(workflow.backend_overrides_absent(shell))
        self.assertFalse(workflow.backend_overrides_absent(seed))

    def test_legacy_backend_environment_is_preserved(self):
        logical, seed, shell = workflow.backend_environments(
            {"SENTINEL": "preserved"},
            Path("/seed/dfir-app"),
            Path("/seed/dfir-engine"),
            Path("/legacy/data"),
            Path("/scratch/xdg"),
            False,
        )
        self.assertEqual(logical, Path("/legacy/data"))
        self.assertEqual(shell, seed)
        self.assertEqual(
            seed,
            {
                "SENTINEL": "preserved",
                "XDG_DATA_HOME": "/scratch/xdg",
                "LUME_DFIR_APP": "/seed/dfir-app",
                "LUME_DFIR_ENGINE": "/seed/dfir-engine",
                "LUME_WORKBENCH_DATA_ROOT": "/legacy/data",
                "DFIR_DATA_ROOT": "/legacy/data",
                "DFIR_ENGINE_PATH": "/seed/dfir-engine",
                "DFIR_ENGINE_SANDBOX": "required",
            },
        )
        self.assertFalse(workflow.backend_overrides_absent(shell))

    def response_fixture(self, connection):
        connection.execute(
            "CREATE TABLE analytical_results "
            "(id TEXT,result_type TEXT,incident_id TEXT,payload TEXT,supersedes TEXT)"
        )
        for index in range(14):
            current_index = index - 1
            item_id = f"pl-{index}"
            supersedes = "pl-0" if index == 1 else None
            domain = workflow.RESPONSE_DOMAINS[max(0, current_index) % 8]
            payload = {
                "domain": domain,
                "support_kind": "GENERAL_RECOMMENDATION" if index == 1 else "FINDING_BACKED",
                "title": f"Old item" if index == 0 else f"Response item {current_index}",
            }
            connection.execute(
                "INSERT INTO analytical_results VALUES (?,?,?,?,?)",
                (item_id, "PLAN_ITEM", "inc-1", json.dumps(payload), supersedes),
            )

    def test_response_plan_counts_current_items_and_all_coverage_domains(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            (data / "db").mkdir()
            with sqlite3.connect(data / "db" / "dfir.sqlite") as connection:
                self.response_fixture(connection)
            plan = workflow.validate_response_plan(data, "inc-1")
            self.assertEqual(plan["itemCount"], 13)
            self.assertEqual(plan["coverageDomains"], 8)
            self.assertNotIn("Old item", plan["titles"])
            self.assertEqual(sum(entry["items"] for entry in plan["coverage"]), 13)
            event = workflow.response_plan_log(plan, 2)
            self.assertEqual(
                event,
                {"event": "response_plan", "itemCount": 13, "coverageDomains": 8, "reads": 2},
            )
            with sqlite3.connect(data / "db" / "dfir.sqlite") as connection:
                connection.execute("DELETE FROM analytical_results WHERE id='pl-13'")
            with self.assertRaises(RuntimeError):
                workflow.validate_response_plan(data, "inc-1")

    def test_response_view_requires_coverage_counts_and_every_item(self):
        plan = {
            "itemCount": 2,
            "coverage": [
                {
                    "label": "Hardening de SO e servidores",
                    "items": 2,
                    "generalItems": 1,
                }
            ],
            "titles": ["Response item 0", "Response item 1"],
        }
        application_node = SimpleNamespace()
        controls = [
            SimpleNamespace(name="Carregar plano", getRoleName=lambda: "push button")
        ]
        with (
            mock.patch.object(workflow.native, "wait_for") as wait_for,
            mock.patch.object(workflow.native, "find") as find,
            mock.patch.object(workflow.native, "application", return_value=application_node),
            mock.patch.object(workflow.native, "walk", return_value=controls) as walk,
        ):
            find.side_effect = lambda title, contains=False: SimpleNamespace(name=title)
            workflow.require_response_plan_view(plan)
            self.assertEqual(
                wait_for.call_args_list,
                [
                    mock.call("Cobertura por domínio"),
                    mock.call("Itens do plano"),
                    mock.call("Hardening de SO e servidores", contains=True),
                    mock.call(
                        "2 item(ns) no domínio · 1 recomendação(ões) geral(is).",
                        contains=True,
                    ),
                ],
            )
            self.assertEqual(
                find.call_args_list,
                [
                    mock.call("Response item 0", contains=True),
                    mock.call("Response item 1", contains=True),
                ],
            )
            walk.assert_called_once_with(application_node)

            find.side_effect = lambda title, contains=False: (
                None if title == "Response item 1" else SimpleNamespace(name=title)
            )
            with self.assertRaisesRegex(RuntimeError, "all 2 current items"):
                workflow.require_response_plan_view(plan)

    def test_response_controls_reject_checkbox_and_execution_but_not_static_detail(self):
        controls = [
            SimpleNamespace(name="Carregar plano", getRoleName=lambda: "push button"),
            SimpleNamespace(name="Executar um script de teste", getRoleName=lambda: "text"),
        ]
        workflow.require_read_only_response_controls(controls)
        with self.assertRaises(RuntimeError):
            workflow.require_read_only_response_controls(
                controls + [SimpleNamespace(name="Concluído", getRoleName=lambda: "check box")]
            )
        with self.assertRaises(RuntimeError):
            workflow.require_read_only_response_controls(
                controls + [SimpleNamespace(name="Executar plano", getRoleName=lambda: "push button")]
            )

    def test_response_operation_does_not_weaken_existing_log_failures(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary)
            logs = data / "logs"
            logs.mkdir()
            source = data / "sensitive.evtx"
            source.write_bytes(b"fixture")
            log = logs / "workbench.log"
            events = [{"fields": {"message": "workbench starting"}} for _ in range(2)]
            for operation in ("plan-view", "candidate-reject", "incident-list", "candidates"):
                events.extend(
                    {"fields": {"message": message, "operation": operation}}
                    for message in ("local service call started", "local service call succeeded")
                )
            missing_candidate = [
                event
                for event in events
                if event["fields"].get("operation") != "candidate-reject"
                or event["fields"]["message"] != "local service call succeeded"
            ]
            log.write_text(
                "".join(json.dumps(event) + "\n" for event in missing_candidate),
                encoding="utf-8",
            )
            log.chmod(0o600)
            with self.assertRaisesRegex(
                RuntimeError, "missing successful workflow operation: candidate-reject"
            ):
                workflow.validate_log(
                    data, source, ("candidate-reject", "plan-view"), {"plan-view": 1}
                )
            log.write_text(
                "".join(json.dumps(event) + "\n" for event in events), encoding="utf-8"
            )
            workflow.validate_log(
                data, source, ("candidate-reject", "plan-view"), {"plan-view": 1}
            )
            with log.open("a", encoding="utf-8") as output:
                output.write(json.dumps({"fields": {"message": source.name}}) + "\n")
            with self.assertRaisesRegex(RuntimeError, "source or decision content"):
                workflow.validate_log(
                    data, source, ("candidate-reject", "plan-view"), {"plan-view": 1}
                )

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
