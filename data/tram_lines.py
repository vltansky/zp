"""Extract OSM tram routes and tram stops from the same PBF used for city.json.

    python3 data/tram_lines.py <extract.osm.pbf>

Writes data/tramLines.json:
- lines: route=tram relations with a ref, their member ways present in the map,
  in member order.
- stops: the point where a tram halts, projected onto the nearest mapped
  running track (not a depot yard). A stop position on the rails is used as
  is. A platform without one is projected onto the track beside it.
"""
import json
import math
from pathlib import Path
import sys

import osmium

DATA = Path(__file__).resolve().parent
# Same projection as the game: metres from 47.85 N, 35.11 E, X east, Z south.
def project(lon, lat):
    return ((lon - 35.11) * 74800, (47.85 - lat) * 111180)


def nearest(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)
    t = min(1, max(0, t))
    return (a[0] + dx * t, a[1] + dz * t)


def snap(p, tracks):
    best = (math.inf, None, None)
    for road in tracks:
        for a, b in zip(road['p'], road['p'][1:]):
            q = nearest(p, a, b)
            d = math.dist(p, q)
            if d < best[0]:
                best = (d, road['id'], q)
    return best


def extract(path, city):
    tracks = [r for r in city['roads'] if r['type'] == 'tram' and not r.get('yard')]
    present = {r['id'] for r in city['roads'] if r['type'] == 'tram'}
    x0, z0, x1, z1 = city['bounds']
    lines, platforms, positions = [], [], []
    for relation in osmium.FileProcessor(path, osmium.osm.RELATION):
        if relation.tags.get('route') != 'tram' or not relation.tags.get('ref'):
            continue
        ways = [m.ref for m in relation.members if m.type == 'w' and m.ref in present]
        if ways:
            lines.append(dict(id=relation.id, ref=relation.tags['ref'], ways=ways))
    for node in osmium.FileProcessor(path, osmium.osm.NODE):
        t = node.tags
        tram = t.get('tram') == 'yes' or t.get('railway') == 'tram_stop'
        if not tram:
            continue
        p = project(node.location.lon, node.location.lat)
        if not (x0 <= p[0] <= x1 and z0 <= p[1] <= z1):
            continue
        row = dict(id=node.id, name=t.get('name'), p=p)
        if t.get('railway') == 'tram_stop' or t.get('public_transport') == 'stop_position':
            positions.append(row)
        elif t.get('public_transport') == 'platform' or t.get('railway') == 'platform':
            platforms.append(row)
    stops, skipped = [], []
    # A stop position lies on the rails, up to 8 m off the simplified map
    # centreline at a few industrial stops. A platform stands beside them.
    for kind, rows, reach in (('position', positions, 8.0), ('platform', platforms, 9.0)):
        for row in rows:
            d, road, q = snap(row['p'], tracks)
            if road is None or d > reach:
                skipped.append(dict(id=row['id'], name=row['name'], kind=kind, off=round(d, 1)))
                continue
            # A platform already served by a stop position on the same track nearby adds nothing.
            if kind == 'platform' and any(s['road'] == road and math.dist(s['p'], q) < 40 for s in stops):
                continue
            stops.append(dict(id=row['id'], name=row['name'], kind=kind, road=road,
                              p=[round(q[0], 2), round(q[1], 2)]))
    return dict(
        lines=sorted(lines, key=lambda r: r['id']),
        stops=sorted(stops, key=lambda s: s['id']),
        skipped=sorted(skipped, key=lambda s: s['id']),
    )


if __name__ == '__main__':
    result = extract(sys.argv[1], json.loads((DATA / 'city.json').read_text()))
    text = json.dumps(result, ensure_ascii=False, separators=(',', ':'))
    (DATA / 'tramLines.json').write_text(text + '\n')
    print(len(result['lines']), 'lines', len(result['stops']), 'stops', len(result['skipped']), 'skipped')
