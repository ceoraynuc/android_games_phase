"""Generates the original launcher icon and splash screen for Floor Is Disappearing.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png (2732), public/icon.png and
android-res/** (mipmaps + splash drawables copied into the Capacitor Android project by CI).
Art: a studio-pink sign with marquee bulbs, a squishy bean contestant on a foam tile while the
tile next to it drops away.
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
PINK, PINK_D, YELLOW, BLUE, GRASS, CREAM, INK = (255, 111, 181), (232, 71, 154), (255, 212, 59), (76, 141, 255), (107, 211, 107), (255, 247, 232), (22, 48, 110)


def rr(d, box, r, fill, outline=None, width=0):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def scene(S):
    im = Image.new('RGBA', (S, S), PINK + (255,))
    d = ImageDraw.Draw(im)
    # soft studio glow
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse([S * 0.1, S * 0.05, S * 0.9, S * 0.75], fill=(255, 190, 225, 255))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(S * 0.08)))
    d = ImageDraw.Draw(im)
    # marquee bulbs around the edge
    n = 28
    for k in range(n):
        a = k / n * math.pi * 2
        x, y = S / 2 + math.cos(a) * S * 0.43, S / 2 + math.sin(a) * S * 0.43
        r = S * 0.022
        d.ellipse([x - r, y - r, x + r, y + r], fill=YELLOW if k % 2 else CREAM, outline=INK, width=max(2, int(S * 0.005)))
    # two foam tiles (one dropping, tilted)
    tw = S * 0.34
    rr(d, [S * 0.2, S * 0.62, S * 0.2 + tw, S * 0.62 + tw * 0.32], int(S * 0.04), BLUE, INK, int(S * 0.012))
    rr(d, [S * 0.2, S * 0.56, S * 0.2 + tw, S * 0.56 + tw * 0.3], int(S * 0.04), YELLOW, INK, int(S * 0.012))
    drop = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dd = ImageDraw.Draw(drop)
    rr(dd, [S * 0.58, S * 0.66, S * 0.58 + tw * 0.8, S * 0.66 + tw * 0.28], int(S * 0.035), PINK_D, INK, int(S * 0.012))
    drop = drop.rotate(-18, center=(S * 0.72, S * 0.72), resample=Image.BICUBIC)
    im.alpha_composite(drop)
    d = ImageDraw.Draw(im)
    for k, (x, y) in enumerate([(0.66, 0.84), (0.75, 0.88), (0.83, 0.8)]):
        r = S * 0.025
        d.ellipse([S * x - r, S * y - r, S * x + r, S * y + r], fill=[GRASS, BLUE, YELLOW][k], outline=INK, width=max(2, int(S * 0.004)))
    # the bean
    bx, by, bw, bh = S * 0.37, S * 0.56, S * 0.25, S * 0.36
    body = [bx - bw / 2, by - bh, bx + bw / 2, by + bh * 0.02]
    d.ellipse([bx - bw * 0.42, by - S * 0.02, bx + bw * 0.42, by + S * 0.03], fill=(22, 48, 110, 90))
    d.rounded_rectangle(body, radius=int(bw / 2), fill=CREAM, outline=INK, width=int(S * 0.014))
    d.ellipse([bx - bw * 0.32, by - bh * 0.62, bx + bw * 0.32, by - bh * 0.16], fill=(255, 225, 238))
    for sx in (-1, 1):
        ex, ey, er = bx + sx * bw * 0.19, by - bh * 0.72, S * 0.042
        d.ellipse([ex - er, ey - er * 1.1, ex + er, ey + er * 1.1], fill=(255, 255, 255), outline=INK, width=int(S * 0.008))
        pr = er * 0.5
        d.ellipse([ex - pr + sx * S * 0.006, ey - pr + S * 0.008, ex + pr + sx * S * 0.006, ey + pr + S * 0.008], fill=INK)
    d.ellipse([bx - S * 0.03, by - bh * 0.52, bx + S * 0.03, by - bh * 0.46], fill=INK)
    # party hat
    hx, hy = bx + bw * 0.06, by - bh
    d.polygon([(hx - S * 0.06, hy + S * 0.01), (hx + S * 0.05, hy + S * 0.02), (hx + S * 0.01, hy - S * 0.13)], fill=YELLOW, outline=INK)
    d.ellipse([hx - S * 0.004 - S * 0.022, hy - S * 0.15, hx - S * 0.004 + S * 0.022, hy - S * 0.106], fill=PINK, outline=INK, width=int(S * 0.005))
    # arms up (cheering)
    for sx in (-1, 1):
        d.line([(bx + sx * bw * 0.48, by - bh * 0.45), (bx + sx * bw * 0.85, by - bh * 0.78)], fill=INK, width=int(S * 0.05))
        d.line([(bx + sx * bw * 0.48, by - bh * 0.45), (bx + sx * bw * 0.85, by - bh * 0.78)], fill=CREAM, width=int(S * 0.028))
    return im


def icon(size=1024):
    im = scene(size)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def splash(w, h):
    # TV test-card bars with the icon in the middle
    im = Image.new('RGBA', (w, h), INK + (255,))
    d = ImageDraw.Draw(im)
    bars = [PINK, YELLOW, BLUE, GRASS, CREAM, (255, 138, 61), INK]
    for i, c in enumerate(bars):
        d.rectangle([w * i / len(bars), 0, w * (i + 1) / len(bars), h], fill=c)
    side = int(min(w, h) * 0.56)
    ic = icon(side)
    frame = Image.new('RGBA', (side + side // 16, side + side // 16), (0, 0, 0, 0))
    ImageDraw.Draw(frame).rounded_rectangle([0, 0, frame.size[0] - 1, frame.size[1] - 1], radius=int(side * 0.24), fill=INK)
    frame.alpha_composite(ic, (side // 32, side // 32))
    im.alpha_composite(frame, ((w - frame.size[0]) // 2, (h - frame.size[1]) // 2))
    return im


def main():
    os.makedirs(os.path.join(GAME, 'public'), exist_ok=True)
    ic = icon(1024)
    ic.save(os.path.join(HERE, 'icon.png'))
    ic.resize((192, 192), Image.LANCZOS).save(os.path.join(GAME, 'public', 'icon.png'))
    splash(2732, 2732).convert('RGB').save(os.path.join(HERE, 'splash.png'))
    res = os.path.join(GAME, 'android-res')
    dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    full = scene(1024)
    for name, k in dens.items():
        d = os.path.join(res, f'mipmap-{name}')
        os.makedirs(d, exist_ok=True)
        n = int(48 * k)
        ic.resize((n, n), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        r = ic.resize((n, n), Image.LANCZOS)
        mk = Image.new('L', (n, n), 0); ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        ro = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ro.paste(r, (0, 0), mk)
        ro.save(os.path.join(d, 'ic_launcher_round.png'))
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
            d = os.path.join(res, f'drawable-{orient}-{name}')
            os.makedirs(d, exist_ok=True)
            splash(ww, hh).convert('RGB').save(os.path.join(d, 'splash.png'))
    vd = os.path.join(res, 'values')
    os.makedirs(vd, exist_ok=True)
    with open(os.path.join(vd, 'ic_launcher_background.xml'), 'w') as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FF6FB5</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
