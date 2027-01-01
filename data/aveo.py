"""Build assets/aveo.glb, the Chevrolet Aveo T250 sedan of the street.

    pip install numpy scipy shapely
    python3 data/aveo.py [assets/aveo.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Sources and uncertainty: docs/car-aveo.md.

All sheet metal, bumpers included, is one solid: a side wall and the heights
of bonnet, glass, roof and boot over the plan, met by a nose and a tail.
"""
import sys
import numpy as np
from scipy.interpolate import CubicSpline
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/aveo.glb'
FRONT, REAR = -1.320, 1.160

# --- readings --------------------------------------------------------------
# Lengths and heights were read off a side elevation, in its own units. The
# wheelbase of 2480 mm sets the scale. That sheet draws both overhangs and the
# roof short, so they are stretched to the catalogue's 4310 and 1505 mm.
UNIT = .0031714
def Z(p):
    p = np.asarray(p, float)
    f, r = np.maximum(249 - p, 0), np.maximum(p - 1031, 0)
    return FRONT + (np.clip(p, 249, 1031) - 249) * UNIT - f * UNIT * (1 + .186 * (f / 222) ** 1.5) + r * UNIT * (1 + .097 * (r / 286) ** 1.5)
H = lambda q: (461 - np.asarray(q, float)) * UNIT * 1.034
S = lambda *pts: np.array([(float(Z(a)), float(H(b))) for a, b in pts])
long = lambda pairs, kind=PchipInterpolator: curve([(float(Z(a)), b) for a, b in pairs], kind)
line = lambda pairs, kind=PchipInterpolator: curve([(float(Z(a)), float(H(b))) for a, b in pairs], kind)

# --- the solid -------------------------------------------------------------
# Centre z and y, half length, height and roundness of the wheel openings.
ARCHES = [(FRONT, .270, .352, .352, 2.20), (REAR, .270, .350, .352, 2.20)]
section = curve([(.18, .802), (.22, .815), (.26, .824), (.30, .829), (.36, .834), (.44, .8385), (.52, .8415), (.60, .8425), (.68, .8410), (.76, .8350), (.83, .8240), (.89, .8080), (.95, .7850), (1.00, .7610), (1.05, .7350), (1.10, .7100), (1.17, .6760), (1.24, .6410), (1.31, .6040), (1.38, .5640), (1.45, .5200), (1.52, .4720)], CubicSpline)
taper = curve([(-2.20, .150), (-2.00, .112), (-1.85, .086), (-1.70, .062), (-1.55, .042), (-1.40, .028), (-1.20, .017), (-1.00, .010), (-.60, .003), (0, 0), (.80, 0), (1.20, .003), (1.50, .012), (1.75, .027), (1.95, .046), (2.15, .072)])
# The crease under the windows, from the head lamp to the tail lamp.
line_y = line([(120, 229), (170, 222), (280, 210), (400, 199), (560, 188), (720, 179), (1000, 167), (1240, 158), (1300, 156)])
# The Aveo wears broad flares round both wheels.
FLARE = (.0270, .0105)
def side_x(y, z):
    lip = 0
    for (c, cy, a, b, e), k in zip(ARCHES, FLARE):
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        lip = lip + k * smooth((.40 - q) / .22)
    d = y - line_y(z)
    ridge = .0040 * np.exp(-(np.hypot(d, .016) - .016) / .045)
    pinch = .030 * smooth((z - .55) / .95) * smooth((y - 1.02) / .25)
    foot = .010 * smooth((.300 - y) / .030) * (1 - smooth((z + 1.75) / .10) * (1 - smooth((z - 1.60) / .10)))
    return section(y) - taper(z) + lip + ridge - pinch + foot

hood_mid = line([(24, 275), (36, 256), (46, 241), (57, 226), (72, 212.5), (87, 203.5), (102, 197), (117, 191.5), (132, 186.5), (162, 177.5), (192, 170), (222, 163.5), (252, 157.5), (282, 152), (318, 146.5), (345, 143.5), (440, 141)])
crease_x = long([(27, .350), (57, .392), (80, .436), (120, .498), (180, .553), (250, .596), (318, .626), (360, .645), (440, .660)])
crease_y = line([(24, 285), (45, 256), (60, 236.5), (80, 219.5), (100, 208.5), (130, 198), (160, 189), (200, 178.5), (260, 164.5), (318, 153.5), (360, 148.5), (440, 146)])
seam_x = long([(27, .660), (100, .690), (130, .702), (180, .714), (230, .716), (290, .706), (318, .696), (345, .684), (440, .670)])
seam_y = line([(24, 310), (45, 272), (60, 250), (80, 231), (100, 218), (130, 206.5), (160, 196.5), (200, 185), (240, 175), (280, 166.5), (318, 159), (345, 153), (440, 148)])
def bonnet_y(x, z):
    x = np.abs(x)
    c, m, k = crease_x(z), hood_mid(z), crease_y(z)
    inner = m - (m - k) * (x / c) ** 2
    t = np.maximum(x - c, 0) / np.maximum(seam_x(z) - c, .02)
    outer = k - (k - seam_y(z)) * (.62 * t + .38 * t * t) + np.maximum(c - x, 0) * .02
    # Two folds run from the pillars down to the grille.
    return smin(inner, outer + .0040, .016)
deck_mid = line([(1100, 106), (1150, 112), (1175, 116), (1200, 119), (1235, 121), (1262, 121.5), (1300, 122)])
def deck_y(x, z):
    lip = .024 * smooth((z - 1.930) / .085) * (1 - smooth((np.abs(x) - .47) / .13))
    return deck_mid(z) - .032 * np.abs(x / .62) ** 2.6 + lip
roof_mid = line([(500, 45), (525, 30), (540, 23.5), (560, 18.5), (582, 14.8), (612, 10.8), (642, 7.6), (672, 5.2), (702, 3.4), (747, 2.1), (800, 1.9), (837, 2.4), (882, 4.8), (912, 7.6), (942, 11.4), (972, 16.6), (1000, 23.5), (1030, 34), (1060, 47)])
screen_mid = line([(290, 163), (318, 148), (340, 135.8), (400, 102), (440, 79.6), (480, 57.4), (520, 35.6), (545, 22), (600, -8)])
back_mid = line([(950, 3), (975, 13), (1002, 24.5), (1047, 44), (1077, 58.5), (1107, 74), (1137, 90.5), (1167, 108), (1190, 121.5), (1230, 145)])
def cabin_y(x, z):
    roof = roof_mid(z) - .036 * np.abs(x / .50) ** 2.4
    s = smin(roof, screen_mid(z) - np.interp(z, [-1.10, -.40], [.150, .125]) * x * x, .035)
    return smin(s, back_mid(z) - np.interp(z, [1.05, 1.6], [.130, .190]) * x * x, .040)
def height(x, z):
    k = smooth((z + .5) / 1.6)
    base = bonnet_y(x, np.minimum(z, -.7)) * (1 - k) + deck_y(x, np.maximum(z, 1.4)) * k
    return smax(base, cabin_y(x, z), .016 + .070 * smooth((np.abs(x) - .58) / .12) * smooth((-.60 - z) / .2))
nose_x = curve([(0, 0), (.10, .003), (.20, .012), (.30, .028), (.40, .053), (.47, .078), (.55, .118), (.62, .168), (.68, .228), (.74, .310), (.78, .385), (.84, .53)])
nose_y = curve([(float(H(b)), float(Z(a))) for a, b in [(75, 205), (61, 220), (50.5, 236), (43, 250), (35.5, 270), (30.5, 290), (28.3, 310), (27.6, 330), (28, 350), (29.5, 364), (33, 380), (40, 396)]])
def nose_z(x, y):
    x = np.abs(x)
    return nose_y(y) + nose_x(x) * (1 - .40 * smooth((.66 - y) / .24)) - .010 * smooth((.302 - y) / .022)
tail_x = curve([(0, 0), (.20, .003), (.35, .011), (.50, .029), (.60, .053), (.68, .087), (.74, .132), (.79, .195), (.83, .275), (.87, .40)])
tail_y = curve([(float(H(b)), float(Z(a))) for a, b in [(1264, 108), (1271, 124), (1277, 140), (1283.5, 160), (1286, 180), (1287, 200), (1287.5, 224), (1290, 232), (1300, 246), (1311, 258), (1315.5, 270), (1317, 288), (1316, 302), (1312.5, 316), (1308.5, 328), (1307, 336), (1306.5, 343), (1304, 350), (1298, 358), (1284, 370)]])
def tail_z(x, y):
    # The shelf of the bumper dips in the middle for the boot lid.
    x = np.abs(x)
    dip = .066 * (1 - smooth((x - .36) / .18)) * smooth((y - .48) / .10) * smooth((.95 - y) / .12)
    return tail_y(y + dip) - tail_x(x)
soft = curve([(-2.2, .10), (-1.4, .095), (-1.05, .080), (-.55, .075), (-.15, .140), (.85, .140), (1.20, .110), (1.50, .100), (1.80, .085), (2.2, .075)])
def solid(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    s = smax(np.abs(x) - side_x(y, z), y - height(x, z), soft(z))
    s = smax(s, nose_z(x, y) - z, .075)
    return smax(s, z - tail_z(x, y), .030 + .045 * smooth((np.abs(x) - .32) / .36))

flank = Ray(solid, lambda z, y: (vec(z * 0, y, z), vec(z * 0 + 1, 0, 0)), .95)
above = Ray(solid, lambda x, z: (vec(x, z * 0 + .55, z), vec(x * 0, 1, 0)), 1.05)
ahead = Ray(solid, lambda x, y: (vec(x, y, x * 0 - 1.50), vec(x * 0, 0, -1)), .75)
behind = Ray(solid, lambda x, y: (vec(x, y, x * 0 + 1.55), vec(x * 0, 0, 1)), .70)
bonnet_skin, deck_skin = lid(solid, -1, .62, 1.60, .30), lid(solid, 1, .80, 1.62, .30)
wall = Round(solid, .42, -1.52, 1.60, .28, .70, .26, lambda s: smooth((-.98 - s) / .12) + smooth((s - 1.24) / .22), .80)
crown = Round(solid, .36, -.14, .80, .25, 1.05, .30, lambda s: s * 0 + 1, 1.05)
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
fl = lambda pts: flank(*np.array(pts, float).T)
ab = lambda pts: above(*np.array(pts, float).T)
ah = lambda pts: ahead(*np.array(pts, float).T)
be = lambda pts: behind(*np.array(pts, float).T)
on = wall.back
hull = lambda g: max(getattr(g, 'geoms', [g]), key=lambda k: k.area)
flip = lambda uv: (np.asarray(uv) * [-1, 1])[::-1]

# --- doors -----------------------------------------------------------------
SILL = .318
hinge = spline(P([(float(Z(387)), SILL)], S((384, 350), (378.5, 312), (374, 270), (372, 230), (372, 200), (374, 178), (378, 163), (384.5, 151.5))), 18)
frame_front = spline(S((384.5, 151.5), (396, 141), (412, 128.5), (440, 109), (480, 83), (520, 61), (560, 44.5), (600, 33.5), (640, 26.5), (680, 22), (720, 20), (752, 19.4)), 30)
B = lambda y: np.interp(y, H([363.5, 330, 270, 220, 180, 155, 120, 70, 19.4]), Z([718.5, 717, 718, 720, 724, 731, 736, 744, 752]))
post_y = np.r_[Y(H(21), H(150), 6), Y(H(160), SILL, 9)]
post = np.stack([B(post_y), post_y], 1)
frame_rear = spline(S((752, 19.4), (790, 19.6), (840, 23.4), (900, 34), (940, 46), (980, 63.5), (1008, 79), (1024, 91), (1033, 105), (1038, 122), (1039.3, 146)), 26)
shut = spline(P(S((1039.3, 146), (1037, 175), (1030, 204), (1017, 228.5), (998, 245), (965, 260), (940, 277), (921, 299), (906, 329), (896, 350)), [(float(Z(884)), SILL)]), 26)
front_door = Polygon(P(hinge, frame_front[1:], post))
rear_door = Polygon(P(post[::-1], frame_rear, shut[1:]))
belt = lambda z: .9313 + .0587 * (np.asarray(z) + .8411)     # foot of the glass
zb = lambda p: (float(Z(p)), float(belt(Z(p))))
low = lambda p, d: (zb(p)[0], zb(p)[1] + d)
front_hole = Polygon(P([low(398, -.004)], S((396, 166), (402, 153), (414, 140), (432, 125), (470, 97.5), (520, 70.5), (560, 54), (600, 42.5), (640, 34.6), (680, 29.8), (715, 28), (740, 27.6)), [(B(y) + .008, y) for y in Y(H(31), H(145), 6)], [low(727, -.004)]))
rear_hole = Polygon(P([low(738, -.004)], [(B(y) - .008, y) for y in Y(H(140), H(31), 6)], S((758, 27), (790, 27), (840, 31), (900, 42), (940, 54), (980, 71.5), (1004, 88), (1018, 100), (1023, 114), (1025, 130)), [low(1025, -.002)]))
front_glass = rounded(P([low(457, .014)], spline(S((457, 111.5), (480, 97), (520, 76), (560, 59.4), (600, 47.6), (640, 39.4), (680, 34.4), (728, 32)), 20), [low(706, .014)]), .012)
rear_glass = rounded(P([low(764, .014)], spline(S((769, 32.4), (800, 32), (840, 35.6), (880, 42), (920, 52), (950, 61.6), (977, 72)), 16), [low(977, .014)]), .012)
quarter_light = rounded(P([low(986, .012)], S((986, 79.5), (1003, 94.5), (1011, 106), (1013, 120)), [low(1013, .012)]), .010)
shoulders = np.array([(z, float(line_y(z)) + d) for z in np.arange(-.86, 1.16, .085) for d in (-.10, -.045, -.018, 0, .018, .045, .085)])
for door, hole, w in ((front_door, front_hole, 0), (rear_door, rear_hole, 1)):
    panel(PAINT, flank, shrink(door).difference(hole), .150, mirror=True, extra=P(shoulders, flares(w)), thin=True, clear=.030)
# Blacked-out frames, set a little deeper, and the panes in them.
for door, hole, panes in ((front_door, front_hole, [front_glass]), (rear_door, rear_hole, [rear_glass, quarter_light])):
    fill = hole.buffer(.003, join_style='mitre').intersection(shrink(door))
    for g in panes:
        fill = fill.difference(g.buffer(-.006))
        panel('Glass', flank, tidy(g.buffer(-.003)), .17, h=-.0085, depth=0, mirror=True)
        band('fit-rubber', flank, g, [(.005, -.0020), (-.002, .0002), (-.008, -.012)], True, .05)
    panel('fit-plastic', flank, fill, .14, h=-.0022, depth=0, mirror=True)
def strip(z0, z1):
    z = Y(z0, z1, 9)
    return np.stack([z, belt(z) - .006], 1)
for z0, z1 in ((float(Z(399)), float(Z(728))), (float(Z(735)), float(Z(1024)))):
    run('fit-plastic', flank, strip(z0, z1), [(-.0125, .0002), (-.0060, .0074), (.0060, .0074), (.0125, .0002)], True)

# --- lamps and grille: outlines first, the metal is cut round them ---------
def loop(uv, n=56):
    p = np.concatenate([uv, uv[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return Polygon(CubicSpline(s, p, bc_type='periodic')(Y(0, s[-1], n + 1))[:-1])
lamp = loop(on(np.concatenate([ah([(.470, .672), (.478, .712), (.500, .757), (.540, .793), (.565, .7925)]),
    fl(S((122, 208.8), (135, 209), (147, 213.8), (156, 223), (153.5, 235), (147, 247), (138, 255.5), (124, 258))), ah([(.700, .666), (.620, .662), (.540, .659), (.488, .660)])])))
tail = loop(on(np.concatenate([be([(.514, .812), (.545, .900), (.580, 1.000), (.603, 1.050)]), ab([(.627, 1.916), (.652, 1.924)]),
    fl(S((1252, 139), (1245, 155), (1236, 178), (1227, 201), (1223, 211), (1229, 215.5), (1245, 216))), be([(.780, .802), (.700, .802), (.600, .802), (.530, .803)])])))
# Outer edge of the chrome round the grille.
GRILLE = [(0, .8070), (.10, .8062), (.20, .8035), (.30, .7985), (.350, .7935), (.380, .7830), (.392, .7650), (.388, .7400), (.374, .7060), (.354, .6720), (.328, .6410), (.296, .6200), (.255, .6090), (.18, .6060), (.09, .6055)]
GRILLE = np.array(GRILLE)
grille = Polygon(P(GRILLE, flip(GRILLE)[:-1])).buffer(0)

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
JOIN = .735                      # height of the gap between bonnet and bumper
sz = Y(-1.047, float(Z(128)), 22)
seam = ab(np.stack([seam_x(sz), sz], 1))
rear_z = lambda x: -1.215 + .20 * x * x + .52 * x ** 4
bx = Y(-1, 1, 25)
rear_line = np.stack([bx * .688, rear_z(bx * .688)], 1)
inside = lamp.representative_point().coords[0]
edge = bonnet_skin.back(np.concatenate([seam[1:], wall(*np.array([inside]).T), ah(np.stack([Y(.52, .02, 12), JOIN + 0 * Y(0, 1, 12)], 1))]))
bonnet = Polygon(P(rear_line, edge, flip(edge))).buffer(0)
to_lid = lambda poly, skin, chart: Polygon(chart.back(skin(*ring(tidy(poly).exterior, .02).T)))
from_wall = lambda poly, s=1: hull(make_valid(Polygon(bonnet_skin.back(wall(*ring(tidy(poly).exterior, .015).T)) * [s, 1])))
mouth = to_lid(grille.buffer(.0015), ahead, bonnet_skin)
hood = hull(bonnet.difference(unary_union([from_wall(lamp), from_wall(lamp, -1)]).buffer(.0035)).buffer(0))
creases = np.array([(s * (crease_x(z) + d), z) for z in np.arange(-1.92, -1.10, .085) for d in (-.05, -.020, 0, .020, .05) for s in (-1, 1)])
nose_line = crest(bonnet_skin, Y(-.44, .44, 15), -1.70, -2.15)
folds = P(near(nose_line, -.075, -.035, 0, .035))
panel(PAINT, bonnet_skin, hull(shrink(hood).difference(mouth)), .115, extra=P(creases, folds), clear=.030, depth=.014, roll=.0025)

# --- front wings -----------------------------------------------------------
foot, step = S((360, 142)), S((372, 147))
wing_top = np.concatenate([fl(foot), seam])
joint = S((132, 257), (138, 262), (146, 267.5), (160, 270), (182, 272), (206, 274))
a0 = arch(0, 0, 50)
front_cut = a0[a0[:, 0] > joint[-1, 0]]
wing = Polygon(P(on(fl(hinge)), on(fl(step)), on(wing_top), [inside], on(fl(joint)), front_cut[:-1], [(ARCHES[0][0] + ARCHES[0][2], SILL)])).buffer(0)
wing = hull(hull(wing).difference(lamp.buffer(.0035)))
tops = np.array([(s, v) for s in np.arange(-2.00, -1.02, .048) for v in np.arange(.66, 1.02, .034)])
panel(PAINT, wall, shrink(wing), .100, mirror=True, extra=P(flares(0), tops, hexes(-1.13, -.94, .95, 1.10, .022)), clear=.026)

# --- cabin shell -----------------------------------------------------------
ws = lambda x: -1.100 + .16 * x * x + .42 * x ** 4
right = P([(x, ws(x)) for x in Y(0, .610, 9)], [(.664, -.948), (.667, -.870), (.636, -.710), (.594, -.555), (.560, -.445), (.538, -.392)], [(x, -.388 + .03 * x * x) for x in Y(.50, 0, 6)])
windscreen = rounded(P(right, flip(right)[1:-1]), .028)
bl = lambda x: 1.622 - .24 * x * x - .78 * x ** 4
right = P([(x, 1.074 - .03 * x * x) for x in Y(0, .490, 6)], spline([(.522, 1.076), (.560, 1.110), (.590, 1.190), (.611, 1.290), (.618, 1.380), (.604, 1.440)], 12), [(x, bl(x)) for x in Y(.585, 0, 9)])
backlight = rounded(P(right, flip(right)[1:-1]), .040)
on_crown = lambda poly: crown.back(above(*ring(tidy(poly).exterior, .035).T))
q0, q1 = -.14 - np.pi / 2 * .25 - .36, .80 + np.pi / 2 * .25 + .36
HIGH = 1.445
deck_corner = np.array([[.648, 1.482]])
C0, C1 = on(fl(shut[:1]))[0], on(ab(deck_corner))[0]
C_line = wall(*(C0[None] + (C1 - C0)[None] * Y(0, 1, 10)[:, None]).T)
half = lambda poly: Polygon(on_crown(poly)).buffer(0)
glass_mid = lambda z0, z1: crown.back(ab([(.50, z0), (.02, z1)]))
door_top = P(frame_front, frame_rear[1:])
under_shell = P([(q0, 1.16)], glass_mid(-.74, -.84)[::-1], crown.back(fl(foot)), crown.back(fl(step)), crown.back(fl(door_top)), crown.back(C_line[1:]), glass_mid(1.30, 1.42), [(q1, 1.20)])
shell = Polygon(P(under_shell, [(q1, HIGH), (q0, HIGH)])).buffer(0)
for pane in (windscreen, backlight):
    shell = shell.difference(half(pane.intersection(box(-.0005, -2, 2, 3))).buffer(.0005))
for g in getattr(shell, 'geoms', [shell]):
    if g.area > 1e-3:
        g = g.intersection(box(q0, 0, q1, HIGH))
        grid_pts = np.array([(s, v) for s in np.arange(q0, q1, .075) for v in np.arange(1.05, HIGH, .060)])
        panel(PAINT, crown, g, .085, mirror=True, depth=0, extra=grid_pts)
rim = crown(Y(q0, q1, 60), [HIGH - .005] * 60)[:, [0, 2]]
cap = Polygon(P(rim, rim[::-1] * [-1, 1])).buffer(0).difference(unary_union([windscreen, backlight]))
panel(PAINT, above, cap, .150, depth=0, extra=P(*[np.array(cap.buffer(-d).exterior.segmentize(.09).coords)[:-1] for d in (.030, .075)]), clear=.045)
# Rubber in the seam between roof and sides.
dz = Y(-.330, 1.050, 20)
run('fit-rubber', above, np.stack([.505 + .010 * np.sin(np.pi * (dz + .33) / 1.38), dz], 1), [(-.0062, -.0006), (0, .0030), (.0062, -.0006)], True)

# --- rear wings and boot ---------------------------------------------------
tz = Y(1.482, 1.862, 30)
boot_top = ab(np.stack([np.interp(tz, [1.482, 1.62, 1.80, 1.95], [.648, .650, .643, .632]), tz], 1))
LID = .686
boot_low = be([(.622, 1.076), (.600, 1.030), (.560, .925), (.522, .815), (.500, .765), (.474, .728), (.440, .702), (.395, .689), (.340, LID)])
boot_edge = np.concatenate([boot_top, boot_low])
seam_r = S((1075, 273), (1110, 264.5), (1150, 255), (1185, 246.5), (1200, 242), (1209, 234), (1216, 223), (1222, 212))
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
tops = np.array([(s, v) for s in np.arange(1.24, 2.10, .055) for v in np.arange(.72, 1.40, .040)])
panel(PAINT, wall, qp, .100, mirror=True, extra=P(flares(1), tops), clear=.026)
fx = bx * .600
front_line = np.stack([fx, bl(fx) + .004], 1)
e = deck_skin.back(boot_edge)
boot = hull(Polygon(P(front_line, [(.632, 1.455)], e, flip(e), [(-.632, 1.455)])).buffer(0))
tail_on = lambda s: hull(make_valid(Polygon(deck_skin.back(wall(*ring(tidy(tail).exterior, .015).T)) * [s, 1])))
recess = rounded([(-.330, .740), (.330, .740), (.352, .935), (-.352, .935)], .025)
recess_lid = to_lid(recess, behind, deck_skin)
lidp = hull(hull(shrink(boot)).difference(unary_union([tail_on(1), tail_on(-1)]).buffer(.0030)))
lidp = hull(lidp.difference(recess_lid))
lip_line = crest(deck_skin, Y(-.52, .52, 21), 1.90, 2.20)
ribbon = P(near(lip_line, -.120, -.090, -.060, -.036, -.014, .008, .032))
panel(PAINT, deck_skin, lidp, .110, extra=ribbon, clear=.030, depth=.014, roll=.0025)
# Pressed hollow for the plate.
def sunk(x, y):
    p = behind.f(x, y)
    w = .330 + (y - .740) * .113
    t = np.minimum(smooth((w - np.abs(x)) / .045), smooth((.935 - y) / .030)) * smooth((y - .740) / .055)
    p[:, 2] -= .024 * t
    return p
hollow = Skin(sunk, [0, 0, 1])
rows = []
for y in np.r_[Y(.7385, .795, 6), .84, .88, Y(.905, .9365, 5)]:
    w = .3315 + (y - .740) * .113
    x = np.r_[-w, -w + Y(.012, .045, 4), Y(-.18, .18, 4), w - Y(.045, .012, 4), w]
    rows.append(hollow.at(np.stack([x, y + 0 * x], 1), -.0004))
grid(PAINT, rows, hint=[0, 0, 1])
# The moulding over the plate, in body colour.
bar = np.stack([Y(-.560, .560, 21), .9720 + 0 * Y(0, 1, 21)], 1)
run(PAINT, behind, bar, [(-.0250, -.001), (-.0225, .0060), (-.012, .0095), (.010, .0095), (.0215, .0055), (.0240, -.001)])
for s in (-1, 1):
    rbox('fit-white', [s * .110, .9210, 2.032], [.050, .006, .016], .002, seg=1)

# --- bumpers, flush with the wings -----------------------------------------
def bottom(chart, pts):
    return np.array(pts, float)
s_of = lambda chart, p3: chart.of(on(p3))
arch_f = arch(0, 0, 50, .222)
arch_f = arch_f[arch_f[:, 0] <= joint[-1, 0]][::-1]
side_f = nose.of(on(fl(np.clip(arch_f, None, None))))
under_f = np.stack([Y(side_f[-1, 0], 0, 24), np.interp(Y(side_f[-1, 0], 0, 24), [0, .55, .95, side_f[-1, 0]], [.262, .254, .232, .222])], 1)
top_f = nose.of(np.concatenate([on(ah(np.stack([Y(.02, .50, 10), JOIN + 0 * Y(0, 1, 10)], 1))), [inside], on(fl(joint))]))
right = P(top_f, side_f[1:], under_f[1:-1])
front_bumper = Polygon(P(right, [(0, .262)], flip(right))).buffer(0)
on_nose = lambda poly: Polygon(nose.back_xy(ring(tidy(poly).exterior, .015)))
def back_xy(pts):
    pts = np.asarray(pts, float)
    p = ah(np.abs(pts) * [1, 1])
    return nose.of(on(p)) * np.stack([np.where(pts[:, 0] < 0, -1, 1), pts[:, 0] * 0 + 1], 1)
nose.back_xy = back_xy
F = lambda q: .665 + (727 - np.asarray(q, float)) * .00258
slot = rounded([(-.315, .420), (.315, .420), (.322, .385), (.300, .338), (-.300, .338), (-.322, .385)], .014)
vent = lambda s: rounded(np.array([(.432, .431), (.690, .431), (.728, .418), (.744, .385), (.744, .346), (.690, .338), (.440, .332)]) * [s, 1], .012)
lamps_f = unary_union([Polygon(nose.of(np.array(lamp.exterior.coords), s)).buffer(.0035) for s in (1, -1)])
cuts = unary_union([lamps_f, on_nose(grille.buffer(.0015)), on_nose(slot), on_nose(vent(1)), on_nose(vent(-1))])
flare_f = nose.of(flares(0)[flares(0)[:, 0] < joint[-1, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.29, 1.30, .043) for v in (.275, .291, .305, .322, .47, .51, .55, .59, .63, .67, .705)])
panel(PAINT, nose, hull(shrink(front_bumper).difference(cuts)), .090, extra=P(lattice, flare_f, flare_f * [-1, 1]), clear=.026, depth=.016, roll=.003, thin=True)

arch_r = arch(1, 0, 50, .262)
arch_r = arch_r[arch_r[:, 0] >= seam_r[0, 0]]
side_r = stern.of(on(fl(arch_r)))
under_r = np.stack([Y(side_r[-1, 0], 0, 24), np.interp(Y(side_r[-1, 0], 0, 24), [0, .60, side_r[-1, 0]], [.338, .338, .262])], 1)
top_r = stern.of(np.concatenate([on(be([(.02, LID)])), on(boot_low[::-1][:6]), [heart], on(fl(seam_r[::-1]))]))
right = P(top_r, side_r[1:], under_r[1:-1])
rear_bumper = Polygon(P(right, [(0, .338)], flip(right))).buffer(0)
lamps_r = unary_union([Polygon(stern.of(np.array(tail.exterior.coords), s)).buffer(.0030) for s in (1, -1)])
flare_r = stern.of(flares(1)[flares(1)[:, 0] > seam_r[0, 0]])
lattice = np.array([(s, v) for s in np.arange(-1.29, 1.30, .043) for v in (.352, .367, .384, .402, .425, .46, .51, .55, .58)])
crook = np.array([(x, float(H(q)) - .066 * (1 - float(smooth((abs(x) - .36) / .18)))) for x in Y(-.74, .74, 37) for q in (224, 230, 236, 242, 248, 254, 260, 267)])
crook = crook[crook[:, 1] > .592]
crook = stern.of(on(be(np.abs(crook)))) * np.stack([np.sign(crook[:, 0] + 1e-9), crook[:, 0] * 0 + 1], 1)
lattice = P(lattice, crook)
panel(PAINT, stern, hull(shrink(rear_bumper).difference(lamps_r)), .090, extra=P(lattice, flare_r, flare_r * [-1, 1]), clear=.026, depth=.016, roll=.003, thin=True)

# --- dark strips under every shut line -------------------------------------
def under(skin, points, w=.011, depth=.0115, mirror=True):
    run('fit-void', skin, points, [(-w, -depth), (w, -depth)], mirror, False)
# The corner between wing, pillar and windscreen.
panel(PAINT, above, Polygon([(.668, -1.045), (.700, -1.022), (.716, -.998), (.742, -.970), (.742, -.880), (.676, -.880), (.668, -.945)]), .03, h=-.0040, mirror=True, depth=0)
run(PAINT, wall, on(C_line), [(-.022, -.0022), (.022, -.0022)], True, False)
under(flank, hinge[::2])
under(flank, frame_front[1:]); under(flank, frame_rear)
under(flank, post); under(flank, shut)
under(wall, on(wing_top)[1:]); under(wall, on(boot_edge)[1:])
under(wall, on(fl(joint))); under(wall, on(fl(seam_r)))
under(flank, np.stack([Y(-.86, .70, 12), SILL + 0 * Y(0, 1, 12)], 1))
under(above, rear_line[1:-1] + [0, -.001], .012, .014, False)
under(above, front_line, .010, .012, False)
under(ahead, np.stack([Y(-.50, .50, 19), JOIN + 0 * Y(0, 1, 19)], 1), .011, .0115, False)
low_edge = np.concatenate([boot_low[::-1][:7] * [-1, 1, 1], ])
under(behind, P([(x, y) for x, y in zip(Y(-.34, .34, 9), [LID] * 9)]), .011, .0115, False)

# --- cowl and big panes ----------------------------------------------------
cx = Y(-1, 1, 25) * .690
rows = []
for t in Y(0, 1, 5):
    z = rear_z(cx) * (1 - t) + np.minimum(ws(cx) + .012, -.935) * t
    p = above(cx, z)
    p[:, 1] -= .0085 * (1 - .75 * t)
    rows.append(p)
grid('fit-plastic', rows, hint=[0, 1, 0])
for pane in (windscreen, backlight):
    panel('Glass', above, tidy(pane.buffer(-.006)), .16, h=-.0035, depth=0)
    band('fit-rubber', above, pane, [(.010, -.006), (.0085, .0022), (-.003, .0034), (-.0125, -.007)], step=.045)

# --- lower openings --------------------------------------------------------
panel('fit-void', ahead, slot.buffer(.012), .10, h=-.050, depth=0)
for y in (.400, .379, .358):
    x = Y(-.318, .318, 11)
    run('fit-bumper', ahead, np.stack([x, y + 0 * x], 1), [(-.0055, -.034), (-.0045, -.012), (.0045, -.012), (.0055, -.034)], caps=False)
for x in (-.118, .118):
    run('fit-bumper', ahead, np.stack([x + 0 * Y(0, 1, 3), Y(.342, .417, 3)], 1), [(-.006, -.034), (-.005, -.010), (.005, -.010), (.006, -.034)], caps=False)
def lattice_of(skin, shape, pitch, w, h, lean=.62):
    """A honeycomb of crossing slats, clipped to an outline."""
    from shapely.geometry import LineString
    x0, y0, x1, y1 = shape.bounds
    d = (y1 - y0) * lean
    for k in np.arange(x0 - d, x1 + d, pitch):
        for a, b in ((k, k + d), (k + d, k)):
            piece = LineString([(a, y0), (b, y1)]).intersection(shape)
            for g in getattr(piece, 'geoms', [piece]):
                if g.length > .006:
                    run('fit-bumper', skin, np.array(g.coords), [(-w, h - .010), (0, h), (w, h - .010)], caps=False)
for s in (1, -1):
    v = vent(s)
    panel('fit-void', nose, on_nose(v.buffer(.006)), .08, h=-.030, depth=0)
    lattice_of(ahead, v.buffer(-.004), .034, .0032, -.016)
    x = Y(.436, .738, 9) * s
    run(PAINT, ahead, np.stack([x, np.interp(np.abs(x), [.43, .74], [.386, .390])], 1), [(-.0085, -.022), (-.0080, -.004), (0, .0005), (.0080, -.004), (.0085, -.022)])

# --- grille ----------------------------------------------------------------
panel('fit-void', ahead, grille.buffer(-.004), .10, h=-.030, depth=0)
inner_g = grille.buffer(-.013)
opening = inner_g.intersection(box(-1, 0, 1, .7785))
band('fit-chrome', ahead, grille, [(.0006, -.010), (.0004, .0045), (-.004, .0085), (-.0105, .0070), (-.0135, .0010), (-.0140, -.024)], step=.030)
# The chrome is far deeper along the top.
crown_bar = np.stack([Y(-.352, .352, 19), np.interp(np.abs(Y(-.352, .352, 19)), [0, .20, .30, .352], [.7870, .7845, .7800, .7760])], 1)
run('fit-chrome', ahead, crown_bar, [(-.0120, -.024), (-.0115, .0010), (-.004, .0065), (.009, .0080), (.0120, .0060)], caps=False)
bar = np.stack([Y(-.376, .376, 19), .7120 + 0 * Y(0, 1, 19)], 1)
run('fit-chrome', ahead, bar, [(-.0165, -.024), (-.0150, -.001), (-.008, .0065), (.008, .0065), (.0150, -.001), (.0165, -.024)], caps=False)
for part in (opening.intersection(box(-1, .728, 1, 1)), opening.intersection(box(-1, 0, 1, .696))):
    lattice_of(ahead, tidy(part), .0265, .0030, -.010)
# A plain gilded bar stands where the maker's sign would be.
def badge(skin, c, w, h, lift):
    q = np.array([(-w, -h), (w - h * .7, -h), (w, h), (-w + h * .7, h)]) + c
    panel('fit-gold', skin, rounded(q, .004), .05, h=lift, depth=.008, roll=.002)
badge(ahead, (0, .7120), .066, .0185, .0110)
badge(behind, (0, 1.0350), .056, .0155, .0050)

# --- head lamps ------------------------------------------------------------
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
panel('fit-lens', wall, tidy(lamp.buffer(-.0010)), .035, h=.0010, depth=.016, roll=.003, mirror=True)
band('fit-rubber', wall, lamp, [(.0030, -.010), (.0014, .0002), (-.0010, -.004)], True, .035)
def spot(skin, c3, rx, ry, turn_=0., n=30):
    c = on(c3)[0]
    a = Y(0, 2 * np.pi, n + 1)[:-1]
    x, y = rx * np.cos(a), ry * np.sin(a)
    return Polygon(np.stack([c[0] + x * np.cos(turn_) - y * np.sin(turn_), c[1] + x * np.sin(turn_) + y * np.cos(turn_)], 1))
keep = lamp.buffer(-.007)
bowl = spot(wall, ah([(.590, .738)]), .086, .068, -.10).intersection(keep)
blink = spot(wall, fl(S((122, 232))), .058, .056, -.20).intersection(keep).difference(bowl.buffer(.006))
dish('fit-headlamp', wall, bowl, .030, .0030)
band('fit-chrome', wall, bowl, [(.0030, .0008), (.0005, .0042), (-.0030, .0030)], True, .025)
bulb = lambda q: spot(wall, ah([(.590, .738)]), .086 * q, .068 * q, -.10)
band('fit-chrome', wall, bulb(.52), [(.0022, .0036), (0, .0075), (-.0050, .0036)], True, .025)
dish('fit-chrome', wall, bulb(.26), .02, .0060)
dish('fit-white', wall, hull(blink), .026, .0030)
dish('fit-flasher', wall, spot(wall, fl(S((123, 231))), .0165, .0150, 0, 14).intersection(blink), .02, .0044)

# --- tail lamps ------------------------------------------------------------
panel('fit-plastic', wall, tail.buffer(-.001), .05, h=-.002, depth=.014, roll=.0025, mirror=True)
body = tail.buffer(-.0045)
ts0, tv0, ts1, tv1 = body.bounds
v_at = lambda y: on(be([(.62, y)]))[0, 1]
v1, v2 = v_at(.953), v_at(1.000)
dish('fit-red', wall, hull(body.intersection(box(ts0, v2 + .002, ts1, 3))), .035, .0030, k=.25, forward=1)
dish('fit-white', wall, hull(body.intersection(box(ts0, v1 + .002, ts1, v2 - .002))), .035, .0030, k=.25, forward=1)
lower = hull(body.intersection(box(ts0, 0, ts1, v1 - .002)))
dish('fit-red', wall, lower, .035, .0030, k=.20, forward=1)
for x, r_ in ((.600, (.040, .029)), (.722, (.040, .029))):
    round_ = spot(wall, be([(x, .878)]), *r_, 0, 28).intersection(lower.buffer(-.004))
    dish('fit-red', wall, round_, .028, .0062, k=.62, forward=1)
    band('fit-plastic', wall, round_, [(.0042, .0028), (.0020, .0052), (0, .0060)], True, .02)

# --- sill, wheel wells, floor ----------------------------------------------
sill = Polygon([(ARCHES[0][0] + ARCHES[0][2], .205), (ARCHES[1][0] - ARCHES[1][2], .212), (ARCHES[1][0] - ARCHES[1][2], SILL - .0025), (ARCHES[0][0] + ARCHES[0][2], SILL - .0025)])
panel(PAINT, flank, sill, .12, mirror=True, depth=.03, roll=.004, extra=np.array([(z, y) for z in np.arange(-.94, .80, .12) for y in (.235, .275, .300)]), fold=PAINT)
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    q = arch(w, .0, 28, (.222, .240)[w])
    outer, lipq = flank.at(q, -.004), flank.at(arch(w, .010, 28, (.222, .240)[w]), -.024)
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
slab('fit-void', -.46, .46, -2.02, 1.52, .245)
slab('fit-void', -.46, .46, 1.52, 1.98, .345)
grid('fit-void', [[(-.46, .245, 1.52), (.46, .245, 1.52)], [(-.46, .345, 1.52), (.46, .345, 1.52)]], hint=[0, 0, 1])
slab('fit-void', .46, .780, ARCHES[0][0] + .375, ARCHES[1][0] - .375, .236, True)
slab('fit-void', .46, .640, -1.94, ARCHES[0][0] - .352, .245, True)
slab('fit-void', .46, .740, ARCHES[1][0] + .350, 1.92, .345, True)
tube('fit-pipe', [(-.27, .245, 1.55), (-.28, .290, 1.80), (-.28, .292, 2.020)], .021, 10)

# --- trim ------------------------------------------------------------------
def oval(cz, cy, a, b, e=2.4, n=28):
    t = Y(0, 2 * np.pi, n + 1)[:-1]
    s = lambda k: np.sign(k) * np.abs(k) ** (2 / e)
    return Polygon(np.stack([cz + a * s(np.cos(t)), cy + b * s(np.sin(t))], 1))
# Handles are bars over a round hollow, unpainted on the plain LS.
for p, q in ((650, 202), (957, 188)):
    cz, cy = float(Z(p)), float(H(q))
    panel('fit-void', flank, oval(cz, cy - .006, .046, .026), .05, h=.0008, depth=0, mirror=True)
    x = Y(-.112, .112, 9)
    grip = np.stack([cz + x, cy + .004 + x * .055], 1)
    lift = .024 * (1 - np.abs(x / .112) ** 3.2)
    rows = [flank.at(grip + [0, d], (lift * k + b_)[:, None]) for d, k, b_ in ((-.0135, .75, .001), (-.0110, 1., .007), (.0110, 1., .007), (.0135, .75, .001))]
    grid('fit-plastic', rows, True, hint=[1, 0, 0])
c = flank.at(np.array([[float(Z(682)), float(H(199.5))]]), .012)[0]
panel('fit-white', flank, oval(float(Z(339)), float(H(224)), .0270, .0175, 3., 18), .02, h=.0060, depth=.006, roll=.0025, mirror=True, dome=.35)
# Fuel flap on the right.
flap = rounded([(1.395, .800), (1.560, .800), (1.560, .935), (1.395, .935)], .028)
band('fit-void', flank, flap, [(.0016, .0006), (-.0016, .0006)], step=.04)
# Boot lock.
lathe('fit-steel', behind.at(np.array([[.300, .772]]), -.012)[0], [0, 0, 1], [(0, .004), (.011, .003), (.013, .0)], 12)

# Door mirrors.
sail = Polygon(P([low(401, .004)], S((403, 154), (416, 140.5), (436, 124.5), (455, 113)), [low(455, .004)]))
panel('fit-plastic', flank, sail, .06, h=.004, depth=.006, roll=.002, mirror=True, thin=True)
base = flank.at(S((428, 158)), 0)[0]
tube('fit-plastic', [base + [-.010, -.004, .006], base + [.030, .000, .000], base + [.066, .010, .004]], [.030, .026, .026], 10, True)
turn = rot('y', -.17)
centre = np.array([base[0] + .128, float(H(143)), base[2] + .012])
def pod(q):
    # Rounded to the wind, lower at the outer end.
    k = np.clip((-q[..., 2] + .010) / .066, 0, 1)
    s = 1 - .42 * k ** 2
    drop = -.12 * np.clip(q[..., 0] / .1, 0, 1) * np.sign(q[..., 1])
    return np.stack([q[..., 0] * s, (q[..., 1] * s) * (1 + drop), q[..., 2]], -1)
rbox('fit-plastic', centre, [.190, .124, .100], .046, turn, True, 4, pod)
rbox('fit-mirror', centre + turn @ [0, 0, .0490], [.150, .086, .006], .0028, turn, True, 1)

def wiper(pivot, tip, a, b):
    p0, p1 = above.at(np.array([pivot]), .010)[0], above.at(np.array([tip]), .018)[0]
    n = above.normal(np.array([pivot]))[0]
    tube('fit-plastic', [p0, p0 * .7 + p1 * .3 + n * .012, p1], [.0080, .0060, .0040], 6)
    l = np.array(a, float) + (np.array(b, float) - a) * Y(0, 1, 9)[:, None]
    run('fit-plastic', above, l, [(-.0050, -.002), (-.0030, .0130), (.0030, .0130), (.0050, -.002)])
wiper((-.450, -1.075), (-.130, -1.035), (-.450, -.990), (.110, -1.045))
wiper((.080, -1.140), (.360, -1.020), (.120, -1.050), (.590, -.925))
for x in (-.235, .235):
    rbox('fit-plastic', above.at(np.array([[x, -1.300]]), .003)[0], [.016, .009, .020], .003, seg=1)
# The third stop lamp shines through the foot of the rear window.
strip_ = np.stack([Y(-.110, .110, 7), 1.545 + 0 * Y(0, 1, 7)], 1)
run('fit-red', above, strip_, [(-.0150, -.0030), (-.0140, .0006), (.0140, .0006), (.0150, -.0030)])

LOOKS['fit-lens'] = ((.40, .42, .41), .10, .35)
LOOKS['fit-gold'] = ((.55, .36, .09), .28, .8)
write(OUT, 'data/aveo.py', 1 / 15000)
