import unittest
from collections import defaultdict

from sightlines import catalog_points, cells


class Catalog(unittest.TestCase):
    point = dict(reference="a", lon=35.11, lat=47.85)

    def query(self, pins, radius=0):
        rings = {
            1: [[-2, -2], [210, -2], [210, 2], [-2, 2]],
            2: [[-5, 0], [-5, 6], [-3, 6], [-3, 0]],
            3: [[-8, -3], [-8, -4], [8, -4], [8, -3]],
        }
        grid = defaultdict(dict)
        for way, ring in rings.items():
            for cell in cells(ring):
                grid[cell][way] = dict(id=way, p=ring)
        del rings[1]  # A long neighbour outside the inventory still covers the point.
        return list(catalog_points(pins, rings, grid, radius))

    def test_no_candidate_keeps_context(self):
        row, = self.query([self.point])
        self.assertEqual((row["status"], row["cover_ids"], row["way"]), ("no_candidate", "1", ""))

    def test_tied_candidates_across_cells_and_reused_pin(self):
        rows = self.query([self.point, dict(self.point, reference="b")], 3)
        self.assertEqual([r["way"] for r in rows], [2, 3, 2, 3])
        for r in rows:
            self.assertEqual((r["status"], r["target_gap_m"], r["pin_uses"]), ("other", 3, 2))
        self.assertEqual(len(self.query([self.point], 2.99999)), 1)

    def test_inside_only(self):
        row, = self.query([dict(self.point, lon=35.11 - 4/74800, lat=47.85 - 3/111180)])
        self.assertEqual((row["way"], row["status"], row["target_gap_m"]), (2, "target", 0))

    def test_invalid(self):
        for pins in ([], [self.point, self.point], [dict(self.point, reference=" ")],
                     [dict(self.point, lon="nan")], [dict(self.point, lat=-91)]):
            with self.assertRaises(ValueError):
                self.query(pins)
        for radius in (-1, float("nan"), 101):
            with self.assertRaises(ValueError):
                self.query([self.point], radius)
