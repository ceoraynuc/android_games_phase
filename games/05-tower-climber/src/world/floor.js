// Builds and animates one floor of the Skyward Keep: curved stone ledges on corbels, oak plank
// bridges on iron brackets, scaffolds and ladders, cracked sandstone slabs, rotating armoury beams,
// bronze gear lifts and wall shuttles, checkpoint pennants, coins, the floor gate (or the Sun Cup),
// and the floor's own dressing (banners, gears, bells). Meshes follow the pure Course every frame.
import { MeshBuilder, StandardMaterial, Color3, Vector3, Mesh, TransformNode, ParticleSystem, Color4 } from '@babylonjs/core';
import { TOWER_R, REF_R, floorLayout } from '../sim/levels.js';
import { bentSlab, roundedBox, lathe, toWorld, towerAngle, frameAt } from './geom.js';
import { flagstone, oak, sandstone, metal, heraldry, coinFace, rng, streak } from './textures.js';
import { clothMaterial, clothPlane } from './cloth.js';

const THEME = {
  gate: { field: '#2D4C9C', charge: 'tower' }, walk: { field: '#B8312F', charge: 'chevron' }, scaffold: { field: '#2D4C9C', charge: 'key' },
  armoury: { field: '#B8312F', charge: 'crown' }, gallery: { field: '#2D4C9C', charge: 'sun' }, clockwork: { field: '#B8312F', charge: 'gear' },
  banner: { field: '#2D4C9C', charge: 'tower' }, bell: { field: '#B8312F', charge: 'bell' }, cloud: { field: '#2D4C9C', charge: 'cloud' }, crown: { field: '#B8312F', charge: 'crown' },
};

// shared material library (made once)
export class Materials {
  constructor(scene, env, quality) {
    const s = scene, low = quality === 'low';
    const std = (name, col, spec = 0.04, power = 16) => { const m = new StandardMaterial(name, s); m.diffuseColor = Color3.FromHexString(col); m.specularColor = new Color3(spec, spec, spec); m.specularPower = power; return m; };
    const fs = flagstone(s, low ? 256 : 512);
    this.stone = std('ledgeStone', '#FFFFFF', 0.06); this.stone.diffuseTexture = fs.albedo;
    if (!low) { this.stone.bumpTexture = fs.normal; this.stone.bumpTexture.level = 0.6; }
    fs.albedo.uScale = fs.albedo.vScale = 0.5; fs.normal.uScale = fs.normal.vScale = 0.5;
    // ledge stone per floor: granite low down, warm sandstone in the gallery/bell loft, pale marble above the clouds
    const variant = (name, tint, emi = 0) => { const m = std(name, tint, 0.06); m.diffuseTexture = fs.albedo; if (!low) m.bumpTexture = fs.normal; if (emi) m.emissiveColor = new Color3(emi, emi, emi * 0.95); return m; };
    this.stoneWarm = variant('ledgeWarm', '#F2DDBA');
    this.stoneMarble = variant('ledgeMarble', '#FFFFFF', 0.12);
    this.stoneDark = variant('ledgeDark', '#C2C6CF');
    this.coping = std('coping', '#6F737C', 0.05);
    this.copingWarm = std('copingWarm', '#A8865A', 0.05);
    this.oak = std('oak', '#FFFFFF', 0.08); this.oak.diffuseTexture = oak(s).albedo; this.oak.diffuseTexture.uScale = 1; this.oak.diffuseTexture.vScale = 0.5;
    this.oakPlain = std('oakPlain', '#7A4F2C', 0.05);
    this.sand = std('sandstone', '#FFFFFF', 0.03); this.sand.diffuseTexture = sandstone(s).albedo; this.sand.diffuseTexture.uScale = this.sand.diffuseTexture.vScale = 0.45;
    this.bronze = std('bronze', '#FFFFFF', 0.7, 48); this.bronze.diffuseTexture = metal(s, '#B07A3A', 17, true);
    this.iron = std('iron', '#3E4148', 0.35, 32);
    this.gilt = std('giltTrim', '#D9A441', 0.9, 64); this.gilt.emissiveColor = new Color3(0.12, 0.08, 0.02);
    this.rope = std('rope', '#C8B27D', 0.02);
    this.goldCoinEdge = std('coinEdge', '#C9902F', 0.9, 64); this.goldCoinEdge.emissiveColor = new Color3(0.2, 0.13, 0.03);
    this.coinFace = std('coinFace', '#FFFFFF', 0.8, 64); this.coinFace.diffuseTexture = coinFace(s); this.coinFace.emissiveColor = new Color3(0.25, 0.2, 0.1);
    this.dark = std('doorDark', '#2A1E16', 0); this.dark.emissiveColor = new Color3(0.16, 0.08, 0.03);
    this.lantern = std('lanternGlow', '#FFD27A', 0); this.lantern.emissiveColor = new Color3(1, 0.72, 0.32);
    this.pennantOff = clothMaterial(s, 'pennantOff', heraldry(s, '#5F6F8C', '#AEB7C6', 'chevron', 'pennantOffTex', 256, 128), env, { amp: 0.12, hangX: 1, cutTail: 2 });
    this.pennantOn = clothMaterial(s, 'pennantOn', heraldry(s, '#B8312F', '#D9A441', 'chevron', 'pennantOnTex', 256, 128), env, { amp: 0.22, hangX: 1, cutTail: 2 });
    this.streakTex = streak(s);
    this.banners = {};
    for (const [k, v] of Object.entries(THEME)) this.banners[k] = clothMaterial(s, 'banner-' + k, heraldry(s, v.field, '#D9A441', v.charge, 'bannerTex-' + k), env, { amp: 0.16, cutTail: 1, phase: k.length });
    // reusable prototypes (hidden sources for instances)
    this.coin = this._coin(s);
    this.corbel = roundedBox('corbel', s, 0.55, 0.7, 1.0, 0.07, 1); this.corbel.material = this.stone; this.corbel.isVisible = false;
  }

  _coin(s) {
    const m = MeshBuilder.CreateCylinder('coinProto', { height: 0.11, diameter: 0.66, tessellation: 20, faceUV: undefined }, s);
    const face = MeshBuilder.CreateCylinder('coinFaceProto', { height: 0.115, diameter: 0.56, tessellation: 20 }, s);
    m.material = this.goldCoinEdge; face.material = this.coinFace;
    const merged = Mesh.MergeMeshes([m, face], true, true, undefined, false, true);
    merged.rotation.x = Math.PI / 2; merged.bakeCurrentTransformIntoVertices();
    merged.isVisible = false; merged.name = 'coin';
    return merged;
  }
}

export class FloorView {
  constructor(scene, env, mats, course, quality, shadow) {
    this.scene = scene; this.env = env; this.m = mats; this.course = course; this.quality = quality; this.shadow = shadow;
    const L = course.level;
    this.L = L;
    this.angle0 = floorLayout(L.n).angle0;
    this.root = new TransformNode('floor' + L.n, scene);
    this.items = [];      // { solid, mesh, kind, th, yc }
    this.spinMeshes = [];
    this.coinMeshes = [];
    this.pennants = [];
    this.windBanners = [];
    this.dressing = [];
    this.r = rng(L.n * 31 + 7);
    L.platforms.forEach((p, i) => this._platform(course.solids[i], p, i));
    L.ladders.forEach((ld) => this._ladder(ld));
    L.coins.forEach((c, i) => this._coin(c, i));
    this._dress();
    this._windFx();
    this._mergeStatic();
  }

  // merge every static, standard-material mesh of the floor by material: a few draw calls per floor
  _mergeStatic() {
    const groups = new Map();
    const dynAncestor = (n) => { for (let q = n; q && q !== this.root; q = q.parent) if (q._dyn) return true; return false; };
    for (const m of this.root.getChildMeshes(false)) {
      if (m.getClassName() !== 'Mesh' || !m.material || m.material.getClassName() !== 'StandardMaterial' || dynAncestor(m) || !m.isVisible) continue;
      if (!m.getTotalVertices()) continue;
      const k = m.material.uniqueId;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(m);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      list.forEach((m) => m.computeWorldMatrix(true));
      const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
      if (!merged) continue;
      merged.parent = this.root; merged.receiveShadows = true; merged.isPickable = false;
      merged.freezeWorldMatrix();
    }
  }

  W(x, y, z) { return toWorld(x, y, z, this.angle0); }
  th(z) { return towerAngle(z, this.angle0); }

  _slab(name, p, mat, o = {}) {
    const x0 = o.x0 ?? (p.x - p.w / 2), x1 = o.x1 ?? (p.x + p.w / 2);
    const { mesh, th, yc } = bentSlab(name, this.scene, { x0, x1, y0: p.y - p.h / 2, y1: p.y + p.h / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2, angle0: this.angle0, bevel: o.bevel ?? 0.09 });
    mesh.material = mat; mesh.parent = this.root; mesh.receiveShadows = true;
    return { mesh, th, yc };
  }

  _platform(solid, p, i) {
    const m = this.m, t = p.type;
    let main;
    if (t === 'ledge' || t === 'start' || t === 'finish' || t === 'checkpoint' || t === 'beam') {
      const th = p.theme;
      const mat = th === 'gallery' || th === 'bell' ? m.stoneWarm : th === 'cloud' || th === 'crown' ? m.stoneMarble : th === 'armoury' || th === 'clockwork' ? m.stoneDark : m.stone;
      const trim = th === 'cloud' || th === 'crown' ? m.gilt : th === 'clockwork' ? m.bronze : th === 'gallery' || th === 'bell' ? m.copingWarm : m.coping;
      main = this._slab('ledge' + i, p, mat, { x0: -0.35 });
      // a coping lip along the outer edge gives every ledge a crisp silhouette
      const top = p.y + p.h / 2;
      const lip = bentSlab('lip', this.scene, { x0: p.x + p.w / 2 - 0.16, x1: p.x + p.w / 2 + 0.05, y0: top - 0.22, y1: top + 0.05, z0: p.z - p.d / 2 - 0.02, z1: p.z + p.d / 2 + 0.02, angle0: this.angle0, bevel: 0.03 });
      lip.mesh.material = trim; lip.mesh.parent = this.root;
      // corbels under the slab
      const n = Math.max(1, Math.floor(p.d / 1.7));
      for (let k = 0; k < n; k++) {
        const z = p.z - p.d / 2 + (k + 0.5) * p.d / n;
        const c = m.corbel.createInstance('corbel'); c.parent = this.root;
        c.position.copyFrom(this.W(0.25, p.y - p.h / 2 - 0.32, z)); c.rotation.y = this.th(z);
      }
    } else if (t === 'plank') {
      main = this._slab('plank' + i, p, m.oak, { bevel: 0.04 });
      for (const f of [-0.32, 0.32]) {
        const z = p.z + f * p.d;
        const joist = roundedBox('joist', this.scene, 0.16, 0.16, p.x + p.w / 2 + 0.2, 0.03, 1); joist.material = m.oakPlain; joist.parent = this.root;
        joist.position.copyFrom(this.W((p.x + p.w / 2 - 0.2) / 2, p.y - p.h / 2 - 0.08, z)); joist.rotation.y = this.th(z);
        const len = Math.hypot(p.x, 1.1);
        const strut = MeshBuilder.CreateBox('strut', { width: 0.09, height: 0.09, depth: len }, this.scene); strut.material = m.iron; strut.parent = this.root;
        strut.position.copyFrom(this.W(p.x / 2, p.y - p.h / 2 - 0.65, z)); strut.rotation.set(0, this.th(z), 0);
        strut.rotate(new Vector3(1, 0, 0), Math.atan2(1.1, p.x) * -1, 0);
      }
    } else if (t === 'scaffold') {
      main = this._slab('scaffold' + i, p, m.oak, { x0: -0.2, bevel: 0.04 });
      for (const f of [-0.42, 0.42]) {
        const z = p.z + f * p.d;
        const pole = MeshBuilder.CreateCylinder('pole', { height: 7, diameter: 0.18, tessellation: 7 }, this.scene); pole.material = m.oakPlain; pole.parent = this.root;
        pole.position.copyFrom(this.W(p.x + p.w / 2 - 0.15, p.y - 3.4, z));
        const lash = MeshBuilder.CreateTorus('lash', { diameter: 0.26, thickness: 0.06, tessellation: 10 }, this.scene); lash.material = m.rope; lash.parent = this.root;
        lash.position.copyFrom(this.W(p.x + p.w / 2 - 0.15, p.y - p.h / 2 - 0.1, z));
      }
      const brace = MeshBuilder.CreateBox('brace', { width: 0.1, height: 0.1, depth: p.d * 0.95 }, this.scene); brace.material = m.oakPlain; brace.parent = this.root;
      brace.position.copyFrom(this.W(p.x + p.w / 2 - 0.15, p.y - 1.8, p.z)); brace.rotation.y = this.th(p.z) + Math.PI / 2; brace.rotation.z = 0.5;
      const brace2 = roundedBox('braceT', this.scene, 0.14, 0.14, p.x + p.w / 2, 0.03, 1); brace2.material = m.oakPlain; brace2.parent = this.root;
      brace2.position.copyFrom(this.W((p.x + p.w / 2) / 2 - 0.1, p.y - p.h / 2 - 0.1, p.z)); brace2.rotation.y = this.th(p.z);
    } else if (t === 'crumble') {
      main = this._slab('crumble' + i, p, m.sand, { x0: -0.1, bevel: 0.12 });
    } else if (t === 'lift') {
      main = this._slab('lift' + i, p, m.bronze, { bevel: 0.1 });
      // chains up to a pulley on the wall
      const chainTop = p.y + p.move.amp + 6;
      for (const fz of [-0.4, 0.4]) {
        const ch = MeshBuilder.CreateCylinder('chain', { height: 7, diameter: 0.07, tessellation: 5 }, this.scene); ch.material = m.iron;
        ch.parent = main.mesh; // moves with the lift
        const wp = this.W(p.x, p.y + 3.5, p.z + fz * p.d);
        ch.position.set(wp.x - 0, 0, 0);
        // local coords in the slab's frame
        const th = main.th, r = TOWER_R + p.x;
        const dth = this.th(p.z + fz * p.d) - th;
        ch.position.set(r * Math.sin(dth), 3.5 + p.h / 2, r * Math.cos(dth));
      }
      const pul = MeshBuilder.CreateCylinder('pulley', { height: 0.3, diameter: 1.6, tessellation: 18 }, this.scene); pul.material = m.bronze; pul.parent = this.root;
      pul.position.copyFrom(this.W(p.x, chainTop + 0.5, p.z)); pul.rotation.set(Math.PI / 2, this.th(p.z), 0);
      const arm = MeshBuilder.CreateBox('pulleyArm', { width: 0.2, height: 0.2, depth: p.x + 0.4 }, this.scene); arm.material = m.iron; arm.parent = this.root;
      arm.position.copyFrom(this.W(p.x / 2, chainTop + 0.5, p.z)); arm.rotation.y = this.th(p.z);
      pul._dyn = true; this.dressing.push({ spin: pul, speed: 0, lift: solid });
    } else if (t === 'shuttle') {
      main = this._slab('shuttle' + i, p, m.bronze, { x0: 0.05, bevel: 0.08 });
      const rng2 = p.move.amp + p.d / 2 + 0.3;
      const rail = bentSlab('rail', this.scene, { x0: -0.2, x1: 0.28, y0: p.y - p.h / 2 - 0.45, y1: p.y - p.h / 2 - 0.12, z0: p.z - rng2, z1: p.z + rng2, angle0: this.angle0, bevel: 0.04 });
      rail.mesh.material = m.iron; rail.mesh.parent = this.root;
    }
    if (!main) return;
    if (t === 'lift' || t === 'shuttle' || t === 'crumble') main.mesh._dyn = true;
    if (this.shadow && (t === 'lift' || t === 'shuttle' || t === 'crumble')) this.shadow.addShadowCaster(main.mesh, true);
    this.items.push({ solid, mesh: main.mesh, th: main.th, yc: main.yc, type: t });

    if (t === 'beam') {
      const hub = MeshBuilder.CreateCylinder('hub', { height: 0.9, diameter: 0.5, tessellation: 14 }, this.scene); hub.material = m.iron; hub.parent = this.root;
      hub.position.copyFrom(this.W(p.x, p.y + p.h / 2 + 0.3, p.z));
      const beam = new TransformNode('beamRoot', this.scene); beam.parent = this.root; beam._dyn = true;
      const bar = roundedBox('beam', this.scene, 0.36, 0.46, solid ? this.course.spinners.find((sp) => sp.solid === solid).len * 2 : 3.2, 0.06, 1);
      bar.material = m.oak; bar.parent = beam;
      for (const e of [-1, 1]) { const cap = roundedBox('beamCap', this.scene, 0.42, 0.52, 0.3, 0.05, 1); cap.material = m.iron; cap.parent = beam; cap.position.z = e * (bar.getBoundingInfo().boundingBox.extendSize.z - 0.12); }
      beam.position.copyFrom(this.W(p.x, p.y + p.h / 2 + 0.52, p.z));
      if (this.shadow) this.shadow.addShadowCaster(bar, true);
      this.spinMeshes.push({ sp: this.course.spinners.find((sp) => sp.solid === solid), node: beam, th: this.th(p.z) });
    }
    if (t === 'checkpoint') this._pennant(solid, p);
    if (t === 'finish') this._gate(p);
  }

  _pennant(solid, p) {
    const m = this.m, z = p.z - p.d / 2 + 0.7, x = p.x + p.w / 2 - 0.35;
    const pole = MeshBuilder.CreateCylinder('pennantPole', { height: 3.2, diameter: 0.1, tessellation: 8 }, this.scene); pole.material = m.oakPlain; pole.parent = this.root;
    const top = p.y + p.h / 2;
    pole.position.copyFrom(this.W(x, top + 1.6, z));
    const fin = MeshBuilder.CreateSphere('finial', { diameter: 0.22, segments: 8 }, this.scene); fin.material = m.gilt; fin.parent = this.root; fin._dyn = true;
    fin.position.copyFrom(this.W(x, top + 3.25, z));
    const cloth = clothPlane('pennant', this.scene, 1.7, 0.95, 10, 4, 'left'); cloth.material = m.pennantOff; cloth.parent = this.root;
    cloth.position.copyFrom(this.W(x, top + 2.6, z));
    cloth.rotation.y = this.th(z) + Math.PI; // flies back along the wall
    cloth.scaling.x = 0.35;
    this.pennants.push({ solid, cloth, k: 0, fin });
  }

  _gate(p) {
    const m = this.m, z = p.z, top = p.y + p.h / 2, th = this.th(z);
    const g = new TransformNode('gate', this.scene); g.parent = this.root;
    g.position.copyFrom(this.W(0, top, z)); g.rotation.y = th;
    const hole = roundedBox('gateHole', this.scene, 1.9, 2.7, 0.4, 0.05, 1); hole.material = m.dark; hole.parent = g; hole.position.y = 1.35;
    const archTop = MeshBuilder.CreateCylinder('gateArchHole', { height: 0.4, diameter: 1.9, tessellation: 20 }, this.scene); archTop.rotation.x = Math.PI / 2; archTop.material = m.dark; archTop.parent = g; archTop.position.y = 2.7;
    const frame = MeshBuilder.CreateTorus('gateArch', { diameter: 2.25, thickness: 0.34, tessellation: 24 }, this.scene); frame.material = this.env.towerMat; frame.parent = g; frame.position.set(0, 2.7, 0.15); frame.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) {
      const jamb = roundedBox('jamb', this.scene, 0.34, 2.75, 0.5, 0.05, 1); jamb.material = this.env.towerMat; jamb.parent = g; jamb.position.set(sx * 1.12, 1.37, 0.15);
      const door = roundedBox('door', this.scene, 0.95, 2.6, 0.12, 0.03, 1); door.material = m.oak; door.parent = g; door.position.set(sx * 1.25, 1.3, 0.6); door.rotation.y = sx * 1.1;
      const lamp = MeshBuilder.CreateSphere('lamp', { diameter: 0.34, segments: 8 }, this.scene); lamp.material = m.lantern; lamp.parent = g; lamp.position.set(sx * 1.6, 2.4, 0.45);
      const cage = MeshBuilder.CreateCylinder('lampCage', { height: 0.5, diameter: 0.42, tessellation: 6 }, this.scene); cage.material = m.iron; cage.parent = g; cage.position.set(sx * 1.6, 2.4, 0.45); cage.visibility = 0.55;
    }
    const banner = clothPlane('gateBanner', this.scene, 1.5, 2.6, 6, 10, 'top'); banner.material = m.banners[p.theme]; banner.parent = g; banner.position.set(0, 6.4, 0.12);
    if (p.cup) this._cup(p);
    this.gate = g;
  }

  _cup(p) {
    const m = this.m, top = p.y + p.h / 2;
    const root = new TransformNode('sunCup', this.scene); root.parent = this.root; root._dyn = true;
    root.position.copyFrom(this.W(p.x + 0.3, top, p.z + 0.2)); root.rotation.y = this.th(p.z);
    const ped = lathe('pedestal', this.scene, [[0, 0], [0.7, 0], [0.7, 0.15], [0.5, 0.2], [0.42, 0.9], [0.6, 1.0], [0.6, 1.1], [0, 1.1]], 20); ped.material = this.env.towerMat; ped.parent = root;
    const cup = lathe('cup', this.scene, [[0, 1.1], [0.36, 1.12], [0.3, 1.2], [0.1, 1.3], [0.08, 1.55], [0.18, 1.62], [0.42, 1.8], [0.52, 2.15], [0.5, 2.3], [0.46, 2.3], [0.4, 1.9], [0, 1.85]], 28); cup.material = m.gilt; cup.parent = root;
    for (const sx of [-1, 1]) { const hd = MeshBuilder.CreateTorus('cupHandle', { diameter: 0.42, thickness: 0.06, tessellation: 16 }, this.scene); hd.material = m.gilt; hd.parent = root; hd.position.set(sx * 0.55, 2.0, 0); hd.rotation.x = Math.PI / 2; }
    const sun = MeshBuilder.CreateDisc('cupSun', { radius: 0.16, tessellation: 12 }, this.scene); sun.material = m.lantern; sun.parent = root; sun.position.set(0, 2.0, 0.5);
    this.cup = root;
    if (this.shadow) this.shadow.addShadowCaster(cup);
  }

  _ladder(ld) {
    const m = this.m, h = ld.y1 - ld.y0 + 0.9;
    const g = new TransformNode('ladder', this.scene); g.parent = this.root;
    g.position.copyFrom(this.W(0.22, ld.y0, ld.z)); g.rotation.y = this.th(ld.z);
    for (const sx of [-0.32, 0.32]) { const rail = roundedBox('ladderRail', this.scene, 0.1, h, 0.12, 0.03, 1); rail.material = m.oakPlain; rail.parent = g; rail.position.set(sx, h / 2, 0); }
    const n = Math.floor(h / 0.34);
    const rung = MeshBuilder.CreateCylinder('rung', { height: 0.64, diameter: 0.07, tessellation: 6 }, this.scene); rung.material = m.oakPlain; rung.rotation.z = Math.PI / 2; rung.parent = g; rung.position.y = 0.3;
    for (let k = 1; k < n; k++) { const r = rung.createInstance('rung' + k); r.parent = g; r.position.y = 0.3 + k * 0.34; r.rotation.z = Math.PI / 2; }
  }

  _coin(c, i) {
    const inst = this.m.coin.createInstance('coin' + i); inst.parent = this.root;
    inst.position.copyFrom(this.W(c.x, c.y, c.z));
    this.coinMeshes.push({ mesh: inst, c, taken: false, t: 0, base: inst.position.y, ph: i * 0.7 });
  }

  // the floor's dressing: long banners where the wall is clear, plus theme pieces
  _dress() {
    const L = this.L, m = this.m;
    const clear = (z, y0, y1, pad = 1.4) => !L.platforms.some((p) => Math.abs(p.z - z) < p.d / 2 + pad && p.y + p.h / 2 > y0 - 0.5 && p.y - p.h / 2 < y1 + 1.5) && !L.ladders.some((ld) => Math.abs(ld.z - z) < 1.5);
    let placed = 0;
    for (let z = 6; z < L.length - 4 && placed < 6; z += 7 + this.r() * 4) {
      const h = 4.2, w = 1.6;
      // hang it above the path: find the platform near z and hang above its top
      const near = L.platforms.reduce((a, p) => (Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a), L.platforms[0]);
      const yTop = near.y + near.h / 2 + 6.2;
      if (!clear(z, yTop - h, yTop)) continue;
      const bth = this.th(z);
      if ((this.env.windows || []).some((wd) => Math.abs(Math.atan2(Math.sin(wd.th - bth), Math.cos(wd.th - bth))) * TOWER_R < 2.2 && wd.y + 1.6 > yTop - h && wd.y - 1.4 < yTop)) continue;
      const b = clothPlane('wallBanner', this.scene, w, h, 6, 12, 'top'); b.material = m.banners[L.def.theme]; b.parent = this.root;
      b.position.copyFrom(this.W(0.12, yTop, z)); b.rotation.y = this.th(z);
      const rod = MeshBuilder.CreateCylinder('bannerRod', { height: w + 0.5, diameter: 0.09, tessellation: 6 }, this.scene); rod.material = m.gilt; rod.parent = this.root;
      rod.position.copyFrom(this.W(0.2, yTop + 0.05, z)); rod.rotation.set(0, this.th(z), Math.PI / 2);
      placed++;
    }
    // wind floors: banners that snap in the gusts above the windy platforms
    for (const w of this.course.winds) {
      const z = (w.z0 + w.z1) / 2;
      const p = L.platforms[w.plat];
      const b = clothPlane('gustBanner', this.scene, 1.4, 3.2, 6, 10, 'top'); b.material = m.banners.banner; b.parent = this.root;
      const y = p.y + p.h / 2 + 5.5;
      b.position.copyFrom(this.W(0.12, y, z + 1.5)); b.rotation.y = this.th(z + 1.5);
      this.windBanners.push({ w, mesh: b });
    }
    // theme pieces
    const theme = L.def.theme;
    if (theme === 'clockwork' || theme === 'bell' || theme === 'crown') {
      for (let k = 0; k < 4; k++) {
        const z = 10 + k * (L.length - 16) / 3, near = L.platforms.reduce((a, p) => (Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a), L.platforms[0]);
        const y = near.y + near.h / 2 + 4.2;
        if (theme === 'clockwork') {
          const gear = this._gearMesh(1.4 + this.r() * 0.8); gear.parent = this.root;
          gear.position.copyFrom(this.W(0.12, y, z)); gear.rotation.set(Math.PI / 2, this.th(z), 0);
          gear._dyn = true; this.dressing.push({ spin: gear, speed: (k % 2 ? -0.5 : 0.5) });
        } else if (theme === 'bell' && clear(z, y - 2, y + 1, 0.6)) {
          const bellRoot = new TransformNode('bell', this.scene); bellRoot.parent = this.root; bellRoot._dyn = true;
          bellRoot.position.copyFrom(this.W(1.0, y + 1.2, z)); bellRoot.rotation.y = this.th(z);
          const arm = MeshBuilder.CreateBox('bellArm', { width: 0.18, height: 0.18, depth: 1.4 }, this.scene); arm.material = m.oakPlain; arm.parent = bellRoot; arm.position.z = -0.4;
          const bell = lathe('bellBody', this.scene, [[0.06, 0], [0.2, -0.05], [0.28, -0.35], [0.36, -0.75], [0.5, -0.95], [0.48, -1.0], [0, -0.9]], 20); bell.material = m.bronze; bell.parent = bellRoot;
          this.dressing.push({ swing: bell, ph: k });
        }
      }
    }
  }

  _gearMesh(rad) {
    const m = this.m;
    const disc = MeshBuilder.CreateCylinder('gearDisc', { height: 0.22, diameter: rad * 2, tessellation: 28 }, this.scene);
    const parts = [disc];
    const teeth = Math.round(rad * 9);
    for (let i = 0; i < teeth; i++) {
      const a = i / teeth * Math.PI * 2;
      const t = MeshBuilder.CreateBox('tooth', { width: 0.22, height: 0.22, depth: 0.3 }, this.scene);
      t.position.set(Math.sin(a) * (rad + 0.1), 0, Math.cos(a) * (rad + 0.1)); t.rotation.y = a;
      parts.push(t);
    }
    const hub = MeshBuilder.CreateCylinder('gearHub', { height: 0.4, diameter: 0.5, tessellation: 12 }, this.scene); parts.push(hub);
    const g = Mesh.MergeMeshes(parts, true, true);
    g.material = m.bronze;
    return g;
  }

  _windFx() {
    if (!this.course.winds.length || this.quality === 'low') return;
    const ps = new ParticleSystem('wind', 120, this.scene);
    ps.particleTexture = this.m.streakTex;
    ps.minSize = 0.5; ps.maxSize = 1.1; ps.minScaleX = 2.2; ps.maxScaleX = 3.4; ps.minScaleY = 0.25; ps.maxScaleY = 0.35;
    ps.minLifeTime = 0.5; ps.maxLifeTime = 0.9; ps.emitRate = 0;
    ps.color1 = new Color4(1, 1, 1, 0.55); ps.color2 = new Color4(0.9, 0.95, 1, 0.35); ps.colorDead = new Color4(1, 1, 1, 0);
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.minEmitPower = 10; ps.maxEmitPower = 14;
    ps.gravity = Vector3.Zero();
    ps.emitter = new Vector3();
    ps.start();
    this.windPs = ps;
  }

  update(dt, time, focus) {
    const c = this.course;
    for (const it of this.items) {
      const s = it.solid, p = s.p;
      if (p.move) {
        if (p.move.axis === 'y') it.mesh.position.y = it.yc + (s.y - p.y);
        else if (p.move.axis === 'z') it.mesh.rotation.y = it.th - (s.z - p.z) / REF_R;
      } else if (p.type === 'crumble') {
        it.mesh.setEnabled(s.active);
        it.mesh.position.y = it.yc + (s.y - p.y) + s.shakeY;
        it.mesh.rotation.y = it.th + s.shakeX * 0.02;
        it.mesh.rotation.x = s.rx * 0.6; it.mesh.rotation.z = s.rz * 0.6;
        const k = s.respawned || 0; it.mesh.scaling.setAll(1 - k * 0.5);
      }
    }
    for (const sm of this.spinMeshes) {
      // bar direction in tower space (cos a, -sin a) -> world
      const a = sm.sp.angle, f = frameAt(sm.th);
      const dx = f.n.x * Math.cos(a) - f.t.x * Math.sin(a), dz = f.n.z * Math.cos(a) - f.t.z * Math.sin(a);
      sm.node.rotation.y = Math.atan2(dx, dz);
    }
    for (const cm of this.coinMeshes) {
      if (cm.taken) {
        cm.t += dt;
        cm.mesh.position.y += dt * 6; cm.mesh.rotation.y += dt * 20;
        cm.mesh.scaling.setAll(Math.max(0, 1 - cm.t * 3));
        if (cm.t > 0.4) cm.mesh.setEnabled(false);
      } else {
        cm.mesh.rotation.y = time * 2.4 + cm.ph;
        cm.mesh.position.y = cm.base + Math.sin(time * 2.6 + cm.ph) * 0.1;
      }
    }
    for (const pn of this.pennants) {
      const target = pn.solid.checkpoint.active ? 1 : 0;
      if (target && pn.cloth.material !== this.m.pennantOn) { pn.cloth.material = this.m.pennantOn; pn.k = 0; }
      if (target) pn.k = Math.min(1, pn.k + dt * 2.2);
      const e = target ? 1 + Math.sin(pn.k * Math.PI * 2.5) * (1 - pn.k) * 0.3 : 0;
      pn.cloth.scaling.x = target ? 0.35 + 0.65 * Math.min(1, pn.k * 1.4) * e : 0.35;
    }
    let gust = 0;
    for (const wb of this.windBanners) {
      wb.mesh.material._gust = Math.max(wb.w.strength, wb.w.warn ? 0.3 : 0);
      gust = Math.max(gust, wb.w.strength);
    }
    if (this.windPs) {
      const w = c.winds.find((q) => focus && focus.z > q.z0 - 6 && focus.z < q.z1 + 6) || null;
      this.windPs.emitRate = w && w.strength > 0.3 ? 70 * w.strength : 0;
      if (w) {
        const zc = Math.min(w.z1, Math.max(w.z0, focus.z + 3));
        this.windPs.emitter = this.W(2.2, focus.y + 1.2, zc);
        const f = frameAt(this.th(zc));
        this.windPs.direction1 = f.t.scale(-1).add(new Vector3(0, -0.05, 0)); this.windPs.direction2 = f.t.scale(-1).add(new Vector3(0, 0.08, 0));
        this.windPs.minEmitBox = new Vector3(-2.5, -1.6, -2.5); this.windPs.maxEmitBox = new Vector3(2.5, 1.6, 2.5);
      }
    }
    for (const d of this.dressing) {
      if (d.spin && d.lift) d.spin.rotation.z = (d.lift.y - d.lift.p.y) * 0.8;
      else if (d.spin) d.spin.rotation.y += d.speed * dt;
      if (d.swing) d.swing.rotation.x = Math.sin(time * 1.3 + d.ph) * 0.25;
    }
  }

  takeCoin(i) { const cm = this.coinMeshes[i]; if (cm && !cm.taken) { cm.taken = true; cm.t = 0; } }

  dispose() {
    if (this.windPs) this.windPs.dispose();
    this.root.dispose(false, false);
  }
}
