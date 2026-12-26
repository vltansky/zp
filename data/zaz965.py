"""Build assets/zaz965.glb, the ЗАЗ-965 «Запорожець» («Горбатий») of the player.

    pip install numpy scipy shapely
    python3 data/zaz965.py [assets/zaz965.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Sources and uncertainty: docs/car-zaz965.md.

The body has no flat side to hang a height field on, so it is one solid: a
round tub and a round cabin, each the smooth overlap of a few curved walls.
Panels are cut from its surface, which every `Ray` reaches from inside. Two
panels that meet lie on the same solid, so a highlight runs across the gap.
"""
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/zaz965.glb'
FRONT, REAR, HALF, WHEEL = -1.155, .868, .576, .290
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

# --- the solid -------------------------------------------------------------
# Heights and lengths were read off side photographs by the 2023 mm wheelbase.
ARCHES = [(FRONT - .008, .262, .316, .352, 2.15), (.845, .262, .322, .286, 2.55)]
belly = curve([(.18, .596), (.24, .636), (.30, .661), (.42, .683), (.55, .6915), (.68, .690), (.78, .684), (.88, .672), (.96, .655)], CubicSpline)
taper = curve([(-1.66, .150), (-1.55, .090), (-1.45, .052), (-1.30, .018), (-1.12, .002), (-.95, 0), (.95, 0), (1.15, .006), (1.35, .024), (1.50, .048), (1.62, .080)])
def side_x(y, z):
    lip = 0
    for c, cy, a, b, e in ARCHES:
        # A broad flat flare round each opening with a soft outer edge.
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        lip = lip + .013 * smooth((.215 - q) / .085)
    return belly(y) - taper(z) + lip
lid_mid = curve([(-1.62, .700), (-1.56, .775), (-1.50, .824), (-1.42, .866), (-1.30, .908), (-1.17, .943), (-1.03, .970), (-.90, .985), (-.80, .990), (-.60, .990)])
seam_x = curve([(-1.60, .405), (-1.54, .432), (-1.46, .474), (-1.35, .515), (-1.20, .551), (-1.03, .581), (-.88, .600), (-.70, .612)])
seam_y = curve([(-1.62, .672), (-1.54, .722), (-1.45, .757), (-1.31, .787), (-1.17, .803), (-1.02, .815), (-.88, .832), (-.76, .905), (-.60, .945)])
def bonnet_y(x, z):
    t = np.abs(x) / seam_x(z)
    m, s = lid_mid(z), seam_y(z)
    inside = m - (m - s) * (.74 * np.minimum(t, 1) ** 2.1 + .26 * np.minimum(t, 1) ** 7)
    # The wing rises again beyond the seam before it rolls over the side.
    q = np.maximum(np.abs(x) - seam_x(z), 0)
    crest = .050 * smooth((-1.12 - z) / .34) * smooth(q / .115)
    return np.where(t < 1, inside, s + .13 * q - .55 * q * q + crest)
deck_mid = curve([(.90, 1.010), (1.08, 1.000), (1.18, .988), (1.30, .958), (1.42, .912), (1.52, .864), (1.62, .800), (1.70, .740)])
def deck_y(x, z):
    t = np.abs(x) / .56
    return deck_mid(z) - (.066 + .030 * smooth((z - 1.1) / .4)) * t ** 2.4
SHOULDER = .962
def tub_y(x, z):
    front, rear = smooth((-.62 - z) / .16), smooth((z - .92) / .12)
    return SHOULDER * (1 - front) * (1 - rear) + bonnet_y(x, z) * front + deck_y(x, z) * rear
nose_mid = curve([(.20, -1.535), (.30, -1.566), (.45, -1.588), (.60, -1.598), (.72, -1.592), (.85, -1.570)])
def nose_z(x, y):
    # The wings bulge forward round the headlamps and run down into the bumper.
    d = np.hypot((np.abs(x) - .553) / .135, np.where(y > .665, (y - .665) / .13, (y - .665) / .34))
    return nose_mid(y) + .10 * x * x - .030 * (1 - smooth((d - .55) / .75))
tail_mid = curve([(.20, 1.525), (.30, 1.565), (.42, 1.592), (.55, 1.606), (.70, 1.608), (.90, 1.590)])
def tail_z(x, y):
    return tail_mid(y) - .17 * x * x
def tub(x, y, z):
    s = smax(np.abs(x) - side_x(y, z), y - tub_y(x, z), np.where(z < -.8, .19, .17))
    s = smax(s, nose_z(x, y) - z, .20 - .085 * smooth((np.abs(x) - .43) / .08))
    # A round pod carries each headlamp and sinks into the wing behind it.
    t = np.maximum(z + 1.56, 0) / .25
    pod = np.hypot(np.abs(x) - .553 - .030 * t, y - .665 + .016 * t) - .1065 + .030 * t
    s = smin(s, smax(pod, np.maximum(-1.590 - z, z + 1.12), .035), .150)
    return smax(s, z - tail_z(x, y), .24)

cabin_x = curve([(.80, .652), (.92, .640), (1.05, .620), (1.20, .592), (1.32, .564), (1.45, .528)], CubicSpline)
roof_mid = curve([(-.85, 1.300), (-.70, 1.352), (-.55, 1.394), (-.40, 1.418), (-.22, 1.436), (.03, 1.447), (.28, 1.445), (.50, 1.430), (.70, 1.402), (.86, 1.366), (1.02, 1.312), (1.20, 1.230)])
screen_mid = curve([(.90, -.872), (1.00, -.818), (1.15, -.727), (1.35, -.598), (1.42, -.550)])
back_mid = curve([(.88, 1.262), (.95, 1.216), (1.05, 1.146), (1.20, 1.036), (1.33, .934), (1.42, .855)])
screen_z = lambda x, y: screen_mid(y) + np.interp(y, [.95, 1.35], [.270, .200]) * x * x
back_z = lambda x, y: back_mid(y) - np.interp(y, [.95, 1.33], [.330, .300]) * x * x
def cabin(x, y, z):
    pinch = .040 * np.clip((-.30 - z) / .50, 0, 1) ** 2 + .070 * np.clip((z - .45) / .65, 0, 1) ** 2
    s = smax(np.abs(x) - cabin_x(y) + pinch, y - roof_mid(z) + .052 * np.abs(x / .56) ** 2.5, .17)
    s = smax(s, screen_z(x, y) - z, .115)
    return smax(s, z - back_z(x, y), .150)
def solid(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return smin(tub(x, y, z), cabin(x, y, z), .045)
def slope(p):
    e, g = 2e-4, []
    for k in range(3):
        d = np.zeros(3); d[k] = e
        g.append(solid(p + d) - solid(p - d))
    return unit(np.stack(g, -1))

class Ray(Skin):
    """Points of the solid seen from inside. `aim` gives origin and direction."""
    def __init__(self, aim, reach=.62):
        self.aim, self.reach = aim, reach
    def f(self, u, v):
        o, d = self.aim(np.asarray(u, float), np.asarray(v, float))
        # March to the first way out, then halve the step.
        t = np.linspace(0, self.reach, 32)
        s = solid(o[:, None] + d[:, None] * t[None, :, None])
        first = np.argmax(s > 0, 1)
        first[(s <= 0).all(1)] = 31
        lo, hi = t[np.maximum(first - 1, 0)], t[first]
        for _ in range(26):
            mid = (lo + hi) / 2
            out = solid(o + d * mid[:, None]) > 0
            lo, hi = np.where(out, lo, mid), np.where(out, mid, hi)
        return o + d * ((lo + hi) / 2)[:, None]
    def normal(self, uv):
        uv = np.asarray(uv, float)
        return slope(self.f(uv[:, 0], uv[:, 1]))
    def __call__(self, *uv):
        uv = np.array(np.broadcast_arrays(*[np.asarray(k, float) for k in uv])).reshape(2, -1)
        return self.f(uv[0], uv[1])

vec = lambda *k: np.stack(np.broadcast_arrays(*k), -1).astype(float)
flank = Ray(lambda z, y: (vec(z * 0, y, z), vec(z * 0 + 1, 0, 0)), .80)
above = Ray(lambda x, z: (vec(x, z * 0 + .60, z), vec(x * 0, 1, 0)), .90)
ahead = Ray(lambda x, y: (vec(x, y, x * 0 - 1.15), vec(x * 0, 0, -1)), .60)
behind = Ray(lambda x, y: (vec(x, y, x * 0 + 1.15), vec(x * 0, 0, 1)), .60)
def lid(sign, y0, z0, r):
    """Straight up along the car, then round a pivot to the end and down it."""
    def aim(x, w):
        w = w * sign
        a = np.clip((w - z0) / r, 0, np.pi / 2)
        down = np.maximum((w - z0) / r - np.pi / 2, 0) * r
        return vec(x, y0 - down, np.minimum(w, z0) * sign), vec(x * 0, np.cos(a), np.sin(a) * sign)
    s = Ray(aim, .60)
    def back(p):
        z, y = p[:, 2] * sign, p[:, 1]
        a = np.arctan2(z - z0, y - y0)
        return np.stack([p[:, 0], sign * np.where(z < z0, z, np.where(y > y0, z0 + a * r, z0 + np.pi / 2 * r + y0 - y))], 1)
    s.back = back
    return s
bonnet_skin, deck_skin = lid(-1, .60, 1.28, .27), lid(1, .60, 1.28, .30)
class Round(Ray):
    """Round the outside of a rectangle in plan, tilting up over the wings."""
    def __init__(self, w, z0, z1, r, y0, rise, lean, reach=.62):
        self.k = w, z0, z1, r, y0, rise, lean
        super().__init__(self.look, reach)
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
wall = Round(.42, -1.28, 1.28, .26, .60, .235, lambda s: smooth((-.86 - s) / .11) + smooth((s - .99) / .09))
crown = Round(.40, -.34, .66, .24, 1.10, .26, lambda s: s * 0 + 1, .75)

GAP = .0026
shrink = lambda p, g=GAP: p.buffer(-g, join_style='mitre')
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
def arch(which, grow=0., n=30, low=.2):
    c, cy, a, b, e = ARCHES[which]
    t = np.linspace(0, np.pi, n)
    z = c - np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / e) * (a + grow)
    y = cy + np.abs(np.sin(t)) ** (2 / e) * (b + grow)
    return P([[z[0], low]], np.stack([z, y], 1), [[z[-1], low]])
def even(line, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    return np.stack([np.interp(Y(0, s[-1], n), s, line[:, k]) for k in (0, 1)], 1)
def flares(which):
    c, cy, a, b, _ = ARCHES[which]
    rows = []
    for q in (.055, .110, .135, .160, .185, .212, .245, .30):
        r = even(arch(which, 0, 90, .25)[1:-1], 38)
        rows.append(np.stack([c + (r[:, 0] - c) * (1 + q), np.where(r[:, 1] > cy, cy + (r[:, 1] - cy) * (1 + q), r[:, 1])], 1))
    return wall.back(flank(*P(*rows).T))

# --- doors and sides -------------------------------------------------------
# The rear edge of the door carries the hinges: it opens against the wind.
door_front = [(-.092, 1.281), (-.30, 1.264), (-.44, 1.235), (-.555, 1.172), (-.645, 1.075), (-.728, .965), (-.790, .875), (-.830, .785), (-.846, .690), (-.848, .585), (-.838, .470), (-.806, .372), (-.762, .328), (-.700, .315)]
hinge = [(.152, 1.284), (.150, 1.0), (.155, .8), (.155, .385)]
door_line = spline(door_front, 34)
door = Polygon(P(door_line, [(.095, .315), (.130, .324), (.149, .348), (.155, .385)], [(.155, .60), (.155, .80), (.150, 1.0), (.152, 1.284)]))
front_glass = rounded([(.102, .908), (.102, 1.246), (-.330, 1.240), (-.425, 1.226), (-.500, 1.196), (-.560, 1.135), (-.615, 1.048), (-.672, .942), (-.676, .908)], .024)
belts = np.array([(z, y) for z in np.arange(-.80, 1.10, .09) for y in (.80, .86, .895, .925, .955, .985)])
panel(PAINT, flank, shrink(door).difference(front_glass), .105, mirror=True, extra=belts, thin=True)

rail = spline([(.152, 1.286), (.36, 1.286), (.55, 1.279), (.70, 1.258), (.81, 1.205), (.900, 1.118), (.985, 1.018), (1.050, .945)], 26)
rear_glass = rounded(P([(.200, .914), (.200, 1.250)], spline([(.540, 1.250), (.640, 1.241), (.730, 1.207), (.810, 1.132), (.866, 1.040), (.900, .960)], 18), [(.893, .914)]), .036)
# The seam of the engine lid, from the foot of the rear pillar to the bumper.
deck_z = Y(1.085, 1.40, 9)
seam_top = above(np.interp(deck_z, [1.085, 1.4], [.560, .536]), deck_z)
seam_low = behind(np.interp(Y(.735, .418, 8), [.418, .735], [.488, .512]), Y(.735, .418, 8))
mid = wall.back(np.array([seam_top[-1], seam_low[0]]))
seam_uv = wall.back(np.concatenate([seam_top, seam_low]))
lid_edge = wall(*CubicSpline(np.r_[0, np.cumsum(np.linalg.norm(np.diff(seam_uv, axis=0), axis=1))], seam_uv)(Y(0, np.linalg.norm(np.diff(seam_uv, axis=0), axis=1).sum(), 30)).T)
edge_uv = wall.back(lid_edge)
foot = wall.back(behind([.478], [.300]))
c = arch(1, low=.268)
tail_corner = wall.back(np.array([[.60, .5, 1.52]]))[0, 0]
low_edge = np.stack([Y(foot[0, 0], 1.185, 9), .300 + 0 * Y(0, 1, 9)], 1)
quarter = Polygon(P([(.155, .268), (.155, .385), (.155, .80), (.150, 1.0)], rail, edge_uv, foot, low_edge, c[::-1]))
quarter = unary_union([quarter.buffer(0), box(.04, .268, .16, .40).difference(door)])
rear_belt = belts[belts[:, 0] > .2]
tops = np.array([(s, v) for s in np.arange(1.0, 1.75, .06) for v in (.60, .66, .72, .78, .84, .90)])
intake = (.905, .747, .298, .063)   # middle, half length, half height
panel(PAINT, wall, shrink(quarter).difference(rear_glass), .10, mirror=True, extra=P(rear_belt, flares(1), tops), clear=.030)
# Sill between the arches.
panel(PAINT, flank, box(-.705, .268, .045, .3125), .09, mirror=True, depth=0)
# The feet of both pillars, where wing, door and cabin run together.
feet = [box(-.872, .84, -.70, .99), box(.98, .88, 1.083, 1.03)]

# And a sheet under the corners where three seams meet.
panel(PAINT, above, box(.535, -.925, .640, -.850), .03, h=-.004, mirror=True, depth=0)
panel(PAINT, above, box(.500, 1.050, .590, 1.140), .03, h=-.004, mirror=True, depth=0)

# --- wings and nose --------------------------------------------------------
sz = Y(-.885, -1.535, 30)
wing_top = above(seam_x(sz), sz)
wing_front = ahead([.418] * 7, Y(.700, .285, 7))
dz = door_line[door_line[:, 1] < .885]
top = wall.back(np.concatenate([flank([-.800], [.930]), above([.585], [-.830]), wing_top]))
wing = Polygon(P(flank_uv := wall.back(flank(dz[:, 0] - .0, dz[:, 1]))[::-1], top, wall.back(wing_front), np.stack([Y(wall.back(wing_front)[-1, 0], -1.475, 7), .285 + 0 * Y(0, 1, 7)], 1), arch(0, low=.285)[:-1], [(FRONT + .309, .3125)]))
wing = wing.buffer(0)
wing = max(getattr(wing, 'geoms', [wing]), key=lambda g: g.area)
wing = unary_union([wing, box(-.862, .268, -.700, .43).difference(door).difference(Polygon(arch(0)))])
for g in feet:
    panel(PAINT, flank, tidy(g.difference(door)), .018, h=-.0035, mirror=True, depth=0)
tops = np.array([(s, v) for s in np.arange(-1.80, -.84, .036) for v in (*(() if s > -1.50 else (.315, .345, .375, .405, .44, .50, .535, .57)), *np.arange(.605, .90, .032))])
lips = flares(0)
tops = tops[np.linalg.norm(tops[:, None] - lips[None], axis=2).min(1) > .02]
panel(PAINT, wall, shrink(wing), .058, mirror=True, extra=P(lips, tops[np.array([wing.exterior.distance(Point(q)) for q in tops]) > .06], near(wall.back(wing_top), *[k * d for k in (-1, 1) for d in (.013, .029, .048)])), clear=.028)

lip_y = lambda x: .7035 - .030 * np.abs(x / .43) ** 3
nx = Y(-.4155, .4155, 25)
mouth = rounded([(-.352, .466), (.352, .466), (.352, .510), (.300, .562), (.220, .590), (.110, .606), (0, .611), (-.110, .606), (-.220, .590), (-.300, .562), (-.352, .510)], .034)
nose = Polygon(P(np.stack([nx, lip_y(nx)], 1), [(.4155, .56), (.4155, .42), (.4155, .285), (-.4155, .285), (-.4155, .42), (-.4155, .56)]))
panel(PAINT, ahead, shrink(nose).difference(mouth), .085, extra=np.array([(x, y) for x in np.arange(-.40, .41, .04) for y in (.64, .665, .688, .305, .33, .355, .38, .405, .43)]))
# The mouth: a shelf that sinks under its upper lip and comes out at the foot.
def sunk(x, y):
    k = smooth((y - .478) / .125)
    p = ahead.f(x, y)
    p[:, 2] += .003 + .014 * k
    return p
shelf = Skin(sunk, [0, 0, -1])
band(PAINT, ahead, mouth, [(.017, .0004), (.012, .0062), (.004, .0088), (-.003, .0060), (-.0070, -.004), (-.0085, -.040)], step=.03)
panel(PAINT, shelf, mouth.buffer(.004), .019, depth=0)
arc = np.array([(x, y) for x, y in np.array(mouth.buffer(-.001).exterior.coords)[:-1] if y > .494])
arc = spline(arc[np.argsort(arc[:, 0])][::3], 40)
run('fit-chrome', ahead, arc, [(-.0060, .004), (-.0052, .0112), (0, .0138), (.0052, .0112), (.0060, .004)])
for k, h in ((-2, .010), (-1, .0165), (0, .0185), (1, .0165), (2, .010)):
    panel('fit-void', shelf, rounded([(k * .0175 - .0048, .566 - h), (k * .0175 + .0048, .566 - h), (k * .0175 + .0048, .566 + h), (k * .0175 - .0048, .566 + h)], .0042), .006, h=.0012, depth=0)

# Bonnet with its front lip turned down.
bx = Y(-1, 1, 27)
hood_z = Y(-.885, -1.535, 16)
edge = bonnet_skin.back(above(seam_x(hood_z), hood_z))
front = bonnet_skin.back(ahead(bx * .428, lip_y(bx * .428)))
back = lambda x: -.962 + .22 * x * x
rear_line = np.array([(x, back(x)) for x in bx * .592])
bonnet = Polygon(P(rear_line, edge, front[::-1], edge[::-1] * [-1, 1])).buffer(0).buffer(-.022).buffer(.022, quad_segs=6)
panel(PAINT, ahead, box(.385, .640, .450, .725), .02, h=-.006, mirror=True, depth=0)
creases = np.array([(s * (seam_x(z) - d), z) for z in np.arange(-1.50, -.93, .07) for d in (.012, .030, .055, .10) for s in (-1, 1)])
folds = np.array([(x, w) for x in np.arange(-.36, .37, .09) for w in np.arange(-1.72, -1.40, .035)])
panel(PAINT, bonnet_skin, shrink(bonnet, .0030), .105, extra=P(creases, folds), depth=.016, roll=.003)

# Cowl: the metal between the bonnet, the doors and the windscreen.
def foot_of(skin, s, lift=.020):
    """Where the cabin stands on the tub."""
    v = np.full_like(s, .95)
    for _ in range(14):
        p = skin.f(s, v)
        v = tub_y(p[:, 0], p[:, 2]) + lift
    return np.stack([s, v], 1), skin.f(s, v)
q = np.pi / 2 * .24
fs = Y(-.52, -.34 - q - .40, 20)
front_foot, fp = foot_of(crown, fs)
cowl_in = np.concatenate([fp[:, [0, 2]], (fp[:, [0, 2]] * [-1, 1])[::-1][1:]])
wide = fp[fp[:, 0] < .600]
cowl_out = np.array([(x, back(x) + .0002) for x in Y(-.592, .592, 27)])
cowl = Polygon(P([(-.605, -.80)], cowl_out, [(.605, -.80)], [(k, z) for k, z in cowl_in if abs(k) < .600]))
cowl = cowl.buffer(0)
cowl = max(getattr(cowl, 'geoms', [cowl]), key=lambda g: g.area).difference(Polygon(P(rear_line, [(.592, -1.2), (-.592, -1.2)])).buffer(GAP))
cowl = max(getattr(cowl, 'geoms', [cowl]), key=lambda g: g.area)
panel(PAINT, above, cowl, .035, depth=0)

# --- cabin shell -----------------------------------------------------------
LOW = lambda x: 1.001 - .13 * x * x
TOP = lambda x: 1.336 - .13 * np.abs(x) ** 2.2
windscreen = rounded([(x, LOW(x)) for x in Y(-.532, .532, 13)] + [(x, TOP(x)) for x in Y(.462, -.462, 13)], .062)
LOWB = lambda x: .993 - .10 * x * x
TOPB = lambda x: 1.312 - .14 * np.abs(x) ** 2.2
backlight = rounded([(x, LOWB(x)) for x in Y(-.528, .528, 13)] + [(x, TOPB(x)) for x in Y(.442, -.442, 13)], .085)
through = Ray(lambda x, y: (vec(x, y, x * 0 - .30), vec(x * 0, 0, -1)), .75)
out = Ray(lambda x, y: (vec(x, y, x * 0 + .60), vec(x * 0, 0, 1)), .75)
screen, rear_screen = through, out
def on_crown(poly, skin):
    r = ring(tidy(poly).exterior, .03)
    r = r[r[:, 0] > 0]
    r = r[np.argsort(np.arctan2(r[:, 1] - 1.17, r[:, 0]))]
    return crown.back(skin(*r.T)), r
q0 = -.34 - q - .40
q1 = .66 + q + .40
HIGH = 1.355
def band_panel(sign, hole_ring, end, foot_uv, gutter):
    """Half of the shell from the gutter round to the middle line."""
    hole = Polygon(P(hole_ring, [(end + sign * .2, hole_ring[-1, 1]), (end + sign * .2, hole_ring[0, 1])]))
    shell = Polygon(P(gutter, [(gutter[-1, 0], HIGH), (end, HIGH)], foot_uv))
    shell = shell.buffer(0).difference(hole.buffer(0))
    return [g for g in getattr(shell, 'geoms', [shell]) if g.area > 1e-4]
gz = door_line[(door_line[:, 1] > .90)]
front_gutter = crown.back(flank(gz[:, 0] - .0055 * 1, gz[:, 1] + .0045))
hole, _ = on_crown(windscreen, screen)
span = lambda s0, s1, *v: np.array([(s, k) for s in np.arange(min(s0, s1), max(s0, s1), .05) for k in v])
for g in band_panel(-1, hole, q0, front_foot[np.argsort(front_foot[:, 0])][:, :], front_gutter[::-1] if front_gutter[0, 1] > front_gutter[-1, 1] else front_gutter):
    panel(PAINT, crown, g, .055, mirror=True, depth=0, extra=span(q0, -.2, 1.02, 1.12, 1.22, 1.29, 1.32))
back_foot, bp = foot_of(crown, Y(.95, q1, 20))
rear_gutter = crown.back(flank(rail[:, 0] + .003, rail[:, 1] + .0045))
hole2, _ = on_crown(backlight, rear_screen)
for g in band_panel(1, hole2, q1, back_foot[::-1], rear_gutter[::-1]):
    panel(PAINT, crown, g, .055, mirror=True, depth=0, extra=span(.2, q1, 1.02, 1.12, 1.22, 1.29, 1.32))
# Over the doors, from gutter to gutter, and then the cap.
over = Polygon(P(front_gutter[front_gutter[:, 0] > -.20], [(.152, float(front_gutter[:, 1].max()))], rear_gutter[rear_gutter[:, 0] < .32], [(.32, HIGH), (-.20, HIGH)])).convex_hull
panel(PAINT, crown, over, .055, mirror=True, depth=0)
rim = crown(Y(q0, q1, 70), [HIGH - .004] * 70)[:, [0, 2]]
cap = Polygon(P(rim, rim[::-1] * [-1, 1])).buffer(0)
panel(PAINT, above, cap, .095, depth=0, extra=P(*[np.array(cap.buffer(-d).exterior.segmentize(.05).coords)[:-1] for d in (.022, .055, .10)]), clear=.03)
# Rain gutter over the doors and down both pillars.
drip = P(door_line[(door_line[:, 1] > .895)][::-1], rail[1:])
line = spline(drip[::3], 64)
line = line + np.stack([-np.gradient(line[:, 1]), np.gradient(line[:, 0])], 1) / np.linalg.norm(np.gradient(line, axis=0), axis=1)[:, None] * .0060
run(PAINT, wall, wall.back(flank(*line.T)), [(-.0060, -.002), (-.0050, .0065), (0, .0098), (.0050, .0075), (.0058, .001)], True)
run('fit-void', wall, wall.back(flank(*(drip + [0, 0]).T))[1:-1:2], [(-.0045, .0012), (.0012, .0012)], True, False)

# Engine lid from the rear window down to the bumper.
lx = Y(-1, 1, 25)
lid_front = lambda x: 1.232 - .455 * x * x
top_line = np.array([(x, lid_front(x)) for x in lx * .560])
e = deck_skin.back(lid_edge)
bottom = deck_skin.back(behind(lx * .488, .418 + 0 * lx))
engine = Polygon(P(top_line, e[1:], bottom[::-1], (e[1:] * [-1, 1])[::-1])).buffer(0)
folds = np.array([(x, w) for x in np.arange(-.45, .46, .09) for w in np.arange(1.30, 1.75, .04)] + [(x, w) for x in np.arange(-.46, .47, .045) for w in np.arange(1.80, 1.96, .03)])
housing = rounded([(-.146, 1.7665), (.146, 1.7665), (.128, 1.888), (-.128, 1.888)], .008)
lid_poly = shrink(engine, .0030)
panel(PAINT, deck_skin, lid_poly.difference(housing), .10, extra=P(folds, np.array([(s * (.545 - d), w) for w in np.arange(1.15, 1.9, .07) for d in (.02, .06) for s in (-1, 1)])), depth=.016, roll=.003)
apron_in = bp[:, [0, 2]]
apron = Polygon(P([(x, lid_front(x) - .0002) for x in lx * .580], np.concatenate([apron_in, (apron_in * [-1, 1])[::-1][1:]]))).buffer(0)
apron = unary_union([g for g in getattr(apron, 'geoms', [apron])])
apron = apron.difference(Polygon(P(top_line, [(.560, 1.6), (-.560, 1.6)])).buffer(GAP))
for g in getattr(apron, 'geoms', [apron]):
    if g.area > 2e-4:
        panel(PAINT, above, g, .035, depth=0)
valance = Polygon([(-.4875, .300), (.4875, .300), (.4875, .4155), (-.4875, .4155)])
panel(PAINT, behind, shrink(valance), .09, extra=np.array([(x, y) for x in np.arange(-.46, .47, .04) for y in (.315, .335, .36, .39)]))

# Dark strips under every shut line.
def under(skin, points, w=.012, depth=.0115, mirror=True):
    run('fit-void', skin, points, [(-w, -depth), (w, -depth)], mirror, False)
under(flank, door_line[door_line[:, 1] < .85])
under(flank, door_line[(door_line[:, 1] > .80) & (door_line[:, 1] < .97)], .005, .008)
under(flank, np.array([(.155, y) for y in Y(.36, 1.27, 9)]))
under(flank, np.stack([Y(-.72, .13, 9), .3138 + 0 * Y(0, 1, 9)], 1))
under(wall, wall.back(wing_top)[1:], .007, .010)
under(wall, edge_uv[3:], .010, .012)
under(wall, edge_uv[1:5], .005, .008)
under(ahead, np.stack([.4168 + 0 * Y(0, 1, 6), Y(.69, .30, 6)], 1))
under(ahead, np.stack([bx * .42, lip_y(bx * .42) + .001], 1), .013, .013, False)
under(above, rear_line[1:-1] + [0, .001], .008, .014, False)
under(above, top_line[1:-1], .008, .014, False)
under(behind, np.stack([lx * .48, .4165 + 0 * lx], 1), .012, .013, False)

# --- glass -----------------------------------------------------------------
for skin, pane in ((screen, windscreen), (rear_screen, backlight)):
    panel('Glass', skin, tidy(pane.buffer(-.004)), .13, h=-.004, depth=0)
    band('fit-rubber', skin, pane, [(.013, -.004), (.0125, .0016), (.008, .0058), (.001, .0066), (-.006, .0050), (-.0110, .0012), (-.0125, -.008)], step=.045)
panel('Glass', flank, tidy(front_glass.buffer(-.008)), .15, h=-.0075, depth=0, mirror=True)
band('fit-chrome', flank, front_glass, [(.0065, .0005), (.0058, .0040), (.001, .0058), (-.0045, .0040), (-.0060, .0002)], True, .05)
band('fit-rubber', flank, front_glass, [(-.0055, .0018), (-.0085, .0008), (-.0100, -.0090)], True, .05)
panel('Glass', flank, tidy(rear_glass.buffer(-.008)), .15, h=-.0065, depth=0, mirror=True)
band('fit-rubber', flank, rear_glass, [(.0110, .0004), (.0100, .0046), (.003, .0062), (-.005, .0044), (-.0105, .0005), (-.0115, -.0085)], True, .05)
# Pillar of the quarter light.
post = np.array([(-.428, 1.222), (-.424, 1.12), (-.421, 1.02), (-.418, .914)])
run('fit-rubber', flank, post, [(-.0095, -.007), (-.0090, .0010), (.0090, .0010), (.0095, -.007)], True, False)
run('fit-chrome', flank, post, [(-.0045, .0008), (-.0038, .0034), (.0038, .0034), (.0045, .0008)], True, False)

# --- the air intakes behind the doors --------------------------------------
iz, iy, ia, ib = intake
stadium = lambda g: box(iz - ia + ib, iy - .0001, iz + ia - ib, iy + .0001).buffer(ib + g, quad_segs=8)
panel(PAINT, flank, stadium(-.004), .06, h=.0095, depth=.0095, roll=.004, mirror=True, fold=PAINT)
for k in range(15):
    z = iz - ia + .098 + k * .0305
    d, w, lean_ = .040, .0066, .0135
    slot = rounded([(z - w - lean_, iy + d), (z + w - lean_, iy + d), (z + w + lean_, iy - d), (z - w + lean_, iy - d)], .004)
    panel('fit-void', flank, slot, .06, h=.0108, depth=0, mirror=True)
    run(PAINT, flank, np.array([(z - w - lean_ - .0010, iy + d - .003), (z - w - .001, iy), (z - w + lean_ - .0010, iy - d + .003)]), [(-.0050, .0100), (-.0040, .0160), (.0010, .0172), (.0036, .0110)], True)
c = flank.at(np.array([[iz - ia + .040, iy]]), .0095)[0]
n = flank.normal(np.array([[iz - ia + .040, iy]]))[0]
lathe('fit-steel', c, n, [(0, .0036), (.0062, .0030), (.0080, .0)], 12, True)

# --- lamps -----------------------------------------------------------------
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
LAMP = np.array([.553, .665])
face = ahead(*LAMP)[0]
axis = unit(np.array([.045, -.015, -1.]))
seat = face + np.array([0, 0, .002])
lathe(PAINT, seat, axis, [(.1095, -.040), (.1085, .004), (.106, .010), (.099, .014)], 40, True)
lathe('fit-chrome', seat, axis, [(.1045, .008), (.1050, .018), (.1020, .0260), (.0955, .0300), (.0895, .0275), (.0880, .0200)], 44, True)
lathe('fit-headlamp', seat, axis, [(.0885 * np.sin(t), .0200 + .0190 * np.cos(t)) for t in Y(0, np.pi / 2, 9)], 40, True)
SIGNAL = np.array([[.583, .500]])
c, n = ahead.at(SIGNAL)[0], unit(ahead.normal(SIGNAL)[0] + [0, 0, -1.5])
lathe('fit-chrome', c, n, [(.0405, -.020), (.0400, .0085), (.0360, .0125), (.0320, .0125), (.0310, .006)], 28, True)
lathe('fit-white', c, n, [(.0318 * np.sin(t), .0090 + .0135 * np.cos(t)) for t in Y(0, np.pi / 2, 7)], 26, True)
# Tall tail lamps set into the corners of the wings.
TAIL = wall.back(behind([.586], [.690]))[0]
def oval(g, dy=0., half=.0385, high=.107):
    a = np.linspace(0, 2 * np.pi, 41)[:-1]
    e = 2.7
    return Polygon(np.stack([TAIL[0] + np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / e) * (half + g), TAIL[1] + dy + np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / e) * (high + g)], 1))
band('fit-chrome', wall, oval(.0), [(.0110, -.004), (.0105, .0060), (.0060, .0125), (-.0005, .0135), (-.0035, .0080)], True, .02)
puff('fit-red', wall, oval(-.0010), .0200, .0070, 6)
spot = wall.at(TAIL[None] - [[0, .066]], .0215)[0]
n = wall.normal(TAIL[None])[0]
lathe('fit-red', spot, n, [(0, .0055), (.012, .0050), (.0185, .0030), (.0200, -.004)], 22, True)

# --- bumpers and plate housing --------------------------------------------
def blade(path, y, high, sign, look='fit-chrome'):
    """`path` runs from the middle to the end, which turns back round the corner."""
    p = np.array(path, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    f = CubicSpline(s, p, bc_type='natural')
    t = np.concatenate([Y(0, s[-4], 7)[:-1], Y(s[-4], s[-1], 14)])
    at, d = f(t), unit(f(t, 1))
    o = np.stack([-d[:, 1], d[:, 0]], 1) * sign
    o[0] = [0, sign]
    h = high / 2
    prof = [(-.026, h - .004), (-.008, h - .0005), (-.0015, h - .0015), (.0025, h - .0055), (.0050, h - .012), (.0085, h * .35), (.0095, 0), (.0085, -h * .35), (.0050, -h + .012), (.0025, -h + .0055), (-.0015, -h + .0015), (-.008, -h + .0005), (-.026, -h + .004)]
    # The last few centimetres are cut square and slightly tapered.
    k = 1 - .16 * smooth((t - s[-1] + .10) / .10)
    rows = np.array([np.stack([at[:, 0] + o[:, 0] * a, y + b * k, at[:, 1] + o[:, 1] * a], -1) for a, b in prof])
    full = np.concatenate([rows[:, ::-1], rows[:, 1:] * [-1, 1, 1]], 1)
    grid(look, full, hint=[0, 0, sign])
    q = rows[:, -1]
    n = np.array([d[-1][0], 0, d[-1][1]])
    add(look, q, np.repeat(n[None], len(q), 0), [[0, i, i + 1] for i in range(1, len(q) - 1)], True)
FB, RB = .354, .378
blade([(0, -1.655), (.20, -1.650), (.40, -1.635), (.53, -1.612), (.612, -1.574), (.655, -1.512), (.671, -1.440)], FB, .078, -1)
blade([(0, 1.655), (.20, 1.648), (.40, 1.626), (.52, 1.598), (.604, 1.556), (.655, 1.495), (.674, 1.420)], RB, .080, 1)
for s, y, z in ((-1, FB, -1.644), (1, RB, 1.641)):
    for dy in (.052, -.052):
        rbox('fit-steel', [.300, y + dy, z - s * .002], [.030, .034, .020], .003, mirror=True, seg=1)
    rbox('fit-steel', [.300, y, z + s * .0125], [.030, .098, .006], .0024, mirror=True, seg=1)
    lathe('fit-steel', [.300, y, z + s * .015], [0, 0, s], [(0, .008), (.007, .0074), (.0095, .003), (.0100, 0)], 12, True)
    tube('fit-plastic', [(.300, y - .02, z - s * .02), (.300, y - .02, z - s * .11)], .014, 8, True)
# The recess for the plate and its lamp under a painted visor.
def pocket(x, w):
    p = deck_skin.f(x, w)
    p[:, 2] -= .004 + .034 * smooth((1.880 - w) / .10)
    return p
hollow = Skin(pocket, [0, .3, 1])
band(PAINT, deck_skin, housing, [(.012, .0003), (.008, .0050), (.001, .0065), (-.0030, .0020), (-.0040, -.040)], step=.04)
panel('fit-void', hollow, housing.buffer(.004), .06, depth=0)
for k in range(3):
    w = 1.792 + k * .034
    x = Y(-.128 + k * .005, .128 - k * .005, 5)
    a, b = deck_skin.f(x, x * 0 + w), deck_skin.f(x, x * 0 + w + .030)
    grid(PAINT, [a + [0, 0, -.026], (a + b) / 2 + [0, 0, -.008], b + [0, 0, .001]], hint=[0, .5, 1])
v = deck_skin.f(np.array([0.]), np.array([1.748]))[0]
tilt = rot('x', .34)
rbox(PAINT, v + [0, .004, .020], [.306, .020, .052], .0095, tilt, seg=3)
rbox('fit-chrome', v + [0, -.006, .050], [.120, .014, .016], .006, tilt, seg=2)
rbox('fit-white', v + [0, -.015, .040], [.085, .010, .020], .004, tilt, seg=1)
c = behind.at(np.array([[0, .4155]]), .002)[0]
puff('fit-chrome', behind, Polygon([(.050 * np.cos(a), .4165 + .0125 * np.sin(a)) for a in Y(0, 2 * np.pi, 25)[:-1]]), .008, .003, 4, False)
# Two pressed ribs ahead of the lid hinge the lid on the shell.
for s in (1,):
    a = above.f(np.array([.232, .246, .262]), np.array([1.180, 1.222, 1.275]))
    tube(PAINT, a + [0, .004, 0], [.0085, .0105, .0080], 8, True)

# --- trim ------------------------------------------------------------------
# Spear down the middle of the bonnet.
w = Y(-.99, -1.500, 26)
run('fit-chrome', bonnet_skin, np.stack([0 * w, w], 1), [(-.0042, .0002), (-.0034, .0042), (0, .0058), (.0034, .0042), (.0042, .0002)])
head = Polygon([(-.0045, -1.455), (.0045, -1.455), (.0165, -1.585), (.0130, -1.600), (-.0130, -1.600), (-.0165, -1.585)])
panel('fit-chrome', bonnet_skin, rounded(np.array(head.exterior.coords)[:-1], .003), .03, h=.0085, depth=.0085, roll=.003, fold='fit-chrome')
panel('fit-red', bonnet_skin, rounded([(-.0055, -1.530), (.0055, -1.530), (.0100, -1.580), (.0075, -1.590), (-.0075, -1.590), (-.0100, -1.580)], .002), .03, h=.0095, depth=0)

# Door handle, hinges and lock.
hz, hy = -.752, .838
c, n = flank.at(np.array([[hz, hy]]), .0)[0], flank.normal(np.array([[hz, hy]]))[0]
lathe('fit-chrome', c, n, [(.0190, -.002), (.0185, .0045), (.0125, .0075), (.0100, .0220), (.0060, .0270), (0, .0280)], 18, True)
t = Y(0, 1, 8)
lever = flank.at(np.stack([hz - .012 + .130 * t, hy + .004 + .003 * np.sin(np.pi * t)], 1), (.021 + .004 * np.sin(np.pi * t))[:, None])
tube('fit-chrome', lever, .0066 + .0035 * (1 - t) ** 1.5 - .0015 * t, 10, True)
for y in (.782, .430):
    c = flank.at(np.array([[.155, y]]), .0)[0]
    tube(PAINT, [c + [.004, -.024, 0], c + [.004, .024, 0]], .0088, 10, True)
    for dz_ in (-.017, .017):
        rbox(PAINT, c + [-.001, 0, dz_], [.008, .040, .026], .003, mirror=True, seg=1)
# One round mirror on the driver's door, as owners fitted them.
base = flank.at(np.array([[-.640, .915]]), 0)[0] * [-1, 1, 1]
tube('fit-chrome', [base + [.004, 0, 0], base + [-.030, .020, -.010], base + [-.058, .052, -.012]], [.0058, .0048, .0048], 8)
c = base + [-.074, .070, -.006]
ax = unit(np.array([.16, .02, 1.]))
lathe('fit-chrome', c, ax, [(0, -.030), (.022, -.0275), (.041, -.018), (.050, -.004), (.0515, .004), (.0480, .0065)], 28)
lathe('fit-mirror', c, ax, [(0, .0058), (.0482, .0058)], 28)

def wiper(pivot, tip, blade_line):
    pivot, tip = np.array(pivot), np.array(tip)
    p0, p1 = screen.at(pivot[None], .012)[0], screen.at(tip[None], .017)[0]
    n = unit(np.array([0, .75, -.66]))
    lathe('fit-steel', p0 - n * .012, n, [(0, .030), (.0075, .029), (.0105, .023), (.0120, .0)], 14)
    tube('fit-chrome', [p0 + n * .010, p0 * .7 + p1 * .3 + n * .012, p1 + n * .002], [.0058, .0046, .0032], 7)
    a, b = np.array(blade_line, float)
    l = a + (b - a) * Y(0, 1, 9)[:, None]
    run('fit-rubber', screen, l, [(-.0032, -.003), (-.0020, .010), (0, .0125), (.0020, .010), (.0032, -.003)])
    run('fit-steel', screen, l[1:-1], [(-.0032, .0118), (0, .0160), (.0032, .0118)])
# Parked blades lie towards the passenger.
wiper((.130, 1.002), (.330, 1.078), ((.185, 1.062), (.468, 1.082)))
wiper((-.262, .996), (-.058, 1.078), ((-.205, 1.056), (.085, 1.090)))
# Washer jet between them.
lathe('fit-steel', above.at(np.array([[-.06, -.888]]), 0)[0], [0, 1, 0], [(0, .010), (.005, .009), (.007, .0)], 10)

# «Запорожець» in joined strokes across the mouth, drawn by hand here.
S = {'З': [[(.10, 1.25), (.45, 1.55), (.85, 1.35), (.75, .95), (.40, .85), (.80, .70), (.88, .25), (.45, -.02), (-.15, .22)]],
     'а': [[(.75, .80), (.35, .85), (.08, .45), (.30, .05), (.70, .30), (.78, .85), (.74, .20), (1.0, .0)]],
     'п': [[(.10, .0), (.18, .85)], [(.16, .60), (.45, .86), (.74, .70), (.70, .15), (1.0, .0)]],
     'о': [[(.45, .85), (.10, .45), (.35, .02), (.75, .40), (.45, .85)]],
     'р': [[(.12, -.55), (.22, .85)], [(.20, .60), (.55, .86), (.80, .45), (.45, .02), (.16, .18)]],
     'ж': [[(.05, .85), (.62, .02)], [(.62, .85), (.05, .02)], [(.62, .85), (1.2, .02)], [(1.2, .85), (.62, .02)], [(.625, .92), (.625, -.05)]],
     'е': [[(.10, .45), (.72, .50), (.55, .86), (.20, .75), (.10, .35), (.40, .0), (.80, .10)]],
     'ц': [[(.14, .85), (.14, .15), (.40, .0), (.72, .20)], [(.74, .85), (.72, .02), (.95, .0), (.92, -.40)]],
     'ь': [[(.16, .85), (.14, .05), (.55, .0), (.70, .28), (.45, .48), (.16, .38)]]}
def script(skin, x0, y0, size, flip):
    u = 0.
    width = {'ж': 1.34, 'о': .92}
    total = sum(width.get(ch, 1.0) for ch in 'Запорожець')
    for ch in 'Запорожець':
        for s in S[ch]:
            p = spline(s, max(2, 3 * len(s) - 2)) if len(s) > 2 else np.array(s, float)
            q = np.stack([x0 + flip * ((u + p[:, 0] + .22 * p[:, 1]) - total / 2) * size, y0 + p[:, 1] * size], 1)
            run('fit-chrome', skin, q, [(-.0023, .0004), (-.0019, .0040), (.0019, .0040), (.0023, .0004)], caps=False)
        u += width.get(ch, 1.0)
    base_ = np.stack([x0 + flip * (Y(.9, total - .4, 9) - total / 2) * size, y0 + 0 * Y(0, 1, 9)], 1)
    run('fit-chrome', skin, base_, [(-.0018, .0004), (-.0015, .0036), (.0015, .0036), (.0018, .0004)], caps=False)
script(shelf, 0, .4985, .0268, -1)

# --- underneath ------------------------------------------------------------
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    q = arch(w, .0, 28, .262)
    outer, lip = flank.at(q, -.004), flank.at(arch(w, .010, 28, .262), -.020)
    mid = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1)
    n = mid - outer; n[:, 0] = 0
    grid(PAINT, [flank.at(q, .0005), outer, lip], True, np.stack([flank.normal(q), unit(n), unit(n)]))
    low = flank.at(arch(w, .010, 28, .262), -.020)
    inner = low.copy(); inner[:, 0] = .36
    n = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1) - low; n[:, 0] = 0
    grid('fit-void', [low, inner], True, np.stack([unit(n)] * 2))
    inside = Skin(lambda z, y: np.stack([np.full_like(z, .36), y, z], -1), [1, 0, 0])
    panel('fit-void', inside, Polygon([(p[2], p[1]) for p in inner]), .4, depth=0, mirror=True)
def slab(look, x0, x1, z0, z1, y, mirror=False):
    grid(look, [[(x0, y, z0), (x0, y, z1)], [(x1, y, z0), (x1, y, z1)]], mirror, np.tile([0, -1, 0.], (2, 2, 1)))
slab('fit-void', -.36, .36, -1.52, 1.52, .275)
slab('fit-void', .36, .640, FRONT + .32, .845 - .32, .266, True)
slab('fit-void', .36, .57, -1.52, FRONT - .32, .290, True)
slab('fit-void', .36, .57, .845 + .32, 1.50, .302, True)
tube('fit-pipe', [(-.10, .245, 1.20), (-.23, .245, 1.42), (-.235, .245, 1.60)], .019, 12)
lathe('fit-void', [-.235, .245, 1.6005], [0, 0, 1], [(0, .0005), (.015, .0005)], 14)
tube('fit-pipe', [(-.30, .262, 1.30), (-.28, .262, 1.30), (.28, .262, 1.30), (.30, .262, 1.30)], [.045, .062, .062, .045], 12)
# Rubber flaps behind the rear wheels.
rbox('fit-rubber', [.585, .205, 1.205], [.165, .205, .008], .003, rot('x', -.08), mirror=True, seg=1)

LOOKS[PAINT] = ((.80, .47, .03), .35, .0)
write(OUT, 'data/zaz965.py')
