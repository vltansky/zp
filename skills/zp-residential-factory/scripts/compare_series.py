"""Screen repeated features on a north-up plan. No imagery or document counts."""
import argparse
import csv
import json
import math
from pathlib import Path

from audit import external, save_csv
from sightlines import boundary, first_hit, project, rendered_scene


def series(rings, observations, padding):
    if not math.isfinite(padding) or padding < 0:
        raise ValueError("Invalid padding in metres")
    seen = set()
    for row in observations:
        way, ref = int(row["way"]), row["reference"].strip()
        width, height = int(row["width"]), int(row["height"])
        x, z, scale = (float(row[key]) for key in ("x", "z", "m_per_px"))
        if (not ref or way not in rings or (way, ref) in seen or min(width, height) <= 0
                or not all(map(math.isfinite, (x, z, scale))) or scale <= 0):
            raise ValueError(f"Invalid or repeated plan: {way} {ref}")
        seen.add((way, ref))
        ring = rings[way]
        edges = list(boundary(ring))
        if not edges:
            raise ValueError(f"Degenerate footprint: {way}")
        # Anchor to a single axis even if features near a corner are closer to the end wall.
        index, a, b, _ = max(edges, key=lambda e: math.dist(e[1], e[2]))
        length = math.dist(a, b)
        ux, uz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
        clearance = min(min(width * scale / 2 - abs(px - x), height * scale / 2 - abs(pz - z))
                        for px, pz in ring)
        points = []
        remote = False
        for pair in row["centres"].split():
            u, v = map(float, pair.split(","))
            if not 0 <= u < width or not 0 <= v < height:
                raise ValueError(f"Point outside plan: {way} {ref}")
            px, pz = x + (u - width / 2) * scale, z + (v - height / 2) * scale
            dx, dz = px - a[0], pz - a[1]
            nearest = min(project(px, pz, edge) for edge in edges)
            if nearest[0] > 3 and first_hit((px, pz), (1, 0), ring) != 0:
                remote = True
            points.append((dx * ux + dz * uz, dz * ux - dx * uz, nearest[1]))
        points.sort()
        gaps = [b[0] - a[0] for a, b in zip(points, points[1:])]
        cross = [p[1] for p in points]
        spread = max(cross) - min(cross) if cross else None
        walls = sorted({p[2] for p in points})
        if clearance <= padding:
            status = "clipped"
        elif remote:
            status = "remote"
        elif not gaps:
            status = "insufficient"
        elif spread > 5:
            status = "spread"
        elif min(gaps) < 18 or max(gaps) > 31:
            status = "spacing"
        else:
            status = "candidate"
        # Signed distances preserve projection beyond the chosen edge.
        start = points[0][0] if points else None
        end = length - points[-1][0] if points else None
        yield dict(way=way, reference=ref, axis=index, length_m=round(length, 3),
                   clearance_m=round(clearance, 3), points=len(points),
                   gaps_m=" ".join(str(round(v, 3)) for v in gaps),
                   spread_m=round(spread, 3) if cross else "",
                   nearest_edges=" ".join(map(str, walls)), status=status,
                   start_m=round(start, 3) if points else "",
                   end_m=round(end, 3) if points else "",
                   uncovered_end=max(start, end) >= min(gaps) if status == "candidate" else "")
    if not seen:
        raise ValueError("Empty plan file")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("plans", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--padding", type=float, default=10, help="Minimum margin in metres")
    args = parser.parse_args()
    output = external(args.output)
    model = json.loads((args.run / "model.json").read_text())
    _, rings = rendered_scene(model, json.loads((args.run / "context.json").read_text()))
    with args.plans.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(series(rings, csv.DictReader(stream), args.padding))
    save_csv(output, rows)


if __name__ == "__main__":
    main()
