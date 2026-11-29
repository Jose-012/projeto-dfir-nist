mod backend;
pub mod contracts;
mod logging;

use backend::WorkbenchState;
use contracts::{
    AnalyzeEvidenceRequest, AnalyzeResponseDto, AuditEventDto, AuditRequest, CustodyRequest,
    CustodyVerificationDto, EvidenceDto, ImportEvidenceRequest, TimelinePageDto,
    TimelinePageRequest, WorkbenchStatusDto,
};
use tauri::State;

/// Stable contract version probe. Real import, analysis, timeline, custody and
/// audit commands stay behind the bounded headless adapter and explicit configuration.
#[tauri::command]
fn workbench_contract_version() -> &'static str {
    contracts::CONTRACT_VERSION
}

#[tauri::command]
fn workbench_status(state: State<'_, WorkbenchState>) -> WorkbenchStatusDto {
    state.status()
}

#[tauri::command]
async fn list_evidence(
    state: State<'_, WorkbenchState>,
) -> Result<Vec<EvidenceDto>, contracts::CommandError> {
    backend::list_evidence(&state).await
}

#[tauri::command]
async fn import_evidence(
    state: State<'_, WorkbenchState>,
    request: ImportEvidenceRequest,
) -> Result<EvidenceDto, contracts::CommandError> {
    backend::import_evidence(&state, request).await
}

#[tauri::command]
async fn analyze_evidence(
    state: State<'_, WorkbenchState>,
    request: AnalyzeEvidenceRequest,
) -> Result<AnalyzeResponseDto, contracts::CommandError> {
    backend::analyze_evidence(&state, request).await
}

#[tauri::command]
async fn timeline_page(
    state: State<'_, WorkbenchState>,
    request: TimelinePageRequest,
) -> Result<TimelinePageDto, contracts::CommandError> {
    backend::timeline_page(&state, request).await
}

#[tauri::command]
async fn custody_verification(
    state: State<'_, WorkbenchState>,
    request: CustodyRequest,
) -> Result<CustodyVerificationDto, contracts::CommandError> {
    backend::custody_verification(&state, request).await
}

#[tauri::command]
async fn audit_events(
    state: State<'_, WorkbenchState>,
    request: AuditRequest,
) -> Result<Vec<AuditEventDto>, contracts::CommandError> {
    backend::audit_events(&state, request).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let log_file = logging::init_from_env();
    let state = WorkbenchState::from_env();
    let status = state.status();
    tracing::info!(
        contract = contracts::CONTRACT_VERSION,
        mode = status.mode.as_str(),
        log_file = log_file.is_some(),
        "workbench starting"
    );
    tauri::Builder::default()
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            workbench_contract_version,
            workbench_status,
            list_evidence,
            import_evidence,
            analyze_evidence,
            timeline_page,
            custody_verification,
            audit_events
        ])
        .run(tauri::generate_context!())
        .expect("failed to run the Lume workbench shell");
}
