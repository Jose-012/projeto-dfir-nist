#!/usr/bin/env python3
"""Assemble file parts without buffering the complete artifact in memory."""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import sys
import tempfile
from collections.abc import Iterable, Sequence
from pathlib import Path

CHUNK_SIZE = 64 * 1024
PROJECT_ROOT = Path(__file__).resolve().parents[1]
SHA256_PATTERN = re.compile(r"^[0-9a-fA-F]{64}$")


class AtomicWriteError(ValueError):
    """A write was rejected before replacing the requested target."""


def _resolve_target(root: Path, target: str) -> Path:
    relative = Path(target)
    if relative.is_absolute() or ".." in relative.parts:
        raise AtomicWriteError("target must be a relative path without '..'")

    unresolved = root / relative
    if unresolved.is_symlink():
        raise AtomicWriteError("target must not be a symlink")

    resolved = unresolved.resolve(strict=False)
    try:
        resolved.relative_to(root)
    except ValueError as error:
        raise AtomicWriteError("target escapes the project root") from error
    return resolved


def atomic_write(
    parts: Iterable[str | os.PathLike[str]],
    target: str,
    *,
    sha256: str | None = None,
    root: str | os.PathLike[str] | None = None,
) -> dict[str, int | str]:
    """Write parts to a temporary sibling, verify, then atomically rename."""
    if sha256 is not None and not SHA256_PATTERN.fullmatch(sha256):
        raise AtomicWriteError("sha256 must contain exactly 64 hexadecimal characters")

    trusted_root = Path(root) if root is not None else PROJECT_ROOT
    trusted_root = trusted_root.resolve(strict=True)
    destination = _resolve_target(trusted_root, target)
    destination.parent.mkdir(parents=True, exist_ok=True)

    digest = hashlib.sha256()
    byte_count = 0
    temporary_name: str | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w+b",
            prefix=".atomic-write-",
            dir=destination.parent,
            delete=False,
        ) as temporary:
            temporary_name = temporary.name
            for part in parts:
                with Path(part).open("rb") as source:
                    while chunk := source.read(CHUNK_SIZE):
                        digest.update(chunk)
                        temporary.write(chunk)
                        byte_count += len(chunk)
            temporary.flush()
            os.fsync(temporary.fileno())

        actual_sha256 = digest.hexdigest()
        if sha256 is not None and actual_sha256 != sha256.lower():
            raise AtomicWriteError(
                f"sha256 mismatch: expected {sha256.lower()}, got {actual_sha256}"
            )

        if destination.is_symlink():
            raise AtomicWriteError("target became a symlink before replacement")
        os.replace(temporary_name, destination)
        temporary_name = None
        return {"bytes": byte_count, "sha256": actual_sha256}
    finally:
        if temporary_name is not None:
            try:
                Path(temporary_name).unlink()
            except FileNotFoundError:
                pass


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", help="target path relative to the trusted root")
    parser.add_argument("parts", nargs="+", help="input parts concatenated in order")
    parser.add_argument("--root", default=str(PROJECT_ROOT), help="trusted target root")
    parser.add_argument("--sha256", help="expected SHA-256 of all concatenated bytes")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    arguments = _parser().parse_args(argv)
    try:
        result = atomic_write(
            arguments.parts,
            arguments.target,
            sha256=arguments.sha256,
            root=arguments.root,
        )
    except (AtomicWriteError, OSError) as error:
        print(f"atomic write failed: {error}", file=sys.stderr)
        return 1
    print(
        f"Wrote {result['bytes']} bytes to {arguments.target} "
        f"(sha256={result['sha256']})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
