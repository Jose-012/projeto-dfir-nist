use std::path::PathBuf;

fn main() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../src/lib/bindings.ts");
    if let Err(error) = lume_workbench_shell::export_bindings(&path) {
        eprintln!("failed to export bindings: {error}");
        std::process::exit(1);
    }
}
