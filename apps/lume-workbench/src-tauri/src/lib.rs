mod backend;
pub mod contracts;
mod logging;
mod markdown_preview;

use backend::WorkbenchState;
use contracts::{
    AnalyzeEvidenceRequest, AnalyzeResponseDto, AuditEventDto, AuditRequest,
    CandidateConfirmOutcomeDto, CandidateDecisionRequest, CandidateListRequest,
    CandidateRejectOutcomeDto, CustodyRequest, CustodyVerificationDto, DeliverablePreviewDto,
    DeliverablePreviewRequest, DetectionCandidateDto, EvidenceDto, ImportEvidenceRequest,
    IncidentDto, IncidentEvidenceRequest, ResponsePlanDto, ResponsePlanRequest, TimelinePageDto,
    TimelinePageRequest, WorkbenchStatusDto,
};
use specta_typescript::Typescript;
use std::path::Path;
use tauri::{Manager, State};
use tauri_specta::{Builder, collect_commands};

/// Stable contract version probe. Real import, analysis, timeline, custody, audit,
/// detection, deliverable preview and response plan commands stay behind the bounded
/// headless adapter and explicit configuration or installed resources.
#[tauri::command]
#[specta::specta]
fn workbench_contract_version() -> &'static str {
    contracts::CONTRACT_VERSION
}

#[tauri::command]
#[specta::specta]
fn workbench_status(state: State<'_, WorkbenchState>) -> WorkbenchStatusDto {
    state.status()
}

#[tauri::command]
#[specta::specta]
async fn list_evidence(
    state: State<'_, WorkbenchState>,
) -> Result<Vec<EvidenceDto>, contracts::CommandError> {
    backend::list_evidence(&state).await
}

#[tauri::command]
#[specta::specta]
async fn list_incidents(
    state: State<'_, WorkbenchState>,
) -> Result<Vec<IncidentDto>, contracts::CommandError> {
    backend::list_incidents(&state).await
}

#[tauri::command]
#[specta::specta]
async fn incident_evidence(
    state: State<'_, WorkbenchState>,
    request: IncidentEvidenceRequest,
) -> Result<Vec<EvidenceDto>, contracts::CommandError> {
    backend::incident_evidence(&state, request).await
}

#[tauri::command]
#[specta::specta]
async fn import_evidence(
    state: State<'_, WorkbenchState>,
    request: ImportEvidenceRequest,
) -> Result<EvidenceDto, contracts::CommandError> {
    backend::import_evidence(&state, request).await
}

#[tauri::command]
#[specta::specta]
async fn analyze_evidence(
    state: State<'_, WorkbenchState>,
    request: AnalyzeEvidenceRequest,
) -> Result<AnalyzeResponseDto, contracts::CommandError> {
    backend::analyze_evidence(&state, request).await
}

#[tauri::command]
#[specta::specta]
async fn timeline_page(
    state: State<'_, WorkbenchState>,
    request: TimelinePageRequest,
) -> Result<TimelinePageDto, contracts::CommandError> {
    backend::timeline_page(&state, request).await
}

#[tauri::command]
#[specta::specta]
async fn custody_verification(
    state: State<'_, WorkbenchState>,
    request: CustodyRequest,
) -> Result<CustodyVerificationDto, contracts::CommandError> {
    backend::custody_verification(&state, request).await
}

#[tauri::command]
#[specta::specta]
async fn audit_events(
    state: State<'_, WorkbenchState>,
    request: AuditRequest,
) -> Result<Vec<AuditEventDto>, contracts::CommandError> {
    backend::audit_events(&state, request).await
}

/// Detection candidates of an evidence. They stay PENDING until the analyst
/// decides; the headless service remains the only authority on that status.
#[tauri::command]
#[specta::specta]
async fn list_candidates(
    state: State<'_, WorkbenchState>,
    request: CandidateListRequest,
) -> Result<Vec<DetectionCandidateDto>, contracts::CommandError> {
    backend::list_candidates(&state, request).await
}

/// Confirms a candidate: creates the ATT&CK mapping, the finding and the IOCs on
/// the informed incident. The reason is mandatory and the incident is required.
#[tauri::command]
#[specta::specta]
async fn confirm_candidate(
    state: State<'_, WorkbenchState>,
    request: CandidateDecisionRequest,
) -> Result<CandidateConfirmOutcomeDto, contracts::CommandError> {
    backend::confirm_candidate(&state, request).await
}

/// Rejects a candidate with a mandatory reason. It creates nothing else and does
/// not need an incident.
#[tauri::command]
#[specta::specta]
async fn reject_candidate(
    state: State<'_, WorkbenchState>,
    request: CandidateDecisionRequest,
) -> Result<CandidateRejectOutcomeDto, contracts::CommandError> {
    backend::reject_candidate(&state, request).await
}

/// Renders one current masked deliverable without writing, signing or returning Markdown/HTML.
#[tauri::command]
#[specta::specta]
async fn deliverable_preview(
    state: State<'_, WorkbenchState>,
    request: DeliverablePreviewRequest,
) -> Result<DeliverablePreviewDto, contracts::CommandError> {
    backend::deliverable_preview(&state, request).await
}

/// Current response plan of one incident: items and per-domain coverage, read
/// through the bounded headless adapter. The DTO carries no decision or state
/// field, because the workbench neither decides nor executes plan actions.
#[tauri::command]
#[specta::specta]
async fn response_plan(
    state: State<'_, WorkbenchState>,
    request: ResponsePlanRequest,
) -> Result<ResponsePlanDto, contracts::CommandError> {
    backend::response_plan(&state, request).await
}

fn specta_builder() -> Builder<tauri::Wry> {
    Builder::new().commands(collect_commands![
        workbench_contract_version,
        workbench_status,
        list_evidence,
        list_incidents,
        incident_evidence,
        import_evidence,
        analyze_evidence,
        timeline_page,
        custody_verification,
        audit_events,
        list_candidates,
        confirm_candidate,
        reject_candidate,
        deliverable_preview,
        response_plan
    ])
}

pub fn export_bindings(path: &Path) -> Result<(), String> {
    specta_builder()
        .export(Typescript::default(), path)
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let specta = specta_builder();
    tauri::Builder::default()
        .setup(|app| {
            let resource_dir = app.path().resource_dir().ok();
            let data_root = app.path().app_data_dir().ok();
            let log_file = logging::init_from_env_or(data_root.as_deref());
            let state = WorkbenchState::from_env_or_installed(
                resource_dir.as_deref(),
                data_root.as_deref(),
            );
            let status = state.status();
            tracing::info!(
                contract = contracts::CONTRACT_VERSION,
                mode = status.mode.as_str(),
                log_file = log_file.is_some(),
                "workbench starting"
            );
            app.manage(state);
            Ok(())
        })
        .invoke_handler(specta.invoke_handler())
        .run(tauri::generate_context!())
        .expect("failed to run the Lume workbench shell");
}
