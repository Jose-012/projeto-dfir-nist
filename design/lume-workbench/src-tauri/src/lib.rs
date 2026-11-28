pub mod contracts;

/// Version probe only. Engine and persistence commands are intentionally absent
/// until the corresponding Rust vertical slices pass their gates.
#[tauri::command]
fn workbench_contract_version() -> &'static str {
    contracts::CONTRACT_VERSION
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![workbench_contract_version])
        .run(tauri::generate_context!())
        .expect("failed to run the Lume workbench shell");
}
