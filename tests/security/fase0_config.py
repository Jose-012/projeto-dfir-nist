from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
cargo = (ROOT / "Cargo.toml").read_text(encoding="utf-8")
config = (ROOT / "src/config.rs").read_text(encoding="utf-8")
# ADR-0035: a interface Tauri não expõe rotas HTTP. O check cobre a camada
# de serviço e o registro de comandos IPC que substituíram a antiga UI.
service = (ROOT / "src/service/mod.rs").read_text(encoding="utf-8")
tauri_lib = (ROOT / "apps/lume-workbench/src-tauri/src/lib.rs").read_text(encoding="utf-8")
migration = (ROOT / "migrations/0003_local_forensic_scope.sql").read_text(encoding="utf-8")

for obsolete in ["argon2 =", "axum-extra =", "getrandom =", "axum =", "askama =", "tower-http ="]:
    assert obsolete not in cargo, f"obsolete dependency remains: {obsolete}"
for obsolete in ["DFIR_HTTPS", "DFIR_ALLOW_INSECURE_HTTP", "DFIR_BOOTSTRAP_PASSWORD", "DFIR_BIND"]:
    assert obsolete not in config, f"obsolete configuration remains: {obsolete}"
for obsolete in ["/login", "/logout", "/admin/", "/audit/verify"]:
    assert obsolete not in service and obsolete not in tauri_lib, f"obsolete/mutating local route remains: {obsolete}"
for obsolete in ["CREATE TABLE IF NOT EXISTS users", "CREATE TABLE IF NOT EXISTS sessions", "CREATE TABLE IF NOT EXISTS incident_access"]:
    assert obsolete not in migration, f"obsolete access schema remains: {obsolete}"
# ADR-0035: não há bind HTTP nem listener IPC de rede. A shell Tauri usa
# comandos locais e subprocessos, sem abrir porta em loopback ou outra interface.
assert "bind" not in config.lower(), "no HTTP bind configuration should remain in a binary with no server"
assert 'runtime' in config
print("local forensic security config: PASS")
