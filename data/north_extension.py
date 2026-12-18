"""Refresh the north strip without replacing the curated original city."""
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


SEAM = prepare.NORTH_EXTENSION_SEAM


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def reaches_north(record, inclusive=False):
    limit = SEAM + (.001 if inclusive else 0)
    return any(z < limit for _, z in record["p"])


def merge_shapes(old, fresh):
    # Replace only source ways actually clipped by the former boundary.
    # Reviewed city geometry south of it keeps its original serialization.
    extended = [record for record in fresh if reaches_north(record)]
    replaced = {record["id"] for record in extended}
    return [r for r in old if r["id"] not in replaced or not reaches_north(r, True)] + extended


def merge_areas(old, fresh):
    left, top, right, _ = prepare.BOUNDS
    strip = sh.box(left, top, right, SEAM)
    water = []
    merged = [a for a in old if a["type"] != "water" or not reaches_north(a, True)]
    water.extend(sh.Polygon(a["p"], a.get("holes", [])) for a in old
                 if a["type"] == "water" and reaches_north(a, True))
    for area in fresh:
        if not reaches_north(area):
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
    # Join the Dnipro across the old clip, where both slices share a waterline.
    for poly in sh.get_parts(sh.orient_polygons(sh.union_all(water))):
        if poly.geom_type == "Polygon" and poly.area > .15:
            merged.append(dict(type="water", p=prepare.points(poly.exterior), **prepare.optional(
                holes=[prepare.points(r) for r in poly.interiors])))
    return merged


def merge_terrain(old, fresh):
    assert all(old[k] == fresh[k] for k in ("x", "nx", "step"))
    n, step = old["nx"], old["step"]
    count, remainder = divmod(old["z"] - fresh["z"], step)
    assert remainder == 0 and count + old["nz"] == fresh["nz"]
    rows = np.array(fresh["h"][:n * count]).reshape(count, n)
    # Carry the small filter difference at the old top edge into the new
    # grid over 100 m, keeping every previously shipped height sample.
    delta = np.array(old["h"][:n]) - fresh["h"][n * count:n * (count + 1)]
    weight = np.clip(1 - (count - np.arange(count)) * step / 100, 0, 1)
    rows += weight[:, None] * delta
    return {**fresh, "h": np.round(rows, 1).ravel().tolist() + old["h"]}


def add_crowns(tree_data, pbf, tiles, bounds):
    left, top, right, _ = bounds
    strip = left, top, right, SEAM
    mapped = inventory(pbf, strip)
    pages = {(i, j): bytearray(b64decode(code)) for i, j, code in tree_data["pages"]}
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
    assert old["bounds"][1] == SEAM, "Use the pre-extension city as input"
    fresh = prepare.process(args.pbf)
    for key in ("roads", "buildings", "campuses"):
        old[key] = merge_shapes(old[key], fresh[key])
    old["areas"] = merge_areas(old["areas"], fresh["areas"])
    old["items"].extend(r for r in fresh["items"] if r["p"][1] < SEAM)
    old["terrain"] = merge_terrain(old["terrain"], prepare.terrain(args.dem))
    old["bounds"] = fresh["bounds"]
    prepare.validate(old)
    args.output.mkdir(parents=True, exist_ok=True)
    write(args.output / "city.json", old)
    trees = read(args.base / "trees.json")
    add_crowns(trees, args.pbf, args.tiles, old["bounds"])
    write(args.output / "trees.json", trees)
    scenery = edge_scenery.extract(args.pbf, city=old)
    scenery["crowns"] = edge_scenery.foliage(scenery, args.tiles)
    write(args.output / "edgeScenery.json", scenery)


if __name__ == "__main__":
    main()
