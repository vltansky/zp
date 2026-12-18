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

    def coordinates(self, loc):
        if not loc.valid():
            return
        x, z = round((loc.lon - 35.11) * 74800), round((47.85 - loc.lat) * 111180)
        left, top, right, bottom = self.bounds
        if not (left <= x <= right and top <= z <= bottom):
            return
        return x, z

    def record(self, obj, kind, loc, *, ref=None):
        point = self.coordinates(loc)
        if point is None:
            return
        x, z = point
        tags = obj.tags
        name = tags.get("name", "")
        if not name:
            return
        if tags.get("amenity") in ("cafe", "restaurant") and tags.get("outdoor_seating") == "yes":
            if kind == "node" and obj.id in self.nodes:
                self.outdoor.append((obj.id, name))
        # Named installations and memorials mapped as areas can be absent
        # from both the POI nodes and the name-based list of parks.
        if tags.get("access") in ("private", "no"):
            return
        park = tags.get("leisure") in ("park", "garden") or tags.get("landuse") == "recreation_ground"
        landmark = kind in ("way", "relation") and (
            tags.get("historic") in ("memorial", "monument")
            or tags.get("tourism") == "artwork"
        )
        if not park and not landmark and tags.get("place") != "square" and not re.search(
            r"\b(алея|аллея|сквер|бульвар|площа|майдан|площадь)\b", name, re.I
        ):
            return
        if tags.get("addr:housenumber") or tags.get("highway") == "bus_stop" or tags.get("public_transport") or tags.get("shop"):
            return
        # Pick one anchor per name. A way's first node is a locator, never
        # an assumed centre or a measured boundary of the whole square.
        self.sites.setdefault(name, (kind, obj.id if ref is None else ref, x, z))

    def node(self, obj):
        if "name" in obj.tags:
            self.record(obj, "node", obj.location)

    def way(self, obj):
        if "name" in obj.tags and obj.nodes:
            for node in obj.nodes:
                if self.coordinates(node.location) is not None:
                    self.record(obj, "way", node.location)
                    break

    def area(self, obj):
        # Osmium encodes the origin in the area ID. Keep the actual relation
        # link and skip inner rings, which may enclose a different property.
        if obj.from_way() or not obj.tags.get("name"):
            return
        for ring in obj.outer_rings():
            for node in ring:
                if self.coordinates(node.location) is not None:
                    self.record(obj, "relation", node.location, ref=obj.orig_id())
                    return


if __name__ == "__main__":
    inventory = Survey(json.loads(Path(__file__).with_name("city.json").read_text()))
    inventory.apply_file(sys.argv[1], locations=True)
    print("# Площади, парки, сады, аллеи, скверы и бульвары\n")
    print("© OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). "
          "Срез игры, осмотр 18.12.2026. Для поиска взят узел или первая точка линии либо внешнего кольца внутри карты, "
          "без остановок и без гарантии полноты. Это список для проверки, а не отчёт о готовности.\n")
    for name, (kind, ref, x, z) in sorted(inventory.sites.items()):
        print(f"- [{name}](https://www.openstreetmap.org/{kind}/{ref}) · {x}, {z}")
    print("\n## Кафе и рестораны с outdoor_seating=yes в данных игры\n")
    for ref, name in sorted(inventory.outdoor):
        print(f"- [{name}](https://www.openstreetmap.org/node/{ref})")
