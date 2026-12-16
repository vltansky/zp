import unittest
from data.shore import pier
from shapely import Polygon


class PierTest(unittest.TestCase):
    def test_keep_a_t_shape_instead_of_filling_a_bounding_box(self):
        p = [(0, 0), (10, 0), (10, 2), (6, 2), (6, 8), (4, 8), (4, 2), (0, 2), (0, 0)]
        result = pier(1, p, True)
        self.assertEqual(Polygon(result['p']).area, 32)
        self.assertNotIn('line', result)
        self.assertEqual(len(result['p']), 8)

    def test_width_estimate_stops_at_the_mapped_endpoints(self):
        result = pier(2, [(0, 0), (8, 0)], False)
        self.assertTrue(result['line'])
        self.assertEqual(Polygon(result['p']).bounds, (0, -.95, 8, .95))
