"""The landward cliff survives a footing correction on a surveyed path."""
import unittest

import numpy as np

from data.island_trail_grade import crossings, grade_trails


class IslandTrailTest(unittest.TestCase):
    def test_short_crossing_at_the_mesh_diagonal(self):
        road = dict(id=340929522, type='path', p=[[.1, 1.], [3.01, 1.]])
        spans = list(crossings(dict(roads=[road]), 0, 0, 4))
        self.assertEqual(len(spans), 2)
        self.assertEqual(spans[0], (((0, 0), (0, 1), (1, 0)), (-1., 1., 0.)))
        self.assertEqual(spans[1], (((1, 1), (0, 1), (1, 0)), (1., 0., -1.)))

    def test_longitudinal_grade_and_exclusions(self):
        # Height above water falls from 16 m to 4 m in a single 4 m quad.
        # The same cliff continues on the row beside the traverse.
        source = np.tile([0., .25, .75, 1.], (4, 1))
        road = dict(id=340929522, type='path', p=[[.1, 4.], [11.9, 4.]])

        def base(city, x, z):
            return np.full_like(x, 30.5, dtype=float)

        for protected in ('rim', 'fixed', 'setback'):
            grade = source.copy()
            fields = dict(rim=np.zeros_like(grade, bool), fixed=np.ones_like(grade),
                          setback=np.ones_like(grade))
            fields[protected][1, 2] = int(protected == 'rim')
            grade_trails(dict(roads=[road]), grade, **fields, left=0, top=0, step=4, sample=base)
            self.assertLess(np.max(np.abs(np.diff(grade[1])))*4, 1.7)
            self.assertEqual(grade[1, 2], source[1, 2])
            np.testing.assert_array_equal(grade[[0, 2, 3]], source[[0, 2, 3]])
