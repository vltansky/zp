"""Match viewing directions between a game frame and an upright angular crop."""
import argparse
import csv
import math
from pathlib import Path

from audit import external, save_csv


def register(rows, *, inverse=False):
    seen = set()
    for r in rows:
        key = tuple(str(r[k] if r[k] is not None else "").strip() for k in ("way", "reference", "point"))
        if not all(key) or key in seen:
            raise ValueError(f"Invalid or repeated point: {key}")
        seen.add(key)
        w, h, a, b = (int(r[k]) for k in ("samples", "height", "photo_width", "photo_height"))
        yaw, pitch, field, az, tilt, span, x, y = vals = tuple(float(r[k]) for k in (
            "heading", "pitch", "hfov", "photo_heading", "photo_pitch", "photo_hfov", "column", "row"))
        if (min(w, h, a, b) < 1 or not all(map(math.isfinite, vals)) or
                not 0 < field < 180 or not 0 < span <= 360 or abs(pitch) >= 90 or
                abs(tilt) + span * b / (2 * a) > 90):
            raise ValueError(f"Invalid camera pair: {key}")
        iw, ih, ow, oh = (a, b, w, h) if inverse else (w, h, a, b)
        if not (-.5 <= x < iw - .5 and -.5 <= y < ih - .5):
            raise ValueError(f"Point outside input: {key}")
        f = w / (2 * math.tan(math.radians(field / 2)))
        c, s = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
        turn = yaw % 360 - az % 360
        dx, dy = x + .5 - iw / 2, ih / 2 - y - .5
        if inverse:
            bearing = math.radians(dx * span / a - turn)
            elevation = math.radians(tilt + dy * span / a)
            right = math.cos(elevation) * math.sin(bearing)
            forward = math.cos(elevation) * math.cos(bearing)
            up = math.sin(elevation)
            depth = forward * c + up * s
            if depth <= 1e-12:
                yield dict(r, matched_column="", matched_row="", status="behind")
                continue
            u, v = f * right / depth, f * (up * c - forward * s) / depth
        else:
            forward, up = f * c - dy * s, f * s + dy * c
            bearing = math.degrees(math.atan2(dx, forward)) + turn
            elevation = math.degrees(math.atan2(up, math.hypot(dx, forward)))
            u, v = ((bearing + 180) % 360 - 180) * a / span, (elevation - tilt) * a / span
        px, py = ow / 2 + u, oh / 2 - v
        inside = 0 <= px < ow and 0 <= py < oh
        yield dict(r, matched_column=round(px - .5, 6), matched_row=round(py - .5, 6),
                   status="inside" if inside else "outside")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("points", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--inverse", action="store_true", help="Map photo points to game pixels")
    args = parser.parse_args()
    with args.points.open(encoding="utf-8-sig", newline="") as stream:
        try:
            rows = list(register(csv.DictReader(stream), inverse=args.inverse))
        except (KeyError, ValueError, TypeError) as exc:
            parser.error(str(exc))
    if not rows:
        parser.error("No points supplied")
    save_csv(external(args.output), rows)


if __name__ == "__main__":
    main()
