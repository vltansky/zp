"""Public transport tags survive the conversion to local street coordinates."""

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from prepare import stop_tags, trolley_direction


class TransitTests(unittest.TestCase):
    def test_explicit_no_and_missing_are_distinct(self):
        node = SimpleNamespace(id=123, tags={"shelter": "no", "bench": "yes", "bin": "unknown"})
        self.assertEqual(stop_tags(node), {"node": 123, "stop": {"shelter": False, "bench": True}})

    def test_station_details_distinguish_unknown_from_unlit(self):
        node = SimpleNamespace(id=12, tags={"lit": "no", "departures_board": "timetable", "surface": "asphalt"})
        self.assertEqual(stop_tags(node)["stop"], {"lit": False, "board": "timetable", "surface": "asphalt"})
        node.tags = {"lit": "limited", "surface": "unknown", "departures_board": "unknown"}
        self.assertEqual(stop_tags(node)["stop"], {})

    def test_directions_follow_reversed_road_geometry(self):
        tags = {"oneway": "-1", "trolley_wire:backward": "yes"}
        self.assertEqual(trolley_direction(tags, True), "forward")
        self.assertEqual(trolley_direction({"trolley_wire": "yes"}, False), "both")
        self.assertIsNone(trolley_direction({"highway": "primary"}, True))
