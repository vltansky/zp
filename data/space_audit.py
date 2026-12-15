#!/usr/bin/env python3
"""Rank unclassified 8 m ground samples for human city-model review."""

from __future__ import annotations
import argparse, json
from collections import defaultdict
from pathlib import Path
import numpy as np
import shapely
from shapely import Polygon, LineString, STRtree

ROOT = Path(__file__).resolve().parents[1]
CELL = 8
TILE = 128


def shape_masks(city, details=()):
    buildings = [Polygon(b["p"]) for b in city["buildings"] if len(b.get("p", [])) >= 3]
    surfaces = [
        Polygon(a["p"], a.get("holes", []))
        for a in city["areas"]
        if len(a.get("p", [])) >= 3
    ]
    surfaces.extend(
        Polygon(d["p"])
        for d in details
        if d.get("kind") in {"pitch", "playground"} and len(d.get("p", [])) >= 3
    )
    roads = []
    for r in city["roads"]:
        p = r.get("p", [])
        if len(p) < 2:
            continue
        roads.append(
            LineString(p).buffer(max(1, float(r.get("w", 4)) / 2), cap_style="flat")
        )
    return buildings, surfaces, roads


def candidates(city, step=CELL, details=()):
    buildings, surfaces, roads = shape_masks(city, details)
    masks = STRtree([*buildings, *surfaces, *roads])
    minx, minz, maxx, maxz = city["bounds"]
    xs = np.arange(np.floor(minx / step) * step + step / 2, maxx, step, dtype=float)
    zs = np.arange(np.floor(minz / step) * step + step / 2, maxz, step, dtype=float)
    # Anchoring to the world grid can place the first cell centre outside
    # a partial western or northern edge tile.
    xs, zs = xs[xs >= minx], zs[zs >= minz]
    if not len(xs) or not len(zs):
        return np.empty((0, 2)), buildings
    keep = []
    # Chunked queries cap transient point and match arrays for this 100+ km2 crop.
    rows = max(1, 50_000 // len(xs))
    for start in range(0, len(zs), rows):
        zz, xx = np.meshgrid(zs[start : start + rows], xs, indexing="ij")
        points = shapely.points(xx.ravel(), zz.ravel())
        covered = np.zeros(len(points), dtype=bool)
        matches = masks.query(points, predicate="intersects")
        if matches.size:
            covered[np.unique(matches[0])] = True
        keep.append(np.column_stack((xx.ravel()[~covered], zz.ravel()[~covered])))
    return np.concatenate(keep), buildings


def make_report(city, points, buildings, cameras=(), limit=1200):
    tree = STRtree(buildings) if buildings else None
    grouped = defaultdict(list)
    if len(points) and tree:
        # Group cell centres by 128 m tiles; ranking uses samples within 64 m
        # of any mapped building as a high-value review context.
        near = np.zeros(len(points), dtype=bool)
        for start in range(0, len(points), 100_000):
            stop = min(start + 100_000, len(points))
            pairs = tree.query(
                shapely.points(points[start:stop, 0], points[start:stop, 1]),
                predicate="dwithin",
                distance=64,
            )
            near[start + np.unique(pairs[0])] = True
        for (x, z), is_near in zip(points, near):
            if is_near:
                grouped[(int(x // TILE), int(z // TILE))].append((float(x), float(z)))
    ranked = sorted(grouped.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:limit]
    tiles = []
    for (i, j), ps in ranked:
        mx = float(np.median([p[0] for p in ps]))
        mz = float(np.median([p[1] for p in ps]))
        # Use an actual clear sample nearest the median, never a synthetic
        # centroid that could land back inside an excluded polygon.
        x, z = min(ps, key=lambda p: (p[0] - mx) ** 2 + (p[1] - mz) ** 2)
        lat = 47.85 - z / 111180
        lon = 35.11 + x / 74800
        camera = min(
            cameras, key=lambda c: (c["x"] - x) ** 2 + (c["z"] - z) ** 2, default=None
        )
        camera_link = (
            f"https://vltansky.com/zp/#{camera['id']}"
            if camera and (camera["x"] - x) ** 2 + (camera["z"] - z) ** 2 < 500**2
            else None
        )
        links = {
            "osm": f"https://www.openstreetmap.org/?mlat={lat:.6f}&mlon={lon:.6f}#map=18/{lat:.6f}/{lon:.6f}"
        }
        if camera_link:
            links["nearby_game_camera"] = camera_link
        tiles.append(
            {
                "tile": [i, j],
                "candidate_cells": len(ps),
                "center_m": [round(x, 1), round(z, 1)],
                "uncertainty": "unclassified ground near mapped buildings; may be private lawn or omitted surface",
                "review": "check for missing fence, trees, paths or surface classification; do not infer objects from emptiness",
                "links": links,
            }
        )
    return {
        "grid_m": CELL,
        "tile_m": TILE,
        "candidate_cells_near_buildings": int(sum(map(len, grouped.values()))),
        "ranked_tiles": len(tiles),
        "selection_note": "Cell centres outside mapped buildings, roads and all classified areas; only tiles within 64 m of mapped buildings are ranked. Gaps are review leads, never evidence that a fence or tree exists.",
        "tiles": tiles,
    }


def audit(city, details=(), cameras=()):
    points, buildings = candidates(city, details=details)
    return make_report(city, points, buildings, cameras)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--city", type=Path, default=ROOT / "data/city.json")
    ap.add_argument("--details", type=Path, default=ROOT / "data/details.json")
    ap.add_argument("--cameras", type=Path, default=ROOT / "qa/cameras.json")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    details = json.loads(args.details.read_text()) if args.details.exists() else []
    cameras = json.loads(args.cameras.read_text()) if args.cameras.exists() else []
    report = audit(json.loads(args.city.read_text()), details, cameras)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: v for k, v in report.items() if k != "tiles"}, indent=2))


if __name__ == "__main__":
    main()
