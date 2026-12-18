"""uv run --with numpy --with scipy python data/crowd_shapes.py <source directory>"""
import base64
import hashlib
import json
import struct
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

# Input files and pinned revisions are listed in assets/sam-pedestrian-CREDITS.txt.
src = Path(sys.argv[1])
base = (src / 'zpbase.obj').read_bytes()
assert hashlib.sha256(base).hexdigest() == '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c'
points = np.array([list(map(float, line.split()[1:4])) for line in base.splitlines() if line.startswith(b'v ')])
# hm08's first 13380 points are the body. Proxy clothing and joint markers
# after that boundary would pull the outer layers in different directions.
tree = cKDTree(points[:13380] * .117 + [0, .7991, .0009])


def target(name):
    rows = np.loadtxt(src / (name + '.target.gz'))
    delta = np.zeros_like(points)
    delta[rows[:, 0].astype(int)] = rows[:, 1:] * .117
    return delta


female = target('caucasian-female-young')
male = target('caucasian-male-young')
mass = target('universal-male-young-averagemuscle-maxweight') - target('universal-male-young-averagemuscle-minweight')
blob = Path('assets/sam-pedestrian.glb').read_bytes()
end = 20 + struct.unpack_from('<I', blob, 12)[0]
gl = json.loads(blob[20:end])


def positions(name):
    idx = next(i for i, m in enumerate(gl['materials']) if m['name'].endswith(name))
    part = next(p for m in gl['meshes'] for p in m['primitives'] if p['material'] == idx)
    a = gl['accessors'][part['attributes']['POSITION']]
    view = gl['bufferViews'][a['bufferView']]
    assert 'byteStride' not in view and a['componentType'] == 5126
    offset = end + 8 + view.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(blob, '<f4', a['count'] * 3, offset).reshape(-1, 3)


def project(v):
    distance, ids = tree.query(v, k=32)
    weight = 1 / (.0003 + distance**2)**2
    weight /= weight.sum(axis=1, keepdims=True)
    x, y, z = v.T
    # Keep bone lengths fixed. Taper the displacement at the shoe, neck
    # and wrist seams where the shared skeleton carries rigid accessories.
    mask = np.clip((y-.13)/.27, 0, 1)*np.clip((1.5-y)/.14, 0, 1)*np.clip((.46-abs(x))/.13, 0, 1)
    def transfer(d):
        shape = (d[ids]*weight[..., None]).sum(axis=1)
        return shape[:, [0, 2]] * mask[:, None]
    morph = np.hstack((transfer(female-male)*.62, transfer(mass)*.82))
    return base64.b64encode(np.clip(np.rint(morph*2000), -127, 127).astype('i1').tobytes()).decode()


out = {name: project(positions(name)) for name in ['top', 'bottom']}
out['arms'] = project(np.array(json.loads(Path('data/forearms.json').read_text())['position']).reshape(-1,3))
Path('data/crowdShapes.json').write_text(json.dumps(out)+'\n')
