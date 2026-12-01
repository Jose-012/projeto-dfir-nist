use crate::{
    application::engine,
    config::AppConfig,
    error::{AppError, AppResult},
    infrastructure::storage::StoragePaths,
    persistence::{audit, db},
    service::{self, AppServices},
};
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Copy)]
pub enum CommandOutput {
    EngineSmoke { messages: usize },
}

/// Texto de saída dos subcomandos de CLI. Antes desta migração (v6.4.5) isto
/// era renderizado por um template Askama (`templates/cli/engine-smoke.txt`);
/// Askama só existia neste binário por causa do escaping automático em
/// contexto HTML que o template do frontend precisava (`templates/html/`), e
/// esse frontend não existe mais (ADR-0017). Manter uma dependência de
/// compilação de templates para uma única linha de texto sem HTML deixou de
/// ter a necessidade demonstrada que `AGENTS.md`/`CONVENTIONS.md` exigem —
/// por isso ela foi removida, não só desviada.
pub fn render_output(output: CommandOutput) -> AppResult<String> {
    match output {
        CommandOutput::EngineSmoke { messages } => Ok(format!(
            "Engine sandbox smoke: {messages} mensagens recebidas.\n"
        )),
    }
}

// ---------------------------------------------------------------------------
// Modo headless (F1-34, ADR-0019): adaptador FINO sobre `service::*`, usado
// para testes ponta a ponta e CI. Não duplica regra de negócio, não tem TUI e
// escreve JSON em stdout (logs vão para stderr).
// ---------------------------------------------------------------------------

/// Monta os mesmos `AppServices` que a GUI monta em `gui/backend.rs`.
pub async fn build_services(config: &AppConfig, paths: &StoragePaths) -> AppResult<AppServices> {
    let url = format!("sqlite://{}", paths.db.join("dfir.sqlite").display());
    let pool = db::connect(&url).await?;
    db::migrate_with_backup(&pool, &paths.backups, config.min_free_disk_bytes).await?;
    Ok(AppServices {
        db: pool,
        paths: paths.clone(),
        engine: engine::EngineRunnerConfig::from_config(config),
    })
}

fn to_json<T: Serialize>(value: &T) -> AppResult<String> {
    serde_json::to_string_pretty(value)
        .map_err(|error| AppError::Config(format!("could not serialize output: {error}")))
}

pub async fn headless_import(
    config: &AppConfig,
    paths: &StoragePaths,
    source: &Path,
    provenance: &service::provenance::EvidenceProvenance,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let evidence = service::import_evidence_with_provenance(
        &services,
        source,
        config.max_upload_bytes as u64,
        provenance,
    )
    .await?;
    to_json(&evidence)
}

const MAX_PREVIEW_DOCUMENT_BYTES: usize = 1024 * 1024;
const MAX_PREVIEW_TOTAL_BYTES: usize = 5 * 1024 * 1024;
const MAX_PREVIEW_JSON_BYTES: usize = 16 * 1024 * 1024;

fn preview_json_within_limit(json: String) -> AppResult<String> {
    if json.len() > MAX_PREVIEW_JSON_BYTES {
        return Err(AppError::Config(
            "deliverable preview JSON exceeds its safety limit".into(),
        ));
    }
    Ok(json)
}

fn serialize_deliverable_preview(
    documents: &[service::deliverables::RenderedDocument],
) -> AppResult<String> {
    let mut total = 0_usize;
    for document in documents {
        let bytes = document.content.len();
        if bytes > MAX_PREVIEW_DOCUMENT_BYTES {
            return Err(AppError::Config(
                "deliverable preview document exceeds its safety limit".into(),
            ));
        }
        total = total.saturating_add(bytes);
    }
    if total > MAX_PREVIEW_TOTAL_BYTES {
        return Err(AppError::Config(
            "deliverable preview documents exceed their combined safety limit".into(),
        ));
    }
    preview_json_within_limit(to_json(&documents)?)
}

/// Pré-visualização mascarada e transitória: usa o mesmo render canônico, mas
/// não aceita saída, chave ou desligamento da redação e não grava nem audita.
pub async fn headless_deliverables_preview(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let preview = service::deliverables::preview(
        &services,
        incident_id,
        service::deliverables::RenderOptions::default(),
    )
    .await?;
    serialize_deliverable_preview(&preview.documents)
}

/// Gera os entregáveis de um incidente. Sem `out`, usa a pasta de
/// exportações da aplicação.
pub async fn headless_deliverables(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: &str,
    out: Option<&Path>,
    options: service::deliverables::RenderOptions,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let out_dir = out.unwrap_or(paths.exports.as_path());
    let generated =
        service::deliverables::generate(&services, incident_id, out_dir, options).await?;
    to_json(&generated)
}

/// Gera, assina e reverifica os entregáveis antes da auditoria. A resposta
/// contém somente a chave pública necessária para a verificação offline.
pub async fn headless_deliverables_signed(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: &str,
    out: Option<&Path>,
    options: service::deliverables::RenderOptions,
    private_key: &Path,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let out_dir = out.unwrap_or(paths.exports.as_path());
    let generated = service::deliverables::generate_signed(
        &services,
        incident_id,
        out_dir,
        options,
        private_key,
    )
    .await?;
    let public_key = service::deliverables::public_key_hex(private_key, &services.paths)?;
    let verification = service::deliverables::verify_directory(&generated.output_dir, &public_key)?;
    to_json(&serde_json::json!({
        "output_dir": generated.output_dir,
        "generated_at": generated.generated_at,
        "files": generated.files,
        "public_key": public_key,
        "public_key_id": verification.public_key_id,
    }))
}

/// Verificação offline: não abre banco, engine nem rede.
pub fn headless_verify_deliverables(
    output_dir: &Path,
    expected_public_key: &str,
) -> AppResult<String> {
    to_json(&service::deliverables::verify_directory(
        output_dir,
        expected_public_key,
    )?)
}

/// Incidente de demonstração (F1-11): importa o `.evtx`, executa as análises
/// reais do engine e registra o cenário BEC sintético num incidente novo.
pub async fn headless_demo(
    config: &AppConfig,
    paths: &StoragePaths,
    evtx: &Path,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let report = service::demo::seed(&services, evtx, config.max_upload_bytes as u64, true).await?;
    to_json(&report)
}

pub async fn headless_evidence_list(config: &AppConfig, paths: &StoragePaths) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::list_evidence(&services).await?)
}

/// Lista incidentes persistidos; não cria nem escolhe um incidente pelo chamador.
pub async fn headless_incident_list(config: &AppConfig, paths: &StoragePaths) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::list_incidents(&services).await?)
}

/// Vincula uma evidência a um incidente (F1-19).
pub async fn headless_link_evidence(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
    incident_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::link_evidence_to_incident(&services, evidence_id, incident_id).await?)
}

/// Lista as evidências vinculadas a um incidente (F1-19).
pub async fn headless_incident_evidence(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::evidence_for_incident(&services, incident_id).await?)
}

/// Cadeia de custódia de uma evidência (F1-24).
pub async fn headless_custody(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    sqlx::query_scalar::<_, String>("SELECT id FROM evidence WHERE id=?")
        .bind(evidence_id)
        .fetch_optional(&services.db)
        .await?
        .ok_or_else(|| AppError::NotFound("evidence not found".into()))?;
    to_json(&audit::list_custody(&services.db, evidence_id).await?)
}

/// Resultado da verificação real da cadeia de custódia de uma evidência.
/// As entradas retornadas são as mesmas usadas pela visão de custódia; o
/// booleano vem exclusivamente de `audit::verify_custody`.
#[derive(Debug, serde::Serialize)]
pub struct CustodyVerification {
    pub evidence_id: String,
    pub intact: bool,
    pub entries: Vec<audit::CustodyEntry>,
}

/// Verifica hashes, sequência e âncora da custódia sem alterar a evidência.
pub async fn headless_custody_verify(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    sqlx::query_scalar::<_, String>("SELECT id FROM evidence WHERE id=?")
        .bind(evidence_id)
        .fetch_optional(&services.db)
        .await?
        .ok_or_else(|| AppError::NotFound("evidence not found".into()))?;
    let entries = audit::list_custody(&services.db, evidence_id).await?;
    let intact = audit::verify_custody(&services.db, evidence_id).await?;
    to_json(&CustodyVerification {
        evidence_id: evidence_id.to_string(),
        intact,
        entries,
    })
}

/// Eventos de auditoria (F1-24), opcionalmente filtrados por incidente.
pub async fn headless_audit(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: Option<&str>,
    limit: u64,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&audit::list_events(&services.db, incident_id, limit).await?)
}

pub async fn headless_analyze(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
    kind: &str,
    max_output_bytes: Option<u64>,
    max_items: Option<u64>,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let response =
        service::analyze(&services, evidence_id, kind, max_output_bytes, max_items).await?;
    to_json(&response)
}

/// Cancela a análise vigente da evidência; o job persistido recebe CANCELLED.
pub async fn headless_cancel_analysis(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::cancel_active_analysis(&services, evidence_id).await?)
}

/// Roda as regras de detecção e grava os candidatos pendentes.
pub async fn headless_detect(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::detection::run_detection(&services, evidence_id).await?)
}

pub async fn headless_candidates(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
    status: Option<&str>,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::detection::list_candidates(&services, evidence_id, status).await?)
}

pub async fn headless_candidate_confirm(
    config: &AppConfig,
    paths: &StoragePaths,
    candidate_id: &str,
    incident_id: &str,
    note: Option<&str>,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(
        &service::detection::confirm_candidate(&services, candidate_id, incident_id, note).await?,
    )
}

pub async fn headless_candidate_reject(
    config: &AppConfig,
    paths: &StoragePaths,
    candidate_id: &str,
    reason: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    service::detection::reject_candidate(&services, candidate_id, reason).await?;
    to_json(&serde_json::json!({ "candidate_id": candidate_id, "status": "REJECTED" }))
}

pub async fn headless_results(
    config: &AppConfig,
    paths: &StoragePaths,
    job_id: &str,
    offset: u64,
    limit: u64,
    filter: Option<&str>,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::timeline_page(&services, job_id, offset, limit, filter, true).await?)
}

pub async fn headless_findings(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::evidence_analytical_results(&services, evidence_id).await?)
}

/// Plano de fortalecimento vigente de um incidente (F1-29, RF-052):
/// `service::plan::plan_view` inteiro — itens, achados ligáveis e cobertura.
/// Adaptador fino de leitura: não cria, altera nem executa nada.
pub async fn headless_plan_view(
    config: &AppConfig,
    paths: &StoragePaths,
    incident_id: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    to_json(&service::plan::plan_view(&services, incident_id).await?)
}

/// Descarte local explícito. Como na GUI, exige o nome EXATO do arquivo.
pub async fn headless_destroy(
    config: &AppConfig,
    paths: &StoragePaths,
    evidence_id: &str,
    confirm_filename: &str,
) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let evidence = service::list_evidence(&services)
        .await?
        .into_iter()
        .find(|item| item.id == evidence_id)
        .ok_or_else(|| AppError::NotFound("evidence not found".into()))?;
    if evidence.original_filename != confirm_filename {
        return Err(AppError::Config(
            "--confirm-filename must be the exact original filename of the evidence".into(),
        ));
    }
    service::destroy_evidence(&services, evidence_id).await?;
    to_json(&serde_json::json!({ "evidence_id": evidence_id, "status": "DESTROYED" }))
}

/// Relatório de diagnóstico em JSON (ADR-0022). Sem nomes de arquivo nem
/// mensagens de erro: pode ser anexado a um pedido de suporte.
pub async fn headless_diagnostics(config: &AppConfig, paths: &StoragePaths) -> AppResult<String> {
    let services = build_services(config, paths).await?;
    let settings = serde_json::json!({
        "data_root": config.data_root,
        "engine_present": config.engine_path.is_file(),
        "max_upload_bytes": config.max_upload_bytes,
        "min_free_disk_bytes": config.min_free_disk_bytes,
        "engine_max_memory_bytes": config.engine_max_memory_bytes,
    });
    to_json(&service::diagnostics_report(&services.db, paths, settings).await?)
}

pub async fn engine_smoke(config: &AppConfig, paths: &StoragePaths) -> AppResult<String> {
    let input_dir = paths.logical_path("staging/engine-smoke/input")?;
    let output_dir = paths.logical_path("staging/engine-smoke/output")?;
    std::fs::create_dir_all(&input_dir)?;
    std::fs::create_dir_all(&output_dir)?;
    let request = engine::new_request(
        "probe.evtx".into(),
        65_536,
        100,
        dfir_protocol::ANALYSIS_KIND_EVTX_TIMELINE,
    );
    let runner = engine::EngineRunnerConfig::from_config(config);
    let messages = engine::run_process_smoke(request, &input_dir, &output_dir, &runner)
        .await
        .map_err(|error| AppError::Engine(error.to_string()))?;
    let marker = output_dir.join("process-smoke-ok.txt");
    if !marker.is_file() {
        return Err(AppError::Engine(
            "process smoke did not produce the expected output marker".into(),
        ));
    }
    render_output(CommandOutput::EngineSmoke {
        messages: messages.message_count,
    })
}

#[cfg(test)]
mod tests {
    use super::{
        CommandOutput, MAX_PREVIEW_DOCUMENT_BYTES, MAX_PREVIEW_JSON_BYTES, MAX_PREVIEW_TOTAL_BYTES,
        build_services, headless_custody_verify, headless_deliverables,
        headless_deliverables_preview, headless_import, headless_incident_list,
        preview_json_within_limit, render_output, serialize_deliverable_preview,
    };
    use crate::service::deliverables::RenderOptions;
    use crate::{config::AppConfig, infrastructure::storage::StoragePaths, service};
    use std::{path::PathBuf, time::Duration};

    fn test_config(root: &std::path::Path) -> AppConfig {
        AppConfig {
            data_root: root.to_path_buf(),
            engine_path: PathBuf::from("dfir-engine"),
            engine_max_line_bytes: 1024 * 1024,
            engine_timeout: Duration::from_secs(5),
            engine_max_concurrent_jobs: 1,
            engine_max_memory_bytes: 0,
            max_upload_bytes: 1024 * 1024,
            min_free_disk_bytes: 0,
            engine_sandbox: None,
        }
    }

    #[tokio::test]
    async fn import_subcommand_records_the_declared_provenance_and_only_that() {
        let root = tempfile::tempdir().expect("temporary directory");
        let paths = StoragePaths::from_root(root.path());
        paths.ensure().expect("storage layout");
        let config = test_config(root.path());
        let input = tempfile::tempdir().expect("input directory");
        let file = input.path().join("Security.evtx");
        std::fs::write(&file, b"conteudo").expect("write sample");

        // Sem flags: nada é inventado.
        let json = headless_import(
            &config,
            &paths,
            &file,
            &service::provenance::EvidenceProvenance::default(),
        )
        .await
        .expect("import without provenance");
        let value: serde_json::Value = serde_json::from_str(&json).expect("json");
        assert_eq!(value["source"], "NOT_PROVIDED");
        assert!(value["collected_at"].is_null());
        assert_eq!(value["contains_personal_data"], false);

        // Com flags: o que foi declarado.
        let json = headless_import(
            &config,
            &paths,
            &file,
            &service::provenance::EvidenceProvenance {
                source: Some("servidor FS02".into()),
                provided_by: Some("TI do cliente".into()),
                collected_at: Some("2026-09-30".into()),
                authorization_reference: Some("Ofício 123/2026".into()),
                contains_personal_data: true,
                ..Default::default()
            },
        )
        .await
        .expect("import with provenance");
        let value: serde_json::Value = serde_json::from_str(&json).expect("json");
        assert_eq!(value["source"], "servidor FS02");
        assert_eq!(value["provided_by"], "TI do cliente");
        assert_eq!(value["collected_at"], "2026-09-30");
        assert_eq!(value["contains_personal_data"], true);

        // Data inválida falha em vez de gravar lixo.
        assert!(
            headless_import(
                &config,
                &paths,
                &file,
                &service::provenance::EvidenceProvenance {
                    collected_at: Some("ontem".into()),
                    ..Default::default()
                },
            )
            .await
            .is_err()
        );
    }

    #[tokio::test]
    async fn incident_list_subcommand_does_not_create_or_infer_incidents() {
        let root = tempfile::tempdir().expect("temporary directory");
        let paths = StoragePaths::from_root(root.path());
        paths.ensure().expect("storage layout");
        let config = test_config(root.path());
        let empty = headless_incident_list(&config, &paths)
            .await
            .expect("empty incident list");
        let empty: serde_json::Value = serde_json::from_str(&empty).expect("empty json");
        assert_eq!(empty.as_array().map(Vec::len), Some(0));

        let services = build_services(&config, &paths).await.expect("services");
        let retained = service::create_incident(&services, "Incidente explícito")
            .await
            .expect("retained incident");
        let deleted = service::create_incident(&services, "Incidente deletado")
            .await
            .expect("deleted incident");
        service::delete_incident(&services, &deleted.id)
            .await
            .expect("delete incident");
        let json = headless_incident_list(&config, &paths)
            .await
            .expect("incident list");
        let rows: Vec<serde_json::Value> = serde_json::from_str(&json).expect("incident json");
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0]["id"], retained.id);
        assert_eq!(rows[0]["name"], "Incidente explícito");
    }

    #[tokio::test]
    async fn custody_verify_subcommand_returns_real_entries_and_integrity() {
        let root = tempfile::tempdir().expect("temporary directory");
        let paths = StoragePaths::from_root(root.path());
        paths.ensure().expect("storage layout");
        let config = test_config(root.path());
        let input = tempfile::tempdir().expect("input directory");
        let file = input.path().join("Security.evtx");
        std::fs::write(&file, b"conteudo").expect("write sample");
        let imported = headless_import(
            &config,
            &paths,
            &file,
            &service::provenance::EvidenceProvenance::default(),
        )
        .await
        .expect("import evidence");
        let imported: serde_json::Value = serde_json::from_str(&imported).expect("import json");
        let evidence_id = imported["id"].as_str().expect("evidence id");

        let verification = headless_custody_verify(&config, &paths, evidence_id)
            .await
            .expect("verify custody");
        let verification: serde_json::Value =
            serde_json::from_str(&verification).expect("verification json");
        assert_eq!(verification["evidence_id"], evidence_id);
        assert_eq!(verification["intact"], true);
        assert_eq!(verification["entries"].as_array().map(Vec::len), Some(1));
        assert_eq!(verification["entries"][0]["action"], "IMPORTED");
        assert!(
            headless_custody_verify(&config, &paths, "missing-evidence")
                .await
                .is_err()
        );
    }

    #[tokio::test]
    async fn deliverables_subcommand_writes_the_files_and_defaults_to_the_exports_folder() {
        let root = tempfile::tempdir().expect("temporary directory");
        let paths = StoragePaths::from_root(root.path());
        paths.ensure().expect("storage layout");
        let config = test_config(root.path());
        let services = build_services(&config, &paths).await.expect("services");
        let incident = service::create_incident(&services, "Incidente CLI")
            .await
            .expect("incident");

        let out = tempfile::tempdir().expect("output directory");
        let json = headless_deliverables(
            &config,
            &paths,
            &incident.id,
            Some(out.path()),
            RenderOptions::default(),
        )
        .await
        .expect("deliverables");
        let value: serde_json::Value = serde_json::from_str(&json).expect("json output");
        assert_eq!(value["files"].as_array().map(Vec::len), Some(7));
        let dir = PathBuf::from(value["output_dir"].as_str().expect("output_dir"));
        assert!(dir.join("01-relatorio-forense.md").is_file());
        assert!(dir.join("caminho-critico.svg").is_file());
        assert!(dir.join("manifest.json").is_file());

        // Sem --out: a pasta de exportações da aplicação.
        let json = headless_deliverables(
            &config,
            &paths,
            &incident.id,
            None,
            RenderOptions::default(),
        )
        .await
        .expect("deliverables in exports");
        let value: serde_json::Value = serde_json::from_str(&json).expect("json output");
        let dir = PathBuf::from(value["output_dir"].as_str().expect("output_dir"));
        assert_eq!(
            dir.parent()
                .map(|parent| parent.canonicalize().expect("canonical")),
            Some(paths.exports.canonicalize().expect("canonical"))
        );

        // Incidente inexistente falha em vez de gerar documentos vazios.
        assert!(
            headless_deliverables(
                &config,
                &paths,
                "nao-existe",
                Some(out.path()),
                RenderOptions::default(),
            )
            .await
            .is_err()
        );
    }

    #[tokio::test]
    async fn deliverables_preview_matches_export_bytes_without_writing_or_auditing() {
        let root = tempfile::tempdir().expect("temporary directory");
        let paths = StoragePaths::from_root(root.path());
        paths.ensure().expect("storage layout");
        let config = test_config(root.path());
        let services = build_services(&config, &paths).await.expect("services");
        let incident = service::create_incident(&services, "Incidente preview CLI")
            .await
            .expect("incident");
        service::findings::create_finding(
            &services,
            &incident.id,
            &service::findings::FindingInput {
                kind: "OTHER".into(),
                title: "Conta comprometida".into(),
                severity: "HIGH".into(),
                basis: "logon de joao.silva@empresa.com.br de 198.51.100.4".into(),
                confidence: "HIGH".into(),
                ..Default::default()
            },
        )
        .await
        .expect("finding with synthetic personal data");
        let audit_before = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM audit_events WHERE action = 'DELIVERABLES_GENERATED'",
        )
        .fetch_one(&services.db)
        .await
        .expect("audit count before preview");
        let exports_before = std::fs::read_dir(&paths.exports)
            .expect("exports directory")
            .count();

        let json = headless_deliverables_preview(&config, &paths, &incident.id)
            .await
            .expect("deliverables preview");
        if let Some(path) = std::env::var_os("LUME_PREVIEW_CANONICAL_JSON") {
            std::fs::write(path, &json).expect("write canonical smoke JSON outside the repository");
        }
        #[derive(serde::Deserialize)]
        struct PreviewDocument {
            file_name: String,
            content: String,
        }
        let documents: Vec<PreviewDocument> =
            serde_json::from_str(&json).expect("preview documents");
        assert_eq!(documents.len(), 5);
        assert!(json.len() <= MAX_PREVIEW_JSON_BYTES);
        let text = documents
            .iter()
            .map(|document| document.content.as_str())
            .collect::<Vec<_>>()
            .join("\n");
        assert!(!text.contains("joao.silva@empresa.com.br"));
        assert!(!text.contains("198.51.100.4"));
        assert!(text.contains("{EMAIL-1}") && text.contains("{IP-1}"));
        let audit_after = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM audit_events WHERE action = 'DELIVERABLES_GENERATED'",
        )
        .fetch_one(&services.db)
        .await
        .expect("audit count after preview");
        assert_eq!(audit_before, audit_after);
        assert_eq!(
            std::fs::read_dir(&paths.exports)
                .expect("exports directory")
                .count(),
            exports_before
        );

        let out = tempfile::tempdir().expect("output directory");
        let generated = service::deliverables::generate(
            &services,
            &incident.id,
            out.path(),
            RenderOptions::default(),
        )
        .await
        .expect("canonical generation after preview");
        for document in documents {
            let bytes = std::fs::read(generated.output_dir.join(document.file_name))
                .expect("canonical document bytes");
            assert_eq!(bytes, document.content.as_bytes());
        }
    }

    #[test]
    fn deliverables_preview_limits_accept_the_ceiling_and_reject_one_byte_more() {
        fn document(bytes: usize) -> service::deliverables::RenderedDocument {
            service::deliverables::RenderedDocument {
                file_name: service::deliverables::FILE_E1,
                title: "Preview",
                content: "x".repeat(bytes),
                source_result_ids: vec![],
            }
        }

        assert!(serialize_deliverable_preview(&[document(MAX_PREVIEW_DOCUMENT_BYTES)]).is_ok());
        assert!(
            serialize_deliverable_preview(&[document(MAX_PREVIEW_DOCUMENT_BYTES + 1)]).is_err()
        );
        let combined = vec![document(MAX_PREVIEW_TOTAL_BYTES / 6 + 1); 6];
        assert!(serialize_deliverable_preview(&combined).is_err());
        assert!(preview_json_within_limit("x".repeat(MAX_PREVIEW_JSON_BYTES)).is_ok());
        assert!(preview_json_within_limit("x".repeat(MAX_PREVIEW_JSON_BYTES + 1)).is_err());
    }

    #[test]
    fn engine_smoke_output_reports_the_message_count() {
        let output = render_output(CommandOutput::EngineSmoke { messages: 3 }).expect("renders");
        assert_eq!(output, "Engine sandbox smoke: 3 mensagens recebidas.\n");
    }
}
