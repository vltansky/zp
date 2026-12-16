import unittest

from data.horizon import field


class ShoreTest(unittest.TestCase):
    def test_island_hole_height_and_inland_falloff(self):
        terrain = dict(nx=2, nz=2, x=0, z=0, step=2600, h=[15.5, 15.5, 15.5, 15.5])
        river = dict(type='water', p=[[0, 0], [1200, 0], [1200, 1200], [0, 1200]],
                     holes=[[[400, 400], [600, 400], [600, 600], [400, 600]]])
        lake = dict(type='water', p=[[2400, 400], [2500, 400], [2500, 500], [2400, 500]])
        grid = field(dict(terrain=terrain, bounds=[0, 0, 2505, 1200], areas=[river, lake]), [])
        self.assertEqual(grid.shape, (120, 251, 3))
        self.assertEqual(grid[45, 60].tolist(), [31, 255, 255])
        self.assertEqual(grid[45, 50].tolist(), [31, 0, 255])
        self.assertEqual(grid[45, 245].tolist(), [31, 255, 0])
        self.assertTrue(0 < grid[45, 200, 2] < 255)
