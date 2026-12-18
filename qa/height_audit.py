"""Compare local source slices to OSM. Never emit height overrides or game data."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re

from shapely import GeometryType, from_wkb, get_type_id, intersects, is_valid

from data.enrich_heights import (
    AUTHORED, build_output, city_rectangle, is_number, matched_buildings, metric_footprint,
)

# Mirrors are already in WGS84. Reject larger maps instead of silently missing a tile.
TILES = {
    "gba": ("globalbuildingatlas-lod1/e035_n50_e040_n45.parquet", (35, 45, 40, 50)),
    "obm": ("openbuildingmap/building.120330.parquet", (33.75, 45.089035564831015, 39.375, 48.92249926375824)),
}
BUCKET = "us-west-2.opendata.source.coop/tge-labs/"


def tile_for(dataset, bounds):
    tile, (west, south, east, north) = TILES[dataset]
    x1, y1, x2, y2 = bounds
    if not west <= x1 < x2 <= east or not south <= y1 < y2 <= north:
        raise ValueError(f"Check adjacent tiles for {dataset} before auditing these bounds")
    return tile


def parse_gem(value):
    """Recognise only the unambiguous OBM codes in this release."""
    if value:
        if match := re.fullmatch(r"HBET:([1-9][0-9]*)-([1-9][0-9]*)", value):
            low, high = map(int, match.groups())
            if low <= high:
                return None, None, (low, high)
        if match := re.fullmatch(r"(?:H:([1-9][0-9]*)\+)?HHT:([0-9]+(?:\.[0-9]+)?)", value):
            return valid_metres(float(match[2])), int(match[1]) if match[1] else None, None
        if match := re.fullmatch(r"H:([1-9][0-9]*)", value):
            return None, int(match[1]), None
    return None, None, None


def valid_metres(height):
    return height if is_number(height) and 1.8 <= height <= 150 else None


def audit(dataset, city, rows):
    boundary = city_rectangle(city["bounds"])
    polygons = from_wkb([row["geometry"] for row in rows])
    kinds = get_type_id(polygons)
    allowed = (kinds == GeometryType.POLYGON) | (kinds == GeometryType.MULTIPOLYGON)
    mask = allowed & is_valid(polygons) & intersects(polygons, boundary)
    geometries = metric_footprint(polygons[mask])
    sources = Counter()
    readings = []
    for index in mask.nonzero()[0]:
        row = rows[index]
        sources[row["source"]] += 1
        value = row["height"]
        readings.append(parse_gem(value) if dataset == "obm" else (valid_metres(value), None, None))

    # Include missing/estimated heights when checking 1:1 geometry. Dropping them
    # first can turn a split building into a false match for the remaining part.
    matches = matched_buildings(city, geometries, readings, AUTHORED)
    metres = {key: height for key, (height, _, _) in matches.items() if height is not None}
    report = {"in_bounds": len(readings), "footprint_sources": sources, "geometry_matches": len(matches)}
    build_output(city, metres, report)
    if dataset == "obm":
        levels = {b["id"]: b.get("levels") for b in city["buildings"]}
        exact = {k: n for k, (_, n, _) in matches.items() if n is not None}
        controls = {k: n for k, n in exact.items() if levels[k] is not None}
        ranges = {k: span for k, (_, _, span) in matches.items() if span is not None}
        bounded = {k: span for k, span in ranges.items() if levels[k] is not None}
        report.update(
            exact_level_controls=len(controls),
            same_levels=sum(levels[k] == n for k, n in controls.items()),
            new_exact_levels=len(exact) - len(controls),
            review_level_ids=sorted(k for k, n in exact.items() if levels[k] != n),
            range_controls=len(bounded),
            inside_range=sum(lo <= levels[k] <= hi for k, (lo, hi) in bounded.items()),
            ranges_without_osm_levels=len(ranges) - len(bounded),
        )
    return report


def fetch(tile, bounds, target):
    # Optional dependencies and network access belong only to this explicit QA step.
    from pyarrow import compute as pc, parquet as pq
    from pyarrow.fs import S3FileSystem

    x1, y1, x2, y2 = bounds
    area = (
        (pc.field("bbox", "xmin") <= x2) & (pc.field("bbox", "ymin") <= y2)
        & (pc.field("bbox", "xmax") >= x1) & (pc.field("bbox", "ymax") >= y1)
    )
    table = pq.read_table(
        BUCKET + tile, columns=["geometry", "source", "height"], filters=area,
        filesystem=S3FileSystem(region="us-west-2", anonymous=True, connect_timeout=20),
    )
    with target.open("xb") as stream:
        pq.write_table(table.replace_schema_metadata({b"extent": json.dumps(bounds), b"tile": tile}), stream)


def main():
    from pyarrow import parquet as pq

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Local scratch directory outside the repository")
    parser.add_argument("--fetch", action="store_true", help="Read the city slices from Source Cooperative")
    args = parser.parse_args()
    raw = Path("data/city.json").read_bytes()
    city = json.loads(raw)
    bounds = city_rectangle(city["bounds"]).bounds
    report = {"city_sha256": sha256(raw).hexdigest(), "bounds": bounds}
    if args.fetch:
        args.directory.mkdir(parents=True, exist_ok=True)
    for dataset in TILES:
        tile = tile_for(dataset, bounds)
        path = args.directory / (dataset + ".parquet")
        if args.fetch and not path.exists():
            fetch(tile, bounds, path)
        table = pq.read_table(path)
        metadata = table.schema.metadata or {}
        if metadata.get(b"tile") != tile.encode() or metadata.get(b"extent") != json.dumps(bounds).encode():
            raise ValueError(f"Wrong tile or bounds in {path}. Use --fetch with a fresh directory")
        report[dataset] = {
            "tile": tile, "slice_sha256": sha256(path.read_bytes()).hexdigest(),
            **audit(dataset, city, table.to_pylist()),
        }
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
