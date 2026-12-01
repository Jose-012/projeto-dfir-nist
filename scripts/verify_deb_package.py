#!/usr/bin/env python3
"""Inspect a Debian package without installing it or using sudo.

The package and output paths must be absolute. The archive-relative resource
prefix and shell path are explicit because they depend on the bundle layout.
Only dpkg-deb --fsys-tarfile is invoked, and extraction uses tarfile's data
filter after all archive paths and required component metadata pass validation.

For the confirmed Tauri layout, pass --resource-prefix "usr/lib/Lume Workbench"
and --shell-path "usr/bin/lume-workbench-shell". Both remain explicit CLI
arguments so the verifier does not infer another bundle's installation layout.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import stat
import subprocess
import sys
import tarfile
import tempfile


EXECUTABLE_RESOURCES = ("bin/dfir-app", "bin/dfir-engine")
LICENSE_RESOURCES = (
    "licenses/LICENSE",
    "licenses/LICENSES_THIRD_PARTY.md",
    "licenses/DISTRIBUTION_NOTICES.md",
)


class VerificationError(RuntimeError):
    pass


def relative_archive_path(value, label):
    if not value:
        raise VerificationError(f"{label} must not be empty")
    path = PurePosixPath(value)
    if path.is_absolute() or ".." in path.parts:
        raise VerificationError(f"{label} must be relative and free of traversal")
    normalized = path.as_posix()
    if normalized in ("", "."):
        raise VerificationError(f"{label} must name a file or directory")
    return normalized


def required_components(resource_prefix, shell_path):
    prefix = relative_archive_path(resource_prefix, "resource prefix")
    shell = relative_archive_path(shell_path, "shell path")
    components = {shell: "executable"}
    for suffix in EXECUTABLE_RESOURCES:
        components[f"{prefix}/{suffix}"] = "executable"
    for suffix in LICENSE_RESOURCES:
        components[f"{prefix}/{suffix}"] = "readable"
    return prefix, shell, components


def sha256_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def prepare_empty_directory(path):
    if os.path.lexists(path):
        if path.is_symlink() or not path.is_dir():
            raise VerificationError("extraction path must be a real directory")
        if any(path.iterdir()):
            raise VerificationError("extraction directory must be empty")
    else:
        path.mkdir(mode=0o700)


def validate_members(members, components):
    validated = {}
    for member in members:
        name = member.name
        path = PurePosixPath(name)
        if path.is_absolute() or ".." in path.parts:
            raise VerificationError("package contains an absolute or traversal path")
        normalized = path.as_posix()
        if normalized in validated:
            raise VerificationError("package contains a duplicate normalized path")
        validated[normalized] = member
        if normalized in components and (member.issym() or member.islnk()):
            raise VerificationError(f"required component is a link: {normalized}")
    for name, kind in components.items():
        member = validated.get(name)
        if member is None:
            raise VerificationError(f"required component is missing: {name}")
        if not member.isfile():
            raise VerificationError(f"required component is not a regular file: {name}")
        if kind == "executable" and member.mode & 0o111 == 0:
            raise VerificationError(f"required component is not executable: {name}")
        if kind == "readable":
            if member.mode & 0o444 == 0:
                raise VerificationError(f"required license is not readable: {name}")
            if member.mode & 0o111:
                raise VerificationError(f"required license is executable: {name}")
    return validated


def verify_extracted_component(extract_dir, name, kind):
    current = extract_dir
    for part in PurePosixPath(name).parts[:-1]:
        current = current / part
        if current.is_symlink():
            raise VerificationError(f"required component has a linked parent: {name}")
    path = extract_dir.joinpath(*PurePosixPath(name).parts)
    metadata = path.lstat()
    if stat.S_ISLNK(metadata.st_mode) or not stat.S_ISREG(metadata.st_mode):
        raise VerificationError(f"extracted component is not a regular file: {name}")
    mode = stat.S_IMODE(metadata.st_mode)
    if kind == "executable" and mode & 0o111 == 0:
        raise VerificationError(f"extracted component is not executable: {name}")
    if kind == "readable":
        if mode & 0o444 == 0:
            raise VerificationError(f"extracted license is not readable: {name}")
        if mode & 0o111:
            raise VerificationError(f"extracted license is executable: {name}")
    return {
        "path": name,
        "kind": kind,
        "mode": f"{mode:04o}",
        "size": metadata.st_size,
        "sha256": sha256_file(path),
    }


def write_json_new(path, payload):
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as output:
        json.dump(payload, output, ensure_ascii=False, indent=2)
        output.write("\n")


def verify_package(*, package, extract_dir, output, resource_prefix, shell_path):
    package = Path(package)
    extract_dir = Path(extract_dir)
    output = Path(output)
    if not package.is_absolute() or not extract_dir.is_absolute() or not output.is_absolute():
        raise VerificationError("package, extraction and output paths must be absolute")
    package_metadata = package.lstat()
    if stat.S_ISLNK(package_metadata.st_mode) or not stat.S_ISREG(package_metadata.st_mode):
        raise VerificationError("package must be a regular file, not a link")
    if os.path.lexists(output):
        raise VerificationError("output report already exists")
    if not output.parent.is_dir():
        raise VerificationError("output parent directory must exist")
    _, _, components = required_components(resource_prefix, shell_path)
    prepare_empty_directory(extract_dir)
    package_result = {"size": package_metadata.st_size, "sha256": sha256_file(package)}
    with tempfile.TemporaryDirectory(prefix=".verify-deb-", dir=extract_dir.parent) as temporary:
        tar_path = Path(temporary) / "data.tar"
        with tar_path.open("xb") as stdout:
            completed = subprocess.run(
                ["dpkg-deb", "--fsys-tarfile", str(package)],
                stdout=stdout,
                stderr=subprocess.PIPE,
                check=False,
                timeout=120,
            )
        if completed.returncode != 0:
            detail = completed.stderr.decode("utf-8", errors="replace").strip()[-2000:]
            raise VerificationError(f"dpkg-deb failed with exit {completed.returncode}: {detail}")
        try:
            with tarfile.open(tar_path, mode="r:*") as archive:
                members = archive.getmembers()
                validate_members(members, components)
                archive.extractall(extract_dir, members=members, filter="data")
        except (tarfile.TarError, ValueError) as error:
            raise VerificationError(f"invalid package tar stream: {error}") from error
    extracted = [
        verify_extracted_component(extract_dir, name, kind)
        for name, kind in components.items()
    ]
    report = {
        "schema": "lume.deb-package-inspection.v1",
        "inspectionOnly": True,
        "installed": False,
        "releaseVerified": False,
        "package": package_result,
        "resourcePrefix": relative_archive_path(resource_prefix, "resource prefix"),
        "shellPath": relative_archive_path(shell_path, "shell path"),
        "packageEntries": len(members),
        "components": extracted,
    }
    write_json_new(output, report)
    return report


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package", required=True)
    parser.add_argument("--extract-dir", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--resource-prefix", required=True)
    parser.add_argument("--shell-path", required=True)
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    report = verify_package(
        package=args.package,
        extract_dir=args.extract_dir,
        output=args.output,
        resource_prefix=args.resource_prefix,
        shell_path=args.shell_path,
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (VerificationError, OSError, subprocess.SubprocessError) as error:
        print(f"deb package inspection: FAIL: {error}", file=sys.stderr)
        raise SystemExit(1) from error
