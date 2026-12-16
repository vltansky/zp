import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from front_gardens import classify


class GardenTest(unittest.TestCase):
    def test_low_patch_is_supported_in_both_products_and_outside_tall_edges(self):
        low = np.full((7, 7), 2)
        green = np.full_like(low, 9)
        self.assertEqual(classify(low, low, green)[3, 3], 2)
        self.assertFalse(classify(low * 0, low, green).any())
        tree = low.copy()
        tree[3, 4] = 9
        self.assertEqual(classify(tree, tree, green)[3, 3], 0)
        self.assertEqual(classify(tree, tree, green)[3, 4], -2)

    def test_absent_vegetation_index_does_not_mean_bare_soil(self):
        empty = np.zeros((5, 5))
        self.assertFalse(classify(empty, empty, empty).any())
        self.assertTrue((classify(empty, empty, empty + 4) == -1).all())
