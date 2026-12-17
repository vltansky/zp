"""Campus grounds and building purpose tags survive the slice."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from prepare import campus_type, purpose_tags, refresh_purpose


class CampusTests(unittest.TestCase):
    def test_campus_kinds(self):
        self.assertEqual(campus_type({"amenity": "school", "name": "Гімназія №50"}), "school")
        self.assertEqual(campus_type({"amenity": "kindergarten"}), "kindergarten")
        self.assertEqual(campus_type({"leisure": "stadium"}), "stadium")
        self.assertEqual(campus_type({"railway": "station"}), "station")
        self.assertIsNone(campus_type({"amenity": "fuel"}))
        self.assertIsNone(campus_type({"leisure": "park"}))

    def test_purpose_tags(self):
        tags = {"amenity": "clinic", "start_date": "1968", "roof:levels": "1", "tourism": "museum", "shop": "x"}
        self.assertEqual(purpose_tags(tags), {"amenity": "clinic", "tourism": "museum", "startDate": "1968", "roofLevels": 1.0})
        self.assertEqual(purpose_tags({"building": "yes"}), {})

    def test_refresh_keeps_geometry(self):
        city = {
            "buildings": [
                {"id": 1, "p": [[0, 0], [1, 0], [1, 1]], "type": "yes", "amenity": "stale"},
                {"id": 2, "p": [[5, 5], [6, 5], [6, 6]], "type": "school"},
            ],
            "areas": [{"type": "grass", "p": []}],
        }
        fresh = {
            "buildings": [
                {"id": 2, "p": [[9, 9]], "type": "yes", "amenity": "school", "startDate": "1936", "levels": 7},
            ],
            "campuses": [{"id": "w3", "type": "school", "p": [[0, 0], [9, 0], [9, 9]], "name": "Школа №3"}],
        }
        out = refresh_purpose(city, fresh)
        self.assertNotIn("amenity", out["buildings"][0])
        self.assertEqual(out["buildings"][1], {"id": 2, "p": [[5, 5], [6, 5], [6, 6]], "type": "school", "amenity": "school", "startDate": "1936"})
        self.assertEqual(out["campuses"][0]["id"], "w3")
        self.assertEqual(out["areas"], [{"type": "grass", "p": []}])


if __name__ == "__main__":
    unittest.main()
