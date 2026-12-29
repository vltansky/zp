from pathlib import Path
import tempfile
import unittest

from check_sequences import compare, read_schedule


def block(start, digits):
    return {i: (f"Site {i}", (v, "-")) for i, v in enumerate(digits, start)}


class ScheduleTests(unittest.TestCase):
    def test_overlaps_and_gaps(self):
        old = {**block(2, "12345"), **block(8, "7890")}
        new = {**block(4, "12345"), **block(10, "7890")}
        results = list(compare(old, new))
        self.assertEqual([r["current_row"] for r in results], [4, 5, 6, 7, 8, 10, 11, 12, 13])
        self.assertEqual([r["run_length"] for r in results], [5] * 5 + [4] * 4)
        self.assertEqual(results[0], dict(current_row=4, earlier_row=2, offset=-2,
                         run_length=5, current_address="Site 4", earlier_address="Site 2", vector="1 -"))
        self.assertEqual(len(list(compare(new, old, 5))), 5)

    def test_no_match(self):
        for a, b in (("1112", "1112"), ("1234", "12341234"), ("12341234", "1234"),
                     ("123", "1234")):
            self.assertEqual(list(compare(block(1, a), block(5, b))), [])
        self.assertEqual(list(compare(block(1, "1234"), block(1, "1234"))), [])

    def test_incompatible_windows(self):
        # Only three records on each side of the contested join.
        a, b = block(1, "12348994567"), block(20, "1234567")
        self.assertEqual(list(compare(a, b)), [])
        self.assertEqual(list(compare(b, a)), [])
        self.assertEqual(list(compare(a, block(1, "1234567"))), [])

    def test_invalid_sizes(self):
        with self.assertRaises(ValueError):
            list(compare(block(1, "1234"), block(1, "1234"), 3))
        with self.assertRaises(ValueError):
            list(compare(block(1, "1234"), {7: ("B", ("2",))}))

    def test_reader(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / "sample.csv"
            header = "\ufeffrow,address,vector\n"
            p.write_text(header + '4,"Б, 1",2   -  0\n', encoding="utf-8")
            self.assertEqual(read_schedule(p), {4: ("Б, 1", ("2", "-", "0"))})
            for bad in ("", "0,A,1", "1,B,2\n1,A,3", "1,,1", "1,A,", "1,A,1.5",
                        "1,A,2,3", "2,A", "3, ,0"):
                p.write_text(header + bad, encoding="utf-8")
                with self.assertRaises(ValueError):
                    read_schedule(p)
