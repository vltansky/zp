"""Identify low patches near apartment walls from CHMv2 and the summer 2016 vegetation grid."""

import argparse
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import shapely as sh

from tree_survey import open_tiles, sample


def patches(a):
    # A low clump must rise above its surroundings. A single pixel
    # or the shoulder of a tall tree is not an independent crown.
    h = nd.gaussian_filter(a.astype("float32"), 0.82, truncate=3)
    local = (h == nd.maximum_filter(h, size=5)) & (h >= 1.25) & (h <= 4.3)
    local &= nd.maximum_filter(a, size=5) <= 5
    labels, _ = nd.label(local, structure=np.ones((3, 3)))
    for y, x in nd.find_objects(labels):
        i, j = (y.start + y.stop - 1) // 2, (x.start + x.stop - 1) // 2
        if i < 3 or j < 3 or i + 3 >= a.shape[0] or j + 3 >= a.shape[1]:
            continue
        core = a[i - 1 : i + 2, j - 1 : j + 2]
        if (core >= 1).sum() < 6 or (core >= 2).sum() < 3:
            continue
        density = int(np.count_nonzero(a[i - 2 : i + 3, j - 2 : j + 3] >= 1))
        yield i, j, round(float(h[i, j]) * 10), density


def green_code(green, bounds, x, z):
    west, north, east, south = bounds
    i, j = (
        int((x - west) * 1144 / (east - west)),
        int((z - north) * 1056 / (south - north)),
    )
    if not (west <= x < east and north <= z < south):
        return 0
    byte = green[j * 572 + i // 2]
    return byte & 15 if i % 2 else byte >> 4


def build(folder, city_dir):
    city = json.loads((city_dir / "city.json").read_text())
    green = (city_dir / "green-2016.bin").read_bytes()
    buildings = city["buildings"]
    homes = [sh.Polygon(b["p"]) for b in buildings if b["type"] == "apartments"]
    all_walls = sh.STRtree([sh.Polygon(b["p"]) for b in buildings])
    with ExitStack() as stack:
        tiles = open_tiles(stack, folder)
        found = [
            (round(x, 1), round(z, 1), h, d)
            for x, z, h, d in sample(tiles, city["bounds"], patches)
            if green_code(green, city["bounds"], x, z) >= 5
        ]
    if not found:
        return []
    points = sh.points([v[:2] for v in found])
    within = set(sh.STRtree(homes).query(points, predicate="dwithin", distance=14)[0])
    within.difference_update(
        all_walls.query(points, predicate="dwithin", distance=2.2)[0]
    )
    # Resolve competing peaks by height and density before spatial sorting.
    chosen = []
    near = cKDTree([v[:2] for v in found])
    used = set()
    for i in sorted(within, key=lambda k: (-found[k][2], -found[k][3], *found[k][:2])):
        if i in used:
            continue
        chosen.append(found[i])
        used.update(near.query_ball_point(found[i][:2], 2.7))
    return sorted(chosen)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    rows = build(args.folder, Path(__file__).resolve().parent)
    print("low vegetation", len(rows))
    args.output.write_text(json.dumps(rows, separators=(",", ":")) + "\n")
