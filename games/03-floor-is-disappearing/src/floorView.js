// Draws the arena's tiles with thin instances (one draw call per tile kind): idle tiles breathe a
// little, worn tiles darken, warned tiles shiver and flash pink/white, dropped tiles tumble into the
// ball pit, regrown tiles pop back up with an overshoot.
import { Matrix, Quaternion, Vector3, Color3 } from '@babylonjs/core';
import { tileMesh, tileTexture, plastic, C3 } from './props.js';
import { THEMES } from './studio.js';

const WHITE = new Color3(1, 1, 1), PINK = C3('#FF6FB5'), HOT = C3('#FF3D8B');

export class FloorView {
  constructor(scene) { this.scene = scene; this.meshes = []; this.arena = null; }

  build(arena, setId) {
    this.dispose();
    const s = this.scene, th = THEMES[setId];
    this.arena = arena;
    const shape = arena.shape;
    const faceKind = setId === 'sky' ? 'cloud' : shape === 'square' ? 'pad' : 'hex';
    const kinds = { normal: { tex: tileTexture(s, faceKind), list: [] }, bounce: { tex: tileTexture(s, 'bounce'), list: [] } };
    for (const t of arena.tiles) (kinds[t.kind] || kinds.normal).list.push(t);
    const pal = th.tiles.map(C3);
    for (const [k, K] of Object.entries(kinds)) {
      if (!K.list.length) continue;
      const m = tileMesh(s, shape, 'tiles-' + k);
      m.material = plastic(s, 'tileM-' + k, '#ffffff', { spec: 0.32, power: 28, rim: 0.18, tex: K.tex });
      const n = K.list.length;
      const mats = new Float32Array(n * 16), cols = new Float32Array(n * 4);
      K.list.forEach((t, i) => {
        let c;
        if (k === 'bounce') c = C3('#6BD36B');
        else if (shape === 'square') c = pal[Math.round(t.ring) % pal.length];
        else if (setId === 'sky') c = pal[Math.round(t.ring) % pal.length];
        else c = pal[(((t.a - t.b) % 3) + 3) % 3];
        if (t.f > 0) c = c.scale(0.82);
        t.base = c; t.vi = i; t.view = K; t.anim = { y: 0, vy: 0, rx: 0, rz: 0, pop: 1 };
        Matrix.Translation(t.x, t.y, t.z).copyToArray(mats, i * 16);
        cols.set([c.r, c.g, c.b, 1], i * 4);
      });
      m.thinInstanceSetBuffer('matrix', mats, 16, false);
      m.thinInstanceSetBuffer('color', cols, 4, false);
      m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
      K.mesh = m; K.mats = mats; K.cols = cols;
      this.meshes.push(m);
    }
    this.kinds = kinds;
  }

  // tile popped back up
  regrow(t) { t.anim.pop = 0; t.anim.y = 0; t.anim.vy = 0; t.anim.rx = t.anim.rz = 0; }

  update(dt, time) {
    if (!this.arena) return;
    const m = new Matrix(), q = new Quaternion(), sc = new Vector3(1, 1, 1), p = new Vector3();
    for (const K of Object.values(this.kinds)) {
      if (!K.mesh) continue;
      for (const t of K.list) {
        const a = t.anim, i = t.vi;
        let col = t.base, ox = 0, oz = 0, s = 1;
        if (t.state === 'solid') {
          a.y = 0; a.vy = 0; a.rx = a.rz = 0;
          if (a.pop < 1) { a.pop = Math.min(1, a.pop + dt * 2.6); const u = a.pop; s = u < 1 ? 1 + Math.sin(u * Math.PI) * 0.25 - (1 - u) * 0.9 : 1; s = Math.max(0.05, s); a.y = -(1 - u) * 1.5; }
          if (t.press > 0) col = Color3.Lerp(t.base, t.base.scale(0.55), Math.min(1, t.press / 0.5) * 0.6);
        } else if (t.state === 'warn') {
          const left = t.warnDur - t.warnT, u = t.warnT / t.warnDur;
          const rate = 6 + u * 16;
          const flash = Math.sin(time * rate * Math.PI) > 0;
          col = flash ? (left < 0.35 ? WHITE : (t.cause === 'crack' ? HOT : PINK)) : t.base.scale(t.cause === 'crack' ? 0.6 : 0.9);
          const amp = 0.02 + u * 0.08;
          ox = Math.sin(time * 61 + i) * amp; oz = Math.cos(time * 53 + i * 2) * amp;
          a.y = -u * 0.12;
        } else {
          // falling into the pit
          if (t.goneT < 0.02 && a.vy === 0) { a.vy = -1.5; a.spinX = (Math.random() - 0.5) * 3; a.spinZ = (Math.random() - 0.5) * 3; }
          a.vy -= 26 * dt; a.y += a.vy * dt; a.rx += (a.spinX || 0) * dt; a.rz += (a.spinZ || 0) * dt;
          col = t.base.scale(0.85);
          if (t.y + a.y < -22) s = 0;
        }
        p.set(t.x + ox, t.y + a.y, t.z + oz);
        Quaternion.FromEulerAnglesToRef(a.rx, 0, a.rz, q);
        sc.set(s, s, s);
        Matrix.ComposeToRef(sc, q, p, m);
        m.copyToArray(K.mats, i * 16);
        K.cols[i * 4] = col.r; K.cols[i * 4 + 1] = col.g; K.cols[i * 4 + 2] = col.b;
      }
      K.mesh.thinInstanceBufferUpdated('matrix');
      K.mesh.thinInstanceBufferUpdated('color');
    }
  }

  dispose() {
    for (const m of this.meshes) { m.material?.diffuseTexture?.dispose(); m.material?.dispose(); m.dispose(); }
    this.meshes = []; this.arena = null;
  }
}
