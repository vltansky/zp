import unittest

from audit import stack_margins


def slab(n=5, stacks=(1, 4), blocked=(), rule="third"):
    return dict(id=8, p=[[0, 0], [20, 0], [20, 7], [0, 7]], sides=[],
                bays=[dict(x=i+1, z=0, slot=i, slots=n, rule=rule, wall_run=3,
                           shell_edge=0, door=i in blocked, stair=i in blocked) for i in range(n)],
                balcony_sites=[[1, 0, i+1, 0, y, False] for i in stacks for y in (3, 6)])


class TestMargins(unittest.TestCase):
    def result(self, b):
        row, = stack_margins([b])
        return row

    def test_last_stack_and_direction(self):
        r = self.result(slab())
        self.assertEqual((r["first_gap"], r["last_gap"], r["last_calls"]), (1, 0, 2))
        self.assertEqual((r["removed"], r["added"], r["calls"]), (2, 2, 4))
        self.assertTrue(r["adjacent_open"])

    def test_blocked_predecessor_preserves_door(self):
        r = self.result(slab(blocked=(3,)))
        self.assertFalse(r["adjacent_open"])
        self.assertEqual((r["indexed"], r["reindexed"], r["removed"], r["added"]), (2, 1, 2, 1))

    def test_reversal_invariant(self):
        r = self.result(slab(n=7, stacks=(1, 5), rule="fourth"))
        self.assertEqual((r["removed"], r["added"]), (0, 0))
        self.assertEqual((r["first_gap"], r["last_gap"]), (1, 1))
        self.assertNotIn("adjacent_open", r)

    def test_suppress_unmatched_index_test(self):
        for b in (slab(rule="archive"), slab(stacks=(1,)), slab(stacks=())):
            self.assertNotIn("period", self.result(b))
        self.assertNotIn("first_gap", self.result(slab(stacks=())))

    def test_separate_runs_and_invalid_controls(self):
        b = slab()
        b["bays"] += [dict(r, x=r["x"]+7, wall_run=4) for r in b["bays"]]
        self.assertEqual([r["calls"] for r in stack_margins([b])], [4, 0])
        b["bays"][0]["slot"] = 2
        self.assertEqual(next(stack_margins([b]))["skipped"], "inconsistent run")
        b["bays"][0]["x"] = 2
        self.assertEqual(self.result(b)["skipped"], "repeated centre")
        self.assertEqual(self.result(slab(n=4))["skipped"], "unmatched balcony")
        self.assertEqual(self.result(slab(n=0, stacks=()))["skipped"], "no slots")
