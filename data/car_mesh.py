"""Sheet metal from numbers: the tools behind the bodies in data/tavria.py,
data/zaz965.py, data/lanos.py and data/aveo.py.

Metres, +X right, +Y up, a car faces -Z and stands on y = 0. A `Skin` lifts a
flat outline onto a smooth surface, so panels can be cut with real gaps and
every vertex gets the exact normal of that surface. Material names starting
with `fit-` are finishes of src/carFittings.ts. `write` stores the result.
"""
import json, struct
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import Delaunay, cKDTree
from shapely import contains_xy
from shapely.geometry import Point, Polygon, LineString
from shapely.geometry.polygon import orient

parts = {}
PAINT = 'ZAZ enamel'

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def add(look, pos, nor, tri, mirror=False):
    """Append triangles, winding them to agree with the vertex normals."""
    pos, nor, tri = np.asarray(pos, float), unit(np.asarray(nor, float)), np.asarray(tri, int)
    a, b, c = (pos[tri[:, i]] for i in range(3))
    face = np.cross(b - a, c - a)
    keep = np.linalg.norm(face, axis=1) > 2e-9
    tri, face = tri[keep], face[keep]
    flip = (face * nor[tri].sum(1)).sum(1) < 0
    tri[flip] = tri[flip][:, ::-1]
    parts.setdefault(look, []).append((pos, nor, tri))
    if mirror:
        m = np.array([-1, 1, 1])
        parts[look].append((pos * m, nor * m, tri[:, ::-1].copy()))

def grid(look, p, mirror=False, normal=None, hint=None, closed=False):
    """A lattice of points [i][j]. Normals come from central differences."""
    p = np.asarray(p, float)
    n, m = p.shape[:2]
    if normal is None:
        du = np.gradient(p, axis=0)
        if closed:
            q = np.concatenate([p[:, -2:-1], p, p[:, 1:2]], 1)
            dv = (q[:, 2:] - q[:, :-2])
        else:
            dv = np.gradient(p, axis=1)
        normal = unit(np.cross(du, dv))
        if hint is not None and (normal * hint).sum() < 0:
            normal = -normal
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    k = (i * m + j).ravel()
    add(look, p.reshape(-1, 3), np.asarray(normal).reshape(-1, 3),
        np.concatenate([np.stack([k, k + m, k + 1], 1), np.stack([k + 1, k + m, k + m + 1], 1)]), mirror)

# --- flat outlines ---------------------------------------------------------
def ring(poly, step=.055):
    """Counter-clockwise ring without its repeated end, long edges divided."""
    c = np.asarray(poly.coords)[:-1]
    out = []
    for a, b in zip(c, np.roll(c, -1, 0)):
        k = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out += [a + (b - a) * t / k for t in range(k)]
    return np.array(out)

def outward(r):
    """Mitred outward directions of a counter-clockwise ring."""
    def side(a, b):
        d = unit(b - a)
        return np.stack([d[:, 1], -d[:, 0]], 1)
    p, q = side(np.roll(r, 1, 0), r), side(r, np.roll(r, -1, 0))
    s = unit(p + q)
    return s / np.maximum((s * q).sum(1, keepdims=True), .5)

def rounded(points, r):
    p = Polygon(points)
    return p.buffer(-r, quad_segs=6).buffer(r, quad_segs=6)

def tidy(p, tol=.0005):
    if p.geom_type != 'Polygon':
        p = max(p.geoms, key=lambda g: g.area)
    return orient(p.simplify(tol))

class Skin:
    """A smooth surface over a plane. `f` lifts (u, v) to a point."""
    def __init__(self, f, hint):
        self.f, self.hint = f, np.asarray(hint, float)
    def at(self, uv, h=0.):
        uv = np.asarray(uv, float)
        p = self.f(uv[:, 0], uv[:, 1])
        return p + self.normal(uv) * h if np.any(h) else p
    def normal(self, uv):
        uv = np.asarray(uv, float)
        e = 1e-4
        du = self.f(uv[:, 0] + e, uv[:, 1]) - self.f(uv[:, 0] - e, uv[:, 1])
        dv = self.f(uv[:, 0], uv[:, 1] + e) - self.f(uv[:, 0], uv[:, 1] - e)
        n = unit(np.cross(du, dv))
        s = np.sign((n * self.hint).sum(1, keepdims=True))
        return n * np.where(s == 0, 1, s)
    def out(self, uv, o):
        """The flat direction `o` carried onto the surface."""
        n = self.normal(uv)
        d = self.f(uv[:, 0] + o[:, 0] * 1e-4, uv[:, 1] + o[:, 1] * 1e-4) - self.f(uv[:, 0], uv[:, 1])
        return unit(d - n * (d * n).sum(1, keepdims=True))

def mesh2d(poly, spacing, extra=(), clear=0):
    """Triangulate, keeping every edge of the outline."""
    rings = [ring(orient(Polygon(r)).exterior) if k == 0 else ring(orient(Polygon(r)).exterior)
             for k, r in enumerate([poly.exterior, *poly.interiors])]
    x0, y0, x1, y1 = poly.bounds
    row = spacing * .866
    g = np.array([(x0 + spacing * (i + (j % 2) / 2), y0 + row * j)
                  for j in range(int((y1 - y0) / row) + 2) for i in range(int((x1 - x0) / spacing) + 2)])
    if len(extra):
        g = np.concatenate([g, extra])
    inner = poly.buffer(-spacing * .45)
    keep = contains_xy(inner, g[:, 0], g[:, 1]) if not inner.is_empty else np.zeros(len(g), bool)
    if clear:
        # Leave the rows of a pressed line to themselves.
        keep[:-len(extra)] &= cKDTree(extra).query(g[:-len(extra)])[0] > clear
    if len(extra):
        near = poly.buffer(-.006)
        keep[-len(extra):] = contains_xy(near, extra[:, 0], extra[:, 1])
    inside = g[keep]
    for _ in range(12):
        edge = np.concatenate(rings)
        pts = np.concatenate([edge, inside])
        tri = Delaunay(pts).simplices
        have = {tuple(sorted(e)) for t in tri for e in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
        base, broken, fresh = 0, False, []
        for r in rings:
            n, q = len(r), []
            for i in range(n):
                q.append(r[i])
                if tuple(sorted((base + i, base + (i + 1) % n))) not in have:
                    q.append((r[i] + r[(i + 1) % n]) / 2)
                    broken = True
            base += n
            fresh.append(np.array(q))
        rings = fresh
        if not broken:
            break
    c = pts[tri].mean(1)
    return pts, tri[contains_xy(poly.buffer(1e-6), c[:, 0], c[:, 1])], rings

def edges(shape):
    for g in getattr(shape, 'geoms', [shape]):
        if not g.is_empty:
            yield g.exterior
            yield from g.interiors

def panel(look, skin, poly, spacing=.09, h=0., roll=.0022, depth=.012, mirror=False, extra=(), dome=0., fold=None, thin=False, clear=0):
    """A sheet of metal whose edges roll over and fold back into the gap."""
    poly = tidy(poly)
    if look == PAINT and depth:
        # Rows along every edge keep the baked dirt and shade there even.
        rows = [np.array(e.interpolate(d).coords[0]) for w, step in ((.014, .045), (.040, .075)) for e in edges(poly.buffer(-w)) for d in np.arange(0, e.length, step)]
        if clear and len(extra):
            rows = [p for p, d in zip(rows, cKDTree(extra).query(rows)[0]) if d > .02]
        extra = np.array([p for p in extra if poly.exterior.distance(Point(p)) > .05 and all(Polygon(i).exterior.distance(Point(p)) > .05 for i in poly.interiors)] + rows) if thin else np.array(list(extra) + rows)
    pts, tri, rings = mesh2d(poly, spacing, extra, clear)
    pos, nor = skin.at(pts, h), skin.normal(pts)
    if look == 'fit-housed':
        # The shader finds its place on the lens in the normal, so leave the
        # slope of the nose out of it.
        mid, half = np.array([.476, .665]), np.array([.105, .066])
        nor = unit(np.concatenate([(pts - mid) / half * .36, -np.ones((len(pts), 1))], 1))
    elif dome:
        # Lens normals fan out from the middle, for the reflector of the shader.
        x0, y0, x1, y1 = poly.bounds
        for k, (a, b) in enumerate([(x0, x1), (y0, y1)]):
            t = np.zeros_like(pts); t[:, k] = 1
            nor = nor + skin.out(pts, t) * (dome * (pts[:, k] - (a + b) / 2) / (b - a) * 2)[:, None]
    P, N, F, base, at = [pos], [nor], [tri], len(pos), 0
    fold = fold or ('fit-void' if look == PAINT else None)
    if depth:
        for r in rings:
            n = len(r)
            o = outward(r)
            if r is not rings[0]:
                o = -outward(r)
            m, s = skin.normal(r), skin.out(r, unit(o))
            edge = pos[at:at + n] if h == 0 else skin.at(r, h)
            p1 = edge + s * roll - m * roll
            i = np.arange(n); j = (i + 1) % n
            quads = lambda a, b: [np.stack([a + i, a + j, b + i], 1), np.stack([a + j, b + j, b + i], 1)]
            P.append(p1); N.append(unit(m * .35 + s))
            F += quads(at, base)
            wall = np.concatenate([p1, p1 - m * depth])
            if fold:
                # Nothing lights the inside of a shut line.
                add(fold, wall, np.concatenate([s, s]), np.concatenate(quads(0, n)), mirror)
            else:
                P.append(wall[n:]); N.append(s)
                F += quads(base, base + n)
            at += n
            base += n if fold else 2 * n
    add(look, np.concatenate(P), np.concatenate(N), np.concatenate(F), mirror)

def band(look, skin, poly, profile, mirror=False, step=.05, sink=False):
    """Sweep a section [(offset outward, height)] round an outline."""
    r = ring(tidy(poly).exterior, step)
    o = outward(r)
    rows = [skin.at(r + o * d, h) for d, h in profile]
    p = np.array(rows)
    p = np.concatenate([p, p[:, :1]], 1)
    n = np.concatenate([skin.normal(r)] * 1)
    s = skin.out(r, unit(o))
    prof = np.array(profile, float)
    t = np.gradient(prof, axis=0)
    N = np.array([unit(s * -a[1] + n * a[0]) for a in t])
    if (N[len(N) // 2] * n).sum() < 0:
        N = -N
    N = np.concatenate([N, N[:, :1]], 1)
    grid(look, p, mirror, N)

def run(look, skin, line, profile, mirror=False, caps=True):
    """Sweep a section across an open line on a surface."""
    line = np.asarray(line, float)
    d = unit(np.gradient(line, axis=0))
    o = np.stack([d[:, 1], -d[:, 0]], 1)
    p = np.array([skin.at(line + o * a, b) for a, b in profile])
    n, s = skin.normal(line), skin.out(line, o)
    t = np.gradient(np.array(profile, float), axis=0)
    N = np.array([unit(s * -a[1] + n * a[0]) for a in t])
    if (N[len(N) // 2] * n).sum() < 0:
        N = -N
    grid(look, p, mirror, N)
    if caps:
        along = unit(np.gradient(p[0], axis=0))
        for e, sign in ((0, -1), (-1, 1)):
            q = p[:, e]
            m = np.repeat(sign * along[e][None], len(q), 0)
            add(look, q, m, [[0, i, i + 1] for i in range(1, len(q) - 1)], mirror)

def bridge(look, a, na, b, nb, segs=5, bulge=.6, mirror=False):
    """Fill the corner between two edges with a smooth quarter round."""
    a, b = np.asarray(a), np.asarray(b)
    d = np.linalg.norm(b - a, axis=1, keepdims=True)
    ta = unit((b - a) - na * ((b - a) * na).sum(1, keepdims=True)) * d * bulge * .66
    tb = unit((b - a) - nb * ((b - a) * nb).sum(1, keepdims=True)) * d * bulge * .66
    rows, nor = [], []
    for t in np.linspace(0, 1, segs + 1):
        rows.append(a * (1 - t) ** 3 + 3 * (a + ta) * t * (1 - t) ** 2 + 3 * (b - tb) * t * t * (1 - t) + b * t ** 3)
        nor.append(unit(na * np.cos(t * np.pi / 2) ** 1 + nb * np.sin(t * np.pi / 2)))
    grid(look, rows, mirror, np.array(nor))

# --- loose shapes ----------------------------------------------------------
def rot(axis, a):
    c, s = np.cos(a), np.sin(a)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]],
                     'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis], float)

def rbox(look, centre, size, r=.004, turn=np.eye(3), mirror=False, seg=2, taper=None):
    """A box with rounded edges."""
    half = np.array(size) / 2
    r = min(r, *(half * .98))
    for axis in range(3):
        for s in (-1, 1):
            u, v = [k for k in range(3) if k != axis]
            def ticks(k):
                a = np.linspace(0, np.pi / 4, seg + 1)
                e = half[k] - r
                return np.concatenate([-e - r * np.tan(a[::-1]), e + r * np.tan(a)])
            U, V = np.meshgrid(ticks(u), ticks(v), indexing='ij')
            p = np.zeros(U.shape + (3,))
            p[..., u], p[..., v], p[..., axis] = U, V, s * half[axis]
            core = np.clip(p, -(half - r), half - r)
            n = unit(p - core)
            q = core + n * r
            if taper:
                q = taper(q)
            grid(look, q @ turn.T + centre, mirror, n @ turn.T)

def tube(look, path, r, sides=8, mirror=False, caps=True):
    path = np.asarray(path, float)
    r = np.broadcast_to(r, len(path))
    d = unit(np.gradient(path, axis=0))
    up = np.where(np.abs(d[:, 1:2]) > .9, [[1., 0, 0]], [[0, 1., 0]])
    a = unit(np.cross(d, up)); b = np.cross(d, a)
    t = np.linspace(0, 2 * np.pi, sides + 1)
    n = np.array([a * np.cos(k) + b * np.sin(k) for k in t])
    grid(look, path + n * r[None, :, None], mirror, n)
    if caps:
        for e, s in ((0, -1), (-1, 1)):
            q = path[e] + n[:-1, e] * r[e]
            add(look, q, np.repeat((d[e] * s)[None], sides, 0), [[0, i, i + 1] for i in range(1, sides - 1)], mirror)

def lathe(look, centre, axis, profile, sides=20, mirror=False):
    """[(radius, height)] turned about a direction."""
    axis = unit(np.asarray(axis, float))
    a = unit(np.cross(axis, [0, 1, .013])); b = np.cross(axis, a)
    t = np.linspace(0, 2 * np.pi, sides + 1)
    ringdir = a[None] * np.cos(t)[:, None] + b[None] * np.sin(t)[:, None]
    prof = np.array(profile, float)
    d = np.gradient(prof, axis=0)
    p = np.array([centre + ringdir * r + axis * h for r, h in prof])
    n = np.array([unit(ringdir * -k[1] + axis * k[0]) for k in d])
    if d[:, 0].sum() < 0:
        n = -n
    grid(look, p, mirror, n)

# --- one solid instead of flat skins ---------------------------------------
Y = np.linspace
def curve(pairs, kind=PchipInterpolator):
    a = np.array(sorted(pairs), float)
    f = kind(a[:, 0], a[:, 1])
    lo, hi = a[0, 0], a[-1, 0]
    dlo, dhi = f(lo, 1), f(hi, 1)
    return lambda t: np.where(t < lo, f(lo) + (t - lo) * dlo, np.where(t > hi, f(hi) + (t - hi) * dhi, f(np.clip(t, lo, hi))))
def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)
def smax(a, b, r):
    """The larger of two, rounded over a width r without a jump in curvature."""
    h = np.maximum(r - np.abs(a - b), 0)
    return np.maximum(a, b) + h ** 3 / (6 * r * r)
def smin(a, b, r):
    return -smax(-a, -b, r)

def slope(solid, p):
    e, g = 2e-4, []
    for k in range(3):
        d = np.zeros(3); d[k] = e
        g.append(solid(p + d) - solid(p - d))
    return unit(np.stack(g, -1))

class Ray(Skin):
    """Points of the solid seen from inside. `aim` gives origin and direction."""
    def __init__(self, solid, aim, reach=.62):
        self.solid, self.aim, self.reach = solid, aim, reach
    def f(self, u, v):
        o, d = self.aim(np.asarray(u, float), np.asarray(v, float))
        # March to the first way out, then halve the step.
        t = np.linspace(0, self.reach, 32)
        s = self.solid(o[:, None] + d[:, None] * t[None, :, None])
        first = np.argmax(s > 0, 1)
        first[(s <= 0).all(1)] = 31
        lo, hi = t[np.maximum(first - 1, 0)], t[first]
        for _ in range(26):
            mid = (lo + hi) / 2
            out = self.solid(o + d * mid[:, None]) > 0
            lo, hi = np.where(out, lo, mid), np.where(out, mid, hi)
        return o + d * ((lo + hi) / 2)[:, None]
    def normal(self, uv):
        uv = np.asarray(uv, float)
        return slope(self.solid, self.f(uv[:, 0], uv[:, 1]))
    def __call__(self, *uv):
        uv = np.array(np.broadcast_arrays(*[np.asarray(k, float) for k in uv])).reshape(2, -1)
        return self.f(uv[0], uv[1])

vec = lambda *k: np.stack(np.broadcast_arrays(*k), -1).astype(float)
def lid(solid, sign, y0, z0, r):
    """Straight up along the car, then round a pivot to the end and down it."""
    def aim(x, w):
        w = w * sign
        a = np.clip((w - z0) / r, 0, np.pi / 2)
        down = np.maximum((w - z0) / r - np.pi / 2, 0) * r
        return vec(x, y0 - down, np.minimum(w, z0) * sign), vec(x * 0, np.cos(a), np.sin(a) * sign)
    s = Ray(solid, aim, .60)
    def back(p):
        z, y = p[:, 2] * sign, p[:, 1]
        a = np.arctan2(z - z0, y - y0)
        return np.stack([p[:, 0], sign * np.where(z < z0, z, np.where(y > y0, z0 + a * r, z0 + np.pi / 2 * r + y0 - y))], 1)
    s.back = back
    return s
class Round(Ray):
    """Round the outside of a rectangle in plan, tilting up over the wings."""
    def __init__(self, solid, w, z0, z1, r, y0, rise, lean, reach=.62):
        self.k = w, z0, z1, r, y0, rise, lean
        super().__init__(solid, self.look, reach)
    def look(self, s, v):
        w, z0, z1, r, y0, rise, lean = self.k
        q = np.pi / 2 * r
        f, b = np.clip((z0 - s) / r, 0, np.pi / 2), np.clip((s - z1) / r, 0, np.pi / 2)
        z = np.clip(s, z0, z1)
        x = w - np.maximum(z0 - s - q, 0) - np.maximum(s - z1 - q, 0)
        k = lean(s)
        up = np.maximum(v - y0, 0)
        t = k * up / rise
        flat = np.cos(t)
        n = vec(np.cos(f) * np.cos(b) * flat, np.sin(t), (np.sin(b) - np.sin(f)) * flat)
        return vec(x, np.minimum(v, y0) + (1 - k) * up, z), n
    def back(self, p):
        w, z0, z1, r, y0, rise, lean = self.k
        p = np.asarray(p, float)
        x, y, z = p.T
        s = np.where(z < z0, np.where(x > w, z0 - r * np.arctan2(z0 - z, x - w), z0 - np.pi / 2 * r - (w - x)),
                     np.where(z > z1, np.where(x > w, z1 + r * np.arctan2(z - z1, x - w), z1 + np.pi / 2 * r + (w - x)), z))
        # Up the wall the angle has no closed form where the lean fades in.
        o, _ = self.look(s, y * 0)
        d = np.hypot(p[:, 0] - o[:, 0], p[:, 2] - o[:, 2])
        k, lo, hi = lean(s), y0 + y * 0, y0 + y * 0 + 1.2
        for _ in range(40):
            m = (lo + hi) / 2
            t = np.minimum(k * (m - y0) / rise, np.pi / 2 - .01)
            high = y0 + (1 - k) * (m - y0) + d * np.tan(t) > y
            lo, hi = np.where(high, lo, m), np.where(high, m, hi)
        return np.stack([s, np.where(y > y0, lo, y)], 1)
shrink = lambda p, g=.0026: p.buffer(-g, join_style='mitre')
P = lambda *a: np.concatenate([np.asarray(k, float).reshape(-1, 2) for k in a])
def spline(points, n):
    """A smooth line through points of a drawing."""
    p = np.array(points, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    return CubicSpline(s, p)(np.linspace(0, s[-1], n))
def near(line, *off):
    """Extra points beside a line, for the bends that run along it."""
    line = np.asarray(line, float)
    d = unit(np.gradient(line, axis=0))
    return np.concatenate([line + np.stack([d[:, 1], -d[:, 0]], 1) * o for o in off])
def even(line, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    return np.stack([np.interp(Y(0, s[-1], n), s, line[:, k]) for k in (0, 1)], 1)
def puff(look, skin, poly, h, base=0., rows=5, mirror=True, step=.012):
    """A pillow over an outline: a moulded lens."""
    r = ring(tidy(poly).exterior, step)
    c = r.mean(0)
    p = []
    for t in np.sin(Y(0, np.pi / 2, rows)):
        k = np.sqrt(max(1 - t * t, 0))
        q = c + (r - c) * k
        p.append(skin.at(q, base) + skin.normal(c[None]) * h * t)
    p = np.array(p)
    p = np.concatenate([p, p[:, :1]], 1)
    grid(look, p, mirror, hint=skin.normal(c[None])[0], closed=True)

# --- write -----------------------------------------------------------------
LOOKS = {PAINT: ((.80, .80, .78), .35, .0), 'Glass': ((.012, .018, .020), .10, .1), 'Wheel': ((.018, .018, .019), .9, 0), 'Disc': ((.30, .30, .29), .45, .4),
         'fit-plastic': ((.016, .017, .018), .6, 0), 'fit-rubber': ((.010, .010, .011), .8, 0), 'fit-void': ((.002, .002, .002), 1, 0),
         'fit-bumper': ((.034, .036, .038), .72, 0), 'fit-housed': ((.62, .64, .60), .08, .5),
         'fit-chrome': ((.8, .8, .78), .1, 1), 'fit-steel': ((.46, .46, .45), .3, .86), 'fit-mirror': ((.5, .55, .6), .05, 1), 'fit-pipe': ((.07, .06, .05), .6, .5),
         'fit-headlamp': ((.62, .64, .62), .08, .5), 'fit-flasher': ((.95, .32, .03), .2, .1), 'fit-amber': ((.80, .19, .01), .15, .1), 'fit-red': ((.42, .010, .008), .15, .1), 'fit-white': ((.62, .62, .58), .15, .2)}

def write(path, generator, STEP=1 / 16000):
    """`STEP` is metres per unit of the stored whole numbers, 32,767 at most."""
    blob, views, accessors, meshes, nodes, materials = [b''], [], [], [], [], []
    def store(array, target, kind, comp, **more):
        raw = array.tobytes()
        views.append({'buffer': 0, 'byteOffset': len(blob[0]), 'byteLength': len(raw), 'target': target})
        blob[0] += raw + b'\0' * (-len(raw) % 4)
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(array), 'type': kind, **more}
        if kind == 'VEC3':
            views[-1]['byteStride'] = array.itemsize * array.shape[1]
        accessors.append(a)
        return len(accessors) - 1
    total = 0
    for look, chunks in parts.items():
        pos, nor, tri, base = [], [], [], 0
        for p, n, t in chunks:
            pos.append(p); nor.append(n); tri.append(t + base); base += len(p)
        pos, nor, tri = np.concatenate(pos), np.concatenate(nor), np.concatenate(tri)
        assert np.isfinite(pos).all() and np.isfinite(nor).all(), look
        pos, nor = np.round(pos / STEP), np.round(nor * 127)
        assert np.abs(pos).max() < 32768, 'The car is too long for this step'
        key, first, back = np.unique(np.concatenate([pos, nor], 1), axis=0, return_index=True, return_inverse=True)
        tri = back.reshape(-1)[tri]
        tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
        # Number the vertices in the order the triangles use them.
        used, start, inv = np.unique(tri.ravel(), return_index=True, return_inverse=True)
        rank = np.argsort(np.argsort(start))
        order = used[np.argsort(start)]
        tri = rank[inv.reshape(-1)].reshape(-1, 3)
        # KHR_mesh_quantization wants every vertex on a four byte boundary.
        pad = np.zeros((len(order), 1))
        pos, nor = np.hstack([key[order, :3], pad]).astype('<i2'), np.hstack([key[order, 3:], pad]).astype('i1')
        assert len(pos) < 65536, look
        (r, g, b), rough, metal = LOOKS[look]
        materials.append({'name': look, 'pbrMetallicRoughness': {'baseColorFactor': [r, g, b, 1], 'roughnessFactor': rough, 'metallicFactor': metal}})
        meshes.append({'name': look, 'primitives': [{'attributes': {'POSITION': store(pos, 34962, 'VEC3', 5122, min=pos[:, :3].min(0).tolist(), max=pos[:, :3].max(0).tolist()), 'NORMAL': store(nor, 34962, 'VEC3', 5120, normalized=True)},
                                                     'indices': store(tri.astype('<u2').reshape(-1), 34963, 'SCALAR', 5123), 'material': len(materials) - 1}]})
        nodes.append({'name': look, 'mesh': len(meshes) - 1, 'scale': [STEP] * 3})
        total += len(tri)
        print(f'{look:14} {len(tri):6} triangles {len(pos):6} vertices')
    doc = {'asset': {'version': '2.0', 'generator': generator}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes,
           'meshes': meshes, 'materials': materials, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob[0])}]}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(text) + len(blob[0]), len(text), 0x4E4F534A) + text + struct.pack('<II', len(blob[0]), 0x004E4942) + blob[0])
    print(total, 'triangles', len(blob[0]) // 1024, 'KB')
