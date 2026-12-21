"""Fit garage walls to roof evidence. See docs/places/garage-survey.md for inputs."""

import csv
import gzip
import json
import sys
from collections import Counter
from math import atan2, degrees
from pathlib import Path

import osmium
import shapely as sh
from shapely.affinity import rotate

root = Path(__file__).parent
snapshot, region, west, east, report = sys.argv[1:]
world = json.loads(Path(snapshot).read_text())
bounds = sh.box(*world["bounds"]).buffer(-2)
buildings = sh.STRtree([sh.Polygon(b["p"]) for b in world["buildings"]])
roads = sh.STRtree(
    [
        sh.LineString(i["p"]).buffer(i["w"] / 2 + 0.25, quad_segs=3)
        for i in world["roads"]
    ]
)
trees = sh.STRtree(
    [
        sh.Point(x, z).buffer(max(2.6, h * 0.23) + 0.05)
        for x, z, h, _ in json.loads((root / "canopyFill.json").read_text())
    ]
)
drives = sh.STRtree(
    [
        sh.LineString(i["p"])
        for i in world["roads"]
        if i["type"] in ("service", "residential", "living_street", "unclassified")
    ]
)
keep = sh.STRtree(
    [
        sh.Polygon(i["p"], i.get("holes")).buffer(0.5)
        for i in world["areas"]
        if i["type"] in ("water", "pitch", "playground", "flowerbed")
    ]
    + [
        sh.Point(*d["p"][0]).buffer(2)
        for d in world["details"]
        if d["kind"] in ("kiosk", "playground", "tramShelter")
    ]
)
homes = sh.STRtree(
    [sh.Polygon(i["p"]) for i in world["buildings"] if i["type"] == "apartments"]
)
known = sh.STRtree(
    [
        sh.Polygon(i["p"])
        for i in world["buildings"]
        if i["type"] in ("garage", "garages")
    ]
)


def xy(x, y):
    return (x - 35.11) * 74800, (47.85 - y) * 111180


def nearby(tree, p, d):
    return tree.query(p, "dwithin", distance=d)


sites = {}
ways = (
    osmium.FileProcessor(region)
    .with_locations()
    .with_filter(osmium.filter.TagFilter(("landuse", "garages")))
)
for a in ways:
    if a.is_way() and a.is_closed():
        site = sh.Polygon([xy(n.lon, n.lat) for n in a.nodes]).buffer(0)
        if bounds.intersects(site):
            sites[a.id] = (
                site,
                a.tags.get("waterway") == "boatyard"
                or "Човнова" in a.tags.get("name", ""),
            )
zones = sh.STRtree([p for p, _ in sites.values()])
ids = list(sites)


def dimensions(p):
    rect = p.minimum_rotated_rectangle
    w, length = sorted(
        sh.LineString(rect.exterior.coords[j : j + 2]).length for j in range(2)
    )
    return w, length, rect


def candidates():
    for tile, path in enumerate([west, east]):
        with gzip.open(path) as stream:
            for line, record in enumerate(stream, 1):
                ring = json.loads(record)["geometry"]["coordinates"][0]
                if not bounds.contains(sh.Point(xy(*ring[0]))):
                    continue
                p = sh.Polygon([xy(*v) for v in ring])
                if (
                    not p.is_valid
                    or not bounds.contains(p)
                    or len(nearby(buildings, p, 3))
                ):
                    continue
                matches = zones.query(p.centroid, "within")
                # April 2016 photo of the courtyard at Mayakovskoho 4-A. The
                # approach isn't mapped, so this one is independent of lane tags.
                if p.centroid.distance(sh.Point(1170, 666)) < 1:
                    assert tile == 0 and line == 31487
                    yield tile, line, p, 0
                elif len(matches):
                    yield tile, line, p, ids[min(matches)]
                elif (
                    len(nearby(homes, p, 50)) >= 2
                    and len(nearby(drives, p, 12))
                    and not len(nearby(drives, p, 2))
                    and not len(nearby(known, p, 50))
                ):
                    w, length, rect = dimensions(p)
                    single = (
                        2.1 <= w <= 4.2 and 4.5 <= length <= 7.5 and length >= 1.3 * w
                    )
                    row = 4 <= w <= 8 and 12 <= length <= 60 and length >= 2 * w
                    if (single or row) and p.area >= 0.8 * rect.area:
                        yield tile, line, p, 0


def fit(p, site):
    if site and sites[site][1]:
        return None, "boat"
    if site and sites[site][0].intersection(p).area < 0.45 * p.area:
        return None, "edge"
    # An aerial roof can include eaves or bridge two building outlines.
    body = p.buffer(-0.2, join_style="mitre")
    for layer in (roads, trees):
        for j in layer.query(body):
            body = body.difference(layer.geometries[j])
    parts = [g for g in sh.get_parts(body) if g.area > 0]
    if not parts:
        return None, "road"
    body = max(parts, key=lambda g: g.area)
    if body.area < p.area * 0.42:
        return None, "road"
    w, length, rect = dimensions(body)
    if w < 2.05 or length < 4 or w > 16 or length > 160 or body.area < 0.63 * rect.area:
        return None, "shape"
    # Trim excess rectangle over the carriageway or around a surveyed tree, keeping the original bearing.
    for inset in (0, 0.2, 0.45, 0.75):
        q = rect.buffer(-inset, join_style="mitre") if inset else rect
        if w - 2 * inset < 2.05 or length - 2 * inset < 4 or q.area < 0.42 * p.area:
            break
        if all(not len(nearby(layer, q, 0.02)) for layer in (roads, trees)):
            if (
                len(nearby(keep, q, 0))
                or len(nearby(buildings, q, 1))
                or not bounds.contains(q)
            ):
                return None, "occupied"
            return sh.orient_polygons(q, exterior_cw=True), "fit"
    # At a skew intersection one corner may overhang the street. Cut
    # each end independently in the local frame, without moving the row.
    a, b = list(rect.exterior.coords)[:2]
    angle = degrees(atan2(b[1] - a[1], b[0] - a[0]))
    origin = rect.centroid
    base = rotate(rect, -angle, origin)
    obstacles = [
        rotate(layer.geometries[j], -angle, origin)
        for layer in (roads, trees)
        for j in layer.query(rect, "intersects")
    ]
    for obstacle in obstacles:
        cut = base.intersection(obstacle)
        if cut.is_empty:
            continue
        x, y, X, Y = base.bounds
        l, t, r, b = cut.bounds
        pieces = [
            sh.box(x, y, l - 0.05, Y),
            sh.box(r + 0.05, y, X, Y),
            sh.box(x, y, X, t - 0.05),
            sh.box(x, b + 0.05, X, Y),
        ]
        base = max(pieces, key=lambda g: g.area)
    q = rotate(base, angle, origin)
    width, length, _ = dimensions(q)
    if (
        q.area >= 0.42 * p.area
        and width >= 2.1
        and length >= 4
        and all(not len(nearby(layer, q, 0.02)) for layer in (roads, trees))
        and not len(nearby(keep, q, 0))
        and not len(nearby(buildings, q, 1))
        and bounds.contains(q)
    ):
        return sh.orient_polygons(q, exterior_cw=True), "trim"
    return None, "road"


records = []
shapes = []
for tile, line, roof, site in candidates():
    q, reason = fit(roof, site)
    key = 92000000000 + tile * 10000000 + line
    records.append(
        [key, site, round(roof.centroid.x, 2), round(roof.centroid.y, 2), reason]
    )
    shapes.append(q)
index = sh.STRtree(shapes)
out = []
for i, (entry, p) in enumerate(zip(records, shapes)):
    if p is None:
        continue
    if any(j < i and records[j][-1] == "added" for j in nearby(index, p, 0.18)):
        entry[-1] = "overlap"
        continue
    w, length, _ = dimensions(p)
    single = length < 8 and w < 5.9
    ring = list(p.exterior.coords)[:-1]
    fronts = []
    for k, (x, z) in enumerate(ring):
        a, b = ring[(k + 1) % 4]
        span = ((a - x) ** 2 + (b - z) ** 2) ** 0.5
        if single and span > w + 0.01 or not single and span < length - 0.01:
            continue
        u, v = (a - x) / span, (b - z) / span
        bays = max(1, round(span / 3.35))
        clear = 0
        for n in range(bays):
            m = (n + 0.5) / bays
            start = x + (a - x) * m, z + (b - z) * m
            path = sh.LineString(
                [(start[0] - v * d, start[1] + u * d) for d in (1.2, 4.5)]
            )
            if (
                not len(nearby(index, path, 1.05))
                and not len(nearby(buildings, path, 1.05))
                and not len(nearby(keep, path, 1))
            ):
                clear += 1
        if clear:
            mid = sh.Point((x + a) / 2 - v * 4, (z + b) / 2 + u * 4)
            distance = mid.distance(drives.geometries[drives.nearest(mid)])
            fronts.append((clear / bays + 2 / (2 + distance), k))
    if not fronts:
        entry[-1] = "blocked"
        continue
    fronts.sort(reverse=True)
    edges = [k for _, k in fronts[: 2 if w >= 9.5 else 1]]
    if entry[0] == 92000031487:
        # A single blue gate on the short end facing the open court.
        edges = [
            min(
                range(4),
                key=lambda k: (
                    ring[k][0]
                    + ring[(k + 1) % 4][0]
                    - ring[k][1]
                    - ring[(k + 1) % 4][1]
                ),
            )
        ]
    entry[-1] = "added"
    out.append(
        {
            "id": entry[0],
            "type": "garage" if single else "garages",
            "levels": 1,
            "height": 5.25 if entry[0] == 92000031487 else 2.35 if single else 2.85,
            "garageEdges": edges,
            "p": [[round(x, 2), round(z, 2)] for x, z in ring],
        }
    )
with open(report, "w") as f:
    writer = csv.writer(f)
    writer.writerow(["id", "osm_landuse", "x", "z", "decision"])
    writer.writerows(records)
print(len(ids), Counter(r[-1] for r in records), Counter(b["type"] for b in out))
(root / "garageSurvey.json").write_text(
    "[\n" + ",\n".join(json.dumps(b, separators=(",", ":")) for b in out) + "\n]\n"
)
