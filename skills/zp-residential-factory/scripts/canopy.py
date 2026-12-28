"""Flag survey tree conflicts on proposed game camera rays."""

import argparse
import base64
import csv
import json
import math
from collections import defaultdict
from pathlib import Path

from audit import ROOT, external, save_csv

FIELDS = ("way", "key", "x", "z", "target_x", "target_z")
OUTPUT = (*FIELDS, "stem_risk", "upper_risk", "nearest_m")


def decode(pages):
    """Match src/treeSurvey.ts half-metre bins, including negative cells."""
    grid = defaultdict(list)
    for i, j, encoded in pages:
        data = base64.b64decode(encoded, validate=True)
        if len(data) % 3:
            raise ValueError("Incomplete canopy page")
        for k in range(0, len(data), 3):
            a, b, size = data[k:k+3]
            height, diameter = size & 31, 3 + (size >> 5)
            grid[i, j].append((128*i + a/2 + .25, 128*j + b/2 + .25, height, diameter))
    return grid


def cells(a, b):
    # Diameters are at most 10 m. Include crowns across cell boundaries.
    return range(math.floor((min(a, b)-5)/128), math.floor((max(a, b)+5)/128)+1)


def screen(grid, row):
    x, z, tx, tz = (float(row[k]) for k in FIELDS[2:])
    dx, dz = tx-x, tz-z
    length = math.hypot(dx, dz)
    if not math.isfinite(length) or length == 0:
        raise ValueError(f"Invalid ray for {row['key']}")
    stems = upper = 0
    nearest = math.inf
    for i in cells(x, tx):
        for j in cells(z, tz):
            for a, b, height, diameter in grid.get((i, j), ()):
                fraction = ((a-x)*dx + (b-z)*dz) / length**2
                if not 0 < fraction < 1:
                    continue
                offset = abs((a-x)*dz - (b-z)*dx) / length
                if offset > min(diameter, .83*height)/2:
                    continue
                nearest = min(nearest, offset)
                stems += offset < .35
                elevation = 1.64 + fraction*(8-1.64)
                upper += min(1.4, .192*height) < elevation < height
    return dict(row, stem_risk=stems, upper_risk=upper,
                nearest_m=round(nearest, 3) if math.isfinite(nearest) else "")


def survey(run):
    models = {b["id"]: b["p"] for b in json.loads((run / "model.json").read_text())}
    with (run / "review.csv").open(encoding="utf-8-sig") as f:
        ways = {r["key"]: int(r["way"]) for r in csv.DictReader(f)}
    for line in (run / "views").read_text().splitlines():
        v = json.loads(line)
        way = ways[v["key"][:-1]]
        x, z, u, w = (v[k] for k in ("x", "y", "dx", "dy"))
        # Use the facade support plane, not the centre of the building.
        depth = max((a-x)*u + (b-z)*w for a, b in models[way])
        yield dict(way=way, key=v["key"], x=x+v["reach"]*u, z=z+v["reach"]*w,
                   target_x=x+depth*u, target_z=z+depth*w)


def rays(source):
    if source.is_dir():
        yield from survey(source)
    else:
        with source.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            if not set(FIELDS).issubset(reader.fieldnames or []):
                raise ValueError(f"Expected columns {FIELDS}")
            for row in reader:
                yield {k: row[k] for k in FIELDS}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Audit directory or game ray CSV")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    output = external(args.output)
    grid = decode(json.loads((ROOT / "data/trees.json").read_text())["pages"])
    save_csv(output, [screen(grid, r) for r in rays(args.source)], OUTPUT)


if __name__ == "__main__":
    main()
