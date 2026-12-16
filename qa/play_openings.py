"""Check inferred courtyard footprints against both canopy products and the live door plan."""
from contextlib import ExitStack
from itertools import combinations
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from shapely import LineString, Polygon, STRtree

DATA = Path(__file__).resolve().parents[1] / 'data'
sys.path.insert(0, str(DATA))
from playgrounds import read, rectangle
from yard_trees import open_older, open_tiles, read_strip


def coverage(row, current, older):
    # Include both edges. Half-metre sampling oversamples the satellite
    # pixels, so these are fractions of a plot, not independent sightings.
    a, b = row['length']/2, row['width']/2
    u, v = np.meshgrid(np.arange(-a, a+.01, .5), np.arange(-b, b+.01, .5))
    c, s = np.cos(row['angle']), np.sin(row['angle'])
    grid = np.stack([row['x'] + c*u - s*v, row['z'] + s*u + c*v], axis=-1)
    heights = np.maximum(read_strip(current, grid), read_strip(older, grid))
    return float(np.mean(heights >= 5))


def doors():
    # The runtime resolves inferred doors, not just those mapped in OSM.
    script = """
import {cityPayload} from './cityPayload.mjs'
import {World} from './src/geography.ts'
import {gunzipSync} from 'node:zlib'
const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
console.log(JSON.stringify([...w.walkPlans.values()].flatMap(ds=>ds.filter(d=>d.to).map(d=>[d.p,d.to]))))
"""
    raw = subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=DATA.parent)
    return STRtree([LineString(p) for p in json.loads(raw)])


def check(folder):
    walks = doors()
    data = read('playgrounds')
    sites = {o['id']: Polygon(o['p']) for o in data['sites']}
    with ExitStack() as stack:
        current, older = open_tiles(stack, folder), open_older(stack, folder)
        for row in read('municipalPlay'):
            key = 'gov/w' + str(row['ways'][0])
            plot = sites[key]
            share = coverage(row, current, older)
            gap = plot.distance(walks.geometries[walks.nearest(plot)])
            print(f'{key} canopy >=5m {share:.1%}, nearest entrance path {gap:.2f}m')
            if share >= .08 or gap < 1.65:
                raise ValueError(f'Review {key} against canopy and entrance plan')
    for key, units in data['plans'].items():
        if not key.startswith('gov/') and not any(p['kind'] == 'bridge' for p in units):
            continue
        footprints = [rectangle(p['x'], p['z'], p['angle'], p['length'], p['width']) for p in units]
        if any(a.distance(b) < .84 for a, b in combinations(footprints, 2)):
            raise ValueError(f'Equipment overlap at {key}')


if __name__ == '__main__':
    check(Path(sys.argv[1]))
