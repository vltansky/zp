"""Sample summer ground cover on the house side of mapped service lanes."""

import argparse
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
from scipy import ndimage as nd

from tree_survey import open_tiles
from yard_trees import ROOT, open_older, plan, read_strip, green_code


def classify(current, earlier, green):
    # A low canopy estimate can be the shoulder of a taller tree. Keep
    # those pixels as shade, never use them as independent shrubs.
    low = (current >= 1) & (current <= 3) & (earlier >= 1) & (earlier <= 4)
    core = nd.uniform_filter(low.astype(float), 3, mode="constant") >= .43
    tall = nd.maximum_filter(np.maximum(current, earlier), 3) > 5
    shade = (current >= 5) & (earlier >= 4)
    bare = (current == 0) & (earlier < 2) & (green > 0) & (green <= 6)
    # Negative codes affect soil only. Positive codes indicate a herb
    # clump or a fuller planting, not a botanical or land-use label.
    result = np.zeros(current.shape, dtype=int)
    result[bare] = -1
    result[shade] = -2
    result[core & low & ~tall & (green >= 5)] = 2
    return result


def garden(c, tiles, older, summer, bounds, broad):
    u, v, sign = c["u"], c["v"], c["normal"]
    a, b = np.meshgrid(
        np.arange(-c["ext"] + .8, c["len"] + c["ext"] - .8, .8),
        np.arange(1.6, c["wide"] - 1.95, .8),
    )
    grid = np.stack([c["x0"] + u*a - sign*v*b, c["z0"] + v*a + sign*u*b], axis=-1)
    green = np.array([[green_code(summer, bounds, x, z) for x, z in row] for row in grid])
    now = read_strip(tiles, grid)
    old = read_strip(older, grid)
    # Look for tall, wide masses that straddle the lane and have no
    # separate summit on this side. MTM also shows mature trees at no. 30,
    # where the older model understates a broad crown beside the path.
    if c["wide"] >= 8:
        support = nd.uniform_filter((now >= 8).astype(float), 5, mode="constant")
        strong = (now >= 11) & (old >= (4 if c["id"] == 114432041 else 6))
        allowed = (green >= 9) & (b >= 5) & (b <= c["wide"] - 4.6)
        for j, i in zip(*np.nonzero(strong & allowed & (support >= .74))):
            x, z = np.floor(grid[j, i] * 2) * .5 + .25
            score = float(now[j, i] + .48 * old[j, i])
            broad.append([x, z, int(now[j, i]), int(old[j, i]), int(green[j, i]), score, c["id"]])
    kind = classify(now, old, green)
    # Near a wall, short growth often falls below the height product's
    # one-metre increment. Only suggest modest herbaceous growth there.
    herb = (b < 3.65) & (green >= 7) & (now < 2) & (old <= 2) & (kind == 0)
    kind[herb] = 1
    for j, i in zip(*np.nonzero(kind)):
        if b[j, i] < 2 or b[j, i] > c["wide"] - 2.9:
            continue
        x, z = grid[j, i]
        yield [round(x, 2), round(z, 2), int(kind[j, i]), c["id"]]


def build(folder):
    summer = (ROOT / "green-2016.bin").read_bytes()
    bounds = json.loads((ROOT / "city.json").read_text())["bounds"]
    with ExitStack() as stack:
        tiles = open_tiles(stack, folder)
        older = open_older(stack, folder)
        broad = []
        samples = [r for c in json.loads(plan("garden-strips"))
                   for r in garden(c, tiles, older, summer, bounds, broad)]
    return json.dumps(dict(patches=json.loads(plan("gardens", samples)),
                           crowns=json.loads(plan("broad", broad))), separators=(",", ":"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(build(args.folder) + "\n")
