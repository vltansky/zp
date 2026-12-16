import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from prepare import add_road


def export(kind='tram', **tags):
    roads = []
    add_road(roads, SimpleNamespace(id=1), tags, kind, [(0, 0), (30, 0)])
    return roads[0]


class TramTags(unittest.TestCase):
    def test_gauge_and_contact_power_are_independent(self):
        tram = export(electrified='contact_line', gauge='1524')
        self.assertEqual(tram['gauge'], 1524)
        self.assertEqual(tram['tramPower'], 'contact_line')
        self.assertEqual(export(electrified='no', service='yard')['tramPower'], 'no')
        self.assertTrue(export(service='yard')['yard'])
        self.assertNotIn('tramPower', export())
        self.assertNotIn('gauge', export(gauge='unknown'))
        self.assertNotIn('tramPower', export('rail', electrified='contact_line'))
