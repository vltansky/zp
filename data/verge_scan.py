"""Secondary CHMv2 peaks. Pipe to vergePlan.ts for street and spacing checks."""
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import numpy as np
from scipy import ndimage as nd

from tree_survey import ROOT, open_tiles, sample
from yard_cover import green_code


def crowns(data):
    # Smaller neighbourhood than the forest survey to split adjacent
    # pollarded crowns. Require a connected high core to reject single pixels.
    smooth = nd.gaussian_filter(data.astype('float32'), .95, truncate=3)
    mask = (smooth >= 3.6) & (smooth == nd.maximum_filter(smooth, size=9))
    core = nd.uniform_filter((data >= 4).astype('float32'), size=3)
    mask &= core >= .75
    height = nd.maximum_filter(data, size=3)
    area = nd.uniform_filter((data >= 3).astype('float32'), size=9)
    for i, j in zip(*np.nonzero(mask)):
        h = int(height[i, j])
        if 4 <= h <= 24:
            yield i, j, h, max(3, min(round(.8*h), round(8*np.sqrt(area[i, j]))))


if __name__ == '__main__':
    with ExitStack() as stack:
        tiles = open_tiles(stack, Path(sys.argv[1]))
        bounds = json.loads((ROOT / 'city.json').read_text())['bounds']
        green = (ROOT / "green-2016.bin").read_bytes()
        json.dump([[round(x, 1), round(z, 1), h, d]
                   for x, z, h, d in sample(tiles, bounds, crowns)
                   if green_code(green, bounds, x, z) >= 5], sys.stdout)
