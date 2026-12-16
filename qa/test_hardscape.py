import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from hardscape import kind


class Hardscape(unittest.TestCase):
    def test_closed_area_semantics(self):
        self.assertEqual(kind({"area:highway": "pedestrian"}), "footway")
        self.assertEqual(kind({"highway": "footway", "area": "yes"}), "footway")
        self.assertEqual(kind({"railway": "platform", "public_transport": "platform"}), "platform")
        self.assertEqual(kind({"highway": "service", "area": "yes", "surface": "paving_stones"}), "forecourt")

    def test_existing_and_unrelated_features_do_not_become_paving(self):
        for tags in [{"highway": "pedestrian", "area": "yes"}, {"area:highway": "footway", "layer": "-1"},
                     {"public_transport": "platform", "building": "yes"}, {"natural": "water", "surface": "paving_stones"},
                     {"area:highway": "footway", "surface": "dirt"}, {"highway": "footway"},
                     {"area:highway": "pedestrian", "bridge": "yes"}, {"highway": "service", "area": "yes"}]:
            self.assertIsNone(kind(tags))
