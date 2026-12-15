#!/usr/bin/env python3
"""Builds the diversity contact sheet (ART_DIRECTION.md §4): one row per built game with its main
menu, two gameplay shots, a HUD close-up and the result screen, all from 844x390 screenshots.

Usage: python3 docs/diversity/make_sheet.py
Each game lists its five frames in ROWS below (paths inside games/<folder>/media/). A game is
skipped if its folder or frames do not exist yet. Output: docs/diversity/contact-sheet.jpg
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'docs', 'diversity', 'contact-sheet.jpg')

# folder, title, [menu, gameplay A, gameplay B, HUD source (cropped to the top band), result]
ROWS = [
    ('01-lava-escape-3d', 'Lava Escape 3D', ['01-main-menu.png', '03-gameplay-ember-steps.png', '06-gameplay-ch3-sinking-stones.png', '04-gameplay-ch2-twin-blades.png', '10-victory.png']),
    ('02-ball-run-3d', 'Ball Run 3D', ['01-main-menu.png', '05-gameplay-boost.png', '07-gameplay-sweeper.png', '09-gameplay-moving-platforms.png', '14-victory.png']),
    ('03-floor-is-disappearing', 'Floor Is Disappearing', ['01-main-menu.png', '05-gameplay-studio-a.png', '07-gameplay-noodle-sweep.png', '06-gameplay-crack.png', '15-victory.png']),
    ('04-mini-golf-world', 'Mini Golf World', ['01-main-menu.png', '06-gameplay-turning-tree.png', '09-gameplay-crystal-arms.png', '05-gameplay-aiming-toadstool-steps.png', '15-victory.png']),
    ('05-tower-climber', 'Tower Climber', ['01-main-menu.png', '06-gameplay-ladder.png', '08-gameplay-gear-lift.png', '10-gameplay-cloud-bridge.png', '14-victory.png']),
    ('06-treasure-island', 'Treasure Island', ['01-main-menu.png', '05-gameplay-1.png', '05-gameplay-2.png', '05-gameplay-3.png', '07-victory.png']),
]
CW, CH = 422, 195          # cell size (844x390 at half scale)
LABEL = 150
GAP = 6


def font(size):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def cell(path, hud=False):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if hud:  # the top half of the screen (where the HUD lives), zoomed 2x
        im = im.crop((0, 0, w // 2, h // 2))
    return im.resize((CW, CH), Image.LANCZOS)


def main():
    rows = [r for r in ROWS if all(os.path.exists(os.path.join(ROOT, 'games', r[0], 'media', f)) for f in r[2])]
    heads = ['Main menu', 'Gameplay', 'Gameplay', 'HUD close-up', 'Result']
    W = LABEL + 5 * (CW + GAP) + GAP
    H = 40 + len(rows) * (CH + GAP) + GAP
    sheet = Image.new('RGB', (W, H), (245, 245, 245))
    d = ImageDraw.Draw(sheet)
    for i, t in enumerate(heads):
        d.text((LABEL + GAP + i * (CW + GAP) + 8, 12), t, fill=(40, 40, 40), font=font(18))
    for r, (folder, title, frames) in enumerate(rows):
        y = 40 + r * (CH + GAP)
        d.text((10, y + CH // 2 - 30), f'{r + 1}.', fill=(40, 40, 40), font=font(22))
        words, line, lines = title.split(), '', []
        for wd in words:
            if len(line + ' ' + wd) > 13: lines.append(line); line = wd
            else: line = (line + ' ' + wd).strip()
        lines.append(line)
        for k, ln in enumerate(lines):
            d.text((10, y + CH // 2 - 4 + k * 22), ln, fill=(40, 40, 40), font=font(17))
        for c, f in enumerate(frames):
            im = cell(os.path.join(ROOT, 'games', folder, 'media', f), hud=(c == 3))
            sheet.paste(im, (LABEL + GAP + c * (CW + GAP), y))
    sheet.save(OUT, quality=86)
    print('contact sheet:', OUT, f'{len(rows)} games', sheet.size)


if __name__ == '__main__':
    main()
