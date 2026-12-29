import unittest

from compare_points import alignment, compare, ordered, runs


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


class Alignment(unittest.TestCase):
    def test_common_translation(self):
        self.assertEqual(alignment([12, 2], [4, 14], 1, 1), (0, 2, 1))
        self.assertEqual(alignment([4, 14], [2, 12], 1, 1), (0, 2, -1))
        self.assertEqual(alignment([4, 14], [2, 16], 1, 1), (0, 1, -1))
        self.assertEqual(alignment([2], [4], 1, .9), (0, 0, 0))

    def test_distinct_slots(self):
        self.assertEqual(alignment([2, 3], [3], 1, 0), (1, 1, 0))
        self.assertEqual(alignment([2, 3], [1, 2], 1, 0), (2, 2, 0))
        self.assertEqual(alignment([1], [], 0, 0), (0, 0, 0))
        for n in [-1, float("inf"), float("nan")]:
            with self.assertRaises(ValueError):
                alignment([], [], n, 1)

    def test_split_by_edge(self):
        model = [dict(id=1, p=Points.ring, balcony_sites=[], sides=[],
                      bays=[dict(x=4, z=0, door=True), dict(x=10, z=1, door=True)])]
        points = [Points.obs, dict(Points.obs, reference="b", x=11, z=1)]
        a, b = runs(model, compare(model, points), 0, 1)
        self.assertEqual((a["fixed_matches"], a["shift_m"]), (0, -1))
        self.assertEqual((b["fixed_matches"], b["shift_m"]), (1, 0))


class Ordered(unittest.TestCase):
    def measure(self, xs, slots=(3, 8)):
        model = [dict(id=1, p=Points.ring, balcony_sites=[], sides=[],
                      bays=[dict(x=x, z=0, door=True) for x in slots])]
        points = [dict(Points.obs, reference=str(i), x=x) for i, x in enumerate(xs)]
        return list(ordered(model, compare(model, points)))

    def test_ordered_not_nearest(self):
        a, b = self.measure([4, 2], [8, 3])
        self.assertEqual((a["reference"], a["slot_m"], a["error_m"]), ("1", 3, 1))
        self.assertEqual((b["rank"], b["slot_m"], b["error_m"]), (2, 8, 4))
        self.assertEqual((b["equal_m"], b["equal_error_m"]), (7.5, 3.5))

    def test_keep_unscored_rows(self):
        for xs, slots, status in [([2], [], "count"), ([2], [3, 8], "count"),
                                  ([1, 1], [3, 8], "coincident"),
                                  ([1, 2], [3, 3], "coincident"),
                                  ([1, 12], [3, 8], "outside")]:
            rows = self.measure(xs, slots)
            self.assertEqual(len(rows), len(xs))
            for r in rows:
                self.assertEqual((r["status"], r["error_m"], r["equal_m"]), (status, "", ""))


class MarkerMap(unittest.TestCase):
    @staticmethod
    def way(key, x):
        geometry = [dict(lon=35.11 + (x + dx)/74800, lat=47.85 - dz/111180)
                    for dx, dz in [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]]
        return dict(type="way", id=key, tags={"building": "yes"}, geometry=geometry)

    def test_preserves_missing_and_unlisted_competitors(self):
        from collections import defaultdict
        from sightlines import cells, map_walls, marker_edges

        part = dict(self.way(3, 11), tags={"building:part": "yes"})
        snapshot = dict(elements=[self.way(1, 0), self.way(2, 13), part])
        buildings, rings = map_walls(snapshot, [1, 3])
        self.assertEqual(set(rings), {1, 3})
        self.assertEqual(len(rings[1]), 4)
        self.assertIsNone(rings[3])
        grid = defaultdict(dict)
        for b in buildings:
            for cell in cells(b["p"]):
                grid[cell][b["id"]] = b
        obs = [dict(way=i, reference="a", lon=35.11+12/74800, lat=47.85-5/111180)
               for i in [1, 3]]
        a, b = marker_edges(obs, rings, grid)
        self.assertEqual((a["status"], a["nearest"], a["distance_m"]), ("other", 2, 1))
        self.assertEqual(b, dict(way=3, reference="a", status="missing target"))

    def test_rejects_partial_ambiguous_or_invalid_exports(self):
        from sightlines import map_walls

        way = self.way(1, 0)
        points = way["geometry"]
        for snapshot in [dict(elements=[]), dict(elements=[way], remark="timeout"),
                         dict(elements=[way, way]), dict(elements=[dict(way, type="relation")]),
                         dict(elements=[dict(way, nodes=[1, 2, 3, 4, 5])])]:
            with self.assertRaises(ValueError):
                map_walls(snapshot, [1])
        for geom in [None, [None], points[:-1], [points[0]]*4,
                     [points[0], dict(lon=0, lat=0)]+points[2:],
                     [dict(lon=0, lat=float("nan"))]+points[1:]]:
            with self.assertRaises(ValueError):
                map_walls(dict(elements=[dict(way, geometry=geom)]), [1])
