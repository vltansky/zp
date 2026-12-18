"""Match an optional local source of per-building heights to the prepared map."""

import argparse
from collections import Counter
import gzip
import json
import math
from pathlib import Path
import statistics

from shapely import STRtree, box, transform
from shapely.geometry import Polygon, shape


# Runtime geometry or facade profiles own these heights. Keep the exclusions
# aligned with buildings.ts and the hand-authored modules it calls.
AUTHORED = frozenset({
    2852676, 5674898, 5674899, 47497166, 52501583, 52501585, 60908465,
    87150230, 91234451, 91461846, 92417267, 112599984, 118587477, 118587478,
    118587485, 118587605, 118587612, 118587619, 137939389, 137939396,
    137939398, 137939400, 137939401, 138150858, 138150860, 156580012,
    163559970, 164372305, 164372316, 164372326, 164433977, 164433990,
    176074424, 312042971, 426011451, 532082992, 532082993, 680080215,
    1087072857, 1087072858, *range(426020119, 426020140),
})
MIN_OVERLAP = 0.75
AMBIGUOUS_OVERLAP = 0.25
MIN_CONTROLS = 20
MAX_MEDIAN_ERROR = 3
MAX_P90_ERROR = 8


def features(path):
    if path.suffix == ".geojson":
        collection = json.loads(path.read_text())
        if collection["type"] != "FeatureCollection" or "crs" in collection:
            raise ValueError("Expected a WGS84 GeoJSON FeatureCollection without a crs member")
        yield from collection["features"]
        return
    if path.suffix in {".gz", ".geojsonl", ".ndjson"}:
        opener = gzip.open if path.suffix == ".gz" else open
        with opener(path, "rt", encoding="utf-8") as stream:
            for line in stream:
                if line.strip():
                    yield json.loads(line)
        return
    raise ValueError(f"Unsupported input format: {path}")


def is_number(value):
    return type(value) in (float, int) and math.isfinite(value)


def city_rectangle(bounds):
    x1, z1, x2, z2 = bounds
    return box(
        35.11 + x1 / 74800, 47.85 - z2 / 111180,
        35.11 + x2 / 74800, 47.85 - z1 / 111180,
    )


def metric_footprint(footprint):
    # Both the local importer and the comparative audit must use prepare.py's frame.
    return transform(
        footprint, lambda x, y: ((x - 35.11) * 74800, (47.85 - y) * 111180),
        interleaved=False,
    )


def make_source(paths, field, bounds):
    wgs84 = city_rectangle(bounds)
    geometries, heights = [], []
    stats = Counter()
    for path in paths:
        for feature in features(path):
            geom = feature.get("geometry")
            if not geom or geom["type"] not in {"Polygon", "MultiPolygon"}:
                continue
            footprint = shape(geom)
            if footprint.is_empty or not footprint.intersects(wgs84):
                continue
            stats["source_footprints_in_bounds"] += 1
            height = (feature.get("properties") or {}).get(field)
            if not is_number(height) or not 1.8 <= height <= 150 or not footprint.is_valid:
                continue
            metric = metric_footprint(footprint)
            if metric.area > 0:
                geometries.append(metric)
                heights.append(height)
    stats["source_usable_heights"] = len(heights)
    return geometries, heights, stats


def matched_buildings(city, geometries, heights, excluded):
    tree = STRtree(geometries)
    counts = Counter(building["id"] for building in city["buildings"])
    matches = {}
    for building in city["buildings"]:
        identifier = building["id"]
        if identifier in excluded or identifier <= 0 or counts[identifier] != 1:
            continue
        footprint = Polygon(building["p"])
        if not footprint.is_valid or footprint.area == 0:
            continue
        candidates = []
        for index in tree.query(footprint, predicate="intersects"):
            geom = geometries[index]
            intersection = footprint.intersection(geom).area
            overlap = intersection / (geom.area + footprint.area - intersection)
            if overlap >= AMBIGUOUS_OVERLAP:
                candidates.append((overlap, index))
        if len(candidates) == 1 and candidates[0][0] >= MIN_OVERLAP:
            matches[identifier] = candidates[0][1]

    # One source polygon must never assign its roof height to multiple game buildings.
    assigned = Counter(matches.values())
    return {
        identifier: heights[index]
        for identifier, index in matches.items()
        if assigned[index] == 1
    }


def build_output(city, matches, stats):
    known = []
    level_proxy = []
    proposed = {}
    for building in city["buildings"]:
        identifier = building["id"]
        if identifier not in matches:
            continue
        height = matches[identifier]
        if "height" in building:
            if is_number(building["height"]) and building["height"] > 0:
                known.append(abs(height - building["height"]))
        elif any(key in building for key in ("levels", "minHeight", "minLevel", "minLevels")):
            if is_number(building.get("levels")) and building["levels"] > 0:
                level_proxy.append(abs(height - building["levels"] * 3))
        else:
            proposed[identifier] = round(height, 2)
    median = statistics.median(known) if known else None
    p90 = sorted(known)[math.ceil(len(known) * 0.9) - 1] if known else None
    passed = len(known) >= MIN_CONTROLS and median <= MAX_MEDIAN_ERROR and p90 <= MAX_P90_ERROR
    stats.update({
        "matched_buildings": len(matches),
        "matched_explicit_osm_heights": len(known),
        "median_absolute_error_m": median,
        "p90_absolute_error_m": p90,
        "matched_level_proxies": len(level_proxy),
        "median_level_proxy_error_m": statistics.median(level_proxy) if level_proxy else None,
        "proposed_buildings": len(proposed),
        "quality_passed": passed,
    })
    return proposed if passed else {}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", type=Path, default=Path(__file__).with_name("city.json"))
    parser.add_argument("--source", type=Path, nargs="+", required=True)
    parser.add_argument("--height-field", default="height")
    parser.add_argument("--exclude", type=int, nargs="*", default=[])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    city = json.loads(args.city.read_text())
    geometries, heights, counts = make_source(args.source, args.height_field, city["bounds"])
    matches = matched_buildings(city, geometries, heights, AUTHORED.union(args.exclude))
    stats = dict(counts)
    output = build_output(city, matches, stats)
    print(json.dumps(stats, indent=2))
    # Exclusive creation prevents accidental overwrite of the prepared city or
    # a prior result. A failed quality check leaves no candidate file.
    if not output:
        return 2
    with args.output.open("x", encoding="utf-8") as stream:
        json.dump(output, stream, sort_keys=True, indent=2)
        stream.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
