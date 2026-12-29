"""Retrospective stair-count votes from buildings outside a whole audit."""
import argparse
import json
import math
from collections import Counter
from pathlib import Path

from audit import external, save_csv
from transfer import indexed


def rectangle(points):
    """Opposite-edge averages and vertex mean, in local metres."""
    if len(points) != 4:
        return None
    edges = [math.dist(p, points[i - 1]) for i, p in enumerate(points)]
    length, width = sorted(((edges[i] + edges[i + 2]) / 2 for i in (0, 1)), reverse=True)
    skew = abs(math.dist(points[0], points[2]) - math.dist(points[1], points[3]))
    if (not all(math.isfinite(x) and x > 0 for x in edges)
            or max(edges) > 1.05 * length or min(edges) < .95 * width
            or skew > .12 * width):
        return None
    return length, width, tuple(sum(axis) / 4 for axis in zip(*points))


def compare(review, pool, outlines, radius=500):
    if radius < 0 or not math.isfinite(radius) or review.keys() & pool.keys():
        raise ValueError("Expected disjoint inventories and a finite nonnegative radius")
    sources = set()
    peers = []
    for way, row in pool.items():
        shape = rectangle(outlines[way])
        source = row["source"].strip()
        street = row["street"].strip().casefold()
        floors, count = int(row["floors"]), int(row["count"])
        if (not shape or not source or source in sources or not street
                or min(count, floors) < 1):
            raise ValueError(f"Check peer outline, street, counts and unique source row for {way}")
        sources.add(source)
        peers.append((way, floors, count, street, *shape))

    results = []
    for way, row in review.items():
        shape = rectangle(outlines[way])
        matches = []
        if shape:
            length, width, centre = shape
            for candidate, floors, count, street, long, short, point in peers:
                if (floors == int(row["floors"]) and math.dist(centre, point) >= radius
                        and 95 * length <= 100 * long <= 105 * length
                        and 95 * width <= 100 * short <= 105 * width):
                    matches.append((candidate, count, street))
        votes = Counter(count for _, count, _ in matches)
        mode, n = votes.most_common(1)[0] if votes else (None, 0)
        streets = {street for _, count, street in matches if count == mode}
        accept = n >= 5 and 10 * n >= 9 * len(matches) and len(streets) >= 3
        results.append(dict(
            way=way, radius=radius, peers=len(matches), votes=json.dumps(votes, sort_keys=True),
            supporting_streets=len(streets), estimate=mode if accept else "",
            status="vote" if accept else "abstain" if shape else "irregular",
            peer_ways=" ".join(sorted(w for w, _, _ in matches)),
        ))
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("pool", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--radius", type=int, default=500)
    args = parser.parse_args()
    context = json.loads((args.run / "context.json").read_text())
    outlines = {str(b["id"]): b["p"] for b in context["buildings"] if b["layer"] == "city"}
    # Use the audited input shell even if scenery restored a different render outline.
    outlines.update({str(b["id"]): b["p"] for b in json.loads((args.run / "model.json").read_text())})
    results = compare(indexed(args.run / "review.csv"), indexed(args.pool), outlines, args.radius)
    save_csv(external(args.output), results)
    print(dict(Counter(r["status"] for r in results)))


if __name__ == "__main__":
    main()
