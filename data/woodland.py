"""Retain supported foliage between detected tree tops. See docs/riparian.md."""
import sys
from base64 import b64encode
from contextlib import ExitStack
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from scipy import ndimage as nd
from shapely import Polygon, LineString

ROOT = Path(__file__).parent


def supported(new, old, green):
    # The two estimates may share imagery. Require a contiguous patch and
    # summer greenness as well, rather than treating each peak as a new tree.
    alive = (new >= 3) & (old >= 2) & (green >= 7)
    count = nd.uniform_filter(alive.astype('float32'), 3, mode='constant')
    kept = alive & (count >= .54)
    return np.where(kept, np.minimum(new, np.minimum(29, old + 3)), 0).astype('uint8')


def sample(tiles, left, north, shape):
    target = from_origin(35.11 + left/74800, 47.85 - north/111180, 4/74800, 4/111180)
    values = np.zeros(shape, np.uint8)
    for tile in tiles:
        part = np.zeros_like(values)
        reproject(source=rasterio.band(tile, 1), destination=part, dst_transform=target,
                  dst_crs='EPSG:4326', resampling=Resampling.average, dst_nodata=0)
        np.maximum(values, part, out=values)
    return values


def greenness(bounds, x, z):
    l, t, r, b = bounds
    data = np.frombuffer((ROOT/'green-2016.bin').read_bytes(), np.uint8)
    cover = np.stack([data >> 4, data & 15], axis=1).reshape(1056, 1144)
    col = np.floor((x-l)*1144/(r-l)).astype(int)
    row = np.floor((z-t)*1056/(b-t)).astype(int)
    valid = (col >= 0) & (col < 1144) & (row >= 0) & (row < 1056)
    return np.where(valid, cover[row.clip(0,1055),col.clip(0,1143)], 0)


def zones(city, left, north, shape):
    transform = from_origin(left,north,4,-4)
    def mask(geoms):
        return rasterize(geoms, out_shape=shape, transform=transform, all_touched=True).astype(bool)
    def areas(types):
        return [Polygon(a['p'], a.get('holes')) for a in city['areas'] if a['type'] in types]
    water = areas({'water'})
    river = mask([p for p in water if p.area > 1e6])
    # Restrict understory to mapped woods and the riparian strip. Remove
    # mapped hard surfaces even if an overhanging tree colours them green.
    natural = mask(areas({'wood'})) | (nd.distance_transform_edt(~river) <= 55)
    clear = water + areas({'sand','parking','pitch','pedestrian','flowerbed'})
    clear.extend(Polygon(b['p']).buffer(3) for b in city['buildings'] if len(b['p'])>=3)
    clear.extend(LineString(r['p']).buffer(r['w']/2+1.8,quad_segs=2)
                 for r in city['roads'] if len(r['p'])>=2)
    return natural,mask(clear)


def pack(field, i0, j0):
    pages = []
    for j in range(field.shape[0]//32):
        for i in range(field.shape[1]//32):
            tile = field[32*j:32*j+32,32*i:32*i+32]
            if not tile.any():
                continue
            # One record per four-metre sample. A five-bit height leaves one
            # flag for the foreground. Grouping by page stabilizes stream order.
            idx = np.flatnonzero(tile)
            codes = (idx + tile.ravel()[idx].astype(int)*1024).astype('<u2')
            pages.append([i+i0,j+j0,b64encode(codes.tobytes()).decode('ascii')])
    return pages


def build(folder):
    from tree_survey import open_tiles
    from yard_trees import open_older
    city = json.loads((ROOT/'city.json').read_text())
    l,t,r,b = city['bounds']
    i0,j0 = l//128,t//128
    shape = (32*((b+127)//128-j0),32*((r+127)//128-i0))
    left,top = i0*128,j0*128
    with ExitStack() as stack:
        new = sample(open_tiles(stack,folder),left,top,shape)
        old = sample(open_older(stack,folder),left,top,shape)
    z,x = np.ogrid[:shape[0],:shape[1]]
    green = greenness(city['bounds'],left+2+x*4,top+2+z*4)
    natural,clear = zones(city,left,top,shape)
    field = supported(new,old,green)
    field[clear] = 0
    # Keep the measured summit per 8 m patch near woods and per 16 m
    # elsewhere. A stable north-west tie break keeps packed tiles reproducible.
    y,x = np.nonzero(field)
    step = np.where(natural[y,x],8//4,16//4)
    keys = ((y//step)*shape[1]+x//step)*2+natural[y,x]
    order = np.lexsort((x,y,-field[y,x].astype(int),keys))
    maxima = order[np.r_[True,np.diff(keys[order])!=0]]
    out = np.zeros_like(field)
    a,b = y[maxima],x[maxima]
    out[a,b] = field[a,b] | (natural[a,b].astype('uint8') << 5)
    pages = pack(out,i0,j0)
    print(len(pages),'pages',len(maxima),'total summits',int((out>=32).sum()),'woodland samples')
    return pages


if __name__ == '__main__':
    Path(sys.argv[2]).write_text(json.dumps(build(Path(sys.argv[1])),separators=(',',':'))+'\n')
