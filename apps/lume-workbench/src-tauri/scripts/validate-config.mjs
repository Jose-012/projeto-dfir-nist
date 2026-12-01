import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const tauriRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(resolve(tauriRoot, "tauri.conf.json"), "utf8"));
const packageConfig = JSON.parse(readFileSync(resolve(tauriRoot, "tauri.package.conf.json"), "utf8"));
const capability = JSON.parse(readFileSync(resolve(tauriRoot, "capabilities/default.json"), "utf8"));

assert.equal(config.app.withGlobalTauri, false, "Global Tauri must remain disabled");
assert.equal(config.bundle.active, false, "Packaging must remain explicit opt-in during normal gates");
assert.deepEqual(config.bundle.targets, ["deb"], "The first package target must be deb only");
assert.equal(config.bundle.resources, undefined, "Normal gates must not require release binaries");
assert.equal(config.bundle.licenseFile, "../../../LICENSE", "The project license must be packaged");
assert.equal(packageConfig.bundle.active, true, "The package overlay must enable bundling");
assert.deepEqual(packageConfig.bundle.targets, ["deb"], "The package overlay must target deb only");
assert.deepEqual(
  packageConfig.bundle.resources,
  {
    "../../../target/release/dfir-app": "bin/dfir-app",
    "../../../target/release/dfir-engine": "bin/dfir-engine",
    "../../../LICENSE": "licenses/LICENSE",
    "../../../LICENSES_THIRD_PARTY.md": "licenses/LICENSES_THIRD_PARTY.md",
    "../../../docs/DISTRIBUTION_NOTICES.md": "licenses/DISTRIBUTION_NOTICES.md",
  },
  "Installed binaries and notices must use the documented package overlay layout",
);
for (const destination of Object.values(packageConfig.bundle.resources)) {
  assert.equal(isAbsolute(destination), false, "Resource destinations must be relative");
  assert.equal(destination.split("/").includes(".."), false, "Resource destinations cannot traverse");
}
assert.equal(config.plugins?.updater, undefined, "Updater must remain disabled");
assert.equal(packageConfig.plugins?.updater, undefined, "Package overlay must not enable updater");
assert.deepEqual(capability.windows, ["main"], "Capability must be limited to main");
assert.deepEqual(capability.permissions, ["core:default"], "Only core defaults are allowed");
assert.equal(config.build.devUrl, "http://127.0.0.1:4173", "Dev server must use loopback");
assert.match(config.app.security.csp, /script-src 'self';/, "Production scripts must be local");
assert.doesNotMatch(config.app.security.csp, /script-src[^;]*unsafe-inline/, "Production inline scripts are forbidden");
assert.doesNotMatch(config.app.security.csp, /https?:\/\/(?!ipc\.localhost)/, "No remote production origin is allowed");
assert.match(config.app.security.devCsp, /ws:\/\/127\.0\.0\.1:4173/, "HMR must be limited to the local Vite port");

const distIndex = resolve(tauriRoot, config.build.frontendDist, "index.html");
assert.ok(existsSync(distIndex), `Missing frontend build: ${distIndex}`);
const html = readFileSync(distIndex, "utf8");
assert.doesNotMatch(html, /(?:src|href)=["']https?:\/\//, "Built HTML must not load remote assets");

console.log("PASS: local frontend build exists and contains no remote assets");
console.log("PASS: production CSP forbids inline scripts and remote origins");
console.log("PASS: capability is main-only core:default; opt-in deb overlay uses local resources without updater");
