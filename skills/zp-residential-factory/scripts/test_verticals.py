import math
import unittest
from collections import defaultdict

from sightlines import cells, vertical_spans


class VerticalTest(unittest.TestCase):
    def setUp(self):
        self.grid = defaultdict(dict)
        self.rings = {}
        self.wall(1, [[-6, -10], [6, -10], [6, -12], [-6, -12]])
        self.row = dict(way=1, reference="windows", x=0, z=0, heading=0,
                        samples=101, height=101, pitch=0, hfov=90,
                        upper_x=65, upper_y=20, lower_x=65, lower_y=50, intervals=2)

    def wall(self, owner, ring):
        self.rings[owner] = ring
        for cell in cells(ring):
            self.grid[cell][owner] = dict(id=owner, p=ring)

    def result(self, angular=False, **changes):
        row, = vertical_spans([dict(self.row, **changes)], self.rings, self.grid, angular=angular)
        return row

    def test_off_axis_and_drift(self):
        r = self.result(lower_x=55)
        self.assertEqual(r["status"], "same edge")
        self.assertAlmostEqual(r["interval_m"], 300 / 101, places=4)
        self.assertAlmostEqual(r["drift_m"], 200 / 101, places=4)

    def test_tilted_view(self):
        # Project two points at x=2, z=-10, heights 6 and 0 relative to the eye.
        s, c = math.sin(.2), math.cos(.2)
        def point(y):
            depth = 10 * c + y * s
            return 50 + 101 / depth, 50 - 50.5 * (y * c - 10 * s) / depth
        u, v = point(6)
        a, b = point(0)
        r = self.result(pitch=math.degrees(.2), upper_x=u, upper_y=v, lower_x=a, lower_y=b)
        self.assertEqual((r["interval_m"], r["drift_m"]), (3, 0))

    def test_panorama(self):
        r = self.result(angular=True, hfov=101, pitch=10)
        expected = 5 * (math.tan(math.radians(40)) - math.tan(math.radians(10))) / math.cos(math.radians(15))
        self.assertAlmostEqual(r["interval_m"], expected, places=4)
        with self.assertRaises(ValueError):
            self.result(angular=True, hfov=101, pitch=60)

    def test_blocked_and_different_segments(self):
        self.wall(2, [[1, -4], [2, -4], [2, -5], [1, -5]])
        r = self.result(lower_x=50)
        self.assertEqual((r["upper_status"], r["lower_status"], r["interval_m"]), ("other audit", "target", ""))
        self.wall(3, [[-1, -3], [0, -4], [1, -3], [1, -6], [-1, -6]])
        r = self.result(way=3, upper_x=45, lower_x=55)
        self.assertEqual((r["status"], r["interval_m"]), ("different edges", ""))

    def test_invalid_input(self):
        for args in [dict(intervals=0), dict(lower_y=19), dict(upper_x=101),
                     dict(upper_y=float("nan")), dict(pitch=-90)]:
            with self.assertRaises(ValueError):
                self.result(**args)
        with self.assertRaises(ValueError):
            list(vertical_spans([self.row, self.row], self.rings, self.grid))
