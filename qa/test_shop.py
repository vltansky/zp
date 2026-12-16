"""Retail categories belong to the source POI, independently of its display name."""
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from prepare import retail_tags


class RetailTests(unittest.TestCase):
    def test_category_and_id_only(self):
        cafe = SimpleNamespace(id=471, tags={"amenity": "cafe", "phone": "ignored"})
        self.assertEqual(retail_tags(cafe), {"node": 471, "retail": "cafe"})
        bakery = SimpleNamespace(id=472, tags={"shop": "bakery", "amenity": "cafe"})
        self.assertEqual(retail_tags(bakery), {"node": 472, "retail": "bakery"})
