"""Generates the original launcher icon and splash screen for Ball Run 3D.

Run:  python3 assets/make_art.py
Outputs: assets/icon.png (1024), assets/splash.png (2732), public/icon.png and
android-res/** (mipmaps + splash drawables copied into the Capacitor Android project by CI).
Art: synthwave sky with a striped sun, a neon track running to the horizon and a glossy striped ball.
"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def gradient(size, stops):
    w, h = size
    im = Image.new('RGBA', size)
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            if stops[i][0] <= t <= stops[i + 1][0]:
                k = (t - stops[i][0]) / max(1e-6, stops[i + 1][0] - stops[i][0])
                d.line([(0, y), (w, y)], fill=lerp(stops[i][1], stops[i + 1][1], k) + (255,))
                break
    return im


def draw_scene(w, h, scale, with_title=False):
    S = 4  # supersample
    W, H = w * S, h * S
    im = gradient((W, H), [(0, (27, 20, 70)), (0.38, (122, 42, 140)), (0.56, (255, 122, 89)), (0.6, (192, 80, 142)), (1, (60, 30, 110))])
    d = ImageDraw.Draw(im)
    hz = H * 0.56
    # striped sun
    sr = W * 0.24
    sun = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sun)
    for y in range(int(hz - sr), int(hz)):
        t = (y - (hz - sr)) / sr
        col = lerp((255, 211, 79), (255, 61, 168), t)
        half = math.sqrt(max(0, sr * sr - (y - hz) ** 2))
        cut = t > 0.45 and int((t - 0.45) * 14) % 2 == 1
        if not cut:
            sd.line([(W / 2 - half, y), (W / 2 + half, y)], fill=col + (255,))
    glow = sun.filter(ImageFilter.GaussianBlur(W * 0.03))
    im.alpha_composite(glow); im.alpha_composite(sun)
    d = ImageDraw.Draw(im)
    # mountains with glowing ridges
    for (x0, x1, pk, col) in [(-0.1, 0.45, 0.13, (60, 24, 110)), (0.55, 1.1, 0.15, (60, 24, 110)), (0.2, 0.75, 0.08, (80, 30, 130))]:
        pts = [(W * x0, hz), (W * (x0 + x1) / 2, hz - H * pk), (W * x1, hz)]
        d.polygon(pts, fill=col)
        d.line(pts, fill=(34, 228, 255), width=int(W * 0.006))
    # cloud sea
    d.rectangle([0, hz, W, H], fill=(150, 70, 150))
    for i in range(10):
        cy = hz + (i + 1) * H * 0.045
        d.ellipse([W * ((i * 0.37) % 1) - W * 0.3, cy - H * 0.02, W * ((i * 0.37) % 1) + W * 0.3, cy + H * 0.05], fill=(255, 179, 208, 255) if i % 2 else (230, 140, 200, 255))
    # neon track (perspective)
    tw0, tw1 = W * 0.04, W * 0.62
    ty0, ty1 = hz + H * 0.02, H * 1.02
    poly = [(W / 2 - tw0, ty0), (W / 2 + tw0, ty0), (W / 2 + tw1, ty1), (W / 2 - tw1, ty1)]
    d.polygon(poly, fill=(43, 33, 112))
    for k in range(1, 9):
        t = (k / 9) ** 2
        y = ty0 + (ty1 - ty0) * t
        hw = tw0 + (tw1 - tw0) * t
        d.line([(W / 2 - hw, y), (W / 2 + hw, y)], fill=(141, 132, 255), width=int(W * 0.003))
    for side in (-1, 1):
        d.line([(W / 2 + side * tw0, ty0), (W / 2 + side * tw1, ty1)], fill=(34, 228, 255) if side < 0 else (255, 61, 168), width=int(W * 0.018))
    # chevrons
    for k in range(3):
        t = 0.35 + k * 0.2
        y = ty0 + (ty1 - ty0) * t * t
        hw = (tw0 + (tw1 - tw0) * t * t) * 0.25
        d.line([(W / 2 - hw, y + hw * 0.45), (W / 2, y), (W / 2 + hw, y + hw * 0.45)], fill=(182, 255, 59), width=int(W * 0.012))
    # ball
    br = W * 0.2
    bx, by = W / 2, H * 0.7
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse([bx - br * 0.9, by + br * 0.75, bx + br * 0.9, by + br * 1.05], fill=(10, 0, 40, 160))
    im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(W * 0.01)))
    ball = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(ball)
    bd.ellipse([bx - br, by - br, bx + br, by + br], fill=(34, 228, 255))
    mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).ellipse([bx - br, by - br, bx + br, by + br], fill=255)
    stripes = Image.new('RGBA', (W, H), (0, 0, 0, 0)); st = ImageDraw.Draw(stripes)
    st.rectangle([0, by - br * 0.28, W, by + br * 0.22], fill=(27, 20, 70))
    st.rectangle([0, by - br * 0.06, W, by + br * 0.0], fill=(182, 255, 59))
    st.rectangle([0, by - br * 0.34, W, by - br * 0.28], fill=(244, 241, 255)); st.rectangle([0, by + br * 0.22, W, by + br * 0.28], fill=(244, 241, 255))
    st.ellipse([bx - br * 0.26, by - br * 0.3, bx + br * 0.26, by + br * 0.24], fill=(244, 241, 255))
    star = []
    for i in range(10):
        a = -math.pi / 2 + i / 10 * math.pi * 2
        r = br * (0.2 if i % 2 == 0 else 0.085)
        star.append((bx + math.cos(a) * r, by - br * 0.03 + math.sin(a) * r))
    st.polygon(star, fill=(255, 178, 63))
    ball.paste(stripes, (0, 0), Image.composite(stripes, Image.new('RGBA', (W, H)), mask).split()[3])
    shade = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sh = ImageDraw.Draw(shade)
    for i in range(60):
        t = i / 60
        r = br * (1.05 - t)
        sh.ellipse([bx - br * 0.3 * t - r, by - br * 0.35 * t - r, bx - br * 0.3 * t + r, by - br * 0.35 * t + r], fill=(20, 10, 60, int(90 * (1 - t) ** 3)) if t < 0.5 else (255, 255, 255, int(4 * (t - 0.5) * 2 * 8)))
    rim = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(rim).ellipse([bx - br, by - br, bx + br, by + br], outline=(15, 10, 46, 255), width=int(W * 0.012))
    ball.alpha_composite(Image.composite(shade, Image.new('RGBA', (W, H)), mask))
    im.alpha_composite(ball)
    hl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(hl).ellipse([bx - br * 0.6, by - br * 0.75, bx - br * 0.15, by - br * 0.45], fill=(255, 255, 255, 200))
    im.alpha_composite(hl.filter(ImageFilter.GaussianBlur(W * 0.006)))
    im.alpha_composite(rim)
    return im.resize((w, h), Image.LANCZOS)


def icon(size=1024):
    im = draw_scene(size, size, size / 1024 * 1.35)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.2), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def splash(w, h):
    im = gradient((w, h), [(0, (27, 20, 70)), (1, (90, 30, 110))])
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
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1B1446</color>\n</resources>\n')
    print('art generated')


if __name__ == '__main__':
    main()
