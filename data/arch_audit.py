"""Compare tagged passages with game walls, without regenerating city.json."""

import json
import sys
from collections import Counter
from pathlib import Path

import osmium as osm
import shapely as sh


def survey(source):
    city = json.loads(Path(__file__).with_name("city.json").read_text())
    buildings = city["buildings"]
    walls = [sh.Polygon(b["p"]).buffer(0) for b in buildings]
    tree = sh.STRtree(walls)
    roads = {road["id"] for road in city["roads"]}
    counts = Counter()
    ways = osm.FileProcessor(source).with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    for way in ways:
        highway = way.tags.get("highway")
        tunnel = way.tags.get("tunnel")
        if not highway or not (tunnel or way.tags.get("covered") == "yes"):
            continue
        # Mirror prepare.xy and BOUNDS. An incomplete regional way cannot
        # supply a reliable crossing, so report it separately.
        try:
            points = [(round((n.lon - 35.11) * 74800, 2), round((47.85 - n.lat) * 111180, 2))
                      for n in way.nodes]
        except osm.InvalidLocationError:
            print("missing nodes", way.id, file=sys.stderr)
            continue
        if not any(-4114 < x < 7331 and -3336 < z < 7227 for x, z in points):
            continue
        tag = tunnel or "covered"
        counts[tag] += 1
        line = sh.LineString(points)
        # Sort footprint IDs to keep diffs stable across STRtree versions.
        hits = sorted(buildings[i]["id"] for i in tree.query(line)
                      if line.intersection(walls[i]).length > 1)
        if hits or tag == "building_passage":
            print(way.id, tag, highway, "surface" if way.id in roads else "absent", hits)
    print(counts, file=sys.stderr)


if __name__ == "__main__":
    survey(sys.argv[1])
