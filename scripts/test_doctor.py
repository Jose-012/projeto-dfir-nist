#!/usr/bin/env python3
"""Testes sanitizados do diagnóstico de toolchains, sem executar ferramentas."""

from __future__ import annotations

import unittest
from collections.abc import Callable

from scripts import doctor


class NodeEngineTests(unittest.TestCase):
    REQUIREMENT = "^22.12.0 || ^24.0.0 || >=26.0.0"

    def test_declared_boundaries(self) -> None:
        expected = {
            "22.11.0": False,
            "22.12.0": True,
            "22.99.0": True,
            "23.0.0": False,
            "24.0.0": True,
            "24.99.0": True,
            "25.0.0": False,
            "26.0.0": True,
            "27.1.2": True,
        }
        for version, supported in expected.items():
            with self.subTest(version=version):
                self.assertEqual(doctor.node_engine_supports(version, self.REQUIREMENT), supported)

    def test_zero_major_caret_keeps_semver_boundary(self) -> None:
        self.assertTrue(doctor.node_engine_supports("0.4.9", "^0.4.2"))
        self.assertFalse(doctor.node_engine_supports("0.5.0", "^0.4.2"))

    def test_invalid_version_and_unsupported_comparator_fail_closed(self) -> None:
        for actual, requirement in (("22.12", self.REQUIREMENT), ("22.12.0", "~22.12.0")):
            with self.subTest(actual=actual, requirement=requirement):
                with self.assertRaises(ValueError):
                    doctor.node_engine_supports(actual, requirement)


class WorkbenchStatusTests(unittest.TestCase):
    @staticmethod
    def lookup(node: str | None, pnpm: str | None) -> Callable[[list[str]], str | None]:
        versions = {"node": node, "pnpm": pnpm}
        return lambda command: versions.get(command[0])

    def test_supported_tools_pass_without_warnings(self) -> None:
        lines, errors, warnings = doctor.workbench_status(self.lookup("26.13.1", "10.24.0"))
        self.assertEqual((errors, warnings), (0, 0))
        self.assertEqual(sum(line.startswith("OK required") for line in lines), 2)

    def test_missing_node_and_pnpm_are_two_errors(self) -> None:
        lines, errors, warnings = doctor.workbench_status(self.lookup(None, None))
        self.assertEqual((errors, warnings), (2, 0))
        self.assertEqual(sum("unavailable" in line for line in lines), 2)

    def test_unsupported_node_and_pnpm_drift_are_distinguished(self) -> None:
        lines, errors, warnings = doctor.workbench_status(self.lookup("25.0.0", "10.23.0"))
        self.assertEqual((errors, warnings), (1, 1))
        self.assertTrue(any(line.startswith("ERROR required Node.js: 25.0.0") for line in lines))
        self.assertTrue(any(line.startswith("WARN required pnpm: 10.23.0") for line in lines))


if __name__ == "__main__":
    unittest.main()
