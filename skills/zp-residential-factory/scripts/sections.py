"""Score two frozen section readings without turning agreement into entrance evidence."""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path

from audit import external, save_csv
from transfer import indexed


def positive(value):
    if not value.isascii() or not value.isdecimal() or int(value) < 1:
        raise ValueError("Expected a positive whole number")
    return int(value)


def readings(path, keys):
    labels = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            key = row["key"].strip()
            count = row["count"].strip()
            if key in labels or not key or not row["reason"].strip():
                raise ValueError(f"Check duplicate keys and reasons in {path}")
            labels[key] = None if count == "?" else positive(count)
    if labels.keys() != set(keys) or len(labels) != len(keys):
        raise ValueError(f"Expected one reading per distinct key in {path}")
    return labels


def compare(review, sample, first, second):
    if sample.keys() - review.keys():
        raise ValueError("Unknown way in sample")
    if first.samefile(second):
        raise ValueError("Supply separate readings")
    a = readings(first, [r["first_key"] for r in sample.values()])
    b = readings(second, [r["second_key"] for r in sample.values()])
    for way, row in sample.items():
        left, right = a[row["first_key"]], b[row["second_key"]]
        status = ("neither" if left is None and right is None else "one" if None in (left, right)
                  else "agree" if left == right else "disagree")
        joint = left if status == "agree" else None
        ref = row["document_count"].strip()
        if ref:
            ref = positive(ref)
            if not row["document_url"].strip():
                raise ValueError(f"Missing evidence for {way}")
        game = review[way]["entries"]
        estimate = review[way]["module_estimate"]
        result = dict(way=way, first=left, second=right, status=status, joint=joint,
                      game=game, estimate=estimate, document=ref, source=row["document_url"])
        for key in ("first", "second", "joint", "game", "estimate"):
            value = result[key]
            result[key + "_match"] = int(value) == ref if ref and value not in ("", None) else ""
        yield result


def summary(rows):
    scored = [r for r in rows if r["document"]]
    joint = [r for r in scored if r["joint"] is not None]

    def score(group, field):
        flags = [r[field + "_match"] for r in group if r[field + "_match"] != ""]
        return dict(called=len(flags), correct=sum(flags))

    return dict(sample=len(rows), documented=len(scored), open=len(rows) - len(scored),
                readers=dict(Counter(r["status"] for r in rows)),
                documented_readers=dict(Counter(r["status"] for r in scored)),
                first=score(scored, "first"), second=score(scored, "second"),
                joint=score(joint, "joint"), game_on_joint=score(joint, "game"),
                estimate_on_joint=score(joint, "estimate"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("run", "sample", "first", "second", "output"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    output = external(args.output)
    rows = list(compare(indexed(args.run / "review.csv"), indexed(args.sample), args.first, args.second))
    save_csv(output, rows)
    print(json.dumps(summary(rows), indent=2))


if __name__ == "__main__":
    main()
