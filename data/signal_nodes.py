"""Rejoin signal and regulated crossing nodes to the original road ways."""
import json
import sys
from pathlib import Path

import osmium as osm
from shapely.geometry import Point
from prepare import xy, REGION


def direction(value, oneway):
    # prepare.add_road reverses geometry for oneway=-1. The OSM signal
    # direction is relative to the original way, before reversal.
    sign = {'forward': 1, 'backward': -1}.get(value, 0)
    return -sign if oneway == '-1' else sign


def extract(source, city):
    roads = {r['id'] for r in city['roads'] if r['type'] in {
        'primary', 'secondary', 'tertiary', 'residential', 'unclassified',
        'primary_link', 'secondary_link', 'tertiary_link'}}
    signals, directions = {}, {}
    for n in osm.FileProcessor(source, osm.osm.NODE):
        t = n.tags
        signal = t.get('highway') == 'traffic_signals'
        crossing = t.get('highway') == 'crossing' and (
            t.get('crossing') == 'traffic_signals' or t.get('crossing:signals') == 'yes')
        if not (signal or crossing) or not REGION.contains(Point(xy(n))):
            continue
        kind = t.get('traffic_signals', 'node') if signal else 'crossing'
        signals[n.id] = dict(id=n.id, p=xy(n), kind=kind, ways=[])
        directions[n.id] = t.get('traffic_signals:direction')
    # A simplified road can be missing the original node. Preserve way IDs
    # rather than guessing which street controls an overpass or tram stop.
    for way in osm.FileProcessor(source, osm.osm.WAY):
        if way.id not in roads:
            continue
        for i in {v.ref for v in way.nodes if v.ref in signals}:
            sign = direction(directions[i], way.tags.get('oneway'))
            signals[i]['ways'].append([way.id, sign])
    return [signals[i] for i in sorted(signals)]


if __name__ == '__main__':
    source, city_path, out = sys.argv[1:]
    rows = extract(source, json.loads(Path(city_path).read_text()))
    Path(out).write_text(json.dumps(rows, separators=(',', ':')) + '\n')
    print(len(rows), 'mapped nodes,', sum(bool(r['ways']) for r in rows), 'on road ways')
