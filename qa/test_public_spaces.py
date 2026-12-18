import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from public_spaces import Survey


def point(x):
    return SimpleNamespace(lon=35.11+x/74800, lat=47.85, valid=lambda: True)


class PublicSpaces(unittest.TestCase):
    def setUp(self):
        self.survey = Survey({'bounds': [-10, -10, 10, 10], 'items': []})

    def test_park_tag_and_access(self):
        park = SimpleNamespace(id=1, tags={'leisure': 'park', 'name': 'Дубовий гай'})
        self.survey.record(park, 'way', point(0))
        self.assertIn('Дубовий гай', self.survey.sites)
        park.tags.update(name='Приватний сквер', access='private')
        self.survey.record(park, 'way', point(0))
        self.assertNotIn('Приватний сквер', self.survey.sites)

    def test_multipolygon_keeps_relation_id_and_uses_a_visible_outer_node(self):
        tags = {'place': 'square', 'name': 'Майдан Героїв'}
        area = SimpleNamespace(tags=tags, from_way=lambda: False, orig_id=lambda: 23,
                               outer_rings=lambda: [[SimpleNamespace(location=point(x))] for x in [22, 5]])
        self.survey.area(area)
        self.assertEqual(self.survey.sites[tags['name']], ('relation', 23, 5, 0))
        area.orig_id = lambda: 24
        self.survey.area(area)
        self.assertEqual(self.survey.sites[tags['name']][1], 23)


if __name__ == '__main__':
    unittest.main()
