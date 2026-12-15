// Game controller: state machine, lights/shadows/post per quality tier, the cinematic chase camera,
// run logic (lava, pickups, checkpoints, idols, beacons), auto quality and the test hooks.
import {
  Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, ShadowGenerator, UniversalCamera,
  ParticleSystem, DefaultRenderingPipeline, ImageProcessingConfiguration, Matrix, ColorCurves, SceneInstrumentation,
} from '@babylonjs/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { World, makeParticleTextures } from './world.js';
import { Player } from './player.js';
import { buildLevel, LEVEL_COUNT, starsFor, CHAPTERS } from './levels.js';
import { Story, STORY_AFTER, CHAPTER_CARD_AT } from './story.js';
import { autoInput } from './autopilot.js';
import { THEMES } from './shaders.js';
import { fmtTime } from './ui.js';

const FIXED = 1 / 60;
const v3 = (x, y, z) => new Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const QUALITY_LEVELS = ['auto', 'low', 'medium', 'high'];

// per tier: max device-pixel-ratio, max render width, shadow map, post-processing, particles
const TIER = {
  low: { dpr: 0.85, maxW: 900, shadow: 0, post: 'fxaa', particles: 0.5 },
  medium: { dpr: 1.25, maxW: 1280, shadow: 512, post: 'fxaa', particles: 1 },
  high: { dpr: 1.6, maxW: 1700, shadow: 1024, post: 'full', particles: 1 },
};

export class Game {
  constructor(engine, ui, audio, controls, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.controls = controls; this.save = save;
    this.state = 'boot';
    this.world = null; this.level = null; this.levelNum = 1;
    this.camYaw = 0; this.camPitch = 0.3; this.camDist = 6.6;
    this.acc = 0; this.trauma = 0; this.timeScale = 1; this.slowT = 0;
    this.lookIdle = 0;
    this.qualityLevels = QUALITY_LEVELS;
    this.fpsWin = { t: 0, frames: 0, low: 0 };
    this._setupScene();
    window.__game = this; // test/debug hook (used by the automated browser test)
  }

  // ---------- scene ----------
  _setupScene() {
    const scene = new Scene(this.engine);
    this.scene = scene;
    scene.clearColor = new Color4(0.08, 0.06, 0.06, 1);
    scene.skipPointerMovePicking = true;
    scene.autoClear = false; // the sky dome covers the screen
    scene.autoClearDepthAndStencil = true;
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.05; ip.contrast = 1.12;
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new Color4(0.05, 0.02, 0.01, 0); ip.vignetteStretch = 0.4;

    const cam = new UniversalCamera('cam', v3(0, 5, -10), scene);
    cam.minZ = 0.1; cam.maxZ = 1200; cam.fov = 0.86;
    cam.inputs.clear();
    this.camera = cam; this.camPos = cam.position.clone(); this.camTarget = v3(0, 1, 0); this.fov = 0.86;

    const hemi = new HemisphericLight('hemi', v3(0.1, 1, -0.2), scene);
    hemi.intensity = 0.55; hemi.specular = Color3.Black();
    this.hemi = hemi;
    const sun = new DirectionalLight('sun', v3(-0.45, -0.6, 0.6).normalize(), scene);
    sun.intensity = 2.2; sun.position = v3(20, 40, -20);
    sun.shadowMinZ = 1; sun.shadowMaxZ = 90; sun.autoUpdateExtends = false; sun.shadowFrustumSize = 22;
    this.sun = sun;
    this.shadowGen = null;
    this.pipe = null;
    this.instr = new SceneInstrumentation(scene);
    this.instr.captureFrameTime = true;

    this.ptex = makeParticleTextures(scene);
    this._makeFx();
    scene.onBeforeRenderObservable.add(() => this._frame());
  }

  _makeShadows(size) {
    if (this.shadowGen && this.shadowGen.getShadowMap().getSize().width === size) return;
    const casters = this.shadowGen ? this.shadowGen.getShadowMap().renderList.slice() : [];
    if (this.shadowGen) { this.shadowGen.dispose(); this.shadowGen = null; }
    if (!size) { this.sun.shadowEnabled = false; return; }
    const sg = new ShadowGenerator(size, this.sun);
    // High: hardware PCF; Medium: 4-tap Poisson (measured ~5x cheaper than PCF when rendering straight
    // to the multisampled canvas without the post pipeline, see PLAN.md loop 2)
    if (size >= 1024) { sg.usePercentageCloserFiltering = true; sg.filteringQuality = ShadowGenerator.QUALITY_MEDIUM; } else sg.usePoissonSampling = true;
    sg.bias = 0.002; sg.normalBias = 0.025; sg.setDarkness(0.35);
    sg.getShadowMap().refreshRate = 1;
    for (const m of casters) sg.addShadowCaster(m, false);
    this.shadowGen = sg;
    this.sun.shadowEnabled = true;
    if (this.player && this.player.rig) { for (const m of this.player.rig.meshes.concat(this.player.rig.gear)) sg.addShadowCaster(m, false); }
    if (this.story) this.story.addCasters(sg);
  }

  // the canvas is created without MSAA (main.js); Medium smooths edges with one FXAA pass, High adds bloom
  _makePipeline(kind) {
    if (this.pipe) { this.pipe.bloomEnabled = kind === 'full'; return; }
    const p = new DefaultRenderingPipeline('pipe', true, this.scene, [this.camera]);
    p.samples = 1;
    p.fxaaEnabled = true;
    p.bloomEnabled = kind === 'full'; p.bloomThreshold = 0.82; p.bloomWeight = 0.55; p.bloomKernel = 48; p.bloomScale = 0.5;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = this.scene.imageProcessingConfiguration.exposure; ip.contrast = 1.14;
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.8; ip.vignetteStretch = 0.4; ip.vignetteColor = new Color4(0.05, 0.02, 0.01, 0); ip.vignetteCameraFov = 0.86;
    const cc = new ColorCurves(); cc.globalSaturation = 8; cc.shadowsHue = 20; cc.shadowsDensity = 25; cc.shadowsSaturation = 30; cc.highlightsHue = 35; cc.highlightsDensity = 20; cc.highlightsSaturation = 25;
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
      ps.minAngularSpeed = -3; ps.maxAngularSpeed = 3;
      ps.start();
      return ps;
    };
    const C = (h, a = 1) => { const c = Color3.FromHexString(h); return new Color4(c.r, c.g, c.b, a); };
    const STD = ParticleSystem.BLENDMODE_STANDARD;
    this.fx = {
      coin: mk('fxCoin', 80, T.spark, C('#fff2c0'), C('#ffb347'), [0.08, 0.2], [0.25, 0.5], [2, 4.5], -6),
      gem: mk('fxGem', 80, T.spark, C('#c8fff8'), C('#3fb5b0'), [0.1, 0.25], [0.4, 0.8], [2, 5], -3),
      relic: mk('fxRelic', 120, T.spark, C('#fff6b0'), C('#e8d35c'), [0.12, 0.3], [0.7, 1.3], [2, 6], -1.5),
      dust: mk('fxDust', 100, T.smoke, C('#a8a098', 0.55), C('#6f6660', 0.35), [0.3, 0.7], [0.4, 0.8], [0.8, 2.2], 0.3, STD),
      splash: mk('fxSplash', 120, T.spark, C('#ffd080', 1), C('#ff4a10', 0.9), [0.12, 0.3], [0.5, 1.1], [5, 11], -22),
      smoke: mk('fxSmoke', 60, T.smoke, C('#4a3a34', 0.7), C('#241a17', 0.5), [0.8, 1.8], [0.8, 1.6], [1, 3], 2.5, STD),
      cp: mk('fxCp', 120, T.flame, C('#fff0c0'), C('#ff6a1f'), [0.2, 0.45], [0.5, 1.0], [3, 6], 2),
      embers: mk('fxEmbers', 220, T.spark, C('#ffe0a0'), C('#ff5a1f'), [0.08, 0.22], [1.4, 2.6], [5, 11], -2),
      steam: mk('fxSteam', 60, T.smoke, C('#f4efe8', 0.55), C('#c8c0b8', 0.3), [0.6, 1.4], [0.6, 1.1], [5, 9], 1, STD),
    };
    this.fx.dust.direction1 = v3(-1, 0.15, -1); this.fx.dust.direction2 = v3(1, 0.5, 1);
    this.fx.dust.addSizeGradient(0, 0.6); this.fx.dust.addSizeGradient(1, 1.6);
    this.fx.smoke.addSizeGradient(0, 0.5); this.fx.smoke.addSizeGradient(1, 2);
    this.fx.steam.direction1 = v3(-0.25, 1, -0.25); this.fx.steam.direction2 = v3(0.25, 1, 0.25); this.fx.steam.addSizeGradient(0, 0.4); this.fx.steam.addSizeGradient(1, 2.2);
    this.fx.cp.direction1 = v3(-0.4, 1, -0.4); this.fx.cp.direction2 = v3(0.4, 1.6, 0.4);
    this.fx.embers.direction1 = v3(-1, 1.6, -1); this.fx.embers.direction2 = v3(1, 2.6, 1);
    const tr = mk('fxTrail', 50, T.smoke, C('#9a928a', 0.4), C('#6a625c', 0.2), [0.3, 0.55], [0.3, 0.5], [0.3, 0.8], 0.5, STD);
    tr.direction1 = v3(-0.3, 0.3, -0.3); tr.direction2 = v3(0.3, 0.7, 0.3);
    this.fx.trail = tr;
  }

  burst(name, pos, count) {
    const ps = this.fx[name];
    ps.emitter = new Vector3(pos.x, pos.y, pos.z);
    ps.manualEmitCount = Math.round(count * (this.tier ? this.tier.particles : 1));
  }

  async boot(onProgress) {
    this.player = new Player(this.scene, null, this.ptex.dot);
    onProgress(0.3);
    try { await this.player.load(); } catch (e) { console.warn('hero model failed to load', e); }
    onProgress(0.6);
    this.story = new Story(this);
    try { await this.story.init(); } catch (e) { console.warn('story cast failed to load', e); this.story = null; }
    onProgress(0.8);
    this.applyQuality();
  }

  // the tier actually in use ('auto' starts on medium and may step down to low)
  get qualityTier() {
    const q = this.save.settings.graphics;
    if (q === 'auto') return this.autoTier || 'medium';
    return TIER[q] ? q : 'medium';
  }

  applyQuality() {
    const name = this.qualityTier;
    const t = TIER[name];
    this.tier = t;
    const dpr = window.devicePixelRatio || 1;
    const cssW = this.engine.getRenderingCanvas().clientWidth || window.innerWidth || 844;
    const wantW = Math.min(cssW * Math.min(dpr, t.dpr), t.maxW);
    // the engine renders at cssW * dpr / level
    this.engine.setHardwareScalingLevel(Math.max(0.5, (cssW * dpr) / Math.max(320, wantW)));
    this._makeShadows(t.shadow);
    if (t.post) this._makePipeline(t.post);
    else if (this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (this.world) this.world.setQuality(name);
    this.controls.setLayout(this.save.settings.ctlSize ?? 1, this.save.settings.ctlAlpha ?? 0.8);
  }

  // auto quality: if the frame rate stays low while playing, step down one tier (once per tier)
  _watchFps(real) {
    if (this.save.settings.graphics !== 'auto' || this.state !== 'playing') { this.fpsWin.t = 0; this.fpsWin.frames = 0; return; }
    const w = this.fpsWin;
    w.t += real; w.frames++;
    if (w.t < 3) return;
    const fps = w.frames / w.t;
    w.t = 0; w.frames = 0;
    this.lastFps = fps;
    if (fps < 38) w.low++; else w.low = 0;
    if (w.low >= 2 && (this.autoTier || 'medium') !== 'low') {
      w.low = 0;
      this.autoTier = 'low';
      this.applyQuality();
      this.ui.toast('Graphics lowered to keep the climb smooth');
    }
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
    this.world = new World(this.scene, this.level, this.qualityTier, this.shadowGen);
    this.player.blob.material = this.world.S.blobMat;
    const Th = THEMES[(this.level.chapter || 1) - 1];
    this.theme = Th;
    this.hemi.diffuse = Color3.FromHexString(Th.hemiSky); this.hemi.groundColor = Color3.FromHexString(Th.hemiGround); this.hemi.intensity = Th.hemiK;
    this.sun.diffuse = Color3.FromHexString(Th.sunCol); this.sun.intensity = Th.sunK;
    const sd = Th.sunDir; this.sun.direction = v3(-sd[0], -Math.max(0.35, sd[1] + 0.25), -sd[2]).normalize();
    this.scene.imageProcessingConfiguration.exposure = Th.exposure;
    if (this.pipe) this.pipe.imageProcessing.exposure = Th.exposure;
    this.world.setQuality(this.qualityTier);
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
    this.player.facing = -Math.PI * 0.8;
    this.player.setVisible(true);
    this.world.lavaY = this.level.lavaStart;
    this.world.setPickupsVisible(false);
    if (this.story) this.story.setupMenu(this.save);
    this.player.rig && this.player.rig.play('FoldArms', { loop: true, speed: 0.8 });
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
  }

  // ---------- story ----------
  playFromMenu() {
    const n = this.nextLevel();
    if (this.story && !this.save.seen('opening')) this.playStory('opening', () => this.start(n));
    else this.start(n);
  }

  playStory(key, done, replay = false) {
    if (!this.story) { done(); return; }
    this.audio.unlock();
    this.controls.unmount(); this.ui.hideHud(); this.ui.removeCountdown();
    if (key === 'opening') { this.loadLevel(1); this.world.setPickupsVisible(false); this._menuDirty = true; }
    this.state = 'story';
    this.timeScale = 1;
    this.audio.startMusic('story');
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
        if (k === 'graphics') { this.autoTier = undefined; this.applyQuality(); this._menuDirty = true; }
        if (k === 'ctlSize' || k === 'ctlAlpha') this.applyQuality();
        this.audio.applySettings();
      },
      back: () => (fromPause ? this.pause(true) : this.showMenu()),
      reset: () => { this.save.reset(); this._menuDirty = true; },
      tier: () => this.qualityTier,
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
    // hold on a dark veil until the new level's shaders are compiled (no pop-in during the intro)
    this.state = 'loading';
    this.controls.unmount(); this.ui.hideHud(); this.ui.clear();
    this.ui.veil(true);
    // checked every frame in _loadingFrame (isReady() also kicks off compilation); 4 s fallback
    this.loadT = 0; this._loadN = n;
  }

  _loadingFrame(real) {
    this.loadT += real;
    this.loadFrames = (this.loadFrames || 0) + 1;
    this.world.update(0, this.player);
    if ((this.loadFrames >= 4 && this._shadersReady()) || this.loadT > 4) { this.loadFrames = 0; this.ui.veil(false); this._begin(this._loadN); }
  }

  // every shader effect used by the meshes rendered so far has finished compiling (particle systems
  // with no particles yet never report ready, so scene.isReady() cannot be used here)
  _shadersReady() {
    for (const m of this.scene.meshes) {
      if (!m.isEnabled() || !m.material || !m.subMeshes) continue;
      for (const sm of m.subMeshes) { const e = sm.effect; if (e && !e.isReady()) return false; }
    }
    return true;
  }

  _begin(n) {
    const L = this.level;
    this.run = {
      time: 0, coins: 0, gems: 0, relic: false, lives: L.lives, coinsTotal: L.coins.length,
      respawn: { ...L.spawn }, respawnIdx: 0, lavaWait: L.lavaDelay,
      lastGroundIdx: 0, curIdx: 0, fallPlayed: false, dyingT: 0, hintIdx: -1, sprintHinted: false,
    };
    this.world.lavaY = L.lavaStart;
    this.player.spawn(L.spawn);
    this.player.setVisible(true);
    this.camYaw = 0; this.camPitch = 0.3; this.camDist = 6.6; this.timeScale = 1;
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
    if (this.state === 'countdown') return;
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
    this.camPos.set(L.spawn.x + 1.5, L.spawn.y + 3.2, L.spawn.z - 7.5);
    this.ui.banner(L.name, `Level ${L.num}: ${L.tag}`);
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
    this.ui.pause({ ...this.run, coinsTotal: this.world.coins.length, hasRelic: !!this.level.relic }, this.level, {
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
      case 'loading': case 'card': return true; // ignore back while a level loads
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
    this._watchFps(real);
    if (!this.world || !this.player) return;
    switch (this.state) {
      case 'menu': case 'levels': case 'settings': case 'howto': this._menuFrame(dt); break;
      case 'intro': this._introFrame(dt, real); break;
      case 'countdown': this._countdownFrame(dt, real); break;
      case 'playing': this._playFrame(dt); break;
      case 'dying': this._dyingFrame(dt, real); break;
      case 'victory': case 'fail': this._endFrame(dt); break;
      case 'story': case 'card': this._storyFrame(dt, real); break;
      case 'loading': this._loadingFrame(real); break;
      default: break;
    }
    if (this.story) this.story.tick(dt);
    this._shadowFollow();
  }

  _shadowFollow() {
    const p = this.player.rpos, d = this.sun.direction;
    this.sun.position.set(p.x - d.x * 40, p.y - d.y * 40, p.z + 4 - d.z * 40);
  }

  slowmo(scale, dur) { this.timeScale = scale; this.slowT = dur; }

  _menuFrame(dt) {
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    this._menuT = (this._menuT || 0) + dt;
    const p = this.player.pos, t = this._menuT;
    // cinematic vista: the camera looks past Zain (right third, three-quarter view) towards the
    // chapter landmark (Mount Ember / the canyon / the temple summit), drifting very slowly
    const lm = this.world.landmark || { x: p.x + 40, z: p.z + 90 };
    const a = Math.atan2(lm.x - p.x, lm.z - p.z) + Math.sin(t * 0.07) * 0.05;
    const fx = Math.sin(a), fz = Math.cos(a), rx = fz, rz = -fx; // forward to the landmark, screen-right
    const d = 3.7;
    const pos = v3(p.x - fx * d - rx * 1.25, p.y + 1.05 + Math.sin(t * 0.13) * 0.05, p.z - fz * d - rz * 1.25);
    const target = v3(p.x + fx * 5 - rx * 1.6, p.y + 1.55, p.z + fz * 5 - rz * 1.6);
    // Zain looks out over the lava towards the camera's left, half turned to us
    this.player.facing = Math.atan2(pos.x - p.x, pos.z - p.z) + 0.95;
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(target);
    this.camPos.copyFrom(pos);
    this.camera.fov = 0.72;
  }

  // first play of a level: a flyover from the beacon shrine back along the route to Zain
  _introFrame(dt, real) {
    this.introT += real;
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    const P = this.level.platforms;
    const dur = 6.2;
    const u = Math.min(1, this.introT / dur);
    const e = u * u * (3 - 2 * u);
    const f = (1 - e) * (P.length - 1);
    const i0 = Math.floor(f), i1 = Math.min(P.length - 1, i0 + 1), k = f - i0;
    const a = P[i0], b = P[i1];
    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
    const side = Math.sin(this.introT * 0.4) * 4;
    const pos = v3(x + 6 + side, y + 4.5 + 5 * (1 - e), z - 8 - 3 * e);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(v3(x * 0.9, y + 1.2, z + 5 * (1 - e)));
    this.camera.fov = 0.8;
    this.camPos.copyFrom(pos);
    this.ui.subtitle(this.introT < 3 ? 'The lava is rising.' : 'Reach the beacon before it catches you.');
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
      else { this.ui.countdown('Go'); this.audio.beep(true); this.state = 'playing'; this.haptic('medium'); this._hintAt(0); }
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
    this.camPitch = clamp(this.camPitch + dy * 0.005 * sens, 0.02, 1.0);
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
    const auto = this.autoplay ? this.getAutoInput() : null;
    while (this.acc >= FIXED) {
      this.acc -= FIXED;
      w.update(FIXED, p);
      const mv = auto ? { x: auto.x, y: auto.y } : (this.controls.sprint ? this.controls.getMove() : stickTiers(this.controls.getMove(), 1.5 / 6.5));
      p.step(FIXED, {
        x: mv.x, y: mv.y,
        sprint: auto ? auto.sprint : this.controls.sprint,
        jump: auto ? auto.jump : jump,
        jumpHeld: auto ? true : (this.controls.jumpHeld || this.controls.keys.has('Space')),
      }, this.camYaw, w.course);
      jump = false; if (auto) auto.jump = false;
      if (p.jumpedEvent) { this.audio.jump(); p.onJump(); this.burst('dust', p.pos, 5); this.haptic('light'); this.jumpBaseY = p.pos.y; }
      if (p.bounceEvent) { this.audio.bounce(); p.onBounce(); this.burst('steam', p.pos, 26); this.trauma = Math.max(this.trauma, 0.2); this.haptic('medium'); this.jumpBaseY = p.pos.y; }
      if (p.landedEvent) {
        const k = Math.min(1, p.landSpeed / 20);
        this.audio.land(k); p.onLand(p.landSpeed); this.burst('dust', p.pos, 5 + k * 12);
        if (p.landSpeed > 16) this.trauma = Math.max(this.trauma, 0.22 * k);
        this.haptic(k > 0.6 ? 'medium' : 'light');
      }
      if (p.bumpEvent) { this.audio.hit(); p.onHit(); this.trauma = Math.max(this.trauma, 0.3); this.haptic('medium'); this.slowmo(0.55, 0.08); }
      const s = p.surface;
      if (s) this._onGround(s);
      if (this.state !== 'playing') break;
    }
    if (this.state !== 'playing') return;

    if (!p.grounded && p.vel.y < -14 && !run.fallPlayed) { run.fallPlayed = true; this.audio.fall(); }
    if (p.grounded) { run.fallPlayed = false; this.jumpBaseY = undefined; }
    const hs = Math.hypot(p.vel.x, p.vel.z);
    const tr = this.fx.trail;
    tr.emitter = new Vector3(p.pos.x, p.pos.y + 0.1, p.pos.z);
    tr.emitRate = p.grounded && this.controls.sprint && hs > 7 ? 24 : 0;
    if (p.grounded && hs > 2) { this._stepT = (this._stepT || 0) - dt * hs; if (this._stepT <= 0) { this._stepT = 2.0; this.audio.footstep(); } }

    this._pickups();
    if (p.pos.y < w.lavaY + 0.05) { this._die(); return; }

    const dist = p.pos.y - w.lavaY;
    const danger = clamp(1 - (dist - 1.5) / 7, 0, 1);
    this.audio.setDanger(danger);
    w.lava.material.setFloat('heat', danger);
    this._bubbleT = (this._bubbleT || 0) - dt;
    if (this._bubbleT <= 0) { this.audio.blorp(danger); this._bubbleT = 0.5 + Math.random() * (1.4 - danger * 0.9); }

    const nxt = L.platforms[Math.min(L.platforms.length - 1, run.lastGroundIdx + 1)];
    if (nxt && nxt.gapSprint && !this.controls.sprint && this.controls.sprintBtn) {
      this.controls.sprintBtn.classList.add('nudge');
      if (!run.sprintHinted) { run.sprintHinted = true; this.ui.hint('Long gap ahead: sprint, then jump at the edge'); }
    } else if (this.controls.sprintBtn) this.controls.sprintBtn.classList.remove('nudge');

    // gentle camera assist: drift behind the route when the player is not steering the camera
    if (this.lookIdle > 1.5 && hs > 1 && nxt) {
      const want = Math.atan2(nxt.x - p.pos.x, Math.max(2, nxt.z - p.pos.z)) * 0.5;
      this.camYaw += (want - this.camYaw) * Math.min(1, dt * 0.8);
    }

    const alpha = this.acc / FIXED;
    p.sync(dt, w, alpha);
    w.interpolate(alpha);
    this._camera(dt, 6);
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
      this.burst('cp', s.checkpoint.at || v3(s.x, s.y + s.hy + 0.4, s.z), 50);
      this.ui.banner('Waystone lit', 'You will return here if the lava takes you', 'cp');
      this.slowmo(0.5, 0.25);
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
        this.burst('coin', v3(c.cx, c.cy, c.cz), 12);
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
        this.burst('gem', v3(g.cx, g.cy, g.cz), 34);
        const sp = this._screen(v3(g.cx, g.cy + 0.5, g.cz));
        this.ui.popup(sp.x, sp.y, '+5', 'gem');
        this.haptic('medium');
      }
    }
    for (const r of this.world.relics) {
      if (r.taken) continue;
      const dx = r.cx - p.x, dy = r.cy - cy, dz = r.cz - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.6) {
        r.taken = true; r.mesh.setEnabled(false);
        this.run.relic = true;
        this.audio.relic();
        this.burst('relic', v3(r.cx, r.cy, r.cz), 70);
        this.ui.banner('Ember idol found', 'A secret of the old temple', 'relic');
        this.slowmo(0.5, 0.3);
        this.haptic('heavy');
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
    this.burst('splash', at, 50); this.burst('smoke', at, 18);
    this.ui.flash('burn');
    this.trauma = 0.5;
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
        this.burst('cp', v3(p.pos.x, p.pos.y + 0.5, p.pos.z), 30);
        this.ui.toast(run.lives === 1 ? 'Last life' : `${run.lives} lives left`);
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
    if (run.relic) this.save.recordRelic(this.levelNum);
    this._menuDirty = true;
    // the beacon on the finish shrine catches fire
    if (this.world.lightBeacon()) { this.audio.ignite(); if (this.world.beaconAt) this.burst('embers', this.world.beaconAt, 160); }
    const p = this.player.pos;
    this.burst('embers', v3(p.x, p.y + 1, p.z), 90);
    this.slowmo(0.35, 0.6);
    this.trauma = 0.12;
    this.haptic('heavy');
    this.player.celebrate();
    this.ui.hideHud();
    this.ui.banner('Escaped', null, 'win');
    const res = {
      level: this.levelNum, name: this.level.name, time: run.time, best: this.save.bestTime(this.levelNum), newBest, par: this.level.par,
      coins: run.coins, coinsTotal: this.world.coins.length, gems: run.gems, gemsTotal: this.world.gems.length,
      lives: run.lives, stars, hasNext: this.levelNum < LEVEL_COUNT, relic: run.relic, hasRelic: !!this.level.relic,
      chapter: this.level.chapter,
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
    }, 1600);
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
    // Zain back on the last safe island, catching his breath, for the result scene
    const sd = this.world.solids[this.run.respawnIdx] || this.world.solids[0];
    this.player.spawn({ x: sd.x, y: sd.y + sd.hy, z: sd.z });
    this.player.setVisible(true);
    this.player.sulk();
    this.world.lavaY = Math.min(this.world.lavaY, sd.y + sd.hy - 2.5);
    this.burst('smoke', v3(sd.x, sd.y + sd.hy + 1.2, sd.z), 12);
    this._winYaw = undefined;
    this.ui.failure(res, { retry: () => this.start(this.levelNum), menu: () => this.showMenu() });
  }

  _endFrame(dt) {
    this.endT += dt;
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    if (this.endT > (this.state === 'fail' ? 0 : 1.0)) {
      // slow orbit from the side: Zain on the left third (the result stele covers the right half),
      // the lit shrine and the lava behind him
      this._winYaw = (this._winYaw ?? 1.15) + dt * 0.06;
      const yaw = this._winYaw, p = this.player.pos;
      const ox = Math.sin(yaw), oz = Math.cos(yaw); // camera offset direction from Zain
      const fx = -ox, fz = -oz, rx = fz, rz = -fx; // camera forward and screen-right
      this.player.facing = Math.atan2(ox, oz) - 0.35;
      const d = 5.0;
      const want = v3(p.x + ox * d + rx * 0.4, p.y + 1.75, p.z + oz * d + rz * 0.4);
      const k = 1 - Math.exp(-2.5 * dt);
      this.camPos.x += (want.x - this.camPos.x) * k; this.camPos.y += (want.y - this.camPos.y) * k; this.camPos.z += (want.z - this.camPos.z) * k;
      const tg = v3(p.x + rx * 1.35, p.y + 1.05, p.z + rz * 1.35);
      this.camTarget.x += (tg.x - this.camTarget.x) * k; this.camTarget.y += (tg.y - this.camTarget.y) * k; this.camTarget.z += (tg.z - this.camTarget.z) * k;
      this.camera.position.copyFrom(this.camPos); this.camera.setTarget(this.camTarget);
      this.camera.fov += (0.78 - this.camera.fov) * k;
      return;
    }
    this._camera(dt, 3);
  }

  _progress() {
    const L = this.level;
    return clamp((this.player.pos.z - L.spawn.z) / (L.finishZ - L.spawn.z), 0, 1);
  }

  _updateHud() {
    const run = this.run, L = this.level;
    const lavaProg = (this.world.lavaY - L.lavaStart) / (L.finishY - L.lavaStart);
    this.ui.updateHud({
      time: run.time, par: L.par, coins: run.coins, gems: run.gems, lives: run.lives, relic: run.relic, hasRelic: !!L.relic,
      progress: this._progress(), lavaProgress: clamp(lavaProg, 0, 1),
      heroProgress: clamp((this.player.pos.y - L.lavaStart) / (L.finishY - L.lavaStart), 0, 1),
      lavaDist: this.player.pos.y - this.world.lavaY,
    });
  }

  // segment vs. axis-aligned box (course solids) — returns the entry fraction or Infinity
  _rayBox(o, d, s) {
    let t0 = 0, t1 = 1;
    for (const [oa, da, c, h] of [[o.x, d.x, s.x, s.hx], [o.y, d.y, s.y, s.hy], [o.z, d.z, s.z, s.hz]]) {
      if (Math.abs(da) < 1e-6) { if (oa < c - h || oa > c + h) return Infinity; continue; }
      let a = (c - h - oa) / da, b = (c + h - oa) / da;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return Infinity;
    }
    return t0;
  }

  // cinematic chase camera: low behind Zain, look-ahead, steady framing in jumps, pushed in front of
  // rock it would clip into, always above the lava, little shake
  _camera(dt, follow) {
    const p = this.player.rpos, v = this.player.vel;
    const la = 0.3;
    // in the air, frame between the take-off height and the current height (no bobbing)
    const baseY = this.player.grounded || this.jumpBaseY === undefined ? p.y : Math.min(p.y, this.jumpBaseY + 0.6 + Math.max(0, p.y - this.jumpBaseY) * 0.45);
    const target = v3(p.x + v.x * la, baseY + 1.35, p.z + v.z * la);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const hs = Math.hypot(v.x, v.z);
    const dist = this.camDist + Math.min(1.2, Math.max(0, hs - 6.5) * 0.35);
    const desired = v3(
      target.x - Math.sin(this.camYaw) * cp * dist,
      target.y + sp * dist + 0.55,
      target.z - Math.cos(this.camYaw) * cp * dist,
    );
    // collision: pull the camera in front of any rock between Zain and the camera
    const o = v3(target.x, target.y, target.z), d = desired.subtract(o);
    let hit = 1;
    if (this.world) for (const s of this.world.course.solids) { if (!s.active || s.isPusher) continue; const t = this._rayBox(o, d, s); if (t < hit) hit = t; }
    if (hit < 1) { const k = Math.max(0.25, hit - 0.08); desired.copyFrom(o.add(d.scale(k))); desired.y += (1 - k) * 1.2; }
    desired.y = Math.max(desired.y, this.world.lavaY + (this.state === 'dying' ? 3.2 : 1.3));
    const k = 1 - Math.exp(-follow * dt);
    this.camPos.x += (desired.x - this.camPos.x) * k;
    this.camPos.y += (desired.y - this.camPos.y) * k * 0.8;
    this.camPos.z += (desired.z - this.camPos.z) * k;
    const tk = 1 - Math.exp(-8 * dt);
    this.camTarget.x += (target.x - this.camTarget.x) * tk;
    this.camTarget.y += (target.y - this.camTarget.y) * tk;
    this.camTarget.z += (target.z - this.camTarget.z) * tk;
    this.camera.position.copyFrom(this.camPos);
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
      const s = this.trauma * this.trauma * 0.35, t = performance.now() / 1000;
      this.camera.position.x += Math.sin(t * 41) * s;
      this.camera.position.y += Math.sin(t * 53 + 1) * s;
    }
    this.camera.setTarget(this.camTarget);
    const want = 0.86 + Math.max(0, hs - 7) * 0.025 + (this.state === 'playing' && v.y < -12 ? 0.04 : 0);
    this.fov += (want - this.fov) * Math.min(1, dt * 3);
    this.camera.fov = this.fov;
  }

  // ---------- automated-test helpers ----------
  getAutoInput() {
    if (!this.world || !this.run) return { x: 0, y: 0, jump: false, sprint: false };
    return autoInput(this.world.course, this.player, this.run, this.camYaw);
  }

  perf() {
    const I = this.instr;
    return {
      drawCalls: I.drawCallsCounter.current, frameMs: +I.frameTimeCounter.lastSecAverage.toFixed(2),
      activeMeshes: this.scene.getActiveMeshes().length, meshes: this.scene.meshes.length,
      materials: this.scene.materials.length, tier: this.qualityTier, renderW: this.engine.getRenderWidth(), renderH: this.engine.getRenderHeight(),
    };
  }

  debugState() {
    return {
      state: this.state, level: this.levelNum,
      pos: this.player ? { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z } : null,
      grounded: this.player?.grounded,
      run: this.run ? { time: this.run.time, coins: this.run.coins, lives: this.run.lives, idx: this.run.lastGroundIdx, relic: this.run.relic } : null,
      lavaY: this.world?.lavaY, platforms: this.level?.platforms.length, fps: this.engine.getFps(), tier: this.qualityTier,
    };
  }
}

export { fmtTime };

// Stick tiers (GTA/RDR style): the first half of the stick is a calm walk (top ~1.5 m/s), the rest
// ramps from a jog to the full run, so a light touch never plays a running gait.
function stickTiers(mv, walkShare) {
  const m = Math.min(1, Math.hypot(mv.x, mv.y));
  if (m <= 0.08) return { x: 0, y: 0 };
  const k = m < 0.55 ? (m - 0.08) / 0.47 * walkShare : walkShare + (1 - walkShare) * Math.min(1, (m - 0.55) / 0.4);
  return { x: mv.x / m * k, y: mv.y / m * k };
}
