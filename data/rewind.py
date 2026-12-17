"""Rewind the rolling OSM extract to the snapshot city.json was built from.

Usage: python rewind.py region.osm.pbf 2026-12-13T02:34:29Z rewound.osm.pbf

Lists changesets closed after the cutoff that touch the city, reads their
diffs, fetches each touched object's last version before the cutoff from the
OSM API and merges a reverse osmChange into the extract. Restored objects get
a high version so they win the merge; objects created later are deleted.
"""
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from xml.sax.saxutils import quoteattr

import osmium

API = 'https://api.openstreetmap.org/api/0.6'
BBOX = '34.95,47.70,35.30,47.95'
src, cutoff, dst = sys.argv[1], sys.argv[2], sys.argv[3]


def get(url, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'zp-rewind/1.0'})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return None
            time.sleep(2 * (i + 1))
        except Exception:
            time.sleep(2 * (i + 1))
    raise RuntimeError(url)


# 1. Changesets touching the bbox, closed after the cutoff (paged by closing time).
changesets, upper = {}, None
while True:
    window = cutoff + (',' + upper if upper else '')
    root = ET.fromstring(get(f'{API}/changesets?bbox={BBOX}&time={window}&limit=100'))
    batch = root.findall('changeset')
    new = [c for c in batch if c.get('id') not in changesets]
    for c in batch:
        changesets[c.get('id')] = c.get('created_at')
    if len(batch) < 100 or not new:
        break
    upper = min(c.get('created_at') for c in batch)
print('changesets', len(changesets), flush=True)

# 2. Earliest version of each object touched by those changesets.
first = {}
for cid in changesets:
    data = get(f'{API}/changeset/{cid}/download')
    for action in ET.fromstring(data):
        for o in action:
            key = (o.tag, int(o.get('id')))
            v = int(o.get('version'))
            if key not in first or v < first[key]:
                first[key] = v
print('touched', len(first), flush=True)

# 3. Keep objects present in the extract or deleted from it since the cutoff.
present = {'node': set(), 'way': set(), 'relation': set()}
current = {}
for o in osmium.FileProcessor(src):
    kind = 'node' if o.is_node() else 'way' if o.is_way() else 'relation'
    key = (kind, o.id)
    if key in first:
        present[kind].add(o.id)
        current[key] = o.version

out = ['<?xml version="1.0" encoding="UTF-8"?>', '<osmChange version="0.6" generator="zp-rewind">']
restored = deleted = 0
for (kind, oid), v in sorted(first.items()):
    if oid not in present[kind] and v == 1:
        continue  # created and deleted after the cutoff, or never in the extract
    high = current.get((kind, oid), v) + 1000
    if v == 1:
        out.append(f'<delete><{kind} id="{oid}" version="{high}" timestamp="{cutoff}" uid="0" user="" changeset="0"'
                   + (' lat="0" lon="0"' if kind == 'node' else '') + '/></delete>')
        deleted += 1
        continue
    old = ET.fromstring(get(f'{API}/{kind}/{oid}/{v - 1}'))[0]
    if old.get('visible') == 'false':
        out.append(f'<delete><{kind} id="{oid}" version="{high}" timestamp="{cutoff}" uid="0" user="" changeset="0"'
                   + (' lat="0" lon="0"' if kind == 'node' else '') + '/></delete>')
        deleted += 1
        continue
    old.set('version', str(high))
    old.set('timestamp', cutoff)
    out.append('<modify>' + ET.tostring(old, encoding='unicode') + '</modify>')
    restored += 1
out.append('</osmChange>')
open(dst + '.osc', 'w').write('\n'.join(out))
print('restored', restored, 'deleted', deleted, flush=True)

reader = osmium.MergeInputReader()
reader.add_file(dst + '.osc')
writer = osmium.io.Writer(osmium.io.File(dst), osmium.io.Header(), overwrite=True)
reader.apply_to_reader(osmium.io.Reader(src), writer, False)
writer.close()
print('written', dst)
