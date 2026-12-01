#!/usr/bin/env python3
"""Diagnóstico leve do ambiente de desenvolvimento, sem instalar ferramentas."""

from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tomllib
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.compile(r"\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?")


def command_version(command: list[str]) -> str | None:
    """Return only a version token; never echo command stderr or the environment."""
    if shutil.which(command[0]) is None:
        return None
    try:
        result = subprocess.run(
            command,
            cwd=ROOT,
            env={**os.environ, "LC_ALL": "C", "NO_COLOR": "1"},
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    match = VERSION.search(result.stdout)
    return match.group(0) if match else None


def version_tuple(value: str) -> tuple[int, int, int]:
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?", value)
    if match is None:
        raise ValueError("invalid semantic version")
    return tuple(int(part) for part in match.groups())


def node_engine_supports(actual: str, requirement: str) -> bool:
    """Evaluate only the ^/>=/|| comparators declared by the workbench manifest."""
    actual_version = version_tuple(actual)
    alternatives = [part.strip() for part in requirement.split("||")]
    if not alternatives or any(not part for part in alternatives):
        raise ValueError("invalid Node.js engine declaration")
    for alternative in alternatives:
        if alternative.startswith(">="):
            supported = actual_version >= version_tuple(alternative[2:].strip())
        elif alternative.startswith("^"):
            lower = version_tuple(alternative[1:].strip())
            major, minor, patch = lower
            if major > 0:
                upper = (major + 1, 0, 0)
            elif minor > 0:
                upper = (0, minor + 1, 0)
            else:
                upper = (0, 0, patch + 1)
            supported = lower <= actual_version < upper
        else:
            raise ValueError("unsupported Node.js engine comparator")
        if supported:
            return True
    return False


def workbench_status(lookup: Callable[[list[str]], str | None]) -> tuple[list[str], int, int]:
    manifest = json.loads((ROOT / "apps/lume-workbench/package.json").read_text(encoding="utf-8"))
    node_requirement = manifest["engines"]["node"]
    package_manager = manifest["packageManager"]
    lines: list[str] = []
    errors = 0
    warnings = 0

    node_actual = lookup(["node", "--version"])
    if node_actual is None:
        lines.append("ERROR required Node.js: unavailable; workbench build/QA cannot run")
        errors += 1
    else:
        try:
            supported = node_engine_supports(node_actual, node_requirement)
        except ValueError:
            lines.append("ERROR required Node.js: invalid version or unsupported engines declaration")
            errors += 1
        else:
            if supported:
                lines.append(f"OK required Node.js: {node_actual} (engines {node_requirement})")
            else:
                lines.append(f"ERROR required Node.js: {node_actual} (requires {node_requirement})")
                errors += 1

    pnpm_actual = lookup(["pnpm", "--version"])
    if not package_manager.startswith("pnpm@"):
        lines.append("ERROR required pnpm: invalid packageManager declaration")
        errors += 1
    else:
        pnpm_reference = package_manager.removeprefix("pnpm@")
        try:
            version_tuple(pnpm_reference)
        except ValueError:
            lines.append("ERROR required pnpm: invalid packageManager version")
            errors += 1
            return lines, errors, warnings
        if pnpm_actual is None:
            lines.append("ERROR required pnpm: unavailable; workbench build/QA cannot run")
            errors += 1
        elif pnpm_actual != pnpm_reference:
            lines.append(f"WARN required pnpm: {pnpm_actual} (packageManager {pnpm_reference})")
            warnings += 1
        else:
            lines.append(f"OK required pnpm: {pnpm_actual} (packageManager)")
    return lines, errors, warnings


def recipe_pin(package: str) -> str | None:
    text = (ROOT / "justfile").read_text(encoding="utf-8")
    match = re.search(rf"cargo install --locked {re.escape(package)}@([0-9.]+)", text)
    return match.group(1) if match else None


def main() -> int:
    errors = 0
    warnings = 0
    rust_pin = tomllib.loads((ROOT / "rust-toolchain.toml").read_text(encoding="utf-8"))["toolchain"]["channel"]
    python_reference = tomllib.loads((ROOT / "toolchains.toml").read_text(encoding="utf-8"))["python"]["version"]

    print(f"Host: {platform.system()} {platform.machine()}")

    required = (
        ("rustc", ["rustc", "--version"], rust_pin, True),
        ("cargo", ["cargo", "--version"], None, False),
        ("cargo-nextest", ["cargo", "nextest", "--version"], recipe_pin("cargo-nextest"), False),
    )
    for label, command, reference, strict_version in required:
        actual = command_version(command)
        if actual is None:
            print(f"ERROR required {label}: unavailable")
            errors += 1
        elif reference and actual != reference:
            level = "ERROR" if strict_version else "WARN"
            print(f"{level} required {label}: {actual} (reference {reference})")
            if strict_version:
                errors += 1
            else:
                warnings += 1
        else:
            suffix = f" (reference {reference})" if reference else ""
            print(f"OK required {label}: {actual}{suffix}")

    python_actual = platform.python_version()
    if python_actual == python_reference:
        print(f"OK required Python: {python_actual} (reference {python_reference})")
    else:
        print(f"WARN required Python: {python_actual} (reference {python_reference}); gates apply to the actual interpreter")
        warnings += 1

    workbench_lines, workbench_errors, workbench_warnings = workbench_status(command_version)
    for line in workbench_lines:
        print(line)
    errors += workbench_errors
    warnings += workbench_warnings

    for label, command in (
        ("cargo-audit", ["cargo", "audit", "--version"]),
        ("cargo-deny", ["cargo", "deny", "--version"]),
    ):
        actual = command_version(command)
        reference = recipe_pin(label)
        if actual is None:
            print(f"WARN supply-chain {label}: unavailable; just supply-chain cannot run")
            warnings += 1
        elif reference and actual != reference:
            print(f"WARN supply-chain {label}: {actual} (release-tools {reference})")
            warnings += 1
        else:
            print(f"OK supply-chain {label}: {actual}")

    for label, command in (
        ("just", ["just", "--version"]),
        ("git", ["git", "--version"]),
        ("delta", ["delta", "--version"]),
        ("bacon", ["bacon", "--version"]),
        ("mold", ["mold", "--version"]),
        ("sccache", ["sccache", "--version"]),
    ):
        actual = command_version(command)
        if actual is None:
            print(f"INFO optional {label}: unavailable")
        else:
            print(f"OK optional {label}: {actual}")

    print(f"Doctor: {errors} error(s), {warnings} warning(s); no tools were installed or changed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
