import unittest

from audit import walk_links


class WalkLinks(unittest.TestCase):
    def trace(self, x=0, calls=(0,), leaves=(0,), windows=()):
        b = dict(id=1, walks=[dict(p=[x, 0], source="facade", sites=[{}, {}])],
                 sides=[[1, 0, c, 0] for c in calls],
                 leaves=[[-2, 0, 1, 0, c+2, 0, .157, 1.969] for c in leaves],
                 opening_sites=windows)
        row, = walk_links([b])
        return row

    def test_origin_thresholds(self):
        for x, status in [(0, "aligned"), (.009, "aligned"), (.01, "near"),
                          (.249, "near"), (.25, "offset"), (6.53, "offset")]:
            row = self.trace(x)
            self.assertEqual((row["nearest_call"], row["status"]), (0, status))
            self.assertEqual((row["call_gap_m"], row["leaf_gap_m"]), (x, x))

    def test_missing_or_duplicate_evidence(self):
        for leaves in [(), (1,), (0, 0)]:
            self.assertEqual(self.trace(leaves=leaves)["status"], "unresolved leaf")
        missing = self.trace(calls=(), leaves=())
        self.assertEqual(missing["status"], "no standard call")
        self.assertNotIn("leaf_gap_m", missing)
        self.assertNotIn("nearest_call", missing)
        self.assertEqual(self.trace(calls=[0, .2])["status"], "ambiguous")
        tie = self.trace(2, calls=[0, 4])
        self.assertEqual(tie["status"], "tie")
        self.assertNotIn("nearest_call", tie)

    def test_window_gap_uses_first_floor_only(self):
        row = self.trace(3, windows=[[0, 2, 3, 0], [0, 1, 3.1, 0]])
        self.assertEqual(row["status"], "offset")
        self.assertEqual(row["window_gap_m"], .1)
