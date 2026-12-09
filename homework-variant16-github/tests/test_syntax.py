"""Grammar tests, independent of YAML generation."""

import unittest

from src.syntax import ConfigError, parse


class GrammarTests(unittest.TestCase):
    def test_nested_constructs_and_comments(self):
        text = """
        // header
        =begin
        unreadable !?
        =end
        (def base +8);
        {numbers: (0, -2, ^[base], {inner: ();});}
        """
        declarations, root = parse(text)
        self.assertEqual(declarations, [("base", ("number", 8), 6)])
        self.assertEqual(root[0], "dictionary")
        self.assertEqual(root[1][0][1][1][1], ("number", -2))

    def test_invalid_syntax(self):
        for text in ("", "01", "(1,)", "{_name: 0;}", "{name: 0}", "^[x"):
            with self.subTest(text=text), self.assertRaises(ConfigError):
                parse(text)

    def test_unclosed_comment(self):
        with self.assertRaisesRegex(ConfigError, "без =end"):
            parse("=begin\nmissing\n")
