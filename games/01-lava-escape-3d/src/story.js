// Story mode: "The Volcano Trip". Three friends (Zain, Noor, Bilal) go camping on Mount Ember;
// the volcano wakes up and throws them apart. Zain climbs through 3 chapters, finds Noor (end of
// chapter 1) and Bilal (end of chapter 2), and all three escape in an old hot-air balloon (level 30).
// Cutscenes are played in the live 3D scene: a list of beats (camera move + subtitle + actions).
import { TransformNode, MeshBuilder, StandardMaterial, PBRMaterial, Color3, Color4, Vector3, DynamicTexture, ParticleSystem, Mesh } from '@babylonjs/core';
import { HeroRig, CAST } from './rig.js';
import { Geo, lathe, chamferBox, beam } from './meshes.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => u * u * (3 - 2 * u);

// After a level is won the first time, this story scene plays before the result card.
export const STORY_AFTER = { 10: 'noor', 20: 'bilal', 30: 'ending' };
// Before the first level of a chapter: its title card.
export const CHAPTER_CARD_AT = { 1: 1, 11: 2, 21: 3 };

export const SCRIPTS = {
  opening: [
    { d: 4.6, who: 'narrator', text: 'Three friends camped on the black shore below Mount Ember. The volcano had slept for three hundred years.', shot: 'camp' },
    { d: 3.4, who: 'noor', text: 'One photo with the volcano behind us. Smile!', shot: 'noor', act: 'noorSelfie' },
    { d: 3.2, who: 'bilal', text: 'Did you feel that? The ground is shaking.', shot: 'wide', act: 'rumble' },
    { d: 3.8, who: 'narrator', text: 'Mount Ember woke up, and the sea of lava began to rise.', shot: 'volcano', act: 'erupt' },
    { d: 3.6, who: 'narrator', text: 'The shore broke apart. The friends were thrown across the basalt stacks.', shot: 'scatter', act: 'scatter' },
    { d: 3.2, who: 'zain', text: 'Noor! Bilal! Can you hear me?', shot: 'zainSad', act: 'zainCall' },
    { d: 4.6, who: 'zain', text: 'I will find you both. We are getting out of here together.', ur: 'ہم سب مل کر یہاں سے نکلیں گے!', shot: 'pathReveal', act: 'zainBrave' },
  ],
  noor: [
    { d: 3.4, who: 'noor', text: 'Zain! I lit the beacon fire so someone would see it. You came!', shot: 'meet', act: 'friendHop' },
    { d: 3.4, who: 'zain', text: 'Are you hurt? We still have to find Bilal.', shot: 'meet2' },
    { d: 4.0, who: 'noor', text: 'He fell into the Ash Canyons. And up on the summit, by the old temple, there is a balloon.', shot: 'peak' },
    { d: 3.2, who: 'narrator', text: 'Noor joins the climb. Next: the canyons, where the lava pours down the walls.', shot: 'meetWide', act: 'friendDance' },
  ],
  bilal: [
    { d: 3.4, who: 'bilal', text: 'Took you long enough. This gate has been my home for a day.', shot: 'meet', act: 'friendHop' },
    { d: 3.0, who: 'noor', text: 'Bilal! All three of us again.', shot: 'meet2', act: 'noorJoin' },
    { d: 3.6, who: 'zain', text: 'The balloon is at the temple on Inferno Peak. That is our way home.', shot: 'peak' },
    { d: 3.4, who: 'bilal', text: 'Then we climb. Stay close.', ur: 'چلو، چلتے ہیں!', shot: 'meetWide', act: 'friendDance' },
  ],
  ending: [
    { d: 3.6, who: 'narrator', text: 'At the temple gate on the summit, the old balloon was still tied down.', shot: 'balloon', act: 'friendDance' },
    { d: 3.0, who: 'bilal', text: 'Everyone in. Cut the ropes!', shot: 'balloonClose', act: 'board' },
    { d: 5.2, who: 'narrator', text: 'The balloon rose through the ash, over the lava, away from Mount Ember.', shot: 'liftoff', act: 'liftoff' },
    { d: 4.2, who: 'noor', text: 'Next trip, we go to the beach. A normal beach.', shot: 'sky', act: 'liftoff' },
    { d: 3.6, who: 'end', text: 'The end. Thank you for playing.', shot: 'sky', act: 'liftoff' },
  ],
};

export const WHO = {
  narrator: { name: '', color: '#3A3330' },
  zain: { name: 'Zain', color: CAST.zain.color, acc: CAST.zain.accent },
  noor: { name: 'Noor', color: CAST.noor.color, acc: CAST.noor.accent },
  bilal: { name: 'Bilal', color: CAST.bilal.color, acc: CAST.bilal.accent },
  end: { name: '', color: '#3A3330' },
};

class Buddy {
  constructor(rig) {
    this.rig = rig;
    this.pos = v3(0, 0, 0); this.vel = v3(0, 0, 0); this.facing = 0; this.grounded = true; this.airTime = 0;
    this.visible = false; this.path = null;
    rig.setEnabled(false);
  }

  show(on) { this.visible = on; this.rig.setEnabled(on); if (!on) this.path = null; }

  place(x, y, z, facing = 0) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.facing = facing; this.grounded = true; this.path = null; this.show(true); }

  faceTo(x, z) { this.facing = Math.atan2(x - this.pos.x, z - this.pos.z); }

  // ballistic hop/flight from the current spot to (x, y, z) over `dur` seconds with apex `h`
  fly(x, y, z, dur, h) { this.path = { a: this.pos.clone(), b: v3(x, y, z), dur, h, t: 0 }; this.grounded = false; }

  tick(dt) {
    if (!this.visible) return;
    if (this.path) {
      const P = this.path; P.t += dt;
      const u = Math.min(1, P.t / P.dur);
      const prevY = this.pos.y;
      this.pos.x = lerp(P.a.x, P.b.x, u); this.pos.z = lerp(P.a.z, P.b.z, u);
      this.pos.y = lerp(P.a.y, P.b.y, u) + Math.sin(Math.PI * u) * P.h;
      this.vel.y = (this.pos.y - prevY) / Math.max(dt, 1e-3);
      this.airTime += dt;
      if (u >= 1) { this.path = null; this.grounded = true; this.vel.y = 0; this.airTime = 0; this.rig.land(6); }
    }
    this.rig.update(dt, { x: this.pos.x, y: this.pos.y, z: this.pos.z, vx: 0, vy: this.grounded ? 0 : this.vel.y, vz: 0, facing: this.facing, grounded: this.grounded, airTime: this.grounded ? 0 : Math.max(0.2, this.airTime), dead: false });
  }
}

export class Story {
  constructor(game) {
    this.g = game;
    this.active = null;
    this.props = null;
  }

  async init() {
    const sc = this.g.scene;
    this.noor = new Buddy(await HeroRig.create(sc, { id: 'noor', who: 'noor' }));
    this.bilal = new Buddy(await HeroRig.create(sc, { id: 'bilal', who: 'bilal' }));
    this._makeProps();
  }

  addCasters(sg) {
    for (const b of [this.noor, this.bilal]) for (const m of b.rig.meshes.concat(b.rig.gear)) sg.addShadowCaster(m, false);
    for (const m of this.casters || []) sg.addShadowCaster(m, false);
  }

  _mat(name, hex, em) { const m = new StandardMaterial(name, this.g.scene); m.diffuseColor = Color3.FromHexString(hex); m.specularColor = new Color3(0.15, 0.15, 0.15); if (em) m.emissiveColor = Color3.FromHexString(em); return m; }

  _pbr(name, hex, rough = 0.9, metal = 0) { const m = new PBRMaterial(name, this.g.scene); m.albedoColor = Color3.FromHexString(hex); m.roughness = rough; m.metallic = metal; m.environmentIntensity = 0.5; return m; }

  _makeProps() {
    const s = this.g.scene;
    this.casters = [];
    // campsite: an A-frame canvas tent, packs, a stone-ring campfire
    const camp = new TransformNode('camp', s);
    const canvas = this._pbr('tentCanvas', '#4E3E2E', 0.95);
    const tg = new Geo();
    const W = 1.9, Hh = 1.5, D = 2.4;
    const A = [-W / 2, 0, -D / 2], B = [W / 2, 0, -D / 2], C = [0, Hh, -D / 2], A2 = [-W / 2, 0, D / 2], B2 = [W / 2, 0, D / 2], C2 = [0, Hh, D / 2];
    tg.poly([A, C, C2, A2], [0.42, 0.42, 0.42]); tg.poly([B2, C2, C, B], [0.34, 0.34, 0.34]);
    tg.poly([A2, C2, B2], [0.28, 0.28, 0.28]); tg.poly([B, C, A], [0.36, 0.36, 0.36]);
    const tent = tg.toMesh('tent', s); tent.material = canvas; canvas.backFaceCulling = false; canvas.useVertexColors = true;
    tent.parent = camp; tent.position.set(-2.4, 0, 2.2); tent.rotation.y = 0.5;
    const flap = MeshBuilder.CreatePlane('tentDoor', { width: 0.7, height: 1.0 }, s); flap.material = this._pbr('tentDark', '#2A1D14');
    flap.parent = tent; flap.position.set(0, 0.5, -D / 2 - 0.01);
    const rg = new Geo();
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; chamferBox(rg, Math.cos(a) * 0.55, 0.16, 0.2 + Math.sin(a) * 0.55, 0.26, 0.16, 0.22, 0.04, { top: [0.4, 0.37, 0.34], edge: [0.5, 0.47, 0.43], side: [0.25, 0.23, 0.21], low: [0.15, 0.13, 0.12] }); }
    beam(rg, [-0.35, 0.08, 0.0], [0.35, 0.12, 0.4], 0.12, 0.12, [0.35, 0.22, 0.12]);
    beam(rg, [0.3, 0.08, -0.05], [-0.25, 0.12, 0.45], 0.12, 0.12, [0.3, 0.2, 0.11]);
    const ring = rg.toMesh('fireRing', s); ring.material = this._pbr('ringStone', '#ffffff'); ring.material.useVertexColors = true; ring.parent = camp;
    const fg = new Geo();
    lathe(fg, [[0, 0.75], [0.12, 0.45], [0.22, 0.2], [0.2, 0.05], [0, 0]], 8, [1, 1, 1]);
    const fire = fg.toMesh('fire', s); fire.position.set(0, 0.12, 0.2); fire.parent = camp; fire.scaling.setAll(0.75);
    const fm = new StandardMaterial('campFire', s); fm.disableLighting = true; fm.emissiveColor = Color3.FromHexString('#FF7A22'); fm.alpha = 0.55; fm.disableDepthWrite = true; fire.material = fm;
    const core = fg.toMesh('fireCore', s); core.parent = fire; core.scaling.set(0.5, 0.62, 0.5);
    const cm = new StandardMaterial('campFireCore', s); cm.disableLighting = true; cm.emissiveColor = Color3.FromHexString('#FFE2A0'); cm.alpha = 0.8; core.material = cm;
    // licking flames + sparks over the logs (only while the camp is shown)
    const cf = new ParticleSystem('campFlames', 60, s);
    cf.particleTexture = this.g.ptex.flame; cf.emitter = new Vector3(0, -999, 0);
    cf.minEmitBox = new Vector3(-0.18, 0, -0.18); cf.maxEmitBox = new Vector3(0.18, 0.05, 0.18);
    cf.color1 = new Color4(1, 0.78, 0.4, 0.9); cf.color2 = new Color4(1, 0.4, 0.08, 0.75); cf.colorDead = new Color4(0.5, 0.1, 0.02, 0);
    cf.minSize = 0.22; cf.maxSize = 0.5; cf.minLifeTime = 0.35; cf.maxLifeTime = 0.7;
    cf.direction1 = new Vector3(-0.15, 1, -0.15); cf.direction2 = new Vector3(0.15, 1.3, 0.15); cf.minEmitPower = 0.8; cf.maxEmitPower = 1.6;
    cf.gravity = new Vector3(0, 1.2, 0); cf.emitRate = 0; cf.blendMode = ParticleSystem.BLENDMODE_ADD;
    cf.addSizeGradient(0, 1); cf.addSizeGradient(1, 0.25);
    cf.start();
    this.campFlames = cf;
    const packs = this._pbr('campPack', '#6C6358');
    for (const [x, z, r] of [[1.6, 1.4, 0.3], [1.95, 1.0, -0.4]]) { const b = MeshBuilder.CreateBox('campBag', { width: 0.45, height: 0.6, depth: 0.28 }, s); b.material = packs; b.parent = camp; b.position.set(x, 0.3, z); b.rotation.y = r; this.casters.push(b); }
    for (const m of camp.getChildMeshes()) m.isPickable = false;
    this.casters.push(tent, ring);
    camp.setEnabled(false);
    this.camp = camp; this.fire = fire;
    // hot-air balloon (ending): stitched canvas envelope in ash, rust and ochre gores; wicker basket
    const bal = new TransformNode('balloon', s);
    const tex = new DynamicTexture('balTex', { width: 512, height: 256 }, s, true);
    const c = tex.getContext();
    const cols = ['#B9B0A8', '#8E3B22', '#C89B4A', '#B9B0A8', '#5E4A3A', '#C89B4A'];
    for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(i * 512 / 12, 0, 512 / 12 + 1, 256); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(i * 512 / 12, 0, 2, 256); }
    for (let y = 0; y < 256; y += 32) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, y, 512, 2); }
    tex.update();
    const env = MeshBuilder.CreateSphere('envelope', { diameter: 4.8, segments: 20 }, s);
    env.scaling.set(1, 1.15, 1); env.position.y = 5.6; env.parent = bal;
    const em = new PBRMaterial('envMat', s); em.albedoTexture = tex; em.roughness = 0.95; em.metallic = 0; em.environmentIntensity = 0.4;
    env.material = em;
    const neck = MeshBuilder.CreateCylinder('neck', { height: 1.1, diameterTop: 2.3, diameterBottom: 1.0, tessellation: 16 }, s);
    neck.position.y = 2.95; neck.parent = bal; neck.material = em;
    const wicker = this._pbr('wicker', '#8A5E34', 0.95);
    const basket = MeshBuilder.CreateBox('basket', { width: 2.2, height: 0.95, depth: 2.2 }, s);
    basket.position.y = 0.48; basket.parent = bal; basket.material = wicker;
    const rim = MeshBuilder.CreateTorus('rim', { diameter: 3.05, thickness: 0.14, tessellation: 4 }, s);
    rim.rotation.y = Math.PI / 4; rim.position.y = 0.95; rim.parent = bal; rim.material = this._pbr('leatherRim', '#4A2E1A', 0.7);
    const ropeM = this._pbr('ropeMat', '#B9A88A');
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const r = MeshBuilder.CreateCylinder('rope', { height: 2.3, diameter: 0.04, tessellation: 4 }, s);
      r.position.set(x * 0.85, 2.05, z * 0.85); r.rotation.set(-z * 0.12, 0, x * 0.12); r.parent = bal; r.material = ropeM;
    }
    const burner = MeshBuilder.CreateCylinder('burner', { height: 0.4, diameterTop: 0.3, diameterBottom: 0.5, tessellation: 10 }, s);
    burner.position.y = 2.25; burner.parent = bal; burner.material = this._pbr('burnerMetal', '#6A5A48', 0.4, 0.8);
    const bf = fire.clone('burnerFlame'); bf.parent = bal; bf.position.set(0, 2.45, 0); bf.scaling.setAll(0.8);
    for (const m of bal.getChildMeshes()) { m.isPickable = false; if (m !== bf) this.casters.push(m); }
    bal.setEnabled(false);
    this.balloon = bal;
    // eruption: lava fountain + ash column (big, short-lived)
    const T = this.g.ptex;
    const ps = new ParticleSystem('eruptFire', 500, s);
    ps.particleTexture = T.dot; ps.emitter = v3(0, -999, 0);
    ps.minEmitBox = v3(-5, 0, -5); ps.maxEmitBox = v3(5, 0, 5);
    ps.color1 = new Color4(1, 0.85, 0.3, 1); ps.color2 = new Color4(1, 0.4, 0.08, 1); ps.colorDead = new Color4(0.5, 0.05, 0, 0);
    ps.minSize = 5; ps.maxSize = 12; ps.minLifeTime = 1.8; ps.maxLifeTime = 3.4;
    ps.direction1 = v3(-0.5, 1, -0.5); ps.direction2 = v3(0.5, 1, 0.5); ps.minEmitPower = 35; ps.maxEmitPower = 62;
    ps.gravity = v3(0, -30, 0); ps.emitRate = 0; ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.start();
    const ash = new ParticleSystem('eruptAsh', 160, s);
    ash.particleTexture = T.smoke; ash.emitter = v3(0, -999, 0);
    ash.minEmitBox = v3(-4, 0, -4); ash.maxEmitBox = v3(4, 0, 4);
    ash.color1 = new Color4(0.32, 0.2, 0.3, 0.85); ash.color2 = new Color4(0.18, 0.1, 0.16, 0.75); ash.colorDead = new Color4(0.25, 0.15, 0.2, 0);
    ash.minSize = 22; ash.maxSize = 40; ash.minLifeTime = 4; ash.maxLifeTime = 7;
    ash.direction1 = v3(-0.3, 1, -0.3); ash.direction2 = v3(0.5, 1.4, 0.3); ash.minEmitPower = 16; ash.maxEmitPower = 28;
    ash.gravity = v3(1, 1, 0); ash.emitRate = 0; ash.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ash.addSizeGradient(0, 0.6); ash.addSizeGradient(1, 2.2);
    ash.start();
    this.erupt = { fire: ps, ash, t: 0 };
  }

  hideAll() {
    this.noor.show(false); this.bilal.show(false);
    this.camp.setEnabled(false); this.balloon.setEnabled(false);
    this.inBasket = false;
  }

  finishTop() {
    const P = this.g.level.platforms, f = P[P.length - 1];
    return { x: f.x, y: f.y + f.h / 2, z: f.z, w: f.w };
  }

  // who stands where while a level is played / on the menu
  setupLevel(n) {
    this.hideAll();
    const F = this.finishTop();
    // friends wait near the front of the finish island, clear of the trophy
    if (n === 10) { this.noor.place(F.x - 2.6, F.y, F.z - 1.4, Math.PI); }
    if (n === 20) { this.bilal.place(F.x + 2.6, F.y, F.z - 1.4, Math.PI); }
    if (n === 30) { this._balloonAt(F.x + 3.0, F.y, F.z - 0.6); this._board(); }
    this.waveT = 2;
  }

  setupMenu(save) {
    this.hideAll();
    const p = this.g.player.pos;
    const f = -Math.PI * 0.8; // menu camera yaw: camera sits at p + C * 4.9, screen-right is R
    const C = { x: Math.sin(f), z: Math.cos(f) }, R = { x: -Math.cos(f), z: Math.sin(f) };
    const at = (r, c) => [p.x + R.x * r + C.x * c, p.y, p.z + R.z * r + C.z * c];
    // rescued friends hang out behind Zain, to his left (Zain stays the biggest figure)
    if (save.bestTime(10) !== undefined) { const [x, y, z] = at(-1.7, -1.3); this.noor.place(x, y, z, f + 0.35); }
    if (save.bestTime(20) !== undefined) { const [x, y, z] = at(-3.3, -2.6); this.bilal.place(x, y, z, f + 0.5); }
    this.menuMode = true;
  }

  _balloonAt(x, y, z) { this.balloon.position.set(x, y, z); this.balloon.setEnabled(true); this.balloonBase = y; }

  _board() {
    const b = this.balloon.position;
    this.inBasket = true;
    this.noor.place(b.x - 0.45, b.y + 0.3, b.z + 0.2, Math.PI);
    this.bilal.place(b.x + 0.5, b.y + 0.3, b.z - 0.1, Math.PI);
  }

  // per-frame: friends' animation, idle waves, basket riders
  tick(dt) {
    if (this.inBasket && this.balloon.isEnabled()) {
      const b = this.balloon.position;
      this.noor.pos.set(b.x - 0.45, b.y + 0.3, b.z + 0.2);
      this.bilal.pos.set(b.x + 0.5, b.y + 0.3, b.z - 0.1);
      if (this.zainInBasket) { const P = this.g.player; P.pos.x = b.x; P.pos.y = b.y + 0.3; P.pos.z = b.z - 0.55; P.prev = { ...P.pos }; }
    }
    if (!this.active && (this.noor.visible || this.bilal.visible)) {
      this.waveT = (this.waveT ?? 3) - dt;
      if (this.waveT <= 0) {
        this.waveT = 4 + Math.random() * 3;
        const b = Math.random() < 0.5 ? this.noor : this.bilal;
        if (b.visible && !b.path && !b.rig.oneShot) b.rig.play('Call', {});
      }
      // friends on a goal island look at Zain
      const p = this.g.player.pos;
      for (const b of [this.noor, this.bilal]) if (b.visible && !this.menuMode && !this.inBasket) b.faceTo(p.x, p.z);
    }
    this.noor.tick(dt); this.bilal.tick(dt);
    if (this.campFlames) { const on = this.camp.isEnabled(); this.campFlames.emitRate = on ? 45 : 0; if (on) { const fp = this.fire.getAbsolutePosition(); this.campFlames.emitter = new Vector3(fp.x, fp.y + 0.05, fp.z); } }
    if (this.fire && this.camp.isEnabled()) { const k = 1 + Math.sin(performance.now() / 70) * 0.12; this.fire.scaling.set(k, 1 + Math.sin(performance.now() / 55) * 0.2, k); }
  }

  // ---------- cutscene player ----------
  play(key, onDone) {
    const g = this.g;
    this.menuMode = false;
    this.active = { key, beats: SCRIPTS[key], i: -1, t: 0, onDone, cam: { pos: g.camera.position.clone(), look: g.camTarget.clone() } };
    g.ui.storyStart(() => this.skip(), () => this.next());
    this.next();
  }

  skip() {
    if (!this.active) return;
    const a = this.active; this.active = null;
    this.g.ui.storyEnd();
    this._cleanup(a.key);
    a.onDone && a.onDone();
  }

  next() {
    const a = this.active; if (!a) return;
    a.i++; a.t = 0;
    if (a.i >= a.beats.length) { this.skip(); return; }
    const b = a.beats[a.i];
    a.from = { pos: this.g.camera.position.clone(), look: a.cam.look.clone() };
    a.shot = this._shot(a.key, b.shot);
    this.g.ui.storyLine(WHO[b.who], b.text, b.ur, a.i, a.beats.length);
    if (b.act) this._act(b.act);
  }

  frame(dt, real) {
    const a = this.active; if (!a) return;
    a.t += real;
    const b = a.beats[a.i];
    const sh = a.shot;
    const u = ease(Math.min(1, a.t / (sh.cut ? 0.001 : Math.min(1.4, b.d * 0.5))));
    const drift = Math.min(1, a.t / b.d);
    const pos = Vector3.Lerp(sh.cut ? sh.pos : Vector3.Lerp(a.from.pos, sh.pos, u), sh.pos2 || sh.pos, sh.pos2 ? ease(drift) : 0);
    const look = sh.cut ? sh.look.clone() : Vector3.Lerp(a.from.look, sh.look, u);
    if (sh.follow) { const f = sh.follow(); pos.addInPlace(f); look.addInPlace(f); }
    a.cam.look.copyFrom(look);
    const g = this.g;
    g.camera.position.copyFrom(pos);
    if (g.trauma > 0) { g.trauma = Math.max(0, g.trauma - real * 0.9); const s = g.trauma * g.trauma * 0.5, t = performance.now() / 1000; g.camera.position.x += Math.sin(t * 47) * s; g.camera.position.y += Math.sin(t * 59 + 1) * s; }
    g.camera.setTarget(look);
    g.camPos.copyFrom(pos); g.camTarget.copyFrom(look);
    g.camera.fov = sh.fov || 0.85;
    if (this.rise) { this.rise.t += dt; this.balloon.position.y = this.balloonBase + this.rise.t * this.rise.t * 0.5 + this.rise.t * 0.6; }
    if (a.t >= b.d) this.next();
  }

  // camera shots (positions are built from the current level layout)
  _shot(key, name) {
    const g = this.g, P = g.player.pos;
    const F = this.finishTop();
    const vol = this._vol();
    const fr = this.friend || this.noor;
    const mid = () => v3((P.x + fr.pos.x) / 2, P.y, (P.z + fr.pos.z) / 2);
    // horizontal unit vector at right angles to the Zain -> friend line, on the side away from the path
    const perp = () => { const dx = fr.pos.x - P.x, dz = fr.pos.z - P.z, l = Math.hypot(dx, dz) || 1; let q = v3(dz / l, 0, -dx / l); if (q.z > 0.3) q = q.scale(-1); return q; };
    switch (name) {
      case 'camp': return { pos: v3(4.4, 2.4, -5.2), pos2: v3(3.2, 1.9, -4.1), look: v3(0, 0.6, 0.4), cut: true, fov: 0.8 };
      case 'noor': { const n = this.noor.pos; return { pos: v3(n.x - 0.8, 1.6, n.z - 3.0), look: v3(n.x - 0.6, 0.75, n.z), fov: 0.72 }; }
      case 'wide': return { pos: v3(0.5, 2.2, -5.4), look: v3(0, 0.7, 0.4) };
      case 'volcano': return { pos: v3(0, 2.2, -5), look: v3(vol.x, vol.y + 6, vol.z), fov: 0.75 };
      case 'scatter': return { pos: v3(0, 3.2, -6.5), pos2: v3(0, 4.2, -8.5), look: v3(0, 2.6, 6), fov: 0.95 };
      case 'zainSad': return { pos: v3(P.x + 1.2, P.y + 1.7, P.z - 2.9), look: v3(P.x, P.y + 0.75, P.z), cut: true, fov: 0.72 };
      case 'pathReveal': return { pos: v3(P.x + 1.2, P.y + 1.7, P.z - 2.9), pos2: v3(P.x - 2, P.y + 6, P.z - 9), look: v3(P.x, P.y + 1.4, P.z + 8) };
      case 'meet': { const m = mid(), q = perp(); return { pos: v3(m.x + q.x * 4.4, m.y + 1.9, m.z + q.z * 4.4), look: v3(m.x, m.y + 0.8, m.z), cut: true, fov: 0.8 }; }
      case 'meet2': { const dx = fr.pos.x - P.x, dz = fr.pos.z - P.z, l = Math.hypot(dx, dz) || 1, q = perp(); return { pos: v3(P.x - dx / l * 2.4 + q.x * 0.9, P.y + 2.1, P.z - dz / l * 2.4 + q.z * 0.9), look: v3(fr.pos.x, fr.pos.y + 0.7, fr.pos.z), cut: true, fov: 0.75 }; }
      case 'peak': { const m = mid(); return { pos: v3(m.x - 1, m.y + 2.2, m.z - 5), look: v3(m.x + vol.x * 0.2, m.y + 8, m.z + 40) }; }
      case 'meetWide': { const m = mid(); return { pos: v3(m.x + 5, m.y + 3.2, m.z - 6), pos2: v3(m.x + 3.5, m.y + 2.6, m.z - 4.5), look: v3(m.x, m.y + 1, m.z) }; }
      case 'balloon': { const b = this.balloon.position; return { pos: v3(b.x + 7, b.y + 3, b.z - 8), pos2: v3(b.x + 5, b.y + 2.4, b.z - 6.5), look: v3(b.x, b.y + 2.6, b.z), cut: true }; }
      case 'balloonClose': { const b = this.balloon.position; return { pos: v3(b.x + 3.2, b.y + 2.2, b.z - 3.6), look: v3(b.x, b.y + 1.2, b.z) }; }
      case 'liftoff': { const b = this.balloon; return { pos: v3(6, 2.5, -8), pos2: v3(9, 0, -14), look: v3(0, 2.5, 0), follow: () => b.position.clone(), fov: 0.9, cut: true }; }
      case 'sky': { const b = this.balloon; return { pos: v3(-8, -2, -12), pos2: v3(-11, -5, -18), look: v3(0, 3, 0), follow: () => b.position.clone(), fov: 0.95, cut: true }; }
      default: return { pos: g.camera.position.clone(), look: g.camTarget.clone() };
    }
  }

  // the volcano nearest to the start island (the one that erupts on camera)
  _vol() {
    const V = (this.g.world && this.g.world.volcanoes) || [];
    let best = null;
    for (const v of V) if (!best || Math.hypot(v.x, v.z) < Math.hypot(best.x, best.z)) best = v;
    return best || { x: 90, y: 33, z: 60, r: 36 };
  }

  _act(name) {
    const g = this.g, P = g.player, A = g.audio;
    switch (name) {
      case 'noorSelfie':
        // everyone turns to the camera for the photo
        P.facing = Math.PI + 0.25; this.noor.facing = Math.PI - 0.3; this.bilal.facing = Math.PI;
        this.noor.rig.play('Phone', { loop: true }); P.rig.play('Cheer', {}); this.bilal.rig.play('FoldArms', { loop: true }); break;
      case 'rumble': g.trauma = 0.45; A.quake(); for (const r of [P.rig, this.noor.rig, this.bilal.rig]) r.setFace('Surprised'); break;
      case 'erupt': {
        const vol = this._vol();
        g.trauma = 0.9; A.boom(); g.ui.flash('red');
        if (vol) { const at = v3(vol.x, vol.y + 1, vol.z); this.erupt.fire.emitter = at; this.erupt.ash.emitter = at; this.erupt.fire.emitRate = 260; this.erupt.ash.emitRate = 30; this.erupt.t = 4.5; }
        g.burst('splash', v3(0, g.world.lavaY + 0.5, 8), 60);
        this.lavaRise = { from: g.world.lavaY, to: g.world.lavaY + 3, t: 0 };
        break;
      }
      case 'scatter':
        g.trauma = 0.5; A.whoosh();
        this.noor.fly(16, 7, 34, 2.4, 6); this.bilal.fly(-15, 8, 30, 2.6, 7);
        for (const r of [P.rig, this.noor.rig, this.bilal.rig]) r.stopOne(true);
        P.rig.jumpStart(8); this.camp.setEnabled(false); g.burst('smoke', v3(0, 0.5, 0.4), 20);
        break;
      case 'zainCall': P.rig.play('Call', { loop: true }); break;
      case 'zainBrave': P.rig.play('Cheer', {}); break;
      case 'friendHop': { const f = this.friend; if (f) { f.rig.setFace(null); f.fly(f.pos.x, f.pos.y, f.pos.z, 0.6, 1.2); A.cheer(); } P.rig.play('Wave', {}); break; }
      case 'noorJoin': { this.noor.place(this.bilal.pos.x + 1.5, this.bilal.pos.y, this.bilal.pos.z - 0.6, 0); this.noor.faceTo(P.pos.x, P.pos.z); this.noor.rig.play('Wave', {}); break; }
      case 'friendDance': for (const b of [this.noor, this.bilal]) if (b.visible) b.rig.play('Cheer', { loop: true }); P.rig.play('Cheer', { loop: true }); A.cheer(); break;
      case 'board': {
        for (const b of [this.noor, this.bilal]) b.rig.stopOne();
        this.zainInBasket = true; P.rig.stopOne();
        P.facing = Math.PI; A.whoosh();
        break;
      }
      case 'liftoff':
        if (!this.rise) { this.rise = { t: 0 }; A.whoosh(); for (const r of [P.rig, this.noor.rig, this.bilal.rig]) r.play('Cheer', { loop: true }); }
        break;
      default: break;
    }
  }

  _cleanup(key) {
    const g = this.g;
    this.rise = null; this.lavaRise = null;
    g.trauma = 0;
    for (const r of [g.player.rig, this.noor.rig, this.bilal.rig]) { r.stopOne(); r.setFace(null); }
    if (key === 'opening') { this.hideAll(); }
    if (key === 'ending') { this.zainInBasket = false; }
  }

  // set the stage for a cutscene (called after the right level world is loaded)
  stage(key) {
    const g = this.g, P = g.player;
    if (key === 'opening') {
      this.hideAll();
      this.camp.position.set(0, 0, 0); this.camp.setEnabled(true);
      P.spawn({ x: -1.4, y: 0, z: -0.6 }); P.facing = Math.atan2(1.4, 0.8);
      this.noor.place(1.4, 0, -0.4, Math.atan2(-1.4, 0.6));
      this.bilal.place(0.1, 0, 1.6, Math.atan2(-0.1, -1.4));
    } else if (key === 'noor' || key === 'bilal') {
      this.friend = key === 'noor' ? this.noor : this.bilal;
      this.friend.faceTo(P.pos.x, P.pos.z);
      P.facing = Math.atan2(this.friend.pos.x - P.pos.x, this.friend.pos.z - P.pos.z);
    } else if (key === 'ending') {
      // Zain walks up next to the balloon
      const b = this.balloon.position;
      P.spawn({ x: b.x - 2.2, y: b.y, z: b.z - 1.6 }); P.facing = Math.atan2(2.2, 1.6);
    }
  }

  // lava rise during the eruption beat
  update(dt) {
    if (this.erupt && this.erupt.t > 0) {
      this.erupt.t -= dt;
      if (this.erupt.t <= 0) { this.erupt.fire.emitRate = 0; this.erupt.ash.emitRate = 0; }
    }
    if (this.lavaRise) {
      const L = this.lavaRise; L.t = Math.min(1, L.t + dt / 3);
      this.g.world.lavaY = lerp(L.from, L.to, ease(L.t));
    }
  }
}
