import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
from types import SimpleNamespace
import tarfile
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location(
    "verify_deb_package", Path(__file__).with_name("verify_deb_package.py")
)
verifier = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(verifier)

PREFIX = "usr/lib/Lume Workbench"
SHELL = "usr/bin/lume-workbench-shell"
ENGINE = f"{PREFIX}/bin/dfir-engine"


def entries():
    result = [(SHELL, b"shell", 0o755)]
    result.extend(
        (f"{PREFIX}/{suffix}", name.encode(), 0o755)
        for suffix, name in (
            ("bin/dfir-app", "app"),
            ("bin/dfir-engine", "engine"),
        )
    )
    result.extend(
        (f"{PREFIX}/{suffix}", suffix.encode(), 0o644)
        for suffix in verifier.LICENSE_RESOURCES
    )
    return result


def tar_bytes(items):
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as archive:
        for item in items:
            name, data, mode = item[:3]
            kind = item[3] if len(item) > 3 else "file"
            info = tarfile.TarInfo(name)
            info.mode = mode
            if kind == "symlink":
                info.type = tarfile.SYMTYPE
                info.linkname = item[4]
                archive.addfile(info)
            else:
                info.size = len(data)
                archive.addfile(info, io.BytesIO(data))
    return buffer.getvalue()


class DebPackageInspectorTests(unittest.TestCase):
    def fake_run(self, payload, returncode=0):
        def run(arguments, **kwargs):
            self.assertEqual(arguments[:2], ["dpkg-deb", "--fsys-tarfile"])
            self.assertNotIn("shell", kwargs)
            if payload:
                kwargs["stdout"].write(payload)
            return SimpleNamespace(returncode=returncode, stderr=b"synthetic failure")

        return run

    def verify(self, root, payload):
        package = root / "synthetic.deb"
        package.write_bytes(b"synthetic package bytes")
        report = root / "report.json"
        with mock.patch.object(
            verifier.subprocess, "run", side_effect=self.fake_run(payload)
        ) as run:
            result = verifier.verify_package(
                package=package,
                extract_dir=root / "extract",
                output=report,
                resource_prefix=PREFIX,
                shell_path=SHELL,
            )
        run.assert_called_once()
        return result, package, report

    def test_valid_package_extracts_and_hashes_every_component(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            report, package, output = self.verify(root, tar_bytes(entries()))
            self.assertTrue(report["inspectionOnly"])
            self.assertFalse(report["installed"])
            self.assertFalse(report["releaseVerified"])
            self.assertEqual(report["packageEntries"], 6)
            self.assertEqual(len(report["components"]), 6)
            self.assertEqual(
                report["package"]["sha256"], hashlib.sha256(package.read_bytes()).hexdigest()
            )
            for component in report["components"]:
                extracted = root / "extract" / component["path"]
                self.assertEqual(
                    component["sha256"], hashlib.sha256(extracted.read_bytes()).hexdigest()
                )
                expected_mode = "0755" if component["kind"] == "executable" else "0644"
                self.assertEqual(component["mode"], expected_mode)
            self.assertEqual(json.loads(output.read_text()), report)
            self.assertEqual(stat.S_IMODE(output.stat().st_mode), 0o600)

    def test_absolute_and_traversal_members_fail_before_extraction(self):
        for name in ("/absolute", "../escape"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                payload = tar_bytes(entries() + [(name, b"bad", 0o644)])
                with self.assertRaises(verifier.VerificationError):
                    self.verify(root, payload)
                self.assertFalse((root / "report.json").exists())
                self.assertFalse((root / "escape").exists())

    def test_missing_engine_fails_closed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            payload = tar_bytes([entry for entry in entries() if entry[0] != ENGINE])
            with self.assertRaisesRegex(verifier.VerificationError, "missing"):
                self.verify(root, payload)
            self.assertFalse((root / "report.json").exists())

    def test_executable_and_license_modes_are_enforced(self):
        cases = (
            (SHELL, 0o644),
            (f"{PREFIX}/licenses/LICENSE", 0o755),
            (f"{PREFIX}/licenses/LICENSE", 0o000),
        )
        for name, mode in cases:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                changed = [(item[0], item[1], mode) if item[0] == name else item for item in entries()]
                with self.assertRaises(verifier.VerificationError):
                    self.verify(root, tar_bytes(changed))

    def test_required_symlink_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            changed = [entry for entry in entries() if entry[0] != ENGINE]
            changed.append((ENGINE, b"", 0o777, "symlink", "bin/dfir-app"))
            with self.assertRaisesRegex(verifier.VerificationError, "link"):
                self.verify(root, tar_bytes(changed))

    def test_nonempty_extraction_directory_is_preserved(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            extraction = root / "extract"
            extraction.mkdir()
            keep = extraction / "keep"
            keep.write_text("preserve", encoding="utf-8")
            with self.assertRaises(verifier.VerificationError):
                self.verify(root, tar_bytes(entries()))
            self.assertEqual(keep.read_text(encoding="utf-8"), "preserve")

    def test_component_arguments_reject_absolute_and_traversal(self):
        cases = (("../outside", SHELL), ("/absolute", SHELL), (PREFIX, "/absolute"))
        for prefix, shell in cases:
            with self.subTest(prefix=prefix, shell=shell):
                with self.assertRaises(verifier.VerificationError):
                    verifier.required_components(prefix, shell)

    def test_dpkg_failure_does_not_extract_or_write_report(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            package = root / "synthetic.deb"
            package.write_bytes(b"synthetic")
            with mock.patch.object(
                verifier.subprocess, "run", side_effect=self.fake_run(None, returncode=9)
            ):
                with self.assertRaisesRegex(verifier.VerificationError, "exit 9"):
                    verifier.verify_package(
                        package=package,
                        extract_dir=root / "extract",
                        output=root / "report.json",
                        resource_prefix=PREFIX,
                        shell_path=SHELL,
                    )
            self.assertFalse((root / "report.json").exists())


if __name__ == "__main__":
    unittest.main()
