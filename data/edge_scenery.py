"""Extract visible streets and intact building footprints beyond the playable map."""
from base64 import b64encode
from collections import defaultdict
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import osmium
import shapely as sh

import prepare
from tree_survey import open_tiles, pack, sample


def extract(source, *, city=None):
    core = sh.box(*prepare.BOUNDS)
    rim = core.buffer(190, join_style="mitre").difference(core)
    sh.prepare(rim)
    roads, buildings, outlines = [], [], []
    if city is None:
        city = json.loads(Path(__file__).with_name("city.json").read_text())
    left, top, right, bottom = city["bounds"]
    clipped = {}
    for b in city["buildings"]:
        if any(x in (left, right) or z in (top, bottom) for x, z in b["p"]):
            clipped.setdefault(b["id"], []).append(b["p"])
    stream = osmium.FileProcessor(source).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    for way in stream:
        tags = way.tags
        kind = tags.get("highway", "")
        building = tags.get("building")
        if not building and kind not in prepare.WIDTH and not kind.endswith("_link"):
            continue
        if len(way.nodes) < 2 or not way.nodes[0].location.valid():
            continue
        x, z = prepare.xy(way.nodes[0])
        if not (-7600 < x < 10200 and -6500 < z < 10300):
            continue
        coords = [prepare.xy(n) for n in way.nodes if n.location.valid()]
        if building:
            if building in ("no", "roof", "construction", "ruins", "greenhouse") or len(coords) < 4 or coords[0] != coords[-1]:
                continue
            poly = sh.Polygon(coords)
            # Restore a cut outline only when the newer extract reproduces
            # the exact in-bounds footprint, independent of winding and start.
            if way.id in clipped:
                rings = clipped[way.id]
                if len(rings) == 1 and poly.is_valid and core.buffer(190).covers(poly):
                    parts = list(prepare.clipped(poly, .075))
                    if len(parts) == 1 and sh.Polygon(prepare.points(parts[0].exterior)).equals(sh.Polygon(rings[0])):
                        outlines.append([way.id, prepare.points(sh.orient_polygons(poly.simplify(.075)).exterior)])
                continue
            if not rim.covers(poly) or not poly.is_valid or poly.area < 8:
                continue
            shape = sh.orient_polygons(poly.simplify(.075))
            attrs = prepare.optional(levels=prepare.numeric(tags.get("building:levels")),
                                     height=prepare.numeric(tags.get("height")), roof=tags.get("roof:shape"))
            buildings.append(dict(id=way.id, p=prepare.points(shape.exterior), type=building, **attrs))
        elif (len(coords) > 1 and tags.get("area") != "yes" and tags.get("tunnel") != "yes"
              and tags.get("bridge", "no") == "no"):
            prepare.add_road(roads, way, tags, kind, coords, region=rim)
    return dict(bounds=prepare.BOUNDS, roads=roads, buildings=buildings, outlines=outlines)



def foliage(data, folder):
    west, north, east, south = data["bounds"]
    # Keep the map's existing crown pages intact. The 5 m seam protects
    # in-bounds stems, and the outer 30 m allow for the end of road surveys.
    strips = [(west - 160, north, west - 5, south), (east + 5, north, east + 160, south),
              (west - 160, north - 160, east + 160, north - 5),
              (west - 160, south + 5, east + 160, south + 160)]
    obstacles = [sh.LineString(r["p"]).buffer(r["w"] / 2 + 2.8) for r in data["roads"]]
    obstacles.extend(sh.Polygon(b["p"]).buffer(3) for b in data["buildings"])
    obstacles.extend(sh.Polygon(p).buffer(3) for _, p in data["outlines"])
    index = sh.STRtree(obstacles)
    cells = defaultdict(bytearray)
    with ExitStack() as stack:
        tiles = open_tiles(stack, folder)
        for bounds in strips:
            for point in sample(tiles, bounds):
                x, z, h, _ = point
                if h < 6 or index.query(sh.Point(x, z), predicate="intersects").size:
                    continue
                i, j, record = pack(*point)
                cells[i, j].extend(record)
    return [[i, j, b64encode(rows).decode()] for (i, j), rows in sorted(cells.items())]


if __name__ == "__main__":
    data = extract(sys.argv[1])
    data["crowns"] = foliage(data, Path(sys.argv[3]))
    print(len(data["roads"]), len(data["buildings"]))
    Path(sys.argv[2]).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
