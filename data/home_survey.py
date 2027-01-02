"""Fit private homes and sheds to roof outlines that OSM lacks.

Usage: python data/home_survey.py overture.parquet [x0 z0 x1 z1]
       python data/home_survey.py overture.parquet --beyond x0 z0 x1 z1 closed.json
The second form keeps every stored row inside the rectangle and surveys only the
band the map has grown by since. closed.json holds rings of ground to leave alone.
See docs/places/home-survey.md for the source, its date and the limits.
homeSurvey.json rows are [number, use, x, z, x, z, ...] and homeFences.json rows
[style, gate, x, z, x, z], both in decimetres; homeSurvey.mjs expands them.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely as sh

root = Path(__file__).parent
source, *window = sys.argv[1:]
beyond = window[:1] == ["--beyond"] and sh.box(*map(float, window[1:5]))
closed = json.loads(Path(window[5]).read_text()) if beyond else []
# Numbers of the second pass start here, clear of the first pass.
later = 100_000


def first_span(f):
    return beyond.contains(sh.Point((f[2] + f[4]) / 20, (f[3] + f[5]) / 20))


if beyond:
    window = []
    # A rerun replaces the rows of an earlier second pass.
    stored_homes = [
        r for r in json.loads((root / "homeSurvey.json").read_text()) if r[0] < later
    ]
    stored_fences = [
        f for f in json.loads((root / "homeFences.json").read_text()) if first_span(f)
    ]
    stored_roofs = [sh.Polygon(np.reshape(r[2:], (-1, 2)) / 10) for r in stored_homes]
world = json.loads((root / "city.json").read_text())
garages = json.loads((root / "garageSurvey.json").read_text())
area = sh.box(*(map(float, window) if window else world["bounds"])).buffer(-2)
smallest = 42

buildings = sh.STRtree(
    [sh.Polygon(b["p"]) for b in world["buildings"] + garages]
    + (stored_roofs if beyond else [])
)
roads = sh.STRtree(
    [
        sh.LineString(r["p"]).buffer(r["w"] / 2 + 0.6, quad_segs=3)
        for r in world["roads"]
        if len(r["p"]) > 1
    ]
)
details = json.loads((root / "details.json").read_text())
# Stalls are laid out by hand on these grounds (docs/bazaars.md).
markets = [
    json.loads(g)
    for g in re.findall(
        r"ground:(\[\[.*?\]\])", (root.parent / "src/bazaarGrounds.ts").read_text()
    )
]
keep = sh.STRtree(
    [
        sh.Polygon(a["p"], a.get("holes")).buffer(0.5)
        for a in world["areas"]
        if a["type"] in ("water", "pitch", "playground", "flowerbed", "parking", "sand")
    ]
    + [
        sh.Point(*d["p"][0]).buffer(2.5)
        for d in details
        if d["kind"] in ("kiosk", "playground", "tramShelter")
    ]
    # The blocks around the named places were checked by hand against dated
    # photographs. A roof of unknown date must not overrule that work.
    + [sh.Point(*p["p"]).buffer(400) for p in world["places"]]
    + [
        sh.Point(*i["p"]).buffer(4)
        for i in world["items"]
        if i["type"] in ("monument", "attraction", "fountain")
    ]
    # A shelter and its platform need their whole footprint.
    + [sh.Point(*i["p"]).buffer(9) for i in world["items"] if i["type"] == "bus_stop"]
    + [sh.Point(*d["p"][0]).buffer(9) for d in details if d["kind"] in ("bus_stop", "shelter")]
    + [sh.Polygon(g).buffer(4) for g in markets]
    + [sh.Polygon(g) for g in closed]
    # The stands of Slavutych Arena are drawn by src/slavutychArena.ts.
    + [sh.Polygon(c["p"]).buffer(12) for c in world["campuses"] if c["id"] == "w95359781"]
    # Open approach to the rides at Dubovyi Hai, not a shed (roof 25503).
    + [sh.Point(4175.55, 4918.55).buffer(3)]
    # Measured avenue trees keep the clearance they were placed with.
    + [
        sh.Point(x, z).buffer(max(2.6, h * 0.23) + 0.3)
        for x, z, h, _ in json.loads((root / "canopyFill.json").read_text())
    ]
)


def metres(a):
    return np.column_stack([(a[:, 0] - 35.11) * 74800, (47.85 - a[:, 1]) * 111180])


def fit(roof):
    """A roof outline includes the eaves, so the walls stand inside it."""
    if len(buildings.query(roof, "dwithin", distance=1)):
        return None, "known"
    rect = roof.minimum_rotated_rectangle
    base = rect if roof.area >= 0.85 * rect.area else roof.simplify(0.6)
    for inset in (0.25, 0.7, 1.2):
        p = base.buffer(-inset, join_style="mitre")
        if p.geom_type != "Polygon" or p.interiors or p.area < 0.6 * roof.area:
            break
        if not len(roads.query(p, "intersects")):
            if len(keep.query(p, "intersects")):
                return None, "occupied"
            return sh.orient_polygons(p, exterior_cw=True), "fit"
    return None, "road"


table = pq.read_table(source, columns=["id", "geometry", "sources"]).to_pylist()
table = [t for t in table if t["sources"][0]["dataset"].startswith("Microsoft")]
table.sort(key=lambda t: t["id"])
roofs = sh.transform(sh.from_wkb([t["geometry"] for t in table]), metres)
order = sorted(
    (
        i
        for i, p in enumerate(roofs)
        if p.area >= smallest
        and area.contains(p)
        and not (beyond and beyond.contains(p.centroid))
    ),
    key=lambda i: -roofs[i].area,
)
decisions = Counter()
shapes = []
for i in order:
    p, reason = fit(roofs[i])
    decisions[reason] += 1
    if p is not None:
        shapes.append((i, p))
# Two outlines of one roof: keep the larger.
index = sh.STRtree([p for _, p in shapes])
homes = []
for k, (i, p) in enumerate(shapes):
    if any(j < k for j in index.query(p, "dwithin", distance=0.1)):
        decisions["overlap"] += 1
        continue
    ring = np.rint(np.array(p.exterior.coords)[:-1] * 10).astype(int)
    if len(ring) < 4 or len(ring) > 12:
        decisions["shape"] += 1
        continue
    homes.append((i, p, ring.ravel().tolist()))
homes.sort(key=lambda h: h[0])
# A plan up to 450 m2 among a dozen small neighbours and away from plant is
# a larger home. Any other plan above 260 m2 draws as a depot.
centres = sh.STRtree(
    [p.centroid for _, p, _ in homes if p.area < 260]
    + [p.centroid for p in (stored_roofs if beyond else []) if p.area < 260]
)
plant = sh.STRtree(
    [
        sh.Polygon(b["p"])
        for b in world["buildings"]
        if b["type"] in ("industrial", "warehouse")
    ]
)


def private(p):
    return (
        len(centres.query(p.centroid, "dwithin", distance=80)) >= 12
        and not len(plant.query(p, "dwithin", distance=60))
    )


rows = []
for i, p, ring in homes:
    size = p.area
    # A lone small roof between apartment blocks is a service hut or a store.
    alone = len(centres.query(p.centroid, "dwithin", distance=80)) < 4
    use = 0 if size < 42 or alone and size < 260 else 1 if size < 260 or size < 450 and private(p) else 2
    rows.append([i + later if beyond else i, use, *ring])
print(decisions, len(rows))
if beyond:
    rows = stored_homes + rows
(root / "homeSurvey.json").write_text(
    "[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows) + "\n]\n"
)

# Street fences of the private districts. Nobody mapped them, so each lot gets
# an estimated one: behind the pavement, cut at houses, lanes and grounds.
lots = [
    sh.Polygon(np.reshape(r[2:], (-1, 2)) / 10) for r in rows if r[1] == 1
] + [
    q
    for b in world["buildings"]
    if b["type"] in ("house", "detached", "yes")
    and not b.get("name")
    and not b.get("shop")
    and 42 <= (q := sh.Polygon(b["p"])).area < 260
    and private(q)
]
yards = sh.STRtree([p.centroid for p in lots])
walls = sh.STRtree(
    [sh.Polygon(b["p"]) for b in world["buildings"] + garages]
    + [sh.Polygon(np.reshape(r[2:], (-1, 2)) / 10) for r in rows]
)
streets = {"residential", "living_street", "unclassified", "tertiary", "service"}
lanes = [(r, sh.LineString(r["p"])) for r in world["roads"] if len(r["p"]) > 1]
lane_index = sh.STRtree([line.buffer(r["w"] / 2) for r, line in lanes])
mapped = sh.STRtree(
    [
        sh.LineString(d["p"])
        for d in details
        if d["kind"] in ("fence", "wall") and len(d["p"]) > 1
    ]
)
setback = 3.4
# A fence may not stand across the only door of a mapped garage.
sheds = sh.STRtree(
    [sh.Polygon(b["p"]).buffer(5) for b in world["buildings"] + garages if b["type"] in ("garage", "garages")]
    if beyond
    else []
)
fences = []
gates = 0


def pieces(g):
    return [q for q in sh.get_parts(g) if q.geom_type == "LineString" and q.length > 1]


for n, (road, line) in enumerate(lanes):
    if road["type"] not in streets or road.get("bridge"):
        continue
    offset = road["w"] / 2 + (1.2 if road["type"] == "service" else setback)
    for side in (-1, 1):
        run = line.simplify(0.3).offset_curve(side * offset)
        if run.is_empty or not area.intersects(run):
            continue
        near = [
            k
            for k in yards.query(run, "dwithin", distance=26)
            if min(sh.distance(run, yards.geometries[k]), 99)
            < line.distance(yards.geometries[k])
        ]
        if len(near) < 3:
            continue
        run = run.intersection(
            sh.union_all([yards.geometries[k].buffer(27) for k in near])
        )
        cuts = [walls.geometries[k].buffer(0.25) for k in walls.query(run, "dwithin", distance=1)]
        cuts += [
            lane_index.geometries[k].buffer(1.6)
            for k in lane_index.query(run, "dwithin", distance=2)
            if k != n
        ]
        cuts += [keep.geometries[k] for k in keep.query(run, "intersects")]
        cuts += [sheds.geometries[k] for k in sheds.query(run, "intersects")]
        cuts += [mapped.geometries[k].buffer(4) for k in mapped.query(run, "dwithin", distance=4)]
        run = run.difference(sh.union_all(cuts)) if cuts else run
        for part in pieces(run):
            if part.length < 4:
                continue
            at = sorted(
                part.project(yards.geometries[k])
                for k in near
                if part.distance(yards.geometries[k]) < 27
            )
            # Two sheds on one lot are not two lots.
            stops = [a for j, a in enumerate(at) if not j or a - at[j - 1] > 9]
            edges = [0, *((a + b) / 2 for a, b in zip(stops, stops[1:])), part.length]
            for left, right in zip(edges, edges[1:]):
                if right - left < 1.5:
                    continue
                mid = part.interpolate((left + right) / 2)
                style = ((int(mid.x) * 73856093 ^ int(mid.y) * 19349663) >> 7) % 16
                gate = left + (right - left) * (0.25 if style % 2 else 0.68)
                bend = sorted(
                    at
                    for c in part.coords[1:-1]
                    if left + 0.5 < (at := part.project(sh.Point(c))) < right - 0.5
                )
                cut = [left, *bend, right]
                for c, d in zip(cut, cut[1:]):
                    if d - c < 0.4:
                        continue
                    q = [part.interpolate(c), part.interpolate(d)]
                    # The road lies to the right of every span, so the page
                    # knows where a front strip of flowers may go.
                    dx, dz = q[1].x - q[0].x, q[1].y - q[0].y
                    centre = sh.Point((q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2)
                    out = sh.Point(centre.x + dz / (d - c), centre.y - dx / (d - c))
                    if line.distance(out) > line.distance(centre):
                        q.reverse()
                    flat = [round(v * 10) for w in q for v in (w.x, w.y)]
                    # The page opens a gate a quarter or two thirds along.
                    wide = right - left > 8 and c < gate - 1.6 and gate + 1.6 < d
                    gates += wide
                    fences.append([style, int(wide), *flat])
if beyond:
    fences = stored_fences + [f for f in fences if not first_span(f)]
    gates = sum(f[1] for f in fences)
print(len(fences), "fence spans,", gates, "gates")
(root / "homeFences.json").write_text(
    "[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in fences) + "\n]\n"
)
