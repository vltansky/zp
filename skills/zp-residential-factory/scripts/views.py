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


def _side(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def _inside(p, ring):
    hit = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (
            by - ay
        ) + ax:
            hit = not hit
    return hit


REACHES = (36, 30, 24, 42, 50, 18)


def bounds(outlines):
    """Index the resolved World once, including long walls with distant corners."""
    for b in outlines:
        if len(b["p"]) >= 3:
            x, y = zip(*b["p"])
            yield b["id"], min(x), max(x), min(y), max(y), b["p"]


def nearby(index, way, view):
    x, y = view["x"], view["y"]
    r = max(REACHES)
    return [
        ring for i, left, right, top, bottom, ring in index
        if i != way and left <= x + r and right >= x - r and top <= y + r and bottom >= y - r
    ]


def stand(view, rings):
    """Move a camera along its axis until no other outline hides the block.

    rings are the neighbouring footprints without the block itself. Trees and
    fences are unknown here, so an open view is still only a hint.
    """
    aim = view["x"], view["y"]
    for reach in REACHES:
        p = aim[0] + view["dx"] * reach, aim[1] + view["dy"] * reach
        clear = not any(
            _inside(p, r)
            or any(
                _side(p, aim, a) * _side(p, aim, b) < 0
                and _side(a, b, p) * _side(a, b, aim) < 0
                for a, b in zip(r, r[1:] + r[:1])
            )
            for r in rings
        )
        if clear:
            return dict(
                view,
                lon=35.11 + p[0] / 74800,
                lat=47.85 - p[1] / 111180,
                reach=reach,
                open=True,
            )
    return dict(view, reach=36, open=False)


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
