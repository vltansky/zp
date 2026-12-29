"""Grow the map to prepare.BOUNDS without replacing the curated city inside the base bounds.

The west, north, east and south edges may move. Reviewed geometry entirely inside the base
rectangle keeps its serialization; ways cut by a moved edge are replaced whole.
"""
import argparse
from base64 import b64decode, b64encode
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
import shapely as sh

import addresses
import edge_scenery
import prepare
from tree_survey import inventory, open_tiles, pack, sample


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


class Seams:
    def __init__(self, base, bounds):
        self.base, self.bounds = base, bounds
        left, top, right, bottom = bounds
        assert bottom >= base[3] and tuple(bounds) != tuple(base)
        assert left <= base[0] and top <= base[1] and right >= base[2]

    def reaches(self, record, inclusive=False):
        # A point on a moved base edge counts only when inclusive: such a
        # record was clipped there and continues in the fresh extract.
        tol = .001 if inclusive else 0
        west, north = self.base[0], self.base[1]
        moved_west, moved_north = self.bounds[0] < west, self.bounds[1] < north
        east, south = self.base[2:]
        moved_east = self.bounds[2] > east
        moved_south = self.bounds[3] > south
        return any((moved_west and x < west + tol) or (moved_north and z < north + tol)
                   or (moved_east and x > east - tol) or (moved_south and z > south - tol)
                   for x, z in record["p"])

    def strips(self):
        """The grown band as disjoint rectangles: the north band, sides, then the remaining south strip."""
        left, top, right, bottom = self.bounds
        west, north = self.base[:2]
        bands = []
        if top < north:
            bands.append((left, top, right, north))
        if left < west:
            bands.append((left, north, west, bottom))
        if right > self.base[2]:
            bands.append((self.base[2], north, right, bottom))
        if bottom > self.base[3]:
            bands.append((west, self.base[3], self.base[2], bottom))
        return bands

    def region(self):
        return sh.box(*self.bounds).difference(sh.box(*self.base))


def merge_shapes(seams, old, fresh):
    # Replace only source ways actually clipped by a moved boundary.
    # Reviewed city geometry inside it keeps its original serialization.
    extended = [record for record in fresh if seams.reaches(record)]
    replaced = {record["id"] for record in extended}
    return [r for r in old if r["id"] not in replaced or not seams.reaches(r, True)] + extended


def merge_areas(seams, old, fresh):
    strip = seams.region()
    merged, water = [], []
    for a in old:
        if a["type"] == "water" and seams.reaches(a, True):
            water.append(sh.Polygon(a["p"], a.get("holes")))
        else:
            merged.append(a)
    for a in fresh:
        if not seams.reaches(a):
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
    assert dx == dz == 0 and step == fresh["step"] and z + old["nz"] <= fresh["nz"]
    assert x >= 0 and z >= 0 and x + old["nx"] <= fresh["nx"]
    rows = np.array(fresh["h"], dtype=float).reshape(fresh["nz"], fresh["nx"])
    core = rows[z:z + old["nz"], x:x + old["nx"]]
    delta = np.array(old["h"]).reshape(core.shape) - core
    right = rows.shape[1] - x - core.shape[1]
    bottom = rows.shape[0] - z - core.shape[0]
    diff = np.pad(delta, ((z, bottom), (x, right)), mode="edge")
    i, j = np.indices(rows.shape)
    d = np.hypot(np.maximum(0, np.maximum(z-i, i-z-old["nz"]+1)), np.maximum(0, np.maximum(x-j, j-x-old["nx"]+1)))
    rows += diff * np.clip(1 - d * step / 100, 0, 1)
    return {**fresh, "h": np.round(rows, 1).ravel().tolist()}


def add_crowns(seams, trees, pbf, tiles):
    nodes = [p for p in inventory(pbf, seams.bounds) if seams.reaches({"p": [p[:2]]})]
    trees["nodes"].extend([*p, None] for p in nodes)
    index = sh.STRtree([sh.Point(x, z) for x, z, *_ in trees["nodes"]])
    pages = {(i, j): bytearray(b64decode(code)) for i, j, code in trees["pages"]}
    with ExitStack() as stack:
        opened = open_tiles(stack, tiles)
        for strip in seams.strips():
            for p in sample(opened, strip):
                if not len(index.query(sh.Point(*p[:2]), predicate="dwithin", distance=5)):
                    i, j, record = pack(*p)
                    pages.setdefault((i, j), bytearray()).extend(record)
    trees["pages"] = [[i, j, b64encode(rows).decode()] for (i, j), rows in sorted(pages.items())]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("base", "pbf", "dem", "tiles", "output"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    old = read(args.base / "city.json")
    seams = Seams(old["bounds"], prepare.BOUNDS)
    fresh = prepare.process(args.pbf)
    for key in ("roads", "buildings", "campuses"):
        old[key] = merge_shapes(seams, old[key], fresh[key])
    # Keep the shared junction, but clear the eastbound car hull from w379087232.
    if old["bounds"][2] < 7401.86 < fresh["bounds"][2]:
        bend = next(p for r in old["roads"] if r["id"] == 131947313
                    for p in r["p"] if p == [7401.86, 5985.71])
        bend[1] -= 1.5
    old["areas"] = merge_areas(seams, old["areas"], fresh["areas"])
    old["items"].extend(r for r in fresh["items"] if seams.reaches({"p": [r["p"]]}))
    old["terrain"] = merge_terrain(old["terrain"], prepare.terrain(args.dem))
    old["bounds"] = fresh["bounds"]
    prepare.validate(old)
    args.output.mkdir(parents=True, exist_ok=True)
    write(args.output / "city.json", old)
    trees = read(args.base / "trees.json")
    add_crowns(seams, trees, args.pbf, args.tiles)
    write(args.output / "trees.json", trees)
    scenery = edge_scenery.extract(args.pbf, city=old)
    scenery["crowns"] = edge_scenery.foliage(scenery, args.tiles)
    write(args.output / "edgeScenery.json", scenery)
    index, _ = addresses.build(str(args.pbf), fresh)
    index = addresses.keep_south(read(args.base / "addresses.json"), index, old, seams.base)
    write(args.output / "addresses.json", index)


if __name__ == "__main__":
    main()
