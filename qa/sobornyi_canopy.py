"""Measure the plan-view upper bound from issue #95, before renderer exclusions.

python qa/sobornyi_canopy.py /path/to/1203300211.tif
Needs NumPy, rasterio, Shapely 2 and the project's Node runtime. Meta/WRI
CHMv2 (2018, CC BY 4.0) is a comparison surface, not a 2015 tree census.
"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window
import shapely as sh

ROOT = Path(__file__).resolve().parents[1]
TILE_SHA256 = "d50d0ddf726edc1956647c0224586d28ff7e13413b8984fb0d77c5384f5790c9"
# The published example does not give its polygon. Follow the avenue,
# Shevchenka, Zhabotynskoho and Heroiv Krut around the courtyards.
BLOCK = sh.Polygon([(94.19, -457.39), (488.18, -152.93),
                    (316.25, 59.21), (-70.42, -245.67)])
NON_ROADS = {"footway", "steps", "path", "pedestrian", "tram", "rail"}


def grid(city, block=False):
    step = 1 if block else 4
    x0, z0, x1, z1 = (-71, -458, 489, 60) if block else (-1300, -1500, 2400, 1400)
    x, z = np.mgrid[x0:x1:step, z0:z1:step]
    avenue = sh.MultiLineString([
        r["p"] for r in city["roads"] if r.get("name") == "Соборний проспект"
    ])
    area = sh.buffer(avenue, 250, quad_segs=64)
    if block:
        area = area.intersection(BLOCK)
    sh.prepare(area)
    inside = sh.intersects_xy(area, x, z)
    points = sh.points(x[inside], z[inside])
    buildings = sh.STRtree([sh.Polygon(b["p"]) for b in city["buildings"]])
    ix, _ = buildings.query(points, predicate="dwithin", distance=40)
    points = points[np.unique(ix)]
    keep = np.ones(len(points), dtype=bool)
    keep[buildings.query(points, predicate="intersects")[0]] = False
    roads = [r for r in city["roads"] if r["type"] not in NON_ROADS]
    lines = [sh.LineString(r["p"]) for r in roads]
    widths = np.array([r["w"] for r in roads])
    _, ix = sh.STRtree(points).query(lines, predicate="dwithin", distance=widths / 2)
    keep[ix] = False
    return sh.get_coordinates(points[keep])


def sample(tile, xy):
    x, z = xy.T
    east, north = transform("EPSG:4326", tile.crs, 35.11 + x / 74800, 47.85 - z / 111180)
    col, row = ~tile.transform * (np.asarray(east), np.asarray(north))
    u, v = np.floor([col, row]).astype(int)
    if min(u.min(), v.min()) < 0 or u.max() >= tile.width or v.max() >= tile.height:
        raise ValueError("Grid extends outside the source tile")
    window = Window(u.min(), v.min(), np.ptp(u) + 1, np.ptp(v) + 1)
    return tile.read(1, window=window)[v - v.min(), u - u.min()] >= 5


def crowns(fill):
    # Read actual packed pages. Yard, garden and recovered crowns are
    # already in them. Recovered coordinates are metadata, not extra trees.
    js = """
      import {cityPayload} from './cityPayload.mjs'
      import {gunzipSync} from 'node:zlib'
      import {decodeCrowns} from './src/treeSurvey.ts'
      const {trees,items}=JSON.parse(gunzipSync(Buffer.from(cityPayload(true,process.argv[1]==='yes'),'base64')))
      const out=[]
      function add(x,z,h,d){
        if(x>=-1320&&x<=2420&&z>=-1520&&z<=1420)out.push([x,z,d/2])
      }
      for(const page of trees.pages)for(const stem of decodeCrowns(...page))add(...stem)
      for(const row of trees.rows??[])for(const stem of row.stems)add(...stem)
      // Mapped point trees have no survey diameter. Use the yard estimate.
      const heights=new Map(trees.nodes.map(([x,z,form,,h])=>[[x,z].join(),h??(form==='needleleaved'?7:9)]))
      for(const item of items)if(item.type==='tree'){
        const h=heights.get(item.p.join())??9
        add(...item.p,h,Math.min(9,Math.round(.61*h)))
      }
      console.log(JSON.stringify(out))
    """
    output = subprocess.check_output(
        ["node", "--input-type=module", "-e", js, "yes" if fill else "no"], cwd=ROOT
    )
    return np.asarray(json.loads(output))


def covered(index, count, trees):
    x, z, radius = trees.T
    hits = np.zeros(count, dtype=bool)
    hits[index.query(sh.points(x, z), predicate="dwithin", distance=radius)[1]] = True
    return hits


def report(tile):
    city = json.loads((ROOT / "data/city.json").read_text())
    corridor = grid(city)
    points = np.vstack((corridor, grid(city, block=True)))
    index = sh.STRtree(sh.points(points))
    source = sample(tile, points)
    before, after = (covered(index, len(points), crowns(fill)) for fill in (False, True))
    if (before & ~after).any():
        raise ValueError("The supplement removed previously covered points")
    main = np.arange(len(points)) < len(corridor)
    masks = {"corridor": main, "block": ~main}
    x = points[:, 0]
    for start in range(-800, 2200, 500):
        masks[f"[{start},{start+500})"] = main & (x >= start) & (x < start + 500)
    for name, mask in masks.items():
        # Filling grass instead of canopy could improve the totals alone.
        # Require more new hits than misses and a smaller gap in every band.
        added = mask & after & ~before
        if not mask.any() or (added & source).sum() <= (added & ~source).sum():
            raise ValueError(f"{name}: no net gain in canopy agreement")
        target = source[mask].sum()
        if abs(after[mask].sum() - target) >= abs(before[mask].sum() - target):
            raise ValueError(f"{name}: canopy share did not approach CHMv2")
        yield dict(area=name, points=int(mask.sum()), **{
            field: round(float(values[mask].mean() * 100), 2)
            for field, values in [("chm_pct", source), ("baseline_pct", before),
                                  ("fill_pct", after), ("added_outside_chm_pct", after & ~before & ~source)]
        })


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tile", type=Path)
    args = parser.parse_args()
    if hashlib.sha256(args.tile.read_bytes()).hexdigest() != TILE_SHA256:
        raise ValueError("Expected unmodified CHMv2 tile 1203300211")
    with rasterio.open(args.tile) as f:
        print(json.dumps(list(report(f)), indent=2))
