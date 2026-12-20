"""Extract OSM trolleybus routes from the same PBF used for tramLines.json.

    python3 data/trolleybus_lines.py <extract.osm.pbf>

Writes data/trolleybusLines.json in the shape of busLines.json, so the bus
network can dispatch trolleybuses on the same lanes and stops:
  [{id, ref, ways, stops}]  ways in relation order (repeats kept for loops),
  stops = member nodes that are bus_stop items in city.json.
Relations whose ways are all outside the map are dropped. Two relations
with the same ref (both directions of one route) stay separate.
A relation with more than 100 m of in-map way without trolley_wire is
dropped too: in the 2026 data that is route 1 over the Arch Bridge, which
did not exist in 2014-2016. Shorter gaps are missing wire tags at joints.
"""
import json
import math
from pathlib import Path
import sys

import osmium

DATA = Path(__file__).resolve().parent


def length(road):
    return sum(math.dist(a, b) for a, b in zip(road['p'], road['p'][1:]))


def extract(path, city):
    roads = {road['id']: road for road in city['roads']}
    stops = {p['node'] for p in city['items'] if p['type'] == 'bus_stop'}
    lines = []
    for relation in osmium.FileProcessor(path, osmium.osm.RELATION):
        if relation.tags.get('route') != 'trolleybus' or not relation.tags.get('ref'):
            continue
        ways = [m.ref for m in relation.members if m.type == 'w' and m.ref in roads]
        if not ways:
            continue
        bare = sum(length(roads[w]) for w in set(ways) if not roads[w].get('trolley'))
        if bare > 100:
            print('skip', relation.id, relation.tags['ref'], round(bare), 'm without wire')
            continue
        nodes = [m.ref for m in relation.members if m.type == 'n' and m.ref in stops]
        lines.append(dict(id=relation.id, ref=relation.tags['ref'], ways=ways, stops=nodes))
    return sorted(lines, key=lambda r: r['id'])


if __name__ == '__main__':
    result = extract(sys.argv[1], json.loads((DATA / 'city.json').read_text()))
    (DATA / 'trolleybusLines.json').write_text(json.dumps(result, separators=(',', ':')) + '\n')
    print(len(result), 'trolleybus relations', sorted({r['ref'] for r in result}, key=int))
