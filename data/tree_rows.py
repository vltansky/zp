"""Recover small crowns supported by both an OSM row and a CHMv2 summit."""
from math import ceil

import numpy as np
import osmium
from rasterio.warp import transform
from rasterio.windows import Window
from scipy import ndimage as nd
from scipy.signal import find_peaks
from scipy.spatial import cKDTree
import shapely as sh


def row_samples(points):
    line = sh.LineString(points)
    # Include both endpoints, with equal spacing in both directions. The
    # centre column follows the mapped alignment even when a row bends.
    t = np.linspace(0, line.length, max(3, ceil(line.length / .8) + 1))
    center = sh.get_coordinates(sh.line_interpolate_point(line, t))
    tangent = np.gradient(center, axis=0)
    norm = np.maximum(np.linalg.norm(tangent, axis=1), 1e-6)
    normal = np.stack((-tangent[:, 1], tangent[:, 0]), axis=1) / norm[:, None]
    return center[:, None, :] + normal[:, None, :] * (.8 * np.arange(-4, 5))[None, :, None]


def summit_indices(data):
    # Search the central 3.2 m, using the outer pixels only as a smoothing
    # margin. Taller trees need more separation to avoid splitting a crown.
    profile = nd.gaussian_filter(data.astype(float), 1)[:, 2:7].max(axis=1)
    peaks, _ = find_peaks(profile, prominence=.78, height=3.35)
    accepted = []
    for i in sorted(peaks, key=lambda k: (-profile[k], k)):
        if any(abs(i - j) * .8 < max(4.8, min(8, profile[j] * .66)) for j in accepted):
            continue
        if np.count_nonzero(data[max(0, i - 1):i + 2, 2:7] >= 4) < 7:
            continue
        accepted.append(i)
    return sorted(accepted)


def read_strip(tiles, samples):
    x, z = samples.reshape(-1, 2).T
    coords = transform('EPSG:4326', tiles[0].crs, 35.11 + x / 74800, 47.85 - z / 111180)
    heights = np.zeros_like(x)
    for tile in tiles:
        col, row = ~tile.transform * tuple(map(np.asarray, coords))
        ix, iy = np.floor(col).astype(int), np.floor(row).astype(int)
        valid = (ix >= 0) & (ix < tile.width) & (iy >= 0) & (iy < tile.height)
        if not valid.any():
            continue
        ix, iy = ix[valid], iy[valid]
        window = Window(ix.min(), iy.min(), np.ptp(ix) + 1, np.ptp(iy) + 1)
        heights[valid] = tile.read(1, window=window)[iy - iy.min(), ix - ix.min()]
    return heights.reshape(samples.shape[:2])


def mapped_rows(pbf, bounds):
    region = sh.box(*bounds)
    ways = osmium.FileProcessor(str(pbf)).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY)
    ).with_filter(osmium.filter.TagFilter(('natural', 'tree_row')))
    rows = []
    for way in ways:
        ps = [[round((n.lon - 35.11) * 74800, 2), round((47.85 - n.lat) * 111180, 2)]
              for n in way.nodes if n.location.valid()]
        if len(ps) < 2 or not region.intersects(sh.LineString(ps)):
            continue
        form = way.tags.get('genus') or way.tags.get('leaf_type') or 'unknown'
        rows.append(dict(id=way.id, form=form, p=ps, stems=[]))
    return sorted(rows, key=lambda row: row['id'])


def supplement(tiles, pbf, city, pages, nodes):
    rows = mapped_rows(pbf, city['bounds'])
    packed = []
    for (i, j), records in pages.items():
        packed.extend((i * 128 + x * .5 + .25, j * 128 + z * .5 + .25)
                      for x, z in zip(records[::3], records[1::3]))
    crowns = cKDTree(packed)
    mapped = cKDTree([p[:2] for p in nodes])
    roads = [r for r in city['roads'] if not r.get('bridge') and r['type'] not in
             ('footway', 'pedestrian', 'cycleway', 'path', 'steps', 'bridleway', 'tram', 'rail')]
    # A centre under asphalt cannot pass the game's 0.85 m clearance test.
    # Reuse its evidence only where a neighbouring pixel confirms a verge.
    drive = sh.STRtree([sh.LineString(r['p']).buffer(r['w'] / 2 + .83) for r in roads])
    def asphalt(xz):
        return drive.query(sh.Point(xz), predicate='intersects').size > 0

    accepted = []
    for row in rows:
        samples = row_samples(row['p'])
        data = read_strip(tiles, samples)
        for i in summit_indices(data):
            patch = data[max(i - 2, 0):i + 3, 2:7]
            height = int(min(31, np.percentile(patch, 90)))
            if height < 4:
                continue
            diameter = round(max(2.5, min(8, height * .76, (patch >= height * .52).sum() ** .5)), 1)
            # Search outwards by at most 1.6 m. Never extrapolate a regular
            # planting interval or move an existing, playable tree.
            for k in (4, 3, 5, 2, 6):
                q = samples[i, k].round(2)
                if data[i, k] < 4 or asphalt(q) or mapped.query(q)[0] <= 5:
                    continue
                if any(not asphalt(packed[j]) for j in crowns.query_ball_point(q, max(4.8, diameter))):
                    continue
                if any(np.linalg.norm(q - p) < 4.8 for p in accepted):
                    continue
                row['stems'].append([*q.tolist(), height, diameter])
                accepted.append(q)
                break
    return rows
