use crate::contracts;
use crate::contracts::{
    AnalyzeEvidenceRequest, AnalyzeResponseDto, AuditEventDto, AuditRequest, CONTRACT_VERSION,
    CandidateConfirmOutcomeDto, CandidateDecisionRequest, CandidateListRequest,
    CandidateRejectOutcomeDto, CommandError, CustodyRequest, CustodyVerificationDto,
    DeliverableDocumentId, DeliverablePreviewDocumentDto, DeliverablePreviewDto,
    DeliverablePreviewRequest, DetectionCandidateDto, ErrorCode, EvidenceDto,
    ImportEvidenceRequest, IncidentDto, IncidentEvidenceRequest, ResponsePlanCoverageDto,
    ResponsePlanDto, ResponsePlanItemDto, ResponsePlanRequest, TimelinePageDto,
    TimelinePageRequest, WorkbenchStatusDto,
};
use serde::Deserialize;
use serde::de::DeserializeOwned;
use std::{
    ffi::OsString,
    path::{Path, PathBuf},
    process::Stdio,
    time::{Duration, Instant},
};
use tokio::io::AsyncReadExt;

const MAX_STDOUT_BYTES: usize = 64 * 1024 * 1024;
const MAX_PREVIEW_JSON_BYTES: usize = 16 * 1024 * 1024;
const MAX_PREVIEW_TOTAL_BYTES: usize = 5 * 1024 * 1024;
const MAX_STDERR_BYTES: usize = 64 * 1024;
const DEFAULT_TIMEOUT_SECONDS: u64 = 300;
const MAX_TIMEOUT_SECONDS: u64 = 3600;

#[derive(Debug, Clone)]
pub struct HeadlessConfig {
    dfir_app: PathBuf,
    engine: PathBuf,
    data_root: PathBuf,
    timeout: Duration,
}

impl HeadlessConfig {
    fn from_env() -> Result<Self, CommandError> {
        Self::new(
            required_path("LUME_DFIR_APP")?,
            required_path("LUME_DFIR_ENGINE")?,
            required_path("LUME_WORKBENCH_DATA_ROOT")?,
        )
    }

    fn from_installed(resource_dir: &Path, data_root: &Path) -> Result<Self, CommandError> {
        #[cfg(windows)]
        let (app_name, engine_name) = ("dfir-app.exe", "dfir-engine.exe");
        #[cfg(not(windows))]
        let (app_name, engine_name) = ("dfir-app", "dfir-engine");
        Self::new(
            resource_dir.join("bin").join(app_name),
            resource_dir.join("bin").join(engine_name),
            data_root.to_path_buf(),
        )
    }

    fn new(dfir_app: PathBuf, engine: PathBuf, data_root: PathBuf) -> Result<Self, CommandError> {
        if !dfir_app.is_absolute()
            || !engine.is_absolute()
            || !dfir_app.is_file()
            || !engine.is_file()
            || !data_root.is_absolute()
        {
            return Err(unavailable("real backend is not configured"));
        }
        let timeout_seconds = std::env::var("LUME_HEADLESS_TIMEOUT_SECONDS")
            .ok()
            .and_then(|value| value.parse::<u64>().ok())
            .filter(|value| (1..=MAX_TIMEOUT_SECONDS).contains(value))
            .unwrap_or(DEFAULT_TIMEOUT_SECONDS);
        Ok(Self {
            dfir_app,
            engine,
            data_root,
            timeout: Duration::from_secs(timeout_seconds),
        })
    }

    #[cfg(test)]
    fn for_paths(dfir_app: PathBuf, engine: PathBuf, data_root: PathBuf) -> Self {
        Self {
            dfir_app,
            engine,
            data_root,
            timeout: Duration::from_secs(DEFAULT_TIMEOUT_SECONDS),
        }
    }
}

fn required_path(name: &str) -> Result<PathBuf, CommandError> {
    std::env::var_os(name)
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
        .ok_or_else(|| unavailable("real backend is not configured"))
}

#[derive(Debug)]
pub struct WorkbenchState {
    config: Option<HeadlessConfig>,
}

impl WorkbenchState {
    pub fn from_env_or_installed(resource_dir: Option<&Path>, data_root: Option<&Path>) -> Self {
        let explicit_backend = [
            "LUME_DFIR_APP",
            "LUME_DFIR_ENGINE",
            "LUME_WORKBENCH_DATA_ROOT",
        ]
        .into_iter()
        .any(|name| std::env::var_os(name).is_some_and(|value| !value.is_empty()));
        let config = select_config(explicit_backend, HeadlessConfig::from_env, || {
            let (resources, data) = resource_dir
                .zip(data_root)
                .ok_or_else(|| unavailable("real backend is not configured"))?;
            HeadlessConfig::from_installed(resources, data)
        });
        Self { config }
    }

    pub fn status(&self) -> WorkbenchStatusDto {
        WorkbenchStatusDto {
            contract: CONTRACT_VERSION.into(),
            backend_available: self.config.is_some(),
            mode: if self.config.is_some() {
                "real"
            } else {
                "demo"
            }
            .into(),
        }
    }

    fn config(&self) -> Result<&HeadlessConfig, CommandError> {
        self.config
            .as_ref()
            .ok_or_else(|| unavailable("real backend is not configured"))
    }
}

fn select_config(
    explicit_backend: bool,
    explicit: impl FnOnce() -> Result<HeadlessConfig, CommandError>,
    installed: impl FnOnce() -> Result<HeadlessConfig, CommandError>,
) -> Option<HeadlessConfig> {
    if explicit_backend {
        // An invalid explicit configuration must not silently select another backend.
        explicit().ok()
    } else {
        installed().ok()
    }
}

fn error(code: ErrorCode, message: &'static str, retryable: bool) -> CommandError {
    CommandError {
        code,
        message: message.into(),
        retryable,
    }
}

fn unavailable(message: &'static str) -> CommandError {
    error(ErrorCode::Unavailable, message, false)
}

fn internal(message: &'static str) -> CommandError {
    error(ErrorCode::Internal, message, false)
}

#[derive(Debug, PartialEq, Eq)]
struct BoundedOutput {
    bytes: Vec<u8>,
    exceeded: bool,
}

async fn read_bounded<R>(mut reader: R, limit: usize) -> std::io::Result<BoundedOutput>
where
    R: tokio::io::AsyncRead + Unpin,
{
    let mut bytes = Vec::new();
    let mut exceeded = false;
    let mut chunk = [0_u8; 8192];
    loop {
        let read = reader.read(&mut chunk).await?;
        if read == 0 {
            break;
        }
        let remaining = limit.saturating_sub(bytes.len());
        let retained = remaining.min(read);
        bytes.extend_from_slice(&chunk[..retained]);
        exceeded |= retained < read;
    }
    Ok(BoundedOutput { bytes, exceeded })
}

async fn run_headless(
    config: &HeadlessConfig,
    arguments: Vec<OsString>,
    max_stdout_bytes: usize,
) -> Result<Vec<u8>, CommandError> {
    let mut child = tokio::process::Command::new(&config.dfir_app)
        .args(arguments)
        .env("DFIR_DATA_ROOT", &config.data_root)
        .env("DFIR_ENGINE_PATH", &config.engine)
        .env("DFIR_ENGINE_MAX_CONCURRENT_JOBS", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|_| unavailable("local service executable could not be started"))?;
    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| internal("local service stdout is unavailable"))?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| internal("local service stderr is unavailable"))?;
    let stdout_task = tokio::spawn(read_bounded(stdout, max_stdout_bytes));
    let stderr_task = tokio::spawn(read_bounded(stderr, MAX_STDERR_BYTES));

    let status = match tokio::time::timeout(config.timeout, child.wait()).await {
        Ok(result) => result.map_err(|_| internal("local service wait failed"))?,
        Err(_) => {
            let kill_failed = child.kill().await.is_err();
            let stdout_cleanup_failed = stdout_task.await.is_err();
            let stderr_cleanup_failed = stderr_task.await.is_err();
            tracing::warn!(
                kill_failed,
                stdout_cleanup_failed,
                stderr_cleanup_failed,
                "local service timeout cleanup finished"
            );
            return Err(error(
                ErrorCode::Timeout,
                "local service exceeded its time limit",
                true,
            ));
        }
    };
    let stdout = stdout_task
        .await
        .map_err(|_| internal("local service output reader failed"))?
        .map_err(|_| internal("local service output could not be read"))?;
    let stderr = stderr_task
        .await
        .map_err(|_| internal("local service error reader failed"))?
        .map_err(|_| internal("local service diagnostics could not be read"))?;
    if stdout.exceeded || stderr.exceeded {
        return Err(unavailable(
            "local service output exceeded its safety limit",
        ));
    }
    if !status.success() {
        return Err(unavailable(
            "local service rejected or could not complete the request",
        ));
    }
    Ok(stdout.bytes)
}

async fn run_json<T: DeserializeOwned>(
    config: &HeadlessConfig,
    arguments: Vec<OsString>,
) -> Result<T, CommandError> {
    run_json_bounded(config, arguments, MAX_STDOUT_BYTES).await
}

async fn run_json_bounded<T: DeserializeOwned>(
    config: &HeadlessConfig,
    arguments: Vec<OsString>,
    max_stdout_bytes: usize,
) -> Result<T, CommandError> {
    let operation = arguments
        .first()
        .and_then(|value| value.to_str())
        .unwrap_or("unknown")
        .to_owned();
    let started = Instant::now();
    crate::logging::service_started(&operation);
    let result = async {
        let output = run_headless(config, arguments, max_stdout_bytes).await?;
        serde_json::from_slice(&output)
            .map_err(|_| internal("local service returned an invalid response"))
    }
    .await;
    match &result {
        Ok(_) => crate::logging::service_finished(&operation, started.elapsed()),
        Err(error) => crate::logging::service_failed(
            &operation,
            error.code,
            error.retryable,
            started.elapsed(),
        ),
    }
    result
}

fn push_optional(arguments: &mut Vec<OsString>, flag: &str, value: Option<&String>) {
    if let Some(value) = value
        .map(|text| text.trim())
        .filter(|text| !text.is_empty())
    {
        arguments.push(flag.into());
        arguments.push(value.into());
    }
}

fn import_arguments(request: &ImportEvidenceRequest, path: &Path) -> Vec<OsString> {
    let mut arguments = vec![OsString::from("import"), path.as_os_str().to_owned()];
    push_optional(&mut arguments, "--source", request.source.as_ref());
    push_optional(
        &mut arguments,
        "--provided-by",
        request.provided_by.as_ref(),
    );
    push_optional(
        &mut arguments,
        "--collection-method",
        request.collection_method.as_ref(),
    );
    arguments.push("--collection-tool".into());
    arguments.push("Lume Workbench Tauri".into());
    arguments.push("--collection-tool-version".into());
    arguments.push(env!("CARGO_PKG_VERSION").into());
    push_optional(
        &mut arguments,
        "--collected-at",
        request.collected_at.as_ref(),
    );
    push_optional(
        &mut arguments,
        "--authorization",
        request.authorization_reference.as_ref(),
    );
    if request.contains_personal_data {
        arguments.push("--personal-data".into());
    }
    arguments
}

pub async fn list_evidence(state: &WorkbenchState) -> Result<Vec<EvidenceDto>, CommandError> {
    run_json(state.config()?, vec!["evidence-list".into()]).await
}

pub async fn list_incidents(state: &WorkbenchState) -> Result<Vec<IncidentDto>, CommandError> {
    run_json(state.config()?, vec!["incident-list".into()]).await
}

fn incident_evidence_arguments(request: &IncidentEvidenceRequest) -> Vec<OsString> {
    vec![
        "incident-evidence".into(),
        request.incident_id.trim().into(),
    ]
}

pub async fn incident_evidence(
    state: &WorkbenchState,
    request: IncidentEvidenceRequest,
) -> Result<Vec<EvidenceDto>, CommandError> {
    request.validate()?;
    run_json(state.config()?, incident_evidence_arguments(&request)).await
}

pub async fn import_evidence(
    state: &WorkbenchState,
    request: ImportEvidenceRequest,
) -> Result<EvidenceDto, CommandError> {
    request.validate()?;
    let path = PathBuf::from(&request.path);
    if !path.is_absolute() {
        return Err(CommandError::invalid("path must be absolute"));
    }
    let canonical = std::fs::canonicalize(&path)
        .map_err(|_| CommandError::invalid("path must identify an existing local file"))?;
    if !canonical.is_file() {
        return Err(CommandError::invalid("path must identify a regular file"));
    }
    run_json(state.config()?, import_arguments(&request, &canonical)).await
}

fn analyze_arguments(request: &AnalyzeEvidenceRequest) -> Vec<OsString> {
    let arguments = vec![
        "analyze".into(),
        request.evidence_id.clone().into(),
        "--kind".into(),
        request.kind.as_str().into(),
        "--max-output-bytes".into(),
        request
            .max_output_bytes
            .unwrap_or(268_435_456)
            .to_string()
            .into(),
        "--max-items".into(),
        request.max_items.unwrap_or(100_000).to_string().into(),
    ];
    arguments
}

pub async fn analyze_evidence(
    state: &WorkbenchState,
    request: AnalyzeEvidenceRequest,
) -> Result<AnalyzeResponseDto, CommandError> {
    request.validate()?;
    run_json(state.config()?, analyze_arguments(&request)).await
}

fn timeline_arguments(request: &TimelinePageRequest) -> Vec<OsString> {
    let mut arguments = vec![
        "results".into(),
        request.job_id.clone().into(),
        "--offset".into(),
        request.offset.to_string().into(),
        "--limit".into(),
        request.limit.to_string().into(),
    ];
    push_optional(&mut arguments, "--filter", request.filter.as_ref());
    arguments
}

pub async fn timeline_page(
    state: &WorkbenchState,
    request: TimelinePageRequest,
) -> Result<TimelinePageDto, CommandError> {
    request.validate()?;
    run_json(state.config()?, timeline_arguments(&request)).await
}

fn custody_verification_arguments(request: &CustodyRequest) -> Vec<OsString> {
    vec!["custody-verify".into(), request.evidence_id.clone().into()]
}

pub async fn custody_verification(
    state: &WorkbenchState,
    request: CustodyRequest,
) -> Result<CustodyVerificationDto, CommandError> {
    request.validate()?;
    run_json(state.config()?, custody_verification_arguments(&request)).await
}

fn audit_arguments(request: &AuditRequest) -> Vec<OsString> {
    let mut arguments = vec![
        "audit".into(),
        "--limit".into(),
        request.limit.to_string().into(),
    ];
    push_optional(&mut arguments, "--incident", request.incident_id.as_ref());
    arguments
}

pub async fn audit_events(
    state: &WorkbenchState,
    request: AuditRequest,
) -> Result<Vec<AuditEventDto>, CommandError> {
    request.validate()?;
    run_json(state.config()?, audit_arguments(&request)).await
}

fn push_pair(arguments: &mut Vec<OsString>, flag: &str, value: &str) {
    arguments.push(flag.into());
    arguments.push(value.into());
}

fn candidate_list_arguments(request: &CandidateListRequest) -> Vec<OsString> {
    vec!["candidates".into(), request.evidence_id.trim().into()]
}

fn candidate_confirm_arguments(
    request: &CandidateDecisionRequest,
    incident_id: &str,
) -> Vec<OsString> {
    let mut arguments = vec![
        "candidate-confirm".into(),
        request.candidate_id.trim().into(),
    ];
    push_pair(&mut arguments, "--incident", incident_id);
    push_pair(&mut arguments, "--note", request.reason.trim());
    arguments
}

fn candidate_reject_arguments(request: &CandidateDecisionRequest) -> Vec<OsString> {
    let mut arguments = vec![
        "candidate-reject".into(),
        request.candidate_id.trim().into(),
    ];
    push_pair(&mut arguments, "--reason", request.reason.trim());
    arguments
}

/// Candidate fields arrive from the headless service exactly as it persists them.
/// The DTO mirrors every `CandidateView` field and the u64 counter as a JSON number.
pub async fn list_candidates(
    state: &WorkbenchState,
    request: CandidateListRequest,
) -> Result<Vec<DetectionCandidateDto>, CommandError> {
    request.validate()?;
    run_json(state.config()?, candidate_list_arguments(&request)).await
}

pub async fn confirm_candidate(
    state: &WorkbenchState,
    request: CandidateDecisionRequest,
) -> Result<CandidateConfirmOutcomeDto, CommandError> {
    request.validate()?;
    let incident_id = request.incident_for_confirm()?;
    run_json(
        state.config()?,
        candidate_confirm_arguments(&request, incident_id),
    )
    .await
}

pub async fn reject_candidate(
    state: &WorkbenchState,
    request: CandidateDecisionRequest,
) -> Result<CandidateRejectOutcomeDto, CommandError> {
    request.validate()?;
    run_json(state.config()?, candidate_reject_arguments(&request)).await
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct HeadlessRenderedDocument {
    file_name: String,
    title: String,
    content: String,
    #[serde(rename = "source_result_ids")]
    _source_result_ids: Vec<String>,
}

fn deliverable_preview_arguments(request: &DeliverablePreviewRequest) -> Vec<OsString> {
    vec![
        "deliverables-preview".into(),
        request.incident_id.trim().into(),
    ]
}

fn build_deliverable_preview(
    request: DeliverablePreviewRequest,
    documents: Vec<HeadlessRenderedDocument>,
) -> Result<DeliverablePreviewDto, CommandError> {
    if documents.len() != DeliverableDocumentId::ALL.len() {
        return Err(internal(
            "local service returned an invalid deliverable set",
        ));
    }
    let mut seen = std::collections::BTreeSet::new();
    let mut total = 0_usize;
    let mut metadata = Vec::with_capacity(documents.len());
    for document in &documents {
        let id = DeliverableDocumentId::from_file_name(&document.file_name)
            .ok_or_else(|| internal("local service returned an unknown deliverable"))?;
        if !seen.insert(id.file_name()) {
            return Err(internal("local service returned duplicate deliverables"));
        }
        let bytes = document.content.len();
        if bytes > crate::markdown_preview::MAX_DOCUMENT_BYTES {
            return Err(unavailable("deliverable preview exceeds its safety limit"));
        }
        total = total.saturating_add(bytes);
        metadata.push(DeliverablePreviewDocumentDto {
            document: id,
            file_name: document.file_name.clone(),
            title: document.title.clone(),
            source_bytes: bytes as u64,
        });
    }
    if total > MAX_PREVIEW_TOTAL_BYTES {
        return Err(unavailable(
            "deliverable preview documents exceed their combined safety limit",
        ));
    }
    let selected = documents
        .iter()
        .find(|document| document.file_name == request.document.file_name())
        .ok_or_else(|| internal("local service omitted the selected deliverable"))?;
    let blocks = crate::markdown_preview::render_blocks(&selected.content)?;
    Ok(DeliverablePreviewDto {
        incident_id: request.incident_id.trim().into(),
        redacted: true,
        documents: metadata,
        blocks,
    })
}

pub async fn deliverable_preview(
    state: &WorkbenchState,
    request: DeliverablePreviewRequest,
) -> Result<DeliverablePreviewDto, CommandError> {
    request.validate()?;
    let documents = run_json_bounded::<Vec<HeadlessRenderedDocument>>(
        state.config()?,
        deliverable_preview_arguments(&request),
        MAX_PREVIEW_JSON_BYTES,
    )
    .await?;
    tokio::task::spawn_blocking(move || build_deliverable_preview(request, documents))
        .await
        .map_err(|_| internal("deliverable preview worker failed"))?
}

fn plan_view_arguments(request: &ResponsePlanRequest) -> Vec<OsString> {
    vec!["plan-view".into(), request.incident_id.trim().into()]
}

/// The headless `plan-view` keeps the canonical service shape, including the
/// raw payloads and the linkable findings. Only known, bounded keys cross into
/// this DTO: the WebView never receives an arbitrary payload, provenance or
/// finding object.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct HeadlessPlanView {
    items: Vec<HeadlessPlanItem>,
    #[serde(rename = "findings")]
    _findings: Vec<serde::de::IgnoredAny>,
    coverage: Vec<HeadlessDomainCoverage>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct HeadlessPlanItem {
    id: String,
    payload: serde_json::Value,
    // Canonical result-envelope metadata stays at the headless boundary. These
    // fields are deliberately discarded rather than forwarded to the WebView.
    #[serde(rename = "analysis_job_id")]
    _analysis_job_id: serde::de::IgnoredAny,
    #[serde(rename = "confidence")]
    _confidence: serde::de::IgnoredAny,
    #[serde(rename = "correlation_key")]
    _correlation_key: serde::de::IgnoredAny,
    #[serde(rename = "created_at")]
    _created_at: serde::de::IgnoredAny,
    #[serde(rename = "evidence_id")]
    _evidence_id: serde::de::IgnoredAny,
    #[serde(rename = "incident_id")]
    _incident_id: serde::de::IgnoredAny,
    #[serde(rename = "provenance")]
    _provenance: serde::de::IgnoredAny,
    #[serde(rename = "result_type")]
    _result_type: serde::de::IgnoredAny,
    #[serde(rename = "rule_or_model_id")]
    _rule_or_model_id: serde::de::IgnoredAny,
    #[serde(rename = "rule_or_model_version")]
    _rule_or_model_version: serde::de::IgnoredAny,
    #[serde(rename = "supersedes")]
    _supersedes: serde::de::IgnoredAny,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct HeadlessDomainCoverage {
    domain: String,
    label: String,
    items: usize,
    general_items: usize,
}

/// Domain label of a plan item, taken from the same canonical coverage the
/// service produces. An unknown domain fails closed instead of inventing a label.
fn plan_domain_label<'a>(
    coverage: &'a [HeadlessDomainCoverage],
    domain: &str,
) -> Result<&'a str, CommandError> {
    coverage
        .iter()
        .find(|entry| entry.domain == domain)
        .map(|entry| entry.label.as_str())
        .ok_or_else(|| internal("local service returned a plan item with an unknown domain"))
}

fn build_plan_item(
    item: HeadlessPlanItem,
    domain_label: &str,
) -> Result<ResponsePlanItemDto, CommandError> {
    contracts::response_plan_item_from_payload(item.payload, item.id, domain_label)
}

fn build_response_plan(
    request: ResponsePlanRequest,
    view: HeadlessPlanView,
) -> Result<ResponsePlanDto, CommandError> {
    if view.items.len() > contracts::MAX_PLAN_ITEM_COUNT {
        return Err(unavailable("plan item count exceeds its safety limit"));
    }
    if view.coverage.len() > 8 {
        return Err(unavailable("plan domain coverage exceeds its safety limit"));
    }
    let mut items = Vec::with_capacity(view.items.len());
    for item in view.items {
        let label = plan_domain_label(
            &view.coverage,
            contracts::response_plan_payload_domain(&item.payload)?,
        )?;
        items.push(build_plan_item(item, label)?);
    }
    let coverage = view
        .coverage
        .into_iter()
        .map(|entry| {
            if entry.domain.is_empty()
                || entry.domain.len() > 128
                || entry.label.is_empty()
                || entry.label.len() > 256
                || entry.domain.contains('\0')
                || entry.label.contains('\0')
                || entry.general_items > entry.items
            {
                return Err(internal(
                    "local service returned invalid plan domain coverage",
                ));
            }
            Ok(ResponsePlanCoverageDto {
                domain: entry.domain,
                label: entry.label,
                items: entry.items,
                general_items: entry.general_items,
            })
        })
        .collect::<Result<Vec<_>, CommandError>>()?;
    Ok(ResponsePlanDto {
        incident_id: request.incident_id.trim().into(),
        items,
        coverage,
    })
}

pub async fn response_plan(
    state: &WorkbenchState,
    request: ResponsePlanRequest,
) -> Result<ResponsePlanDto, CommandError> {
    request.validate()?;
    let view = run_json::<HeadlessPlanView>(state.config()?, plan_view_arguments(&request)).await?;
    tokio::task::spawn_blocking(move || build_response_plan(request, view))
        .await
        .map_err(|_| internal("response plan worker failed"))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::contracts::AnalysisKind;

    #[test]
    fn deliverable_preview_arguments_and_dto_never_expose_raw_documents() {
        let request = DeliverablePreviewRequest {
            incident_id: "incident-01".into(),
            document: DeliverableDocumentId::E3,
        };
        let arguments = deliverable_preview_arguments(&request);
        assert_eq!(arguments[0], "deliverables-preview");
        assert_eq!(arguments[1], "incident-01");
        assert_eq!(arguments.len(), 2);
        assert!(
            serde_json::from_str::<HeadlessRenderedDocument>(
                r##"{"file_name":"01-relatorio-forense.md","title":"Relatório","content":"# Título","source_result_ids":[],"path":"/private"}"##
            )
            .is_err()
        );

        let documents = DeliverableDocumentId::ALL
            .into_iter()
            .map(|document| HeadlessRenderedDocument {
                file_name: document.file_name().into(),
                title: format!("Documento {:?}", document),
                content: if document == DeliverableDocumentId::E3 {
                    "# Preview\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n".into()
                } else {
                    "# Preview\n".into()
                },
                _source_result_ids: vec!["source-private".into()],
            })
            .collect();
        let preview = build_deliverable_preview(request, documents).expect("typed preview");
        assert_eq!(preview.documents.len(), 5);
        assert_eq!(preview.blocks.len(), 2);
        assert!(preview.redacted);
        let serialized = serde_json::to_string(&preview).expect("serialize preview");
        for forbidden in [
            "source-private",
            "source_result_ids",
            "| --- |",
            "generated_at",
            "dest_url",
            "svg",
        ] {
            assert!(!serialized.contains(forbidden), "leaked {forbidden}");
        }
    }

    #[test]
    fn incident_evidence_arguments_require_an_explicit_identifier() {
        let request = IncidentEvidenceRequest {
            incident_id: " incident --help ".into(),
        };
        assert_eq!(
            incident_evidence_arguments(&request),
            vec![
                OsString::from("incident-evidence"),
                OsString::from("incident --help")
            ]
        );
    }

    #[test]
    fn response_plan_arguments_are_bounded() {
        let request = ResponsePlanRequest {
            incident_id: " incident-demo ".into(),
        };
        assert_eq!(
            plan_view_arguments(&request),
            vec![OsString::from("plan-view"), OsString::from("incident-demo")]
        );
    }

    #[tokio::test]
    async fn response_plan_rejects_blank_incident_before_spawning() {
        let state = WorkbenchState { config: None };
        let error = response_plan(
            &state,
            ResponsePlanRequest {
                incident_id: "  ".into(),
            },
        )
        .await
        .expect_err("blank incident must fail before spawning");
        assert_eq!(error.code, ErrorCode::InvalidRequest);
        assert!(error.message.contains("incident_id"));
    }

    #[test]
    fn response_plan_accepts_only_canonical_headless_item_envelopes() {
        let mut networked = serde_json::json!({
            "items": [{
                "id": "pl-00000001",
                "payload": {},
                "analysis_job_id": null,
                "confidence": null,
                "correlation_key": "plan-correlation",
                "created_at": "2026-12-01T00:00:00Z",
                "evidence_id": null,
                "incident_id": "incident-demo",
                "provenance": { "kind": "SYNTHETIC" },
                "result_type": "PLAN_ITEM",
                "rule_or_model_id": null,
                "rule_or_model_version": null,
                "supersedes": null
            }],
            "findings": [],
            "coverage": []
        });
        let parsed = serde_json::from_value::<HeadlessPlanView>(networked.clone())
            .expect("canonical result metadata must be accepted and ignored");
        assert_eq!(parsed.items.len(), 1);
        assert_eq!(parsed.items[0].id, "pl-00000001");

        networked["items"][0]["unexpected_metadata"] = serde_json::json!("private");
        assert!(serde_json::from_value::<HeadlessPlanView>(networked).is_err());
    }

    #[test]
    fn response_plan_never_exposes_payloads_or_findings_to_the_webview() {
        let view = HeadlessPlanView {
            items: vec![
                HeadlessPlanItem {
                    id: "pl-00000001".into(),
                    payload: serde_json::json!({
                        "domain": "OS_HARDENING",
                        "title": "Isolar estação afetada",
                        "rationale": "Movimento lateral observado",
                        "priority": "P1",
                        "effort": "S",
                        "cost_class": "LOW",
                        "phase": "IMMEDIATE",
                        "precondition": "Acesso administrativo ao console",
                        "postcondition": "Estação isolada da rede produtiva",
                        "verification": "Confirmar que a estação não responde",
                        "support_kind": "FINDING_BACKED",
                        "source": "OBSERVED",
                        "confidence": "MEDIUM",
                        "finding_ids": ["finding-private"],
                        "nist_subcategories": ["DE.CM-01"],
                        "depends_on": [],
                        "internal_note": "not part of the contract"
                    }),
                    ..HeadlessPlanItem::default()
                },
                HeadlessPlanItem {
                    id: "pl-00000002".into(),
                    payload: serde_json::json!({
                        "domain": "AUTENTICACAO_ACESSO",
                        "title": "Revisar contas privilegiadas",
                        "rationale": "Conta administrativa compartilhada",
                        "priority": "P2",
                        "effort": "S",
                        "cost_class": "LOW",
                        "phase": "SHORT_TERM",
                        "precondition": "Inventário de contas",
                        "postcondition": "Contas revisadas",
                        "verification": "Revisar o inventário semanalmente",
                        "support_kind": "GENERAL_RECOMMENDATION",
                        "framework_reference": "PR.AA-01",
                        "regulatory_reference": "Decreto 10.478/2020",
                        "finding_ids": [],
                        "depends_on": []
                    }),
                    ..HeadlessPlanItem::default()
                },
            ],
            _findings: vec![],
            coverage: vec![
                HeadlessDomainCoverage {
                    domain: "OS_HARDENING".into(),
                    label: "Hardening de SO e servidores".into(),
                    items: 1,
                    general_items: 0,
                },
                HeadlessDomainCoverage {
                    domain: "AUTENTICACAO_ACESSO".into(),
                    label: "Autenticação e controle de acesso".into(),
                    items: 1,
                    general_items: 1,
                },
            ],
        };
        // Canonical findings are accepted at the headless boundary and discarded.
        let networked = serde_json::json!({
            "items": [],
            "findings": [{ "id": "finding-object-private", "payload": { "note": "private" } }],
            "coverage": []
        });
        let networked = serde_json::from_value::<HeadlessPlanView>(networked)
            .expect("canonical findings must be accepted and ignored");
        let networked_plan = build_response_plan(
            ResponsePlanRequest {
                incident_id: "incident-demo".into(),
            },
            networked,
        )
        .expect("findings are not part of the IPC DTO");
        assert!(
            !serde_json::to_string(&networked_plan)
                .expect("serialize empty plan")
                .contains("finding-object-private")
        );

        let plan = build_response_plan(
            ResponsePlanRequest {
                incident_id: " incident-demo ".into(),
            },
            view,
        )
        .expect("typed plan");
        assert_eq!(plan.incident_id, "incident-demo");
        assert_eq!(plan.items.len(), 2);
        assert_eq!(plan.items[0].domain_label, "Hardening de SO e servidores");
        assert_eq!(
            plan.items[1].domain_label,
            "Autenticação e controle de acesso"
        );
        assert_eq!(plan.items[1].support_kind, "GENERAL_RECOMMENDATION");
        assert_eq!(plan.items[0].support_kind, "FINDING_BACKED");
        assert_eq!(plan.items[0].finding_ids, ["finding-private"]);
        assert_eq!(plan.coverage.len(), 2);
        let serialized = serde_json::to_string(&plan).expect("serialize plan");
        for forbidden in ["internal_note", "payload", "provenance", "metadata"] {
            assert!(!serialized.contains(forbidden), "leaked {forbidden}");
        }
    }

    #[test]
    fn response_plan_fails_closed_on_unknown_domain_and_oversized_list() {
        let view = HeadlessPlanView {
            items: vec![HeadlessPlanItem {
                id: "pl-00000001".into(),
                payload: serde_json::json!({ "domain": "unknown-domain" }),
                ..HeadlessPlanItem::default()
            }],
            _findings: vec![],
            coverage: vec![HeadlessDomainCoverage {
                domain: "OS_HARDENING".into(),
                label: "Hardening de SO e servidores".into(),
                items: 0,
                general_items: 0,
            }],
        };
        assert!(
            build_response_plan(
                ResponsePlanRequest {
                    incident_id: "incident-demo".into(),
                },
                view
            )
            .is_err()
        );

        let oversized = HeadlessPlanView {
            items: (0..contracts::MAX_PLAN_ITEM_COUNT + 1)
                .map(|index| HeadlessPlanItem {
                    id: format!("pl-{index}"),
                    payload: serde_json::json!({ "domain": "OS_HARDENING" }),
                    ..HeadlessPlanItem::default()
                })
                .collect(),
            _findings: vec![],
            coverage: vec![HeadlessDomainCoverage {
                domain: "OS_HARDENING".into(),
                label: "Hardening de SO e servidores".into(),
                items: 0,
                general_items: 0,
            }],
        };
        assert!(
            build_response_plan(
                ResponsePlanRequest {
                    incident_id: "incident-demo".into(),
                },
                oversized
            )
            .is_err()
        );

        let invalid_coverage = HeadlessPlanView {
            items: vec![],
            _findings: vec![],
            coverage: vec![HeadlessDomainCoverage {
                domain: "OS_HARDENING".into(),
                label: "Hardening de SO e servidores".into(),
                items: 0,
                general_items: 1,
            }],
        };
        assert!(
            build_response_plan(
                ResponsePlanRequest {
                    incident_id: "incident-demo".into(),
                },
                invalid_coverage
            )
            .is_err()
        );
    }

    #[tokio::test]
    async fn incident_evidence_rejects_missing_id_before_spawning() {
        let state = WorkbenchState { config: None };
        let error = incident_evidence(
            &state,
            IncidentEvidenceRequest {
                incident_id: " ".into(),
            },
        )
        .await
        .expect_err("blank incident must fail before backend lookup");
        assert_eq!(error.code, ErrorCode::InvalidRequest);
    }

    #[test]
    fn import_arguments_do_not_flatten_provenance_into_flags() {
        let request = ImportEvidenceRequest {
            path: "/tmp/input.evtx".into(),
            source: Some("workstation --delete".into()),
            provided_by: Some("local analyst".into()),
            collection_method: Some("manual collection".into()),
            collected_at: None,
            authorization_reference: Some("ticket-1".into()),
            contains_personal_data: true,
        };
        let arguments = import_arguments(&request, Path::new("/tmp/input.evtx"));
        assert!(
            arguments
                .windows(2)
                .any(|pair| pair == ["--source", "workstation --delete"])
        );
        assert!(arguments.contains(&"--personal-data".into()));
        assert!(!arguments.contains(&"--source=workstation --delete".into()));
    }

    #[test]
    fn analysis_and_timeline_arguments_preserve_bounds() {
        let analysis = AnalyzeEvidenceRequest {
            evidence_id: "ev-1".into(),
            kind: AnalysisKind::JsonlTimeline,
            max_output_bytes: Some(1024),
            max_items: Some(20_000),
        };
        let arguments = analyze_arguments(&analysis);
        assert!(arguments.contains(&"JSONL_TIMELINE".into()));
        assert!(arguments.contains(&"1024".into()));
        assert!(arguments.contains(&"20000".into()));

        let page = TimelinePageRequest {
            job_id: "job-1".into(),
            offset: 400,
            limit: 200,
            filter: Some("event:4624 user:alice".into()),
        };
        let arguments = timeline_arguments(&page);
        assert!(
            arguments
                .windows(2)
                .any(|pair| pair == ["--filter", "event:4624 user:alice"])
        );
    }

    #[test]
    fn custody_and_audit_arguments_preserve_identifiers_and_limits() {
        let custody = CustodyRequest {
            evidence_id: "evidence --help".into(),
        };
        let arguments = custody_verification_arguments(&custody);
        assert_eq!(arguments[0], "custody-verify");
        assert_eq!(arguments[1], "evidence --help");

        let audit = AuditRequest {
            incident_id: Some("incident --limit".into()),
            limit: 200,
        };
        let arguments = audit_arguments(&audit);
        assert_eq!(arguments[0], "audit");
        assert_eq!(arguments[1], "--limit");
        assert_eq!(arguments[2], "200");
        assert_eq!(arguments[3], "--incident");
        assert_eq!(arguments[4], "incident --limit");
    }

    #[test]
    fn candidate_arguments_stay_separate_from_flags_and_idents() {
        let list = CandidateListRequest {
            evidence_id: " evidence --help ".into(),
        };
        let arguments = candidate_list_arguments(&list);
        assert_eq!(arguments[0], "candidates");
        assert_eq!(arguments[1], "evidence --help");
        assert!(!arguments.contains(&"candidates evidence --help".into()));

        // Confirm: incident required, note carries the analyst reason.
        let confirm = CandidateDecisionRequest {
            candidate_id: " cand-1 ".into(),
            incident_id: Some(" incident --delete ".into()),
            reason: "  Validated against the ticket  ".into(),
        };
        let confirm_arguments = candidate_confirm_arguments(&confirm, "incident --delete");
        assert_eq!(
            confirm_arguments,
            vec![
                OsString::from("candidate-confirm"),
                OsString::from("cand-1"),
                OsString::from("--incident"),
                OsString::from("incident --delete"),
                OsString::from("--note"),
                OsString::from("Validated against the ticket"),
            ]
        );

        // Reject: no incident flag, reason mandatory.
        let reject = CandidateDecisionRequest {
            candidate_id: "cand-1".into(),
            incident_id: None,
            reason: "Duplicate of a confirmed candidate".into(),
        };
        let reject_arguments = candidate_reject_arguments(&reject);
        assert_eq!(
            reject_arguments,
            vec![
                OsString::from("candidate-reject"),
                OsString::from("cand-1"),
                OsString::from("--reason"),
                OsString::from("Duplicate of a confirmed candidate"),
            ]
        );
        assert!(!reject_arguments.contains(&"--incident".into()));
    }

    #[tokio::test]
    async fn candidate_decisions_fail_closed_before_spawning_the_service() {
        // No configured backend: validation must reject before any process runs.
        let state = WorkbenchState { config: None };
        let missing_incident = CandidateDecisionRequest {
            candidate_id: "cand-1".into(),
            incident_id: None,
            reason: "Reviewed against the incident scope".into(),
        };
        let confirm_error = confirm_candidate(&state, missing_incident)
            .await
            .expect_err("confirm without incident must be rejected");
        assert_eq!(confirm_error.code, ErrorCode::InvalidRequest);
        assert_eq!(
            confirm_error.message,
            "incident_id is required to confirm a detection candidate"
        );

        let no_reason = CandidateDecisionRequest {
            candidate_id: "cand-1".into(),
            incident_id: None,
            reason: "  ".into(),
        };
        let reject_error = reject_candidate(&state, no_reason)
            .await
            .expect_err("reject without a reason must be rejected");
        assert_eq!(reject_error.code, ErrorCode::InvalidRequest);
        assert_eq!(reject_error.message, "reason must contain 3 to 4000 bytes");

        let bad_evidence = CandidateListRequest {
            evidence_id: "ev\0-1".into(),
        };
        let list_error = list_candidates(&state, bad_evidence)
            .await
            .expect_err("nul byte must be rejected");
        assert_eq!(list_error.code, ErrorCode::InvalidRequest);
        assert!(!list_error.message.contains('\0'));

        let unconfigured = CandidateListRequest {
            evidence_id: "ev-1".into(),
        };
        let unconfigured_error = list_candidates(&state, unconfigured)
            .await
            .expect_err("no configured backend must be reported");
        assert_eq!(unconfigured_error.code, ErrorCode::Unavailable);
        assert_eq!(unconfigured_error.message, "real backend is not configured");
    }

    #[tokio::test]
    async fn bounded_reader_discards_excess_without_growing_output() {
        let input = vec![b'x'; 20_000];
        let output = read_bounded(&input[..], 1024).await.unwrap();
        assert_eq!(output.bytes.len(), 1024);
        assert!(output.exceeded);
        let exact = read_bounded(&input[..1024], 1024).await.unwrap();
        assert!(!exact.exceeded);
    }

    #[cfg(unix)]
    #[test]
    fn service_logs_omit_process_paths_payloads_and_stderr() {
        use std::os::unix::fs::PermissionsExt;
        use tracing_subscriber::layer::SubscriberExt as _;

        let dir = tempfile::tempdir().expect("dir");
        let script = dir.path().join("synthetic-service.sh");
        std::fs::write(
            &script,
            "#!/bin/sh\nprintf '%s\\n' '/private/evidence.evtx child stderr job-secret authorization-reference' >&2\nexit 1\n",
        )
        .expect("script");
        let mut permissions = std::fs::metadata(&script).expect("metadata").permissions();
        permissions.set_mode(0o700);
        std::fs::set_permissions(&script, permissions).expect("permissions");
        let config = HeadlessConfig::for_paths(
            script,
            dir.path().join("unused-engine"),
            dir.path().join("private-evidence"),
        );
        let log =
            crate::logging::RotatingLog::open(&dir.path().join("logs"), 4096, 2).expect("log");
        let subscriber = tracing_subscriber::registry().with(
            tracing_subscriber::fmt::layer()
                .json()
                .with_ansi(false)
                .with_writer(log),
        );
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("runtime");
        let result = tracing::subscriber::with_default(subscriber, || {
            runtime.block_on(run_json::<serde_json::Value>(
                &config,
                vec!["evidence-list".into()],
            ))
        });
        assert_eq!(
            result.expect_err("nonzero status").code,
            ErrorCode::Unavailable
        );
        let text =
            std::fs::read_to_string(dir.path().join("logs").join(crate::logging::LOG_FILE_NAME))
                .expect("read log");
        assert!(text.contains("evidence-list"));
        assert!(text.contains("Unavailable"));
        for forbidden in [
            "/private/evidence.evtx",
            "child stderr",
            "job-secret",
            "authorization-reference",
            "private-evidence",
            "synthetic-service.sh",
        ] {
            assert!(!text.contains(forbidden), "log leaked {forbidden}");
        }
    }

    #[test]
    fn synthetic_config_does_not_expose_paths_in_status() {
        let state = WorkbenchState {
            config: Some(HeadlessConfig::for_paths(
                "/private/dfir-app".into(),
                "/private/dfir-engine".into(),
                "/private/evidence".into(),
            )),
        };
        let status = state.status();
        assert_eq!(status.mode, "real");
        let serialized = serde_json::to_string(&status).unwrap();
        assert!(!serialized.contains("/private"));
    }

    #[test]
    fn installed_config_uses_bundled_binaries_and_private_app_data() {
        let dir = tempfile::tempdir().expect("dir");
        let bin = dir.path().join("bin");
        std::fs::create_dir(&bin).expect("bin");
        #[cfg(windows)]
        let (app_name, engine_name) = ("dfir-app.exe", "dfir-engine.exe");
        #[cfg(not(windows))]
        let (app_name, engine_name) = ("dfir-app", "dfir-engine");
        std::fs::write(bin.join(app_name), b"synthetic app").expect("app");
        std::fs::write(bin.join(engine_name), b"synthetic engine").expect("engine");
        let data_root = dir.path().join("private-data");
        let config = select_config(
            false,
            || panic!("explicit env must not be read"),
            || HeadlessConfig::from_installed(dir.path(), &data_root),
        )
        .expect("installed synthetic layout");
        assert_eq!(config.dfir_app, bin.join(app_name));
        assert_eq!(config.engine, bin.join(engine_name));
        assert_eq!(config.data_root, data_root);
    }

    #[test]
    fn installed_config_fails_closed_without_bundled_binaries() {
        let dir = tempfile::tempdir().expect("dir");
        let error = HeadlessConfig::from_installed(dir.path(), &dir.path().join("data"))
            .expect_err("missing installed binaries must be rejected");
        assert_eq!(error.code, ErrorCode::Unavailable);
        assert_eq!(error.message, "real backend is not configured");
        assert!(!error.message.contains("dfir-app"));
        assert!(
            !error
                .message
                .contains(dir.path().to_string_lossy().as_ref())
        );
    }

    #[test]
    fn invalid_explicit_config_never_falls_back_to_installed_resources() {
        let config = select_config(
            true,
            || Err(unavailable("explicit configuration rejected")),
            || panic!("installed fallback must not be read"),
        );
        assert!(config.is_none());
    }
}
