"""Fetch only public structure facts. Keep the dated input outside the game."""
import json
import sys
from urllib.parse import urlencode
from urllib.request import urlopen
from pathlib import Path

ROOT = 'https://mbk.datamzp.gov.ua/server/rest/services/TS/TempStructure/MapServer/0/query'
FIELDS = 'OBJECTID,REG_DATE,VALIDITY_TS,COD_TS_CSTS,KIND_TS,AREA_TS'


def query(**kw):
    params = dict(f='json', where='1=1', geometry='35.055,47.785,35.208,47.880',
                  geometryType='esriGeometryEnvelope', inSR=4326,
                  spatialRel='esriSpatialRelIntersects', **kw)
    with urlopen(ROOT + '?' + urlencode(params), timeout=45) as response:
        data = json.load(response)
    if 'error' in data:
        raise RuntimeError(data['error'])
    return data


def fetch():
    total = query(returnCountOnly='true')['count']
    rows = []
    # ID ordering and a final count check prevent a truncated page becoming a city snapshot.
    while len(rows) < total:
        page = query(returnGeometry='true', outSR=4326, outFields=FIELDS,
                     orderByFields='OBJECTID', resultOffset=len(rows), resultRecordCount=1000)['features']
        if not page:
            break
        rows.extend(page)
    if not total or len(rows) != total or len({r['attributes']['OBJECTID'] for r in rows}) != total:
        raise RuntimeError('Registry changed or truncated, retry')
    return rows


if __name__ == '__main__':
    data = fetch()
    Path(sys.argv[1]).write_text(json.dumps(data, ensure_ascii=False))
    print(len(data), 'registry records')
