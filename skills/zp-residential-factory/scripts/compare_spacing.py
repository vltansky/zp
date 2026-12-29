"""Compare a photographed stair with every standard entrance of its building."""

import argparse
import csv
import json
import re
from pathlib import Path

from audit import external, save_csv, spacing_rows


def parse_interval(value, way, ref):
    """An exact count, inclusive interval or lower bound, without enumeration."""
    match = re.fullmatch(r"(\d+)(?:-(\d+)|(\+))?", value)
    if match:
        count, end, plus = match.groups()
        low = int(count)
        high = None if plus else int(end or count)
        if (high is None and low > 0) or (high is not None and high >= low):
            return low, high
    raise ValueError(f"Invalid {value} for {way} {ref}")


def classify(rows, expected):
    """Return compatible calls and calls we cannot exclude, in call order."""
    bounds = {field: (v, v) if isinstance(v, int) else v for field, v in expected.items()}
    compatible, uncertain = [], []
    for row in rows:
        pairs = [(row.get(field), value) for field, value in bounds.items()]
        if any(actual is not None and (actual < low or (high is not None and actual > high))
               for actual, (low, high) in pairs):
            continue
        group = uncertain if any(actual is None for actual, _ in pairs) else compatible
        group.append(str(row["call_index"]))
    return " ".join(compatible), " ".join(uncertain)


def compare(model, observations):
    buildings = {b["id"]: b for b in model}
    seen = set()
    for r in observations:
        way = int(r["way"])
        ref = r["reference"].strip()
        if not ref or (way, ref) in seen or way not in buildings:
            raise ValueError(f"Missing reference, duplicate observation or unknown way: {way} {ref}")
        seen.add((way, ref))
        expected = {}
        for field in ("left_windows", "right_windows"):
            value = r[field].strip()
            if value not in ("", "?"):
                expected[field] = parse_interval(value, way, ref)
        calls = list(spacing_rows([buildings[way]]))
        matches, unknown = classify(calls, expected) if expected else ("", "")
        if not expected or not calls:
            status = "unscored"
        elif matches:
            status = "compatible"
        elif unknown:
            status = "unresolved"
        else:
            status = "different"
        yield dict(way=way, reference=ref, left_windows=r["left_windows"],
                   right_windows=r["right_windows"], calls=len(calls),
                   compatible_calls=matches, unresolved_calls=unknown, status=status)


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
