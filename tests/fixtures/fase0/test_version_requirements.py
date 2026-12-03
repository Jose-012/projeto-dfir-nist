import ast
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "scripts" / "validate_fase0.py"
FUNCTION_NAMES = {"_parse_version", "_caret_satisfied"}


def load_version_functions():
    tree = ast.parse(SOURCE.read_text(encoding="utf-8"), filename=str(SOURCE))
    functions = [
        node
        for node in tree.body
        if isinstance(node, ast.FunctionDef) and node.name in FUNCTION_NAMES
    ]
    if {node.name for node in functions} != FUNCTION_NAMES:
        raise AssertionError("version helpers not found in validate_fase0.py")
    namespace = {}
    module = ast.Module(body=functions, type_ignores=[])
    exec(compile(module, str(SOURCE), "exec"), namespace)
    return namespace


HELPERS = load_version_functions()
requirement_satisfied = HELPERS["_caret_satisfied"]


class ExactVersionRequirementTests(unittest.TestCase):
    def test_exact_stable_version_matches_only_the_same_version(self):
        self.assertTrue(requirement_satisfied("=0.13.6", "0.13.6"))
        self.assertIs(requirement_satisfied("=0.13.6", "0.13.7"), False)

    def test_exact_prerelease_versions_match_the_lockfile(self):
        cases = [
            ("=2.0.0-rc.28", "2.0.0-rc.28"),
            ("=0.0.15", "0.0.15"),
            ("=0.13.6", "0.13.6"),
            ("=2.0.0-rc.29", "2.0.0-rc.29"),
        ]
        for requirement, locked in cases:
            with self.subTest(requirement=requirement, locked=locked):
                self.assertTrue(requirement_satisfied(requirement, locked))

    def test_exact_prerelease_rejects_another_release_candidate(self):
        self.assertIs(requirement_satisfied("=2.0.0-rc.28", "2.0.0-rc.29"), False)
        self.assertIs(requirement_satisfied("=2.0.0-rc.28", "2.0.0"), False)

    def test_partial_or_empty_exact_requirements_remain_unsupported(self):
        self.assertIsNone(requirement_satisfied("=2.0", "2.0.0"))
        self.assertIsNone(requirement_satisfied("=", "2.0.0"))

    def test_caret_and_other_operator_behavior_is_preserved(self):
        self.assertTrue(requirement_satisfied("^0.13.0", "0.13.6"))
        self.assertFalse(requirement_satisfied("^0.13.0", "0.14.0"))
        self.assertTrue(requirement_satisfied("2.0.0-rc.28", "2.0.0-rc.29"))
        self.assertIsNone(requirement_satisfied(">=2.0.0", "2.0.1"))


if __name__ == "__main__":
    unittest.main()
