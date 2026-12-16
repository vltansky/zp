"""Regression checks on the parking inventory and spatial clearances."""

import json
import unittest
from pathlib import Path
import math

import shapely as sh

CITY = json.loads((Path(__file__).resolve().parents[1] / 'data/city.json').read_text())
LOTS = [a for a in CITY['areas'] if a['type'] == 'parking']
ROADS = sh.STRtree([sh.LineString(r['p']).buffer(r['w'] / 2) for r in CITY['roads']])


def envelope(x, z, angle):
    u, v = math.cos(angle), -math.sin(angle)
    return sh.Polygon([(x + a*u - b*v, z + a*v + b*u)
                       for a, b in [(-2.3, -1.05), (2.3, -1.05), (2.3, 1.05), (-2.3, 1.05)]])


class ParkingTests(unittest.TestCase):
    def test_inventory_and_boulevard(self):
        self.assertEqual(len(LOTS), 207)
        by_id = {a['parking']['id']: a['parking'] for a in LOTS}
        for source in (1451573420, 1441597770, 1441597768, 804240755):
            self.assertGreater(len(by_id[source]['cars']), 0)
        self.assertEqual(by_id[1383971468]['orientation'], 'diagonal')

    def test_no_car_on_a_road_path_or_another_car(self):
        cars = []
        for lot in LOTS:
            region = sh.Polygon(lot['p'], lot.get('holes'))
            source = lot['parking']
            if 'capacity' in source:
                self.assertLessEqual(len(source['cars']), source['capacity'])
            if source.get('access') == 'no':
                self.assertFalse(source['cars'])
            for car in source['cars']:
                rect = envelope(*car)
                self.assertTrue(region.covers(rect), car)
                self.assertFalse(len(ROADS.query(rect, predicate='intersects')), car)
                cars.append(rect)
        self.assertGreater(len(cars), 100)
        tree = sh.STRtree(cars)
        for car in cars:
            self.assertEqual(len(tree.query(car, predicate='intersects')), 1, car.bounds)
