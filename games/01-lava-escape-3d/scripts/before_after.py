#!/usr/bin/env python3
"""Before/after sheet: v3 (media/v3/) next to v4 (media/), same screens. Output: media/before-after.jpg"""
import os
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = os.path.join(here, 'media')
PAIRS = [('Main menu', '01-main-menu.png'), ('Level select', '02b-level-select-chapter1.png'), ('Gameplay, chapter I', '03-gameplay-ember-steps.png'),
         ('Gameplay, chapter II', '04-gameplay-ch2-twin-blades.png'), ('Gameplay, chapter III', '06-gameplay-ch3-sinking-stones.png'), ('Result', '10-victory.png')]
CW, CH, LAB, TOP, GAP = 640, 296, 190, 44, 8
def font(sz):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()
W = LAB + 2 * CW + 3 * GAP; H = TOP + len(PAIRS) * (CH + GAP) + GAP
sheet = Image.new('RGB', (W, H), (14, 11, 10)); d = ImageDraw.Draw(sheet)
d.text((LAB + GAP, 12), 'v3 "Volcano Toybox" (Dec 6)', fill=(200, 190, 180), font=font(20))
d.text((LAB + 2 * GAP + CW, 12), 'v4 "Cinematic volcanic" (Dec 8)', fill=(255, 179, 71), font=font(20))
for i, (label, f) in enumerate(PAIRS):
    y = TOP + i * (CH + GAP)
    d.text((12, y + CH // 2 - 12), label, fill=(237, 230, 221), font=font(17))
    for j, p in enumerate([os.path.join(M, 'v3', f), os.path.join(M, f)]):
        if os.path.exists(p):
            sheet.paste(Image.open(p).convert('RGB').resize((CW, CH), Image.LANCZOS), (LAB + GAP + j * (CW + GAP), y))
sheet.save(os.path.join(M, 'before-after.jpg'), quality=86)
print('saved', os.path.join(M, 'before-after.jpg'))
