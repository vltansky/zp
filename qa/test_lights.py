import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from signal_nodes import direction


class SignalImport(unittest.TestCase):
    def test_reversed_way_keeps_its_original_signal_approach(self):
        self.assertEqual(direction('forward', '-1'), -1)
        self.assertEqual(direction('backward', '-1'), 1)
        self.assertEqual(direction('backward', 'no'), -1)
        self.assertEqual(direction('both', 'yes'), 0)
        self.assertEqual(direction(None, None), 0)
