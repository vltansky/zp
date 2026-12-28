import unittest
import tempfile
from pathlib import Path
from audit import external, freeze, ROOT, SKILL, save_csv, street_rows, STREET_FIELDS
from archives import query, parse, describe
from views import cameras, key
from score import alternatives, counts, labels, review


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

    def test_all_groups(self):
        rows = freeze(SKILL / "baseline/groups.csv", None)
        self.assertEqual(len(rows), 393)
        self.assertEqual({int(r["group"]) for r in rows.values()}, set(range(1, 21)))
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "overlap.csv"
            path.write_text("group,way\n1,42\n2,42\n")
            with self.assertRaises(ValueError):
                freeze(path, None)

    def test_no_safe_cameras(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "street.csv"
            save_csv(path, street_rows([]), STREET_FIELDS)
            self.assertEqual(path.read_text().splitlines(), [",".join(STREET_FIELDS)])

    def test_external_markers(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d).resolve()
            marker = root / ".git"
            marker.mkdir()
            self.assertEqual(external(root / "scratch"), root / "scratch")
            with self.assertRaises(ValueError):
                external(marker / "scratch")
            (marker / "HEAD").touch()
            with self.assertRaises(ValueError):
                external(root / "scratch")
            nested = root / "nested"
            nested.mkdir()
            (nested / ".git").write_text("gitdir: elsewhere")
            with self.assertRaises(ValueError):
                external(nested / "scratch")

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

    def test_alternative_totals(self):
        b = dict(p=[[0, 0], [56, 0], [56, 14], [0, 14]],
                 module=16, mapped=0, specific=False, shop=False)
        self.assertEqual(alternatives(b, 3, 3), (3, 4))
        self.assertEqual(alternatives(b, 0, 2), (2, 4))
        self.assertEqual(alternatives(b, None, None), (None, None))
        for field in ("mapped", "specific", "shop"):
            self.assertEqual(alternatives({**b, field: True}, 3, 3), (None, None))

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

    def test_deleted_metadata(self):
        result = dict(status="partial", items=[{"status": "deleted"}, {}])
        self.assertEqual(describe(result), "partial 2 (1 marked deleted)")
        self.assertEqual(describe(dict(status="ok", items=[])), "ok 0")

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
