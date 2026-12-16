import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from yard_cover import patches, green_code


class YardCover(unittest.TestCase):
    def test_discard_noise_and_shoulders_of_tall_crowns(self):
        image = np.zeros((21, 27), dtype="uint8")
        image[5:8, 5:8] = 3
        image[13, 15] = 4
        image[4:7, 16:19] = 3
        image[5, 19] = 9
        peaks = list(patches(image))
        self.assertEqual(len(peaks), 1)
        i, j, h, d = peaks[0]
        self.assertEqual((i, j, d), (6, 6, 9))
        self.assertTrue(20 <= h <= 30)

    def test_green_pixels_use_the_correct_nibble_and_exclude_missing_data(self):
        bounds = [-11, -12, 1133, 1044]
        data = bytes([0x53])
        self.assertEqual(
            [green_code(data, bounds, x, -12) for x in (-12, -11, -10, 1133)],
            [0, 5, 3, 0],
        )
