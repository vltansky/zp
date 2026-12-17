import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from crown_grounding import options


class CrownGroundingTest(unittest.TestCase):
    def setUp(self):
        self.peak = [-.25, -5.25, 12, 9, "road"]
        self.layer = np.full((23, 23), 12)

    def test_a_separate_crown_cannot_lend_its_support_across_a_gap(self):
        other = self.layer.copy()
        other[:, 13] = 0
        points = options(self.peak, self.layer, other, self.layer)
        self.assertTrue(points)
        self.assertTrue(all(p[0] < .75 for p in points))

    def test_a_summit_without_a_second_height_estimate_is_not_moved(self):
        other = self.layer.copy()
        other[11, 11] = 0
        self.assertEqual(options(self.peak, self.layer, other, self.layer), [])

    def test_even_a_large_flat_patch_cannot_move_a_trunk_outside_the_crown(self):
        points = options(self.peak, self.layer, self.layer, self.layer)
        self.assertEqual(points[0][:2], self.peak[:2])
        self.assertTrue(all(np.hypot(x+.25, z+5.25) <= .48*9 for x,z,*_ in points))
        self.assertEqual(points, options(self.peak, self.layer, self.layer, self.layer))
