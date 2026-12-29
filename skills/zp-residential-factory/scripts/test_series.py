import unittest

from compare_series import series


class Series(unittest.TestCase):
    row = dict(way=5, reference="north", x=0, z=0, m_per_px=.2,
               width=600, height=300, centres="430,130 170,130 300,130")
    ring = [[-40, -6], [40, -6], [40, 6], [-40, 6]]

    def check(self, ring=None, **changes):
        result, = series({5: ring or self.ring}, [dict(self.row, **changes)], 10)
        return result

    def test_regular(self):
        for ring in [self.ring, self.ring[::-1]]:
            r = self.check(ring)
            self.assertEqual((r["status"], r["gaps_m"], r["clearance_m"]), ("candidate", "26.0 26.0", 20))
            self.assertEqual(len(r["nearest_edges"].split()), 1)

    def test_end_gaps(self):
        self.assertFalse(self.check()["uncovered_end"])
        short = self.check(centres="170,130 300,130")
        self.assertEqual((short["start_m"], short["end_m"]), (14, 40))
        self.assertTrue(short["uncovered_end"])
        self.assertTrue(self.check(centres="200,130 300,130 400,130")["uncovered_end"])
        self.assertEqual(self.check(centres="")["start_m"], "")
        self.assertEqual(self.check(centres="170,130")["uncovered_end"], "")
        self.assertEqual(self.check(centres="95,130 210,130")["start_m"], -1)

    def test_different_axis(self):
        r = self.check([[z, x] for x, z in self.ring], width=300, height=600,
                       centres="150,300 150,430")
        self.assertEqual((r["status"], r["spread_m"], r["points"]), ("candidate", 0, 2))

    def test_abstain(self):
        self.assertEqual(self.check(x=10)["status"], "clipped")
        self.assertEqual(self.check(centres="")["status"], "insufficient")
        self.assertEqual(self.check(centres="300,130 300,130")["status"], "spacing")
        self.assertEqual(self.check(centres="300,130 430,170")["status"], "spread")
        self.assertEqual(self.check(centres="300,80 430,80")["status"], "remote")

    def test_bad_input(self):
        for r in [dict(m_per_px=0), dict(x="nan"), dict(way=8), dict(reference=""),
                  dict(centres="600,150"), dict(centres="1,nan"), dict(centres="4")]:
            with self.assertRaises(ValueError):
                self.check(**r)
        for rows in [[], [self.row, self.row]]:
            with self.assertRaises(ValueError):
                list(series({5: self.ring}, rows, 10))
        with self.assertRaises(ValueError):
            self.check([[0, 0], [2, 1], [4, 2]])
