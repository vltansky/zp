import sys
import unittest
from pathlib import Path

import shapely as sh

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from edge_extension import Seams, merge_shapes, merge_terrain


class ExtensionTest(unittest.TestCase):
    def test_south_replaces_only_clipped_part(self):
        seams = Seams([0, 0, 10, 10], [0, 0, 10, 15])
        kept = dict(id=1, p=[[0, 3], [5, 4]])
        end = dict(id=1, p=[[5, 8], [5, 10]])
        longer = dict(id=1, p=[[5, 8], [5, 14]])
        self.assertEqual(merge_shapes(seams, [kept, end], [longer]), [kept, longer])

    def test_strips_partition_each_expansion(self):
        for mask in range(1, 16):
            seams = Seams([0, 0, 10, 10], [-(mask & 1), -(mask & 2), 10 + (mask & 4), 10 + (mask & 8)])
            parts = [sh.box(*rect) for rect in seams.strips()]
            self.assertTrue(sh.union_all(parts).equals(seams.region()))
            self.assertEqual(sum(part.area for part in parts), seams.region().area)

    def test_southern_terrain_fades_over_four_steps(self):
        old = dict(x=0, z=0, nx=2, nz=2, step=25, h=[1, 2, 4, 8])
        new = dict(x=-25, z=-25, nx=4, nz=7, step=25, h=[0]*28)
        heights = merge_terrain(old, new)["h"]
        self.assertEqual(heights[5:7] + heights[9:11], old["h"])
        self.assertEqual(heights[10::4], [8, 6, 4, 2, 0])
