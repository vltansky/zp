import tempfile
import unittest
from pathlib import Path

from sections import compare, summary


class SectionChecks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.a, self.b = (Path(tmp.name) / name for name in ("a", "b"))
        self.a.write_text("key,count,reason\nx,3,paired\ny,?,trees\nz,4,aligned\nq,?,blur\np,2,vents\n")
        self.b.write_text("key,count,reason\nV,2,even\nW,?,blur\nX,4,pipes\nY,4,ridge\nZ,3,pairs\n")
        self.sample = {k: dict(first_key=k, second_key=v, document_count=n, document_url="record")
                       for k, v, n in zip("xyzqp", "ZYXWV", ["4", "4", "", "2", "3"], strict=True)}
        self.review = {k: dict(entries="4", module_estimate="3") for k in self.sample}

    def run_check(self):
        return list(compare(self.review, self.sample, self.a, self.b))

    def test_shared_error_open_case_and_abstentions(self):
        self.review["p"]["entries"] = ""
        self.review["x"]["module_estimate"] = ""
        rows = self.run_check()
        report = summary(rows)
        self.assertEqual(report["readers"], {"agree": 3, "one": 1, "neither": 1})
        self.assertEqual(report["joint"], {"called": 2, "correct": 0})
        self.assertEqual(report["game_on_joint"], {"called": 1, "correct": 1})
        self.assertEqual(report["estimate_on_joint"], {"called": 1, "correct": 1})
        self.assertEqual(report["open"], 1)
        self.assertEqual(rows[2]["joint_match"], "")
        self.b.write_text(self.b.read_text().replace("Z,3", "Z,4"))
        self.assertEqual(summary(self.run_check())["documented_readers"]["disagree"], 1)

    def test_ambiguous_inputs(self):
        for key, value in (("document_url", ""), ("document_count", "0"), ("first_key", "z")):
            original = self.sample["x"][key]
            self.sample["x"][key] = value
            with self.assertRaises(ValueError):
                self.run_check()
            self.sample["x"][key] = original
        with self.assertRaises(ValueError):
            list(compare(self.review, self.sample, self.a, self.a))
        original = self.a.read_text()
        for broken in ("x,3,", "x,0,bad", "y,3,repeated", "other,3,unmatched"):
            self.a.write_text(original.replace("x,3,paired", broken))
            with self.assertRaises(ValueError):
                self.run_check()
