import sys
import unittest
from pathlib import Path
from shapely import Polygon, LineString, STRtree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from plates import frontage, modern, street_key


class PlaqueTests(unittest.TestCase):
    def test_house_faces_its_own_street_not_the_closest_corner_road(self):
        house = Polygon([(0, 0), (0, 12), (34, 12), (34, 0)])
        index = STRtree([house])
        self.assertEqual(frontage(house, LineString([(-5, -23), (45, -23)]), index), (3, 0))
        self.assertEqual(frontage(house, LineString([(-4, -4), (-4, 31)]), index), (0, 1))
        self.assertIsNone(frontage(house, LineString([(0, -201), (40, -201)]), index))

    def test_no_sightline_through_another_house(self):
        a = Polygon([(0, 0), (0, 12), (34, 12), (34, 0)])
        b = Polygon([(-6, -3), (-6, -10), (40, -10), (40, -3)])
        self.assertIsNone(frontage(a, LineString([(0, -15), (40, -15)]), STRtree([a, b])))

    def test_district_style_requires_exact_street_and_district(self):
        self.assertEqual(modern('Соборний проспект', 2825879), 'voz-sob')
        self.assertEqual(modern('проспект Соборний', 2825875), 'ole-sob')
        self.assertFalse(modern('Соборний проспект', None))
        self.assertFalse(modern('вулиця Леоніда Жаботинського', 2825879))
        self.assertNotEqual(street_key('Соборна вулиця'), street_key('Соборний проспект'))
