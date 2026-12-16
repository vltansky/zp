"""Extract piers and fit estimated beach furniture to the two photographed stretches."""
from collections import Counter
import json
from math import atan2, hypot
from pathlib import Path
import sys

import osmium
from shapely import LineString, Point, Polygon, box, union_all

ROOT = Path(__file__).resolve().parent


def pier(way_id, p, area):
    # All open ways in this extract lack widths. Keep them distinguishable
    # from surveyed outlines, including where a pontoon branches in two.
    shape = Polygon(p) if area else LineString(p).buffer(.95, cap_style='flat', join_style='bevel')
    if not shape.is_valid or shape.interiors or shape.area < .5:
        raise ValueError(f'Check pier geometry {way_id}')
    return dict(id=way_id, p=[[round(x, 2), round(z, 2)] for x, z in list(shape.exterior.coords)[:-1]],
                **({} if area else dict(line=True)))


class Shore(osmium.SimpleHandler):
    def __init__(self, bounds):
        super().__init__()
        self.bounds = box(*bounds)
        self.piers, self.beaches = [], []

    def way(self, w):
        if w.tags.get('man_made') != 'pier' and w.id not in (26986750, 27142461):
            return
        p = [(round((n.lon - 35.11)*74800, 2), round((47.85-n.lat)*111180, 2)) for n in w.nodes]
        if not self.bounds.intersects(LineString(p)):
            return
        if w.tags.get('man_made') == 'pier':
            self.piers.append(pier(w.id, p, w.is_closed() and w.tags.get('area') != 'no'))
        else:
            self.beaches.append(Polygon(p))


def beach_furniture(city, beaches):
    water = union_all([Polygon(a['p'], a.get('holes')).buffer(0) for a in city['areas'] if a['type']=='water'])
    beach_zone = union_all(beaches).buffer(8)
    keep_clear = []
    for layer in ('roads', 'buildings'):
        for feature in city[layer]:
            p = feature['p']
            shape = LineString(p) if layer == 'roads' else Polygon(p)
            if beach_zone.intersects(shape):
                keep_clear.append(shape.buffer(feature.get('w', 0)*.5+2.6))
    clear = union_all(keep_clear)
    sites = []
    for land in beaches:
        # The shoreline is shared with the mapped water. Sample along its
        # length, then face each group toward the local tangent.
        path = land.exterior
        for i in range(0, int(path.length), 18):
            edge = path.interpolate(i)
            if edge.distance(water.boundary)>1.2:
                continue
            a, b = path.interpolate(max(i-8, 0)), path.interpolate(i+8)
            heading = atan2(b.y-a.y, b.x-a.x)
            nx, nz = a.y-b.y, b.x-a.x
            length = hypot(nx, nz)
            if length < 4:
                continue
            nx, nz = nx/length, nz/length
            if not land.contains(Point(edge.x+nx*3, edge.y+nz*3)):
                nx, nz = -nx, -nz
            for row in range(2):
                setback = (13 if not row else 32) + ((i//18*7+row*5)%9-4)*.78
                point = Point(round(edge.x+nx*setback, 2), round(edge.y+nz*setback, 2))
                if not land.contains(point) or land.exterior.distance(point)<4 or clear.intersects(point):
                    continue
                if water.distance(point)<6 or any(point.distance(Point(s['p']))<12 for s in sites):
                    continue
                kind = 'cabin' if row and (i//18)%6==2 else 'shade'
                site = dict(p=[point.x, point.y], kind=kind, angle=round(heading, 4))
                if kind=='cabin':
                    # Offset from the partitions and follow the local shore
                    # normal. Never lay a strip through another site's post.
                    for offset in (3.2, -3.2, 5.6, -5.6):
                        start = (point.x+offset*nz, point.y-offset*nx)
                        end = (edge.x+offset*nz+nx*1.3, edge.y-offset*nx+nz*1.3)
                        strip = LineString([start, end])
                        if land.covers(strip) and not water.intersects(strip) and not clear.intersects(strip):
                            if all(strip.distance(Point(s['p']))>1.5 for s in sites):
                                site['tiles'] = [[round(a, 2), round(b, 2)] for a, b in (start, end)]
                                break
                sites.append(site)
    return sites


if __name__ == '__main__':
    city = json.loads((ROOT/'city.json').read_text())
    shore = Shore(city['bounds'])
    shore.apply_file(sys.argv[1], locations=True)
    sites = beach_furniture(city, shore.beaches)
    print('piers', len(shore.piers), Counter(s['kind'] for s in sites))
    Path(sys.argv[2]).write_text(json.dumps(dict(piers=shore.piers, furniture=sites), separators=(',', ':'))+'\n')
