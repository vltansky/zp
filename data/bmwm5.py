"""Build assets/bmwm5.glb, the BMW M5 (E39) saloon for VIP players.

    pip install numpy scipy shapely
    python3 data/bmwm5.py [assets/bmwm5.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Sources and uncertainty: docs/car-bmwm5.md.

All sheet metal, bumpers included, is one solid: a side wall and the heights
of bonnet, glass, roof and boot over the plan, met by a nose and a tail.
"""
import sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/bmwm5.glb'
FRONT, REAR = -1.533, 1.297

# --- readings --------------------------------------------------------------
# Places on the flank were read off a side view in its own pixels; the
# wheelbase of 2830 mm sets the scale. The camera stood 8.3 m off, so what
# lies further in than the wheels looks nearer the middle and is moved back.
UNIT, AIM = .003763, 607
section = curve([(.14, .828), (.18, .845), (.22, .858), (.26, .867), (.30, .873), (.36, .879), (.44, .8835), (.52, .8860), (.60, .8870), (.68, .8855), (.76, .8805), (.81, .8745), (.86, .8610), (.91, .8410), (.95, .8220), (1.00, .7960), (1.05, .7680), (1.10, .7385), (1.17, .6960), (1.24, .6520), (1.31, .6060), (1.38, .5580), (1.45, .5080), (1.52, .4560)], CubicSpline)
H = lambda q: (637 - np.asarray(q, float)) * UNIT * 1.0475
def Z(p, q=480):
    return -.024 + (np.asarray(p, float) - AIM) * UNIT * (1 + (.887 - section(H(q))) / 8.3)
S = lambda *pts: np.array([(float(Z(a, b)), float(H(b))) for a, b in pts])

# --- the solid -------------------------------------------------------------
# Centre z and y, half length, height and roundness of the wheel openings.
ARCHES = [(FRONT, .325, .368, .372, 2.06), (REAR, .325, .366, .368, 2.06)]
taper = curve([(-2.40, .150), (-2.25, .098), (-2.10, .064), (-1.95, .043), (-1.80, .030), (-1.60, .019), (-1.40, .012), (-1.10, .006), (-.70, .002), (0, 0), (.70, .001), (1.10, .006), (1.40, .013), (1.70, .024), (1.95, .040), (2.15, .060), (2.35, .094)])
# The crease at the height of the door handles, from head lamp to tail lamp.
line_y = curve([(-2.20, .742), (-2.00, .772), (-1.70, .796), (-1.30, .812), (-.80, .823), (0, .835), (.80, .846), (1.50, .856), (2.00, .862), (2.35, .864)])
FLARE = (.0150, .0150)
def side_x(y, z):
    lip = 0
    for (c, cy, a, b, e), k in zip(ARCHES, FLARE):
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        lip = lip + k * smooth((.34 - q) / .30)
    d = y - line_y(z)
    ridge = .0070 * np.exp(-(np.hypot(d, .022) - .022) / .038)
    pinch = .020 * smooth((z - .70) / .95) * smooth((y - 1.00) / .25)
    foot = .012 * smooth((.285 - y) / .025) * (1 - smooth((z + 2.0) / .10) * (1 - smooth((z - 1.75) / .10)))
    return section(y) - taper(z) + lip + ridge - pinch + foot

hood_mid = curve([(-2.345, .690), (-2.31, .728), (-2.28, .752), (-2.24, .776), (-2.19, .799), (-2.12, .824), (-2.05, .844), (-1.90, .878), (-1.69, .914), (-1.50, .940), (-1.30, .963), (-1.10, .982), (-.90, .994), (-.70, 1.000)])
# Two folds run from the pillars to the outer ends of the grille.
crease_x = curve([(-2.35, .262), (-2.20, .292), (-2.00, .338), (-1.70, .398), (-1.40, .450), (-1.10, .494), (-.70, .530)])
crease_y = lambda z: hood_mid(z) - .013
seam_x = curve([(-2.35, .600), (-2.20, .640), (-2.10, .668), (-2.00, .690), (-1.80, .718), (-1.55, .735), (-1.30, .738), (-1.10, .726), (-.95, .708), (-.70, .69)])
seam_y = curve([(-2.35, .640), (-2.28, .690), (-2.20, .730), (-2.10, .766), (-2.00, .794), (-1.80, .834), (-1.55, .872), (-1.30, .902), (-1.10, .924), (-.95, .940), (-.70, .955)])
def bonnet_y(x, z):
    x = np.abs(x)
    c, m, k = crease_x(z), hood_mid(z), crease_y(z)
    inner = m - (m - k) * (x / c) ** 2
    t = np.maximum(x - c, 0) / np.maximum(seam_x(z) - c, .02)
    outer = k - (k - seam_y(z)) * (.55 * t + .45 * t * t) + np.maximum(c - x, 0) * .02
    return smin(inner, outer + .0015, .008)
deck_mid = curve([(1.50, 1.074), (1.70, 1.064), (1.85, 1.054), (2.00, 1.042), (2.15, 1.027), (2.28, 1.010), (2.40, .990)])
def deck_y(x, z):
    lip = .020 * smooth((z - 2.185) / .085) * (1 - smooth((np.abs(x) - .56) / .12))
    return deck_mid(z) - .038 * np.abs(x / .66) ** 2.6 + lip
roof_mid = curve([(-.50, 1.318), (-.42, 1.350), (-.34, 1.376), (-.25, 1.399), (-.12, 1.418), (.05, 1.4315), (.25, 1.4385), (.42, 1.4395), (.62, 1.436), (.80, 1.427), (.95, 1.413), (1.08, 1.394), (1.20, 1.369), (1.32, 1.333), (1.45, 1.278)])
screen_mid = curve([(-1.30, .872), (-1.07, 1.003), (-.90, 1.097), (-.70, 1.206), (-.50, 1.311), (-.37, 1.377), (-.15, 1.480)])
back_mid = curve([(1.00, 1.487), (1.12, 1.437), (1.26, 1.374), (1.42, 1.297), (1.60, 1.206), (1.75, 1.126), (1.88, 1.056), (2.05, .962)])
def cabin_y(x, z):
    roof = roof_mid(z) - .040 * np.abs(x / .54) ** 2.4
    s = smin(roof, screen_mid(z) - np.interp(z, [-1.05, -.35], [.150, .125]) * x * x, .030)
    return smin(s, back_mid(z) - np.interp(z, [1.15, 1.8], [.120, .180]) * x * x, .040)
def height(x, z):
    k = smooth((z + .4) / 1.7)
    base = bonnet_y(x, np.minimum(z, -.7)) * (1 - k) + deck_y(x, np.maximum(z, 1.5)) * k
    return smax(base, cabin_y(x, z), .014 + .060 * smooth((np.abs(x) - .62) / .12) * smooth((-.55 - z) / .2))
nose_x = curve([(0, 0), (.10, .002), (.20, .009), (.30, .022), (.40, .043), (.50, .074), (.58, .109), (.66, .158), (.72, .208), (.77, .264), (.81, .325), (.84, .390), (.88, .52)])
nose_y = curve([(.13, -2.16), (.165, -2.235), (.185, -2.285), (.21, -2.320), (.25, -2.346), (.30, -2.362), (.37, -2.377), (.44, -2.388), (.50, -2.392), (.55, -2.390), (.578, -2.378), (.598, -2.352), (.620, -2.334), (.66, -2.318), (.70, -2.300), (.74, -2.276), (.775, -2.238), (.80, -2.19), (.84, -2.08)])
def nose_z(x, y):
    x = np.abs(x)
    return nose_y(y) + nose_x(x) * (1 - .12 * smooth((.60 - y) / .10))
tail_x = curve([(0, 0), (.20, .003), (.35, .010), (.50, .024), (.60, .042), (.68, .066), (.74, .096), (.79, .138), (.83, .195), (.86, .265), (.89, .38)])
tail_y = curve([(.17, 2.10), (.22, 2.21), (.26, 2.285), (.30, 2.330), (.35, 2.358), (.42, 2.379), (.49, 2.390), (.55, 2.392), (.585, 2.385), (.604, 2.366), (.622, 2.346), (.66, 2.338), (.74, 2.337), (.82, 2.334), (.90, 2.327), (.96, 2.317), (1.00, 2.305), (1.03, 2.285), (1.06, 2.235)])
def tail_z(x, y):
    return tail_y(y) - tail_x(np.abs(x))
soft = curve([(-2.45, .075), (-1.9, .075), (-1.3, .065), (-.70, .060), (-.25, .120), (.95, .120), (1.35, .100), (1.70, .085), (2.0, .070), (2.45, .060)])
def solid(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    s = smax(np.abs(x) - side_x(y, z), y - height(x, z), soft(z))
    s = smax(s, nose_z(x, y) - z, .060)
    return smax(s, z - tail_z(x, y), .026 + .040 * smooth((np.abs(x) - .40) / .36))

flank = Ray(solid, lambda z, y: (vec(z * 0, y, z), vec(z * 0 + 1, 0, 0)), .98)
above = Ray(solid, lambda x, z: (vec(x, z * 0 + .55, z), vec(x * 0, 1, 0)), 1.00)
ahead = Ray(solid, lambda x, y: (vec(x, y, x * 0 - 1.75), vec(x * 0, 0, -1)), .75)
behind = Ray(solid, lambda x, y: (vec(x, y, x * 0 + 1.70), vec(x * 0, 0, 1)), .75)
bonnet_skin, deck_skin = lid(solid, -1, .56, 1.86, .28), lid(solid, 1, .78, 1.84, .28)
wall = Round(solid, .46, -1.76, 1.76, .28, .70, .26, lambda s: smooth((-1.00 - s) / .12) + smooth((s - 1.38) / .22), .80)
crown = Round(solid, .40, -.08, .90, .25, 1.00, .30, lambda s: s * 0 + 1, 1.05)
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
def flares(which):
    c, cy, a, b, _ = ARCHES[which]
    rows = []
    for q in (.05, .12, .18, .24, .30, .37, .45):
        r = even(arch(which, 0, 90, .30)[1:-1], 44)
        rows.append(np.stack([c + (r[:, 0] - c) * (1 + q), np.where(r[:, 1] > cy, cy + (r[:, 1] - cy) * (1 + q), r[:, 1])], 1))
    return P(*rows)
def metal(which, u0, u1, v0, v1, d=.031):
    """Even lattice with rows along the arch and the crease: reflections run
    straight only where the triangles follow what bends."""
    c, cy, a, b, _ = ARCHES[which]
    rows = []
    for q in (.07, .15):
        r = even(arch(which, 0, 90, .30)[1:-1], 46)
        rows.append(np.stack([c + (r[:, 0] - c) * (1 + q), np.where(r[:, 1] > cy, cy + (r[:, 1] - cy) * (1 + q), r[:, 1])], 1))
    z = np.arange(u0, u1, d)
    rows += [np.stack([z + d / 2 * (k % 2), line_y(z) + (k - 2) * .020], 1) for k in range(5)]
    rows = P(*rows)
    fill = hexes(u0, u1, v0, v1, d)
    return P(rows, fill[cKDTree(rows).query(fill)[0] > d * .72])
fl = lambda pts: flank(*np.array(pts, float).T)
ab = lambda pts: above(*np.array(pts, float).T)
ah = lambda pts: ahead(*np.array(pts, float).T)
be = lambda pts: behind(*np.array(pts, float).T)
on = wall.back
hull = lambda g: max(getattr(g, 'geoms', [g]), key=lambda k: k.area)
flip = lambda uv: (np.asarray(uv) * [-1, 1])[::-1]


# --- doors -----------------------------------------------------------------
SILL = .290
hinge = spline(P([(float(Z(369)), SILL)], S((369, 540), (367.5, 500), (367, 460), (367, 430), (368, 411), (371, 401), (377, 394))), 18)
frame_front = spline(S((377, 394), (390, 382), (410, 367), (440, 348.5), (480, 326), (520, 307.5), (560, 296), (600, 290.8), (640, 288.7), (680, 288.2), (699, 288.2)), 30)
B = lambda y: np.interp(y, H([563, 480, 395, 340, 288.2]), Z([679, 679.5, 681, 690, 699]))
post_y = np.r_[Y(H(290), H(390), 6), Y(H(400), SILL, 9)]
post = np.stack([B(post_y), post_y], 1)
frame_rear = spline(S((699, 288.2), (740, 288.6), (790, 291.2), (830, 297), (865, 307.5), (895, 322), (920, 340), (940, 359), (952, 377), (953, 392)), 26)
shut = spline(P(S((953, 392), (944, 408), (931, 432), (916, 456), (898, 477), (878, 494), (866, 509), (861, 525), (858.5, 542)), [(float(Z(858)), SILL)]), 26)
front_door = Polygon(P(hinge, frame_front[1:], post))
rear_door = Polygon(P(post[::-1], frame_rear, shut[1:]))
belt = lambda z: .962 + .0138 * (np.asarray(z) + .73)     # foot of the glass
zb = lambda p: (float(Z(p, 390)), float(belt(Z(p, 390))))
low = lambda p, d: (zb(p)[0], zb(p)[1] + d)
front_hole = Polygon(P([low(401, -.004)], S((402, 385), (414, 375), (440, 357.5), (480, 335), (520, 316.5), (560, 305), (600, 299.8), (640, 297.7), (680, 297.2), (688, 297.2)), [(B(y) + .008, y) for y in Y(H(299), H(386), 6)], [low(683, -.004)]))
rear_hole = Polygon(P([low(679, -.004)], [(B(y) - .008, y) for y in Y(H(386), H(299), 6)], S((706, 297.3), (740, 297.6), (790, 300.2), (830, 306), (862, 316), (890, 330), (911, 346), (929, 363.5), (939, 378)), [low(941, -.002)]))
front_glass = rounded(P([low(427, .012)], spline(S((427, 370), (440, 361.8), (480, 339), (520, 320.5), (560, 309), (600, 303.8), (640, 301.7), (679, 301.2)), 20), [low(665, .012)]), .010)
rear_glass = rounded(P([low(697, .012)], spline(S((709, 301.4), (740, 301.7), (790, 304.3), (830, 310.2), (851, 316.3)), 16), [low(851, .012)]), .010)
quarter_light = rounded(P([low(860, .012)], spline(S((860, 319.6), (886, 333.5), (906, 349), (922, 365), (930, 378)), 12), [low(932, .012)]), .008)
shoulders = np.array([(z, float(line_y(z)) + d) for z in np.arange(-.86, 1.24, .085) for d in (-.10, -.045, -.018, 0, .018, .045, .085)])
for door, hole, w in ((front_door, front_hole, 0), (rear_door, rear_hole, 1)):
    panel(PAINT, flank, shrink(door).difference(hole), .150, mirror=True, extra=P(shoulders, flares(w)), thin=True, clear=.030)
# Blacked-out frames, set a little deeper, and the panes in them.
for door, hole, panes in ((front_door, front_hole, [front_glass]), (rear_door, rear_hole, [rear_glass, quarter_light])):
    fill = hole.buffer(.003, join_style='mitre').intersection(shrink(door))
    for g in panes:
        fill = fill.difference(g.buffer(-.006))
        panel('Glass', flank, tidy(g.buffer(-.003)), .17, h=-.0075, depth=0, mirror=True)
        band('fit-rubber', flank, g, [(.005, -.0020), (-.002, .0002), (-.008, -.012)], True, .05)
    panel('fit-plastic', flank, fill, .14, h=-.0022, depth=0, mirror=True)
def strip(z0, z1):
    z = Y(z0, z1, 9)
    return np.stack([z, belt(z) - .006], 1)
for z0, z1 in ((zb(403)[0], zb(679.5)[0]), (zb(683)[0], zb(939)[0])):
    run('fit-plastic', flank, strip(z0, z1), [(-.0105, .0002), (-.0060, .0062), (.0060, .0062), (.0105, .0002)], True)
# Rubbing strips: body colour with a dark inlay along the upper edge.
for p0, p1 in ((304, 364.5), (370.5, 677), (682, 864)):
    z = Y(float(Z(p0)), float(Z(p1)), 9)
    run(PAINT, flank, np.stack([z, .5085 + .004 * z], 1), [(-.0230, .0002), (-.0205, .0080), (-.008, .0112), (.0120, .0108), (.0205, .0080), (.0230, .0002)], True)
    run('fit-plastic', flank, np.stack([z, .5210 + .004 * z], 1), [(-.0050, .0100), (-.0045, .0112), (.0045, .0105), (.0050, .0090)], True)

# --- lamps and grille: outlines first, the metal is cut round them ---------
def loop(uv, n=56):
    p = np.concatenate([uv, uv[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return Polygon(CubicSpline(s, p, bc_type='periodic')(Y(0, s[-1], n + 1))[:-1])
lamp = loop(on(np.concatenate([ah([(.290, .646), (.298, .690), (.318, .734), (.352, .7480), (.440, .7460), (.520, .7375), (.600, .7230)]),
    fl(S((54, 464.5), (67, 462.5), (77, 465.5), (79, 471.5), (71, 476.5), (56, 478.5))), ah([(.660, .6335), (.580, .6320), (.480, .6320), (.390, .6320), (.318, .6330)])])))
tail = loop(on(np.concatenate([be([(.484, .745), (.487, .800), (.498, .868), (.522, .9035), (.600, .9100), (.680, .9075)]),
    fl(S((1167, 410.5), (1156, 415), (1149.5, 429), (1150, 446), (1159, 456))), be([(.780, .7130), (.700, .7140), (.600, .7170), (.515, .7230)])])))
KIDNEY = rounded([(.0120, .6330), (.196, .6330), (.230, .6560), (.2440, .7100), (.2400, .7600), (.0120, .7780)], .032)
kidneys = [KIDNEY, Polygon(flip(np.array(KIDNEY.exterior.coords)[:-1]))]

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
JOIN = .6265                     # height of the gap between bonnet and bumper
sz = Y(-.935, -2.120, 22)
seam = ab(np.stack([seam_x(sz), sz], 1))
rear_z = lambda x: -1.125 + .20 * x * x + .42 * x ** 4
bx = Y(-1, 1, 25)
rear_line = np.stack([bx * .702, rear_z(bx * .702)], 1)
inside = lamp.representative_point().coords[0]
edge = bonnet_skin.back(np.concatenate([seam[1:], wall(*np.array([inside]).T), ah(np.stack([Y(.38, .02, 12), JOIN + 0 * Y(0, 1, 12)], 1))]))
bonnet = Polygon(P(rear_line, edge, flip(edge))).buffer(0)
to_lid = lambda poly, skin, chart: Polygon(chart.back(skin(*ring(tidy(poly).exterior, .02).T)))
from_wall = lambda poly, s=1: hull(make_valid(Polygon(bonnet_skin.back(wall(*ring(tidy(poly).exterior, .015).T)) * [s, 1])))
mouth = unary_union([to_lid(k.buffer(.0015), ahead, bonnet_skin) for k in kidneys])
hood = hull(bonnet.difference(unary_union([from_wall(lamp), from_wall(lamp, -1)]).buffer(.0035)).buffer(0))
creases = np.array([(s * (crease_x(z) + d), z) for z in np.arange(-2.12, -1.02, .080) for d in (-.05, -.020, 0, .020, .05) for s in (-1, 1)])
nose_line = crest(bonnet_skin, Y(-.44, .44, 15), -1.90, -2.34)
folds = P(near(nose_line, -.075, -.035, 0, .035))
panel(PAINT, bonnet_skin, hull(shrink(hood).difference(mouth)), .105, extra=P(creases, folds), clear=.024, depth=.014, roll=.0025)

# --- front wings -----------------------------------------------------------
foot, step = S((363, 400)), S((371, 397))
wing_top = np.concatenate([fl(foot), seam])
joint = S((62, 473), (66, 480.5), (74, 485.5), (92, 487.3), (116, 487.5), (139, 487))
a0 = arch(0, 0, 50)
front_cut = a0[a0[:, 0] > joint[-1, 0]]
wing = Polygon(P(on(fl(hinge)), on(fl(step)), on(wing_top), [inside], on(fl(joint)), front_cut[:-1], [(ARCHES[0][0] + ARCHES[0][2], SILL)])).buffer(0)
wing = hull(hull(wing).difference(lamp.buffer(.0035)))
panel(PAINT, wall, shrink(wing), .100, mirror=True, extra=metal(0, -2.20, -.84, .30, .99), clear=.026)

# --- cabin shell -----------------------------------------------------------
ws = lambda x: -1.035 + .16 * x * x + .42 * x ** 4
right = P([(x, ws(x)) for x in Y(0, .645, 9)], [(.690, -.872), (.693, -.815), (.664, -.690), (.622, -.545), (.586, -.420), (.563, -.348)], [(x, -.325 + .03 * x * x) for x in Y(.52, 0, 6)])
windscreen = rounded(P(right, flip(right)[1:-1]), .028)
bl = lambda x: 1.785 - .20 * x * x - .60 * x ** 4
right = P([(x, 1.190 - .03 * x * x) for x in Y(0, .470, 6)], spline([(.505, 1.196), (.540, 1.232), (.570, 1.315), (.594, 1.425), (.608, 1.530), (.607, 1.600), (.590, 1.645)], 12), [(x, bl(x)) for x in Y(.560, 0, 9)])
backlight = rounded(P(right, flip(right)[1:-1]), .034)
on_crown = lambda poly: crown.back(above(*ring(tidy(poly).exterior, .035).T))
q0, q1 = -.08 - np.pi / 2 * .25 - .36, .90 + np.pi / 2 * .25 + .36
HIGH = 1.390
deck_corner = np.array([[.655, 1.670]])
C0, C1 = on(fl(shut[:1]))[0], on(ab(deck_corner))[0]
C_line = wall(*(C0[None] + (C1 - C0)[None] * Y(0, 1, 10)[:, None]).T)
half = lambda poly: Polygon(on_crown(poly)).buffer(0)
glass_mid = lambda z0, z1: crown.back(ab([(.50, z0), (.02, z1)]))
door_top = P(frame_front, frame_rear[1:])
under_shell = P([(q0, 1.15)], glass_mid(-.68, -.80)[::-1], crown.back(fl(foot)), crown.back(fl(step)), crown.back(fl(door_top)), crown.back(C_line[1:]), glass_mid(1.46, 1.58), [(q1, 1.20)])
shell = Polygon(P(under_shell, [(q1, HIGH), (q0, HIGH)])).buffer(0)
for pane in (windscreen, backlight):
    shell = shell.difference(half(pane.intersection(box(-.0005, -2, 2, 3))).buffer(.0005))
for g in getattr(shell, 'geoms', [shell]):
    if g.area > 1e-3:
        g = g.intersection(box(q0, 0, q1, HIGH))
        grid_pts = np.array([(s, v) for s in np.arange(q0, q1, .075) for v in np.arange(.98, HIGH, .055)])
        panel(PAINT, crown, g, .085, mirror=True, depth=0, extra=grid_pts)
rim = crown(Y(q0, q1, 60), [HIGH - .005] * 60)[:, [0, 2]]
cap = Polygon(P(rim, rim[::-1] * [-1, 1])).buffer(0).difference(unary_union([windscreen, backlight]))
panel(PAINT, above, cap, .150, depth=0, extra=P(*[np.array(cap.buffer(-d).exterior.segmentize(.09).coords)[:-1] for d in (.030, .075)]), clear=.045)
# Rubber in the seam between roof and sides.
dz = Y(-.270, 1.120, 20)
run('fit-rubber', above, np.stack([.500 + .012 * np.sin(np.pi * (dz + .27) / 1.39), dz], 1), [(-.0052, -.0006), (0, .0024), (.0052, -.0006)], True)

# --- rear wings and boot ---------------------------------------------------
tz = Y(1.670, 2.215, 30)
boot_top = ab(np.stack([np.interp(tz, [1.67, 1.85, 2.05, 2.25], [.655, .666, .662, .640]), tz], 1))
LID = .632
boot_low = be([(.634, 1.020), (.616, .975), (.592, .920), (.562, .850), (.540, .790), (.520, .735), (.490, .695), (.448, .664), (.395, .644), (.330, LID)])
boot_edge = np.concatenate([boot_top, boot_low])
seam_r = S((1026, 486), (1050, 485.5), (1085, 484.5), (1120, 483), (1143, 481), (1154, 474), (1159, 464), (1161, 452))
a1 = arch(1, 0, 50)
rear_cut = a1[a1[:, 0] < seam_r[0, 0]]
heart = tail.representative_point().coords[0]
lid_side = on(boot_edge[:-6])
quarter = Polygon(P(on(fl(shut[::-1])), on(C_line[1:]), lid_side[1:], [heart], on(fl(seam_r))[::-1], rear_cut[::-1][:-1], [(ARCHES[1][0] - ARCHES[1][2], SILL)])).buffer(0)
quarter = hull(quarter)
# The pillar carries on under the shell, so leave no gap there.
over = Polygon(P(on(C_line) + [0, .004], (on(C_line) - [0, .010])[::-1])).buffer(0)
qp = unary_union([shrink(quarter), over.intersection(box(C0[0] + .004, 0, C1[0] - .004, 3))]).buffer(0)
qp = hull(hull(qp).difference(tail.buffer(.0030)))
panel(PAINT, wall, qp, .100, mirror=True, extra=metal(1, .98, 2.52, .30, 1.20), clear=.026)
fx = bx * .600
front_line = np.stack([fx, bl(fx) + .004], 1)
e = deck_skin.back(boot_edge)
boot = hull(Polygon(P(front_line, [(.640, 1.650)], e, flip(e), [(-.640, 1.650)])).buffer(0))
tail_on = lambda s: hull(make_valid(Polygon(deck_skin.back(wall(*ring(tidy(tail).exterior, .015).T)) * [s, 1])))
RW, R0, R1 = .345, .688, .858            # the hollow for the plate
recess = rounded([(-RW, R0), (RW, R0), (RW, R1), (-RW, R1)], .020)
recess_lid = to_lid(recess, behind, deck_skin)
lidp = hull(hull(shrink(boot)).difference(unary_union([tail_on(1), tail_on(-1)]).buffer(.0030)))
lidp = hull(lidp.difference(recess_lid))
lip_line = crest(deck_skin, Y(-.52, .52, 21), 2.05, 2.34)
ribbon = P(near(lip_line, -.120, -.090, -.060, -.036, -.014, .008, .032))
panel(PAINT, deck_skin, lidp, .105, extra=ribbon, clear=.024, depth=.014, roll=.0025)
def sunk(x, y):
    p = behind.f(x, y)
    t = np.minimum(smooth((RW - np.abs(x)) / .030), smooth((R1 - y) / .024)) * smooth((y - R0) / .030)
    p[:, 2] -= .020 * t
    return p
hollow = Skin(sunk, [0, 0, 1])
rows = []
for y in np.r_[Y(R0 - .0015, R0 + .030, 5), .74, .79, Y(R1 - .024, R1 + .0015, 5)]:
    w = RW + .0015
    x = np.r_[-w, -w + Y(.008, .030, 4), Y(-.20, .20, 4), w - Y(.030, .008, 4), w]
    rows.append(hollow.at(np.stack([x, y + 0 * x], 1), -.0004))
grid(PAINT, rows, hint=[0, 0, 1])
# The grip over the plate, with the two lights under it.
bar = np.stack([Y(-.352, .352, 21), .8700 + 0 * Y(0, 1, 21)], 1)
run(PAINT, behind, bar, [(-.0190, -.004), (-.0180, .0090), (-.010, .0125), (.006, .0110), (.0140, .0040), (.0160, -.001)])
for s in (-1, 1):
    rbox('fit-white', behind.at(np.array([[s * .110, .8490]]), -.002)[0], [.050, .005, .014], .002, seg=1)

# --- bumpers ---------------------------------------------------------------
arch_f = arch(0, 0, 50, .176)
arch_f = arch_f[arch_f[:, 0] <= joint[-1, 0]][::-1]
side_f = nose.of(on(fl(arch_f)))
q = Y(side_f[-1, 0], 0, 24)
under_f = np.stack([q, np.interp(q, [0, .55, .95, side_f[-1, 0]], [.190, .190, .182, .176])], 1)
top_f = nose.of(np.concatenate([on(ah(np.stack([Y(.02, .38, 10), JOIN + 0 * Y(0, 1, 10)], 1))), [inside], on(fl(joint))]))
right = P(top_f, side_f[1:], under_f[1:-1])
front_bumper = Polygon(P(right, [(0, .190)], flip(right))).buffer(0)
def on_nose(poly):
    pts = ring(tidy(poly).exterior, .015)
    return Polygon(nose.of(on(ah(np.abs(pts)))) * np.stack([np.where(pts[:, 0] < 0, -1, 1), pts[:, 0] * 0 + 1], 1))
slot = rounded([(-.440, .442), (.440, .442), (.408, .340), (.338, .238), (-.338, .238), (-.408, .340)], .022)
vent = lambda s: rounded(np.array([(.500, .416), (.600, .416), (.664, .404), (.692, .362), (.678, .316), (.640, .296), (.462, .288)]) * [s, 1], .016)
lamps_f = unary_union([Polygon(nose.of(np.array(lamp.exterior.coords), s)).buffer(.0035) for s in (1, -1)])
cuts = unary_union([lamps_f, on_nose(slot), on_nose(vent(1)), on_nose(vent(-1))])
flare_f = nose.of(flares(0)[flares(0)[:, 0] < joint[-1, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.40, 1.41, .043) for v in (.200, .216, .255, .30, .34, .38, .42, .455, .49, .52, .55, .570, .583, .594, .605, .616)])
panel(PAINT, nose, hull(shrink(front_bumper).difference(cuts)), .090, extra=P(lattice, flare_f, flare_f * [-1, 1]), clear=.016, depth=.016, roll=.003, thin=True)

arch_r = arch(1, 0, 50, .255)
arch_r = arch_r[arch_r[:, 0] >= seam_r[0, 0]]
side_r = stern.of(on(fl(arch_r)))
# The lower edge rises over both pairs of tail pipes.
under_r = np.array([(side_r[-1, 0], .255), (1.10, .258), (.90, .262), (.70, .264), (.560, .264), (.530, .270), (.505, .306), (.480, .314), (.38, .314), (.290, .314), (.265, .306), (.240, .270), (.210, .264), (.10, .264), (0, .264)])
top_r = stern.of(np.concatenate([on(be([(.02, LID)])), on(boot_low[::-1][:6]), [heart], on(fl(seam_r[::-1]))]))
right = P(top_r, side_r[1:], under_r[1:-1])
rear_bumper = Polygon(P(right, [(0, .264)], flip(right))).buffer(0)
lamps_r = unary_union([Polygon(stern.of(np.array(tail.exterior.coords), s)).buffer(.0030) for s in (1, -1)])
flare_r = stern.of(flares(1)[flares(1)[:, 0] > seam_r[0, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.40, 1.41, .043) for v in (.282, .298, .33, .37, .41, .45, .49, .53, .56, .578, .590, .601, .612, .623)])
panel(PAINT, stern, hull(shrink(rear_bumper).difference(lamps_r)), .090, extra=P(lattice, flare_r, flare_r * [-1, 1]), clear=.016, depth=.016, roll=.003, thin=True)
# Rubbing strips round the corners of both bumpers.
guard = [(-.0210, .0002), (-.0190, .0085), (-.006, .0112), (.0110, .0108), (.0190, .0080), (.0210, .0002)]
for end, p0, inner, short in ((nose, 128, .300, .030), (stern, 1036, .300, .034)):  # short of the arch lip
    outer = abs(float(end.of(on(fl(S((p0, 505)))))[0, 0])) - short
    q = Y(inner, outer, 26)
    for s in (1, -1):
        run('fit-bumper', end, np.stack([q * s, .5120 + 0 * q], 1), guard)

# --- dark strips under every shut line -------------------------------------
def under(skin, points, w=.011, depth=.0115, mirror=True):
    run('fit-void', skin, points, [(-w, -depth), (w, -depth)], mirror, False)
# The corner between wing, pillar and windscreen.
panel(PAINT, above, Polygon([(.688, -.960), (.716, -.938), (.736, -.915), (.770, -.885), (.770, -.800), (.700, -.800), (.688, -.870)]), .03, h=-.0040, mirror=True, depth=0)
run(PAINT, wall, on(C_line), [(-.022, -.0022), (.022, -.0022)], True, False)
under(flank, hinge[::2])
under(flank, frame_front[1:]); under(flank, frame_rear)
under(flank, post); under(flank, shut)
under(wall, on(wing_top)[1:]); under(wall, on(boot_edge)[1:])
under(wall, on(fl(joint))); under(wall, on(fl(seam_r)))
under(flank, np.stack([Y(-.89, .90, 12), SILL + 0 * Y(0, 1, 12)], 1))
under(above, rear_line[1:-1] + [0, -.001], .012, .014, False)
under(above, front_line, .010, .012, False)
under(ahead, np.stack([Y(-.36, .36, 19), JOIN + 0 * Y(0, 1, 19)], 1), .009, .0115, False)
under(behind, np.stack([Y(-.34, .34, 9), LID + 0 * Y(0, 1, 9)], 1), .009, .0115, False)

# --- cowl and big panes ----------------------------------------------------
cx = Y(-1, 1, 25) * .702
rows = []
for t in Y(0, 1, 5):
    z = rear_z(cx) * (1 - t) + np.minimum(ws(cx) + .012, -.860) * t
    p = above(cx, z)
    p[:, 1] -= .0085 * (1 - .75 * t)
    rows.append(p)
grid('fit-plastic', rows, hint=[0, 1, 0])
for pane in (windscreen, backlight):
    panel('Glass', above, tidy(pane.buffer(-.006)), .16, h=-.0035, depth=0)
    band('fit-rubber', above, pane, [(.009, -.006), (.0075, .0018), (-.003, .0028), (-.0115, -.007)], step=.045)

# --- lower openings --------------------------------------------------------
from shapely.geometry import LineString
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
def bars(look, skin, shape, lines, profile, mirror=False):
    """Ribs along given lines, clipped to an outline."""
    for l in lines:
        piece = LineString(l).intersection(shape)
        for g in getattr(piece, 'geoms', [piece]):
            if g.length > .008:
                run(look, skin, np.array(g.segmentize(.07).coords), profile, mirror, caps=False)
def mesh_of(skin, shape, pitch, w, h):
    """A mesh of crossing wires, clipped to an outline."""
    x0, y0, x1, y1 = shape.bounds
    d = (y1 - y0) * .62
    lines = [((a, y0), (b, y1)) for k in np.arange(x0 - d, x1 + d, pitch) for a, b in ((k, k + d), (k + d, k))]
    bars('fit-bumper', skin, shape, lines, [(-w, h - .008), (0, h), (w, h - .008)])
panel('fit-void', ahead, slot.buffer(.012), .10, h=-.050, depth=0)
band('fit-plastic', ahead, slot, [(.0060, -.052), (.0030, -.004), (-.0030, -.0035), (-.0036, -.052)], step=.03)
mesh_of(ahead, slot.buffer(-.002), .034, .0030, -.022)
bars('fit-bumper', ahead, slot, [((-1, .314), (1, .314))], [(-.0100, -.034), (-.0085, -.008), (.0085, -.008), (.0100, -.034)])
for s in (1, -1):
    v = vent(s)
    panel('fit-void', nose, on_nose(v.buffer(.006)), .08, h=-.034, depth=0)
    # A round fog lamp fills the outer end.
    o = nose.of(on(ah([(.615, .3560)])), s)[0]
    ell = lambda k: Polygon(np.stack([o[0] + .0560 * k * np.cos(Y(0, 2 * np.pi, 33)[:-1]), o[1] + .0450 * k * np.sin(Y(0, 2 * np.pi, 33)[:-1])], 1))
    band('fit-plastic', nose, ell(1.), [(.0060, -.032), (.0040, -.010), (0, -.0060), (-.0040, -.0100)], step=.02)
    dish('fit-chrome', nose, ell(.97), .02, -.0125, False, -.4)
    dish('fit-fog', nose, ell(.80), .02, -.0105, False, .6)
    bars('fit-bumper', ahead, v.buffer(-.002), [((s * .40, y), (s * .560, y + .002)) for y in (.330, .372)], [(-.0045, -.030), (-.0035, -.014), (.0035, -.014), (.0045, -.030)])

# --- grille: two kidneys with upright slats --------------------------------
def disc(skin, c, r, h, look, depth=.008, roll=.003, n=26, ry=None):
    a = Y(0, 2 * np.pi, n + 1)[:-1]
    panel(look, skin, Polygon(np.stack([c[0] + r * np.cos(a), c[1] + (ry or r) * np.sin(a)], 1)), .05, h=h, depth=depth, roll=roll)
class Proud(Ray):
    """The nose, drawn forward towards the top of the grille."""
    def __init__(self, base): self.__dict__.update(base.__dict__)
    def at(self, uv, h=0.):
        return ahead.at(uv, h + .024 * smooth((np.asarray(uv)[:, 1:2] - .640) / .125))
upright = Proud(ahead)
for k in kidneys:
    panel('fit-void', upright, k.buffer(-.004), .10, h=-.034, depth=0)
    band('fit-chrome', upright, k, [(.0010, -.034), (.0010, .0050), (-.0035, .0105), (-.0110, .0100), (-.0160, .0030), (-.0168, -.028)], step=.018)
    x0, _, x1, _ = k.bounds
    bars('fit-plastic', upright, k.buffer(-.007), [((x, .60), (x, .80)) for x in Y(x0 + .029, x1 - .029, 10)], [(-.0040, -.030), (-.0030, -.0040), (0, -.0010), (.0030, -.0040), (.0040, -.030)])
# A plain roundel stands where the maker's sign would be.
at = bonnet_skin.back(ahead(np.array([0.]), np.array([.7760])))[0]
for skin_, c, r in ((bonnet_skin, (0, at[1] + .045), .0380), (behind, (0, .9350), .0340)):
    for k, h, look in ((1, .0040, 'fit-chrome'), (.90, .0052, 'fit-plastic'), (.58, .0062, 'fit-chrome'), (.50, .0070, 'fit-silver')):
        disc(skin_, c, r * k, h, look, .003, .001)

# --- head lamps ------------------------------------------------------------
panel('fit-bezel', wall, tidy(lamp.buffer(-.0010)), .035, h=.0006, depth=.016, roll=.003, mirror=True)
band('fit-rubber', wall, lamp, [(.0030, -.010), (.0014, .0002), (-.0010, -.004)], True, .035)
def spot(skin, c3, rx, ry, turn_=0., n=30):
    c = on(c3)[0]
    a = Y(0, 2 * np.pi, n + 1)[:-1]
    x, y = rx * np.cos(a), ry * np.sin(a)
    return Polygon(np.stack([c[0] + x * np.cos(turn_) - y * np.sin(turn_), c[1] + x * np.sin(turn_) + y * np.cos(turn_)], 1))
keep = lamp.buffer(-.007)
taken = []
for c, r in (((.396, .6900), .0565), ((.540, .6860), .0560)):
    eye = lambda q: spot(wall, ah([c]), r * q, r * q).intersection(keep)
    dish('fit-chrome', wall, eye(1.), .022, .0016, k=-.5)
    band('fit-white', wall, eye(.94), [(.0036, .0018), (0, .0064), (-.0050, .0024)], True, .016)      # the ring of light
    dish('fit-alloy', wall, eye(.84), .022, .0022, k=-.9)
    band('fit-housed', wall, eye(.66), [(.0035, .0026), (0, .0044), (-.0040, .0030)], True, .02)
    dish('fit-headlamp', wall, eye(.60), .018, .0036, k=.7)
    taken.append(eye(1.).buffer(.004))
# The outer corner is bright and ribbed, with a round amber lamp in it.
amber = spot(wall, ah([(.655, .6800)]), .0350, .0350).intersection(keep)
edge_ = float(on(ah([(.652, .68)]))[0, 0])
far_ = edge_ + .6 * np.sign(edge_ - float(on(ah([(.560, .68)]))[0, 0]))
corner = hull(keep.intersection(box(min(edge_, far_), .5, max(edge_, far_), .9)).difference(unary_union(taken + [amber.buffer(.003)])))
dish('fit-chrome', wall, corner, .03, .0012, k=-.2)
bars('fit-silver', wall, corner.buffer(-.002), [((corner.bounds[0], y), (corner.bounds[2], y)) for y in np.arange(.640, .735, .0085)], [(-.0032, .0012), (0, .0034), (.0032, .0012)], True)
band('fit-chrome', wall, amber, [(.0030, .0010), (0, .0050), (-.0030, .0026)], True, .016)
dish('fit-amber', wall, amber.buffer(-.002), .016, .0030, k=.6)

# --- tail lamps ------------------------------------------------------------
panel('fit-plastic', wall, tail.buffer(-.001), .05, h=-.002, depth=.014, roll=.0025, mirror=True)
body = tail.buffer(-.0040)
ts0, _, ts1, _ = body.bounds
v_at = lambda y: on(be([(.62, y)]))[0, 1]
u_at = lambda x: on(be([(x, .76)]))[0, 0]
up, lo = v_at(.855), v_at(.772)
dish('fit-white', wall, hull(body.intersection(box(ts0, up + .0015, ts1, 3))), .030, .0026, k=.25, forward=1)
dish('fit-amber', wall, hull(body.buffer(-.010).intersection(box(min(u_at(.80), u_at(.60)), up + .010, max(u_at(.80), u_at(.60)), 3))), .030, .0036, k=.25, forward=1)
under_ = body.intersection(box(ts0, 0, ts1, up - .0015))
back_ = rounded([(u, v) for u, v in ((u_at(.500), v_at(.728)), (u_at(.615), v_at(.728)), (u_at(.615), lo), (u_at(.500), lo))], .008).intersection(body)
dish('fit-red', wall, hull(under_.difference(back_.buffer(.0020))), .030, .0026, k=.20, forward=1)
dish('fit-white', wall, hull(back_), .030, .0030, k=.25, forward=1)
# Glowing bars across the red field.
for y in (.786, .806, .826):
    x = Y(.508, .790, 12)
    run('fit-red', wall, on(be(np.stack([x, y + 0 * x], 1))), [(-.0055, .0026), (-.0035, .0058), (.0035, .0058), (.0055, .0026)], True)

# --- sill, wheel wells, floor ----------------------------------------------
sill = Polygon([(ARCHES[0][0] + ARCHES[0][2], .178), (ARCHES[1][0] - ARCHES[1][2], .184), (ARCHES[1][0] - ARCHES[1][2], SILL - .0025), (ARCHES[0][0] + ARCHES[0][2], SILL - .0025)])
panel(PAINT, flank, sill, .12, mirror=True, depth=.03, roll=.004, extra=np.array([(z, y) for z in np.arange(-1.10, .92, .12) for y in (.205, .238, .268)]), fold=PAINT)
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    foot_ = (.176, .184)[w]
    q = arch(w, .0, 28, foot_)
    outer, lipq = flank.at(q, -.004), flank.at(arch(w, .010, 28, foot_), -.024)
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
slab('fit-void', -.46, .46, -2.22, 1.64, .200)
slab('fit-void', -.46, .46, 1.64, 2.30, .320)
grid('fit-void', [[(-.46, .200, 1.64), (.46, .200, 1.64)], [(-.46, .320, 1.64), (.46, .320, 1.64)]], hint=[0, 0, 1])
slab('fit-void', .46, .820, ARCHES[0][0] + .378, ARCHES[1][0] - .376, .194, True)
slab('fit-void', .46, .600, -2.14, ARCHES[0][0] - .360, .200, True)
slab('fit-void', .46, .700, ARCHES[1][0] + .358, 2.16, .320, True)
# Two pairs of round tail pipes.
for x in (.332, .436):
    lathe('fit-chrome', [x, .2830, 2.160], [0, 0, 1], [(.0330, .050), (.0345, .136), (.0365, .140), (.0385, .137), (.0385, 0)], 22)
    lathe('fit-chrome', [-x, .2830, 2.160], [0, 0, 1], [(.0330, .050), (.0345, .136), (.0365, .140), (.0385, .137), (.0385, 0)], 22)
    for s in (1, -1):
        lathe('fit-void', [s * x, .2830, 2.160], [0, 0, 1], [(0, .052), (.0340, .051)], 22)
for s in (1, -1):
    rbox('fit-steel', [s * .384, .292, 2.03], [.30, .15, .36], .05, seg=2)

# --- trim ------------------------------------------------------------------
def oval(cz, cy, a, b, e=2.4, n=28):
    t = Y(0, 2 * np.pi, n + 1)[:-1]
    s = lambda k: np.sign(k) * np.abs(k) ** (2 / e)
    return Polygon(np.stack([cz + a * s(np.cos(t)), cy + b * s(np.sin(t))], 1))
# Handles are painted bars over a shallow hollow.
for p, q in ((636, 426), (890, 423)):
    cz, cy = float(Z(p)), float(H(q))
    panel('fit-void', flank, oval(cz - .008, cy - .004, .066, .023), .05, h=.0008, depth=0, mirror=True)
    x = Y(-.098, .098, 9)
    grip = np.stack([cz + x, cy + .003 + x * .015], 1)
    lift = .022 * (1 - np.abs(x / .098) ** 4)
    rows = [flank.at(grip + [0, d], (lift * k + b_)[:, None]) for d, k, b_ in ((-.0150, .75, .001), (-.0125, 1., .006), (.0120, 1., .007), (.0150, .75, .001))]
    grid(PAINT, rows, True, hint=[1, 0, 0])
panel('fit-amber', flank, oval(float(Z(334)), float(H(489)), .0300, .0125, 3., 18), .02, h=.0050, depth=.006, roll=.0025, mirror=True, dome=.35)
# Fuel flap on the right.
flap = rounded([(1.470, .800), (1.640, .800), (1.640, .940), (1.470, .940)], .030)
band('fit-void', flank, flap, [(.0016, .0006), (-.0016, .0006)], step=.04)
lathe('fit-steel', behind.at(np.array([[.400, .790]]), -.006)[0], [0, 0, 1], [(0, .008), (.011, .007), (.013, .0)], 12)
for s in (1, -1):
    for x in (.40, .64):
        q = np.array([[x, .5120]])
        lathe('fit-plastic', ahead.at(q, .0095)[0] * [s, 1, 1], ahead.normal(q)[0] * [s, 1, 1], [(0, .0030), (.0095, .0026), (.0105, 0)], 12)
    panel(PAINT, ahead, rounded(np.array([(.430, .5560), (.500, .5560), (.500, .5760), (.430, .5760)]) * [s, 1], .0095), .03, h=.0030, depth=.006, roll=.002)

# Door mirrors.
sail = Polygon(P([low(403, .004)], S((404, 384), (414, 376), (425, 368.5)), [low(425, .004)]))
panel('fit-plastic', flank, sail, .06, h=.004, depth=.006, roll=.002, mirror=True, thin=True)
base = flank.at(S((418, 386)), 0)[0]
for d in (-.016, .020):
    tube('fit-plastic', [base + [-.012, -.004, .004 + d], base + [.040, .004, .002 + d * .9], base + [.090, .022, .006 + d * .6]], [.016, .0130, .0130], 10, True)
turn = rot('y', -.15)
centre = np.array([base[0] + .150, float(H(371)), base[2] + .020])
def pod(q):
    # Rounded to the wind, lower at the outer end.
    k = np.clip((-q[..., 2] + .010) / .066, 0, 1)
    s = 1 - .42 * k ** 2
    drop = -.14 * np.clip(q[..., 0] / .1, 0, 1) * np.sign(q[..., 1])
    return np.stack([q[..., 0] * s, (q[..., 1] * s) * (1 + drop), q[..., 2]], -1)
rbox(PAINT, centre, [.205, .126, .104], .046, turn, True, 4, pod)
rbox('fit-mirror', centre + turn @ [0, 0, .0510], [.164, .088, .006], .0028, turn, True, 1)

def wiper(pivot, tip, a, b):
    p0, p1 = above.at(np.array([pivot]), .010)[0], above.at(np.array([tip]), .018)[0]
    n = above.normal(np.array([pivot]))[0]
    tube('fit-plastic', [p0, p0 * .7 + p1 * .3 + n * .012, p1], [.0080, .0060, .0040], 6)
    l = np.array(a, float) + (np.array(b, float) - a) * Y(0, 1, 9)[:, None]
    run('fit-plastic', above, l, [(-.0050, -.002), (-.0030, .0130), (.0030, .0130), (.0050, -.002)])
wiper((-.470, -.995), (-.140, -.965), (-.470, -.915), (.110, -.975))
wiper((.070, -1.068), (.370, -.950), (.110, -.985), (.600, -.850))
for x in (-.235, .235):
    rbox('fit-plastic', above.at(np.array([[x, -1.220]]), .003)[0], [.016, .007, .018], .0025, seg=1)
p = above.at(np.array([[0., 1.080]]), 0)[0]
tube('fit-plastic', [p + [0, -.004, -.02], p + [0, .012, -.01], p + [0, .100, .085]], [.012, .0075, .0030], 8)
strip_ = np.stack([Y(-.130, .130, 7), 1.700 + 0 * Y(0, 1, 7)], 1)
run('fit-red', above, strip_, [(-.0150, -.0030), (-.0140, .0006), (.0140, .0006), (.0150, -.0030)])

LOOKS['fit-bezel'] = ((.03, .033, .036), .1, .35)
LOOKS['fit-fog'] = ((.6, .6, .5), .1, .5)
LOOKS['fit-silver'] = ((.55, .56, .57), .3, .6)
LOOKS['fit-alloy'] = ((.62, .63, .64), .25, .7)
write(OUT, 'data/bmwm5.py', 1 / 13000)
