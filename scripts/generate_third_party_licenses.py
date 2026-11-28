#!/usr/bin/env python3
"""Generate the third-party inventory from locked Rust and frontend metadata."""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "apps/lume-workbench"


def command(*args: str) -> str:
    return subprocess.run(args, cwd=ROOT, check=True, text=True, capture_output=True).stdout.strip()


def render() -> str:
    lock_bytes = (ROOT / "Cargo.lock").read_bytes()
    lock_hash = hashlib.sha256(lock_bytes).hexdigest()
    metadata = json.loads(command("cargo", "metadata", "--locked", "--offline", "--format-version", "1"))
    packages = sorted(metadata["packages"], key=lambda item: (item["name"], item["version"], item["id"]))
    workspace = set(metadata["workspace_members"])
    third_party = [package for package in packages if package["id"] not in workspace]
    missing = [f"{package['name']} {package['version']}" for package in third_party if not package.get("license")]
    if missing:
        raise SystemExit("third-party packages without declared license: " + ", ".join(missing))

    direct: dict[tuple[str, str], str] = {}
    by_id = {package["id"]: package for package in packages}
    for member in workspace:
        package = by_id[member]
        for dependency in package["dependencies"]:
            if dependency.get("path") is not None:
                continue
            candidates = [
                candidate
                for candidate in packages
                if candidate["name"] == dependency["name"] and candidate["id"] not in workspace
            ]
            if len(candidates) == 1:
                candidate = candidates[0]
                direct[(candidate["name"], candidate["version"])] = candidate["license"]

    frontend_manifest = json.loads((FRONTEND / "package.json").read_text(encoding="utf-8"))
    frontend_dependencies: list[tuple[str, str, str]] = []
    for name in sorted(frontend_manifest.get("dependencies", {})):
        package_path = FRONTEND / "node_modules" / name / "package.json"
        if not package_path.is_file():
            raise SystemExit(f"frontend package metadata missing: {package_path}; run pnpm install first")
        package = json.loads(package_path.read_text(encoding="utf-8"))
        frontend_dependencies.append((name, package["version"], str(package.get("license", "NOT DECLARED"))))

    license_counts = collections.Counter(package["license"] for package in third_party)
    lines = [
        "<!-- doc-type: reference | status: current -->",
        "# Third-party licenses",
        "",
        "As dependências devem ser inventariadas a partir do `Cargo.lock`, do `pnpm-lock.yaml` e do inventário de componentes do release. Este arquivo é gerado por `scripts/generate_third_party_licenses.py`; a conferência jurídica antes de distribuir continua obrigatória.",
        "",
        f"> **Atualização 2026-11-28 (ADR-0035):** inventário gerado por `cargo metadata --locked --offline --format-version 1` ({command('cargo', '--version')}, {command('rustc', '--version')}). São {len(packages)} pacotes Rust, {len(workspace)} do workspace e {len(third_party)} de terceiros. SHA-256 do `Cargo.lock`: `{lock_hash}`. A licença de cada pacote é o campo `license` do manifesto; os textos de licença não foram revisados nesta geração. SBOM permanece fora do escopo (ADR-0028).",
        "",
        "## Assets tipográficos e frontend fora do `Cargo.lock`",
        "",
        "- **IBM Plex Sans Regular 3.006**, copyright 2017 IBM Corp., **SIL Open Font License 1.1**, Reserved Font Name `Plex`. O asset histórico e sua licença estão em `assets/fonts/`; ele não pertence mais ao runtime Egui.",
        "- **Source Sans 3 Variable** e **IBM Plex Mono**, distribuídos pelos pacotes npm `@fontsource-variable/source-sans-3` e `@fontsource/ibm-plex-mono`, usam **SIL Open Font License 1.1**. Os arquivos e avisos ficam nos pacotes instalados e no lock pnpm.",
        "- Dependências JavaScript diretas são listadas abaixo a partir dos manifestos instalados. O inventário completo de distribuição deve ser revisto quando packaging for ativado; `bundle.active` continua `false`.",
        "",
        "## Ferramentas explicitamente rejeitadas como componentes do produto",
        "",
        "**Hayabusa** e **Chainsaw** não fazem parte do produto e não devem ser adicionados a manifests, inventário de componentes, fixtures ou pacotes distribuídos sem nova decisão arquitetural e revisão jurídica aplicável.",
        "",
        "A razão técnica registrada na ADR-0002 é preservar a possibilidade de distribuição comercial e licenciamento próprio, reduzir supply chain e evitar incorporar regras ou artefatos de terceiros sem necessidade demonstrada.",
        "",
        "## Dependências Rust diretas já inventariadas",
        "",
    ]
    for (name, version), license_name in sorted(direct.items()):
        lines.append(f"- {name} {version} - {license_name}.")
    lines.extend(
        [
            "- dfir-app, dfir-engine, dfir-protocol e lume-workbench-shell 0.1.0 - código próprio, Apache-2.0.",
            "- cargo-audit, cargo-deny, cargo-nextest e just - ferramentas de desenvolvimento e release, fora do lock e do runtime.",
            "",
            "## Dependências frontend diretas já inventariadas",
            "",
        ]
    )
    for name, version, license_name in frontend_dependencies:
        lines.append(f"- `{name}` {version} - {license_name}.")
    lines.extend(
        [
            "",
            "## Resumo por licença Rust",
            "",
            "As expressões abaixo são declarações SPDX dos manifests. Quando há alternativas, a escolha e a revisão jurídica permanecem responsabilidade do release. Nenhuma contagem inclui os quatro pacotes do workspace.",
            "",
            "| Licença (expressão SPDX declarada) | Pacotes |",
            "| --- | ---: |",
        ]
    )
    for license_name, count in sorted(license_counts.items(), key=lambda item: (-item[1], item[0])):
        lines.append(f"| {license_name} | {count} |")
    lines.extend(
        [
            "",
            f"## Inventário do `Cargo.lock` ({len(packages)} pacotes)",
            "",
            "Crate, versão, licença declarada e origem, ordenados por nome e versão.",
            "",
            "| Crate | Versão | Licença | Origem |",
            "| --- | --- | --- | --- |",
        ]
    )
    for package in packages:
        origin = "workspace" if package["id"] in workspace else "crates.io"
        lines.append(f"| {package['name']} | {package['version']} | {package.get('license') or 'NOT DECLARED'} | {origin} |")
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "LICENSES_THIRD_PARTY.md")
    args = parser.parse_args()
    content = render()
    args.output.write_text(content, encoding="utf-8")
    print(f"wrote {args.output.relative_to(ROOT)} ({len(content.splitlines())} lines)")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(error.stderr or str(error), file=sys.stderr)
        raise SystemExit(error.returncode) from error
