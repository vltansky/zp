"""Resolve play equipment against the game's base map, without modifying it."""
import json
import math
from pathlib import Path
import sys

import osmium
from shapely import Point, Polygon, LineString, STRtree
from shapely.affinity import rotate, translate

from prepare import REGION, xy
from osm_details import classify

ROOT = Path(__file__).parent
SIZES = {
    'bridge': (7.9, 1.72), 'tower': (4.3, 1.65), 'swing': (3.1, 1.75), 'seesaw': (3.1, .63),
    'roundabout': (2.4, 2.4), 'sandpit': (2.4, 2.35), 'rope': (10, 2),
    'slide': (2, .66), 'steps': (1.9, .7), 'ladder': (.76, .21), 'bar': (1.8, .12),
    'bench': (1.7, .45), 'platform': (1.1, 1.1), 'pole': (.16, .16),
    'monkey': (2, .95), 'horizontal': (1.6, .16), 'house': (1.8, 1.7),
}
TAGS = {'horizontal_bar': 'horizontal', 'parallel_bars': 'bar', 'monkey_bars': 'monkey',
        'climbing_pole': 'pole', 'youth_bench': 'bench', 'playhouse': 'house'}


def read(name):
    return json.loads((ROOT / (name + '.json')).read_text())


def axes(polygon):
    a, b, c = list(polygon.minimum_rotated_rectangle.exterior.coords)[:3]
    if math.dist(a, b) < math.dist(b, c):
        a, b, c = b, c, a
    return math.atan2(b[1]-a[1], b[0]-a[0]), math.dist(a, b), math.dist(b, c)


def rectangle(x, z, angle, length, width):
    a, b = length / 2, width / 2
    box = Polygon([(-a, -b), (a, -b), (a, b), (-a, b)])
    return translate(rotate(box, angle, use_radians=True), x, z)


def unit(kind, x, z, angle, ref=None, size=None):
    length, width = size or SIZES[kind]
    result = dict(kind=kind, x=round(x, 2), z=round(z, 2), angle=round(angle, 5),
                  length=round(length, 2), width=round(width, 2))
    if ref:
        result['ref'] = ref
    return result


def survey(source):
    centres, gear = {}, []
    for o in osmium.FileProcessor(source).with_locations():
        if o.is_relation() or o.tags.get('access') in ('private', 'no', 'military'):
            continue
        if o.is_node() and o.tags.get('leisure') == 'playground' and classify(o.tags) == 'playground':
            p = Point(xy(o))
            if REGION.covers(p):
                centres[o.id] = p
        tag = o.tags.get('playground')
        kind = TAGS.get(tag, tag)
        if kind == 'bridge' or kind not in SIZES or o.tags.get('military'):
            continue
        if o.is_node():
            shape = Point(xy(o))
        else:
            coords = [xy(n) for n in o.nodes if n.location.valid()]
            if len(coords) < 2:
                continue
            shape = Polygon(coords) if len(coords) >= 4 and coords[0] == coords[-1] else LineString(coords)
        if REGION.covers(shape):
            gear.append((kind, ('n' if o.is_node() else 'w') + str(o.id), shape))
    return centres, gear


def measured(kind, ref, shape, axis):
    size = None
    if shape.geom_type == 'Polygon':
        axis, length, width = axes(shape)
        size = (length, width)
    elif shape.geom_type == 'LineString':
        a, b = shape.coords[0], shape.coords[-1]
        axis = math.atan2(b[1]-a[1], b[0]-a[0])
        size = (math.dist(a, b), SIZES[kind][1])
    if ref in ('n13344696427', 'n13344696429'):
        # These two individual seats are less than 3 m apart. Angle
        # their crossbars across the measured gap, never through each other.
        axis, size = -.53, (1.76, 1.5)
    if ref == 'n13747693711':
        size = (2.5, 1.52)
    if ref == 'w1501201949':
        axis += math.pi
    if kind == 'bar':
        axis = -.38
    return unit(kind, *shape.centroid.coords[0], axis, ref, size)


def outline(polygon):
    return [[round(x, 2), round(z, 2)] for x, z in list(polygon.exterior.coords)[:-1]]


def new_plot(p, axis, obstacles, dimensions):
    # Try rotations before shrinking. Keep the mapped centre fixed even
    # when a path or wall constrains the inferred surface surrounding it.
    for length, width in dimensions:
        for shift in [0, math.pi/2, .38, -.38, .8, -.8]:
            angle = axis + shift
            box = rectangle(p.x, p.y, angle, length, width)
            if REGION.contains(box) and not len(obstacles.query(box, predicate='intersects')):
                return box


# Local +u points to the swings in the May 2013 view. Keep that direction
# independent of GEOS's arbitrary starting corner for the enclosing rectangle.
SOC_AXIS = -.89
SOC_GEAR = [
    ('rocket', -2.82, .64, 0, (1.22, 1.22)),
    ('bar', -.64, 1.65, math.pi/2, (1.78, .47)),
    ('bench', .51, 4, 0, (1.78, .54)),
    ('swing', 4.1, .83, 0, (3.18, 1.85)),
    ('slide', 1.1, -2.55, .21, (4.1, 1.02)),
    ('sandpit', -3.23, -2.77, 0, (2.4, 2.35)),
    ('tyres', -5.66, 0, math.pi/2, (8.4, .21)),
    ('tyres', -2.03, 4.18, 0, (.66, .21)),
    ('tyres', 2.85, 4.18, 0, (.66, .21)),
]


def layout(polygon, ident, obstacles):
    angle, length, width = axes(polygon)
    point = polygon.centroid
    if not polygon.contains(point):
        point = polygon.representative_point()
    if ident == 'soc/175':
        angle = SOC_AXIS
    gear, used = [], []
    c, s = math.cos(angle), math.sin(angle)

    def place(kind, u, v, turn=0, size=None):
        x, z = point.x + u*c - v*s, point.y + u*s + v*c
        shape = rectangle(x, z, angle+turn, *(size or SIZES[kind]))
        if not polygon.covers(shape) or len(obstacles.query(shape, predicate='intersects')):
            return
        if any(other.distance(shape) < .85 for other in used):
            return
        gear.append(unit(kind, x, z, angle+turn, size=size))
        used.append(shape)

    if ident == 'soc/175':
        for piece in SOC_GEAR:
            place(*piece)
        if len(gear) != len(SOC_GEAR):
            raise ValueError('Review the photo layout at Sobornyi 175')
        return gear
    if ident == 'osm/n4387467190':
        place('rope', 0, 0)
        return gear
    if ident == 'mtm/151':
        place('bridge', -3, -1.25)
        place('swing', 4, 1.5)
        place('ladder', 4.6, -2.5)
        return gear
    if ident == 'mtm/170':
        place('roundabout', -2.4, 0)
        place('swing', 2.45, 0)
        place('slide', .2, -2.52, size=(3.7, .76))
        return gear
    if ident == 'mtm/170-sport':
        place('ladder', -3, 0)
        place('monkey', .5, 1.65)
        place('horizontal', 3.8, -1.25)
        return gear
    offset = min(3.1, length*.235)
    deep = width >= 8
    side = min(2.3, width*.21) if deep else 0
    alt = int(ident[5:]) % 3
    if ident == 'osm/n4317791691':
        alt = 1
    if ident == 'gov/w117092403':
        place('roundabout', -.98, 0)
        place('bench', 1.53, 0, math.pi/2)
        return gear
    # Span two decks only if both the wider structure and the swing
    # still fit. Irregular boundaries fall back to the smaller set.
    large = ident in ('gov/w164372292', 'gov/w312042833') or (
        ident.startswith('osm/w') and length >= 17 and width >= 10 and alt == 0)
    if large:
        place('bridge', -2.13, -side, math.pi)
        place('swing', 4.45, -side)
        if len(gear) < 2:
            gear.clear()
            used.clear()
    if not gear and length >= 8.5:
        place('tower', -offset, -side, math.pi)
        place('swing', offset, -side)
    if deep:
        place('roundabout' if alt else 'sandpit', -offset, side)
        place('sandpit' if alt == 1 else 'seesaw', offset, side)
    if ident.startswith('gov/') and deep:
        place('bench', .3, side + 1.91)
    if not gear:
        for kind in ['tower', 'roundabout', 'seesaw', 'bench']:
            for u in [0, -.22, .22]:
                for v in [0, -.2, .2]:
                    place(kind, length*u, width*v)
                    if gear:
                        return gear
    return gear


def courtyards(city, buildings, obstacles, plots):
    houses = {b['id']: p for b, p in zip(city['buildings'], buildings)}
    extra = [Polygon(a['p']).buffer(.5) for a in city['areas'] + read('hardscape')
             if a['type'] in ('parking', 'water', 'pitch', 'flowerbed', 'pedestrian')]
    extra += [Point(x, z).buffer(1.25) for x, z, *_ in read('trees')['nodes'] + read('yardTrees')]
    extra += [Polygon(d['p']).buffer(.75) for d in read('details') if d['kind'] == 'pitch']
    reserved = STRtree(extra)
    # A listed building is evidence of a courtyard, never of a centroid.
    # Reject stale review data if the map now covers or obstructs the site.
    # The two 2013 photo sets identify the same playground, outside the
    # municipal list. Apply the same clearance and duplicate checks to both.
    photo = dict(ways=[163559970], x=-321, z=-690.5, angle=SOC_AXIS, length=12.8, width=10)
    for row in [*read('municipalPlay'), photo]:
        ident = 'soc/175' if row is photo else 'gov/w' + str(row['ways'][0])
        box = rectangle(row['x'], row['z'], row['angle'], row['length'], row['width'])
        if (not REGION.contains(box) or ident in plots
                or any(k not in houses or not 2 <= houses[k].distance(box) <= 35 for k in row['ways'])
                or any(p.distance(box) < 12 for p in plots.values())
                or any(len(tree.query(box, predicate='intersects')) for tree in (obstacles, reserved))):
            raise ValueError(f'Review courtyard placement for {ident}')
        plots[ident] = box
        yield dict(id=ident, kind='playground', p=outline(box), estimated=True)


def build(source):
    city, details = read('city'), read('details')
    centres, gear = survey(source)
    buildings = [Polygon(b['p']).buffer(0) for b in city['buildings']]
    homes = STRtree(buildings)
    blocked = [p.buffer(.85) for p in buildings]
    blocked += [LineString(r['p']).buffer(r['w']/2+.43) for r in city['roads']
                if len(r['p']) >= 2 and not r.get('bridge')]
    blocked += [Point(o['p']).buffer(.75) for o in city['items']
                if o['type'] in ('bench', 'street_lamp', 'tree')]
    blocked += [LineString(d['p']).buffer(.35) for d in details if d['kind'] in ('fence', 'wall')]
    obstacles = STRtree(blocked)
    plots = {r['id']: Polygon(r['p']) for r in details if r['kind'] == 'playground'}
    sites, plans = [], {}
    for key, p in centres.items():
        if any(poly.covers(p) for poly in plots.values()):
            continue
        axis = axes(buildings[homes.nearest(p)])[0]
        dims = [(12.4, 8.7), (10.8, 6.2), (8.8, 4.4), (6, 4), (4, 3)]
        box = new_plot(p, axis, obstacles, dims)
        if box is None:
            raise ValueError(f'No clear area for {key}')
        ident = 'osm/n' + str(key)
        plots[ident] = box
        sites.append(dict(id=ident, kind='playground', p=outline(box), estimated=True))
    # The two entrances overlook the same courtyard. The 2016 documents
    # disagree on the suffix, so use one site in the open patch of canopy.
    if {60908502, 516064592} <= {b['id'] for b in city['buildings']}:
        box = new_plot(Point(2030, 985), .68, obstacles, [(11.2, 7.4)])
        plots['mtm/170'] = box
        sites.append(dict(id='mtm/170', kind='playground', p=outline(box), estimated=True, surface='sand'))
        # Keep the sports equipment on its own clearing, as seen in the
        # 2016 footage. The footprint is estimated between the service lanes.
        sport = new_plot(Point(2017.8, 976), .68, obstacles, [(12, 8)])
        if sport is None or sport.intersects(box):
            raise ValueError('No clear area for mtm/170-sport')
        plots['mtm/170-sport'] = sport
        sites.append(dict(id='mtm/170-sport', kind='playground', p=outline(sport), estimated=True, surface='sand'))
    if any(b['id'] == 60908481 for b in city['buildings']):
        # The opening was filmed in 2016. Keep the assumed footprint in
        # the strip between the two lanes, clear of the door approaches.
        box = new_plot(Point(1210, 530), .66, obstacles, [(16, 10)])
        if box is None:
            raise ValueError('No clear area for mtm/151')
        plots['mtm/151'] = box
        sites.append(dict(id='mtm/151', kind='playground', p=outline(box), estimated=True, surface='sand'))
    sites.extend(courtyards(city, buildings, obstacles, plots))
    for ident, poly in plots.items():
        angle = axes(poly)[0]
        measured_items = [measured(k, ref, shape, angle) for k, ref, shape in gear
                          if poly.covers(shape.centroid)]
        plans[ident] = measured_items or layout(poly, ident, obstacles)
        if not plans[ident]:
            raise ValueError(f'Missing play equipment for {ident}')
    return dict(sites=sites, plans=plans)


if __name__ == '__main__':
    result = build(sys.argv[1])
    Path(sys.argv[2]).write_text(json.dumps(result, separators=(',', ':')) + '\n')
