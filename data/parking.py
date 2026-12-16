"""Reconstruct possible parked-car positions within mapped surface lots.

Run from apps/zp with a regional PBF and an existing city snapshot. Refuse
to replace edited footprints. Vehicles are estimates, never survey records.
"""

import argparse
import json
import math
import random
from pathlib import Path

import osmium as osm
import shapely as sh

from prepare import REGION, area_type, clipped, optional, points, xy


def inventory(path):
    for obj in osm.FileProcessor(path).with_areas().with_filter(
        osm.filter.EntityFilter(osm.osm.AREA)
    ).with_filter(osm.filter.TagFilter(('amenity', 'parking'), ('amenity', 'parking_space'))):
        t = obj.tags
        if t.get('building') or t.get('parking') in ('underground', 'multi-storey'):
            continue
        space = t.get('amenity') == 'parking_space'
        if not space and area_type(t) != 'parking':
            continue
        for ring in obj.outer_rings():
            if len(ring) < 4 or not ring[0].location.valid():
                continue
            poly = sh.Polygon([xy(n) for n in ring], [[xy(n) for n in h] for h in obj.inner_rings(ring)])
            if not REGION.intersects(poly):
                continue
            for g in clipped(poly, .25):
                holes = [points(h) for h in g.interiors]
                capacity = t.get('capacity', '')
                meta = dict(id=obj.orig_id(), **optional(
                    relation=not obj.from_way(), space=space, surface=t.get('surface'),
                    access=t.get('access'), orientation=t.get('orientation'),
                    capacity=int(capacity) if capacity.isdecimal() else None))
                yield dict(type='parking', p=points(g.exterior), parking=meta, **optional(holes=holes))


def exclusions(city):
    # Keep the full road/footpath corridor, plus room to turn where a
    # mapped access ends at a lot rather than continuing into the polygon.
    for r in city['roads']:
        line = sh.LineString(r['p'])
        yield line.buffer(r['w']/2 + .48, quad_segs=4)
        if r['type'] == 'service':
            for p in [r['p'][0], r['p'][-1]]:
                yield sh.Point(p).buffer(5.2, quad_segs=6)
    for b in city['buildings']:
        yield sh.Polygon(b['p']).buffer(.85, quad_segs=2)
        for p in b.get('entrances', []):
            yield sh.Point(p).buffer(3)
    for a in city['areas']:
        if a['type'] in ('water', 'pitch', 'pedestrian'):
            yield sh.Polygon(a['p'], a.get('holes')).buffer(.6)
    for o in city['items']:
        if o['type'] in ('tree', 'bench', 'street_lamp'):
            yield sh.Point(o['p']).buffer(.75)
        if o['type'] in ('bus_stop', 'crossing', 'clock', 'fountain'):
            yield sh.Point(o['p']).buffer(4)
    for place in city['places']:
        yield sh.LineString([place['p'], place['target']]).buffer(3)


def envelope(x, z, angle):
    u, v = math.cos(angle), -math.sin(angle)
    return sh.Polygon([(x+a*u-b*v, z+a*v+b*u)
                       for a, b in [(-2.35, -1.09), (2.35, -1.09), (2.35, 1.09), (-2.35, 1.09)]])


def lot_axes(poly):
    # Project the hull onto each straight edge. Explicit projections handle
    # vertical kerbs without division by slope in GEOS oriented_envelope.
    coords = list(poly.convex_hull.exterior.coords)
    frames = []
    for a, b in zip(coords, coords[1:]):
        length = math.dist(a, b)
        dx, dz = (b[0]-a[0])/length, (b[1]-a[1])/length
        u = [x*dx + z*dz for x, z in coords]
        v = [z*dx - x*dz for x, z in coords]
        width, depth = max(u)-min(u), max(v)-min(v)
        origin = (min(u)*dx - min(v)*dz, min(u)*dz + min(v)*dx)
        if width >= depth:
            frames.append((width*depth, origin, dx, dz, width, depth))
        else:
            frames.append((width*depth, (origin[0]+width*dx, origin[1]+width*dz), -dz, dx, depth, width))
    return min(frames, key=lambda row: round(row[0], 6))[1:]


def candidates(poly, meta, blocked):
    # Only fill perimeter rows. Extra interior rows would need reliable
    # aisle positions. A second row must leave a continuous central lane.
    a, dx, dz, length, depth = lot_axes(poly)
    yaw = -math.atan2(dz, dx)
    diagonal = meta.get('orientation') == 'diagonal'
    parallel = depth < 5.2 or meta.get('orientation') == 'parallel'
    step, inset, turn = (5.85, 1.37, 0) if parallel else (
        (3.35, 2.83, math.pi/3) if diagonal else (2.84, 2.65, math.pi/2))
    count = int((length - (2.3 if diagonal else .2))/step)
    if count < 1:
        return []
    rows = []
    for side in [1, -1]:
        best = []
        for shift in [0, .8, 1.6]:
            row = []
            v = inset + shift if side == 1 else depth-inset-shift
            for i in range(count):
                u = length/2 + (i-(count-1)/2)*step
                x = round(a[0] + dx*u - dz*v, 2)
                z = round(a[1] + dz*u + dx*v, 2)
                angle = round(yaw-side*turn, 5)
                box = envelope(x, z, angle)
                if poly.covers(box) and not blocked.intersects(box):
                    row.append((x, z, angle))
            if len(row) > len(best):
                best = row
        rows.append(best)
    return rows[0]+rows[1] if depth >= 2*(inset+1.6)+10 else max(rows, key=len)


def populate(city):
    obstacles = sh.STRtree(list(exclusions(city)))
    occupied = []
    lots = [a for a in city['areas'] if a['type'] == 'parking']
    for lot in sorted(lots, key=lambda a: a['parking']['id']):
        meta = lot['parking']
        meta['cars'] = []
        if meta.get('access') in ('no', 'private', 'permit'):
            continue
        poly = sh.Polygon(lot['p'], lot.get('holes'))
        if not poly.is_valid or poly.area < 20:
            continue
        nearby = obstacles.query(poly, predicate='intersects')
        blocked = sh.union_all(list(obstacles.geometries[nearby])+[p for p in occupied if p.intersects(poly)])
        sh.prepare(blocked)
        sh.prepare(poly)
        bays = candidates(poly, meta, blocked)
        # Local seed avoids moving cars across town after a single map edit.
        rng = random.Random(meta['id'])
        rng.shuffle(bays)
        limit = min(32, meta.get('capacity', len(bays)), round(len(bays)*rng.uniform(.34, .57)))
        for x, z, angle in bays[:limit]:
            yaw = round(angle+(math.pi if rng.random() < .38 else 0), 5)
            meta['cars'].append([x, z, yaw])
            occupied.append(envelope(x, z, yaw))
    return lots


def enrich(city, path):
    def key(a):
        return tuple(map(tuple, a['p']))
    found = list(inventory(path))
    lookup = {key(a): a for a in found if not a['parking'].get('space')}
    # Existing lot geometry belongs to the base map. Only add the separately
    # tagged parking_space polygons and metadata, never replace manual shapes.
    areas = [a for a in city['areas'] if not a.get('parking', {}).get('space')]
    for a in areas:
        if a['type'] == 'parking':
            original = lookup.pop(key(a))
            if original.get('holes') != a.get('holes'):
                raise ValueError('Parking islands differ from input map')
            a['parking'] = original['parking']
    if lookup:
        raise ValueError('Refresh the base parking inventory before enriching')
    city['areas'] = areas+[a for a in found if a['parking'].get('space')]
    return populate(city)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pbf')
    parser.add_argument('city', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    city = json.loads(args.city.read_text())
    lots = enrich(city, args.pbf)
    print(len(lots), 'lots,', sum(bool(a['parking']['cars']) for a in lots), 'occupied,',
          sum(len(a['parking']['cars']) for a in lots), 'cars')
    args.out.write_text(json.dumps(city, ensure_ascii=False, separators=(',', ':'), allow_nan=False))
