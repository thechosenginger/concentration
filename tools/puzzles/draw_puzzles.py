"""Draws the bundled rebus puzzle images.

Run from the repository root:

    pip install pillow
    python3 tools/puzzles/draw_puzzles.py

Writes apps/ui/src/assets/images/common/Puzzles/puzzle-NN.png. File names are
numbered so they never reveal an answer. Fonts: Anton and Montserrat (Google
Fonts, OFL). Set PUZZLE_FONT_DIR if they are not installed system-wide.
"""

import math
import os
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path("apps/ui/src/assets/images/common/Puzzles")
W, H = 1200, 1000  # 6:5, the board's shape
BG = (253, 250, 243)
INK = (38, 30, 30)
RED = (178, 34, 34)
GREEN = (36, 110, 62)
GOLD = (200, 165, 85)
BLUE = (52, 110, 170)
SNOW = (235, 242, 250)


def font_file(pattern: str) -> str:
    folder = os.environ.get("PUZZLE_FONT_DIR")
    if folder:
        name = {"Anton": "Anton-Regular.ttf", "Montserrat": "Montserrat[wght].ttf"}[pattern]
        return str(Path(folder) / name)
    return subprocess.run(["fc-match", "-f", "%{file}", pattern], capture_output=True, text=True).stdout


ANTON = font_file("Anton")
MONT = font_file("Montserrat")


def anton(size):
    return ImageFont.truetype(ANTON, size)


def mont(size, weight=800):
    f = ImageFont.truetype(MONT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def canvas(bg=BG):
    """A cream card; a tinted background stays inside the gold frame."""
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    if bg != BG:
        d.rounded_rectangle((24, 24, W - 24, H - 24), radius=40, fill=bg)
    return im, d


def frame(d):
    d.rounded_rectangle((24, 24, W - 24, H - 24), radius=40, outline=GOLD, width=10)


def size_of(d, text, f):
    b = d.textbbox((0, 0), text, font=f)
    return b[2] - b[0], b[3] - b[1], b


def text_at(d, text, f, cx, cy, fill=INK, **kw):
    """Draws text centred on (cx, cy)."""
    w, h, b = size_of(d, text, f)
    d.text((cx - w / 2 - b[0], cy - h / 2 - b[1]), text, font=f, fill=fill, **kw)
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)


def cracks(d, box, seeds, colour=BG, width=12, rng=None):
    rng = rng or random.Random(4)
    x0, y0, x1, y1 = box
    for sx in seeds:
        px, pts = sx, [(sx, y0 - 30)]
        for yy in range(int(y0), int(y1) + 60, 36):
            px += rng.randint(-26, 26)
            pts.append((px, yy))
        d.line(pts, fill=colour, width=width, joint="curve")


def save(im, n):
    OUT.mkdir(parents=True, exist_ok=True)
    frame(ImageDraw.Draw(im))
    im.save(OUT / f"puzzle-{n:02d}.png", optimize=True)


# ---------------------------------------------------------------- originals

def p01_3d_movie():
    im, d = canvas()
    f = mont(150)
    for i in range(3):
        text_at(d, "D  movie", f, W / 2, 290 + i * 210)
    save(im, 1)


def p02_breakfast():
    im, d = canvas()
    box = text_at(d, "FAST", anton(380), W / 2, H / 2)
    cracks(d, box, [box[0] + 120, box[0] + 330, box[0] + 520, box[0] + 690])
    save(im, 2)


def p03_broken_heart():
    im, d = canvas()
    box = text_at(d, "HEART", anton(330), W / 2, H / 2, fill=RED)
    cracks(d, box, [box[0] + 150, box[0] + 400, box[0] + 640], rng=random.Random(11))
    save(im, 3)


def p04_downtown():
    im, d = canvas()
    f = mont(170, 900)
    for i, ch in enumerate("TOWN"):
        text_at(d, ch, f, W / 2 - 40, 190 + i * 205)
    ax = W / 2 + 150
    d.line([(ax, 150), (ax, 790)], fill=RED, width=14)
    d.polygon([(ax - 42, 780), (ax + 42, 780), (ax, 860)], fill=RED)
    save(im, 4)


def p05_eyeshadow():
    im, d = canvas()
    f = anton(300)
    shadow = Image.new("L", (W, H), 0)
    text_at(ImageDraw.Draw(shadow), "EYE", f, W / 2 + 45, H / 2 + 230, fill=255)
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    grey = Image.new("RGB", (W, H), (150, 145, 145))
    im.paste(grey, (0, 0), shadow.point(lambda v: int(v * 0.75)))
    text_at(ImageDraw.Draw(im), "EYE", f, W / 2, H / 2 - 110)
    save(im, 5)


def p06_forget_it():
    im, d = canvas()
    f = mont(130)
    for i in range(4):
        text_at(d, "Get it", f, W / 2, 230 + i * 180)
    save(im, 6)


def p07_middle_aged():
    im, d = canvas()
    f = mont(120)
    xs = [W / 2 - 350, W / 2, W / 2 + 350]
    for x in xs:
        text_at(d, "aged", f, x, H / 2)
    d.rectangle((xs[1] - 140, H / 2 + 85, xs[1] + 140, H / 2 + 103), fill=RED)
    save(im, 7)


def starfish(d, cx, cy, r, colour):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.42
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=colour)


def waves(d, y, colour, amp=22, period=150, width=14, x0=60, x1=W - 60):
    pts = [(x, y + amp * math.sin((x - x0) / period * 2 * math.pi)) for x in range(int(x0), int(x1), 6)]
    d.line(pts, fill=colour, width=width, joint="curve")


def p08_seahorse():
    im, d = canvas((232, 243, 250))
    for i, y in enumerate([200, 780, 840]):
        waves(d, y, BLUE, amp=18, width=12)
    text_at(d, "HORSE", anton(300), W / 2, H / 2 - 10, fill=(20, 50, 90))
    starfish(d, 190, 850, 55, (230, 120, 60))
    starfish(d, 1000, 160, 40, (230, 120, 60))
    for (bx, by, br) in [(980, 330, 18), (1010, 280, 12), (200, 300, 14), (230, 250, 9)]:
        d.ellipse((bx - br, by - br, bx + br, by + br), outline=BLUE, width=5)
    save(im, 8)


def bag(d, x, y, w, h, colour):
    d.polygon([(x, y), (x + w, y), (x + w + 30, y + h), (x - 30, y + h)], fill=colour)
    for hx in (x + w * 0.28, x + w * 0.72):
        d.arc((hx - 55, y - 120, hx + 55, y + 40), 180, 360, fill=(70, 70, 75), width=22)


def p09_teabag():
    im, d = canvas()
    text_at(d, "T", mont(380, 600), 360, H / 2 + 20)
    bag(d, 600, 400, 330, 340, (70, 70, 75))
    save(im, 9)


def p10_try_to_understand():
    im, d = canvas()
    text_at(d, "Try", mont(170), 330, H / 2)
    f = mont(150, 600)
    text_at(d, "stand", f, 800, H / 2 - 110)
    d.rectangle((600, H / 2 - 10, 1000, H / 2 + 12), fill=INK)
    text_at(d, "2", f, 800, H / 2 + 120)
    save(im, 10)


def p11_tuna_fish():
    im, d = canvas()
    f = mont(200, 900)
    text_at(d, "nafish", f, W / 2, H / 2 - 130)
    text_at(d, "nafish", f, W / 2, H / 2 + 130)
    save(im, 11)


def p12_wake_up():
    im, d = canvas()
    f = mont(160, 700)
    for i, ch in enumerate("ekaw"):
        text_at(d, ch, f, W / 2, 190 + i * 200)
    save(im, 12)


# ---------------------------------------------------------------- Christmas

def p13_snowfall():
    im, d = canvas((225, 236, 247))
    rng = random.Random(3)
    for _ in range(70):
        x, y, r = rng.randint(60, W - 60), rng.randint(60, H - 60), rng.randint(5, 13)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255))
    f = anton(220)
    spots = [(330, 210, -18), (520, 400, 12), (700, 600, -10), (880, 800, 20)]
    for ch, (x, y, angle) in zip("SNOW", spots):
        layer = Image.new("RGBA", (360, 360), (0, 0, 0, 0))
        text_at(ImageDraw.Draw(layer), ch, f, 180, 180, fill=(30, 60, 110))
        layer = layer.rotate(angle, resample=Image.BICUBIC)
        im.paste(layer, (x - 180, y - 180), layer)
    save(im, 13)


def p14_christmas_tree():
    im, d = canvas()
    f = anton(150)
    rows = ["C", "HR", "IST", "MAS"]
    for r, row in enumerate(rows):
        y = 200 + r * 165
        n = len(row)
        for k, ch in enumerate(row):
            x = W / 2 + (k - (n - 1) / 2) * 135
            text_at(d, ch, f, x, y, fill=GREEN)
    d.rectangle((W / 2 - 45, 820, W / 2 + 45, 900), fill=(120, 72, 40))
    starfish(d, W / 2, 85, 50, GOLD)
    save(im, 14)


def p15_jingle_all_the_way():
    im, d = canvas()
    f = anton(230)
    letters = "JINGLE"
    span = W - 2 * 170
    for k, ch in enumerate(letters):
        x = 170 + span * k / (len(letters) - 1)
        text_at(d, ch, f, x, H / 2, fill=RED)
    d.line([(110, H / 2 + 190), (W - 110, H / 2 + 190)], fill=GOLD, width=10)
    for x in (110, W - 110):
        d.line([(x, H / 2 + 170), (x, H / 2 + 230)], fill=GOLD, width=10)
    save(im, 15)


def p16_white_christmas():
    im, d = canvas((205, 222, 238))
    f = anton(190)
    text_at(d, "CHRISTMAS", f, W / 2, H / 2, fill=(255, 255, 255), stroke_width=6, stroke_fill=(120, 140, 165))
    save(im, 16)


def p17_santa_coming_to_town():
    im, d = canvas()
    text_at(d, "SANTA", anton(190), 330, H / 2 - 90, fill=RED)
    text_at(d, "TOWN", anton(190), 880, H / 2 - 90, fill=GREEN)
    y = H / 2 + 120
    d.line([(200, y), (930, y)], fill=INK, width=16)
    d.polygon([(920, y - 45), (920, y + 45), (1000, y)], fill=INK)
    save(im, 17)


def p18_under_the_mistletoe():
    im, d = canvas()
    text_at(d, "MISTLETOE", anton(180), W / 2, 330, fill=GREEN)
    for cx, cy in ((W / 2 - 34, 450), (W / 2 + 34, 450), (W / 2, 490)):
        d.ellipse((cx - 28, cy - 28, cx + 28, cy + 28), fill=RED)
    d.rectangle((150, 560, W - 150, 582), fill=INK)
    text_at(d, "ME", anton(220), W / 2, 760)
    save(im, 18)


def p19_up_on_the_housetop():
    im, d = canvas()
    base = 520
    d.polygon([(W / 2 - 360, base), (W / 2, base - 230), (W / 2 + 360, base)], fill=RED)
    text_at(d, "HOUSE", anton(230), W / 2, base + 170)
    text_at(d, "UP", anton(120), W / 2, base - 330, fill=GREEN)
    save(im, 19)


def p20_stocking_stuffer():
    im, d = canvas()
    f = anton(190)
    left = text_at(d, "STOC", f, 0, 0, fill=BG)  # measure only
    stuff = text_at(d, "STUFF", anton(120), 0, 0, fill=BG)
    right = text_at(d, "KING", f, 0, 0, fill=BG)
    widths = [left[2] - left[0], stuff[2] - stuff[0], right[2] - right[0]]
    gap = 34
    x = (W - sum(widths) - 2 * gap) / 2
    for (word, size, colour), w in zip([("STOC", 190, RED), ("STUFF", 120, GREEN), ("KING", 190, RED)], widths):
        text_at(d, word, anton(size), x + w / 2, H / 2, fill=colour)
        x += w + gap
    save(im, 20)


ALL = [
    p01_3d_movie, p02_breakfast, p03_broken_heart, p04_downtown, p05_eyeshadow,
    p06_forget_it, p07_middle_aged, p08_seahorse, p09_teabag, p10_try_to_understand,
    p11_tuna_fish, p12_wake_up, p13_snowfall, p14_christmas_tree, p15_jingle_all_the_way,
    p16_white_christmas, p17_santa_coming_to_town, p18_under_the_mistletoe,
    p19_up_on_the_housetop, p20_stocking_stuffer,
]

if __name__ == "__main__":
    for draw in ALL:
        draw()
    print(f"Wrote {len(ALL)} puzzles to {OUT}")
