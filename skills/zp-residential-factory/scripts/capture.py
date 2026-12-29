"""Render external street poses with the QA harness. No imagery input required."""
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess

from audit import ROOT, SKILL, external
from sightlines import camera_scenes, neighbour_rings, rendered_scene


def capture_rings(run, *, rendered=False, neighbours=False):
    if neighbours and not rendered:
        raise ValueError("--neighbours requires --rendered")
    model = json.loads((run / "model.json").read_text())
    if not rendered:
        return {b["id"]: b["p"] for b in model}
    snapshot = run / "context.json"
    if not snapshot.is_file():
        raise ValueError("--rendered requires an audit with --context")
    buildings, rings = rendered_scene(model, json.loads(snapshot.read_text()))
    return neighbour_rings(buildings) if neighbours else rings


def poses(cameras, rings):
    for i, (row, scene) in enumerate(zip(cameras, camera_scenes(cameras, rings, {}), strict=True)):
        way, ref, (x, z), heading, hfov, width, _, _ = scene
        height = int(row["height"])
        pitch = float(row["pitch"])
        if not 100 <= height <= 4096 or width < 100 or not -89 < pitch < 89:
            raise ValueError(f"Invalid viewport or pitch: {way} {ref}")
        fov = math.degrees(2 * math.atan(math.tan(math.radians(hfov / 2)) * height / width))
        lens = {}
        if row.get("eye_m", "").strip():
            eye = float(row["eye_m"])
            if not .22 <= eye <= 85 or abs(math.radians(pitch)) > 1.54:
                raise ValueError(f"Outside photo mode limits: {way} {ref}")
            lens["eye_m"] = eye
        yield dict(key=f"frame{i:04d}", way=way, reference=ref, x=x, z=z,
                   heading=heading % 360, pitch=math.radians(pitch), fov=fov,
                   width=width, height=height, **lens)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("cameras", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--no-traffic", action="store_true",
                        help="Use the game traffic-off setting to inspect an obscured view")
    parser.add_argument("--rendered", action="store_true", help="Validate poses on render rings from a context audit")
    parser.add_argument("--neighbours", action="store_true", help="Allow unique targets outside the rendered inventory")
    args = parser.parse_args()
    out = external(args.output)
    try:
        rings = capture_rings(args.run, rendered=args.rendered, neighbours=args.neighbours)
    except ValueError as exc:
        parser.error(str(exc))
    with args.cameras.open(encoding="utf-8-sig", newline="") as stream:
        requests = list(poses(list(csv.DictReader(stream)), rings))
    out.mkdir(parents=True)
    subprocess.run(["node", str(SKILL / "scripts/capture.mjs")], cwd=ROOT, check=True,
                   input=json.dumps(dict(directory=str(out), poses=requests, traffic=not args.no_traffic,
                                         chromium=str(args.chromium.resolve()) if args.chromium else None)),
                   text=True)


if __name__ == "__main__":
    main()
