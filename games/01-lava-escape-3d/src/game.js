import {
  Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, ShadowGenerator, GlowLayer,
  UniversalCamera, ParticleSystem,
} from '@babylonjs/core';
import { World, particleTexture } from './world.js';
import { Player, PHYS } from './player.js';
import { buildLevel, LEVEL_COUNT } from './levels.js';
import { fmtTime } from './ui.js';

const FIXED = 1 / 60;

export class Game {
  constructor(engine, ui, audio, controls, save) {
    this.engine = engine;
    this.ui = ui;
    this.audio = audio;
    this.controls = controls;
    this.save = save;
    this.state = 'boot';
    this.world = null;
    this.level = null;
    this.levelNum = 1;
    this.camYaw = 0; this.camPitch = 0.38; this.camDist = 7.8;
    this.menuStack = [];
    this.acc = 0;
    this.shake = 0;
    this._bubbleT = 0;
    this._setupScene();
    window.__game = this; // test/debug hook (used by the automated browser test)
  }

  // ---------- scene ----------
  _setupScene() {
    const scene = new Scene(this.engine);
    this.scene = scene;
    scene.clearColor = new Color4(0.1, 0.04, 0.12, 1);
    scene.ambientColor = new Color3(0.25, 0.15, 0.15);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0042;
    scene.fogColor = new Color3(0.55, 0.22, 0.2);
    scene.skipPointerMovePicking = true;
    scene.autoClearDepthAndStencil = true;

    const cam = new UniversalCamera('cam', new Vector3(0, 5, -10), scene);
    cam.minZ = 0.1; cam.maxZ = 2000; cam.fov = 0.95;
    cam.inputs.clear();
    this.camera = cam;
    this.camPos = cam.position.clone();

    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, -0.1), scene);
    hemi.intensity = 0.75;
    hemi.diffuse = new Color3(1, 0.92, 0.85);
    hemi.groundColor = new Color3(0.75, 0.3, 0.1); // warm bounce from the lava
    const sun = new DirectionalLight('sun', new Vector3(-0.45, -1, 0.35), scene);
    sun.intensity = 0.95;
    sun.diffuse = new Color3(1, 0.85, 0.7);
    sun.position = new Vector3(20, 40, -20);
    this.sun = sun;
    const sg = new ShadowGenerator(1024, sun);
    sg.useExponentialShadowMap = true;
    sg.depthScale = 60;
    sg.setDarkness(0.35);
    this.shadowGen = sg;
    this.glow = new GlowLayer('glow', scene, { mainTextureFixedSize: 512, blurKernelSize: 32 });
    this.glow.intensity = 0.55;

    this.player = new Player(scene, sg);
    this.player.setVisible(false);

    // one-shot effect particle systems (reused)
    const ptex = particleTexture(scene, 'ptexFx');
    const mk = (name, cap, c1, c2, size, life, power, grav) => {
      const ps = new ParticleSystem(name, cap, scene);
      ps.particleTexture = ptex; ps.emitter = new Vector3(0, -999, 0);
      ps.color1 = c1; ps.color2 = c2; ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
      ps.minSize = size[0]; ps.maxSize = size[1]; ps.minLifeTime = life[0]; ps.maxLifeTime = life[1];
      ps.direction1 = new Vector3(-1, 1, -1); ps.direction2 = new Vector3(1, 2, 1);
      ps.minEmitPower = power[0]; ps.maxEmitPower = power[1]; ps.gravity = new Vector3(0, grav, 0);
      ps.emitRate = 0; ps.blendMode = ParticleSystem.BLENDMODE_ADD; ps.manualEmitCount = 0;
      ps.minEmitBox = new Vector3(-0.1, -0.1, -0.1); ps.maxEmitBox = new Vector3(0.1, 0.1, 0.1);
      ps.start();
      return ps;
    };
    this.fx = {
      coin: mk('fxCoin', 120, new Color4(1, 0.9, 0.3, 1), new Color4(1, 0.6, 0.1, 1), [0.12, 0.3], [0.3, 0.6], [2, 5], -9),
      gem: mk('fxGem', 120, new Color4(0.5, 1, 1, 1), new Color4(0.3, 0.5, 1, 1), [0.15, 0.4], [0.4, 0.8], [2, 6], -6),
      splash: mk('fxSplash', 200, new Color4(1, 0.8, 0.2, 1), new Color4(1, 0.25, 0, 1), [0.3, 0.8], [0.5, 1.1], [4, 9], -18),
      dust: mk('fxDust', 60, new Color4(1, 1, 1, 0.6), new Color4(0.8, 0.7, 0.6, 0.4), [0.2, 0.45], [0.25, 0.5], [1, 2.5], -2),
      cp: mk('fxCp', 150, new Color4(0.5, 1, 0.9, 1), new Color4(0.3, 1, 0.5, 1), [0.15, 0.35], [0.6, 1.2], [3, 7], -4),
      confetti: mk('fxConfetti', 300, new Color4(1, 0.85, 0.2, 1), new Color4(0.3, 0.8, 1, 1), [0.2, 0.45], [1.2, 2.2], [6, 12], -7),
    };
    this.fx.dust.blendMode = ParticleSystem.BLENDMODE_STANDARD;

    scene.onBeforeRenderObservable.add(() => this._frame());
    this.applyQuality();
  }

  burst(name, pos, count) {
    const ps = this.fx[name];
    ps.emitter = pos.clone ? pos.clone() : new Vector3(pos.x, pos.y, pos.z);
    const lowMul = this.save.settings.graphics === 'low' ? 0.5 : 1;
    ps.manualEmitCount = Math.round(count * lowMul);
  }

  applyQuality() {
    const high = this.save.settings.graphics === 'high';
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(high ? 1 / Math.min(dpr, 2) : Math.max(1, 1.35 / Math.min(dpr, 1.5)));
    this.sun.shadowEnabled = high;
    this.glow.isEnabled = high;
    if (this.world) {
      this.world.embers.emitRate = high ? 90 : 35;
      this.world.bubbles.emitRate = high ? 40 : 15;
    }
  }

  // ---------- world loading ----------
  loadLevel(n) {
    if (this.world) { this.world.dispose(); this.world = null; }
    this.levelNum = n;
    this.level = buildLevel(n);
    this.world = new World(this.scene, this.level, this.save.settings.graphics, this.shadowGen, this.glow);
    this.applyQuality();
  }

  // ---------- menus ----------
  showMenu() {
    this.state = 'menu';
    this.controls.unmount();
    this.ui.hideHud();
    this.ui.removeCountdown();
    const n = Math.min(this.save.data.unlocked, LEVEL_COUNT);
    if (!this.world || this.levelNum !== n || this._menuDirty) { this.loadLevel(n); this._menuDirty = false; }
    this.player.spawn(this.level.spawn);
    this.player.setVisible(true);
    this.world.lavaY = this.level.lavaStart;
    this.audio.startMusic('menu');
    this.menuStack = [];
    this.ui.mainMenu(this.save, {
      play: () => this.start(this._nextLevelToPlay()),
      levels: () => this.showLevels(),
      settings: () => this.showSettings(),
      howto: () => this.showHowto(),
    });
  }

  _nextLevelToPlay() {
    for (let n = 1; n <= this.save.data.unlocked; n++) if (this.save.bestTime(n) === undefined) return n;
    return Math.min(this.save.data.unlocked, LEVEL_COUNT);
  }

  showLevels() {
    this.state = 'levels';
    this.controls.unmount(); this.ui.hideHud();
    if (!this.world) this.loadLevel(1);
    this.ui.levelSelect(this.save, { start: (n) => this.start(n), back: () => this.showMenu() });
  }

  showSettings(fromPause = false) {
    const prev = this.state;
    this.state = fromPause ? 'pauseSettings' : 'settings';
    this.ui.settings(this.save, {
      change: (k, v) => {
        this.save.setSetting(k, v);
        if (k === 'graphics') { this.applyQuality(); this._menuDirty = true; }
        this.audio.applySettings();
      },
      back: () => (fromPause ? this.pause(true) : this.showMenu()),
      reset: () => { this.save.reset(); this._menuDirty = true; },
    }, fromPause);
    return prev;
  }

  showHowto() {
    this.state = 'howto';
    this.ui.howto({ back: () => this.showMenu() });
  }

  // ---------- run lifecycle ----------
  start(n) {
    this.audio.unlock();
    this.loadLevel(n);
    const L = this.level;
    this.run = {
      time: 0, coins: 0, gems: 0, lives: L.lives,
      respawn: { ...L.spawn }, respawnIdx: 0, lavaWait: L.lavaDelay,
      lastGroundIdx: 0, fallPlayed: false, dyingT: 0, maxZ: 0,
    };
    this.world.lavaY = L.lavaStart;
    this.player.spawn(L.spawn);
    this.player.setVisible(true);
    this.camYaw = 0; this.camPitch = 0.38; this.camDist = 7.8;
    this.ui.clear();
    this.ui.showHud(L, () => this.pause());
    this.controls.mount();
    this.controls.reset();
    this.controls.setSprint(false);
    this._updateHud();
    this.audio.startMusic('game');
    this.state = 'countdown';
    this.countT = 0;
    this.countStep = -1;
    // camera swoop from above
    this.camPos.set(L.spawn.x, 12, L.spawn.z - 16);
  }

  pause(fromSettings = false) {
    if (!fromSettings) {
      if (this.state !== 'playing' && this.state !== 'countdown' && this.state !== 'dying') return;
      this.prevState = this.state;
    }
    this.state = 'paused';
    this.controls.reset();
    this.audio.stopMusic();
    this.ui.removeCountdown();
    this.ui.pause({
      resume: () => this.resume(),
      restart: () => this.start(this.levelNum),
      settings: () => this.showSettings(true),
      quit: () => this.showMenu(),
    });
  }

  resume() {
    if (this.state !== 'paused') return;
    this.ui.clear();
    this.state = this.prevState || 'playing';
    if (this.state === 'countdown') { this.countT = 0; this.countStep = -1; }
    this.audio.startMusic('game');
  }

  // Android back button
  onBack() {
    switch (this.state) {
      case 'playing': case 'countdown': case 'dying': this.pause(); return true;
      case 'paused': this.resume(); return true;
      case 'pauseSettings': this.pause(true); return true;
      case 'levels': case 'settings': case 'howto': case 'victory': case 'fail': this.showMenu(); return true;
      default: return false; // main menu -> let the app exit
    }
  }

  // App went to background / lost focus
  onAppPause() {
    if (this.state === 'playing' || this.state === 'countdown' || this.state === 'dying') this.pause();
    this.audio.appPause();
  }

  onAppResume() {
    this.audio.appResume();
    // stays paused until the player taps Resume
  }

  // ---------- frame ----------
  _frame() {
    const dt = Math.min(0.05, this.engine.getDeltaTime() / 1000);
    if (!this.world) return;
    switch (this.state) {
      case 'menu': case 'levels': case 'settings': case 'howto':
        this._menuFrame(dt); break;
      case 'countdown': this._countdownFrame(dt); break;
      case 'playing': this._playFrame(dt); break;
      case 'dying': this._dyingFrame(dt); break;
      case 'victory': case 'fail': this._endFrame(dt); break;
      default: break; // paused: frozen
    }
  }

  _menuFrame(dt) {
    this.world.update(dt, this.player);
    this.player.sync(dt, this.world);
    this._menuT = (this._menuT || 0) + dt;
    // gentle sweep behind the start island, looking down the course
    const yaw = Math.sin(this._menuT * 0.18) * 0.55;
    const t = this.player.pos;
    const target = new Vector3(t.x, t.y + 2, t.z + 9);
    const d = 17;
    const pos = new Vector3(target.x - Math.sin(yaw) * d, target.y + 5.5, target.z - Math.cos(yaw) * d);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(target);
    this.camPos.copyFrom(pos);
  }

  _countdownFrame(dt) {
    this.countT += dt;
    const step = Math.floor(this.countT / 0.8);
    if (step !== this.countStep) {
      this.countStep = step;
      if (step < 3) { this.ui.countdown(String(3 - step)); this.audio.beep(false); }
      else { this.ui.countdown('GO!'); this.audio.beep(true); this.state = 'playing'; }
    }
    this.world.update(dt, this.player);
    this.controls.consumeJump();
    this._look();
    this.player.sync(dt, this.world);
    this._camera(dt, 2.5);
  }

  _look() {
    const { dx, dy } = this.controls.consumeLook();
    const sens = this.save.settings.camSens || 1;
    this.camYaw += dx * 0.0075 * sens;
    this.camPitch = Math.max(-0.1, Math.min(1.15, this.camPitch + dy * 0.005 * sens));
  }

  _playFrame(dt) {
    const run = this.run;
    const L = this.level;
    const w = this.world;
    const p = this.player;
    run.time += dt;
    this._look();

    // lava
    if (run.lavaWait > 0) run.lavaWait -= dt;
    else w.lavaY += L.lavaSpeed * dt;

    // fixed-step physics
    this.acc += dt;
    let jump = this.controls.consumeJump();
    let auto = null;
    if (this.autoplay) auto = this.getAutoInput();
    while (this.acc >= FIXED) {
      this.acc -= FIXED;
      w.update(FIXED, p);
      const mv = auto ? { x: auto.x, y: auto.y } : this.controls.getMove();
      p.step(FIXED, {
        x: mv.x, y: mv.y,
        sprint: auto ? auto.sprint : this.controls.sprint,
        jump: auto ? auto.jump : jump,
        jumpHeld: auto ? true : (this.controls.jumpHeld || this.controls.keys.has('Space')),
      }, this.camYaw, w);
      jump = false; if (auto) auto.jump = false;
      if (p.jumpedEvent) this.audio.jump();
      if (p.landedEvent) { this.audio.land(); this.burst('dust', p.pos, 10); }
      if (p.bumpEvent) { this.audio.hit(); this.shake = 0.3; }
      if (p.grounded && p.ground) this._onGround(p.ground);
      if (this.state !== 'playing') break;
    }
    if (this.state !== 'playing') return;

    // falling sound
    if (!p.grounded && p.vel.y < -13 && !run.fallPlayed) { run.fallPlayed = true; this.audio.fall(); }
    if (p.grounded) run.fallPlayed = false;

    this._pickups();

    // lava death
    if (p.pos.y < w.lavaY + 0.05) { this._die(); return; }

    // bubbling sound, louder when the lava is close
    this._bubbleT -= dt;
    const dist = p.pos.y - w.lavaY;
    if (this._bubbleT <= 0) {
      const near = Math.max(0.15, Math.min(1, 1 - (dist - 1) / 12));
      this.audio.bubble(near);
      this._bubbleT = 0.25 + Math.random() * (0.9 - near * 0.6);
    }

    p.sync(dt, w);
    this._camera(dt, 8);
    this._updateHud();
  }

  _onGround(s) {
    const run = this.run;
    if (s.idx !== undefined) {
      if (s.idx > run.lastGroundIdx || s.type !== 'pusher') run.lastGroundIdx = Math.max(run.lastGroundIdx, s.idx);
      run.curIdx = s.idx;
    }
    if (s.type === 'collapse' && this.world.triggerCollapse(s)) this.audio.crack();
    if (s.checkpoint && !s.checkpoint.active) {
      this.world.activateCheckpoint(s.checkpoint);
      run.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z };
      run.respawnIdx = s.idx;
      this.audio.checkpoint();
      this.burst('cp', new Vector3(s.x, s.y + s.hy + 0.5, s.z), 80);
      this.ui.toast('CHECKPOINT!');
    }
    if (s.type === 'finish') this._win();
  }

  _pickups() {
    const p = this.player.pos;
    const cy = p.y + 0.9;
    for (const c of this.world.coins) {
      if (c.taken || c.cx === undefined) continue;
      const dx = c.cx - p.x, dy = c.cy - cy, dz = c.cz - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.1) {
        c.taken = true; c.mesh.setEnabled(false);
        this.run.coins++;
        this.audio.coin();
        this.burst('coin', new Vector3(c.cx, c.cy, c.cz), 24);
      }
    }
    for (const g of this.world.gems) {
      if (g.taken || g.cx === undefined) continue;
      const dx = g.cx - p.x, dy = g.cy - cy, dz = g.cz - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.3) {
        g.taken = true; g.mesh.setEnabled(false);
        this.run.gems++;
        this.audio.gem();
        this.burst('gem', new Vector3(g.cx, g.cy, g.cz), 40);
        this.ui.toast('+5 GEM!', '#7df9ff');
      }
    }
  }

  _die() {
    const run = this.run;
    this.state = 'dying';
    run.dyingT = 0;
    run.lives--;
    this.player.dead = true;
    this.audio.sizzle();
    this.burst('splash', new Vector3(this.player.pos.x, this.world.lavaY + 0.2, this.player.pos.z), 90);
    this.ui.flash();
    this.shake = 0.5;
    this.controls.reset();
    this._updateHud();
  }

  _dyingFrame(dt) {
    const run = this.run;
    run.dyingT += dt;
    const w = this.world;
    w.update(dt, this.player);
    const p = this.player;
    p.pos.y -= dt * 1.5; // sink
    p.sync(dt, w);
    if (run.dyingT > 0.5) p.setVisible(false);
    this._camera(dt, 3);
    if (run.dyingT > 1.4) {
      if (run.lives > 0) {
        // respawn at checkpoint, push the lava back below it
        w.restoreCollapsed();
        p.spawn(run.respawn);
        w.lavaY = Math.min(w.lavaY, run.respawn.y - 6);
        run.lavaWait = 1.5;
        run.lastGroundIdx = run.respawnIdx;
        this.controls.consumeJump();
        this.state = 'playing';
        this.ui.toast(`${run.lives} ${run.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, '#ffb199');
      } else {
        this._fail();
      }
    }
  }

  _win() {
    const run = this.run;
    this.state = 'victory';
    this.endT = 0;
    this.controls.unmount();
    this.audio.stopMusic();
    this.audio.victory();
    const coinsScore = run.coins + run.gems * 5;
    const { newBest } = this.save.recordWin(this.levelNum, run.time, coinsScore, LEVEL_COUNT);
    this._menuDirty = true;
    this.burst('confetti', this.player.pos.add(new Vector3(0, 3, 0)), 250);
    this.ui.hideHud();
    const res = {
      level: this.levelNum, name: this.level.name, time: run.time, best: this.save.bestTime(this.levelNum), newBest,
      coins: run.coins, coinsTotal: this.world.coins.length, gems: run.gems, gemsTotal: this.world.gems.length,
      lives: run.lives, hasNext: this.levelNum < LEVEL_COUNT,
    };
    this.lastResult = res;
    setTimeout(() => {
      if (this.state !== 'victory') return;
      this.ui.victory(res, {
        next: () => this.start(this.levelNum + 1),
        replay: () => this.start(this.levelNum),
        menu: () => this.showMenu(),
        levels: () => this.showLevels(),
      });
    }, 1300);
  }

  _fail() {
    this.state = 'fail';
    this.endT = 0;
    this.controls.unmount();
    this.audio.stopMusic();
    this.audio.failure();
    this.ui.hideHud();
    const res = { level: this.levelNum, time: this.run.time, coins: this.run.coins, progress: this._progress() };
    this.lastResult = res;
    this.ui.failure(res, { retry: () => this.start(this.levelNum), menu: () => this.showMenu() });
  }

  _endFrame(dt) {
    this.endT += dt;
    this.world.update(dt, this.player);
    if (this.state === 'fail') this.world.lavaY += dt * 0.3;
    this.player.sync(dt, this.world);
    this.camYaw += dt * 0.4;
    this.camDist += (11 - this.camDist) * Math.min(1, dt * 2);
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
      time: run.time, coins: run.coins, coinsTotal: this.world.coins.length, gems: run.gems, gemsTotal: this.world.gems.length,
      progress: this._progress(), lavaProgress: Math.max(0, Math.min(1, lavaProg)), lives: run.lives,
      lavaDist: this.player.pos.y - this.world.lavaY, lavaWaiting: run.lavaWait > 0 && this.state === 'playing' && run.time < 5,
    });
  }

  _camera(dt, follow) {
    const p = this.player.pos;
    const target = new Vector3(p.x, p.y + 1.5, p.z);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const desired = new Vector3(
      target.x - Math.sin(this.camYaw) * cp * this.camDist,
      target.y + sp * this.camDist + 0.6,
      target.z - Math.cos(this.camYaw) * cp * this.camDist,
    );
    // keep the camera above the lava surface
    desired.y = Math.max(desired.y, this.world.lavaY + 1.2);
    const k = 1 - Math.exp(-follow * dt);
    this.camPos.x += (desired.x - this.camPos.x) * k;
    this.camPos.y += (desired.y - this.camPos.y) * k;
    this.camPos.z += (desired.z - this.camPos.z) * k;
    this.camera.position.copyFrom(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = this.shake * 0.4;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.setTarget(target);
  }

  // ---------- automated-test helper ----------
  // Returns a joystick-space input that walks the path. Only used by the headless test
  // script (window.__game.autoplay or getAutoInput from outside); never by real play.
  getAutoInput() {
    const w = this.world, p = this.player;
    if (!w || !this.run) return { x: 0, y: 0, jump: false, sprint: false };
    const n = this.level.platforms.length;
    const curIdx = this.run.curIdx ?? 0;
    const ti = Math.min(n - 1, Math.max(curIdx, this.run.lastGroundIdx) + 1);
    const tgt = w.solids[ti];
    const cur = w.solids[Math.min(n - 1, curIdx)];
    let tx = tgt.x, tz = tgt.z - tgt.hz * 0.3;
    let dx = tx - p.pos.x, dz = tz - p.pos.z;
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    // gap from current platform edge to target edge
    const gap = Math.max(0, (tgt.z - tgt.hz) - (cur.z + cur.hz));
    let jump = false;
    if (p.grounded) {
      const look = 0.45 + Math.hypot(p.vel.x, p.vel.z) * 0.05;
      const ax = p.pos.x + dx * look, az = p.pos.z + dz * look;
      const onCur = Math.abs(ax - cur.x) < cur.hx && Math.abs(az - cur.z) < cur.hz;
      if (!onCur) jump = true;
      // hop over spinning bars
      for (const sp of w.spinners) {
        if (sp.solid !== cur) continue;
        const lx = (p.pos.x - cur.x) * Math.cos(sp.angle) - (p.pos.z - cur.z) * Math.sin(sp.angle);
        const lz = (p.pos.x - cur.x) * Math.sin(sp.angle) + (p.pos.z - cur.z) * Math.cos(sp.angle);
        if (Math.abs(lz) < 1.3 && Math.abs(lx) < sp.len) jump = true;
      }
    }
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = Math.cos(this.camYaw), rz = -Math.sin(this.camYaw);
    return { x: dx * rx + dz * rz, y: dx * fx + dz * fz, jump, sprint: gap > 3.6 };
  }

  debugState() {
    return {
      state: this.state, level: this.levelNum, pos: this.player ? { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z } : null,
      grounded: this.player?.grounded, run: this.run ? { time: this.run.time, coins: this.run.coins, lives: this.run.lives, idx: this.run.lastGroundIdx } : null,
      lavaY: this.world?.lavaY, platforms: this.level?.platforms.length, fps: this.engine.getFps(),
    };
  }
}

export { fmtTime, PHYS };
