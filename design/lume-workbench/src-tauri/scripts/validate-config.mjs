import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const tauriRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(resolve(tauriRoot, "tauri.conf.json"), "utf8"));
const capability = JSON.parse(readFileSync(resolve(tauriRoot, "capabilities/default.json"), "utf8"));

assert.equal(config.app.withGlobalTauri, false, "Global Tauri must remain disabled");
assert.equal(config.bundle.active, false, "Packaging is not authorized in this prototype");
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
console.log("PASS: capability is main-only core:default; packaging is disabled");
