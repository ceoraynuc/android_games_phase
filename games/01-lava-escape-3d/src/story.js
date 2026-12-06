// Story mode: "The Volcano Trip". Three friends (Zain, Noor, Bilal) go camping on Mount Ember;
// the volcano wakes up and throws them apart. Zain climbs through 3 chapters, finds Noor (end of
// chapter 1) and Bilal (end of chapter 2), and all three escape in an old hot-air balloon (level 30).
// Cutscenes are played in the live 3D scene: a list of beats (camera move + subtitle + actions).
import { TransformNode, MeshBuilder, StandardMaterial, Color3, Color4, Vector3, DynamicTexture, ParticleSystem } from '@babylonjs/core';
import { RobotRig, CAST } from './rig.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => u * u * (3 - 2 * u);

// After a level is won the first time, this story scene plays before the result card.
export const STORY_AFTER = { 10: 'noor', 20: 'bilal', 30: 'ending' };
// Before the first level of a chapter: its title card.
export const CHAPTER_CARD_AT = { 1: 1, 11: 2, 21: 3 };

export const SCRIPTS = {
  opening: [
    { d: 4.4, who: 'narrator', text: 'Zain, Noor and Bilal went on a camping trip to Mount Ember — a sleepy old volcano.', shot: 'camp' },
    { d: 3.4, who: 'noor', text: 'What a view! Everybody smile — selfie time!', shot: 'noor', act: 'noorSelfie' },
    { d: 3.2, who: 'bilal', text: 'Wait… did the ground just shake?', shot: 'wide', act: 'rumble' },
    { d: 3.8, who: 'narrator', text: 'BOOM! Mount Ember woke up — and the lava started to rise!', shot: 'volcano', act: 'erupt' },
    { d: 3.6, who: 'narrator', text: 'The ground cracked apart, and the friends were thrown across the islands!', shot: 'scatter', act: 'scatter' },
    { d: 3.2, who: 'zain', text: 'Noor! Bilal! Where are you?!', shot: 'zainSad' },
    { d: 4.6, who: 'zain', text: 'We\'re trapped… but I will find you. We will get out of here — together!', ur: 'ہم سب مل کر یہاں سے نکلیں گے!', shot: 'pathReveal', act: 'zainBrave' },
  ],
  noor: [
    { d: 3.4, who: 'noor', text: 'Zain! You found me! I was so scared up here.', shot: 'meet', act: 'friendHop' },
    { d: 3.4, who: 'zain', text: 'Are you okay? We still have to find Bilal.', shot: 'meet2' },
    { d: 4.0, who: 'noor', text: 'I saw him land in the Ash Canyons. And look — an old hot-air balloon, up on the peak!', shot: 'peak' },
    { d: 3.2, who: 'narrator', text: 'Noor joins Zain. Next stop: the smoky Ash Canyons.', shot: 'meetWide', act: 'friendDance' },
  ],
  bilal: [
    { d: 3.4, who: 'bilal', text: 'There you are! I\'ve been waiting on this ledge for ages!', shot: 'meet', act: 'friendHop' },
    { d: 3.0, who: 'noor', text: 'Bilal! We\'re all together again!', shot: 'meet2', act: 'noorJoin' },
    { d: 3.6, who: 'zain', text: 'The balloon is on Inferno Peak. It\'s our way out!', shot: 'peak' },
    { d: 3.4, who: 'bilal', text: 'Then what are we waiting for? Let\'s climb!', ur: 'چلو، چلتے ہیں!', shot: 'meetWide', act: 'friendDance' },
  ],
  ending: [
    { d: 3.6, who: 'narrator', text: 'At the very top of Mount Ember, the old balloon was still there.', shot: 'balloon', act: 'friendDance' },
    { d: 3.0, who: 'bilal', text: 'Everybody in! Hold on tight!', shot: 'balloonClose', act: 'board' },
    { d: 5.2, who: 'narrator', text: 'Up, up and away — over the lava, far from the angry volcano.', shot: 'liftoff', act: 'liftoff' },
    { d: 4.2, who: 'noor', text: 'Best trip ever… but next time, let\'s go to the beach!', shot: 'sky', act: 'liftoff' },
    { d: 3.6, who: 'end', text: 'THE END — thanks for playing!', shot: 'sky', act: 'liftoff' },
  ],
};

export const WHO = {
  narrator: { name: '', color: '#2a1745' },
  zain: { name: 'Zain', color: CAST.zain.body, acc: CAST.zain.acc.scarf },
  noor: { name: 'Noor', color: CAST.noor.body, acc: CAST.noor.acc.beanie },
  bilal: { name: 'Bilal', color: CAST.bilal.body, acc: CAST.bilal.acc.cap },
  end: { name: '', color: '#2a1745' },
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
    const sc = this.g.scene, sg = this.g.shadowGen;
    this.noor = new Buddy(await RobotRig.create(sc, { id: 'noor', cast: CAST.noor, shadowGen: sg }));
    this.bilal = new Buddy(await RobotRig.create(sc, { id: 'bilal', cast: CAST.bilal, shadowGen: sg }));
    this._makeProps();
  }

  _mat(name, hex, em) { const m = new StandardMaterial(name, this.g.scene); m.diffuseColor = Color3.FromHexString(hex); m.specularColor = new Color3(0.15, 0.15, 0.15); if (em) m.emissiveColor = Color3.FromHexString(em); return m; }

  _makeProps() {
    const s = this.g.scene;
    // campsite: tent + campfire (opening)
    const camp = new TransformNode('camp', s);
    const tent = MeshBuilder.CreateSphere('tent', { diameter: 2.6, segments: 16, slice: 0.5 }, s);
    tent.scaling.set(1, 0.85, 1); tent.position.set(-2.3, 0, 2.4);
    tent.material = this._mat('tentMat', '#ff9a3c');
    const door = MeshBuilder.CreateDisc('tentDoor', { radius: 0.55, tessellation: 3 }, s);
    door.material = this._mat('doorMat', '#2a1745'); door.parent = camp; door.position.set(-1.62, 0.42, 1.52); door.rotation.set(0, Math.PI + 0.75, -Math.PI / 2);
    const pole = MeshBuilder.CreateCylinder('flagPole', { height: 1.2, diameter: 0.05 }, s);
    pole.position.set(-2.3, 1.55, 2.4); pole.material = this._mat('poleMat2', '#fff4e0');
    const flag = MeshBuilder.CreatePlane('campFlag', { width: 0.5, height: 0.3, sideOrientation: 2 }, s);
    flag.position.set(-2.05, 1.98, 2.4); flag.material = this._mat('campFlagMat', '#3fe0a8');
    for (const m of [pole, flag]) { m.parent = camp; m.isPickable = false; }
    const logs = MeshBuilder.CreateCylinder('logs', { height: 0.9, diameter: 0.18, tessellation: 8 }, s);
    logs.rotation.z = Math.PI / 2; logs.position.set(0, 0.12, 0.2); logs.material = this._mat('logMat', '#7a4a2a');
    const logs2 = logs.clone('logs2'); logs2.rotation.y = Math.PI / 2;
    const fire = MeshBuilder.CreateCylinder('fire', { height: 0.7, diameterTop: 0, diameterBottom: 0.5, tessellation: 8 }, s);
    fire.position.set(0, 0.45, 0.2); fire.material = this._mat('fireMat', '#ffb030', '#ff8a20');
    for (const m of [tent, logs, logs2, fire]) m.parent = camp;
    for (const m of [tent, door, logs, logs2, fire]) m.isPickable = false;
    if (this.g.shadowGen) this.g.shadowGen.addShadowCaster(tent, false);
    camp.setEnabled(false);
    this.camp = camp; this.fire = fire;
    // hot-air balloon (ending): striped envelope, basket, ropes
    const bal = new TransformNode('balloon', s);
    const tex = new DynamicTexture('balTex', { width: 512, height: 256 }, s, true);
    const c = tex.getContext();
    const cols = ['#ff4f8b', '#ffc93c', '#3b7bff', '#fff4e0', '#8a5cff', '#3fe0a8'];
    for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(i * 512 / 12, 0, 512 / 12 + 1, 256); }
    tex.update();
    const env = MeshBuilder.CreateSphere('envelope', { diameter: 4.6, segments: 24 }, s);
    env.scaling.set(1, 1.18, 1); env.position.y = 5.4; env.parent = bal;
    const em = new StandardMaterial('envMat', s); em.diffuseTexture = tex; em.specularColor = new Color3(0.2, 0.2, 0.2); em.emissiveColor = new Color3(0.12, 0.08, 0.1);
    env.material = em;
    const neck = MeshBuilder.CreateCylinder('neck', { height: 1.0, diameterTop: 2.2, diameterBottom: 1.1, tessellation: 16 }, s);
    neck.position.y = 2.75; neck.parent = bal; neck.material = em;
    const basket = MeshBuilder.CreateBox('basket', { width: 2.3, height: 0.95, depth: 2.3 }, s);
    basket.position.y = 0.48; basket.parent = bal; basket.material = this._mat('basketMat', '#b8743a');
    const rim = MeshBuilder.CreateTorus('rim', { diameter: 3.1, thickness: 0.16, tessellation: 4 }, s);
    rim.rotation.y = Math.PI / 4; rim.position.y = 0.95; rim.parent = bal; rim.material = this._mat('rimMat', '#7a4a2a');
    const ropeM = this._mat('ropeMat', '#fff4e0');
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const r = MeshBuilder.CreateCylinder('rope', { height: 2.1, diameter: 0.05, tessellation: 4 }, s);
      r.position.set(x * 0.85, 1.95, z * 0.85); r.rotation.set(-z * 0.12, 0, x * 0.12); r.parent = bal; r.material = ropeM;
    }
    const burner = MeshBuilder.CreateCylinder('burner', { height: 0.5, diameterTop: 0, diameterBottom: 0.5, tessellation: 8 }, s);
    burner.position.y = 2.1; burner.rotation.x = Math.PI; burner.parent = bal; burner.material = this.fire.material;
    for (const m of bal.getChildMeshes()) { m.isPickable = false; if (this.g.shadowGen) this.g.shadowGen.addShadowCaster(m, false); }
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
    const f = Math.PI * 0.85; // menu camera yaw: camera sits at p + C * 4.9, screen-right is R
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
        if (b.visible && !b.path) b.rig.play('Wave', {});
      }
      // friends on a goal island look at Zain
      const p = this.g.player.pos;
      for (const b of [this.noor, this.bilal]) if (b.visible && !this.menuMode && !this.inBasket) b.faceTo(p.x, p.z);
    }
    this.noor.tick(dt); this.bilal.tick(dt);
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
        this.noor.rig.play('ThumbsUp', {}); P.rig.play('Wave', {}); break;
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
        P.rig.jumpStart(8); this.camp.setEnabled(false); g.burst('smoke', v3(0, 0.5, 0.4), 20);
        break;
      case 'zainBrave': P.rig.play('Yes', {}); P.rig.setFace(null); break;
      case 'friendHop': { const f = this.friend; if (f) { f.rig.setFace(null); f.fly(f.pos.x, f.pos.y, f.pos.z, 0.6, 1.2); A.cheer(); } P.rig.play('Wave', {}); break; }
      case 'noorJoin': { this.noor.place(this.bilal.pos.x + 1.5, this.bilal.pos.y, this.bilal.pos.z - 0.6, 0); this.noor.faceTo(P.pos.x, P.pos.z); this.noor.rig.play('Wave', {}); break; }
      case 'friendDance': for (const b of [this.noor, this.bilal]) if (b.visible) b.rig.play('Dance', { loop: true }); P.rig.play('Dance', { loop: true }); A.cheer(); break;
      case 'board': {
        for (const b of [this.noor, this.bilal]) b.rig.stopOne();
        this.zainInBasket = true; P.rig.stopOne();
        P.facing = Math.PI; A.whoosh();
        break;
      }
      case 'liftoff':
        if (!this.rise) { this.rise = { t: 0 }; A.whoosh(); for (const r of [P.rig, this.noor.rig, this.bilal.rig]) r.play('Wave', { loop: true }); }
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
