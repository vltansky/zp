"""Draw the seamless wear scan of city asphalt: assets/asphalt_wear.webp.

One tile covers 9.6 m, so a pixel is close to a centimetre. Red is aggregate,
green is open cracks with a faint rim of crumbled asphalt around them, blue is
binder age: patches, saw cuts, spots of oil and tar. Red and blue are
multipliers where linear 0.5 means "unchanged". Everything is synthetic: no
photo is used.

    python3 data/asphalt_wear.py assets/asphalt_wear.webp
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N, S = 1024, 2
rng = np.random.default_rng(2016)


def noise(low, high):
    """Periodic band of noise, wavelengths low..high in pixels, unit spread."""
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N)))
    band = (f > 1 / high) & (f < 1 / low)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * band).real
    return a / a.std()


def stroke(draw, points, width, ink):
    # Repeat over the borders so the tile stays seamless.
    for dx in (-N, 0, N):
        for dy in (-N, 0, N):
            p = [((x + dx) * S, (y + dy) * S) for x, y in points]
            draw.line(p, fill=ink, width=max(1, round(width * S)))


def crack(draw, x, y, angle, length, width, depth=0):
    """Asphalt tears around its stones: short kinked steps that keep a course.
    The width jumps from step to step, and stretches stay closed."""
    course, drift, gap = angle, 0, 0
    steps = int(length / 4)
    for i in range(steps):
        drift = .86 * drift + rng.normal(0, .13)
        heading = course + drift + rng.normal(0, .62)
        step = rng.uniform(2, 6.5)
        nx, ny = x + step * np.cos(heading), y + step * np.sin(heading)
        gap = gap - 1 if gap > 0 else (rng.integers(2, 9) if rng.random() < .05 else 0)
        taper = min(1, 4 * (1 - i / steps)) * (1 if depth == 0 else 1 - .5 * i / steps)
        if gap <= 0:
            stroke(draw, [(x, y), (nx, ny)], width * taper * rng.choice([.5, .75, 1, 1, 1.5, 2.1]), 255)
        x, y = nx, ny
        if depth < 3 and rng.random() < .05:
            crack(draw, x, y, course + rng.choice([-1, 1]) * rng.uniform(.5, 1.6), length * rng.uniform(.1, .42), width * .68, depth + 1)


def small(layer):
    return np.asarray(layer.resize((N, N), Image.BOX)).astype(float) / 255


def apart(cx, cy):
    return (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2


yy, xx = np.mgrid[0:N, 0:N]

# Aggregate: a fine binder texture, scattered pale chips and dark pits. Where
# the binder has worn off, the chips stand out more than on sound stretches.
chips = noise(3, 7)
ravel = np.clip(.62 + .5 * noise(60, 260), .15, 1.6)
grain = 1 + .1 * noise(2, 5) + ravel * (.62 * np.clip(chips - 1.75, 0, 1.3) - .42 * np.clip(-chips - 1.5, 0, 1.2))

layer = Image.new('L', (N * S, N * S))
pen = ImageDraw.Draw(layer)
for angle, length, width in ((.1, 1050, 1.7), (1.62, 760, 1.5), (1.45, 420, 1), (-.2, 520, 1.1), (.8, 330, .9), (2.4, 300, .9), (3.3, 380, 1), (4.5, 300, .8), (5.4, 260, .8)):
    crack(pen, *rng.uniform(0, N, 2), angle, length, width)
# Areas of fatigue cracking: ragged cell borders that die out at the rim.
warp = 4 * noise(18, 70), 4 * noise(18, 70)
fatigue = np.zeros((N, N))
for cx, cy, r, area in ((270, 690, 165, 1100), (800, 240, 120, 800), (660, 860, 90, 640)):
    seeds = rng.uniform(-r * 1.4, r * 1.4, (int(r * r * 7.8 / area), 2)) + (cx, cy)
    near = np.full((2, N, N), 1e9)
    for sx, sy in seeds:
        dx, dy = apart(sx, sy)
        d = np.hypot(dx + warp[0], dy + warp[1])
        near = np.stack([np.minimum(near[0], d), np.where(d < near[0], near[0], np.minimum(near[1], d))])
    dx, dy = apart(cx, cy)
    open_ = np.clip(1.5 * (1 - np.hypot(dx, dy) / r) + .4 * noise(14, 70), 0, 1)
    fatigue = np.maximum(fatigue, np.clip(1.35 * open_ * np.clip(1 + .3 * noise(8, 40), .3, 1.5) - .75 * (near[1] - near[0]), 0, 1))
cracks = np.clip(np.maximum(small(layer) * np.clip(1 + .35 * noise(10, 70), 0, 1.3), fatigue), 0, 1)
# A broken lip a few centimetres wide, in crumbs and only along some stretches.
halo = np.asarray(Image.fromarray((cracks * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2))).astype(float) / 255
crumbs = halo * np.clip(1 + .5 * noise(4, 16) + .3 * noise(40, 160), 0, 2.2) > .12
cracks = np.maximum(cracks, np.where(crumbs, .052, 0))

# Binder age. Broad stains come from the shader, which never repeats.
tone = np.ones((N, N))
wob = .8 * noise(12, 60)
for cx, cy, w, h, a, gain in ((330, 210, 210, 104, .05, .77), (700, 640, 120, 180, -.04, .84)):
    dx, dy = apart(cx, cy)
    u, v = dx * np.cos(a) + dy * np.sin(a), dy * np.cos(a) - dx * np.sin(a)
    d = np.maximum(abs(u) - w / 2, abs(v) - h / 2) + .6 * wob
    tone = np.where(d < 0, 1 + (gain - 1) * np.clip(-d / 2, 0, 1), tone)
    tone *= 1 - .42 * np.clip(1 - abs(d) / 2, 0, 1) * np.clip(.7 + .6 * noise(15, 80), 0, 1)
# Saw cuts are straight and thin, with the tar gone in places.
cut = Image.new('L', (N * S, N * S))
pen = ImageDraw.Draw(cut)
for x, y, a, l in ((60, 470, .045, 700), (560, 60, 1.61, 430)):
    stroke(pen, [(x, y), (x + l * np.cos(a), y + l * np.sin(a))], 2.2, 255)
tone *= 1 - .5 * small(cut) * np.clip(.6 + .7 * noise(12, 70), 0, 1)
# Oil, gum and tar: many spots of a few centimetres, some smeared blots.
ragged = noise(10, 40)
for i in range(120):
    cx, cy = rng.uniform(0, N, 2)
    big = i < 14
    r = rng.uniform(7, 17) if big else 1.2 + 4.2 * rng.random() ** 2.4
    a, squeeze = rng.uniform(0, 3.14), rng.uniform(1, 2.6)
    dx, dy = apart(cx, cy)
    u, v = dx * np.cos(a) + dy * np.sin(a), (dy * np.cos(a) - dx * np.sin(a)) * squeeze
    d = np.hypot(u, v) / r + (.3 if big else .16) * ragged
    tone *= 1 - rng.uniform(.18, .5) * np.clip((1.1 - d) * (1.6 if big else 3), 0, 1)

grain /= grain.mean()
tone /= tone.mean()
linear = np.clip(np.stack([grain * .5, cracks, tone * .5], -1), 0, 1)
srgb = np.where(linear < .0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - .055) * 255
# Lossy colour planes leak the cracks into the other two maps as pale lines.
# Coarse steps are invisible under light and keep the lossless file small.
steps = np.array([24, 64, 16])
out = np.clip(np.round(srgb / steps) * steps, 0, 255).astype(np.uint8)
Image.fromarray(out).save(sys.argv[1], lossless=True, method=6, quality=100)
