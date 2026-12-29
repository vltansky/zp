"""Screen a context probe, including short walls outside the frozen inventory."""
import argparse
import json
import math
from collections import Counter
from pathlib import Path

from audit import external, save_csv
from score import alternatives, counts
from transfer import indexed
from views import cameras


def screen(snapshot, records=None):
    model = snapshot["model"]
    ids = {str(b["id"]) for b in model}
    if not ids or len(ids) != len(model) or (records is not None and ids != records.keys()):
        raise ValueError("Expected one snapshot and optional record per way")
    restored = snapshot["context"]["restored"]
    replacements = {str(t["id"]): t for t in restored}
    if len(replacements) != len(restored) or replacements.keys() - ids:
        raise ValueError("Unexpected replacement outline")
    rows = []
    for b in model:
        way = str(b["id"])
        if len(b["sides"]) != b["entries"]:
            raise ValueError(f"Inconsistent entry trace for {way}")
        replacement = replacements.get(way)
        if replacement and replacement["clipped"] != b["p"]:
            raise ValueError(f"Inconsistent replacement for {way}")
        record = records[way] if records is not None else None
        if record is not None and (not record["source"].strip() or
                                   min(int(record["floors"]), int(record["count"])) <= 0):
            raise ValueError(f"Invalid record for {way}")
        # A replacement trace does not contain the replacement's facade bay loop.
        # Never assign the clipped building's bay measurements to that geometry.
        comparable = not replacement and b["shared"]
        slots = max((t["slots"] for t in b["bays"]), default=None) if comparable else None
        walk = None
        if comparable and b["bays"] and all("walk_bays" in slot for slot in b["bays"]):
            walk = max(t["walk_bays"] for t in b["bays"])
        if replacement:
            status = "restored"
        elif not b["shared"]:
            status = "other_renderer"
        elif b["entries"]:
            status = "calls"
        elif slots is None:
            status = "no_bay_trace"
        elif walk is None:
            status = "missing_walk_grid"
        elif walk < 5:
            status = "under_five"
        else:
            status = "zero_calls"
        # One slab can intersect several neighbours and several triangles.
        contacts = b.get("contacts") if comparable else None
        hits = None if contacts is None else len({t["call"] for t in contacts})
        a = c = None
        if comparable:
            try:
                a, c = counts(b, next(cameras(b)))
            except ValueError:
                pass  # The total is still observable on an irregular shell.
        _, estimate = alternatives(b, a, c)
        p = (replacement or b)["p"]
        length = max(math.dist(x, y) for x, y in zip(p, p[1:] + p[:1]))
        rows.append(dict(
            way=way, status=status, subject_type=b["type"], levels=(replacement or b)["n"],
            longest_edge_m=round(length, 4), max_slots=slots, max_walk_bays=walk,
            calls=b["entries"] if comparable else None, side_a=a, side_b=c,
            slab_calls_hit=hits, module_estimate=estimate, specific=b["specific"], mapped=b["mapped"], shop=b["shop"],
            reference_levels=record["floors"] if record else None,
            reference_count=record["count"] if record else None,
            source=record["source"] if record else None,
        ))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--records", type=Path)
    args = parser.parse_args()
    rows = screen(json.loads(args.snapshot.read_text()), indexed(args.records) if args.records else None)
    save_csv(external(args.output), rows)
    print(dict(Counter(t["status"] for t in rows)))


if __name__ == "__main__":
    main()
