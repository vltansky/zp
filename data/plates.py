"""Build wall references from the same OSM snapshot as city.json."""
from collections import Counter, defaultdict
import json
from math import hypot
from pathlib import Path
import re
import sys

import osmium as osm
import shapely as sh
from shapely.ops import nearest_points

from housing_match import address_book, key

# The city report of 21 Nov 2024 names five streets. Outside those corridors
# keep the existing enamel design. Do not extrapolate district colours.
DISTRICTS = {2825875: 'ole', 2825878: 'dni', 2825879: 'voz', 2825877: 'kos'}


def street_key(name):
    return key(name, '')[:2]


NEW = {street_key(name): code for name, code in [
    ('Соборний проспект', 'sob'), ('вулиця В’ячеслава Зайцева', 'zai'),
    ('бульвар Марії Примаченко', 'pry'), ('вулиця Фанатська', 'fan'),
    ('вулиця Дмитра Донцова', 'don')]}


def modern(name, district):
    street = NEW.get(street_key(name))
    if street and district in DISTRICTS:
        return DISTRICTS[district] + '-' + street
    return ''


def districts(pbf):
    outer = {r.id: [m.ref for m in r.members if m.role == 'outer' and m.type == 'w']
             for r in osm.FileProcessor(pbf, osm.osm.RELATION) if r.id in DISTRICTS}
    wanted = {i for ids in outer.values() for i in ids}
    lines = {}
    for w in osm.FileProcessor(pbf, osm.osm.NODE | osm.osm.WAY).with_locations():
        if w.is_way() and w.id in wanted and all(n.location.valid() for n in w.nodes):
            lines[w.id] = sh.LineString([((n.lon-35.11)*74800, (47.85-n.lat)*111180) for n in w.nodes])
    return {i: sh.polygonize([lines[k] for k in ids])
            for i, ids in outer.items() if ids and all(k in lines for k in ids)}


def frontage(shape, street, index):
    # Return original vertex indices in the renderer's clockwise winding.
    # The map may not share a node with the road. Test its actual sightline.
    points = list(shape.exterior.coords)[:-1]
    candidates = []
    for i, a in enumerate(points):
        j = (i+1) % len(points)
        start, end = (j, i) if shape.exterior.is_ccw else (i, j)
        (x, z), (u, v) = points[start], points[end]
        length = hypot(u-x, v-z)
        if length < 4.2:
            continue
        mid = sh.Point((x+u)/2, (z+v)/2)
        target = nearest_points(mid, street)[1]
        dist = mid.distance(target)
        if not 1.5 < dist < 86:
            continue
        cosine = ((x-u)*(mid.y-target.y) + (v-z)*(mid.x-target.x)) / (length*dist)
        if cosine < .76:
            continue
        sight = sh.LineString([mid, target])
        clear = sh.LineString([sight.interpolate(.12), target])
        if len(index.query(clear, predicate='intersects')):
            continue
        candidates.append((dist + (1-cosine)*34 - min(26, length)*.12, start, end))
    return min(candidates)[1:] if candidates else None


def rows(city, pbf):
    boundaries = districts(pbf)
    index = sh.STRtree([sh.Polygon(b['p']).buffer(0) for b in city['buildings']])
    # Multipolygon parts share an OSM ID. A single vertex index cannot
    # identify one of those parts after the rendering pipeline splits them.
    counts = Counter(b['id'] for b in city['buildings'])
    roads = defaultdict(list)
    for r in city['roads']:
        if r.get('name') and r['type'] not in ('footway', 'path', 'tram', 'rail', 'service', 'steps'):
            roads[street_key(r['name'])].append(r['p'])
    streets = {k: sh.MultiLineString(parts) for k, parts in roads.items()}
    for b in address_book(pbf, city):
        if counts[b['id']] != 1 or b['type'] not in ('apartments', 'residential', 'yes', 'house', 'detached', 'commercial', 'retail', 'office'):
            continue
        name = b['street']
        road = streets.get(street_key(name))
        if road is None or not re.fullmatch(r'[0-9]{1,3}(?:[ /-]?[А-ЩІЇЄЮЯA-Z0-9]{1,3})?', b['number'].upper()):
            continue
        shape = sh.Polygon(b['p'])
        if not shape.is_valid or shape.area < 32:
            continue
        edge = frontage(shape, road, index)
        if edge:
            districts_here = [i for i, area in boundaries.items() if area.contains(shape.centroid)]
            style = modern(name, districts_here[0]) if len(districts_here) == 1 else ''
            yield [b['id'], b['number'], *edge, style]


if __name__ == '__main__':
    data = Path(__file__).parent
    records = sorted(rows(json.loads((data/'city.json').read_text()), sys.argv[1]))
    print(len(records), Counter(r[-1] for r in records))
    (data/'plates.json').write_text(json.dumps(records, ensure_ascii=False, separators=(',', ':'))+'\n')
