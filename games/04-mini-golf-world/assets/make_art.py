"""Generates the original launcher icon and splash screen for Mini Golf World.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png (2732), public/icon.png and
android-res/** (mipmaps + splash drawables copied into the Capacitor Android project by CI).
Art: a storybook vignette drawn in ink: golden-hour sky, a velvet green with a honey pennant over
the cup, the pearl ball rolling in, a spotted toadstool and a firefly.
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
INK, VELLUM, MOSS, MOSS_D, HONEY, PETAL, VIOLET, SKY1, SKY2, BALL = (38, 48, 31), (234, 217, 174), (122, 176, 84), (72, 128, 62), (242, 193, 78), (232, 88, 111), (142, 107, 216), (255, 214, 150), (134, 169, 214), (252, 248, 238)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def scene(S):
    im = Image.new('RGBA', (S, S), SKY1 + (255,))
    d = ImageDraw.Draw(im)
    for y in range(S):  # sky gradient: blue top to honey haze
        d.line([(0, y), (S, y)], fill=lerp(SKY2, SKY1, min(1, y / (S * 0.62))))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse([S * 0.48, S * 0.18, S * 1.08, S * 0.78], fill=(255, 236, 190, 230))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(S * 0.07)))
    d = ImageDraw.Draw(im)
    w = max(3, int(S * 0.012))
    # far hills
    d.ellipse([-S * 0.3, S * 0.52, S * 0.7, S * 1.1], fill=(176, 170, 106), outline=None)
    d.ellipse([S * 0.35, S * 0.55, S * 1.4, S * 1.15], fill=(150, 160, 98))
    # velvet green
    d.ellipse([-S * 0.25, S * 0.62, S * 1.25, S * 1.45], fill=MOSS, outline=INK, width=w)
    for k in range(4):  # mowing stripes
        y0 = S * (0.7 + k * 0.08)
        d.arc([-S * 0.25, y0, S * 1.25, y0 + S * 0.8], 200, 340, fill=MOSS_D, width=int(S * 0.02))
    # cup
    cx, cy = S * 0.62, S * 0.78
    d.ellipse([cx - S * 0.09, cy - S * 0.03, cx + S * 0.09, cy + S * 0.03], fill=(27, 23, 18), outline=(201, 154, 62), width=w)
    # pole + pennant
    px = cx + S * 0.01
    d.line([(px, cy), (px, S * 0.2)], fill=INK, width=int(S * 0.022))
    d.line([(px, cy), (px, S * 0.2)], fill=(107, 74, 43), width=int(S * 0.012))
    d.polygon([(px, S * 0.2), (px + S * 0.27, S * 0.27), (px, S * 0.35)], fill=HONEY, outline=INK)
    d.line([(px, S * 0.2), (px + S * 0.27, S * 0.27), (px, S * 0.35)], fill=INK, width=w, joint='curve')
    # toadstool
    tx, ty = S * 0.2, S * 0.76
    d.rounded_rectangle([tx - S * 0.045, ty - S * 0.13, tx + S * 0.045, ty + S * 0.02], radius=int(S * 0.03), fill=(244, 234, 210), outline=INK, width=w)
    d.pieslice([tx - S * 0.15, ty - S * 0.27, tx + S * 0.15, ty - S * 0.03], 180, 360, fill=PETAL, outline=INK, width=w)
    for (ox, oy, r) in ((-0.07, -0.19, 0.025), (0.03, -0.22, 0.03), (0.09, -0.17, 0.02), (-0.01, -0.17, 0.016)):
        d.ellipse([tx + S * (ox - r), ty + S * (oy - r * 0.7), tx + S * (ox + r), ty + S * (oy + r * 0.7)], fill=(255, 246, 226))
    # ball rolling in, with a dotted path
    bx, by, br = S * 0.42, S * 0.86, S * 0.075
    for k in range(5):
        x = bx - S * (0.1 + k * 0.07); y = by + S * (0.03 + k * 0.025)
        d.ellipse([x - S * 0.012, y - S * 0.012, x + S * 0.012, y + S * 0.012], fill=(255, 241, 192))
    d.ellipse([bx - br, by - br, bx + br, by + br], fill=BALL, outline=INK, width=w)
    for (ox, oy) in ((-0.3, -0.2), (0.15, -0.35), (0.35, 0.1), (-0.1, 0.25), (0.1, 0.05)):
        d.ellipse([bx + br * ox - S * 0.008, by + br * oy - S * 0.008, bx + br * ox + S * 0.008, by + br * oy + S * 0.008], fill=(214, 208, 196))
    # firefly (Pip)
    fx, fy = S * 0.36, S * 0.42
    fl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); fd = ImageDraw.Draw(fl)
    fd.ellipse([fx - S * 0.08, fy - S * 0.08, fx + S * 0.08, fy + S * 0.08], fill=(255, 240, 170, 200))
    im.alpha_composite(fl.filter(ImageFilter.GaussianBlur(S * 0.03)))
    d = ImageDraw.Draw(im)
    d.ellipse([fx - S * 0.075, fy - S * 0.05, fx - S * 0.005, fy + S * 0.01], fill=(200, 180, 255), outline=INK, width=max(2, w // 2))
    d.ellipse([fx + S * 0.005, fy - S * 0.05, fx + S * 0.075, fy + S * 0.01], fill=(200, 180, 255), outline=INK, width=max(2, w // 2))
    d.ellipse([fx - S * 0.03, fy - S * 0.02, fx + S * 0.03, fy + S * 0.05], fill=(255, 241, 184), outline=INK, width=max(2, w // 2))
    d.pieslice([fx - S * 0.034, fy - S * 0.05, fx + S * 0.034, fy + S * 0.01], 180, 360, fill=(138, 90, 52), outline=INK, width=max(2, w // 2))
    return im


def icon(size=1024):
    im = scene(size)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([size * 0.035, size * 0.035, size * 0.965, size * 0.965], radius=int(size * 0.19), outline=INK, width=int(size * 0.018))
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def splash(w, h):
    im = Image.new('RGBA', (w, h), VELLUM + (255,))
    d = ImageDraw.Draw(im)
    for i in range(0, max(w, h), 6):  # faint paper fibre
        d.line([(0, i), (w, i + 3)], fill=(222, 202, 156), width=1)
    side = int(min(w, h) * 0.5)
    ic = icon(side)
    im.alpha_composite(ic, ((w - side) // 2, (h - side) // 2))
    return im


def main():
    os.makedirs(os.path.join(GAME, 'public'), exist_ok=True)
    ic = icon(1024)
    ic.save(os.path.join(HERE, 'icon.png'))
    ic.resize((192, 192), Image.LANCZOS).save(os.path.join(GAME, 'public', 'icon.png'))
    splash(2732, 2732).convert('RGB').save(os.path.join(HERE, 'splash.png'))
    res = os.path.join(GAME, 'android-res')
    full = scene(1024)
    for name, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        d = os.path.join(res, f'mipmap-{name}'); os.makedirs(d, exist_ok=True)
        n = int(48 * k)
        ic.resize((n, n), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        r = ic.resize((n, n), Image.LANCZOS)
        mk = Image.new('L', (n, n), 0); ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        ro = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ro.paste(r, (0, 0), mk); ro.save(os.path.join(d, 'ic_launcher_round.png'))
        f = int(108 * k)
        fg = Image.new('RGBA', (f, f), (0, 0, 0, 0))
        inner = full.resize((int(f * 0.8), int(f * 0.8)), Image.LANCZOS)
        fg.paste(inner, ((f - inner.size[0]) // 2, (f - inner.size[1]) // 2))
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
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#86A9D6</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
