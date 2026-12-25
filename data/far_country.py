"""Bake the country around the city, 40 km each way, for the view from the air.

Usage: python3 data/far_country.py assets/farCountry.webp assets/farRelief.webp
Needs rasterio, numpy and Pillow. Reads the public Sentinel-2 and Copernicus
buckets over HTTPS. See docs/horizon.md.
"""
import sys

import numpy as np
import rasterio
from PIL import Image
from rasterio.warp import transform

# Both are repeated in src/farGrid.ts and compared by qa/farCountry.spec.ts.
CENTRE = (1700, 800)
REACH = 40000
KNEE = 20000
SCENES = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/36'
TILES = [f'{SCENES}/U/XU/2021/7/S2B_36UXU_20210720_1_L2A', f'{SCENES}/T/XT/2021/7/S2B_36TXT_20210720_1_L2A']
RELIEF = 'https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif'


def world(size):
    """World x and z of every pixel centre. Samples crowd towards the city."""
    s = (np.arange(size)+.5)/size*2-1
    s = s*REACH/(REACH+KNEE)
    p = np.sign(s)*KNEE*np.abs(s)/(1-np.abs(s))
    x, z = np.meshgrid(p+CENTRE[0], p+CENTRE[1])
    return x, z


def pick(a, col, row):
    """Bilinear sample of a (bands, rows, cols) array; NaN outside it."""
    c, r = np.floor(col-.5).astype(int), np.floor(row-.5).astype(int)
    u, v = col-.5-c, row-.5-r
    ok = (c >= 0) & (r >= 0) & (c < a.shape[2]-1) & (r < a.shape[1]-1)
    c, r = np.where(ok, c, 0), np.where(ok, r, 0)
    out = (a[:, r, c]*(1-u)+a[:, r, c+1]*u)*(1-v)+(a[:, r+1, c]*(1-u)+a[:, r+1, c+1]*u)*v
    return np.where(ok, out, np.nan)


def layer(urls, step, x, z, valid):
    """Sample a set of adjoining rasters, first valid one wins."""
    lon, lat = 35.11+x/74800, 47.85-z/111180
    out = None
    for url in urls:
        with rasterio.open(url) as f:
            k = max(1, round(step/abs(f.transform.a)))
            method = rasterio.enums.Resampling.average if step else rasterio.enums.Resampling.nearest
            a = f.read(out_shape=(f.count, f.height//k, f.width//k), resampling=method).astype('float32')
            a[:, ~valid(a)] = np.nan
            e, n = lon.ravel(), lat.ravel()
            if f.crs.to_epsg() != 4326:
                e, n = map(np.asarray, transform('EPSG:4326', f.crs, e, n))
            col, row = ~f.transform*(e, n)
            got = pick(a, col.reshape(x.shape)*a.shape[2]/f.width, row.reshape(x.shape)*a.shape[1]/f.height)
        out = got if out is None else np.where(np.isnan(out), got, out)
    return out


def shrink(a, k):
    n = a.shape[1]//k
    return np.nanmean(a.reshape(a.shape[0], n, k, n, k), axis=(2, 4))


def bake(colour_path, relief_path, size=1536, coarse=512):
    x, z = world(size*3)
    colour = shrink(layer([t+'/TCI.tif' for t in TILES], 40, x, z, lambda a: a.max(0) > 0), 3)
    x, z = world(coarse*4)
    # Scene classification 6 is water. Averaging 0 and 1 gives its share.
    def wet(a):
        a[0] = np.where(a[0] == 0, np.nan, a[0] == 6)
        return ~np.isnan(a[0])
    water = shrink(layer([t+'/SCL.tif' for t in TILES], 0, x, z, wet), 4)[0]
    names = [f'Copernicus_DSM_COG_10_N{n}_00_E{e}_00_DEM' for n in (47, 48) for e in ('034', '035')]
    height = shrink(layer([RELIEF.format(n) for n in names], 0, x, z, lambda a: a[0] > -100), 4)[0]
    for name, a in (('colour', colour), ('water', water), ('height', height)):
        print(name, a.shape, 'missing', np.isnan(a).mean().round(5), 'range', np.nanmin(a), np.nanmax(a))
        assert not np.isnan(a).any(), name+' has holes'
    Image.fromarray(np.moveaxis(colour, 0, -1).round().astype('uint8')).save(colour_path, quality=78, method=6)
    relief = np.stack([np.rint(height.clip(0, 255)), np.rint(water*255), 0*water], -1).astype('uint8')
    Image.fromarray(relief).save(relief_path, lossless=True, method=6)


if __name__ == '__main__':
    bake(sys.argv[1], sys.argv[2])
