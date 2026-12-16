import sys
from pathlib import Path
import unittest
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from tree_rows import summit_indices, row_samples


class RowDetection(unittest.TestCase):
    def test_no_fill_for_empty_flat_or_isolated_pixels(self):
        for h in (0, 3, 12):
            self.assertEqual(list(summit_indices(np.full((75, 9), h))), [])
        data = np.zeros((75, 9))
        data[13, 5] = 18
        self.assertEqual(list(summit_indices(data)), [])

    def test_find_small_low_crowns_but_reject_tall_side_peak(self):
        data = np.zeros((94, 9))
        data[12:18, 2:7] = 5
        data[53:61, 2:7] = 7
        data[70:83, :1] = 20
        peaks = list(summit_indices(data))
        self.assertEqual(len(peaks), 2)
        self.assertIn(peaks[0], range(12, 18))
        self.assertIn(peaks[1], range(53, 61))

    def test_reversing_a_row_does_not_move_the_sample_grid(self):
        line = [[-4, -3], [1, 2], [19, 3]]
        forward = row_samples(line)
        backward = row_samples(line[::-1])
        np.testing.assert_allclose(forward, backward[::-1, ::-1], atol=1e-6)
