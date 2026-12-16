"""Find canopy peaks on the house side of service lanes. See docs/trees.md."""

import argparse
from contextlib import ExitStack
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
import rasterio
from scipy import ndimage as nd

from tree_rows import read_strip
from tree_survey import open_tiles
from yard_cover import green_code

ROOT = Path(__file__).resolve().parent
OLDER = {
    "120330021": "6a985bcc3969e9b8f885d51f4851521b7ca0fe81627504fedfef709c2473ee7e",
    "120330030": "b44a33b1980cf791b2fff66d42b3240386248fa7887357541214c7b2b103f045",
}


def side_peaks(current, older, depth, width):
    # Both products can inherit the same offset in the imagery. Score only
    # the lower estimate and never accept a centre over the lane itself.
    score = nd.gaussian_filter(np.minimum(current, older).astype(float), .9)
    score[(depth < 3.5) | (depth > width - 3.4)] = 0
    profile = score.max(axis=0)
    for i in np.where((profile >= 6) & (profile == nd.maximum_filter1d(profile, 13)))[0]:
        for j in range(len(depth)):
            if score[j, i] >= 5.6 and min(current[j, i], older[j, i]) >= 6:
                yield j, i, round(float(score[j, i]), 2)


def candidates(c, tiles, old, green, bounds):
    u, v, s = c["u"], c["v"], c["normal"]
    a, b = np.meshgrid(
        np.arange(-c["ext"] + 1.1, c["len"] + c["ext"] - 1.1, .8),
        np.arange(1.65, c["wide"] - 1.85, .8),
    )
    grid = np.stack([c["x0"] + u * a - v * s * b, c["z0"] + v * a + u * s * b], axis=-1)
    current, older = read_strip(tiles, grid), read_strip(old, grid)
    for j, i, score in side_peaks(current, older, b, c["wide"]):
        # Use half-metre page centres before testing walks and obstacles.
        x, z = np.floor(grid[j, i] * 2) * .5 + .25
        code = green_code(green, bounds, x, z)
        yield [x, z, int(current[j, i]), int(older[j, i]), code, score, c["id"]]


def plan(action, values=None):
    # Use the game's own walk and obstacle index at each end of the GIS pass.
    return subprocess.run(
        ["node", str(ROOT / "yardTrees.ts"), action], check=True, text=True,
        input=json.dumps(values), capture_output=True,
    ).stdout


def open_older(stack, folder):
    older = []
    for name, digest in OLDER.items():
        path = folder / (name + ".tif")
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected CHMv1 tile: {path}")
        older.append(stack.enter_context(rasterio.open(path)))
    return older


def build(folder):
    green = (ROOT / "green-2016.bin").read_bytes()
    bounds = json.loads((ROOT / "city.json").read_text())["bounds"]
    with ExitStack() as stack:
        tiles = open_tiles(stack, folder)
        older = open_older(stack, folder)
        rows = [
            row for strip in json.loads(plan("strips"))
            for row in candidates(strip, tiles, older, green, bounds)
        ]
    return plan("select", rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(build(args.folder) + "\n")
