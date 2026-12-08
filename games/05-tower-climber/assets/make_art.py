"""Generates the original launcher icon and splash screen for Tower Climber.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png (2732), public/icon.png and android-res/**
(mipmaps + splash drawables copied into the Capacitor Android project by CI).
Art: a round castle tower rising out of a cloud sea into a clear sky, a red swallowtail pennant on
its turret and a gold sun behind; the splash is the royal-blue banner with a gold tower charge.
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
BLUE, BLUE_D, RED, GOLD, GOLD_L, STONE, STONE_D, SKY1, SKY2, LINEN = (45, 76, 156), (31, 54, 114), (184, 49, 47), (217, 164, 65), (242, 211, 135), (150, 155, 166), (104, 109, 121), (95, 160, 220), (185, 224, 248), (243, 238, 223)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def scene(n):
    im = Image.new('RGBA', (n, n))
    d = ImageDraw.Draw(im)
    for y in range(n):
        d.line([(0, y), (n, y)], fill=lerp(SKY1, SKY2, y / n))
    # sun
    sun = Image.new('RGBA', (n, n), (0, 0, 0, 0)); sd = ImageDraw.Draw(sun)
    sd.ellipse([n * 0.58, n * 0.1, n * 0.86, n * 0.38], fill=(255, 236, 170, 255))
    im.alpha_composite(sun.filter(ImageFilter.GaussianBlur(n * 0.02)))
    # tower body with masonry
    x0, x1, top = n * 0.34, n * 0.66, n * 0.3
    d.rectangle([x0, top, x1, n], fill=STONE)
    for i in range(int(x1 - x0)):
        sh = 0.82 + 0.3 * math.sin(i / (x1 - x0) * math.pi)
        d.line([(x0 + i, top), (x0 + i, n)], fill=lerp((0, 0, 0), STONE, min(1, sh)))
    row = n * 0.045
    y = top + row
    k = 0
    while y < n:
        d.line([(x0, y), (x1, y)], fill=STONE_D, width=max(1, n // 200))
        off = (k % 2) * 0.5
        for j in range(4):
            xx = x0 + (x1 - x0) * ((j + off) / 3.5)
            if x0 < xx < x1:
                d.line([(xx, y - row), (xx, y)], fill=STONE_D, width=max(1, n // 220))
        y += row; k += 1
    # crenellations
    m = (x1 - x0) / 7
    for j in range(4):
        d.rectangle([x0 + j * 2 * m, top - n * 0.05, x0 + j * 2 * m + m, top], fill=STONE)
    # window and a spiral ledge
    d.rounded_rectangle([n * 0.47, n * 0.45, n * 0.53, n * 0.55], radius=n * 0.03, fill=(35, 42, 62))
    for j in range(3):
        yy = n * (0.62 + j * 0.12)
        d.polygon([(x0 - n * 0.04, yy), (x1 + n * 0.02, yy - n * 0.05), (x1 + n * 0.02, yy - n * 0.03), (x0 - n * 0.04, yy + n * 0.02)], fill=(120, 124, 134))
    # pole + pennant
    d.rectangle([n * 0.495, n * 0.1, n * 0.505, top - n * 0.05], fill=GOLD)
    d.ellipse([n * 0.485, n * 0.09, n * 0.515, n * 0.12], fill=GOLD_L)
    d.polygon([(n * 0.505, n * 0.12), (n * 0.72, n * 0.15), (n * 0.66, n * 0.18), (n * 0.72, n * 0.21), (n * 0.505, n * 0.22)], fill=RED)
    # cloud sea
    cl = Image.new('RGBA', (n, n), (0, 0, 0, 0)); cd = ImageDraw.Draw(cl)
    for cx, cy, r in [(0.1, 0.9, 0.16), (0.3, 0.95, 0.14), (0.55, 0.93, 0.15), (0.8, 0.9, 0.17), (0.98, 0.95, 0.12), (0.2, 0.82, 0.1), (0.75, 0.8, 0.09)]:
        cd.ellipse([n * (cx - r), n * (cy - r * 0.7), n * (cx + r), n * (cy + r * 0.7)], fill=(255, 255, 255, 245))
    im.alpha_composite(cl.filter(ImageFilter.GaussianBlur(n * 0.004)))
    return im


def icon(n):
    full = scene(n)
    mk = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mk).rounded_rectangle([0, 0, n - 1, n - 1], radius=n * 0.2, fill=255)
    out = Image.new('RGBA', (n, n), (0, 0, 0, 0)); out.paste(full, (0, 0), mk)
    ImageDraw.Draw(out).rounded_rectangle([n * 0.02, n * 0.02, n * 0.98, n * 0.98], radius=n * 0.19, outline=GOLD, width=max(2, n // 40))
    return out


def splash(w, h):
    im = Image.new('RGBA', (w, h), BLUE)
    d = ImageDraw.Draw(im)
    for y in range(0, h, 3):
        d.line([(0, y), (w, y)], fill=(52, 84, 165))
    s = min(w, h) * 0.18
    cx, cy = w / 2, h / 2
    d.rectangle([cx - s * 0.45, cy - s * 0.5, cx + s * 0.45, cy + s * 0.7], fill=GOLD)
    for j in (-2, 0, 2):
        d.rectangle([cx + j * s * 0.2 - s * 0.1, cy - s * 0.72, cx + j * s * 0.2 + s * 0.1, cy - s * 0.5], fill=GOLD)
    d.ellipse([cx - s * 0.18, cy + s * 0.25, cx + s * 0.18, cy + s * 0.6], fill=BLUE_D)
    d.rectangle([cx - s * 0.18, cy + s * 0.42, cx + s * 0.18, cy + s * 0.7], fill=BLUE_D)
    b = min(w, h) * 0.04
    d.rectangle([b, b, w - b, h - b], outline=GOLD, width=max(2, int(min(w, h) * 0.012)))
    return im


def main():
    os.makedirs(os.path.join(GAME, 'public'), exist_ok=True)
    ic = icon(1024)
    ic.save(os.path.join(HERE, 'icon.png'))
    ic.resize((192, 192), Image.LANCZOS).save(os.path.join(GAME, 'public', 'icon.png'))
    splash(1366, 1366).convert('RGB').save(os.path.join(HERE, 'splash.png'))
    res = os.path.join(GAME, 'android-res')
    full = scene(1024)
    for name, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        d = os.path.join(res, f'mipmap-{name}'); os.makedirs(d, exist_ok=True)
        n = int(48 * k)
        ic.resize((n, n), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        r = full.resize((n, n), Image.LANCZOS)
        mk = Image.new('L', (n, n), 0); ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        ro = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ro.paste(r, (0, 0), mk); ro.save(os.path.join(d, 'ic_launcher_round.png'))
        f = int(108 * k)
        fg = full.resize((f, f), Image.LANCZOS)
        fg.save(os.path.join(d, 'ic_launcher_foreground.png'))
    sizes = {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 960), 'xxxhdpi': (1920, 1280)}
    os.makedirs(os.path.join(res, 'drawable'), exist_ok=True)
    splash(480, 320).convert('RGB').save(os.path.join(res, 'drawable', 'splash.png'))
    for name, (w, h) in sizes.items():
        for orient, (ww, hh) in (('land', (w, h)), ('port', (h, w))):
            d = os.path.join(res, f'drawable-{orient}-{name}'); os.makedirs(d, exist_ok=True)
            splash(ww, hh).convert('RGB').save(os.path.join(d, 'splash.png'))
    vd = os.path.join(res, 'values'); os.makedirs(vd, exist_ok=True)
    with open(os.path.join(vd, 'ic_launcher_background.xml'), 'w') as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#9FD3F5</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
