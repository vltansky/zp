import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from prepare import area_type


class MappedPlanting(unittest.TestCase):
    def test_keep_flowerbeds_distinct_from_grass_or_private_gardens(self):
        self.assertEqual(area_type({'landuse': 'flowerbed'}), 'flowerbed')
        self.assertEqual(area_type({'landuse': 'grass'}), 'grass')
        self.assertEqual(area_type({'leisure': 'garden'}), 'park')
