import tempfile
import unittest
from pathlib import Path

from sections import compare, compare_edges, edge_summary, summary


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


class EdgeChecks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.a, self.b = (Path(tmp.name) / name for name in ("a", "b"))
        self.a.write_text("key,edge,reason\nx,T,paired\ny,B,paired\nz,?,trees\np,T,paired\nq,B,shadow\n")
        self.b.write_text("key,edge,reason\nX,T,pairs\nY,B,pairs\nZ,T,vents\nP,B,pairs\nQ,B,rows\n")
        self.sample = {k: dict(first_key=k, second_key=k.upper(), top_deg="359",
                               marker_wall=v, marker_url="map" if v else "")
                       for k, v in zip("xyzpq", ["B", "B", "A", "B", ""], strict=True)}
        self.review = {k: dict(key=k, entries_A="2", entries_B="0") for k in self.sample}
        self.headings = {k + f: h for k in self.sample for f, h in zip("AB", [2, 182], strict=True)}

    def run_check(self):
        return list(compare_edges(self.review, self.sample, self.a, self.b, self.headings))

    def test_rotation_and_denominators(self):
        rows = self.run_check()
        self.assertEqual([r["suggested"] for r in rows], ["B", "A", "", "", "A"])
        self.assertEqual(edge_summary(rows), dict(sample=5, controls=4,
            readers=dict(agree=3, one=1, disagree=1), tested=2, agree=1,
            bottom_on_joint=0, dual=0, dual_agree=0, single=2, gained=1, lost=0))
        self.review["x"]["entries_B"] = "2"
        self.review["y"]["entries_A"] = "0"
        self.review["y"]["entries_B"] = "3"
        report = edge_summary(self.run_check())
        self.assertEqual((report["dual_agree"], report["single"], report["lost"]), (1, 1, 1))
        self.sample["x"]["top_deg"] = "181"
        self.assertEqual(self.run_check()[0]["suggested"], "A")

    def test_reject_bad_registration_label_or_marker(self):
        for field, value in [("top_deg", "32"), ("top_deg", "nan"), ("top_deg", "-1"),
                             ("marker_wall", "T"), ("marker_url", "")]:
            original = self.sample["x"][field]
            self.sample["x"][field] = value
            with self.assertRaises(ValueError):
                self.run_check()
            self.sample["x"][field] = original
        self.a.write_text(self.a.read_text().replace("x,T", "x,A"))
        with self.assertRaises(ValueError):
            self.run_check()

    def test_manual_footprint_has_no_face(self):
        self.review["q"].update(entries_A="", entries_B="")
        del self.headings["qA"], self.headings["qB"]
        row = self.run_check()[-1]
        self.assertEqual((row["joint"], row["suggested"], row["game_match"]), ("B", "", ""))
        self.sample["q"].update(marker_wall="A", marker_url="map")
        with self.assertRaises(ValueError):
            self.run_check()
