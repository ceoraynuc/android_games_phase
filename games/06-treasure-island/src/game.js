// Treasure Island: scene, adventure camera, the expedition loop, juice, and the bridge to the UI.
import {
  Scene, FreeCamera, Vector3, Color4, ShadowGenerator, DefaultRenderingPipeline, ImageProcessingConfiguration, PointLight, Color3,
} from '@babylonjs/core';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { EXPEDITIONS } from './sim/levels.js';
import { Island } from './sim/island.js';
import { Body } from './sim/physics.js';
import { Autopilot } from './sim/autopilot.js';
import { heightAt } from './sim/terrain.js';
import { SPOTS, STATIC_COLLIDERS } from './sim/layout.js';
import { makeTextures } from './world/textures.js';
import { makeMaterials } from './world/kit.js';
import { Environment } from './world/env.js';
import { Scenery } from './world/scenery.js';
import { ObjectViews } from './world/objects.js';
import { Hero } from './world/hero.js';
import { Fx } from './world/fx.js';
import { Controls } from './controls.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const MENU_SPOT = { x: 1.2, z: -24.2 };

export class Game {
  constructor(engine, ui, audio, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.save = save;
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.clearColor = new Color4(0.75, 0.9, 0.95, 1);
    const g = save.settings.graphics || 'auto';
    this.autoMode = g === 'auto';
    this.quality = g === 'auto' ? 'medium' : g;
    this.bootQuality = this.quality;
    this.applyScaling();
    this.camera = new FreeCamera('cam', new Vector3(0, 6, -34), this.scene);
    this.camera.inputs.clear(); this.camera.fov = 0.92; this.camera.minZ = 0.2; this.camera.maxZ = 2000;
    this.state = 'boot'; this.t = 0;
    this.camYaw = 0; this.camPos = new Vector3(0, 6, -34); this.camTgt = new Vector3(0, 1, -20); this.lookIdle = 9;
    this.controls = new Controls(ui.root, { onPause: () => this.pause(), onFirstInput: () => audio.unlock() });
    this.controls.setLayout(save.settings.ctlSize, save.settings.ctlAlpha);
    this.slowmo = 1; this.shake = 0; this.lastResult = null; this.autopilot = false;
    window.__game = this;
  }
  instrument() { if (!this._inst) { this._inst = new SceneInstrumentation(this.scene); this._inst.captureFrameTime = true; } }

  async boot(progress) {
    const s = this.scene, q = this.quality;
    progress(0.35);
    this.tex = makeTextures(s);
    this.M = makeMaterials(s, this.tex);
    this.env = new Environment(s, q, this.tex);
    progress(0.55);
    if (q === 'high') {
      this.shadow = new ShadowGenerator(1024, this.env.sun);
      this.shadow.usePercentageCloserFiltering = true; this.shadow.bias = 0.002; this.shadow.normalBias = 0.02;
      this.shadow.getShadowMap().refreshRate = 1;
      this.env.sun.shadowMinZ = 1; this.env.sun.shadowMaxZ = 200; this.env.sun.autoCalcShadowZBounds = false;
    }
    this.scenery = new Scenery(s, this.M, q, this.shadow);
    progress(0.72);
    this.hero = new Hero(s, this.shadow);
    this.fx = new Fx(s, q); this.fx.setCoinMat(this.M.gold);
    this.lantern = new PointLight('lantern', new Vector3(0, 2, 0), s); this.lantern.diffuse = Color3.FromHexString('#ffb347'); this.lantern.intensity = 0; this.lantern.range = 11;
    this.glow = new PointLight('brazierGlow', new Vector3(SPOTS.cave.x, 4, SPOTS.cave.z), s); this.glow.diffuse = Color3.FromHexString('#ff9a3c'); this.glow.intensity = 0; this.glow.range = 16;
    for (const m of s.materials) if (m.maxSimultaneousLights !== undefined) m.maxSimultaneousLights = 4;
    this._pipeline();
    progress(0.85);
    this.body = new Body();
    s.onBeforeRenderObservable.add(() => this._frame());
    // warm up shaders once
    await new Promise((r) => { s.executeWhenReady(() => r()); });
    progress(0.95);
  }

  _pipeline() {
    const s = this.scene;
    if (this.pipe) { this.pipe.dispose(); this.pipe = null; }
    const ip = s.imageProcessingConfiguration;
    ip.toneMappingEnabled = this.quality !== 'low'; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
    ip.exposure = 1.05; ip.contrast = 1.12;
    if (this.quality === 'low') { ip.vignetteEnabled = false; return; }
    const p = new DefaultRenderingPipeline('pipe', false, s, [this.camera]);
    p.fxaaEnabled = true; p.samples = 1;
    p.imageProcessingEnabled = true;
    p.imageProcessing.toneMappingEnabled = true; p.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;
    p.imageProcessing.contrast = 1.14; p.imageProcessing.exposure = 1.05;
    p.imageProcessing.vignetteEnabled = true; p.imageProcessing.vignetteWeight = 1.4; p.imageProcessing.vignetteColor = new Color4(0.05, 0.2, 0.3, 0);
    if (this.quality === 'high') { p.bloomEnabled = true; p.bloomThreshold = 0.88; p.bloomWeight = 0.22; p.bloomKernel = 48; p.bloomScale = 0.5; }
    this.pipe = p;
  }
  applyScaling() {
    const dpr = window.devicePixelRatio || 1;
    const lvl = this.quality === 'low' ? 1.45 : this.quality === 'high' ? 1 / Math.min(1.5, dpr) : 1.0;
    this.engine.setHardwareScalingLevel(lvl);
  }
  setQuality(q) {
    this.quality = q;
    this.applyScaling();
    if (this.scene && this.env) this._pipeline();
    if (this.shadow) this.env.sun.shadowEnabled = q === 'high';
  }

  // ---------------- screens ----------------
  showMenu() {
    this.state = 'menu'; this._teardown();
    this.env.setDay(0.12);
    this.hero.setVisible(true);
    const y = heightAt(MENU_SPOT.x, MENU_SPOT.z);
    this.menuBody = { pos: { x: MENU_SPOT.x, y, z: MENU_SPOT.z }, facing: Math.PI + 0.5, speed: 0, grounded: true, vy: 0 };
    this.controls.unmount();
    this.ui.menu(this.save);
    this.audio.setDanger(0); this.audio.setCave(0);
  }
  _teardown() {
    if (this.views) { this.views.dispose(); this.views = null; }
    this.island = null; this.ap = null; this.autopilot = false;
    this.env.setCave(0); this.lantern.intensity = 0; this.glow.intensity = 0;
  }

  start(n) {
    this._teardown();
    const E = EXPEDITIONS[n - 1];
    this.n = n; this.def = E;
    this.island = new Island(n, { keysFromSave: this.save.data.keys });
    this.views = new ObjectViews(this.scene, this.M, this.island, this.quality, this.shadow);
    for (const m of this.scene.materials) if (m.maxSimultaneousLights !== undefined) m.maxSimultaneousLights = 4;
    this.body = new Body();
    this.body.spawnAt({ ...this.island.checkpoint }, E.spawn.facing);
    this.ap = new Autopilot(this.island);
    this.camYaw = E.spawn.facing; this._sf = 0;
    this.introT = 0; this.state = 'intro';
    this.slowmo = 1; this.shake = 0; this.endT = 0; this.lastResult = null; this._stepPh = 0;
    this.env.setDay(0);
    this.controls.mount(); this.controls.reset(); this.controls.setHidden(true);
    this.ui.intro(E);
    this.audio.unlock();
  }
  skipIntro() { if (this.state === 'intro') this._beginPlay(); }
  _beginPlay() {
    this.controls.setHidden(false);
    this.ui.hudShow(this.def, this.island);
    if (!this.save.data.tutorialDone && this.n === 1 && !this.autopilot) { this.state = 'tutorial'; this.ui.tutorial(); }
    else this.state = 'play';
    this._snapCam = true;
  }
  tutorialDone() { this.save.data.tutorialDone = true; this.save.persist(); this.state = 'play'; }
  pause() { if (this.state !== 'play') return; this.state = 'paused'; this.controls.reset(); this.ui.pause(this.def, this.island, this.save); }
  resume() { if (this.state === 'paused' || this.state === 'satchel') { this.state = 'play'; this.ui.hudShow(this.def, this.island, true); } }
  openSatchel() { if (this.state !== 'play') return; this.state = 'satchel'; this.controls.reset(); this.ui.satchel(this.island, this.save, this.body); }
  quitToMenu() { this.showMenu(); }
  retry() { this.start(this.n); }
  next() { if (this.n < 4) this.start(this.n + 1); else this.showMenu(); }
  onBack() {
    if (this.state === 'play') { this.pause(); return true; }
    if (this.state === 'paused' || this.state === 'satchel') { this.resume(); return true; }
    if (this.state === 'intro') { this.skipIntro(); return true; }
    if (this.state === 'menu') return this.ui.back();
    if (this.state === 'result') { this.showMenu(); return true; }
    return false;
  }
  onAppPause() { if (this.state === 'play') this.pause(); this.audio.suspend(); }
  onAppResume() { this.audio.resume(); }

  // stick (x,y) for the CI driver, from the autopilot (once per frame)
  autoStick() {
    const fid = this.scene.getFrameId();
    if (this._apFrame === fid) return this._apOut;
    this._apFrame = fid;
    const a = this.ap ? this.ap.input(this.body, 1 / 30) : { x: 0, z: 0 };
    // world -> camera-relative stick
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const y = a.x * fx + a.z * fz, x = a.x * fz - a.z * fx;
    this._apOut = { x, y, jump: !!a.jump, grab: !!a.grab };
    return this._apOut;
  }

  debugState() {
    const b = this.body, I = this.island;
    return {
      state: this.state, pos: { ...b.pos }, grounded: b.grounded, carrying: b.carrying, time: I ? I.time : 0, quest: I ? I.questIdx : 0,
      coins: I ? I.coinsTaken : 0, lives: I ? I.lives : 3, camYaw: this.camYaw, quality: this.quality, won: I ? I.won : false,
      step: this.ap ? this.ap.k : 0, fps: this.engine.getFps(),
    };
  }

  // ---------------- frame ----------------
  _frame() {
    const rawDt = Math.min(0.05, this.engine.getDeltaTime() / 1000);
    const dt = rawDt * this.slowmo;
    this.t += rawDt;
    const s = this.state;
    if (s === 'menu' || s === 'boot') { this._menuFrame(rawDt); }
    else if (s === 'intro') { this._introFrame(rawDt); }
    else if (s === 'play') { this._playFrame(dt, rawDt); }
    else if (s === 'result') { this._resultFrame(rawDt); }
    else { this._idleFrame(rawDt); }
    this.env.update(rawDt, this.camera.position);
    this.scenery.update(rawDt, this.t);
    this.fx.update(dt);
    if (this.views && this.island) this.views.sync(dt, this.t, this.island);
    this._autoQuality(rawDt);
  }

  _menuFrame(dt) {
    const b = this.menuBody; if (!b) return;
    this.hero.update(dt, { ...b, landed: 0 }, b.pos.y);
    const a = this.t * 0.05;
    const tgt = new Vector3(b.pos.x + 2.6, b.pos.y + 1.4, b.pos.z + 3.0);
    const pos = new Vector3(b.pos.x - 1.2 + Math.sin(a) * 0.6, b.pos.y + 1.9, b.pos.z - 5.4);
    this.camera.position.copyFrom(pos); this.camera.setTarget(tgt);
  }

  _introFrame(dt) {
    const E = this.def, P = E.intro, b = this.body;
    this.introT += dt;
    const T = 3.8, u = Math.min(1, this.introT / T);
    const seg = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(seg)), f = seg - i;
    const e = f * f * (3 - 2 * f);
    const [x0, z0, h0] = P[i], [x1, z1, h1] = P[i + 1];
    const x = x0 + (x1 - x0) * e, z = z0 + (z1 - z0) * e, h = h0 + (h1 - h0) * e;
    const y = Math.max(heightAt(x, z), 0) + h + 1.5;
    const tq = this.island.questTarget();
    const look = Vector3.Lerp(new Vector3(tq.x, heightAt(tq.x, tq.z) + 1.5, tq.z), new Vector3(b.pos.x, b.pos.y + 1.3, b.pos.z), u * u);
    this.camera.position.set(x, y, z); this.camera.setTarget(look);
    this.hero.update(dt, { pos: b.pos, facing: b.facing, speed: 0, grounded: true, vy: 0, landed: 0 }, b.pos.y);
    if (u >= 1) this._beginPlay();
  }

  _idleFrame(dt) {
    // paused / satchel / tutorial: keep the hero breathing and the camera still
    const b = this.body;
    if (this.hero) this.hero.update(dt * 0.5, { pos: b.pos, facing: b.facing, speed: 0, grounded: true, vy: 0, landed: 0 }, b.groundY);
  }

  _playFrame(dt, rawDt) {
    const I = this.island, b = this.body, c = this.controls;
    // input
    let inp;
    if (this.autopilot) {
      const a = this.ap.input(b, dt);
      inp = { x: a.x, z: a.z, jump: a.jump, jumpHeld: true, raw: true };
      if (a.grab) this._grab();
    } else {
      const mv = c.getMove();
      const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
      inp = { x: mv.x * fz + mv.y * fx, z: -mv.x * fx + mv.y * fz, jump: c.consumeJump(), jumpHeld: c.jumpHeld };
      if (c.consumeGrab()) this._grab();
      const look = c.consumeLook();
      if (look) { this.camYaw += look * 0.0085 * (this.save.settings.camSens || 1); this.lookIdle = 0; }
    }
    if (b.digging) { inp.x = 0; inp.z = 0; inp.jump = false; }
    const wasGrounded = b.grounded;
    b.landed = 0; b.justJumped = false;
    if (I.won || I.lost) { inp.x = 0; inp.z = 0; inp.jump = false; }
    b.step(dt, inp, I.colliders);
    I.update(dt, b);
    if (b.justJumped) { this.audio.play('jump'); this.fx.burst(b.surface === 'water' ? 'splash' : 'sand', b.pos.x, b.pos.y + 0.05, b.pos.z, 8); }
    if (!wasGrounded && b.grounded && b.landed > 0.05) { this.audio.play('land', b.landed); this.fx.burst(b.wading ? 'splash' : 'sand', b.pos.x, b.pos.y + 0.05, b.pos.z, 10); this.haptic('light'); if (b.landed > 0.5) this.shake = Math.max(this.shake, 0.15); }
    // footsteps
    if (b.grounded && b.speed > 0.8) {
      this._stepPh += b.speed * dt / 0.62;
      if (this._stepPh > 1) { this._stepPh -= 1; this.audio.play(b.wading ? 'step-water' : b.surface === 'wood' ? 'step-wood' : b.surface === 'stone' ? 'step-stone' : 'step-sand'); if (b.wading) this.fx.burst('splash', b.pos.x, b.pos.y + 0.05, b.pos.z, 3); }
    }
    this._events();
    // grab prompt
    const it = I.interactable(b);
    c.setGrab(it ? it.label : null);
    // cave light
    const C = SPOTS.cave, cd = Math.hypot(b.pos.x - C.x, b.pos.z - C.z);
    const cf = clamp((C.R + 0.6 - cd) / 2.6, 0, 1);
    this.env.setCave(cf); this.audio.setCave(cf);
    this.lantern.intensity = cf * 1.5; this.lantern.position.set(b.pos.x + Math.sin(b.facing) * 0.4, b.pos.y + 1.8, b.pos.z + Math.cos(b.facing) * 0.4);
    const lit = I.objects.filter((o) => o.type === 'brazier' && o.lit);
    this.glow.intensity = cf * lit.length * 0.45 * (1 + Math.sin(this.t * 11) * 0.06);
    // sun
    const dayT = clamp(I.time / this.def.sunset, 0, 1);
    this.env.setDay(dayT);
    this.audio.setDanger(clamp((dayT - 0.55) / 0.45, 0, 1));
    // hero + camera
    // ground slope along the facing (foot IK) and water depth over the feet (wading gait)
    const sf = Math.sin(b.facing) * 0.45, cf2 = Math.cos(b.facing) * 0.45;
    const onTerrain = Math.abs(b.groundY - heightAt(b.pos.x, b.pos.z)) < 0.05;
    const slope = b.grounded && onTerrain ? (heightAt(b.pos.x + sf, b.pos.z + cf2) - heightAt(b.pos.x - sf, b.pos.z - cf2)) / 0.9 : 0;
    const wade = b.grounded ? Math.max(0, -b.pos.y) / 0.6 : 0;
    this.hero.update(rawDt, { pos: b.pos, facing: b.facing, speed: b.speed, grounded: b.grounded, vy: b.vel.y, wading: b.wading, carrying: b.carrying, digging: b.digging, landed: b.landed, slope, wade }, b.grounded ? b.groundY : heightAt(b.pos.x, b.pos.z));
    this._camera(rawDt, b, cf);
    // HUD
    this.ui.hud(this._hudData());
    // end of expedition
    if ((I.won || I.lost) && this.state === 'play') {
      this.endT += rawDt;
      if (I.won && this.endT < 0.05) { this.slowmo = 0.45; this.hero.celebrate = 2.4; this.hero.flyPip(2.6); }
      if (this.endT > 0.7) this.slowmo = 1;
      if (this.endT > (I.won ? 2.3 : 1.6)) this._finish();
    }
  }

  _hudData() {
    const I = this.island, b = this.body;
    const tq = I.questTarget();
    const ang = Math.atan2(tq.x - b.pos.x, tq.z - b.pos.z);
    return {
      quest: I.quest.text, qIdx: I.questIdx, qTotal: this.def.quests.length, dist: Math.hypot(tq.x - b.pos.x, tq.z - b.pos.z),
      needle: wrap(ang - this.camYaw), sunT: clamp(I.time / this.def.sunset, 0, 1), goldenT: this.def.golden / this.def.sunset,
      time: I.time, lives: I.lives, coins: I.coinsTaken, coinTotal: I.coinTotal, carrying: !!b.carrying,
    };
  }

  _camera(dt, b, cf) {
    const moving = b.speed > 1.2;
    this.lookIdle += dt;
    if ((moving && this.lookIdle > 1.6) || this.autopilot) {
      // drift behind Kai's heading
      const want = b.facing;
      this.camYaw += wrap(want - this.camYaw) * damp(this.autopilot ? 1.6 : 0.9, dt) * Math.min(1, b.speed / 4);
    }
    const inCave = cf > 0.5;
    const S = SPOTS.shrine, sx = Math.abs(b.pos.x - S.x), sz = b.pos.z - S.z;
    const sf = clamp(Math.min((4.6 - sx) / 1.2, (sz + 5.2) / 1.6, (4.6 - sz) / 1.2), 0, 1); // inside the shrine walls
    this._sf = (this._sf || 0) + (sf - (this._sf || 0)) * damp(4, dt);
    const dist = inCave ? 5.0 : 7.4 - this._sf * 3.0, hgt = inCave ? 2.5 : 3.6 + this._sf * 3.4;
    const tgt = new Vector3(b.pos.x + Math.sin(b.facing) * b.speed * 0.12, b.pos.y + 1.35, b.pos.z + Math.cos(b.facing) * b.speed * 0.12);
    let px = tgt.x - Math.sin(this.camYaw) * dist, pz = tgt.z - Math.cos(this.camYaw) * dist;
    if (inCave) { const C = SPOTS.cave, dx = px - C.x, dz = pz - C.z, d = Math.hypot(dx, dz), m = C.R - 1.4; if (d > m) { px = C.x + dx / d * m; pz = C.z + dz / d * m; } }
    let py = tgt.y + hgt - 1.35 + 0.2;
    py = Math.max(py, heightAt(px, pz) + 1.1, 0.9);
    if (inCave) py = Math.min(py, 6.2);
    // spring arm (GTA/RDR-style): if a palm trunk, rock or post stands between Kai and the camera, the
    // camera slides in to just in front of it instead of looking at bark
    const hit = this._camBlock(tgt, px, py, pz);
    if (hit < 1) { const k = Math.max(0.28, hit - 0.06); px = tgt.x + (px - tgt.x) * k; pz = tgt.z + (pz - tgt.z) * k; py = tgt.y + (py - tgt.y) * Math.max(k, 0.55); }
    const want = new Vector3(px, py, pz);
    if (this._snapCam) { this.camPos.copyFrom(want); this.camTgt.copyFrom(tgt); this._snapCam = false; }
    this.camPos = Vector3.Lerp(this.camPos, want, damp(7, dt));
    this.camTgt = Vector3.Lerp(this.camTgt, tgt, damp(10, dt));
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = this.shake * this.shake;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * sh, this.camPos.y + (Math.random() - 0.5) * sh, this.camPos.z);
    this.camera.setTarget(this.camTgt);
    this.scenery.fadeCrowns(this.camera.position, this.camTgt, dt);
  }

  // first blocking solid (palm trunk, boulder, post) on the line from the look target to the camera,
  // as a share of that line (1 = clear). Vertical cylinders only, tested in 2D within their height.
  _camBlock(tgt, px, py, pz) {
    const dx = px - tgt.x, dz = pz - tgt.z, L2 = dx * dx + dz * dz;
    if (L2 < 1e-4) return 1;
    let best = 1;
    for (const c of STATIC_COLLIDERS) {
      if (c.kind !== 'cyl' || c.r > 2.2) continue;
      const t = ((c.x - tgt.x) * dx + (c.z - tgt.z) * dz) / L2;
      if (t <= 0.04 || t >= best) continue;
      const qx = tgt.x + dx * t - c.x, qz = tgt.z + dz * t - c.z;
      const y = tgt.y + (py - tgt.y) * t;
      if (y < c.y0 || y > c.y1 + 0.2) continue;
      const rr = c.r + 0.35;
      if (qx * qx + qz * qz < rr * rr) best = t - rr / Math.sqrt(L2) * 0.6;
    }
    return Math.max(0, best);
  }

  _resultFrame(dt) {
    // orbit slowly around Kai celebrating (or sitting on the sand after a fail)
    const b = this.body;
    this.hero.update(dt, { pos: b.pos, facing: b.facing, speed: 0, grounded: true, vy: 0, landed: 0 }, b.groundY);
    const a = this.camYaw + Math.PI + this.t * 0.08;
    const tgt = new Vector3(b.pos.x, b.pos.y + 1.1, b.pos.z);
    const pos = new Vector3(b.pos.x - Math.sin(a) * 5.4, b.pos.y + 2.6, b.pos.z - Math.cos(a) * 5.4);
    pos.y = Math.max(pos.y, heightAt(pos.x, pos.z) + 1.0);
    this.camPos = Vector3.Lerp(this.camPos, pos, damp(2.5, dt));
    this.camera.position.copyFrom(this.camPos);
    const offs = new Vector3(Math.cos(a) * -0.9, 0, Math.sin(a) * 0.9);
    this.camera.setTarget(tgt.add(offs));
  }

  _grab() {
    const I = this.island, b = this.body;
    const it = I.interact(b);
    if (it) { this.hero.reach = 0.4; this.haptic('light'); }
  }

  _events() {
    const I = this.island, A = this.audio, F = this.fx, U = this.ui, b = this.body;
    for (const e of I.events) {
      const y = e.y ?? heightAt(e.x ?? b.pos.x, e.z ?? b.pos.z);
      switch (e.t) {
        case 'coin': A.play('coin', e.n); F.burst('glint', e.x, e.y, e.z, 10); U.coinPop(); this.haptic('light'); break;
        case 'key': A.play('key'); F.burst('glint', e.x, e.y, e.z, 40); U.toast(e.id === 'rusty' ? 'Rusty key found' : `${e.id[0].toUpperCase() + e.id.slice(1)} Key!`, 'key', e.id); this.hero.flyPip(2.0); this.haptic('medium'); break;
        case 'chest': A.play('chest'); F.coins(e.x, y, e.z, e.big ? 26 : 10); U.toast(e.big ? 'The treasure of Gullwing Isle!' : `Sea chest: +${e.coins} doubloons${e.item ? ' and a torn chart' : ''}`, 'chest'); this.haptic('heavy'); break;
        case 'locked': A.play('locked'); U.toast(e.need === 'rusty' ? 'Locked. Find the rusty key first' : e.need === 'dug' ? 'Dig it up first' : 'You need all three keys', 'lock'); break;
        case 'plate': A.play('plate'); F.burst('sand', e.x, y + 0.2, e.z, 12); break;
        case 'tikidown': A.play('tikidown'); break;
        case 'solved': A.play('solved'); this.hero.flyPip(2.4); this.shake = 0.25; this.slowmo = 0.6; setTimeout(() => { if (this.slowmo < 1) this.slowmo = 1; }, 700); U.toast(e.what === 'tikis' ? 'All three tikis are up. The gate opens' : e.what === 'gangplank' ? 'The gangplank drops' : 'The altar rises', 'solved'); this.haptic('heavy'); break;
        case 'gate': A.play('gate'); break;
        case 'gangplank': A.play('gangplank'); this.shake = 0.3; break;
        case 'lift': A.play('lift'); break;
        case 'drop': A.play('drop'); F.burst(e.plate ? 'sand' : 'sand', e.x, y + 0.1, e.z, 14); this.shake = 0.12; break;
        case 'light': A.play('light', e.n); F.burst('spark', e.x, y + 1.5, e.z, 26); break;
        case 'fizzle': A.play('fizzle'); F.burst('smoke', e.x, y + 1.4, e.z, 20); U.toast('Wrong order. Check the mural', 'lock'); this.haptic('medium'); break;
        case 'unlock': A.play('unlock'); this.shake = 0.35; F.burst('smoke', e.x, y + 0.5, e.z, 30); break;
        case 'dig': A.play('dig'); break;
        case 'dug': F.burst('sand', e.x, y + 0.3, e.z, 40); this.shake = 0.3; break;
        case 'risen': A.play('risen'); F.burst('glint', e.x, y + 1.2, e.z, 50); break;
        case 'hurt': A.play('hurt'); this.shake = 0.5; this.hero.hurtT = 0.5; this.haptic('heavy'); U.hurt(); break;
        case 'swept': A.play('swept'); F.burst('splash', e.x, 0.1, e.z, 40); U.toast('The tide swept you back', 'wave'); this.hero.swept = 0.6; this._snapCam = true; U.hurt(); break;
        case 'spikes': if (Math.hypot(e.x - b.pos.x, e.z - b.pos.z) < 9) A.play('spikes'); break;
        case 'checkpoint': A.play('checkpoint'); U.toast('Campfire lit. You will wake up here', 'fire'); break;
        case 'quest': A.play('quest'); U.questDone(); break;
        case 'win': A.play('win'); F.burst('confetti', b.pos.x, b.pos.y + 1.5, b.pos.z, 120); break;
        case 'lose': A.play('lose'); break;
        default: break;
      }
    }
    I.events.length = 0;
  }

  _finish() {
    const I = this.island, r = I.result();
    const rec = this.save.recordTrip(this.n, r);
    this.lastResult = { ...r, ...rec, n: this.n };
    this.state = 'result';
    this.controls.setHidden(true);
    this.env.setCave(0); this.lantern.intensity = 0;
    this.ui.result(this.def, this.lastResult, this.save);
  }

  haptic(kind) {
    if (!this.save.settings.haptics || !Capacitor.isNativePlatform()) return;
    const style = kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    Haptics.impact({ style }).catch(() => {});
  }

  _autoQuality(dt) {
    if (!this.autoMode || window.__noAutoQuality || this.state !== 'play') { this._slow = 0; return; }
    const fps = this.engine.getFps();
    if (fps < 32 && this.quality !== 'low') { this._slow = (this._slow || 0) + dt; if (this._slow > 3) { this.setQuality('low'); this._slow = 0; } }
    else this._slow = 0;
  }
}
