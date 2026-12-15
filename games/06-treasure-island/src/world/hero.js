// Kai, the young island explorer, and Pip, his parrot. Built from rounded primitives with a
// procedural animation set: idle, walk/run phase-locked to speed, wade, jump/fall/land squash,
// carry, reach, dig, hurt, celebrate, swept by the tide. Pip perches and flies loops on big moments.
import { MeshBuilder, TransformNode, StandardMaterial, Color3, DynamicTexture, Vector3, Mesh } from '@babylonjs/core';
import { Gait } from './gait.js';

const C = (h) => Color3.FromHexString(h);
const mat = (scene, name, hex, { spec = 0.08, emis = null, tex = null } = {}) => {
  const m = new StandardMaterial(name, scene); m.diffuseColor = C(hex); m.specularColor = new Color3(spec, spec, spec);
  m.emissiveColor = emis ? C(emis) : C(hex).scale(0.12); if (tex) m.diffuseTexture = tex; return m;
};
const lerp = (a, b, t) => a + (b - a) * t;

export class Hero {
  constructor(scene, shadow) {
    this.s = scene;
    const stripes = new DynamicTexture('shirtTex', { width: 64, height: 64 }, scene, true);
    const c = stripes.getContext(); c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#0e4d73'; for (let y = 4; y < 64; y += 16) c.fillRect(0, y, 64, 7); stripes.update();
    const M = this.M = {
      skin: mat(scene, 'kSkin', '#b97a4e', { emis: '#2a160a' }),
      shirt: mat(scene, 'kShirt', '#ffffff', { tex: stripes, emis: '#202020' }),
      shorts: mat(scene, 'kShorts', '#1fa9a9', { emis: '#063333' }),
      band: mat(scene, 'kBand', '#ff7a59', { emis: '#4a1608' }),
      hair: mat(scene, 'kHair', '#2b1a10'),
      white: mat(scene, 'kWhite', '#ffffff', { emis: '#6a6a6a', spec: 0.4 }),
      pupil: mat(scene, 'kPupil', '#1b1410', { spec: 0.6 }),
      bag: mat(scene, 'kBag', '#a8763f'),
      mouth: mat(scene, 'kMouth', '#6a2a1a'),
      pipG: mat(scene, 'pGreen', '#2fc46a', { emis: '#0b3a1c', spec: 0.2 }),
      pipW: mat(scene, 'pWing', '#ff7a59', { emis: '#4a1608' }),
      pipB: mat(scene, 'pBeak', '#ffc53d', { emis: '#4a3000' }),
      pipT: mat(scene, 'pTail', '#1fc8c8', { emis: '#063333' }),
    };
    this.root = new TransformNode('kai', scene);
    this.body = new TransformNode('kaiBody', scene); this.body.parent = this.root;
    const P = (name, parent, x = 0, y = 0, z = 0) => { const n = new TransformNode(name, scene); n.parent = parent; n.position.set(x, y, z); return n; };
    const add = (m, parent, material) => { m.parent = parent; m.material = material; m.isPickable = false; if (shadow) shadow.addShadowCaster(m); this.parts.push(m); return m; };
    this.parts = [];
    // hips + legs
    this.hips = P('hips', this.body, 0, 0.62, 0);
    add(MeshBuilder.CreateCapsule('shortsTop', { radius: 0.22, height: 0.5, tessellation: 12 }, scene), this.hips, M.shorts).rotation.z = Math.PI / 2;
    this.legs = [-1, 1].map((sx) => {
      // hip joints 0.145 from the centre and thighs 0.105 thick: a clear gap, so the legs swing in their own lanes
      const hip = P('hipJ', this.hips, sx * 0.145, -0.02, 0);
      const thigh = add(MeshBuilder.CreateCapsule('thigh', { radius: 0.1, height: 0.38, tessellation: 10 }, scene), hip, M.shorts); thigh.position.y = -0.16; thigh.scaling.set(1.05, 1, 1.15);
      const knee = P('knee', hip, 0, -0.3, 0);
      const shin = add(MeshBuilder.CreateCapsule('shin', { radius: 0.075, height: 0.34, tessellation: 10 }, scene), knee, M.skin); shin.position.y = -0.14;
      const foot = add(MeshBuilder.CreateSphere('foot', { diameterX: 0.15, diameterY: 0.09, diameterZ: 0.26, segments: 8 }, scene), knee, M.skin); foot.position.set(0, -0.3, 0.05);
      return { hip, knee, sx };
    });
    // torso
    this.chest = P('chest', this.hips, 0, 0.05, 0);
    const torso = add(MeshBuilder.CreateCapsule('torso', { radius: 0.21, height: 0.5, tessellation: 12 }, scene), this.chest, M.shirt); torso.position.y = 0.2; torso.scaling.set(1.12, 1, 0.92);
    const strap = add(MeshBuilder.CreateTorus('strap', { diameter: 0.5, thickness: 0.04, tessellation: 16 }, scene), this.chest, M.bag); strap.position.set(0, 0.2, 0); strap.rotation.set(Math.PI / 2, 0, 0.75); strap.scaling.set(1, 1, 1.15);
    const bag = add(MeshBuilder.CreateBox('satchel', { width: 0.14, height: 0.22, depth: 0.24 }, scene), this.chest, M.bag); bag.position.set(0.25, -0.03, -0.04);
    // head
    this.neck = P('neck', this.chest, 0, 0.47, 0);
    this.head = P('head', this.neck, 0, 0.2, 0);
    add(MeshBuilder.CreateSphere('headBall', { diameter: 0.6, segments: 16 }, scene), this.head, M.skin).scaling.set(1, 0.96, 0.95);
    const hair = add(MeshBuilder.CreateSphere('hair', { diameter: 0.625, segments: 14, slice: 0.5 }, scene), this.head, M.hair); hair.position.set(0, 0.0, -0.02); hair.rotation.x = -0.95;
    const band = add(MeshBuilder.CreateSphere('bandana', { diameter: 0.645, segments: 14, slice: 0.42 }, scene), this.head, M.band); band.position.y = 0.05; band.rotation.x = -0.14;
    const knot = add(MeshBuilder.CreateSphere('knot', { diameter: 0.12, segments: 6 }, scene), this.head, M.band); knot.position.set(0, 0.08, -0.31);
    this.tails = [-1, 1].map((sx) => { const t = add(MeshBuilder.CreateBox('tail', { width: 0.08, height: 0.26, depth: 0.03 }, scene), this.head, M.band); t.setPivotPoint(new Vector3(0, 0.13, 0)); t.position.set(sx * 0.05, -0.04, -0.33); return t; });
    this.eyes = [-1, 1].map((sx) => {
      const e = add(MeshBuilder.CreateSphere('eye', { diameterX: 0.13, diameterY: 0.16, diameterZ: 0.06, segments: 10 }, scene), this.head, M.white); e.position.set(sx * 0.11, 0.02, 0.27);
      const p = add(MeshBuilder.CreateSphere('pupil', { diameter: 0.075, segments: 8 }, scene), this.head, M.pupil); p.position.set(sx * 0.11, 0.01, 0.3);
      return { e, p };
    });
    const sp = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.15 + 0.7 * i / 8); sp.push(new Vector3(Math.cos(a) * 0.08, -0.06 + Math.sin(a) * 0.05, 0.285 - Math.abs(Math.cos(a)) * 0.03)); }
    add(MeshBuilder.CreateTube('smile', { path: sp, radius: 0.016, tessellation: 6, cap: Mesh.CAP_ALL }, scene), this.head, M.mouth);
    for (const sx of [-1, 1]) { const br = add(MeshBuilder.CreateBox('brow', { width: 0.1, height: 0.025, depth: 0.03 }, scene), this.head, M.hair); br.position.set(sx * 0.11, 0.12, 0.275); br.rotation.z = sx * -0.15; }
    for (const sx of [-1, 1]) { const ear = add(MeshBuilder.CreateSphere('ear', { diameter: 0.12, segments: 6 }, scene), this.head, M.skin); ear.position.set(sx * 0.29, -0.02, 0); ear.scaling.x = 0.5; }
    // arms
    this.arms = [-1, 1].map((sx) => {
      const sh = P('shoulder', this.chest, sx * 0.27, 0.36, 0);
      const sleeve = add(MeshBuilder.CreateCapsule('sleeve', { radius: 0.085, height: 0.24, tessellation: 10 }, scene), sh, M.shirt); sleeve.position.y = -0.09;
      const elbow = P('elbow', sh, 0, -0.22, 0);
      const fore = add(MeshBuilder.CreateCapsule('fore', { radius: 0.065, height: 0.26, tessellation: 10 }, scene), elbow, M.skin); fore.position.y = -0.1;
      const hand = add(MeshBuilder.CreateSphere('hand', { diameter: 0.13, segments: 8 }, scene), elbow, M.skin); hand.position.y = -0.24;
      return { sh, elbow, sx };
    });
    this._pip(shadow);
    // soft blob shadow (all tiers)
    const blob = MeshBuilder.CreateDisc('blob', { radius: 0.5, tessellation: 20 }, scene);
    const bm = new StandardMaterial('blobMat', scene); bm.diffuseColor = Color3.Black(); bm.alpha = 0.28; bm.specularColor = Color3.Black(); bm.disableLighting = true;
    blob.material = bm; blob.rotation.x = Math.PI / 2; blob.isPickable = false; this.blob = blob;
    this.gait = new Gait({ legLen: 0.6 }); this.phase = 0; this.t = 0; this.squash = 0; this.pose = {}; this.hurtT = 0; this.celebrate = 0; this.swept = 0; this.reach = 0;
    this.pipFly = 0;
  }

  _pip(shadow) {
    const s = this.s, M = this.M;
    const add = (m, parent, material) => { m.parent = parent; m.material = material; m.isPickable = false; if (shadow) shadow.addShadowCaster(m); return m; };
    this.pip = new TransformNode('pip', s);
    this.pipPerch = new TransformNode('pipPerch', s); this.pipPerch.parent = this.chest; this.pipPerch.position.set(-0.28, 0.52, -0.02);
    this.pip.parent = this.pipPerch;
    const b = add(MeshBuilder.CreateSphere('pipBody', { diameterX: 0.2, diameterY: 0.3, diameterZ: 0.22, segments: 10 }, s), this.pip, M.pipG); b.position.y = 0.12; b.rotation.x = 0.25;
    const h = add(MeshBuilder.CreateSphere('pipHead', { diameter: 0.17, segments: 10 }, s), this.pip, M.pipG); h.position.set(0, 0.3, 0.05);
    const beak = add(MeshBuilder.CreateCylinder('pipBeak', { diameterTop: 0, diameterBottom: 0.08, height: 0.11, tessellation: 6 }, s), this.pip, M.pipB); beak.rotation.x = Math.PI / 2 + 0.5; beak.position.set(0, 0.28, 0.15);
    for (const sx of [-1, 1]) { const e = add(MeshBuilder.CreateSphere('pipEye', { diameter: 0.045, segments: 6 }, s), this.pip, M.pupil); e.position.set(sx * 0.06, 0.33, 0.1); }
    this.pipWings = [-1, 1].map((sx) => {
      const piv = new TransformNode('pipWingP', s); piv.parent = this.pip; piv.position.set(sx * 0.09, 0.18, 0);
      const w = add(MeshBuilder.CreateSphere('pipWing', { diameterX: 0.05, diameterY: 0.24, diameterZ: 0.15, segments: 8 }, s), piv, M.pipW); w.position.set(sx * 0.02, -0.06, -0.02); w.rotation.x = 0.35;
      return piv;
    });
    const tail = add(MeshBuilder.CreateBox('pipTail', { width: 0.08, height: 0.26, depth: 0.03 }, s), this.pip, M.pipT); tail.position.set(0, -0.06, -0.12); tail.rotation.x = 0.6;
  }

  setVisible(v) { this.root.setEnabled(v); this.blob.setEnabled(v); }
  flyPip(sec = 2.4) { this.pipFly = sec; }

  // st: { pos, facing, speed, grounded, vy, wading, carrying, digging, landed }
  update(dt, st, groundY) {
    this.t += dt;
    const t = this.t;
    this.root.position.set(st.pos.x, st.pos.y, st.pos.z);
    let face = st.facing;
    if (this.swept > 0) { this.swept -= dt; face += t * 12; }
    this.root.rotation.y = face;
    this.blob.position.set(st.pos.x, groundY + 0.04, st.pos.z);
    const air = Math.max(0, st.pos.y - groundY);
    this.blob.scaling.setAll(Math.max(0.35, 1 - air * 0.18));

    const sp = st.speed;
    // procedural gait (src/world/gait.js): walk below ~1.8 m/s, run above (with hysteresis), cadence and
    // step length from the real ground speed so the planted foot stays put; arms opposite to legs;
    // lean with speed/acceleration, bank into turns; wading = shorter, higher-kneed steps
    const G = this.gait.update(dt, st.grounded ? sp : 0, { grounded: st.grounded, yaw: st.facing, slope: st.slope || 0, wade: st.wade || 0, carry: st.carrying ? 1 : 0 });
    const run = G.run;
    this.phase = G.phase * Math.PI * 2; // footstep timing for the game
    const L = this.legs, A = this.arms;
    let hipY = 0.62, lean = 0;
    if (st.grounded) {
      L[0].hip.rotation.x = -G.hipL; L[1].hip.rotation.x = -G.hipR;
      L[0].knee.rotation.x = G.kneeL; L[1].knee.rotation.x = G.kneeR;
      L[0].hip.rotation.z = -G.abdL; L[1].hip.rotation.z = G.abdR;
      A[0].sh.rotation.x = -G.armL; A[1].sh.rotation.x = -G.armR;
      A[0].elbow.rotation.x = -G.elbL; A[1].elbow.rotation.x = -G.elbR;
      hipY = 0.62 + G.bob + Math.sin(t * 2.2) * 0.008 * (1 - G.amp);
      lean = G.lean;
      A[0].sh.rotation.z = 0.12 + G.run * 0.05; A[1].sh.rotation.z = -0.12 - G.run * 0.05;
    } else {
      // jump: tuck going up, reach down falling
      const up = st.vy > 0;
      L[0].hip.rotation.x = up ? -0.9 : -0.3; L[1].hip.rotation.x = up ? 0.3 : 0.15;
      L[0].knee.rotation.x = up ? 1.3 : 0.5; L[1].knee.rotation.x = up ? 0.4 : 0.3;
      L[0].hip.rotation.z = -0.06; L[1].hip.rotation.z = 0.06;
      A[0].sh.rotation.x = -2.4; A[1].sh.rotation.x = up ? -1.0 : -2.2;
      A[0].sh.rotation.z = 0.6; A[1].sh.rotation.z = -0.6;
      A[0].elbow.rotation.x = -0.3; A[1].elbow.rotation.x = -0.3;
      lean = 0.1;
    }
    if (st.carrying) { for (const a of A) { a.sh.rotation.x = -2.9; a.sh.rotation.z = a.sx * -0.25 * -1; a.elbow.rotation.x = -0.35; } }
    if (this.reach > 0) { this.reach -= dt; const k = Math.sin(Math.min(1, this.reach / 0.4) * Math.PI); A[1].sh.rotation.x = -1.4 * k - 0.1; A[1].elbow.rotation.x = -0.2; lean += 0.25 * k; }
    if (st.digging) {
      const d = Math.sin(t * 14);
      lean = 0.75; hipY = 0.5;
      A[0].sh.rotation.x = -0.9 + d * 0.6; A[1].sh.rotation.x = -0.9 - d * 0.6;
      L[0].hip.rotation.x = -0.6; L[1].hip.rotation.x = -0.6; L[0].knee.rotation.x = 1.0; L[1].knee.rotation.x = 1.0;
    }
    if (this.celebrate > 0) {
      this.celebrate -= dt;
      A[0].sh.rotation.x = -3.0; A[0].sh.rotation.z = 0.3; A[1].sh.rotation.x = -2.6 + Math.sin(t * 12) * 0.3; A[1].sh.rotation.z = -0.4;
      hipY += Math.abs(Math.sin(t * 7)) * 0.25;
    }
    // landing squash, hurt flinch
    if (st.landed > 0) { this.squash = Math.max(this.squash, st.landed); }
    this.squash = Math.max(0, this.squash - dt * 4);
    const sq = this.squash;
    this.body.scaling.set(1 + sq * 0.16, 1 - sq * 0.22, 1 + sq * 0.16);
    if (this.hurtT > 0) { this.hurtT -= dt; lean -= 0.5 * Math.sin(this.hurtT * 10) * this.hurtT; }
    this.hips.position.y = hipY;
    this.hips.rotation.x = lean * 0.35;
    this.chest.rotation.x = lean * 0.65;
    this.body.rotation.z = -G.roll; this.hips.rotation.y = G.twist; this.chest.rotation.y = -G.twist * 1.6;
    this.head.rotation.x = -lean * 0.4 + (st.grounded && sp < 0.3 ? Math.sin(t * 0.7) * 0.05 : 0);
    this.head.rotation.y = st.grounded && sp < 0.3 ? Math.sin(t * 0.45) * 0.35 : 0;
    // bandana tails flutter with speed
    this.tails.forEach((tl, i) => { tl.rotation.x = 0.4 + run * 0.9 + Math.sin(t * 14 + i) * (0.1 + run * 0.25); tl.rotation.z = (i ? 1 : -1) * 0.25; });
    // blink
    const bl = (t % 3.7) < 0.12 ? 0.15 : 1;
    for (const e of this.eyes) { e.e.scaling.y = bl; e.p.scaling.y = bl; }
    this._updatePip(dt, st);
  }

  _updatePip(dt, st) {
    const t = this.t;
    if (this.pipFly > 0) {
      this.pipFly -= dt;
      if (this.pip.parent) { this.pip.setParent(null); }
      const a = t * 3.2;
      const c = this.root.position;
      const target = new Vector3(c.x + Math.cos(a) * 1.8, c.y + 2.3 + Math.sin(a * 2) * 0.3, c.z + Math.sin(a) * 1.8);
      this.pip.position = Vector3.Lerp(this.pip.position, target, Math.min(1, dt * 6));
      this.pip.rotation.y = -a; this.pip.rotation.z = 0.4;
      const f = Math.sin(t * 28) * 1.0;
      this.pipWings[0].rotation.z = f; this.pipWings[1].rotation.z = -f;
      if (this.pipFly <= 0) { this.pip.parent = this.pipPerch; this.pip.position.set(0, 0, 0); this.pip.rotation.set(0, 0, 0); }
      return;
    }
    const flap = !st.grounded ? Math.sin(t * 30) * 0.9 : Math.max(0, Math.sin(t * 1.3) - 0.94) * 8;
    this.pipWings[0].rotation.z = flap * 0.6 + 0.1; this.pipWings[1].rotation.z = -flap * 0.6 - 0.1;
    this.pip.rotation.x = Math.sin(t * 1.7) * 0.08;
    this.pip.rotation.y = Math.sin(t * 0.6) * 0.5;
  }
}
export { lerp, Mesh };
