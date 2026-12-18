"""Compare repeated dark window openings in registered street elevations."""
import argparse
import hashlib
import json
import statistics
from pathlib import Path

from PIL import Image


def scan(path, profile, count):
    with Image.open(path) as source:
        if list(source.size) != profile["size"]:
            raise ValueError(f"{path}: wrong image size {source.size}")
        pixels = source.convert("L")
    left, right = profile["wall"]
    x0, y0, x1, y1 = profile["strip"]
    if not (0 <= left <= x0 < x1 <= right <= pixels.width and 0 <= y0 < y1 <= pixels.height):
        raise ValueError(f"{path}: strip outside wall or image")
    runs = []
    # Bridge thin mullions, but preserve the wider masonry piers between bays.
    for x in range(x0, x1):
        level = statistics.median(pixels.getpixel((x, y)) for y in range(y0, y1))
        if level >= profile["cutoff"]:
            continue
        if not runs or x - runs[-1][1] >= profile["gap"]:
            runs.append([x, x+1])
        else:
            runs[-1][1] = x+1
    spans = [(a, b) for a, b in runs if b-a >= profile["minimum"]]
    if len(spans) != count:
        raise ValueError(f"{path}: expected {count} openings, got {spans}")
    edges = [(edge-left)/(right-left) for pair in spans for edge in pair]
    width = statistics.median((b-a)/(right-left) for a, b in spans)
    return dict(image=str(path), pixels=spans, widthPercent=round(width*100, 2), edges=edges)


def measure(profile, reference, images):
    if hashlib.sha256(reference.read_bytes()).hexdigest() != profile["sha256"]:
        raise ValueError("Unexpected reference, check crop and source")
    source = scan(reference, profile["reference"], profile["count"])
    left, right = profile["reference"]["wall"]
    results = []
    for image in images:
        target = scan(image, profile["render"], profile["count"])
        delta = [abs(a-b)*(right-left) for a, b in zip(source["edges"], target["edges"])]
        target["meanEdgeErrorPx"] = round(statistics.mean(delta), 2)
        target["maxEdgeErrorPx"] = round(max(delta), 2)
        results.append(target)
    return dict(reference=source, renders=results)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", type=Path)
    parser.add_argument("reference", type=Path)
    parser.add_argument("images", type=Path, nargs="+")
    parser.add_argument("--max-mean", type=float, help="Limit on the final image in reference pixels")
    args = parser.parse_args()
    report = measure(json.loads(args.profile.read_text()), args.reference, args.images)
    print(json.dumps(report, indent=2))
    if args.max_mean is not None and report["renders"][-1]["meanEdgeErrorPx"] > args.max_mean:
        raise SystemExit("Inspect the last elevation, its bay alignment exceeded the configured limit")
