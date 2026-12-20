"""Draw the PNG icons a phone needs for "Add to Home Screen".

The mark is the first letter of the wordmark: an iced U in the site's serif,
frost on its left side, and one warm full stop.

Run: python3 tools/make_icons.py
Needs Pillow.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "img"
FONT = ROOT / "site" / "fonts" / "GeistSerif-Regular.woff2"
BG = (7, 26, 36)
ICE = (145, 201, 223)
COPPER = (197, 126, 77)
S = 4  # draw large, then shrink, for smooth edges


def icon(size):
    big = 512 * S
    image = Image.new("RGB", (big, big), BG)
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(str(FONT), 330 * S)
    box = draw.textbbox((0, 0), "U", font=font)
    width, height = box[2] - box[0], box[3] - box[1]
    x = (big - width) // 2 - box[0] - 14 * S
    y = (big - height) // 2 - box[1]
    draw.text((x, y), "U", font=font, fill=ICE)
    left = x + box[0]
    top = y + box[1]
    # frost on the left side of the U
    for dy, length, rise in ((40, 46, -18), (95, 60, -10), (150, 52, 0), (205, 44, 14)):
        draw.line([(left + 4 * S, top + dy * S), (left - length * S, top + (dy + rise) * S)], fill=ICE, width=9 * S)
    # the warm full stop
    r = 22 * S
    cx = x + box[2] + 30 * S
    cy = y + box[3] - r
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=COPPER)
    return image.resize((size, size), Image.LANCZOS)


def main():
    for name, size in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        icon(size).save(OUT / name, optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    main()
