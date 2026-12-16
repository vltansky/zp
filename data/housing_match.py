"""Match reviewed rows of one annual municipal heating schedule to the city.

Read-only. Feed a UTF-8 CSV of building-level measures, not account details.
Print candidate controls and missing heights for review against the scans.
"""

import argparse
from collections import Counter, defaultdict
import csv
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re

import osmium as osm
from shapely.geometry import Polygon


KINDS = {
    'вул': 'вулиця', 'бул': 'бульвар', 'б-р': 'бульвар', 'просп': 'проспект',
    'пр-т': 'проспект', 'пров': 'провулок', 'пл': 'площа',
}


def key(street, number):
    words = street.casefold().replace('.', ' ').split()
    names = [KINDS.get(w, w) for w in words]
    kinds = [w for w in names if w in KINDS.values()]
    # Keep the road type and preserve a slash or letter in a house number.
    name = ''.join(w for w in names if w not in kinds).replace('ʼ', "'").replace('’', "'")
    # City council decision 74 of 20 May 2024. OSM address nodes and
    # associatedStreet relations in this block use different editions.
    if kinds == ['вулиця'] and name == 'дивногорська':
        name = 'яковапункіна'
    return tuple(kinds), name, re.sub(r'[\s–-]', '', number.casefold())


def address_book(pbf, city):
    ids = {b['id'] for b in city['buildings'] if b.get('number')}
    streets = defaultdict(set)
    for obj in osm.FileProcessor(pbf, osm.osm.WAY | osm.osm.RELATION):
        if obj.id in ids and 'building' in obj.tags and obj.tags.get('addr:street'):
            streets[obj.id].add(obj.tags['addr:street'])
        if obj.is_relation() and obj.tags.get('type') in ('street', 'associatedStreet'):
            for m in obj.members:
                if m.ref in ids and m.role in ('house', 'address', 'addr:houselink') and obj.tags.get('name'):
                    streets[m.ref].add(obj.tags['name'])
    for b in city['buildings']:
        names = streets.get(b['id'])
        if b.get('number') and names and len({key(n, b['number']) for n in names}) == 1:
            yield dict(b, street=min(names))


def match(houses, records):
    houses = list(houses)
    count = Counter(b['id'] for b in houses)
    addresses = Counter(key(b['street'], b['number']) for b in houses)
    by_address = defaultdict(list)
    for r in records:
        by_address[key(r['street'], r['number'])].append(r)
    for b in houses:
        addr = key(b['street'], b['number'])
        if count[b['id']] != 1 or addresses[addr] != 1 or len(by_address[addr]) != 1:
            continue
        r = by_address[addr][0]
        try:
            area, rate, total = [Decimal(r[k].replace(',', '.')) for k in ('area', 'rate', 'total')]
            if not all(n.is_finite() for n in (area, rate, total)):
                continue
            # Annual schedules round load to six decimals. Refuse damaged
            # OCR columns even if the street and number look convincing.
            if area < 80 or not 16 < rate < 250 or abs(area*rate-total*1000000) > Decimal('.55'):
                continue
            page, row, year = [int(r[k]) for k in ('page', 'row', 'year')]
        except (ValueError, InvalidOperation):
            continue
        footprint = Polygon(b['p'])
        if not footprint.is_valid or footprint.area < 190:
            continue
        yield dict(id=b['id'], number=b['number'], type=b['type'], levels=b.get('levels'),
                   height=b.get('height'), footprint=round(footprint.area), heated=float(area),
                   rate=float(rate), ratio=round(float(area)/footprint.area, 5), year=year, page=page, row=row)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pbf')
    parser.add_argument('csv', type=Path)
    parser.add_argument('--city', type=Path, default=Path(__file__).with_name('city.json'))
    args = parser.parse_args()
    city = json.loads(args.city.read_text())
    with args.csv.open(encoding='utf-8-sig') as source:
        for result in match(address_book(args.pbf, city), csv.DictReader(source)):
            print(json.dumps(result, ensure_ascii=False))
