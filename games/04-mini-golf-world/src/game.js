// Game flow, camera, input and the fixed-step physics loop.
import { Scene, UniversalCamera, Vector3, Color4 } from '@babylonjs/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Course } from './sim/course.js';
import { Ball, DT } from './sim/physics.js';
import { makeObstacles } from './sim/obstacles.js';
import { Solver } from './sim/solver.js';
import { COURSES, holeDef, MAX_OVER } from './sim/holes.js';
import { Environment } from './world/env.js';
import { buildCourse, disposeCourse } from './world/courseMesh.js';
import { Props } from './world/props.js';
import { ObstacleViews, BallView, Pip, FX } from './world/actors.js';
import { clearTextureCache } from './world/textures.js';

const THEME = ['hollow', 'mere'];
const ZOOMS = [2.5, 3.7, 5.4];
const smooth = (t) => t * t * (3 - 2 * t);

export class Game {
  constructor(engine, ui, audio, save) {
    this.engine = engine; this.ui = ui; this.audio = audio; this.save = save;
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.1, 0.14, 0.1, 1);
    this.scene.skipPointerMovePicking = true;
    this.scene.__gameTime = 0;
    this.cam = new UniversalCamera('cam', new Vector3(0, 4, -6), this.scene);
    this.cam.fov = 0.82; this.cam.minZ = 0.05; this.cam.maxZ = 400; this.cam.inputs.clear();
    this.state = 'boot'; this.timeScale = 1; this.clock = 0; this.holeTime = 0;
    this.camYaw = 0; this.camPitch = 0.42; this.zoom = 1; this.survey = false;
    this.camTarget = new Vector3(); this.camEye = new Vector3(0, 4, -6);
    this.pointers = new Map(); this.drag = null;
    this.strokes = 0; this.lastResult = null; this.timers = [];
    this.quality = save.settings.graphics || 'medium';
    this.fps = { t: 0, n: 0, checked: false };
    this.scene.onBeforeRenderObservable.add(() => this.update());
    this.bindInput();
    this.bindUI();
    window.__game = this;
  }

  // ---------------- boot / theme / hole loading ----------------
  async boot(progress) {
    this.next = this.computeNext();
    this.applyScaling();
    await this.loadHole(this.next.ci, this.next.hi, { menu: true });
    progress(0.8);
    await new Promise((r) => this.scene.executeWhenReady(() => r()));
  }

  setTheme(theme) {
    if (this.theme === theme) return;
    if (this.env) { this.env.dispose(); this.props.dispose(); this.fx.dispose(); this.pip.dispose(); this.ballView.dispose(); clearTextureCache(); }
    this.theme = theme;
    this.scene.activeCamera = this.cam;
    this.env = new Environment(this.scene, theme, this.quality);
    this.props = new Props(this.scene, theme);
    this.fx = new FX(this.scene, theme === 'mere');
    this.pip = new Pip(this.scene, theme === 'mere');
    this.ballView = new BallView(this.scene, theme === 'mere');
    this.audio.setMood(theme === 'mere' ? 'night' : 'day');
  }

  async loadHole(ci, hi, { menu = false } = {}) {
    this.clearTimers();
    this.setTheme(THEME[ci]);
    if (this.view) { disposeCourse(this.view); this.obsView.dispose(); this.scenery.root.dispose(false, false); }
    this.ci = ci; this.hi = hi;
    this.def = holeDef(ci, hi);
    this.course = new Course(this.def);
    this.obstacles = makeObstacles(this.course);
    this.ball = new Ball(this.course, this.obstacles);
    this.solver = null;
    this.view = buildCourse(this.scene, this.course, this.theme, hi + 1);
    this.obsView = new ObstacleViews(this.scene, this.course, this.obstacles, this.theme);
    this.scenery = this.props.scatter(this.course, ci * 9 + hi);
    this.env.setCasters([this.ballView.mesh, ...this.view.casters, ...this.obsView.casters, ...this.scenery.casters, this.pip.root.getChildMeshes()[0]]);
    this.env.setGlow([...this.view.glow, ...this.obsView.glow, ...this.scenery.glow, this.pip.glowMesh]);
    const C = this.course;
    this.center = new Vector3(C.cols / 2, 0, C.rows / 2);
    this.fit = Math.max(C.cols, C.rows);
    this.fx.setArea(C.cols / 2, C.rows / 2, C.cols / 2 + 2, C.rows / 2 + 2);
    this.holeTime = 0; this.strokes = 0; this.survey = false; this.zoom = 1; this.ballHidden = false;
    this.ballView.mesh.setEnabled(true); this.ballView.blob.setEnabled(true);
    this.ballView.mesh.position.set(this.ball.x, this.ball.y + 0.11, this.ball.z);
    this.aimYaw = this.routeYaw(this.ball.x, this.ball.z);
    this.camYaw = this.aimYaw; this.camPitch = 0.42;
    this.pip.pos.set(this.ball.x + 0.5, this.ball.y + 0.8, this.ball.z);
    if (menu) { this.state = 'menu'; return; }
    // build first, fly second: new shaders compile while the title card is up
    this.state = 'loading'; this.introT = 0; this._skipIntro = false;
    this.ui.showIntro(this.def, COURSES[this.ci]);
    const token = (this._loadToken = (this._loadToken || 0) + 1);
    this.scene.executeWhenReady(() => {
      if (this.state !== 'loading' || token !== this._loadToken) return;
      this.startIntro();
      if (this._skipIntro) { this._skipIntro = false; this.endIntro(); }
    });
  }

  computeNext() {
    const d = this.save.data;
    const ci = d.unlocked[1] > 0 && d.card[0].every((x) => x !== null) ? 1 : 0;
    const hi = d.card[ci].findIndex((x) => x === null);
    return { ci, hi: hi < 0 ? 0 : Math.min(hi, (d.unlocked[ci] || 1) - 1) };
  }

  // direction along the route: a few cells down the distance field from (x,z)
  routeYaw(x, z) {
    const C = this.course;
    let k = C.cellAt(x, z);
    const cup = C.cup;
    for (let s = 0; s < 3 && k; s++) {
      let best = null, bd = C.dist[k.r * C.cols + k.c];
      for (const n of C.n4(k)) { if (!n) continue; const d = C.dist[n.r * C.cols + n.c]; if (d < bd) { bd = d; best = n; } }
      if (!best) break; k = best;
      if (bd === 0) break;
    }
    const [tx, tz] = k ? C.center(k) : [cup.x, cup.z];
    const d = C.dist[(k ? k.r * C.cols + k.c : 0)];
    const gx = d <= 1.5 ? cup.x : tx, gz = d <= 1.5 ? cup.z : tz;
    if (Math.hypot(gx - x, gz - z) < 0.2) return Math.atan2(cup.x - x, cup.z - z);
    return Math.atan2(gx - x, gz - z);
  }

  // ---------------- flow ----------------
  showMenu() {
    this.clearTimers();
    this.next = this.computeNext();
    if (this.state !== 'menu' || this.ci !== this.next.ci || this.hi !== this.next.hi) {
      if (this.ci !== this.next.ci || this.hi !== this.next.hi || !this.course) this.loadHole(this.next.ci, this.next.hi, { menu: true });
    }
    this.state = 'menu'; this.timeScale = 1;
    this.ui.showMenu({ save: this.save, next: this.next });
    this.audio.setMusic(0);
  }

  start(ci, hi) { this.ui.clear(); this.loadHole(ci, hi); }

  startIntro() {
    this.state = 'intro'; this.introT = 0; this.timeScale = 1;
    if (!this.ui.layer.querySelector('.intro-card')) this.ui.showIntro(this.def, COURSES[this.ci]);
    this.audio.setMusic(1);
  }
  endIntro() {
    if (this.state === 'loading') { this._skipIntro = true; return; }
    if (this.state !== 'intro') return;
    this.ui.showHud(this.def, COURSES[this.ci], this.save.settings);
    if (!this.save.data.tutorialDone && this.ci === 0 && this.hi === 0) {
      this.state = 'tutorial'; this.ui.showTutorial();
    } else this.beginAim(true);
  }
  _endIntro() { this.endIntro(); }

  beginAim(first) {
    this.state = 'aim'; this.survey = false;
    this.aimYaw = this.routeYaw(this.ball.x, this.ball.z);
    this.camYaw = this.aimYaw;
    this.ui.hudMode('aim'); this.ui.setPower(0, false);
    if (first) this.ui.tip(this.def.tip, 6000);
    this.audio.setMusic(this.strokes >= this.def.par ? 2 : 1);
  }

  shoot(yaw, power) {
    if (this.state !== 'aim') return;
    this.strokes++;
    this.ui.setStrokes(this.strokes, this.def.par);
    this.ui.setPower(power, false); this.ui.hideTip();
    this.ballView.showAim(false);
    this.ball.shoot(yaw, power);
    this.physT = this.holeTime;
    this.state = 'roll'; this.survey = false; this.ui.hudMode('roll');
    this.audio.sfx('putt', power);
    this.haptic(power > 0.6 ? 'medium' : 'light');
    this.drag = null;
  }

  onBallEvent(type, k) {
    const p = new Vector3(this.ball.x, this.ball.y + 0.08, this.ball.z);
    switch (type) {
      case 'wall': this.audio.sfx('wall', k); this.fx.tap(p, k); if (k > 1.5) this.haptic('light'); break;
      case 'post': this.audio.sfx('post', k); this.fx.tap(p, k); break;
      case 'bumper': this.audio.sfx('bumper', k); this.haptic('light'); break;
      case 'land': this.audio.sfx('land', k); this.fx.tap(p, k); this.haptic('light'); break;
      case 'lip': this.audio.sfx('lip', k); this.ui.tip('Too quick, it hopped the rim.', 2400); break;
      case 'boost': this.audio.sfx('boost'); break;
      case 'water': this.audio.sfx('water'); this.fx.splash(new Vector3(this.ball.x, this.course.isWater(this.ball.x, this.ball.z) ?? this.ball.y, this.ball.z)); this.scenery.splash(); this.haptic('medium'); break;
      case 'cup': this.audio.sfx('cup'); this.haptic('heavy'); break;
      default: break;
    }
  }

  ballStopped() {
    const b = this.ball;
    if (b.state === 'cup') {
      this.state = 'sunk'; this.sinkT = 0; this.timeScale = 0.4;
      this.fx.sink(new Vector3(this.course.cup.x, this.course.cup.y, this.course.cup.z));
      this.pip.mood = 'cheer';
      this.after(1.25, () => this.finishHole(true));
      return;
    }
    if (b.state === 'water') {
      this.strokes++;
      this.ui.setStrokes(this.strokes, this.def.par);
      this.ui.toast('Splash! One stroke added');
      this.state = 'splash';
      this.after(1.3, () => {
        this.ball.place(this.ball.restX, this.ball.restZ);
        if (this.strokes >= this.def.par + MAX_OVER) this.finishHole(false); else this.beginAim(false);
      });
      return;
    }
    if (this.strokes >= this.def.par + MAX_OVER) { this.state = 'wait'; this.after(0.6, () => this.finishHole(false)); return; }
    this.beginAim(false);
    if (this.strokes === this.def.par && this.strokes > 1) this.ui.tip('That was par. One more puts you over.', 3200);
  }

  finishHole(holed) {
    this.timeScale = 1;
    const rec = this.save.recordHole(this.def, this.strokes, holed);
    this.lastResult = { win: holed, strokes: this.strokes, par: this.def.par, clover: rec.clover, hole: this.def.id };
    this.state = 'result'; this.resultHoled = holed;
    if (!holed) { this.pip.mood = 'sad'; this.audio.sfx('fail'); } else this.audio.sfx('win');
    this.audio.setMusic(0);
    this.ui.showResult({ def: this.def, course: COURSES[this.ci], strokes: this.strokes, holed, rec, best: this.save.best(this.def.id), last: this.hi === 8 });
  }

  pause() {
    if (!['aim', 'roll', 'splash', 'wait', 'tutorial'].includes(this.state)) return;
    this.prevState = this.state; this.state = 'paused'; this.drag = null; this.ballView.showAim(false); this.ui.setPower(0, false);
    this.ui.showPause(); this.audio.setMusic(0);
  }
  resume() {
    if (this.state !== 'paused') return;
    this.ui.hidePause(); this.state = this.prevState || 'aim'; this.audio.setMusic(1);
  }

  bindUI() {
    const U = this.ui.on;
    U.play = () => this.start(this.next.ci, this.next.hi);
    U.course = (v) => { const ci = +v; this.bookCi = ci; this.bookSel = ci === this.next.ci ? this.next.hi : Math.max(0, Math.min(8, this.firstOpen(ci))); this.state = 'book'; this.ui.showBook(ci, this.bookSel, this.save); };
    U.book = () => { this.bookCi = this.state === 'result' || this.state === 'paused' ? this.ci : this.next.ci; this.bookSel = this.state === 'result' || this.state === 'paused' ? this.hi : this.next.hi; this.ui.hidePause(); this.state = 'book'; this.timeScale = 1; this.ui.showBook(this.bookCi, this.bookSel, this.save); };
    U.pauseBook = U.book;
    U.bookCourse = (v) => { this.bookCi = +v; this.bookSel = this.firstOpen(+v); this.ui.showBook(this.bookCi, this.bookSel, this.save); };
    U.pick = (v) => {
      const i = +v;
      if (!this.save.isUnlocked(this.bookCi, i)) { this.audio.sfx('fail'); return; }
      if (i === this.bookSel) { this.start(this.bookCi, i); return; }
      this.bookSel = i; this.ui.showBook(this.bookCi, i, this.save);
    };
    U.playHole = (v) => this.start(this.bookCi, +v);
    U.back = () => {
      if (this.state === 'pauseSettings') { this.state = 'paused'; this.ui.layer.querySelector('.screen.over')?.remove(); return; }
      this.showMenu();
    };
    U.settings = () => { this.state = 'settings'; this.ui.showSettings(this.save.settings, false); };
    U.pauseSettings = () => {
      this.state = 'pauseSettings';
      const keep = [...this.ui.layer.children];
      this.ui.showSettings(this.save.settings, true);
      for (const k of keep) this.ui.layer.insertBefore(k, this.ui.layer.firstChild);
    };
    U.howto = () => { this.state = 'howto'; this.ui.showHowTo(); };
    U.set = (v) => {
      const [k, raw] = v.split(':');
      const val = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
      this.save.setSetting(k, val); this.ui.markSetting(k, val);
      if (k === 'graphics') this.setQuality(val);
      if (k === 'music' || k === 'sfx') this.audio.applySettings();
    };
    U.resetSave = () => this.ui.confirm('Erase every score, leaf and unlocked hole?', () => { this.save.reset(); this.showMenu(); });
    U.skip = () => this.endIntro();
    U.tutorialOk = () => { this.save.data.tutorialDone = true; this.save.persist(); this.ui.hideTutorial(); this.beginAim(true); };
    U.pause = () => this.pause();
    U.resume = () => this.resume();
    U.restart = () => { this.ui.hidePause(); this.start(this.ci, this.hi); };
    U.quit = () => { this.ui.hidePause(); this.showMenu(); };
    U.survey = () => { this.survey = !this.survey; };
    U.zoom = () => { this.zoom = (this.zoom + 1) % ZOOMS.length; this.survey = false; };
    U.retry = () => this.start(this.ci, this.hi);
    U.next = () => {
      if (this.hi === 8) { this.state = 'tourney'; this.ui.showTournament(this.ci, this.save.data.card[this.ci], this.save); this.audio.sfx('win'); return; }
      this.start(this.ci, this.hi + 1);
    };
    U.menu = () => this.showMenu();
  }
  firstOpen(ci) { const c = this.save.data.card[ci]; const i = c.findIndex((x) => x === null); return Math.max(0, Math.min(i < 0 ? 0 : i, (this.save.data.unlocked[ci] || 1) - 1)); }

  onBack() {
    switch (this.state) {
      case 'menu': return false;
      case 'paused': this.resume(); return true;
      case 'pauseSettings': this.ui.on.back(); return true;
      case 'aim': case 'roll': case 'splash': case 'wait': case 'tutorial': this.pause(); return true;
      case 'intro': case 'loading': this.endIntro(); return true;
      default: this.showMenu(); return true;
    }
  }
  onAppPause() { this.pause(); this.pointers.clear(); this.drag = null; }
  onAppResume() {}

  // ---------------- input ----------------
  bindInput() {
    const cv = this.engine.getRenderingCanvas();
    const rect = () => cv.getBoundingClientRect();
    cv.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ }
      if (this.state !== 'aim') return;
      const R = rect();
      if (this.pointers.size === 2) {
        this.drag = { mode: 'pinch', d0: this.pinchDist(), z0: ZOOMS[this.zoom] * (this.zoomF || 1), mx: this.pinchMid().x };
        this.ballView.showAim(false); this.ui.setPower(0, false);
        return;
      }
      if (this.pointers.size > 2) return;
      if (e.clientY - R.top < R.height * 0.27) this.drag = { mode: 'look', x: e.clientX, y: e.clientY, id: e.pointerId };
      else { this.drag = { mode: 'pull', x0: e.clientX, y0: e.clientY, id: e.pointerId, yaw0: this.camYaw, power: 0, yaw: this.camYaw }; this.survey = false; }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      const d = this.drag; if (!d || this.state !== 'aim') return;
      const sens = this.save.settings.camSens || 1;
      if (d.mode === 'look' && e.pointerId === d.id) { this.camYaw += dx * 0.006 * sens; this.camPitch = Math.max(0.16, Math.min(1.15, this.camPitch + dy * 0.004)); }
      else if (d.mode === 'pinch' && this.pointers.size >= 2) {
        const f = d.d0 / Math.max(20, this.pinchDist()); this.zoomF = Math.max(0.55, Math.min(2.2, (d.z0 * f) / ZOOMS[this.zoom]));
        const mx = this.pinchMid().x; this.camYaw += (mx - d.mx) * 0.006 * sens; d.mx = mx;
      } else if (d.mode === 'pull' && e.pointerId === d.id) {
        const R = rect();
        const px = e.clientX - d.x0, py = e.clientY - d.y0, L = Math.hypot(px, py);
        d.power = Math.min(1, L / (Math.min(R.width, R.height) * 0.34));
        if (L > 10) d.yaw = d.yaw0 + Math.atan2(-px, py);
        d.active = L > 6;
        this.ui.setPower(d.power, d.active);
        if (d.active && Math.abs(d.power - (d.lastTick || 0)) > 0.1) { d.lastTick = d.power; this.audio.sfx('aim', d.power); }
      }
    });
    const up = (e) => {
      this.pointers.delete(e.pointerId);
      const d = this.drag; if (!d) return;
      if (d.mode === 'pull' && e.pointerId === d.id) {
        this.drag = null; this.ballView.showAim(false);
        if (d.active && d.power > 0.035 && this.state === 'aim') this.shoot(d.yaw, d.power); else this.ui.setPower(0, false);
      } else if (d.mode === 'look' && e.pointerId === d.id) this.drag = null;
      else if (d.mode === 'pinch' && this.pointers.size < 2) this.drag = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { this.zoomF = Math.max(0.55, Math.min(2.2, (this.zoomF || 1) * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft') this.camYaw -= 0.08; if (e.code === 'ArrowRight') this.camYaw += 0.08;
      if (e.code === 'KeyP' || e.code === 'Escape') { if (this.state === 'paused') this.resume(); else this.pause(); }
    });
  }
  pinchDist() { const p = [...this.pointers.values()]; return p.length < 2 ? 1 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  pinchMid() { const p = [...this.pointers.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }

  // ---------------- timers on the game clock ----------------
  after(sec, fn) { this.timers.push({ at: this.clock + sec, fn }); }
  clearTimers() { this.timers.length = 0; }

  // ---------------- per frame ----------------
  update() {
    const raw = Math.min(0.05, this.engine.getDeltaTime() / 1000);
    const paused = this.state === 'paused' || this.state === 'pauseSettings';
    const dt = paused ? 0 : raw * this.timeScale;
    this.clock += raw * (paused ? 0 : 1);
    this.scene.__gameTime = (this.scene.__gameTime || 0) + dt;
    if (!this.course) return;
    if (!paused && this.state !== 'result' && this.state !== 'tourney' && this.state !== 'book') this.holeTime += dt;
    else if (this.state === 'result' || this.state === 'book' || this.state === 'tourney') this.holeTime += dt;
    // timers
    if (this.timers.length) { const due = this.timers.filter((t) => this.clock >= t.at); this.timers = this.timers.filter((t) => this.clock < t.at); for (const t of due) t.fn(); }

    // physics
    if (this.state === 'roll' && this.ball.moving) {
      const ev = (t, k) => this.onBallEvent(t, k);
      while (this.physT + DT <= this.holeTime + 1e-9 && this.ball.moving) { this.ball.step(this.physT, ev); this.physT += DT; }
      if (!this.ball.moving) this.ballStopped();
    }
    const b = this.ball;
    let by = b.y;
    if (this.state === 'sunk') {
      this.sinkT += dt;
      const f = Math.min(1, this.sinkT / 0.45);
      b.x += (this.course.cup.x - b.x) * f * 0.3; b.z += (this.course.cup.z - b.z) * f * 0.3;
      by = this.course.cup.y - f * 0.26;
      if (this.sinkT > 0.5) this.timeScale = 0.4 + Math.min(0.6, (this.sinkT - 0.5));
    }
    else if (b.state === 'cup') { by = this.course.cup.y - 0.26; b.x = this.course.cup.x; b.z = this.course.cup.z; }
    if (b.state === 'water' && this.state === 'splash') by = Math.max(b.y - 0.15, b.y - 0.3);
    this.ballView.set(b.x, by, b.z);
    this.ballView.blob.setEnabled(this.state !== 'sunk' && !(b.state === 'water'));
    this.ballView.blob.material.alpha = this.env.shadow ? 0.28 : 0.55;
    this.audio.roll(this.state === 'roll' ? b.speed : 0);

    // aim visuals
    const d = this.drag;
    const showDots = this.state === 'aim' && d && d.mode === 'pull' && d.active && this.save.settings.guide !== false;
    this.ballView.showAim(!!showDots, b.x, b.y, b.z, d ? d.yaw : 0, d ? d.power : 0, this.clock);
    if (this.state === 'aim' && d && d.mode === 'pull' && d.active) this.aimYaw = d.yaw;

    this.obsView.update(this.holeTime);
    this.obsView.setSurvey(this.survey && (this.state === 'aim' || this.state === 'roll'));
    this.view.update(this.clock, Math.hypot(b.x - this.course.cup.x, b.z - this.course.cup.z));
    this.scenery.update(this.clock, raw);
    this.fx.update(dt);
    this.updatePip(raw);
    this.updateCamera(raw);
    this.env.update(new Vector3(b.x, b.y, b.z), Vector3.Distance(this.cam.position, this.ballView.mesh.position));
    this.autoQuality(raw);
  }

  updatePip(dt) {
    const b = this.ball, C = this.course;
    const fwd = new Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)), right = new Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    let target, look = new Vector3(C.cup.x, C.cup.y, C.cup.z);
    if (this.state === 'sunk') { target = new Vector3(C.cup.x, C.cup.y + 0.55, C.cup.z); look = this.cam.position; }
    else if (this.state === 'result' && this.resultHoled) { target = new Vector3(C.cup.x - right.x * 0.42, C.cup.y + 0.3, C.cup.z - right.z * 0.42); look = this.cam.position; }
    else if (this.state === 'result') { target = new Vector3(b.x + 0.35, b.y + 0.32, b.z); this.pip.mood = 'sad'; }
    else if (this.state === 'menu') { target = new Vector3(b.x - right.x * 0.45, b.y + 0.62, b.z - right.z * 0.45); look = this.cam.position; }
    else if (this.state === 'roll') target = new Vector3(b.x - fwd.x * 0.3, b.y + 0.6, b.z - fwd.z * 0.3);
    else target = new Vector3(b.x + right.x * 0.62 + fwd.x * 0.45, b.y + 0.42, b.z + right.z * 0.62 + fwd.z * 0.45);
    if (this.state !== 'sunk' && this.state !== 'result') this.pip.mood = 'idle';
    this.pip.update(dt, this.clock, target, look);
  }

  updateCamera(dt) {
    const b = this.ball, C = this.course;
    let tgt, yaw, pitch, dist;
    const zd = ZOOMS[this.zoom] * (this.zoomF || 1);
    if (this.state === 'menu') {
      yaw = this.clock * 0.07 + 0.6; pitch = 0.4; dist = this.fit * 0.8 + 2.5;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      tgt = this.center.add(right.scale(-this.fit * 0.32)); tgt.y = 0.2;
    } else if (this.state === 'intro' || this.state === 'loading') {
      if (this.state === 'intro') this.introT += dt;
      const T = 3.6, f = smooth(Math.min(1, this.introT / T));
      const aY = this.aimYaw;
      const A = { t: this.center.clone(), yaw: aY + 0.9, pitch: 0.82, dist: this.fit * 0.7 + 2 };
      const B = { t: new Vector3(b.x, b.y + 0.15, b.z).add(new Vector3(Math.sin(aY), 0, Math.cos(aY)).scale(0.8)), yaw: aY, pitch: 0.42, dist: ZOOMS[1] };
      tgt = Vector3.Lerp(A.t, B.t, f); yaw = A.yaw + (B.yaw - A.yaw) * f; pitch = A.pitch + (B.pitch - A.pitch) * f; dist = A.dist + (B.dist - A.dist) * f;
      this.camYaw = yaw;
      if (this.state === 'intro' && this.introT > T + 0.6) this.endIntro();
    } else if (this.survey && (this.state === 'aim' || this.state === 'roll')) {
      tgt = this.center.clone(); yaw = this.camYaw; pitch = 1.12; dist = this.fit * 0.85 + 2.2;
    } else if (this.state === 'sunk' || (this.state === 'result' && this.resultHoled)) {
      yaw = this.camYaw + (this.state === 'result' ? this.clock * 0.0 : 0); pitch = 0.5; dist = 1.6;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      tgt = new Vector3(C.cup.x, C.cup.y + 0.1, C.cup.z).add(right.scale(this.state === 'result' ? 0.55 : 0));
      if (this.state === 'result') this.camYaw += dt * 0.12;
    } else if (this.state === 'result' || this.state === 'tourney' || this.state === 'book') {
      yaw = this.camYaw += dt * 0.05; pitch = 0.55; dist = 3.2;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      tgt = new Vector3(b.x, b.y, b.z).add(right.scale(0.8));
    } else {
      const rolling = this.state === 'roll' || this.state === 'splash';
      yaw = this.camYaw; pitch = this.camPitch + (rolling ? 0.12 : 0); dist = zd * (rolling ? 1.25 : 1);
      const fwd = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      tgt = new Vector3(b.x, b.y + 0.12, b.z).add(fwd.scale(rolling ? 0 : 0.8));
    }
    const eye = tgt.add(new Vector3(-Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, -Math.cos(yaw) * Math.cos(pitch) * dist));
    const ground = C.surface(eye.x, eye.z); if (isFinite(ground)) eye.y = Math.max(eye.y, ground + 0.35);
    const k = this.state === 'intro' || this.state === 'loading' || this.state === 'menu' ? 1 : 1 - Math.exp(-dt * (this.state === 'roll' ? 6 : 6));
    this.camEye.addInPlace(eye.subtract(this.camEye).scale(k));
    this.camTarget.addInPlace(tgt.subtract(this.camTarget).scale(k));
    this.cam.position.copyFrom(this.camEye);
    this.cam.setTarget(this.camTarget);
  }

  // ---------------- quality ----------------
  applyScaling() {
    const dpr = window.devicePixelRatio || 1;
    const lvl = this.quality === 'low' ? 1.4 : this.quality === 'medium' ? 1 : 1 / Math.min(dpr, 1.5);
    this.engine.setHardwareScalingLevel(lvl);
  }
  setQuality(q) {
    this.quality = q; this.applyScaling();
    if (this.env) { this.env.setQuality(q); this.env.setCasters(this.env.casters || []); this.env.setGlow(this.env.glowMeshes || []); }
  }
  autoQuality(dt) {
    if (window.__noAutoQuality || this.fps.checked || this.state !== 'aim') return;
    this.fps.t += dt; this.fps.n++;
    if (this.fps.t > 5) {
      const fps = this.fps.n / this.fps.t; this.fps.checked = true;
      if (fps < 28 && this.quality !== 'low') { const q = this.quality === 'high' ? 'medium' : 'low'; this.save.setSetting('graphics', q); this.setQuality(q); this.ui.toast(`Picture set to ${q} for smoother play`); }
    }
  }

  haptic(kind) {
    if (!this.save.settings.haptics) return;
    try { Haptics.impact({ style: kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {}); } catch (_) { /* web */ }
  }

  // ---------------- test hooks ----------------
  autoPlan() {
    if (!this.solver) this.solver = new Solver(this.course);
    const p = this.solver.plan(this.ball.x, this.ball.z, this.holeTime);
    return { ...p, at: this.holeTime + p.delay };
  }
  debugState() {
    const b = this.ball;
    return {
      state: this.state, ci: this.ci, hi: this.hi, strokes: this.strokes, par: this.def ? this.def.par : 0, holeTime: this.holeTime,
      ball: b ? { x: b.x, y: b.y, z: b.z, moving: b.moving, state: b.state } : null, camYaw: this.camYaw, quality: this.quality, survey: this.survey,
      result: this.lastResult,
    };
  }
}
