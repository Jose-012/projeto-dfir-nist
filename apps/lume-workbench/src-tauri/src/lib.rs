mod backend;
pub mod contracts;

use backend::WorkbenchState;
use contracts::{
    AnalyzeEvidenceRequest, AnalyzeResponseDto, EvidenceDto, ImportEvidenceRequest,
    TimelinePageDto, TimelinePageRequest, WorkbenchStatusDto,
};
use tauri::State;

/// Stable contract version probe. Real import, analysis and timeline commands
/// stay behind the bounded headless adapter and explicit environment configuration.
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WorkbenchState::from_env())
        .invoke_handler(tauri::generate_handler![
            workbench_contract_version,
            workbench_status,
            list_evidence,
            import_evidence,
            analyze_evidence,
            timeline_page
        ])
        .run(tauri::generate_context!())
        .expect("failed to run the Lume workbench shell");
}
