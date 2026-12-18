"""Extract shared, ground-level road/rail nodes supported by the packaged ways."""
from collections import defaultdict
import json
import sys
from pathlib import Path

import osmium as osm
from shapely.geometry import LineString, Point

from prepare import xy

PATH_TYPES = {"tram", "footway", "pedestrian", "path", "cycleway", "steps", "track", "bridleway"}


def inventory(path, city):
    left, top, right, bottom = city["bounds"]
    ways = {r["id"]: r for r in city["roads"]
            if not r.get("bridge") and r["type"] not in PATH_TYPES}
    geom = defaultdict(list)
    for r in city["roads"]:
        if r["id"] in ways and not r.get("bridge"):
            geom[r["id"]].append(LineString(r["p"]))
    points = {}
    shared = defaultdict(list)
    separated = set()
    for o in osm.FileProcessor(path):
        if o.is_node() and o.tags.get("railway") == "level_crossing" and o.location.valid():
            x, z = xy(o.location)
            if left <= x <= right and top <= z <= bottom:
                points[o.id] = (round(x, 2), round(z, 2))
        elif o.is_way() and (o.tags.get("highway") or o.tags.get("railway")):
            hits = points.keys() & (n.ref for n in o.nodes)
            if not hits:
                continue
            if (o.tags.get("layer", "0") != "0"
                    or any(o.tags.get(k, "no") != "no" for k in ("bridge", "tunnel"))):
                separated.update(hits)
                continue
            if o.id in ways:
                for node in hits:
                    if any(line.distance(Point(points[node])) < 1 for line in geom[o.id]):
                        shared[node].append(o.id)
    for node, ids in sorted(shared.items()):
        if node in separated:
            continue
        rails = sorted({id for id in ids if ways[id]["type"] == "rail"})
        roads = sorted(set(ids) - set(rails))
        if roads and rails:
            yield dict(node=node, p=points[node], roads=roads, rails=rails)


if __name__ == "__main__":
    city = json.loads(Path(__file__).with_name("city.json").read_text())
    records = list(inventory(sys.argv[1], city))
    if not records:
        raise ValueError("No shared road and rail crossing nodes in this extract")
    rows = ",\n".join("  " + json.dumps(row, separators=(",", ":")) for row in records)
    Path(sys.argv[2]).write_text("[\n" + rows + "\n]\n")
