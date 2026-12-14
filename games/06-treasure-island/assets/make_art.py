"""Generates the original launcher icon and splash screen for Treasure Island.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png, public/icon.png and android-res/**
(mipmaps + splash drawables copied into the Capacitor Android project by CI).
Art: a little sand island with one leaning palm in a turquoise lagoon, a red X on the sand and a
gold doubloon; the splash is the same island small in the middle of the deep sea with wave marks.
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
LAGOON, LAGOON_L, DEEP, SAND, SAND_D, PALM, PALM_D, CORAL, TRUNK, GOLD, FOAM = (31, 200, 200), (120, 230, 222), (14, 77, 115), (243, 217, 164), (214, 180, 120), (46, 158, 91), (30, 110, 62), (232, 64, 44), (138, 94, 56), (255, 197, 61), (255, 253, 246)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def island(n, im, cx, cy, s):
    d = ImageDraw.Draw(im)
    # shallow ring + foam
    d.ellipse([cx - s * 0.5, cy - s * 0.2, cx + s * 0.5, cy + s * 0.2], fill=LAGOON_L)
    d.ellipse([cx - s * 0.4, cy - s * 0.15, cx + s * 0.4, cy + s * 0.15], fill=FOAM)
    d.ellipse([cx - s * 0.38, cy - s * 0.14, cx + s * 0.38, cy + s * 0.13], fill=SAND)
    d.ellipse([cx - s * 0.38, cy - s * 0.02, cx + s * 0.38, cy + s * 0.13], fill=SAND_D)
    d.ellipse([cx - s * 0.36, cy - s * 0.14, cx + s * 0.36, cy + s * 0.09], fill=SAND)
    # red X
    w = max(2, int(s * 0.035))
    for a, b in (((-1, -1), (1, 1)), ((1, -1), (-1, 1))):
        d.line([(cx + s * 0.12 + a[0] * s * 0.06, cy + s * 0.02 + a[1] * s * 0.035), (cx + s * 0.12 + b[0] * s * 0.06, cy + s * 0.02 + b[1] * s * 0.035)], fill=CORAL, width=w)
    # palm trunk (curved)
    px, py = cx - s * 0.12, cy - s * 0.02
    pts = []
    for i in range(21):
        t = i / 20
        pts.append((px + math.sin(t * 1.2) * s * 0.12, py - t * s * 0.55))
    for i in range(20):
        r = s * (0.035 - i * 0.0009)
        x0, y0 = pts[i]; x1, y1 = pts[i + 1]
        d.line([(x0, y0), (x1, y1)], fill=TRUNK if i % 2 else lerp(TRUNK, (0, 0, 0), 0.25), width=max(2, int(r * 2)))
    tx, ty = pts[-1]
    # fronds
    for k in range(7):
        a = -math.pi + k * math.pi / 6 + 0.1
        L = s * (0.26 if k in (0, 6) else 0.3)
        ex, ey = tx + math.cos(a) * L, ty + math.sin(a) * L * 0.55 + s * 0.08
        mx, my = tx + math.cos(a) * L * 0.5, ty + math.sin(a) * L * 0.35 - s * 0.03
        poly = [(tx, ty), (mx, my - s * 0.035), (ex, ey), (mx, my + s * 0.03)]
        d.polygon(poly, fill=PALM if k % 2 else PALM_D)
    for k in range(3):
        d.ellipse([tx - s * 0.03 + k * s * 0.025 - s * 0.02, ty + s * 0.0, tx + k * s * 0.025 + s * 0.012, ty + s * 0.045], fill=(107, 65, 38))


def icon(n):
    im = Image.new('RGBA', (n, n))
    d = ImageDraw.Draw(im)
    for y in range(n):
        d.line([(0, y), (n, y)], fill=lerp((143, 222, 240), LAGOON, y / n))
    # sun
    sun = Image.new('RGBA', (n, n), (0, 0, 0, 0)); sd = ImageDraw.Draw(sun)
    sd.ellipse([n * 0.64, n * 0.08, n * 0.88, n * 0.32], fill=(255, 236, 160, 255))
    im.alpha_composite(sun.filter(ImageFilter.GaussianBlur(n * 0.012)))
    # sea
    d.rectangle([0, n * 0.5, n, n], fill=LAGOON)
    for k in range(9):
        y = n * (0.56 + k * 0.05)
        for x in range(-1, 8):
            xx = x * n * 0.16 + (k % 2) * n * 0.08
            d.arc([xx, y, xx + n * 0.1, y + n * 0.04], 200, 340, fill=lerp(LAGOON, DEEP, 0.35), width=max(1, n // 160))
    island(n, im, n * 0.5, n * 0.66, n * 0.9)
    # doubloon
    d = ImageDraw.Draw(im)
    cx, cy, r = n * 0.74, n * 0.78, n * 0.075
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD, outline=(168, 106, 18), width=max(2, n // 90))
    d.ellipse([cx - r * 0.62, cy - r * 0.62, cx + r * 0.62, cy + r * 0.62], outline=(224, 154, 32), width=max(1, n // 140))
    return im


def splash(w, h):
    im = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        d.line([(0, y), (w, y)], fill=lerp(DEEP, (8, 44, 68), y / h))
    m = min(w, h)
    for k in range(14):
        y = h * (0.1 + k * 0.065)
        for x in range(-1, 12):
            xx = x * m * 0.18 + (k % 2) * m * 0.09
            d.arc([xx, y, xx + m * 0.09, y + m * 0.035], 200, 340, fill=lerp(DEEP, LAGOON, 0.35), width=max(1, m // 220))
    island(m, im, w * 0.5, h * 0.55, m * 0.55)
    return im


def main():
    os.makedirs(os.path.join(GAME, 'public'), exist_ok=True)
    ic = icon(1024)
    ic.save(os.path.join(HERE, 'icon.png'))
    ic.resize((192, 192), Image.LANCZOS).save(os.path.join(GAME, 'public', 'icon.png'))
    splash(1366, 1366).convert('RGB').save(os.path.join(HERE, 'splash.png'))
    res = os.path.join(GAME, 'android-res')
    for name, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        d = os.path.join(res, f'mipmap-{name}'); os.makedirs(d, exist_ok=True)
        n = int(48 * k)
        ic.resize((n, n), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        r = ic.resize((n, n), Image.LANCZOS)
        mk = Image.new('L', (n, n), 0); ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        ro = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ro.paste(r, (0, 0), mk); ro.save(os.path.join(d, 'ic_launcher_round.png'))
        f = int(108 * k)
        ic.resize((f, f), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_foreground.png'))
    sizes = {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 960), 'xxxhdpi': (1920, 1280)}
    os.makedirs(os.path.join(res, 'drawable'), exist_ok=True)
    splash(480, 320).convert('RGB').save(os.path.join(res, 'drawable', 'splash.png'))
    for name, (w, h) in sizes.items():
        for orient, (ww, hh) in (('land', (w, h)), ('port', (h, w))):
            d = os.path.join(res, f'drawable-{orient}-{name}'); os.makedirs(d, exist_ok=True)
            splash(ww, hh).convert('RGB').save(os.path.join(d, 'splash.png'))
    vd = os.path.join(res, 'values'); os.makedirs(vd, exist_ok=True)
    with open(os.path.join(vd, 'ic_launcher_background.xml'), 'w') as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1FC8C8</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
