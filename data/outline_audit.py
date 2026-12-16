"""Screen raw city footprints. Geometry is evidence for review, not permission to drop a building."""

import argparse
import json
from pathlib import Path

from shapely import Polygon, STRtree


def candidates(buildings):
    rings = [Polygon(b["p"]).buffer(0) for b in buildings]
    hits = STRtree(rings).query(rings, predicate="intersects")
    # Evaluate each pair once, keeping the smaller shape first. Equal areas
    # use source order so an unchanged extract produces a stable audit.
    for i, j in sorted(zip(*hits)):
        a, b = rings[i], rings[j]
        if i == j or (a.area, i) > (b.area, j) or a.area < 1:
            continue
        area = a.intersection(b).area
        if area < .80 * a.area:
            continue
        shared = a.boundary.intersection(b.boundary.buffer(.06)).length
        pair = [buildings[i], buildings[j]]
        yield {
            "ids": [p["id"] for p in pair],
            "uses": [p["type"] for p in pair],
            "addresses": [p.get("number") for p in pair],
            "levels": [p.get("levels") for p in pair],
            "fraction_covered": round(area / a.area, 5),
            "relative_area": round(a.area / b.area, 5),
            "overlap_m2": round(area, 2),
            "shared_wall_m": round(shared, 2),
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("city", type=Path, nargs="?", default=Path(__file__).with_name("city.json"))
    args = parser.parse_args()
    source = json.loads(args.city.read_text(encoding="utf-8"))
    print(json.dumps(list(candidates(source["buildings"])), indent=2, ensure_ascii=False))
