"""Screen candidate cameras against building outlines before rendering."""
import argparse
import csv
import json
import math
import subprocess
from collections import defaultdict
from pathlib import Path
from audit import ROOT, SKILL, external, footprint_edge, save_csv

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


CLEARANCE = ("way", "kind", "index", "x", "z", "width", "floors", "count",
             "neighbor", "minus_m", "center_m", "plus_m")
REACH = 3
START = .02


def apertures(b):
    """One ray bundle per door or vertically aligned stack of equal width."""
    for i, (u, v, x, z) in enumerate(b["sides"]):
        yield "door", i, x, z, 1, [1], (-v, u)
    ring = b["p"]
    area = sum(a*d - c*z for (a, z), (c, d) in zip(ring, ring[1:] + ring[:1]))
    stacks = defaultdict(list)
    for _, floor, x, z, _, width, _ in b["opening_sites"]:
        stacks[x, z, width].append(floor)
    for i, ((x, z, width), levels) in enumerate(stacks.items()):
        edge = footprint_edge(ring, x, z)
        if edge is None or not area:
            raise ValueError(f"Ambiguous opening normal at {b['id']} stack {i}")
        a, c = ring[edge]
        d, e = ring[(edge + 1) % len(ring)]
        length = math.copysign(math.hypot(d-a, e-c), area)
        yield "window", i, x, z, width, levels, ((e-c)/length, (a-d)/length)


def bounds(b):
    xs, zs = zip(*b["p"])
    return min(xs), min(zs), max(xs), max(zs)


def clearance(b, nearby):
    """Plan conflicts only. A footprint hit says nothing about vertical clearance."""
    boxes = [(p, bounds(p)) for p in nearby if p["id"] != b["id"]]
    for kind, i, x, z, width, levels, (u, v) in apertures(b):
        radius = math.hypot(REACH, width/2)
        for p, (x0, z0, x1, z1) in boxes:
            if not (x0-radius <= x <= x1+radius and z0-radius <= z <= z1+radius):
                continue
            hits = []
            for f in (-.49, 0, .49):
                origin = x+u*START+v*f*width, z+v*START-u*f*width
                distance = START + first_hit(origin, (u, v), p["p"])
                hits.append(round(distance, 3) if distance <= REACH else "")
            if any(hits):
                yield dict(zip(CLEARANCE, (
                    b["id"], kind, i, x, z, width, " ".join(map(str, levels)),
                    len(levels), p["id"], *hits,
                )))


def conflicts(model, grid):
    for b in model:
        nearby = {}
        # Include adjacent cells even for openings at the end of a facade.
        pad = REACH + max((s[5] for s in b["opening_sites"]), default=1)
        x0, z0, x1, z1 = bounds(b)
        for cell in cells([(x0-pad, z0-pad), (x1+pad, z1+pad)]):
            nearby.update(grid[cell])
        yield from clearance(b, nearby.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--clearance", action="store_true",
                        help="Screen doors and ordinary windows from an --openings run instead")
    args = parser.parse_args()
    output = external(args.output)
    if output.exists():
        parser.error("Choose a new file for the camera check")
    with (args.run / "review.csv").open(encoding="utf-8-sig") as stream:
        ids = {r["key"]: int(r["way"]) for r in csv.DictReader(stream)}
    grid = defaultdict(dict)
    # World resolves duplicate shells and shared wings before rendering.
    command = ["node", str(SKILL / "scripts/probe.mjs"), "--outlines"]
    if args.clearance:
        model = json.loads((args.run / "model.json").read_text())
        if not model or any("opening_sites" not in b for b in model):
            parser.error("--clearance requires an audit with --openings")
        if (args.run / "yards.csv").exists():
            command.append("--yards")
    buildings = json.loads(subprocess.check_output(
        command, cwd=ROOT, input=json.dumps(list(ids.values())), text=True
    ))
    for index, b in enumerate(buildings):
        for cell in cells(b["p"]):
            grid[cell][index] = b
    if args.clearance:
        save_csv(output, list(conflicts(model, grid)), CLEARANCE)
        return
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
