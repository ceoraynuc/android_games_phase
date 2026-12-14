// Meshes for one expedition's dynamic things, kept in sync with the sim Island every frame:
// doubloons, keys, chests, tide plates + tiki posts, gates, cannonballs, gangplank, braziers,
// altar, three-lock door, the X, crabs, spike traps, coconuts and campfires.
import { MeshBuilder, Mesh, TransformNode, Vector3, PointLight, Color3, StandardMaterial } from '@babylonjs/core';
import { heightAt } from '../sim/terrain.js';
import { SPOTS } from '../sim/layout.js';

const KEYMAT = { rusty: 'bronze', bronze: 'bronze', silver: 'silver', gold: 'gold' };

export class ObjectViews {
  constructor(scene, M, island, quality, shadow) {
    this.s = scene; this.M = M; this.I = island; this.q = quality; this.shadow = shadow;
    this.root = new TransformNode('objects', scene);
    this.views = [];
    this.lights = [];
    this._coins();
    for (const o of island.objects) this._make(o);
  }
  dispose() { this.root.dispose(false, false); for (const l of this.lights) l.dispose(); if (this.coinTpl) this.coinTpl.dispose(); }
  node(name) { const n = new TransformNode(name, this.s); n.parent = this.root; return n; }
  mesh(m, parent, mat) { m.parent = parent; m.material = mat; m.isPickable = false; if (this.shadow) this.shadow.addShadowCaster(m); return m; }

  _coins() {
    const s = this.s, M = this.M;
    // a doubloon: thick rim + inset face with a stamped gull (two bumps)
    const rim = MeshBuilder.CreateCylinder('coinRim', { diameter: 0.62, height: 0.09, tessellation: 20 }, s);
    const face = MeshBuilder.CreateCylinder('coinFace', { diameter: 0.46, height: 0.11, tessellation: 20 }, s);
    const g1 = MeshBuilder.CreateTorus('coinGull', { diameter: 0.18, thickness: 0.035, tessellation: 10 }, s); g1.position.set(-0.07, 0.06, 0); g1.scaling.z = 0.5;
    const g2 = g1.clone(); g2.position.x = 0.07;
    const coin = Mesh.MergeMeshes([rim, face, g1, g2], true);
    coin.rotation.x = Math.PI / 2; coin.bakeCurrentTransformIntoVertices();
    coin.material = M.gold; coin.isVisible = false;
    this.coinTpl = coin;
    this.coinViews = this.I.coins.map((c) => { const m = coin.createInstance('coin'); m.parent = this.root; m.position.set(c.x, c.y, c.z); return m; });
  }

  _make(o) {
    const s = this.s, M = this.M;
    let v = null;
    const n = this.node(o.type);
    n.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    switch (o.type) {
      case 'key': {
        const mat = M[KEYMAT[o.id]] || M.gold;
        const ring = this.mesh(MeshBuilder.CreateTorus('keyRing', { diameter: 0.42, thickness: 0.1, tessellation: 16 }, s), n, mat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
        const shaft = this.mesh(MeshBuilder.CreateCylinder('keyShaft', { diameter: 0.09, height: 0.7, tessellation: 8 }, s), n, mat); shaft.position.y = -0.15;
        const bit = this.mesh(MeshBuilder.CreateBox('keyBit', { width: 0.22, height: 0.18, depth: 0.06 }, s), n, mat); bit.position.set(0.1, -0.4, 0);
        const bit2 = this.mesh(MeshBuilder.CreateBox('keyBit2', { width: 0.14, height: 0.08, depth: 0.06 }, s), n, mat); bit2.position.set(0.08, -0.2, 0);
        const halo = MeshBuilder.CreateTorus('halo', { diameter: 1.0, thickness: 0.04, tessellation: 24 }, s); halo.parent = n; halo.material = M.ember; halo.position.y = -0.75; halo.isPickable = false;
        n.scaling.setAll(o.id === 'rusty' ? 1 : 1.35);
        v = { n, kind: 'key', halo };
        break;
      }
      case 'chest': {
        const big = !!o.big, w = big ? 2.0 : 1.4, d = big ? 1.3 : 0.9, h = big ? 0.9 : 0.62;
        n.rotation.y = o.rot || 0;
        const base = this.mesh(MeshBuilder.CreateBox('chestBase', { width: w, height: h, depth: d, wrap: true }, s), n, M.chest); base.position.y = h / 2;
        const lidPivot = new TransformNode('lidPivot', s); lidPivot.parent = n; lidPivot.position.set(0, h, -d / 2);
        const lid = this.mesh(MeshBuilder.CreateCylinder('lid', { diameter: d, height: w, tessellation: 16, arc: 0.5 }, s), lidPivot, M.chest);
        lid.rotation.z = Math.PI / 2; lid.rotation.y = 0; lid.position.set(0, 0, d / 2);
        lid.rotation.x = 0;
        const lock = this.mesh(MeshBuilder.CreateBox('lock', { width: 0.22, height: 0.28, depth: 0.08 }, s), n, M.gold); lock.position.set(0, h - 0.05, d / 2 + 0.03);
        for (const sx of [-w / 2 + 0.12, w / 2 - 0.12]) { const band = this.mesh(MeshBuilder.CreateBox('band', { width: 0.1, height: h + 0.02, depth: d + 0.04 }, s), n, M.iron); band.position.set(sx, h / 2, 0); }
        const glow = MeshBuilder.CreateBox('glow', { width: w * 0.92, height: 0.05, depth: d * 0.9 }, s); glow.parent = n; glow.position.y = h + 0.01; glow.material = M.ember; glow.isPickable = false; glow.isVisible = false;
        v = { n, kind: 'chest', lidPivot, glow, open: 0, h };
        if (big) { const sand = this.mesh(MeshBuilder.CreateCylinder('mound', { diameterTop: 1.8, diameterBottom: 3.2, height: 0.45, tessellation: 14 }, s), this.root, M.thatch); sand.position.set(o.x, o.y + 0.05, o.z); sand.isVisible = false; v.mound = sand; }
        break;
      }
      case 'plate': {
        const disc = this.mesh(MeshBuilder.CreateCylinder('plate', { diameter: 1.7, height: 0.22, tessellation: 18 }, s), n, M.stone); disc.position.y = 0.06;
        const sym = this.mesh(MeshBuilder.CreateCylinder('plateSym', { diameter: 0.9, height: 0.24, tessellation: o.mode === 'weight' ? 4 : 5 }, s), n, o.mode === 'weight' ? M.iron : M.lagoon); sym.position.y = 0.07;
        const ringM = this.mesh(MeshBuilder.CreateTorus('plateRing', { diameter: 1.85, thickness: 0.12, tessellation: 20 }, s), n, M.woodDark); ringM.position.y = 0.05;
        let tiki = null;
        if (o.mode === 'timed') {
          // a tiki post beside the plate that rises while the plate is down
          tiki = new TransformNode('tiki', s); tiki.parent = n; tiki.position.set(1.4, 0, 0.6);
          const body = this.mesh(MeshBuilder.CreateCylinder('tikiBody', { diameterTop: 0.7, diameterBottom: 0.8, height: 2.0, tessellation: 10 }, s), tiki, M.tiki); body.position.y = 1.0;
          const brow = this.mesh(MeshBuilder.CreateBox('tikiBrow', { width: 0.8, height: 0.16, depth: 0.3 }, s), tiki, M.woodDark); brow.position.set(0, 1.55, 0.33);
          for (const ex of [-0.17, 0.17]) { const e = this.mesh(MeshBuilder.CreateSphere('tikiEye', { diameter: 0.18, segments: 6 }, s), tiki, M.white); e.position.set(ex, 1.38, 0.36); }
          const mouth = this.mesh(MeshBuilder.CreateBox('tikiMouth', { width: 0.48, height: 0.16, depth: 0.1 }, s), tiki, M.coral); mouth.position.set(0, 0.95, 0.38);
          const crown = this.mesh(MeshBuilder.CreateCylinder('tikiCrown', { diameterTop: 1.0, diameterBottom: 0.7, height: 0.3, tessellation: 10 }, s), tiki, M.leaf); crown.position.y = 2.12;
          tiki.rotation.y = Math.atan2(-1.4, -0.6) + Math.PI;
        }
        v = { n, kind: 'plate', sym, tiki, up: 0 };
        break;
      }
      case 'gate': {
        n.rotation.y = o.rot || 0;
        const doorL = new TransformNode('gateL', s); doorL.parent = n; doorL.position.x = -o.hw;
        const doorR = new TransformNode('gateR', s); doorR.parent = n; doorR.position.x = o.hw;
        for (const [door, sx] of [[doorL, 1], [doorR, -1]]) {
          for (let i = 0; i < 5; i++) { const p = this.mesh(MeshBuilder.CreateCylinder('gp', { diameter: 0.16, height: o.h, tessellation: 7 }, s), door, M.bamboo); p.position.set(sx * (0.1 + i * 0.2), o.h / 2, 0); }
          for (const y of [0.5, o.h - 0.4]) { const r = this.mesh(MeshBuilder.CreateBox('gbar', { width: o.hw, height: 0.1, depth: 0.1 }, s), door, M.rope); r.position.set(sx * o.hw / 2, y, 0.08); }
        }
        v = { n, kind: 'gate', doorL, doorR };
        break;
      }
      case 'ball': {
        const b = this.mesh(MeshBuilder.CreateSphere('ball', { diameter: 0.78, segments: 12 }, s), n, M.iron); b.position.y = 0.39;
        v = { n, kind: 'ball', b };
        break;
      }
      case 'gangplank': {
        const len = Math.hypot(o.z1 - o.z0, SPOTS.wreck.deck - heightAt(o.x, o.z0));
        n.position.set(o.x, SPOTS.wreck.deck, o.z1);
        const pivot = new TransformNode('gpPivot', s); pivot.parent = n;
        const board = this.mesh(MeshBuilder.CreateBox('gpBoard', { width: 1.5, height: 0.14, depth: len, wrap: true }, s), pivot, M.wood); board.position.z = -len / 2;
        for (let i = 1; i < 7; i++) { const c = this.mesh(MeshBuilder.CreateBox('cleat', { width: 1.3, height: 0.08, depth: 0.08 }, s), pivot, M.woodDark); c.position.set(0, 0.1, -i * len / 7); }
        v = { n, kind: 'gangplank', pivot, angDown: Math.atan2(SPOTS.wreck.deck - heightAt(o.x, o.z0), o.z1 - o.z0) };
        pivot.rotation.x = 1.25;
        break;
      }
      case 'brazier': {
        const bowl = this.mesh(MeshBuilder.CreateCylinder('bowl', { diameterTop: 1.1, diameterBottom: 0.5, height: 0.5, tessellation: 12 }, s), n, M.iron); bowl.position.y = 0.95;
        const leg = this.mesh(MeshBuilder.CreateCylinder('bleg', { diameterTop: 0.4, diameterBottom: 0.7, height: 0.8, tessellation: 8 }, s), n, M.stone); leg.position.y = 0.4;
        const plaque = this.mesh(MeshBuilder.CreateCylinder('plaque', { diameter: 0.5, height: 0.06, tessellation: { shell: 3, wave: 6, gull: 4, sun: 12 }[o.sym] || 8 }, s), n, M.coral);
        plaque.rotation.x = Math.PI / 2; plaque.position.set(0, 0.5, 0.36);
        n.rotation.y = Math.atan2(SPOTS.cave.x - o.x, SPOTS.cave.z - o.z);
        const flame = MeshBuilder.CreateSphere('bflame', { diameterX: 0.6, diameterY: 0.9, diameterZ: 0.6, segments: 7 }, s); flame.parent = n; flame.position.y = 1.45; flame.material = M.fire; flame.isVisible = false;
        v = { n, kind: 'brazier', flame };
        break;
      }
      case 'altar': {
        const a = this.mesh(MeshBuilder.CreateBox('altar', { width: 1.4, height: 1.0, depth: 1.8, wrap: true }, s), n, M.stone); a.position.y = 0.5;
        const top = this.mesh(MeshBuilder.CreateBox('altarTop', { width: 1.6, height: 0.16, depth: 2.0 }, s), n, M.stone); top.position.y = 1.06;
        v = { n, kind: 'altar' };
        break;
      }
      case 'door': {
        const slab = this.mesh(MeshBuilder.CreateBox('door', { width: 3.1, height: 3.2, depth: 0.5, wrap: true }, s), n, M.stone); slab.position.y = 1.6;
        const plates = ['bronze', 'silver', 'gold'].map((k, i) => { const p = this.mesh(MeshBuilder.CreateCylinder('lockPlate', { diameter: 0.55, height: 0.1, tessellation: 14 }, s), n, M[k]); p.rotation.x = Math.PI / 2; p.position.set(-0.8 + i * 0.8, 1.7, -0.3); return p; });
        v = { n, kind: 'door', slab, plates };
        break;
      }
      case 'xmark': {
        for (const r of [0.8, -0.8]) { const b = this.mesh(MeshBuilder.CreateBox('x', { width: 1.9, height: 0.06, depth: 0.36 }, s), n, M.xmark); b.rotation.y = r; b.position.y = 0.05; }
        const hole = this.mesh(MeshBuilder.CreateCylinder('hole', { diameterTop: 1.8, diameterBottom: 1.0, height: 0.1, tessellation: 14 }, s), n, M.woodDark); hole.position.y = 0.04; hole.scaling.setAll(0.01);
        v = { n, kind: 'xmark', hole };
        break;
      }
      case 'crab': {
        const body = this.mesh(MeshBuilder.CreateSphere('crabBody', { diameterX: 0.9, diameterY: 0.42, diameterZ: 0.66, segments: 10 }, s), n, M.crab); body.position.y = 0.32;
        const claws = [-1, 1].map((sx) => { const c = this.mesh(MeshBuilder.CreateSphere('claw', { diameterX: 0.3, diameterY: 0.22, diameterZ: 0.36, segments: 6 }, s), n, M.crab); c.position.set(sx * 0.5, 0.42, 0.3); return c; });
        for (const sx of [-0.12, 0.12]) { const st = this.mesh(MeshBuilder.CreateCylinder('stalk', { diameter: 0.05, height: 0.25, tessellation: 5 }, s), n, M.crab); st.position.set(sx, 0.6, 0.18); const e = this.mesh(MeshBuilder.CreateSphere('crabEye', { diameter: 0.12, segments: 5 }, s), n, M.white); e.position.set(sx, 0.74, 0.2); }
        const legs = [];
        for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const l = this.mesh(MeshBuilder.CreateCylinder('crabLeg', { diameter: 0.06, height: 0.42, tessellation: 4 }, s), n, M.crab); l.position.set(sx * 0.42, 0.18, -0.18 + i * 0.18); l.rotation.z = sx * 0.9; legs.push(l); }
        v = { n, kind: 'crab', claws, legs };
        break;
      }
      case 'spikes': {
        const base = this.mesh(MeshBuilder.CreateBox('trap', { width: 2.3, height: 0.12, depth: 2.3, wrap: true }, s), n, M.woodDark); base.position.y = 0.04;
        const spikes = new TransformNode('spk', s); spikes.parent = n;
        const tpl = MeshBuilder.CreateCylinder('spike', { diameterTop: 0, diameterBottom: 0.22, height: 0.7, tessellation: 6 }, s); tpl.material = M.iron; tpl.parent = spikes;
        const list = [tpl];
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (!i && !j) { tpl.position.set(-0.8, 0.35, -0.8); continue; } const c = tpl.createInstance('sp'); c.parent = spikes; c.position.set(-0.8 + i * 0.53, 0.35, -0.8 + j * 0.53); list.push(c); }
        spikes.position.y = -0.6;
        v = { n, kind: 'spikes', spikes };
        break;
      }
      case 'coconuts': {
        v = { n, kind: 'coconuts', nuts: o.balls.map(() => { const m = this.mesh(MeshBuilder.CreateSphere('cnut', { diameterX: 0.74, diameterY: 0.7, diameterZ: 0.74, segments: 8 }, s), this.root, M.coconut); return m; }) };
        n.dispose(); v.n = null;
        break;
      }
      case 'campfire': {
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const st = this.mesh(MeshBuilder.CreateSphere('fs', { diameterX: 0.34, diameterY: 0.22, diameterZ: 0.3, segments: 5 }, s), n, M.rockDark); st.position.set(Math.cos(a) * 0.5, 0.08, Math.sin(a) * 0.5); }
        for (const r of [0.4, -0.5, 1.6]) { const l = this.mesh(MeshBuilder.CreateCylinder('log', { diameter: 0.14, height: 0.8, tessellation: 6 }, s), n, M.woodDark); l.rotation.z = Math.PI / 2; l.rotation.y = r; l.position.y = 0.12; }
        const flame = MeshBuilder.CreateSphere('cflame', { diameterX: 0.42, diameterY: 0.7, diameterZ: 0.42, segments: 6 }, s); flame.parent = n; flame.position.y = 0.42; flame.material = M.fire; flame.isPickable = false;
        v = { n, kind: 'campfire', flame, lit: 0 };
        break;
      }
      default: n.dispose(); return;
    }
    if (v) { v.o = o; this.views.push(v); }
  }

  sync(dt, t, island) {
    const I = island;
    for (let i = 0; i < I.coins.length; i++) {
      const c = I.coins[i], m = this.coinViews[i];
      if (c.taken) { if (m.isEnabled()) m.setEnabled(false); continue; }
      m.rotation.y = t * 2.4 + i; m.position.y = c.y + Math.sin(t * 2.6 + i) * 0.1;
    }
    for (const v of this.views) {
      const o = v.o;
      switch (v.kind) {
        case 'key': {
          const vis = !o.taken && (!o.needs || I.flags.has(o.needs));
          v.n.setEnabled(vis);
          if (vis) { v.n.rotation.y = t * 1.8; v.n.position.y = o.y + Math.sin(t * 2.2) * 0.12; v.halo.rotation.y = -t; v.halo.scaling.setAll(1 + Math.sin(t * 4) * 0.08); }
          break;
        }
        case 'chest': {
          v.open += ((o.open ? 1 : 0) - v.open) * Math.min(1, dt * 6);
          v.lidPivot.rotation.x = -v.open * 1.9;
          v.glow.isVisible = v.open > 0.05;
          if (o.big) {
            const r = o.risen;
            v.n.position.y = o.y - 1.2 * (1 - r);
            v.n.setEnabled(r > 0.01);
            if (v.mound) v.mound.isVisible = I.flags.has('dug');
          }
          break;
        }
        case 'plate': {
          v.sym.position.y = 0.07 - o.press * 0.1;
          if (v.tiki) {
            const target = (o.down || I.flags.has('tikis')) ? 1 : 0;
            v.up += (target - v.up) * Math.min(1, dt * 5);
            v.tiki.position.y = -2.0 + v.up * 2.0;
            v.tiki.scaling.y = 0.95 + Math.sin(v.up * Math.PI) * 0.1;
          }
          break;
        }
        case 'gate': { const a = o.anim * 1.6; v.doorL.rotation.y = -a; v.doorR.rotation.y = a; break; }
        case 'ball': v.n.position.set(o.x, o.held ? o.y - 0.39 : o.y, o.z); if (!o.held) v.b.rotation.x += 0; break;
        case 'gangplank': v.pivot.rotation.x = 1.25 - (1.25 + v.angDown) * easeOutBounce(o.anim); break;
        case 'brazier': {
          v.flame.isVisible = o.lit || o.flash > 0;
          if (v.flame.isVisible) { const f = o.lit ? 1 + Math.sin(t * 14 + o.order) * 0.1 : o.flash; v.flame.scaling.set(f, f * (1.1 + Math.sin(t * 9) * 0.1), f); v.flame.material = o.lit ? this.M.fire : this.M.ember; }
          break;
        }
        case 'altar': v.n.position.y = o.y - 0.35 + o.risen * 0.35; break;
        case 'door': {
          v.slab.position.y = 1.6 - o.anim * 3.4;
          v.plates.forEach((p, i) => { p.position.y = 1.7 - o.anim * 3.4; p.scaling.setAll(1 + (o.open ? 0 : Math.sin(t * 3 + i) * 0.05)); });
          break;
        }
        case 'xmark': v.hole.scaling.setAll(Math.max(0.01, o.dug)); break;
        case 'crab': {
          v.n.position.set(o.x, o.y, o.z);
          v.n.rotation.y = Math.atan2(o.vz || 0, -(o.vx || 0)) ;
          const w = Math.sin(t * 16);
          v.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? w : -w) * 0.4; });
          v.claws.forEach((c, i) => { c.position.y = 0.42 + Math.abs(Math.sin(t * 4 + i)) * 0.12; });
          break;
        }
        case 'spikes': { const target = o.isUp ? 0.0 : -0.6; const sp = v.spikes.position; sp.y += (target - sp.y) * Math.min(1, dt * (o.isUp ? 30 : 6)); break; }
        case 'coconuts': o.balls.forEach((b, i) => { const m = v.nuts[i]; m.position.set(b.x, b.y, b.z); m.rotation.x = b.spin * 1.5; m.setEnabled(b.u > 0.01 && b.u < 0.99); const sc = Math.min(1, b.u * 25); m.scaling.setAll(sc); }); break;
        case 'campfire': { const f = 1 + Math.sin(t * 12 + o.idx) * 0.13; v.flame.scaling.set(f, f * (1.2 + Math.sin(t * 7.3) * 0.15), f); break; }
        default: break;
      }
    }
  }
}

function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}
export { PointLight, Color3, StandardMaterial, Vector3 };
