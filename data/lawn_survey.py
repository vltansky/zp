"""Summer 2016 Sentinel-2 L2A vegetation index for the game's aerial grid."""

import argparse
import json
import warnings
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds
from rasterio.windows import Window, from_bounds as window_bounds

SCENES = (
    "S2A_MSIL2A_20160621T084012_R064_T36UXU_20210211T214125",
    "S2A_MSIL2A_20160721T083602_R064_T36UXU_20210212T063844",
    "S2A_MSIL2A_20160731T084022_R064_T36UXU_20210212T094357",
    "S2A_MSIL2A_20160810T083602_R064_T36UXU_20210212T125711",
    "S2A_MSIL2A_20160820T084012_R064_T36UXU_20210212T161235",
)
API = "https://planetarycomputer.microsoft.com/api"
WIDTH, HEIGHT = 1144, 1056
BOUNDS = (35.11-4114/74800, 47.85-7227/111180, 35.11+7331/74800, 47.85+3336/111180)
GRID = from_bounds(*BOUNDS, WIDTH, HEIGHT)


def download(folder):
    folder.mkdir(exist_ok=True, parents=True)
    # Public read-only signatures are short lived. Never persist signed URLs
    # in the cache, generated city data or GDAL error output.
    with urlopen(API + "/sas/v1/token/sentinel-2-l2a", timeout=25) as response:
        token = json.load(response)["token"]
    for scene in SCENES:
        with urlopen(API + "/stac/v1/collections/sentinel-2-l2a/items/" + scene, timeout=25) as response:
            assets = json.load(response)["assets"]
        for band in ("B04", "B08", "SCL"):
            dest = folder / f"{scene[11:19]}-{band}.tif"
            if dest.exists():
                continue
            try:
                with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="25",
                                  CPL_LOG="/dev/null", GDAL_HTTP_MAX_RETRY="2"):
                    with rasterio.open(assets[band]["href"] + "?" + token) as src:
                        bounds = transform_bounds("EPSG:4326", src.crs, *BOUNDS)
                        w = window_bounds(*bounds, transform=src.transform)
                        # Two extra pixels on all sides keep bilinear interpolation
                        # off the cropped edge, including the coarser SCL band.
                        win = Window(int(w.col_off)-2, int(w.row_off)-2, int(w.width)+6, int(w.height)+6)
                        pixels = src.read(1, window=win)
                        crs, transform = src.crs, src.window_transform(win)
            except rasterio.errors.RasterioError:
                raise RuntimeError(f"Cannot read {scene} {band}. Retry with a fresh signature.") from None
            if not pixels.any():
                raise ValueError(f"Empty crop in {scene} {band}")
            with rasterio.open(dest, "w", driver="GTiff", crs=crs, transform=transform,
                               width=win.width, height=win.height, count=1, dtype=pixels.dtype) as dst:
                dst.write(pixels, 1)


def sample(path, categorical=False):
    out = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    with rasterio.open(path) as src:
        reproject(rasterio.band(src, 1), out, dst_crs="EPSG:4326", dst_transform=GRID,
                  src_nodata=0, dst_nodata=0,
                  resampling=Resampling.nearest if categorical else Resampling.bilinear)
    return out


def index(red, nir, classes):
    # The pinned N0212 scenes share a scale with zero offset. Subtract
    # in floating point to keep negative NDVI on bare surfaces.
    r, n = red.astype(np.float32), nir.astype(np.float32)
    valid = ((classes == 4) | (classes == 5)) & (r > 0) & (n > 0)
    return np.divide(n-r, n+r, out=np.full_like(r, np.nan), where=valid)


def composite(samples):
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", message="All-NaN slice encountered")
        median = np.nanmedian(samples, axis=0)
    # Zero means unknown. Fifteen bins cover 0.10 to 0.80 at 0.05 steps.
    levels = np.rint(np.clip((median-.1)*20, 0, 14)) + 1
    return np.where(np.isfinite(samples).sum(axis=0) >= 2, levels, 0).astype(np.uint8)


def pack(grid):
    return ((grid[:, ::2] << 4) | grid[:, 1::2]).tobytes()


def generate(folder):
    layers = []
    for scene in SCENES:
        date = scene[11:19]
        red, nir, scl = [sample(folder / f"{date}-{k}.tif", k == "SCL") for k in ("B04", "B08", "SCL")]
        layer = index(red, nir, scl)
        if not np.isfinite(layer).any():
            raise ValueError("No valid land observations in " + date)
        layers.append(layer)
    data = np.stack(layers)
    print("Pixels by number of valid observations", np.bincount(np.isfinite(data).sum(axis=0).ravel()))
    grid = composite(data)
    print("Unknown and NDVI bins", np.bincount(grid.ravel()))
    return pack(grid)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    if args.fetch:
        download(args.folder)
    args.output.write_bytes(generate(args.folder))
