"""Report sizeable OSM building parts with no parent in the rendered snapshot."""

import argparse
import json
from pathlib import Path

import osmium
import shapely as sh

from prepare import REGION, xy


def detached(path, buildings):
    rings = [sh.Polygon(b["p"]).buffer(0) for b in buildings]
    tree = sh.STRtree(rings)
    source = osmium.FileProcessor(path).with_areas().with_filter(osmium.filter.KeyFilter("building:part"))
    for obj in source:
        if not obj.is_area() or "building" in obj.tags or obj.tags.get("building:part") == "no":
            continue
        for ring in obj.outer_rings():
            area = sh.Polygon([xy(n) for n in ring], [[xy(n) for n in h] for h in obj.inner_rings(ring)]).buffer(0)
            if area.area < 25 or not REGION.contains(area):
                continue
            # Ignore sub-metre seams introduced by independent simplification.
            # A partial overlap still needs a separate review of the parent.
            if any(area.intersection(rings[i]).area > .5 for i in tree.query(area)):
                continue
            yield dict(id=obj.orig_id(), kind="way" if obj.from_way() else "relation",
                       centre=xy_pair(area.centroid), area=round(area.area), tags=dict(obj.tags))


def xy_pair(point):
    return [round(point.x, 2), round(point.y, 2)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("city", type=Path, nargs="?", default=Path(__file__).with_name("city.json"))
    args = parser.parse_args()
    city = json.loads(args.city.read_text(encoding="utf-8"))
    print(json.dumps(list(detached(args.pbf, city["buildings"])), ensure_ascii=False, indent=2))
