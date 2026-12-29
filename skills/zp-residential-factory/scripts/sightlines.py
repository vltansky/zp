"""Screen candidate cameras against building outlines before rendering."""
import argparse
import csv
import json
import math
import subprocess
from collections import Counter, defaultdict
from itertools import product
from pathlib import Path
from audit import ROOT, SKILL, external, footprint_edge, save_csv, bay_rows

DISTANCES = (36, 31, 27, 23, 20, 17, 14)


def first_hit(origin, direction, ring):
    """Ray distance to a polygon, zero if inside or on its boundary."""
    x, y = origin
    u, v = direction
    inside = False
    nearest = math.inf
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        if (b > y) != (d > y) and a + (c - a) * (y - b) / (d - b) > x:
            inside = not inside
        j, k = c - a, d - b
        det = u * k - v * j
        cross = (a - x) * k - (b - y) * j
        if abs(det) < 1e-9:
            if abs(cross) < 1e-9 and (j or k):
                ends = [(a - x) * u + (b - y) * v, (c - x) * u + (d - y) * v]
                if max(ends) >= 0:
                    nearest = min(nearest, max(0, min(ends)))
            continue
        t = cross / det
        frac = (v * (a - x) - u * (b - y)) / det
        if t >= 0 and 0 <= frac <= 1:
            nearest = min(nearest, t)
    return 0 if inside else nearest


def cells(points):
    # Include long rings even when their first vertex is far from the camera.
    xs, ys = zip(*points)
    for i in range(math.floor(min(xs) / 64), math.floor(max(xs) / 64) + 1):
        for j in range(math.floor(min(ys) / 64), math.floor(max(ys) / 64) + 1):
            yield i, j


ADDRESS_FIELDS = ("way", "reference", "lon", "lat", "target_gap_m", "cover_ids", "status")


def coordinates(row):
    lon, lat = float(row["lon"]), float(row["lat"])
    if not -180 <= lon <= 180 or not -90 <= lat <= 90:
        raise ValueError("Invalid coordinates")
    return lon, lat, (lon - 35.11) * 74800, (47.85 - lat) * 111180


def locations(observations, rings):
    seen = set()
    for row in observations:
        way, ref = int(row["way"]), row["reference"].strip()
        lon, lat, x, z = coordinates(row)
        if way not in rings or not ref or (way, ref) in seen:
            raise ValueError(f"Invalid or repeated address: {way} {ref}")
        seen.add((way, ref))
        yield row, way, ref, lon, lat, x, z
    if not seen:
        raise ValueError("Empty location file")


def covering_ids(grid, x, z):
    cell = math.floor(x / 64), math.floor(z / 64)
    return sorted(b["id"] for b in grid.get(cell, {}).values()
                  if first_hit((x, z), (1, 0), b["p"]) == 0)


def address_points(observations, rings, grid):
    """Compare returned address locations, independently of camera or entrance pins."""
    for _, way, ref, lon, lat, x, z in locations(observations, rings):
        owners = covering_ids(grid, x, z)
        if way in owners:
            status = "target" if len(owners) == 1 else "overlap"
            gap = 0
        else:
            status = "other" if owners else "outside"
            gap = min((project(x, z, e)[0] for e in boundary(rings[way])), default=math.inf)
            if not math.isfinite(gap):
                raise ValueError(f"Degenerate target: {way}")
        yield dict(zip(ADDRESS_FIELDS, (
            way, ref, lon, lat, round(gap, 4), " ".join(map(str, owners)), status,
        )))


CATALOG_FIELDS = (*ADDRESS_FIELDS, "pin_uses")


def catalog_points(observations, rings, grid, radius=0):
    """Return every plausible inventory target, including competing nearby outlines."""
    if not math.isfinite(radius) or not 0 <= radius <= 100:
        raise ValueError("Expected catalog radius between 0 and 100 metres")
    pins = {}
    for row in observations:
        ref = row["reference"].strip()
        if not ref or ref in pins:
            raise ValueError(f"Invalid or repeated catalog reference: {ref}")
        pins[ref] = coordinates(row)
    if not pins:
        raise ValueError("Empty catalog")
    uses = Counter(pins.values())
    for ref, pin in pins.items():
        lon, lat, x, z = pin
        area = [(x - radius, z - radius), (x + radius, z + radius)]
        candidates = {b["id"] for cell in cells(area) for b in grid.get(cell, {}).values()
                      if b["id"] in rings}
        found = False
        for way in sorted(candidates):
            ring = rings[way]
            if first_hit((x, z), (1, 0), ring) != 0 and not any(
                    project(x, z, e)[0] <= radius for e in boundary(ring)):
                continue
            query = dict(way=way, reference=ref, lon=lon, lat=lat)
            result, = address_points([query], rings, grid)
            yield dict(result, pin_uses=uses[pin])
            found = True
        if not found:
            yield dict(way="", reference=ref, lon=lon, lat=lat, target_gap_m="",
                       cover_ids=" ".join(map(str, covering_ids(grid, x, z))),
                       status="no_candidate", pin_uses=uses[pin])


def project(x, z, edge):
    i, (ax, az), (bx, bz), sign = edge
    dx, dz = bx - ax, bz - az
    length = math.hypot(dx, dz)
    along = ((x - ax) * dx + (z - az) * dz) / length
    scale = min(1, max(0, along / length))
    distance = math.hypot(x - ax - scale * dx, z - az - scale * dz)
    outward = math.degrees(math.atan2(sign * dz, sign * dx)) % 360
    return distance, i, along, length, outward


MARKER_FIELDS = (
    "way", "reference", "target_wall_m", "nearest", "distance_m", "runner_up",
    "margin_min_m", "edge", "edge_gap_m", "normal_deg", "delta_deg", "status",
)


def map_walls(snapshot, inventory):
    """Read closed building ways from a local Overpass out geom response."""
    if snapshot.get("remark"):
        raise ValueError("Incomplete Overpass response")
    buildings = []
    rings = dict.fromkeys(inventory)
    seen = set()
    for way in snapshot["elements"]:
        if way["type"] != "way":
            raise ValueError("Expected a ways-only snapshot")
        if way.get("tags", {}).get("building") in (None, "", "no"):
            continue
        key = way["id"]
        if type(key) is not int or key in seen:
            raise ValueError(f"Invalid or repeated building way: {key}")
        seen.add(key)
        geometry = way.get("geometry")
        if not geometry or None in geometry:
            raise ValueError(f"Missing geometry for {key}")
        points = []
        for node in geometry:
            lon, lat = node["lon"], node["lat"]
            if not -180 <= lon <= 180 or not -90 <= lat <= 90:
                raise ValueError(f"Invalid coordinates for {key}")
            points.append(((lon - 35.11) * 74800, (47.85 - lat) * 111180))
        if len(points) < 4 or points[0] != points[-1]:
            raise ValueError(f"Expected closed building way: {key}")
        nodes = way.get("nodes")
        if nodes is not None and (len(nodes) != len(points) or nodes[0] != nodes[-1]):
            raise ValueError(f"Open or truncated building way: {key}")
        points.pop()
        # Reject global or discontinuous boxes before indexing a local building.
        xs, zs = zip(*points)
        if (max(xs) - min(xs) > 10000 or max(zs) - min(zs) > 10000):
            raise ValueError(f"Expected a local building footprint: {key}")
        if not any(boundary(points)):
            raise ValueError(f"Degenerate building way: {key}")
        buildings.append(dict(id=key, p=points))
        if key in rings:
            rings[key] = points
    if not buildings:
        raise ValueError("No building ways in snapshot")
    return buildings, rings


def marker_edges(observations, rings, grid):
    """Compare a routing point with walls on all nearby outlines, including other wings."""
    radius = 15
    for row, way, ref, _, _, x, z in locations(observations, rings):
        azimuth = row.get("azimuth", "").strip()
        if azimuth and not 0 <= float(azimuth) < 360:
            raise ValueError(f"Invalid marker azimuth: {way} {ref}")
        if rings[way] is None:
            yield dict(way=way, reference=ref, status="missing target")
            continue
        target = min((project(x, z, e)[0] for e in boundary(rings[way])), default=math.inf)
        if not math.isfinite(target):
            raise ValueError(f"Degenerate target: {way}")
        result = dict(way=way, reference=ref, target_wall_m=round(target, 4), status="remote")
        nearby = {}
        for cell in cells([(x-radius, z-radius), (x+radius, z+radius)]):
            nearby.update(grid.get(cell, {}))
        candidates = []
        for b in nearby.values():
            edges = sorted(project(x, z, e) for e in boundary(b["p"]))
            if edges and edges[0][0] <= radius:
                candidates.append((edges[0][0], b["id"], edges))
        if candidates:
            candidates.sort()
            dist, owner, edges = candidates[0]
            margin = (candidates[1][0] if len(candidates) > 1 else radius) - dist
            result.update(nearest=owner, distance_m=round(dist, 4), margin_min_m=round(margin, 4))
            if len(candidates) > 1:
                result["runner_up"] = candidates[1][1]
            edge_gap = edges[1][0] - dist
            if len(candidates) > 1 and round(margin, 4) == 0:
                result["status"] = "outline tie"
            elif round(edge_gap, 4) == 0:
                result.update(status="edge tie", edge_gap_m=0)
            else:
                _, index, _, _, normal = edges[0]
                result.update(status="target" if way == owner else "other", edge=index,
                              edge_gap_m=round(edge_gap, 4), normal_deg=round(normal, 4) % 360)
                if azimuth:
                    result["delta_deg"] = round(abs((normal - float(azimuth) + 180) % 360 - 180), 4)
        yield result


def screen(view, owner, candidates):
    x, y, u, v = (view[k] for k in ("x", "y", "dx", "dy"))
    for distance in DISTANCES:
        start = (x + distance * u, y + distance * v)
        hit, way = min(
            ((first_hit(start, (-u, -v), b["p"]), b["id"])
             for b in candidates if b["id"] != owner),
            default=(math.inf, None),
        )
        if distance == DISTANCES[0]:
            obstacle = way if hit < distance else ""
            offset = round(hit, 2) if hit < distance else ""
        if hit >= distance:
            return obstacle, offset, distance
    return obstacle, offset, ""


CLEARANCE = ("way", "kind", "index", "x", "z", "width", "floors", "count",
             "neighbor", "minus_m", "center_m", "plus_m")
REACH = 3
START = .02


def apertures(b):
    """One ray bundle per door or vertically aligned stack of equal width."""
    for i, (u, v, x, z) in enumerate(b["sides"]):
        yield "door", i, x, z, 1, [1], (-v, u)
    ring = b["p"]
    area = sum(a*d - c*z for (a, z), (c, d) in zip(ring, ring[1:] + ring[:1]))
    stacks = defaultdict(list)
    for _, floor, x, z, _, width, _ in b["opening_sites"]:
        stacks[x, z, width].append(floor)
    for i, ((x, z, width), levels) in enumerate(stacks.items()):
        edge = footprint_edge(ring, x, z)
        if edge is None or not area:
            raise ValueError(f"Ambiguous opening normal at {b['id']} stack {i}")
        a, c = ring[edge]
        d, e = ring[(edge + 1) % len(ring)]
        length = math.copysign(math.hypot(d-a, e-c), area)
        yield "window", i, x, z, width, levels, ((e-c)/length, (a-d)/length)


def bounds(b):
    xs, zs = zip(*b["p"])
    return min(xs), min(zs), max(xs), max(zs)


def clearance(b, nearby):
    """Plan conflicts only. A footprint hit says nothing about vertical clearance."""
    boxes = [(p, bounds(p)) for p in nearby if p["id"] != b["id"]]
    for kind, i, x, z, width, levels, (u, v) in apertures(b):
        radius = math.hypot(REACH, width/2)
        for p, (x0, z0, x1, z1) in boxes:
            if not (x0-radius <= x <= x1+radius and z0-radius <= z <= z1+radius):
                continue
            hits = []
            for f in (-.49, 0, .49):
                origin = x+u*START+v*f*width, z+v*START-u*f*width
                distance = START + first_hit(origin, (u, v), p["p"])
                hits.append(round(distance, 3) if distance <= REACH else "")
            if any(hits):
                yield dict(zip(CLEARANCE, (
                    b["id"], kind, i, x, z, width, " ".join(map(str, levels)),
                    len(levels), p["id"], *hits,
                )))


def conflicts(model, grid):
    for b in model:
        nearby = {}
        # Include adjacent cells even for openings at the end of a facade.
        pad = REACH + max((s[5] for s in b["opening_sites"]), default=1)
        x0, z0, x1, z1 = bounds(b)
        for cell in cells([(x0-pad, z0-pad), (x1+pad, z1+pad)]):
            nearby.update(grid[cell])
        yield from clearance(b, nearby.values())


JOINT_FIELDS = ("way", "edge", "neighbor", "neighbor_edge", "start_m", "end_m", "length_m")


def boundary(ring):
    """Orient segment interiors consistently, keeping original edge indices."""
    edges = list(zip(ring, ring[1:] + ring[:1]))
    area = sum(x*v - u*y for (x, y), (u, v) in edges)
    if area:
        for i, (a, b) in enumerate(edges):
            if a != b:
                yield i, a, b, math.copysign(1, area)


NEAR_FIELDS = JOINT_FIELDS + ("max_offset_m", "angle_deg", "crosses")
NEAR_LIMIT = .25


def joints(model, grid, *, near=False):
    """Report exact spans by default. Screen adjacent but noncoincident spans separately."""
    for b in model:
        nearby = {}
        points = b["p"]
        if near:
            points = [(x + d, z + d) for x, z in points for d in (-NEAR_LIMIT, NEAR_LIMIT)]
        for cell in cells(points):
            nearby.update(grid.get(cell, {}))
        for edge, (x, z), (end_x, end_z), side in boundary(b["p"]):
            length = math.hypot(end_x-x, end_z-z)
            u, v = (end_x-x)/length, (end_z-z)/length
            for n in nearby.values():
                if n["id"] == b["id"]:
                    continue
                for j, c, d, other in boundary(n["p"]):
                    a0, a1 = ((a-x)*v - (y-z)*u for a, y in (c, d))
                    exact = max(abs(a0), abs(a1)) <= 1e-7
                    if exact == near:
                        continue
                    s, t = ((a-x)*u + (y-z)*v for a, y in (c, d))
                    # Same-side interiors can be duplicate shells.
                    if (t-s)*side*other >= 0:
                        continue
                    lo, hi = max(0, min(s, t)), min(length, max(s, t))
                    if hi-lo <= 1e-6:
                        continue
                    row = dict(zip(JOINT_FIELDS, (
                        b["id"], edge, n["id"], j, round(lo, 6),
                        round(hi, 6), round(hi-lo, 6),
                    )))
                    if near:
                        # Compare only the overlapping part, even when one edge is much longer.
                        angle = math.degrees(math.atan2(abs(a1-a0), abs(t-s)))
                        if hi-lo < 1 or angle > 3:
                            continue
                        left, right = (a0 + (a1-a0)*(q-s)/(t-s) for q in (lo, hi))
                        offset = max(abs(left), abs(right))
                        if offset > NEAR_LIMIT:
                            continue
                        row.update(max_offset_m=round(offset, 6), angle_deg=round(angle, 6),
                                   crosses=min(left, right) < -1e-7 and max(left, right) > 1e-7)
                    yield row


PHOTO_FIELDS = ("way", "reference", "x", "z", "heading", "hfov", "samples",
                "axis_first", "axis_m", "target_samples", "first_samples",
                "first_start", "first_end", "spans", "blockers")


def camera_scenes(cameras, rings, grid):
    """Validate external poses and bound the footprint search."""
    seen = set()
    for row in cameras:
        way = int(row["way"])
        ref = row["reference"].strip()
        if way not in rings or not ref or (way, ref) in seen:
            raise ValueError(f"Invalid or repeated observation: {way} {ref}")
        seen.add((way, ref))
        x, z, heading, hfov = (float(row[k]) for k in ("x", "z", "heading", "hfov"))
        samples = int(row["samples"])
        if not (0 < hfov < 180 and 0 < samples <= 4096 and
                all(math.isfinite(v) for v in (x, z, heading))):
            raise ValueError(f"Invalid camera: {way} {ref}")
        origin = x, z
        ring = rings[way]
        if first_hit(origin, (1, 0), ring) == 0:
            raise ValueError(f"Camera on or inside target: {way} {ref}")
        # Only intervening footprints matter. Limit remote mismatches before
        # enumerating grid cells to avoid work proportional to coordinate errors.
        if min(math.dist(origin, p) for p in ring) > 1000:
            raise ValueError(f"Check remote camera coordinates: {way} {ref}")
        nearby = {}
        for cell in cells([origin] + ring):
            nearby.update(grid.get(cell, {}))
        obstacles = [b for b in nearby.values() if b["id"] != way]

        yield way, ref, origin, heading, hfov, samples, ring, obstacles
    if not seen:
        raise ValueError("Empty camera file")


def nearest_hit(origin, direction, way, distance, obstacles):
    best, owner = distance, way
    for other in obstacles:
        hit = first_hit(origin, direction, other["p"])
        if hit < best - 1e-7:
            best, owner = hit, other["id"]
    return owner, best


def sample_directions(heading, hfov, samples, *, angular=False):
    scale = math.tan(math.radians(hfov / 2))
    for i in range(samples):
        u = (2*i + 1)/samples - 1
        offset = math.radians(u * hfov / 2) if angular else math.atan(u * scale)
        angle = math.radians(heading % 360) + offset
        yield math.sin(angle), -math.cos(angle)


CONTEXT_FIELDS = ("way", "reference", "start", "end", "first_ids", "status")
CONTEXT_RANGE = 120


def context_hit(way, origin, direction, rings, grid):
    x, z = origin
    end = x + CONTEXT_RANGE * direction[0], z + CONTEXT_RANGE * direction[1]
    nearby = {}
    for cell in cells([origin, end]):
        nearby.update(grid.get(cell, {}))
    hits = [(first_hit(origin, direction, b["p"]), b["id"]) for b in nearby.values()]
    best = min((d for d, _ in hits), default=math.inf)
    owners = sorted({owner for d, owner in hits if d <= CONTEXT_RANGE and d <= best + 1e-7})
    if not owners:
        status = "no hit in range"
    elif best == 0:
        status = "camera overlap"
    elif len(owners) > 1:
        status = "tie"
    elif way in owners:
        status = "target"
    else:
        status = "other audit" if owners[0] in rings else "other"
    return " ".join(map(str, owners)), status, best


def context_spans(cameras, rings, grid, *, angular=False):
    """Find other facades even where a ray misses the queried building."""
    for way, ref, origin, heading, hfov, samples, _, _ in camera_scenes(cameras, rings, grid):
        previous = None
        for i, direction in enumerate(sample_directions(heading, hfov, samples, angular=angular)):
            ids, status, _ = context_hit(way, origin, direction, rings, grid)
            key = ids, status
            if key != previous:
                if previous is not None:
                    yield dict(zip(CONTEXT_FIELDS, (way, ref, start, i - 1, *previous)))
                start, previous = i, key
        yield dict(zip(CONTEXT_FIELDS, (way, ref, start, samples - 1, *previous)))


def photo_rays(cameras, rings, grid, *, angular=False):
    """Sample horizontal sightlines. No assumptions about heights or trees."""
    for way, ref, origin, heading, hfov, samples, ring, obstacles in camera_scenes(cameras, rings, grid):
        x, z = origin
        def trace(direction):
            distance = first_hit(origin, direction, ring)
            if math.isinf(distance):
                return None, None
            owner, best = nearest_hit(origin, direction, way, distance, obstacles)
            return owner, round(best, 3)

        axis, distance = trace(next(sample_directions(heading, hfov, 1)))
        visible, blocked = [], Counter()
        spans = []
        for i, direction in enumerate(sample_directions(heading, hfov, samples, angular=angular)):
            owner, _ = trace(direction)
            if owner == way:
                if not visible or i > visible[-1] + 1:
                    spans.append([i, i])
                else:
                    spans[-1][1] = i
                visible.append(i)
            elif owner is not None:
                blocked[owner] += 1
        yield dict(zip(PHOTO_FIELDS, (
            way, ref, x, z, heading, hfov, samples, axis, distance,
            len(visible) + sum(blocked.values()), len(visible),
            visible[0] if visible else "", visible[-1] if visible else "",
            " ".join(f"{a}-{b}" for a, b in spans),
            " ".join(f"{k}={v}" for k, v in sorted(blocked.items())),
        )))


def neighbour_rings(buildings):
    """Allow camera targets beyond the sample only when their render ID is unique."""
    counts = Counter(t["id"] for t in buildings)
    return {t["id"]: t["p"] for t in buildings if counts[t["id"]] == 1}


SWEEP_FIELDS = PHOTO_FIELDS + ("dx", "dz", "turn", "hfov_delta", "status")


def sweep_photos(cameras, rings, grid, *, angular=False):
    """Keep the source key on each result. Never score an impossible pose as a miss."""
    for way, ref, (x, z), heading, hfov, _, ring, _ in camera_scenes(cameras, rings, grid):
        if not 10 < hfov < 170:
            raise ValueError(f"Cannot vary field of view by ten degrees: {way} {ref}")
        for dx, dz in product((-2, 0, 2), repeat=2):
            origin = x + dx, z + dz
            nearby = grid.get(next(cells([origin])), {})
            status = "ok"
            if first_hit(origin, (1, 0), ring) == 0:
                status = "inside target"
            elif any(first_hit(origin, (1, 0), b["p"]) == 0 for b in nearby.values()):
                status = "inside neighbour"
            elif min(math.dist(origin, p) for p in ring) > 1000:
                status = "remote"
            for turn, delta in product((-4, 0, 4), (-10, 0, 10)):
                row = dict(way=way, reference=ref, x=origin[0], z=origin[1],
                           heading=heading + turn, hfov=hfov + delta, samples=100)
                if status == "ok":
                    row, = photo_rays([row], rings, grid, angular=angular)
                yield dict(row, dx=dx, dz=dz, turn=turn, hfov_delta=delta, status=status)


PROJECTION_FIELDS = ("way", "reference", "wall_run", "slot", "edge", "door", "stair",
                     "apartment_calls", "bearing", "range_m", "column", "status", "blocker")


MARK_FIELDS = PROJECTION_FIELDS + ("extra_turn_deg", "min_shift_m")


def mark_angles(row, hfov, samples, *, angular=False):
    """Angular envelope of a horizontal mark over continuous lens and yaw ranges."""
    left, right, narrow, wide, yaw = (float(row[k]) for k in (
        "left", "right", "hfov_min", "hfov_max", "yaw_error"))
    if not (0 <= left <= right <= samples - 1 and 0 < narrow <= hfov <= wide < 180
            and 0 <= yaw <= 180):
        raise ValueError(f"Invalid mark or camera limits: {row['reference']}")

    # Optional image rectangle. The horizontal-only case has zero pitch.
    pitch, vertical = 0, (0,)
    if "top" in row or "bottom" in row:
        if any(row.get(k) in ("", None) for k in ("height", "top", "bottom", "pitch")):
            raise ValueError(f"Incomplete mark rectangle: {row['reference']}")
        height = int(row["height"])
        top, bottom, tilt = (float(row[k]) for k in ("top", "bottom", "pitch"))
        if not (0 <= top <= bottom <= height - 1 and -89 < tilt < 89):
            raise ValueError(f"Invalid mark rows or pitch: {row['reference']}")
        pitch = math.radians(tilt)
        vertical = tuple((height - 1 - 2 * y) / samples for y in (top, bottom))

    if angular:
        # An upright panorama has constant azimuth down each column.
        offsets = [((x + .5) / samples - .5) * field
                   for field in (narrow, wide) for x in (left, right)]
        return min(offsets) - yaw, max(offsets) + yaw

    # Rotate each corner about camera right. With positive forward depth
    # the horizontal slope is monotone in each of u, v and lens scale
    # separately, so the extrema over this box occur at corners.
    angles = []
    for field in (narrow, wide):
        scale = math.tan(math.radians(field / 2))
        for v in vertical:
            forward = math.cos(pitch) - v * scale * math.sin(pitch)
            if forward <= 1e-12:
                raise ValueError(f"Mark leaves the forward hemisphere: {row['reference']}")
            for column in (left, right):
                u = (2 * column + 1) / samples - 1
                angles.append(math.degrees(math.atan(u * scale / forward)))
    return min(angles) - yaw, max(angles) + yaw


PIXEL_FIELDS = ("way", "reference", "column", "row", "first_ids", "status",
                "distance_m", "edge", "from_start_m", "from_end_m")


def pixel_ray(scene, row, rings, grid, column, y, angular):
    way, _, origin, heading, hfov, samples, ring, _ = scene
    mark = dict(row, left=column, right=column, top=y, bottom=y,
                hfov_min=hfov, hfov_max=hfov, yaw_error=0)
    offset, _ = mark_angles(mark, hfov, samples, angular=angular)
    angle = math.radians(heading % 360 + offset)
    direction = math.sin(angle), -math.cos(angle)
    ids, status, distance = context_hit(way, origin, direction, rings, grid)
    edge = start = end = ""
    if status == "target":
        point = tuple(a + distance * b for a, b in zip(origin, direction))
        index = footprint_edge(ring, *point)
        if index is None:
            status = "ambiguous edge"
        else:
            edge = index
            start = math.dist(point, ring[index])
            end = math.dist(point, ring[(index + 1) % len(ring)])
    return ids, status, distance, edge, start, end


def pixel_hits(cameras, rings, grid, *, angular=False):
    """Trace an observed point at its actual image row, with pitch in degrees."""
    rows = list(cameras)
    for row, scene in zip(rows, camera_scenes(rows, rings, grid), strict=True):
        way, ref = scene[:2]
        column, y = float(row["column"]), float(row["row"])
        ids, status, distance, edge, start, end = pixel_ray(scene, row, rings, grid, column, y, angular)
        yield dict(zip(PIXEL_FIELDS, (
            way, ref, column, y, ids, status, round(distance, 4) if ids else "", edge,
            round(start, 4) if edge != "" else "", round(end, 4) if edge != "" else "",
        )))


VERTICAL_FIELDS = ("way", "reference", "intervals", "upper_status", "lower_status",
                   "upper_edge", "lower_edge", "status", "drift_m", "rise_m", "interval_m")


def slope(row, column, y, angular):
    """Vertical rise per metre in plan for a validated pixel."""
    width, height = int(row["samples"]), int(row["height"])
    pitch, field = math.radians(float(row["pitch"])), math.radians(float(row["hfov"]))
    dy = (height - 1) / 2 - y
    if angular:
        elevation = pitch + field * dy / width
        if abs(elevation) >= math.pi / 2:
            raise ValueError(f"Mark reaches a pole: {row['reference']}")
        return math.tan(elevation)
    focal = width / (2 * math.tan(field / 2))
    forward = focal * math.cos(pitch) - dy * math.sin(pitch)
    up = focal * math.sin(pitch) + dy * math.cos(pitch)
    return up / math.hypot(column - (width - 1) / 2, forward)


def vertical_spans(cameras, rings, grid, *, angular=False):
    """Intersect two observed points with vertical planes. Keep unmatched spans."""
    rows = list(cameras)
    for row, scene in zip(rows, camera_scenes(rows, rings, grid), strict=True):
        way, ref = scene[:2]
        n = int(row["intervals"])
        u, top, v, bottom = (float(row[k]) for k in ("upper_x", "upper_y", "lower_x", "lower_y"))
        if n < 1 or not top < bottom:
            raise ValueError(f"Invalid vertical span: {ref}")
        a, b = (pixel_ray(scene, row, rings, grid, x, y, angular)
                for x, y in ((u, top), (v, bottom)))
        upper, lower = slope(row, u, top, angular), slope(row, v, bottom, angular)
        drift = rise = step = ""
        if a[1] != "target" or b[1] != "target":
            status = "unresolved"
        elif a[3] != b[3]:
            status = "different edges"
        else:
            delta = a[2] * upper - b[2] * lower
            drift = round(abs(a[4] - b[4]), 4)
            rise = round(delta, 4)
            status = "same edge" if delta > 0 else "nonpositive rise"
            if delta > 0:
                step = round(delta / n, 4)
        yield dict(zip(VERTICAL_FIELDS, (
            way, ref, n, a[1], b[1], a[3], b[3], status, drift, rise, step,
        )))


def mark_error(delta, distance, angles):
    """Distance to the nearest allowed ray. Ignore obstructions and camera access."""
    lo, hi = angles
    gap = min(max(lo - d, 0, d - hi) for d in (delta - 360, delta, delta + 360))
    # Beyond a right angle the closest point on that ray is its origin.
    shift = distance * math.sin(math.radians(min(90, gap)))
    return dict(extra_turn_deg=round(gap, 6), min_shift_m=round(shift, 6))


def project_bays(cameras, model, grid, *, marks=False, angular=False):
    """Project every traced bay centre. Retain occluded and out-of-frame slots."""
    rings = {b["id"]: b["p"] for b in model}
    bays = defaultdict(list)
    for slot in bay_rows(model):
        bays[slot["way"]].append(slot)
    requests = list(cameras)
    scenes = camera_scenes(requests, rings, grid)
    for row, scene in zip(requests, scenes, strict=True):
        way, ref, origin, heading, hfov, samples, ring, obstacles = scene
        if marks:
            angles = mark_angles(row, hfov, samples, angular=angular)
        if not bays[way]:
            raise ValueError(f"No bay trace for {way}")
        scale = math.tan(math.radians(hfov / 2))
        for bay in bays[way]:
            x, z = bay["x"], bay["z"]
            dx, dz = x - origin[0], z - origin[1]
            distance = math.hypot(dx, dz)
            bearing = math.degrees(math.atan2(dx, -dz)) % 360
            delta = (bearing - heading % 360 + 180) % 360 - 180
            column, blocker, status = None, None, "outside"
            if abs(delta) <= hfov / 2:
                u = 2 * delta / hfov if angular else math.tan(math.radians(delta)) / scale
                column = round(samples * (1 + u) / 2 - .5, 3)
                direction = dx / distance, dz / distance
                target = first_hit(origin, direction, ring)
                owner, hit = nearest_hit(origin, direction, way, target, obstacles)
                if owner != way:
                    status, blocker = "blocked", owner
                elif hit < distance - 1e-6:
                    status, blocker = "self", way
                elif abs(hit - distance) <= 1e-6:
                    status = "candidate"
                else:
                    status = "unmatched"
            result = dict(zip(PROJECTION_FIELDS, (
                way, ref, bay["wall_run"], bay["slot"], bay["edge"],
                bay["door"], bay["stair"], bay["apartment_calls"],
                round(bearing, 5), round(distance, 3), column, status, blocker,
            )))
            if marks:
                result.update(mark_error(delta, distance, angles))
            yield result


def rendered_scene(model, snapshot):
    """Pair only compatible inventory footprints, leaving the clipped audit intact."""
    buildings = snapshot["buildings"]
    targets = {r["id"]: r["p"] for r in model}
    replacements = snapshot.get("restored", [])
    clips = {r["id"]: r for r in replacements}
    if len(clips) != len(replacements):
        raise ValueError("Duplicate restored footprint")
    rings = {}
    for b in buildings:
        way = b["id"]
        if way not in targets:
            continue
        if way in rings or b["layer"] not in ("city", "restored"):
            raise ValueError(f"Ambiguous render footprint for {way}")
        if b["layer"] == "restored":
            match = clips.pop(way, None)
            if not match or match.get("clipped") != targets[way] or match["p"] != b["p"]:
                raise ValueError(f"Unverified restored footprint for {way}")
        elif b["p"] != targets[way]:
            raise ValueError(f"Render footprint mismatch for {way}")
        rings[way] = b["p"]
    if clips or rings.keys() != targets.keys():
        raise ValueError("Render snapshot does not match audit inventory")
    return buildings, rings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--rendered", action="store_true", help="Use render rings from an audit with --context")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verticals", type=Path, help="Estimate vertical intervals on a common wall")
    mode.add_argument("--pixels", type=Path, help="Locate marked pixels on target edges in plan")
    mode.add_argument("--markers", type=Path, help="Compare routing points with nearby World walls")
    mode.add_argument("--catalog", type=Path, help="Find inventory candidates for unassigned address points")
    parser.add_argument("--radius", type=float, help="Additional catalog search distance, 0 to 100 metres")
    mode.add_argument("--addresses", type=Path, help="Check returned address points against World outlines")
    mode.add_argument("--context", type=Path, help="Map first footprints across the full view within 120 m")
    mode.add_argument("--marks", type=Path, help="Bound the pose correction for each bay and image mark")
    mode.add_argument("--project", type=Path, help="Project --bays traces into external camera views")
    mode.add_argument("--photos", type=Path, help="Test an external camera CSV against packed walls")
    mode.add_argument("--near-joints", action="store_true",
                      help="Screen nearly coincident spans separately from exact joints")
    mode.add_argument("--joints", action="store_true",
                      help="List coincident boundaries with opposite interiors")
    mode.add_argument("--clearance", action="store_true",
                      help="Screen doors and ordinary windows from an --openings run instead")
    parser.add_argument("--neighbours", action="store_true",
                        help="Allow unique render IDs outside the inventory for rendered photos or verticals")
    parser.add_argument("--sweep", action="store_true",
                        help="Check 81 pose variants at 100 samples each for --photos")
    parser.add_argument("--angular", action="store_true",
                        help="Use constant degrees per column on upright panoramic previews")
    parser.add_argument("--marker-map", type=Path,
                        help="Compare --markers with a local Overpass building way snapshot")
    args = parser.parse_args()
    if args.radius is not None and not args.catalog:
        parser.error("--radius requires --catalog")
    if args.marker_map and (not args.markers or args.rendered):
        parser.error("--marker-map requires --markers and excludes --rendered")
    if args.angular and not (args.photos or args.context or args.marks or args.project or args.pixels or args.verticals):
        parser.error("--angular requires a camera mode")
    if args.neighbours and not (args.rendered and (args.photos or args.verticals)):
        parser.error("--neighbours requires --rendered and either --photos or --verticals")
    if args.sweep and not args.photos:
        parser.error("--sweep requires --photos")
    if args.rendered and not (args.markers or args.catalog or args.addresses or args.photos or args.context or args.pixels or args.verticals):
        parser.error("--rendered requires --markers, --catalog, --addresses, --photos, --context, --pixels or --verticals")
    check_joints = args.joints or args.near_joints
    observations = args.photos or args.project or args.context or args.marks or args.pixels or args.verticals or args.catalog or args.addresses or args.markers
    output = external(args.output)
    if output.exists():
        parser.error("Choose a new file for the sightline check")
    with (args.run / "review.csv").open(encoding="utf-8-sig") as stream:
        ids = {r["key"]: int(r["way"]) for r in csv.DictReader(stream)}
    grid = defaultdict(dict)
    # World resolves duplicate shells and shared wings before rendering.
    command = ["node", str(SKILL / "scripts/probe.mjs"), "--outlines"]
    if args.clearance or check_joints or observations:
        model = json.loads((args.run / "model.json").read_text())
        if (check_joints or observations) and (not model or Counter(b["id"] for b in model) != Counter(ids.values())):
            parser.error("Expected model and review from the same audit")
        if args.clearance and (not model or any("opening_sites" not in b for b in model)):
            parser.error("--clearance requires an audit with --openings")
    if (args.run / "yards.csv").exists() or (args.run / "slabs.csv").exists():
        command.append("--yards")
    if args.marker_map:
        buildings, rings = map_walls(json.loads(args.marker_map.read_text()), ids.values())
    elif args.rendered:
        snapshot = args.run / "context.json"
        if not snapshot.exists():
            parser.error("--rendered requires an audit with --context")
        buildings, rings = rendered_scene(model, json.loads(snapshot.read_text()))
    else:
        buildings = json.loads(subprocess.check_output(
            command, cwd=ROOT, input=json.dumps(list(ids.values())), text=True
        ))
    for index, b in enumerate(buildings):
        for cell in cells(b["p"]):
            grid[cell][index] = b
    if (check_joints or observations) and not (args.rendered or args.marker_map):
        rings = {b["id"]: b["p"] for b in model}
        matched = [b for b in buildings if b["id"] in rings]
        if Counter(b["id"] for b in matched) != Counter(rings.keys()):
            parser.error("Missing or ambiguous audit footprints in the current city")
        if any(b["p"] != rings[b["id"]] for b in matched):
            parser.error("Audit footprints differ from the current city")
    if check_joints or observations:
        if args.project or args.marks:
            if any("bays" not in b or any("wall_run" not in r for r in b["bays"]) for b in model):
                parser.error("--project or --marks requires an audit with --bays and wall_run")
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(project_bays(csv.DictReader(stream), model, grid, marks=bool(args.marks),
                                         angular=args.angular))
            save_csv(output, rows, MARK_FIELDS if args.marks else PROJECTION_FIELDS)
        elif args.markers:
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(marker_edges(csv.DictReader(stream), rings, grid))
            save_csv(output, rows, MARKER_FIELDS)
        elif args.catalog:
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(catalog_points(csv.DictReader(stream), rings, grid, args.radius or 0))
            save_csv(output, rows, CATALOG_FIELDS)
        elif args.addresses:
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(address_points(csv.DictReader(stream), rings, grid))
            save_csv(output, rows, ADDRESS_FIELDS)
        elif args.verticals:
            if args.neighbours:
                rings = neighbour_rings(buildings)
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(vertical_spans(csv.DictReader(stream), rings, grid, angular=args.angular))
            save_csv(output, rows, VERTICAL_FIELDS)
        elif args.pixels:
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(pixel_hits(csv.DictReader(stream), rings, grid, angular=args.angular))
            save_csv(output, rows, PIXEL_FIELDS)
        elif args.context:
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(context_spans(csv.DictReader(stream), rings, grid, angular=args.angular))
            save_csv(output, rows, CONTEXT_FIELDS)
        elif args.photos:
            if args.neighbours:
                rings = neighbour_rings(buildings)
            measure = sweep_photos if args.sweep else photo_rays
            with observations.open(encoding="utf-8-sig", newline="") as stream:
                rows = list(measure(csv.DictReader(stream), rings, grid, angular=args.angular))
            save_csv(output, rows, SWEEP_FIELDS if args.sweep else PHOTO_FIELDS)
        else:
            save_csv(output, joints(model, grid, near=args.near_joints),
                     NEAR_FIELDS if args.near_joints else JOINT_FIELDS)
        return
    if args.clearance:
        save_csv(output, list(conflicts(model, grid)), CLEARANCE)
        return
    rows = []
    for line in (args.run / "views").read_text().splitlines():
        v = json.loads(line)
        owner = ids[v["key"][:-1]]
        p = (v["x"], v["y"])
        q = (p[0] + DISTANCES[0] * v["dx"], p[1] + DISTANCES[0] * v["dy"])
        nearby = {}
        for cell in cells([p, q]):
            nearby.update(grid[cell])
        rows.append((owner, v["key"], *screen(v, owner, list(nearby.values()))))
    fields = ["way", "key", "blocker", "hit_m", "suggested_m"]
    save_csv(output, [dict(zip(fields, r)) for r in rows], fields)


if __name__ == "__main__":
    main()
