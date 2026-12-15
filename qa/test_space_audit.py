import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from space_audit import candidates, make_report


class SpaceAuditTest(unittest.TestCase):
    def test_grid_excludes_buildings_classified_surfaces_and_roads(self):
        city = {
            "bounds": [0, 0, 32, 32],
            "buildings": [{"p": [[0, 0], [8, 0], [8, 8], [0, 8]]}],
            "areas": [
                {"type": "grass", "p": [[8, 8], [16, 8], [16, 16], [8, 16]]},
                {"type": "water", "p": [[16, 16], [24, 16], [24, 24], [16, 24]]},
            ],
            "roads": [{"p": [[20, 0], [20, 32]], "w": 4}],
        }
        points, buildings = candidates(city)
        samples = {tuple(p) for p in points}
        self.assertNotIn((4.0, 4.0), samples)
        self.assertNotIn((12.0, 12.0), samples)
        self.assertNotIn((20.0, 20.0), samples)
        self.assertNotIn((20.0, 4.0), samples)
        self.assertIn((4.0, 12.0), samples)
        self.assertEqual(len(buildings), 1)

    def test_partial_edge_tiles_stay_inside_city(self):
        city = {"bounds": [-10, -10, 16, 16], "buildings": [], "areas": [], "roads": []}
        samples, _ = candidates(city)
        self.assertTrue((samples >= -10).all())
        self.assertEqual(len(samples), 9)

    def test_ranked_review_leads_include_uncertainty_and_links(self):
        city = {"bounds": [0, 0, 256, 128]}
        points = np.array([[4.0, 4.0], [12.0, 4.0], [132.0, 4.0]])
        from shapely import Polygon

        report = make_report(
            city, points, [Polygon([(63, 0), (73, 0), (73, 1), (63, 1)])]
        )
        self.assertEqual(report["ranked_tiles"], 2)
        self.assertEqual(report["tiles"][0]["candidate_cells"], 2)
        tile = report["tiles"][0]
        self.assertIn("private lawn", tile["uncertainty"])
        self.assertIn(tuple(tile["center_m"]), {tuple(p) for p in points})
        self.assertTrue(
            tile["links"]["osm"].startswith("https://www.openstreetmap.org/")
        )
        self.assertNotIn("nearby_game_camera", tile["links"])


if __name__ == "__main__":
    unittest.main()
