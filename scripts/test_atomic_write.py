#!/usr/bin/env python3
"""Sanitized regression tests for the chunked atomic writer."""

from __future__ import annotations

import hashlib
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts import atomic_write as writer


class AtomicWriteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.root = Path(self.temporary_directory.name)

    def part(self, name: str, content: bytes) -> Path:
        path = self.root / name
        path.write_bytes(content)
        return path

    def test_large_utf8_parts_match_content_and_sha256(self) -> None:
        payload = "bloco áé 😀\n".encode() * 20_000
        boundaries = (65_537, 131_073)
        parts = [
            self.part("part-1", payload[: boundaries[0]]),
            self.part("part-2", payload[boundaries[0] : boundaries[1]]),
            self.part("part-3", payload[boundaries[1] :]),
        ]
        expected = hashlib.sha256(payload).hexdigest()

        result = writer.atomic_write(
            parts, "nested/result.txt", sha256=expected, root=self.root
        )

        self.assertEqual(writer.CHUNK_SIZE, 64 * 1024)
        self.assertEqual(result, {"bytes": len(payload), "sha256": expected})
        self.assertEqual((self.root / "nested/result.txt").read_bytes(), payload)

    def test_checksum_mismatch_preserves_existing_target(self) -> None:
        target = self.root / "document.txt"
        target.write_text("original", encoding="utf-8")
        part = self.part("new-part", b"replacement")

        with self.assertRaisesRegex(writer.AtomicWriteError, "sha256 mismatch"):
            writer.atomic_write([part], "document.txt", sha256="0" * 64, root=self.root)

        self.assertEqual(target.read_text(encoding="utf-8"), "original")
        self.assertEqual(list(self.root.glob(".atomic-write-*")), [])

    def test_missing_part_preserves_existing_target(self) -> None:
        target = self.root / "document.txt"
        target.write_bytes(b"original")

        with self.assertRaises(FileNotFoundError):
            writer.atomic_write(
                [self.root / "missing-part"], "document.txt", root=self.root
            )

        self.assertEqual(target.read_bytes(), b"original")
        self.assertEqual(list(self.root.glob(".atomic-write-*")), [])

    def test_absolute_and_parent_traversal_targets_are_rejected(self) -> None:
        part = self.part("part", b"safe")
        for target in (str(self.root / "absolute.txt"), "../escape.txt", "a/../b.txt"):
            with self.subTest(target=target):
                with self.assertRaises(writer.AtomicWriteError):
                    writer.atomic_write([part], target, root=self.root)

    def test_target_symlink_is_rejected_without_touching_destination(self) -> None:
        outside = self.root / "outside.txt"
        outside.write_bytes(b"outside")
        link = self.root / "link.txt"
        link.symlink_to(outside)
        part = self.part("part", b"replacement")

        with self.assertRaisesRegex(writer.AtomicWriteError, "must not be a symlink"):
            writer.atomic_write([part], "link.txt", root=self.root)

        self.assertEqual(outside.read_bytes(), b"outside")
        self.assertTrue(link.is_symlink())

    def test_parent_symlink_escape_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as outside_directory:
            outside = Path(outside_directory)
            (self.root / "linked").symlink_to(outside, target_is_directory=True)
            part = self.part("part", b"replacement")

            with self.assertRaisesRegex(
                writer.AtomicWriteError, "escapes the project root"
            ):
                writer.atomic_write([part], "linked/result.txt", root=self.root)

            self.assertFalse((outside / "result.txt").exists())

    def test_cli_writes_verified_content_and_rejects_bad_hash(self) -> None:
        payload = b"CLI content\n" * 8_000
        part = self.part("part", payload)
        digest = hashlib.sha256(payload).hexdigest()
        command = [
            sys.executable,
            str(Path(writer.__file__).resolve()),
            "--root",
            str(self.root),
            "--sha256",
            digest,
            "cli/result.txt",
            str(part),
        ]

        completed = subprocess.run(command, capture_output=True, text=True, check=False)

        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertIn(f"Wrote {len(payload)} bytes", completed.stdout)
        self.assertEqual((self.root / "cli/result.txt").read_bytes(), payload)

        command[command.index("--sha256") + 1] = "0" * 64
        rejected = subprocess.run(command, capture_output=True, text=True, check=False)
        self.assertEqual(rejected.returncode, 1)
        self.assertIn("sha256 mismatch", rejected.stderr)
        self.assertEqual((self.root / "cli/result.txt").read_bytes(), payload)


if __name__ == "__main__":
    unittest.main()
