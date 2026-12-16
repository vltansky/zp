"""Keep surveyed rock polygons and escarpments separate from inferred relief."""
from collections import Counter
import json
from pathlib import Path
import sys

import osmium
from shapely import LineString, box


class Outcrops(osmium.SimpleHandler):
    def __init__(self, bounds):
        super().__init__()
        self.extent = box(*bounds)
        self.rocks = []

    def way(self, way):
        kind = way.tags.get('natural')
        if kind not in ('cliff', 'rock', 'bare_rock'):
            return
        p = [[round((n.lon-35.11)*74800, 2), round((47.85-n.lat)*111180, 2)] for n in way.nodes]
        if len(p)<2 or not self.extent.intersects(LineString(p)):
            return
        if kind != 'cliff' and not way.is_closed():
            raise ValueError(f'Outline {way.id} is open')
        self.rocks.append(dict(id=way.id, type=kind, name=way.tags.get('name'), p=p))


if __name__ == '__main__':
    city = json.loads(Path(__file__).with_name('city.json').read_text())
    survey = Outcrops(city['bounds'])
    survey.apply_file(sys.argv[1], locations=True)
    print(Counter(r['type'] for r in survey.rocks))
    Path(sys.argv[2]).write_text(json.dumps(survey.rocks, ensure_ascii=False, separators=(',', ':'))+'\n')
