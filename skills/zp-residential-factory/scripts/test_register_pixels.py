import unittest

from register_pixels import register


class Directions(unittest.TestCase):
    row = dict(way=1, reference="view", point="a", samples=500, height=240,
               heading=358, pitch=10, hfov=90, photo_heading=4, photo_pitch=1,
               photo_width=500, photo_height=240, photo_hfov=120, column=249.5, row=119.5)

    def test_centre_wrap_and_pitch(self):
        r, = register([self.row])
        self.assertEqual((r["status"], r["matched_column"], r["matched_row"]), ("inside", 224.5, 82))

    def test_oblique_round_trip(self):
        for x, y in ((45, 65), (385, 206), (249, 133)):
            r, = register([dict(self.row, column=x, row=y)])
            self.assertEqual(r["status"], "inside")
            back, = register([dict(self.row, column=r["matched_column"], row=r["matched_row"])], inverse=True)
            self.assertAlmostEqual(back["matched_column"], x, places=5)
            self.assertAlmostEqual(back["matched_row"], y, places=5)

    def test_unseen_and_invalid(self):
        r = dict(self.row, photo_heading=178)
        self.assertEqual(next(register([r]))["status"], "outside")
        self.assertEqual(next(register([r], inverse=True))["status"], "behind")
        for rows in ([r, r], [dict(r, photo_pitch=70)], [dict(r, heading="nan")],
                     [dict(r, column=499.6)], [dict(r, photo_width=0)]):
            with self.assertRaises(ValueError):
                list(register(rows))
