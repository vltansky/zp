"""Crowns beside Sobornyi from CHMv2. Pipe to avenuePlan.ts for species and clearance.

See docs/avenue-trees.md."""
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import numpy as np
from scipy import ndimage as nd
import shapely as sh

from tree_rows import read_strip
from tree_survey import ROOT, open_tiles

REACH = 11  # avenueReach in src/avenueTrees.ts
STEP = .5
TILE, PAD = 64, 8
# Street views show 4 to 7 m between trunks inside unbroken rows.
ROW = 6.0


def offset(x):
    """Raster to map shift, in metres. Canopy overlaps mapped roofs and
    carriageways least when moved by this much, west and east of the centre."""
    k = np.clip((x - 1000) / 2500, 0, 1)
    return 2.4 - 1.9 * k, -.6 - 2.2 * k


def crowns(height, zone):
    """Summits first, then the gaps left inside unbroken canopy."""
    smooth = nd.gaussian_filter(height, 1.5)
    summit = (smooth >= 3.2) & (smooth == nd.maximum_filter(smooth, size=7)) & zone
    labels, count = nd.label(summit, np.ones((3, 3)))
    found = [(round(a), round(b)) for a, b in nd.center_of_mass(summit, labels, range(1, count + 1))]
    solid = (nd.uniform_filter((height >= 4).astype(float), 5) > .85) & zone
    free = np.ones(height.shape, bool)
    for p in found:
        free[p] = False
    while True:
        gap = nd.distance_transform_edt(free) * STEP if found else np.full(height.shape, np.inf)
        open_ = solid & (gap >= ROW)
        if not open_.any():
            return found
        p = np.unravel_index(np.argmax(np.where(open_, smooth, -1)), height.shape)
        found.append(p)
        free[p] = False


def survey(tiles, city):
    roads = sh.union_all([sh.LineString(r["p"]).buffer(r["w"] / 2, cap_style="flat")
                          for r in city["roads"]
                          if r.get("name") == "Соборний проспект" and r["type"] == "primary"])
    west, north, east, south = roads.bounds
    local = (np.arange(int((TILE + 2 * PAD) / STEP)) + .5) * STEP - PAD
    for i in range(int(west // TILE) - 1, int(east // TILE) + 2):
        for j in range(int(north // TILE) - 1, int(south // TILE) + 2):
            x0, z0 = i * TILE, j * TILE
            near = sh.clip_by_rect(roads, x0 - 40, z0 - 40, x0 + TILE + 40, z0 + TILE + 40)
            if near.is_empty:
                continue
            x, z = np.meshgrid(x0 + local, z0 + local)
            dx, dz = offset(x)
            height = read_strip(tiles, np.stack((x - dx, z - dz), axis=-1)).astype("float32")
            points = sh.points(x, z)
            outside = sh.distance(near, points)
            # A crown leans over the lane. Its summit may sit inside the kerb.
            zone = (outside <= REACH) & ((outside > 0) | (sh.distance(near.boundary, points) < 3))
            for a, b in crowns(height, zone):
                if not (x0 <= x[a, b] < x0 + TILE and z0 <= z[a, b] < z0 + TILE):
                    continue
                h = height[max(0, a - 2):a + 3, max(0, b - 2):b + 3].max()
                if h >= 4:
                    yield [float(x[a, b]), float(z[a, b]), int(h)]


if __name__ == "__main__":
    with ExitStack() as stack:
        json.dump(list(survey(open_tiles(stack, Path(sys.argv[1])),
                              json.loads((ROOT / "city.json").read_text()))), sys.stdout)
