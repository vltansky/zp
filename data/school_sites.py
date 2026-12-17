"""Match named school grounds to principal mapped buildings, not nearby addresses."""
from pathlib import Path
import json
import re
import sys

import osmium
from shapely import Polygon, STRtree

buildings = json.loads(Path(__file__).with_name("city.json").read_text())["buildings"]
shapes = [Polygon(b["p"]) for b in buildings]
index = STRtree(shapes)


class Campuses(osmium.SimpleHandler):
    def way(self, way):
        if way.tags.get("amenity") != "school" or not way.is_closed():
            return
        name = way.tags.get("name", "")
        number = re.search(r"№\s*(\d+)", name)
        if not number or not all(n.location.valid() for n in way.nodes):
            return
        site = Polygon([((n.lon - 35.11)*74800, (47.85 - n.lat)*111180) for n in way.nodes])
        # Avoid school gyms and sheds. Require a large, unambiguous main
        # footprint, including the generic building=yes cases such as 71.
        candidates = sorted((shapes[i].area, int(i)) for i in index.query(site)
                            if buildings[i]["type"] in ("school", "yes")
                            and shapes[i].area > 420 and site.covers(shapes[i].centroid))
        if not candidates or len(candidates)>1 and candidates[-2][0] > .7*candidates[-1][0]:
            return
        area, i = candidates[-1]
        if site.intersection(shapes[i]).area < .95*area:
            return
        print(buildings[i]["id"], way.id, number.group(1), buildings[i]["type"], round(area), name)


Campuses().apply_file(sys.argv[1], locations=True)
