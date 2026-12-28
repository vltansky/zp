import unittest
import tempfile
from pathlib import Path
from audit import external, freeze, ROOT, SKILL
from archives import query, parse
from views import cameras, key, stand
from score import counts, labels, review


class Factory(unittest.TestCase):
    def test_frozen_group(self):
        g = freeze(SKILL / "baseline/groups.csv", 1)
        self.assertEqual(len(g), 47)
        self.assertEqual(sum(int(r["entries"]) for r in g.values()), 203)
        self.assertEqual(sum(r["entries"] == "6" for r in g.values()), 19)
        expected = set(map(key, g))
        a, b = [
            labels(SKILL / "baseline" / name, expected)
            for name in ["first.csv", "second.csv"]
        ]
        self.assertEqual(sum(a[k] == b[k] != "?" for k in a), 9)

    def test_readonly(self):
        with self.assertRaises(ValueError):
            external(ROOT / "foo")

    def test_unknown(self):
        self.assertEqual(review(3, 3, "?", "?"), "uncertain")
        self.assertEqual(review(3, 0, "A", "B"), "uncertain")
        self.assertEqual(review(3, 3, "B", "B"), "check extra side")
        self.assertEqual(review(3, 0, "B", "B"), "check missing side")
        self.assertEqual(review(0, 3, "B", "B"), "consistent")

    def test_geometry(self):
        pts = [[0, 0], [60, 0], [60, 14], [0, 14]]
        for ring in [pts, pts[::-1], pts[2:] + pts[:2]]:
            a, b = cameras({"id": 1, "p": ring})
            self.assertEqual((a["dy"], b["dy"]), (1, -1))
            self.assertEqual(counts({"id": 1, "sides": [[1, 0, 20, 14]]}, a), (1, 0))
            with self.assertRaises(ValueError):
                counts({"id": 1, "sides": [[0, 1, 0, 12]]}, a)

    def test_blocked_camera(self):
        a, _ = cameras({"id": 1, "p": [[0, 0], [60, 0], [60, 14], [0, 14]]})
        self.assertEqual(stand(a, [])["reach"], 36)
        # A house from 28 to 45 m away: stand in front of it, not inside.
        house = [[0, 35], [60, 35], [60, 52], [0, 52]]
        self.assertEqual(stand(a, [house])["reach"], 24)
        wall = [[0, 16], [60, 16], [60, 90], [0, 90]]
        self.assertFalse(stand(a, [wall])["open"])

    def test_square(self):
        with self.assertRaises(ValueError):
            list(cameras({"id": 5, "p": [[0, 0], [10, 0], [10, 10], [0, 10]]}))

    def test_duplicate(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "duplicate.csv"
            f.write_text("group,way\n1,42\n1,42\n")
            with self.assertRaises(ValueError):
                freeze(f, 1)
            f.write_text("key,access\na,A\na,A\n")
            with self.assertRaises(ValueError):
                labels(f, {"a"})

    def test_partial(self):
        self.assertEqual(
            parse("kartaview", {"result": {"hasMoreData": True, "data": []}}),
            ([], True),
        )
        with self.assertRaises(KeyError):
            parse("commons", {"error": {}})
        self.assertIn("gsradius=135", query("commons", {"lon": 35, "lat": 47}, 135))


if __name__ == "__main__":
    unittest.main()
