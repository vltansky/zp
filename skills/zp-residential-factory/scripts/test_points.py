import unittest

from compare_points import compare


class Points(unittest.TestCase):
    ring = [[0, 0], [10, 0], [10, 8], [0, 8]]
    obs = dict(way=1, reference="p", x=5, z=-2, azimuth=359)

    def check(self, rows, ring=None):
        model = [dict(id=1, p=ring or self.ring, balcony_sites=[], sides=[],
                      bays=[dict(x=4, z=0, door=True), dict(x=10, z=1, door=True)])]
        return list(compare(model, rows))

    def test_winding_and_north_wrap(self):
        for ring in [self.ring, self.ring[::-1]]:
            row, = self.check([self.obs], ring)
            self.assertEqual((row["normal_deg"], row["delta_deg"]), (0, 1))
            self.assertEqual((row["along_m"], row["distance_m"]), (5, 2))
            self.assertEqual((row["door_slots"], row["nearest_axis_m"]), (1, 2.2361))

    def test_finite_corner_and_missing_slots(self):
        row, = self.check([dict(self.obs, x=13, z=-4)])
        self.assertEqual((row["edge"], row["distance_m"], row["next_edge_gap_m"]), (0, 5, 0))
        self.assertGreater(row["along_m"], row["length_m"])
        row, = self.check([dict(self.obs, z=9, azimuth=180)])
        self.assertEqual((row["delta_deg"], row["door_slots"], row["nearest_axis_m"]), (0, 0, ""))

    def test_reject_invalid(self):
        for rows in [[self.obs, self.obs], [dict(self.obs, way=2)], [dict(self.obs, x="nan")],
                     [dict(self.obs, azimuth=360)], [dict(self.obs, reference=" ")]]:
            with self.assertRaises(ValueError):
                self.check(rows)
        with self.assertRaises(ValueError):
            self.check([self.obs], [[0, 0], [1, 0], [2, 0]])
