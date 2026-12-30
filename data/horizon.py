"""Sample the map terrain, riverbanks and crown height for the distant view."""
from contextlib import ExitStack
import json
from pathlib import Path
import sys

import numpy as np
import rasterio
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from scipy import ndimage as nd
from shapely import Polygon


if __package__:
    from .river_grade import apply_horizon, serednia
else:
    from river_grade import apply_horizon, serednia

ROOT = Path(__file__).parent
STEP = 10


def field(city, tiles):
    left, top, right, bottom = city['bounds']
    cols, rows = int(np.ceil((right-left)/STEP)), int(np.ceil((bottom-top)/STEP))
    z, x = np.mgrid[:rows, :cols]
    t = city['terrain']
    h = np.asarray(t['h']).reshape(t['nz'], t['nx'])
    altitude = nd.map_coordinates(h, [((z+.5)*STEP+top-t['z'])/t['step'],
                                      ((x+.5)*STEP+left-t['x'])/t['step']], order=1)
    if city.get('roads'):
        altitude = apply_horizon(city, altitude, (x+.5)*STEP+left, (z+.5)*STEP+top)
    water = [Polygon(a['p'], a.get('holes')) for a in city['areas'] if a['type'] == 'water']
    # Leave small lakes in the terrain, but only the large branches of
    # the Dnipro should open up the view. Preserve islands as interior rings.
    def mask(polygons):
        return rasterize(polygons, out_shape=(rows, cols), transform=from_origin(left, top, STEP, -STEP))

    wet = mask(water)
    river = mask([p for p in water if p.area > 1e6])
    distance = nd.distance_transform_edt(1-river)*STEP
    trees = np.zeros((rows, cols), np.uint8)
    target = from_origin(35.11+left/74800, 47.85-top/111180, STEP/74800, STEP/111180)
    for tile in tiles:
        output = np.zeros_like(trees)
        reproject(source=rasterio.band(tile, 1), destination=output,
                  dst_transform=target, dst_crs='EPSG:4326', resampling=Resampling.average)
        np.maximum(trees, output, out=trees)
    # Eight-bit linear channels. Reserve 255 for water and round the DEM
    # to half metres. The blue channel fades to zero at 1050 m inland.
    strength = np.clip((1050-distance)/375, 0, 1)
    trees = np.where(wet, 255, np.minimum(32, trees))
    crossing = serednia(city)
    if crossing:
        channel, _, _ = crossing
        trees[(wet & mask([channel.buffer(6, cap_style='flat')])) > 0] = 0
    return np.stack([np.rint(altitude*2), trees, np.rint(strength*255)], axis=-1).astype('uint8')


if __name__ == '__main__':
    from tree_survey import open_tiles
    with ExitStack() as stack:
        values = field(json.loads((ROOT/'city.json').read_text()), open_tiles(stack, Path(sys.argv[1])))
        Image.fromarray(values).save(sys.argv[2], lossless=True, method=6)
