import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location(
    "benchmark_workbench_corpus", Path(__file__).with_name("benchmark_workbench_corpus.py")
)
corpus = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(corpus)


class CorpusTests(unittest.TestCase):
    def test_timeline_distribution_cardinality_and_inert_text(self):
        stats = corpus.timeline_stats()
        self.assertEqual(stats["events"], 20000)
        self.assertEqual(len(stats["hosts"]), 8)
        self.assertEqual(stats["users"], 64)
        self.assertEqual(stats["event_ids"], {"4624": 5000, "4625": 5000, "4688": 5000, "7045": 5000})
        self.assertEqual(stats["distributions"], {"burst-60s": 10000, "hourly-8000": 8000, "sparse-2000": 2000})
        self.assertGreater(stats["max_events_in_one_second"], 100)
        self.assertGreater(stats["distinct_timestamps"], 10000)
        self.assertGreater(stats["input_timestamp_inversions"], 1000)
        self.assertTrue(stats["inert_markup_present"])
        self.assertTrue(stats["unicode_present"])

    def test_markdown_is_near_both_provisional_limits(self):
        documents = {name: corpus.markdown_document(name) for name in corpus.DOCUMENT_IDS}
        result = corpus.validate_markdown_documents(documents)
        self.assertEqual(set(result["individual_bytes"].values()), {corpus.MIB - 1024})
        self.assertEqual(result["total_bytes"], 5 * corpus.MIB - 5120)
        for text in documents.values():
            self.assertIn("<script>", text)
            self.assertIn("中文", text)
            self.assertIn("😀", text)
            self.assertTrue(text.endswith(f"\n{chr(96) * 3}\n"))

    def test_individual_negative_control(self):
        documents = {name: "x" for name in corpus.DOCUMENT_IDS}
        documents["E1"] = "12345678901"
        with self.assertRaisesRegex(ValueError, "individual"):
            corpus.validate_markdown_documents(documents, individual_limit=10, total_limit=100)

    def test_total_negative_control(self):
        documents = {name: "x" for name in corpus.DOCUMENT_IDS}
        with self.assertRaisesRegex(ValueError, "total"):
            corpus.validate_markdown_documents(documents, individual_limit=10, total_limit=4)

    def test_generation_is_deterministic_and_stays_in_scratch(self):
        with tempfile.TemporaryDirectory() as first, tempfile.TemporaryDirectory() as second:
            left = corpus.generate_corpus(Path(first))
            right = corpus.generate_corpus(Path(second))
            self.assertEqual(left["timeline_sha256"], right["timeline_sha256"])
            self.assertEqual(left["markdown"]["sha256"], right["markdown"]["sha256"])
            self.assertTrue(left["timeline_path"].is_relative_to(Path(first)))
            self.assertEqual(len(list(Path(first).glob("inputs/markdown/*.md"))), 5)
            manifest = json.loads(json.dumps(left["timeline"]))
            self.assertEqual(manifest["events"], 20000)


if __name__ == "__main__":
    unittest.main()
