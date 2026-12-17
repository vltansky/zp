"""Estimate a stem only within the connected, independently green part of its own crown."""
from collections import defaultdict
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import numpy as np
from scipy import ndimage as nd

from tree_rows import read_strip
from tree_survey import ROOT, open_tiles
from yard_trees import open_older


def options(peak, current, previous, green):
    x, z, h, width, reason = peak
    mid = current.shape[0] // 2
    j, i = (np.indices(current.shape) - mid) * .5
    distance = np.hypot(i, j)
    # A local peak can sit over a lane or a roof. Only search the connected
    # part of that crown, with a radius bounded by its measured diameter.
    radius = min(4.5, width * .48)
    support = (current >= max(5, .58*h)) & (previous >= max(4, .4*h))
    component, _ = nd.label(support)
    root = component[mid, mid]
    if not root:
        return []
    core = nd.uniform_filter((component == root).astype(float), 5, mode="constant")
    valid = ((component == root) & (core >= .80) & (distance <= radius)
             & (green >= 7) & (current >= .70*h) & (previous >= .48*h))
    score = 4*core + .55*current + .28*previous + .21*green - distance*1.4
    # Prefer the shortest credible correction. Stable tie breaks prevent
    # changes to downstream placements on a repeated survey.
    return [[x+i[a,b], z+j[a,b], int(current[a,b]), int(previous[a,b]), int(green[a,b]),
             round(float(score[a,b]), 3)] for a,b in sorted(zip(*np.nonzero(valid)),
              key=lambda ij: -score[ij])]


def build(folder, peaks):
    west, north, east, south = json.loads((ROOT/"city.json").read_text())["bounds"]
    values = np.frombuffer((ROOT/"green-2016.bin").read_bytes(), dtype=np.uint8)
    grid = np.column_stack([values >> 4, values & 15]).reshape(1056, 1144)
    groups = defaultdict(list)
    for row in peaks:
        groups[(row[0]//384, row[1]//384)].append(row)
    with ExitStack() as stack:
        now, old = open_tiles(stack, folder), open_older(stack, folder)
        offsets = np.indices((23, 23))[::-1].transpose(1, 2, 0)*.5 - 5.5
        for rows in groups.values():
            centres = np.array([p[:2] for p in rows])
            points = (centres[:, None, None, :] + offsets).reshape(-1, 23, 2)
            x, z = points.transpose(2, 0, 1)
            i = np.floor(1144*(x-west)/(east-west)).astype(int)
            j = np.floor(1056*(z-north)/(south-north)).astype(int)
            summer = np.where((i>=0)&(j>=0)&(i<1144)&(j<1056), grid[j%1056,i%1144], 0)
            layers = [a.reshape(-1, 23, 23) for a in [read_strip(now, points), read_strip(old, points), summer]]
            for p, a, b, c in zip(rows, *layers):
                choices = options(p, a, b, c)
                if choices:
                    yield [p, choices]


if __name__ == "__main__":
    json.dump(list(build(Path(sys.argv[1]), json.load(sys.stdin))), sys.stdout, separators=(",", ":"))
