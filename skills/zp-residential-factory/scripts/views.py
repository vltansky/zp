"""Stable wall axes for near-rectangular apartment slabs in ZP coordinates."""

import hashlib
import math


def key(way):
    return hashlib.sha256(str(way).encode()).hexdigest()[:6]


def rectangle(points):
    # A tight rectangular envelope has an edge parallel to a hull segment.
    # The family inventory is small, so consider all pairs including hull edges.
    options = []
    for j, (x, y) in enumerate(points):
        for a, b in points[:j]:
            length = math.hypot(a - x, b - y)
            if not length:
                continue
            u, v = (a - x) / length, (b - y) / length
            along = [u * i + v * k for i, k in points]
            across = [-v * i + u * k for i, k in points]
            w = max(along) - min(along)
            h = max(across) - min(across)
            if w < h:
                continue
            m = (max(along) + min(along)) / 2
            n = (max(across) + min(across)) / 2
            sign = -1 if u < 0 or (u == 0 and v < 0) else 1
            options.append(
                (w * h, w, h, sign * u, sign * v, m * u - n * v, m * v + n * u)
            )
    if not options:
        raise ValueError("Empty footprint")
    area, w, h, u, v, x, y = min(options)
    fill = (
        abs(
            sum(
                a * d - b * c for (a, b), (c, d) in zip(points, points[1:] + points[:1])
            )
        )
        / 2
    )
    if h < 1 or w < 1.3 * h or fill < area * 0.9:
        raise ValueError("Inspect non-slab footprint separately")
    return x, y, u, v


def cameras(building):
    x, y, u, v = rectangle(building["p"])
    for sign, side in [(1, "A"), (-1, "B")]:
        dx, dy = -v * sign, u * sign
        yield dict(
            key=key(building["id"]) + side,
            x=x,
            y=y,
            dx=dx,
            dy=dy,
            lon=35.11 + (x + dx * 36) / 74800,
            lat=47.85 - (y + dy * 36) / 111180,
            heading=math.degrees(math.atan2(-dx, dy)) % 360,
        )
