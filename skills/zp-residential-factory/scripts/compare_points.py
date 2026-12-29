"""Measure independent entrance points against the audited outline and door slots."""
import argparse
from collections import defaultdict
import csv
import json
import math
from pathlib import Path

from audit import bay_rows, external, save_csv
from sightlines import boundary, project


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


def alignment(points, slots, tolerance, shift):
    """Maximum distinct along-wall matches, then smallest absolute translation."""
    if not all(math.isfinite(n) and n >= 0 for n in (tolerance, shift)):
        raise ValueError("Tolerance and shift must be finite and non-negative")
    points, slots = sorted(points), sorted(slots)

    def count(offset):
        # Neither a point nor an axis can be used twice. The first feasible
        # pair can always replace the first pair of an optimal ordered match.
        j = hits = 0
        for p in points:
            while j < len(slots) and slots[j] - p < offset - tolerance - 1e-9:
                j += 1
            if j < len(slots) and slots[j] - p <= offset + tolerance + 1e-9:
                hits += 1
                j += 1
        return hits

    # A match exists on a closed interval of translations. The optimum
    # closest to zero lies at zero or the nearer endpoint of one interval.
    fixed = count(0)
    best = fixed, 0.0
    if fixed < min(len(points), len(slots)) and shift:
        offsets = {s - p - math.copysign(tolerance, s - p)
                   for p in points for s in slots if tolerance < abs(s - p) <= shift + tolerance + 1e-9}
        for offset in sorted(offsets, key=lambda t: (abs(t), t)):
            hits = count(offset)
            if hits > best[0]:
                best = hits, offset
                if hits == min(len(points), len(slots)):
                    break
    return fixed, *best


def layouts(model, rows):
    buildings = {b["id"]: b for b in model}
    groups = defaultdict(list)
    for row in rows:
        groups[row["way"], row["edge"]].append((row["along_m"], row["reference"]))
    for (way, index), points in sorted(groups.items()):
        building = buildings[way]
        edge = next(e for e in boundary(building["p"]) if e[0] == index)
        slots = [round(project(b["x"], b["z"], edge)[2], 4)
                 for b in bay_rows([building]) if b["door"] and b["edge"] == index]
        yield way, index, sorted(points), sorted(slots), round(math.dist(edge[1], edge[2]), 4)


def ordered(model, rows):
    """Pair screened positions by rank on a complete segment without fitting a shift."""
    for way, index, points, slots, length in layouts(model, rows):
        positions = [x for x, _ in points]
        if len(set(positions)) != len(points) or len(set(slots)) != len(slots):
            status = "coincident"
        elif any(x < 0 or x > length for x in positions + slots):
            status = "outside"
        elif len(points) != len(slots):
            status = "count"
        else:
            status = "paired"
        for rank, (x, ref) in enumerate(points, 1):
            slot = equal = error = baseline = ""
            if status == "paired":
                slot = slots[rank - 1]
                equal = round(length * (rank - 0.5) / len(points), 4)
                error = round(abs(x - slot), 4)
                baseline = round(abs(x - equal), 4)
            yield dict(way=way, edge=index, reference=ref, observations=len(points),
                       slots=len(slots), status=status, rank=rank, length_m=length,
                       along_m=x, slot_m=slot, equal_m=equal, error_m=error,
                       equal_error_m=baseline)


def runs(model, rows, tolerance, shift):
    for way, index, observations, slots, _ in layouts(model, rows):
        points = [x for x, _ in observations]
        fixed, hits, offset = alignment(points, slots, tolerance, shift)
        yield dict(way=way, edge=index, observations=len(points), slots=len(slots),
                   tolerance_m=tolerance, max_shift_m=shift, fixed_matches=fixed,
                   shifted_matches=hits, shift_m=round(offset, 9))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("observations", type=Path)
    parser.add_argument("output", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ordered", action="store_true",
                      help="Compare complete screened segments to door slots and equal spacing")
    mode.add_argument("--runs", nargs=2, type=float, metavar=("TOLERANCE_M", "MAX_SHIFT_M"),
                        help="Compare screened points to distinct slots per edge along its axis")
    args = parser.parse_args()
    model = json.loads((args.run / "model.json").read_text())
    with args.observations.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(compare(model, csv.DictReader(stream)))
    if not rows:
        parser.error("No observations to compare")
    if args.ordered:
        rows = list(ordered(model, rows))
    elif args.runs:
        rows = list(runs(model, rows, *args.runs))
    save_csv(external(args.output), rows)


if __name__ == "__main__":
    main()
