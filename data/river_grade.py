"""Hydro-flatten the broad arms of the Dnipro, keeping the original DEM inland."""
from base64 import b64encode
import json
from pathlib import Path
import sys

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely import LineString, Point, Polygon, contains_xy

PAGE = 128
STEP = 4
N = PAGE // STEP


def sample(city, x, z):
    t = city['terrain']
    grid = np.asarray(t['h'], dtype=float).reshape(t['nz'], t['nx'])
    return nd.map_coordinates(grid, [(z-t['z'])/t['step'], (x-t['x'])/t['step']],
                              order=1, mode='nearest')


def core_level(city, polygon):
    # A shoreline return can contain a whole cliff. Only use the interior
    # of broad water bodies for inferring pool levels from the surface model.
    core = polygon.buffer(-46)
    if core.is_empty:
        return None
    a, b, c, d = core.bounds
    z, x = np.mgrid[b:d:5, a:c:5]
    mask = contains_xy(core, x, z)
    if mask.sum() < 64:
        return None
    return float(np.median(sample(city, x[mask], z[mask])))


def pools(city):
    water = [Polygon(a['p'], a.get('holes')) for a in city['areas'] if a['type'] == 'water']
    major = sorted((p for p in water if p.area > 1e6), key=lambda p: -p.area)
    if not major:
        return []
    main = [(p, core_level(city, p)) for p in major]
    if any(v is None for _, v in main):
        raise ValueError('Broad water body lacks offshore height samples')
    stages = sorted({round(v*2)/2 for _, v in main})
    if len(stages) != 2:
        raise ValueError(f'Review Dnipro levels before exporting: {stages}')
    groups = [(level, []) for level in stages]
    for p in water:
        if p.area < 20000:
            continue
        level = core_level(city, p)
        if level is None:
            continue
        best = min(groups, key=lambda g: abs(g[0]-level))
        # Do not merge the lock channel, which touches both pools. Retain
        # small inland ponds and uncertain channels at their original grade.
        if abs(best[0]-level) > .45 or any(p.intersects(q) and abs(v-level) > 4
                                            for q, v in main):
            continue
        best[1].append(p)
    return groups


def smooth(t):
    t = np.clip(t, 0, 1)
    return t*t*(3-2*t)


def escarpments(grid, dry, weight, wet, setback, data, sand, i, j):
    cliffs = [LineString(a['p']).buffer(2.2) for a in data if a['type']=='cliff']
    outcrops = [Polygon(a['p']) for a in data if a['type']!='cliff']
    dist = nd.distance_transform_edt(1-grid(cliffs)).astype(np.float32)*STEP
    outcrop = grid(outcrops)
    # Follow the mapped line, keeping a narrow toe between rock and water.
    # At a headland the original DEM already contains the crest, blurred
    # over ~50 m. Recover that return on land without raising wet samples.
    # Preserve mapped beach aprons, even when the cliff line ends at their edge.
    apron = smooth(nd.distance_transform_edt(1-grid(sand))*STEP/12)
    wall = (1-smooth((dist-12)/32))*apron
    exposed = np.maximum(wall, outcrop)
    rows, cols = np.nonzero((exposed>0) & (wet==0))
    at = rows, cols
    # Fixed world phases avoid repeating identical breaks along long cliffs.
    # Anchor the original fracture pattern in world space across map extensions.
    cols = cols+(i+33)*N
    rows = rows+(j+27)*N
    joint = np.sin(cols*2.21+rows*.43)*np.cos(rows*1.87-cols*.31)
    edge = smooth((dry[at]-6+joint*1.55)/6)
    weight[at] *= 1-exposed[at]*edge
    mineral = np.maximum(outcrop, (1-smooth((dist-10)/16)) * np.maximum(.28, setback))
    mineral *= .84+.16*apron
    mineral[at] *= .91+.09*joint
    return np.rint(mineral*255).astype(np.uint8), outcrop


def grade(city, rocks=None):
    groups = pools(city)
    if not groups:
        return None
    left, top, right, bottom = city['bounds']
    i, j = int(left//PAGE), int(top//PAGE)
    cols = int(np.ceil(right/PAGE))-i
    rows = int(np.ceil(bottom/PAGE))-j
    shape = rows*N+1, cols*N+1
    transform = from_origin(i*PAGE-STEP/2, j*PAGE-STEP/2, STEP, -STEP)

    def grid(geometry):
        return rasterize(geometry, out_shape=shape, transform=transform)

    # Bridge abutments and the exposed edge of the elevated Central Beach
    # deck must still meet dry land. Carry their grade through the last quad.
    anchors = [Point(-822.495, 1386.495).buffer(6)]
    roads = []
    for road in city.get('roads', []):
        if road.get('bridge'):
            anchors.extend(Point(p).buffer(6) for p in (road['p'][0], road['p'][-1]))
        elif road['type'] in ('primary', 'secondary', 'tertiary', 'rail', 'residential'):
            roads.append(LineString(road['p']).buffer(road['w']/2+2))
    fixed = smooth(nd.distance_transform_edt(1-grid(anchors))*STEP/16)
    protected = [Polygon(b['p']) for b in city.get('buildings', [])] + roads
    setback = smooth(nd.distance_transform_edt(1-grid(protected))*STEP/18) if protected else 1
    wet = grid((p, k+1) for k, (_, group) in enumerate(groups) for p in group)
    # An unsigned distance is only smoothed on land. Otherwise a narrow inlet
    # inherits high samples from both banks and turns into a ramp.
    dist, nearest = nd.distance_transform_edt(wet == 0, return_indices=True)
    dry = nd.gaussian_filter(dist.astype(np.float32)*STEP, .85)
    influence = (1-smooth((dry-4)/49))*np.maximum(setback, 1-smooth((dry-3)/12))
    weight = fixed*np.where(wet, 1, influence)
    sand = [Polygon(a['p']).buffer(2.5) for a in city['areas'] if a['type']=='sand']
    stone, outcrop = escarpments(grid, dry, weight, wet, setback, rocks, sand, i, j) if rocks else (None, None)
    if rocks:
        if __package__:
            from .island_grade import island_banks
        else:
            from island_grade import island_banks
        island_banks(grid, wet, dry, weight, stone, outcrop, setback, i*PAGE, j*PAGE, STEP, city, sample, smooth)
    # Every triangle that shares a wet vertex needs a flat rim. Otherwise
    # the painted contour can climb halfway up a sloping four-metre face.
    rim = nd.maximum_filter(wet, 3)>0
    weight[rim] = fixed[rim]
    # Protected road heights belong to the dry abutment and bridge deck.
    # Never pull a water sample back up to the road elevation.
    weight[wet>0] = 1
    if rocks:
        if __package__:
            from .island_trail_grade import grade_trails
        else:
            from island_trail_grade import grade_trails
        # The pool and bridge exclusions must be final before solving the traverses.
        grade_trails(city, weight, rim, fixed, setback, i*PAGE, j*PAGE, STEP, sample)
    codes = np.rint(weight*127).astype(np.uint8)
    codes[(codes > 0) & (wet[tuple(nearest)] == 2)] |= 128
    return i, j, codes, [v for v, _ in groups], stone


def tiles(i, j, codes):
    tiles = []
    # Duplicate the shared vertex row so each tile can be decoded lazily.
    # Uniform water needs one byte and untouched terrain has no page.
    for z in range(0, codes.shape[0]-1, N):
        for x in range(0, codes.shape[1]-1, N):
            page = codes[z:z+N+1, x:x+N+1]
            if not page.any():
                continue
            value = int(page[0, 0]) if page.min() == page.max() else b64encode(page.tobytes()).decode()
            tiles.append([i+x//N, j+z//N, value])
    return tiles


def pages(result):
    i, j, codes, levels, stone = result
    return dict(levels=levels, pages=tiles(i, j, codes), stone=tiles(i, j, stone) if stone is not None else [])


def surveyed(city):
    return grade(city, json.loads(Path(__file__).with_name('outcrops.json').read_text()))


def apply_horizon(city, altitude, x, z):
    result = surveyed(city)
    if not result:
        return altitude
    i, j, codes, levels, _ = result
    offset = np.zeros_like(codes, dtype=np.float32)
    rows, cols = np.nonzero(codes)
    code = codes[rows, cols]
    base = sample(city, i*PAGE+cols*STEP, j*PAGE+rows*STEP)
    offset[rows, cols] = (np.take(levels, code >> 7)-base)*((code & 127)/127)
    return altitude+nd.map_coordinates(offset, [(z-j*PAGE)/STEP, (x-i*PAGE)/STEP], order=1)


if __name__ == '__main__':
    source = json.loads(Path(__file__).with_name('city.json').read_text())
    field = pages(surveyed(source))
    Path(sys.argv[1]).write_text(json.dumps(field, separators=(',', ':'))+'\n')
    print(field['levels'], len(field['pages']), 'pages')
