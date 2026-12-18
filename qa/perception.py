"""Measure fixed camera captures against separately held reference photographs."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
import PIL
from PIL import Image, ImageOps
import scipy
from scipy.ndimage import gaussian_filter

QA = Path(__file__).resolve().parent
OUTPUT = QA.parent / "dist"
CAPTURES = OUTPUT / "comparison"

# Some source articles contain several photos of one site. Pin the exact reviewed
# frames so a different crop or image cannot silently replace the baseline.
FRAMES = {
    "dovzhenko": ("dovzhenko.jpg", "36aa6b6555d16939b14ee429b3dc74a78c10770fc460f7abfff1afaebfbb1114"),
    "city-hall": ("city-hall.jpg", "51091ce7a57dc6b1bbb37790c07fe1b5615ab661af25054fa889bbcb2a6c2e10"),
    "metalurh": ("metalurh.jpg", "3c037270ee2e6a8658c135665d01dcef14d0a78be08146f3b5664f335c66b11d"),
    "festival": ("festival.jpg", "49fc16dd3ff8b2f18a4a9f949248a6e354a9400f9e82ec2671bab1b4f9aaa8f9"),
    "circus": ("circus.jpg", "949acc7a4ebb8a40354ec7d919f071e09c5c770146ae9944d408dc6d6ff5f80e"),
    "home": ("home.jpg", "a3698bfc66f3c219873a1cae6d804b32fa0045fc31731a83b7ca7e579a7dd52f"),
    "alef": ("alef3.jpg", "d63ef65f9301d8cc9b2dfc8fa044d9033b0649775e53859561598a398d448486"),
    "zieit": ("zie5.jpg", "750dedf1772bfbf2904137dc5717a0ed7502bb21e65c08ff7ccbced655c46229"),
    "damba": ("damba4.jpg", "e421e9c111ea3cdd7442c9a07cdc1d55d13ecaf1ec6d5ee2cbe9a86842374bd8"),
    "april": ("april7.jpg", "637f19ca12b22e832e76329d4eec337a9c5b3025965b277d7e099648e554990f"),
    "bulvar": ("clock.jpg", "87fea331e6fd8f876234ac03565848836d74f9c33ce0ce8e65799bb1b159f5c4"),
    "balka": ("balka6.jpg", "c06ae82e7d7935479472079999685d0f3907516c4679f0e0c6a7823ef93fb4fa"),
    "college": ("college3.jpg", "83efedf863c16fb57e807c76add06a0f25ca7c59d64798fc9a1303e046551acc"),
    "station": ("station2.jpg", "e220b391d801c24b633134d81d3994bdcdd6880ecbf48540424b0958a2f1c45b"),
    "island": ("sich.jpg", "b2af929e7b7ea719030ac9cec6fb23dab9fea15ef947ab7ba6f5fc7c707fd56b"),
}


def ssim(a, b):
    def blur(x):
        return gaussian_filter(x, sigma=1.5, radius=5)

    a, b = np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)
    ma, mb = blur(a), blur(b)
    va, vb = blur(a*a) - ma*ma, blur(b*b) - mb*mb
    cov = blur(a*b) - ma*mb
    c1, c2 = (0.01*255)**2, (0.03*255)**2
    luminance = (2*ma*mb + c1) / (ma*ma + mb*mb + c1)
    structure = (2*cov + c2) / (va + vb + c2)
    # Only windows fully contained in the frame count, avoiding padded edges.
    return (luminance * structure)[5:-5, 5:-5].mean()


def measure(photo, render):
    scores = []
    for side in (256, 128, 64):
        size = tuple(round(v*side/max(render.size)) for v in render.size)
        a, b = (ImageOps.fit(i.convert("L"), size, Image.Resampling.LANCZOS)
                for i in (photo, render))
        scores.append(ssim(a, b))
    return [*scores, np.mean(scores)]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def permits(view, metric):
    # An incident frame must never reward a reconstruction for reproducing
    # damage. Only explicitly reviewed features can supply measurements.
    evidence=view.get("evidence")
    return evidence is None or metric in evidence.get("allow",[])


def report(references):
    poses = json.loads((CAPTURES / "poses.json").read_text())
    cameras = json.loads((QA / "cameras.json").read_text())
    records = {r["id"]: r for r in poses["records"]}
    # A new destination can precede its first reviewed photo. Still require
    # its real camera and every previously pinned reference in the capture.
    if (poses.get("errors") or not FRAMES.keys() <= records.keys()
            or len(poses["records"]) != len(records)
            or len(cameras) != len(records) or {c["id"] for c in cameras} != records.keys()):
        raise ValueError("Capture set incomplete or invalid. Run pnpm run compare.")
    rows = []
    for camera in cameras:
        key = camera["id"]
        record = records[key]
        target = [camera[k] for k in ("x", "z", "yaw", "pitch", "fov")]
        if (not record["free"] or record["contextLost"] or record["live"][:5] != target
                or any(record[k] != v for k, v in camera.items())):
            raise ValueError(f"Stale or invalid pose for {key}. Run pnpm run compare.")
        if key not in FRAMES:
            rows.append(f"| [{record['name']}](../dist/comparison/{key}.png) | "
                        f"[{camera['credit']}]({camera['source']}) | No pinned photo | — | — | — | — |")
            continue
        filename, expected = FRAMES[key]
        source = references / filename
        if not source.is_file() or digest(source) != expected:
            raise ValueError(f"Missing or different reference {source}. Check {camera['source']}")
        with Image.open(source) as photo, Image.open(CAPTURES / f"{key}.png") as shot:
            if shot.size != (record["width"], record["height"]):
                raise ValueError(f"Wrong capture dimensions for {key}. Run pnpm run compare.")
            values = (" | ".join(f"{v:.4f}" for v in measure(photo, shot))
                      if permits(camera,"wholeFrame") else "— | — | — | —")
            credit = ("Николай Мазепа, 2008, public domain" if key == "island" else camera["credit"])
            rows.append(f"| [{record['name']}](../dist/comparison/{key}.png) | "
                        f"[{credit}]({record['source']}) | `{filename}` {photo.width}×{photo.height} | {values} |")
    game = OUTPUT / "Zaporizhzhia.html"
    if game.exists() and digest(game) != poses["sha256"]:
        print("The game has changed since capture. Run pnpm run compare to refresh.", file=sys.stderr)
    return f"""# Fixed-view image comparisons

Each row links a browser capture and its photographic source. Compare revisions of the **same view**. A higher value means closer agreement between corresponding grayscale patches. Identical frames give 1. These values cannot establish realism, geographic accuracy or which place looks most faithful.

| Browser view | Photo credit or source | Local reference | 256 px | 128 px | 64 px | Mean |
|---|---|---|---:|---:|---:|---:|
{chr(10).join(rows)}

## Reading the differences

The [camera settings](cameras.json) approximate historical viewpoints. Small changes in the lens, crop, foliage, shadows and traffic can dominate the score. Large matching sky regions can raise it even with incorrect architecture. Colour is excluded. Use the [visual checks](../docs/realism.md) to judge actual details.

The station's square source loses the top and bottom margins in the wider game frame. The college view is closer to avoid a tree. The view along Дамба is approximate and Балка remains a tentative identification. The Alef photo shows a damaged fence. Full-frame scoring is disabled. Only the intact window rhythm is measured in the facade report.

## Repeating the measurements

Run `pnpm run compare && python3 qa/perception.py --write` from the project directory. Photographs remain outside the distribution in the workspace's `references` folder. Supply `--references PATH` for another local folder with identical files. The script checks their SHA-256 fingerprints and the recorded poses before updating this file.

Each frame is converted to 8-bit grayscale, centre-cropped to the render aspect and resampled with Lanczos at three long-edge sizes. Each column uses [Wang et al.'s SSIM](https://ece.uwaterloo.ca/~z70wang/research/ssim/) with an 11×11 Gaussian window, σ = 1.5, population moments, K₁ = 0.01 and K₂ = 0.03. The five-pixel border is excluded. The last column is the arithmetic mean of three independent scores. This differs from the weighted MS-SSIM algorithm. No alignment search or exposure correction is applied.

[Capture manifest](../dist/comparison/poses.json) · {poses['weather']} · hour {poses['hour']} · quality {poses['quality']} · game SHA-256 `{poses['sha256']}`

Pillow {PIL.__version__} · NumPy {np.__version__} · SciPy {scipy.__version__}
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--references", type=Path, default=QA.parent / "references")
    parser.add_argument("--write", action="store_true", help="Update the adjacent PERCEPTION.md")
    args = parser.parse_args()
    try:
        result = report(args.references)
        if args.write:
            path = QA / "PERCEPTION.md"
            path.write_text(result, encoding="utf-8")
            print(f"Measured {len(FRAMES)} pairs. Wrote {path}")
        else:
            print(result, end="")
    except (OSError, ValueError, KeyError) as error:
        parser.error(str(error))
