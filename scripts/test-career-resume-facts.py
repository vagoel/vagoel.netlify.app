#!/usr/bin/env python3
"""Synthetic offline PDF gate regression; no candidate data or network."""
import importlib.util
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import patch
spec = importlib.util.spec_from_file_location("renderer", Path(__file__).with_name("render-career-resume-cloud.py"))
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)

class PdfFactsTest(TestCase):
    claims = ["Reduced incident investigation time by 40%.",
              "Automated 60%+ of repetitive tasks across 15+ business units."]
    def test_whitespace_wrap_is_valid(self):
        text = "Reduced incident investigation time by\n40%. Automated 60%+ of repetitive tasks across 15+ business units."
        with patch.object(renderer, "run", return_value=text):
            self.assertEqual(renderer.verify_pdf_facts(self.claims, "synthetic.pdf", {}), 2)
    def test_hard_hyphen_physical_line_wrap_is_valid(self):
        claims = ["Delivered intent-driven automation to 15+ business units."]
        for text in (claims[0], "Delivered intent-\ndriven automation to 15+ business units.",
                     "Delivered intent- \r\n  driven automation to 15+ business units."):
            with self.subTest(text=text), patch.object(renderer, "run", return_value=text):
                self.assertEqual(renderer.verify_pdf_facts(claims, "synthetic.pdf", {}), 1)
    def test_hard_hyphen_wrap_preserves_metric_and_word(self):
        claims = ["Delivered intent-driven automation to 15+ business units."]
        for text in ("Delivered intent-\ndriven automation to 15 business units.",
                     "Delivered intent- driven automation to 15+ business units.",
                     "Delivered intent\ndriven automation to 15+ business units.",
                     "Delivered intent-\n\ndriven automation to 15+ business units."):
            with self.subTest(text=text), patch.object(renderer, "run", return_value=text):
                with self.assertRaises(ValueError):
                    renderer.verify_pdf_facts(claims, "synthetic.pdf", {})
    def test_hard_hyphen_wrap_still_consumes_each_occurrence_once(self):
        claim = "Delivered intent-driven automation to 15+ business units."
        text = "Delivered intent-\ndriven automation to 15+ business units."
        with patch.object(renderer, "run", return_value=text):
            with self.assertRaises(ValueError):
                renderer.verify_pdf_facts([claim, claim], "synthetic.pdf", {})
        with patch.object(renderer, "run", return_value=text+"\n"+text):
            self.assertEqual(renderer.verify_pdf_facts([claim, claim], "synthetic.pdf", {}), 2)
    def test_same_number_wrong_context_is_invalid(self):
        with patch.object(renderer, "run", return_value="Increased adoption by 40%. " + self.claims[1]):
            with self.assertRaises(ValueError):
                renderer.verify_pdf_facts(self.claims, "synthetic.pdf", {})
    def test_omitted_qualifier_or_scope_is_invalid(self):
        for text in (self.claims[0], self.claims[0] + " Automated 60% of repetitive tasks across 15+ business units.",
                     self.claims[0] + " Automated 60%+ of repetitive tasks."):
            with patch.object(renderer, "run", return_value=text):
                with self.assertRaises(ValueError):
                    renderer.verify_pdf_facts(self.claims, "synthetic.pdf", {})

if __name__ == "__main__":
    main()
