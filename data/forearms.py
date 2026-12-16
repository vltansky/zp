"""Build summer sleeves from CC0 MakeHuman hm08 and the game's CC0 Sam rig."""
from collections import defaultdict
from pathlib import Path
import hashlib
import json
import struct
import subprocess
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(source).hexdigest() != '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c':
    raise ValueError('Use MakeHuman a8bc2d54ff0ac92e78ff71431b1023eda42bf482 base.obj')
blob = (root / 'assets/sam-pedestrian.glb').read_bytes()
end = 20 + struct.unpack_from('<I', blob, 12)[0]
gl = json.loads(blob[20:end])


def array(i):
    a = gl['accessors'][i]
    view = gl['bufferViews'][a['bufferView']]
    assert 'byteStride' not in view
    offset = end + 8 + view.get('byteOffset', 0) + a.get('byteOffset', 0)
    width = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]
    dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    return np.frombuffer(blob, dtype, a['count'] * width, offset).reshape(-1, width)


def part(material):
    p = next(p for mesh in gl['meshes'] for p in mesh['primitives'] if p['material'] == material)
    attrs = (array(p['attributes'][name]) for name in ('POSITION', 'TEXCOORD_0', 'WEIGHTS_0', 'JOINTS_0'))
    return (*attrs, array(p['indices']).reshape(-1, 3))


def topology(v, f):
    # Weld the UV split before walking around the sleeve. Keep the raw
    # indices for copying Sam's exact wrist skin weights at runtime.
    _, ids, ix = np.unique(v.astype(float).round(5), axis=0, return_index=True, return_inverse=True)
    ix = ix.ravel()
    faces = ix[f]
    edges = np.stack([faces, np.roll(faces, -1, axis=1)], axis=2).reshape(-1, 2)
    pairs, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
    return ix, graph(faces), ids[pairs[counts == 1]]


def graph(faces):
    links = defaultdict(set)
    for face in faces:
        for i, a in enumerate(face):
            links[a].update((face[i - 1], face[(i + 1) % len(face)]))
    return links


def advance(links, ring, seen):
    seen.update(ring)
    return set.union(*(links[i] for i in ring)) - seen


top, _, weights, joints, cloth = part(4)
skin, hand_uv, hand_weights, hand_bones, body = part(9)
weld, fabric, cuff = topology(top, cloth)
_, _, boundary = topology(skin, body)
vertices, texels, faces, uv = [], [], [], []
group = ''
for line in source.decode().splitlines():
    r = line.split()
    if not r:
        continue
    if r[0] == 'g':
        group = r[1]
    if r[0] == 'v':
        vertices.append(list(map(float, r[1:])))
    if r[0] == 'vt':
        texels.append(list(map(float, r[1:])))
    if r[0] == 'f' and group == 'body':
        faces.append([int(p.split('/')[0]) - 1 for p in r[1:]])
        uv.append([int(p.split('/')[1]) - 1 for p in r[1:]])
# Sam is a scaled, subdivided hm08 in the same relaxed bind pose.
xyz = np.array(vertices) * .117 + [0, .7991, .0009]
atlas = np.array(texels) * [1, -1] + [0, 1]
quads = np.array(faces)
tex = np.array(uv)
links = graph(faces)
cut, keep, roots = set(), set(), {}
hands = boundary[np.abs(skin[boundary[:, 0], 0]) > .3]
wrists = np.unique(hands)
for side in (1, -1):
    ring = set(weld[cuff[top[cuff, 0] * side > .3]])
    for _ in range(11):
        assert len(ring) == 20
        ring = advance(fabric, ring, cut)
    local = wrists[skin[wrists, 0] * side > .3]
    for i in local:
        closest = np.argmin(np.sum((atlas[tex] - hand_uv[i])**2, axis=2))
        roots[i] = quads.flat[closest]
    ring = {roots[i] for i in local}
    # The two neighbours are the palm (+Z) and forearm. Grow only
    # towards the elbow, stopping one full band underneath the fabric.
    near = advance(links, ring, set())
    seen = set()
    pending = {max(near, key=lambda p: xyz[p, 2])}
    while pending:
        i = pending.pop()
        seen.add(i)
        pending.update((links[i] & near) - seen)
    assert len(seen) == len(ring) == 20
    for _ in range(17):
        assert len(ring) == 20
        keep.update(ring)
        ring = advance(links, ring, seen)

positions, coords, bones, influence, indices = [], [], [], [], []
mapped = {}


def vertex(i, u):
    if (i, u) not in mapped:
        mapped[i, u] = len(positions)
        p = xyz[i]
        positions.append(p)
        coords.append(atlas[u])
        # Interpolate the original sleeve weights, including the twist
        # bones. Select four influences to match the GPU skinning contract.
        d = np.sum((top - p)**2, axis=1)
        a = np.argsort(d, kind='stable')[:8]
        score = np.bincount(joints[a].ravel(), (weights[a] / (d[a, None] + .00008)).ravel())
        j = np.argsort(-score, kind='stable')[:4]
        bones.append(j)
        influence.append(score[j] / score[j].sum())
    return mapped[i, u]


# Pair each wrist edge with the next ring using the parent quad winding.
# Sam has twice the wrist resolution, so include every intermediate point.
parent = set(roots.values())
next_band = {}
rim = {}
for face, uv_face in zip(faces, uv):
    if not keep.issuperset(face):
        continue
    if parent.isdisjoint(face):
        a, b, c, d = [vertex(i, u) for i, u in zip(face, uv_face)]
        indices.extend([a, b, c, a, c, d])
    else:
        k = next(k for k in range(4) if face[k] in parent and face[k-1] not in parent)
        a, b, c, d = face[k:] + face[:k]
        ua, ub, uc, ud = uv_face[k:] + uv_face[:k]
        next_band[a] = d
        rim[a, b] = vertex(d, ud), vertex(c, uc)

wrist_ids = {i: len(positions) + n for n, i in enumerate(wrists)}
positions.extend(skin[wrists])
coords.extend(hand_uv[wrists])
bones.extend(hand_bones[wrists])
influence.extend(hand_weights[wrists])
for a, b in hands:
    x, y = roots[a], roots[b]
    if x == y:
        d = next_band[x]
        along = xyz[d] - xyz[x]
        if np.dot(np.cross(skin[b] - skin[a], along), skin[a] - skin[wrists[skin[wrists, 0] * skin[a, 0] > 0]].mean(axis=0)) < 0:
            a, b = b, a
        candidates = [idx for (i, u), idx in mapped.items() if i == d]
        w = min(candidates, key=lambda n: np.linalg.norm(coords[n] - hand_uv[a]))
        indices.extend([wrist_ids[a], wrist_ids[b], w])
    else:
        if (x, y) not in rim:
            a, b, x, y = b, a, y, x
        d, c = rim[x, y]
        indices.extend([wrist_ids[a], wrist_ids[b], c, wrist_ids[a], c, d])


def flatten(a):
    return np.array(a).ravel().round(7).tolist()


removed = np.where(np.isin(weld, list(cut)))[0].tolist()
short = cloth[~np.isin(cloth, removed).any(axis=1)]
# Reuse the same simplifier as the original distant crowd, offline only.
simplify = """
import {MeshoptSimplifier as mesh} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync} from 'node:fs'
await mesh.ready
console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(([p,i,t,n])=>{
  // The final n positions are the wrist seam in the same order as the
  // original hands. Both sides must retain it through the distance switch.
  const locks=new Uint8Array(p.length/3)
  if(n)locks.fill(1,locks.length-n)
  return Array.from(mesh.simplifyWithAttributes(Uint32Array.from(i),Float32Array.from(p),3,
    new Float32Array(),0,[],locks,t*3,.1,['Permissive'])[0])
})))
"""
jobs = [[flatten(positions), indices, 280, len(wrists)], [flatten(top), flatten(short), 615, 0]]
far, shirt = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', simplify],
                                               input=json.dumps(jobs).encode(), cwd=root))
arm = dict(position=flatten(positions), uv=flatten(coords), skinIndex=flatten(bones),
           skinWeight=flatten(influence), index=indices, far=far, shirt=shirt,
           wrist=wrists.tolist(), cut=removed)
(root / 'data/forearms.json').write_text(json.dumps(arm, separators=(',', ':')) + '\n')
