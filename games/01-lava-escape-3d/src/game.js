import {
  Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, ShadowGenerator, UniversalCamera,
  ParticleSystem, DefaultRenderingPipeline, ImageProcessingConfiguration, Matrix, ColorCurves,
} from '@babylonjs/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { World, makeParticleTextures } from './world.js';
import { Player } from './player.js';
import { buildLevel, LEVEL_COUNT, starsFor, CHAPTERS, chapterOf } from './levels.js';
import { Story, STORY_AFTER, CHAPTER_CARD_AT } from './story.js';
import { autoInput } from './autopilot.js';
import { BIOMES } from './shaders.js';
import { fmtTime } from './ui.js';

const FIXED = 1 / 60;
const v3 = (x, y, z) => new Vector3(x, y, z);

export class Game {
  constructor(engine, ui, audio, controls, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.controls = controls; this.save = save;
    this.state = 'boot';
    this.world = null; this.level = null; this.levelNum = 1;
    this.camYaw = 0; this.camPitch = 0.36; this.camDist = 7.4;
    this.acc = 0; this.trauma = 0; this.timeScale = 1; this.slowT = 0;
    this.lookIdle = 0;
    this._setupScene();
    window.__game = this; // test/debug hook (used by the automated browser test)
  }

  // ---------- scene ----------
  _setupScene() {
    const scene = new Scene(this.engine);
    this.scene = scene;
    scene.clearColor = new Color4(0.16, 0.09, 0.27, 1);
    scene.ambientColor = new Color3(0.3, 0.25, 0.35);
    scene.skipPointerMovePicking = true;
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.25; ip.contrast = 1.18;

    const cam = new UniversalCamera('cam', v3(0, 5, -10), scene);
    cam.minZ = 0.1; cam.maxZ = 2500; cam.fov = 0.92;
    cam.inputs.clear();
    this.camera = cam; this.camPos = cam.position.clone(); this.camTarget = v3(0, 1, 0); this.fov = 0.92;

    const hemi = new HemisphericLight('hemi', v3(0.1, 1, -0.2), scene);
    hemi.intensity = 0.72; hemi.diffuse = Color3.FromHexString('#b8b4ff'); hemi.groundColor = Color3.FromHexString('#ff7a3d');
    hemi.specular = Color3.Black();
    this.hemi = hemi;
    const sun = new DirectionalLight('sun', v3(-0.45, -1, 0.42).normalize(), scene);
    sun.intensity = 1.7; sun.diffuse = Color3.FromHexString('#ffd9a8'); sun.specular = Color3.FromHexString('#ffe7c4');
    sun.position = v3(20, 40, -20);
    sun.shadowFrustumSize = 36; sun.shadowMinZ = 1; sun.shadowMaxZ = 120; sun.autoUpdateExtends = false;
    this.sun = sun;
    const rim = new DirectionalLight('rim', v3(0.3, -0.35, -1).normalize(), scene);
    rim.intensity = 0.55; rim.diffuse = Color3.FromHexString('#9d8cff'); rim.specular = Color3.Black();
    this.rim = rim;
    const sg = new ShadowGenerator(2048, sun);
    sg.usePercentageCloserFiltering = true;
    sg.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    sg.bias = 0.0015; sg.normalBias = 0.02; sg.setDarkness(0.25);
    this.shadowGen = sg;

    // post-processing (High only): FXAA, controlled bloom, ACES grade, vignette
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
    p.bloomEnabled = true; p.bloomThreshold = 1.35; p.bloomWeight = 0.45; p.bloomKernel = 64; p.bloomScale = 0.5;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.25; ip.contrast = 1.18;
    ip.vignetteEnabled = true; ip.vignetteWeight = 2.4; ip.vignetteStretch = 0.3; ip.vignetteColor = new Color4(0.16, 0.05, 0.2, 0); ip.vignetteCameraFov = 0.9;
    const cc = new ColorCurves(); cc.globalSaturation = 18; cc.highlightsHue = 40; cc.highlightsDensity = 15; cc.highlightsSaturation = 20;
    ip.colorCurvesEnabled = true; ip.colorCurves = cc;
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
    const C = (h, a = 1) => { const c = Color3.FromHexString(h); return new Color4(c.r, c.g, c.b, a); };
    this.fx = {
      coin: mk('fxCoin', 120, T.star, C('#fffbd0'), C('#5fd8ff'), [0.2, 0.5], [0.25, 0.55], [2, 5], -6),
      gem: mk('fxGem', 120, T.star, C('#c8fbff'), C('#4fa8ff'), [0.25, 0.6], [0.4, 0.8], [2, 6], -4),
      dust: mk('fxDust', 120, T.smoke, C('#fff4e0', 0.7), C('#e8c8b0', 0.4), [0.35, 0.8], [0.35, 0.7], [1.2, 3], 0.5, ParticleSystem.BLENDMODE_STANDARD),
      splash: mk('fxSplash', 120, T.dot, C('#ffb347', 0.9), C('#e8380a', 0.8), [0.15, 0.4], [0.5, 1.0], [5, 10], -20),
      smoke: mk('fxSmoke', 80, T.smoke, C('#5a4060', 0.7), C('#2a1a30', 0.5), [0.8, 1.8], [0.8, 1.6], [1, 3], 2.5, ParticleSystem.BLENDMODE_STANDARD),
      cp: mk('fxCp', 160, T.star, C('#d0fff0'), C('#ffd75e'), [0.25, 0.55], [0.6, 1.2], [4, 8], -3),
      conf1: mk('fxConf1', 150, T.square, C('#ff5fa2'), C('#ffc93c'), [0.15, 0.3], [1.5, 2.6], [7, 13], -8, ParticleSystem.BLENDMODE_STANDARD),
      conf2: mk('fxConf2', 150, T.square, C('#3fa9ff'), C('#3fe0a8'), [0.15, 0.3], [1.5, 2.6], [7, 13], -8, ParticleSystem.BLENDMODE_STANDARD),
      bounce: mk('fxBounce', 80, T.star, C('#ffd0ea'), C('#ff5fa2'), [0.25, 0.5], [0.3, 0.6], [3, 7], -6),
    };
    this.fx.dust.direction1 = v3(-1, 0.2, -1); this.fx.dust.direction2 = v3(1, 0.6, 1);
    this.fx.dust.addSizeGradient(0, 0.6); this.fx.dust.addSizeGradient(1, 1.5);
    this.fx.smoke.addSizeGradient(0, 0.5); this.fx.smoke.addSizeGradient(1, 2);
    this.fx.cp.direction1 = v3(-1, 0.3, -1); this.fx.cp.direction2 = v3(1, 1.5, 1);
    for (const k of ['conf1', 'conf2']) { this.fx[k].direction1 = v3(-1, 2, -1); this.fx[k].direction2 = v3(1, 3, 1); }
    // continuous sprint trail
    const tr = mk('fxTrail', 60, T.smoke, C('#fff4e0', 0.5), C('#f0d0b8', 0.3), [0.3, 0.6], [0.3, 0.5], [0.3, 0.8], 0.6, ParticleSystem.BLENDMODE_STANDARD);
    tr.direction1 = v3(-0.3, 0.3, -0.3); tr.direction2 = v3(0.3, 0.8, 0.3);
    this.fx.trail = tr;
  }

  burst(name, pos, count) {
    const ps = this.fx[name];
    ps.emitter = new Vector3(pos.x, pos.y, pos.z);
    ps.manualEmitCount = Math.round(count * (this.save.settings.graphics === 'low' ? 0.5 : 1));
  }

  async boot(onProgress) {
    this.player = new Player(this.scene, this.shadowGen, this.ptex.dot);
    this.player.blob.material.diffuseTexture = this.world ? this.world.S.blobTex : this.player.blob.material.diffuseTexture;
    onProgress(0.3);
    try { await this.player.load(); } catch (e) { console.warn('hero model failed to load', e); }
    onProgress(0.6);
    this.story = new Story(this);
    try { await this.story.init(); } catch (e) { console.warn('story cast failed to load', e); this.story = null; }
    onProgress(0.8);
    this.applyQuality();
  }

  applyQuality() {
    const high = this.save.settings.graphics === 'high';
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(high ? 1 / Math.min(dpr, 2) : Math.max(1, 1.3 / Math.min(dpr, 1.5)));
    this.sun.shadowEnabled = high;
    if (high) this._makePipeline();
    else if (this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (this.world) this.world.setQuality(high ? 'high' : 'low');
    this.controls.setLayout(this.save.settings.ctlSize ?? 1, this.save.settings.ctlAlpha ?? 0.8);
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

  // ---------- world loading ----------
  loadLevel(n) {
    if (this.world) { this.world.dispose(); this.world = null; }
    this.levelNum = n;
    this.level = buildLevel(n);
    this.world = new World(this.scene, this.level, this.save.settings.graphics, this.shadowGen);
    this.player.blob.material.diffuseTexture = this.world.S.blobTex;
    const B = BIOMES[this.level.biome] || BIOMES[0];
    this.hemi.diffuse = Color3.FromHexString(B.hemi);
    this.applyQuality();
    if (this.story) this.story.setupLevel(n);
  }

  // ---------- menus ----------
  nextLevel() {
    for (let n = 1; n <= this.save.data.unlocked; n++) if (this.save.bestTime(n) === undefined) return n;
    return Math.min(this.save.data.unlocked, LEVEL_COUNT);
  }

  _menuWorld() {
    const n = this.nextLevel();
    if (!this.world || this.levelNum !== n || this._menuDirty) { this.loadLevel(n); this._menuDirty = false; }
    this.player.spawn(this.level.spawn);
    this.player.facing = Math.PI * 0.85;
    this.player.setVisible(true);
    this.world.lavaY = this.level.lavaStart;
    if (this.story) this.story.setupMenu(this.save);
  }

  showMenu() {
    const from = this.state;
    this.state = 'menu';
    this.timeScale = 1;
    this.controls.unmount();
    this.ui.hideHud(); this.ui.removeCountdown();
    if (!['levels', 'settings', 'howto'].includes(from) || !this.world) this._menuWorld();
    this.audio.startMusic('menu');
    this.audio.setDanger(0);
    this.ui.mainMenu(this.save, {
      nextLevel: this.nextLevel(),
      play: () => this.playFromMenu(),
      story: () => this.playStory('opening', () => this.showMenu(), true),
      levels: () => this.showLevels(),
      settings: () => this.showSettings(),
      howto: () => this.showHowto(),
      toggleSound: () => {
        const on = !(this.save.settings.music || this.save.settings.sfx);
        this.save.setSetting('music', on); this.save.setSetting('sfx', on); this.audio.applySettings();
        return on;
      },
    });
    if (from === 'boot' || from === 'victory' || from === 'fail' || from === 'paused') this._menuWaveT = 0.8;
  }

  // ---------- story ----------
  playFromMenu() {
    const n = this.nextLevel();
    if (this.story && !this.save.seen('opening')) this.playStory('opening', () => this.start(n));
    else this.start(n);
  }

  // cutscene in the live scene. Loads the right level world for the scene, then calls done().
  playStory(key, done, replay = false) {
    if (!this.story) { done(); return; }
    this.audio.unlock();
    this.controls.unmount(); this.ui.hideHud(); this.ui.removeCountdown();
    if (key === 'opening') { this.loadLevel(1); this._menuDirty = true; }
    this.state = 'story';
    this.timeScale = 1;
    this.audio.startMusic('menu');
    this.story.stage(key);
    this.story.play(key, () => {
      if (!replay) this.save.markSeen(key);
      if (key === 'opening' || replay) this._menuDirty = true;
      done();
    });
  }

  showLevels() {
    this.state = 'levels';
    this.controls.unmount(); this.ui.hideHud();
    if (!this.world) this._menuWorld();
    this.ui.levelSelect(this.save, { start: (n) => this.start(n), back: () => this.showMenu() });
  }

  showSettings(fromPause = false) {
    this.state = fromPause ? 'pauseSettings' : 'settings';
    this.ui.settings(this.save, {
      change: (k, v) => {
        this.save.setSetting(k, v);
        if (k === 'graphics') { this.applyQuality(); this._menuDirty = true; }
        if (k === 'ctlSize' || k === 'ctlAlpha') this.applyQuality();
        this.audio.applySettings();
      },
      back: () => (fromPause ? this.pause(true) : this.showMenu()),
      reset: () => { this.save.reset(); this._menuDirty = true; },
    }, fromPause);
  }

  showHowto() {
    this.state = 'howto';
    this.ui.howto({ back: () => this.showMenu() });
  }

  // ---------- run lifecycle ----------
  start(n) {
    const cn = CHAPTER_CARD_AT[n];
    if (cn && this.story && !this.save.seen('chapter' + cn)) {
      this.save.markSeen('chapter' + cn);
      this.controls.unmount(); this.ui.hideHud();
      this.state = 'card';
      this.ui.chapterCard(CHAPTERS[cn - 1], () => this.start(n));
      return;
    }
    this._start(n);
  }

  _start(n) {
    this.audio.unlock();
    this.loadLevel(n);
    const L = this.level;
    this.run = {
      time: 0, coins: 0, gems: 0, lives: L.lives, coinsTotal: L.coins.length,
      respawn: { ...L.spawn }, respawnIdx: 0, lavaWait: L.lavaDelay,
      lastGroundIdx: 0, curIdx: 0, fallPlayed: false, dyingT: 0, hintIdx: -1, sprintHinted: false,
    };
    this.world.lavaY = L.lavaStart;
    this.player.spawn(L.spawn);
    this.player.setVisible(true);
    this.camYaw = 0; this.camPitch = 0.36; this.camDist = 7.4; this.timeScale = 1;
    this.ui.clear(); this.ui.hideHud();
    this.controls.unmount();
    this.audio.startMusic('game');
    this.audio.setDanger(0);
    const seen = (this.save.data.introSeen || {})[n];
    if (!seen) {
      this.state = 'intro';
      this.introT = 0;
      this.ui.intro(L, () => this._beginCountdown());
      this.audio.whoosh();
    } else this._beginCountdown();
  }

  _beginCountdown() {
    if (this.state !== 'intro' && this.state !== 'boot' && this.state !== 'menu' && this.state !== 'levels' && this.state !== 'victory' && this.state !== 'fail' && this.state !== 'paused') {
      if (this.state === 'countdown') return;
    }
    const L = this.level;
    if (!this.save.data.introSeen) this.save.data.introSeen = {};
    this.save.data.introSeen[this.levelNum] = true; this.save.persist();
    this.ui.clear();
    this.ui.showHud(L, () => this.pause());
    this.controls.mount();
    this.controls.reset();
    this.controls.setSprint(false);
    this._updateHud();
    this.state = 'countdown';
    this.countT = 0; this.countStep = -1;
    this.camPos.set(L.spawn.x, L.spawn.y + 8, L.spawn.z - 11);
    this.ui.banner(L.name.toUpperCase(), `Level ${L.num} · ${L.tag}`);
    if (this.levelNum === 1 && !this.save.data.tutorialDone) { this.ui.tutorial(); this.save.data.tutorialDone = true; this.save.persist(); }
  }

  pause(fromSettings = false) {
    if (!fromSettings) {
      if (!['playing', 'countdown', 'dying', 'intro'].includes(this.state)) return;
      this.prevState = this.state === 'intro' ? 'countdown-pending' : this.state;
    }
    this.state = 'paused';
    this.controls.reset();
    this.audio.stopMusic();
    this.ui.removeCountdown();
    if (this.ui.hud) this.ui.hud.classList.add('hidden');
    this.controls.setHidden(true);
    this.ui.pause({ ...this.run, coinsTotal: this.world.coins.length }, this.level, {
      resume: () => this.resume(),
      restart: () => this.start(this.levelNum),
      settings: () => this.showSettings(true),
      quit: () => this.showMenu(),
    });
  }

  resume() {
    if (this.state !== 'paused') return;
    this.ui.clear();
    if (this.prevState === 'countdown-pending') { this.state = 'intro'; this._beginCountdown(); this.audio.startMusic('game'); return; }
    if (this.ui.hud) this.ui.hud.classList.remove('hidden');
    this.controls.setHidden(false);
    this.state = this.prevState || 'playing';
    if (this.state === 'countdown') { this.countT = 0; this.countStep = -1; }
    this.audio.startMusic('game');
  }

  onBack() {
    switch (this.state) {
      case 'playing': case 'countdown': case 'dying': case 'intro': this.pause(); return true;
      case 'paused': this.resume(); return true;
      case 'pauseSettings': this.pause(true); return true;
      case 'levels': case 'settings': case 'howto': case 'victory': case 'fail': this.showMenu(); return true;
      case 'story': if (this.story) this.story.skip(); return true;
      default: return false;
    }
  }

  onAppPause() {
    if (['playing', 'countdown', 'dying', 'intro'].includes(this.state)) this.pause();
    this.audio.appPause();
  }

  onAppResume() { this.audio.appResume(); }

  // ---------- frame ----------
  _frame() {
    const raw = this.engine.getDeltaTime() / 1000;
    const real = Math.min(0.1, raw);
    if (this.slowT > 0) { this.slowT -= real; if (this.slowT <= 0) this.timeScale = 1; }
    const dt = Math.min(0.05, raw) * this.timeScale;
    if (!this.world || !this.player) return;
    switch (this.state) {
      case 'menu': case 'levels': case 'settings': case 'howto': this._menuFrame(dt); break;
      case 'intro': this._introFrame(dt, real); break;
      case 'countdown': this._countdownFrame(dt, real); break;
      case 'playing': this._playFrame(dt); break;
      case 'dying': this._dyingFrame(dt, real); break;
      case 'victory': case 'fail': this._endFrame(dt); break;
      case 'story': case 'card': this._storyFrame(dt, real); break;
      default: break;
    }
    if (this.story) this.story.tick(dt);
    this._shadowFollow();
  }

  _shadowFollow() {
    const p = this.player.rpos, d = this.sun.direction;
    this.sun.position.set(p.x - d.x * 50, p.y - d.y * 50, p.z + 6 - d.z * 50);
  }

  slowmo(scale, dur) { this.timeScale = scale; this.slowT = dur; }

  _menuFrame(dt) {
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    this._menuT = (this._menuT || 0) + dt;
    if (this._menuWaveT !== undefined) { this._menuWaveT -= dt; if (this._menuWaveT <= 0) { this._menuWaveT = undefined; this.player.wave(); } }
    if (this._menuT % 9 < dt) this.player.wave();
    const p = this.player.pos;
    const yaw = Math.PI * 0.85 + Math.sin(this._menuT * 0.12) * 0.18;
    this.player.facing = yaw;
    const rx = -Math.cos(yaw), rz = Math.sin(yaw); // camera right vector
    const d = 4.9;
    const pos = v3(p.x + Math.sin(yaw) * d, p.y + 1.75 + Math.sin(this._menuT * 0.2) * 0.12, p.z + Math.cos(yaw) * d);
    const target = v3(p.x - rx * 1.25, p.y + 1.05, p.z - rz * 1.25);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(target);
    this.camPos.copyFrom(pos);
    this.camera.fov = 0.8;
  }

  _introFrame(dt, real) {
    this.introT += real;
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    const P = this.level.platforms;
    const dur = 5.2;
    const u = Math.min(1, this.introT / dur);
    const e = u * u * (3 - 2 * u);
    const f = (1 - e) * (P.length - 1);
    const i0 = Math.floor(f), i1 = Math.min(P.length - 1, i0 + 1), k = f - i0;
    const a = P[i0], b = P[i1];
    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
    const pos = v3(x + 7 * (1 - e) - 2, y + 6 + 4 * (1 - e), z - 9);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(v3(x * 0.8, y + 1, z + 4));
    this.camera.fov = 0.9;
    this.camPos.copyFrom(pos);
    this.ui.subtitle(this.introT < 2.6 ? 'The volcano is waking up — the lava is rising!' : 'Climb to the golden trophy before it catches you!');
    if (this.introT >= dur + 0.3) this._beginCountdown();
  }

  _storyFrame(dt, real) {
    this.world.update(dt, this.player);
    if (this.story) { this.story.update(dt); this.story.frame(dt, real); }
    this.player.sync(dt, this.world);
  }

  _countdownFrame(dt, real) {
    this.countT += real;
    const step = Math.floor(this.countT / 0.7);
    if (step !== this.countStep) {
      this.countStep = step;
      if (step < 3) { this.ui.countdown(String(3 - step)); this.audio.beep(false); this.haptic('light'); }
      else { this.ui.countdown('GO!'); this.audio.beep(true); this.state = 'playing'; this.haptic('medium'); this._hintAt(0); }
    }
    this.world.update(dt, this.player);
    this.controls.consumeJump();
    this._look(dt);
    this.player.sync(dt, this.world);
    this._camera(dt, 3);
  }

  _look(dt) {
    const { dx, dy } = this.controls.consumeLook();
    const sens = this.save.settings.camSens || 1;
    if (dx || dy) this.lookIdle = 0; else this.lookIdle += dt;
    this.camYaw += dx * 0.0075 * sens;
    this.camPitch = Math.max(-0.05, Math.min(1.1, this.camPitch + dy * 0.005 * sens));
  }

  _hintAt(idx) {
    const h = this.level.hints.find((x) => x.idx === idx);
    if (h) this.ui.hint(h.text);
  }

  _playFrame(dt) {
    const run = this.run, L = this.level, w = this.world, p = this.player;
    run.time += dt;
    this._look(dt);
    if (run.lavaWait > 0) run.lavaWait -= dt;
    else w.lavaY += L.lavaSpeed * dt;

    this.acc += dt;
    let jump = this.controls.consumeJump();
    let auto = this.autoplay ? this.getAutoInput() : null;
    while (this.acc >= FIXED) {
      this.acc -= FIXED;
      w.update(FIXED, p);
      const mv = auto ? { x: auto.x, y: auto.y } : this.controls.getMove();
      p.step(FIXED, {
        x: mv.x, y: mv.y,
        sprint: auto ? auto.sprint : this.controls.sprint,
        jump: auto ? auto.jump : jump,
        jumpHeld: auto ? true : (this.controls.jumpHeld || this.controls.keys.has('Space')),
      }, this.camYaw, w.course);
      jump = false; if (auto) auto.jump = false;
      if (p.jumpedEvent) { this.audio.jump(); p.onJump(); this.burst('dust', p.pos, 6); this.haptic('light'); }
      if (p.bounceEvent) { this.audio.bounce(); p.onBounce(); this.burst('bounce', p.pos, 30); this.trauma = Math.max(this.trauma, 0.25); this.haptic('medium'); }
      if (p.landedEvent) {
        const k = Math.min(1, p.landSpeed / 20);
        this.audio.land(k); p.onLand(p.landSpeed); this.burst('dust', p.pos, 6 + k * 14);
        if (p.landSpeed > 14) this.trauma = Math.max(this.trauma, 0.3 * k);
        this.haptic(k > 0.6 ? 'medium' : 'light');
      }
      if (p.bumpEvent) { this.audio.hit(); this.trauma = Math.max(this.trauma, 0.45); this.haptic('medium'); this.slowmo(0.5, 0.08); }
      const s = p.surface;
      if (s) this._onGround(s);
      if (this.state !== 'playing') break;
    }
    if (this.state !== 'playing') return;

    if (!p.grounded && p.vel.y < -14 && !run.fallPlayed) { run.fallPlayed = true; this.audio.fall(); }
    if (p.grounded) run.fallPlayed = false;
    // sprint dust trail
    const hs = Math.hypot(p.vel.x, p.vel.z);
    const tr = this.fx.trail;
    tr.emitter = new Vector3(p.pos.x, p.pos.y + 0.1, p.pos.z);
    tr.emitRate = p.grounded && this.controls.sprint && hs > 7 ? 30 : 0;
    // footstep ticks
    if (p.grounded && hs > 2) { this._stepT = (this._stepT || 0) - dt * hs; if (this._stepT <= 0) { this._stepT = 2.2; this.audio.footstep(); } }

    this._pickups();
    if (p.pos.y < w.lavaY + 0.05) { this._die(); return; }

    const dist = p.pos.y - w.lavaY;
    const danger = Math.max(0, Math.min(1, 1 - (dist - 1.5) / 7));
    this.audio.setDanger(danger);
    w.lava.material.setFloat('heat', danger);
    this._bubbleT = (this._bubbleT || 0) - dt;
    if (this._bubbleT <= 0) { this.audio.blorp(danger); this._bubbleT = 0.4 + Math.random() * (1.2 - danger * 0.8); }

    // sprint hint before a long gap
    const nxt = L.platforms[Math.min(L.platforms.length - 1, run.lastGroundIdx + 1)];
    if (nxt && nxt.gapSprint && !this.controls.sprint && this.controls.sprintBtn) {
      this.controls.sprintBtn.classList.add('nudge');
      if (!run.sprintHinted) { run.sprintHinted = true; this.ui.hint('Long gap! Tap SPRINT, then jump at the edge'); }
    } else if (this.controls.sprintBtn) this.controls.sprintBtn.classList.remove('nudge');

    // gentle camera assist: drift behind the path when the player is not steering the camera
    if (this.lookIdle > 1.5 && hs > 1 && nxt) {
      const want = Math.atan2(nxt.x - p.pos.x, Math.max(2, nxt.z - p.pos.z)) * 0.5;
      this.camYaw += (want - this.camYaw) * Math.min(1, dt * 0.8);
    }

    const alpha = this.acc / FIXED;
    p.sync(dt, w, alpha);
    w.interpolate(alpha);
    this._camera(dt, 7);
    this._updateHud();
  }

  _onGround(s) {
    const run = this.run;
    if (s.idx !== undefined) {
      if (s.idx > run.lastGroundIdx) this._hintAt(s.idx);
      run.lastGroundIdx = Math.max(run.lastGroundIdx, s.idx);
      run.curIdx = s.idx;
    }
    if ((s.type === 'collapse' || s.type === 'sink') && this.world.triggerCollapse(s)) { this.audio.crack(); this.haptic('light'); }
    if (s.checkpoint && !s.checkpoint.active) {
      this.world.activateCheckpoint(s.checkpoint);
      run.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z };
      run.respawnIdx = s.idx;
      this.audio.checkpoint();
      this.burst('cp', v3(s.x, s.y + s.hy + 0.4, s.z), 90);
      this.ui.banner('CHECKPOINT!', 'Lava resets here if you fall', 'cp');
      this.slowmo(0.45, 0.3);
      this.haptic('medium');
    }
    if (s.type === 'finish') this._win();
  }

  _screen(pos) {
    const eng = this.engine;
    const w = eng.getRenderWidth(), h = eng.getRenderHeight();
    const pr = Vector3.Project(pos, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(w, h));
    const c = eng.getRenderingCanvas();
    const k = c.clientWidth / w;
    return { x: pr.x * k, y: pr.y * k };
  }

  _pickups() {
    const p = this.player.pos;
    const cy = p.y + 0.9;
    for (const c of this.world.coins) {
      if (c.taken) continue;
      const dx = c.cx - p.x, dy = c.cy - cy, dz = c.cz - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.2) {
        c.taken = true; c.mesh.setEnabled(false);
        this.run.coins++;
        this.audio.coin();
        this.burst('coin', v3(c.cx, c.cy, c.cz), 14);
        const sp = this._screen(v3(c.cx, c.cy + 0.4, c.cz));
        this.ui.popup(sp.x, sp.y, '+1', 'coin');
        this.haptic('light');
      }
    }
    for (const g of this.world.gems) {
      if (g.taken) continue;
      const dx = g.cx - p.x, dy = g.cy - cy, dz = g.cz - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.5) {
        g.taken = true; g.mesh.setEnabled(false);
        this.run.gems++;
        this.audio.gem();
        this.burst('gem', v3(g.cx, g.cy, g.cz), 40);
        const sp = this._screen(v3(g.cx, g.cy + 0.5, g.cz));
        this.ui.popup(sp.x, sp.y, '+5', 'gem');
        this.haptic('medium');
      }
    }
  }

  _die() {
    const run = this.run;
    this.state = 'dying';
    run.dyingT = 0;
    run.lives--;
    this.player.dead = true;
    this.player.die();
    this.audio.sizzle();
    const at = v3(this.player.pos.x, this.world.lavaY + 0.2, this.player.pos.z);
    this.burst('splash', at, 55); this.burst('smoke', at, 18);
    this.ui.flash('red');
    this.trauma = 0.8;
    this.slowmo(0.35, 0.45);
    this.haptic('heavy');
    this.controls.reset();
    this._updateHud();
  }

  _dyingFrame(dt, real) {
    const run = this.run, w = this.world, p = this.player;
    run.dyingT += real;
    w.update(dt, p);
    p.pos.y -= dt * 1.2;
    p.sync(dt, w);
    if (run.dyingT > 0.9) p.setVisible(false);
    this._camera(dt, 2.5);
    if (run.dyingT > 1.6) {
      if (run.lives > 0) {
        w.restoreCollapsed();
        p.spawn(run.respawn);
        w.lavaY = Math.min(w.lavaY, run.respawn.y - 6);
        run.lavaWait = 1.5;
        run.lastGroundIdx = run.respawnIdx; run.curIdx = run.respawnIdx;
        this.controls.consumeJump();
        this.state = 'playing';
        this.burst('cp', v3(p.pos.x, p.pos.y + 0.5, p.pos.z), 40);
        this.ui.toast(`${run.lives} ${run.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`);
      } else this._fail();
    }
  }

  _win() {
    const run = this.run;
    this.state = 'victory';
    this.endT = 0; this._winYaw = undefined;
    this.controls.unmount();
    this.fx.trail.emitRate = 0;
    this.audio.stopMusic();
    this.audio.victory();
    this.audio.setDanger(0);
    const stars = starsFor(this.level, run.time, run.coins, this.world.coins.length);
    const coinsScore = run.coins + run.gems * 5;
    const { newBest } = this.save.recordWin(this.levelNum, run.time, coinsScore, stars, LEVEL_COUNT);
    this._menuDirty = true;
    const p = this.player.pos;
    this.burst('conf1', v3(p.x, p.y + 3, p.z), 140); this.burst('conf2', v3(p.x, p.y + 3, p.z), 140);
    this.slowmo(0.3, 0.7);
    this.trauma = 0.2;
    this.haptic('heavy');
    this.player.celebrate();
    this.ui.hideHud();
    this.ui.banner('ESCAPED!', null, 'win');
    const res = {
      level: this.levelNum, name: this.level.name, time: run.time, best: this.save.bestTime(this.levelNum), newBest, par: this.level.par,
      coins: run.coins, coinsTotal: this.world.coins.length, gems: run.gems, gemsTotal: this.world.gems.length,
      lives: run.lives, stars, hasNext: this.levelNum < LEVEL_COUNT,
    };
    this.lastResult = res;
    const storyKey = STORY_AFTER[this.levelNum];
    const showCard = () => {
      if (this.state !== 'victory') return;
      this.ui.victory(res, {
        next: () => this.start(this.levelNum + 1),
        replay: () => this.start(this.levelNum),
        menu: () => this.showMenu(),
        levels: () => this.showLevels(),
      });
    };
    setTimeout(() => {
      if (this.state !== 'victory') return;
      if (storyKey && this.story && !this.save.seen(storyKey)) {
        this.playStory(storyKey, () => { this.state = 'victory'; this.endT = 1.3; this.audio.stopMusic(); this.player.celebrate(); showCard(); });
      } else showCard();
    }, 1500);
  }

  _fail() {
    this.state = 'fail';
    this.endT = 0;
    this.controls.unmount();
    this.fx.trail.emitRate = 0;
    this.audio.stopMusic();
    this.audio.failure();
    this.audio.setDanger(0);
    this.ui.hideHud();
    const res = { level: this.levelNum, name: this.level.name, time: this.run.time, coins: this.run.coins, progress: this._progress() };
    this.lastResult = res;
    // put the (singed) hero back on the last safe island, shaking his head, for the result scene
    const sd = this.world.solids[this.run.respawnIdx] || this.world.solids[0];
    this.player.spawn({ x: sd.x, y: sd.y + sd.hy, z: sd.z });
    this.player.setVisible(true);
    this.player.sulk();
    this.world.lavaY = Math.min(this.world.lavaY, sd.y + sd.hy - 2.5);
    this.burst('smoke', v3(sd.x, sd.y + sd.hy + 1.2, sd.z), 14);
    this._winYaw = undefined;
    this.ui.failure(res, { retry: () => this.start(this.levelNum), menu: () => this.showMenu() });
  }

  _endFrame(dt) {
    this.endT += dt;
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    if (this.state === 'victory' || this.state === 'fail') {
      if (this.endT > 0.4 && this.endT < 2.4 && Math.floor(this.endT * 3) !== Math.floor((this.endT - dt) * 3)) {
        const p = this.player.pos;
        this.burst(Math.random() < 0.5 ? 'conf1' : 'conf2', v3(p.x + (Math.random() - 0.5) * 4, p.y + 4, p.z + (Math.random() - 0.5) * 4), 50);
      }
      if (this.endT > (this.state === 'fail' ? 0 : 1.2)) {
        // hero framed on the right third while the result card sits on the left
        this._winYaw = (this._winYaw ?? this.camYaw + Math.PI) + dt * 0.12;
        const yaw = this._winYaw, p = this.player.pos;
        this.player.facing = yaw;
        const rx = -Math.cos(yaw), rz = Math.sin(yaw);
        const d = 5.2;
        const want = v3(p.x + Math.sin(yaw) * d, p.y + 1.9, p.z + Math.cos(yaw) * d);
        const k = 1 - Math.exp(-3 * dt);
        this.camPos.x += (want.x - this.camPos.x) * k; this.camPos.y += (want.y - this.camPos.y) * k; this.camPos.z += (want.z - this.camPos.z) * k;
        const tg = v3(p.x - rx * 1.9, p.y + 1.1, p.z - rz * 1.9);
        this.camTarget.x += (tg.x - this.camTarget.x) * k; this.camTarget.y += (tg.y - this.camTarget.y) * k; this.camTarget.z += (tg.z - this.camTarget.z) * k;
        this.camera.position.copyFrom(this.camPos); this.camera.setTarget(this.camTarget);
        this.camera.fov += (0.8 - this.camera.fov) * k;
        return;
      }
      this.camDist += (6.2 - this.camDist) * Math.min(1, dt * 2);
      this.camPitch += (0.25 - this.camPitch) * Math.min(1, dt * 2);
    } else {
      this.camYaw += dt * 0.2;
      this.camDist += (10 - this.camDist) * Math.min(1, dt * 2);
    }
    this._camera(dt, 3);
  }

  _progress() {
    const L = this.level;
    return Math.max(0, Math.min(1, (this.player.pos.z - L.spawn.z) / (L.finishZ - L.spawn.z)));
  }

  _updateHud() {
    const run = this.run, L = this.level;
    const lavaProg = (this.world.lavaY - L.lavaStart) / (L.finishY - L.lavaStart);
    this.ui.updateHud({
      time: run.time, par: L.par, coins: run.coins, gems: run.gems, lives: run.lives,
      progress: this._progress(), lavaProgress: Math.max(0, Math.min(1, lavaProg)),
      lavaDist: this.player.pos.y - this.world.lavaY,
    });
  }

  _camera(dt, follow) {
    const p = this.player.rpos, v = this.player.vel;
    // look-ahead: lead the target in the direction of travel
    const la = 0.28;
    const target = v3(p.x + v.x * la, p.y + 1.45, p.z + v.z * la);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const desired = v3(
      target.x - Math.sin(this.camYaw) * cp * this.camDist,
      target.y + sp * this.camDist + 0.5,
      target.z - Math.cos(this.camYaw) * cp * this.camDist,
    );
    desired.y = Math.max(desired.y, this.world.lavaY + (this.state === 'dying' ? 3.2 : 1.4));
    const k = 1 - Math.exp(-follow * dt);
    this.camPos.x += (desired.x - this.camPos.x) * k;
    this.camPos.y += (desired.y - this.camPos.y) * k;
    this.camPos.z += (desired.z - this.camPos.z) * k;
    const tk = 1 - Math.exp(-10 * dt);
    this.camTarget.x += (target.x - this.camTarget.x) * tk;
    this.camTarget.y += (target.y - this.camTarget.y) * tk;
    this.camTarget.z += (target.z - this.camTarget.z) * tk;
    this.camera.position.copyFrom(this.camPos);
    // trauma-based shake
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      const s = this.trauma * this.trauma * 0.6, t = performance.now() / 1000;
      this.camera.position.x += Math.sin(t * 47) * s;
      this.camera.position.y += Math.sin(t * 59 + 1) * s;
    }
    this.camera.setTarget(this.camTarget);
    // FOV kick while sprinting / falling fast
    const hs = Math.hypot(v.x, v.z);
    const want = 0.92 + Math.max(0, hs - 7) * 0.03 + (this.state === 'playing' && v.y < -12 ? 0.05 : 0);
    this.fov += (want - this.fov) * Math.min(1, dt * 4);
    this.camera.fov = this.fov;
  }

  // ---------- automated-test helper ----------
  getAutoInput() {
    if (!this.world || !this.run) return { x: 0, y: 0, jump: false, sprint: false };
    return autoInput(this.world.course, this.player, this.run, this.camYaw);
  }

  debugState() {
    return {
      state: this.state, level: this.levelNum,
      pos: this.player ? { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z } : null,
      grounded: this.player?.grounded,
      run: this.run ? { time: this.run.time, coins: this.run.coins, lives: this.run.lives, idx: this.run.lastGroundIdx } : null,
      lavaY: this.world?.lavaY, platforms: this.level?.platforms.length, fps: this.engine.getFps(),
    };
  }
}

export { fmtTime };
