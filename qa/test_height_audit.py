import unittest

from shapely import box, to_wkb

from qa.height_audit import audit, parse_gem, tile_for


def row(x, value, source="OSM"):
    west = 35.11 + x / 74800
    polygon = box(west, 47.85 - 10 / 111180, west + 10 / 74800, 47.85)
    return {"source": source, "height": value, "geometry": to_wkb(polygon)}


def city(*tags):
    buildings = []
    for index, data in enumerate(tags):
        x = index * 20
        buildings.append({"id": index + 1, "p": list(box(x, 0, x + 10, 10).exterior.coords), **data})
    return {"bounds": [-5, -5, 100, 100], "buildings": buildings}


class HeightAuditTest(unittest.TestCase):
    def test_metric_vs_storeys(self):
        self.assertEqual(parse_gem("H:4+HHT:14.00"), (14.0, 4, None))
        self.assertEqual(parse_gem("HHT:3.50"), (3.5, None, None))
        self.assertEqual(parse_gem("H:9"), (None, 9, None))
        self.assertEqual(parse_gem("HBET:1-5"), (None, None, (1, 5)))
        for unknown in (None, "HAPP:3", "H:4+H:2", "HHT:nan", "HHT:0", "HBET:4-1"):
            self.assertEqual(parse_gem(unknown), (None, None, None))

    def test_obm_exact_and_ranges_are_separate_from_heights(self):
        report = audit("obm", city({"levels": 3}, {"levels": 5, "height": 15}, {}, {"levels": 9}), [
            row(0, "H:3"), row(20, "H:4+HHT:14.00"), row(40, "HBET:1-5"), row(60, "HBET:1-3"),
        ])
        self.assertEqual(report["matched_explicit_osm_heights"], 1)
        self.assertEqual(report["median_absolute_error_m"], 1)
        self.assertEqual(report["exact_level_controls"], 2)
        self.assertEqual(report["same_levels"], 1)
        self.assertEqual(report["new_exact_levels"], 0)
        self.assertEqual(report["range_controls"], 1)
        self.assertEqual(report["inside_range"], 0)
        self.assertEqual(report["proposed_buildings"], 0)

    def test_missing_attribute_does_not_hide_ambiguous_footprint(self):
        report = audit("gba", city({"height": 4}, {}, {}, {}), [
            row(0, 6), row(0, None), row(20, 11), row(40, -1), row(60, float("nan")), row(125, 8),
        ])
        self.assertEqual(report["in_bounds"], 5)
        self.assertEqual(report["matched_explicit_osm_heights"], 0)
        self.assertEqual(report["proposed_buildings"], 1)
        self.assertFalse(report["quality_passed"])

    def test_refuse_partial_tile_coverage(self):
        for dataset in ("gba", "obm"):
            self.assertTrue(tile_for(dataset, (35.05, 47.78, 35.21, 47.89)))
            with self.assertRaises(ValueError):
                tile_for(dataset, (33, 47.78, 35.21, 47.89))
