"""Flag repeated sequences in two address schedules without reassigning values."""
import argparse
import csv
import re
from collections import defaultdict
from pathlib import Path

from audit import external, save_csv


FIELDS = ("current_row", "earlier_row", "offset", "run_length",
          "current_address", "earlier_address", "vector")


def read_schedule(path):
    rows = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        data = csv.DictReader(stream)
        header = data.fieldnames or []
        if len(set(header)) != len(header) or not {"row", "address", "vector"} <= set(header):
            raise ValueError(f"{path}: expected row,address,vector")
        for r in data:
            address = (r["address"] or "").strip()
            vector = tuple((r["vector"] or "").split())
            number = (r["row"] or "").strip()
            if (None in r or not address or not re.fullmatch("[1-9][0-9]*", number)
                    or int(number) in rows or not vector
                    or not all(re.fullmatch("[0-9]+|-", v) for v in vector)):
                raise ValueError(f"{path}: invalid or repeated record at line {data.line_num}")
            rows[int(number)] = (address, vector)
    if not rows:
        raise ValueError(f"{path}: empty schedule")
    return rows


def windows(rows, width):
    positions = defaultdict(list)
    for i in rows:
        if all(j in rows for j in range(i, i + width)):
            seq = tuple(rows[j][1] for j in range(i, i + width))
            if len(set(seq)) >= 3:
                positions[seq].append(i)
    return {seq: starts[0] for seq, starts in positions.items() if len(starts) == 1}


def compare(earlier, current, width=4):
    if width < 4:
        raise ValueError("Need at least four consecutive rows")
    if len({len(v) for table in (earlier, current) for _, v in table.values()}) != 1:
        raise ValueError("Inconsistent vector sizes")
    old = windows(earlier, width)
    new = windows(current, width)
    forward, reverse = defaultdict(set), defaultdict(set)
    for seq in old.keys() & new.keys():
        for k in range(width):
            i, j = old[seq] + k, new[seq] + k
            forward[j].add(i)
            reverse[i].add(j)
    # Competing alignments (including unchanged records) break a run.
    pairs = {}
    for j, options in forward.items():
        if len(options) == 1:
            i, = options
            if len(reverse[i]) == 1 and i != j:
                pairs[j] = i
    for j in sorted(pairs):
        i = pairs[j]
        if pairs.get(j - 1) == i - 1:
            continue
        length = 1
        while pairs.get(j + length) == i + length:
            length += 1
        if length >= width:
            for k in range(length):
                address, vector = current[j + k]
                yield dict(current_row=j + k, earlier_row=i + k, offset=i - j,
                           run_length=length, current_address=address,
                           earlier_address=earlier[i + k][0], vector=" ".join(vector))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("earlier", "current", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--width", type=int, default=4)
    args = parser.parse_args()
    try:
        rows = list(compare(read_schedule(args.earlier), read_schedule(args.current), args.width))
        save_csv(external(args.output), rows, FIELDS)
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    print(f"Flagged {len(rows)} rows for review")


if __name__ == "__main__":
    main()
