import unittest

from approaches import approaches, snapshot


def block(points):
    return {"id": 42, "p": points}


def road(ref, kind, y, **attrs):
    return dict(id=ref, type=kind, p=[[-100, y], [100, y]], **attrs)


class Approaches(unittest.TestCase):
    points = [[-30, -5], [30, -5], [30, 5], [-30, 5]]

    def test_no_double_count_and_stable_axis(self):
        roads = [road(9, "service", 8), road(3, "service", 23), road(8, "primary", -37)]
        for points in (self.points, self.points[::-1], self.points[1:] + self.points[:1]):
            row, = approaches([block(points)], roads)
            self.assertEqual((row["lane_A"], row["lane_ids_A"]), (9, "3 9"))
            self.assertEqual((row["street_B"], row["street_vote"], row["combined"]), (9, "A", "A"))

    def test_path_alone_is_not_residential_evidence(self):
        roads = [road(1, "footway", -14), road(-1, "service", 15), road(2, "path", 15),
                 road(4, "service", 7.9), road(5, "primary", -15, bridge=True),
                 road(6, "service", 23.1), road(7, "primary", -37.1)]
        row, = approaches([block(self.points)], roads)
        self.assertEqual((row["path_vote"], row["lane_A"], row["street_B"], row["combined"]),
                         ("B", 0, 0, ""))

    def test_conflicts_and_balanced_votes(self):
        roads = [road(1, "service", 15), road(2, "residential", 20)]
        row, = approaches([block(self.points)], roads)
        self.assertEqual(row["combined"], "conflict")
        row, = approaches([block(self.points)], roads + [road(3, "service", -15)])
        self.assertEqual((row["lane_vote"], row["combined"]), ("", "B"))

    def test_rotated_and_transverse(self):
        roads = [dict(id=2, type="service", p=[[12, -50], [12, 50]]),
                 road(1, "service", 0)]
        row, = approaches([block([[y, x] for x, y in self.points])], roads)
        self.assertEqual((row["lane_vote"], row["lane_ids_B"]), ("B", "2"))

    def test_keep_unscored_rows(self):
        triangle = block([[0, 0], [10, 0], [10, 5]])
        square = block([[0, 0], [0, 10], [10, 10], [10, 0]])
        self.assertEqual([t["skipped"] for t in approaches([triangle, square], [])],
                         ["footprint", "ambiguous axis"])

    def test_shift_changes_side_with_fixed_roads(self):
        shifted = [[x, z + 6] for x, z in self.points]
        roads = [road(1, "service", 12), road(2, "service", -7)]
        for points in (shifted, shifted[::-1], shifted[2:] + shifted[:2]):
            row, = snapshot([block(self.points)], roads, [block(points)])
            self.assertEqual((row["game_combined"], row["combined"]), ("A", "B"))
            self.assertEqual((row["shift_m"], row["corner_error_m"]), (6, 0))

    def test_nearly_vertical_axis_relabels_hits_and_ids(self):
        def vertical(k):
            return block([[z + k * x, x] for x, z in self.points])

        roads = [dict(id=5, type="service", p=[[12, -40], [12, 40]])]
        row, = snapshot([vertical(.001)], roads, [vertical(-.001)])
        self.assertTrue(row["reversed"])
        self.assertEqual((row["combined"], row["lane_vote"], row["lane_B"], row["lane_ids_B"]),
                         ("B", "B", 9, "5"))

    def test_snapshot_abstains_on_missing_or_changed_way(self):
        model = [block(self.points)]
        with self.assertRaises(ValueError):
            list(snapshot(model, [], model * 2))
        for other, reason in [
            ([], "missing footprint"),
            ([block(self.points[:3])], "dated footprint"),
            ([block([[x + 21, z] for x, z in self.points])], "different geometry"),
            ([block([[x, z * 1.2] for x, z in self.points])], "different geometry"),
        ]:
            row, = snapshot(model, [], other)
            self.assertEqual(row["skipped"], reason)
            self.assertNotIn("combined", row)
