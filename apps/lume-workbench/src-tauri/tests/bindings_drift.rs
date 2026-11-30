use std::fs;

#[test]
fn generated_bindings_match_the_checked_in_file() {
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let expected_path = manifest.join("../src/lib/bindings.ts");
    let directory = tempfile::tempdir().expect("bindings drift test needs a temporary directory");
    let actual_path = directory.path().join("bindings.ts");
    lume_workbench_shell::export_bindings(&actual_path)
        .unwrap_or_else(|error| panic!("bindings export must succeed: {error}"));

    let expected = fs::read_to_string(&expected_path)
        .expect("checked-in bindings must be readable; run the export_bindings example");
    let actual = fs::read_to_string(&actual_path).expect("generated bindings must be readable");
    assert_eq!(
        expected, actual,
        "bindings are stale; run `cargo run -p lume-workbench-shell --example export_bindings`"
    );
}
