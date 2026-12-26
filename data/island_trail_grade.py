"""Limit the slope along mapped paths while retaining their cliff faces."""
import json
import math
from pathlib import Path

import numpy as np


def crossings(city, left, top, step):
    paths = set(json.loads(Path(__file__).with_name('islandPaths.json').read_text())['paths'])
    # Keep map order independent of input serialization. Adjacent path
    # segments share vertices, so the order of slope corrections matters.
    trails = (r for r in city.get('roads', []) if r.get('id') in paths
              and r['type'] == 'path' and not r.get('surface') and not r.get('bridge'))
    for road in sorted(trails, key=lambda r: r['id']):
        for (x, z), (a, b) in zip(road['p'], road['p'][1:]):
            dx, dz = a-x, b-z
            length = math.hypot(dx, dz)
            if not length:
                continue
            # PlaneGeometry splits at x+z = constant. Visit every crossed
            # triangle, including short corners missed by uniform sampling.
            cuts = [0., 1.]
            for p, q in ((x, a), (z, b), (x+z, a+b)):
                first = math.floor(min(p, q)/step)+1
                last = math.ceil(max(p, q)/step)
                cuts.extend((k*step-p)/(q-p) for k in range(first, last))
            cuts.sort()
            u, v = dx/length, dz/length
            for f, g in zip(cuts, cuts[1:]):
                if g-f < 1e-9:
                    continue
                t = (f+g)/2
                c, r = (x+dx*t-left)/step, (z+dz*t-top)/step
                j, i = math.floor(r), math.floor(c)
                if r-j+c-i <= 1:
                    yield ((j, i), (j, i+1), (j+1, i)), (-u-v, u, v)
                else:
                    yield ((j+1, i+1), (j, i+1), (j+1, i)), (u+v, -v, -u)


def grade_trails(city, weight, rim, fixed, setback, left, top, step, sample):
    triangles = list(crossings(city, left, top, step))
    if not triangles:
        return
    corners, directions = zip(*triangles)
    vertices, idx = np.unique(np.asarray(corners).reshape(-1, 2), axis=0, return_inverse=True)
    idx = idx.reshape(-1, 3)
    vectors = np.asarray(directions)
    rows, cols = vertices.T
    at = rows, cols
    # Khortytsia lies entirely in the lower pool. Corrections can move
    # a bank between its dry DEM and pool but never lift a wet vertex.
    relief = sample(city, left+cols*step, top+rows*step)-14.5
    free = ~rim[at] & (fixed[at] == 1) & (setback[at] == 1) & (relief > 0)
    height = relief*(1-weight[at])
    start = height.copy()
    # Project only the excess along each traverse, leaving the slope
    # perpendicular to the trail unconstrained. Reserve headroom under
    # the walker's 1.7 limit for quantization and curved entrances.
    limit = 1.1*step
    # Bound convergence when a protected anchor prevents a correction.
    for _ in range(24):
        rises = np.sum(height[idx]*vectors, axis=1)
        changes = np.flatnonzero(abs(rises) > limit+.005)
        if not len(changes):
            break
        for k in changes:
            ids, direction = idx[k], vectors[k]
            rise = height[ids] @ direction
            excess = rise - np.clip(rise, -limit, limit)
            movable = direction * free[ids]
            norm = movable @ movable
            if norm > .01:
                height[ids] = np.clip(height[ids]-movable*excess/norm, 0, relief[ids])
    changed = free & (height != start)
    weight[rows[changed], cols[changed]] = 1-height[changed]/relief[changed]
