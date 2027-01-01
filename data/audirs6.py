"""Build assets/audirs6.glb, the Audi RS6 (C6) saloon for VIP players.

    pip install numpy scipy shapely
    python3 data/audirs6.py [assets/audirs6.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Published: length, width, height, wheelbase and tracks.
Overhangs, shut lines and lamps are by eye.

All sheet metal, bumpers included, is one solid: a side wall and the heights
of bonnet, glass, roof and boot over the plan, met by a nose and a tail.
"""
import sys
from copy import copy
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union
from shapely.validation import make_valid
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/audirs6.glb'
FRONT, REAR = -1.480, 1.366

# --- the solid -------------------------------------------------------------
# Half width of the doors by height.
section = curve([(.14, .855), (.18, .870), (.22, .881), (.26, .889), (.30, .895), (.36, .901), (.44, .906), (.52, .909), (.60, .910), (.68, .909), (.76, .9055), (.81, .9005), (.86, .8905), (.91, .8760), (.96, .8590), (1.00, .8430), (1.04, .8250), (1.08, .8040), (1.12, .7825), (1.18, .7490), (1.25, .7080), (1.32, .6650), (1.38, .6270), (1.45, .5800), (1.52, .5310)], CubicSpline)
# Centre z and y, half length, height and roundness of the wheel openings.
ARCHES = [(FRONT, .343, .384, .386, 2.06), (REAR, .343, .384, .386, 2.06)]
taper = curve([(-2.46, .150), (-2.30, .098), (-2.15, .066), (-1.98, .043), (-1.80, .030), (-1.60, .019), (-1.40, .011), (-1.00, .004), (-.70, .001), (0, 0), (.70, .001), (1.10, .006), (1.40, .013), (1.70, .026), (2.00, .046), (2.20, .068), (2.46, .110)])
# The crease just under the door handles, from head lamp to tail lamp.
line_y = curve([(-2.20, .748), (-2.00, .772), (-1.70, .790), (-1.30, .800), (-.80, .806), (0, .818), (.80, .838), (1.50, .858), (2.00, .872), (2.40, .880)])
def side_x(y, z):
    lip = 0
    for c, cy, a, b, e in ARCHES:
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        # A rolled edge round the opening on a broad blister with a shoulder.
        lip = lip + .0095 * smooth((.20 - q) / .17)
        lip = lip + .0165 * smooth((.72 - np.abs(z - c)) / .34) * smooth((line_y(z) + .050 - y) / .125)
    d = y - line_y(z)
    ridge = .0052 * np.exp(-(np.hypot(d, .030) - .030) / .050)
    pinch = .018 * smooth((z - .90) / .95) * smooth((y - 1.06) / .25)
    between = smooth((z + 1.25) / .12) * (1 - smooth((z - 1.02) / .12))
    foot = (.013 * smooth((.2835 - y) / .030) + .0060 * smooth((.385 + .012 * z - y) / .050) * smooth((z + .97) / .50) * (1 - smooth((z - .40) / .50))) * between
    return section(y) - taper(z) + lip + ridge - pinch + foot

hood_mid = curve([(-2.475, .690), (-2.455, .735), (-2.43, .763), (-2.39, .786), (-2.32, .811), (-2.20, .839), (-2.05, .868), (-1.83, .906), (-1.60, .938), (-1.39, .963), (-1.20, .982), (-1.05, .994), (-.90, 1.003), (-.70, 1.010)])
# Two folds run from the pillars to the top corners of the grille.
crease_x = curve([(-2.47, .350), (-2.38, .400), (-2.25, .462), (-2.05, .532), (-1.80, .592), (-1.50, .646), (-1.20, .686), (-1.00, .706), (-.70, .720)])
crease_y = lambda z: hood_mid(z) - np.interp(z, [-2.4, -1.9, -1.0], [.010, .014, .018])
seam_x = curve([(-2.46, .720), (-2.30, .755), (-2.15, .778), (-2.00, .793), (-1.80, .804), (-1.50, .808), (-1.30, .803), (-1.10, .784), (-1.00, .768), (-.70, .74)])
seam_y = curve([(-2.46, .690), (-2.30, .742), (-2.15, .782), (-2.00, .812), (-1.83, .842), (-1.50, .888), (-1.30, .912), (-1.10, .932), (-1.00, .941), (-.70, .955)])
def bonnet_y(x, z):
    x = np.abs(x)
    c, m, k = crease_x(z), hood_mid(z), crease_y(z)
    inner = m - (m - k) * (x / c) ** 2
    t = np.maximum(x - c, 0) / np.maximum(seam_x(z) - c, .02)
    outer = k - (k - seam_y(z)) * (.62 * t + .38 * t * t) + np.maximum(c - x, 0) * .02
    return smin(inner, outer + .0015, .008)
deck_mid = curve([(1.60, 1.096), (1.75, 1.092), (1.90, 1.084), (2.05, 1.073), (2.20, 1.058), (2.33, 1.042), (2.46, 1.022)])
def deck_y(x, z):
    lip = .020 * smooth((z - 2.235) / .095) * (1 - smooth((np.abs(x) - .40) / .17))
    return deck_mid(z) - .040 * np.abs(x / .70) ** 2.6 + lip
roof_mid = curve([(-.50, 1.322), (-.42, 1.352), (-.34, 1.379), (-.25, 1.401), (-.12, 1.423), (.05, 1.4405), (.25, 1.4530), (.45, 1.4560), (.62, 1.4535), (.80, 1.446), (1.00, 1.430), (1.15, 1.411), (1.30, 1.385), (1.45, 1.350), (1.60, 1.305)])
screen_mid = curve([(-1.38, .822), (-1.15, .962), (-.97, 1.068), (-.80, 1.163), (-.62, 1.256), (-.46, 1.332), (-.35, 1.384), (-.15, 1.470)])
back_mid = curve([(1.05, 1.513), (1.18, 1.452), (1.32, 1.386), (1.47, 1.315), (1.62, 1.243), (1.77, 1.170), (1.92, 1.096), (2.02, 1.046), (2.15, .980)])
def cabin_y(x, z):
    roof = roof_mid(z) - .027 * np.abs(x / .58) ** 2.4
    s = smin(roof, screen_mid(z) - np.interp(z, [-1.10, -.35], [.110, .066]) * x * x, .030)
    return smin(s, back_mid(z) - np.interp(z, [1.30, 1.95], [.110, .150]) * x * x, .046)
def height(x, z):
    k = smooth((z + .4) / 1.7)
    base = bonnet_y(x, np.minimum(z, -.7)) * (1 - k) + deck_y(x, np.maximum(z, 1.6)) * k
    return smax(base, cabin_y(x, z), .014 + .060 * smooth((np.abs(x) - .68) / .12) * smooth((-.63 - z) / .2))
nose_x = curve([(0, 0), (.10, .0015), (.20, .007), (.30, .020), (.36, .034), (.42, .055), (.50, .093), (.58, .140), (.66, .198), (.72, .252), (.77, .310), (.81, .375), (.85, .465), (.89, .60)])
nose_y = curve([(.13, -2.24), (.165, -2.33), (.185, -2.385), (.205, -2.420), (.235, -2.444), (.28, -2.457), (.34, -2.463), (.42, -2.464), (.50, -2.460), (.58, -2.452), (.65, -2.441), (.70, -2.430), (.74, -2.416), (.775, -2.385), (.80, -2.34), (.84, -2.22)])
def nose_z(x, y):
    # Held above the bonnet, or the run back would cut into the front of the roof.
    x, y = np.abs(x), np.minimum(y, .90)
    # The lamps lie further back than the grille; the bumper under them is squarer.
    lean = .36 * smooth((x - .36) / .20) * .02 * np.logaddexp(0, (y - .635) / .02)
    return nose_y(y) + nose_x(x) * (1 - .20 * smooth((.62 - y) / .14)) + lean
tail_x = curve([(0, 0), (.20, .004), (.35, .013), (.50, .030), (.60, .050), (.68, .078), (.74, .112), (.79, .158), (.83, .216), (.86, .29), (.89, .40)])
tail_y = curve([(.17, 2.16), (.22, 2.27), (.26, 2.335), (.30, 2.380), (.35, 2.418), (.42, 2.446), (.49, 2.459), (.545, 2.464), (.580, 2.4625), (.606, 2.455), (.632, 2.440), (.662, 2.4255), (.70, 2.414), (.78, 2.402), (.87, 2.391), (.95, 2.383), (1.00, 2.381), (1.03, 2.379), (1.06, 2.350)])
def tail_z(x, y):
    return tail_y(np.minimum(y, 1.08)) - tail_x(np.abs(x))
soft = curve([(-2.50, .065), (-1.95, .070), (-1.35, .062), (-.80, .058), (-.30, .110), (1.00, .120), (1.45, .100), (1.80, .080), (2.1, .070), (2.5, .060)])
def solid(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    s = smax(np.abs(x) - side_x(y, z), y - height(x, z), soft(z))
    s = smax(s, nose_z(x, y) - z, .050)
    return smax(s, z - tail_z(x, y), .022 + .040 * smooth((np.abs(x) - .46) / .34))

flank = Ray(solid, lambda z, y: (vec(z * 0, y, z), vec(z * 0 + 1, 0, 0)), 1.00)
above = Ray(solid, lambda x, z: (vec(x, z * 0 + .55, z), vec(x * 0, 1, 0)), 1.00)
ahead = Ray(solid, lambda x, y: (vec(x, y, x * 0 - 1.80), vec(x * 0, 0, -1)), .78)
behind = Ray(solid, lambda x, y: (vec(x, y, x * 0 + 1.76), vec(x * 0, 0, 1)), .78)
bonnet_skin, deck_skin = lid(solid, -1, .56, 1.96, .28), lid(solid, 1, .80, 1.92, .28)
wall = Round(solid, .46, -1.82, 1.84, .28, .72, .26, lambda s: smooth((-1.06 - s) / .12) + smooth((s - 1.46) / .22), .84)
crown = Round(solid, .42, -.08, .98, .25, 1.02, .30, lambda s: s * 0 + 1, 1.05)
class Wrap(Ray):
    """Both halves of the wall, counted from the middle of the car's end."""
    def __init__(self, end):
        w, z0, z1, r = wall.k[:4]
        self.solid, self.sign = solid, end
        self.mid = z0 - np.pi / 2 * r - w if end > 0 else z1 + np.pi / 2 * r + w
    def f(self, s, v):
        s = np.asarray(s, float)
        return wall.f(self.mid + self.sign * np.abs(s), v) * np.stack([np.where(s < 0, -1, 1), s * 0 + 1, s * 0 + 1], 1)
    def of(self, uv, s=1):
        """From the chart of the wall."""
        uv = np.asarray(uv, float)
        return np.stack([(uv[:, 0] - self.mid) * self.sign * s, uv[:, 1]], 1)
nose, stern = Wrap(1), Wrap(-1)

def arch(which, grow=0., n=34, low=.2):
    c, cy, a, b, e = ARCHES[which]
    t = np.linspace(0, np.pi, n)
    z = c - np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / e) * (a + grow)
    y = cy + np.abs(np.sin(t)) ** (2 / e) * (b + grow)
    return P([[z[0], low]], np.stack([z, y], 1), [[z[-1], low]])
def hexes(u0, u1, v0, v1, d):
    """An even lattice, for a corner where the metal bends two ways."""
    return np.array([(u + d / 2 * (k % 2), v) for k, v in enumerate(np.arange(v0, v1, d * .866)) for u in np.arange(u0, u1, d)])
def round_arch(which, qs, n):
    c, cy = ARCHES[which][:2]
    r = even(arch(which, 0, 90, .30)[1:-1], n)
    return P(*[np.stack([c + (r[:, 0] - c) * (1 + q), np.where(r[:, 1] > cy, cy + (r[:, 1] - cy) * (1 + q), r[:, 1])], 1) for q in qs])
flares = lambda which: round_arch(which, (.05, .11, .17, .23, .30, .38), 44)
def metal(which, u0, u1, v0, v1, d=.031):
    """Even lattice with rows along the arch and the crease: reflections run
    straight only where the triangles follow what bends."""
    z = np.arange(u0, u1, d)
    rows = P(round_arch(which, (.06, .125), 46), *[np.stack([z + d / 2 * (k % 2), line_y(z) + (k - 3) * .018], 1) for k in range(6)])
    fill = hexes(u0, u1, v0, v1, d)
    return P(rows, fill[cKDTree(rows).query(fill)[0] > d * .72])
def turned(top, drop, n, which, *box_):
    """The lattice of a wing with rows along its top edge, where it turns over."""
    top = above(*even(top[:, [0, 2]], n).T)
    a, b = on(top), on(fl(np.stack([top[:, 2], top[:, 1] - drop], 1)))
    rows = []
    for p, q in zip(a, b):
        uv = p + (q - p) * Y(0, 1, 60)[:, None]
        at, n_ = wall(*uv.T), wall.normal(uv)
        # Closer where it bends, so that each row turns by about as much.
        cost = np.r_[0, np.cumsum(np.linalg.norm(np.diff(at, axis=0), axis=1) / .045 + np.linalg.norm(np.diff(n_, axis=0), axis=1) / .26)]
        rows.append(np.stack([np.interp(Y(0, cost[-1], 9)[1:], cost, uv[:, k]) for k in (0, 1)], 1))
    rows = np.concatenate(rows)
    fill = metal(which, *box_)
    return P(rows, fill[cKDTree(rows).query(fill)[0] > .024])
fl = lambda pts: flank(*np.array(pts, float).T)
ab = lambda pts: above(*np.array(pts, float).T)
ah = lambda pts: ahead(*np.array(pts, float).T)
be = lambda pts: behind(*np.array(pts, float).T)
on = wall.back
hull = lambda g: max(getattr(g, 'geoms', [g]), key=lambda k: k.area)
flip = lambda uv: (np.asarray(uv) * [-1, 1])[::-1]

# --- doors and side windows ------------------------------------------------
SILL = .285
belt = curve([(-1.0, .959), (-.93, .962), (.12, 1.012), (1.15, 1.039), (1.62, 1.050)])
B = curve([(.285, .112), (.70, .128), (1.00, .150), (1.20, .196), (1.41, .250)])
NOOK, TIP = (-.955, .9605), (1.628, 1.0520)
hinge = spline([(-.965, SILL), (-.968, .38), (-.978, .52), (-.991, .68), (-.999, .82), (-.993, .905), NOOK], 20)
# One arc over all three windows, from the mirror to the point behind.
arc = spline([NOOK, (-.860, 1.0300), (-.710, 1.1330), (-.580, 1.2050), (-.450, 1.2630), (-.240, 1.3330), (-.040, 1.3680), (.160, 1.3850), (.360, 1.3890), (.540, 1.3835), (.720, 1.3680), (.870, 1.3440), (1.000, 1.3060), (1.170, 1.2440), (1.350, 1.1730), (1.500, 1.1100), TIP], 90)
def cross(line, side):
    """First index of the arc behind a slanted line."""
    return int(np.argmax(line[:, 0] > side(line[:, 1])))
slant = curve([(1.039, 1.150), (1.18, 1.068), (1.33, .980)])       # rear edge of the rear door above the belt
iB, iK = cross(arc, B), cross(arc, slant)
pB = np.array([[float(B(arc[iB, 1])), arc[iB, 1]]])
pK = np.array([[float(slant(arc[iK, 1])), arc[iK, 1]]])
frame_front, frame_rear, frame_back = P(arc[:iB], pB), P(pB, arc[iB + 1:iK], pK), P(pK, arc[iK + 1:])
post_y = np.r_[Y(pB[0, 1], 1.03, 7), Y(1.00, SILL, 9)]
post = np.stack([B(post_y), post_y], 1)
SHUT = (1.150, float(belt(1.150)))
back_y = Y(pK[0, 1], SHUT[1], 6)[1:-1]
shut_low = spline([SHUT, (1.143, .950), (1.118, .855), (1.078, .750), (1.022, .640), (.958, .530), (.888, .430), (.812, .345), (.752, SILL)], 24)
shut = P(pK, np.stack([slant(back_y), back_y], 1), shut_low)
front_door = Polygon(P(hinge, frame_front[1:], post[1:]))
rear_door = Polygon(P(post[::-1], frame_rear[1:], shut[1:]))
rear_light = Polygon(P(frame_back, np.stack([Y(1.60, 1.17, 8), belt(Y(1.60, 1.17, 8))], 1), shut[:len(back_y) + 2][::-1][:-1])).buffer(0)
bz = Y(-1.2, 1.9, 40)
sky = Polygon(P(np.stack([bz, belt(bz)], 1), [(1.9, 2), (-1.2, 2)]))
shoulders = np.array([(z, float(line_y(z)) + d) for z in np.arange(-.90, 1.20, .085) for d in (-.075, -.045, -.018, 0, .018, .045, .085)])
steps = np.array([(z, .372 + .012 * z + d) for z in np.arange(-.92, .84, .070) for d in (-.050, -.030, -.010, .010, .030)])
for door, w in ((front_door, 0), (rear_door, 1)):
    panel(PAINT, flank, hull(shrink(door).difference(sky)), .150, mirror=True, extra=P(shoulders, steps, flares(w)), thin=True, clear=.030)
# Everything over the belt is black: frames, pillars and the panes in them.
low = lambda z, d=.014: (z, float(belt(z)) + d)
def pane(shape, front, rear):
    """What is left of an opening inside its frame, between two slanted lines."""
    y = Y(.9, 1.45, 20)
    cut = Polygon(P(np.stack([front(y), y], 1), np.stack([rear(y), y], 1)[::-1]))
    return rounded(hull(shape.buffer(-.0190, join_style='mitre').intersection(cut)).exterior.coords[:-1], .009)
glassy = lambda g: hull(g.intersection(Polygon(P(np.stack([bz, belt(bz) + .012], 1), [(1.9, 2), (-1.2, 2)]))))
front_glass = pane(glassy(front_door.buffer(.004)), lambda y: y * 0 - .735, lambda y: B(y) - .040)
rear_glass = pane(glassy(rear_door.buffer(.004)), lambda y: B(y) + .036, lambda y: slant(y) - .036)
quarter_light = pane(glassy(rear_light.buffer(.004)), lambda y: slant(y) + .026, lambda y: y * 0 + 2)
for shape, g in ((front_door, front_glass), (rear_door, rear_glass), (rear_light, quarter_light)):
    fill = hull(shrink(shape, .0016).intersection(sky)).difference(g.buffer(-.006))
    panel('Glass', flank, tidy(g.buffer(-.003)), .17, h=-.0075, depth=0, mirror=True)
    band('fit-rubber', flank, g, [(.005, -.0020), (-.002, .0002), (-.008, -.012)], True, .05)
    panel('fit-bezel', flank, fill, .14, h=-.0026, depth=.004, roll=.001, mirror=True)
for z0, z1 in ((-.945, float(B(1.01)) - .003), (float(B(1.01)) + .003, 1.145), (1.155, 1.612)):
    z = Y(z0, z1, 9)
    run('fit-bezel', flank, np.stack([z, belt(z) + .001], 1), [(-.0095, .0002), (-.0060, .0050), (.0060, .0050), (.0095, .0002)], True)
# A slim bead follows the arc over the windows.
for l in (frame_front[1:], frame_rear, frame_back):
    run('fit-bezel', flank, l, [(.0020, -.003), (.0030, .0030), (.0095, .0030), (.0110, -.001)], True)

# --- lamps and grille: outlines first, the metal is cut round them ---------
def shape_of(rows, r):
    return rounded(np.concatenate([on(k) for k in rows]), r)
sp = lambda pts, n=12: spline(pts, n)
lamp = shape_of([ah(sp([(.446, .6330), (.462, .7000), (.486, .7700)], 6)), ah(sp([(.500, .7785), (.580, .7900), (.660, .7965), (.730, .7985)])),
    fl([(-1.965, .7990), (-1.925, .7940), (-1.930, .7560), (-1.950, .6900), (-1.972, .6570)]), ah(sp([(.770, .6500), (.690, .6430), (.590, .6370), (.490, .6315)]))], .0085)
tail = shape_of([be(sp([(.424, .9650), (.398, .9350), (.376, .9020)], 5)), be(sp([(.384, .8780), (.450, .8560), (.540, .8420), (.640, .8370), (.720, .8360)])),
    fl([(2.120, .8370), (2.052, .8400), (2.040, .8900), (2.018, .9600)]), fl([(2.060, .9690), (2.120, .9710)]), be(sp([(.720, .9720), (.600, .9720), (.440, .9680)]))], .0085)
GRILLE = rounded([(-.262, .2880), (.262, .2880), (.278, .3000), (.358, .6850), (.350, .7420), (.335, .7560), (.170, .7620), (0, .7640), (-.170, .7620), (-.335, .7560), (-.350, .7420), (-.358, .6850), (-.278, .3000)], .030)

def crest(skin, xs, w0, w1, slope_=1.):
    """Where the surface turns from lying to standing, for rows of points along it."""
    out = []
    for x in xs:
        w = Y(w0, w1, 90)
        n = skin.normal(np.stack([x + 0 * w, w], 1))
        out.append((x, w[np.argmax(np.abs(n[:, 2]) > slope_ * n[:, 1])]))
    out = np.array(out)
    k = np.linalg.lstsq(out[:, :1] ** [0, 2, 4], out[:, 1], rcond=None)[0]
    return np.stack([out[:, 0], out[:, :1] ** [0, 2, 4] @ k], 1)

# --- bonnet ----------------------------------------------------------------
JOIN = .6800                     # height of the gap between bonnet and bumper
# Closer at the windscreen, where the wall's chart is steep.
sz = np.r_[Y(-1.020, -1.160, 10), Y(-1.200, -2.060, 19)]
seam = ab(np.stack([seam_x(sz), sz], 1))
rear_z = lambda x: -1.205 + .12 * x * x + .33 * x ** 4
bx = Y(-1, 1, 25)
rear_line = np.stack([bx * .764, rear_z(bx * .764)], 1)
inside = on(ah([(.560, .7150)]))[0]
edge = bonnet_skin.back(np.concatenate([seam, wall(*np.array([inside]).T), ah(np.stack([Y(.44, .02, 12), JOIN + 0 * Y(0, 1, 12)], 1))]))
bonnet = Polygon(P(rear_line, edge, flip(edge))).buffer(0)
to_lid = lambda poly, skin, chart: Polygon(chart.back(skin(*ring(tidy(poly).exterior, .02).T)))
from_wall = lambda poly, s=1: hull(make_valid(Polygon(bonnet_skin.back(wall(*ring(tidy(poly).exterior, .015).T)) * [s, 1])))
mouth = to_lid(GRILLE.buffer(.0015), ahead, bonnet_skin)
hood = hull(bonnet.difference(unary_union([from_wall(lamp), from_wall(lamp, -1)]).buffer(.0035)).buffer(0))
creases = np.array([(s * (crease_x(z) + d), z) for z in np.arange(-2.34, -1.10, .080) for d in (-.05, -.020, 0, .020, .05) for s in (-1, 1)])
nose_line = crest(bonnet_skin, Y(-.44, .44, 15), -2.02, -2.46)
folds = P(near(nose_line, -.075, -.035, 0, .035))
panel(PAINT, bonnet_skin, hull(shrink(hood).difference(mouth)), .105, extra=P(creases, folds), clear=.024, depth=.014, roll=.0025)

def calm(skin, r=.034):
    """The same surface with its shading averaged over a few centimetres:
    the metal turns too fast at the windscreen corner for the mesh to follow."""
    soft, a = copy(skin), Y(0, 2 * np.pi, 7)[:-1]
    ring_ = [(np.zeros(2), 1.)] + [(r * k * np.array([np.cos(t), np.sin(t)]), w) for k, w in ((.5, .8), (1., .45)) for t in a]
    def normal(uv):
        uv = np.asarray(uv, float)
        return unit(sum(skin.normal(uv + d) * w for d, w in ring_))
    soft.normal = normal
    return soft

# --- front wings -----------------------------------------------------------
foot, step = np.array([(-1.012, .9500)]), np.array([(-.980, .9580)])
wing_top = np.concatenate([fl(foot), seam])
joint = np.array([(-1.975, .655), (-1.972, .615), (-1.958, .582), (-1.925, .562), (-1.870, .555), (-1.740, .553)])
a0 = arch(0, 0, 50)
front_cut = a0[a0[:, 0] > joint[-1, 0]]
wing = Polygon(P(on(fl(hinge)), on(fl(step)), on(wing_top), [inside], on(fl(joint)), front_cut[:-1], [(ARCHES[0][0] + ARCHES[0][2], SILL)])).buffer(0)
wing = hull(hull(wing).difference(lamp.buffer(.0035)))
panel(PAINT, calm(wall), shrink(wing), .100, mirror=True, extra=turned(seam, .105, 34, 0, -2.25, -.92, .30, .99), clear=.026)

# --- cabin shell -----------------------------------------------------------
ws = lambda x: -1.118 + .12 * x * x + .30 * x ** 4
right = P([(x, ws(x)) for x in Y(0, .690, 9)], [(.742, -.930), (.743, -.880), (.717, -.780), (.687, -.680), (.655, -.580), (.623, -.480), (.597, -.392)], [(x, -.368 + .05 * x * x) for x in Y(.555, 0, 6)])
windscreen = rounded(P(right, flip(right)[1:-1]), .028)
bl = lambda x: 1.915 - .16 * x * x - .36 * x ** 4
right = P([(x, 1.330 - .03 * x * x) for x in Y(0, .500, 6)], spline([(.535, 1.334), (.566, 1.366), (.594, 1.450), (.620, 1.580), (.638, 1.690), (.640, 1.750), (.620, 1.795)], 12), [(x, bl(x)) for x in Y(.590, 0, 9)])
backlight = rounded(P(right, flip(right)[1:-1]), .034)
on_crown = lambda poly: crown.back(above(*ring(tidy(poly).exterior, .035).T))
q0, q1 = -.08 - np.pi / 2 * .25 - .42, .98 + np.pi / 2 * .25 + .42
HIGH = 1.405
deck_corner = np.array([[.690, 1.800]])
C0, C1 = on(fl([TIP]))[0], on(ab(deck_corner))[0]
C_line = wall(*(C0[None] + (C1 - C0)[None] * Y(0, 1, 16)[:, None]).T)
half = lambda poly: Polygon(on_crown(poly)).buffer(0)
glass_mid = lambda z0, z1: crown.back(ab([(.52, z0), (.02, z1)]))
# Carried on a little under the corner patch: a straight edge would leave a slit.
post_low = even(P(crown.back(ab([(.718, -.905)])), crown.back(fl(foot))), 9) - np.stack([0 * Y(0, 1, 9), .016 * np.array([0, .4, .8, 1, 1, .9, .7, .4, 0])], 1)
under_shell = P([(q0, 1.17)], glass_mid(-.84, -.92)[::-1], crown.back(ab([(.640, -.890)])), post_low, crown.back(fl(step)), crown.back(fl(arc)), crown.back(C_line[1:]), crown.back(ab([(.640, 1.7985)])), glass_mid(1.60, 1.72), [(q1, 1.22)])
shell = Polygon(P(under_shell, [(q1, HIGH), (q0, HIGH)])).buffer(0)
for g in (windscreen, backlight):
    shell = shell.difference(half(g.intersection(box(-.0005, -2, 2, 3))).buffer(.0005))
edge_x = curve([(-.93, .742), (-.88, .743), (-.78, .717), (-.68, .687), (-.58, .655), (-.48, .623), (-.392, .597)])
pz = Y(-.90, -.34, 18)
by_glass = crown.back(ab(np.stack([edge_x(np.minimum(pz, -.392)), pz], 1)))
by_door = crown.back(fl(np.stack([pz + .03, np.interp(pz + .03, arc[:, 0], arc[:, 1])], 1)))
pillar = P(*[by_glass + (by_door - by_glass) * t for t in (.20, .40, .60, .80)])
back_foot = P(*[crown.back(C_line) + [0, d] for d in (.024, .052, .084)])
for g in getattr(shell, 'geoms', [shell]):
    if g.area > 1e-3:
        # Even rows up the windscreen pillar, where the metal turns fastest.
        g = g.intersection(box(q0, 0, q1, HIGH))
        grid_pts = np.array([(s, v) for s in np.arange(q0, q1, .075) for v in np.arange(.98, HIGH, .055)])
        panel(PAINT, calm(crown), g, .085, mirror=True, depth=0, extra=P(pillar, back_foot, grid_pts[cKDTree(P(pillar, back_foot)).query(grid_pts)[0] > .035]), clear=.020)
rim = crown(Y(q0, q1, 60), [HIGH - .005] * 60)[:, [0, 2]]
cap = Polygon(P(rim, rim[::-1] * [-1, 1])).buffer(0).difference(unary_union([windscreen, backlight]))
panel(PAINT, above, cap, .150, depth=0, extra=P(*[np.array(cap.buffer(-d).exterior.segmentize(.09).coords)[:-1] for d in (.030, .075)]), clear=.045)
# Rubber in the seam between roof and sides.
dz = Y(-.290, 1.270, 22)
run('fit-rubber', above, np.stack([.532 + .012 * np.sin(np.pi * (dz + .29) / 1.56), dz], 1), [(-.0052, -.0006), (0, .0024), (.0052, -.0006)], True)

# --- rear wings and boot ---------------------------------------------------
tz = Y(1.800, 2.290, 26)
boot_top = ab(np.stack([np.interp(tz, [1.80, 1.95, 2.15, 2.30], [.690, .662, .628, .600]), tz], 1))
LID = .7100
boot_low = be([(.578, 1.010), (.562, .975), (.552, .920), (.546, .870), (.538, .825), (.524, .775), (.504, .742), (.476, .722), (.440, .7125), (.400, LID)])
# One sweep from the top of the lid down beside the lamp.
turn_ = spline(P(deck_skin.back(boot_top[18:22:3]), [(.5790, 2.2340)], deck_skin.back(boot_low[2:4])), 18)[1:-1]
boot_edge = np.concatenate([boot_top[:22], deck_skin(*turn_.T)[1:], boot_low[3:]])
seam_r = np.array([(1.640, .560), (1.780, .582), (1.920, .602), (2.020, .620), (2.064, .640), (2.082, .672), (2.084, .720), (2.078, .790), (2.072, .850)])
a1 = arch(1, 0, 50)
rear_cut = a1[a1[:, 0] < seam_r[0, 0]]
heart = on(be([(.660, .9050)]))[0]
qz = Y(SHUT[0], TIP[0], 10)
quarter_sill = np.stack([qz, belt(qz)], 1)
quarter = Polygon(P(on(fl(shut_low[::-1])), on(fl(quarter_sill[1:-1])), on(C_line), on(boot_edge[1:-6]), [heart], on(fl(seam_r))[::-1], rear_cut[::-1][:-1], [(ARCHES[1][0] - ARCHES[1][2], SILL)])).buffer(0)
quarter = hull(quarter)
# The pillar carries on under the shell, so leave no gap there.
over = Polygon(P(on(C_line) + [0, .004], (on(C_line) - [0, .010])[::-1])).buffer(0)
qp = unary_union([shrink(quarter), over.intersection(box(C0[0] + .004, 0, C1[0] - .004, 3))]).buffer(0)
qp = hull(hull(qp).difference(tail.buffer(.0030)))
panel(PAINT, calm(wall), qp, .100, mirror=True, extra=P(turned(boot_top[:-3], .105, 17, 1, .98, 2.60, .30, 1.20), *[on(C_line) - [0, d] for d in (.022, .050)]), clear=.026)
fx = bx * .640
front_line = np.stack([fx, bl(fx) + .004], 1)
e = deck_skin.back(boot_edge)
boot = hull(Polygon(P(front_line, [(.676, 1.780)], e, flip(e), [(-.676, 1.780)])).buffer(0))
tail_on = lambda s: hull(make_valid(Polygon(deck_skin.back(wall(*ring(tidy(tail).exterior, .015).T)) * [s, 1])))
RW, R0, R1 = .330, .792, .952            # the hollow for the plate
recess = rounded([(-RW, R0), (RW, R0), (RW, R1), (-RW, R1)], .020)
recess_lid = to_lid(recess, behind, deck_skin)
lidp = hull(hull(shrink(boot)).difference(unary_union([tail_on(1), tail_on(-1)]).buffer(.0030)))
lidp = hull(lidp.difference(recess_lid))
lip_line = crest(deck_skin, Y(-.52, .52, 31), 2.15, 2.44)
ribbon = P(near(lip_line, -.140, -.100, -.066, -.042, -.026, -.012, .002, .016, .034))
panel(PAINT, calm(deck_skin, .022), lidp, .105, extra=ribbon, clear=.024, depth=.014, roll=.0025)
def sunk(x, y):
    p = behind.f(x, y)
    t = np.minimum(smooth((RW - np.abs(x)) / .030), smooth((R1 - y) / .024)) * smooth((y - R0) / .030)
    p[:, 2] -= .022 * t
    return p
hollow = Skin(sunk, [0, 0, 1])
rows = []
for y in np.r_[Y(R0 - .0015, R0 + .030, 5), .85, .89, Y(R1 - .024, R1 + .0015, 5)]:
    w = RW + .0015
    x = np.r_[-w, -w + Y(.008, .030, 4), Y(-.20, .20, 4), w - Y(.030, .008, 4), w]
    rows.append(hollow.at(np.stack([x, y + 0 * x], 1), -.0004))
grid(PAINT, rows, hint=[0, 0, 1])
# The grip over the plate, with the two lights under it.
bar = np.stack([Y(-.300, .300, 21), .9560 + 0 * Y(0, 1, 21)], 1)
run(PAINT, behind, bar, [(-.0120, -.002), (-.0100, .0060), (-.004, .0085), (.006, .0080), (.0120, .0020), (.0135, -.004)])
for s in (-1, 1):
    rbox('fit-white', behind.at(np.array([[s * .110, .9400]]), -.006)[0], [.050, .005, .014], .002, seg=1)

# --- bumpers ---------------------------------------------------------------
LIPY = .2330
arch_f = arch(0, 0, 50, LIPY)
arch_f = arch_f[arch_f[:, 0] <= joint[-1, 0]][::-1]
side_f = nose.of(on(fl(arch_f)))
q = Y(side_f[-1, 0], 0, 24)
under_f = np.stack([q, LIPY + 0 * q], 1)
top_f = nose.of(np.concatenate([on(ah(np.stack([Y(.02, .44, 10), JOIN + 0 * Y(0, 1, 10)], 1))), [inside], on(fl(joint))]))
right = P(top_f, side_f[1:], under_f[1:-1])
front_bumper = Polygon(P(right, [(0, LIPY)], flip(right))).buffer(0)
def on_nose(poly):
    pts = ring(tidy(poly).exterior, .015)
    return Polygon(nose.of(on(ah(np.abs(pts)))) * np.stack([np.where(pts[:, 0] < 0, -1, 1), pts[:, 0] * 0 + 1], 1))
# Lower intakes, drawn in the chart of the nose: the outer end is taller.
vent = rounded(P(nose.of(on(ah(sp([(.372, .4230), (.480, .4330), (.600, .4450), (.720, .4580)])))), nose.of(on(fl([(-2.045, .4660), (-2.060, .3600), (-2.085, .3180)]))), nose.of(on(ah(sp([(.700, .3020), (.600, .2920), (.480, .2860), (.346, .2830)]))))), .012)
vents = [vent, Polygon(flip(np.array(vent.exterior.coords)[:-1]))]
lamps_f = unary_union([Polygon(nose.of(np.array(lamp.exterior.coords), s)).buffer(.0035) for s in (1, -1)])
cuts = unary_union([lamps_f, on_nose(GRILLE), *vents])
flare_f = nose.of(flares(0)[flares(0)[:, 0] < joint[-1, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.42, 1.43, .043) for v in (.248, .266, .30, .34, .38, .42, .46, .495, .53, .565, .595, .620, .642, .664)])
panel(PAINT, nose, hull(shrink(front_bumper).difference(cuts)), .090, extra=P(lattice, flare_f, flare_f * [-1, 1]), clear=.016, depth=.016, roll=.003, thin=True)
# The black splitter along the bottom, deepest in the middle.
q = Y(-side_f[-1, 0] + .004, side_f[-1, 0] - .004, 49)
rows = []
for d, h0, h1 in ((.0020, -.006, -.006), (.0000, .006, .004), (-.0060, .020, .008), (-.0160, .025, .009), (-.0230, .021, .006), (-.0270, .010, -.002), (-.0300, -.030, -.040)):
    k = 1 - smooth((np.abs(q) - .55) / .55)
    rows.append(nose.at(np.stack([q, LIPY + d * (1 + .25 * k)], 1), (h1 + (h0 - h1) * k)[:, None]))
grid('fit-bumper', rows, hint=[0, .3, -1])

arch_r = arch(1, 0, 50, .255)
arch_r = arch_r[arch_r[:, 0] >= seam_r[0, 0]]
side_r = stern.of(on(fl(arch_r)))
# The lower edge rises over the tail pipes and the black part between them.
under_r = np.array([(side_r[-1, 0], .258), (1.10, .270), (.92, .284), (.80, .294), (.715, .300), (.690, .306), (.676, .326), (.664, .396), (.650, .436), (.622, .458), (.580, .466), (.480, .466), (.440, .468), (.20, .470), (0, .470)])
top_r = stern.of(np.concatenate([on(be([(.02, LID)])), on(boot_low[::-1][:6]), [heart], on(fl(seam_r[::-1]))]))
right = P(top_r, side_r[1:], under_r[1:-1])
rear_bumper = Polygon(P(right, [(0, .470)], flip(right))).buffer(0)
lamps_r = unary_union([Polygon(stern.of(np.array(tail.exterior.coords), s)).buffer(.0030) for s in (1, -1)])
flare_r = stern.of(flares(1)[flares(1)[:, 0] > seam_r[0, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.42, 1.43, .043) for v in (.285, .305, .34, .38, .42, .455, .482, .51, .54, .570, .592, .608, .622, .636, .652, .676, .697)])
panel(PAINT, stern, hull(shrink(rear_bumper).difference(lamps_r)), .090, extra=P(lattice, flare_r, flare_r * [-1, 1]), clear=.016, depth=.022, roll=.003, thin=True)

# --- dark strips under every shut line -------------------------------------
def under(skin, points, w=.011, depth=.0115, mirror=True):
    run('fit-void', skin, points, [(-w, -depth), (w, -depth)], mirror, False)
# The corner between wing, pillar and windscreen.
wing_end = wall(*even(on(wing_top[:2]), 9).T)[:, [0, 2]]
post_end = crown(*even(P(crown.back(fl(foot)), crown.back(ab([(.718, -.905)]))), 9).T)[:, [0, 2]]
# A touch over both edges, and turning evenly from one to the other.
across = np.stack([post_end[:, 0] - wing_end[:, 0], post_end[:, 1] - wing_end[:, 1]], 1)
reach = unit(across + 1e-5) * .012
reach *= np.minimum(1, Y(0, 3, 9))[:, None]
wing_end, post_end = wing_end - reach, post_end + reach * np.linspace(1.7, 3.6, 9)[:, None]
ends = [above.normal(wing_end - reach), above.normal(post_end + reach)]
corner = [wing_end + (post_end - wing_end) * t for t in Y(0, 1, 6)]
grid(PAINT, [above.at(c, .0024) for c in corner], True, np.array([unit(ends[0] * (1 - t) + ends[1] * t) for t in Y(0, 1, 6)]))
run(PAINT, wall, even(on(np.concatenate([fl(step), fl(foot)])), 5), [(-.016, -.0030), (.016, -.0030)], True, False)
run(PAINT, above, seam[:9, [0, 2]], [(-.014, -.0030), (.014, -.0030)], True, False)
run(PAINT, calm(wall), on(C_line), [(-.022, -.0055), (.022, -.0055)], True, False)
under(flank, hinge[::2])
under(flank, frame_front[1:]); under(flank, frame_rear); under(flank, frame_back)
under(flank, post); under(flank, shut)
under(wall, on(wing_top)[1:]); under(wall, on(boot_edge)[1:])
under(wall, on(fl(joint))); under(wall, on(fl(seam_r)))
under(flank, np.stack([Y(-1.08, .96, 14), SILL + 0 * Y(0, 1, 14)], 1))
under(above, rear_line[1:-1] + [0, -.001], .012, .014, False)
under(above, front_line, .010, .012, False)
for s in (1, -1):
    under(ahead, np.stack([Y(.34, .47, 6) * s, JOIN + 0 * Y(0, 1, 6)], 1), .009, .0115, False)
under(behind, np.stack([Y(-.44, .44, 11), LID + 0 * Y(0, 1, 11)], 1), .009, .0115, False)

# --- cowl and big panes ----------------------------------------------------
cx = Y(-1, 1, 25) * .764
rows = []
for t in Y(0, 1, 5):
    z = rear_z(cx) * (1 - t) + np.minimum(ws(cx) + .012, -.925) * t
    p = above(cx, z)
    p[:, 1] -= .0085 * (1 - .75 * t)
    rows.append(p)
grid('fit-plastic', rows, hint=[0, 1, 0])
for g in (windscreen, backlight):
    panel('Glass', above, tidy(g.buffer(-.006)), .16, h=-.0035, depth=0)
    band('fit-rubber', above, g, [(.009, -.006), (.0075, .0018), (-.003, .0028), (-.0115, -.007)], step=.045)

# --- grille and lower openings ---------------------------------------------
def dish(look, skin, poly, spacing, h=0., mirror=True, k=.36, forward=-1):
    """A lens with the normals of a shallow dome over the whole outline."""
    poly = tidy(poly)
    pts, tri, _ = mesh2d(poly, spacing)
    x0, y0, x1, y1 = poly.bounds
    uv = np.stack([(pts[:, 0] - (x0 + x1) / 2) / (x1 - x0) * 2, (pts[:, 1] - (y0 + y1) / 2) / (y1 - y0) * 2], 1)
    n = skin.normal(pts)
    side = unit(np.cross([0, 1., 0], n) * forward * -1)
    rise = unit(np.cross(n, side)); rise *= np.sign(rise[:, 1:2])
    along = skin.out(pts, np.tile([1., 0], (len(pts), 1)))
    add(look, skin.at(pts, h), unit(n + along * uv[:, :1] * k + rise * uv[:, 1:] * k), tri, mirror)
def bars(look, skin, shape, lines, profile, mirror=False, seg=.07):
    """Ribs along given lines, clipped to an outline."""
    for l in lines:
        piece = LineString(l).intersection(shape)
        for g in getattr(piece, 'geoms', [piece]):
            if g.length > .004:
                run(look, skin, np.array(g.segmentize(seg).coords), profile, mirror, caps=False)
def throat(skin, shape, d, h0, h1):
    """Walls of a deep opening, shaded as if seen end on, or their floor shines like the snow."""
    for g in getattr(shape.buffer(-d), 'geoms', [shape.buffer(-d)]):
        q = ring(g.exterior, .05); q = np.concatenate([q, q[:1]])
        grid('fit-void', [skin.at(q, h0), skin.at(q, h1)], False, np.stack([skin.normal(q)] * 2))
def honeycomb(skin, shape, w, v, wire, h, look='fit-bumper'):
    """Flat hexagons: wavy rows joined by short uprights."""
    x0, y0, x1, y1 = shape.bounds
    prof = [(-wire, h - .007), (0, h), (wire, h - .007)]
    n = int((x1 - x0) / w) + 3
    lines = []
    for j in range(int((y1 - y0) / v) + 2):
        y, o = y0 + j * v, (j % 2) * w / 2
        xs = (x0 + x1) / 2 + (np.arange(2 * n + 1) - n) * w / 2
        lines.append(np.stack([xs, y + np.where((np.arange(2 * n + 1) + n + j) % 2, 1, -1) * v * .17], 1))
        lines += [[(x, y + v * .17), (x, y + v * .83)] for k, x in enumerate(xs) if (k + n + j) % 2]
    bars(look, skin, shape, lines, prof)
panel('fit-void', ahead, GRILLE.buffer(-.004), .12, h=-.050, depth=0)
band('fit-bezel', ahead, GRILLE, [(.0035, -.030), (.0035, .0060), (-.0010, .0120), (-.0120, .0125), (-.0195, .0060), (-.0212, .0000)], step=.022)
throat(ahead, GRILLE, .0210, .0006, -.050)
honeycomb(ahead, GRILLE.buffer(-.020), .0440, .0235, .0026, -.014)
# The carrier of the number plate.
rbox('fit-bumper', [0, .4870, -2.4500], [.540, .134, .030], .006, seg=2)
in_vent = lambda d: vent.buffer(-d)
u_x = lambda x, y=.37: float(nose.of(on(ah([(x, y)])))[0, 0])
for s, v in zip((1, -1), vents):
    panel('fit-void', nose, v.buffer(-.002), .09, h=-.050, depth=0)
    band('fit-bumper', nose, v, [(.0012, -.008), (.0006, -.0040), (-.0045, -.0040), (-.0060, -.010)], step=.03)
    throat(nose, v, .0057, -.008, -.050)
    split = u_x(.690)
    clip = v.buffer(-.003)
    inner = clip.intersection(box(min(0, s * split), 0, max(0, s * split), 1))
    # Only the faces of the slats: lit from above, their deep tops shone white.
    def slat(shape, line, w):
        bars('fit-bumper', nose, shape, [line], [(-w, -.0135), (-w * .55, -.0075), (w * .55, -.0075), (w, -.0135)])
    for ya, yb in ((.318, .326), (.352, .363), (.387, .401)):
        slat(clip, ((s * u_x(.33), ya), (s * split, yb), (s * u_x(.80), yb + .005)), .0062)
    slat(clip, ((s * split, .28), (s * (split + .012), .47)), .0105)
    honeycomb(nose, inner, .040, .022, .0018, -.030)
    # Cover of the head lamp washer.
    c = nose.of(on(ah([(.650, .5750)])))[0]
    cover = rounded([(c[0] - .042, c[1] - .027), (c[0] + .042, c[1] - .024), (c[0] + .042, c[1] + .027), (c[0] - .042, c[1] + .024)], .010)
    band('fit-void', nose, Polygon(np.array(cover.exterior.coords)[:-1] * [s, 1]), [(.0011, .0005), (-.0011, .0005)], step=.03)

# --- head lamps ------------------------------------------------------------
panel('fit-bezel', wall, tidy(lamp.buffer(-.0010)), .035, h=.0004, depth=.016, roll=.003, mirror=True)
band('fit-rubber', wall, lamp, [(.0030, -.010), (.0014, .0002), (-.0010, -.004)], True, .035)
def spot(x, y, r, ry=None, n=30):
    c, u = on(ah([(x, y), (x + .004, y)]))
    # Round from the front: the chart runs along the slanted glass.
    k = abs(u[0] - c[0]) / .004
    a = Y(0, 2 * np.pi, n + 1)[:-1]
    return Polygon(np.stack([c[0] + r * k ** .6 * np.cos(a), c[1] + (ry or r) * np.sin(a)], 1))
keep = lamp.buffer(-.0065)
ux = lambda x, y=.715: float(on(ah([(x, y)]))[0, 0])
def between(x0, x1):
    a, b = (ux(x) if x < .8 else -1.2 for x in (x0, x1))
    return box(min(a, b), .5, max(a, b), .95)
main, second = spot(.628, .7160, .0560), spot(.522, .7060, .0400, .0440)
end = hull(keep.intersection(between(.745, .9)))
field = keep.difference(unary_union([main.buffer(.005), second.buffer(.005), end.buffer(.002)]))
for g in getattr(field, 'geoms', [field]):
    if g.area > 2e-4:
        dish('fit-bezel', wall, g, .030, .0012, k=-.25)
for eye, big in ((main, 1), (second, 0)):
    eye = eye.intersection(keep)
    dish('fit-chrome', wall, eye, .022, .0016, k=-.6)
    band('fit-chrome', wall, eye, [(.0034, .0010), (0, .0052), (-.0042, .0022)], True, .016)
    if big:
        ball = spot(.628, .7160, .0365)
        band('fit-bezel', wall, spot(.628, .7160, .0420), [(.0040, .0022), (0, .0060), (-.0060, .0030)], True, .018)
        dish('fit-headlamp', wall, ball, .014, .0044, k=1.0)
    else:
        dish('fit-alloy', wall, eye.buffer(-.008), .020, .0024, k=-1.0)
        dish('fit-headlamp', wall, spot(.522, .7060, .0130), .012, .0050, k=.9)
dish('fit-bezel', wall, end, .03, .0012, k=-.2)
dish('fit-amber', wall, tidy(hull(end.buffer(-.006).intersection(box(-9, .722, 9, .772))).buffer(-.006).buffer(.006)), .014, .0042, k=.5)
# A row of small lights along the lower edge.
low_edge = lambda x: .6420 + (x - .490) * .050
for x in Y(.500, .735, 10):
    dish('fit-white', wall, spot(x, low_edge(x) + .0085, .0052, n=8).intersection(keep), .02, .0040, k=.5)

# --- tail lamps ------------------------------------------------------------
split_line = on(be([(.5575, .990), (.5525, .920), (.5465, .870), (.5375, .810)]))
gap = LineString(split_line).buffer(.0030)
pieces = [g for g in tail.difference(gap).geoms if g.area > 1e-3]
v_at = lambda y: on(be([(.60, y)]))[0, 1]
b0, b1 = v_at(.8900), v_at(.9180)
for piece in pieces:
    outer = piece.representative_point().x < split_line[:, 0].mean()
    panel('fit-plastic', wall, tidy(piece.buffer(-.001)), .05, h=-.001, depth=.014, roll=.0025, mirror=True)
    g = rounded(tidy(piece.buffer(-.0035)).exterior.coords[:-1], .004)
    s0, _, s1, _ = g.bounds
    inset = g.buffer(-.014)
    i0, _, i1, _ = inset.bounds
    bar_ = rounded([(i0, b0), (i1, b0), (i1, b1), (i0, b1)], .005).intersection(g.buffer(-.008))
    dish('fit-red', wall, g.difference(bar_.buffer(.0016)), .028, .0030, k=.22, forward=1)
    dish('fit-white', wall, hull(bar_), .028, .0036, k=.30, forward=1)
    if outer:
        core = bar_.buffer(-.0055)
        dish('fit-amber', wall, hull(core), .028, .0044, k=.3, forward=1)
    for y in (.8530, .8660, .8790, .9300, .9430, .9560):
        v = v_at(y)
        bars('fit-red', wall, g.buffer(-.007), [((s0 - .1, v), (s1 + .1, v))], [(-.0042, .0030), (-.0022, .0056), (.0022, .0056), (.0042, .0030)], True, .05)

# --- sill, wheel wells, floor ----------------------------------------------
sill = Polygon([(ARCHES[0][0] + ARCHES[0][2], .196), (ARCHES[1][0] - ARCHES[1][2], .204), (ARCHES[1][0] - ARCHES[1][2], SILL - .0025), (ARCHES[0][0] + ARCHES[0][2], SILL - .0025)])
# An even lattice: on free triangles the step under the doors broke up.
z0, z1 = sill.bounds[0], sill.bounds[2]
# Closer together at the ends, where the arches swell out.
sill_z, sill_h = np.r_[z0, (z0 + z1) / 2 - (z1 - z0) / 2 * np.cos(Y(0, np.pi, 15)), z1] + np.r_[.0002, .0025, np.zeros(13), -.0025, -.0002], np.r_[-.0035, np.zeros(15), -.0035]
rows = []
for t, h in [(0, -.03), (0, 0), (.06, 0), (.18, 0), (.32, 0), (.44, 0), (.56, 0), (.66, 0), (.76, 0), (.86, 0), (.94, 0), (1, 0), (1, -.045)]:
    q = np.stack([sill_z, .196 + (sill_z - z0) / (z1 - z0) * .008 * (1 - t) + t * .0865], 1)
    rows.append([flank.at(q, min(h, e))[i] for i, e in enumerate(sill_h)])
grid(PAINT, rows, True, np.stack([flank.normal(np.stack([sill_z, .206 + 0 * sill_z + t * .066], 1)) for t in Y(0, 1, 13)]))
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    foot_ = (.197, .205)[w]
    # The feet follow the bulge of the sill in short steps.
    feet = lambda r: np.concatenate([even(r[:2], 5), r[2:-2], even(r[-2:], 5)])
    q = feet(arch(w, .0, 28, foot_))
    outer, lipq = flank.at(q, -.004), flank.at(feet(arch(w, .010, 28, foot_)), -.024)
    centre = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1)
    n = centre - outer; n[:, 0] = 0
    grid(PAINT, [flank.at(q, .0004), outer, lipq], True, np.stack([flank.normal(q), unit(n), unit(n)]))
    inner_ = lipq.copy(); inner_[:, 0] = .46
    n = centre - lipq; n[:, 0] = 0
    grid('fit-void', [lipq, inner_], True, np.stack([unit(n)] * 2))
    inside_ = Skin(lambda z, y: np.stack([np.full_like(z, .46), y, z], -1), [1, 0, 0])
    panel('fit-void', inside_, Polygon([(p[2], p[1]) for p in inner_]), .4, depth=0, mirror=True)
def slab(look, x0, x1, z0, z1, y, mirror=False):
    grid(look, [[(x0, y, z0), (x0, y, z1)], [(x1, y, z0), (x1, y, z1)]], mirror, np.tile([0, -1, 0.], (2, 2, 1)))
slab('fit-void', -.46, .46, -2.34, 1.72, .212)
slab('fit-void', -.46, .46, 1.72, 2.36, .330)
grid('fit-void', [[(-.46, .212, 1.72), (.46, .212, 1.72)], [(-.46, .330, 1.72), (.46, .330, 1.72)]], hint=[0, 0, 1])
slab('fit-void', .46, .860, ARCHES[0][0] + .394, ARCHES[1][0] - .394, .212, True)
slab('fit-void', .46, .680, -2.20, ARCHES[0][0] - .376, .216, True)
slab('fit-void', .46, .720, ARCHES[1][0] + .374, 2.20, .312, True)
# Black lower part of the rear bumper with its fins.
apron = rounded([(-.828, .300), (.828, .300), (.815, .490), (-.815, .490)], .012)
panel('fit-bumper', behind, apron, .11, h=-.024, depth=.10, roll=.006, extra=np.array([(x, y) for x in Y(-.6, .6, 15) for y in (.352, .38, .42)]))
for x in (-.330, -.200, -.068, .068, .200, .330):
    run('fit-bumper', behind, [(x * .97, .306), (x * .985, .385), (x, .466)], [(-.0070, -.026), (-.0045, .0000), (.0045, .0000), (.0070, -.026)])
# One wide oval pipe at each side.
for s in (1, -1):
    a = Y(0, 2 * np.pi, 41)
    e_ = lambda k: np.sign(k) * np.abs(k) ** .9
    def pipe(look, prof):
        rows = [np.stack([s * .556 + (.0760 + d) * e_(np.cos(a)), .3780 + (.0450 + d) * e_(np.sin(a)), z + 0 * a + .012 * np.sin(a) * -1], 1) for d, z in prof]
        grid(look, rows, closed=True, hint=None, normal=np.array([unit(np.stack([np.cos(a) * .0450 * dn[1], np.sin(a) * .0760 * dn[1], dn[0] * .06 + 0 * a], 1)) for dn in (((prof_n(prof, i))) for i in range(len(prof)))]))
    def prof_n(prof, i):
        p = np.array(prof, float)
        t = np.gradient(p, axis=0)[i]
        t = t / np.hypot(*t)
        return -t[0], t[1]
    pipe('fit-chrome', [(0, 2.30), (0, 2.402), (-.0014, 2.4095), (-.0050, 2.4115), (-.0085, 2.4085), (-.0095, 2.402), (-.0095, 2.335)])
    c = np.array([s * .556, .3780, 2.340])
    r = np.stack([c[0] + .067 * np.cos(a[:-1]), c[1] + .036 * np.sin(a[:-1]), c[2] + 0 * a[:-1]], 1)
    add('fit-void', r, np.tile([0, 0, 1.], (len(r), 1)), [[0, i, i + 1] for i in range(1, len(r) - 1)])

# --- trim ------------------------------------------------------------------
def oval(cz, cy, a, b, e=2.4, n=28):
    t = Y(0, 2 * np.pi, n + 1)[:-1]
    s = lambda k: np.sign(k) * np.abs(k) ** (2 / e)
    return Polygon(np.stack([cz + a * s(np.cos(t)), cy + b * s(np.sin(t))], 1))
# Handles are painted bars over a shallow hollow.
for cz, cy in ((-.020, .8620), (.992, .8930)):
    panel('fit-void', flank, oval(cz - .006, cy - .005, .062, .021), .05, h=.0008, depth=0, mirror=True)
    x = Y(-.092, .092, 9)
    grip = np.stack([cz + x, cy + .002 + x * .045], 1)
    lift = .022 * (1 - np.abs(x / .092) ** 4)
    rows = [flank.at(grip + [0, d], (lift * k + b_)[:, None]) for d, k, b_ in ((-.0150, .75, .001), (-.0125, 1., .006), (.0120, 1., .007), (.0150, .75, .001))]
    grid(PAINT, rows, True, hint=[1, 0, 0])
# Fuel flap on the right.
flap = rounded([(1.235, .892), (1.420, .896), (1.420, 1.014), (1.235, 1.010)], .032)
band('fit-void', flank, flap, [(.0014, .0006), (-.0014, .0006)], step=.04)

# Door mirrors.
sail = glassy(front_door.buffer(-.006)).intersection(box(-1.2, 0, -.742, 2))
panel('fit-plastic', flank, hull(sail), .06, h=.003, depth=.006, roll=.002, mirror=True, thin=True)
base = flank.at(np.array([[-.815, .9990]]), 0)[0]
for d in (-.018, .020):
    tube('fit-plastic', [base + [-.014, -.004, .004 + d], base + [.040, .006, .002 + d * .9], base + [.085, .030, .006 + d * .6]], [.017, .0140, .0140], 10, True)
turn = rot('y', -.15)
centre = np.array([.9300, 1.0700, base[2] + .030])
def pod(q):
    # Rounded to the wind, lower at the outer end.
    k = np.clip((-q[..., 2] + .010) / .066, 0, 1)
    s = 1 - .42 * k ** 2
    drop = -.16 * np.clip(q[..., 0] / .1, 0, 1) * np.sign(q[..., 1])
    return np.stack([q[..., 0] * s, (q[..., 1] * s) * (1 + drop), q[..., 2]], -1)
rbox(PAINT, centre, [.192, .128, .106], .048, turn, True, 4, pod)
rbox('fit-mirror', centre + turn @ [0, 0, .0505], [.134, .072, .006], .0028, turn, True, 1)
# Turn signal along the front of the mirror.
rbox('fit-flasher', centre + turn @ [.002, -.010, -.0250], [.146, .0085, .0600], .0040, turn, True, 1, lambda q: np.stack([q[..., 0] * (1 - .42 * np.clip((-q[..., 2] + .010) / .066, 0, 1) ** 2), q[..., 1], q[..., 2]], -1))

def wiper(pivot, tip, a, b):
    p0, p1 = above.at(np.array([pivot]), .010)[0], above.at(np.array([tip]), .018)[0]
    n = above.normal(np.array([pivot]))[0]
    tube('fit-plastic', [p0, p0 * .7 + p1 * .3 + n * .012, p1], [.0080, .0060, .0040], 6)
    l = np.array(a, float) + (np.array(b, float) - a) * Y(0, 1, 9)[:, None]
    run('fit-plastic', above, l, [(-.0050, -.002), (-.0030, .0130), (.0030, .0130), (.0050, -.002)])
wiper((-.520, -1.080), (-.180, -1.052), (-.520, -.995), (.080, -1.060))
wiper((.060, -1.150), (.380, -1.040), (.100, -1.072), (.630, -.945))
# A fin on the back of the roof.
L, rows = Y(0, 1, 11), []
fin_z = 1.100 + .165 * L
fin_h = .056 * np.sin(np.pi / 2 * np.clip(L / .86, 0, 1)) ** 1.5 * (1 - .25 * smooth((L - .86) / .14))
fin_w = .0210 * np.sin(np.pi * np.clip(.12 + .80 * L, 0, 1)) ** .7
ground = above(0 * fin_z, fin_z)
for t in Y(-1, 1, 9):
    k = 1 - np.abs(t) ** 2.2
    rows.append(ground + np.stack([fin_w * t * (1 - .55 * k), fin_h * k - .002, 0 * L], 1))
grid(PAINT, rows, hint=[0, 1, 0])
add(PAINT, np.array(rows)[:, -1], np.tile([0, .2, 1.], (9, 1)), [[0, i, i + 1] for i in range(1, 8)])
strip_ = np.stack([Y(-.150, .150, 7), 1.395 + 0 * Y(0, 1, 7)], 1)
run('fit-red', above, strip_, [(-.0130, -.0030), (-.0120, .0006), (.0120, .0006), (.0130, -.0030)])

LOOKS['fit-bezel'] = ((.03, .033, .036), .1, .35)
LOOKS['fit-silver'] = ((.55, .56, .57), .3, .6)
LOOKS['fit-alloy'] = ((.62, .63, .64), .25, .7)
write(OUT, 'data/audirs6.py', 1 / 13000)
