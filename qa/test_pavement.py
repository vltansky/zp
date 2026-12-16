import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from prepare import add_road


class SidewalkTags(unittest.TestCase):
    def convert(self, kind, **tags):
        roads = []
        add_road(roads, SimpleNamespace(id=42), tags, kind, [(0, 0), (12, 0)])
        return roads[0]

    def test_right_and_left_follow_exported_geometry(self):
        for source, dest in [("right", "left"), ("left", "right"), ("both", "both"), ("no", "no")]:
            road = self.convert("residential", sidewalk=source, oneway="-1")
            self.assertEqual(road["p"][0], [12, 0])
            self.assertEqual(road["sidewalk"], dest)
        self.assertNotIn("sidewalk", self.convert("residential", sidewalk="separate"))

    def test_crossing_sidewalk_and_explicit_width(self):
        self.assertEqual(self.convert("footway", footway="sidewalk")["footway"], "sidewalk")
        crossing = self.convert("footway", footway="crossing", width="5")
        self.assertEqual(crossing["w"], 5)
        self.assertTrue(crossing["widthTagged"])
        self.assertNotIn("footway", self.convert("footway", footway="access"))
