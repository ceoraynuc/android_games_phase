// Wren the squire: a blocky chibi squire built from rounded blocks (kettle helmet with a plume,
// big head, tabard, gloves, boots and a cloth cape), animated in code. Locomotion is phase-locked to
// the distance travelled (no foot sliding). Also: idle, sprint lean, jump, fall flail, land squash,
// ladder climb, stumble, celebrate (raises the cup) and defeat. Five unlockable tabards.
import { MeshBuilder, StandardMaterial, Color3, TransformNode, Mesh, VertexData, Vector3, VertexBuffer } from '@babylonjs/core';
import { roundedBox, lathe } from './geom.js';
import { tabard } from './textures.js';
import { Gait } from './gait.js';

export const SKINS = [
  { id: 'squire', name: 'Squire', price: 0, tabard: '#2D4C9C', trim: '#D9A441', cape: '#B8312F', plume: '#B8312F', metal: '#B9C0CA', charge: 'chevron', note: 'Royal blue, red cape' },
  { id: 'ember', name: 'Ember Guard', price: 40, tabard: '#8E1F1F', trim: '#F0B24A', cape: '#2A2023', plume: '#F0B24A', metal: '#6D6F78', charge: 'sun', note: 'Red and black' },
  { id: 'ranger', name: 'Ranger', price: 80, tabard: '#2F6B3E', trim: '#E9D9A6', cape: '#5B4127', plume: '#E9D9A6', metal: '#A7A08D', charge: 'key', note: 'Forest green' },
  { id: 'night', name: 'Night Watch', price: 130, tabard: '#1C2847', trim: '#C9D2E3', cape: '#3B4F7D', plume: '#C9D2E3', metal: '#D7DEE9', charge: 'cloud', note: 'Navy and silver' },
  { id: 'paladin', name: 'Paladin', price: 200, tabard: '#F1ECDD', trim: '#C8921F', cape: '#C8921F', plume: '#2D4C9C', metal: '#E3C46B', charge: 'crown', note: 'White and gold' },
];

const col = (h) => Color3.FromHexString(h);

export class Squire {
  constructor(scene, skinId = 'squire', shadow = null) {
    this.scene = scene;
    this.root = new TransformNode('wren', scene);
    this.body = new TransformNode('wrenBody', scene); this.body.parent = this.root; // squash/lean
    this.mats = {};
    const m = (name, c, spec = 0.05, pow = 16) => { const mt = new StandardMaterial(name, scene); mt.diffuseColor = col(c); mt.specularColor = new Color3(spec, spec, spec); mt.specularPower = pow; return mt; };
    this.mats.skin = m('wrenSkin', '#F2C7A5', 0.08);
    this.mats.leather = m('wrenLeather', '#6B4429');
    this.mats.boot = m('wrenBoot', '#4A2F1F', 0.1);
    this.mats.mail = m('wrenMail', '#9AA1AC', 0.4, 32);
    this.mats.metal = m('wrenHelm', '#B9C0CA', 0.8, 64);
    this.mats.tabard = m('wrenTabard', '#FFFFFF', 0.04);
    this.mats.cape = m('wrenCape', '#B8312F', 0.04); this.mats.cape.backFaceCulling = false;
    this.mats.plume = m('wrenPlume', '#B8312F', 0.02);
    this.mats.trim = m('wrenTrim', '#D9A441', 0.6, 48);
    this.mats.eye = m('wrenEye', '#1B1E2B', 0.6, 64);
    this.mats.cheek = m('wrenCheek', '#EBA08A', 0); this.mats.cheek.alpha = 0.7;

    const P = (mesh, parent, x, y, z, mat) => { mesh.parent = parent; mesh.position.set(x, y, z); if (mat) mesh.material = mat; return mesh; };
    const N = (name, parent, x, y, z) => { const n = new TransformNode(name, scene); n.parent = parent; n.position.set(x, y, z); return n; };

    // pelvis at 0.5 m
    this.hips = N('hips', this.body, 0, 0.5, 0);
    P(roundedBox('belt', scene, 0.46, 0.12, 0.3, 0.05, 2), this.hips, 0, 0.02, 0, this.mats.leather);
    P(roundedBox('buckle', scene, 0.1, 0.09, 0.04, 0.02, 1), this.hips, 0, 0.02, 0.16, this.mats.trim);
    // legs (pivot at hip)
    this.legs = [-1, 1].map((sx) => {
      const pivot = N('hip' + sx, this.hips, sx * 0.135, -0.02, 0); // own lanes: 0.1 m gap between the boots
      P(roundedBox('thigh', scene, 0.17, 0.3, 0.19, 0.06, 2), pivot, 0, -0.15, 0, this.mats.leather);
      const knee = N('knee' + sx, pivot, 0, -0.28, 0);
      P(roundedBox('shin', scene, 0.16, 0.16, 0.18, 0.06, 2), knee, 0, -0.06, 0, this.mats.boot);
      P(roundedBox('boot', scene, 0.19, 0.12, 0.28, 0.05, 2), knee, 0, -0.16, 0.04, this.mats.boot);
      return { pivot, knee };
    });
    // torso
    this.chest = N('chest', this.hips, 0, 0.06, 0);
    P(roundedBox('torso', scene, 0.44, 0.4, 0.3, 0.1, 2), this.chest, 0, 0.2, 0, this.mats.mail);
    const tab = P(roundedBox('tabard', scene, 0.4, 0.46, 0.33, 0.06, 2), this.chest, 0, 0.16, 0, this.mats.tabard);
    tab.scaling.z = 1.02;
    P(roundedBox('collar', scene, 0.34, 0.08, 0.26, 0.04, 1), this.chest, 0, 0.42, 0, this.mats.trim);
    // arms (pivot at shoulder)
    this.arms = [-1, 1].map((sx) => {
      const pivot = N('shoulder' + sx, this.chest, sx * 0.27, 0.36, 0);
      P(roundedBox('pauldron', scene, 0.18, 0.12, 0.22, 0.05, 2), pivot, sx * 0.02, 0.02, 0, this.mats.metal);
      P(roundedBox('arm', scene, 0.13, 0.26, 0.14, 0.05, 2), pivot, 0, -0.13, 0, this.mats.mail);
      const elbow = N('elbow' + sx, pivot, 0, -0.25, 0);
      P(roundedBox('glove', scene, 0.15, 0.16, 0.15, 0.06, 2), elbow, 0, -0.06, 0, this.mats.leather);
      return { pivot, elbow, sx };
    });
    // head + helmet
    this.neck = N('neck', this.chest, 0, 0.44, 0);
    this.head = N('head', this.neck, 0, 0.02, 0);
    P(roundedBox('face', scene, 0.44, 0.38, 0.38, 0.13, 3), this.head, 0, 0.2, 0, this.mats.skin);
    for (const sx of [-1, 1]) {
      const eye = P(roundedBox('eye', scene, 0.055, 0.085, 0.03, 0.02, 1), this.head, sx * 0.09, 0.2, 0.19, this.mats.eye);
      eye.scaling.set(1, 1, 1);
      P(roundedBox('glint', scene, 0.02, 0.025, 0.02, 0.008, 1), this.head, sx * 0.09 + 0.012, 0.225, 0.205, this.mats.trim).material = m('glint', '#FFFFFF', 0);
      P(MeshBuilder.CreateDisc('cheek', { radius: 0.035, tessellation: 10 }, scene), this.head, sx * 0.15, 0.13, 0.193, this.mats.cheek).rotation.y = Math.PI;
    }
    this.helmet = N('helmet', this.head, 0, 0.3, 0);
    const dome = lathe('helmDome', scene, [[0, 0.2], [0.12, 0.19], [0.2, 0.14], [0.245, 0.06], [0.255, -0.02], [0, -0.02]], 20);
    P(dome, this.helmet, 0, 0, 0, this.mats.metal);
    const brim = lathe('helmBrim', scene, [[0.2, 0.0], [0.36, -0.04], [0.37, -0.07], [0.33, -0.06], [0.2, -0.03]], 24);
    P(brim, this.helmet, 0, -0.01, 0, this.mats.metal);
    P(MeshBuilder.CreateTorus('helmBand', { diameter: 0.5, thickness: 0.035, tessellation: 20 }, scene), this.helmet, 0, 0.0, 0, this.mats.trim);
    this.plume = N('plumeRoot', this.helmet, 0, 0.18, -0.02);
    const pl = [];
    for (let i = 0; i < 4; i++) {
      const s = MeshBuilder.CreateSphere('plume' + i, { diameter: 0.16 - i * 0.02, segments: 6 }, scene);
      s.scaling.set(0.7, 1, 1.4);
      P(s, this.plume, 0, 0.05 + i * 0.035, -0.06 - i * 0.07, this.mats.plume);
      pl.push(s);
    }
    pl.forEach((q) => { q.parent = null; q.computeWorldMatrix(true); });
    const plume = Mesh.MergeMeshes(pl, true, true); plume.parent = this.plume; plume.material = this.mats.plume; plume.position.setAll(0);
    // cape: a cloth grid under the collar, moved on the CPU
    this.capeNX = 4; this.capeNY = 6; this.capeW = 0.46; this.capeH = 0.62;
    this.cape = this._capeMesh(); this.cape.parent = this.chest; this.cape.position.set(0, 0.4, -0.17); this.cape.material = this.mats.cape;
    // scabbard
    const sc = P(roundedBox('scabbard', scene, 0.06, 0.42, 0.08, 0.025, 1), this.hips, -0.25, -0.12, -0.06, this.mats.leather); sc.rotation.z = 0.35;
    P(roundedBox('hilt', scene, 0.16, 0.04, 0.05, 0.015, 1), this.hips, -0.17, 0.1, -0.06, this.mats.trim).rotation.z = 0.35;

    this._bake();
    if (shadow) for (const m of this.root.getChildMeshes(false)) if (m.material !== this.mats.cheek) shadow.addShadowCaster(m);
    this.gait = new Gait({ legLen: 0.5 }); this.phase = 0; this.t = 0; this.squash = 0; this.anim = 'idle'; this.celebrate = 0; this.lastDist = 0;
    this.holdingCup = null;
    this.setSkin(skinId);
  }

  // fewer draw calls: per animated node, merge the parts whose colours never change into one
  // vertex-coloured mesh (skin, leather, boots, mail, eyes)
  _bake() {
    const bake = new Set([this.mats.skin, this.mats.leather, this.mats.boot, this.mats.mail, this.mats.eye]);
    const vc = new StandardMaterial('wrenVC', this.scene); vc.diffuseColor = new Color3(1, 1, 1); vc.specularColor = new Color3(0.08, 0.08, 0.08);
    const nodes = new Set();
    this.root.getChildMeshes(false).forEach((m) => { if (bake.has(m.material) || m.name === 'glint') nodes.add(m.parent); });
    for (const node of nodes) {
      const list = node.getChildMeshes(true).filter((m) => bake.has(m.material) || m.name === 'glint');
      if (list.length < 1) continue;
      for (const m of list) {
        const c = m.material.diffuseColor, n = m.getTotalVertices(), col = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = 1; }
        m.setVerticesData(VertexBuffer.ColorKind, col);
        m.parent = null; m.computeWorldMatrix(true);
      }
      if (list.length === 1) { list[0].material = vc; list[0].parent = node; continue; }
      const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
      merged.material = vc; merged.parent = node; merged.position.setAll(0); merged.rotation.setAll(0); merged.scaling.setAll(1);
    }
  }

  _capeMesh() {
    const nx = this.capeNX, ny = this.capeNY, pos = [], uv = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(0, 0, 0); uv.push(i / nx, j / ny); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const vd = new VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.normals = pos.map(() => 0);
    const mesh = new Mesh('cape', this.scene); vd.applyToMesh(mesh, true);
    this._capePos = new Float32Array(pos.length); this._capeIdx = idx;
    return mesh;
  }

  setSkin(id) {
    const sk = SKINS.find((s) => s.id === id) || SKINS[0];
    this.skin = sk;
    if (this.mats.tabard.diffuseTexture) this.mats.tabard.diffuseTexture.dispose();
    this.mats.tabard.diffuseTexture = tabard(this.scene, sk);
    this.mats.cape.diffuseColor = col(sk.cape);
    this.mats.plume.diffuseColor = col(sk.plume);
    this.mats.metal.diffuseColor = col(sk.metal);
    this.mats.trim.diffuseColor = col(sk.trim);
  }

  // state: { speed, grounded, vy, climbing, climbVel, sprint, bump, landed, dist }
  update(dt, st) {
    this.t += dt;
    const t = this.t;
    const L = this.legs, A = this.arms;
    const spd = st.speed;
    let anim = 'idle';
    if (this.celebrate > 0) anim = st.defeat ? 'defeat' : 'celebrate';
    else if (st.climbing) anim = 'climb';
    else if (!st.grounded) anim = st.vy > 0 ? 'jump' : 'fall';
    else if (spd > 0.4) anim = 'run';
    this.anim = anim;
    if (st.landed) this.squash = Math.min(1, 0.35 + st.landSpeed * 0.03);
    if (st.bump) this.stumble = 0.5;
    this.stumble = Math.max(0, (this.stumble || 0) - dt);
    this.squash = Math.max(0, this.squash - dt * 4.5);

    const pose = { nod: 0, abdL: 0.03, abdR: 0.03, hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, armL: 0, armR: 0, armLz: 0, armRz: 0, elbL: 0, elbR: 0, lean: 0, bob: 0, head: 0, twist: 0 };
    // procedural gait (src/world/gait.js): calm walk below ~1.6 m/s, run above with hysteresis; cadence
    // and step length from the real ground speed (planted foot does not slide), arms opposite to legs,
    // lean with speed/acceleration, bank into turns
    const G = this.gait.update(dt, anim === 'run' ? spd : 0, { grounded: anim === 'run', yaw: st.facing });
    if (anim === 'run') {
      pose.hipL = -G.hipL; pose.hipR = -G.hipR;
      pose.kneeL = G.kneeL; pose.kneeR = G.kneeR;
      pose.abdL = G.abdL; pose.abdR = G.abdR; // swing leg rolls slightly OUTWARDS: boots pass in their own lanes
      pose.armL = -G.armL; pose.armR = -G.armR;
      pose.elbL = -G.elbL; pose.elbR = -G.elbR;
      pose.armLz = 0.08 + 0.06 * G.run; pose.armRz = -0.08 - 0.06 * G.run;
      pose.bob = G.bob;
      pose.lean = G.lean * 1.3;
      pose.twist = G.twist;
      this.body.rotation.z = -G.roll;
    } else if (anim === 'idle') {
      const b = Math.sin(t * 2.2);
      pose.bob = b * 0.012; pose.armLz = 0.12 + b * 0.03; pose.armRz = -0.12 - b * 0.03;
      pose.head = Math.sin(t * 0.7) * 0.25 * (Math.sin(t * 0.23) > 0.6 ? 1 : 0.2);
      pose.elbL = pose.elbR = -0.15;
    } else if (anim === 'jump') {
      pose.hipL = -0.9; pose.kneeL = 1.4; pose.hipR = 0.4; pose.kneeR = 0.4;
      pose.armL = -2.4; pose.armR = 0.6; pose.armLz = 0.2; pose.elbL = -0.3; pose.elbR = -0.6; pose.lean = 0.1;
    } else if (anim === 'fall') {
      const f = Math.sin(t * 18);
      pose.hipL = 0.3 + f * 0.3; pose.hipR = -0.2 - f * 0.3; pose.kneeL = 0.6; pose.kneeR = 0.5;
      pose.armL = -2.0 + f * 0.6; pose.armR = -2.0 - f * 0.6; pose.armLz = 0.9; pose.armRz = -0.9; pose.lean = -0.1;
    } else if (anim === 'climb') {
      this.phase += Math.abs(st.climbVel) * dt / 0.7 * Math.PI * 2;
      const ph = this.phase;
      pose.armL = -2.5 + Math.sin(ph) * 0.5; pose.armR = -2.5 - Math.sin(ph) * 0.5;
      pose.hipL = -0.6 - Math.sin(ph) * 0.5; pose.hipR = -0.6 + Math.sin(ph) * 0.5; pose.kneeL = 1.0 + Math.sin(ph) * 0.5; pose.kneeR = 1.0 - Math.sin(ph) * 0.5;
      pose.elbL = pose.elbR = -0.4; pose.lean = 0.12;
    } else if (anim === 'celebrate') {
      const c = Math.max(0, Math.sin(t * 7));
      pose.bob = c * 0.25; pose.armR = -2.9; pose.armRz = -0.2; pose.elbR = 0; pose.armL = this.holdingCup ? -2.9 : 0.2; pose.armLz = this.holdingCup ? 0.2 : 0.3;
      pose.kneeL = pose.kneeR = (1 - c) * 0.5; pose.hipL = pose.hipR = -(1 - c) * 0.4; pose.head = 0;
    } else if (anim === 'defeat') {
      pose.lean = 0.22; pose.head = 0; pose.nod = 0.45; pose.armL = 0.3; pose.armR = 0.3; pose.armLz = 0.1; pose.armRz = -0.1; pose.kneeL = pose.kneeR = 0.4; pose.hipL = pose.hipR = -0.3; pose.bob = -0.1;
    }
    if (this.stumble > 0) { const k = this.stumble / 0.5; pose.lean -= 0.5 * k; pose.armL = -1.5 * k + pose.armL * (1 - k); pose.armR = -1.2 * k + pose.armR * (1 - k); pose.armLz = 1.0 * k; pose.armRz = -1.0 * k; }
    this.lastDist = st.dist;

    // smooth towards the pose
    const k = anim === 'run' ? 1 : Math.min(1, dt * (anim === 'climb' ? 30 : 12)); // the gait is already smooth; exact pose keeps the foot planted
    const sm = (o, key, v) => { o[key] += (v - o[key]) * k; };
    sm(L[0].pivot.rotation, 'x', pose.hipL); sm(L[1].pivot.rotation, 'x', pose.hipR);
    sm(L[0].pivot.rotation, 'z', -pose.abdL); sm(L[1].pivot.rotation, 'z', pose.abdR); // legs never roll inwards / cross
    sm(L[0].knee.rotation, 'x', pose.kneeL); sm(L[1].knee.rotation, 'x', pose.kneeR);
    sm(A[0].pivot.rotation, 'x', pose.armL); sm(A[1].pivot.rotation, 'x', pose.armR);
    sm(A[0].pivot.rotation, 'z', -pose.armLz); sm(A[1].pivot.rotation, 'z', -pose.armRz);
    sm(A[0].elbow.rotation, 'x', pose.elbL); sm(A[1].elbow.rotation, 'x', pose.elbR);
    sm(this.chest.rotation, 'x', pose.lean); sm(this.chest.rotation, 'y', pose.twist);
    sm(this.head.rotation, 'y', pose.head); sm(this.head.rotation, 'x', pose.nod);
    sm(this.hips.position, 'y', 0.5 + pose.bob - (anim !== 'run' && pose.kneeL + pose.kneeR > 1.6 && anim !== 'jump' && anim !== 'climb' ? 0.08 : 0));
    if (anim !== 'run') this.body.rotation.z *= 0.85;
    // squash and stretch
    const sq = this.squash, stretch = anim === 'jump' ? 0.06 : 0;
    this.body.scaling.set(1 + sq * 0.22, 1 - sq * 0.28 + stretch, 1 + sq * 0.22);
    // plume sway
    this.plume.rotation.x = Math.sin(t * 3) * 0.08 - Math.min(0.5, spd * 0.05) - (anim === 'fall' ? 0.4 : 0);
    this._cape(dt, spd, anim, st);
  }

  _cape(dt, spd, anim, st) {
    const nx = this.capeNX, ny = this.capeNY, W = this.capeW, H = this.capeH, p = this._capePos, t = this.t;
    const lift = Math.min(1, spd / 9) * (anim === 'run' ? 1 : 0.5) + (anim === 'fall' ? 0.9 : 0) + (anim === 'jump' ? 0.4 : 0);
    let i = 0;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny; const hang = 1 - v; // j = ny is the top edge
      for (let x = 0; x <= nx; x++, i += 3) {
        const u = x / nx;
        const ang = hang * (0.15 + lift * 1.1) + Math.sin(t * (6 + lift * 8) + hang * 4 + u * 2) * 0.06 * hang * (0.5 + lift);
        const len = hang * H;
        p[i] = (u - 0.5) * W * (1 + hang * 0.35);
        p[i + 1] = -Math.cos(ang) * len;
        p[i + 2] = -Math.sin(ang) * len - 0.02;
      }
    }
    this.cape.updateVerticesData('position', p);
    const n = new Float32Array(p.length);
    VertexData.ComputeNormals(p, this._capeIdx, n);
    this.cape.updateVerticesData('normal', n);
  }
}
