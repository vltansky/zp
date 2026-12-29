import unittest

from screen_calls import screen


class Screen(unittest.TestCase):
    def setUp(self):
        self.b = dict(id=61, p=[[0, 0], [17, 0], [17, 10], [0, 10]],
                      type="apartments", n=5, module=16, mapped=0, shop=False, specific=False,
                      entries=0, sides=[], shared=True, bays=[dict(slots=5, walk_bays=4)])
        self.data = dict(model=[self.b], context=dict(restored=[]))

    def test_different_grids(self):
        row, = screen(self.data)
        self.assertEqual((row["status"], row["max_slots"], row["max_walk_bays"]), ("under_five", 5, 4))
        self.b["bays"].append(dict(slots=6, walk_bays=5))
        self.assertEqual(screen(self.data)[0]["status"], "zero_calls")
        del self.b["bays"][0]["walk_bays"]
        self.assertEqual(screen(self.data)[0]["status"], "missing_walk_grid")
        self.b["bays"] = []
        self.assertEqual(screen(self.data)[0]["status"], "no_bay_trace")

    def test_entrance_wins_over_grid(self):
        self.b.update(sides=[[1, 0, 8, 10]], entries=1, mapped=1)
        record = {"61": dict(floors="5", count="1", source="register")}
        row, = screen(self.data, record)
        self.assertEqual((row["status"], row["calls"], row["reference_count"]), ("calls", 1, "1"))
        self.assertIsNone(row["module_estimate"])

    def test_no_false_zero(self):
        self.b.update(shared=False)
        row, = screen(self.data)
        self.assertEqual(row["status"], "other_renderer")
        self.assertIsNone(row["calls"])
        self.data["context"]["restored"].append(dict(id=61, clipped=self.b["p"], p=self.b["p"], n=4))
        row, = screen(self.data)
        self.assertEqual((row["status"], row["levels"]), ("restored", 4))
        self.assertIsNone(row["max_slots"])
        self.assertIsNone(row["calls"])

    def test_unique_slab_calls(self):
        self.assertIsNone(screen(self.data)[0]["slab_calls_hit"])
        self.b["contacts"] = []
        self.assertEqual(screen(self.data)[0]["slab_calls_hit"], 0)
        self.b["contacts"] = [dict(call=2, neighbor=1), dict(call=2, neighbor=3), dict(call=4, neighbor=3)]
        self.assertEqual(screen(self.data)[0]["slab_calls_hit"], 2)
        self.b["shared"] = False
        self.assertIsNone(screen(self.data)[0]["slab_calls_hit"])

    def test_bad_trace(self):
        for records in [{}, {"61": dict(count=1, floors=5, source=" ")}]:
            with self.assertRaises(ValueError):
                screen(self.data, records)
        self.b.update(entries=1)
        with self.assertRaises(ValueError):
            screen(self.data)
        self.data["model"].append(self.b)
        with self.assertRaises(ValueError):
            screen(self.data)
