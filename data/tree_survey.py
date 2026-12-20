"""Build half-metre crown estimates from the two native CHMv2 tiles. See docs/trees.md."""

import argparse
from base64 import b64encode
from collections import Counter, defaultdict
from contextlib import ExitStack
from hashlib import sha256
import json
from math import floor
from pathlib import Path

import numpy as np
import osmium
import rasterio
from rasterio.windows import Window
from rasterio.warp import transform
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from tree_rows import supplement

ROOT = Path(__file__).resolve().parent
TILES = {
    "1203300211": "d50d0ddf726edc1956647c0224586d28ff7e13413b8984fb0d77c5384f5790c9",
    "1203300300": "4ae3b021fd76b8d28995ce2f2f810b70d1faa42ca43102accec2ba47f1517e87",
}


def identify(tags):
    return (
        tags.get("species") or tags.get("genus") or tags.get("leaf_type") or "unknown"
    )


def inventory(source, bounds):
    west, north, east, south = bounds
    result = []
    for node in osmium.FileProcessor(str(source), osmium.osm.NODE):
        if node.tags.get("natural") != "tree":
            continue
        x, z = (node.lon - 35.11) * 74800, (47.85 - node.lat) * 111180
        if west <= x <= east and north <= z <= south:
            result.append([round(x, 2), round(z, 2), identify(node.tags), node.id])
    return result


def crown_diameter(patch, h):
    # Equivalent circular diameter at ~0.8 ground metres/pixel. Cap
    # merged crowns so one peak cannot occupy an entire row of trees.
    area = np.count_nonzero(patch >= max(4, h * 0.52)) * 0.8**2
    diameter = min(10, round(h * 0.85), round(2 * np.sqrt(area / np.pi)))
    return max(3, diameter)


def peaks(data):
    # A roof edge or single bright pixel should not create a tree. Smooth the
    # height field, then break plateaus deterministically at their centre.
    height = nd.gaussian_filter(data.astype("float32"), 1.55, truncate=3)
    mask = (height >= 5.5) & (height == nd.maximum_filter(height, size=15))
    labels, _ = nd.label(mask, structure=np.ones((3, 3)))
    rows = []
    for y, x in nd.find_objects(labels):
        i, j = (y.start + y.stop - 1) // 2, (x.start + x.stop - 1) // 2
        if min(i, j, data.shape[0] - 1 - i, data.shape[1] - 1 - j) < 7:
            continue
        patch = data[i - 6 : i + 7, j - 6 : j + 7]
        h = int(patch[4:9, 4:9].max())
        if h < 6 or np.count_nonzero(patch[4:9, 4:9] >= 5) < 15:
            continue
        rows.append((i, j, min(h, 31), crown_diameter(patch, h)))
    return rows


def pack(x, z, h, diameter):
    i, j = floor(x / 128), floor(z / 128)
    return (
        i,
        j,
        bytes([floor(x * 2) % 256, floor(z * 2) % 256, h | ((diameter - 3) << 5)]),
    )


def sample(tiles, bounds, detector=peaks):
    west, north, east, south = bounds
    ds = tiles[0]
    xs, ys = transform(
        "EPSG:4326",
        ds.crs,
        [35.11 + west / 74800, 35.11 + east / 74800],
        [47.85 - north / 111180, 47.85 - south / 111180],
    )
    top, left = ds.index(xs[0], ys[0])
    bottom, right = ds.index(xs[1], ys[1])
    assert tiles[1].bounds.left == ds.bounds.right and ds.crs == tiles[1].crs
    assert 16 < top < bottom < ds.height - 16 and 16 < left < right < ds.width * 2 - 16
    # Neighbouring strips and quadkeys share a halo. Only the centre owns
    # a peak, so no roadside row doubles up on a file or processing seam.
    stride, pad = 640, 18
    for row in range(top, bottom + 1, stride):
        height = min(stride, bottom + 1 - row)
        slices = []
        for n, tile in enumerate(tiles):
            col = max(0, left - pad - n * ds.width)
            end = min(tile.width, right + 1 + pad - n * ds.width)
            if end > col:
                slices.append(
                    tile.read(
                        1, window=Window(col, row - pad, end - col, height + 2 * pad)
                    )
                )
        found = [
            (i + row - pad, j + left - pad, h, d)
            for i, j, h, d in detector(np.hstack(slices))
            if pad <= i < height + pad
        ]
        if not found:
            continue
        r, c, heights, diameters = zip(*found)
        mx, my = ds.transform * (np.asarray(c) + 0.5, np.asarray(r) + 0.5)
        lon, lat = transform(ds.crs, "EPSG:4326", mx, my)
        for a, b, h, d in zip(lon, lat, heights, diameters):
            x, z = (a - 35.11) * 74800, (47.85 - b) * 111180
            if west <= x < east and north <= z < south:
                yield x, z, h, d


def open_tiles(stack, folder):
    tiles = []
    for name, digest in TILES.items():
        file = folder / (name + ".tif")
        if sha256(file.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected CHM snapshot: {file}")
        tiles.append(stack.enter_context(rasterio.open(file)))
    return tiles


def build(folder, pbf, output):
    city = json.loads((ROOT / "city.json").read_text())
    bounds = city["bounds"]
    nodes = inventory(pbf, bounds)
    assert len(nodes) == len([item for item in city["items"] if item["type"] == "tree"])
    with ExitStack() as stack:
        tiles = open_tiles(stack, folder)
        candidates = list(sample(tiles, bounds))
    coords = np.array([p[:2] for p in candidates])
    mapped = np.array([p[:2] for p in nodes])
    distance, closest = cKDTree(coords).query(mapped)
    for node, gap, index in zip(nodes, distance, closest):
        node.append(candidates[index][2] if gap <= 4 else None)
    cells = defaultdict(bytearray)
    # Mapped stems take precedence over inferred centres, even across tiles.
    for point, gap in zip(candidates, cKDTree(mapped).query(coords)[0]):
        if gap <= 5:
            continue
        i, j, record = pack(*point)
        cells[i, j].extend(record)
    pages = [[i, j, b64encode(rows).decode()] for (i, j), rows in sorted(cells.items())]
    # Keep the original packed forest stable when changing the row detector.
    with ExitStack() as stack:
        tiles = [stack.enter_context(rasterio.open(folder / (name + ".tif"))) for name in TILES]
        rows = supplement(tiles, pbf, city, cells, nodes)
    print("rows", len(rows), "additional candidates", sum(len(row["stems"]) for row in rows))
    output.write_text(
        json.dumps(dict(nodes=nodes, pages=pages, rows=rows), separators=(",", ":")) + "\n"
    )
    print(
        "raw",
        len(candidates),
        "packed",
        sum(map(len, cells.values())) // 3,
        "pages",
        len(cells),
    )
    print(
        "OSM",
        len(nodes),
        Counter(p[2] for p in nodes),
        "height matches",
        int((distance <= 4).sum()),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tiles", type=Path)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.tiles, args.pbf, args.output)
