"""Make labeled local thumbnails of a directory of licensed street references."""

from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageOps
from audit import external

root = external(Path(sys.argv[1]))
photos = sorted(
    f
    for f in root.iterdir()
    if f.suffix.lower() in {".jpg", ".png", ".jpeg", ".webp"}
    and not f.name.startswith("sheet-")
)
if not photos:
    raise SystemExit("Place local reference images in the supplied external directory")
for offset in range(0, len(photos), 12):
    grid = Image.new("RGB", (1200, 1000))
    for j, path in enumerate(photos[offset : offset + 12]):
        x, y = j % 3 * 400, j // 3 * 250
        with Image.open(path) as raw:
            frame = ImageOps.exif_transpose(raw)
            frame.thumbnail((398, 224))
            grid.paste(frame, (x, y + 24))
        ImageDraw.Draw(grid).text((x + 4, y + 4), path.stem[:45], fill="white")
    with (root / f"sheet-{offset // 12}.jpg").open("xb") as f:
        grid.save(f, "JPEG", quality=93)
