"""List the city's named streets that lie wholly outside the playable map.

Usage: python data/outside_streets.py data/city.json data/addresses.json data/outsideStreets.json [region.osm.pbf]

Reads a local PBF or queries Overpass for named highways inside the Запорізька міська громада
boundary (relation 12152861). A name is kept when none of its ways reaches
the movement rectangle (city.json bounds) and neither the address index nor
a road in city.json carries that name, so
the search can say the street exists but lies beyond the map. Each row is
[name, metres, direction, alternates]: the gap from the map edge to the
nearest point of the street, rounded up to 10 m, and the compass side.
"""

import json
import math
import sys
import urllib.parse
import urllib.request

EAST, SOUTH = 74800, 111180
# Filled from city.json so the list follows every map extension.
BOUNDS = [0, 0, 0, 0]
ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
             "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
QUERY = "[out:json][timeout:180];area(3612152861)->.c;way(area.c)[highway][name];out tags geom;"
NAMES = ("name:uk", "name:ru", "old_name", "old_name:uk", "old_name:ru", "alt_name")


def xy(lon, lat):
    return (lon - 35.11) * EAST, (47.85 - lat) * SOUTH


def gap(x, z):
    dx = max(BOUNDS[0] - x, 0, x - BOUNDS[2])
    dz = max(BOUNDS[1] - z, 0, z - BOUNDS[3])
    return (dx * dx + dz * dz) ** .5


SIDES = ["північ", "північний схід", "схід", "південний схід", "південь", "південний захід", "захід", "північний захід"]


def side(x, z):
    dx = x - min(max(x, BOUNDS[0]), BOUNDS[2])
    dz = z - min(max(z, BOUNDS[1]), BOUNDS[3])
    # Z grows to the south; 0 degrees is north, clockwise.
    return SIDES[round(math.degrees(math.atan2(dx, -dz)) / 45) % 8]


def fetch():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for url in ENDPOINTS:
        try:
            request = urllib.request.Request(url, body, {"User-Agent": "zp-data/1.0"})
            with urllib.request.urlopen(request, timeout=240) as r:
                return json.load(r)["elements"]
        except Exception as error:  # noqa: BLE001  the next mirror may answer
            print(url, error, file=sys.stderr)
    sys.exit("No Overpass endpoint answered; retry later.")


def local_ways(pbf):
    """Use the same city community as the Overpass query, from a regional snapshot."""
    import osmium
    import shapely as sh

    boundary = None
    factory = osmium.geom.WKBFactory()
    for obj in osmium.FileProcessor(pbf).with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)):
        if not obj.from_way() and obj.orig_id() == 12152861:
            boundary = sh.from_wkb(factory.create_multipolygon(obj))
            break
    assert boundary is not None and boundary.is_valid
    sh.prepare(boundary)
    ways = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter("highway"))
    for way in ways:
        if not way.is_way() or not way.tags.get("name"):
            continue
        points = [(p.lon, p.lat) for p in way.nodes if p.location.valid()]
        if len(points) >= 2 and boundary.intersects(sh.LineString(points)):
            yield {"tags": dict(way.tags), "geometry": [{"lon": x, "lat": y} for x, y in points]}


def main(city, addresses, output, pbf=None):
    city = json.load(open(city, encoding="utf-8"))
    BOUNDS[:] = city["bounds"]
    known = {r["name"] for r in city["roads"] if r.get("name")}
    for name, _x, _z, alts in json.load(open(addresses, encoding="utf-8"))["streets"]:
        known.update([name, *alts])
    best, alternates, reached = {}, {}, set()
    for way in (local_ways(pbf) if pbf else fetch()):
        name = way["tags"]["name"]
        points = [xy(p["lon"], p["lat"]) for p in way.get("geometry") or []]
        if not points:
            continue
        near = min(points, key=lambda p: gap(*p))
        if gap(*near) == 0:
            reached.add(name)
        if name not in best or gap(*near) < gap(*best[name]):
            best[name] = near
        for key in NAMES:
            for value in (way["tags"].get(key) or "").split(";"):
                if value.strip() and value.strip() != name:
                    alternates.setdefault(name, set()).add(value.strip())
    rows = [[name, math.ceil(gap(x, z) / 10) * 10, side(x, z), sorted(alternates.get(name, ()))]
            for name, (x, z) in sorted(best.items())
            if name not in reached and name not in known]
    with open(output, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(len(rows), "streets outside the map")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[-1].endswith(".pbf"):
        # Rebuild a staged district extension beside its candidate city.json.
        from pathlib import Path
        main(Path(sys.argv[1]).with_name("city.json"), *sys.argv[1:])
    else:
        main(*sys.argv[1:5])
