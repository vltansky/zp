"""Read a local OSM extract and emit a city inventory to stdout.

Uses the same osmium and shapely dependencies as data/prepare.py. The
inventory is scratch input to coverageOsm.mjs and should stay outside Git.
"""

import argparse
import json
import sys
from pathlib import Path

import osmium as osm
import shapely as sh

# Keep every value under these families, including unfamiliar tags. Unlisted
# keys still reach the report under 'other' instead of disappearing upstream.
FAMILIES = {
    "buildings": "building building:part entrance door indoor",
    "civic": "amenity healthcare education social_facility emergency office diplomatic",
    "commerce": "shop craft vending advertising",
    "transport": "highway railway public_transport route aerialway aeroway bridge tunnel",
    "street": "barrier traffic_calming traffic_sign street_cabinet crossing parking_space",
    "utilities": "power telecom pipeline pipeline:marker utility man_made",
    "heritage": "historic memorial tourism artwork_type",
    "land": "landuse landcover natural geological water waterway wetland",
    "recreation": "leisure sport playground club",
    "administrative": "boundary place military",
}
LABELS = {key: family for family, keys in FAMILIES.items() for key in keys.split()}


def xy(node):
    return round((node.lon - 35.11) * 74800, 2), round((47.85 - node.lat) * 111180, 2)


def shape(points, polygon=False):
    if len(points) == 1:
        return sh.Point(points[0])
    if polygon and len(points) >= 4 and points[0] == points[-1]:
        return sh.make_valid(sh.Polygon(points))
    if len(points) > 1:
        return sh.LineString(points)


def inventory(source, region, nodes_only=False):
    rows, intersecting, relations = {}, set(), {}
    west, north, east, south = region.bounds

    def overlaps(points):
        if not points:
            return False
        xs, zs = zip(*points)
        return min(xs) <= east and max(xs) >= west and min(zs) <= south and max(zs) >= north

    def keep(ref, geom):
        if geom is not None and region.intersects(geom):
            intersecting.add(ref)
            return True
        return False

    def record(ref, tags, geom=None):
        if not tags:
            return
        values = [[LABELS[k], k, v] for k, v in tags.items() if k in LABELS]
        address = " ".join(tags.get(k, "") for k in ("addr:street", "addr:housenumber")).strip()
        local = geom.intersection(region) if geom is not None else None
        rows[ref] = dict(id=ref, types=values or [["other", "other", tags.get("type", "tagged")]],
                         name=tags.get("name:uk", tags.get("name")), address=address or None,
                         start=tags.get("start_date") or tags.get("opening_date"),
                         p=list(local.representative_point().coords[0]) if local is not None else None)
        # Keep a few outline witnesses to identify areas whose import loses
        # its ID. A shared vertex or a point inside a larger area is weak.
        if any(key in tags for key in ("natural", "landuse", "leisure", "amenity", "railway", "place")):
            polygons = [p for p in sh.get_parts(local) if p.geom_type == "Polygon"]
            if polygons:
                vertices = list(max(polygons, key=lambda p: p.area).exterior.coords)[:-1]
                rows[ref]["boundary"] = vertices[::max(1, (len(vertices) + 7) // 8)]

    def read_nodes(objects):
        for o in objects:
            if not o.location.valid():
                continue
            x, z = xy(o.location)
            if west <= x <= east and north <= z <= south:
                ref = f"n{o.id}"
                intersecting.add(ref)
                if o.tags:
                    record(ref, dict(o.tags), sh.Point(x, z))

    read_nodes(osm.FileProcessor(source, osm.osm.NODE).with_filter(osm.filter.EmptyTagFilter()))
    if nodes_only:
        return sorted(rows.values(), key=lambda row: row["id"])

    # Read relation links first so only referenced untagged primitives need
    # intersection checks. libosmium still receives every node for way geometry.
    member_nodes, member_ways = set(), set()
    for rel in osm.FileProcessor(source, osm.osm.RELATION):
        links = [(f"{m.type}{m.ref}", m.role) for m in rel.members]
        relations[f"r{rel.id}"] = (dict(rel.tags), links)
        member_nodes.update(int(ref[1:]) for ref, _ in links if ref.startswith("n"))
        member_ways.update(int(ref[1:]) for ref, _ in links if ref.startswith("w"))
    if member_nodes:
        read_nodes(osm.FileProcessor(source, osm.osm.NODE).with_filter(osm.filter.IdFilter(member_nodes)))
    objects = (osm.FileProcessor(source).with_locations().with_areas()
               .with_filter(osm.filter.EntityFilter(osm.osm.WAY | osm.osm.AREA)))
    for o in objects:
        tags = dict(o.tags)
        if o.is_way():
            if not tags and o.id not in member_ways:
                continue
            ref = f"w{o.id}"
            points = [xy(n) for n in o.nodes if n.location.valid()]
            if not overlaps(points):
                continue
            if not tags and any(west <= x <= east and north <= z <= south for x, z in points):
                intersecting.add(ref)
                continue
            platform = tags.get("railway") == "platform" or tags.get("public_transport") == "platform"
            line = any(k in tags for k in ("barrier", "route", "railway", "highway", "power"))
            geom = shape(points, tags.get("area") != "no" and (platform or not line))
        elif o.is_area():
            ref = f"{'w' if o.from_way() else 'r'}{o.orig_id()}"
            # Closed ways that already produced a row need no second copy.
            if o.from_way() and ref in rows and rows[ref].get("boundary"):
                continue
            parts = []
            for outer in o.outer_rings():
                points = [xy(n) for n in outer]
                if len(points) >= 4 and overlaps(points):
                    holes = [[xy(n) for n in inner] for inner in o.inner_rings(outer)]
                    parts.append(sh.make_valid(sh.Polygon(points, holes)))
            if not parts:
                continue
            geom = sh.GeometryCollection(parts)
        else:
            continue
        if keep(ref, geom):
            record(ref, tags, geom)

    pending = relations.copy()
    while True:
        nearby = [ref for ref, (_, members) in pending.items()
                  if ref in intersecting or any(member in intersecting for member, _ in members)]
        if not nearby:
            break
        for ref in nearby:
            tags, members = pending.pop(ref)
            intersecting.add(ref)
            if ref not in rows:
                record(ref, tags)
    # Membership is reported only after the geographic closure stabilizes,
    # so a relation can refer to a later sibling admitted in the same pass.
    for ref, (_, members) in relations.items():
        if ref in rows:
            rows[ref]["members"] = [[member, role] for member, role in members if member in intersecting]
    return sorted(rows.values(), key=lambda row: row["id"])


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("extract", type=Path)
    cli.add_argument("--nodes-only", action="store_true", help="Quick census of tagged nodes")
    args = cli.parse_args()
    city_file = Path(__file__).resolve().parents[1] / "data" / "city.json"
    city = json.loads(city_file.read_text())
    json.dump(inventory(args.extract, sh.box(*city["bounds"]), args.nodes_only), sys.stdout,
              ensure_ascii=False, separators=(",", ":"))
