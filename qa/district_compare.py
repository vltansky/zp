"""Compare immutable Chrome sweeps from qa/layers.mjs, including moved cameras."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image


def load(directories):
    poses = {}
    for directory in directories:
        report = json.loads((directory/'results.json').read_text())
        if report['errors']:
            raise ValueError(f'{directory}: {report["errors"]}')
        stats = {s['id']: s for s in report['report']}
        cameras = json.loads((directory/'poses.json').read_text())
        if len(stats) != len(report['report']) or set(stats) != {p['id'] for p in cameras}:
            raise ValueError(f'{directory}: stale or duplicated statistics')
        for p in cameras:
            key = p['id']
            if key in poses or Path(key).name != key:
                raise ValueError(f'ambiguous camera: {key}')
            stat = stats[key]
            if stat['lost'] or not stat['free'] or max(abs(stat[k]-p[k]) for k in ['x','z']) > .001:
                raise ValueError(f'{directory}: displaced camera {key}')
            poses[key] = (p, stat, directory/(key+'.png'))
    if not poses:
        raise ValueError('empty comparison')
    return poses


def compare(old, new):
    a, sa, pa = old
    b, sb, pb = new
    # Ignore metadata such as archive dimensions. These are the parameters
    # that the Chrome layer runner actually applies before the capture.
    for key, default in [('hour',14), ('weather','Clear'), ('quality',1), ('viewportWidth',1120),
                         ('viewportHeight',680), ('x',None), ('z',None), ('yaw',None), ('pitch',None), ('fov',None)]:
        if a.get(key,default) != b.get(key,default):
            raise ValueError(f'{a["id"]}: changed {key}')
    with Image.open(pa) as ia, Image.open(pb) as ib:
        if ia.size != ib.size or ia.size != (b.get('viewportWidth',1120), b.get('viewportHeight',680)):
            raise ValueError(f'{b["id"]}: dimensions')
        left, right = [np.asarray(im.convert('RGB'), dtype=np.int16) for im in [ia,ib]]
    delta = np.abs(right-left)
    # Pixel difference measures change, never photographic accuracy. A
    # changed lighting pass or moving traffic still needs human inspection.
    result = dict(id=a['id'], mean=round(float(delta.mean()),3),
                  changed=round(float((delta.max(axis=2)>24).mean()),4),
                  blank=bool(any(frame.std(axis=(0,1)).max()<2 for frame in (left,right))),
                  before=hashlib.sha256(pa.read_bytes()).hexdigest(),
                  after=hashlib.sha256(pb.read_bytes()).hexdigest())
    for field in ['draws','triangles']:
        result[field]=[sa[field],sb[field]]
    result['review'] = (result['changed']>.33 or sb['draws']>sa['draws']*1.15 or
                        sb['triangles']>sa['triangles']*1.2 or result['blank'])
    return result


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--before', type=Path, nargs='+', required=True)
    cli.add_argument('--after', type=Path, nargs='+', required=True)
    cli.add_argument('--report', type=Path, required=True)
    cli.add_argument('--strict',action='store_true')
    args=cli.parse_args()
    before, after=load(args.before),load(args.after)
    if before.keys()!=after.keys():
        raise ValueError(f'camera set mismatch: {before.keys() ^ after.keys()}')
    results=[compare(before[k],after[k]) for k in sorted(before)]
    flagged=[r['id'] for r in results if r['review']]
    args.report.write_text(json.dumps(dict(views=results,review=flagged),indent=2)+'\n')
    print(len(results),'views, review',flagged)
    if any(r['blank'] for r in results) or (args.strict and flagged):
        raise SystemExit(1)
