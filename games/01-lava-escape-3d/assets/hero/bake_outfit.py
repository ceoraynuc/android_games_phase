#!/usr/bin/env python3
"""Paints the explorer outfit onto the CC0 Quaternius "Universal Base Characters" body (Lava Escape v4).

The base character ships as a body in underwear. This script turns it into one of the game's
characters by baking clothing straight into its textures and geometry:
  * rasterises every triangle into UV space with its bind-pose position and normal (a "position map"),
  * decides per texel what it is (boots, trousers, belt, jacket, rolled cuffs, scarf shadow, skin...)
    from that position, then paints fabric/leather with procedural weave, seams, pockets and wear,
  * replaces the anatomy normal map with fabric micro-normals on clothes (skin keeps the original),
  * pushes clothed vertices out along their normals (trousers baggier towards the knee, jacket
    collar, boot cuffs) and writes the new positions to <out>/positions.bin.

Usage: python3 bake_outfit.py <character.gltf> <outdir> <outfit>   (outfit: zain | noor | bilal)
Outputs <outdir>/<outfit>_base.jpg, _normal.png, _rough.jpg and _positions.bin (float32 xyz).
"""
import json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter

SIZE = 1024

OUTFITS = {
    # Zain: teal field jacket with rolled sleeves, charcoal cargo trousers, leather boots
    'zain': dict(jacket=(0x2B, 0x67, 0x6C), jacket2=(0x1F, 0x4E, 0x53), shirt=(0xC9, 0xBF, 0xB2),
                 trousers=(0x4A, 0x40, 0x38), boots=(0x6A, 0x43, 0x27), belt=(0x3A, 0x26, 0x18),
                 skin=(0.95, 0.80, 0.68), sleeve=0.50, beard=0.85, collar='v'),
    # Noor: ash-white parka over a rust shirt, dark trousers, tall boots
    'noor': dict(jacket=(0xD8, 0xCF, 0xC2), jacket2=(0xB4, 0xA9, 0x9B), shirt=(0xA4, 0x45, 0x2C),
                 trousers=(0x37, 0x33, 0x36), boots=(0x55, 0x37, 0x24), belt=(0x2E, 0x22, 0x1A),
                 skin=(0.92, 0.78, 0.66), sleeve=0.62, beard=0.0, collar='v'),
    # Bilal: ochre canvas jacket, olive trousers
    'bilal': dict(jacket=(0xB8, 0x86, 0x3B), jacket2=(0x8E, 0x66, 0x2C), shirt=(0x2F, 0x2C, 0x2B),
                  trousers=(0x4B, 0x4E, 0x3A), boots=(0x3E, 0x2E, 0x22), belt=(0x2A, 0x1E, 0x16),
                  skin=(0.74, 0.58, 0.46), sleeve=0.62, beard=0.0, collar='v'),
}


def load_gltf(path):
    j = json.load(open(path))
    base = os.path.dirname(path)
    bins = [open(os.path.join(base, b['uri']), 'rb').read() for b in j['buffers']]
    CT = {5126: ('f', 4), 5123: ('H', 2), 5125: ('I', 4), 5121: ('B', 1)}
    NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

    def acc(i):
        a = j['accessors'][i]
        bv = j['bufferViews'][a['bufferView']]
        fmt, sz = CT[a['componentType']]
        n = NC[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride', sz * n)
        raw = bins[bv['buffer']]
        dt = np.dtype({'f': '<f4', 'H': '<u2', 'I': '<u4', 'B': 'u1'}[fmt])
        if stride == sz * n:
            arr = np.frombuffer(raw, dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n)
        else:
            arr = np.stack([np.frombuffer(raw, dtype=dt, count=n, offset=off + k * stride) for k in range(a['count'])])
        return arr.astype(np.float64) if fmt == 'f' else arr.astype(np.int64)
    return j, acc, base


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def vnoise(p, scale, seed=0):
    """cheap 3D value noise on arrays of points (N,3)."""
    q = p * scale + seed * 17.13
    i = np.floor(q); f = q - i
    f = f * f * (3 - 2 * f)

    def h(ix, iy, iz):
        n = np.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453
        return n - np.floor(n)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * h(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz)
    return out


def regions(P, N, O):
    """Masks (0..1) per point for each garment, from bind-pose position P (T-pose, +Z front, metres)."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    ax = np.abs(x)
    arm = ax > 0.24 + 0.0 * y  # T-pose arms stretch along x
    arm = (ax > 0.25) & (y > 1.28)
    m = {}
    m['boot'] = (1 - smooth(0.26, 0.30, y)) * (~arm)
    leg_top = 1.055
    m['trousers'] = smooth(0.26, 0.30, y) * (1 - smooth(leg_top - 0.01, leg_top + 0.01, y)) * (~arm)
    m['belt'] = smooth(leg_top - 0.01, leg_top + 0.01, y) * (1 - smooth(1.10, 1.11, y)) * (~arm)
    torso = smooth(1.10, 1.11, y) * (~arm)
    # neck opening: the jacket stops at the collar; a V at the front shows the shirt
    neck = smooth(1.47, 1.50, y)
    vdepth = 9.0  # no V: a crew collar (the scarf covers the neck)
    front = z > 0.02
    vmask = front & (ax < (y - vdepth) * 0.55) & (y > vdepth)
    sleeve_end = O['sleeve']
    m['shirt'] = torso * vmask * (1 - neck)
    m['jacket'] = torso * (1 - neck) * (~vmask)
    # sleeves: jacket on the upper arm, a rolled cuff, then skin
    sl = arm * (1 - smooth(sleeve_end - 0.005, sleeve_end + 0.005, ax))
    cuff = arm * smooth(sleeve_end - 0.055, sleeve_end - 0.045, ax) * (1 - smooth(sleeve_end - 0.005, sleeve_end + 0.005, ax))
    m['jacket'] = np.maximum(m['jacket'], sl * (1 - cuff))
    m['cuff'] = cuff
    # fingerless gloves: palm/back of hand, not the fingers
    m['glove'] = arm * smooth(0.705, 0.715, ax) * (1 - smooth(0.80, 0.81, ax))
    m['collar'] = torso * smooth(1.45, 1.47, y) * (1 - smooth(1.53, 1.545, y)) * (~vmask)
    m['skin'] = np.clip(1 - m['boot'] - m['trousers'] - m['belt'] - m['shirt'] - m['jacket'] - m['cuff'] - m['glove'] - m['collar'], 0, 1)
    return m


def inflate(P, N, O):
    m = regions(P, N, O)
    y = P[:, 1]
    # trousers: looser at the knee/shin; boots: thick leather with a cuff; jacket: one layer of canvas
    knee = smooth(0.30, 0.50, y) * (1 - smooth(0.62, 0.90, y))
    d = (m['trousers'] * (0.010 + 0.010 * knee) + m['boot'] * (0.012 + 0.006 * smooth(0.22, 0.28, y))
         + m['belt'] * 0.016 + m['jacket'] * 0.013 + m['cuff'] * 0.020 + m['collar'] * 0.022 + m['shirt'] * 0.006
         + m['glove'] * 0.004)
    # no inflation on the soles (keeps the feet planted on the ground plane)
    d *= smooth(0.0, 0.025, y)
    return P + N * d[:, None]


def main():
    src, out, who = sys.argv[1], sys.argv[2], sys.argv[3]
    O = OUTFITS[who]
    os.makedirs(out, exist_ok=True)
    j, acc, base = load_gltf(src)
    body = [m for m in j['meshes'] if m['primitives'][0]['material'] == 2 or 'Retopology' in m['name'] or 'Body' in m['name']]
    prim = j['meshes'][2]['primitives'][0] if len(j['meshes']) > 2 else j['meshes'][0]['primitives'][0]
    P = acc(prim['attributes']['POSITION'])
    N = acc(prim['attributes']['NORMAL'])
    UV = acc(prim['attributes']['TEXCOORD_0'])
    I = acc(prim['indices']).reshape(-1, 3)
    mat = j['materials'][prim['material']]
    img = lambda idx: os.path.join(base, j['images'][j['textures'][idx]['source']]['uri'])
    base_im = Image.open(img(mat['pbrMetallicRoughness']['baseColorTexture']['index'])).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
    norm_im = Image.open(img(mat['normalTexture']['index'])).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
    rough_idx = mat['pbrMetallicRoughness'].get('metallicRoughnessTexture', {}).get('index')
    rough_im = Image.open(img(rough_idx)).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS) if rough_idx is not None else Image.new('RGB', (SIZE, SIZE), (0, 200, 0))

    # ---- rasterise bind-pose position + normal into UV space
    pos_map = np.zeros((SIZE, SIZE, 3)); nrm_map = np.zeros((SIZE, SIZE, 3)); cov = np.zeros((SIZE, SIZE), bool)
    uvp = UV * SIZE
    for tri in I:
        a, b, c = uvp[tri]
        xmin = int(max(0, np.floor(min(a[0], b[0], c[0])))); xmax = int(min(SIZE - 1, np.ceil(max(a[0], b[0], c[0]))))
        ymin = int(max(0, np.floor(min(a[1], b[1], c[1])))); ymax = int(min(SIZE - 1, np.ceil(max(a[1], b[1], c[1]))))
        if xmax < xmin or ymax < ymin:
            continue
        xs, ys = np.meshgrid(np.arange(xmin, xmax + 1) + 0.5, np.arange(ymin, ymax + 1) + 0.5)
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12:
            continue
        w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den
        w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
        w2 = 1 - w0 - w1
        e = -0.02  # slight overdraw closes hairline seams
        inside = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not inside.any():
            continue
        yy, xx = ys[inside].astype(int), xs[inside].astype(int)
        W = np.stack([w0[inside], w1[inside], w2[inside]], 1)
        pos_map[yy, xx] = W @ P[tri]
        nrm_map[yy, xx] = W @ N[tri]
        cov[yy, xx] = True
    # dilate coverage a few texels so mip filtering does not pull in unpainted colour
    for _ in range(6):
        grow = ~cov
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(cov, dy, 0), dx, 1)
            take = grow & sh
            if take.any():
                pos_map[take] = np.roll(np.roll(pos_map, dy, 0), dx, 1)[take]
                nrm_map[take] = np.roll(np.roll(nrm_map, dy, 0), dx, 1)[take]
                cov = cov | take
                grow = ~cov
    flat = cov.reshape(-1)
    Pm = pos_map.reshape(-1, 3)[flat]
    Nm = nrm_map.reshape(-1, 3)[flat]
    M = regions(Pm, Nm, O)

    col = np.asarray(base_im, dtype=np.float64).reshape(-1, 3)[flat] / 255.0
    nrm = np.asarray(norm_im, dtype=np.float64).reshape(-1, 3)[flat] / 255.0
    rgh = np.asarray(rough_im, dtype=np.float64).reshape(-1, 3)[flat] / 255.0
    x, y, z = Pm[:, 0], Pm[:, 1], Pm[:, 2]
    ax = np.abs(x)

    # ---- skin: warmer, deeper tone; soften the stubble (young characters)
    skin = col * np.array(O['skin'])
    lum = col.mean(1)
    jaw = smooth(1.555, 1.575, y) * (1 - smooth(1.64, 1.66, y)) * (z > 0.0) * O['beard']
    ref = np.array([0.80, 0.57, 0.43]) * np.array(O['skin'])
    skin = skin * (1 - jaw[:, None] * 0.75) + ref * jaw[:, None] * 0.75 * (0.85 + 0.3 * (lum[:, None] - 0.5))
    if O['beard'] == 0:  # clean faces: remove the stubble completely
        face = smooth(1.55, 1.57, y) * (1 - smooth(1.665, 1.68, y)) * (z > -0.02)
        skin = skin * (1 - face[:, None] * 0.8) + ref * face[:, None] * 0.8 * (0.9 + 0.25 * (lum[:, None] - 0.5))

    def cloth(c, scale, seed, amt):
        c = np.array(c) / 255.0
        n1 = vnoise(Pm, scale, seed); n2 = vnoise(Pm, scale * 9, seed + 3)
        # weave (fine cross-hatch from position), fading dirt towards the hems
        weave = 0.5 + 0.5 * np.sin(Pm[:, 1] * 2600) * np.sin((Pm[:, 0] + Pm[:, 2]) * 2600)
        v = 1 + (n1 - 0.5) * amt + (n2 - 0.5) * amt * 0.5 + (weave - 0.5) * 0.06
        return c[None, :] * v[:, None]

    jacket = cloth(O['jacket'], 18, 1, 0.12)
    # shoulder yoke and sleeve tops a shade darker; worn pale edges at the hem
    yoke = smooth(1.40, 1.43, y) * (1 - (ax > 0.25))
    jacket = jacket * (1 - 0.18 * yoke[:, None])
    jacket2 = np.array(O['jacket2']) / 255.0
    # chest pockets with flaps (front)
    pk = (z > 0.04) & (ax > 0.055) & (ax < 0.15) & (y > 1.25) & (y < 1.37)
    flap = pk & (y > 1.335)
    jacket[pk] = jacket[pk] * 0.92
    jacket[flap] = jacket2 * 1.0
    # placket / zip line down the front
    zipl = (z > 0.04) & (ax < 0.008) & (y < 1.36)
    jacket[zipl] = np.array([0.55, 0.44, 0.25])
    # side seams + sleeve seam lines
    seam = (np.abs(np.abs(x) - 0.165) < 0.004) & (y < 1.42) & (ax < 0.25)
    jacket[seam] *= 0.72
    jacket *= (1 - 0.25 * (1 - smooth(1.06, 1.12, y)))[:, None] * 0 + 1  # (kept flat)
    hem = (1 - smooth(1.11, 1.13, y))
    jacket = jacket * (1 - hem[:, None] * 0.25)

    shirt = cloth(O['shirt'], 25, 2, 0.12)
    collar = cloth(O['jacket2'], 18, 7, 0.15)
    cuff = cloth(O['jacket'], 18, 1, 0.15) * 1.12
    trousers = cloth(O['trousers'], 14, 4, 0.16)
    # cargo pockets on the thighs + knee patches
    cargo = (ax > 0.135) & (ax < 0.25) & (y > 0.58) & (y < 0.75) & (z > -0.10) & (z < 0.03)
    trousers[cargo] *= 0.82
    knee = (z > 0.0) & (y > 0.43) & (y < 0.55)
    trousers[knee] *= 0.88
    # ash dust on the lower legs
    dust = (1 - smooth(0.30, 0.55, y)) * vnoise(Pm, 30, 9)
    trousers = trousers * (1 - dust[:, None] * 0.35) + np.array([0.72, 0.68, 0.64]) * dust[:, None] * 0.35
    boots = cloth(O['boots'], 22, 5, 0.35)
    sole = (1 - smooth(0.03, 0.04, y))
    boots = boots * (1 - sole[:, None] * 0.7)
    welt = (np.abs(y - 0.045) < 0.006)
    boots[welt] *= 0.6
    lace = (z > 0.05) & (ax < 0.13) & (y > 0.06) & (y < 0.26) & (np.sin(y * 420) > 0.55)
    boots[lace] = np.array([0.18, 0.12, 0.08])
    cuffb = (y > 0.265) & (y < 0.30)
    boots[cuffb] *= 1.15
    belt = cloth(O['belt'], 30, 6, 0.3)
    buckle = (z > 0.06) & (ax < 0.03)
    belt[buckle] = np.array([0.70, 0.55, 0.28])
    glove = cloth((0x3B, 0x2A, 0x1E), 30, 8, 0.3)

    C = (skin * M['skin'][:, None] + jacket * M['jacket'][:, None] + shirt * M['shirt'][:, None] + collar * M['collar'][:, None]
         + cuff * M['cuff'][:, None] + trousers * M['trousers'][:, None] + boots * M['boot'][:, None] + belt * M['belt'][:, None]
         + glove * M['glove'][:, None])
    # ambient-occlusion-ish darkening in the armpits / crotch / under the collar from the original texture
    C = np.clip(C, 0, 1)

    # ---- normals: original on skin, fabric micro-detail on clothes
    clothed = 1 - M['skin']
    fn = np.stack([vnoise(Pm, 160, 11) - 0.5, vnoise(Pm, 160, 12) - 0.5, np.ones(len(Pm))], 1)
    fn[:, :2] *= 0.18
    # stitched seams read as grooves
    fn[seam, 0] += 0.25
    fn = fn / np.linalg.norm(fn, axis=1, keepdims=True) * 0.5 + 0.5
    Nn = nrm * (1 - clothed[:, None]) + fn * clothed[:, None]
    # roughness (G channel): canvas 0.9, leather 0.55, buckle 0.35, skin from the original
    r = rgh[:, 1] * M['skin'] + 0.92 * (M['jacket'] + M['trousers'] + M['shirt'] + M['collar'] + M['cuff']) + 0.6 * (M['boot'] + M['belt'] + M['glove'])
    r[buckle & (M['belt'] > 0.5)] = 0.35
    R = np.stack([np.zeros_like(r), np.clip(r, 0, 1), np.zeros_like(r)], 1)

    def write(arr, orig, path, q=None):
        full = np.asarray(orig, dtype=np.float64).reshape(-1, 3) / 255.0
        full = full.copy()
        full[flat] = arr
        im = Image.fromarray((np.clip(full, 0, 1) * 255).astype(np.uint8).reshape(SIZE, SIZE, 3))
        if q:
            im.save(path, quality=q)
        else:
            im.save(path)
    write(C, base_im, os.path.join(out, f'{who}_base.jpg'), 90)
    write(Nn, norm_im, os.path.join(out, f'{who}_normal.png'))
    write(R, rough_im, os.path.join(out, f'{who}_rough.jpg'), 90)

    P2 = inflate(P, N, O)
    # boots: smooth away the toes (Laplacian smoothing over welded vertices below the ankle)
    key = np.round(P / 1e-5).astype(np.int64)
    _, weld = np.unique(key, axis=0, return_inverse=True)
    weld = weld.reshape(-1)
    nW = weld.max() + 1
    WP = np.zeros((nW, 3)); cnt = np.zeros(nW)
    np.add.at(WP, weld, P2); np.add.at(cnt, weld, 1); WP /= cnt[:, None]
    edges = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    ea, eb = weld[edges[:, 0]], weld[edges[:, 1]]
    Wy = WP[:, 1].copy()
    foot = (1 - smooth(0.07, 0.11, Wy))[:, None]
    for _ in range(14):
        acc_ = np.zeros_like(WP); c2 = np.zeros(nW)
        np.add.at(acc_, ea, WP[eb]); np.add.at(c2, ea, 1)
        np.add.at(acc_, eb, WP[ea]); np.add.at(c2, eb, 1)
        avg = acc_ / np.maximum(c2, 1)[:, None]
        nxt = WP + (avg - WP) * 0.6 * foot
        nxt[:, 1] = np.maximum(nxt[:, 1], np.minimum(WP[:, 1], 0.0))  # keep the soles on the ground
        WP = nxt
    P2 = WP[weld].astype(np.float32)
    open(os.path.join(out, f'{who}_positions.bin'), 'wb').write(P2.tobytes())
    print(who, 'baked', len(I), 'triangles, texels', int(flat.sum()), 'bounds', P2.min(0), P2.max(0))


if __name__ == '__main__':
    main()
