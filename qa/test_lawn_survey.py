import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from lawn_survey import index, composite, pack, GRID, WIDTH, HEIGHT


class Lawns(unittest.TestCase):
    def test_saturated_cloud_water_shadow_and_missing_pixels_are_ignored(self):
        red = np.array([600] * 12 + [0, 2800], dtype=np.uint16)
        nir = np.array([2400] * 13 + [1200], dtype=np.uint16)
        values = index(red, nir, np.array([*range(12), 4, 5]))
        self.assertEqual(np.flatnonzero(np.isfinite(values)).tolist(), [4, 5, 13])
        self.assertAlmostEqual(values[4], .6, places=6)
        self.assertAlmostEqual(values[13], -.4, places=6)

    def test_one_date_or_no_date_uses_the_neutral_code(self):
        x = np.array([[.17, .82, .09, np.nan], [.8, .53, .14, .52], [.22, .64, np.nan, np.nan]])
        self.assertEqual(composite(x).tolist(), [3, 12, 1, 0])

    def test_northwest_first_and_one_nibble_per_sample(self):
        self.assertEqual(pack(np.array([[0, 1], [14, 15]], dtype=np.uint8)), bytes([1, 239]))
        for x,z,u,v in [(-4114,-3336,0,0),(7331,7227,WIDTH,HEIGHT)]:
            lon, lat = GRID.c + GRID.a*u, GRID.f + GRID.e*v
            self.assertAlmostEqual((lon-35.11)*74800, x)
            self.assertAlmostEqual((47.85-lat)*111180, z)
