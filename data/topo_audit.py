"""Rank image cells for manual comparison of a georeferenced local M2000 raster and the game map."""

import argparse
import json
from math import asinh, isfinite, radians, tan
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

WALKWAYS = {"footway", "path", "pedestrian", "steps"}
PAVED_FILL = np.array([255, 236, 236])
WEB_RADIUS = 6378137


def mercator(lon, lat):
    return WEB_RADIUS * radians(lon), WEB_RADIUS * asinh(tan(radians(lat)))


class RasterFrame:
    def __init__(self, bbox, width, height, *, mercator_extent=False):
        west, south, east, north = bbox
        if not all(isfinite(v) for v in bbox) or not (west < east and south < north):
            raise ValueError("provide finite bounds in west,south,east,north order")
        if not mercator_extent:
            if not (-180 <= west < east <= 180 and -85.05 <= south < north <= 85.05):
                raise ValueError("longitude and latitude outside EPSG:3857 limits")
            west, south = mercator(west, south)
            east, north = mercator(east, north)
        self.west, self.north = west, north
        self.x_scale = width / (east - west)
        self.y_scale = height / (north - south)

    def pixel(self, point):
        x, z = point
        east, north = mercator(35.11 + x / 74800, 47.85 - z / 111180)
        return (east - self.west) * self.x_scale, (self.north - north) * self.y_scale


def map_masks(size, frame, city):
    roads = Image.new("1", size)
    walkways = Image.new("1", size)
    footprints = Image.new("1", size)
    spaces = ImageDraw.Draw(footprints)
    routes = ImageDraw.Draw(roads)
    walking = ImageDraw.Draw(walkways)
    local_scale = min(np.subtract(frame.pixel((1, 1)), frame.pixel((0, 0))))
    for road in city.get("roads", []):
        if len(road["p"]) < 2:
            continue
        shape = [frame.pixel(point) for point in road["p"]]
        routes.line(shape, fill=1, width=max(1, round(local_scale * (road["w"] + 3))))
        if road["type"] in WALKWAYS:
            walking.line(shape, fill=1)
    for building in city.get("buildings", []):
        if len(building["p"]) >= 3:
            spaces.polygon([frame.pixel(point) for point in building["p"]], fill=1)
    return tuple(np.asarray(mask) for mask in (roads, walkways, footprints)), local_scale


def review(image, frame, city, cell_size):
    (roads, walkways, footprints), scale = map_masks(image.size, frame, city)
    # The fill is specific to this M2000 style. Text, symbols, and other map styles need visual checks.
    pixels = np.asarray(image.convert("RGB"), dtype=np.int16)
    paved = np.max(abs(pixels - PAVED_FILL), axis=2) <= 4
    paved = nd.binary_closing(paved, iterations=max(1, round(scale * 0.2)))
    broad = nd.distance_transform_edt(paved) > max(2, scale * 3)
    thin = paved & ~nd.maximum_filter(broad, size=max(3, round(scale * 8) | 1))
    # Pad existing roads and buildings to reduce false positives from differing centerlines.
    blocked = nd.maximum_filter(roads | footprints, size=max(3, round(scale * 2) | 1))
    extra = thin & ~blocked
    gap = walkways & ~nd.maximum_filter(paved, size=max(3, round(scale * 4) | 1))
    for mask in (extra, gap):
        mask[[0, -1], :] = False
        mask[:, [0, -1]] = False
    overlay = image.convert("RGB")
    overlay.paste((34, 180, 235), mask=Image.fromarray(walkways))
    overlay.paste((230, 60, 38), mask=Image.fromarray(extra))
    overlay.paste((89, 35, 205), mask=Image.fromarray(gap))
    ranked = []
    for row in range(0, image.height, cell_size):
        for column in range(0, image.width, cell_size):
            region = np.s_[row:row + cell_size, column:column + cell_size]
            extra_pixels = int(np.count_nonzero(extra[region]))
            gap_pixels = int(np.count_nonzero(gap[region]))
            score = extra_pixels + 3 * gap_pixels
            if score:
                ranked.append(dict(row=row, column=column, score=score,
                                   extra_pixels=extra_pixels, gap_pixels=gap_pixels))
    ranked.sort(key=lambda tile: (-tile["score"], tile["row"], tile["column"]))
    return overlay, ranked


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raster", type=Path)
    parser.add_argument("--city", type=Path, default=Path("data/city.json"))
    reference = parser.add_mutually_exclusive_group(required=True)
    reference.add_argument("--bbox", type=float, nargs=4, metavar=("WEST", "SOUTH", "EAST", "NORTH"))
    reference.add_argument("--extent-json", type=Path, help="ArcGIS export JSON with EPSG:3857 extent")
    parser.add_argument("--cell", type=int, default=128, help="square review cell in pixels")
    parser.add_argument("--overlay", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    if not 16 <= args.cell <= 512:
        parser.error("--cell must be between 16 and 512 pixels")
    paths = [args.raster, args.city, args.overlay, args.report]
    if args.extent_json:
        paths.append(args.extent_json)
    if len({path.resolve() for path in paths}) != len(paths):
        parser.error("inputs and outputs must use separate paths")
    image = Image.open(args.raster)
    if image.width * image.height > 8_000_000:
        parser.error("review a raster of up to 8 million pixels")
    if args.extent_json:
        exported = json.loads(args.extent_json.read_text())
        extent = exported["extent"]
        sr = extent.get("spatialReference", {})
        if sr.get("latestWkid", sr.get("wkid")) not in {3857, 102100}:
            parser.error("the ArcGIS export extent must use EPSG:3857")
        if (exported.get("width"), exported.get("height")) != image.size:
            parser.error("ArcGIS export dimensions must match the raster")
        bounds = [extent[key] for key in ("xmin", "ymin", "xmax", "ymax")]
    else:
        bounds = args.bbox
    frame = RasterFrame(bounds, *image.size, mercator_extent=bool(args.extent_json))
    overlay, cells = review(image, frame, json.loads(args.city.read_text()), args.cell)
    overlay.save(args.overlay)
    result = dict(georeferencing="export_extent" if args.extent_json else "supplied_bbox",
                  bounds=bounds, cell_size=args.cell, cells=cells)
    args.report.write_text(json.dumps(result, indent=2) + "\n")
    print(f"{len(cells)} cells for manual review")


if __name__ == "__main__":
    main()
