// Game controller: scene + camera, quality, menus, the live episode (fixed-step simulation bridged
// to the views), events -> sound/effects/HUD, round changes, eliminations with slow-mo replays and
// the podium ceremony.
import {
  Scene, Vector3, Color3, Color4, UniversalCamera, DefaultRenderingPipeline, ImageProcessingConfiguration, ShadowGenerator,
  MeshBuilder, TransformNode, DynamicTexture, StandardMaterial,
} from '@babylonjs/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { Match, DT, COUNTDOWN } from './sim/match.js';
import { EPISODES, EPISODE_COUNT, episode, applauseFor, SETS } from './sim/episodes.js';
import { Studio, PIT_Y } from './studio.js';
import { FloorView } from './floorView.js';
import { BeanView } from './beanView.js';
import { Fx } from './fx.js';
import { beanMats, coinMesh, plastic, stripeTexture } from './props.js';
import { costume, NPC_LOOKS } from './costumes.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const HOST_LINES = {
  intro: (ep, n) => `Tonight on episode ${ep.n}: ${n} contestants, one floor. ${ep.idea}`,
};

export class Game {
  constructor(engine, ui, audio, controls, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.controls = controls; this.save = save;
    this.state = 'boot';
    this.camYaw = 0; this.lookYaw = 0; this.camPitch = 0.86; this.camDist = 13.2;
    this.timeScale = 1; this.slowT = 0; this.trauma = 0; this.acc = 0; this.t = 0;
    this.epNum = Math.min(save.data.unlocked, EPISODE_COUNT);
    this._setupScene();
    window.__game = this;
  }

  get quality() { return this.save.settings.graphics; }

  _setupScene() {
    const s = new Scene(this.engine);
    this.scene = s;
    s.skipPointerMovePicking = true;
    s.autoClear = true;
    const ip = s.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL ?? ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.05; ip.contrast = 1.08;
    const cam = new UniversalCamera('cam', v3(0, 10, -14), s);
    cam.minZ = 0.2; cam.maxZ = 1200; cam.fov = 0.82; cam.inputs.clear();
    this.camera = cam; this.camPos = cam.position.clone(); this.camTarget = v3(0, 0, 0);
    this.studio = new Studio(s);
    this.floor = new FloorView(s);
    this.mats = beanMats(s);
    this.mats.coinRim = plastic(s, 'coinRim', '#E8A800', { spec: 0.9, power: 60 });
    this.studio.mats = this.mats;
    this.coinProto = coinMesh(s); this.coinProto.setEnabled(false);
    this.coinViews = new Map();
    this.beanViews = [];
    this.fx = null;
    this.pipe = null; this.shadowGen = null;
    s.onBeforeRenderObservable.add(() => this._frame());
  }

  applyQuality() {
    const q = this.quality;
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(q === 'low' ? 1 / 0.75 : q === 'high' ? 1 / Math.min(dpr, 1.5) : 1);
    if (q === 'high' && !this.pipe) {
      const p = new DefaultRenderingPipeline('pipe', false, this.scene, [this.camera]);
      p.samples = 1; p.fxaaEnabled = true; p.bloomEnabled = true; p.bloomThreshold = 0.86; p.bloomWeight = 0.22; p.bloomKernel = 48; p.bloomScale = 0.5;
      p.imageProcessingEnabled = true;
      const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.exposure = 1.05; ip.contrast = 1.1;
      ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new Color4(0.09, 0.19, 0.43, 0); ip.vignetteStretch = 0.4;
      this.pipe = p;
    } else if (q !== 'high' && this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (q === 'high' && !this.shadowGen) {
      const sg = new ShadowGenerator(1024, this.studio.key); sg.useBlurExponentialShadowMap = true; sg.blurKernel = 16; sg.setDarkness(0.35);
      this.studio.key.shadowMinZ = 1; this.studio.key.shadowMaxZ = 80; this.studio.key.autoUpdateExtends = true;
      this.shadowGen = sg;
    } else if (q !== 'high' && this.shadowGen) { this.shadowGen.dispose(); this.shadowGen = null; }
    this._hookShadows();
    if (this.fx) this.fx.q = q;
    this.controls.setLayout(this.save.settings.ctlSize, this.save.settings.ctlAlpha);
  }

  _hookShadows() {
    if (!this.shadowGen) return;
    const map = this.shadowGen.getShadowMap(); map.renderList.length = 0;
    for (const bv of this.beanViews) bv.parts.shell && map.renderList.push(bv.parts.shell);
    for (const m of this.floor.meshes) m.receiveShadows = true;
  }

  async boot(onProgress) {
    onProgress(0.3);
    this.fx = new Fx(this.scene, this.quality);
    this._buildSet(episode(this.epNum).set);
    onProgress(0.7);
    this.applyQuality();
    this._startDemo();
    await this.scene.whenReadyAsync();
    onProgress(0.95);
  }

  _buildSet(setId, arenaRadius = 11) {
    if (this.setId === setId && this.arenaR === arenaRadius) return;
    this.setId = setId; this.arenaR = arenaRadius;
    this.studio.dynamic.clear();
    this.studio.build(setId, this.quality, arenaRadius);
  }

  // ---------------- attract mode behind the menus ----------------
  _startDemo() {
    const ep = episode(this.epNum);
    this._buildSet(ep.set, this._arenaRadius(ep));
    this.match = new Match(ep.n, { autopilot: true, seed: (Math.random() * 1e9) | 0 });
    this.match.demo = true;
    this._buildViews(true);
    this.camYaw = 0.6;
  }

  _arenaRadius(ep) { return ep.shape === 'square' ? (ep.size - 1) * 1.05 * 1.414 * 0.8 + 1 : ep.size * 2.15 + 1; }

  _buildViews(demo) {
    for (const bv of this.beanViews) bv.dispose();
    this.beanViews = [];
    for (const [, cv] of this.coinViews) cv.dispose();
    this.coinViews.clear();
    this.floor.build(this.match.arena, this.setId);
    const lookP = costume(this.save.data.costume);
    this.match.beans.forEach((b, i) => {
      const look = b.isPlayer ? lookP : NPC_LOOKS[(i * 3 + this.match.seed) % NPC_LOOKS.length];
      const bv = new BeanView(this.scene, this.mats, look, `${b.id}-${Date.now() % 100000}`, b.isPlayer && !demo);
      b.look = look;
      this.beanViews.push(bv);
    });
    this.splashed = new Set();
    this.podiumBeans = null;
    this._sweeperView();
    this._hookShadows();
    this._podium?.dispose(); this._podium = null;
  }

  // the inflatable pool-noodle sweeper (only in rounds that have one)
  _sweeperView() {
    if (this._sweepNode) { this._sweepNode.dispose(false, true); this._sweepNode = null; }
    const sw = this.match && this.match.sweep; if (!sw) return;
    const s = this.scene, node = new TransformNode('sweeper', s);
    const tex = stripeTexture(s, '#FF6FB5', '#FFD43B', 'noodleStripes', 14, true);
    tex.uScale = 1; tex.vScale = 1;
    const noodle = MeshBuilder.CreateCapsule('noodle', { radius: 0.34, height: sw.len * 2 + 0.6, tessellation: 18, subdivisions: 1 }, s);
    noodle.material = plastic(s, 'noodleM', '#ffffff', { spec: 0.6, power: 50, rim: 0.3, tex });
    noodle.rotation.z = Math.PI / 2; noodle.parent = node;
    const hub = MeshBuilder.CreateCylinder('hub', { diameter: 1.7, height: 1.5, tessellation: 24 }, s);
    hub.material = plastic(s, 'hubM', '#16306E', { spec: 0.6, rim: 0.2 }); hub.position.y = 0.2;
    const cap = MeshBuilder.CreateSphere('hubCap', { diameter: 1.4, segments: 12 }, s); cap.material = plastic(s, 'hubCapM', '#FFD43B', { spec: 0.7 }); cap.parent = hub; cap.position.y = 0.75; cap.scaling.y = 0.6;
    const root = new TransformNode('sweeperRoot', s); node.parent = root; hub.parent = root;
    root.position.y = this.match.arena.floorY[0] + 0.36;
    this._sweepNode = root; this._sweepArm = node;
    if (this.shadowGen) this.shadowGen.getShadowMap().renderList.push(noodle);
  }

  // ---------------- menus ----------------
  showMenu() {
    this.state = 'menu';
    this.controls.unmount();
    this.audio.setMusic(0);
    if (!this.match || !this.match.demo) this._startDemo();
    const ep = episode(this.epNum);
    this.studio.setLed({ title: 'FLOOR IS DISAPPEARING', sub: `EPISODE ${ep.n} · ${ep.title.toUpperCase()}` });
    this.ui.menu({
      ep, coins: this.save.data.coins, applause: this.save.totalApplause(), sound: this.save.settings.music || this.save.settings.sfx,
      onPlay: () => this.start(this.epNum),
      onEpisodes: () => this.showEpisodes(),
      onWardrobe: () => this.showWardrobe(),
      onRules: () => this.showRules(),
      onSettings: () => this.showSettings(() => this.showMenu()),
      onSound: () => { const on = !(this.save.settings.music || this.save.settings.sfx); this.save.setSetting('music', on); this.save.setSetting('sfx', on); this.audio.applySettings(); return on; },
    });
  }

  showEpisodes() {
    this.state = 'episodes';
    this.ui.episodes({
      save: this.save, episodes: EPISODES, sets: SETS, current: this.epNum,
      onPick: (n) => { this.epNum = n; this.start(n); },
      onTab: (setId) => { const first = EPISODES.find((e) => e.set === setId); if (first) { this._buildSet(setId, this._arenaRadius(first)); this.epNumPreview = first.n; this.match = null; this._startDemoFor(first.n); } },
      onBack: () => { this._startDemoFor(this.epNum); this.showMenu(); },
    });
  }

  _startDemoFor(n) { const keep = this.epNum; this.epNum = n; this._startDemo(); this.epNum = keep; }

  showWardrobe() {
    this.state = 'wardrobe';
    this.ui.wardrobe({
      save: this.save,
      onPreview: (id) => this._previewCostume(id),
      onBuy: (c) => { const ok = this.save.buy(c); if (ok) { this.audio.play('ding'); this.audio.cheer(0.5); this._previewCostume(c.id); } return ok; },
      onWear: (id) => { this.save.wear(id); this.audio.play('click'); },
      onBack: () => { this._wardrobeOff(); this.showMenu(); },
    });
    this._previewCostume(this.save.data.costume);
  }

  _previewCostume(id) {
    if (this._wardrobeBean) this._wardrobeBean.dispose();
    const c = costume(id);
    const bv = new BeanView(this.scene, this.mats, c, 'wardrobe-' + id + Date.now() % 1000, false);
    this._wardrobeBean = bv;
    if (!this._pedestal) {
      const s = this.scene, ped = MeshBuilder.CreateCylinder('pedestal', { diameterTop: 2.4, diameterBottom: 2.7, height: 0.6, tessellation: 40 }, s);
      ped.material = plastic(s, 'pedM', '#ffffff', { spec: 0.5, rim: 0.25, tex: stripeTexture(s, '#FF6FB5', '#FFD43B', 'pedStripes', 12, true) });
      const top = MeshBuilder.CreateCylinder('pedTop', { diameter: 2.3, height: 0.08, tessellation: 40 }, s); top.material = plastic(s, 'pedTopM', '#FFF7E8', { spec: 0.4 }); top.parent = ped; top.position.y = 0.32;
      this._pedestal = ped;
    }
    this._pedestal.setEnabled(true); this._pedestal.position.set(0, 0.6, -7.2);
    this._wardrobeT = 0;
  }
  _wardrobeOff() { if (this._wardrobeBean) { this._wardrobeBean.dispose(); this._wardrobeBean = null; } if (this._pedestal) this._pedestal.setEnabled(false); this._startDemo(); }

  showRules() { this.state = 'rules'; this.ui.rules({ onBack: () => this.showMenu() }); }

  showSettings(back) {
    const prev = this.state;
    this.state = this.state === 'paused' ? 'paused' : 'settings';
    this.ui.settings({
      settings: this.save.settings,
      onChange: (k, v) => {
        this.save.setSetting(k, v);
        if (k === 'graphics') { this.applyQuality(); this.studio.build(this.setId, this.quality, this.arenaR); this.studio.setLed(this._ledState || { title: 'FLOOR IS DISAPPEARING', sub: 'LIVE' }); }
        if (k === 'music' || k === 'sfx') this.audio.applySettings();
        if (k === 'ctlSize' || k === 'ctlAlpha') this.controls.setLayout(this.save.settings.ctlSize, this.save.settings.ctlAlpha);
      },
      onReset: () => { this.save.reset(); this.epNum = 1; },
      onBack: () => { this.state = prev === 'paused' ? 'paused' : this.state; back(); },
    });
  }

  // ---------------- episode flow ----------------
  start(n) {
    this.epNum = n;
    const ep = episode(n);
    this.audio.unlock();
    this.ui.clear();
    if (this._wardrobeBean) { this._wardrobeBean.dispose(); this._wardrobeBean = null; }
    if (this._pedestal) this._pedestal.setEnabled(false);
    this._introAuto = false; this.podiumBeans = null; this.replayBean = null;
    this._buildSet(ep.set, this._arenaRadius(ep));
    const seed = window.__seed ?? ((Math.random() * 1e9) | 0);
    this.match = new Match(n, { seed });
    this._buildViews(false);
    this.run = { coins: 0, events: 0 };
    this.timeScale = 1; this.slowT = 0; this.acc = 0;
    this.camYaw = 0; this.lookYaw = 0;
    this.result = null; this.lastResult = null;
    this._ledState = { big: `${this.match.npcAlive + 1}`, sub: 'CONTESTANTS LEFT' };
    this.studio.setLed(this._ledState);
    this.controls.mount();
    this.controls.setLayout(this.save.settings.ctlSize, this.save.settings.ctlAlpha);
    this.controls.setHidden(true);
    this.ui.hud({ ep, beans: this.match.beans, onPause: () => this.pause() });
    this.audio.setMusic(1);
    // intro crane shot with the host's lower-third, once every new material is ready (no pop-in)
    this.state = 'loading';
    this.timers = [];
    const go = () => {
      if (this.state !== 'loading') return;
      this.state = 'intro'; this.introT = 0; this._snapCamera();
      this.ui.intro({ ep, host: HOST_LINES.intro(ep, this.match.beans.length), onSkip: () => this._endIntro() });
      this.audio.play('sting'); this.audio.cheer(0.7);
    };
    this.scene.executeWhenReady(go);
  }

  _endIntro() {
    if (this.state !== 'intro') return;
    this.ui.closeIntro();
    if (!this.save.data.tutorialDone && this.epNum === 1) {
      this.state = 'tutorial';
      this.ui.tutorial({ onOk: () => { this.save.data.tutorialDone = true; this.save.persist(); this._beginCountdown(); } });
      return;
    }
    this._beginCountdown();
  }

  _beginCountdown() {
    this.state = 'playing';
    this.controls.setHidden(false);
    this.lastCount = 4;
    this._snapCamera();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.controls.setHidden(true);
    this.audio.setMusic(0);
    this.ui.pause({
      onResume: () => this.resume(),
      onSettings: () => this.showSettings(() => this._reopenPause()),
      onQuit: () => { this.ui.clear(); this.showMenu(); },
    });
  }
  _reopenPause() { this.state = 'playing'; this.pause(); }
  resume() {
    if (this.state !== 'paused') return;
    this.ui.closePause();
    this.state = 'playing';
    this.controls.setHidden(false); this.controls.reset();
    this.audio.setMusic(1);
  }

  onBack() {
    switch (this.state) {
      case 'playing': this.pause(); return true;
      case 'paused': this.resume(); return true;
      case 'intro': this._endIntro(); return true;
      case 'episodes': case 'rules': case 'settings': this.showMenu(); return true;
      case 'wardrobe': this._wardrobeOff(); this.showMenu(); return true;
      case 'result': this.showMenu(); return true;
      case 'menu': return false;
      default: return true;
    }
  }
  onAppPause() { if (this.state === 'playing') this.pause(); }
  onAppResume() { /* stays paused until the player taps Resume */ }

  // ---------------- per frame ----------------
  // game-clock timers (follow the render clock, so they also work with a stepped clock)
  after(sec, fn) { (this.timers || (this.timers = [])).push({ t: sec, fn }); }

  _frame() {
    const raw = Math.min(this.engine.getDeltaTime() / 1000, 0.1);
    if (this.timers && this.timers.length) {
      const due = [];
      this.timers = this.timers.filter((tm) => { tm.t -= raw; if (tm.t <= 0) { due.push(tm.fn); return false; } return true; });
      due.forEach((fn) => fn());
    }
    this.frameDt = raw;
    this.t += raw;
    this.fps = this.engine.getFps();
    // slow motion
    if (this.slowT > 0) { this.slowT -= raw; if (this.slowT <= 0) this.timeScale = 1; }
    const dt = raw * this.timeScale;
    const m = this.match;
    const live = this.state === 'playing' || this.state === 'menu' || this.state === 'episodes' || this.state === 'rules' || this.state === 'settings' || this.state === 'result' || this.state === 'tutorial' || this.state === 'intro';
    if (m && live) {
      const simRuns = this.state === 'playing' || (m.demo && this.state !== 'intro') || this.state === 'result';
      if (simRuns) {
        this.acc += dt;
        let n = 0;
        while (this.acc >= DT && n < 8) {
          if (this.state === 'playing') this._applyInput();
          m.step(DT); this.acc -= DT; n++;
          this._events(m.take());
        }
        if (n === 8) this.acc = 0;
      }
      if (m.demo && (m.result || m.time > 70)) this._startDemo();
    }
    this._camera(raw);
    // views
    if (m) {
      this.floor.update(dt, this.t);
      const celebrate = this.state === 'result' && m.result === 'won';
      m.beans.forEach((b, i) => {
        const bv = this.beanViews[i]; if (!bv) return;
        if (this.state === 'wardrobe') { bv.setVisible(false); return; }
        if (b.isPlayer && !b.alive && this.state === 'result') {
          // the eliminated player sits dazed in the ball pit
          const fake = { x: b.x, y: Math.max(b.y, PIT_Y - 0.55), z: b.z, vx: 0, vy: b.y > PIT_Y ? b.vy : 0, vz: 0, onGround: b.y <= PIT_Y - 0.5, alive: b.y > PIT_Y, yaw: b.yaw, panic: 1 };
          bv.setVisible(true); bv.update(fake, null, dt, this.t, { sad: b.y <= PIT_Y, hideMarker: true }); return;
        }
        if (!b.alive && b.y < PIT_Y - 1 && !(this.podiumBeans && this.podiumBeans.includes(b))) { bv.setVisible(false); return; }
        if (this.podiumBeans && this.podiumBeans.includes(b)) { this._podiumPose(b, bv); return; }
        bv.setVisible(true);
        // falling into the pit: splash once
        if (!b.alive && !this.splashed.has(b) && b.y < PIT_Y + 0.6) {
          this.splashed.add(b);
          const p = v3(b.x, PIT_Y + 0.2, b.z);
          this.fx.burst('splash', p, 34, [v3(-1, 2, -1), v3(1, 3.5, 1)]); this.fx.burst('splash2', p, 22, [v3(-1, 2, -1), v3(1, 3.5, 1)]);
          this.audio.play('splash', { vol: b.isPlayer ? 1 : 0.6 });
        }
        bv.update(b, m.arena, dt, this.t, { celebrate: celebrate && b.isPlayer, sad: this.state === 'result' && m.result === 'lost' && b.isPlayer, hideMarker: this.state !== 'playing' });
      });
      this._coinsView(dt);
      if (this._sweepArm && m.sweep) this._sweepArm.rotation.y = -m.sweep.a;
    }
    BeanView.flushBlobs();
    if (this._wardrobeBean) {
      this._wardrobeT += raw;
      const fake = { x: 0, y: 0.96, z: -7.2, vx: 0, vz: 0, vy: 0, onGround: true, alive: true, yaw: 0 };
      this._wardrobeBean.update(fake, null, raw, this.t, { faceYaw: Math.PI + Math.sin(this.t * 0.7) * 0.6 });
    }
    const excite = this.state === 'result' ? 1 : m && !m.demo ? Math.min(1, (m.beans.length - m.alive.length) / Math.max(1, m.beans.length - 1)) * 0.6 + (m.phase === 'roundEnd' ? 0.4 : 0) : 0.2;
    this.studio.update(raw, { excite, hostTalk: this.state === 'intro' || (m && m.phase === 'countdown' && !m.demo) });
    // HUD + countdown
    if (this.state === 'playing' && m) this._hud();
    // automatic quality step-down on slow phones (medium -> low once)
    if (this.state === 'playing' && this.quality === 'medium' && !this._autoLowDone) {
      this._fpsLowT = this.fps < 30 ? (this._fpsLowT || 0) + raw : 0;
      if (this._fpsLowT > 5 && !window.__noAutoQuality) { this._autoLowDone = true; this.save.setSetting('graphics', 'low'); this.applyQuality(); this.studio.build(this.setId, 'low', this.arenaR); this.studio.setLed(this._ledState); this.ui.toast('Graphics set to Low for smoother play'); }
    }
  }

  _applyInput() {
    const m = this.match, b = m.player, c = this.controls;
    if (!b.alive) return;
    const mv0 = c.getMove();
    // stick tiers (as in GTA/RDR): the first half of the stick is a calm walk (<= 1.5 m/s), the rest
    // ramps from a jog to the full run, so a light touch never plays a running gait
    const m0 = Math.min(1, Math.hypot(mv0.x, mv0.y));
    const k = m0 <= 0.08 ? 0 : (m0 < 0.55 ? (m0 - 0.08) / 0.47 * (1.5 / 6.2) : 1.5 / 6.2 + (1 - 1.5 / 6.2) * Math.min(1, (m0 - 0.55) / 0.4));
    const mv = m0 > 1e-4 ? { x: mv0.x / m0 * k, y: mv0.y / m0 * k } : { x: 0, y: 0 };
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    b.input.x = rx * mv.x + fx * mv.y;
    b.input.z = rz * mv.x + fz * mv.y;
    if (c.consumeJump()) b.input.jump = true;
    b.input.jumpHeld = c.jumpHeld;
  }

  // autopilot for tests/video: what the joystick should do this frame
  getAutoInput() {
    const m = this.match, b = m && m.player;
    if (!b || !b.alive || m.phase !== 'live') return { x: 0, y: 0, jump: false };
    m._ai(b, this.frameDt || 1 / 60);
    const wx = b.input.x, wz = b.input.z, jump = b.input.jump; b.input.jump = false;
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    return { x: wx * rx + wz * rz, y: wx * fx + wz * fz, jump, held: b.input.jumpHeld };
  }

  _camera(dt) {
    const cam = this.camera, m = this.match;
    let target, dist = this.camDist, pitch = this.camPitch;
    const look = this.controls.consumeLook ? this.controls.consumeLook() : 0;
    if (this.state === 'playing' || this.state === 'paused') {
      this.camYaw += look * 0.0055 * this.save.settings.camSens;
      this.lookYaw = this.camYaw;
      const b = m.player;
      const focus = this.replayBean && this.slowT > 0 ? this.replayBean : b;
      target = v3(focus.x + focus.vx * 0.25, Math.max(focus.y, m.arena.lowestY() - 1) + 0.8, focus.z + focus.vz * 0.25);
      if (!b.alive && focus === b) { target.y = Math.max(b.y, PIT_Y + 2); dist = 9; pitch = 0.5; }
      if (focus !== b) { dist = 8; pitch = 0.45; }
      if (m.phase === 'countdown' && !m.demo) { const u = Math.min(1, m.phaseT / COUNTDOWN); dist = lerp(17, this.camDist, u * u); pitch = lerp(0.85, this.camPitch, u); }
    } else if (this.state === 'intro') {
      this.introT += dt;
      const u = Math.min(1, this.introT / 4.5), e = u * u * (3 - 2 * u);
      this.camYaw = lerp(2.2, 0, e);
      target = v3(0, -0.5, 0); dist = lerp(21, 17, e); pitch = lerp(0.38, 0.8, e);
      if (this.introT > 4.8 && !this._introAuto) { this._introAuto = true; this.after(0, () => this._endIntro()); }
    } else if (this.state === 'wardrobe') {
      target = v3(0.9, 1.65, -7.2); dist = 5.4; pitch = 0.12; this.camYaw = 0;
    } else if (this.state === 'result' && this._podium) {
      target = v3(0, 1.0, 0); dist = 9.6; pitch = 0.12; this.camYaw = lerp(this.camYaw, Math.sin(this.t * 0.3) * 0.25, dt * 2);
    } else if (this.state === 'result' && m) {
      target = v3(m.player.x, Math.max(m.player.y, PIT_Y + 0.4), m.player.z); dist = 7.5; pitch = 0.55;
    } else {
      // menus: a slow crane orbit around the floor
      this.camYaw += dt * 0.07;
      target = v3(0, -2.6, 0); dist = 23; pitch = 0.46;
    }
    const ox = Math.sin(this.camYaw) * Math.cos(pitch) * dist, oz = Math.cos(this.camYaw) * Math.cos(pitch) * dist, oy = Math.sin(pitch) * dist;
    const want = v3(target.x - ox, target.y + oy, target.z - oz);
    const k = this.state === 'playing' ? 7 : 3;
    if (this._snap) { this.camPos.copyFrom(want); this.camTarget.copyFrom(target); this._snap = false; }
    this.camPos = Vector3.Lerp(this.camPos, want, Math.min(1, dt * k));
    this.camTarget = Vector3.Lerp(this.camTarget, target, Math.min(1, dt * (k + 2)));
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma * 0.35;
    cam.position.set(this.camPos.x + (Math.random() - 0.5) * sh, this.camPos.y + (Math.random() - 0.5) * sh, this.camPos.z + (Math.random() - 0.5) * sh);
    cam.setTarget(this.camTarget);
    this.studio.fadeNear(cam.position, this.camTarget);
  }
  _snapCamera() { this._snap = true; }

  _haptic(style = 'light') {
    if (!this.save.settings.haptics) return;
    try {
      if (Capacitor.isNativePlatform()) Haptics.impact({ style: style === 'heavy' ? ImpactStyle.Heavy : style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
      else if (navigator.vibrate) navigator.vibrate(style === 'heavy' ? 40 : 12);
    } catch (e) { /* */ }
  }

  _near(p, r = 6) { const b = this.match.player; return Math.hypot(p.x - b.x, p.z - b.z) < r; }

  _events(evs) {
    const m = this.match, demo = m.demo;
    for (const e of evs) {
      const me = e.bean && e.bean.isPlayer;
      switch (e.type) {
        case 'jump': if (!demo && me) { this.audio.play('jump'); this._haptic(); } break;
        case 'land':
          if (!demo && me) { this.audio.play('land', { vol: Math.min(1, e.v / 10) }); if (e.v > 9) { this.trauma = Math.min(1, this.trauma + 0.25); this._haptic('medium'); } }
          if (e.v > 7) this.fx.burst('puff', v3(e.bean.x, e.bean.y + 0.1, e.bean.z), 6);
          if (!demo && me && e.dropFloor) this.ui.host('Saved by the lower floor!', 1800);
          break;
        case 'bounce': this.fx.burst('ring', v3(e.tile.x, e.tile.y + 0.1, e.tile.z), 2); if (!demo && (me || this._near(e.bean))) this.audio.play('boing', { vol: me ? 1 : 0.5 }); if (me) this._haptic('medium'); break;
        case 'bump': {
          const p = v3((e.a.x + e.b.x) / 2, e.a.y + 0.9, (e.a.z + e.b.z) / 2);
          this.fx.burst('stars', p, 6);
          if (!demo && (e.a.isPlayer || e.b.isPlayer)) { this.audio.play('bump'); this.trauma = Math.min(1, this.trauma + 0.3); this._haptic('medium'); }
          else if (!demo && this._near(p, 8)) this.audio.play('bump', { vol: 0.4 });
          break;
        }
        case 'swept': this.fx.burst('stars', v3(e.bean.x, e.bean.y + 0.8, e.bean.z), 8); if (!demo) { this.audio.play('bump', { vol: e.bean.isPlayer ? 1 : 0.5 }); if (e.bean.isPlayer) { this.trauma = 0.6; this._haptic('heavy'); } } break;
        case 'tileWarn': if (!demo && this._near(e.tile, 5)) this.audio.play('tick', { vol: 0.7 }); break;
        case 'tileCrack': if (!demo && (me || this._near(e.tile, 4))) this.audio.play('crack', { vol: me ? 0.8 : 0.4 }); this.fx.burst('chip', v3(e.tile.x, e.tile.y + 0.05, e.tile.z), 5); break;
        case 'tileDrop': this.fx.burst('puff', v3(e.tile.x, e.tile.y - 0.2, e.tile.z), 5); if (!demo && this._near(e.tile, 7)) this.audio.play('drop', { vol: 0.5 }); break;
        case 'tileRegrow': this.floor.regrow(e.tile); this.fx.burst('ring', v3(e.tile.x, e.tile.y + 0.1, e.tile.z), 1); if (!demo && this._near(e.tile, 6)) this.audio.play('regrow', { vol: 0.5 }); break;
        case 'coin':
          if (!demo) { this.audio.play('coin'); this._haptic(); this.ui.coinPop(e.total); this.run.coins = e.total; }
          this.fx.burst('coin', v3(e.coin.x, e.coin.y, e.coin.z), 14);
          break;
        case 'roundStart':
          if (e.round > 0) {
            this.floor.build(m.arena, this.setId); this._hookShadows(); this._sweeperView();
            for (const t of m.arena.tiles) { t.anim.pop = -t.ring * 0.12; }
            for (const [, cv] of this.coinViews) cv.dispose(); this.coinViews.clear();
            this._snapCamera();
            if (!demo) { this.ui.banner(`Round ${e.round + 1}`, e.quota >= m.npcAliveAtStart ? 'Last bean standing wins!' : `${e.quota} more must fall`); this.audio.play('sting'); this.audio.cheer(0.6); }
          } else if (!demo) this.ui.banner(`Round 1`, e.total > 1 ? `${e.quota} must fall` : 'Last bean standing wins!');
          break;
        case 'go': if (!demo) { this.audio.play('beep', { go: true }); this.ui.countdown('GO!'); this.audio.cheer(0.5); this.audio.setMusic(1); } break;
        case 'sudden': if (!demo) { this.ui.host('Sudden death! Stand still and the floor drops!', 2600); this.audio.play('whistle'); this.audio.setMusic(2); } break;
        case 'windWarn': if (!demo) { this.ui.wind(e.dirX, e.dirZ, this.camYaw); } break;
        case 'gust': this.fx.wind(m.wind.dirX, m.wind.dirZ, m.player); if (!demo) this.audio.play('wind'); break;
        case 'elim': this._onElim(e); break;
        case 'roundEnd':
          if (!demo) { this.ui.banner('Round over!', `${m.npcAlive} left to beat`); this.audio.play('fanfare'); this.audio.cheer(1); this.slowT = 0.8; this.timeScale = 0.4; this._cannons(30); }
          break;
        case 'won': if (!demo) this._onWin(); break;
        case 'lost': if (!demo) this._onLose(e.place); break;
        default: break;
      }
    }
  }

  _onElim(e) {
    const m = this.match, b = e.bean;
    if (m.demo) return;
    if (b.isPlayer) return; // handled by 'lost'
    this.ui.eliminated(b, m.beans.indexOf(b), m.npcAlive);
    this._ledState = { big: `${m.alive.length}`, sub: 'CONTESTANTS LEFT' };
    this.studio.setLed(this._ledState);
    this.audio.play('out'); this.audio.oooh();
    if (this._near(b, 7)) { this.slowT = 0.5; this.timeScale = 0.45; }
  }

  _onWin() {
    const m = this.match, ep = m.ep;
    this.state = 'result';
    this.controls.setHidden(true);
    const rating = applauseFor(ep, m.coinsGot);
    const rec = this.save.recordWin(ep.n, m.time, rating, EPISODE_COUNT);
    this.save.addCoins(m.coinsGot + 10 + ep.n * 2);
    this.lastResult = { win: true, ep: ep.n, time: m.time, coins: m.coinsGot, rating, place: 1 };
    this.audio.setMusic(-1); this.audio.play('fanfare'); this.audio.cheer(1.6);
    this._ledState = { big: 'WINNER!', sub: m.player.name === 'You' ? 'LAST BEAN STANDING' : '' };
    this.studio.setLed(this._ledState);
    this._haptic('heavy');
    // podium ceremony after a short beat
    this.after(1.3, () => {
      if (this.state !== 'result') return;
      this._makePodium();
      this._cannons(80);
      this.ui.result({
        win: true, ep, time: m.time, coins: m.coinsGot, bonus: 10 + ep.n * 2, rating, newBest: rec.newBest, place: 1, total: m.beans.length,
        hasNext: ep.n < EPISODE_COUNT,
        onNext: () => this.start(ep.n + 1), onReplay: () => this.start(ep.n), onStudio: () => { this.ui.clear(); this.showMenu(); },
      });
    });
  }

  _onLose(place) {
    const m = this.match, ep = m.ep;
    this.state = 'result';
    this.controls.setHidden(true);
    this.replayBean = m.player;
    this.slowT = 1.6; this.timeScale = 0.3;
    this.ui.replay(true);
    this.audio.setMusic(-1); this.audio.play('sad'); this.audio.oooh(true);
    this.save.addCoins(m.coinsGot);
    this.lastResult = { win: false, ep: ep.n, time: m.time, coins: m.coinsGot, place };
    this._haptic('heavy');
    this.after(2.3, () => {
      if (this.state !== 'result') return;
      this.ui.replay(false);
      this.ui.result({
        win: false, ep, time: m.time, coins: m.coinsGot, place, total: m.beans.length,
        onReplay: () => this.start(ep.n), onStudio: () => { this.ui.clear(); this.showMenu(); },
      });
    });
  }

  _cannons(n) {
    for (const p of this.studio.cannons) this.fx.confetti(p, n / 2, 0.6);
    this.fx.confetti(v3(0, 8, 0), n, 6);
    this.audio.play('cannon');
  }

  _makePodium() {
    const s = this.scene, m = this.match;
    const root = new TransformNode('podium', s);
    const order = [m.player, ...m.beans.filter((b) => !b.isPlayer).sort((a, b) => b.elimT - a.elimT).slice(0, 2)];
    const steps = [{ x: 0, h: 2.2, c: '#FFD43B' }, { x: -2.3, h: 1.5, c: '#4C8DFF' }, { x: 2.3, h: 1.0, c: '#FF6FB5' }];
    const top = Math.max(0, m.player.y);
    steps.forEach((st, i) => {
      const box = MeshBuilder.CreateCylinder('step', { diameter: 2.3, height: st.h, tessellation: 6 }, s);
      box.material = plastic(s, 'stepM' + i, st.c, { spec: 0.5, rim: 0.25 });
      box.parent = root; box.position.set(st.x, st.h / 2, 0);
      const dt = new DynamicTexture('podNum' + i, { width: 128, height: 128 }, s, true), g = dt.getContext();
      g.clearRect(0, 0, 128, 128); g.fillStyle = '#FFF7E8'; g.strokeStyle = '#16306E'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#16306E'; g.font = '84px "Titan One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 64, 70);
      dt.hasAlpha = true; dt.update(true);
      const nm = new StandardMaterial('podNumM' + i, s); nm.diffuseTexture = dt; nm.useAlphaFromDiffuseTexture = true; nm.emissiveColor = new Color3(0.55, 0.55, 0.55);
      const num = MeshBuilder.CreatePlane('podNumP', { size: 0.95 }, s); num.material = nm; num.parent = box; num.position.set(0, Math.min(0.1, st.h / 2 - 0.6), -1.02);
      const band = MeshBuilder.CreateTorus('band', { diameter: 2.3, thickness: 0.16, tessellation: 6 }, s); band.material = plastic(s, 'bandM' + i, '#FFF7E8'); band.parent = box; band.position.y = st.h / 2 - 0.05; band.rotation.y = Math.PI / 6;
    });
    root.position.set(0, top, 0);
    this._podium = root;
    // all remaining tiles drop away, beans take their places
    for (const t of m.arena.tiles) if (t.state !== 'gone') { t.state = 'gone'; t.goneT = 0; t.anim.vy = 0; }
    this.podiumBeans = order;
    order.forEach((b, i) => { b._podium = { x: steps[i].x, y: top + steps[i].h, z: 0, rank: i }; b.alive = true; b.vx = b.vz = b.vy = 0; });
    this.camYaw = 0;
    this._snapCamera();
    this._podiumT = 0;
  }

  _podiumPose(b, bv) {
    const p = b._podium; if (!p) return;
    this._podiumT = (this._podiumT || 0) + 1 / 60;
    bv.setVisible(true);
    const fake = { x: p.x, y: p.y + (p.rank === 0 ? Math.abs(Math.sin(this.t * 4)) * 0.16 : 0), z: p.z, vx: 0, vy: 0, vz: 0, onGround: true, alive: true, yaw: Math.PI, landV: 0 };
    bv.update(fake, null, 1 / 60, this.t, { celebrate: p.rank === 0, faceYaw: Math.PI, hideMarker: true });
    if (p.rank > 0) { bv.parts.arms[0].rotation.x = -0.4 + Math.sin(this.t * 6 + p.rank) * 0.3; bv.parts.arms[1].rotation.x = 0.2; }
  }

  _coinsView(dt) {
    const m = this.match;
    const live = new Set(m.coins.map((c) => c.id));
    for (const [id, cv] of this.coinViews) if (!live.has(id)) { cv.dispose(); this.coinViews.delete(id); }
    for (const c of m.coins) {
      let cv = this.coinViews.get(c.id);
      if (!cv) { cv = this.coinProto.clone('coin' + c.id); cv.setEnabled(true); this.coinViews.set(c.id, cv); cv.scaling.setAll(0.01); }
      const tl = c.tile, ay = tl.anim ? tl.anim.y : 0;
      const grow = Math.min(1, c.age * 4 + 0.05);
      cv.scaling.setAll(grow * (1 + Math.sin(this.t * 6 + c.id) * 0.04));
      cv.position.set(c.x, c.y + ay + Math.sin(this.t * 3 + c.id) * 0.12, c.z);
      cv.rotation.set(Math.PI / 2, 0, this.t * 3 + c.id);
    }
  }

  _hud() {
    const m = this.match;
    if (m.phase === 'countdown') {
      const n = Math.ceil(COUNTDOWN - m.phaseT);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; this.ui.countdown(String(n)); this.audio.play('beep'); }
    } else this.lastCount = 4;
    this.ui.hudUpdate({ round: m.round + 1, rounds: m.ep.rounds.length, time: m.time, coins: m.coinsGot, beans: m.beans, sudden: m.suddenSaid });
  }

  debugState() {
    const m = this.match, b = m && m.player;
    return {
      state: this.state, phase: m && m.phase, round: m && m.round, npcAlive: m && m.npcAlive, time: m ? m.time : 0, coins: m ? m.coinsGot : 0,
      fps: this.fps || 0, result: m && m.result, demo: !!(m && m.demo),
      pos: b ? { x: b.x, y: b.y, z: b.z } : null, alive: b ? b.alive : false, quality: this.quality,
    };
  }
}
