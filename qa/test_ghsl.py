import unittest

import numpy as np
from shapely import box

from data.ghsl_holdout import compare, dominant_cells, predict


class GhslHoldoutTest(unittest.TestCase):
    def test_clips_before_applying_the_sixty_percent_threshold(self):
        # A long building extending from the next pixel counts only by
        # the part in this pixel, even when that neighbour is unlabelled.
        shapes = [box(0, 0, 0.6, 1), box(0.6, 0, 3, 1)]
        self.assertEqual(list(dominant_cells(shapes)), [(0, 0), (0, 1)])
        shapes[0] = box(0, 0, 0.59, 1)
        self.assertIsNone(next(dominant_cells(shapes)))

    def test_product_floor_and_neighbourhood(self):
        patch = np.full((3, 3), -1, dtype='float32')
        patch[1, 1] = 2.6
        self.assertIsNone(predict(patch, 'apartments'))
        patch[0, 2] = 28.8
        self.assertIsNone(predict(patch, 'house'))
        self.assertEqual(predict(patch, 'apartments'), 9)
        patch[1, 1] = 6.4
        self.assertEqual(predict(patch, 'house'), 2)

    def test_tall_bias_counts_only_tall_blocks(self):
        scores = compare([dict(actual=9, baseline=5, candidate=7, type='apartments'),
                          dict(actual=2, baseline=2, candidate=3, type='house')])
        self.assertEqual(scores['baseline']['median_abs'], 2)
        self.assertEqual(scores['candidate']['median_abs'], 1.5)
        self.assertEqual(scores['candidate']['tall_under'], 1)
        self.assertEqual(scores['candidate']['tall_mean_bias'], -2)
