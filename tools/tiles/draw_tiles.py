"""Draws the 25 numbered tiles that cover the board's squares.

Run from the repository root:

    pip install pillow
    python3 tools/tiles/draw_tiles.py

Writes apps/ui/src/assets/images/common/Christmas/Tiles/tile-NN.jpg: solid red
and green squares in a checkerboard, a thin gold inset line, and a large white
number in Montserrat (Google Fonts, OFL). Tiles are 360x300, the board's 6:5
square shape, so nothing is cropped. Set PUZZLE_FONT_DIR if Montserrat is not
installed system-wide.
"""

import os
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path("apps/ui/src/assets/images/common/Christmas/Tiles")
TW, TH = 360, 300
RED = (168, 32, 38)
GREEN = (28, 98, 60)
GOLD = (212, 175, 90)
WHITE = (255, 255, 255)


def montserrat(size: int, weight: int = 800) -> ImageFont.FreeTypeFont:
    folder = os.environ.get("PUZZLE_FONT_DIR")
    path = (
        str(Path(folder) / "Montserrat[wght].ttf")
        if folder
        else subprocess.run(["fc-match", "-f", "%{file}", "Montserrat"], capture_output=True, text=True).stdout
    )
    font = ImageFont.truetype(path, size)
    try:
        font.set_variation_by_axes([weight])
    except Exception:
        pass
    return font


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    font = montserrat(170)
    for n in range(1, 26):
        row, col = divmod(n - 1, 5)
        im = Image.new("RGB", (TW, TH), RED if (row + col) % 2 == 0 else GREEN)
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((14, 14, TW - 14, TH - 14), radius=18, outline=GOLD, width=4)
        text = str(n)
        b = d.textbbox((0, 0), text, font=font)
        d.text(((TW - (b[2] - b[0])) / 2 - b[0], (TH - (b[3] - b[1])) / 2 - b[1]), text, font=font, fill=WHITE)
        im.save(OUT / f"tile-{n:02d}.jpg", quality=88, optimize=True)
    print(f"Wrote 25 tiles to {OUT}")


if __name__ == "__main__":
    main()
