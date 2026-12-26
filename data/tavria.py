"""Build assets/tavria.glb, the ЗАЗ-1102 «Таврия» of the player and of traffic.

    pip install numpy scipy shapely
    python3 data/tavria.py [assets/tavria.glb]

Everything is modelled here from numbers; no mesh, drawing or photograph is
copied into the game. Sources and uncertainty: docs/car-tavria.md.

Metres, +X right, +Y up, the car faces -Z and stands on y = 0. Each skin is a
height field over a flat outline, so panels can be cut with real gaps and every
vertex gets the exact normal of the smooth surface instead of an averaged one.
Material names starting with `fit-` are finishes of src/carFittings.ts.
"""
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from shapely.geometry import Point, Polygon, LineString
from car_mesh import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/tavria.glb'

# --- the shape of the car --------------------------------------------------
# Read off a four-view drawing (see the docs), scaled by the 2320 mm wheelbase,
# then moved 6 mm forward so the axles match `tracks` in src/vehiclePose.ts.
SHIFT = -.006
FRONT, REAR = -1.170, 1.150
def curve(pairs, kind=PchipInterpolator, move=True):
    a = np.array(sorted(pairs), float)
    f = kind(a[:, 0] + (SHIFT if move else 0), a[:, 1])
    lo, hi = a[0, 0] + (SHIFT if move else 0), a[-1, 0] + (SHIFT if move else 0)
    dlo, dhi = f(lo, 1), f(hi, 1)
    return lambda t: np.where(t < lo, f(lo) + (t - lo) * dlo, np.where(t > hi, f(hi) + (t - hi) * dhi, f(np.clip(t, lo, hi))))

# Half width by height amidships, and how much it narrows along the car.
section = curve([(.20, .716), (.24, .724), (.32, .748), (.42, .764), (.52, .773), (.62, .7765), (.72, .7735), (.79, .762),
                 (.845, .7415), (.885, .7185), (.93, .7005), (1.05, .6485), (1.20, .5830), (1.30, .5400), (1.335, .5240), (1.37, .508)], CubicSpline, False)
taper = curve([(-1.90, .137), (-1.76, .115), (-1.63, .098), (-1.37, .068), (-1.1, .042), (-.63, .011), (-.2, .001), (0, 0), (.9, 0), (1.39, .010), (1.70, .034), (1.85, .053)])
roof_mid = curve([(-.30, 1.300), (-.2155, 1.332), (-.161, 1.3480), (.05, 1.3735), (.276, 1.3865), (.60, 1.3950), (.90, 1.3925), (1.05, 1.3780), (1.126, 1.3600), (1.2, 1.335)])
hood_mid = curve([(-1.75, .728), (-1.703, .744), (-1.60, .7745), (-1.37, .8330), (-1.096, .8805), (-.796, .9130), (-.6, .925)])
seam_x = curve([(-1.75, .640), (-1.63, .655), (-1.37, .683), (-1.1, .706), (-.632, .727), (-.4, .730)])
edge_drop = curve([(-1.75, .020), (-1.63, .036), (-1.37, .058), (-1.1, .078), (-.632, .086), (-.4, .086)])
def hood_y(x, z):
    # A nearly flat lid whose edge is folded down over the wing.
    t = np.abs(x / seam_x(z))
    return hood_mid(z) - edge_drop(z) * (.42 * t ** 2.2 + .58 * t ** 15)
def seam_y(z):
    return hood_mid(z) - edge_drop(z)
STEP = .918   # height of the edge that runs back from the rear side window
def side_x(y, z):
    """Half width. Ahead of the doors the shoulder bends in under the bonnet."""
    top = np.where(z < -.6, seam_y(np.minimum(z, -.6)), seam_y(-.6))
    # Height on the section where it reaches the width of the bonnet seam.
    want = .815 + .037 * np.clip((z + 1.7) / 1.1, 0, 1)
    k = (want - .56) / np.maximum(top - .56, .05)
    blend = np.clip((-.45 - z) / .22, 0, 1); blend = blend * blend * (3 - 2 * blend)
    s = np.where(y > .56, .56 + (y - .56) * (1 + (k - 1) * blend), y)
    # The pressed lip round each wheel opening stands a little proud.
    lip = 0
    for c, cy, a, b, e in ARCHES:
        q = (np.abs((z - c) / a) ** e + np.abs(np.maximum(y - cy, 0) / b) ** e) ** (1 / e) - 1
        lip = lip + .007 * np.exp(-(np.clip(q, 0, 9) * a / .030) ** 2)
    # Behind the rear window the pillar steps in over the wing with a crisp edge.
    soft = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    step = .009 * soft((y - STEP + .005) / .010) * soft((z - 1.33) / .13) * (1 - soft((y - 1.12) / .16)) * soft((hatch_mid(y) - .15 - z) / .07)
    return section(s) - taper(z) + lip - step
# Centre z and y, half length, height and roundness of the wheel openings.
ARCHES = [(FRONT, .272, .350, .336, 2.05), (REAR, .265, .338, .322, 2.35)]
side = Skin(lambda z, y: np.stack([side_x(y, z), y, z], -1), [1, 0, 0])

def rail_y(z):
    return roof_mid(z) - .047
def rail_x(z):
    return side_x(rail_y(z), z)
def roof_y(x, z):
    return roof_mid(z) - .034 * np.abs(x / (rail_x(z) - .016)) ** 2.5
roof = Skin(lambda x, z: np.stack([x, roof_y(x, z), z], -1), [0, 1, 0])
hood = Skin(lambda x, z: np.stack([x, hood_y(x, z), z], -1), [0, 1, 0])

screen_mid = curve([(.85, -.880), (.914, -.7960), (1.05, -.6130), (1.20, -.4060), (1.332, -.2175), (1.38, -.147)], PchipInterpolator, False)
screen_bow = lambda y: np.interp(y, [.9, 1.34], [.330, .130])
screen = Skin(lambda x, y: np.stack([x, y, SHIFT + screen_mid(y) + screen_bow(y) * x * x], -1), [0, .5, -1])

hatch_mid = curve([(1.42, 1.030), (1.355, 1.128), (1.25, 1.2905), (1.10, 1.5150), (.985, 1.6850), (.930, 1.7520), (.880, 1.7895), (.80, 1.8130), (.70, 1.8215), (.60, 1.8230), (.4, 1.823)], PchipInterpolator, False)
BOW_R = .150
def hatch_z(x, y):
    return SHIFT + hatch_mid(y) - BOW_R * x * x
hatch = Skin(lambda x, y: np.stack([x, y, hatch_z(x, y)], -1), [0, .2, 1])
def rear_edge(y):
    """Where the quarter panel turns the corner to the tailgate."""
    z = np.full_like(y, 1.4)
    for _ in range(8):
        z = hatch_z(side_x(y, z), y) - .040
    return z
def hatch_half(y):
    return side_x(y, rear_edge(y)) - .040

nose_mid = curve([(.40, -1.878), (.536, -1.812), (.744, -1.703), (.78, -1.684)], PchipInterpolator, False)
BOW_F = .170
nose = Skin(lambda x, y: np.stack([x, y, SHIFT + nose_mid(y) + BOW_F * x * x], -1), [0, .3, -1])
def fender_edge(y):
    return SHIFT + np.interp(y, [.50, .72], [-1.692, -1.618])

GAP = .0028   # half a panel gap before the rolled edge

def arch(which, grow=0., n=30, floor=None, behind=None):
    c, cy, a, b, e = ARCHES[which]
    t = np.linspace(0, np.pi, n)
    z = c - np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / e) * (a + grow)
    y = cy + np.abs(np.sin(t)) ** (2 / e) * (b + grow)
    p = np.stack([z, y], 1)
    if behind is not None:
        p = p[(y > behind) | (z > c if which == 0 else z < c)]
    if floor is not None:
        p = np.concatenate([[[p[0, 0], floor]], p, [[p[-1, 0], floor if behind is None else behind]]]) if which else np.concatenate([[[p[0, 0], floor if behind is None else behind]], p, [[p[-1, 0], floor]]])
    return p
def near_arch(which):
    return np.concatenate([arch(which, .016, 26), arch(which, .038, 18)])

def screen_edge(y):
    """Front edge of the windscreen pillar."""
    z = np.full_like(y, -.4)
    for _ in range(8):
        x = side_x(y, z)
        z = SHIFT + screen_mid(y) + screen_bow(y) * x * x + .004
    return z

SILL = .350
Y = np.linspace
# Door, with its window frame, clockwise from the lower front corner.
pillar_y = Y(.880, 1.278, 9)
door_front = [(-.592, SILL), (-.612, .40), (-.634, .50), (-.645, .62), (-.643, .74), (-.630, .835)]
door_line = [(z + .040, y) for z, y in zip(screen_edge(pillar_y) + .010 - SHIFT, pillar_y)]
top_z = Y(-.085, .470, 7)
door_top = [(z, float(rail_y(z)) - .013) for z in top_z]
door_back = [(.484, 1.20), (.503, .95), (.518, .80), (.527, .65), (.524, .50), (.515, SILL)]
door = rounded([(z + SHIFT, y) for z, y in door_front + door_line + door_top + door_back], .012)
glass_front = rounded([(z + SHIFT, y) for z, y in [(-.512, .897), (-.122, 1.272), (.10, 1.283), (.440, 1.290), (.470, .914), (0, .907)]], .016)

quarter_front = [(z + .001, y) for z, y in [(.4705, float(rail_y(.47)) - .013)] + door_back]
ry = Y(.52, float(rail_y(1.09)) - .02, 16)
quarter_back = list(zip(rear_edge(ry) - SHIFT + GAP, ry))
rear_arch = [(z - SHIFT, y) for z, y in arch(1, floor=SILL, behind=.46)]
quarter = Polygon([(z + SHIFT, y) for z, y in quarter_front] + [(z + SHIFT, y) for z, y in rear_arch] +
                  [(1.560 + SHIFT, .45)] + [(z + SHIFT, y) for z, y in quarter_back] +
                  [(z + SHIFT, float(rail_y(z)) + GAP) for z in Y(1.05, .4705, 9)])
glass_rear = rounded([(z + SHIFT, y) for z, y in [(.588, .920), (.572, 1.289), (.985, 1.291), (1.418, .992), (1.434, .934), (1.20, .926)]], .022)

fz = Y(-1.612, -.634, 12)
front_arch = [(z - SHIFT, y) for z, y in arch(0, floor=.44)]
ey = Y(.50, .70, 5)
fender = Polygon([(z + SHIFT, float(seam_y(z + SHIFT))) for z in fz] + [(z + SHIFT, y) for z, y in door_front[::-1]] +
                 [(ARCHES[0][0] + .352, SILL)] + [tuple(p) for p in arch(0)[::-1] if p[0] > FRONT or p[1] > .345] + [(ARCHES[0][0] - .352, .47)] +
                 [(float(fender_edge(y)), y) for y in ey])
# Windscreen pillar and roof rail, one strip over the door.
rail = Polygon([(z + SHIFT, y) for z, y in [(-.632, .842)]] + [(float(screen_edge(np.array([y]))[0]), y) for y in Y(.870, 1.285, 9)] +
               [(z + SHIFT, float(rail_y(z)) + GAP) for z in Y(-.20, .4695, 9)] + [(.4695 + SHIFT, 1.0), (-.3 + SHIFT, .842)]).difference(door.buffer(.0008)).buffer(0)
rail = max(rail.geoms, key=lambda g: g.bounds[3]) if rail.geom_type != 'Polygon' else rail
rail = rail.intersection(Polygon([(-2, .84), (.4695 + SHIFT, .84), (.4695 + SHIFT, 2), (-2, 2)]))

shrink = lambda p: p.buffer(-GAP, join_style='mitre')
shoulder = np.array([(z, y) for z in np.arange(-1.55, 1.5, .1) for y in (.80, .845, .885)])
panel(PAINT, side, shrink(door).difference(glass_front), .115, mirror=True, extra=shoulder)
panel(PAINT, side, shrink(quarter).difference(glass_rear), .115, mirror=True, extra=np.concatenate([near_arch(1), shoulder, np.array([(z, STEP + d) for z in np.arange(1.33, 1.76, .035) for d in (-.016, -.005, 0, .005, .016)])]), fold=PAINT)
panel(PAINT, side, shrink(fender), .11, mirror=True, extra=np.concatenate([near_arch(0), shoulder,
    np.array([(z, float(seam_y(z)) - d) for z in np.arange(-1.55, -.66, .085) for d in (.022, .055, .10)])]))
panel(PAINT, side, shrink(tidy(rail)), .06, mirror=True)

# Bonnet, with the front lip turned down over the grille.
hz = Y(-1.703 + SHIFT, -.69 + SHIFT, 13)
def hood_front(x): return SHIFT - 1.703 + .186 * x * x
def hood_back(x): return SHIFT - .872 + .335 * x * x
hx = Y(-1, 1, 25)
hf, hb = float(seam_x(-1.632)), float(seam_x(-.70))
edge_l = [(float(seam_x(z)), z) for z in Y(float(hood_front(hf)), float(hood_back(hb)), 12)]
bonnet = Polygon([(x * hf, float(hood_front(x * hf))) for x in hx] + edge_l + [(x * hb, float(hood_back(x * hb))) for x in hx[::-1]] + [(-x, z) for x, z in edge_l[::-1]])
rolls = np.array([(s * (seam_x(z) - d), z) for z in np.arange(-1.6, -.7, .09) for d in (.008, .016, .026, .040, .065, .12) for s in (-1, 1)])
panel(PAINT, hood, shrink(bonnet), .13, extra=rolls, depth=.016, roll=.003)

# Roof, header over the windscreen, and the gutter rails.
def roof_front(x): return SHIFT + screen_mid(1.337) + .130 * x * x + .010
def roof_back(x): return SHIFT + 1.120 - BOW_R * x * x
rz = Y(-.13, 1.075, 14)
rx = lambda z: float(rail_x(z)) - .016
xf, xb = rx(-.16), rx(1.08)
top = Polygon([(x * xf, float(roof_front(x * xf))) for x in Y(-1, 1, 17)] + [(rx(z), z) for z in Y(float(roof_front(xf)), float(roof_back(xb)), 14)] +
              [(x * xb, float(roof_back(x * xb))) for x in Y(1, -1, 17)] + [(-rx(z), z) for z in Y(float(roof_back(xb)), float(roof_front(xf)), 14)])
panel(PAINT, roof, top, .15, depth=0, extra=np.array([(s * (rx(z) - d), z) for z in np.arange(-.1, 1.05, .1) for d in (.035, .09) for s in (-1, 1)]))
gz = Y(float(roof_front(xf)), float(roof_back(xb)), 18)
a, b = np.array([(rx(z) - .003, z) for z in gz]), np.stack([gz, rail_y(gz) - .004], 1)
bridge(PAINT, roof.at(a, -.0003), roof.normal(a), side.at(b), side.normal(b), 4, mirror=True)
gutter = np.concatenate([[[float(screen_edge(np.array([1.296]))[0]) + .012, 1.296]], np.stack([gz, rail_y(gz) + .0005], 1)[1:],
                         [[float(rear_edge(np.array([1.304]))[0]) - .003, 1.304]]])
run('fit-plastic', side, gutter, [(-.010, -.002), (-.009, .004), (-.004, .0075), (.004, .0075), (.008, .004), (.009, -.003)], True)
# Header: from the roof edge down to the top of the windscreen seal.
wx = Y(-1, 1, 21)
a = np.array([(x * xf, float(roof_front(x * xf)) + .003) for x in wx])
TOP = lambda x: 1.3245 - .055 * np.abs(x) ** 2.2
b = np.array([(x * .532, TOP(x * .532) + .010) for x in wx])
bridge(PAINT, roof.at(a, -.0003), roof.normal(a), screen.at(b, .001), screen.normal(b), 4)
# The corner where header, gutter and pillar meet.
def plug(p, q, n):
    p, q = np.array(p), np.array(q)
    k = Y(0, 1, 6)[:, None, None]
    grid(PAINT, p[None] * (1 - k) + q[None] * k, True, np.tile(unit(np.array(n, float)), (6, len(p), 1)))
y = Y(1.300, 1.250, 5)
plug([roof.at(a[-1:])[0] * (1 - t) + screen.at(b[-1:], .001)[0] * t for t in Y(0, 1, 6)],
     [side.at(np.array([[z, float(rail_y(z)) - .003 if z > -.2 else 1.285]]))[0] for z in Y(float(gz[0]), float(screen_edge(np.array([1.285]))[0]) + .002, 6)], [.5, .8, -.3])

# Windscreen and its rubber.
LOW = lambda x: .9185 - .012 * x * x
windscreen = rounded([(x, LOW(x)) for x in Y(-.677, .677, 13)] + [(x, TOP(x)) for x in Y(.524, -.524, 11)], .03)
panel('Glass', screen, windscreen, .16, h=-.004, depth=0)
band('fit-rubber', screen, windscreen, [(-.007, -.006), (-.006, .002), (-.002, .0048), (.005, .0054), (.011, .0042), (.0165, .0005), (.019, -.014)])

# Side windows: black seals, glass set a little deeper.
for hole in (glass_front, glass_rear):
    band('fit-rubber', side, hole, [(.0075, .0005), (.0068, .0034), (.002, .0042), (-.004, .0030), (-.0095, .0005), (-.011, -.008)], True)
    panel('Glass', side, tidy(hole.buffer(-.008, join_style='mitre')), .16, h=-.0065, depth=0, mirror=True)
# A bright strip along the waist, where the winding glass meets the door.
def waist(z0, z1, y): return np.stack([Y(z0, z1, 8) + SHIFT, np.full(8, y)], 1)
run('fit-plastic', side, waist(-.375, .455, .9155), [(-.010, .001), (-.009, .007), (0, .0082), (.008, .007), (.010, .001)], True)

# Tailgate with the big window; its corners are part of the quarter panels.
GT = lambda x: 1.347 - .035 * np.abs(x / .50) ** 2.5
ty = Y(.7655, 1.308, 18)
gate = Polygon([(float(hatch_half(np.array([y]))[0]), y) for y in ty] + [(x, float(GT(x))) for x in Y(.46, -.46, 11)] + [(-float(hatch_half(np.array([y]))[0]), y) for y in ty[::-1]])
window = rounded([(-.592, .957), (0, .950), (.592, .957), (.470, 1.300), (0, 1.313), (-.470, 1.300)], .035)
panel(PAINT, hatch, shrink(gate).difference(window), .10, roll=.0035, extra=np.array([(x, y) for x in np.arange(-.62, .63, .11) for y in (.80, .845, .885, .92)]))
band('fit-rubber', hatch, window, [(.010, .0), (.009, .004), (.003, .0055), (-.005, .0045), (-.012, .0015), (-.014, -.008)])
panel('Glass', hatch, tidy(window.buffer(-.010)), .16, h=-.005, depth=0)
def corner(look, y0, y1, n, segs=5, top=False):
    y = Y(y0, y1, n)
    zy = np.stack([rear_edge(y) - .0075, y], 1)
    xy = np.stack([hatch_half(y) + .0005, y], 1)
    bridge(look, side.at(zy, .0014), side.normal(zy), hatch.at(xy), hatch.normal(xy), segs, mirror=True)
corner(PAINT, .762, 1.309, 26)
y = Y(.762, 1.309, 24)
r = np.stack([hatch_half(y) - .001, y], 1)
run('fit-void', hatch, r, [(-.014, -.010), (.014, -.010)], True, False)
x = Y(-xb, xb, 15)
b = np.array([(k, float(GT(k)) + .001) for k in x])
a = np.array([(k, float(roof_back(k)) - .003) for k in x])
bridge(PAINT, roof.at(a, -.0003), roof.normal(a), hatch.at(b, -.001), hatch.normal(b), 3)
run('fit-void', hatch, b[1:-1], [(-.02, -.010), (.03, -.010)], False, False)
# The corner where gutter, tailgate and quarter panel meet.
e = float(roof_back(xb))
plug([roof.at(a[-1:])[0] * (1 - t) + hatch.at(np.array([[float(hatch_half(np.array([1.300]))[0]) - .004, 1.300]]))[0] * t for t in Y(0, 1, 6)],
     [side.at(np.array([[z, float(rail_y(z)) - .004 - .003 * t]]))[0] for t, z in zip(Y(0, 1, 6), Y(e, float(rear_edge(np.array([1.300]))[0]), 6))], [.45, .8, .4])
# Paint behind the seam where those three edges leave a pinhole.
p = (roof.at(a[-1:])[0] + hatch.at(np.array([[float(hatch_half(np.array([1.300]))[0]) - .004, 1.300]]))[0]) / 2
rbox(PAINT, p - unit(np.array([.45, .8, .4])) * .011, [.017, .008, .017], .002, mirror=True, seg=1)

# Dark strips under every shut line.
def under(points, depth=.0115, w=.013):
    run('fit-void', side, [(z + SHIFT, y) for z, y in points], [(-w, -depth), (w, -depth)], True, False)
under(door_front[::1]); under(door_back)
under([(z, float(seam_y(z + SHIFT)) - .004) for z in fz], .012, .012)
under(door_line); under([(z, y + .001) for z, y in door_top])
hzs = Y(-1.62, -.70, 12)
run('fit-void', hood, np.array([(float(seam_x(z)) + .002, z) for z in hzs]), [(-.016, -.014), (.010, -.014)], True, False)

# Cowl with its air intake in front of the windscreen.
cx = Y(-1, 1, 25)
rows = []
for t in Y(0, 1, 5):
    z = hood_back(cx * .726) * (1 - t) + (SHIFT + screen_mid(LOW(cx * .726)) + screen_bow(.91) * (cx * .726) ** 2) * t - .012 * (1 - t)
    rows.append(np.stack([cx * .726, hood_y(cx * .726, z) - .017 + .004 * t, z], -1))
grid('fit-plastic', rows, hint=[0, 1, 0])
grid('fit-void', [[(-.727, .80, -.95), (-.727, .80, -.52)], [(.727, .80, -.95), (.727, .80, -.52)]], normal=np.tile([0, 1., 0], (2, 2, 1)))
for k in range(34):
    x = -.36 + k * .0218
    z = SHIFT - .834 + .335 * x * x
    rbox('fit-void', [x, float(hood_y(x, z)) - .013, z], [.011, .003, .048], .001, rot('x', -.13), seg=1)

# --- nose ------------------------------------------------------------------
lamp = rounded([(.368, .600), (.5725, .600), (.5725, .7275), (.386, .7330)], .006)
panel('fit-void', nose, Polygon([(-.655, .56), (.655, .56), (.64, .733), (0, .749), (-.64, .733)]), .3, h=-.030, depth=0)
panel('fit-housed', nose, lamp, .035, h=.001, roll=.002, depth=.022, mirror=True, dome=.36)
flash = rounded([(.5775, .600), (.6435, .600), (.6345, .7250), (.5775, .7272)], .003)
panel('fit-flasher', nose, flash, .03, h=.001, depth=.02, mirror=True, dome=.2)
y = Y(.600, .7250, 7)
a = np.stack([np.interp(y, [.600, .725], [.6445, .6355]), y], 1)
b = np.stack([fender_edge(y) - .004, y], 1)
bridge('fit-flasher', nose.at(a, .001), nose.normal(a), side.at(b), side.normal(b), 5, mirror=True)
# Side seam and a painted sill under and over the lamps.
run('fit-void', side, np.stack([fender_edge(Y(.56, .72, 5)) - .002, Y(.56, .72, 5)], 1), [(-.012, -.010), (.012, -.010)], True, False)
def across(look, y0, prof, x0, n=25, mirror=False, skin=nose, bend=0.):
    x = Y(-x0, x0, n)
    run(look, skin, np.stack([x, y0 + bend * x * x], 1), prof, mirror)
across(PAINT, .592, [(-.006, -.004), (-.005, .001), (.008, .002), (.022, -.004)], .643)
# The sill carries on round the corner under the flasher.
y = Y(.560, .5985, 4)
a = np.stack([np.interp(y, [.600, .725], [.6425, .6355]), y], 1)
b = np.stack([fender_edge(y) - .003, y], 1)
bridge(PAINT, nose.at(a, -.0015), nose.normal(a), side.at(b, -.001), side.normal(b), 5, mirror=True)
# Bonnet lip above the grille.
x = Y(-hf, hf, 25)
a = np.array([(k, float(hood_front(k)) + .003) for k in x])
p, n = hood.at(a, -.002), hood.normal(a)
q = nose.at(np.stack([x, .7345 - .005 * np.abs(x / hf) ** 2.7], 1), .006)
bridge(PAINT, p, n, q, nose.normal(np.stack([x, np.full(25, .73)], 1)), 3)
# Grille: five louvres, each leaning out over the shadow of the next.
for k in range(5):
    y0 = .6135 + k * .0262
    for face in ([(-.0130, -.026), (-.0060, -.013), (.0040, .0015), (.0095, .0080)], [(.0095, .0080), (.0112, .0072), (.0112, .0040), (.0085, -.026)]):
        e = np.interp(y0, [.600, .733], [.3625, .3805])
        run('fit-bumper', nose, np.stack([Y(-e, e, 17), np.full(17, y0)], 1), face)

# --- bumpers ---------------------------------------------------------------
def bumper(look, plan, top, low, foot, hint, n=46):
    """`plan` runs from one wheel opening round the corner to the middle."""
    p = np.array(plan, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    f = CubicSpline(s, p, bc_type='natural')
    # Bunch the samples in the corner.
    t = np.concatenate([Y(0, s[2], 6)[:-1], Y(s[2], s[-3], 14)[:-1], Y(s[-3], s[-1], 6)])
    at = f(t)
    d = unit(f(t, 1))
    out = np.stack([d[:, 1], -d[:, 0]], 1)
    out *= np.sign((out * at).sum(1, keepdims=True))
    out[-1] = [0, np.sign(out[-1][1])]
    m = t / s[-1]
    mark = s / s[-1]
    T, L, F = (np.interp(m, mark, v) for v in (top, low, foot))
    prof = [(-.070, T - .001), (-.022, T), (-.007, T - .0015), (-.0015, T - .006), (0, T - .014), (.0015, T - .040),
            (.0025, (T + L) / 2 + .012), (.0022, (T + L) / 2 - .012), (.0012, L + .040), (0, L + .016), (-.004, L + .006), (-.012, L), (-.030, L - .004), (-.044, L - .010),
            (-.052, L - .024), (-.062, F + .012), (-.072, F), (-.12, F)]
    rows = np.array([[(x + o[0] * a, np.broadcast_to(b, len(t))[i], z + o[1] * a) for i, ((x, z), o) in enumerate(zip(at, out))] for a, b in prof])
    full = np.concatenate([rows, rows[:, -2::-1] * [-1, 1, 1]], 1)
    grid(look, full, hint=hint)
    # Close the ends at the wheel openings.
    q = full[:, 0]
    c = q.mean(0)
    for mirror in (1, -1):
        e = np.concatenate([[c], q]) * [mirror, 1, 1]
        add(look, e, np.repeat([[0, 0, 1. if at[0][1] < 0 else -1.]], len(e), 0), [[0, i, i + 1] for i in range(1, len(q))] + [[0, len(q), 1]])
fs = lambda z, y=.47: float(side_x(np.array([y]), np.array([z]))[0]) + .008
bumper('fit-bumper', [(fs(-1.512), -1.512), (fs(-1.60), -1.60), (fs(-1.69), -1.690), (.6550, -1.752), (.606, -1.7925), (.50, -1.8150), (.30, -1.8370), (.15, -1.8440), (0, -1.8470)],
       [.492, .530, .566, .582, .586, .586, .586, .586, .586], [.375, .395, .412, .424, .428, .428, .428, .428, .428],
       [.285, .300, .318, .328, .330, .330, .330, .330, .330], [0, 0, -1])
bumper('fit-bumper', [(fs(1.492), 1.492), (fs(1.60), 1.60), (fs(1.72), 1.720), (.7000, 1.7830), (.645, 1.8210), (.52, 1.8400), (.30, 1.8550), (.15, 1.8590), (0, 1.8600)],
       [.482, .528, .584, .610, .618, .618, .618, .618, .618], [.372, .402, .428, .440, .444, .444, .444, .444, .444],
       [.325, .345, .365, .374, .376, .376, .376, .376, .376], [0, 0, 1])
# Slot under the front blade that feeds the radiator.
for k in range(3):
    x = Y(-.33, .33, 15)
    z = -1.793 + .14 * x * x + k * .004
    rows = [np.stack([x, np.full(15, .398 - k * .017 + d), z + e], -1) for d, e in ((.0045, -.002), (-.0045, -.001))]
    grid('fit-void', rows, normal=np.tile([0, 0, -1.], (2, 15, 1)))

# --- tail ------------------------------------------------------------------
panel('fit-void', hatch, Polygon([(-.70, .58), (.70, .58), (.70, .764), (-.70, .764)]), .3, h=-.024, depth=0)
panel(PAINT, hatch, rounded([(-.300, .612), (.300, .612), (.300, .7605), (-.300, .7605)], .004), .15, h=-.010)
hx0 = float(hatch_half(np.array([.69]))[0])
def lens(look, x0, x1, y0, y1, dome=.25, h=.0015, r=.003, sp=.035):
    panel(look, hatch, rounded([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r), sp, h=h, depth=.018, roll=.0015, mirror=True, dome=dome)
lens('fit-plastic', .307, .3345, .620, .7600, 0, .0)
plate = rounded([(.3365, .6225), (.5480, .6225), (.5480, .7585), (.3365, .7585)], .003)
low = rounded([(.3690, .6420), (.4530, .6420), (.4530, .6990), (.3690, .6990)], .002)
high = rounded([(.3690, .7060), (.4530, .7060), (.4530, .7400), (.3690, .7400)], .002)
panel('fit-red', hatch, plate.difference(low).difference(high), .035, h=.0015, depth=.012, roll=.0015, mirror=True, dome=.25)
panel('fit-white', hatch, low, .03, h=-.0015, depth=0, mirror=True, dome=.2)
panel('fit-red', hatch, high, .03, h=-.0065, depth=0, mirror=True, dome=.2)
lens('fit-amber', .5505, hx0 - .001, .6225, .7585, .12)
corner('fit-amber', .6225, .7585, 5, 6)
corner('fit-void', .50, .624, 3, 3)

# --- underneath ------------------------------------------------------------
for w, (c, cy, a, b, e) in enumerate(ARCHES):
    q = arch(w, .0, 26, .26, .46)
    outer = side.at(q, -.004)
    lip = side.at(arch(w, .010, 26, .26, .46), -.018)
    mid = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1)
    n = mid - outer; n[:, 0] = 0
    grid(PAINT, [side.at(q, .0005), outer, lip], True, np.stack([side.normal(q), unit(n), unit(n)]))
    q = arch(w, .010, 26, .26, .335)
    low, inner = side.at(q, -.018), side.at(q, -.018)
    inner[:, 0] = .43
    n = np.stack([np.full(len(q), 0.), cy + 0 * q[:, 1], np.full(len(q), c)], 1) - low; n[:, 0] = 0
    grid('fit-void', [low, inner], True, np.stack([unit(n)] * 2))
    wall = Polygon([(p[2], p[1]) for p in inner])
    flat = Skin(lambda z, y: np.stack([np.full_like(z, .43), y, z], -1), [1, 0, 0])
    panel('fit-void', flat, wall, .4, depth=0, mirror=True)
def slab(look, x0, x1, z0, z1, y, up=-1, mirror=False):
    grid(look, [[(x0, y, z0), (x0, y, z1)], [(x1, y, z0), (x1, y, z1)]], mirror, np.tile([0, up, 0.], (2, 2, 1)))
slab('fit-void', -.43, .43, -1.60, 1.62, .285)
slab('fit-void', .43, .715, FRONT + .35, REAR - .336, .252, mirror=True)
# Black sill between the arches.
z = Y(FRONT + .356, REAR - .340, 12)
rows = []
for y0, d in ((.356, -.012), (.350, -.0035), (.343, -.0025), (.300, -.004), (.268, -.010), (.250, -.022), (.246, -.05)):
    q = np.stack([z, np.full(12, y0)], 1)
    rows.append(side.at(q, 0) + [d, 0, 0])
grid('fit-plastic', rows, True, hint=[1, 0, 0])
tube('fit-pipe', [(-.02, .225, -1.0), (-.02, .215, .3), (-.12, .225, .9), (-.27, .245, 1.35), (-.28, .250, 1.55), (-.28, .247, 1.845)], .021, 12)
lathe('fit-void', [-.28, .247, 1.8455], [0, 0, 1], [(0, .0005), (.0165, .0005)], 14)
tube('fit-pipe', [(-.30, .275, 1.36), (-.30, .275, 1.40), (-.30, .275, 1.64), (-.30, .275, 1.68)], [.05, .075, .075, .05], 14)

# --- trim ------------------------------------------------------------------
STRIP = [(-.0185, .0005), (-.0175, .0060), (-.0125, .0098), (-.004, .0108), (.004, .0108), (.0125, .0098), (.0175, .0060), (.0185, .0005)]
strip_y = .6075
def rub(z0, z1):
    n = max(3, int((z1 - z0) / .09))
    line = np.stack([Y(z0, z1, n) + SHIFT, np.full(n, strip_y)], 1)
    run('fit-plastic', side, line, STRIP, True)
    run('fit-bumper', side, line, [(-.0045, .0106), (-.0032, .0124), (.0032, .0124), (.0045, .0106)], True)
rub(-.905, -.6505); rub(-.6385, .5205); rub(.5325, 1.366); rub(1.470, 1.700)
# Handle: a recess with a flap across it.
hz0, hy0 = .378, .796
handle = lambda a, b, r=.006: rounded([(hz0 - a, hy0 - b), (hz0 + a, hy0 - b), (hz0 + a, hy0 + b), (hz0 - a, hy0 + b)], r)
panel('fit-plastic', side, handle(.071, .0225, .008), .05, h=.006, depth=.008, roll=.002, mirror=True)
panel('fit-void', side, handle(.052, .0125), .05, h=.0084, depth=0, mirror=True)
panel('fit-steel', side, rounded([(hz0 - .050, hy0 - .002), (hz0 + .050, hy0 - .002), (hz0 + .050, hy0 + .0125), (hz0 - .050, hy0 + .0125)], .004), .05, h=.0125, depth=.004, roll=.002, mirror=True)
c = side.at(np.array([[.437, .7965]]), .0085)[0]
lathe('fit-steel', c, [1, .1, 0], [(0, .0018), (.0055, .0015), (.0068, -.001)], 12, True)
# Repeater behind the front wheel.
rep = lambda g: rounded([(-.832 - g, .552 - g), (-.772 + g, .552 - g), (-.772 + g, .577 + g), (-.832 - g, .577 + g)], .004)
panel('fit-plastic', side, rep(.004), .05, h=.004, depth=.006, mirror=True)
panel('fit-amber', side, rep(0), .02, h=.0085, depth=.005, roll=.002, mirror=True, dome=.4)
# Fuel cap, on the right side only.
c = side.at(np.array([[1.418, .6075]]), .0)[0]
n = side.normal(np.array([[1.418, .6075]]))[0]
lathe('fit-rubber', c, n, [(.030, .0045), (.034, .0075), (.040, .0070), (.0435, -.002)], 32)
lathe('fit-steel', c, n, [(0, .0125), (.022, .0120), (.029, .0100), (.031, .0040)], 32)

# Door mirrors on the black corner of the window.
sail = tidy(glass_front.intersection(Polygon([(-1, .8), (-.386, .8), (-.386, 1.4), (-1, 1.4)])).buffer(-.008))
panel('fit-plastic', side, sail, .1, h=.001, depth=.008, mirror=True)
run('fit-rubber', side, np.stack([np.full(5, -.384), Y(.925, 1.010, 5)], 1), [(-.007, -.004), (-.006, .002), (.006, .002), (.007, -.004)], True)
mz, my = -.447, .957
base = side.at(np.array([[mz, my - .010]]), 0)[0]
tube('fit-plastic', [base + [-.005, 0, 0], base + [.030, .000, .002], base + [.062, .004, .004]], [.018, .0135, .013], 10, True)
turn = rot('y', -.16)
centre = np.array([base[0] + .137, my + .006, mz - .004])
def shell(q):
    k = np.clip((-q[..., 2] - .002) / .036, 0, 1)
    s = 1 - .24 * k ** 2
    return np.stack([q[..., 0] * s, q[..., 1] * s, q[..., 2]], -1)
rbox('fit-plastic', centre, [.166, .101, .076], .030, turn, True, 5, shell)
rbox('fit-void', centre + turn @ [0, 0, .0365], [.146, .083, .005], .0024, turn, True, 1)
rbox('fit-mirror', centre + turn @ [0, 0, .0385], [.138, .075, .005], .0024, turn, True, 1)

def wiper(skin, pivot, tip, blade, arm_h=.018):
    pivot, tip = np.array(pivot), np.array(tip)
    p0, p1 = skin.at(pivot[None], .010)[0], skin.at(tip[None], arm_h)[0]
    n = skin.normal(pivot[None])[0]
    lathe('fit-plastic', p0 - n * .012, n, [(0, .024), (.008, .023), (.011, .018), (.0125, .0)], 12)
    tube('fit-plastic', [p0 + n * .006, p0 * .72 + p1 * .28 + n * .010, p1], [.0060, .0048, .0032], 6)
    line = np.array([np.array(blade[0]) + (np.array(blade[1]) - blade[0]) * t for t in Y(0, 1, 9)])
    run('fit-rubber', skin, line, [(-.0035, -.003), (-.0022, .010), (0, .0135), (.0022, .010), (.0035, -.003)])
    run('fit-plastic', skin, line[1:-1], [(-.003, .0125), (0, .0165), (.003, .0125)])
# Parked blades on the left-hand-drive side, seen from the front they lie to the right.
wiper(screen, (-.400, .925), (-.115, .966), ((-.350, .940), (.115, .972)))
wiper(screen, (.100, .912), (.385, .952), ((.150, .930), (.610, .948)))
wiper(hatch, (.180, .926), (-.075, .978), ((.140, .966), (-.265, .984)), .016)
lathe('fit-steel', hatch.at(np.array([[0, .866]]), 0)[0], hatch.normal(np.array([[0, .866]]))[0], [(0, .010), (.010, .0095), (.0125, .007), (.014, .0)], 16)
lathe('fit-void', hatch.at(np.array([[0, .866]]), .0102)[0], hatch.normal(np.array([[0, .866]]))[0], [(0, .0002), (.003, .0)], 8)
# Name in thin bright strokes on the left of the tailgate.
def stroke(points, x0, y0, s=.0225):
    p = np.array([(x0 + (u + .25 * v) * s, y0 + v * s) for u, v in points])
    run('fit-chrome', hatch, p, [(-.0030, .0), (-.0025, .0032), (.0025, .0032), (.0030, .0)])
letters = {'T': [[(0, 1), (1.1, 1)], [(.55, 1), (.55, 0)]], 'A': [[(0, 0), (.55, 1), (1.0, 1), (1.0, 0)], [(.3, .42), (1.0, .42)]],
           'V': [[(0, 1), (.35, 0), (1.05, 1)]], 'R': [[(0, 0), (0, 1), (.95, 1), (.95, .5), (.1, .5)], [(.45, .5), (1.0, 0)]], 'I': [[(0, 0), (0, 1)]]}
u = -.560
for ch, adv in zip('TAVRIA', (1.15, 1.35, 1.2, 1.3, .45, 1.3)):
    for s in letters[ch]:
        stroke(s, u, .806)
    u += adv * .0240

# --- plain wheels for the opening drive; the garage fits detailed ones -----
for z0 in (FRONT, REAR):
    for s in (-1, 1):
        c = np.array([s * .655, .272, z0])
        ax = [s, 0, 0]
        lathe('Wheel', c, ax, [(.168, .058), (.20, .072), (.235, .0765), (.258, .068), (.270, .050), (.272, .030), (.272, -.030), (.270, -.050), (.258, -.068), (.235, -.0765), (0, -.06)], 28)
        lathe('Disc', c, ax, [(0, .040), (.028, .040), (.034, .026), (.085, .022), (.110, .036), (.150, .030), (.160, .052), (.172, .060)], 24)

write(OUT, 'data/tavria.py')
