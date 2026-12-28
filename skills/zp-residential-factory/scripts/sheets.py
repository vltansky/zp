import math
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from audit import external

external(Path.cwd())


def path(id, j, i):
    return Path(f"references/{id}-{j}-{i}.jpg")


def point(x, z, zoom=18):
    return (
        (35.11 + x / 74800 + 180) / 360 * 2**zoom,
        (1 - math.asinh(math.tan(math.radians(47.85 - z / 111180))) / math.pi)
        * 2 ** (zoom - 1),
    )


views = [json.loads(s) for s in open("views")][::2]
for id in sys.argv[1:]:
    if not id.isalnum():
        raise ValueError("Invalid layer")
    for ix in range(0, len(views), 12):
        grid = Image.new("RGB", (1000, 4 * 214))
        for j, v in enumerate(views[ix : ix + 12]):
            x, y = point(v["x"], v["y"])
            m = Image.new("RGB", (768, 768))
            for a in range(-1, 2):
                for b in range(-1, 2):
                    f = path(id, int(y) + a, int(x) + b)
                    if f.exists() and f.stat().st_size > 500:
                        m.paste(Image.open(f), ((1 + b) * 256, (1 + a) * 256))
            dx, dy = v["dx"], v["dy"]
            k = 0.83
            t = m.transform(
                (330, 194),
                Image.Transform.AFFINE,
                (
                    dy * k,
                    dx * k,
                    (x % 1 + 1) * 256 - (dy * 165 + dx * 97) * k,
                    -dx * k,
                    dy * k,
                    (y % 1 + 1) * 256 - (-dx * 165 + dy * 97) * k,
                ),
                Image.Resampling.BICUBIC,
            )
            X = j % 3 * 333
            Y = j // 3 * 214
            grid.paste(t, (X, Y + 18))
            ImageDraw.Draw(grid).text(
                (X + 6, Y + 2),
                v["key"][:-1]
                + "     |     "
                + str(ix + j + 1)
                + "     B top / A bottom",
                fill="white",
            )
        with open(id + "-" + str(ix // 12) + ".jpg", "xb") as out:
            grid.save(out, "JPEG", quality=93)
