"""Check semantic analysis, YAML formatting and the CLI contract."""

import contextlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from src.cli import main
from src.syntax import ConfigError
from src.translate import translate


class TranslatorTests(unittest.TestCase):
    def test_constants_with_all_value_types(self):
        text = """
        (def number -1);
        (def list (^[number], +2, 0));
        (def dict {items: ^[list]; yes: {};});
        (^[dict], ())
        """
        self.assertEqual(translate(text), (
            '---\n-\n  "items":\n    - -1\n    - 2\n    - 0\n'
            '  "yes": {}\n- []\n'
        ))

    def test_scalar_and_reserved_looking_keys(self):
        self.assertEqual(translate("-0"), "---\n0\n")
        self.assertEqual(translate("{null: 1; def: -2;}"),
                         '---\n"null": 1\n"def": -2\n')

    def test_duplicate_and_unknown_names(self):
        cases = {
            "(def a 1); (def a 2); ^[a]": "повтор константы",
            "{a: 1; a: 2;}": "повтор ключа",
            "(def a ^[b]); (def b 1); ^[a]": "неизвестная константа",
        }
        for text, message in cases.items():
            with self.subTest(text=text):
                with self.assertRaisesRegex(ConfigError, message):
                    translate(text)

    def test_cli_writes_yaml_and_preserves_output_on_invalid_source(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "config.yaml"
            args = ["cli", "-o", str(output)]
            good = io.TextIOWrapper(io.BytesIO(b"{x: -4;}"))
            with patch("sys.argv", args), patch("sys.stdin", good):
                self.assertEqual(main(), 0)
            bad = io.TextIOWrapper(io.BytesIO(b"{x: -4}"))
            err = io.StringIO()
            with (patch("sys.argv", args), patch("sys.stdin", bad),
                  contextlib.redirect_stderr(err)):
                self.assertEqual(main(), 1)
            self.assertIn("строка 1", err.getvalue())
            self.assertEqual(output.read_text(), '---\n"x": -4\n')
