"""Synthetic checks for the second canopy pass, independent of the raw tiles."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from verge_scan import crowns


class VergeTest(unittest.TestCase):
    def test_two_neighbouring_low_crowns(self):
        grid = np.zeros((31, 31), dtype=np.uint8)
        for x in (11, 18):
            grid[13:18, x-2:x+3] = 4
            grid[15, x] = 5
        peaks = list(crowns(grid))
        self.assertEqual([(y, x, h) for y, x, h, _ in peaks], [(15, 11, 5), (15, 18, 5)])

    def test_spike_and_low_cover_do_not_become_trees(self):
        grid = np.full((31, 31), 3, dtype=np.uint8)
        grid[15, 15] = 18
        self.assertEqual(list(crowns(grid)), [])


if __name__ == '__main__':
    unittest.main()
