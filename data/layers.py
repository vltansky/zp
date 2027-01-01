"""Rebuild the independent map detail layer and a per-block review queue."""
import argparse
from collections import Counter, defaultdict
from datetime import date, timezone, datetime
import hashlib
import json
from math import atan2, cos, sin, sqrt
from pathlib import Path

import shapely as sh
from shapely import STRtree, Point, LineString, Polygon, box

ROOT = Path(__file__).resolve().parent
AUTHORED = {'osm/w138219149', 'osm/w1451573416', 'osm/w1451573417',
            'osm/n1515188573', 'osm/n13313067047', 'ts/1848', 'ts/1890'}
LINE = {'fence', 'wall'}
AREAS = {'stadium', 'playground', 'pitch'}
PATH = {'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'bridleway'}


# Period kiosk pins are not surveyed outlines. Keep the counter on the
# pavement and outside both the platform and the pedestrian underpass.
KIOSK_FITS = {
    'osm/n1515188502': ([47.16, 336.53], 5),
    'osm/n4287997928': ([1605.69, 743.65], 3.5),
}
# Only individually reviewed sites. Retain the recorded area, including
# the pair where the second centre moves 50 cm to keep a walkable gap.
PAVILIONS = {'ts/459', 'ts/460', 'ts/466', 'ts/496', 'ts/855', 'ts/1271'}


# Sobornyi's widened 12.4 m carriageways leave a 2.6 m median in roadLanes.ts.
# Fit only the inferred posts to those kerbs, preserving the survey nodes and
# the geometry used to place all other features. See docs/places/road-lanes.md.
SIGNAL_VERGES = {
    'osm/n325160045': [-445.54, -900.96],
    'osm/n325161162': [-446.07, -902.83],
    'osm/n325161163': [-635.18, -1056.05],
    'osm/n325162203': [-418.12, -879.78],
    'osm/n429170923': [-735.10, -1135.85],
    'osm/n432499692': [-725.96, -1127.21],
    'osm/n711657008': [-646.85, -1042.71],
}


def reviewed_stall(r):
    if r['kind'] == 'pavilion' and r['id'] in PAVILIONS:
        p = [[5127.76, 3183.46]] if r['id'] == 'ts/460' else r['p']
        return dict(r, kind='kiosk', p=p, pavilion=True)
    if r['kind'] == 'kiosk' and r['id'] in KIOSK_FITS:
        p, area = KIOSK_FITS[r['id']]
        return dict(r, p=[p], area=area)
    return r


def registry(rows, when):
    active = {}
    # New registrations can reuse a code at a different point. Uncoded records
    # must remain distinct until their footprints have been checked spatially.
    for f in sorted(rows, key=lambda f: (f['attributes']['REG_DATE'] or 0, f['attributes']['OBJECTID'])):
        a = f['attributes']
        if not a['REG_DATE'] or not a['VALIDITY_TS'] or not a['REG_DATE'] <= when <= a['VALIDITY_TS']:
            continue
        kind = (a['KIND_TS'] or '').strip().lower()
        if kind == 'кіоск':
            k = 'kiosk'
        elif kind.startswith('зупинковий'):
            k = 'shelter'
        elif kind in ('павільон', 'павільйон'):
            k = 'pavilion'
        else:
            continue
        ident = f"ts/{a['OBJECTID']}"
        code = (a['COD_TS_CSTS'] or '').strip().upper()
        key = code if code not in {'', '-', '—'} else ident
        x, z = f['geometry']['x'], f['geometry']['y']
        item = dict(id=ident, kind=k, p=[[round((x-35.11)*74800, 2), round((47.85-z)*111180, 2)]])
        if a['AREA_TS'] and float(a['AREA_TS']) > 0:
            item['area'] = round(float(a['AREA_TS']), 2)
        active[key] = item
    return sorted(active.values(), key=lambda a: int(a['id'][3:]))


def protected(places):
    # Authored scenes own both their silhouettes and their approaches, including
    # off-axis cameras at the school passage, the square and the grade crossing.
    zones = [box(-270, -456, 95, 24), box(-312, -748, 292, -387),
             LineString([(2930, 1803), (3570, 2313)]).buffer(100)]
    for p in places:
        zones.append(LineString([p['p'], p['target']]).buffer(54))
    return sh.union_all(zones)


def cut_line(points, masks):
    line = LineString(points)
    indices = masks.query(line, predicate='intersects')
    if len(indices):
        line = line.difference(sh.union_all(masks.geometries[indices]))
    return [[[round(x, 2), round(z, 2)] for x, z in g.coords]
            for g in sh.get_parts(line) if g.geom_type == 'LineString' and g.length > .75]


def rectangle(p, area, angle):
    u = sqrt(area * 1.38) / 2
    v = area / (4*u)
    c, s = cos(angle), sin(angle)
    return Polygon([(p[0]+i*c-j*s, p[1]+i*s+j*c) for i in (-u,u)
                    for j in ((-v,v) if i < 0 else (v,-v))])


def nearby(tree, g, margin=0):
    return len(tree.query(g, predicate='dwithin', distance=margin)) > 0


def network(city):
    lanes, walks, axes, widths = [], [], [], []
    for road in city['roads']:
        if road.get('bridge') or len(road['p']) < 2:
            continue
        line = LineString(road['p'])
        w = road['w'] / 2
        if road['type'] in PATH:
            walks.append(line.buffer(min(w, 1.55) + .25))
        else:
            lanes.append(line.buffer(w + .36))
            if road['type'] not in {'rail', 'tram'}:
                axes.append(line)
                widths.append(w)
    return STRtree(axes), widths, lanes, walks


def orientation(tree, widths, p):
    idx = tree.nearest(p)
    road = tree.geometries[idx]
    pos = road.project(p)
    q = road.interpolate(pos)
    a, b = road.interpolate(max(0, pos-1)), road.interpolate(pos+1)
    angle = atan2(b.y-a.y, b.x-a.x)
    # The local +Z face is the counter. Turn it toward the street.
    if (q.y-p.y)*cos(angle) < (q.x-p.x)*sin(angle):
        angle += 3.14159265
    return round(angle, 5), widths[idx], q


def merge(city, records):
    bounds = box(*city['bounds'])
    protected_area = protected(city['places'])
    axes, widths, lanes, walks = network(city)
    road = STRtree(lanes)
    structures = STRtree([sh.make_valid(Polygon(b['p'])) for b in city['buildings']] +
                         [sh.make_valid(Polygon(a['p'], a.get('holes'))) for a in city['areas']
                          if a['type'] == 'water'])
    gates = [Point(r['p'][0]).buffer(2.3) for r in records if r['kind'] == 'gate']
    barriers = STRtree([LineString(r["p"]) for r in records if r["kind"] in LINE])
    stops = STRtree([Point(i['p']) for i in city['items'] if i['type'] == 'bus_stop'])
    paths = STRtree(walks)
    output, decisions, occupied, shelters = [], [], [], []
    def review(r, status):
        x, z = r['p'][0]
        decisions.append(dict(id=r['id'], kind=r['kind'], block=[int(x//128), int(z//128)], status=status))
    def register(r):
        ident, kind, ps = r['id'], r['kind'], r['p']
        p = Point(ps[0])
        if ident in AUTHORED or not bounds.covers(p) or protected_area.intersects(p):
            return 'authored-or-boundary'
        if kind in AREAS:
            if len(ps) < 3:
                return "needs-outline"
            poly = Polygon(ps)
            if poly.intersects(bounds.boundary):
                return 'partial-at-map-edge'
            if not poly.is_valid or poly.intersects(protected_area):
                return 'authored-or-invalid'
            if r.get('sport') == 'athletics':
                return 'needs-track-survey'
            if kind == 'stadium' or (kind == 'pitch' and not r.get('sport')):
                return 'needs-sport-or-stands-survey'
            if nearby(structures, poly.centroid, 2):
                return 'footprint-conflict'
            output.append(r)
            return 'placed'
        ang, half, q = orientation(axes, widths, p)
        if kind in {'kiosk', 'pavilion', 'shelter'}:
            if kind == 'shelter' and (nearby(stops, p, 24) or any(p.distance(s) < 12 for s in shelters)):
                return 'existing-stop'
            if kind == 'pavilion' or not (3 <= r.get('area', 8) <= 32):
                return 'needs-large-footprint-survey'
            shape = (rectangle(ps[0], r.get('area', 8), ang) if kind == 'kiosk'
                     else sh.affinity.rotate(box(p.x-2.15,p.y-.81,p.x+2.15,p.y+.81), ang, use_radians=True))
            if shape.intersects(protected_area) or not bounds.covers(shape):
                return 'authored-or-boundary'
            if any(shape.distance(o) < (.75 if ident.startswith('ts/') else 6) for o in occupied):
                return 'near-duplicate'
            if nearby(structures, shape, .45) or nearby(road, shape) or nearby(paths, shape):
                return 'footprint-conflict'
            if kind == 'shelter':
                shelters.append(p)
            occupied.append(shape)
        elif kind == 'signal':
            # OSM marks the controlled junction, not the post. Search for a
            # clear verge on either side and never put the mesh in a lane.
            for side in (1, -1):
                for offset in (0, 3, -3, 6, -6, 9, -9, 12, -12):
                    a = ang if side == 1 else ang + 3.14159265
                    x = q.x + (half+.95)*sin(a) + offset*cos(a)
                    z = q.y - (half+.95)*cos(a) + offset*sin(a)
                    test = Point(x, z)
                    if (bounds.contains(test) and not protected_area.intersects(test)
                            and not nearby(structures, test, .6) and not nearby(road, test, .22)
                            and not nearby(paths, test, .14) and all(o.distance(test)>1.5 for o in occupied)):
                        occupied.append(test)
                        output.append(dict(r, p=[[round(x,2),round(z,2)]], angle=round(a,5)))
                        return 'inferred-verge'
            return 'no-clear-verge'
        elif kind == 'gate':
            # Align the opening with the fence tangent, or across the driveway.
            ang += 1.57079633
            if nearby(barriers, p, 1.5):
                segment = barriers.geometries[barriers.nearest(p)]
                u = segment.project(p)
                left, right = segment.interpolate(max(u-1, 0)), segment.interpolate(u+1)
                ang = round(atan2(right.y-left.y, right.x-left.x), 5)
        else:
            if nearby(structures, p, .45) or nearby(road, p, .25) or any(p.distance(o)<1 for o in occupied):
                return 'footprint-conflict'
        output.append(dict(r, angle=r.get('angle', ang)))
        return 'placed'

    # Earlier sources own occupied space. Clip lines last so an inferred barrier
    # can never close a known gate, existing path or newly placed shelter.
    for r in records:
        if r['kind'] not in LINE:
            review(r, register(reviewed_stall(r)))
    masks = STRtree([protected_area, *lanes, *walks, *gates, *(g.buffer(.35) for g in occupied)])
    for r in records:
        if r['kind'] not in LINE:
            continue
        if r['id'] in AUTHORED:
            review(r, 'authored-or-boundary')
            continue
        parts = cut_line(r['p'], masks)
        for i, part in enumerate(parts):
            output.append(dict(r, p=part, id=f"{r['id']}#{i}"))
        review(r, 'clipped' if parts else 'fully-masked')
    for r in output:
        if r['kind'] == 'signal' and r['id'] in SIGNAL_VERGES:
            r['p'] = [SIGNAL_VERGES[r['id']]]
    return output, decisions


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('osm', type=Path)
    ap.add_argument('registry', type=Path)
    ap.add_argument('report', type=Path)
    ap.add_argument('--date', type=date.fromisoformat, default=date(2016,12,31))
    ap.add_argument('--out', type=Path, default=ROOT/'details.json')
    args = ap.parse_args()
    inputs = [ROOT/'city.json', args.osm, args.registry]
    if len({f.resolve() for f in [*inputs,args.report,args.out]}) != 5:
        ap.error('Use separate paths for every input and output')
    city = json.loads((ROOT/'city.json').read_text())
    midnight = datetime.combine(args.date, datetime.min.time(), tzinfo=timezone.utc)
    ts = registry(json.loads(args.registry.read_text()), int(midnight.timestamp()*1000))
    if args.osm.suffix == '.pbf':
        from osm_details import extract
        osm = extract(args.osm)
    else:
        osm = json.loads(args.osm.read_text())
    if not osm or not ts:
        ap.error('Empty source for this area or date, leaving the snapshot untouched')
    records = ts + osm
    # This period fast_food node has no shop=kiosk tag. Let the normal
    # clearance checks and earlier registry footprints keep priority.
    if not any(r['id'] == 'osm/n442092766' for r in records):
        for item in city['items']:
            if item.get('node') == 442092766 and item.get('retail') == 'fast_food':
                records.append(dict(id='osm/n442092766', kind='kiosk', p=[item['p']], area=9))
                break
    output, decisions = merge(city, records)
    if not output or len({o['id'] for o in output}) != len(output):
        raise ValueError('Empty or duplicate detail layer')
    buckets = defaultdict(Counter)
    for r in decisions:
        buckets[tuple(r['block'])][r['status']] += 1
    for b in city['buildings']:
        x, z = b['p'][0]
        block = buckets[(int(x//128), int(z//128))]
        block['buildings'] += 1
        if not b.get('height') and not b.get('levels'):
            block['height-unknown'] += 1
    accepted = {'placed','inferred-verge','clipped'}
    for counter in buckets.values():
        counter['review'] = sum(counter[key] for key in ('footprint-conflict','needs-outline',
            'needs-track-survey','needs-large-footprint-survey','no-clear-verge',
            'needs-sport-or-stands-survey','partial-at-map-edge'))
    ranked = sorted(buckets.items(), key=lambda pair: (-pair[1]['review'], -pair[1]['height-unknown'], pair[0]))
    summary = dict(accepted=sum(r['status'] in accepted for r in decisions),
                   covered_blocks=len({tuple(r['block']) for r in decisions if r['status'] in accepted}),
                   date=str(args.date), inputs=len(records), registry=len(ts),
                   kinds=Counter(r['kind'] for r in output), decisions=Counter(r['status'] for r in decisions))
    report = dict(**summary, sources={file.name:hashlib.sha256(file.read_bytes()).hexdigest()
                  for file in inputs},
                  blocks=[dict(block=k, counts=v) for k,v in ranked], review=decisions)
    args.report.write_text(json.dumps(report, indent=2)+'\n')
    # A failed refresh must not leave a partial file for Vite to package.
    from tempfile import NamedTemporaryFile
    with NamedTemporaryFile(mode='w', dir=args.out.parent, delete=False) as staged:
        staged.write(json.dumps(output, separators=(',',':'), allow_nan=False)+'\n')
    candidate = Path(staged.name)
    candidate.chmod(0o644)
    candidate.replace(args.out)
    print(summary)


if __name__ == '__main__':
    main()
