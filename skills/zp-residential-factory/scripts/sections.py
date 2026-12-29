"""Score two frozen section readings without turning agreement into entrance evidence."""
import argparse
import csv
import json
import math
from collections import Counter
from pathlib import Path

from audit import external, save_csv
from transfer import indexed


def positive(value):
    if not value.isascii() or not value.isdecimal() or int(value) < 1:
        raise ValueError("Expected a positive whole number")
    return int(value)


def edge(value):
    if value not in ("T", "B"):
        raise ValueError("Expected T, B or ?")
    return value


def readings(path, keys, field="count", parse=positive):
    labels = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            key = row["key"].strip()
            value = row[field].strip()
            if key in labels or not key or not row["reason"].strip():
                raise ValueError(f"Check duplicate keys and reasons in {path}")
            labels[key] = None if value == "?" else parse(value)
    if labels.keys() != set(keys) or len(labels) != len(keys):
        raise ValueError(f"Expected one reading per distinct key in {path}")
    return labels


def paired(review, sample, first, second, field, parse):
    if sample.keys() - review.keys():
        raise ValueError("Unknown way in sample")
    if first.samefile(second):
        raise ValueError("Supply separate readings")
    a = readings(first, [r["first_key"] for r in sample.values()], field, parse)
    b = readings(second, [r["second_key"] for r in sample.values()], field, parse)
    for way, row in sample.items():
        left, right = a[row["first_key"]], b[row["second_key"]]
        status = ("neither" if left is None and right is None else "one" if None in (left, right)
                  else "agree" if left == right else "disagree")
        joint = left if status == "agree" else None
        yield way, row, left, right, status, joint


def compare(review, sample, first, second):
    for way, row, left, right, status, joint in paired(review, sample, first, second, "count", positive):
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


def compare_edges(review, sample, first, second, headings):
    for way, row, left, right, status, joint in paired(review, sample, first, second, "edge", edge):
        top = float(row["top_deg"])
        ref = row["marker_wall"].strip()
        if not 0 <= top < 360 or ref not in ("", "A", "B") or (ref and not row["marker_url"].strip()):
            raise ValueError(f"Check crop orientation and marker source for {way}")
        game = review[way]
        # Headings point into the slab. Opposite headings give outward wall normals.
        walls = {}
        for face in "AB":
            heading = headings.get(game["key"] + face)
            if heading is None:
                continue
            gap = abs((heading - top) % 360 - 180)
            if gap <= 12:
                walls["T"] = face
            elif gap >= 168:
                walls["B"] = face
        manual = not ref and game["entries_A"] == game["entries_B"] == "" and all(
            game["key"] + face not in headings for face in "AB")
        if len(walls) != 2 and not manual:
            raise ValueError(f"Cannot register crop to both faces for {way}")
        plan = ""
        if game["entries_A"] and game["entries_B"]:
            plan = "".join(f for f in "AB" if int(game["entries_" + f]) > 0)
        result = dict(way=way, first=left, second=right, status=status, joint=joint,
                      top_deg=top, top_wall=walls.get("T", ""), suggested=walls.get(joint, ""),
                      game=plan, marker=ref, source=row["marker_url"])
        for key, wall in [("first", walls.get(left)), ("second", walls.get(right)),
                          ("joint", result["suggested"]), ("bottom", walls.get("B")), ("game", plan)]:
            result[key + "_match"] = wall == ref if ref and wall in ("A", "B") else ""
        yield result


def edge_summary(rows):
    controls = [r for r in rows if r["marker"]]
    tested = [r for r in controls if r["joint"]]
    single = [r for r in tested if r["game_match"] != ""]
    dual = [r for r in tested if r["game"] == "AB"]
    return dict(sample=len(rows), controls=len(controls), readers=dict(Counter(r["status"] for r in rows)),
                tested=len(tested), agree=sum(r["joint_match"] for r in tested),
                bottom_on_joint=sum(r["bottom_match"] for r in tested),
                dual=len(dual), dual_agree=sum(r["joint_match"] for r in dual), single=len(single),
                gained=sum(r["joint_match"] and not r["game_match"] for r in single),
                lost=sum(r["game_match"] and not r["joint_match"] for r in single))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("run", "sample", "first", "second", "output"):
        parser.add_argument(arg, type=Path)
    parser.add_argument("--edges", action="store_true", help="Compare repeated roof edges to marker walls")
    args = parser.parse_args()
    output = external(args.output)
    inputs = indexed(args.run / "review.csv"), indexed(args.sample), args.first, args.second
    if args.edges:
        with (args.run / "views").open() as stream:
            headings = {v["key"]: v["heading"] for v in map(json.loads, stream)}
        rows = list(compare_edges(*inputs, headings))
    else:
        rows = list(compare(*inputs))
    save_csv(output, rows)
    print(json.dumps(edge_summary(rows) if args.edges else summary(rows), indent=2))


if __name__ == "__main__":
    main()
