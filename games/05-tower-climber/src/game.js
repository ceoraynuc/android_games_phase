// Tower Climber: scene, the tower camera, the climb loop, juice and the bridge to the UI.
import {
  MeshBuilder, StandardMaterial, DynamicTexture, Color3,
  Scene, FreeCamera, Vector3, ShadowGenerator, DefaultRenderingPipeline, ImageProcessingConfiguration, Color4, Matrix, Viewport, TransformNode,
} from '@babylonjs/core';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { buildLevel, FLOORS, FLOOR_COUNT, floorLayout, TOWER_R } from './sim/levels.js';
import { Course } from './sim/course.js';
import { Body } from './sim/physics.js';
import { autoInput } from './sim/autopilot.js';
import { Environment } from './world/env.js';
import { Materials, FloorView } from './world/floor.js';
import { Squire, SKINS } from './world/squire.js';
import { Fx } from './world/fx.js';
import { toWorld, towerAngle, frameAt } from './world/geom.js';
import { Controls } from './controls.js';
import { sealsFor } from './save.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);

export class Game {
  constructor(engine, ui, audio, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.save = save;
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.clearColor = new Color4(0.75, 0.86, 0.95, 1);
    const g = save.settings.graphics || 'auto';
    this.autoMode = g === 'auto';
    this.quality = g === 'auto' ? 'medium' : g;
    this.applyScaling();
    this.camera = new FreeCamera('cam', new Vector3(0, 10, 30), this.scene);
    this.camera.inputs.clear();
    this.camera.fov = 0.9; this.camera.minZ = 0.15; this.camera.maxZ = 4200;
    this.state = 'boot';
    this.time = 0; this.camYawOff = 0; this.camPitch = 0; this.lookIdle = 9;
    this.camPos = new Vector3(0, 10, 30); this.camTgt = new Vector3(0, 0, 0);
    this.controls = new Controls(ui.root, { onPause: () => this.pause(), onFirstInput: () => audio.unlock() });
    this.controls.setLayout(save.settings.ctlSize, save.settings.ctlAlpha);
    this.slowmo = 1; this.shake = 0; this.lastResult = null;
    window.__game = this;
  }
  instrument() { if (!this._inst) { this._inst = new SceneInstrumentation(this.scene); this._inst.captureFrameTime = true; } }

  async boot(progress) {
    const s = this.scene, q = this.quality;
    progress(0.35);
    this.env = new Environment(s, q);
    progress(0.55);
    this._shadows();
    this.mats = new Materials(s, this.env, q);
    // Wren casts a real shadow on High; every tier also gets a soft blob shadow under the feet
    this.squire = new Squire(s, this.save.data.skin, this.quality === 'high' ? this.shadow : null);
    this._squireCasts = this.quality === 'high';
    this._blob();
    this.fx = new Fx(s, q);
    this._pipeline();
    progress(0.7);
    this.loadFloor(Math.min(this.save.data.unlocked, FLOOR_COUNT));
    this._placeSquireAtStart();
    this.scene.onBeforeRenderObservable.add(() => this._frame());
    await s.whenReadyAsync();
    progress(0.95);
  }

  // ---------------- quality ----------------
  applyScaling() {
    const dpr = window.devicePixelRatio || 1;
    // never 2x by default: Low renders below CSS size, Medium at CSS size, High up to 1.5x
    const lvl = this.quality === 'low' ? 1.35 : this.quality === 'medium' ? 1 : 1 / Math.min(dpr, 1.5);
    this.engine.setHardwareScalingLevel(lvl);
  }
  setQuality(q, auto = false) {
    this.autoMode = auto;
    const changed = q !== this.quality;
    this.quality = q; this.applyScaling();
    if (!changed) return;
    if (q === 'high' && !this._squireCasts && this.shadow) { this._squireCasts = true; this.squire.root.getChildMeshes(false).forEach((m) => this.shadow.addShadowCaster(m)); }
    // shadows and post follow the tier live; textures keep what boot made
    if (this.shadow) {
      this.shadow.getShadowMap().renderList.length && (this.shadow.getShadowMap().refreshRate = q === 'low' ? 0 : 1);
      this.shadow.getShadowMap().resize(q === 'high' ? 2048 : 1024);
      this.env.sun.shadowEnabled = q === 'high';
    }
    this._applyPost();
  }
  _blob() {
    const d = MeshBuilder.CreateDisc('blob', { radius: 0.5, tessellation: 20 }, this.scene);
    d.rotation.x = Math.PI / 2;
    const m = new StandardMaterial('blobMat', this.scene);
    const t = new DynamicTexture('blobTex', { width: 64, height: 64 }, this.scene, false);
    const c = t.getContext(); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(20,24,40,0.55)'); g.addColorStop(0.6, 'rgba(20,24,40,0.3)'); g.addColorStop(1, 'rgba(20,24,40,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.update(); t.hasAlpha = true;
    m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.disableLighting = true; m.emissiveColor = new Color3(1, 1, 1); m.zOffset = -3; m.backFaceCulling = false;
    d.material = m; d.isPickable = false;
    this.blob = d;
  }
  _blobUpdate() {
    const b = this.body;
    const top = this.course.groundBelow(b.pos.x, b.pos.z, b.pos.y + 0.05);
    if (!isFinite(top) || b.climbing || this.state === 'falling') { this.blob.isVisible = false; return; }
    const h = b.pos.y - top;
    this.blob.isVisible = h < 8;
    this._w(b.pos.x, top + 0.03, b.pos.z, this.blob.position);
    const k = Math.max(0.35, 1 - h * 0.09);
    this.blob.scaling.set(k, k, k);
    this.blob.visibility = k;
  }
  _shadows() {
    const sun = this.env.sun;
    sun.position = new Vector3(20, 80, 20);
    sun.autoUpdateExtends = false; sun.autoCalcShadowZBounds = false;
    sun.orthoLeft = -9; sun.orthoRight = 9; sun.orthoTop = 9; sun.orthoBottom = -9;
    sun.shadowMinZ = 1; sun.shadowMaxZ = 90;
    const sg = new ShadowGenerator(this.quality === 'high' ? 2048 : 1024, sun);
    sg.usePercentageCloserFiltering = true; sg.filteringQuality = ShadowGenerator.QUALITY_LOW;
    sg.bias = 0.002; sg.normalBias = 0.02; sg.darkness = 0.35;
    this.shadow = sg;
    sun.shadowEnabled = this.quality === 'high';
  }
  _pipeline() {
    const ipc = this.scene.imageProcessingConfiguration;
    ipc.toneMappingEnabled = true; ipc.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ipc.exposure = 1.1; ipc.contrast = 1.14;
    ipc.vignetteEnabled = true; ipc.vignetteWeight = 1.1; ipc.vignetteColor = new Color4(0.12, 0.16, 0.28, 0); ipc.vignetteStretch = 0.4;
    this.pipeline = new DefaultRenderingPipeline('post', false, this.scene, [this.camera]);
    this.pipeline.samples = 1;
    this._applyPost();
  }
  _applyPost() {
    const p = this.pipeline; if (!p) return;
    const q = this.quality;
    p.fxaaEnabled = q !== 'low';
    p.bloomEnabled = q === 'high';
    if (q === 'high') { p.bloomThreshold = 0.86; p.bloomWeight = 0.28; p.bloomKernel = 48; p.bloomScale = 0.5; }
    p.imageProcessingEnabled = true;
    this.scene.imageProcessingConfiguration.vignetteEnabled = q !== 'low';
  }
  autoQuality(dt) {
    if (!this.autoMode || window.__noAutoQuality) return;
    this._fpsT = (this._fpsT || 0) + dt; this._fpsN = (this._fpsN || 0) + 1;
    if (this._fpsT > 3) {
      const fps = this._fpsN / this._fpsT; this._fpsT = 0; this._fpsN = 0;
      if (fps < 32 && this.quality !== 'low') { this.setQuality(this.quality === 'high' ? 'medium' : 'low', true); this.ui.toast('Graphics lowered for smoother play'); }
    }
  }

  // ---------------- floors ----------------
  loadFloor(n) {
    if (this.view) this.view.dispose();
    this.floor = n;
    this.level = buildLevel(n);
    this.course = new Course(this.level);
    this.view = new FloorView(this.scene, this.env, this.mats, this.course, this.quality, this.shadow);
    this.angle0 = floorLayout(n).angle0;
    this.env.setFloorMood(n);
    this.body = new Body();
    this.body.spawnAt(this.level.spawn);
    // the cup goes back on its pedestal
    this.cupHeld = false;
  }
  _placeSquireAtStart() {
    const p = this.level.spawn;
    this.body.spawnAt(p); this.body.pos.z = 0.6; this.body.pos.x = 2.2;
    this.body.facing = 0;
    this._syncSquire(0);
  }

  // ---------------- flow ----------------
  showMenu() {
    this.state = 'menu';
    this.controls.unmount();
    this.squire.celebrate = 0;
    const n = Math.min(this.save.data.unlocked, FLOOR_COUNT);
    if (this.floor !== n || this.cupHeld) this.loadFloor(n);
    this._placeSquireAtStart();
    this.camYawOff = 0;
    this.ui.menu(this.menuData());
    this.audio.playMusic('menu');
  }
  menuData() {
    const d = this.save.data;
    const next = Math.min(d.unlocked, FLOOR_COUNT);
    return { next, floor: FLOORS[next - 1], unlocked: d.unlocked, purse: d.purse, seals: this.save.totalSeals(), cup: d.cupLifted };
  }
  floorsData() {
    const d = this.save.data;
    return FLOORS.map((f, i) => ({ n: i + 1, ...f, open: d.unlocked >= i + 1, best: d.best[i + 1], seals: d.seals[i + 1] || 0, coins: d.coins[i + 1] || 0, total: buildLevel(i + 1).coins.length }));
  }

  start(n) {
    this.audio.unlock();
    this.loadFloor(n);
    this.run = { curIdx: 0, lastGroundIdx: 0, time: 0, falls: 0, lives: 3, coins: 0, taken: new Set(), respawn: { ...this.level.spawn }, respawnIdx: 0, hintIdx: 0, stepAcc: 0 };
    this.body.spawnAt(this.level.spawn);
    this.squire.celebrate = 0; this.squire.holdingCup = null;
    this.camYawOff = 0; this.camPitch = 0; this.slowmo = 1;
    this.controls.unmount(); this.controls.mount(); this.controls.setHidden(true);
    this.ui.hud(this.hudData(true));
    this.state = 'intro'; this.introT = 0;
    this.ui.floorTitle(n, FLOORS[n - 1]);
    this.audio.playMusic('climb');
    this.audio.setIntensity((n - 1) / 9 * 0.5);
  }
  skipIntro() { if (this.state === 'intro') this.introT = 99; }
  _beginPlay() {
    this.state = 'play';
    this.ui.hideFloorTitle();
    this.controls.setHidden(false);
    if (this.floor === 1 && !this.save.data.tutorialDone) { this.state = 'tutorial'; this.ui.tutorial(() => { this.save.data.tutorialDone = true; this.save.persist(); this.state = 'play'; }); }
    this._showHint();
  }
  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused'; this.controls.setHidden(true);
    this.ui.pause();
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = 'play'; this.controls.reset(); this.controls.setHidden(false);
    this.ui.hud(this.hudData(true));
  }
  quitToMenu() { this.ui.hideOverlays(); this.showMenu(); }
  restart() { this.ui.hideOverlays(); this.start(this.floor); }
  onBack() {
    if (this.state === 'play') { this.pause(); return true; }
    if (this.state === 'paused') { this.resume(); return true; }
    if (this.state === 'menu') return this.ui.back();
    if (this.state === 'result' || this.state === 'intro') { this.quitToMenu(); return true; }
    return false;
  }
  onAppPause() { if (this.state === 'play') this.pause(); this.audio.stopMusic(); }
  onAppResume() { if (this.state === 'menu') this.audio.playMusic('menu'); else if (this.state !== 'boot') this.audio.playMusic('climb'); }

  setSkin(id) { this.squire.setSkin(id); }

  // ---------------- per frame ----------------
  _frame() {
    const raw = Math.min(this.engine.getDeltaTime() / 1000, 1 / 20);
    const dt = raw * this.slowmo;
    this.time += dt;
    this.env.update(dt);
    if (this.state === 'play' || this.state === 'falling' || this.state === 'win' || this.state === 'tutorial') this.course.update(this.state === 'tutorial' ? 0 : dt);
    else if (this.state === 'intro' || this.state === 'menu' || this.state === 'paused' || this.state === 'result') this.course.update(this.state === 'paused' ? 0 : dt);
    if (this.state === 'play') { this._play(dt); this.autoQuality(raw); }
    else if (this.state === 'falling') this._falling(dt);
    else if (this.state === 'win') this._win(dt, raw);
    if (this.state === 'intro') this._intro(dt);
    this.view.update(dt, this.time, this.body.pos);
    this._syncSquire(dt);
    this._blobUpdate();
    this._camera(raw);
    this._sun();
  }

  _input() {
    if (this.autopilot) {
      const ai = autoInput(this.course, this.body, this.run, this.camYaw());
      return { x: ai.x, y: ai.y, jump: ai.jump, jumpHeld: true, sprint: ai.sprint };
    }
    const mv = this.controls.sprint ? this.controls.getMove() : stickTiers(this.controls.getMove(), 1.5 / 6.2);
    return { x: mv.x, y: mv.y, jump: this.controls.consumeJump(), jumpHeld: this.controls.jumpHeld || this.controls.keys.has('Space'), sprint: this.controls.sprint };
  }
  camYaw() { return -Math.PI / 2 - this.camYawOff; }

  _play(dt) {
    const b = this.body, r = this.run, c = this.course;
    r.time += dt;
    const look = this.controls.consumeLook();
    const sens = this.save.settings.camSens || 1;
    if (look.dx || look.dy) { this.camYawOff = clamp(this.camYawOff - look.dx * 0.0055 * sens, -0.95, 0.95); this.camPitch = clamp(this.camPitch + look.dy * 0.018 * sens, -2.2, 4); this.lookIdle = 0; }
    else this.lookIdle += dt;
    if (this.lookIdle > 2.5) { this.camYawOff *= 1 - damp(0.8, dt); this.camPitch *= 1 - damp(0.8, dt); }
    const inp = this._input();
    const wasClimb = !!b.climbing;
    b.step(dt, inp, this.camYaw(), c);
    // events
    if (b.jumpedEvent) { this.audio.play('jump'); this.fx.land(this._w(b.pos.x, b.pos.y, b.pos.z), 0.2); this.haptic('light'); }
    if (b.landedEvent) {
      const k = clamp((b.landSpeed - 4) / 14, 0, 1);
      this.audio.play('land', { k: 0.5 + k * 0.6 }); this.fx.land(this._w(b.pos.x, b.pos.y, b.pos.z), k);
      if (k > 0.35) { this.shake = Math.max(this.shake, 0.12 + k * 0.2); this.haptic(k > 0.7 ? 'heavy' : 'medium'); } else this.haptic('light');
    }
    if (b.bumpEvent) { this.audio.play('bump'); this.shake = Math.max(this.shake, 0.25); this.haptic('medium'); }
    if (!wasClimb && b.climbing) this.audio.play('ladder');
    if (b.ladderExit) this.audio.play('jump');
    // footsteps / ladder taps on the stride
    if (b.grounded || b.climbing) {
      r.stepAcc += (b.dist - (r.lastDist ?? b.dist));
      const stride = b.climbing ? 0.35 : (inp.sprint ? 0.85 : 0.62);
      if (r.stepAcc > stride) {
        r.stepAcc = 0;
        const g = b.ground ? b.ground.p.type : '';
        this.audio.play(b.climbing ? 'ladder' : (g === 'plank' || g === 'scaffold' ? 'stepWood' : g === 'lift' || g === 'shuttle' ? 'clank' : 'stepStone'));
      }
    }
    r.lastDist = b.dist;
    const s = b.grounded ? b.ground : null;
    if (s && s.idx !== undefined) {
      if (s.idx > r.curIdx || s.idx !== r.curIdx) { r.curIdx = s.idx; this._showHint(); }
      r.lastGroundIdx = Math.max(r.lastGroundIdx, s.idx);
      if (s.p.type === 'crumble' && c.triggerCrumble(s)) { this.audio.play('crumble'); this.fx.crumble(this._w(s.x, s.y, s.z)); }
      if (s.checkpoint && !s.checkpoint.active) {
        s.checkpoint.active = true;
        r.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z }; r.respawnIdx = s.idx;
        this.audio.play('checkpoint'); this.audio.play('unfurl');
        this.fx.pennant(this._w(s.x + s.hx - 0.35, s.y + s.hy + 2.6, s.z - s.hz + 0.7));
        this.ui.toast('Pennant raised. You will start here if you fall', 'pennant'); this.haptic('medium');
      }
      if (s.p.type === 'finish') { this._startWin(); return; }
    }
    // coins
    const L = this.level;
    for (let i = 0; i < L.coins.length; i++) {
      if (r.taken.has(i)) continue;
      const cn = L.coins[i];
      if (Math.abs(cn.z - b.pos.z) > 1.2) continue;
      if (Math.hypot(cn.x - b.pos.x, cn.y - (b.pos.y + 0.7), cn.z - b.pos.z) < 0.95) {
        r.taken.add(i); r.coins++;
        this.view.takeCoin(i);
        const wp = this._w(cn.x, cn.y, cn.z);
        this.fx.coin(wp); this.audio.play('coin'); this.haptic('light');
        const sp = this._project(wp); this.ui.floatText(sp.x, sp.y, '+1');
        this.ui.coinPop();
      }
    }
    // wind sound + music intensity
    const gust = c.winds.reduce((a, w) => (b.pos.z > w.z0 - 4 && b.pos.z < w.z1 + 4 ? Math.max(a, w.strength) : a), 0);
    if (gust > 0.6 && !this._gusting) { this.audio.play('gust'); this._gusting = true; } else if (gust < 0.2) this._gusting = false;
    this.audio.setWind((b.pos.y + 3) / 90, gust);
    this.audio.setIntensity(0.25 + (this.floor - 1) / 9 * 0.55 + (r.lives < 3 ? 0.15 : 0));
    // fell off
    const groundTop = r.respawn.y;
    if (b.pos.y < Math.max(L.killY, Math.min(groundTop, this._lastTop ?? groundTop) - 9)) this._startFall();
    if (b.grounded && b.ground) this._lastTop = b.ground.y + b.ground.hy;
    this._hudTick(dt);
  }

  _showHint() {
    const r = this.run; if (!r) return;
    const h = this.level.hints.filter((q) => q.idx <= r.curIdx).pop();
    if (h && h !== this._lastHint) { this._lastHint = h; this.ui.hint(h.text); }
  }

  _startFall() {
    const r = this.run;
    r.falls++; r.lives = Math.max(0, 3 - r.falls);
    this.state = 'falling'; this.fallT = 0;
    this.audio.play('fall'); this.haptic('heavy');
    this.ui.loseLife(r.lives);
  }
  _falling(dt) {
    this.fallT += dt;
    const b = this.body;
    b.vel.y = Math.max(-30, b.vel.y - 30 * dt); b.pos.y += b.vel.y * dt; // keep falling, no collision
    if (this.fallT > 0.9) {
      if (this.run.lives <= 0) { this._fail(); return; }
      this.ui.flash();
      b.spawnAt(this.run.respawn);
      this.course.restoreCrumbled();
      this.run.curIdx = this.run.lastGroundIdx = this.run.respawnIdx;
      this._lastTop = this.run.respawn.y;
      this.camYawOff = 0;
      this.state = 'play';
      this.controls.reset();
    }
  }

  _startWin() {
    const r = this.run, n = this.floor, def = FLOORS[n - 1];
    this.state = 'win'; this.winT = 0;
    this.controls.setHidden(true);
    this.squire.celebrate = 1;
    this.body.vel.x = this.body.vel.z = 0;
    this.slowmo = 0.35;
    this.audio.play('victory'); this.haptic('heavy');
    this.fx.summit(this._w(this.body.pos.x, this.body.pos.y + 2.5, this.body.pos.z));
    if (n === FLOOR_COUNT && this.view.cup) {
      // Wren lifts the Sun Cup
      const cup = this.view.cup;
      cup.parent = this.squire.arms[1].elbow;
      cup.position.set(0, -0.1, 0.05); cup.rotation.set(Math.PI, 0, 0); cup.scaling.setAll(0.42);
      this.squire.holdingCup = cup; this.cupHeld = true;
    }
    const time = r.time;
    const rec = this.save.recordClimb(n, time, def.par, r.falls, r.coins);
    this.lastResult = { win: true, floor: n, time, par: def.par, falls: r.falls, coins: r.coins, total: this.level.coins.length, seals: sealsFor(time, def.par, r.falls), newBest: rec.newBest, prevBest: rec.prevBest, last: n === FLOOR_COUNT, purse: this.save.data.purse };
  }
  _win(dt, raw) {
    this.winT += raw;
    if (this.winT > 0.7) this.slowmo = Math.min(1, this.slowmo + raw * 1.5);
    const b = this.body;
    b.vel.x = b.vel.z = 0;
    if (this.winT > 1.5 && this.state === 'win') {
      this.state = 'result';
      this.ui.result(this.lastResult);
      this.audio.setIntensity(0.2);
    }
  }
  _fail() {
    const r = this.run, n = this.floor;
    this.state = 'result';
    this.controls.setHidden(true);
    this.audio.play('fail');
    this.body.spawnAt(r.respawn);
    this.squire.celebrate = 1; this._defeat = true;
    this.lastResult = { win: false, floor: n, time: r.time, falls: r.falls, coins: r.coins, total: this.level.coins.length, reached: Math.round(clamp(r.respawn.z / this.level.length, 0, 1) * 100) };
    this.ui.result(this.lastResult);
  }

  _intro(dt) {
    this.introT += dt;
    if (this.introT > 2.6) this._beginPlay();
  }

  // ---------------- squire / camera ----------------
  _w(x, y, z, out) { return toWorld(x, y, z, this.angle0, out); }

  _syncSquire(dt) {
    const b = this.body, sq = this.squire;
    const p = this._w(b.pos.x, b.pos.y, b.pos.z);
    sq.root.position.copyFrom(p);
    const th = towerAngle(b.pos.z, this.angle0), f = frameAt(th);
    // facing in tower space (atan2(x, z)) -> world direction
    const fx = Math.sin(b.facing), fz = Math.cos(b.facing);
    const dir = f.n.scale(fx).add(f.t.scale(fz));
    let yaw = Math.atan2(dir.x, dir.z);
    if (this.state === 'menu' || this.state === 'result' || this.state === 'win') {
      // turn to face the camera a little
      const toCam = this.camera.position.subtract(p); yaw = Math.atan2(toCam.x, toCam.z) - (this.state === 'menu' ? 0.5 : 0.2);
    }
    sq.root.rotation.y += ((yaw - sq.root.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 14);
    sq.update(dt, {
      speed: b.moveSpeed ?? Math.hypot(b.vel.x, b.vel.z), grounded: b.grounded || this.state === 'menu' || this.state === 'result', vy: b.vel.y,
      climbing: !!b.climbing, climbVel: b.vel.y, sprint: this.controls.sprint && this.state === 'play', bump: b.bumpEvent, landed: b.landedEvent, landSpeed: b.landSpeed,
      dist: b.dist, defeat: !!this._defeat && this.state === 'result', facing: sq.root.rotation.y,
    });
    if (this.state !== 'result') this._defeat = false;
  }

  _camera(dt) {
    const b = this.body, cam = this.camera;
    let tgt, pos;
    const P = this._w(b.pos.x, b.pos.y, b.pos.z);
    if (this.state === 'menu' && this.menuView === 'wardrobe') {
      const th = towerAngle(b.pos.z, this.angle0), f = frameAt(th);
      pos = P.add(f.n.scale(3.6)).add(f.t.scale(1.2)).add(new Vector3(0, 1.3, 0));
      tgt = P.add(new Vector3(0, 0.85, 0)).add(f.t.scale(-1.6));
    } else if (this.state === 'menu') {
      // slow drift around Wren, framed right of centre (the banner hangs on the left)
      const a = Math.sin(this.time * 0.1) * 0.06 + 1.0;
      const th = towerAngle(b.pos.z, this.angle0), f = frameAt(th);
      pos = P.add(f.n.scale(Math.cos(a) * 6.8 + 1.2)).add(f.t.scale(Math.sin(a) * 6.8)).add(new Vector3(0, 1.0 + Math.sin(this.time * 0.2) * 0.15, 0));
      tgt = P.add(new Vector3(0, 2.4, 0)).add(f.t.scale(-1.0)).add(f.n.scale(2.6));
    } else if (this.state === 'intro') {
      // swoop down from a wide shot of the floor to Wren, staying outside the tower (cylindrical path)
      const k = clamp(this.introT / 2.4, 0, 1), e = k * k * (3 - 2 * k);
      const zMid = Math.min(this.level.length * 0.45, b.pos.z + 26);
      const th0 = towerAngle(zMid, this.angle0), th1 = towerAngle(b.pos.z + 0.9, this.angle0);
      const th = th0 + (th1 - th0) * e;
      const rad = (TOWER_R + 34) + ((TOWER_R + b.pos.x * 0.6 + 7.6) - (TOWER_R + 34)) * e;
      const y = (this.level.topY + 9) + ((b.pos.y + 2.9) - (this.level.topY + 9)) * e;
      pos = new Vector3(Math.sin(th) * rad, y, Math.cos(th) * rad);
      const tth = th0 + (th1 - th0) * Math.min(1, e * 1.1), trad = TOWER_R * (1 - e) + (TOWER_R + b.pos.x * 0.6) * e;
      tgt = new Vector3(Math.sin(tth) * trad, (this.level.base + 5) * (1 - e) + (b.pos.y + 1.1) * e, Math.cos(tth) * trad);
    } else if (this.state === 'result' || this.state === 'win') {
      const th = towerAngle(b.pos.z, this.angle0), f = frameAt(th);
      const a = 0.55 + Math.min(1, (this.winT || 0)) * 0.15;
      pos = P.add(f.n.scale(Math.cos(a) * 6)).add(f.t.scale(Math.sin(a) * 6)).add(new Vector3(0, 1.6, 0));
      tgt = P.add(new Vector3(0, 1.1, 0)).add(f.t.scale(this.state === 'result' && this.lastResult && this.lastResult.win ? 1.3 : 0));
    } else {
      const ahead = clamp(b.vel.z * 0.22, -1.2, 2.2) + 0.9;
      this._ahead = (this._ahead ?? ahead) + (ahead - (this._ahead ?? ahead)) * damp(2.5, dt);
      const th = towerAngle(b.pos.z + this._ahead, this.angle0), f = frameAt(th);
      const a = this.camYawOff, D = 7.6;
      const focusY = b.climbing ? b.pos.y + 0.5 : (this.state === 'falling' ? this.run.respawn.y : b.pos.y);
      const F = this._w(b.pos.x * 0.6, focusY, b.pos.z + this._ahead);
      pos = F.add(f.n.scale(Math.cos(a) * D)).add(f.t.scale(Math.sin(a) * D)).add(new Vector3(0, 2.9 + this.camPitch, 0));
      tgt = F.add(new Vector3(0, 1.1 + this.camPitch * 0.25, 0));
    }
    const k = this.state === 'intro' ? 1 : damp(this.state === 'play' ? 6 : 3, dt);
    if (this._snapCam) { this.camPos.copyFrom(pos); this.camTgt.copyFrom(tgt); this._snapCam = false; }
    this.camPos.addInPlace(pos.subtract(this.camPos).scale(k));
    this.camTgt.addInPlace(tgt.subtract(this.camTgt).scale(this.state === 'intro' ? 1 : damp(8, dt)));
    cam.position.copyFrom(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6);
      const s = this.shake * 0.35;
      cam.position.addInPlaceFromFloats((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    cam.setTarget(this.camTgt);
  }

  _sun() {
    // the shadow box follows the camera's focus
    const sun = this.env.sun, c = this.camTgt;
    sun.position.copyFrom(c.subtract(this.env.sunDir.scale(40)));
  }

  _project(wp) {
    const eng = this.engine;
    const v = Vector3.Project(wp, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(eng.getRenderWidth(), eng.getRenderHeight()));
    const sc = eng.getHardwareScalingLevel();
    return { x: v.x * sc, y: v.y * sc };
  }

  hudData(full = false) {
    const r = this.run, L = this.level;
    return {
      full, floor: this.floor, name: FLOORS[this.floor - 1].name, lives: r ? r.lives : 3, time: r ? r.time : 0, coins: r ? r.coins : 0, total: L.coins.length,
      progress: r ? clamp(this.body.pos.z / L.length, 0, 1) : 0,
      checkpoints: this.course.checkpoints.map((cp) => ({ at: clamp(cp.z / L.length, 0, 1), on: cp.active })),
      par: FLOORS[this.floor - 1].par,
    };
  }
  _hudTick(dt) {
    this._hudT = (this._hudT || 0) + dt;
    if (this._hudT > 0.1) { this._hudT = 0; this.ui.updateHud(this.hudData()); }
  }

  haptic(kind) {
    if (!this.save.settings.haptics || !Capacitor.isNativePlatform()) return;
    const style = kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    Haptics.impact({ style }).catch(() => {});
  }

  // ---------------- test hooks ----------------
  debugState() {
    const b = this.body, r = this.run;
    return {
      state: this.state, floor: this.floor, quality: this.quality, camYaw: this.camYaw(), camYawOff: this.camYawOff,
      pos: { x: b.pos.x, y: b.pos.y, z: b.pos.z }, grounded: b.grounded, climbing: !!b.climbing,
      idx: r ? r.curIdx : 0, time: r ? r.time : 0, falls: r ? r.falls : 0, coins: r ? r.coins : 0, lives: r ? r.lives : 3,
      length: this.level.length, activeMeshes: this.scene.getActiveMeshes().length, drawCalls: this._inst ? this._inst.drawCallsCounter.current : undefined,
      frameMs: this._inst ? +this._inst.frameTimeCounter.lastSecAverage.toFixed(2) : undefined,
    };
  }
  autoStick() { return autoInput(this.course, this.body, this.run, this.camYaw()); }
}

// Stick tiers (GTA/RDR style): the first half of the stick is a calm walk (top ~1.5 m/s), the rest
// ramps from a jog to the full run, so a light touch never plays a running gait.
function stickTiers(mv, walkShare) {
  const m = Math.min(1, Math.hypot(mv.x, mv.y));
  if (m <= 0.08) return { x: 0, y: 0 };
  const k = m < 0.55 ? (m - 0.08) / 0.47 * walkShare : walkShare + (1 - walkShare) * Math.min(1, (m - 0.55) / 0.4);
  return { x: mv.x / m * k, y: mv.y / m * k };
}
