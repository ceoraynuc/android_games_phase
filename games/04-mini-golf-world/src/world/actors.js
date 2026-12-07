// Obstacle models (read the same pose functions as the physics), the ball, Pip the sprite caddie,
// aim dots and particle effects.
import {
  MeshBuilder, Mesh, StandardMaterial, Color3, Color4, Vector3, TransformNode, Quaternion, ParticleSystem, Matrix,
} from '@babylonjs/core';
import { BALL_R } from '../sim/course.js';
import { millAngle, logOffset, armAngle, gateLift } from '../sim/obstacles.js';
import { barkTex, stoneTex, dimpleNormal, dotTex, petalTex, ringTex } from './textures.js';

const c3 = (h) => Color3.FromHexString(h);
const col = (mesh, hex) => { const c = c3(hex); const n = mesh.getTotalVertices(); const a = []; for (let i = 0; i < n; i++) a.push(c.r, c.g, c.b, 1); mesh.setVerticesData('color', a); return mesh; };

export class ObstacleViews {
  constructor(scene, course, obstacles, theme) {
    this.scene = scene; this.obs = obstacles; this.night = theme === 'mere';
    this.root = new TransformNode('obstacles', scene);
    this.mats = []; this.casters = []; this.glow = []; this.items = []; this.canopies = [];
    const mat = (n, f) => { const m = new StandardMaterial(n, scene); m.specularColor = new Color3(0.06, 0.06, 0.06); f(m); this.mats.push(m); return m; };
    this.mBark = mat('obBark', (m) => { m.diffuseTexture = barkTex(scene); });
    this.mVC = mat('obVC', () => {});
    this.mStone = mat('obStone', (m) => { m.diffuseTexture = stoneTex(scene); m.diffuseColor = c3('#eef3fa'); m.emissiveColor = new Color3(0.08, 0.08, 0.14); });
    this.mCrystal = mat('obCrystal', (m) => { m.diffuseColor = c3('#b89cff'); m.emissiveColor = c3('#5a3cb0'); m.specularColor = c3('#ffffff'); m.specularPower = 64; m.alpha = 0.92; });
    this.mRune = mat('obRune', (m) => { m.emissiveColor = c3('#8f78e0'); m.disableLighting = true; });
    this.mRing = mat('obRing', (m) => { m.diffuseTexture = ringTex(scene); m.opacityTexture = m.diffuseTexture; m.emissiveColor = c3('#cdb8ff'); m.disableLighting = true; m.backFaceCulling = false; });
    for (const o of obstacles) this.make(o, course);
  }

  canopy(parent, y, scale, top, bot) {
    const parts = [];
    for (const [x, yy, z, d] of [[0, 0.3, 0, 2.2], [0.9, 0, 0.3, 1.6], [-0.8, 0.1, -0.3, 1.7], [0.1, 0.9, 0, 1.4]]) {
      const b = MeshBuilder.CreateSphere('cb', { diameter: d, segments: 7 }, this.scene); b.scaling.y = 0.8; b.position.set(x, yy, z); b.bakeCurrentTransformIntoVertices();
      const pos = b.getVerticesData('position'); const ct = c3(top), cb = c3(bot); const cc = [];
      for (let i = 0; i < pos.length; i += 3) { const t = Math.min(1, Math.max(0, (pos[i + 1] + 0.8) / 1.8)); cc.push(cb.r + (ct.r - cb.r) * t, cb.g + (ct.g - cb.g) * t, cb.b + (ct.b - cb.b) * t, 1); }
      b.setVerticesData('color', cc); parts.push(b);
    }
    const m = Mesh.MergeMeshes(parts, true); m.material = this.mVC; m.parent = parent; m.position.y = y; m.scaling.setAll(scale); this.casters.push(m); this.canopies.push(m);
    return m;
  }

  make(o, C) {
    const s = this.scene, y0 = o.y;
    const node = new TransformNode(o.type, s); node.parent = this.root; node.position.set(o.x, y0, o.z);
    const it = { o, node };
    switch (o.type) {
      case 'post': {
        const r = o.rad || 0.25;
        if (o.kind === 'oak') {
          const tr = MeshBuilder.CreateCylinder('oak', { diameterTop: r * 1.4, diameterBottom: r * 2.4, height: 3.2, tessellation: 12 }, s); tr.position.y = 1.6; tr.material = this.mBark; tr.parent = node; this.casters.push(tr);
          for (let k = 0; k < 4; k++) { const rt = MeshBuilder.CreateCylinder('root', { diameterTop: 0.06, diameterBottom: 0.2, height: 0.7, tessellation: 6 }, s); rt.rotation.z = 1.15; rt.rotation.y = k * 1.57 + 0.4; rt.position.set(Math.cos(k * 1.57 + 0.4) * 0.3, 0.06, -Math.sin(k * 1.57 + 0.4) * 0.3); rt.material = this.mBark; rt.parent = node; }
          this.canopy(node, 3.6, 1.5, '#d8d06c', '#3d6b2a');
        } else if (o.kind === 'toadstool') {
          const st = MeshBuilder.CreateCylinder('ts', { diameterTop: r * 1.2, diameterBottom: r * 1.8, height: 0.55, tessellation: 12 }, s); st.position.y = 0.27; col(st, '#f1e6cc'); st.material = this.mVC; st.parent = node;
          const cap = MeshBuilder.CreateSphere('tc', { diameter: r * 4, segments: 12, slice: 0.5 }, s); cap.scaling.y = 0.55; cap.position.y = 0.5; col(cap, '#e8586f'); cap.material = this.mVC; cap.parent = node;
          this.casters.push(st, cap);
        } else if (o.kind === 'stump') {
          const st = MeshBuilder.CreateCylinder('stump', { diameterTop: r * 2, diameterBottom: r * 2.5, height: 0.42, tessellation: 14 }, s); st.position.y = 0.21; st.material = this.mBark; st.parent = node;
          const top = MeshBuilder.CreateDisc('stumpTop', { radius: r, tessellation: 14 }, s); top.rotation.x = Math.PI / 2; top.position.y = 0.425; col(top, '#d7b483'); top.material = this.mVC; top.parent = node;
          const ring = MeshBuilder.CreateTorus('stumpRing', { diameter: r * 1.1, thickness: 0.02, tessellation: 16 }, s); ring.position.y = 0.43; col(ring, '#9b7448'); ring.material = this.mVC; ring.parent = node;
          this.casters.push(st);
        } else { // moonstone pillar
          const p = MeshBuilder.CreateCylinder('pillar', { diameter: r * 2, height: 1.1, tessellation: 10 }, s); p.position.y = 0.55; p.material = this.mStone; p.parent = node;
          const cap = MeshBuilder.CreateBox('pillarCap', { size: r * 2.4, height: 0.12 }, s); cap.position.y = 1.15; cap.rotation.y = 0.3; cap.material = this.mStone; cap.parent = node;
          const gem = MeshBuilder.CreatePolyhedron('pillarGem', { type: 1, size: 0.1 }, s); gem.position.y = 1.38; gem.material = this.mCrystal; gem.parent = node; this.glow.push(gem); it.gem = gem;
          this.casters.push(p);
        }
        break;
      }
      case 'bumper': {
        const r = o.rad || 0.3;
        const st = MeshBuilder.CreateCylinder('bs', { diameterTop: r * 0.9, diameterBottom: r * 1.3, height: 0.3, tessellation: 12 }, s); st.position.y = 0.15; col(st, '#f4ead2'); st.material = this.mVC; st.parent = node;
        const cap = new TransformNode('bcap', s); cap.parent = node; cap.position.y = 0.28;
        const dome = MeshBuilder.CreateSphere('bd', { diameter: r * 2.15, segments: 14, slice: 0.5 }, s); dome.scaling.y = 0.75; col(dome, '#f7a6c8'); dome.material = this.mVC; dome.parent = cap;
        const rim = MeshBuilder.CreateTorus('br', { diameter: r * 2.1, thickness: 0.06, tessellation: 20 }, s); col(rim, '#e57fa8'); rim.material = this.mVC; rim.parent = cap;
        for (let k = 0; k < 6; k++) { const sp = MeshBuilder.CreateSphere('bsp', { diameter: 0.08, segments: 4 }, s); sp.scaling.y = 0.4; const a = k * 1.05; sp.position.set(Math.cos(a) * r * 0.55, r * 0.55, Math.sin(a) * r * 0.55); col(sp, '#fff6e2'); sp.material = this.mVC; sp.parent = cap; }
        it.cap = cap; this.casters.push(dome, st);
        break;
      }
      case 'mill': {
        const h = o.half || 1, W = 2 * h + 1;
        const trunk = MeshBuilder.CreateCylinder('millTrunk', { diameterTop: W * 0.72, diameterBottom: W + 0.25, height: 2.5, tessellation: 18 }, s);
        trunk.scaling.z = 0.9 / W * 1.05; trunk.position.y = 1.25; trunk.material = this.mBark; trunk.parent = node; this.casters.push(trunk);
        // the dark hollow you putt through, on both faces
        for (const f of [-1, 1]) {
          const hole = MeshBuilder.CreateDisc('hollow', { radius: 0.42, tessellation: 18, arc: 0.5 }, s); hole.rotation.y = f > 0 ? Math.PI : 0; hole.position.set(0, 0.0, f * 0.47);
          col(hole, '#120d09'); hole.material = this.mVC; hole.parent = node;
        }
        this.canopy(node, 3.2, 1.25, '#d5cf6a', '#3b6a2a');
        const hub = new TransformNode('millHub', s); hub.parent = node; hub.position.set(0, 1.35, -0.52);
        const knot = MeshBuilder.CreateSphere('knot', { diameter: 0.36, segments: 10 }, s); knot.material = this.mBark; knot.parent = hub;
        const n = o.blades || 4;
        for (let k = 0; k < n; k++) {
          const arm = new TransformNode('blade', s); arm.parent = hub; arm.rotation.z = (k * Math.PI * 2) / n;
          const br = MeshBuilder.CreateCylinder('branch', { diameterTop: 0.05, diameterBottom: 0.13, height: 1.2, tessellation: 6 }, s); br.position.y = -0.62; br.material = this.mBark; br.parent = arm;
          const lv = MeshBuilder.CreateIcoSphere('leaves', { radius: 0.26, subdivisions: 1 }, s); lv.scaling.set(1, 0.7, 0.55); lv.position.y = -1.12; col(lv, k % 2 ? '#7fae4a' : '#a7c25a'); lv.material = this.mVC; lv.parent = arm;
          this.casters.push(br, lv);
        }
        it.hub = hub;
        break;
      }
      case 'log': {
        const L = o.len || 1.4;
        const lg = MeshBuilder.CreateCylinder('log', { diameter: 0.34, height: L, tessellation: 14 }, s);
        lg.rotation.x = Math.PI / 2; lg.material = this.mBark;
        const ends = [];
        for (const f of [-1, 1]) { const e = MeshBuilder.CreateDisc('logEnd', { radius: 0.168, tessellation: 14 }, s); e.position.y = f * (L / 2 + 0.002); e.rotation.x = f > 0 ? -Math.PI / 2 : Math.PI / 2; col(e, '#d9b98a'); e.material = this.mVC; ends.push(e); }
        const roll = new TransformNode('roll', s); roll.parent = node; roll.position.y = 0.17;
        const holder = new TransformNode('logHolder', s); holder.parent = roll;
        lg.parent = holder; ends.forEach((e) => { e.parent = lg; });
        if (o.axis === 'z') holder.rotation.y = Math.PI / 2;
        it.roll = roll; it.log = lg; this.casters.push(lg);
        break;
      }
      case 'arm': {
        const ped = MeshBuilder.CreateCylinder('armHub', { diameterTop: 0.36, diameterBottom: 0.5, height: 0.32, tessellation: 8 }, s); ped.position.y = 0.16; ped.material = this.mStone; ped.parent = node;
        const rot = new TransformNode('armRot', s); rot.parent = node; rot.position.y = 0.15;
        const n = o.n || 2, R = o.R || 1.5;
        for (let k = 0; k < n; k++) {
          const a = new TransformNode('arm', s); a.parent = rot; a.rotation.y = -(k * Math.PI * 2) / n;
          const bar = MeshBuilder.CreateCylinder('crystalArm', { diameter: 0.17, height: R - 0.15, tessellation: 6 }, s);
          bar.rotation.z = Math.PI / 2; bar.position.x = (R - 0.15) / 2 + 0.15; bar.material = this.mCrystal; bar.parent = a;
          const tip = MeshBuilder.CreateCylinder('armTip', { diameterTop: 0, diameterBottom: 0.17, height: 0.2, tessellation: 6 }, s); tip.rotation.z = -Math.PI / 2; tip.position.x = R + 0.08; tip.material = this.mCrystal; tip.parent = a;
          this.glow.push(bar, tip); this.casters.push(bar);
        }
        const gem = MeshBuilder.CreatePolyhedron('hubGem', { type: 2, size: 0.12 }, s); gem.position.y = 0.42; gem.material = this.mCrystal; gem.parent = node; this.glow.push(gem);
        it.rot = rot; it.gem = gem;
        break;
      }
      case 'gate': {
        const w = o.w || 3;
        const slab = MeshBuilder.CreateBox('gate', { width: w - 0.04, height: 0.55, depth: 0.3 }, s); slab.material = this.mStone;
        const g = new TransformNode('gateNode', s); g.parent = node; g.position.x = -0.5 + w / 2; slab.parent = g; this.casters.push(slab);
        const runes = [];
        for (let k = 0; k < w; k++) {
          for (const f of [-1, 1]) { const r = MeshBuilder.CreatePlane('rune', { width: 0.22, height: 0.22 }, s); r.position.set(-w / 2 + 0.5 + k, 0.08, f * 0.152); r.rotation.y = f > 0 ? Math.PI : 0; r.rotation.z = Math.PI / 4; r.material = this.mRune; r.parent = g; runes.push(r); }
        }
        this.glow.push(...runes);
        it.gate = g;
        break;
      }
      case 'boost': {
        const d = MeshBuilder.CreateGround('fairyRing', { width: (o.rad || 0.45) * 2.4, height: (o.rad || 0.45) * 2.4 }, s);
        d.position.y = 0.012; d.rotation.y = Math.atan2(o.dir[0], o.dir[1]); d.material = this.mRing; d.parent = node;
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2, R = (o.rad || 0.45) * 1.18;
          const mu = MeshBuilder.CreateSphere('ringShroom', { diameter: 0.09, segments: 6, slice: 0.5 }, s); mu.scaling.y = 0.7; mu.position.set(Math.cos(a) * R, 0.06, Math.sin(a) * R); col(mu, '#e7dcff'); mu.material = this.mRune; mu.parent = node;
          const stl = MeshBuilder.CreateCylinder('ringStem', { diameter: 0.025, height: 0.06, tessellation: 4 }, s); stl.position.set(Math.cos(a) * R, 0.03, Math.sin(a) * R); col(stl, '#f4ead2'); stl.material = this.mVC; stl.parent = node;
        }
        it.disc = d; this.glow.push(d);
        break;
      }
      default: break;
    }
    this.items.push(it);
  }

  setSurvey(on) { for (const c of this.canopies) c.visibility += ((on ? 0.18 : 1) - c.visibility) * 0.15; }

  update(t) {
    for (const it of this.items) {
      const o = it.o;
      if (it.hub) it.hub.rotation.z = millAngle(o, t);
      if (it.roll) {
        const off = logOffset(o, t);
        if (o.axis === 'z') it.roll.position.z = off; else it.roll.position.x = off;
        it.log.rotation.y = 0; it.roll.rotation.z = o.axis === 'z' ? 0 : -off / 0.17; it.roll.rotation.x = o.axis === 'z' ? off / 0.17 : 0;
      }
      if (it.rot) it.rot.rotation.y = -armAngle(o, t);
      if (it.gem) { it.gem.rotation.y = t * 0.8; it.gem.position.y = (it.gem.position.y > 1 ? 1.38 : 0.42) + Math.sin(t * 2) * 0.03; }
      if (it.gate) it.gate.position.y = -0.255 + gateLift(o, t) * 0.5;
      if (it.cap) {
        const since = o._hit !== undefined && it._last !== o._hit ? 0 : (it._sq || 1);
        if (o._hit !== undefined && it._last !== o._hit) { it._last = o._hit; it._sq = 0; }
        it._sq = Math.min(1, (it._sq ?? 1) + 0.06);
        const k = it._sq < 1 ? Math.sin(it._sq * Math.PI * 3) * (1 - it._sq) * 0.35 : 0;
        it.cap.scaling.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);
        void since;
      }
      if (it.disc) { const hot = o._hot !== undefined && t - o._hot < 0.6; it.disc.visibility = (hot ? 1 : 0.65) + Math.sin(t * 3) * 0.12; it.disc.scaling.setAll(1 + (hot ? 0.12 : 0) + Math.sin(t * 2.4) * 0.03); }
    }
  }

  dispose() { this.root.dispose(false, false); for (const m of this.mats) m.dispose(); }
}

export class BallView {
  constructor(scene, night) {
    this.scene = scene;
    const m = new StandardMaterial('ballM', scene);
    m.diffuseColor = c3('#fbf7ee'); m.specularColor = new Color3(0.8, 0.8, 0.8); m.specularPower = 60;
    m.bumpTexture = dimpleNormal(scene); m.bumpTexture.level = 0.6; m.bumpTexture.uScale = 2; m.bumpTexture.vScale = 1;
    m.emissiveColor = night ? c3('#3a3a52') : c3('#2c2a22');
    this.mesh = MeshBuilder.CreateSphere('ball', { diameter: BALL_R * 2, segments: 20 }, scene);
    this.mesh.material = m; this.mesh.rotationQuaternion = Quaternion.Identity(); this.mat = m;
    // soft contact shadow for Low quality (and a touch of grounding on every quality)
    const bm = new StandardMaterial('blobM', scene);
    bm.diffuseTexture = dotTex(scene); bm.opacityTexture = bm.diffuseTexture; bm.diffuseColor = Color3.Black(); bm.emissiveColor = new Color3(0, 0, 0); bm.disableLighting = true; bm.alpha = 0.55;
    this.blob = MeshBuilder.CreateGround('blob', { width: 0.36, height: 0.36 }, scene); this.blob.material = bm;
    // aim dots
    const dm = new StandardMaterial('aimM', scene); dm.emissiveColor = night ? c3('#d9c8ff') : c3('#fff1c0'); dm.disableLighting = true; dm.alpha = 0.9;
    this.dots = MeshBuilder.CreateSphere('aimDots', { diameter: 0.05, segments: 4 }, scene); this.dots.material = dm; this.dots.isPickable = false;
    this.dotBuf = new Float32Array(14 * 16); this.dots.thinInstanceSetBuffer('matrix', this.dotBuf, 16, false); this.dots.setEnabled(false);
  }

  set(x, y, z, vx, vz, dt) {
    const p = this.mesh.position, nx = x, nz = z;
    const dx = nx - p.x, dz = nz - p.z, d = Math.hypot(dx, dz);
    if (d > 1e-5 && d < 1) {
      const axis = new Vector3(dz / d, 0, -dx / d);
      const q = Quaternion.RotationAxis(axis, d / BALL_R);
      q.multiplyToRef(this.mesh.rotationQuaternion, this.mesh.rotationQuaternion);
    }
    p.set(x, y + BALL_R, z);
    this.blob.position.set(x, y + 0.004, z);
  }

  showAim(on, x, y, z, yaw, power, t) {
    this.dots.setEnabled(on);
    if (!on) return;
    const n = 14, len = 0.6 + power * 2.4;
    for (let i = 0; i < n; i++) {
      const f = ((i + ((t * 2.2) % 1)) / n);
      const s = 1.15 - f * 0.65;
      Matrix.ComposeToRef(new Vector3(s, s, s), Quaternion.Identity(), new Vector3(x + Math.sin(yaw) * (0.18 + f * len), y + 0.05, z + Math.cos(yaw) * (0.18 + f * len)), Matrix.Identity()).copyToArray(this.dotBuf, i * 16);
    }
    this.dots.thinInstanceBufferUpdated('matrix');
  }

  dispose() { this.mesh.dispose(); this.blob.dispose(); this.dots.dispose(); }
}

// Pip: a seed of light with an acorn cap and two pairs of leaf wings
export class Pip {
  constructor(scene, night) {
    this.scene = scene;
    this.root = new TransformNode('pip', scene);
    const body = MeshBuilder.CreateSphere('pipBody', { diameter: 0.15, segments: 12 }, scene);
    body.scaling.y = 1.15;
    const bm = new StandardMaterial('pipBodyM', scene); bm.emissiveColor = c3('#e8d28e'); bm.diffuseColor = c3('#fff1b8'); bm.specularColor = Color3.Black();
    body.material = bm; body.parent = this.root;
    const capM = new StandardMaterial('pipCapM', scene); capM.diffuseColor = c3('#8a5a34'); capM.specularColor = new Color3(0.1, 0.08, 0.05);
    const cap = MeshBuilder.CreateSphere('pipCap', { diameter: 0.16, segments: 10, slice: 0.5 }, scene); cap.position.y = 0.04; cap.scaling.y = 0.75; cap.material = capM; cap.parent = this.root;
    const stalk = MeshBuilder.CreateCylinder('pipStalk', { diameter: 0.02, height: 0.06, tessellation: 4 }, scene); stalk.position.y = 0.12; stalk.material = capM; stalk.parent = this.root;
    const em = new StandardMaterial('pipEyeM', scene); em.diffuseColor = c3('#26301f'); em.specularColor = Color3.Black();
    for (const sx of [-1, 1]) { const e = MeshBuilder.CreateSphere('pipEye', { diameter: 0.022, segments: 4 }, scene); e.position.set(sx * 0.028, -0.005, 0.068); e.material = em; e.parent = this.root; }
    const wm = new StandardMaterial('pipWingM', scene); wm.diffuseColor = night ? c3('#cdb8ff') : c3('#bfe3a0'); wm.emissiveColor = night ? c3('#6b55c0') : c3('#6f9a4a'); wm.alpha = 0.7; wm.backFaceCulling = false; wm.specularColor = Color3.Black();
    this.wings = [];
    for (const sx of [-1, 1]) for (const up of [1, 0]) {
      const w = MeshBuilder.CreateDisc('pipWing', { radius: up ? 0.09 : 0.065, tessellation: 12 }, scene); w.scaling.set(0.55, 1, 1); w.material = wm;
      const pivot = new TransformNode('wingPivot', scene); pivot.parent = this.root; pivot.position.set(sx * 0.04, up ? 0.03 : -0.03, -0.03);
      w.parent = pivot; w.position.set(sx * 0.07, up ? 0.05 : -0.02, 0); w.rotation.z = sx * (up ? -0.9 : -2.2);
      this.wings.push({ pivot, sx });
    }
    this.mats = [bm, capM, em, wm]; this.glowMesh = body;
    this.pos = new Vector3(0, 1, 0); this.root.position.copyFrom(this.pos);
    this.trail = new ParticleSystem('pipTrail', 60, scene);
    this.trail.particleTexture = dotTex(scene); this.trail.emitter = this.root;
    this.trail.minSize = 0.02; this.trail.maxSize = 0.05; this.trail.minLifeTime = 0.4; this.trail.maxLifeTime = 0.9; this.trail.emitRate = 26;
    this.trail.color1 = night ? new Color4(0.85, 0.78, 1, 1) : new Color4(1, 0.93, 0.6, 1); this.trail.color2 = new Color4(1, 1, 1, 0.6); this.trail.colorDead = new Color4(1, 1, 1, 0);
    this.trail.minEmitPower = 0.02; this.trail.maxEmitPower = 0.08; this.trail.gravity = new Vector3(0, -0.15, 0); this.trail.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.trail.start();
    this.mood = 'idle'; this.moodT = 0;
  }

  // target: where to hover; look: point to face
  update(dt, t, target, look) {
    const k = 1 - Math.exp(-dt * (this.mood === 'cheer' ? 6 : 3));
    this.pos.addInPlace(target.subtract(this.pos).scale(k));
    const bob = Math.sin(t * 2.6) * 0.05;
    this.root.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    if (this.mood === 'cheer') { this.root.rotation.y += dt * 9; this.root.position.y += Math.abs(Math.sin(t * 7)) * 0.18; }
    else if (look) { const yaw = Math.atan2(look.x - this.pos.x, look.z - this.pos.z); let d = yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 5); }
    const flap = Math.sin(t * 38) * 0.55;
    for (const w of this.wings) w.pivot.rotation.y = w.sx * flap;
  }

  dispose() { this.trail.dispose(); this.root.dispose(); for (const m of this.mats) m.dispose(); }
}

export class FX {
  constructor(scene, night) {
    this.scene = scene; this.night = night;
    const mk = (name, cap, tex) => { const p = new ParticleSystem(name, cap, scene); p.particleTexture = tex; p.blendMode = ParticleSystem.BLENDMODE_STANDARD; return p; };
    // ambient: fireflies at night, drifting pollen by day
    this.amb = mk('ambient', night ? 160 : 90, dotTex(scene));
    this.amb.emitter = new Vector3(0, 0, 0);
    this.amb.minEmitBox = new Vector3(-7, 0.2, -7); this.amb.maxEmitBox = new Vector3(7, 2.6, 7);
    this.amb.minSize = night ? 0.05 : 0.03; this.amb.maxSize = night ? 0.1 : 0.06;
    this.amb.minLifeTime = 3; this.amb.maxLifeTime = 7; this.amb.emitRate = night ? 26 : 14;
    this.amb.color1 = night ? new Color4(0.85, 1, 0.55, 1) : new Color4(1, 0.95, 0.7, 0.9);
    this.amb.color2 = night ? new Color4(0.7, 0.6, 1, 1) : new Color4(1, 1, 1, 0.7); this.amb.colorDead = new Color4(1, 1, 1, 0);
    this.amb.direction1 = new Vector3(-0.2, -0.05, -0.2); this.amb.direction2 = new Vector3(0.2, 0.12, 0.2); this.amb.minEmitPower = 0.05; this.amb.maxEmitPower = 0.2;
    this.amb.blendMode = ParticleSystem.BLENDMODE_ADD; this.amb.preWarmCycles = 60; this.amb.preWarmStepOffset = 5;
    this.amb.start();
    // petal burst on the sink
    this.petals = mk('petals', 120, petalTex(scene));
    this.petals.emitter = new Vector3(); this.petals.manualEmitCount = 0;
    this.petals.minSize = 0.06; this.petals.maxSize = 0.12; this.petals.minLifeTime = 1.2; this.petals.maxLifeTime = 2.2;
    this.petals.color1 = night ? new Color4(0.8, 0.72, 1, 1) : new Color4(0.97, 0.65, 0.78, 1); this.petals.color2 = night ? new Color4(0.6, 0.85, 1, 1) : new Color4(0.95, 0.76, 0.3, 1); this.petals.colorDead = new Color4(1, 1, 1, 0);
    this.petals.direction1 = new Vector3(-1, 3, -1); this.petals.direction2 = new Vector3(1, 4.5, 1); this.petals.minEmitPower = 0.5; this.petals.maxEmitPower = 1.1;
    this.petals.gravity = new Vector3(0, -2.2, 0); this.petals.minAngularSpeed = -4; this.petals.maxAngularSpeed = 4; this.petals.start();
    // sparkle
    this.spark = mk('sparkle', 80, dotTex(scene)); this.spark.emitter = new Vector3(); this.spark.manualEmitCount = 0;
    this.spark.minSize = 0.03; this.spark.maxSize = 0.08; this.spark.minLifeTime = 0.3; this.spark.maxLifeTime = 0.8;
    this.spark.color1 = new Color4(1, 0.95, 0.75, 1); this.spark.color2 = new Color4(0.85, 0.75, 1, 1); this.spark.colorDead = new Color4(1, 1, 1, 0);
    this.spark.direction1 = new Vector3(-1, 0.6, -1); this.spark.direction2 = new Vector3(1, 2, 1); this.spark.minEmitPower = 0.4; this.spark.maxEmitPower = 1.4; this.spark.blendMode = ParticleSystem.BLENDMODE_ADD; this.spark.start();
    // splash
    this.splashP = mk('splash', 80, dotTex(scene)); this.splashP.emitter = new Vector3(); this.splashP.manualEmitCount = 0;
    this.splashP.minSize = 0.04; this.splashP.maxSize = 0.1; this.splashP.minLifeTime = 0.4; this.splashP.maxLifeTime = 0.8;
    this.splashP.color1 = new Color4(0.85, 0.95, 1, 0.9); this.splashP.color2 = new Color4(0.7, 0.85, 1, 0.8); this.splashP.colorDead = new Color4(1, 1, 1, 0);
    this.splashP.direction1 = new Vector3(-0.8, 2.5, -0.8); this.splashP.direction2 = new Vector3(0.8, 3.6, 0.8); this.splashP.minEmitPower = 0.6; this.splashP.maxEmitPower = 1.1; this.splashP.gravity = new Vector3(0, -9, 0); this.splashP.start();
    // dust puff on wall taps
    this.dust = mk('dust', 40, dotTex(scene)); this.dust.emitter = new Vector3(); this.dust.manualEmitCount = 0;
    this.dust.minSize = 0.03; this.dust.maxSize = 0.07; this.dust.minLifeTime = 0.25; this.dust.maxLifeTime = 0.5;
    this.dust.color1 = night ? new Color4(0.8, 0.8, 1, 0.6) : new Color4(1, 0.95, 0.8, 0.6); this.dust.color2 = this.dust.color1; this.dust.colorDead = new Color4(1, 1, 1, 0);
    this.dust.direction1 = new Vector3(-0.5, 0.5, -0.5); this.dust.direction2 = new Vector3(0.5, 1, 0.5); this.dust.minEmitPower = 0.2; this.dust.maxEmitPower = 0.5; this.dust.start();
    // ripple ring
    const rm = new StandardMaterial('rippleM', scene); rm.emissiveColor = new Color3(0.9, 0.95, 1); rm.disableLighting = true; rm.alpha = 0;
    this.ripple = MeshBuilder.CreateTorus('ripple', { diameter: 1, thickness: 0.02, tessellation: 32 }, scene); this.ripple.material = rm; this.ripple.setEnabled(false); this.rippleT = 9;
    this.mats = [rm];
  }
  setArea(cx, cz, rx, rz) { this.amb.emitter = new Vector3(cx, 0, cz); this.amb.minEmitBox = new Vector3(-rx, 0.2, -rz); this.amb.maxEmitBox = new Vector3(rx, 2.4, rz); }
  burst(sys, pos, n) { sys.emitter = pos.clone(); sys.manualEmitCount = n; }
  sink(pos) { this.burst(this.petals, pos.add(new Vector3(0, 0.05, 0)), 60); this.burst(this.spark, pos.add(new Vector3(0, 0.05, 0)), 40); }
  splash(pos) { this.burst(this.splashP, pos, 40); this.ripple.position.copyFrom(pos); this.ripple.position.y += 0.01; this.ripple.setEnabled(true); this.rippleT = 0; }
  tap(pos, k) { this.burst(this.dust, pos, Math.min(10, 2 + Math.floor(k * 3))); }
  update(dt) {
    if (this.rippleT < 1.2) { this.rippleT += dt; const f = this.rippleT / 1.2; this.ripple.scaling.setAll(0.2 + f * 1.4); this.ripple.material.alpha = (1 - f) * 0.8; if (f >= 1) this.ripple.setEnabled(false); }
  }
  dispose() { for (const p of [this.amb, this.petals, this.spark, this.splashP, this.dust]) p.dispose(); this.ripple.dispose(); for (const m of this.mats) m.dispose(); }
}
