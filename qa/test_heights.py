import gzip
import json
from pathlib import Path
import tempfile
import unittest

from shapely import box

from data.enrich_heights import AUTHORED, build_output, make_source, matched_buildings


def building(identifier, x, **properties):
    return {"id": identifier, "p": [(x, 0), (x + 10, 0), (x + 10, 10), (x, 10)], **properties}


class HeightEnrichmentTest(unittest.TestCase):
    def test_reads_cropped_wgs84_microsoft_input(self):
        def feature(x, height):
            west = 35.11 + x / 74800
            east = west + 10 / 74800
            polygon = box(west, 47.85 - 10 / 111180, east, 47.85)
            return {
                "type": "Feature",
                "geometry": polygon.__geo_interface__,
                "properties": {"height": height},
            }

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "source.csv.gz"
            with gzip.open(path, "wt", encoding="utf-8") as stream:
                for item in (feature(0, 8), feature(12, -1), feature(100, 9)):
                    stream.write(json.dumps(item) + "\n")
            polygons, heights, stats = make_source([path], "height", [-20, -20, 30, 30])
        self.assertEqual(heights, [8])
        self.assertEqual(stats["source_footprints_in_bounds"], 2)
        self.assertAlmostEqual(polygons[0].area, 100)

    def test_skips_authored_duplicate_and_ambiguous_matches(self):
        city = {"buildings": [
            building(1, 0), building(138150860, 20), building(91234451, 120),
            building(2, 40), building(3, 60), building(3, 80),
            building(4, 100), building(5, 100),
        ]}
        geometries = [box(x, 0, x + 10, 10) for x in (0, 20, 40, 41, 60, 100, 120)]
        self.assertEqual(matched_buildings(city, geometries, [10] * 7, AUTHORED), {1: 10})

    def test_requires_independent_height_controls_and_preserves_mapped_values(self):
        buildings = [building(n, 20 * n, height=10) for n in range(1, 21)]
        buildings += [building(21, 420, levels=2), building(22, 440)]
        city = {"buildings": buildings}
        matches = dict.fromkeys(range(1, 23), 11)
        stats = {}
        self.assertEqual(build_output(city, matches, stats), {22: 11})
        self.assertEqual(stats["matched_explicit_osm_heights"], 20)
        self.assertEqual(stats["matched_level_proxies"], 1)
        self.assertEqual(build_output(city, {1: 11, 22: 11}, {}), {})
        self.assertEqual(build_output(city, dict.fromkeys(matches, 28), {}), {})


if __name__ == "__main__":
    unittest.main()
