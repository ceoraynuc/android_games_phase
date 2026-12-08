#!/usr/bin/env python3
"""Side-by-side sheet for the Ball Run 3D v2 redesign: Game 1 (Lava Escape 3D) vs Game 2 v1
(rejected, shared Game 1's UI kit) vs Game 2 v2 "Night Trials". Columns: menu, gameplay, result.
Usage: python3 docs/diversity/make_game1_vs_game2.py  ->  docs/diversity/game1-vs-game2.jpg"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G1 = os.path.join(ROOT, 'games', '01-lava-escape-3d', 'media')
G2 = os.path.join(ROOT, 'games', '02-ball-run-3d', 'media')
ROWS = [
    ('Game 1\nLava Escape 3D', [os.path.join(G1, f) for f in ('01-main-menu.png', '03-gameplay-ember-steps.png', '10-victory.png')]),
    ('Game 2 v1\n(Dec 6, rejected)', [os.path.join(G2, 'v1', f) for f in ('01-main-menu.png', '05-gameplay-boost.png', '14-victory.png')]),
    ('Game 2 v2\nNight Trials', [os.path.join(G2, f) for f in ('01-main-menu.png', '07-gameplay-sweeper.png', '14-victory.png')]),
]
CW, CH, LABEL, GAP = 560, 259, 190, 6


def font(size):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


W = LABEL + 3 * (CW + GAP) + GAP
H = 40 + len(ROWS) * (CH + GAP) + GAP
sheet = Image.new('RGB', (W, H), (14, 14, 18))
d = ImageDraw.Draw(sheet)
for i, t in enumerate(('Main menu', 'Gameplay', 'Result')):
    d.text((LABEL + GAP + i * (CW + GAP) + 8, 10), t, fill=(220, 220, 220), font=font(20))
for r, (label, files) in enumerate(ROWS):
    y = 40 + r * (CH + GAP)
    d.multiline_text((12, y + CH // 2 - 26), label, fill=(240, 240, 240), font=font(19), spacing=6)
    for c, f in enumerate(files):
        im = Image.open(f).convert('RGB').resize((CW, CH), Image.LANCZOS)
        sheet.paste(im, (LABEL + GAP + c * (CW + GAP), y))
out = os.path.join(ROOT, 'docs', 'diversity', 'game1-vs-game2.jpg')
sheet.save(out, quality=86)
print(out, sheet.size)
