"""Run from any directory. All outputs go to a new directory outside Git."""

import argparse
import sys
import csv
import json
import subprocess
from pathlib import Path
from collections import Counter
from views import key, cameras, stand
from score import counts, labels, review

SKILL = Path(__file__).resolve().parents[1]
ROOT = SKILL.parents[1]


def external(directory):
    p = directory.resolve()
    if any((a / ".git").exists() for a in [p, *p.parents]):
        raise ValueError("Use an output directory outside Git")
    return p


def freeze(path, group):
    with path.open(encoding="utf-8-sig") as stream:
        records = [r for r in csv.DictReader(stream) if int(r["group"]) == group]
    ids = [int(r["way"]) for r in records]
    if not ids or len(ids) != len(set(map(key, ids))) or min(ids) <= 0:
        raise ValueError("Empty group, duplicate way or blind key collision")
    return dict(zip(ids, records))


def save_csv(path, rows):
    with path.open("x", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--inventory", type=Path, default=SKILL / "baseline/groups.csv")
    parser.add_argument("--group", type=int, default=1)
    parser.add_argument("--labels", type=Path, nargs=2)
    args = parser.parse_args()
    out = external(args.output)
    if out.exists():
        parser.error("Choose a new directory for this run")
    frozen = freeze(args.inventory, args.group)
    expected = set(map(key, frozen))
    first = second = dict.fromkeys(expected, "?")
    if args.labels:
        if args.labels[0].samefile(args.labels[1]):
            parser.error("Supply independent reviews")
        first, second = (labels(p, expected) for p in args.labels)
    model = json.loads(
        subprocess.check_output(
            ["node", str(SKILL / "scripts/probe.mjs")],
            cwd=ROOT,
            input=json.dumps(list(frozen)),
            text=True,
        )
    )
    if [b["id"] for b in model] != list(frozen):
        raise ValueError("Inventory drift")
    rows = []
    views = []
    rings = [
        (o["id"], o["p"])
        for o in json.loads((ROOT / "data/city.json").read_text())["buildings"]
        if len(o["p"]) > 2
    ]
    for b in model:
        way = b["id"]
        k = key(way)
        prior = frozen[way]
        # Preserve the denominator even when a rectangular wall model is unsafe.
        try:
            both = list(cameras(b))
            v = both[0]
            a, c = counts(b, v)
            near = [
                r
                for i, r in rings
                if i != way
                and min(abs(x - v["x"]) for x, _ in r) < 120
                and min(abs(y - v["y"]) for _, y in r) < 120
            ]
            views.extend(stand(c, near) for c in both)
            status = review(a, c, first[k], second[k])
        except ValueError as error:
            a = c = None
            v = dict(zip(("x", "y"), (sum(axis) / len(axis) for axis in zip(*b["p"]))))
            status = "manual geometry"
            print(way, error, file=sys.stderr)
        rows.append(
            dict(
                way=way,
                key=k,
                address=prior.get("address", ""),
                entries_A=a,
                entries_B=c,
                baseline_entries=prior.get("entries", ""),
                balconies=b["bal"],
                baseline_balconies=prior.get("balconies", ""),
                plan=" ".join(b["plan"]),
                mapped=b["mapped"],
                specific=b["specific"],
                shop=b["shop"],
                first=first[k],
                second=second[k],
                review=status,
                lon=round(35.11 + v["x"] / 74800, 7),
                lat=round(47.85 - v["y"] / 111180, 7),
            )
        )

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

    summary = dict(
        revision=git("rev-parse", "HEAD"),
        dirty=bool(git("status", "--porcelain")),
        group=args.group,
        buildings=len(rows),
        both=sum(bool(r["entries_A"] and r["entries_B"]) for r in rows),
        hidden_views=sum(not v["open"] for v in views),
        labels_used=bool(args.labels),
        triage=Counter(r["review"] for r in rows),
    )
    out.mkdir(parents=True)
    (out / "references").mkdir()
    (out / "model.json").write_text(json.dumps(model))
    (out / "views").write_text("".join(json.dumps(v) + "\n" for v in views))
    (out / "summary.json").write_text(json.dumps(summary, indent=2))
    save_csv(out / "review.csv", rows)
    save_csv(
        out / "blank.csv",
        [dict(key=k, access="?", reason="") for k in sorted(expected)],
    )
    save_csv(
        out / "street.csv",
        [
            dict(
                key=v["key"],
                url="",
                provider="",
                rights="",
                date="",
                camera="",
                visible_span="",
                occlusion="",
                doors_visible="",
                balconies="",
                landmarks="",
                verdict="unknown",
                second_source="",
            )
            for v in views
        ],
    )
    print(json.dumps(summary))


if __name__ == "__main__":
    run()
