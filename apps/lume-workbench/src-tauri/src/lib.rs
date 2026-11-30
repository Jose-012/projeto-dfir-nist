mod backend;
pub mod contracts;
mod logging;

use backend::WorkbenchState;
use contracts::{
    AnalyzeEvidenceRequest, AnalyzeResponseDto, AuditEventDto, AuditRequest, CustodyRequest,
    CustodyVerificationDto, EvidenceDto, ImportEvidenceRequest, TimelinePageDto,
    TimelinePageRequest, WorkbenchStatusDto,
};
use specta_typescript::Typescript;
use std::path::Path;
use tauri::State;
use tauri_specta::{Builder, collect_commands};

/// Stable contract version probe. Real import, analysis, timeline, custody and
/// audit commands stay behind the bounded headless adapter and explicit configuration.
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

fn specta_builder() -> Builder<tauri::Wry> {
    Builder::new().commands(collect_commands![
        workbench_contract_version,
        workbench_status,
        list_evidence,
        import_evidence,
        analyze_evidence,
        timeline_page,
        custody_verification,
        audit_events
    ])
}

pub fn export_bindings(path: &Path) -> Result<(), String> {
    specta_builder()
        .export(Typescript::default(), path)
        .map_err(|error| error.to_string())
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
    let specta = specta_builder();
    tauri::Builder::default()
        .manage(state)
        .invoke_handler(specta.invoke_handler())
        .run(tauri::generate_context!())
        .expect("failed to run the Lume workbench shell");
}
