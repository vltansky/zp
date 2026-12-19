"""Checks for the city detail extractor."""

import sys
import unittest
from pathlib import Path

import shapely as sh

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from osm_details import REGION, barrier_attributes, classify, polygons, lines, point_record, stray_gate


class ExtractionTests(unittest.TestCase):
    def test_barriers_and_civilian_features(self):
        self.assertEqual(classify({"barrier": "lift_gate"}), "gate")
        self.assertEqual(classify({"highway": "traffic_signals"}), "signal")
        self.assertEqual(classify({"shop": "kiosk"}), "kiosk")
        self.assertIsNone(classify({"barrier": "fence", "military": "base"}))
        self.assertIsNone(classify({"barrier": "gate", "access": "private"}))

    def test_drops_gate_nodes_off_every_way(self):
        self.assertTrue(stray_gate(1305028846, "gate", {1, 2}))
        self.assertFalse(stray_gate(1305028846, "gate", {1305028846}))
        self.assertFalse(stray_gate(3881938165, "gate", set()))
        self.assertFalse(stray_gate(7, "bollard", set()))

    def test_clips_border_crossing_line_with_outside_endpoints(self):
        x, z, east, _ = REGION.bounds
        self.assertEqual(lines([(x - 5, z + 1), (east + 5, z + 1)]),
                         [[[x, z + 1], [east, z + 1]]])

    def test_rejects_degenerate_geometry(self):
        self.assertEqual(lines([(0, 0), (0, 0)]), [])
        self.assertEqual(polygons(sh.Polygon([(0, 0), (1, 1), (2, 2)])), [])

    def test_clips_polygon_and_preserves_open_exterior(self):
        x, z, _, _ = REGION.bounds
        [ring] = polygons(sh.box(x - 5, z + 1, x + 5, z + 6))
        self.assertEqual(len(ring), 4)
        self.assertTrue(all(REGION.covers(sh.Point(p)) for p in ring))
        self.assertNotEqual(ring[0], ring[-1])

    def test_points_omit_free_text_and_accept_numeric_heading(self):
        tag = {"direction": "0", "name": "Omitted", "operator": "Omitted"}
        record = point_record("osm/n1", "signal", sh.Point(0, 0), tag)
        self.assertEqual(set(record), {"id", "kind", "p", "angle"})
        self.assertAlmostEqual(record["angle"], -1.5708, places=5)
        self.assertNotIn("angle", point_record("osm/n1", "gate", sh.Point(0, 0), {"direction": "nan"}))
        self.assertIsNone(point_record("osm/n1", "gate", sh.Point(1e5, 0), {}))

    def test_barrier_attributes_keep_only_supported_facts(self):
        self.assertEqual(
            barrier_attributes({"fence_type": "railing", "material": "steel", "height": "1.2 m",
                                "name": "Omitted", "colour": "purple"}),
            {"fenceType": "railing", "material": "steel", "height": 1.2},
        )
        self.assertEqual(barrier_attributes({"fence_type": "made_up", "material": "plastic",
                                             "height": "5 ft"}), {})
        self.assertEqual(barrier_attributes({"fence_type": "wood", "height": "12"}),
                         {"fenceType": "wood"})


if __name__ == "__main__":
    unittest.main()
