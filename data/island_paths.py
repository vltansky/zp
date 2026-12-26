"""Select unpaved paths and sandy shores on the connected land of the Sich."""
import json
from island_strand import rocky_rim, shared_rim, strand
from pathlib import Path

from shapely import Point, Polygon, box, get_parts, union_all

root = Path(__file__).parent
city = json.loads((root/'city.json').read_text())
water = union_all([Polygon(a['p'],a.get('holes')).buffer(0)
                   for a in city['areas'] if a['type']=='water'])
land = box(*city['bounds']).difference(water)
island = next(a for a in get_parts(land) if a.contains(Point(-2568,-748)))
paths = sorted({r['id'] for r in city['roads'] if r['type']=='path'
                and not r.get('bridge') and not r.get('surface') and island.contains(Point(r['p'][0]))})
sand = []
strands = []
for area in city['areas']:
    if area['type']!='sand':
        continue
    p = Polygon(area['p']).buffer(0)
    # A narrow beach may straddle the water line. The runtime rings
    # have no way ids, so identify them by the original first vertex.
    if p.intersection(island).area>p.area*.25:
        sand.append(area['p'][0])
        strands.append(strand(p,island.exterior))
rim = shared_rim(city['areas'],sand,strands)
rocky_rim(city,island.exterior,water,json.loads((root/'outcrops.json').read_text()),
          json.loads((root/'shore.json').read_text())['piers'],rim)
(root/'islandRim.json').write_text(json.dumps(rim,separators=(',',':'))+'\n')
(root/'islandPaths.json').write_text(json.dumps(dict(paths=paths,sand=sand,strands=strands),separators=(',',':'))+'\n')
