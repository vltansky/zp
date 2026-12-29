"""Measure independent entrance points against the audited outline and door slots."""
import argparse
import csv
import json
import math
from pathlib import Path

from audit import bay_rows, external, save_csv
from sightlines import boundary


def project(x, z, edge):
    i, (ax, az), (bx, bz), sign = edge
    dx, dz = bx - ax, bz - az
    length = math.hypot(dx, dz)
    along = ((x - ax) * dx + (z - az) * dz) / length
    scale = min(1, max(0, along / length))
    distance = math.hypot(x - ax - scale * dx, z - az - scale * dz)
    outward = math.degrees(math.atan2(sign * dz, sign * dx)) % 360
    return distance, i, along, length, outward


def compare(model, observations):
    buildings = {b["id"]: b for b in model}
    seen = set()
    for row in observations:
        way, ref = int(row["way"]), row["reference"].strip()
        x, z, azimuth = (float(row[k]) for k in ("x", "z", "azimuth"))
        if (way not in buildings or not ref or (way, ref) in seen or
                not all(map(math.isfinite, (x, z, azimuth))) or not 0 <= azimuth < 360):
            raise ValueError(f"Invalid or repeated observation: {way} {ref}")
        seen.add((way, ref))
        building = buildings[way]
        edges = sorted(project(x, z, edge) for edge in boundary(building["p"]))
        if len(edges) < 3:
            raise ValueError(f"Degenerate outline: {way}")
        distance, index, along, length, normal = edges[0]
        angle = abs((normal - azimuth + 180) % 360 - 180)
        # Use the same outline segment, never a nearer door around a corner.
        doors = sorted(math.hypot(x - bay["x"], z - bay["z"])
                       for bay in bay_rows([building]) if bay["door"] and bay["edge"] == index)
        yield dict(way=way, reference=ref, edge=index, distance_m=round(distance, 4),
                   next_edge_gap_m=round(edges[1][0] - distance, 4), along_m=round(along, 4),
                   length_m=round(length, 4), normal_deg=round(normal, 4) % 360,
                   delta_deg=round(angle, 4), door_slots=len(doors),
                   nearest_axis_m=round(doors[0], 4) if doors else "")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("observations", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    model = json.loads((args.run / "model.json").read_text())
    with args.observations.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(compare(model, csv.DictReader(stream)))
    if not rows:
        parser.error("No observations to compare")
    save_csv(external(args.output), rows)


if __name__ == "__main__":
    main()
