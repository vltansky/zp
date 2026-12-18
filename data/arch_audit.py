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
    elevated = set()
    surface = []
    ways = osm.FileProcessor(source).with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    for way in ways:
        # A hospital bridge may carry the layer tag on the footprint,
        # leaving both service roads completely untagged.
        if way.tags.get("building") and (way.tags.get("layer") == "1" or
                                        way.tags.get("building:min_level") == "1"):
            elevated.add(way.id)
        highway = way.tags.get("highway")
        tunnel = way.tags.get("tunnel")
        # A passage without highway still opens the wall, e.g. 1196456659
        # at Tsentralnyi 3. Rail spurs into sheds are rejected by review.
        if not highway and tunnel != "building_passage":
            continue
        if not tunnel and way.tags.get("covered") != "yes":
            if way.id in roads and way.tags.get("layer", "0") == "0" and not way.tags.get("bridge"):
                surface.append(way.id)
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
            print(way.id, tag, highway or way.tags.get("railway"), "surface" if way.id in roads else "absent", hits)
    # Ways are not ordered by feature class. Resolve after reading all
    # building tags and check the exact polylines retained by the game.
    raised = [i for i, b in enumerate(buildings) if b["id"] in elevated]
    upper = sh.STRtree([walls[i] for i in raised])
    surface = set(surface)
    for road in city["roads"]:
        if road["id"] not in surface:
            continue
        line = sh.LineString(road["p"])
        hits = sorted(buildings[raised[j]]["id"] for j in upper.query(line)
                      if line.intersection(walls[raised[j]]).length >= 3)
        if hits:
            counts["under raised building"] += 1
            print(road["id"], "raised", road["type"], "surface", hits)
    print(counts, file=sys.stderr)


if __name__ == "__main__":
    survey(sys.argv[1])
