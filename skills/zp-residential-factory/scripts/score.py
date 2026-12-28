import csv
import math


def labels(path, expected):
    with open(path, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    d = {r["key"]: r["access"] for r in rows}
    if (
        len(d) != len(rows)
        or set(d) != expected
        or not set(d.values()) <= {"A", "B", "?"}
    ):
        raise ValueError("Provide one key,access row per building using A, B or ?")
    return d


def counts(b, v):
    offsets = []
    for u, t, x, y in b["sides"]:
        offset = (x - v["x"]) * v["dx"] + (y - v["y"]) * v["dy"]
        if abs(offset) < 3 or abs(u * v["dx"] + t * v["dy"]) > 0.2:
            raise ValueError(
                f"Inspect end wall or nonrectangular footprint on {b['id']}"
            )
        offsets.append(offset)
    a = sum(d > 0 for d in offsets)
    return a, len(offsets) - a


def review(a, b, first, second):
    if first != second or first == "?":
        return "uncertain"
    if a and b:
        return "check extra side"
    if (first == "A" and a) or (first == "B" and b):
        return "consistent"
    return "check missing side"


def alternatives(b, a, c):
    """Offline totals only. No wall choice or simulation of clearance checks."""
    if a is None or c is None or b["mapped"] or b["specific"] or b["shop"]:
        return None, None
    ring = b["p"]
    length = max(math.dist(p, q) for p, q in zip(ring, ring[1:] + ring[:1]))
    # Positive ties round up, as in Math.round in typeDoors.
    return max(a, c), max(1, math.floor(length / b["module"] + 0.5))
