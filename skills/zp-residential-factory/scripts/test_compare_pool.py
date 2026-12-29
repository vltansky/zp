import math
import unittest

from compare_pool import compare, rectangle


def box(x=0, l=60, w=12):
    return [[x, 0], [x+l, 0], [x+l, w], [x, w]]


class Pool(unittest.TestCase):
    def setUp(self):
        self.review = {"a": dict(floors=5)}
        self.pool = {str(i): dict(floors=5, count=4, street=str(i % 3), source=str(i))
                     for i in range(5)}
        self.outlines = {k: box(500 + 100*i) for i, k in enumerate(self.pool)}
        self.outlines["a"] = box()

    def row(self, radius=500):
        row, = compare(self.review, self.pool, self.outlines, radius)
        return row

    def test_distance_and_vote_thresholds(self):
        self.assertEqual(self.row()["estimate"], 4)
        self.assertEqual(self.row(501)["estimate"], "")
        self.outlines["1"] = box(600, l=63)
        self.assertEqual(self.row()["peers"], 5)
        self.pool["1"]["count"] = 3
        self.assertEqual(self.row()["status"], "abstain")
        for i in range(5, 10):
            self.pool[str(i)] = dict(self.pool["0"], source=str(i))
            self.outlines[str(i)] = box(500+100*i)
        self.assertEqual(self.row()["estimate"], 4)

    def test_only_similar_buildings_and_distinct_streets(self):
        self.pool["2"]["street"] = "0"
        self.assertEqual(self.row()["estimate"], "")
        self.pool["2"]["floors"] = 6
        self.outlines["3"] = box(800, l=70)
        self.outlines["4"] = box(900, w=15)
        self.assertEqual(self.row()["peer_ways"], "0 1")

    def test_irregular_shapes(self):
        self.assertEqual(rectangle(box()[::-1]), rectangle(box()))
        self.assertIsNone(rectangle(box(l=0)))
        self.assertIsNone(rectangle([[0, 0], [60, 0], [64, 12], [4, 12]]))
        self.outlines["a"].pop()
        self.assertEqual(self.row()["status"], "irregular")
        self.outlines["0"].pop()
        with self.assertRaises(ValueError):
            self.row()

    def test_disjoint_sources_and_valid_counts(self):
        for r in (-1, math.inf, math.nan):
            with self.assertRaises(ValueError):
                self.row(r)
        for field, bad in (("count", 0), ("source", " 1 "), ("street", " ")):
            old = self.pool["0"][field]
            self.pool["0"][field] = bad
            with self.assertRaises(ValueError):
                self.row()
            self.pool["0"][field] = old
        self.review["1"] = dict(floors=5)
        with self.assertRaises(ValueError):
            self.row()
