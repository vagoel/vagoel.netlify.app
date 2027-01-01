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
