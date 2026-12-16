"""Import ground-level paving missed by the primary OSM area classification."""
import json
import sys
from pathlib import Path

import osmium as osm
import shapely as sh

from prepare import REGION, area_type, clipped, optional, points, xy


def kind(t):
    # Never turn buildings, underpasses or the original city's plazas into
    # duplicate ground surfaces. An open platform line has no measured width.
    if (area_type(t) or t.get("building") or t.get("layer", "0") != "0"
            or any(t.get(k, "no") != "no" for k in ("bridge", "tunnel"))
            or t.get("surface") not in (None, "asphalt", "concrete", "concrete:plates", "paved", "paving_stones")):
        return None
    if t.get("public_transport") == "platform" and t.get("railway") == "platform":
        return "platform"
    if t.get("area:highway") in ("footway", "pedestrian") or (t.get("area") == "yes" and t.get("highway") == "footway"):
        return "footway"
    if t.get("highway") == "service" and t.get("area") == "yes" and t.get("surface") == "paving_stones":
        return "forecourt"


def inventory(path):
    # Only assembled OSM areas have an interior. Preserve holes and clip to
    # the same city boundary as prepare.py before dropping coordinate precision.
    for area in osm.FileProcessor(path).with_areas().with_filter(osm.filter.EntityFilter(osm.osm.AREA)):
        use = kind(area.tags)
        if not use:
            continue
        for outer in area.outer_rings():
            if len(outer) < 4 or not outer[0].location.valid():
                continue
            poly = sh.Polygon([xy(n) for n in outer], [[xy(n) for n in ring] for ring in area.inner_rings(outer)])
            if not REGION.intersects(poly):
                continue
            for part in clipped(poly, .05):
                holes = [points(h) for h in part.interiors]
                yield dict(type="pedestrian", id=area.orig_id(), use=use, p=points(part.exterior),
                           **optional(surface=area.tags.get("surface"), holes=holes, relation=not area.from_way()))


if __name__ == "__main__":
    records = sorted(inventory(sys.argv[1]), key=lambda a: (a["id"], a["p"]))
    if not records:
        raise ValueError("No paved areas in this extract")
    target = Path(__file__).with_suffix(".json")
    target.write_text(json.dumps(records, separators=(",", ":")) + "\n")
    print(f"{len(records)} paved areas written to {target}")
