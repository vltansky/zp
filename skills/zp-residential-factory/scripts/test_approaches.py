import unittest

from approaches import approaches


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
