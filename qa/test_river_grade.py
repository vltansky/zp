"""Checks against the exported survey, independent of the renderer."""
from base64 import b64decode
import json
from pathlib import Path
import unittest

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely import Point, Polygon

from data.river_grade import PAGE, STEP, N, pools, core_level


DATA = Path(__file__).resolve().parents[1]/'data'


class RiverGradeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.city = json.loads((DATA/'city.json').read_text())
        cls.payload = json.loads((DATA/'riverGrade.json').read_text())

    def test_cliffs_and_rock_outlines_are_distinct(self):
        source = json.loads((DATA/'outcrops.json').read_text())
        self.assertEqual(len(set(f['id'] for f in source)), 50)
        self.assertEqual(sum(f['type']=='cliff' for f in source), 24)
        self.assertEqual(sum(f['type']=='bare_rock' for f in source), 1)
        self.assertTrue(any(f['id']==554614172 and f['name']=='Скелі Лазні' for f in source))

    def test_all_exported_banks_share_both_edges(self):
        for layer in ('stone', 'pages'):
            tiles = {}
            for i, j, raw in self.payload[layer]:
                self.assertNotIn((i, j), tiles)
                block = np.full((N+1, N+1), raw) if isinstance(raw, int) else np.frombuffer(
                    b64decode(raw), np.uint8).reshape(N+1, N+1)
                tiles[i, j] = block
            for (i, j), block in tiles.items():
                if (i+1, j) in tiles:
                    np.testing.assert_array_equal(block[:, -1], tiles[i+1, j][:, 0])
                if (i, j+1) in tiles:
                    np.testing.assert_array_equal(block[-1], tiles[i, j+1][0])

    def test_every_wet_vertex_has_its_own_pool_level(self):
        groups = pools(self.city)
        self.assertEqual([level for level, _ in groups], self.payload['levels'])
        self.assertEqual(self.payload['levels'], [14.5, 48.5])
        # The 96e05728 extension joined all five former lower fragments.
        # Retain one interior sample from each and check both southern cuts.
        self.assertEqual([len(p) for _, p in groups], [2, 1])
        lower = groups[0][1]
        main = max(lower, key=lambda p: p.area)
        for point in [(3324, 6126), (391, 2523), (4388, 7148), (2557, 6903), (-3377, 2779)]:
            self.assertTrue(main.contains(Point(point)), point)
        for polygon in lower:
            self.assertEqual(polygon.bounds[3], self.city['bounds'][3])
        self.assertEqual(groups[1][1][0].bounds[1], self.city['bounds'][1])
        left, top, right, bottom = self.city['bounds']
        x, z = left//PAGE, top//PAGE
        grid = np.zeros(((bottom//PAGE-z+1)*N+1, (right//PAGE-x+1)*N+1), np.uint8)
        for i, j, raw in self.payload['pages']:
            a, b = (i-x)*N, (j-z)*N
            grid[b:b+N+1, a:a+N+1] = raw if isinstance(raw, int) else np.frombuffer(
                b64decode(raw), np.uint8).reshape(N+1, N+1)
        transform = from_origin(x*PAGE-STEP/2, z*PAGE-STEP/2, STEP, -STEP)
        for k, (_, group) in enumerate(groups):
            wet = rasterize(group, out_shape=grid.shape, transform=transform)
            self.assertTrue(np.all(grid[wet>0] == 127+128*k))

    def test_narrow_inlet_cannot_define_a_stage(self):
        strip = Polygon([(0, 0), (2000, 0), (2000, 60), (0, 60)])
        self.assertIsNone(core_level(self.city, strip))
