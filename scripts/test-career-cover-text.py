#!/usr/bin/env python3
"""Synthetic cover letter text validation; no private candidate information."""
import importlib.util
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "renderer", Path(__file__).with_name("render-career-cover-cloud.py"))
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)

class CoverTextTest(TestCase):
    paragraph = "Cross-functional collaboration grew 40%."

    def test_hard_hyphen_at_line_wrap(self):
        for content in ("Cross-\nfunctional collaboration grew 40%.",
                        "Cross- \n  functional collaboration grew 40%.",
                        "Cross-\r\nfunctional collaboration grew 40%.",
                        self.paragraph):
            with self.subTest(content=content), patch.object(renderer, "run", return_value=content):
                self.assertEqual(renderer.verify_text([self.paragraph], "synthetic.pdf", {}), 1)

    def test_lost_or_changed_characters_never_pass(self):
        for content in ("Cross\nfunctional collaboration grew 40%.",
                        "Cross- functional collaboration grew 40%.",
                        "Cross-\nfunctional collaboration grew 4%.",
                        "Cross-\nfunctional collaboration shrank 40%.",
                        "Cross-\n\nfunctional collaboration grew 40%."):
            with self.subTest(content=content), patch.object(renderer, "run", return_value=content):
                with self.assertRaises(ValueError):
                    renderer.verify_text([self.paragraph], "synthetic.pdf", {})

    def test_every_paragraph_required(self):
        with patch.object(renderer, "run", return_value="Cross-\nfunctional collaboration grew 40%."):
            for paragraphs in ([self.paragraph, "Kind regards"],
                               [self.paragraph, self.paragraph]):
                with self.assertRaises(ValueError):
                    renderer.verify_text(paragraphs, "synthetic.pdf", {})

if __name__ == "__main__":
    main()
