"""Add garage rows to the cooperatives the map has grown over since garage_survey.py.

Usage: python data/garage_beyond.py overture.parquet sites.json closed.json x0 z0 x1 z1
sites.json holds [OSM way, ring] of the landuse=garages grounds, closed.json the
rings of ground to leave alone. Rows of the first
survey lie inside the rectangle and stay as they are; rows added here are replaced.
See docs/places/garage-survey.md.
"""
from collections import Counter
import json
from pathlib import Path
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely as sh

ROOT = Path(__file__).resolve().parent
# Clear of the two Microsoft tiles of the first survey.
FIRST = 92_500_000_000
WALKS = {"footway", "path", "steps", "track", "pedestrian", "cycleway", "rail", "tram"}


def metres(a):
    return np.column_stack([(a[:, 0] - 35.11) * 74800, (47.85 - a[:, 1]) * 111180])


def fit(roof, roads, buildings, keep):
    """An outline includes the eaves, so the walls stand inside it."""
    for inset in (0.2, 0.5, 0.9):
        box = roof.minimum_rotated_rectangle.buffer(-inset, join_style="mitre")
        if box.geom_type != "Polygon" or box.area < 0.5 * roof.area:
            break
        ring = list(box.exterior.coords)
        width, length = sorted(sh.LineString(ring[k : k + 2]).length for k in (0, 1))
        if not 2.05 <= width <= 16 or not 4 <= length <= 160:
            return None, "shape"
        if roof.area < 0.63 * roof.minimum_rotated_rectangle.area:
            return None, "shape"
        if len(buildings.query(box, "dwithin", distance=1)) or len(keep.query(box, "intersects")):
            return None, "occupied"
        if not len(roads.query(box, "intersects")):
            return sh.orient_polygons(box, exterior_cw=True), "fit"
    return None, "road"


def fronts(box, index, buildings, drives):
    """Gates go on a long side that a car can reach, on both sides of a deep row."""
    ring = list(box.exterior.coords)[:-1]
    spans = [sh.Point(ring[k]).distance(sh.Point(ring[(k + 1) % 4])) for k in range(4)]
    width, length = min(spans), max(spans)
    single = length < 8 and width < 5.9
    found = []
    for k, span in enumerate(spans):
        if single != (span < (width + length) / 2):
            continue
        (x, z), (a, b) = ring[k], ring[(k + 1) % 4]
        u, v = (a - x) / span, (b - z) / span
        bays = max(1, round(span / 3.35))
        clear = 0
        for n in range(bays):
            s = (n + 0.5) / bays * span
            path = sh.LineString([(x + u * s - v * d, z + v * s + u * d) for d in (1.2, 4.5)])
            clear += not len(index.query(path, "dwithin", distance=1.05)) and not len(
                buildings.query(path, "dwithin", distance=1.05)
            )
        if clear:
            mid = sh.Point(x + u * span / 2 - v * 4, z + v * span / 2 + u * 4)
            reach = mid.distance(drives.geometries[drives.nearest(mid)])
            found.append((clear / bays + 2 / (2 + reach), k))
    found.sort(reverse=True)
    return [k for _, k in found[: 2 if width >= 9.5 else 1]], single


def survey(city, stored, roofs, sites, closed, old):
    bounds = sh.box(*city["bounds"]).buffer(-2)
    zones = sh.STRtree([sh.Polygon(p).buffer(0) for _, p in sites])
    buildings = sh.STRtree([sh.Polygon(b["p"]) for b in city["buildings"] + stored])
    lines = [(r, sh.LineString(r["p"])) for r in city["roads"] if len(r["p"]) > 1]
    roads = sh.STRtree([g.buffer(r["w"] / 2 + 0.25) for r, g in lines])
    drives = sh.STRtree([g for r, g in lines if r["type"] not in WALKS])
    keep = sh.STRtree(
        [sh.Polygon(a["p"]) for a in city["areas"] if a["type"] in ("water", "pitch", "playground")]
        + [sh.Polygon(p).buffer(0) for p in closed]
    )
    reasons, fitted = Counter(), []
    for n, roof in sorted(roofs, key=lambda r: -r[1].area):
        centre = roof.centroid
        if old.contains(centre) or not bounds.contains(roof) or not len(zones.query(centre, "within")):
            continue
        box, reason = fit(roof, roads, buildings, keep)
        if box is not None and any(box.distance(q) < 0.18 for _, q in fitted):
            box, reason = None, "overlap"
        reasons[reason] += 1
        if box is not None:
            fitted.append((n, box))
    index, rows = sh.STRtree([q for _, q in fitted]), []
    for n, box in sorted(fitted, key=lambda f: f[0]):
        edges, single = fronts(box, index, buildings, drives)
        if not edges:
            reasons["blocked"] += 1
            continue
        rows.append(
            {
                "id": FIRST + n,
                "type": "garage" if single else "garages",
                "levels": 1,
                "height": 2.35 if single else 2.85,
                "garageEdges": edges,
                "p": [[round(x, 2), round(z, 2)] for x, z in list(box.exterior.coords)[:-1]],
            }
        )
    return rows, reasons


if __name__ == "__main__":
    source, grounds, closed, *window = sys.argv[1:]
    path = ROOT / "garageSurvey.json"
    first = [b for b in json.loads(path.read_text()) if b["id"] < FIRST]
    table = pq.read_table(source, columns=["id", "geometry", "sources"]).to_pylist()
    table = [t for t in table if t["sources"][0]["dataset"].startswith("Microsoft")]
    table.sort(key=lambda t: t["id"])
    shapes = sh.transform(sh.from_wkb([t["geometry"] for t in table]), metres)
    added, why = survey(
        json.loads((ROOT / "city.json").read_text()),
        first,
        list(enumerate(shapes)),
        json.loads(Path(grounds).read_text()),
        json.loads(Path(closed).read_text()),
        sh.box(*map(float, window)),
    )
    print(why, len(added))
    path.write_text(
        "[\n" + ",\n".join(json.dumps(b, separators=(",", ":")) for b in first + added) + "\n]\n"
    )
