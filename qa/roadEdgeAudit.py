"""Inventory road-edge candidates before the game's import filters (pyosmium)."""
import json
import sys
from collections import Counter
from pathlib import Path

import osmium

city = json.loads((Path(__file__).resolve().parents[1] / "data/city.json").read_bytes())
left, top, right, bottom = city["bounds"]
garages = {}
ends = {}
doors = set()
signs = {}
blocks = {}


class Roads(osmium.SimpleHandler):
    def node(self, n):
        x = (n.location.lon - 35.11) * 74800
        z = (47.85 - n.location.lat) * 111180
        if not (left <= x <= right and top <= z <= bottom):
            return
        tags = n.tags
        if tags.get("barrier") == "block":
            blocks[n.id] = [round(x, 2), round(z, 2)]
        if tags.get("entrance") or tags.get("door") or tags.get("barrier") in {"gate", "lift_gate"}:
            doors.add(n.id)
        if tags.get("highway") in {"give_way", "stop", "traffic_sign"} or tags.get("traffic_sign"):
            signs[n.id] = tags.get("traffic_sign") or tags["highway"]

    def way(self, w):
        if w.tags.get("building") in {"garage", "garages"}:
            if any(left <= (n.lon - 35.11) * 74800 <= right and
                   top <= (47.85 - n.lat) * 111180 <= bottom for n in w.nodes):
                garages[w.id] = {n.ref for n in w.nodes}
        if w.tags.get("highway") in {"service", "unclassified", "residential", "living_street",
                                     "track", "tertiary", "road", "secondary", "primary"}:
            for n in (w.nodes[0], w.nodes[-1]):
                ends.setdefault(n.ref, set()).add(w.id)


Roads().apply_file(sys.argv[1], locations=True)
hosts = {b["id"] for b in city["buildings"] if b["type"] in {"garage", "garages"}}
connections = {node: [host, sorted(ends.get(node, [])), node in doors]
               for host, ring in garages.items() for node in ring if node in ends or node in doors}
print(json.dumps(dict(blocks=blocks, signs=signs, signCounts=Counter(signs.values()),
                      garages=len(garages), unmatched=sorted(hosts ^ garages.keys()),
                      connections=connections), ensure_ascii=False))
