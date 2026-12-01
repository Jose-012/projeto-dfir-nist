#!/usr/bin/env python3
"""Engineering-only AT-SPI smoke for real incidents, detection review and deliverable preview.

The fixture is synthetic, the engine and services are real, and bwrap disables
network access. This script never installs dependencies, rewrites sources,
seeds SQLite directly or reuses a non-empty data root. It starts and stops only
its own process groups. It does not prove human accessibility acceptance.
"""

import argparse
import json
import os
from pathlib import Path
import signal
import sqlite3
import subprocess
import sys
import time

import tauri_native_smoke as native

REPORT_FILES = [
    "01-relatorio-forense.md",
    "02-vulnerabilidades-attack.md",
    "03-nist-recomendacoes.md",
    "04-hardening.md",
    "05-criptografia.md",
]
REJECT_REASON = "Synthetic native rejection reviewed by the analyst"
CONFIRM_REASON = "Synthetic native confirmation reviewed by the analyst"
RESPONSE_DOMAINS = (
    "OS_HARDENING",
    "REDE_DISPOSITIVOS",
    "AUTENTICACAO_ACESSO",
    "MONITORAMENTO",
    "CRIPTO_REPOUSO",
    "CRIPTO_TRANSITO",
    "GESTAO_CHAVES",
    "POLITICA_IR",
)
RESPONSE_DOMAIN_LABELS = {
    "OS_HARDENING": "Hardening de SO e servidores",
    "REDE_DISPOSITIVOS": "Redes e dispositivos",
    "AUTENTICACAO_ACESSO": "Autenticação e controle de acesso",
    "MONITORAMENTO": "Monitoramento de segurança",
    "CRIPTO_REPOUSO": "Criptografia de dados em repouso",
    "CRIPTO_TRANSITO": "Criptografia de dados em trânsito",
    "GESTAO_CHAVES": "Gestão de chaves criptográficas",
    "POLITICA_IR": "Políticas de resposta a incidentes",
}


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app", required=True)
    parser.add_argument("--dfir-app", required=True)
    parser.add_argument("--dfir-engine", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--source-evtx", required=True)
    parser.add_argument(
        "--installed",
        action="store_true",
        help="launch the installed shell without backend overrides; seed still uses explicit binaries",
    )
    return parser.parse_args(argv)


BACKEND_OVERRIDE_VARIABLES = (
    "LUME_DFIR_APP",
    "LUME_DFIR_ENGINE",
    "LUME_WORKBENCH_DATA_ROOT",
    "DFIR_DATA_ROOT",
    "DFIR_ENGINE_PATH",
)


def backend_environments(env, dfir_app, dfir_engine, requested_data_root, xdg_data_home, installed):
    """Return the logical data root plus explicit seed and shell environments."""
    data_root = xdg_data_home / "dev.lume.workbench" if installed else requested_data_root
    seed_env = env.copy()
    seed_env.update(
        {
            "XDG_DATA_HOME": str(xdg_data_home),
            "LUME_DFIR_APP": str(dfir_app),
            "LUME_DFIR_ENGINE": str(dfir_engine),
            "LUME_WORKBENCH_DATA_ROOT": str(data_root),
            "DFIR_DATA_ROOT": str(data_root),
            "DFIR_ENGINE_PATH": str(dfir_engine),
            "DFIR_ENGINE_SANDBOX": "required",
        }
    )
    shell_env = seed_env.copy()
    if installed:
        for name in BACKEND_OVERRIDE_VARIABLES:
            shell_env.pop(name, None)
    return data_root, seed_env, shell_env


def backend_overrides_absent(env):
    return all(name not in env for name in BACKEND_OVERRIDE_VARIABLES)


def workflow_scope(installed):
    if installed:
        return "installed synthetic package workflow; not release or human accessibility acceptance"
    return "synthetic native workflow; not release, packaging or human accessibility acceptance"


def audit_generated_count(data_root):
    database = data_root / "db" / "dfir.sqlite"
    with sqlite3.connect(database) as connection:
        return connection.execute(
            "SELECT COUNT(*) FROM audit_events WHERE action = 'DELIVERABLES_GENERATED'"
        ).fetchone()[0]


def export_entries(data_root):
    exports = data_root / "exports"
    return sorted(path.name for path in exports.iterdir()) if exports.is_dir() else []


def operation_started_count(data_root, operation):
    path = data_root / "logs" / "workbench.log"
    events = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    return sum(
        event.get("fields", {}).get("message") == "local service call started"
        and event.get("fields", {}).get("operation") == operation
        for event in events
    )


def require_operation_counts(data_root, expected):
    actual = {operation: operation_started_count(data_root, operation) for operation in expected}
    if actual != expected:
        raise RuntimeError(f"workflow operation counts outside explicit actions: {actual}, expected {expected}")
    return actual


def validate_log(data_root, source, expected_operations, expected_operation_counts):
    path = data_root / "logs" / "workbench.log"
    text = path.read_text(encoding="utf-8")
    events = [json.loads(line) for line in text.splitlines() if line.strip()]
    if len(events) < 8:
        raise RuntimeError("workflow native log is incomplete")
    if os.name == "posix" and path.stat().st_mode & 0o777 != 0o600:
        raise RuntimeError("workflow native log is not private")
    messages = [event.get("fields", {}).get("message", "") for event in events]
    if messages.count("workbench starting") != 2:
        raise RuntimeError("workflow restart did not produce two independent starts")
    for operation in expected_operations:
        if not any(
            event.get("fields", {}).get("operation") == operation
            and event.get("fields", {}).get("message") == "local service call succeeded"
            for event in events
        ):
            raise RuntimeError(f"missing successful workflow operation: {operation}")
    require_operation_counts(data_root, expected_operation_counts)
    forbidden = {
        str(source),
        source.name,
        REJECT_REASON,
        CONFIRM_REASON,
        "dangerouslySetInnerHTML",
    }
    for value in forbidden:
        if value and value in text:
            raise RuntimeError("workflow native log contains source or decision content")
    return {"events": len(events), "mode0600": os.name == "posix", "sanitized": True}


def validate_decisions(data_root, incident_id, evidence_id):
    database = data_root / "db" / "dfir.sqlite"
    with sqlite3.connect(database) as connection:
        rows = connection.execute(
            "SELECT status,decision_note,incident_id,attack_mapping_id,finding_id "
            "FROM detection_candidates WHERE evidence_id = ?",
            (evidence_id,),
        ).fetchall()
        linked_incident = connection.execute(
            "SELECT incident_id FROM evidence WHERE id = ?", (evidence_id,)
        ).fetchone()[0]
    confirmed = [row for row in rows if row[0] == "CONFIRMED"]
    rejected = [row for row in rows if row[0] == "REJECTED"]
    if len(confirmed) != 1 or len(rejected) != 1:
        raise RuntimeError("workflow must persist exactly one confirmation and one rejection")
    if any(row[0] != "PENDING" for row in rows if row not in confirmed + rejected):
        raise RuntimeError("workflow produced an unexpected candidate decision")
    if confirmed[0][1] != CONFIRM_REASON or rejected[0][1] != REJECT_REASON:
        raise RuntimeError("workflow decision reasons were not persisted exactly")
    if confirmed[0][2] != incident_id or rejected[0][2] is not None:
        raise RuntimeError("workflow incident linkage is inconsistent with the decision")
    if not confirmed[0][3] or not confirmed[0][4] or rejected[0][3] or rejected[0][4]:
        raise RuntimeError("workflow analytical links do not match the decision")
    if linked_incident != incident_id:
        raise RuntimeError("confirmation did not link the evidence to the incident")
    return {"CONFIRMED": 1, "REJECTED": 1, "PENDING": len(rows) - 2}


def validate_analysis(data_root, evidence_id):
    database = data_root / "db" / "dfir.sqlite"
    with sqlite3.connect(database) as connection:
        rows = connection.execute(
            "SELECT kind,status,item_count FROM analysis_jobs WHERE evidence_id = ?",
            (evidence_id,),
        ).fetchall()
    if len(rows) != 4:
        raise RuntimeError(f"explicit incident analysis must add exactly one job, found {len(rows)}")
    timeline = [row for row in rows if row[0] == "EVTX_TIMELINE"]
    if len(timeline) != 2:
        raise RuntimeError("workflow must contain the seed timeline and the explicit incident analysis")
    if any(row[1] != "COMPLETED" or row[2] != 12 for row in timeline):
        raise RuntimeError("explicit incident analysis did not complete with the expected 12 items")
    return {"jobs": 4, "timelineJobs": 2, "timelineItems": 12, "status": "COMPLETED"}


def validate_response_plan(data_root, incident_id):
    database = data_root / "db" / "dfir.sqlite"
    with sqlite3.connect(database) as connection:
        rows = connection.execute(
            "SELECT id,payload,supersedes FROM analytical_results "
            "WHERE incident_id = ? AND result_type = 'PLAN_ITEM'",
            (incident_id,),
        ).fetchall()
    superseded = {row[2] for row in rows if row[2]}
    current = [row for row in rows if row[0] not in superseded]
    if len(current) != 13:
        raise RuntimeError(f"response plan must contain 13 current items, found {len(current)}")
    entries = {domain: [] for domain in RESPONSE_DOMAINS}
    titles = []
    for _, raw_payload, _ in current:
        payload = json.loads(raw_payload)
        domain = payload.get("domain")
        support = payload.get("support_kind")
        title = payload.get("title")
        if domain not in entries or support not in {"FINDING_BACKED", "GENERAL_RECOMMENDATION"}:
            raise RuntimeError("response plan contains an invalid domain or support kind")
        if not isinstance(title, str) or not title.strip():
            raise RuntimeError("response plan contains an item without a title")
        entries[domain].append(support == "GENERAL_RECOMMENDATION")
        titles.append(title)
    if len(set(titles)) != len(titles):
        raise RuntimeError("response plan fixture titles must be unique")
    coverage = [
        {
            "domain": domain,
            "label": RESPONSE_DOMAIN_LABELS[domain],
            "items": len(entries[domain]),
            "generalItems": sum(entries[domain]),
        }
        for domain in RESPONSE_DOMAINS
    ]
    if any(entry["items"] == 0 for entry in coverage):
        raise RuntimeError("response plan must cover all eight domains")
    return {"itemCount": len(current), "coverageDomains": len(coverage), "coverage": coverage, "titles": titles}


def response_plan_log(plan, reads):
    return {
        "event": "response_plan",
        "itemCount": plan["itemCount"],
        "coverageDomains": plan["coverageDomains"],
        "reads": reads,
    }


def require_read_only_response_controls(nodes):
    for node in nodes:
        role = node.getRoleName().casefold()
        name = (node.name or "").casefold()
        if role in {"check box", "checkbox"}:
            raise RuntimeError("response plan exposed a checkbox")
        if role in {"button", "push button"} and any(
            token in name for token in ("execut", "aplic", "conclu", "marcar", "alterar estado", "verific")
        ):
            raise RuntimeError(f"response plan exposed a mutating control: {node.name}")


def require_response_plan_view(plan):
    native.wait_for("Cobertura por domínio")
    native.wait_for("Itens do plano")
    for entry in plan["coverage"]:
        # WebKit may fold <strong> and the count into one list-item name.
        native.wait_for(entry["label"], contains=True)
        native.wait_for(
            f'{entry["items"]} item(ns) no domínio · '
            f'{entry["generalItems"]} recomendação(ões) geral(is).',
            contains=True,
        )
    missing = [
        title for title in plan["titles"] if native.find(title, contains=True) is None
    ]
    if missing:
        raise RuntimeError(f"response plan did not expose all {plan['itemCount']} current items")
    application = native.application()
    if application is None:
        raise RuntimeError("native workbench accessibility tree disappeared")
    require_read_only_response_controls(native.walk(application))


def select_next_report():
    node = native.wait_for("Entregável")
    subprocess.run(["xdotool", "windowactivate", "--sync", native.window_id()], check=True)
    node.queryComponent().grabFocus()
    time.sleep(0.1)
    subprocess.run(["xdotool", "key", "Down"], check=True)


def main(argv=None):
    args = parse_args(argv)
    import pyatspi as atspi

    native.pyatspi = atspi
    app = native.require_file(args.app)
    dfir_app = native.require_file(args.dfir_app)
    dfir_engine = native.require_file(args.dfir_engine)
    source = native.require_file(args.source_evtx)
    requested_data_root = native.prepare_empty_directory(args.data_root)
    output_dir = native.prepare_empty_directory(args.output_dir)
    if requested_data_root == output_dir or requested_data_root in output_dir.parents or output_dir in requested_data_root.parents:
        raise ValueError("data root and output directory must be separate")
    if requested_data_root == source or requested_data_root in source.parents:
        raise ValueError("the source must remain outside the empty data root")
    (output_dir / "captures").mkdir()
    source_hash = native.sha256_file(source)
    source_size = source.stat().st_size
    env = os.environ.copy()
    if not env.get("DISPLAY"):
        raise RuntimeError("workflow smoke requires an existing X11 display")
    env.update(
        {
            "GDK_BACKEND": "x11",
            "NO_AT_BRIDGE": "0",
            "GTK_A11Y": "atspi",
        }
    )
    xdg_data_home = output_dir / "xdg"
    xdg_data_home.mkdir()
    data_root, seed_env, shell_env = backend_environments(
        env, dfir_app, dfir_engine, requested_data_root, xdg_data_home, args.installed
    )
    seeded = subprocess.run(
        native.bwrap_command(seed_env, dfir_app, "demo", str(source)),
        env=seed_env,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=300,
        check=True,
    )
    seed = json.loads(seeded.stdout)
    incident_id = seed["incident_id"]
    evidence_id = seed["evidence_id"]
    if not incident_id or not evidence_id:
        raise RuntimeError("synthetic seed omitted its persisted identifiers")
    audit_before = audit_generated_count(data_root)
    exports_before = export_entries(data_root)
    process = None

    def launch(stderr_name):
        stderr_path = output_dir / stderr_name
        descriptor = os.open(stderr_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        stderr = os.fdopen(descriptor, "wb")
        child = subprocess.Popen(
            native.bwrap_command(shell_env, app),
            cwd=app.parent,
            env=shell_env,
            stdin=subprocess.DEVNULL,
            stdout=stderr,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        stderr.close()
        return child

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
        process = launch("workflow-shell-stderr.log")
        native.wait_for("Lume | Workbench de análise")
        native.click("Visão geral")
        incident_button = f"Selecionar incidente: {incident_id}"
        evidence_button = f"Selecionar evidência: {evidence_id}"
        native.wait_for(incident_button)
        require_operation_counts(
            data_root, {"incident-list": 1, "incident-evidence": 0, "analyze": 0}
        )
        native.click(incident_button)
        native.wait_for(evidence_button)
        require_operation_counts(
            data_root, {"incident-list": 1, "incident-evidence": 1, "analyze": 0}
        )
        native.click(evidence_button)
        native.wait_for("Executar análise")
        require_operation_counts(
            data_root, {"incident-list": 1, "incident-evidence": 1, "analyze": 0}
        )
        native.click("Executar análise")
        native.wait_for("COMPLETED", contains=True)
        native.wait_for("EVTX_TIMELINE", contains=True)
        require_operation_counts(
            data_root, {"incident-list": 1, "incident-evidence": 1, "analyze": 1}
        )
        captures = [native.capture(output_dir, "workflow-incident-analysis")]

        native.click("Detecções")
        native.wait_for("Revisão REAL", contains=True)
        native.wait_for("PENDING", contains=True)
        native.set_text("Motivo da decisão ou rejeição", REJECT_REASON)
        native.click("Rejeitar com motivo")
        native.wait_for("Decisão REAL registrada: REJECTED", contains=True)
        native.set_text("ID do incidente para confirmação", incident_id)
        native.set_text("Motivo da decisão ou rejeição", CONFIRM_REASON)
        native.click("Confirmar candidato")
        native.wait_for("Decisão REAL registrada: CONFIRMED", contains=True)
        captures.append(native.capture(output_dir, "workflow-candidate-decisions"))

        native.click("Resposta")
        native.wait_for("ID do incidente")
        native.set_text("ID do incidente", incident_id)
        native.click("Carregar plano")
        native.wait_for("Cobertura por domínio")
        response_before = validate_response_plan(data_root, incident_id)
        require_response_plan_view(response_before)
        require_operation_counts(data_root, {"plan-view": 1})
        captures.append(native.capture(output_dir, "workflow-response-plan"))
        print(json.dumps(response_plan_log(response_before, 1), ensure_ascii=False))

        stop(process)
        process = None
        process = launch("workflow-shell-restart-stderr.log")
        native.wait_for("Lume | Workbench de análise")
        native.click("Visão geral")
        native.wait_for(incident_button)
        require_operation_counts(
            data_root, {"incident-list": 2, "incident-evidence": 1, "analyze": 1}
        )
        native.click("Detecções")
        native.wait_for("Decisão REAL registrada: REJECTED", contains=True)
        native.wait_for("Decisão REAL registrada: CONFIRMED", contains=True)

        native.click("Resposta")
        native.wait_for("ID do incidente")
        native.set_text("ID do incidente", incident_id)
        native.click("Carregar plano")
        native.wait_for("Cobertura por domínio")
        response_after = validate_response_plan(data_root, incident_id)
        require_response_plan_view(response_after)
        if response_after != response_before:
            raise RuntimeError("response plan changed across restart without a mutation")
        require_operation_counts(data_root, {"plan-view": 2})
        captures.append(native.capture(output_dir, "workflow-response-plan-restart"))
        print(json.dumps(response_plan_log(response_after, 2), ensure_ascii=False))

        native.click("Relatórios")
        native.wait_for("ID do incidente para a prévia")
        native.set_text("ID do incidente para a prévia", incident_id)
        native.click("Carregar prévia")
        native.wait_for(REPORT_FILES[0], timeout=120, contains=True)
        native.wait_for(
            "Prévia atual e mascarada. Não é um arquivo gravado, manifest ou entregável assinado.",
            contains=True,
        )
        native.wait_for("{EMAIL-1}", contains=True)
        previews = [REPORT_FILES[0]]
        captures.append(native.capture(output_dir, "workflow-preview-e1"))
        for file_name in REPORT_FILES[1:]:
            select_next_report()
            native.wait_for(file_name, timeout=120, contains=True)
            previews.append(file_name)
        captures.append(native.capture(output_dir, "workflow-preview-e5"))
        if previews != REPORT_FILES:
            raise RuntimeError("not all five real deliverables were previewed")
        if export_entries(data_root) != exports_before:
            raise RuntimeError("preview created or changed exported files")
        if audit_generated_count(data_root) != audit_before:
            raise RuntimeError("preview audited a deliverable generation")
        app_pid = native.child_executable_pid(process.pid, app)
        network_sockets = native.socket_counts(app_pid)
        if any(network_sockets.values()):
            raise RuntimeError(
                f"network namespace contains active sockets at final snapshot: {network_sockets}"
            )

        stop(process)
        process = None
        decision_counts = validate_decisions(data_root, incident_id, evidence_id)
        analysis_result = validate_analysis(data_root, evidence_id)
        log_result = validate_log(
            data_root,
            source,
            (
                "incident-list",
                "incident-evidence",
                "analyze",
                "candidates",
                "candidate-confirm",
                "candidate-reject",
                "plan-view",
                "deliverables-preview",
            ),
            {"incident-list": 2, "incident-evidence": 1, "analyze": 1, "plan-view": 2},
        )
        if native.sha256_file(source) != source_hash or source.stat().st_size != source_size:
            raise RuntimeError("source bytes changed during workflow smoke")
        result = {
            "schema": "lume.native-workflow-smoke.v2",
            "installedMode": args.installed,
            "backendOverridesAbsent": backend_overrides_absent(shell_env),
            "incidentAnalysis": analysis_result,
            "incidentOperations": {"incident-list": 2, "incident-evidence": 1, "analyze": 1},
            "incidentSelectionExplicit": True,
            "candidateDecisions": decision_counts,
            "decisionRestartVerified": True,
            "responsePlan": {
                **{key: value for key, value in response_after.items() if key != "titles"},
                "reads": 2,
                "restartVerified": True,
                "readOnly": True,
            },
            "previewDocuments": previews,
            "previewRedacted": True,
            "previewUnsigned": True,
            "previewExportsUnchanged": True,
            "previewGenerationAuditUnchanged": True,
            "captures": captures,
            "networkNamespace": "disabled",
            "networkNamespaceSockets": network_sockets,
            "driver": "AT-SPI focus/actions with verified xdotool text entry",
            "source": {"size": source_size, "sha256": source_hash, "preserved": True},
            "log": log_result,
            "scope": workflow_scope(args.installed),
        }
        native.write_json_new(output_dir / "result.json", result)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    finally:
        stop(process)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as error:
        print(f"workflow native smoke: FAIL: {error}", file=sys.stderr)
        raise SystemExit(1) from error
