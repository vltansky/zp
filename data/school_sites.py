"""Match named school grounds to principal mapped buildings, not nearby addresses."""
from pathlib import Path
import json
import re
import sys

import osmium
from shapely import Point, Polygon, STRtree, box, total_bounds

buildings = json.loads(Path(__file__).with_name("city.json").read_text())["buildings"]
shapes = [Polygon(b["p"]) for b in buildings]
index = STRtree(shapes)
extent = box(*total_bounds(shapes))
by_way = {b["id"]: i for i, b in enumerate(buildings)}


def school_number(name):
    # A school name may omit the number sign or even the space. House
    # numbers and standalone numeric pins are not school identifiers.
    return re.search(r"(?:№|^школа)\s*(\d+)\b(?!-)", name, re.IGNORECASE)


def main_block(i):
    return buildings[i]["type"] in ("school", "yes") and shapes[i].area > 420


class Campuses(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.seen = set()

    def emit(self, i, source, number, name):
        # A school can have a pin, a building and a site. Keep the first
        # match for each number but expose conflicts for manual review.
        b = buildings[i]
        match = (b["id"], number)
        if match not in self.seen:
            self.seen.add(match)
            print(b["id"], source, number, b["type"], round(shapes[i].area), name)

    def node(self, node):
        if node.tags.get("amenity") != "school" or not node.location.valid():
            return
        name = node.tags.get("name", "")
        number = school_number(name)
        if not number:
            return
        pin = Point((node.location.lon - 35.11)*74800, (47.85 - node.location.lat)*111180)
        if not extent.covers(pin):
            return
        hits = [i for i in index.query(pin) if main_block(i) and shapes[i].covers(pin)]
        if len(hits) == 1:
            i = hits[0]
            self.emit(i, "node/"+str(node.id), number.group(1), name)
        else:
            print("Review pin", node.id, name, file=sys.stderr)


    def way(self, way):
        if way.tags.get("amenity") != "school" or not way.is_closed():
            return
        name = way.tags.get("name", "")
        number = school_number(name)
        if not number or not all(n.location.valid() for n in way.nodes):
            return
        # A tagged building may have a simplified outline in city.json.
        # Its own way ID is stronger evidence than a polygon overlap test.
        direct = by_way.get(way.id)
        if direct is not None and main_block(direct):
            self.emit(direct, way.id, number.group(1), name)
            return
        site = Polygon([((n.lon - 35.11)*74800, (47.85 - n.lat)*111180) for n in way.nodes])
        # Avoid school gyms and sheds. Require a large, unambiguous main
        # footprint, including the generic building=yes cases such as 71.
        candidates = sorted((shapes[i].area, int(i)) for i in index.query(site)
                            if main_block(i) and site.covers(shapes[i].centroid))
        if not candidates or len(candidates)>1 and candidates[-2][0] > .7*candidates[-1][0]:
            return
        area, i = candidates[-1]
        if site.intersection(shapes[i]).area < .95*area:
            return
        self.emit(i, way.id, number.group(1), name)


Campuses().apply_file(sys.argv[1], locations=True,
                      filters=[osmium.filter.TagFilter(("amenity", "school"))])
