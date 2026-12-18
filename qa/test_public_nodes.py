import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from public_nodes import category, review


class PublicNodeTest(unittest.TestCase):
    def test_retain_attractions_and_flagpoles_without_reclassifying_monuments(self):
        self.assertEqual(category({"tourism": "attraction", "name": "Кільце Єдності"}), "attraction")
        self.assertEqual(category({"historic": "cannon"}), "cannon")
        self.assertEqual(category({"man_made": "flagpole"}), "flagpole")
        self.assertEqual(category({"tourism": "artwork"}), "artwork")
        self.assertIsNone(category({"tourism": "attraction", "historic": "monument"}))
        self.assertIsNone(category({"tourism": "hotel"}))

    def test_keep_separate_nodes_near_one_sculpture_for_review(self):
        points = [(8, [4, 5], {"historic": "cannon"}), (7, [5, 5], {"historic": "cannon"}),
                  (6, [9, 4], {"man_made": "flagpole"})]
        result = review(points, [0, 0, 8, 8], [[4, 5]])
        self.assertEqual([p["node"] for p in result], [7, 8])
        self.assertEqual([p["distance"] for p in result], [1, 0])
