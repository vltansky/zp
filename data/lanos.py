"""Build assets/lanos.glb, the Daewoo Lanos sedan of the player.

    pip install numpy scipy shapely
    python3 data/lanos.py [assets/lanos.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Sources and uncertainty: docs/car-lanos.md.

The metal is one solid: a side wall and the heights of bonnet, glass, roof and
boot over the plan, met by a nose and a tail. Panels are cut from its surface.
The two bumpers are sections swept round the corners and lie over it.
"""
import sys
import numpy as np
from scipy.interpolate import CubicSpline
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/lanos.glb'
FRONT, REAR, HALF, WHEEL = -1.280, 1.240, .695, .288

# --- the solid -------------------------------------------------------------
# Heights and lengths were read off a side drawing by the 2520 mm wheelbase.
# Centre z and y, half length, height and roundness of the wheel openings.
ARCHES = [(-1.272, .270, .362, .345, 2.30), (1.245, .270, .338, .342, 2.45)]
section = curve([(.18, .787), (.24, .799), (.30, .809), (.40, .8210), (.50, .8310), (.60, .8370), (.67, .8375), (.74, .8325), (.80, .8220), (.86, .8060), (.91, .7880), (.96, .7680), (1.05, .7310), (1.15, .6900), (1.25, .6480), (1.35, .6050), (1.45, .5600)], CubicSpline)
taper = curve([(-2.05, .135), (-1.90, .112), (-1.80, .097), (-1.70, .083), (-1.60, .069), (-1.50, .057), (-1.40, .048), (-1.20, .037), (-.80, .029), (-.50, .020), (0, .009), (.40, .003), (.90, 0), (1.40, 0), (1.60, .004), (1.70, .012), (1.80, .024), (1.90, .038), (2.05, .060)])
# The soft line that runs from the front wing to the tail lamp.
line_y = lambda z: .668 + .030 * (z + 1.18)
def side_x(y, z):
    lip = 0
    for c, cy, a, b, e in ARCHES:
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        lip = lip + .007 * smooth((.13 - q) / .10)
    d = y - line_y(z)
    ridge = .0046 * np.exp(-(np.hypot(d, .018) - .018) / .050)
    pinch = .045 * smooth((z - .55) / .95) * smooth((y - .96) / .25)
    return section(y) - taper(z) + lip + ridge - pinch

hood_mid = curve([(-2.10, .600), (-2.02, .668), (-1.95, .720), (-1.90, .7485), (-1.85, .7730), (-1.80, .7940), (-1.70, .8300), (-1.60, .8595), (-1.50, .8840), (-1.40, .9045), (-1.30, .9220), (-1.20, .9385), (-1.10, .9530), (-1.00, .9620), (-.90, .9650), (-.60, .9650)])
crease_x = curve([(-2.05, .190), (-1.98, .235), (-1.90, .305), (-1.80, .370), (-1.60, .450), (-1.40, .512), (-1.20, .568), (-1.00, .625), (-.82, .690), (-.60, .74)])
crease_y = curve([(-2.05, .632), (-1.98, .693), (-1.90, .7375), (-1.80, .7800), (-1.70, .8140), (-1.60, .8410), (-1.40, .8780), (-1.20, .9070), (-1.00, .9290), (-.85, .9440), (-.60, .955)])
seam_x = curve([(-2.05, .640), (-1.84, .655), (-1.50, .672), (-1.20, .690), (-.90, .708), (-.70, .716)])
seam_y = curve([(-2.05, .610), (-1.95, .688), (-1.84, .7480), (-1.74, .7820), (-1.60, .8140), (-1.50, .8300), (-1.40, .8415), (-1.30, .8575), (-1.20, .8715), (-1.10, .8850), (-1.00, .9000), (-.90, .9160), (-.80, .9330), (-.60, .945)])
def bonnet_y(x, z):
    x = np.abs(x)
    c, m, k = crease_x(z), hood_mid(z), crease_y(z)
    inner = m - (m - k) * (x / c) ** 2
    t = np.maximum(x - c, 0) / np.maximum(seam_x(z) - c, .02)
    outer = k - (k - seam_y(z)) * (.62 * t + .38 * t * t) + np.maximum(c - x, 0) * .02
    # Two soft folds run from the pillars down to the grille.
    return smin(inner, outer + .0035, .016)
deck_mid = curve([(1.40, 1.075), (1.60, 1.056), (1.70, 1.041), (1.80, 1.028), (1.90, 1.017), (2.00, 1.007), (2.05, 1.003)])
def deck_y(x, z):
    return deck_mid(z) - .040 * np.abs(x / .62) ** 2.6
roof_mid = curve([(-.35, 1.330), (-.20, 1.3740), (-.10, 1.3940), (0, 1.4090), (.10, 1.4200), (.20, 1.4270), (.35, 1.4315), (.50, 1.4320), (.65, 1.4295), (.80, 1.4200), (.90, 1.4100), (1.00, 1.3960), (1.10, 1.3760), (1.20, 1.348)])
screen_mid = curve([(-1.10, .858), (-.90, .974), (-.70, 1.0890), (-.50, 1.2040), (-.40, 1.2600), (-.30, 1.3150), (-.20, 1.3680), (0, 1.470)])
back_mid = curve([(1.00, 1.415), (1.13, 1.3580), (1.20, 1.3270), (1.30, 1.2780), (1.40, 1.2200), (1.50, 1.1560), (1.60, 1.0880), (1.70, 1.0180)])
def cabin_y(x, z):
    roof = roof_mid(z) - .040 * np.abs(x / .52) ** 2.4
    s = smin(roof, screen_mid(z) - np.interp(z, [-.9, -.2], [.215, .150]) * x * x, .035)
    return smin(s, back_mid(z) - np.interp(z, [1.15, 1.6], [.240, .330]) * x * x, .040)
def height(x, z):
    k = smooth((z + .5) / 1.6)
    base = bonnet_y(x, np.minimum(z, -.6)) * (1 - k) + deck_y(x, np.maximum(z, 1.4)) * k
    return smax(base, cabin_y(x, z), .016 + .075 * smooth((np.abs(x) - .56) / .12) * smooth((-.45 - z) / .2))
nose_x = curve([(0, 0), (.20, .000), (.30, .004), (.40, .014), (.50, .038), (.60, .080), (.65, .114), (.70, .170), (.74, .250), (.78, .370)])
nose_y = curve([(.10, -2.000), (.50, -2.040), (.55, -2.030), (.60, -2.014), (.65, -1.992), (.70, -1.962), (.80, -1.880)])
def nose_z(x, y):
    x = np.abs(x)
    return nose_y(y) + nose_x(x) + (y - .60) * .16 * smooth((x - .30) / .35)
tail_x = curve([(0, 0), (.30, .005), (.50, .018), (.60, .034), (.65, .055), (.70, .094), (.75, .160), (.80, .260)])
tail_y = curve([(.30, 2.010), (.60, 2.026), (.70, 2.020), (.80, 2.016), (.90, 2.019), (.97, 2.030), (1.05, 2.040)])
def tail_z(x, y):
    return tail_y(y) - tail_x(np.abs(x))
soft = curve([(-2.1, .10), (-1.0, .095), (-.75, .078), (-.30, .075), (.05, .150), (.95, .150), (1.25, .110), (1.55, .100), (1.80, .080), (2.1, .070)])
def solid(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    s = smax(np.abs(x) - side_x(y, z), y - height(x, z), soft(z))
    s = smax(s, nose_z(x, y) - z, .085)
    return smax(s, z - tail_z(x, y), .030 + .050 * smooth((np.abs(x) - .32) / .36))

flank = Ray(solid, lambda z, y: (vec(z * 0, y, z), vec(z * 0 + 1, 0, 0)), .95)
above = Ray(solid, lambda x, z: (vec(x, z * 0 + .55, z), vec(x * 0, 1, 0)), .95)
ahead = Ray(solid, lambda x, y: (vec(x, y, x * 0 - 1.50), vec(x * 0, 0, -1)), .62)
behind = Ray(solid, lambda x, y: (vec(x, y, x * 0 + 1.55), vec(x * 0, 0, 1)), .60)
bonnet_skin, deck_skin = lid(solid, -1, .60, 1.62, .30), lid(solid, 1, .64, 1.62, .30)
wall = Round(solid, .42, -1.60, 1.62, .28, .62, .26, lambda s: smooth((-.76 - s) / .12) + smooth((s - 1.24) / .22), .70)
crown = Round(solid, .36, 0, .90, .25, .98, .30, lambda s: s * 0 + 1, 1.05)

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
    for q in (.032, .070, .110, .152, .196):
        r = even(arch(which, 0, 90, .32)[1:-1], 62)
        rows.append(np.stack([c + (r[:, 0] - c) * (1 + q), np.where(r[:, 1] > cy, cy + (r[:, 1] - cy) * (1 + q), r[:, 1])], 1))
    return wall.back(flank(*P(*rows).T))
fl = lambda pts: flank(*np.array(pts, float).T)
ab = lambda pts: above(*np.array(pts, float).T)
ah = lambda pts: ahead(*np.array(pts, float).T)
be = lambda pts: behind(*np.array(pts, float).T)
hull = lambda g: max(getattr(g, 'geoms', [g]), key=lambda k: k.area)

# --- doors -----------------------------------------------------------------
SILL = .302
hinge = spline([(-.713, SILL), (-.728, .37), (-.738, .46), (-.741, .60), (-.738, .72), (-.727, .80), (-.704, .860), (-.675, .905)], 18)
frame_front = spline([(-.675, .905), (-.60, .974), (-.50, 1.066), (-.40, 1.148), (-.30, 1.223), (-.20, 1.283), (-.10, 1.324), (0, 1.349), (.10, 1.363), (.20, 1.371), (.345, 1.374)], 34)
B = lambda y: np.interp(y, [SILL, .42, .53, .65, .77, .90, 1.07, 1.374], [.255, .243, .238, .238, .250, .275, .300, .345])
post_y = np.r_[Y(1.36, .95, 5), Y(.90, SILL, 9)]
post = np.stack([B(post_y), post_y], 1)
frame_rear = spline([(.345, 1.374), (.50, 1.374), (.60, 1.372), (.70, 1.366), (.80, 1.351), (.90, 1.320), (1.00, 1.262), (1.08, 1.190), (1.135, 1.110), (1.168, 1.030), (1.178, .960)], 30)
shut = spline([(1.178, .960), (1.168, .870), (1.142, .790), (1.100, .715), (1.050, .652), (1.000, .595), (.950, .537), (.910, .478), (.880, .412), (.862, .350), (.855, SILL)], 26)
front_door = Polygon(P(hinge, frame_front[1:], post))
rear_door = Polygon(P(post[::-1], frame_rear, shut[1:]))
belt = lambda z: .9335 + .0365 * (z + .6) / 1.7          # foot of the glass
front_hole = Polygon(P([(-.618, belt(-.618) - .006), (-.560, .985), (-.50, 1.034), (-.40, 1.114), (-.30, 1.187), (-.20, 1.246), (-.10, 1.289), (0, 1.315), (.10, 1.330), (.20, 1.338), (B(1.340) + .01, 1.341)], [(B(y) + .01, y) for y in Y(1.30, .95, 6)], [(B(.94) + .01, belt(.27) - .006)]))
rear_hole = Polygon(P([(B(y) - .01, y) for y in np.r_[belt(.29) - .006, Y(.96, 1.30, 6)]], [(B(1.341) - .01, 1.341), (.50, 1.341), (.60, 1.339), (.70, 1.332), (.80, 1.316), (.89, 1.288), (.98, 1.236), (1.05, 1.172), (1.103, 1.096), (1.134, 1.020), (1.142, belt(1.14) - .006)]))
front_glass = rounded([(-.462, belt(-.46) + .012), *spline([(-.462, 1.036), (-.40, 1.086), (-.30, 1.159), (-.20, 1.219), (-.10, 1.264), (0, 1.291), (.10, 1.307), (.20, 1.315), (.304, 1.318)], 24), (.212, belt(.21) + .012)], .014)
rear_glass = rounded([(.352, belt(.35) + .012), *spline([(.402, 1.318), (.50, 1.318), (.60, 1.316), (.70, 1.308), (.80, 1.292), (.88, 1.264), (.96, 1.217), (1.043, 1.140)], 24), (1.026, belt(1.02) + .012)], .014)
quarter_light = rounded([(1.052, belt(1.05) + .012), (1.069, 1.133), (1.092, 1.074), (1.112, 1.015), (1.118, belt(1.11) + .012)], .010)
shoulders = np.array([(z, float(line_y(z)) + d) for z in np.arange(-.68, 1.16, .10) for d in (-.10, -.05, -.022, 0, .022, .05, .10)])
for door, hole in ((front_door, front_hole), (rear_door, rear_hole)):
    panel(PAINT, flank, shrink(door).difference(hole), .115, mirror=True, extra=shoulders, thin=True, clear=.025)
# Blacked-out frames, set a little deeper, and the panes in them.
for door, hole, panes in ((front_door, front_hole, [front_glass]), (rear_door, rear_hole, [rear_glass, quarter_light])):
    fill = hole.buffer(.003, join_style='mitre').intersection(shrink(door))
    for g in panes:
        fill = fill.difference(g.buffer(-.006))
        panel('Glass', flank, tidy(g.buffer(-.003)), .15, h=-.0085, depth=0, mirror=True)
        band('fit-rubber', flank, g, [(.006, -.0020), (.004, .0004), (-.002, -.0002), (-.007, -.004), (-.008, -.012)], True, .03)
    panel('fit-plastic', flank, fill, .10, h=-.0022, depth=0, mirror=True)
def strip(z0, z1):
    z = Y(z0, z1, 12)
    return np.stack([z, belt(z) - .008], 1)
for z0, z1 in ((-.640, .270), (.286, 1.150)):
    run('fit-plastic', flank, strip(z0, z1), [(-.0135, .0002), (-.0120, .0062), (-.004, .0084), (.005, .0080), (.0115, .0052), (.0130, .0002)], True)

# --- lamps and grille: outlines first, the wings are cut round them --------
LAMP = wall.back(P3 := np.concatenate([ah([(.378, .632), (.392, .668)]), ab([(.430, -1.938), (.500, -1.885), (.580, -1.836), (.645, -1.790)]),
    fl([(-1.735, .706), (-1.741, .674), (-1.766, .646), (-1.800, .620), (-1.850, .602)]), ah([(.590, .594), (.530, .590), (.470, .590), (.420, .594), (.388, .606)])]))
def loop(uv, n=64):
    p = np.concatenate([uv, uv[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return Polygon(CubicSpline(s, p, bc_type='periodic')(Y(0, s[-1], n + 1))[:-1])
lamp = loop(LAMP)
TAIL = wall.back(np.concatenate([be([(.352, .772), (.366, .806), (.410, .838), (.470, .866), (.540, .891), (.600, .908), (.650, .918)]),
    fl([(1.935, .915), (1.888, .901), (1.850, .872), (1.828, .834), (1.823, .797), (1.838, .765), (1.872, .747), (1.925, .739)]), be([(.660, .733), (.600, .727), (.530, .724), (.450, .724), (.390, .732), (.360, .749)])]))
tail = loop(TAIL)
def grille(g=0.):
    top = lambda x: .7230 - .006 * (x / .2) ** 2 + np.where(np.abs(x) > .24, -.10 * (np.abs(x) - .24), 0)
    r = [(x, float(top(x))) for x in Y(0, .318, 9)] + [(.336, .7005), (.342, .688), (.336, .660), (.322, .628), (.300, .604), (.270, .592), (.20, .588), (.10, .587)]
    r = np.array(r)
    return Polygon(np.concatenate([r, (r * [-1, 1])[::-1][1:]])).buffer(0).buffer(-.022).buffer(.022 + g, quad_segs=6)

def crest(skin, xs, w0, w1, slope_=1.):
    """Where the surface turns from lying to standing, for rows of points along it."""
    out = []
    for x in xs:
        w = Y(w0, w1, 90)
        n = skin.normal(np.stack([x + 0 * w, w], 1))
        out.append((x, w[np.argmax(np.abs(n[:, 2]) > slope_ * n[:, 1])]))
    out = np.array(out)
    # It is an even curve; a fit smooths the steps of the search.
    k = np.linalg.lstsq(out[:, :1] ** [0, 2, 4], out[:, 1], rcond=None)[0]
    return np.stack([out[:, 0], out[:, :1] ** [0, 2, 4] @ k], 1)

# --- bonnet ----------------------------------------------------------------
sz = Y(-.812, -1.835, 30)
seam = ab(np.stack([seam_x(sz), sz], 1))
inner = ah([(.560, .690), (.450, .640), (.372, .612), (.352, .580), (.340, .548)])
rear_z = lambda x: -1.035 + .24 * x * x + .66 * x ** 4
bx = Y(-1, 1, 27)
rear_line = np.stack([bx * .704, rear_z(bx * .704)], 1)
edge = bonnet_skin.back(np.concatenate([seam[1:], inner]))
lip = bonnet_skin.back(ah(np.stack([bx * .338, .548 + 0 * bx], 1)))
bonnet = Polygon(P(rear_line, edge, lip[::-1][1:-1], (edge * [-1, 1])[::-1])).buffer(0)
to_lid = lambda poly, skin, chart: Polygon(chart.back(skin(*ring(tidy(poly).exterior, .02).T)))
from_wall = lambda poly, s=1: Polygon(bonnet_skin.back(wall(*ring(tidy(poly).exterior, .015).T)) * [s, 1])
mouth = to_lid(grille(.004), ahead, bonnet_skin)
hood = bonnet.difference(unary_union([from_wall(lamp), from_wall(lamp, -1)]).buffer(.0035)).buffer(0)
hood = hull(hood)
creases = np.array([(s * (crease_x(z) + d), z) for z in np.arange(-1.84, -.86, .06) for d in (-.05, -.022, -.007, .007, .022, .05) for s in (-1, 1)])
nose_line = crest(bonnet_skin, Y(-.44, .44, 23), -1.70, -2.10)
folds = P(near(nose_line, -.075, -.050, -.030, -.014, 0, .014, .030, .050))
panel(PAINT, bonnet_skin, shrink(hood).difference(mouth), .10, extra=P(creases, folds), clear=.020, depth=.014, roll=.0025)

# --- front wings -----------------------------------------------------------
foot = np.array([[-.735, .966]])
wing_top = np.concatenate([fl(foot), seam])
a0 = arch(0, 0, 60)
cut = a0[(a0[:, 1] >= .5455) | (a0[:, 0] > ARCHES[0][0])]
low = np.stack([Y(wall.back(ah([(.340, .548)]))[0, 0], cut[0, 0], 16), .5485 + 0 * Y(0, 1, 16)], 1)
wing = Polygon(P(wall.back(fl(hinge)), wall.back(fl([(-.705, .936)])), wall.back(wing_top)[:], wall.back(inner), low[1:-1], cut[:-1], [(ARCHES[0][0] + ARCHES[0][2], SILL)])).buffer(0)
wing = hull(wing).difference(lamp.buffer(.0035))
shoulder = lambda s: np.array([(z, float(line_y(z)) + d) for z in s for d in (-.05, -.022, 0, .022, .05)])
for g in getattr(wing, 'geoms', [wing]):
    if g.area > 4e-4:
        tops = np.array([(s, v) for s in np.arange(-2.25, -.80, .055) for v in np.arange(.60, .90, .035)])
        panel(PAINT, wall, shrink(g), .025, mirror=True, extra=P(flares(0), hexes(-.92, -.70, .84, 1.06, .013)), clear=.017)

# --- cabin shell -----------------------------------------------------------
windscreen = rounded(P([(x, -.900 + .19 * x * x + .60 * x ** 4) for x in Y(-.60, .60, 17)], [(.652, -.715), (.655, -.640), (.625, -.470), (.590, -.330), (.560, -.225), (.540, -.185)], [(x, -.186 + .05 * x * x) for x in Y(.50, -.50, 11)], [(-.540, -.185), (-.560, -.225), (-.590, -.330), (-.625, -.470), (-.655, -.640), (-.652, -.715)]), .030)
backlight = rounded(P([(x, 1.146 - .02 * x * x) for x in Y(-.48, .48, 9)], spline([(.515, 1.150), (.553, 1.180), (.580, 1.245), (.590, 1.310), (.584, 1.375), (.563, 1.417)], 16), [(x, 1.628 - .30 * x * x - 1.15 * x ** 4) for x in Y(.545, -.545, 19)], spline([(-.563, 1.417), (-.584, 1.375), (-.590, 1.310), (-.580, 1.245), (-.553, 1.180), (-.515, 1.150)], 16)), .050)
def on_crown(poly):
    return crown.back(above(*ring(tidy(poly).exterior, .03).T))
q0, q1 = -np.pi / 2 * .25 - .36, .90 + np.pi / 2 * .25 + .36
HIGH = 1.375
deck_corner = np.array([[.612, 1.468]])
C0, C1 = wall.back(fl([(1.1775, .962)]))[0], wall.back(ab(deck_corner))[0]
C_line = wall(*(C0[None] + (C1 - C0)[None] * Y(0, 1, 12)[:, None]).T)
def half(poly):
    uv = on_crown(poly)
    return Polygon(uv).buffer(0)
glass_mid = lambda z0, z1: crown.back(ab([(.50, z0), (.02, z1)]))
door_top = P(frame_front, frame_rear[1:])
door_top = door_top + 0
under_shell = P([(q0, 1.10)], glass_mid(-.62, -.70)[::-1], crown.back(wall(*wall.back(fl([(-.7352, .966), (-.705, .936)])).T)), crown.back(fl(door_top)), crown.back(C_line[1:]), glass_mid(1.34, 1.45), [(q1, 1.14)])
shell = Polygon(P(under_shell, [(q1, HIGH), (q0, HIGH)])).buffer(0)
for pane in (windscreen, backlight):
    right = pane.intersection(box(-.0005, -2, 2, 3))
    shell = shell.difference(half(right).buffer(.0005))
lo, hi = shell.bounds[1], shell.bounds[3]
for g in getattr(shell, 'geoms', [shell]):
    if g.area > 1e-3:
        g = g.intersection(box(q0, 0, q1, HIGH))
        grid_pts = np.array([(s, v) for s in np.arange(q0, q1, .05) for v in np.arange(1.0, HIGH, .045)])
        panel(PAINT, crown, g, .055, mirror=True, depth=0, extra=grid_pts)
rim = crown(Y(q0, q1, 80), [HIGH - .005] * 80)[:, [0, 2]]
cap = Polygon(P(rim, rim[::-1] * [-1, 1])).buffer(0).difference(unary_union([windscreen, backlight]))
panel(PAINT, above, cap, .10, depth=0, extra=P(*[np.array(cap.buffer(-d).exterior.segmentize(.06).coords)[:-1] for d in (.025, .065)]), clear=.03)
# Rubber in the seam between roof and sides.
dz = Y(-.150, 1.135, 24)
run('fit-rubber', above, np.stack([.5165 + .004 * np.sin(np.pi * (dz + .15) / 1.285), dz], 1), [(-.0062, -.0006), (-.0050, .0022), (0, .0030), (.0050, .0022), (.0062, -.0006)], True)

# --- rear wings and boot ---------------------------------------------------
tz = Y(1.468, 1.955, 14)
boot_top = ab(np.stack([np.interp(tz, [1.468, 1.60, 1.75, 1.955], [.612, .618, .624, .622]), tz], 1))
ty = Y(.945, .598, 10)
boot_low = be(np.stack([np.interp(ty, [.598, .66, .73, .83, .945], [.527, .541, .565, .600, .620]), ty], 1))
boot_edge = np.concatenate([boot_top, boot_low])
a1 = arch(1, 0, 60)
top_at = .584
cut = a1[(a1[:, 1] >= top_at) | (a1[:, 0] < ARCHES[1][0])]
end = wall.back(boot_low[-1:])[0]
low = np.stack([Y(cut[-1, 0], end[0], 18), np.interp(Y(0, 1, 18), [0, .5, 1], [top_at + .001, .5915, .5975])], 1)
quarter = Polygon(P(wall.back(fl(shut[::-1])), wall.back(C_line[1:]), wall.back(boot_edge)[1:], low[::-1][1:], cut[::-1][1:-1], [(ARCHES[1][0] - ARCHES[1][2], SILL)])).buffer(0)
quarter = hull(quarter)
# The pillar carries on under the shell, so leave no gap there.
over = Polygon(P(wall.back(C_line) + [0, .004], (wall.back(C_line) - [0, .010])[::-1])).buffer(0)
qp = unary_union([shrink(quarter), over.intersection(box(C0[0] + .004, 0, C1[0] - .004, 3))]).buffer(0)
qp = hull(qp).difference(tail.buffer(.0030))
tops = np.array([(s, v) for s in np.arange(1.22, 2.25, .055) for v in np.arange(.62, 1.10, .040)])
for g in getattr(qp, 'geoms', [qp]):
    if g.area > 4e-4:
        panel(PAINT, wall, g, .025, mirror=True, extra=P(flares(1), hexes(TAIL[:, 0].min() - .05, TAIL[:, 0].max() + .02, .86, 1.03, .014)), clear=.017)
glass_foot = lambda x: 1.6315 - .30 * x * x - 1.15 * x ** 4
fx = bx * .570
front_line = np.stack([fx, glass_foot(fx)], 1)
e = deck_skin.back(boot_edge)
bottom = deck_skin.back(be(np.stack([bx * .524, .598 + 0 * bx], 1)))
boot = Polygon(P(front_line, [(.592, 1.440)], e, bottom[::-1][1:-1], (e * [-1, 1])[::-1], [(-.592, 1.440)])).buffer(0)
boot = hull(boot)
tail_on = lambda s: Polygon(deck_skin.back(wall(*ring(tidy(tail).exterior, .015).T)) * [s, 1])
recess = rounded([(-.302, .604), (.302, .604), (.302, .866), (-.302, .866)], .030)
recess_lid = to_lid(recess, behind, deck_skin)
lidp = hull(shrink(boot)).difference(unary_union([tail_on(1), tail_on(-1)]).buffer(.0030))
lidp = hull(lidp).difference(recess_lid)
lip_line = crest(deck_skin, Y(-.60, .60, 31), 1.80, 2.10)
corner = hexes(.43, .64, 1.76, 2.10, .017)
ribbon = hexes(-.43, .43, 1.70, 2.20, .018)
ribbon = ribbon[np.abs(ribbon[:, 1] - np.interp(ribbon[:, 0], *lip_line.T)) < .058]
folds = P(ribbon, corner, corner * [-1, 1])
panel(PAINT, deck_skin, lidp, .085, extra=folds, clear=.020, depth=.014, roll=.0025)
# Pressed hollow for the plate, deepest under the handle.
def sunk(x, y):
    p = behind.f(x, y)
    t = np.minimum(smooth((.302 - np.abs(x)) / .040), smooth((.866 - y) / .040)) * smooth((y - .604) / .050)
    p[:, 2] -= .026 * t
    return p
hollow = Skin(sunk, [0, 0, 1])
gx = np.r_[Y(-.304, -.260, 7), Y(-.20, .20, 5), Y(.260, .304, 7)]
gy = np.r_[Y(.602, .656, 7), .72, .79, Y(.824, .868, 7)]
grid(PAINT, [hollow.at(np.stack([gx, k + 0 * gx], 1), -.0004) for k in gy], hint=[0, 0, 1])
bar = np.stack([Y(-.262, .262, 19), .8315 + 0 * Y(0, 1, 19)], 1)
run('fit-plastic', behind, bar, [(-.0205, -.024), (-.0195, -.004), (-.013, .0045), (0, .0065), (.013, .0035), (.0205, -.006), (.0210, -.024)])
for s in (-1, 1):
    rbox('fit-white', [s * .105, .8095, 1.999], [.050, .006, .016], .002, seg=1)

# --- dark strips under every shut line -------------------------------------
def under(skin, points, w=.011, depth=.0115, mirror=True):
    run('fit-void', skin, points, [(-w, -depth), (w, -depth)], mirror, False)
panel(PAINT, above, Polygon([(.657, -.800), (.680, -.776), (.704, -.752), (.735, -.735), (.735, -.655), (.664, -.650), (.657, -.710)]), .02, h=.0010, mirror=True, depth=0)
panel(PAINT, above, box(.685, -.830, .745, -.700), .02, h=-.0045, mirror=True, depth=0)
run(PAINT, wall, wall.back(C_line), [(-.022, -.0022), (.022, -.0022)], True, False)
under(flank, P(hinge[::2], [(-.640, .940)]))
under(flank, frame_front[2:]); under(flank, frame_rear)
under(flank, P([(B(1.352), 1.352)], post[1:])); under(flank, shut)
under(wall, wall.back(wing_top)[1:]); under(wall, wall.back(boot_edge)[1:])
under(wall, wall.back(inner)[1:])
under(flank, np.stack([Y(-.70, .85, 14), SILL + 0 * Y(0, 1, 14)], 1))
under(above, rear_line[1:-1] + [0, -.001], .012, .014, False)
under(above, front_line, .010, .012, False)
under(flank, [(-.735, .966), (-.705, .936), (-.675, .905)], .006, .008)

# --- cowl and big panes ----------------------------------------------------
ws = lambda x: -.900 + .19 * x * x + .60 * x ** 4
cx = Y(-1, 1, 31) * .700
rows = []
for t in Y(0, 1, 6):
    z = rear_z(cx) * (1 - t) + np.minimum(ws(cx) + .012, -.700) * t
    p = above(cx, z)
    p[:, 1] -= .0085 * (1 - .75 * t)
    rows.append(p)
grid('fit-plastic', rows, hint=[0, 1, 0])
for k in range(24):
    x = -.31 + k * .0125
    for s in ((-1, 1) if k < 23 else (1,)):
        p = above(np.array([x - .12 if s < 0 else x + .30]), rear_z(np.array([x - .12 if s < 0 else x + .30])) + .055)[0]
        rbox('fit-void', p + [0, -.0045, 0], [.0065, .003, .040], .001, seg=1)
for pane in (windscreen, backlight):
    panel('Glass', above, tidy(pane.buffer(-.006)), .13, h=-.0035, depth=0)
    band('fit-rubber', above, pane, [(.010, -.006), (.0092, .0010), (.005, .0032), (-.003, .0034), (-.011, .0016), (-.0125, -.007)], step=.030)

# --- bumpers ---------------------------------------------------------------
class Bumper(Skin):
    """A section swept along `path`. `mid` belongs to the face, `end` to the side."""
    def __init__(self, path, mid, end, s0, s1, sign):
        p = np.array(path, float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        q = np.concatenate([(p * [-1, 1])[::-1][:-1], p])
        self.t = np.r_[-s[::-1][:-1], s]
        self.line = CubicSpline(self.t, q)
        mid, end = np.array(mid, float), np.array(end, float)
        v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]
        self.v, self.high = v, v[-1]
        self.mid, self.end = PchipInterpolator(v, mid), PchipInterpolator(v, end)
        self.s, self.s0, self.s1, self.sign = s[-1], s0, s1, sign
        super().__init__(self.lift, [0, 0, sign])
    def lift(self, s, v):
        k = smooth((np.abs(s) - self.s0) / (self.s1 - self.s0))[:, None]
        w = np.clip(v, 0, self.high)
        o = self.mid(w) * (1 - k) + self.end(w) * k
        p, d = self.line(s), unit(self.line(s, 1))
        n = np.stack([-d[:, 1], d[:, 0]], 1) * self.sign
        q = p - n * o[:, :1]
        return np.stack([q[:, 0], o[:, 1], q[:, 1]], -1)
    def normal(self, uv):
        # Outward is away from the car, whichever way the corner turns.
        uv = np.asarray(uv, float)
        e = 1e-4
        n = unit(np.cross(self.f(uv[:, 0] + e, uv[:, 1]) - self.f(uv[:, 0] - e, uv[:, 1]), self.f(uv[:, 0], uv[:, 1] + e) - self.f(uv[:, 0], uv[:, 1] - e)))
        d = unit(self.line(uv[:, 0], 1))
        out = np.stack([-d[:, 1], 0 * d[:, 0], d[:, 0]], 1) * self.sign
        ref = np.where(((n * out).sum(1) * 1.)[:, None] < 0, -1, 1)
        return n * ref
    def at_y(self, y, s):
        """The place on the section where it stands at height y."""
        g = Y(0, self.high, 160)
        h = self.f(np.full(160, float(s)), g)[:, 1]
        return float(np.interp(-y, -h, g))
    def x_to_s(self, x):
        g = Y(0, self.s, 300)
        return float(np.interp(x, self.line(g)[:, 0], g))
def sweep(front, side_z):
    return P(front, [(float(side_x(np.array(.50), np.array(z))) + .004, z) for z in side_z])
FB = Bumper(sweep([(0, -2.1185), (.15, -2.1160), (.30, -2.1060), (.40, -2.0930), (.50, -2.0680), (.58, -2.0300), (.64, -1.9790), (.690, -1.9080), (.725, -1.8250)], [-1.72, -1.62, -1.52, -1.42]),
    [(.100, .5450), (.080, .5400), (.050, .5270), (.024, .5080), (.008, .4850), (.001, .4600), (0, .4350), (.004, .4100), (.013, .3900), (.023, .3750), (.030, .3500), (.034, .3200), (.036, .2900), (.035, .2650), (.038, .2400), (.048, .2200), (.078, .2110)],
    [(.0120, .5455), (.0040, .5420), (.0005, .5270), (0, .5080), (0, .4850), (.0002, .4600), (.0012, .4350), (.0032, .4100), (.0055, .3900), (.0076, .3750), (.0104, .3500), (.0140, .3200), (.0180, .2900), (.0225, .2650), (.0280, .2400), (.0370, .2150), (.0600, .2030)], .46, 1.02, -1)
RB = Bumper(sweep([(0, 2.1185), (.20, 2.1160), (.35, 2.1080), (.45, 2.0940), (.55, 2.0650), (.63, 2.0230), (.695, 1.9680), (.745, 1.8980), (.780, 1.8170)], [1.70, 1.60, 1.50, 1.38]),
    [(.104, .5950), (.078, .5905), (.044, .5760), (.018, .5530), (.004, .5230), (0, .4900), (0, .4600), (.005, .4300), (.014, .4000), (.028, .3700), (.048, .3400), (.074, .3100), (.104, .2840), (.140, .2630), (.180, .2520)],
    [(.0120, .5880), (.0040, .5850), (.0005, .5700), (0, .5480), (0, .5230), (0, .4900), (.0006, .4600), (.0020, .4300), (.0045, .4000), (.0080, .3700), (.0120, .3400), (.0165, .3100), (.0215, .2820), (.0290, .2500), (.0520, .2180)], .46, 1.08, 1)
def bumper_shape(b, which):
    c = ARCHES[which][0]
    a = arch(which, 0, 200, .15)
    a = a[a[:, 0] < c] if which == 0 else a[a[:, 0] > c]
    a = a[np.argsort(a[:, 1])]
    g = Y(.6, b.s, 200)
    z = b.line(g)[:, 1]
    order = np.argsort(z)
    out = []
    for v in Y(0, b.high, 30):
        s = b.s - .12
        for _ in range(12):
            y = float(b.f(np.array([s]), np.array([v]))[0, 1])
            s = float(np.interp(np.interp(y, a[:, 1], a[:, 0]), z[order], g[order]))
        out.append((s, v))
    out = np.array(out)
    return Polygon(P(out, (out * [-1, 1])[::-1])).buffer(0)
front_bumper, rear_bumper = bumper_shape(FB, 0), bumper_shape(RB, 1)
def on_bumper(b, pts):
    return np.array([(np.sign(x) * b.x_to_s(abs(x)), b.at_y(y, b.x_to_s(abs(x)))) for x, y in pts])
slot = rounded(on_bumper(FB, P([(x, .3700) for x in Y(-.415, .415, 21)], [(.440, .335), (.425, .300), (.405, .279)], [(x, .2760) for x in Y(.39, -.39, 19)], [(-.405, .279), (-.425, .300), (-.440, .335)])), .012)
fog = lambda s: Polygon(on_bumper(FB, [(s * (.552 + .088 * np.cos(a) * (1 + .10 * np.sin(a))), .331 + .0390 * np.sin(a) + .008 * np.cos(a)) for a in Y(0, 2 * np.pi, 33)[:-1]]))
rows = lambda b, vs: np.array([(s, v) for s in np.arange(-b.s, b.s, .055) for v in vs])
panel(PAINT, FB, front_bumper.difference(unary_union([slot, fog(1), fog(-1)])), .06, extra=P(rows(FB, [.012, .030, .055, .080, .105, .130, .150, .168, .185]), hexes(-1.3, 1.3, .205, FB.high, .023)), clear=.016, depth=.016, roll=.003, thin=True)
panel(PAINT, RB, rear_bumper, .065, extra=rows(RB, [.014, .034, .060, .085, .115, .150, .185, .220, .255, .295, .335, .375]), clear=.018, depth=.016, roll=.003, thin=True)
# Behind the slot: darkness and the blades across it.
panel('fit-void', FB, slot.buffer(.02), .08, h=-.055, depth=0)
sv = [FB.at_y(y, .2) for y in (.350, .324, .298)]
for v in sv:
    s = Y(-.452, .452, 25)
    run('fit-bumper', FB, np.stack([s, v + 0 * s], 1), [(-.0065, -.034), (-.0060, -.012), (0, -.009), (.0060, -.012), (.0065, -.034)])
for x in (-.235, 0, .235):
    s = FB.x_to_s(abs(x)) * np.sign(x)
    w = .0085 if x else .024
    look = 'fit-bumper' if x else PAINT
    run(look, FB, np.array([(s, v) for v in Y(sv[0] - .034, sv[2] + .030, 7)]), [(-w, -.030), (-w * .9, -.011), (0, -.008), (w * .9, -.011), (w, -.030)], caps=False)
for s in (1, -1):
    f = fog(s)
    panel('fit-plastic', FB, f.buffer(.002), .03, h=-.013, depth=0)
    band('fit-plastic', FB, f, [(-.0005, -.001), (-.004, -.004), (-.007, -.012)], step=.02)
    panel('fit-fog', FB, tidy(f.buffer(-.0075)), .018, h=-.0085, depth=.004, roll=.002, dome=.36)
# The number plate stands on the front face; the sheet behind closes the nose.
for y0, s0_, s1_ in ((.5470, wall.back(ah([(.001, .547)]))[0, 0], -1.615), (.5920, 1.565, wall.back(be([(.001, .592)]))[0, 0])):
    line = np.stack([Y(s0_, s1_, 40), np.interp(Y(s0_, s1_, 40), [1.40, 1.9], [y0 - .006, y0]) if s1_ > 0 else y0 + 0 * Y(0, 1, 40)], 1)
    run('fit-void', wall, line, [(-.018, -.0135), (.018, -.0135)], True, False)

# --- head lamps ------------------------------------------------------------
# A clear cover would hide its own reflector here, so the bowls lie in the lens.
mid = np.array(lamp.centroid.coords[0])
split = lambda y: np.interp(y, [.58, .67, .78], [-1.812, -1.832, -1.866])
corner = wall.back(ah([(.605, .67)]))[0, 0]
def dish(look, skin, poly, spacing, h=0., mirror=True, k=.36, forward=-1):
    """A lens with the normals of a shallow dome over the whole outline."""
    poly = tidy(poly)
    pts, tri, _ = mesh2d(poly, spacing)
    x0, y0, x1, y1 = poly.bounds
    uv = np.stack([(pts[:, 0] - (x0 + x1) / 2) / (x1 - x0) * 2, (pts[:, 1] - (y0 + y1) / 2) / (y1 - y0) * 2], 1)
    n = skin.normal(pts)
    side = np.cross([0, 1., 0], n) * forward * -1
    side = unit(side)
    rise = unit(np.cross(n, side)); rise *= np.sign(rise[:, 1:2])
    # u grows towards the back of the car along the wall.
    along = skin.out(pts, np.tile([1., 0], (len(pts), 1)))
    add(look, skin.at(pts, h), unit(n + along * uv[:, :1] * k + rise * uv[:, 1:] * k), tri, mirror)
ls0, lv0, ls1, lv1 = lamp.bounds
panel('fit-lens', wall, tidy(lamp.buffer(-.0010)), .020, h=.0015, depth=.016, roll=.003, mirror=True)
inner_lamp = lamp.buffer(-.0055).intersection(box(ls0, 0, corner - .0022, 2))
outer_lamp = lamp.buffer(-.0055).intersection(box(corner + .0022, 0, ls1, 2))
bowl = lambda g, r: tidy(hull(g).buffer(-r).buffer(r, quad_segs=8))
dish('fit-headlamp', wall, bowl(inner_lamp, .022), .020, .0024)
dish('fit-white', wall, bowl(outer_lamp, .020), .018, .0024)
band('fit-rubber', wall, lamp, [(.0030, -.010), (.0026, -.0005), (.0004, .0002), (-.0010, -.004)], True, .02)

# --- grille ----------------------------------------------------------------
gr = grille()
panel('fit-void', ahead, gr.buffer(.006), .06, h=-.030, depth=0)
band('fit-chrome', ahead, gr, [(.0060, -.004), (.0052, .0030), (.0010, .0058), (-.0050, .0050), (-.0088, .0015), (-.0095, -.026)], step=.018)
for s in (-1, 1):
    pillar = np.stack([s * np.interp(Y(.5905, .7185, 7), [.59, .72], [.110, .174]), Y(.5905, .7185, 7)], 1)
    run('fit-chrome', ahead, pillar, [(-.0062, -.022), (-.0056, .0022), (0, .0052), (.0056, .0022), (.0062, -.022)], caps=False)
for k in range(-6, 7):
    t = k / 6.6
    a = np.stack([np.interp(Y(.594, .716, 6), [.59, .72], [.106, .168]) * t, Y(.594, .716, 6)], 1)
    run('fit-bumper', ahead, a, [(-.0046, -.026), (-.0034, -.007), (0, -.0045), (.0034, -.007), (.0046, -.026)], caps=False)
for k in range(5):
    y = .6085 + k * .0220
    x0 = np.interp(y, [.59, .72], [.118, .182])
    x1 = np.interp(y, [.592, .604, .628, .660, .688, .706], [.262, .294, .315, .329, .334, .326])
    for s in (-1, 1):
        run('fit-bumper', ahead, np.stack([s * Y(x0, x1, 7), y + 0 * Y(0, 1, 7)], 1), [(-.0052, -.026), (-.0040, -.0085), (0, -.0050), (.0040, -.0080), (.0052, -.024)], caps=False)
# A small bright badge over the grille and on the boot, without a maker's sign.
def badge(skin, c, w, h):
    ov = lambda k: Polygon([(c[0] + k * w * np.cos(a), c[1] + k * h * np.sin(a)) for a in Y(0, 2 * np.pi, 33)[:-1]])
    band('fit-chrome', skin, ov(1), [(.002, -.002), (.0015, .0035), (-.0015, .0048), (-.0045, .0030), (-.0050, -.001)], step=.008)
    panel('fit-plastic', skin, ov(.93), .02, h=.0015, depth=0)
    wing_ = [(-.62, .25), (-.22, .10), (0, -.42), (.22, .10), (.62, .25)]
    run('fit-chrome', skin, np.array([(c[0] + a * w, c[1] + b * h) for a, b in wing_]), [(-.0026, .001), (-.0018, .0042), (.0018, .0042), (.0026, .001)])
badge(bonnet_skin, (0, -1.925), .0330, .0180)
badge(behind, (0, .9105), .0310, .0150)

# --- tail lamps ------------------------------------------------------------
part = lambda z: .8285 + 0 * z
ts0, tv0, ts1, tv1 = tail.bounds
vm = wall.back(be([(.55, .826)]))[0, 1]
panel('fit-plastic', wall, tail.buffer(-.001), .035, h=-.002, depth=.014, roll=.0025, mirror=True)
up = bowl(tail.buffer(-.0045).intersection(box(ts0, vm + .0022, ts1, 2)), .004)
dn = bowl(tail.buffer(-.0045).intersection(box(ts0, 0, ts1, vm - .0022)), .004)
sm = wall.back(be([(.598, .85)]))[0, 0]
dish('fit-red', wall, dn, .024, .0030, k=.25)
dish('fit-white', wall, hull(up.intersection(box(sm + .0015, 0, ts1, 2))), .022, .0030, k=.25)
dish('fit-smoke', wall, hull(up.intersection(box(ts0, 0, sm - .0015, 2))), .022, .0030, k=.25)

# --- sill, wheel wells, floor ----------------------------------------------
sill = Polygon([(ARCHES[0][0] + ARCHES[0][2], .196), (ARCHES[1][0] - ARCHES[1][2], .196), (ARCHES[1][0] - ARCHES[1][2], SILL - .0025), (ARCHES[0][0] + ARCHES[0][2], SILL - .0025)])
panel(PAINT, flank, sill, .09, mirror=True, depth=.03, roll=.004, extra=np.array([(z, y) for z in np.arange(-.88, .90, .08) for y in (.215, .25, .28)]), fold=PAINT)
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    q = arch(w, .0, 34, .205)
    outer, lipq = flank.at(q, -.004), flank.at(arch(w, .010, 34, .205), -.020)
    centre = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1)
    n = centre - outer; n[:, 0] = 0
    grid(PAINT, [flank.at(q, .0004), outer, lipq], True, np.stack([flank.normal(q), unit(n), unit(n)]))
    low_ = lipq
    inner_ = low_.copy(); inner_[:, 0] = .44
    n = centre - low_; n[:, 0] = 0
    grid('fit-void', [low_, inner_], True, np.stack([unit(n)] * 2))
    inside = Skin(lambda z, y: np.stack([np.full_like(z, .44), y, z], -1), [1, 0, 0])
    panel('fit-void', inside, Polygon([(p[2], p[1]) for p in inner_]), .4, depth=0, mirror=True)
def slab(look, x0, x1, z0, z1, y, mirror=False):
    grid(look, [[(x0, y, z0), (x0, y, z1)], [(x1, y, z0), (x1, y, z1)]], mirror, np.tile([0, -1, 0.], (2, 2, 1)))
slab('fit-void', -.44, .44, -1.98, 1.93, .235)
slab('fit-void', .44, .735, ARCHES[0][0] + .362, ARCHES[1][0] - .338, .200, True)
slab('fit-void', .44, .640, -1.90, ARCHES[0][0] - .362, .222, True)
slab('fit-void', .44, .700, ARCHES[1][0] + .338, 1.88, .262, True)
# Rubber flaps, exhaust.
rbox('fit-rubber', [.715, .215, -.868], [.150, .215, .008], .003, rot('x', .14), mirror=True, seg=1)
rbox('fit-rubber', [.725, .235, 1.628], [.150, .230, .008], .003, rot('x', -.16), mirror=True, seg=1)
tube('fit-pipe', [(-.05, .195, -.8), (-.05, .19, .6), (-.20, .20, 1.10), (-.36, .235, 1.60), (-.385, .232, 1.85), (-.39, .222, 2.045)], .020, 12)
lathe('fit-void', [-.3902, .2218, 2.0460], [0, -.05, 1], [(0, .0005), (.0160, .0005)], 14)
tube('fit-pipe', [(-.12, .262, 1.72), (-.16, .262, 1.72), (-.60, .262, 1.72), (-.64, .262, 1.72)], [.05, .075, .075, .05], 14)

# --- trim ------------------------------------------------------------------
def oval(cz, cy, a, b, e=2.4, n=36):
    t = Y(0, 2 * np.pi, n + 1)[:-1]
    s = lambda k: np.sign(k) * np.abs(k) ** (2 / e)
    return Polygon(np.stack([cz + a * s(np.cos(t)), cy + b * s(np.sin(t))], 1))
for cz, cy in ((.050, .8020), (.972, .8290)):
    o = oval(cz, cy, .083, .0360)
    band('fit-plastic', flank, o, [(.0008, -.001), (.0006, .0040), (-.003, .0062), (-.0075, .0045), (-.0095, -.004)], True, .02)
    panel('fit-void', flank, o.buffer(-.004), .03, h=.0008, depth=0, mirror=True)
    flap = o.buffer(-.0075).intersection(box(-3, cy - .007, 3, 3))
    panel('fit-plastic', flank, tidy(flap), .02, h=.0072, depth=.006, roll=.002, mirror=True)
c = flank.at(np.array([[.103, .7850]]), .001)[0]
lathe('fit-steel', c, [1, .1, 0], [(0, .0030), (.0060, .0026), (.0075, .0)], 14, True)
panel('fit-flasher', flank, oval(-.910, .742, .0420, .0165, 2.1, 28), .012, h=.0070, depth=.007, roll=.0025, mirror=True, dome=.35)
band('fit-plastic', flank, oval(-.910, .742, .0435, .0180, 2.1, 28), [(.0010, -.001), (.0004, .0030), (-.0015, .0034), (-.0025, .001)], True, .014)
# Fuel flap on the right.
flap = rounded([(1.541, .782), (1.715, .782), (1.715, .905), (1.541, .905)], .020)
band('fit-void', flank, flap, [(.0016, .0006), (-.0016, .0006)], step=.03)

# Door mirrors.
base = flank.at(np.array([[-.530, .972]]), 0)[0]
sail = Polygon([(-.600, belt(-.6) + .004), (-.553, .982), (-.478, 1.045), (-.474, belt(-.47) + .004)])
panel('fit-plastic', flank, sail, .05, h=.004, depth=.006, roll=.002, mirror=True, thin=True)
tube('fit-plastic', [base + [-.010, -.004, .006], base + [.030, -.002, .000], base + [.066, .004, -.004]], [.032, .025, .024], 12, True)
turn = rot('y', -.17)
centre = np.array([base[0] + .134, 1.004, -.505])
def pod(q):
    # Rounded to the wind, a little lower at the outer end.
    k = np.clip((-q[..., 2] + .010) / .058, 0, 1)
    s = 1 - .42 * k ** 2
    drop = -.10 * np.clip(q[..., 0], 0, 1) * np.sign(q[..., 1])
    return np.stack([q[..., 0] * s, (q[..., 1] * s) * (1 + drop * 1.6), q[..., 2]], -1)
rbox('fit-plastic', centre, [.186, .114, .094], .042, turn, True, 5, pod)
rbox('fit-void', centre + turn @ [0, 0, .0455], [.158, .088, .006], .0028, turn, True, 1)
rbox('fit-mirror', centre + turn @ [0, 0, .0478], [.150, .080, .006], .0028, turn, True, 1)

def wiper(pivot, tip, blade_line):
    pivot, tip = np.array(pivot), np.array(tip)
    p0, p1 = above.at(pivot[None], .010)[0], above.at(tip[None], .018)[0]
    n = above.normal(pivot[None])[0]
    lathe('fit-plastic', p0 - n * .012, n, [(0, .026), (.009, .025), (.013, .018), (.0145, .0)], 14)
    tube('fit-plastic', [p0 + n * .006, p0 * .7 + p1 * .3 + n * .012, p1], [.0072, .0056, .0038], 7)
    a, b = np.array(blade_line, float)
    l = a + (b - a) * Y(0, 1, 11)[:, None]
    run('fit-rubber', above, l, [(-.0036, -.002), (-.0022, .010), (0, .0140), (.0022, .010), (.0036, -.002)])
    run('fit-plastic', above, l[1:-1], [(-.0042, .0130), (0, .0180), (.0042, .0130)])
wiper((-.440, -.885), (-.130, -.842), ((-.420, -.800), (.110, -.850)))
wiper((.100, -.945), (.360, -.830), ((.130, -.858), (.560, -.742)))
for x in (-.262, .262):
    lathe('fit-plastic', above.at(np.array([[x, -1.175]]), 0)[0], [0, 1, -.1], [(0, .0085), (.007, .0075), (.0105, .001)], 12)
# Aerial in the middle of the front edge of the roof.
p = above.at(np.array([[0., -.105]]), 0)[0]
lathe('fit-plastic', p, [0, 1, -.1], [(0, .020), (.008, .018), (.0115, .010), (.0135, .0)], 14)
tube('fit-steel', [p + [0, .016, 0], p + [0, .130, .205], p + [0, .260, .430]], [.0026, .0020, .0013], 6)

# «Lanos» in joined strokes on the boot lid, drawn by hand here.
S = [([[(.70, 1.35), (.30, .75), (.10, .08), (.30, .02), (.80, .10), (1.05, .30)]], 1.0),
     ([[(.75, .75), (.35, .80), (.08, .40), (.30, .02), (.68, .30), (.78, .80), (.74, .15), (1.0, .10)]], .95),
     ([[(.05, .75), (.18, .70), (.12, .02)], [(.14, .35), (.45, .80), (.66, .62), (.62, .08), (.92, .12)]], .88),
     ([[(.48, .80), (.10, .42), (.38, .02), (.76, .40), (.48, .80)]], .84),
     ([[(.70, .76), (.35, .82), (.22, .58), (.60, .32), (.50, .02), (.05, .06)]], .8)]
u, size, x0 = 0., .0330, -.340
for strokes, w in S:
    for s in strokes:
        q = spline(s, 3 * len(s)) if len(s) > 2 else np.array(s, float)
        q = np.stack([x0 - .165 + (u + q[:, 0] + .25 * q[:, 1]) * size, .6400 + q[:, 1] * size], 1)
        run('fit-chrome', behind, q, [(-.0020, .0004), (-.0016, .0032), (.0016, .0032), (.0020, .0004)], caps=False)
    u += w

LOOKS['fit-lens'] = ((.40, .42, .41), .10, .35)
LOOKS['fit-smoke'] = ((.50, .46, .44), .15, .2)
LOOKS['fit-fog'] = ((.6, .6, .5), .1, .5)
write(OUT, 'data/lanos.py', 1 / 15000)
