"""Screen candidate cameras against building outlines before rendering."""
import argparse
import csv
import json
import math
import subprocess
from collections import defaultdict
from pathlib import Path
from audit import ROOT, SKILL, external, save_csv

DISTANCES = (36, 31, 27, 23, 20, 17, 14)


def first_hit(origin, direction, ring):
    """Ray distance to a polygon, zero if inside or on its boundary."""
    x, y = origin
    u, v = direction
    inside = False
    nearest = math.inf
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        if (b > y) != (d > y) and a + (c - a) * (y - b) / (d - b) > x:
            inside = not inside
        j, k = c - a, d - b
        det = u * k - v * j
        cross = (a - x) * k - (b - y) * j
        if abs(det) < 1e-9:
            if abs(cross) < 1e-9 and (j or k):
                ends = [(a - x) * u + (b - y) * v, (c - x) * u + (d - y) * v]
                if max(ends) >= 0:
                    nearest = min(nearest, max(0, min(ends)))
            continue
        t = cross / det
        frac = (v * (a - x) - u * (b - y)) / det
        if t >= 0 and 0 <= frac <= 1:
            nearest = min(nearest, t)
    return 0 if inside else nearest


def cells(points):
    # Include long rings even when their first vertex is far from the camera.
    xs, ys = zip(*points)
    for i in range(math.floor(min(xs) / 64), math.floor(max(xs) / 64) + 1):
        for j in range(math.floor(min(ys) / 64), math.floor(max(ys) / 64) + 1):
            yield i, j


def screen(view, owner, candidates):
    x, y, u, v = (view[k] for k in ("x", "y", "dx", "dy"))
    for distance in DISTANCES:
        start = (x + distance * u, y + distance * v)
        hit, way = min(
            ((first_hit(start, (-u, -v), b["p"]), b["id"])
             for b in candidates if b["id"] != owner),
            default=(math.inf, None),
        )
        if distance == DISTANCES[0]:
            obstacle = way if hit < distance else ""
            offset = round(hit, 2) if hit < distance else ""
        if hit >= distance:
            return obstacle, offset, distance
    return obstacle, offset, ""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    output = external(args.output)
    if output.exists():
        parser.error("Choose a new file for the camera check")
    with (args.run / "review.csv").open(encoding="utf-8-sig") as stream:
        ids = {r["key"]: int(r["way"]) for r in csv.DictReader(stream)}
    grid = defaultdict(dict)
    # World resolves duplicate shells and shared wings before rendering.
    command = ["node", str(SKILL / "scripts/probe.mjs"), "--outlines"]
    buildings = json.loads(subprocess.check_output(
        command, cwd=ROOT, input=json.dumps(list(ids.values())), text=True
    ))
    for index, b in enumerate(buildings):
        for cell in cells(b["p"]):
            grid[cell][index] = b
    rows = []
    for line in (args.run / "views").read_text().splitlines():
        v = json.loads(line)
        owner = ids[v["key"][:-1]]
        p = (v["x"], v["y"])
        q = (p[0] + DISTANCES[0] * v["dx"], p[1] + DISTANCES[0] * v["dy"])
        nearby = {}
        for cell in cells([p, q]):
            nearby.update(grid[cell])
        rows.append((owner, v["key"], *screen(v, owner, list(nearby.values()))))
    fields = ["way", "key", "blocker", "hit_m", "suggested_m"]
    save_csv(output, [dict(zip(fields, r)) for r in rows], fields)


if __name__ == "__main__":
    main()
