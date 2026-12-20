"""Draw the PNG icons a phone needs for "Add to Home Screen".

iPhones ignore an SVG icon, so this draws the same mark as site/img/icon.svg
(a ring with a lit arc and a six-armed snowflake) as PNG files.

Run: python3 tools/make_icons.py
Needs Pillow.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "site" / "img"
BG = (5, 8, 13)
RULE = (27, 38, 51)
ICE = (169, 216, 255)
SCALE = 4  # draw large, then shrink, for smooth edges


def line(draw, points, width, colour):
    """A line with round ends, like stroke-linecap: round."""
    draw.line(points, fill=colour, width=width)
    for x, y in points:
        r = width / 2
        draw.ellipse([x - r, y - r, x + r, y + r], fill=colour)


def icon(size):
    big = 512 * SCALE
    image = Image.new("RGB", (big, big), BG)
    draw = ImageDraw.Draw(image)
    s = SCALE
    box = [106 * s, 106 * s, 406 * s, 406 * s]
    draw.ellipse(box, outline=RULE, width=14 * s)
    draw.arc(box, start=-90, end=30, fill=ICE, width=14 * s)
    for a, b in (((256, 176), (256, 336)), ((187, 216), (325, 296)), ((325, 216), (187, 296))):
        line(draw, [(a[0] * s, a[1] * s), (b[0] * s, b[1] * s)], 16 * s, ICE)
    return image.resize((size, size), Image.LANCZOS)


def main():
    for name, size in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        icon(size).save(OUT / name, optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    main()
