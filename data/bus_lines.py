"""Extract OSM bus route membership from the same PBF used for city.json."""
import json
from pathlib import Path
import sys

import osmium

DATA = Path(__file__).resolve().parent


def extract(path, city):
    roads = {road['id'] for road in city['roads']}
    stops = {p['node'] for p in city['items'] if p['type'] == 'bus_stop'}
    lines = []
    for relation in osmium.FileProcessor(path, osmium.osm.RELATION):
        if relation.tags.get('route') != 'bus' or not relation.tags.get('ref'):
            continue
        # Preserve member order for the junction choices. A clipped-out
        # section cannot be used to infer a connection between two ways.
        ways = [m.ref for m in relation.members if m.type == 'w' and m.ref in roads]
        if not ways:
            continue
        nodes = [m.ref for m in relation.members if m.type == 'n' and m.ref in stops]
        lines.append(dict(id=relation.id, ref=relation.tags['ref'], ways=ways, stops=nodes))
    return sorted(lines, key=lambda r: r['id'])


if __name__ == '__main__':
    result = extract(sys.argv[1], json.loads((DATA / 'city.json').read_text()))
    (DATA / 'busLines.json').write_text(json.dumps(result, separators=(',', ':')) + '\n')
