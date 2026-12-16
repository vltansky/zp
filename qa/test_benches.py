import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from prepare import bench_tags


class BenchTests(unittest.TestCase):
    def test_short_backless_seat_keeps_negative_observations(self):
        n = SimpleNamespace(id=33, tags={"seats": "2", "bin": "no", "backrest": "no",
                                       "armrest": "yes", "material": "wood"})
        self.assertEqual(bench_tags(n), {"node": 33, "seat": {
            "seats": 2, "bin": False, "backrest": False, "armrest": True, "material": "wood"}})

    def test_unknown_properties_do_not_become_claims(self):
        for v in ["0", "unknown", "-3", "3;4", "99"]:
            n = SimpleNamespace(id=7, tags={"seats": v, "material": "?", "backrest": "maybe"})
            self.assertEqual(bench_tags(n), {"node": 7})
