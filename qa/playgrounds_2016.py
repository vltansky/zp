"""Compare selected 2016 municipal playground addresses to the game's OSM polygons.

Run from apps/zp with the same regional PBF as data/osm_details.py.
Source and unresolved readings are in docs/playgrounds-2016.md.
"""
import csv
import json
from pathlib import Path
import re
import sys
from collections import defaultdict

import osmium
from shapely.geometry import Polygon

DATA = Path(__file__).resolve().parents[1] / 'data'
sys.path.insert(0, str(DATA))
from housing_match import address_book

# Two endpoints of one courtyard are separate search keys. Never count
# address rows as installations or infer a playground centroid from them.
ADDRESSES = {
    'Металургів': ['5'], 'Незалежної України': ['1/2'],
    'Наукового Містечка': ['19'], 'Гвардійський': ['26'],
    'Соборний': ['170а', '151', '43', '91'], 'Нижньодніпровська': ['26'],
    'Яценка': ['4', '6а'], 'Сталеварів': ['25а'], 'Героїв Крут': ['25'],
    'Дунайська': ['14'], 'Центральний': ['3'], 'Шевченка': ['16'],
    'Жуковського': ['57'], 'Олександрівська': ['97а'], 'Українська': ['26'],
    'Запорізька': ['3', '15', '4а', '9а'], 'Шкільна': ['24'],
    'Глісерна': ['18'], 'Дніпровська': ['4'],
}


def number(text):
    return re.sub('[ -]', '', text.lower().replace('а', 'a').replace('б', 'b'))


def review(source, output):
    city = json.loads((DATA / 'city.json').read_text())
    buildings = {b['id']: b for b in city['buildings']}
    # Reuse the heating survey's street links. Checking the building's own
    # number and entity type separately avoids conflating a relation with a way.
    streets = {b['id']: b['street'] for b in address_book(source, city)}
    matches = defaultdict(list)
    for obj in osmium.FileProcessor(source, osmium.osm.WAY | osmium.osm.RELATION):
        if obj.id not in buildings or 'building' not in obj.tags:
            continue
        label = obj.tags.get('addr:housenumber')
        if not label or label != buildings[obj.id].get('number'):
            continue
        # At a corner the relation may be the cross street. A direct
        # house tag wins. Keep the municipal road type as a disambiguator.
        words = (obj.tags.get('addr:street') or streets.get(obj.id, '')).split()
        street = ' '.join(w for w in words if w not in ('вулиця', 'проспект', 'бульвар'))
        road = 'вулиця'
        if street in ('Шевченка', 'Центральний', 'Гвардійський'):
            road = 'бульвар'
        elif street in ('Соборний', 'Металургів'):
            road = 'проспект'
        if road not in words:
            continue
        matches[street, number(label)].append((obj.id, 'way' if obj.is_way() else 'relation'))

    play = {o['id']: Polygon(o['p']) for o in json.loads((DATA / 'details.json').read_text())
            if o['kind'] == 'playground'}
    sites = json.loads((DATA / 'playgrounds.json').read_text())['sites']
    points = {r['id']: Polygon(r['p']).centroid for r in sites if r['id'].startswith('osm/n')}
    reviewed = {way: 'gov/w' + str(row['ways'][0])
                for row in json.loads((DATA / 'municipalPlay.json').read_text()) for way in row['ways']}
    reviewed[516064592] = 'mtm/170'
    deployed = {s['id'] for s in sites}
    writer = csv.writer(output, delimiter='\t', lineterminator='\n')
    writer.writerow(['address', 'OSM', 'nearest playground in details', 'gap m', 'nearest added OSM point', 'point gap m', 'courtyard'])
    for street, numbers in ADDRESSES.items():
        for n in numbers:
            address = street + ' ' + n
            rows = matches[street, number(n)]
            if len(rows) != 1:
                writer.writerow([address, 'unresolved', '', '', '', '', ''])
                continue
            key, kind = rows[0]
            building = Polygon(buildings[key]['p']).buffer(0)
            metres, nearby = min((building.distance(p), k) for k, p in play.items())
            gap, ref = min((building.distance(p), k) for k, p in points.items())
            writer.writerow([address, f'https://www.openstreetmap.org/{kind}/{key}', nearby,
                             round(metres, 1), ref, round(gap, 1),
                             reviewed[key] if kind == 'way' and reviewed.get(key) in deployed else ''])


if __name__ == '__main__':
    review(sys.argv[1], sys.stdout)
