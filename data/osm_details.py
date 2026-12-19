"""Export map decoration from a local OSM PBF. Usage: python data/osm_details.py INPUT OUTPUT."""

import argparse
import json
from collections import Counter
from math import isfinite, radians
from pathlib import Path

import osmium as osm
import shapely as sh

from prepare import REGION, xy

AREA_KINDS = {"pitch", "playground", "stadium"}
LINE_KINDS = {"fence", "wall"}
BARRIERS = {
    "fence": "fence", "wall": "wall", "retaining_wall": "wall",
    "hedge": "fence",
    "gate": "gate", "lift_gate": "gate", "swing_gate": "gate",
    "sliding_gate": "gate", "bollard": "bollard",
}
AMENITIES = {"bicycle_parking", "waste_basket", "waste_disposal"}
SPORTS = {
    "athletics", "basketball", "beachvolleyball", "fitness", "football", "handball",
    "running", "skateboard", "soccer", "table_tennis", "tennis", "volleyball",
}
SURFACES = {
    "artificial_turf", "asphalt", "clay", "concrete", "dirt", "grass", "gravel",
    "ground", "paved", "paving_stones", "rubber", "sand", "tartan", "unpaved",
}
FENCE_TYPES = {
    "cement_block", "chain", "chain_link", "concrete", "electric", "hedge",
    "metal", "metal_bars", "pole", "railing", "split_rail", "stone", "wall",
    "wire", "wire_mesh", "wood",
}
# A gate closes the way it sits on. Gate nodes outside every highway or barrier
# way are stale pins (2010-2016 lift_gate edits left behind when the road was
# redrawn) and would stand on open asphalt. Keep only individually surveyed ones.
SURVEYED_STRAY_GATES = {3881938165}  # ECO yard boom beside w384838892, see docs/gagarinYards-sector27.md
MATERIALS = {
    "brick", "concrete", "iron", "metal", "reinforced_concrete", "steel",
    "stone", "wire", "wood",
}


def barrier_attributes(tags):
    """Keep only standardized barrier facts; free-form descriptions stay out."""
    result = {}
    fence_type = tags.get("fence_type")
    material = tags.get("material")
    if not fence_type and tags.get("barrier") == "hedge":
        fence_type = "hedge"
    if fence_type in FENCE_TYPES:
        result["fenceType"] = fence_type
    if material in MATERIALS:
        result["material"] = material
    raw_height = tags.get("height", "").strip().removesuffix("m").strip()
    try:
        height = float(raw_height)
    except ValueError:
        height = 0
    # Ignore non-metric/implausible values rather than guessing a conversion.
    if 0.25 <= height <= 8:
        result["height"] = round(height, 2)
    return result


def classify(tags):
    if (tags.get("military") or tags.get("landuse") == "military"
            or tags.get("access") in {"military", "private", "no"}):
        return None
    barrier = BARRIERS.get(tags.get("barrier"))
    if barrier:
        return barrier
    if tags.get("highway") == "traffic_signals":
        return "signal"
    if tags.get("shop") == "kiosk" or tags.get("building") == "kiosk":
        return "kiosk"
    leisure = tags.get("leisure")
    if leisure in AREA_KINDS:
        return leisure
    amenity = tags.get("amenity")
    if amenity in AMENITIES:
        return amenity


def coordinates(shape):
    return [[round(x, 2), round(z, 2)] for x, z in shape.coords]


def parts(shape, kind):
    if shape.is_empty:
        return
    if shape.geom_type == kind:
        yield shape
    elif hasattr(shape, "geoms"):
        for child in shape.geoms:
            yield from parts(child, kind)


def polygons(shape):
    if not shape.is_valid:
        shape = sh.make_valid(shape)
    rings = []
    for polygon in parts(shape.intersection(REGION), "Polygon"):
        if polygon.area > 2:
            exterior = sh.orient_polygons(polygon).exterior
            ring = coordinates(exterior)[:-1]
            rounded = sh.Polygon(ring)
            if rounded.is_valid and rounded.area > 2:
                rings.append(ring)
    return sorted(rings)


def lines(points):
    if len(set(points)) < 2:
        return []
    clipped = sh.LineString(points).intersection(REGION)
    return sorted(coordinates(line) for line in parts(clipped, "LineString") if line.length > 0.1)


def point_record(id_, kind, point, tags):
    if not REGION.covers(point):
        return None
    record = dict(id=id_, kind=kind, p=coordinates(point))
    try:
        direction = float(tags.get("direction", "nan"))
    except ValueError:
        return record
    if isfinite(direction) and 0 <= direction <= 360:
        record["angle"] = round(radians((direction + 90) % 360 - 180), 5)
    return record


def attributes(tags):
    sport = ";".join(value for value in tags.get("sport", "").split(";") if value in SPORTS)
    surface = tags.get("surface")
    result = {}
    if sport:
        result["sport"] = sport
    if surface in SURFACES:
        result["surface"] = surface
    return result


def records(obj, kind):
    tags = obj.tags
    if obj.is_node():
        if obj.location.valid() and kind not in LINE_KINDS:
            record = point_record(f"osm/n{obj.id}", kind, sh.Point(xy(obj)), tags)
            if record:
                yield {**record, **attributes(tags)}
        return
    if obj.is_way():
        if kind in AREA_KINDS or not all(node.location.valid() for node in obj.nodes):
            return
        id_ = f"osm/w{obj.id}"
        vertices = [xy(node) for node in obj.nodes]
        if kind in LINE_KINDS:
            geometries = lines(vertices)
        else:
            # Closed footprints arrive once as assembled areas. Linear features use their midpoint.
            if len(vertices) < 2 or obj.is_closed():
                return
            point = sh.LineString(vertices).interpolate(0.5, normalized=True)
            record = point_record(id_, kind, point, tags)
            if record:
                yield {**record, **attributes(tags)}
            return
    elif obj.is_area() and kind not in LINE_KINDS:
        id_ = f"osm/{'w' if obj.from_way() else 'r'}{obj.orig_id()}"
        geometries = []
        for ring in obj.outer_rings():
            if len(ring) < 4 or not all(node.location.valid() for node in ring):
                continue
            polygon = sh.Polygon([xy(node) for node in ring])
            if kind in AREA_KINDS:
                geometries.extend(polygons(polygon))
            else:
                record = point_record(id_, kind, polygon.representative_point(), tags)
                if record:
                    geometries.append(record["p"])
        if kind not in AREA_KINDS:
            if geometries:
                record = point_record(id_, kind, sh.Point(min(geometries)[0]), tags)
                if record:
                    yield {**record, **attributes(tags)}
            return
    else:
        return
    for index, geometry in enumerate(sorted(geometries)):
        # A clipped object may split at the map edge; keep each part independently addressable.
        id_with_part = f"{id_}/{index + 1}" if index else id_
        yield dict(id=id_with_part, kind=kind, p=geometry, **attributes(tags))


def stray_gate(obj_id, kind, vertices):
    """True for a gate node that no way passes through and no survey confirms."""
    return kind == "gate" and obj_id not in vertices and obj_id not in SURVEYED_STRAY_GATES


def way_vertices(path):
    source = osm.FileProcessor(path, osm.osm.WAY).with_filter(osm.filter.KeyFilter("highway", "barrier"))
    return {node.ref for way in source for node in way.nodes}


def extract(path):
    vertices = way_vertices(path)
    source = (
        osm.FileProcessor(path)
        .with_areas()
        .with_filter(osm.filter.KeyFilter("barrier", "highway", "shop", "building", "leisure", "amenity"))
    )
    output = {}
    for obj in source:
        kind = classify(obj.tags)
        if kind and obj.is_node() and stray_gate(obj.id, kind, vertices):
            continue
        if kind:
            for record in records(obj, kind):
                if kind in LINE_KINDS:
                    record.update(barrier_attributes(obj.tags))
                output[record["id"]] = record
    return sorted(output.values(), key=lambda record: record["id"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.input.resolve() == args.output.resolve():
        parser.error("input and output must be different paths")
    result = extract(args.input)
    args.output.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n")
    print(dict(sorted(Counter(record["kind"] for record in result).items())))


if __name__ == "__main__":
    main()
