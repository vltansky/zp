"""Compare matching local captures with the two private facade references."""
from argparse import ArgumentParser
from pathlib import Path
import json

import numpy as np
from PIL import Image, ImageOps
from perception import digest, measure

# Rectangles are in the normalized reference frame. Retain the same areas
# across trials, including the sky and dark windows that disagree with the model.
VIEWS = {
    "home": ("dom24.jpg", "d07a273ed38af210b1a176622ea77872f602b947ea228bb8bde0bf4fb151e5ba", (502, 700), {
        "ivy": (72, 171, 165, 298), "arch": (92, 79, 139, 113),
        "grille": (58, 401, 169, 515), "apron": (50, 535, 170, 584),
        "plaster": (214, 252, 242, 343), "patch": (245, 353, 295, 406),
        "window": (266, 248, 287, 316), "upper": (256, 76, 284, 106),
        "barred": (258, 439, 288, 510), "balcony": (345, 302, 376, 393),
        "plinth": (30, 628, 71, 656), "fan": (32, 280, 65, 317), "sky": (415, 16, 487, 101),
    }),
    "slab-entry": ("slab.webp", "07745c21a41b688b82798d52822021615e14ad40804a92c1937b834dc52a343d", (500, 281), {
        "glass": (139, 82, 186, 108), "right": (313, 81, 353, 110),
        "landing": (227, 91, 275, 136), "brick": (283, 110, 300, 151), "door": (235, 191, 268, 239),
    }),
}


def camera(folder, name):
    report = json.loads((folder / "angles.json").read_text())
    if report["errors"]:
        raise ValueError(report["errors"])
    row = next(r for r in report["records"] if r["id"] == name)
    return {k: row[k] for k in ("live", "eye", "weather", "hour", "width", "height")}


def compare(before, after):
    for name, (filename, sha, size, boxes) in VIEWS.items():
        path = Path(__file__).resolve().parents[1] / "references" / "pravdy" / filename
        if digest(path) != sha:
            raise ValueError(f"Reference changed: {path}")
        if camera(before, name) != camera(after, name):
            raise ValueError(f"Camera changed: {name}")
        photo = Image.open(path)
        samples = []
        for folder in (None, before, after):
            image = Image.open(folder / f"{name}.png") if folder else photo
            frame = ImageOps.fit(image.convert("RGB"), size)
            samples.append(np.array([np.asarray(frame.crop(box)).mean(axis=(0, 1)) for box in boxes.values()]))
            if folder:
                error = np.abs(samples[-1] - samples[0]).mean()
                print(f"{name} {folder.name} RGB MAE {error:.2f} SSIM {measure(photo, image)[-1]:.5f}")
        for i, label in enumerate(boxes):
            print(label, *(row[i].round().astype(int).tolist() for row in samples))


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    args = parser.parse_args()
    compare(args.before, args.after)
