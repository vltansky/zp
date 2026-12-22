"""Offline DDS experiment. Run python3 -B qa/terrain_compression.py with Pillow 12 and NumPy."""
import io
import json
import math
import re
from pathlib import Path

import numpy as np
from PIL import Image, __version__

ROOT = Path(__file__).resolve().parents[1]


def textures():
    # Read the same two arrays the material binds, in their declared order.
    source = (ROOT / 'src/surfaceLayers.ts').read_text()
    files = dict(re.findall(r"import (\w+) from '../assets/([^']+)'", source))
    stacks = re.findall(r'stack\(\[([^\]]+)\],(.+),(true|false)\)', source)
    assert len(stacks) == 2, 'Check the surfaceLayers stack declarations'
    used = set()
    for names, _, srgb in stacks:
        # Desktop layer sizes from deviceProfile.ts and the relief cap.
        size = 1024 if srgb == 'true' else 512
        for name in names.split(','):
            used.add(name.strip())
            yield ROOT / 'assets' / files[name.strip()], size, srgb == 'true'
    assert used == files.keys(), 'Missing terrain asset in compression audit'


def mip(image, srgb):
    if not srgb:
        return image.reduce(2)
    # Average in linear light before converting back to sRGB. This models mip
    # generation, not the exact hardware-specific browser filter.
    a = np.asarray(image, np.float32) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    a = a.reshape(image.height // 2, 2, image.width // 2, 2, 3).mean((1, 3))
    a = np.where(a <= .0031308, 12.92 * a, 1.055 * a ** (1 / 2.4) - .055)
    return Image.fromarray(np.rint(a * 255).astype(np.uint8))


def encode(image, srgb):
    stream = io.BytesIO()
    image.save(stream, 'DDS', pixel_format='DXT1' if srgb else 'BC5')
    # Exclude the temporary DDS wrappers. Account for the final partial
    # 4x4 blocks even when the last two mip dimensions are only 2 and 1.
    payload = len(stream.getbuffer()) - (128 if srgb else 148)
    assert payload == ((image.width + 3) // 4) ** 2 * (8 if srgb else 16)
    with Image.open(stream) as back:
        # The normal shader reads RG only. Comparing the synthesized B
        # channel of a BC5 decoder would overstate the lighting error.
        channels = 3 if srgb else 2
        diff = np.asarray(image, np.float32)[:, :, :channels] - np.asarray(back)[:, :, :channels]
        return payload, np.square(diff).sum(dtype=np.float64), diff.size


def inline(size):
    return 4 * ((size + 2) // 3)


def measure(path, size, srgb):
    with Image.open(path) as original:
        assert 'A' not in original.getbands() or original.getextrema()[3] == (255, 255)
        image = original.convert('RGB').resize((size, size), Image.Resampling.BILINEAR)
    levels = packed = rgba = samples = squared = 0
    while True:
        payload, error, count = encode(image, srgb)
        levels += 1
        packed += payload
        rgba += image.width ** 2 * 4
        samples += count
        squared += error
        if image.width == 1:
            break
        image = mip(image, srgb)
    return dict(asset=path.name, levels=levels, channels='RGB' if srgb else 'RG',
                psnr_db=round(10 * math.log10(255 ** 2 * samples / squared), 2),
                webp=path.stat().st_size, rgba=rgba, blocks=packed)


def main():
    rows = [measure(*args) for args in textures()]
    totals = {k: sum(row[k] for row in rows) for k in ['webp', 'rgba', 'blocks']}
    fallback = sum(inline(row['webp']) for row in rows)
    extra = inline(totals['blocks'])
    print(json.dumps(dict(pillow=__version__, layers=rows, bytes=totals,
                          standalone_base64=dict(current=fallback, added_blocks=extra,
                                                 dual_format=fallback + extra)), indent=2))


if __name__ == '__main__':
    main()
