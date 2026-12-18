"""List named civic spaces and outdoor businesses in the game's OSM extract."""
import json
from pathlib import Path
import re
import sys

import osmium


class Survey(osmium.SimpleHandler):
    def __init__(self, city):
        super().__init__()
        self.bounds = city["bounds"]
        self.nodes = {a.get("node") for a in city["items"]}
        self.sites = {}
        self.outdoor = []

    def record(self, obj, kind, loc):
        if not loc.valid():
            return
        x, z = round((loc.lon - 35.11) * 74800), round((47.85 - loc.lat) * 111180)
        left, top, right, bottom = self.bounds
        if not (left <= x <= right and top <= z <= bottom):
            return
        tags = obj.tags
        name = tags.get("name", "")
        if not name:
            return
        if tags.get("amenity") in ("cafe", "restaurant") and tags.get("outdoor_seating") == "yes":
            if kind == "node" and obj.id in self.nodes:
                self.outdoor.append((obj.id, name))
        # Named installations and memorials mapped as areas can be absent
        # from both the POI nodes and the name-based list of parks.
        landmark = kind == "way" and (
            tags.get("historic") in ("memorial", "monument")
            or tags.get("tourism") == "artwork"
        )
        if not landmark and tags.get("place") != "square" and not re.search(
            r"\b(алея|аллея|сквер|бульвар|площа|майдан|площадь)\b", name, re.I
        ):
            return
        if tags.get("addr:housenumber") or tags.get("highway") == "bus_stop" or tags.get("public_transport") or tags.get("shop"):
            return
        # Pick one anchor per name. A way's first node is a locator, never
        # an assumed centre or a measured boundary of the whole square.
        self.sites.setdefault(name, (kind, obj.id, x, z))

    def node(self, obj):
        if "name" in obj.tags:
            self.record(obj, "node", obj.location)

    def way(self, obj):
        if "name" in obj.tags and obj.nodes:
            self.record(obj, "way", obj.nodes[0].location)


if __name__ == "__main__":
    inventory = Survey(json.loads(Path(__file__).with_name("city.json").read_text()))
    inventory.apply_file(sys.argv[1], locations=True)
    print("# Площади, аллеи, скверы и бульвары\n")
    print("© OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). "
          "Срез игры, осмотр 17.12.2026. Узел или начало линии для поиска, "
          "без остановок и без гарантии полноты. Это список для проверки, а не отчёт о готовности.\n")
    for name, (kind, ref, x, z) in sorted(inventory.sites.items()):
        print(f"- [{name}](https://www.openstreetmap.org/{kind}/{ref}) · {x}, {z}")
    print("\n## Кафе и рестораны с outdoor_seating=yes в данных игры\n")
    for ref, name in sorted(inventory.outdoor):
        print(f"- [{name}](https://www.openstreetmap.org/node/{ref})")
