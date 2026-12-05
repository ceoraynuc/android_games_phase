"""Generates the original launcher icon and splash screen for Lava Escape 3D.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png (2732), public/icon.png and
android-res/** (mipmaps + splash drawables copied into the Capacitor Android project by CI / build script).
"""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
random.seed(7)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def gradient(size, top, bottom):
    w, h = size
    im = Image.new('RGBA', size)
    d = ImageDraw.Draw(im)
    for y in range(h):
        d.line([(0, y), (w, y)], fill=lerp(top, bottom, y / max(1, h - 1)) + (255,))
    return im


def draw_scene(w, h, scale, with_title=False):
    """Sky, lava, floating block platform and a blocky jumping hero."""
    im = gradient((w, h), (40, 12, 70), (255, 120, 40))
    d = ImageDraw.Draw(im)
    s = scale
    cx = w / 2
    # volcano silhouettes
    for (x, hh, col) in [(0.15, 0.42, (70, 25, 60)), (0.85, 0.5, (60, 20, 55)), (0.55, 0.32, (90, 30, 60))]:
        base = h * 0.78
        d.polygon([(w * x - h * hh * 0.9, base), (w * x - h * 0.04, base - h * hh), (w * x + h * 0.04, base - h * hh), (w * x + h * hh * 0.9, base)], fill=col)
        d.ellipse([w * x - h * 0.05, base - h * hh - h * 0.03, w * x + h * 0.05, base - h * hh + h * 0.03], fill=(255, 110, 20))
    # lava
    ly = h * 0.74
    pts = [(0, h)]
    for i in range(0, 41):
        x = w * i / 40
        pts.append((x, ly + math.sin(i * 0.9) * h * 0.015))
    pts.append((w, h))
    d.polygon(pts, fill=(255, 80, 0))
    for _ in range(int(40 * (w / 1024))):
        bx, by = random.uniform(0, w), random.uniform(ly + h * 0.02, h)
        r = random.uniform(0.01, 0.035) * h
        d.ellipse([bx - r, by - r * 0.6, bx + r, by + r * 0.6], fill=random.choice([(255, 200, 60), (200, 40, 0), (255, 150, 30)]))
    # floating platform (grass + dirt block)
    pw, ph = 300 * s, 70 * s
    px, py = cx - pw / 2, h * 0.6
    d.rectangle([px, py + 22 * s, px + pw, py + ph], fill=(138, 90, 59))
    d.rectangle([px - 8 * s, py, px + pw + 8 * s, py + 26 * s], fill=(76, 197, 82))
    d.polygon([(px + 20 * s, py + ph), (px + pw - 20 * s, py + ph), (cx, py + ph + 90 * s)], fill=(91, 74, 99))
    # hero (blocky) mid-jump
    hx, hy = cx, py - 150 * s
    def box(x0, y0, x1, y1, col):
        d.rectangle([hx + x0 * s, hy + y0 * s, hx + x1 * s, hy + y1 * s], fill=col, outline=(40, 20, 20), width=max(1, int(4 * s)))
    box(-45, -20, 45, 70, (255, 90, 54))       # torso
    box(-38, -95, 38, -20, (255, 207, 158))    # head
    box(-42, -105, 42, -82, (58, 36, 20))      # hair
    box(-95, -75, -50, 0, (255, 90, 54))       # left arm up
    box(50, -75, 95, 0, (255, 90, 54))         # right arm up
    box(-42, 70, -4, 140, (47, 91, 211))       # legs
    box(4, 60, 42, 120, (47, 91, 211))
    # face
    d.rectangle([hx - 22 * s, hy - 70 * s, hx - 10 * s, hy - 52 * s], fill=(43, 26, 18))
    d.rectangle([hx + 10 * s, hy - 70 * s, hx + 22 * s, hy - 52 * s], fill=(43, 26, 18))
    d.arc([hx - 20 * s, hy - 60 * s, hx + 20 * s, hy - 32 * s], 20, 160, fill=(43, 26, 18), width=max(1, int(5 * s)))
    # coin
    d.ellipse([hx + 120 * s, hy - 120 * s, hx + 175 * s, hy - 65 * s], fill=(255, 204, 34), outline=(160, 100, 0), width=max(1, int(5 * s)))
    return im


def icon(size=1024):
    im = draw_scene(size, size, size / 1024 * 1.35)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.2), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def splash(w, h):
    im = gradient((w, h), (26, 11, 30), (60, 18, 40))
    side = min(w, h)
    sc = draw_scene(int(side * 0.62), int(side * 0.62), side * 0.62 / 1024 * 1.35)
    m = Image.new('L', sc.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, sc.size[0] - 1, sc.size[1] - 1], radius=int(sc.size[0] * 0.2), fill=255)
    im.paste(sc, ((w - sc.size[0]) // 2, (h - sc.size[1]) // 2), m)
    return im


def main():
    os.makedirs(os.path.join(GAME, 'public'), exist_ok=True)
    ic = icon(1024)
    ic.save(os.path.join(HERE, 'icon.png'))
    ic.resize((192, 192), Image.LANCZOS).save(os.path.join(GAME, 'public', 'icon.png'))
    splash(2732, 2732).convert('RGB').save(os.path.join(HERE, 'splash.png'))

    res = os.path.join(GAME, 'android-res')
    dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    full = draw_scene(1024, 1024, 1024 / 1024 * 1.0)  # foreground layer content, extra padding for adaptive mask
    for name, k in dens.items():
        d = os.path.join(res, f'mipmap-{name}')
        os.makedirs(d, exist_ok=True)
        n = int(48 * k)
        ic.resize((n, n), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        # round icon
        r = ic.resize((n, n), Image.LANCZOS)
        mk = Image.new('L', (n, n), 0); ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        ro = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ro.paste(r, (0, 0), mk)
        ro.save(os.path.join(d, 'ic_launcher_round.png'))
        # adaptive foreground: 108dp canvas, art in the centre 72dp safe zone
        f = int(108 * k)
        fg = Image.new('RGBA', (f, f), (0, 0, 0, 0))
        inner = full.resize((int(f * 0.78), int(f * 0.78)), Image.LANCZOS)
        fg.paste(inner, ((f - inner.size[0]) // 2, (f - inner.size[1]) // 2))
        fg.save(os.path.join(d, 'ic_launcher_foreground.png'))
    # splash drawables (Capacitor template names)
    sizes = {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 960), 'xxxhdpi': (1920, 1280)}
    os.makedirs(os.path.join(res, 'drawable'), exist_ok=True)
    splash(480, 320).convert('RGB').save(os.path.join(res, 'drawable', 'splash.png'))
    for name, (w, h) in sizes.items():
        for orient, (ww, hh) in (('land', (w, h)), ('port', (h, w))):
            d = os.path.join(res, f'drawable-{orient}-{name}')
            os.makedirs(d, exist_ok=True)
            splash(ww, hh).convert('RGB').save(os.path.join(d, 'splash.png'))
    vd = os.path.join(res, 'values')
    os.makedirs(vd, exist_ok=True)
    with open(os.path.join(vd, 'ic_launcher_background.xml'), 'w') as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#5A1D5C</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
