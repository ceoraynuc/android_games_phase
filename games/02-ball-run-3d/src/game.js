import {
  Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, ShadowGenerator, UniversalCamera,
  ParticleSystem, DefaultRenderingPipeline, ImageProcessingConfiguration, ColorCurves, Matrix, Quaternion,
} from '@babylonjs/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { World, makeParticleTextures } from './world.js';
import { BallView } from './ball.js';
import { buildLevel, LEVEL_COUNT, starsFor, MOODS } from './levels.js';
import { Course, Ball, stepBall, checkTriggers, nearestPathIdx, P } from './physics.js';
import { makePilot, autoInput } from './autopilot.js';
import { SKINS } from './skins.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const C4 = (h, a = 1) => { const c = Color3.FromHexString(h); return new Color4(c.r, c.g, c.b, a); };

export class Game {
  constructor(engine, ui, audio, controls, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.controls = controls; this.save = save;
    this.state = 'boot';
    this.world = null; this.level = null; this.levelNum = 1;
    this.camYaw = 0; this.lookYaw = 0; this.lookIdle = 0; this.camPitch = 0.3;
    this.acc = 0; this.trauma = 0; this.timeScale = 1; this.slowT = 0; this.fovKick = 0;
    this.ball = new Ball();
    this.course = null;
    this.run = null;
    this._setupScene();
    this.ui.onPause = () => this.pause();
    window.__game = this; // test/debug hook (used by the automated browser test)
  }

  // ---------- scene ----------
  _setupScene() {
    const scene = new Scene(this.engine);
    this.scene = scene;
    scene.clearColor = new Color4(0.027, 0.035, 0.06, 1);
    scene.ambientColor = new Color3(0.12, 0.14, 0.18);
    scene.skipPointerMovePicking = true;
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.2; ip.contrast = 1.1;

    const cam = new UniversalCamera('cam', v3(0, 4, -8), scene);
    cam.minZ = 0.1; cam.maxZ = 3000; cam.fov = 0.95;
    cam.inputs.clear();
    this.camera = cam; this.camPos = cam.position.clone(); this.camTarget = v3(0, 0.5, 0);

    const hemi = new HemisphericLight('hemi', v3(0.1, 1, -0.2), scene);
    hemi.intensity = 0.55; hemi.specular = Color3.Black();
    this.hemi = hemi;
    const sun = new DirectionalLight('sun', v3(-0.35, -1, 0.5).normalize(), scene);
    sun.intensity = 0.85; sun.diffuse = Color3.FromHexString('#c8d4ff'); sun.specular = Color3.FromHexString('#9fb4d8');
    sun.position = v3(20, 40, -20);
    sun.shadowFrustumSize = 30; sun.shadowMinZ = 1; sun.shadowMaxZ = 120; sun.autoUpdateExtends = false;
    this.sun = sun;
    const rim = new DirectionalLight('rim', v3(0.2, -0.3, -1).normalize(), scene);
    rim.intensity = 0.9; // city glow ahead of the camera: wet sheen on the road
    this.rim = rim;
    const sg = new ShadowGenerator(1024, sun);
    sg.usePercentageCloserFiltering = true; sg.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    sg.bias = 0.002; sg.normalBias = 0.02; sg.setDarkness(0.45);
    this.shadowGen = sg;
    this.pipe = null;
    this.ptex = makeParticleTextures(scene);
    this._makeFx();
    scene.onBeforeRenderObservable.add(() => this._frame());
  }

  _makePipeline() {
    if (this.pipe) return;
    const p = new DefaultRenderingPipeline('pipe', true, this.scene, [this.camera]);
    p.samples = 1;
    p.fxaaEnabled = true;
    p.bloomEnabled = false; // the glow layer handles neon; bloom would smear gems
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.2; ip.contrast = 1.12;
    ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteStretch = 0.3; ip.vignetteColor = new Color4(0, 0, 0.02, 0); ip.vignetteCameraFov = 0.9;
    const cc = new ColorCurves(); cc.globalSaturation = 8; cc.shadowsHue = 215; cc.shadowsDensity = 18; cc.shadowsSaturation = 25; cc.highlightsHue = 35; cc.highlightsDensity = 10; cc.highlightsSaturation = 20;
    ip.colorCurvesEnabled = true; ip.colorCurves = cc;
    p.chromaticAberrationEnabled = true; p.chromaticAberration.aberrationAmount = 0;
    this.pipe = p;
  }

  _makeFx() {
    const s = this.scene, T = this.ptex;
    const mk = (name, cap, tex, c1, c2, size, life, power, grav, blend = ParticleSystem.BLENDMODE_ADD) => {
      const ps = new ParticleSystem(name, cap, s);
      ps.particleTexture = tex; ps.emitter = v3(0, -999, 0);
      ps.color1 = c1; ps.color2 = c2; ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
      ps.minSize = size[0]; ps.maxSize = size[1]; ps.minLifeTime = life[0]; ps.maxLifeTime = life[1];
      ps.direction1 = v3(-1, 1, -1); ps.direction2 = v3(1, 2, 1);
      ps.minEmitPower = power[0]; ps.maxEmitPower = power[1]; ps.gravity = v3(0, grav, 0);
      ps.emitRate = 0; ps.blendMode = blend; ps.manualEmitCount = 0;
      ps.minEmitBox = v3(-0.1, -0.1, -0.1); ps.maxEmitBox = v3(0.1, 0.1, 0.1);
      ps.minAngularSpeed = -4; ps.maxAngularSpeed = 4;
      ps.start();
      return ps;
    };
    this.fx = {
      gem: mk('fxGem', 160, T.star, C4('#e8fbff'), C4('#29e1ff'), [0.2, 0.5], [0.3, 0.6], [2, 5], -5),
      gem2: mk('fxGem2', 60, T.ring, C4('#e8fbff', 0.9), C4('#29e1ff', 0.6), [0.6, 1.1], [0.25, 0.35], [0.1, 0.3], 0),
      dust: mk('fxDust', 120, T.dot, C4('#b8c6d8', 0.4), C4('#5d6878', 0.2), [0.3, 0.7], [0.3, 0.6], [1.5, 3.5], 0.4, ParticleSystem.BLENDMODE_STANDARD),
      boost: mk('fxBoost', 160, T.streak, C4('#e8fbff'), C4('#29e1ff'), [0.12, 0.3], [0.25, 0.5], [6, 12], 0),
      spark: mk('fxSpark', 120, T.star, C4('#fff2d0'), C4('#ffaa33'), [0.15, 0.4], [0.2, 0.5], [5, 10], -12),
      cp: mk('fxCp', 200, T.star, C4('#e8fbff'), C4('#29e1ff'), [0.25, 0.6], [0.6, 1.2], [5, 9], -3),
      conf1: mk('fxConf1', 200, T.streak, C4('#fff2d0'), C4('#ffaa33'), [0.15, 0.32], [1.6, 2.8], [8, 14], -8, ParticleSystem.BLENDMODE_STANDARD),
      conf2: mk('fxConf2', 200, T.streak, C4('#e8fbff'), C4('#29e1ff'), [0.15, 0.32], [1.6, 2.8], [8, 14], -8, ParticleSystem.BLENDMODE_STANDARD),
      bounce: mk('fxBounce', 100, T.star, C4('#ffd0d6'), C4('#ff2e4c'), [0.25, 0.5], [0.3, 0.6], [4, 8], -6),
      poof: mk('fxPoof', 80, T.dot, C4('#ffffff', 0.8), C4('#29e1ff', 0.4), [0.5, 1.2], [0.4, 0.8], [1, 3], 0),
    };
    this.fx.dust.direction1 = v3(-1, 0.1, -1); this.fx.dust.direction2 = v3(1, 0.5, 1);
    this.fx.dust.addSizeGradient(0, 0.5); this.fx.dust.addSizeGradient(1, 1.6);
    this.fx.gem2.addSizeGradient(0, 0.3); this.fx.gem2.addSizeGradient(1, 2.2);
    this.fx.boost.isBillboardBased = true; this.fx.boost.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    this.fx.spark.billboardMode = ParticleSystem.BILLBOARDMODE_ALL;
    this.fx.cp.direction1 = v3(-1, 0.4, -1); this.fx.cp.direction2 = v3(1, 1.6, 1);
    for (const k of ['conf1', 'conf2']) { this.fx[k].direction1 = v3(-1, 2, -1); this.fx[k].direction2 = v3(1, 3, 1); }
    // speed streaks around the camera when fast
    const sl = mk('fxLines', 120, T.streak, C4('#ffffff', 0.5), C4('#29e1ff', 0.3), [0.06, 0.12], [0.2, 0.35], [20, 30], 0);
    sl.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    sl.minScaleY = 6; sl.maxScaleY = 12;
    sl.minEmitBox = v3(-4, -2.5, 0); sl.maxEmitBox = v3(4, 2.5, 2);
    this.fx.lines = sl;
    // sparks rolling at high speed
    const rs = mk('fxRoll', 80, T.dot, C4('#fff2d0', 0.9), C4('#ffaa33', 0.6), [0.06, 0.14], [0.15, 0.3], [1, 3], -6);
    rs.direction1 = v3(-0.5, 0.6, -1); rs.direction2 = v3(0.5, 1.2, -1);
    this.fx.roll = rs;
  }

  burst(name, pos, count) {
    const ps = this.fx[name];
    ps.emitter = new Vector3(pos.x, pos.y, pos.z);
    ps.manualEmitCount = Math.round(count * (this.save.settings.graphics === 'low' ? 0.5 : 1));
  }

  async boot(onProgress) {
    onProgress(0.4);
    this.loadLevel(this.nextLevel());
    this.ballView = new BallView(this.scene, this.shadowGen, this.world.S.probe, this.ptex.dot);
    this.ballView.setSkin(this.save.data.skin);
    onProgress(0.8);
    this.applyQuality();
  }

  applyQuality() {
    // Low: 0.75x CSS pixels, no glow/rain/shadows · Medium (default): 1x CSS pixels, glow, rain,
    // blob shadow · High: up to 1.5x, real shadows and the post pipeline. Never 2x.
    let q = this.save.settings.graphics;
    if (q !== 'low' && q !== 'high') q = 'medium';
    const high = q === 'high';
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(high ? 1 / Math.max(1, Math.min(dpr, 1.5)) : q === 'low' ? 1.35 : 1);
    this.sun.shadowEnabled = high;
    if (high) this._makePipeline();
    else if (this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (this.world) this.world.setQuality(q);
    this.controls.setLayout(this.save.settings.ctlSize ?? 1, this.save.settings.ctlAlpha ?? 0.85);
    this.controls.setTilt(!!this.save.settings.tilt);
  }

  haptic(kind) {
    if (!this.save.settings.haptics) return;
    const now = performance.now();
    if (kind === 'light' && now - (this._hapT || 0) < 60) return;
    this._hapT = now;
    const style = kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    try {
      if (Capacitor.isNativePlatform()) Haptics.impact({ style }).catch(() => {});
      else if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(kind === 'heavy' ? 60 : kind === 'medium' ? 25 : 10);
    } catch (e) { /* no haptics */ }
  }

  // ---------- level loading ----------
  loadLevel(n) {
    if (this.world) { this.world.dispose(); this.world = null; }
    this.levelNum = n;
    this.level = buildLevel(n);
    this.course = new Course(this.level);
    this.world = new World(this.scene, this.level, this.save.settings.graphics === 'low' || this.save.settings.graphics === 'high' ? this.save.settings.graphics : 'medium', this.shadowGen);
    const M = MOODS[this.level.mood];
    this.hemi.diffuse = Color3.FromHexString(M.hemi); this.hemi.groundColor = Color3.FromHexString(M.ground);
    this.rim.diffuse = Color3.FromHexString(M.sun).scale(0.6); this.rim.specular = Color3.FromHexString(M.sun);
    if (this.ballView) { this.applyQuality(); }
    this.pilot = makePilot();
  }

  nextLevel() {
    for (let n = 1; n <= this.save.data.unlocked; n++) if (this.save.bestTime(n) === undefined) return n;
    return Math.min(this.save.data.unlocked, LEVEL_COUNT);
  }

  _resetBall(at) {
    this.ball.reset({ x: at.x, y: at.y, z: at.z });
    this.ballView.place(at);
    this.camYaw = at.h || 0; this.lookYaw = 0;
    this.pilot = makePilot();
    this.pilot.idx = nearestPathIdx(this.level, at, 0, 0, this.level.path.length);
    this._snapCam = true;
  }

  // ---------- menus ----------
  _menuWorld(n) {
    if (!this.world || this.levelNum !== n || this._menuDirty) { this.loadLevel(n); this._menuDirty = false; }
    this.course = new Course(this.level);
    this.world.resetGems(this.course);
    this._resetBall(this.level.spawn);
    this.ballView.setVisible(true);
    this.attract = true;
  }

  showMenu() {
    this.state = 'menu';
    this.timeScale = 1;
    this.controls.unmount();
    this._menuWorld(this.nextLevel());
    this.audio.startMusic('menu');
    this.audio.setRoll(0);
    this.ui.mainMenu(this.save, {
      nextLevel: this.nextLevel(),
      play: () => this.start(this.nextLevel()),
      levels: () => this.showLevels(),
      shop: () => this.showShop(),
      settings: () => this.showSettings(() => this.showMenu()),
      howto: () => this.ui.howTo(() => this.showMenu()),
      toggleSound: () => { const on = !(this.save.settings.music || this.save.settings.sfx); this.save.setSetting('music', on); this.save.setSetting('sfx', on); this.audio.applySettings(); return on; },
    });
  }

  showLevels() {
    this.state = 'levels';
    this.ui.levelSelect(this.save, { back: () => this.showMenu(), start: (n) => this.start(n) });
  }

  showShop() {
    this.state = 'shop';
    this.attract = false;
    this.course = new Course(this.level);
    this._resetBall({ ...this.level.spawn, z: this.level.spawn.z + 4 });
    for (const g of this.world.gemInst) g.m.setEnabled(false); // clean stage for the ball
    const refresh = () => this.ui.shop(this.save, {
      back: () => { this.ballView.setSkin(this.save.data.skin); this.showMenu(); },
      preview: (id) => this.ballView.setSkin(id),
      buy: (s) => { const ok = this.save.buy(s); if (ok) { this.audio.cheer(); this.ballView.setSkin(s.id); this.burst('conf1', this.ball.p, 60); this.burst('conf2', this.ball.p, 60); } return ok; },
      equip: (id) => { this.save.equip(id); this.ballView.setSkin(id); this.audio.click(); },
    });
    refresh();
  }

  showSettings(back) {
    const prev = this.state;
    this.state = this.state === 'paused' ? 'paused' : 'settings';
    this.ui.settings(this.save, {
      back: () => { if (prev === 'paused') this.state = 'paused'; back(); },
      changed: (k) => {
        if (k === 'music' || k === 'sfx') this.audio.applySettings();
        if (k === 'graphics' || k === 'ctlSize' || k === 'ctlAlpha' || k === 'tilt') this.applyQuality();
      },
      reset: () => { this.save.reset(); this._menuDirty = true; this.ballView.setSkin(this.save.data.skin); },
    });
  }

  // ---------- play ----------
  start(n) {
    this.ui.clear();
    this.attract = false;
    this.loadLevel(n);
    this.course = new Course(this.level);
    this.world.resetGems(this.course);
    this.run = { time: 0, gems: 0, cp: 0, falls: 0, respawn: { ...this.level.spawn }, finished: false, maxCombo: 0 };
    this._resetBall(this.level.spawn);
    this.ballView.setVisible(true);
    this.audio.startMusic('game');
    this.controls.unmount();
    // flyover intro (first time a level is played, skippable)
    if (!this.save.bestTime(n) && !this._noIntro) {
      this.state = 'intro';
      this.introT = 0;
      this.ui.intro(this.level, () => this._afterIntro());
    } else this._afterIntro();
  }

  _afterIntro() {
    if (this.state !== 'intro' && this.state !== 'menu' && this.state !== 'levels' && this.state !== 'victory' && this.state !== 'fail' && this.state !== 'paused' && this.state !== 'boot') { /* fallthrough */ }
    this._snapCam = true;
    if (this.levelNum === 1 && !this.save.data.tutorialDone) {
      this.state = 'tutorial';
      this.ui.tutorial(() => { this.save.data.tutorialDone = true; this.save.persist(); this._countdown(); });
    } else this._countdown();
  }

  _countdown() {
    this.state = 'countdown';
    this.controls.mount();
    this.ui.hud(this.level, this.save);
    this.ui.hint(this.level.idea, this._hintFor(this.levelNum));
    this.countT = 3;
    this._lastBeep = 4;
  }

  _hintFor(n) {
    return [
      'Drag the left half to roll. Cyan arrows boost you.',
      'Tap jump just before the edge, hold it for more height.',
      'Amber ramps launch you, so keep your speed up.',
      'Steel bridges are narrow: small, gentle moves.',
      'Take the boost first, then the long gaps.',
      'Wait for the red arm to swing away, or jump it.',
      'Ride the mag-lev sleds and jump when they line up.',
      'Red launch pads throw you up to the next deck.',
      'Ease off the stick before tight bends.',
      'Slip past the crushers when they slide away.',
      'Glass coolant lanes are slippery, so steer early.',
      'Cracked panels drop away: keep rolling.',
      'Everything at once. Stay smooth.',
      'Narrow and fast. Splits save your place.',
      'Final track. Go for a perfect run.',
    ][n - 1];
  }

  pause() {
    if (this.state !== 'playing' && this.state !== 'countdown' && this.state !== 'respawn') return;
    this.prevState = this.state;
    this.state = 'paused';
    this.audio.setRoll(0);
    this.controls.setHidden(true);
    this.ui.pause(this.level, this.run, {
      resume: () => this.resume(),
      restart: () => this.start(this.levelNum),
      settings: () => this.showSettings(() => { this.ui.hud(this.level, this.save); this.pause2(); }),
      menu: () => this.showMenu(),
    });
  }

  pause2() { this.state = this.prevState; this.pause(); }

  resume() {
    if (this.state !== 'paused') return;
    this.ui.closePause();
    this.controls.setHidden(false);
    this.controls.reset();
    this.state = this.prevState === 'respawn' ? 'respawn' : this.prevState || 'playing';
  }

  onAppPause() { if (this.state === 'playing' || this.state === 'countdown') this.pause(); this.audio.appPause(); }
  onAppResume() { this.audio.appResume(); }

  onBack() {
    switch (this.state) {
      case 'playing': case 'countdown': case 'respawn': this.pause(); return true;
      case 'paused': this.resume(); return true;
      case 'levels': case 'settings': case 'shop': this.showMenu(); return true;
      case 'intro': this.ui.skipIntro(); return true;
      case 'victory': case 'fail': this.showMenu(); return true;
      case 'menu': return false;
      default: return true;
    }
  }

  // ---------- per-frame ----------
  _frame() {
    if (!this.world) return;
    let dt = Math.min(this.engine.getDeltaTime() / 1000, 0.05);
    if (this._fixedDt) dt = this._fixedDt; // deterministic capture mode
    this.fps = this.engine.getFps();
    const st = this.state;
    // slow-mo
    if (this.slowT > 0) { this.slowT -= dt; this.timeScale += (0.3 - this.timeScale) * Math.min(1, dt * 10); }
    else this.timeScale += (1 - this.timeScale) * Math.min(1, dt * 4);
    const sdt = dt * this.timeScale;

    if (st === 'countdown') {
      this.countT -= dt;
      const k = Math.ceil(this.countT);
      if (k !== this._lastBeep && k >= 1) { this._lastBeep = k; this.ui.count(k); this.audio.beep(false); }
      if (this.countT <= 0) { this.state = 'playing'; this.ui.count('GO!'); this.audio.beep(true); this.haptic('medium'); }
    }
    const simulate = st === 'playing' || st === 'respawn' || st === 'victory' || (this.attract && (st === 'menu' || st === 'levels' || st === 'settings')) || st === 'shop' || st === 'countdown' || st === 'intro' || st === 'tutorial';
    if (simulate) {
      this.acc += sdt;
      let steps = 0;
      while (this.acc >= P.DT && steps < 8) {
        this.acc -= P.DT; steps++;
        this._step(P.DT);
      }
      if (steps >= 8) this.acc = 0;
    }
    if (st === 'playing') {
      this.run.time += sdt;
      if (this.run.time >= this.level.limit) this._timeUp();
    }
    if (st === 'respawn') { this.respawnT -= dt; if (this.respawnT <= 0) this._respawn(); }
    if (st === 'victory') {
      const t0 = this.victoryT; this.victoryT += dt;
      // celebration: two happy hops past the finish line
      for (const at of [0.35, 1.0]) if (t0 < at && this.victoryT >= at && this.ball.grounded) { this.ball.v.y = 8.5 - at * 2; this.ballView.impact(-0.8); this.audio.jump(); this.burst('gem', this.ball.p, 20); }
    }
    this._updateVisuals(dt, sdt);
    this._updateCamera(dt);
    if (this.run && (st === 'playing' || st === 'respawn' || st === 'countdown')) {
      const idx = this.pilot.idx;
      this.ui.updateHud(this.run, this.level, idx / (this.level.path.length - 1), this.ball.speed(), this.ball.boostT > 0);
    }
  }

  _input() {
    const st = this.state;
    if (this.attract || st === 'victory') {
      // attract mode in menus (and the victory roll-out): the autopilot rolls the ball
      const ai = autoInput(this.ball, this.course, this.pilot, P.DT);
      if (st === 'victory') {
        // brake to a stop just past the finish line
        const v = this.ball.v, sp = Math.hypot(v.x, v.z);
        return sp > 0.6 ? { x: -v.x / sp, z: -v.z / sp, jump: false, held: false } : { x: 0, z: 0, jump: false, held: false };
      }
      return { x: ai.x, z: ai.z, jump: ai.jump, held: ai.held };
    }
    if (st !== 'playing') return { x: 0, z: 0, jump: false, held: false };
    const m = this.controls.getMove();
    const yaw = this.camYaw + this.lookYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    return { x: rx * m.x + fx * m.y, z: rz * m.x + fz * m.y, jump: this.controls.consumeJump(), held: this.controls.jumpHeld || this.controls.keys.has('Space') };
  }

  _step(dt) {
    const st = this.state;
    this.course.update(dt);
    if (st === 'shop' || st === 'tutorial' || st === 'intro' || st === 'countdown') {
      // ball sits still (a little idle wobble)
      this.ball.v = { x: 0, y: Math.min(0, this.ball.v.y), z: 0 };
      const ev0 = []; stepBall(this.ball, this.course, { x: 0, z: 0 }, dt, ev0);
      return;
    }
    const inp = this._input();
    const ev = [];
    stepBall(this.ball, this.course, inp, dt, ev);
    this.pilot.idx = nearestPathIdx(this.level, this.ball.p, this.pilot.idx, 4, 24);
    if (st === 'playing' || st === 'respawn') checkTriggers(this.ball, this.course, this.run, ev);
    else if (this.attract) {
      const fake = { gems: 0, cp: 9, respawn: this.level.spawn, finished: false };
      checkTriggers(this.ball, this.course, fake, ev);
      if (fake.finished || ev.some((e) => e.type === 'fall')) { this.course = new Course(this.level); this.world.resetGems(this.course); this._resetBall(this.level.spawn); return; }
      for (const e of ev) if (e.type === 'gem') { const i = this.course.gems.findIndex((g) => g.taken && !g._shown); if (i >= 0) { this.course.gems[i]._shown = true; this.world.gemTaken(i); } }
      return;
    }
    this._events(ev);
  }

  _events(ev) {
    const st = this.state;
    for (const e of ev) {
      switch (e.type) {
        case 'jump': this.audio.jump(); this.ballView.impact(-0.6); this.burst('dust', { x: e.x, y: e.y - 0.4, z: e.z }, 8); this.haptic('light'); break;
        case 'land':
          this.ballView.impact(e.k);
          if (e.k > 0.05) { this.audio.land(e.k); this.burst('dust', { x: e.x, y: e.y - 0.45, z: e.z }, 6 + e.k * 18); }
          if (e.k > 0.5) { this.trauma = Math.min(1, this.trauma + e.k * 0.35); this.haptic('medium'); } else if (e.k > 0.1) this.haptic('light');
          break;
        case 'bump': this.audio.clang(e.k * 0.5); this.burst('spark', e, 6); break;
        case 'gem': {
          const i = this.course.gems.findIndex((g) => g.taken && !g._shown);
          if (i >= 0) { this.course.gems[i]._shown = true; this.world.gemTaken(i); }
          this.audio.gem(); this.burst('gem', e, 14); this.burst('gem2', e, 1); this.haptic('light');
          this.ui.popup(this._screen(e), '+1', 'gem');
          break;
        }
        case 'boost':
          this.audio.boost(); this.fovKick = 0.28; this.trauma = Math.min(1, this.trauma + 0.2); this.haptic('medium');
          this.burst('boost', e, 22); this.ui.flash('boost'); this.ui.banner('BOOST!', 'boost');
          break;
        case 'bounce':
          this.audio.spring(); this.ballView.impact(-1); this.burst('bounce', e, 24); this.haptic('medium');
          this.world.jumpPadFired(e.x, e.z); this.fovKick = 0.15;
          break;
        case 'hit':
          this.audio.clang(e.k); this.audio.hit(); this.trauma = Math.min(1, this.trauma + 0.5); this.burst('spark', e, 24); this.haptic('heavy');
          this.ui.flash('hit');
          break;
        case 'crack': this.audio.crack(); break;
        case 'checkpoint':
          this.world.checkpointOn(e.i); this.audio.checkpoint(); this.burst('cp', { x: e.x, y: e.y + 1.5, z: e.z }, 70); this.haptic('medium');
          this.ui.banner('CHECKPOINT!', 'cp'); this.slowT = 0.18;
          break;
        case 'finish': if (st === 'playing') this._victory(); break;
        case 'fall': if (st === 'playing') this._fall(); break;
        default: break;
      }
    }
  }

  _screen(p) {
    const v = Vector3.Project(new Vector3(p.x, p.y, p.z), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(this.engine.getRenderWidth(), this.engine.getRenderHeight()));
    const k = this.engine.getHardwareScalingLevel();
    return { x: v.x * k, y: v.y * k };
  }

  _fall() {
    this.state = 'respawn';
    this.respawnT = 1.0;
    this.run.falls++;
    this.audio.fall();
    this.haptic('heavy');
    this.ui.banner('WHOOPS!', 'fall');
  }

  _respawn() {
    const r = this.run.respawn;
    this.course.resetCrumbles();
    this._resetBall({ x: r.x, y: r.y + 0.3, z: r.z, h: r.h || 0 });
    this.burst('poof', this.ball.p, 30);
    this.audio.whoosh();
    this.controls.reset();
    this.state = 'playing';
  }

  _timeUp() {
    if (this.state !== 'playing') return;
    this.state = 'fail';
    this.audio.setRoll(0);
    this.audio.failure();
    this.haptic('heavy');
    this.controls.unmount();
    this.lastResult = { win: false, time: this.run.time, gems: this.run.gems };
    this.ui.results(false, this.level, { ...this.run, reason: 'time', progress: this.pilot.idx / (this.level.path.length - 1) }, null, {
      retry: () => this.start(this.levelNum), menu: () => this.showMenu(), next: null,
    });
  }

  _victory() {
    this.state = 'victory';
    this.victoryT = 0;
    this.slowT = 0.9;
    this.run.finished = true;
    this.controls.unmount();
    this.audio.victory();
    this.haptic('heavy');
    const F = this.level.finish;
    for (const k of ['conf1', 'conf2']) this.burst(k, { x: F.x, y: F.y + 4.5, z: F.z }, 160);
    const stars = starsFor(this.level, this.run.time, this.run.gems);
    const rec = this.save.recordWin(this.levelNum, this.run.time, this.run.gems, stars, LEVEL_COUNT);
    this.lastResult = { win: true, time: this.run.time, gems: this.run.gems, gemsTotal: this.level.gems.length, stars, newBest: rec.newBest, falls: this.run.falls };
    const n = this.levelNum;
    setTimeout(() => {
      if (this.state !== 'victory') return;
      this.ui.results(true, this.level, this.run, { stars, newBest: rec.newBest, best: this.save.bestTime(n), unlockedSkin: this._newSkin() }, {
        retry: () => this.start(n), menu: () => this.showMenu(), next: n < LEVEL_COUNT ? () => this.start(n + 1) : null,
      });
    }, 1300);
  }

  _newSkin() {
    const s = SKINS.find((k) => !this.save.owns(k.id) && this.save.data.gems >= k.price && this.save.totalStars() >= (k.stars || 0));
    return s ? s.name : null;
  }

  // ---------- visuals ----------
  _updateVisuals(dt, sdt) {
    const b = this.ball, bv = this.ballView;
    bv.node.position.set(b.p.x, b.p.y, b.p.z);
    if (this.state !== 'shop') bv.roll(b.v, sdt, b.grounded);
    else { bv.mesh.rotationQuaternion = Quaternion.RotationAxis(new Vector3(0, 1, 0), dt * 0.9).multiply(bv.mesh.rotationQuaternion); bv.roll({ x: 0, y: 0, z: 0 }, dt, true); }
    const sp = b.speed();
    const playing = this.state === 'playing' || this.state === 'victory' || this.attract;
    bv.setTrail(this.state === 'shop' || sp < 5 ? 0 : Math.min(0.22, (sp - 5) / 80 + (b.boostT > 0 ? 0.12 : 0)));
    // ground blob: under the ball when grounded / just above the track
    if (b.grounded) bv.setBlob(b.p.y - P.R, true, 0);
    else if (b.ground === null) {
      const g = this._groundBelow();
      bv.setBlob(g, g > -1e8, b.p.y - g);
    }
    // rolling audio + sparks
    const playingNow = this.state === 'playing';
    this.audio.setRoll(playingNow && b.grounded ? Math.min(1, sp / 14) : 0, b.onIce);
    this.audio.setDanger(playingNow ? Math.min(1, sp / 20 + (b.boostT > 0 ? 0.4 : 0)) : 0);
    const rs = this.fx.roll;
    if (playing && b.grounded && sp > 10 && this.save.settings.graphics === 'high') { rs.emitter = new Vector3(b.p.x, b.p.y - 0.42, b.p.z); rs.emitRate = (sp - 10) * 10; }
    else rs.emitRate = 0;
    const sl = this.fx.lines;
    if (playing && sp > 13) {
      const f = this.camera.getDirection(Vector3.Forward());
      sl.emitter = this.camera.position.add(f.scale(6));
      sl.direction1 = f.scale(-1); sl.direction2 = f.scale(-1);
      sl.emitRate = (sp - 13) * 9;
    } else sl.emitRate = 0;
    this.world.update(sdt, this.course, this.camera.position, this.camera.getDirection(Vector3.Forward()));
    if (this.pipe) this.pipe.chromaticAberration.aberrationAmount = this.fovKick * 18;
  }

  _groundBelow() {
    // highest track top under the ball (cheap scan of nearby static pieces)
    let best = -1e9;
    const p = this.ball.p;
    for (const q of this.course.pieces) {
      if (q.hazard || q.kind === 'post') continue;
      const c = q.cur;
      if (Math.abs(c.x - p.x) > q.rad + 0.5 || Math.abs(c.z - p.z) > q.rad + 0.5) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      const lx = dx * q.ax.r.x + dz * q.ax.r.z, lz = dx * q.ax.f.x + dz * q.ax.f.z;
      if (Math.abs(lx) > q.hx || Math.abs(lz) > q.hz) continue;
      const top = c.y + q.ax.u.y * q.hy + q.ax.f.y * lz - (q.fallen ? q.dropY : 0);
      if (top < p.y && top > best) best = top;
    }
    return best;
  }

  _updateCamera(dt) {
    const b = this.ball, L = this.level, cam = this.camera;
    const st = this.state;
    if (st === 'intro') { this._introCam(dt); return; }
    const sp = b.speed();
    // desired yaw: the track direction a little ahead, blended with velocity
    const i = this.pilot.idx;
    let hx = 0, hz = 0;
    for (let k = i; k < Math.min(L.path.length, i + 8); k++) { hx += Math.sin(L.path[k].h); hz += Math.cos(L.path[k].h); }
    let want = Math.atan2(hx, hz);
    if (sp > 3 && b.grounded && st !== 'respawn') want += angDiff(want, Math.atan2(b.v.x, b.v.z)) * 0.25;
    if (st === 'shop') want = this.level.spawn.h || 0;
    this.camYaw += angDiff(this.camYaw, want) * Math.min(1, dt * (st === 'shop' ? 60 : 2.6));
    // swipe-look on the right side; eases back when released
    const look = this.controls.consumeLook();
    const sens = 0.006 * (this.save.settings.camSens ?? 1);
    if (look.dx || look.dy) { this.lookYaw += look.dx * sens; this.camPitch = Math.max(0.08, Math.min(0.75, this.camPitch + look.dy * sens * 0.6)); this.lookIdle = 0; }
    else { this.lookIdle += dt; if (this.lookIdle > 1.2) { this.lookYaw *= Math.exp(-dt * 2.5); this.camPitch += (0.3 - this.camPitch) * Math.min(1, dt * 2); } }
    const yaw = this.camYaw + this.lookYaw;
    const menu = this.attract && (st === 'menu' || st === 'levels' || st === 'settings');
    let dist = 5.3 + Math.min(sp, 24) * 0.1, pitch = this.camPitch;
    if (menu) { dist = 6; pitch = 0.2; }
    if (st === 'shop') { dist = 4.4; pitch = 0.05; }
    if (st === 'victory') { dist = 5 + this.victoryT * 0.8; pitch = 0.25 + this.victoryT * 0.05; }
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let target = new Vector3(b.p.x + fx * (st === 'shop' ? 0 : 2.2), b.p.y + (st === 'shop' ? 0.35 : 0.8), b.p.z + fz * (st === 'shop' ? 0 : 2.2));
    let pos = new Vector3(b.p.x - fx * dist * Math.cos(pitch), b.p.y + 0.6 + dist * Math.sin(pitch) + 0.9, b.p.z - fz * dist * Math.cos(pitch));
    if (menu) { const ox = Math.cos(yaw) * 2.6, oz = -Math.sin(yaw) * 2.6; pos.x += ox; pos.z += oz; target.x -= ox * 0.4; target.z -= oz * 0.4; target.y += 0.6; }
    if (st === 'shop') { const rx = Math.cos(yaw), rz = -Math.sin(yaw); target.x += rx * 1.5; target.z += rz * 1.5; target.y -= 1.0; pos.x += rx * 0.6; pos.z += rz * 0.6; pos.y -= 0.7; }
    if (st === 'respawn') { target = new Vector3(b.p.x, Math.max(b.p.y, this.camTarget.y - 6), b.p.z); pos = this.camPos.clone(); }
    if (this._snapCam) { this.camPos.copyFrom(pos); this.camTarget.copyFrom(target); this._snapCam = false; }
    const kp = 1 - Math.exp(-dt * (st === 'respawn' ? 1 : 9)), kt = 1 - Math.exp(-dt * 12);
    this.camPos.addInPlace(pos.subtract(this.camPos).scale(kp));
    this.camTarget.addInPlace(target.subtract(this.camTarget).scale(kt));
    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma * 0.35, t = performance.now() / 1000;
    cam.position.set(this.camPos.x + Math.sin(t * 47) * sh, this.camPos.y + Math.sin(t * 59 + 1) * sh, this.camPos.z + Math.sin(t * 53 + 2) * sh);
    cam.setTarget(this.camTarget);
    // FOV: speed + boost kick
    this.fovKick = Math.max(0, this.fovKick - dt * 0.5);
    const fov = (st === 'shop' ? 0.7 : 0.92) + Math.min(sp, 26) * 0.006 + this.fovKick;
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
    // shadow frustum follows the ball
    this.sun.position.set(b.p.x + 12, b.p.y + 30, b.p.z - 18);
    this.sun.setDirectionToTarget(new Vector3(b.p.x, b.p.y, b.p.z));
  }

  _introCam(dt) {
    const L = this.level, path = L.path;
    this.introT += dt;
    const dur = 3.6;
    const k = Math.min(1, this.introT / dur);
    const e = 1 - Math.pow(1 - k, 2.2);
    // from the finish back to the start, high and sweeping
    const idx = Math.round((1 - e) * (path.length - 1));
    const q = path[Math.max(0, Math.min(path.length - 1, idx))];
    const h = q.h + Math.PI * (1 - e) * 0.6;
    const height = 9 - e * 5.5;
    const pos = new Vector3(q.x - Math.sin(h) * 10 + Math.cos(h) * 6 * (1 - e), q.y + height, q.z - Math.cos(h) * 10);
    const tgt = new Vector3(q.x, q.y + 0.5, q.z);
    if (this.introT < dt * 1.5) { this.camPos.copyFrom(pos); this.camTarget.copyFrom(tgt); }
    this.camPos.addInPlace(pos.subtract(this.camPos).scale(1 - Math.exp(-dt * 5)));
    this.camTarget.addInPlace(tgt.subtract(this.camTarget).scale(1 - Math.exp(-dt * 6)));
    this.camera.position.copyFrom(this.camPos);
    this.camera.setTarget(this.camTarget);
    this.camera.fov += (1.0 - this.camera.fov) * Math.min(1, dt * 3);
    if (k >= 1) this.ui.skipIntro();
  }

  // ---------- test hooks ----------
  debugState() {
    return { state: this.state, pos: { ...this.ball.p }, v: this.ball.speed(), grounded: this.ball.grounded, idx: this.pilot.idx, pathLen: this.level.path.length,
      run: this.run ? { time: this.run.time, gems: this.run.gems, cp: this.run.cp, falls: this.run.falls } : null, fps: this.engine.getFps(), level: this.levelNum };
  }

  // autopilot output expressed as joystick input (x right, y forward) relative to the camera
  getAutoInput() {
    const ai = autoInput(this.ball, this.course, this.pilot, 1 / 60);
    const yaw = this.camYaw + this.lookYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    return { x: ai.x * rx + ai.z * rz, y: ai.x * fx + ai.z * fz, jump: ai.jump };
  }
}
