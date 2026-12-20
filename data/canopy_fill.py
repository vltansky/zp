"""Infer secondary stems in connected canopy along Sobornyi. See docs/trees.md."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import numpy as np
import rasterio
from scipy import ndimage as nd
import shapely as sh

from tree_rows import read_strip
from tree_survey import TILES, crown_diameter
from yard_cover import green_code

ROOT = Path(__file__).resolve().parent


def candidates(tile, city, green):
    roads = [sh.LineString(r["p"]) for r in city["roads"]
             if r.get("name") == "Соборний проспект" and r["type"] == "primary"]
    buildings = sh.STRtree([sh.Polygon(b["p"]) for b in city["buildings"] if len(b["p"]) >= 3])
    axis = sh.buffer(sh.MultiLineString(roads), 250)
    # Sample at exactly representable page centres. Score the surrounding
    # patch before clipping, including a halo around the survey rectangle.
    x, z = np.meshgrid(np.arange(-1304, 2404, 2) + .25, np.arange(-1504, 1404, 2) + .25)
    h = read_strip([tile], np.stack((x, z), axis=-1))
    support = nd.uniform_filter((h >= 5).astype(float), 3)
    valid = ((h >= 5) & (support >= .55) & (x >= -1300) & (x < 2400)
             & (z >= -1500) & (z < 1400) & sh.contains_xy(axis, x, z))
    points = sh.points(x[valid], z[valid])
    near = np.unique(buildings.query(points, predicate="dwithin", distance=40)[0])
    for a, b, height, fraction in zip(x[valid][near], z[valid][near], h[valid][near], support[valid][near]):
        code = green_code(green, city["bounds"], a, b)
        if code >= 5:
            yield [a, b, int(height), round(fraction * 9)]


def build(path):
    if sha256(path.read_bytes()).hexdigest() != TILES["1203300211"]:
        raise ValueError("Expected CHMv2 tile 1203300211")
    city = json.loads((ROOT / "city.json").read_text())
    with rasterio.open(path) as tile:
        rows = list(candidates(tile, city, (ROOT / "green-2016.bin").read_bytes()))
    selected = json.loads(subprocess.check_output(
        ["node", str(ROOT / "yardTrees.ts"), "fill"], input=json.dumps(rows), text=True,
    ))
    # Same 10.4 m footprint and diameter caps as tree_survey.peaks. Sample
    # around the selected stem, without snapping it back to a nearby peak.
    offset = np.stack(np.meshgrid(np.arange(-6, 7), np.arange(-6, 7)), axis=-1).reshape(-1, 2) * .8
    centres = np.asarray(selected)[:, :2]
    with rasterio.open(path) as tile:
        patches = read_strip([tile], centres[:, None, :] + offset)
    for row, patch in zip(selected, patches):
        row.append(crown_diameter(patch, row[2]))
    return json.dumps(selected, separators=(",", ":"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tile", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(build(args.tile) + "\n")
