"""Grow the map to prepare.BOUNDS without replacing the curated city inside the base bounds.

Only the west and north edges move. Reviewed geometry entirely inside the base
rectangle keeps its serialization; ways cut by a moved edge are replaced whole.
"""
import argparse
from base64 import b64decode, b64encode
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
import shapely as sh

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
        assert (right, bottom) == tuple(base[2:]), "only the west and north edges may move"
        assert left <= base[0] and top <= base[1] and (left, top) != tuple(base[:2])

    def reaches(self, record, inclusive=False):
        # A point on a moved base edge counts only when inclusive: such a
        # record was clipped there and continues in the fresh extract.
        tol = .001 if inclusive else 0
        west, north = self.base[0], self.base[1]
        moved_west, moved_north = self.bounds[0] < west, self.bounds[1] < north
        return any(moved_west and x < west + tol or moved_north and z < north + tol for x, z in record["p"])

    def strips(self):
        """The grown band as disjoint rectangles: the north band, then the west band."""
        left, top, right, bottom = self.bounds
        west, north = self.base[:2]
        bands = []
        if top < north:
            bands.append((left, top, right, north))
        if left < west:
            bands.append((left, north, west, bottom))
        return bands

    def region(self):
        return sh.union_all([sh.box(*b) for b in self.strips()])


def merge_shapes(seams, old, fresh):
    # Replace only source ways actually clipped by a moved boundary.
    # Reviewed city geometry inside it keeps its original serialization.
    extended = [record for record in fresh if seams.reaches(record)]
    replaced = {record["id"] for record in extended}
    return [r for r in old if r["id"] not in replaced or not seams.reaches(r, True)] + extended


def merge_areas(seams, old, fresh):
    strip = seams.region()
    water = []
    merged = [a for a in old if a["type"] != "water" or not seams.reaches(a, True)]
    water.extend(sh.Polygon(a["p"], a.get("holes", [])) for a in old
                 if a["type"] == "water" and seams.reaches(a, True))
    for area in fresh:
        if not seams.reaches(area):
            continue
        poly = sh.Polygon(area["p"], area.get("holes", []))
        parts = sh.get_parts(sh.orient_polygons(sh.make_valid(poly).intersection(strip)))
        if area["type"] == "water":
            water.extend(parts)
            continue
        for part in parts:
            if part.geom_type == "Polygon" and part.area > .15:
                merged.append({**area, "p": prepare.points(part.exterior),
                               "holes": [prepare.points(r) for r in part.interiors]})
    # Join water across the old clip, where both slices share a waterline.
    for poly in sh.get_parts(sh.orient_polygons(sh.union_all(water))):
        if poly.geom_type == "Polygon" and poly.area > .15:
            merged.append(dict(type="water", p=prepare.points(poly.exterior), **prepare.optional(
                holes=[prepare.points(r) for r in poly.interiors])))
    return merged


def merge_terrain(old, fresh):
    assert old["step"] == fresh["step"]
    step = old["step"]
    cols, rem_x = divmod(old["x"] - fresh["x"], step)
    rows, rem_z = divmod(old["z"] - fresh["z"], step)
    assert rem_x == rem_z == 0 and cols >= 0 and rows >= 0
    assert cols + old["nx"] == fresh["nx"] and rows + old["nz"] == fresh["nz"]
    grid = np.array(fresh["h"], dtype=float).reshape(fresh["nz"], fresh["nx"])
    kept = np.array(old["h"], dtype=float).reshape(old["nz"], old["nx"])
    # Carry the small filter difference at the old west and north edges into
    # the new samples over 100 m, keeping every previously shipped height.
    r, c = np.mgrid[:fresh["nz"], :fresh["nx"]]
    i, j = np.clip(r - rows, 0, old["nz"] - 1), np.clip(c - cols, 0, old["nx"] - 1)
    delta = kept[i, j] - grid[i + rows, j + cols]
    gap = np.hypot(np.maximum(rows - r, 0), np.maximum(cols - c, 0)) * step
    grid += np.clip(1 - gap / 100, 0, 1) * delta
    grid = np.round(grid, 1)
    grid[rows:, cols:] = kept
    return {**fresh, "h": grid.ravel().tolist()}


def add_crowns(seams, tree_data, pbf, tiles):
    pages = {(i, j): bytearray(b64decode(code)) for i, j, code in tree_data["pages"]}
    for strip in seams.strips():
        mapped = inventory(pbf, strip)
        stems = [sh.Point(x, z).buffer(5) for x, z, *_ in mapped]
        index = sh.STRtree(stems)
        with ExitStack() as stack:
            for p in sample(open_tiles(stack, tiles), strip):
                if not len(index.query(sh.Point(*p[:2]), predicate="intersects")):
                    i, j, record = pack(*p)
                    pages.setdefault((i, j), bytearray()).extend(record)
        tree_data["nodes"].extend([*row, None] for row in mapped)
    tree_data["pages"] = [[i, j, b64encode(rows).decode()] for (i, j), rows in sorted(pages.items())]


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


if __name__ == "__main__":
    main()
