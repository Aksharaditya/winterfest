"""Make the QR code that opens the live site on a phone.

Writes site/img/qr-live.svg. Uses the "qrcode" Python library (BSD licence)
at build time only; the site ships the finished SVG, not the library.

Usage: python3 tools/make_qr.py [url]
"""
import sys
from pathlib import Path

import qrcode
import qrcode.image.svg

URL = "https://aksharaditya.github.io/winterfest/app.html"
OUT = Path(__file__).resolve().parent.parent / "site" / "img" / "qr-live.svg"


def main():
    url = sys.argv[1] if len(sys.argv) > 1 else URL
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=10, border=2)
    code.add_data(url)
    code.make(fit=True)
    image = code.make_image(image_factory=qrcode.image.svg.SvgPathImage)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(str(OUT))
    print("wrote", OUT.name, "for", url)


if __name__ == "__main__":
    main()
