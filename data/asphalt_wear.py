"""Draw the seamless wear scan of city asphalt: assets/asphalt_wear.webp.

One tile covers 9.6 m. Red is aggregate, green is open cracks, blue is binder
age: patches, saw cuts, tar seams and stains. Red and blue are multipliers
where linear 0.5 means "unchanged". Everything is synthetic: no photo is used.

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
            for a, b in zip(p, p[1:]):
                draw.line([a, b], fill=ink, width=max(1, round(width * S * rng.uniform(.6, 1.4))))


def crack(draw, x, y, angle, length, width, depth=0):
    points, heading = [(x, y)], angle
    for i in range(int(length / 7)):
        heading += rng.normal(0, .42) + (angle - heading) * .3
        x += 7 * np.cos(heading)
        y += 7 * np.sin(heading)
        points.append((x, y))
        if depth < 2 and rng.random() < .045:
            crack(draw, x, y, angle + rng.choice([-1, 1]) * rng.uniform(.6, 1.5), length * rng.uniform(.15, .45), width * .7, depth + 1)
    for i in range(0, len(points) - 1, 6):
        taper = 1 - .6 * i / len(points)
        stroke(draw, points[i:i + 7], width * taper, 255)


def small(layer):
    return np.asarray(layer.resize((N, N), Image.BOX)).astype(float) / 255


# Aggregate: a fine binder texture, scattered pale chips and dark pits.
chips = noise(3, 7)
grain = 1 + .13 * noise(2, 5) + .09 * noise(8, 40) + .5 * np.clip(chips - 2, 0, 1) - .3 * np.clip(-chips - 1.7, 0, 1)

layer = Image.new('L', (N * S, N * S))
pen = ImageDraw.Draw(layer)
for angle, length in ((.1, 900), (1.62, 620), (1.45, 420), (-.2, 380), (.8, 260), (2.4, 240)):
    crack(pen, *rng.uniform(0, N, 2), angle, length, 2.1)
# Two areas of fatigue cracking: cell borders that die out at the rim.
yy, xx = np.mgrid[0:N, 0:N]
warp = 3 * noise(14, 60), 3 * noise(14, 60)
fatigue = np.zeros((N, N))
for cx, cy, r in ((270, 690, 120), (800, 240, 90)):
    seeds = rng.uniform(-r * 1.4, r * 1.4, (int(r * r / 260), 2)) + (cx, cy)
    near = np.full((2, N, N), 1e9)
    for sx, sy in seeds:
        d = np.hypot(xx + warp[0] - sx, yy + warp[1] - sy)
        second = np.where(d < near[0], near[0], np.minimum(near[1], d))
        near = np.stack([np.minimum(near[0], d), second])
    edge = np.clip(1.7 - (near[1] - near[0]), 0, 1)
    fatigue = np.maximum(fatigue, edge * np.clip(1.6 * (1 - np.hypot(xx - cx, yy - cy) / r) + .16 * noise(20, 90), 0, 1))
cracks = np.clip(np.maximum(small(layer) * (.85 + .2 * noise(20, 120)), fatigue), 0, 1)

# Binder age.
tone = 1 + .05 * noise(60, 400) + .035 * noise(20, 60)
wob = .8 * noise(12, 60)
for cx, cy, w, h, a, gain in ((330, 210, 190, 92, .05, .74), (700, 640, 120, 170, -.04, .82), (900, 880, 84, 60, .1, 1.17), (90, 900, 70, 130, 0, .7)):
    dx, dy = (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2
    u, v = dx * np.cos(a) + dy * np.sin(a), dy * np.cos(a) - dx * np.sin(a)
    d = np.maximum(abs(u) - w / 2, abs(v) - h / 2) + wob
    tone = np.where(d < 0, 1 + (gain - 1) * np.clip(-d / 2, 0, 1) + .04 * noise(6, 30), tone)
    tone *= 1 - .5 * np.clip(1 - abs(d) / 2.6, 0, 1)
seams = Image.new('L', (N * S, N * S))
pen = ImageDraw.Draw(seams)
for x, y, a, l in ((60, 470, .03, 760), (560, 80, 1.6, 420), (420, 900, 1.3, 260)):
    points, heading = [(x, y)], a
    for _ in range(l // 16):
        heading += rng.normal(0, .16) + (a - heading) * .25
        x, y = x + 16 * np.cos(heading), y + 16 * np.sin(heading)
        points.append((x, y))
    stroke(pen, points, 6, 255)
tone *= 1 - .55 * small(seams.filter(ImageFilter.GaussianBlur(1.6)))
for _ in range(16):
    cx, cy = rng.uniform(0, N, 2)
    r = rng.uniform(5, 26)
    d = np.hypot((xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2) + 2.4 * wob
    tone *= 1 - rng.uniform(.12, .34) * np.clip(1.3 - d / r, 0, 1)

grain /= grain.mean()
tone /= tone.mean()
linear = np.clip(np.stack([grain * .5, cracks, tone * .5], -1), 0, 1)
srgb = np.where(linear < .0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - .055) * 255
# Lossy colour planes leak the cracks into the other two maps as pale lines.
# Coarse steps are invisible under light and keep the lossless file small.
steps = np.array([24, 64, 16])
out = np.clip(np.round(srgb / steps) * steps, 0, 255).astype(np.uint8)
Image.fromarray(out).save(sys.argv[1], lossless=True, method=6, quality=100)
