"""Read-only GHSL ANBH 100 m experiment. Run from the repository root."""
import argparse
from collections import Counter
import json
from math import floor
from pathlib import Path
from statistics import mean, median
import subprocess

import numpy as np
from pyproj import Transformer
import rasterio
from shapely import Polygon, box


def pixel_footprint(points, project, inverse):
    x, z = np.asarray(points).T
    east, north = project(35.11 + x / 74800, 47.85 - z / 111180)
    shape = Polygon(np.column_stack(inverse * (east, north)))
    return shape if shape.is_valid else shape.buffer(0)


def dominant_cells(shapes):
    """Count clipped area from every footprint, even unlabelled neighbours."""
    totals = Counter()
    candidates = []
    for shape in shapes:
        if shape.is_empty:
            candidates.append(None)
            continue
        cx, cy = map(floor, shape.centroid.coords[0])
        own = 0
        x0, y0, x1, y1 = map(floor, shape.bounds)
        for row in range(y0, y1 + 1):
            for col in range(x0, x1 + 1):
                area = shape.intersection(box(col, row, col + 1, row + 1)).area
                totals[row, col] += area
                if (row, col) == (cy, cx):
                    own = area
        candidates.append((cy, cx, own))
    for candidate in candidates:
        if candidate:
            row, col, area = candidate
            if area > 0 and area >= 0.6 * totals[row, col]:
                yield row, col
                continue
        yield None


def predict(patch, kind):
    height = patch.max() if kind == 'apartments' else patch[1, 1]
    # Filter before conversion. The product floor is stored as float32.
    if np.isfinite(height) and height > 2.60001:
        return floor(height / 3.2 + 0.5)


def metrics(controls, key):
    errors = [c[key] - c['actual'] for c in controls]
    tall = [c[key] - c['actual'] for c in controls
            if c['type'] == 'apartments' and c['actual'] >= 9]
    return dict(n=len(errors), median_abs=median(map(abs, errors)),
                mean_abs=round(mean(map(abs, errors)), 3), tall=len(tall),
                tall_under=sum(e < 0 for e in tall),
                tall_mean_bias=round(mean(tall), 3) if tall else None)


def compare(controls):
    return {key: metrics(controls, key) for key in ('baseline', 'candidate')}


def audit(raster):
    if raster.crs != rasterio.crs.CRS.from_string('ESRI:54009') or raster.res != (100, 100):
        raise ValueError('Expected GHS-BUILT-H ANBH Mollweide 100 m')
    project = Transformer.from_crs('EPSG:4326', raster.crs, always_xy=True).transform
    buildings = json.loads(Path('data/city.json').read_text())['buildings']
    controls = json.loads(subprocess.check_output(['node', 'data/ghsl_controls.mjs']))
    shapes = (pixel_footprint(b['p'], project, ~raster.transform) for b in buildings)
    labelled, registry = [], []
    counts = Counter()
    for b, control, cell in zip(buildings, controls, dominant_cells(shapes), strict=True):
        counts['buildings'] += 1
        estimate = None
        if cell:
            row, col = cell
            if not (0 < row < raster.height - 1 and 0 < col < raster.width - 1):
                raise ValueError('Tile does not cover the city and its neighbours')
            counts['dominant'] += 1
            patch = raster.read(1, window=((row - 1, row + 2), (col - 1, col + 2)),
                                masked=True).filled(-1)
            estimate = predict(patch, b['type'])
            if estimate is not None:
                counts['estimated'] += 1
        if control:
            group = labelled if control['source'] == 'levels' else registry
            group.append(dict(control, type=b['type'], covered=estimate is not None,
                              candidate=estimate if estimate is not None else control['baseline']))
    covered = [c for c in labelled if c['covered']]
    return dict(counts=counts, all_levels=compare(labelled),
                eligible_levels=compare(covered) if covered else None,
                by_type={kind: compare([c for c in covered if c['type'] == kind])
                         for kind in sorted({c['type'] for c in covered})},
                registry_covered=sum(c['covered'] for c in registry),
                registry=compare(registry) if registry else None)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tile', type=Path)
    with rasterio.open(parser.parse_args().tile) as tile:
        print(json.dumps(audit(tile), indent=2))
