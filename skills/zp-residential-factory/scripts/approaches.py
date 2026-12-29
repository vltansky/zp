"""Screen both long faces for nearby mapped access, without using the generated doors."""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path

from audit import ROOT, external, save_csv
from views import cameras

KINDS = {"service": "lane", **dict.fromkeys(("footway", "pedestrian", "steps", "path"), "path"),
         **dict.fromkeys(("residential", "secondary", "primary", "tertiary", "trunk"), "street")}
FIELDS = ("way", "skipped") + tuple(
    f"{kind}_{suffix}" for kind in ("lane", "street", "path")
    for suffix in ("A", "B", "ids_A", "ids_B", "vote")
) + ("combined",)


def grid(roads):
    cells = defaultdict(list)
    for road in roads:
        kind = KINDS.get(road["type"])
        if not kind or road["id"] <= 0 or road.get("bridge"):
            continue
        for (x, z), (a, b) in zip(road["p"], road["p"][1:]):
            m, n = a - x, b - z
            length = math.hypot(m, n)
            if length < 2:
                continue
            segment = x, z, m, n, length, kind, road["id"]
            for i in range(math.floor(min(x, a) / 64), math.floor(max(x, a) / 64) + 1):
                for j in range(math.floor(min(z, b) / 64), math.floor(max(z, b) / 64) + 1):
                    cells[i, j].append(segment)
    return cells


def hits(cells, x, z, u, v):
    # A point can hit multiple segments or grid cells. Count it once per class.
    for i in range(math.floor((x - 32) / 64), math.floor((x + 32) / 64) + 1):
        for j in range(math.floor((z - 32) / 64), math.floor((z + 32) / 64) + 1):
            for a, b, m, n, length, kind, ref in cells.get((i, j), ()):
                f = min(1, max(0, ((x - a) * m + (z - b) * n) / length**2))
                dx, dz = a + f * m - x, b + f * n - z
                d = math.hypot(dx, dz)
                if d < 1 or dx * u + dz * v < .8 * d:
                    continue
                if kind != "path" and abs(m * u + n * v) > .5 * length:
                    continue
                if ((kind == "lane" and 3 <= d <= 18) or (kind == "path" and d <= 9)
                        or (kind == "street" and d <= 32)):
                    yield kind, ref


def approaches(model, roads):
    cells = grid(roads)
    for building in model:
        p = building["p"]
        row = dict(way=building["id"])
        if len(p) != 4:
            yield dict(row, skipped="footprint")
            continue
        try:
            both = list(cameras(building))
        except ValueError:
            yield dict(row, skipped="ambiguous axis")
            continue
        for side, view in zip("AB", both):
            u, v = view["dx"], view["dy"]
            (a, b), (c, d) = sorted(p, key=lambda q: q[0] * u + q[1] * v)[-2:]
            samples, ids = defaultdict(set), defaultdict(set)
            for step in range(1, 10):
                t = step / 10
                x, z = a * (1 - t) + c * t, b * (1 - t) + d * t
                for kind, ref in hits(cells, x, z, u, v):
                    samples[kind].add(step)
                    ids[kind].add(ref)
            for kind in ("lane", "street", "path"):
                row[f"{kind}_{side}"] = len(samples[kind])
                row[f"{kind}_ids_{side}"] = " ".join(map(str, sorted(ids[kind])))
        for kind in ("lane", "street", "path"):
            a, b = row[kind + "_A"], row[kind + "_B"]
            if kind == "street":
                a, b = b, a
            row[kind + "_vote"] = ("A" if a > b else "B") if max(a, b) >= 6 and min(a, b) <= 2 else ""
        signals = {row["lane_vote"], row["street_vote"]} - {""}
        row["combined"] = "conflict" if len(signals) > 1 else next(iter(signals), "")
        yield row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--roads", type=Path, default=ROOT / "data/city.json")
    args = parser.parse_args()
    model = json.loads((args.run / "model.json").read_text())
    roads = json.loads(args.roads.read_text())["roads"]
    save_csv(external(args.output), approaches(model, roads), FIELDS)


if __name__ == "__main__":
    main()
