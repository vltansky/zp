import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from tree_survey import peaks, pack, identify


class Canopy(unittest.TestCase):
    def test_canopy_not_isolated_noise_or_low_shrubs(self):
        patch = np.full((64, 64), 2, dtype=np.uint8)
        patch[3, 5] = 22
        patch[17:27, 10:20] = 13
        patch[41:52, 42:51] = 9
        points = peaks(patch)
        self.assertEqual(len(points), 2)
        self.assertEqual(sorted(p[2] for p in points), [9, 13])

    def test_negative_tile_and_height(self):
        self.assertEqual(
            pack(-0.25, -128, 13, 7), (-1, -1, bytes([255, 0, 13 | 4 << 5]))
        )

    def test_unknown_is_not_a_species(self):
        self.assertEqual(identify({}), "unknown")
        self.assertEqual(identify({"genus": "Picea"}), "Picea")
        self.assertEqual(identify({"leaf_type": "broadleaved"}), "broadleaved")
