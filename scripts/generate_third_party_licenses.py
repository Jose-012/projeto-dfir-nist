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
MPL_CRATE_NAMES = {"cssparser", "cssparser-macros", "dtoa-short", "option-ext", "selectors"}
NOTICE_PREFIXES = ("license", "licence", "notice", "copying", "copyright")
REACT_REMOVE_SCROLL_BAR_MIT = """MIT License

Copyright (c) 2025 Anton Korzunov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""


def command(*args: str) -> str:
    return subprocess.run(args, cwd=ROOT, check=True, text=True, capture_output=True).stdout.strip()


def notice_files(folder: Path) -> list[Path]:
    return sorted(
        (
            path
            for path in folder.iterdir()
            if path.is_file() and path.name.lower().startswith(NOTICE_PREFIXES)
        ),
        key=lambda path: path.name,
    )


def fenced(text: str) -> str:
    normalized = "\n".join(line.rstrip() for line in text.splitlines()).rstrip()
    longest = max((len(line) - len(line.lstrip("`")) for line in normalized.splitlines()), default=0)
    fence = "`" * max(3, longest + 1)
    return f"{fence}text\n{normalized}\n{fence}"


def json_text(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


def frontend_production_packages() -> list[dict]:
    raw = command("pnpm", "--dir", str(FRONTEND), "list", "--prod", "--json", "--depth", "Infinity")
    projects = json.loads(raw)
    packages: dict[tuple[str, str], Path] = {}

    def walk(node: dict) -> None:
        for name, dependency in node.get("dependencies", {}).items():
            if dependency.get("path"):
                packages[(name, dependency["version"])] = Path(dependency["path"])
            walk(dependency)

    for project in projects if isinstance(projects, list) else [projects]:
        walk(project)
    return [
        {
            "name": name,
            "version": version,
            "path": path,
            "manifest": json.loads((path / "package.json").read_text(encoding="utf-8")),
        }
        for (name, version), path in sorted(packages.items())
    ]


def validate_mpl_packages(packages: list[dict]) -> list[dict]:
    selected = sorted(
        (package for package in packages if "MPL-2.0" in (package.get("license") or "")),
        key=lambda package: (package["name"], package["version"]),
    )
    names = {package["name"] for package in selected}
    if names != MPL_CRATE_NAMES:
        missing = sorted(MPL_CRATE_NAMES - names)
        unexpected = sorted(names - MPL_CRATE_NAMES)
        raise SystemExit(f"MPL inventory mismatch; missing={missing}; unexpected={unexpected}")
    return selected


def missing_frontend_notice(name: str, version: str) -> list[str]:
    if (name, version) != ("react-remove-scroll-bar", "2.3.8"):
        raise SystemExit(f"frontend production package without license/notice file: {name} {version}")
    return [
        "#### Texto MIT upstream documentado",
        "",
        "O tarball instalado não contém arquivo LICENSE/NOTICE autônomo. O manifesto declara MIT e Anton Korzunov como autor. O texto abaixo foi obtido em 2026-12-01 de `https://raw.githubusercontent.com/theKashey/react-remove-scroll-bar/master/LICENSE`; a tag `v2.3.8` não foi encontrada. Essa origem e a revisão do aviso aplicável à versão empacotada permanecem explícitas para a revisão jurídica humana.",
        "",
        fenced(REACT_REMOVE_SCROLL_BAR_MIT),
    ]


def append_notice_files(lines: list[str], files: list[Path]) -> None:
    for path in files:
        lines.extend([f"#### `{path.name}`", "", fenced(path.read_text(encoding="utf-8")), ""])


def render_notices() -> str:
    metadata = json.loads(command("cargo", "metadata", "--locked", "--offline", "--format-version", "1"))
    mpl_packages = validate_mpl_packages(metadata["packages"])
    production = frontend_production_packages()
    direct = set(json.loads((FRONTEND / "package.json").read_text(encoding="utf-8")).get("dependencies", {}))

    canonical_mpl = None
    canonical_source = None
    for package in mpl_packages:
        folder = Path(package["manifest_path"]).parent
        for path in notice_files(folder):
            text = path.read_text(encoding="utf-8")
            if "Mozilla Public License Version 2.0" in text:
                canonical_mpl = text
                canonical_source = f"{package['name']} {package['version']}/{path.name}"
                break
        if canonical_mpl:
            break
    if canonical_mpl is None:
        raise SystemExit("no canonical MPL-2.0 text available in the locked MPL packages")

    fonts = [package for package in production if "OFL-1.1" in str(package["manifest"].get("license", ""))]
    lines = [
        "<!-- doc-type: reference | status: current -->",
        "# Distribution notices e textos de terceiros",
        "",
        "Inventário reproduzível gerado por `scripts/generate_third_party_licenses.py` a partir de `cargo metadata --locked --offline`, do fechamento `pnpm list --prod --json --depth Infinity` e dos arquivos instalados. Não é SBOM, parecer jurídico ou declaração de release. A ADR-0037 delimita um pacote Debian local em validação e inclui estes textos nos recursos; a revisão jurídica humana e a suficiência da composição final continuam pendentes.",
        "",
        "## Cobertura e limites",
        "",
        f"- Sete versões dos cinco nomes MPL-2.0 já excepcionados: {', '.join(sorted(MPL_CRATE_NAMES))}. Cada seção registra versão, autores declarados, repositório, notices disponíveis e origem pública do pacote.",
        f"- {len(production)} pacotes frontend de produção, diretos e transitivos. Dependências somente de desenvolvimento/teste não entram nessa contagem.",
        f"- {len(fonts)} pacotes de fontes OFL-1.1 em produção, com copyrights e textos integralmente reproduzidos abaixo. A OFL histórica de `assets/fonts/` aparece separada porque esse asset não pertence ao runtime Tauri atual.",
        "- Um texto MPL-2.0 canônico é reutilizado somente quando o pacote registry não traz arquivo próprio; a ausência e a origem do texto ficam explícitas. O MIT de `react-remove-scroll-bar` tem tratamento equivalente documentado na sua seção.",
        "- A inclusão de um texto não decide compatibilidade, obrigação de distribuição de código-fonte, seleção entre licenças alternativas ou suficiência do pacote final. Esses pontos exigem revisão jurídica humana antes da distribuição final.",
        "",
        "## Pacotes Rust MPL-2.0",
        "",
    ]
    for package in mpl_packages:
        folder = Path(package["manifest_path"]).parent
        files = notice_files(folder)
        lines.extend(
            [
                f"### {package['name']} {package['version']}",
                "",
                f"- Licença declarada: `{package['license']}`.",
                f"- Autores declarados no manifesto, sem reinterpretação como copyright: `{json_text(package.get('authors', []))}`.",
                f"- Repositório: {package.get('repository') or 'não declarado'}.",
                f"- Origem da versão: `https://crates.io/crates/{package['name']}/{package['version']}`.",
                f"- Arquivos LICENSE/NOTICE/COPYING no pacote registry: `{[path.name for path in files]}`.",
                "",
            ]
        )
        if files:
            append_notice_files(lines, files)
        else:
            lines.extend(
                [
                    "O pacote registry não traz arquivo LICENSE/NOTICE autônomo. O manifesto declara MPL-2.0. O texto canônico abaixo é reproduzido de "
                    f"`{canonical_source}` e não é apresentado como arquivo contido neste pacote.",
                    "",
                    fenced(canonical_mpl),
                    "",
                ]
            )

    lines.extend(["## Fontes OFL-1.1 em produção", "", "| Pacote | Versão | Arquivos de notice |", "| --- | --- | --- |"])
    for package in fonts:
        files = notice_files(package["path"])
        lines.append(f"| `{package['name']}` | {package['version']} | {', '.join(path.name for path in files)} |")

    lines.extend(["", "## Fechamento frontend de produção", ""])
    for package in production:
        name, version, manifest = package["name"], package["version"], package["manifest"]
        files = notice_files(package["path"])
        relation = "direta" if name in direct else "transitiva"
        lines.extend(
            [
                f"### {name} {version}",
                "",
                f"- Dependência de produção {relation}; licença declarada: `{json_text(manifest.get('license'))}`.",
                f"- Autor(es) declarados: `{json_text(manifest.get('author'))}`; contribuidores: `{json_text(manifest.get('contributors'))}`.",
                f"- Repositório/homepage: `{json_text(manifest.get('repository') or manifest.get('homepage'))}`.",
                f"- Arquivos LICENSE/NOTICE/COPYING no pacote instalado: `{[path.name for path in files]}`.",
                "",
            ]
        )
        if files:
            append_notice_files(lines, files)
        else:
            lines.extend(missing_frontend_notice(name, version))
            lines.append("")

    historical = ROOT / "assets/fonts/OFL-IBM-Plex.txt"
    lines.extend(
        [
            "## Asset tipográfico histórico fora do runtime Tauri",
            "",
            "`assets/fonts/IBMPlexSans-Regular.ttf` é um asset histórico, não uma fonte incorporada pelo runtime Tauri atual. Seu aviso é preservado aqui para não perder a distinção entre inventário do repositório e conteúdo de produção.",
            "",
            fenced(historical.read_text(encoding="utf-8")),
            "",
            "## Revisão humana pendente antes de packaging",
            "",
            "Confirmar o conteúdo efetivo do pacote, os notices que precisam acompanhar cada mídia, a disponibilização das formas-fonte cobertas por MPL-2.0, a escolha entre licenças alternativas e os dois casos sem arquivo autônomo no pacote de origem. Este inventário é reproduzível e fecha a coleta prevista, mas não declara conformidade jurídica nem release.",
            "",
        ]
    )
    return "\n".join(lines)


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
    production_count = len(frontend_production_packages())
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
        "- Dependências JavaScript diretas são listadas abaixo a partir dos manifestos instalados. A ADR-0037 delimita um pacote Debian local em validação; a revisão jurídica e a suficiência da composição final continuam pendentes.",
        f"- `docs/DISTRIBUTION_NOTICES.md`, gerado na mesma execução, contém os textos/notices das cinco famílias MPL-2.0, dos {production_count} pacotes frontend de produção (diretos e transitivos) e das fontes OFL. A coleta é reproduzível; revisão jurídica humana e packaging continuam pendentes. Não é SBOM.",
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
    parser.add_argument("--notices-output", type=Path, default=ROOT / "docs/DISTRIBUTION_NOTICES.md")
    args = parser.parse_args()
    content = render()
    notices = render_notices()
    args.output.write_text(content, encoding="utf-8")
    args.notices_output.write_text(notices, encoding="utf-8")
    for path, text in ((args.output, content), (args.notices_output, notices)):
        try:
            shown = path.relative_to(ROOT)
        except ValueError:
            shown = path
        print(f"wrote {shown} ({len(text.splitlines())} lines)")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(error.stderr or str(error), file=sys.stderr)
        raise SystemExit(error.returncode) from error
