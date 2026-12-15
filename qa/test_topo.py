"""Projection and scoring checks for the optional raster review."""

import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from topo_audit import RasterFrame, review

BBOX = (35.109, 47.849, 35.111, 47.851)


class TopoAuditTests(unittest.TestCase):
    def test_projection_preserves_center_and_cardinal_axes(self):
        frame = RasterFrame(BBOX, 100, 100)
        x, y = frame.pixel((0, 0))
        self.assertAlmostEqual(x, 50, delta=0.01)
        self.assertAlmostEqual(y, 50, delta=0.01)
        self.assertGreater(frame.pixel((10, 0))[0], x)
        self.assertGreater(frame.pixel((0, 10))[1], y)

    def test_rejects_unordered_extent(self):
        with self.assertRaises(ValueError):
            RasterFrame((35.11, 47.851, 35.10, 47.849), 100, 100)

    def test_surface_away_from_osm_has_review_priority(self):
        frame = RasterFrame(BBOX, 128, 128)
        image = Image.new("RGB", (128, 128), (232, 250, 175))
        draw = ImageDraw.Draw(image)
        draw.rectangle((10, 60, 118, 67), fill=(255, 236, 236))
        draw.rectangle((92, 5, 94, 29), fill=(255, 236, 236))
        city = {"roads": [{"p": [[-55, 0], [55, 0]], "type": "footway", "w": 4}]}
        _, tiles = review(image, frame, city, 32)
        self.assertTrue(tiles)
        self.assertLess(tiles[0]["row"], 32)
        self.assertGreater(tiles[0]["column"], 32)
        _, empty = review(Image.fromarray(np.zeros((128, 128, 3), dtype=np.uint8)), frame, {}, 32)
        self.assertFalse(empty)


if __name__ == "__main__":
    unittest.main()
