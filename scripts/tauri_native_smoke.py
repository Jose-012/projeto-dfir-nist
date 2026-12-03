#!/usr/bin/env python3
"""Engineering-only native Tauri smoke using AT-SPI and the real headless engine.

Run with the native build environment already configured. The script never
installs dependencies, rewrites sources, relaxes the engine sandbox or reuses a
non-empty data root. It starts and stops only its own process groups.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import signal
import sqlite3
import stat
import subprocess
import sys
import time

pyatspi = None
APP_TITLE = "Lume Workbench"
FORBIDDEN_PROVENANCE = (
    "Native AT-SPI validation",
    "Jcode local validation",
    "Authorized local prototype validation",
    "Authorized local benchmark",
)


def sha256_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def require_file(value):
    path = Path(value).expanduser()
    if not path.is_absolute() or not path.is_file():
        raise ValueError("app, engine and source paths must be absolute existing files")
    return path.resolve()


def prepare_empty_directory(value):
    path = Path(value).expanduser()
    if not path.is_absolute():
        raise ValueError("data root and output directory must be absolute")
    if path.exists() and any(path.iterdir()):
        raise ValueError("data root and output directory must be empty")
    path.mkdir(parents=True, exist_ok=True)
    return path.resolve()


def safe_storage_path(root, reference):
    relative = PurePosixPath(reference)
    if relative.is_absolute() or not relative.parts or ".." in relative.parts:
        raise ValueError("unsafe storage reference")
    candidate = root.joinpath(*relative.parts).resolve()
    candidate.relative_to(root)
    if not candidate.is_file():
        raise ValueError("stored evidence is missing")
    return candidate


def bwrap_command(env, executable, *arguments):
    """Build the isolated command, mapping WebKit helpers from a configured sysroot."""
    command = ["bwrap", "--unshare-net", "--dev-bind", "/", "/"]
    sysroot = env.get("LUME_NATIVE_SYSROOT")
    if sysroot:
        root = Path(sysroot)
        libraries = root / "usr/lib/x86_64-linux-gnu"
        helpers = libraries / "webkit2gtk-4.1"
        if not root.is_absolute() or not helpers.is_dir():
            raise ValueError("LUME_NATIVE_SYSROOT must contain the WebKit helper directory")
        target = "/usr/lib/x86_64-linux-gnu"
        command.extend(
            [
                "--overlay-src",
                target,
                "--overlay-src",
                str(libraries),
                "--ro-overlay",
                target,
            ]
        )
    command.extend(["--", str(executable), *arguments])
    return command


def write_json_new(path, payload):
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as output:
        json.dump(payload, output, ensure_ascii=False, indent=2)
        output.write("\n")


def walk(node):
    yield node
    for index in range(node.childCount):
        try:
            yield from walk(node.getChildAtIndex(index))
        except Exception:
            continue


def application():
    desktop = pyatspi.Registry.getDesktop(0)
    for index in range(desktop.childCount):
        app = desktop.getChildAtIndex(index)
        if "lume-workbench-shell" in (app.name or "").lower():
            return app
    return None


def find(name, contains=False):
    app = application()
    if app is None:
        return None
    for node in walk(app):
        try:
            candidate = node.name or ""
            if (contains and name in candidate) or (not contains and candidate == name):
                return node
            if contains:
                try:
                    text = node.queryText().getText(0, -1) or ""
                except Exception:
                    text = ""
                if name in text:
                    return node
        except Exception:
            continue
    return None


def wait_for(name, timeout=90, contains=False):
    started = time.monotonic()
    while time.monotonic() - started < timeout:
        node = find(name, contains)
        if node is not None:
            return node
        time.sleep(0.25)
    raise RuntimeError(f"accessible node not found: {name}")


def timeline_event_references():
    references = {
        node.name
        for node in walk(application())
        if (node.name or "").startswith("Marcar evento record:")
    }
    if len(references) != 200:
        raise RuntimeError(f"expected 200 unique timeline references, found {len(references)}")
    return references


def wait_for_timeline_references(*, expected=None, different_from=None, timeout=60):
    if (expected is None) == (different_from is None):
        raise ValueError("choose exactly one timeline reference condition")
    started = time.monotonic()
    while time.monotonic() - started < timeout:
        try:
            references = timeline_event_references()
        except RuntimeError:
            references = set()
        if expected is not None and references == expected:
            return references
        if different_from is not None and references and references.isdisjoint(different_from):
            return references
        time.sleep(0.25)
    raise RuntimeError("accessible timeline references did not reach the requested page")


def click(name):
    node = wait_for(name)
    action = node.queryAction()
    if action.nActions < 1:
        raise RuntimeError(f"node has no action: {name}")
    if not action.doAction(0):
        raise RuntimeError(f"action failed: {name}")


def window_id():
    result = subprocess.check_output(
        ["xdotool", "search", "--name", f"^{APP_TITLE}$"], text=True
    ).splitlines()
    if len(result) != 1:
        raise RuntimeError("expected exactly one native workbench window")
    return result[0]


def set_text(name, value):
    node = wait_for(name)
    subprocess.run(["xdotool", "windowactivate", "--sync", window_id()], check=True)
    node.queryComponent().grabFocus()
    time.sleep(0.1)
    subprocess.run(["xdotool", "key", "ctrl+a"], check=True)
    if value:
        subprocess.run(["xdotool", "type", "--delay", "4", value], check=True)
    else:
        subprocess.run(["xdotool", "key", "Delete"], check=True)
    started = time.monotonic()
    while time.monotonic() - started < 5:
        if node.queryText().getText(0, -1) == value:
            return
        time.sleep(0.1)
    raise RuntimeError(f"text did not stick in accessible field: {name}")


def capture(output_dir, name):
    relative = Path("captures") / f"{name}.png"
    path = output_dir / relative
    subprocess.run(["xdotool", "windowactivate", "--sync", window_id()], check=True)
    subprocess.run(["scrot", "-u", str(path)], check=True)
    if not path.is_file() or path.stat().st_size == 0:
        raise RuntimeError("native capture is empty")
    return relative.as_posix()


def child_executable_pid(parent_pid, executable):
    children = Path(f"/proc/{parent_pid}/task/{parent_pid}/children").read_text().split()
    matches = []
    for value in children:
        try:
            if Path(f"/proc/{value}/exe").resolve() == executable:
                matches.append(int(value))
        except FileNotFoundError:
            continue
    if len(matches) != 1:
        raise RuntimeError("expected exactly one native shell child below bwrap")
    return matches[0]


def socket_counts(pid):
    counts = {}
    for name in ("tcp", "tcp6", "udp", "udp6"):
        lines = Path(f"/proc/{pid}/net/{name}").read_text().splitlines()
        counts[name] = max(0, len(lines) - 1)
    return counts


def read_service_rows(data_root):
    database = data_root / "db" / "dfir.sqlite"
    with sqlite3.connect(database) as connection:
        evidence = connection.execute(
            "SELECT id,storage_reference,size_bytes,sha256 FROM evidence ORDER BY imported_at"
        ).fetchall()
        jobs = [row[0] for row in connection.execute("SELECT id FROM analysis_jobs")]
    if len(evidence) != 2:
        raise RuntimeError("native smoke must persist exactly two evidence records")
    return evidence, jobs


def validate_custody(data_root, sources):
    evidence, jobs = read_service_rows(data_root)
    by_hash = {record["sha256"]: record for record in sources}
    seen = set()
    forbidden = set()
    for evidence_id, reference, size, expected_hash in evidence:
        record = by_hash.get(expected_hash)
        if record is None or size != record["size"]:
            raise RuntimeError("persisted evidence hash or size does not match a source")
        stored = safe_storage_path(data_root, reference)
        if sha256_file(stored) != expected_hash or stored.stat().st_size != size:
            raise RuntimeError("stored evidence bytes differ from the source")
        if sha256_file(record["path"]) != expected_hash:
            raise RuntimeError("source bytes changed during native smoke")
        seen.add(expected_hash)
        forbidden.update((evidence_id, reference, str(stored)))
    if seen != set(by_hash):
        raise RuntimeError("not all imported sources were preserved")
    forbidden.update(jobs)
    return forbidden


def validate_sanitized_log(data_root, sources, extra_forbidden):
    path = data_root / "logs" / "workbench.log"
    text = path.read_text(encoding="utf-8")
    events = [json.loads(line) for line in text.splitlines() if line.strip()]
    if len(events) < 8:
        raise RuntimeError("native operation log is incomplete")
    if os.name == "posix" and stat.S_IMODE(path.stat().st_mode) != 0o600:
        raise RuntimeError("native operation log is not private")
    forbidden = set(extra_forbidden)
    for source in sources:
        forbidden.update((str(source["path"]), source["path"].name))
    forbidden.update(FORBIDDEN_PROVENANCE)
    for value in forbidden:
        if value and value in text:
            raise RuntimeError("native operation log contains sensitive process data")
    messages = [event.get("fields", {}).get("message", "") for event in events]
    if messages.count("workbench starting") != 2:
        raise RuntimeError("restart did not produce two independent startup events")
    for operation in ("import", "analyze", "results", "custody-verify", "audit"):
        if not any(
            event.get("fields", {}).get("operation") == operation
            and event.get("fields", {}).get("message") == "local service call succeeded"
            for event in events
        ):
            raise RuntimeError(f"missing successful native operation log: {operation}")
    return {"events": len(events), "mode0600": os.name == "posix", "sanitized": True}


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", required=True)
    parser.add_argument("--dfir-app", required=True)
    parser.add_argument("--dfir-engine", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--small-evtx", required=True)
    parser.add_argument("--large-jsonl", required=True)
    parser.add_argument("--small-records", type=int, default=12)
    parser.add_argument("--large-records", type=int, default=20_000)
    args = parser.parse_args(argv)
    if args.small_records != 12 or args.large_records != 20_000:
        parser.error("this bounded fixture harness expects 12 and 20000 records")
    return args


def main(argv=None):
    global pyatspi
    args = parse_args(argv)
    import pyatspi as atspi

    pyatspi = atspi
    app = require_file(args.app)
    dfir_app = require_file(args.dfir_app)
    dfir_engine = require_file(args.dfir_engine)
    small = require_file(args.small_evtx)
    large = require_file(args.large_jsonl)
    data_root = prepare_empty_directory(args.data_root)
    output_dir = prepare_empty_directory(args.output_dir)
    if data_root == output_dir or data_root in output_dir.parents or output_dir in data_root.parents:
        raise ValueError("data root and output directory must be separate")
    for source in (small, large):
        if data_root == source or data_root in source.parents:
            raise ValueError("sources must remain outside the empty data root")
    (output_dir / "captures").mkdir()
    sources = []
    for label, path in (("small", small), ("large", large)):
        sources.append(
            {"label": label, "path": path, "size": path.stat().st_size, "sha256": sha256_file(path)}
        )
    env = os.environ.copy()
    if not env.get("DISPLAY"):
        raise RuntimeError("native smoke requires an existing X11 display")
    env.update(
        {
            "GDK_BACKEND": "x11",
            "NO_AT_BRIDGE": "0",
            "GTK_A11Y": "atspi",
            "XDG_DATA_HOME": str(output_dir / "xdg"),
            "LUME_DFIR_APP": str(dfir_app),
            "LUME_DFIR_ENGINE": str(dfir_engine),
            "LUME_WORKBENCH_DATA_ROOT": str(data_root),
            "DFIR_ENGINE_SANDBOX": "required",
        }
    )
    (output_dir / "xdg").mkdir()
    process = None

    def launch(stderr_name):
        stderr_path = output_dir / stderr_name
        descriptor = os.open(stderr_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        stderr = os.fdopen(descriptor, "wb")
        started_ns = time.time_ns()
        child = subprocess.Popen(
            bwrap_command(env, app),
            cwd=app.parent,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=stderr,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        stderr.close()
        return child, started_ns

    def stop(child):
        if child is None or child.poll() is not None:
            return
        os.killpg(child.pid, signal.SIGTERM)
        try:
            child.wait(timeout=15)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGKILL)
            child.wait(timeout=5)

    try:
        process, started_ns = launch("native-shell-stderr.log")
        wait_for("Lume | Workbench de análise")
        startup_seconds = (time.time_ns() - started_ns) / 1_000_000_000
        click("Evidências")
        wait_for("Caminho absoluto do arquivo")
        captures = [capture(output_dir, "native-evidence-form")]

        set_text("Caminho absoluto do arquivo", str(small))
        set_text("Origem declarada", "Native AT-SPI validation")
        set_text("Fornecido por", "Jcode local validation")
        set_text("Método de coleta", "Imported through native UI with network namespace disabled")
        set_text("Referência de autorização", "Authorized local prototype validation")
        small_started = time.monotonic()
        click("Importar e analisar")
        wait_for(
            "12 eventos reais nesta página · 12 correspondências no índice completo.",
            timeout=120,
            contains=True,
        )
        small_seconds = time.monotonic() - small_started
        captures.append(capture(output_dir, "native-real-evtx"))

        click("Evidências")
        set_text("Caminho absoluto do arquivo", str(large))
        set_text("Origem declarada", "Synthetic JSONL benchmark via real engine")
        set_text("Fornecido por", "Jcode local validation")
        set_text("Método de coleta", "Generated valid JSONL and imported through native UI")
        set_text("Referência de autorização", "Authorized local benchmark")
        large_started = time.monotonic()
        click("Importar e analisar")
        wait_for(
            "200 eventos reais nesta página · 20000 correspondências no índice completo.",
            timeout=300,
            contains=True,
        )
        large_seconds = time.monotonic() - large_started
        captures.append(capture(output_dir, "native-real-large-page-0"))

        filter_started = time.monotonic()
        set_text("Filtrar eventos", "event_id:4624")
        click("Aplicar filtro")
        wait_for(
            "200 eventos reais nesta página · 5000 correspondências no índice completo.",
            timeout=30,
            contains=True,
        )
        filter_seconds = time.monotonic() - filter_started
        if find("Event ID 4625", contains=True) is not None:
            raise RuntimeError("filtered page still contains event 4625")
        set_text("Filtrar eventos", "")
        click("Aplicar filtro")
        wait_for(
            "200 eventos reais nesta página · 20000 correspondências no índice completo.",
            timeout=30,
            contains=True,
        )
        first_page_events = timeline_event_references()

        next_started = time.monotonic()
        click("Próxima página")
        second_page_events = wait_for_timeline_references(different_from=first_page_events)
        next_seconds = time.monotonic() - next_started
        captures.append(capture(output_dir, "native-real-large-page-1"))
        previous_started = time.monotonic()
        click("Página anterior")
        wait_for_timeline_references(expected=first_page_events)
        previous_seconds = time.monotonic() - previous_started
        click("Próxima página")
        wait_for_timeline_references(expected=second_page_events)
        click("Auditoria")
        wait_for("Custódia e auditoria reais")
        wait_for("Cadeia íntegra:", contains=True)
        wait_for("EVIDENCE_IMPORTED", contains=True)
        click("Verificar hashes")
        wait_for("Verificação concluída: cadeia de custódia íntegra.", contains=True)
        captures.append(capture(output_dir, "native-custody-audit"))
        click("Timeline")
        wait_for_timeline_references(expected=second_page_events)
        app_pid = child_executable_pid(process.pid, app)
        network_sockets = socket_counts(app_pid)
        if any(network_sockets.values()):
            raise RuntimeError(
                f"network namespace contains active sockets at final snapshot: {network_sockets}"
            )

        stop(process)
        process = None
        process, restart_ns = launch("native-shell-restart-stderr.log")
        wait_for(
            "200 eventos reais nesta página · 20000 correspondências no índice completo.",
            timeout=90,
            contains=True,
        )
        wait_for_timeline_references(expected=first_page_events, timeout=30)
        restore_seconds = (time.time_ns() - restart_ns) / 1_000_000_000
        captures.append(capture(output_dir, "native-restored-after-process-restart"))
        forbidden = validate_custody(data_root, sources)
        log_result = validate_sanitized_log(data_root, sources, forbidden)
        result = {
            "schema": "lume.native-smoke.v1",
            "startupToAccessibleDocumentSeconds": startup_seconds,
            "smallImportToTimelineSeconds": small_seconds,
            "smallRecords": args.small_records,
            "largeRecords": args.large_records,
            "largeImportToTimelineSeconds": large_seconds,
            "nextPageSeconds": next_seconds,
            "previousPageSeconds": previous_seconds,
            "filterToMatchingEventsSeconds": filter_seconds,
            "custodyAuditVerified": True,
            "timelinePagesHaveDistinctReferences": True,
            "processRestartToRestoredJobSeconds": restore_seconds,
            "processRestartReferencesVerified": True,
            "captures": captures,
            "networkNamespace": "disabled",
            "networkNamespaceSockets": network_sockets,
            "driver": "AT-SPI focus/actions with verified xdotool text entry",
            "sources": [
                {key: value for key, value in source.items() if key != "path"}
                | {"preserved": True}
                for source in sources
            ],
            "log": log_result,
            "scope": "bounded native vertical slice; not release, packaging or full accessibility acceptance",
        }
        write_json_new(output_dir / "result.json", result)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    finally:
        stop(process)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as error:
        print(f"native smoke: FAIL: {error}", file=sys.stderr)
        raise SystemExit(1) from error
