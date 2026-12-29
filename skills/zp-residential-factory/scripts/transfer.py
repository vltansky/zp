"""Compare documented totals with estimates from geographically separated peers."""
import argparse
import csv
import math
from collections import Counter
from pathlib import Path

from audit import external, save_csv


def indexed(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    result = {row["way"]: row for row in rows}
    if not result or not all(result) or len(result) != len(rows):
        raise ValueError(f"Expected one row per way in {path}")
    return result


def distance(a, b):
    # Local approximation in metres for Zaporizhzhia only.
    return math.hypot(
        (float(a["lon"]) - float(b["lon"])) * 74800,
        (float(a["lat"]) - float(b["lat"])) * 111180,
    )


def compare(review, evidence, radius, folds=None):
    """Score each target without training on any member of its optional fold."""
    if folds is not None:
        if folds.keys() != review.keys():
            raise ValueError("Provide one fold per review way")
        folds = {way: (row.get("fold") or "").strip() for way, row in folds.items()}
        if not all(folds.values()):
            raise ValueError("Empty fold label")
    if radius < 0 or evidence.keys() - review.keys():
        raise ValueError("Check radius and evidence way IDs")
    totals = {}
    for way, row in evidence.items():
        count = row["document_count"].strip()
        if count:
            if not row["document_url"].strip() or int(count) < 1:
                raise ValueError(f"Expected a positive sourced count for {way}")
            totals[way] = int(count)

    eligible = {w: r for w, r in review.items() if r["module_estimate"]}
    results = []
    for way, row in review.items():
        peers = Counter()
        if way in eligible:
            for other, candidate in eligible.items():
                if other == way or other not in totals:
                    continue
                if folds is not None and folds[way] == folds[other]:
                    continue
                if any(candidate[k] != row[k] for k in ("group", "floors")):
                    continue
                if distance(row, candidate) > radius:
                    peers[totals[other]] += 1
        n = sum(peers.values())
        mode, votes = peers.most_common(1)[0] if n else ("", 0)
        vote = mode if n >= 5 and votes * 4 >= 3 * n else ""
        estimate = vote or row["module_estimate"]
        count = totals.get(way, "")
        results.append(dict(
            way=way, group=row["group"], excluded_m=radius,
            peers=n, mode_n=votes, peer_vote=vote, section=row["module_estimate"],
            estimate=estimate, game=row["entries"], document=count,
            comparison="ineligible" if not estimate else "unknown" if not count
            else "equal" if int(estimate) == count else "different",
        ))
        if folds is not None:
            results[-1]["fold"] = folds[way]
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("evidence", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--radius", type=int, default=500)
    parser.add_argument("--folds", type=Path, help="CSV with way,fold for every review row")
    args = parser.parse_args()
    review = indexed(args.run / "review.csv")
    results = compare(review, indexed(args.evidence), args.radius,
                      indexed(args.folds) if args.folds else None)
    save_csv(external(args.output), results)
    print(dict(Counter(r["comparison"] for r in results)))


if __name__ == "__main__":
    main()
