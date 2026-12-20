import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("benchmark", ROOT / "scripts" / "benchmark.py")
benchmark = importlib.util.module_from_spec(spec)
spec.loader.exec_module(benchmark)

SAMPLE_LOG = """
[39623] 0.42.196.869 I slot print_timing: id  0 | task 0 | prompt eval time =   16516.11 ms / 12832 tokens (    1.29 ms per token,   776.94 tokens per second)
[39623] 0.42.196.876 I slot print_timing: id  0 | task 0 |        eval time =     483.14 ms /     6 tokens (   96.63 ms per token,    10.35 tokens per second)
[39623] 0.42.518.601 I slot print_timing: id  0 | task 2 | prompt eval time =     207.46 ms /     1 tokens (  207.46 ms per token,     4.82 tokens per second)
[39623] 0.42.518.605 I slot print_timing: id  0 | task 2 |        eval time =     111.53 ms /     6 tokens (   22.31 ms per token,    44.83 tokens per second)
"""


class ParseLlamaLogTests(unittest.TestCase):
    def test_aggregates_decode_and_prompt_times(self):
        stats = benchmark.parse_llama_log(SAMPLE_LOG)
        self.assertEqual(stats["requests"], 2)
        self.assertEqual(stats["decode_tokens"], 12)
        self.assertEqual(stats["decode_seconds"], 0.595)
        self.assertEqual(stats["decode_tokens_per_second"], 20.17)
        self.assertEqual(stats["prompt_tokens_logged"], 12833)
        self.assertEqual(stats["prompt_seconds"], 16.724)

    def test_ignores_progress_and_unrelated_lines(self):
        text = "[39623] 0.31.352.179 I slot print_timing: id  0 | task 0 | prompt processing, n_tokens = 6144, progress = 0.48, t = 6.15 s / 998.23 tokens per second\n"
        stats = benchmark.parse_llama_log(text)
        self.assertEqual(stats["requests"], 0)
        self.assertIsNone(stats["decode_tokens_per_second"])


class HelpersTests(unittest.TestCase):
    def test_ctx_label(self):
        self.assertEqual(benchmark.ctx_label(65536), "64K")
        self.assertEqual(benchmark.ctx_label(8192), "8K")
        self.assertEqual(benchmark.ctx_label(1000), "1000")

    def test_render_prompt_rejects_leftover_placeholders(self):
        with self.assertRaises(RuntimeError):
            benchmark.render_prompt("{model} {unknown}", {"model": "X"})

    def test_render_prompt_replaces_all(self):
        out = benchmark.render_prompt("{model}-{ctx} {model}", {"model": "M", "ctx": "64K"})
        self.assertEqual(out, "M-64K M")


if __name__ == "__main__":
    unittest.main()
