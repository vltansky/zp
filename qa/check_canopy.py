"""Report CHMv1 agreement separately for estimates selected using CHMv1."""

from collections import Counter
from pathlib import Path
import json
import sys

import numpy as np
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window


def agreement(folder, file):
    trees = json.loads(file.read_text())["trees"]
    xs, zs, places = zip(*trees)
    coords = np.array(
        transform(
            "EPSG:4326",
            "EPSG:3857",
            35.11 + np.array(xs) / 74800,
            47.85 - np.array(zs) / 111180,
        )
    )
    crown = np.zeros(len(trees), dtype=bool)
    seen = 0
    for quad in ("120330021", "120330030"):
        with rasterio.open(folder / (quad + ".tif")) as f:
            u, v = ~f.transform * tuple(coords)
            records = np.flatnonzero(
                (u >= 0) & (u < f.width) & (v >= 0) & (v < f.height)
            )
            for k in records:
                # Allow for stem lean and raster registration. This tests local
                # canopy support, not exact trunk position or species.
                window = Window(int(u[k]) - 2, int(v[k]) - 2, 5, 5)
                crown[k] = f.read(1, window=window).max() >= 5
            seen += len(records)
    assert seen == len(trees)
    print(
        file.name,
        len(trees),
        "supported",
        int(crown.sum()),
        "rate",
        round(float(crown.mean()), 3),
    )
    # Keep the old aggregate comparable. The supplementary rows already
    # used CHMv1 for selection and cannot count as a held-out sample.
    source = Path(__file__).resolve().parents[1] / "data" / "yardTrees.json"
    yards = {(x, z) for x, z, *_ in json.loads(source.read_text())}
    broad = json.loads((source.parent / "frontGardens.json").read_text())["crowns"]
    yards.update((x, z) for x, z, *_ in broad)
    used = np.array([(x, z) in yards for x, z in zip(xs, zs)])
    print("yard supplement", int(used.sum()), "supported", int(crown[used].sum()))
    print("other centres", int((~used).sum()), "supported", int(crown[~used].sum()))
    print(
        "unsupported by view",
        Counter(name for name, yes in zip(places, crown) if not yes),
    )


if __name__ == "__main__":
    for path in sys.argv[2:]:
        agreement(Path(sys.argv[1]), Path(path))
