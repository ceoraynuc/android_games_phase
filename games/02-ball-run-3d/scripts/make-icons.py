#!/usr/bin/env python3
"""v2 "Night Trials" launcher icon + splash: a chrome ball with a cyan timing band racing over
cyan / red light streaks on night blue. Writes assets/, public/icon.png and android-res/.
Usage: python3 scripts/make-icons.py   (from the game folder)"""
import os
from PIL import Image, ImageDraw, ImageFilter

NIGHT = (7, 9, 15)
CYAN = (41, 225, 255)
RED = (255, 46, 76)
AMBER = (255, 170, 51)


def emblem(size, bg=True):
    S = size * 2  # supersample
    im = Image.new('RGBA', (S, S), NIGHT + (255,) if bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if bg:
        # horizon glow
        glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse((-S * 0.3, S * 0.55, S * 1.3, S * 1.35), fill=AMBER + (70,))
        im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(S * 0.08)))
        d = ImageDraw.Draw(im)
    # skewed light streaks
    streaks = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(streaks)
    for i, (col, y, w) in enumerate([(CYAN, 0.58, 0.05), (RED, 0.68, 0.035), (CYAN, 0.75, 0.02), (AMBER, 0.47, 0.02)]):
        y0 = S * y
        sd.polygon([(S * 0.02, y0 + S * w), (S * 0.62, y0 - S * 0.03 + S * w), (S * 0.62 + S * 0.03, y0 - S * 0.03), (S * 0.08, y0)], fill=col + (235,))
    im = Image.alpha_composite(im, streaks.filter(ImageFilter.GaussianBlur(S * 0.006)))
    blur = streaks.filter(ImageFilter.GaussianBlur(S * 0.03))
    im = Image.alpha_composite(im, blur)
    # chrome ball
    cx, cy, r = S * 0.6, S * 0.5, S * 0.25
    ball = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(ball)
    steps = 60
    for k in range(steps):
        t = k / (steps - 1)
        # vertical chrome gradient: bright sky top, dark horizon line, lit floor
        if t < 0.48:
            c = tuple(int(a + (b - a) * (t / 0.48)) for a, b in zip((244, 247, 250), (150, 163, 180)))
        elif t < 0.54:
            c = (40, 48, 62)
        else:
            c = tuple(int(a + (b - a) * ((t - 0.54) / 0.46)) for a, b in zip((90, 100, 116), (200, 170, 130)))
        y0 = cy - r + 2 * r * t
        bd.rectangle((cx - r, y0, cx + r, y0 + 2 * r / steps + 2), fill=c + (255,))
    bd.rectangle((cx - r, cy - r * 0.03, cx + r, cy + r * 0.05), fill=CYAN + (255,))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    # rim darkening (concentric rings) and a soft specular highlight
    dark = Image.new('L', (S, S), 0)
    dd = ImageDraw.Draw(dark)
    for k in range(40):
        t = k / 39
        rr = r * (1 - 0.35 * t)
        dd.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=int(150 * (1 - t) ** 2.2))
    dark = dark.filter(ImageFilter.GaussianBlur(S * 0.01))
    ball = Image.alpha_composite(ball, Image.merge('RGBA', (*Image.new('RGB', (S, S), NIGHT).split(), dark)))
    hl = Image.new('L', (S, S), 0)
    ImageDraw.Draw(hl).ellipse((cx - r * 0.55, cy - r * 0.78, cx + r * 0.1, cy - r * 0.42), fill=210)
    hl = hl.filter(ImageFilter.GaussianBlur(S * 0.02))
    ball = Image.alpha_composite(ball, Image.merge('RGBA', (*Image.new('RGB', (S, S), (255, 255, 255)).split(), hl)))
    rim = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(rim).ellipse((cx - r, cy - r, cx + r, cy + r), outline=CYAN + (200,), width=int(S * 0.008))
    ball.putalpha(mask)
    im = Image.alpha_composite(im, ball)
    im = Image.alpha_composite(im, rim)
    return im.resize((size, size), Image.LANCZOS)


def splash(w, h):
    im = Image.new('RGB', (w, h), NIGHT)
    e = emblem(min(w, h) // 2, bg=False)
    im.paste(e, ((w - e.width) // 2, (h - e.height) // 2), e)
    return im


here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(here)
emblem(1024).save('assets/icon.png')
emblem(192).save('public/icon.png')
splash(2732, 2732).save('assets/splash.png')
for dens, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    e = emblem(s)
    e.save(f'android-res/mipmap-{dens}/ic_launcher.png')
    m = Image.new('L', (s, s), 0)
    ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    rr = e.copy(); rr.putalpha(m); rr.save(f'android-res/mipmap-{dens}/ic_launcher_round.png')
    fs = int(s * 2.25)
    fg = Image.new('RGBA', (fs, fs), (0, 0, 0, 0))
    inner = emblem(int(fs * 0.62), bg=False)
    fg.paste(inner, ((fs - inner.width) // 2, (fs - inner.height) // 2), inner)
    fg.save(f'android-res/mipmap-{dens}/ic_launcher_foreground.png')
for root, _, files in os.walk('android-res'):
    for f in files:
        if f == 'splash.png':
            p = os.path.join(root, f)
            w, h = Image.open(p).size
            splash(w, h).save(p)
with open('android-res/values/ic_launcher_background.xml', 'w') as fh:
    fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#07090F</color>\n</resources>\n')
print('icons + splash written')
