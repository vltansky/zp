import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from layers import registry, cut_line, protected, rectangle
from shapely.geometry import Point, LineString
from shapely import STRtree


class Coverage(unittest.TestCase):
    def test_historic_snapshot(self):
        def feature(i, start, end, code, kind='Кіоск'):
            return dict(attributes=dict(OBJECTID=i, REG_DATE=start, VALIDITY_TS=end, KIND_TS=kind,
                                        COD_TS_CSTS=code, AREA_TS=8),
                        geometry=dict(x=35.13 + i / 10000, y=47.84))
        rows = [feature(1, 100, 900, 'A'), feature(2, 200, 900, 'A'),
                feature(3, 901, 1200, 'B'), feature(4, 10, 199, 'C'),
                feature(5, 10, 900, '-'), feature(6, 10, 900, '-', 'кіоск')]
        self.assertEqual([a['id'] for a in registry(rows, 500)], ['ts/2', 'ts/5', 'ts/6'])

    def test_interior_crossing_and_open_gate(self):
        road = LineString([(0, -8), (0, 8)]).buffer(3)
        gate = Point(8, 0).buffer(2)
        parts = cut_line([[-12, 0], [16, 0]], STRtree([road, gate]))
        self.assertEqual(len(parts), 3)
        self.assertTrue(all(LineString(p).distance(Point(8, 0)) >= 1.99 for p in parts))

    def test_authored_corridor_and_footprint(self):
        self.assertTrue(protected([]).contains(Point(14.23, -336.79)))
        self.assertTrue(protected([]).contains(Point(-161.88, -255.58)))
        self.assertAlmostEqual(rectangle([0, 0], 8, .73).area, 8)
