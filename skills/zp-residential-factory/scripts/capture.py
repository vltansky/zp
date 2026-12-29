"""Render external street poses with the QA harness. No imagery input required."""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess

from audit import ROOT, SKILL, external
from sightlines import camera_scenes


def poses(cameras, rings):
    for i, (row, scene) in enumerate(zip(cameras, camera_scenes(cameras, rings, {}), strict=True)):
        way, ref, (x, z), heading, hfov, width, _, _ = scene
        height = int(row["height"])
        pitch = float(row["pitch"])
        if not 100 <= height <= 4096 or width < 100 or not -89 < pitch < 89:
            raise ValueError(f"Invalid viewport or pitch: {way} {ref}")
        fov = math.degrees(2 * math.atan(math.tan(math.radians(hfov / 2)) * height / width))
        yield dict(key=f"frame{i:04d}", way=way, reference=ref, x=x, z=z,
                   heading=heading % 360, pitch=math.radians(pitch), fov=fov,
                   width=width, height=height)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("cameras", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--no-traffic", action="store_true",
                        help="Use the game traffic-off setting to inspect an obscured view")
    args = parser.parse_args()
    out = external(args.output)
    model = json.loads((args.run / "model.json").read_text())
    rings = {b["id"]: b["p"] for b in model}
    with args.cameras.open(encoding="utf-8-sig", newline="") as stream:
        requests = list(poses(list(csv.DictReader(stream)), rings))
    out.mkdir(parents=True)
    subprocess.run(["node", str(SKILL / "scripts/capture.mjs")], cwd=ROOT, check=True,
                   input=json.dumps(dict(directory=str(out), poses=requests, traffic=not args.no_traffic,
                                         chromium=str(args.chromium.resolve()) if args.chromium else None)),
                   text=True)


if __name__ == "__main__":
    main()
