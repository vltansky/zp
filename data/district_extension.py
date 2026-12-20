"""Add the west, north and east strips to the Lassalia snapshot. See docs/places/borodynskyi.md."""
import argparse
from base64 import b64decode, b64encode
from contextlib import ExitStack
from pathlib import Path

import numpy as np
import shapely as sh

import addresses
import edge_scenery
import prepare
from north_extension import read, write
from tree_survey import inventory, open_tiles, sample, pack

BASE = [-4114, -4820, 7331, 7227]


def outside(p, inclusive=False):
    x, z = p
    left, top, right, _ = BASE
    return (x <= left or x >= right or z <= top) if inclusive else (x < left or x > right or z < top)


def merge_shapes(old, fresh):
    extended = [r for r in fresh if any(outside(p) for p in r["p"])]
    ids = {r["id"] for r in extended}
    return [r for r in old if r["id"] not in ids or not any(outside(p, True) for p in r["p"])] + extended


def merge_areas(old, fresh):
    strip = prepare.REGION.difference(sh.box(*BASE))
    merged, water = [], []
    for a in old:
        if a["type"] == "water" and any(outside(p, True) for p in a["p"]):
            water.append(sh.Polygon(a["p"], a.get("holes")))
        else:
            merged.append(a)
    for a in fresh:
        if not any(outside(p) for p in a["p"]):
            continue
        poly = sh.make_valid(sh.Polygon(a["p"], a.get("holes"))).intersection(strip)
        for part in sh.get_parts(sh.orient_polygons(poly)):
            if part.geom_type != "Polygon" or part.area <= .15:
                continue
            if a["type"] == "water":
                water.append(part)
            else:
                merged.append({**a, "p": prepare.points(part.exterior),
                               "holes": [prepare.points(r) for r in part.interiors]})
    for part in sh.get_parts(sh.orient_polygons(sh.union_all(water))):
        if part.area > .15:
            merged.append(dict(type="water", p=prepare.points(part.exterior), **prepare.optional(
                holes=[prepare.points(r) for r in part.interiors])))
    return merged


def merge_terrain(old, fresh):
    # Keep all shipped samples. Carry the edge filter difference into new cells over 100 m.
    step = old["step"]
    x, dx = divmod(old["x"] - fresh["x"], step)
    z, dz = divmod(old["z"] - fresh["z"], step)
    assert dx == dz == 0 and step == fresh["step"] and z + old["nz"] == fresh["nz"]
    rows = np.array(fresh["h"]).reshape(fresh["nz"], fresh["nx"])
    core = rows[z:, x:x + old["nx"]]
    delta = np.array(old["h"]).reshape(core.shape) - core
    right = rows.shape[1] - x - core.shape[1]
    diff = np.pad(delta, ((z, 0), (x, right)), mode="edge")
    i, j = np.indices(rows.shape)
    d = np.hypot(np.maximum(z-i, 0), np.maximum(0, np.maximum(x-j, j-x-old["nx"]+1)))
    rows += diff * np.clip(1 - d * step / 100, 0, 1)
    return {**fresh, "h": np.round(rows, 1).ravel().tolist()}


def extend_trees(trees, pbf, tiles):
    left, top, right, bottom = prepare.BOUNDS
    west, north, east, _ = BASE
    strips = [(left, top, right, north), (left, north, west, bottom), (east, north, right, bottom)]
    nodes = [p for p in inventory(pbf, prepare.BOUNDS) if outside(p[:2])]
    trees["nodes"].extend([*p, None] for p in nodes)
    index = sh.STRtree([sh.Point(x, z) for x, z, *_ in trees["nodes"]])
    pages = {(i, j): bytearray(b64decode(code)) for i, j, code in trees["pages"]}
    with ExitStack() as stack:
        opened = open_tiles(stack, tiles)
        for strip in strips:
            for p in sample(opened, strip):
                if not len(index.query(sh.Point(*p[:2]), predicate="dwithin", distance=5)):
                    i, j, record = pack(*p)
                    pages.setdefault((i, j), bytearray()).extend(record)
    trees["pages"] = [[i, j, b64encode(rows).decode()] for (i, j), rows in sorted(pages.items())]
    return trees


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("base", "pbf", "dem", "tiles", "output"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    old = read(args.base / "city.json")
    assert old["bounds"] == BASE
    args.output.mkdir(parents=True, exist_ok=True)
    fresh = prepare.process(args.pbf)
    for key in ("roads", "buildings", "campuses"):
        old[key] = merge_shapes(old[key], fresh[key])
    # The surveyed centreline puts the eastbound car hull inside w379087232.
    # Preserve the shared junction node and move only the next bend north.
    bend = next(p for r in old["roads"] if r["id"] == 131947313
                for p in r["p"] if p == [7401.86, 5985.71])
    bend[1] -= 1.5
    old["areas"] = merge_areas(old["areas"], fresh["areas"])
    old["items"].extend(r for r in fresh["items"] if outside(r["p"]))
    old["terrain"] = merge_terrain(old["terrain"], prepare.terrain(args.dem))
    old["bounds"] = fresh["bounds"]
    prepare.validate(old)
    write(args.output / "city.json", old)
    scenery = edge_scenery.extract(args.pbf, city=old)
    scenery["crowns"] = edge_scenery.foliage(scenery, args.tiles)
    write(args.output / "edgeScenery.json", scenery)
    trees = extend_trees(read(args.base / "trees.json"), args.pbf, args.tiles)
    write(args.output / "trees.json", trees)
    index, _ = addresses.build(str(args.pbf), fresh)
    write(args.output / "addresses.json", index)


if __name__ == "__main__":
    main()
