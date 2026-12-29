"""Run from any directory. All outputs go to a new directory outside Git."""

import argparse
import sys
import csv
import json
import math
import subprocess
from pathlib import Path
from collections import Counter
from views import bounds, nearby, key, cameras, stand
from score import alternatives, counts, labels, review

SKILL = Path(__file__).resolve().parents[1]
ROOT = SKILL.parents[1]


def external(directory):
    p = directory.resolve()
    # Managed sandboxes can mount empty .git directories above the workspace.
    # Reject real repositories, worktree pointers and nonempty metadata.
    markers = (a / ".git" for a in [p, *p.parents])
    if ".git" in p.parts or any(
        m.is_symlink() or (m.exists() and (not m.is_dir() or any(m.iterdir())))
        for m in markers
    ):
        raise ValueError("Use an output directory outside Git")
    return p


def freeze(path, group):
    with path.open(encoding="utf-8-sig") as stream:
        records = [
            r for r in csv.DictReader(stream)
            if group is None or int(r["group"]) == group
        ]
    ids = [int(r["way"]) for r in records]
    if not ids or len(ids) != len(set(map(key, ids))) or min(ids) <= 0:
        raise ValueError("Empty group, duplicate way or blind key collision")
    return dict(zip(ids, records))


def save_csv(path, rows, fields=None):
    with path.open("x", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields or rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


STREET_FIELDS = (
    "key", "url", "provider", "rights", "date", "camera", "visible_span",
    "occlusion", "doors_visible", "balconies", "landmarks", "verdict", "second_source",
)


def street_rows(views):
    for view in views:
        yield dict(key=view["key"], verdict="unknown")


OPENING_FIELDS = ("way", "edge", "floor", "x", "z", "sill", "width", "height")


def footprint_edge(ring, x, z):
    """Shells can reverse or subdivide the source ring. Match the finite segment."""
    scores = []
    for i, (a, b) in enumerate(ring):
        c, d = ring[(i + 1) % len(ring)]
        u, v = c - a, d - b
        length2 = u*u + v*v
        if length2:
            t = min(1, max(0, ((x-a)*u + (z-b)*v) / length2))
            scores.append((math.hypot(x-a-t*u, z-b-t*v), i))
    scores.sort()
    if not scores or scores[0][0] > .15:
        return None
    if len(scores) > 1 and math.isclose(scores[0][0], scores[1][0], abs_tol=1e-6):
        return None
    return scores[0][1]


def opening_rows(model):
    for building in model:
        for site in building["opening_sites"]:
            _, floor, x, z, sill, width, height = site
            yield dict(way=building["id"], edge=footprint_edge(building["p"], x, z),
                       floor=floor, x=x, z=z, sill=sill, width=width, height=height)


SERVICE_FIELDS = (
    "way", "run", "start_x", "start_z", "end_x", "end_z", "bottom", "top",
    "tested_windows", "overlaps",
)


def service_rows(model):
    """Test horizontal service runs in elevation, independently of window depth."""
    for building in model:
        if not building["service_runs"]:
            yield dict(way=building["id"])
        for i, (x, z, u, v, left, right, bottom, top) in enumerate(building["service_runs"]):
            tested = overlaps = 0
            for _, floor, a, b, sill, width, height in building["opening_sites"]:
                if floor != 1 or abs((a-x)*v - (b-z)*u) > .02:
                    continue
                position = (a-x)*u + (b-z)*v
                if position + width/2 <= left or position - width/2 >= right:
                    continue
                tested += 1
                if sill < top and sill + height > bottom:
                    overlaps += 1
            yield dict(way=building["id"], run=i, start_x=x+left*u, start_z=z+left*v,
                       end_x=x+right*u, end_z=z+right*v, bottom=bottom, top=top,
                       tested_windows=tested, overlaps=overlaps)


THRESHOLD_FIELDS = (
    "way", "call_index", "x", "z", "ground", "leaf_bottom", "leaf_top",
    "run", "pipe_above_ground", "overlap_m", "status",
)


def threshold_rows(model):
    """At the door centre, compare a horizontal run to its metal leaf height."""
    for b in model:
        for k, (u, v, x, z) in enumerate(b["sides"]):
            row = dict(way=b["id"], call_index=k, x=x, z=z)
            matches = [leaf for leaf in b["leaves"] if leaf[2:4] == [u, v] and
                       math.hypot(leaf[0]+u*leaf[4]-x, leaf[1]+v*leaf[4]-z) < .001]
            if len(matches) != 1:
                yield dict(row, status="unresolved leaf")
                continue
            a, c, _, _, offset, ground, low, high = matches[0]
            row.update(ground=ground, leaf_bottom=low, leaf_top=high)
            runs = [(i, bottom, top) for i, (rx, rz, du, dv, left, right, bottom, top)
                    in enumerate(b["service_runs"])
                    if (a, c, u, v) == (rx, rz, du, dv) and left < offset < right]
            if not runs:
                yield dict(row, status="no standard run")
            for i, bottom, top in runs:
                overlap = max(0, min(top, high) - max(bottom, low))
                yield dict(row, run=i, pipe_above_ground=bottom-ground, overlap_m=overlap,
                           status="crossing" if overlap else "clear")


SPACING_FIELDS = (
    "way", "call_index", "edge", "x", "z", "heading",
    "left_stack_m", "left_windows", "right_stack_m", "right_windows",
)


BAY_FIELDS = (
    "way", "edge", "shell_edge", "slot", "slots", "x", "z", "span", "door", "stair",
    "entry_x", "entry_z", "call_index", "rule", "selected", "apartment_calls", "wall_run", "walk_bays", "dense",
)


FRONT_FIELDS = "way shop call renderer edge x z width unsigned named".split()


def frontage_rows(model):
    """Preserve negative controls without treating the registry flag as a render count."""
    for b in model:
        base = dict(way=b["id"], shop=b["shop"])
        if not b["frontages"]:
            yield base
        for i, front in enumerate(b["frontages"]):
            edge = footprint_edge(b["p"], front["x"], front["z"])
            yield dict(**base, call=i, edge=edge, **front)


def bay_rows(model):
    for b in model:
        # Keep exact world positions. Nearby stacks can belong to different walls.
        calls = {}
        for _, _, x, z, *_ in b["balcony_sites"]:
            calls[x, z] = calls.get((x, z), 0) + 1
        entries = {}
        for i, (_, _, x, z) in enumerate(b["sides"]):
            entries[x, z] = i if (x, z) not in entries else None
        for slot in b["bays"]:
            x, z = slot["x"], slot["z"]
            yield dict(way=b["id"], edge=footprint_edge(b["p"], x, z),
                       call_index=entries.get((slot.get("entry_x"), slot.get("entry_z"))),
                       **slot, apartment_calls=calls.get((x, z), 0))


MARGIN_FIELDS = (
    "way", "wall_run", "skipped", "shell_edge", "edge", "rule", "slots", "stacks",
    "calls", "first_gap", "last_gap", "first_calls", "last_calls", "adjacent_open",
    "period", "indexed", "reindexed", "removed", "added",
)


def stack_margins(model):
    """Measure actual stack margins and isolate the modular test from other gates."""
    for building in model:
        rows = list(bay_rows([building]))
        base = dict(way=building["id"])
        if not rows:
            yield dict(**base, skipped="no slots")
            continue
        if len({(r["x"], r["z"]) for r in rows}) != len(rows):
            yield dict(**base, skipped="repeated centre")
            continue
        if sum(r["apartment_calls"] for r in rows) != len(building["balcony_sites"]):
            yield dict(**base, skipped="unmatched balcony")
            continue
        runs = {}
        for row in rows:
            runs.setdefault(row["wall_run"], []).append(row)
        for run, wall in runs.items():
            first, last = wall[0], wall[-1]
            identity = dict(**base, wall_run=run)
            n = len(wall)
            if any(r["slots"] != n or r["slot"] != i or r["shell_edge"] != first["shell_edge"]
                   or r["rule"] != first["rule"] for i, r in enumerate(wall)):
                yield dict(**identity, skipped="inconsistent run")
                continue
            stacks = [i for i, r in enumerate(wall) if r["apartment_calls"]]
            edge = first["edge"] if all(r["edge"] == first["edge"] for r in wall) else None
            result = dict(**identity, shell_edge=first["shell_edge"], edge=edge, slots=n,
                          rule=first["rule"], stacks=len(stacks), calls=sum(r["apartment_calls"] for r in wall),
                          first_calls=first["apartment_calls"], last_calls=last["apartment_calls"])
            if stacks:
                result.update(first_gap=stacks[0], last_gap=n - 1 - stacks[-1])
            if last["apartment_calls"] and n > 1:
                prev = wall[-2]
                result["adjacent_open"] = not (prev["door"] or prev["stair"] or prev["apartment_calls"])
            period = {"third": 3, "fourth": 4}.get(first["rule"])
            if period and stacks:
                # Compare only when the index condition and fixed door mask reproduce
                # the entire observed wall. This is not a replay of the renderer.
                available = {i for i, r in enumerate(wall) if not r["door"] and not r["stair"]}
                indexed = {i for i in available if i % period == 1}
                if indexed == set(stacks):
                    reverse = {i for i in available if (n - 1 - i) % period == 1}
                    result.update(period=period, indexed=len(indexed), reindexed=len(reverse),
                                  removed=len(indexed - reverse), added=len(reverse - indexed))
            yield result


def facade_pattern(building):
    """Return a comparable cyclic trace only for complete four-edge runs."""
    if len(building["p"]) != 4:
        return "", "footprint"
    rows = list(bay_rows([building]))
    if not rows:
        return "", "no slots"
    centres = {(r["x"], r["z"]) for r in rows}
    if len(centres) != len(rows):
        return "", "repeated centre"
    if sum(r["apartment_calls"] for r in rows) != len(building["balcony_sites"]):
        return "", "unmatched balcony"
    calls = [r["call_index"] for r in rows if r["door"]]
    if None in calls or sorted(calls) != list(range(len(building["sides"]))):
        return "", "unmatched door"

    walls = []
    start = 0
    for edge in range(4):
        if start >= len(rows):
            return "", "missing wall"
        size = rows[start]["slots"]
        if not isinstance(size, int) or size <= 0:
            return "", "invalid slot count"
        wall = rows[start:start + size]
        if len(wall) != size or any(
            r["shell_edge"] != edge or r["slots"] != size or r["slot"] != i
            or r.get("wall_run") != wall[0].get("wall_run")
            for i, r in enumerate(wall)
        ):
            return "", "split or incomplete run"
        if any(r["door"] != r["stair"] or (r["door"] and r["apartment_calls"]) for r in wall):
            return "", "nonstandard stair"
        walls.append("".join("D" if r["door"] else "B" if r["apartment_calls"] else "."
                             for r in wall))
        start += size
    if start != len(rows):
        return "", "additional run"
    # Ignore the starting corner but preserve adjacency and winding.
    cycle = min(walls[i:] + walls[:i] for i in range(4))
    return str(building["n"]) + "|" + "/".join(cycle), ""


def pattern_rows(model):
    rows = [(b["id"], *facade_pattern(b)) for b in model]
    counts = Counter(pattern for _, pattern, _ in rows if pattern)
    for way, pattern, reason in rows:
        yield dict(way=way, pattern=pattern, members=counts[pattern], skipped=reason)


END_FIELDS = ("way", "skipped", "length_delta_m", "different_stacks") + tuple(
    f"{side}_{key}" for side in ("shorter", "longer")
    for key in ("edge", "length_m", "bays", "stacks", "calls", "rule")
)


def end_pair(building):
    """Compare opposite short edges using actual generated slots, not predicted thresholds."""
    p = building["p"]
    if len(p) != 4:
        return dict(skipped="footprint")
    lengths = [math.dist(p[i], p[(i + 1) % 4]) for i in range(4)]
    a, b, c, _ = sorted(range(4), key=lengths.__getitem__)
    if lengths[a] == 0 or (b - a) % 4 != 2 or lengths[c] < 2 * lengths[b]:
        return dict(skipped="ambiguous ends")
    rows = list(bay_rows([building]))
    if (any(t["edge"] is None for t in rows)
            or len({(t["x"], t["z"]) for t in rows}) != len(rows)
            or sum(t["apartment_calls"] for t in rows) != len(building["balcony_sites"])):
        return dict(skipped="ambiguous slot join")
    result = dict(length_delta_m=lengths[b] - lengths[a])
    for side, edge in (("shorter", a), ("longer", b)):
        wall = [t for t in rows if t["edge"] == edge]
        if not wall or any(t["wall_run"] != wall[0]["wall_run"] or t["slots"] != len(wall)
                           or t["slot"] != i for i, t in enumerate(wall)):
            return dict(skipped="missing or split end")
        result.update({side + "_edge": edge, side + "_length_m": lengths[edge],
                       side + "_bays": len(wall),
                       side + "_stacks": sum(t["apartment_calls"] > 0 for t in wall),
                       side + "_calls": sum(t["apartment_calls"] for t in wall),
                       side + "_rule": " ".join(sorted({t["rule"] for t in wall}))})
    result["different_stacks"] = result["shorter_stacks"] != result["longer_stacks"]
    return result


def end_rows(model):
    for b in model:
        yield dict(way=b["id"], **end_pair(b))


def spacing_rows(model):
    """Compare the second floor on either side of each standard entrance."""
    for building in model:
        ring = building["p"]
        area2 = sum(a[0]*b[1] - a[1]*b[0] for a, b in zip(ring, ring[1:] + ring[:1]))
        doors = [(x, z) for _, _, x, z in building["sides"]]
        stacks = {(x, z) for _, _, x, z, *_ in building["balcony_sites"]}
        windows = [(x, z) for _, floor, x, z, *_ in building["opening_sites"] if floor == 2]
        edges = {p: footprint_edge(ring, *p) for p in [*doors, *stacks, *windows]}
        for i, (x, z) in enumerate(doors):
            edge = edges[x, z] if area2 else None
            row = dict(way=building["id"], call_index=i, edge=edge, x=x, z=z)
            if edge is not None:
                a, b = ring[edge], ring[(edge+1) % len(ring)]
                # Screen right for an observer outside the wall, facing inward.
                length = math.copysign(math.dist(a, b), area2)
                u, v = (a[0]-b[0])/length, (a[1]-b[1])/length
                row["heading"] = round(math.degrees(math.atan2(v, u)) % 360, 2) % 360

                def offsets(points):
                    return [(px-x)*u + (pz-z)*v for px, pz in points if edges[px, pz] == edge]

                stairs, bays, panes = map(offsets, (doors, stacks, windows))
                for side, sign in (("left", -1), ("right", 1)):
                    stop = min((sign*d for d in stairs if sign*d > .1), default=math.inf)
                    nearest = min((sign*d for d in bays if .1 < sign*d < stop), default=None)
                    if nearest is not None:
                        row[side+"_stack_m"] = round(nearest, 3)
                        row[side+"_windows"] = sum(.2 < sign*d < nearest-.2 for d in panes)
            yield row


YARD_FIELDS = ("way", "walk", "source", "start_x", "start_z", "end_x", "end_z",
               "entry_call", "kind", "x", "z")


def yard_rows(model):
    """Keep walks without sites and buildings without walks in the output."""
    for b in model:
        if not b["walks"]:
            yield dict(way=b["id"])
        for i, walk in enumerate(b["walks"]):
            x, z = walk["p"]
            tx, tz = walk["to"]
            calls = [j for j, side in enumerate(b["sides"])
                     if math.hypot(side[2]-x, side[3]-z) < .25]
            row = dict(way=b["id"], walk=i, source=walk["source"], start_x=x, start_z=z,
                       end_x=tx, end_z=tz, entry_call=calls[0] if len(calls) == 1 else "")
            for site in walk["sites"] or [{}]:
                yield dict(row, **site)


WALK_FIELDS = ("way", "walk", "source", "x", "z", "entries", "nearest_call",
               "call_gap_m", "leaf_gap_m", "window_gap_m", "status")


def walk_links(model):
    """Check walk origins against standard door centres, independently of furniture."""
    for b in model:
        calls = [side[2:4] for side in b["sides"]]
        leaves = [(x + u*t, z + v*t) for x, z, u, v, t, *_ in b["leaves"]]
        windows = [(x, z) for _, floor, x, z, *_ in b["opening_sites"] if floor == 1]
        for i, walk in enumerate(b["walks"]):
            p = walk["p"]
            row = dict(way=b["id"], walk=i, source=walk["source"], x=p[0], z=p[1],
                       entries=len(calls))
            for field, points in (("leaf_gap_m", leaves), ("window_gap_m", windows)):
                if points:
                    row[field] = round(min(math.dist(p, q) for q in points), 6)
            nearest = sorted((math.dist(p, q), k) for k, q in enumerate(calls))
            if not nearest:
                yield dict(row, status="no standard call")
                continue
            gap, k = nearest[0]
            row["call_gap_m"] = round(gap, 6)
            if len(nearest) > 1 and nearest[1][0] - gap < 1e-6:
                yield dict(row, status="tie")
                continue
            row["nearest_call"] = k
            if gap >= .25:
                status = "offset"
            elif len(nearest) > 1 and nearest[1][0] < .25:
                status = "ambiguous"
            elif gap >= .01:
                status = "near"
            else:
                u, v, x, z = b["sides"][k]
                matches = sum(leaf[2:4] == [u, v] and math.dist(q, (x, z)) < .001
                              for leaf, q in zip(b["leaves"], leaves))
                status = "aligned" if matches == 1 else "unresolved leaf"
            yield dict(row, status=status)


END_SEAT_FIELDS = ("way", "walk", "source", "end_x", "end_z", "sites_6m", "beyond_start",
                   "nearest_kind", "distance_m", "bench_x", "bench_z", "owner")


def end_seats(model):
    """Compare six-metre searches at each end of the same walk, even for offset paths."""
    for b in model:
        for i, walk in enumerate(b["walks"]):
            end, sites = walk["to"], walk["endSeats"]
            row = dict(way=b["id"], walk=i, source=walk["source"], end_x=end[0], end_z=end[1],
                       sites_6m=len(sites),
                       beyond_start=sum(math.dist(site["p"], walk["p"]) > 6 for site in sites))
            if sites:
                site = min(sites, key=lambda s: math.dist(s["p"], end))
                row.update(nearest_kind=site["kind"], distance_m=round(math.dist(site["p"], end), 3),
                           bench_x=site["p"][0], bench_z=site["p"][1], owner=site.get("building", ""))
            yield row


BENCH_FIELDS = ("way", "entry_call", "x", "z", "walk_matches", "walk_source", "sites_6m",
                "nearest_kind", "distance_m", "bench_x", "bench_z", "owner", "origin_x", "origin_z")


def bench_rows(model):
    """Keep the door denominator. A nearby bench can belong to a different entrance."""
    for b in model:
        if not b["sides"]:
            yield dict(way=b["id"])
        for i, (side, sites) in enumerate(zip(b["sides"], b["seats"], strict=True)):
            p = side[2:4]
            walks = [w for w in b["walks"] if math.dist(w["p"], p) < .01]
            row = dict(way=b["id"], entry_call=i, x=p[0], z=p[1], walk_matches=len(walks),
                       walk_source=walks[0]["source"] if len(walks) == 1 else "", sites_6m=len(sites))
            if sites:
                site = min(sites, key=lambda s: math.dist(s["p"], p))
                row.update(nearest_kind=site["kind"], distance_m=round(math.dist(site["p"], p), 3),
                           bench_x=site["p"][0], bench_z=site["p"][1])
                if site["kind"] == "entrance":
                    row.update(owner=site["building"], origin_x=site["door"][0], origin_z=site["door"][1])
            yield row


BALCONY_FIELDS = "way apartment_calls fitting_calls fitting_enclosed".split()


def balcony_rows(model):
    for b in model:
        sites = b["fitting_sites"]
        yield dict(way=b["id"], apartment_calls=b["bal"], fitting_calls=len(sites),
                   fitting_enclosed=sum(site[-1] for site in sites))


def repository_state():
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

    return git("rev-parse", "HEAD"), bool(git("status", "--porcelain"))


def check_run_state(start, end):
    if start != end:
        raise RuntimeError("Repository revision or dirty status changed during the audit. Rerun in a stable checkout.")


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--inventory", type=Path, default=SKILL / "baseline/groups.csv")
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--group", type=int, default=1)
    scope.add_argument(
        "--all", action="store_true", help="Probe every inventory group in one World"
    )
    parser.add_argument("--openings", action="store_true", help="Record ordinary facade openings")
    parser.add_argument("--frontages", action="store_true", help="Trace storefront and streetDisplay calls")
    parser.add_argument("--context", action="store_true", help="Export render buildings and details")
    parser.add_argument("--levels", action="store_true", help="Trace the selected storey count rule")
    parser.add_argument("--bays", action="store_true", help="Trace balcony selection by facade slot")
    parser.add_argument("--fittings", action="store_true", help="Count generic balconies separately")
    parser.add_argument("--slabs", action="store_true", help="Test balcony slabs against nearby meshes")
    parser.add_argument("--yards", action="store_true", help="Trace yard furniture to entrance walks")
    parser.add_argument("--replay", action="store_true", help="Check alternative fallback walk targets")
    parser.add_argument("--labels", type=Path, nargs=2)
    args = parser.parse_args()
    out = external(args.output)
    if out.exists():
        parser.error("Choose a new directory for this run")
    start = repository_state()
    frozen = freeze(args.inventory, None if args.all else args.group)
    expected = set(map(key, frozen))
    first = second = dict.fromkeys(expected, "?")
    if args.labels:
        if args.labels[0].samefile(args.labels[1]):
            parser.error("Supply independent reviews")
        first, second = (labels(p, expected) for p in args.labels)
    command = ["node", str(SKILL / "scripts/probe.mjs"), "--with-outlines"]
    if args.context:
        command.append("--context")
    if args.levels:
        command.append("--levels")
    if args.openings:
        command.append("--openings")
    if args.yards:
        command.append("--yards")
    if args.replay:
        if not (args.yards and args.openings):
            parser.error("--replay requires --yards and --openings")
        command.append("--replay")
    if args.frontages:
        command.append("--frontages")
    if args.bays:
        command.append("--bays")
    if args.fittings:
        command.append("--fittings")
    if args.slabs:
        command.append("--slabs")
    result = json.loads(
        subprocess.check_output(
            command,
            cwd=ROOT,
            input=json.dumps(list(frozen)),
            text=True,
        )
    )
    model = result["model"]
    if [b["id"] for b in model] != list(frozen):
        raise ValueError("Inventory drift")
    rows = []
    views = []
    rings = list(bounds(result["rings"]))
    for b in model:
        way = b["id"]
        k = key(way)
        prior = frozen[way]
        # Preserve the denominator even when a rectangular wall model is unsafe.
        try:
            both = list(cameras(b))
            v = both[0]
            a, c = counts(b, v)
            near = nearby(rings, way, v)
            views.extend(stand(c, near) for c in both)
            status = review(a, c, first[k], second[k])
        except ValueError as error:
            a = c = None
            v = dict(zip(("x", "y"), (sum(axis) / len(axis) for axis in zip(*b["p"]))))
            status = "manual geometry"
            print(way, error, file=sys.stderr)
        single, estimate = alternatives(b, a, c)
        rows.append(
            dict(
                group=prior["group"],
                way=way,
                key=k,
                address=prior.get("address", ""),
                entries_A=a,
                entries_B=c,
                baseline_entries=prior.get("entries", ""),
                balconies=b["bal"],
                enclosed=sum(site[-1] for site in b["balcony_sites"]),
                entries=b["entries"],
                floors=b["n"],
                section_m=b["module"],
                larger_row=single,
                module_estimate=estimate,
                baseline_balconies=prior.get("balconies", ""),
                plan=" ".join(b["plan"]),
                mapped=b["mapped"],
                specific=b["specific"],
                shop=b["shop"],
                first=first[k],
                second=second[k],
                review=status,
                lon=round(35.11 + v["x"] / 74800, 7),
                lat=round(47.85 - v["y"] / 111180, 7),
            )
        )

    check_run_state(start, repository_state())
    summary = dict(
        revision=start[0],
        dirty=start[1],
        group="all" if args.all else args.group,
        buildings=len(rows),
        both=sum(bool(r["entries_A"] and r["entries_B"]) for r in rows),
        hidden_views=sum(not v["open"] for v in views),
        labels_used=bool(args.labels),
        triage=Counter(r["review"] for r in rows),
    )
    out.mkdir(parents=True)
    (out / "references").mkdir()
    (out / "model.json").write_text(json.dumps(model))
    if args.context:
        (out / "context.json").write_text(json.dumps(result["context"]))
    (out / "views").write_text("".join(json.dumps(v) + "\n" for v in views))
    (out / "summary.json").write_text(json.dumps(summary, indent=2))
    if args.openings:
        save_csv(out / "openings.csv", opening_rows(model), OPENING_FIELDS)
        save_csv(out / "thresholds.csv", threshold_rows(model), THRESHOLD_FIELDS)
        save_csv(out / "service.csv", service_rows(model), SERVICE_FIELDS)
        save_csv(out / "spacing.csv", spacing_rows(model), SPACING_FIELDS)
    if args.frontages:
        save_csv(out / "frontages.csv", frontage_rows(model), FRONT_FIELDS)
    if args.bays:
        save_csv(out / "bays.csv", bay_rows(model), BAY_FIELDS)
        save_csv(out / "stack-margins.csv", stack_margins(model), MARGIN_FIELDS)
        save_csv(out / "end-walls.csv", end_rows(model), END_FIELDS)
        save_csv(out / "patterns.csv", pattern_rows(model), ("way", "pattern", "members", "skipped"))
    if args.fittings:
        save_csv(out / "balcony-paths.csv", balcony_rows(model), BALCONY_FIELDS)
    if args.slabs:
        contacts = (dict(way=b["id"], **c) for b in model for c in b["contacts"])
        fields = "way call x y z u v width depth neighbor triangles".split()
        save_csv(out / "slabs.csv", contacts, fields)
    if args.yards:
        save_csv(out / "benches.csv", bench_rows(model), BENCH_FIELDS)
        save_csv(out / "walk-seats.csv", end_seats(model), END_SEAT_FIELDS)
        save_csv(out / "yards.csv", yard_rows(model), YARD_FIELDS)
        if args.openings:
            save_csv(out / "walk-links.csv", walk_links(model), WALK_FIELDS)
    if args.replay:
        fields = "way walk original control call trial original_id trial_id end_x end_z shift_m status".split()
        checks = (dict(way=b["id"], **r) for b in model for r in b.get("replay", []))
        save_csv(out / "walk-replay.csv", checks, fields)
    if args.levels:
        fields = "way floors rule levels guess height estimated".split()
        inputs = (dict(way=b["id"], floors=b["n"], **b["level_inputs"]) for b in model)
        save_csv(out / "levels.csv", inputs, fields)
    save_csv(out / "review.csv", rows)
    save_csv(
        out / "blank.csv",
        [dict(key=k, access="?", reason="") for k in sorted(expected)],
    )
    save_csv(out / "street.csv", street_rows(views), STREET_FIELDS)
    print(json.dumps(summary))


if __name__ == "__main__":
    run()
