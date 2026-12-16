import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from yard_trees import side_peaks


class YardTreesTest(unittest.TestCase):
    def test_roadside_peak_must_have_a_separate_inland_signal_in_both_maps(self):
        depth = np.broadcast_to(np.arange(2, 15)[:, None], (13, 35))
        heights = np.zeros_like(depth)
        heights[10:, 2:9] = 21
        heights[3:9, 18:25] = 13
        both = list(side_peaks(heights, heights, depth, 14))
        self.assertTrue(both)
        self.assertTrue(all(18 <= i < 25 for _, i, _ in both))
        self.assertFalse(list(side_peaks(heights, heights * 0, depth, 14)))
