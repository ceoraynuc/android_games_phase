// Web Audio sound identity (v4): low and physical. A sub-bass lava rumble and crackle bed, a dark
// drone in D Phrygian, bowed low strings, tense hand percussion (frame drum + low toms) that gets
// faster and busier as the lava closes in, temple bells; bronze tinks for coins, glass for
// heartstones, gravel footsteps, steam hiss for vents. Everything is synthesised (no samples).

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const vary = (f, amt = 0.05) => f * (1 + (Math.random() * 2 - 1) * amt);
const D = 38; // D2

// D Phrygian scale degrees (semitones from D): D Eb F G A Bb C
const PHRY = [0, 1, 3, 5, 7, 8, 10];
const SONGS = {
  menu: { bpm: 64, perc: 0, drone: [0, 7], bell: 0.25 },
  story: { bpm: 76, perc: 0.35, drone: [0, 7, 12], bell: 0.15 },
  game: { bpm: 108, perc: 1, drone: [0, 7], bell: 0.06 },
};

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.mode = null;
    this.danger = 0;
    this.combo = 0; this.comboT = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.9;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.connect(this.master);
      // a dark stone "hall": two feedback delays, low-passed
      this.verb = c.createGain(); this.verb.gain.value = 0.3;
      for (const [dt, fbk] of [[0.29, 0.38], [0.47, 0.3]]) {
        const d = c.createDelay(); d.delayTime.value = dt; const fb = c.createGain(); fb.gain.value = fbk;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
        this.verb.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master);
      }
      this.musicBus.connect(this.verb);
      this.layers = {};
      for (const k of ['drone', 'strings', 'perc', 'bell']) { const g = c.createGain(); g.gain.value = 0; g.connect(this.musicBus); this.layers[k] = g; }
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      // lava bed: sub rumble + crackle (sparse random clicks through a band-pass)
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120;
      this.rumble = c.createGain(); this.rumble.gain.value = 0;
      src.connect(lp); lp.connect(this.rumble); this.rumble.connect(this.sfxBus); src.start();
      this.crackleGain = 0.05;
      this.crackleT = setInterval(() => this._crackle(), 90);
      this.applySettings();
      if (this.pendingMusic) { const m = this.pendingMusic; this.pendingMusic = null; this.startMusic(m); }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.6 : 0, t, 0.1);
  }

  appPause() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  appResume() { if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); }

  // ---------- music ----------
  startMusic(mode) {
    if (!this.ctx) { this.pendingMusic = mode; return; }
    if (this.mode === mode && this.timer) return;
    this.stopMusic(true);
    this.mode = mode;
    this.song = SONGS[mode] || SONGS.game;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.08;
    this._setLayers(0);
    this.timer = setInterval(() => this._schedule(), 25);
  }

  stopMusic(quick) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.mode = null;
    if (this.ctx && this.layers) for (const g of Object.values(this.layers)) g.gain.setTargetAtTime(0, this.ctx.currentTime, quick ? 0.02 : 0.25);
  }

  setDanger(d) {
    this.danger = d;
    if (!this.ctx) return;
    this._setLayers(d);
    this.rumble.gain.setTargetAtTime(0.06 + d * 0.32, this.ctx.currentTime, 0.25);
    this.crackleGain = 0.04 + d * 0.12;
  }

  _setLayers(d) {
    if (!this.layers || !this.song) return;
    const t = this.ctx.currentTime, L = this.layers, s = this.song;
    L.drone.gain.setTargetAtTime(0.32 + d * 0.1, t, 0.4);
    L.strings.gain.setTargetAtTime(s.perc ? 0.16 + d * 0.12 : 0.22, t, 0.4);
    L.perc.gain.setTargetAtTime(s.perc * (0.55 + d * 0.35), t, 0.3);
    L.bell.gain.setTargetAtTime(0.22, t, 0.3);
  }

  _schedule() {
    const c = this.ctx;
    if (!c || !this.song) return;
    const spb = 60 / (this.song.bpm * (1 + this.danger * 0.18 * this.song.perc)) / 4; // 16th note
    while (this.nextT < c.currentTime + 0.15) {
      this._playStep(this.step, this.nextT, spb);
      this.step++;
      this.nextT += spb;
    }
  }

  _playStep(step, t, spb) {
    const S = this.song, L = this.layers;
    const s = step % 16, bar = Math.floor(step / 16);
    // drone: re-struck every 4 bars, D + A (+ octave), a semitone lean to Eb every other phrase
    if (s === 0 && bar % 4 === 0) {
      const lean = (bar / 4) % 2 ? 1 : 0;
      for (const o of S.drone) this._drone(NOTE(D + o + (o === 0 ? 0 : 0)), t, spb * 64, L.drone);
      if (lean) this._drone(NOTE(D + 13), t + spb * 32, spb * 32, L.drone, 0.5);
    }
    // bowed low strings: a slow Phrygian line, one note per bar
    if (s === 0) {
      const line = [0, 1, 0, -2, 0, 1, 3, 1];
      this._bow(NOTE(D + 12 + line[bar % line.length]), t, spb * 15, L.strings);
    }
    // percussion: frame drum on 1 and the 'and' of 2, low toms answering; danger fills the gaps
    if (S.perc) {
      const d = this.danger;
      if (s === 0 || s === 6 || s === 10) this._drum(t, s === 0 ? 1 : 0.65, 72);
      if (s === 4 || s === 12) this._slap(t, 0.5);
      if (s === 14 || (d > 0.35 && s === 15)) this._drum(t, 0.55, 98);
      if (d > 0.5 && s % 2 === 1) this._slap(t, 0.18 + d * 0.2);
      if (d > 0.75 && s % 4 === 2) this._drum(t, 0.45, 120);
    }
    // temple bell: rare, on the downbeat
    if (s === 0 && Math.random() < S.bell) this._bell(NOTE(D + 24 + PHRY[Math.floor(Math.random() * 5)]), t, 0.08, L.bell);
  }

  _env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _drone(f, t, dur, out, vol = 1) {
    const c = this.ctx;
    const g = c.createGain(); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
    for (const det of [-6, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.2); }
    const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.value = f / 2; sub.connect(g); sub.start(t); sub.stop(t + dur + 0.2);
    lp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * vol, t + 2.5);
    g.gain.setValueAtTime(0.12 * vol, t + Math.max(2.6, dur - 2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _bow(f, t, dur, out) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const vib = c.createOscillator(); vib.frequency.value = 5.2; const vg = c.createGain(); vg.gain.value = f * 0.006; vib.connect(vg); vg.connect(o.frequency);
    const bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp); bp.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1); vib.start(t); vib.stop(t + dur + 0.1);
  }

  _drum(t, v, f0) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0 * 1.6, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.06); o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + 0.4);
    const g = c.createGain(); this._env(g, t, 0.002, v, 0.45);
    o.connect(g); g.connect(this.layers.perc); o.start(t); o.stop(t + 0.5);
    this._noise(t, 0.05, 'lowpass', 700, v * 0.35, this.layers.perc);
  }

  _slap(t, v) { this._noise(t, 0.07, 'bandpass', vary(1100, 0.1), v, this.layers.perc, 1.4); }

  _bell(f, t, vol, out) {
    // inharmonic partials of a cast bell, long decay
    for (const [m, a, d] of [[1, 1, 3.2], [2.76, 0.45, 1.8], [5.4, 0.25, 0.9], [0.5, 0.35, 3.6]]) this._tone(t, 'sine', f * m, f * m, d, vol * a, out || this.sfxBus, 0.003);
  }

  _noise(t, dur, type, freq, vol, out, q = 1) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); this._env(g, t, 0.003, vol, dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return f;
  }

  _tone(t, type, f0, f1, dur, vol, out, a = 0.005) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); this._env(g, t, a, vol, dur);
    o.connect(g); g.connect(out || this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }

  _crackle() {
    if (!this._ok() || !this.settings.sfx) return;
    if (Math.random() < 0.55) this._noise(this.now + Math.random() * 0.08, 0.012 + Math.random() * 0.02, 'bandpass', vary(2600, 0.5), this.crackleGain * (0.4 + Math.random()), this.sfxBus, 3);
  }

  // ---------- SFX ----------
  _ok() { return this.ctx && this.ctx.state === 'running'; }
  get now() { return this.ctx.currentTime; }

  click() { if (!this._ok()) return; const t = this.now; this._noise(t, 0.04, 'bandpass', vary(1600, 0.05), 0.18, this.sfxBus, 2); this._tone(t, 'sine', 420, 300, 0.05, 0.08); }
  tick() { if (!this._ok()) return; this._noise(this.now, 0.02, 'bandpass', vary(3200, 0.05), 0.08, this.sfxBus, 4); }
  jump() {
    if (!this._ok()) return; const t = this.now;
    const f = this._noise(t, 0.18, 'bandpass', 500, 0.16, this.sfxBus, 0.9); f.frequency.exponentialRampToValueAtTime(1800, t + 0.16); // cloth whoosh
    this._noise(t, 0.05, 'bandpass', vary(2400, 0.2), 0.12, this.sfxBus, 1.5); // gravel scuff
    this._tone(t, 'sine', vary(110, 0.05), 70, 0.08, 0.12);
  }
  bounce() {
    if (!this._ok()) return; const t = this.now;
    this._noise(t, 0.7, 'highpass', 3200, 0.35, this.sfxBus); // steam hiss
    this._tone(t, 'sine', 70, 140, 0.25, 0.4); this._noise(t, 0.15, 'lowpass', 300, 0.4, this.sfxBus);
  }
  land(k = 0.5) {
    if (!this._ok()) return; const t = this.now;
    this._tone(t, 'sine', vary(95, 0.08), 45, 0.14, 0.25 + k * 0.4);
    this._noise(t, 0.07 + k * 0.1, 'bandpass', vary(1800, 0.2), 0.12 + k * 0.2, this.sfxBus, 1.2);
    this._noise(t + 0.03, 0.05, 'bandpass', vary(3000, 0.2), 0.06 + k * 0.1, this.sfxBus, 2);
  }
  footstep() {
    if (!this._ok()) return; const t = this.now;
    this._noise(t, 0.04, 'bandpass', vary(2200, 0.3), 0.07, this.sfxBus, 1.6);
    if (Math.random() < 0.5) this._noise(t + 0.02, 0.025, 'bandpass', vary(3600, 0.3), 0.04, this.sfxBus, 2);
  }
  coin() {
    if (!this._ok()) return;
    const now = this.now;
    this.combo = now - this.comboT < 0.9 ? Math.min(this.combo + 1, 7) : 0;
    this.comboT = now;
    const f = NOTE(D + 48 + PHRY[this.combo % 7] + (this.combo >= 7 ? 12 : 0));
    // bronze: a bright fundamental + two inharmonic partials
    this._tone(now, 'sine', f, f, 0.35, 0.12, null, 0.002);
    this._tone(now, 'sine', f * 2.92, f * 2.92, 0.16, 0.05, null, 0.002);
    this._tone(now, 'sine', f * 4.1, f * 4.1, 0.08, 0.03, null, 0.002);
  }
  gem() { if (!this._ok()) return; const t = this.now; [0, 7, 12, 15].forEach((o, i) => { const f = NOTE(D + 48 + o); this._tone(t + i * 0.06, 'sine', f, f, 0.6, 0.09, null, 0.002); this._tone(t + i * 0.06, 'triangle', f * 2.01, f * 2.01, 0.3, 0.03); }); }
  relic() { if (!this._ok()) return; const t = this.now; this._bell(NOTE(D + 24), t, 0.3); this._bell(NOTE(D + 31), t + 0.35, 0.18); this._noise(t, 1.2, 'lowpass', 200, 0.3, this.sfxBus); }
  ignite() { if (!this._ok()) return; const t = this.now; const f = this._noise(t, 0.6, 'lowpass', 200, 0.6, this.sfxBus); f.frequency.exponentialRampToValueAtTime(2400, t + 0.3); this._tone(t, 'sine', 60, 40, 0.5, 0.4); this._noise(t + 0.2, 1.4, 'bandpass', 1500, 0.08, this.sfxBus, 0.6); }
  checkpoint() { if (!this._ok()) return; const t = this.now; this.ignite(); this._bell(NOTE(D + 31), t + 0.15, 0.16); }
  crack() { if (!this._ok()) return; const t = this.now; this._noise(t, 0.12, 'bandpass', vary(1200, 0.2), 0.45, this.sfxBus, 2.5); this._noise(t + 0.05, 0.35, 'lowpass', 400, 0.3, this.sfxBus); this._tone(t, 'sine', 70, 45, 0.2, 0.2); }
  crumble() { if (!this._ok()) return; this._noise(this.now, 0.6, 'lowpass', 450, 0.4, this.sfxBus); }
  hit() { if (!this._ok()) return; const t = this.now; this._tone(t, 'sine', vary(140, 0.1), 60, 0.2, 0.45); this._noise(t, 0.14, 'bandpass', 700, 0.4, this.sfxBus, 1.2); this._tone(t, 'triangle', 620, 580, 0.25, 0.06); }
  fall() { if (!this._ok()) return; const f = this._noise(this.now, 0.8, 'bandpass', 1400, 0.16, this.sfxBus, 1); f.frequency.exponentialRampToValueAtTime(300, this.now + 0.7); }
  sizzle() {
    if (!this._ok()) return; const t = this.now;
    this._noise(t, 1.3, 'highpass', 2600, 0.5, this.sfxBus);
    this._noise(t, 0.8, 'lowpass', 220, 0.7, this.sfxBus);
    this._tone(t, 'sine', 90, 35, 0.9, 0.35);
  }
  blorp(k) { if (!this._ok()) return; const t = this.now; this._tone(t, 'sine', vary(120, 0.3), 45, 0.22, 0.06 + k * 0.2); this._noise(t + 0.15, 0.03, 'bandpass', 1800, 0.05 + k * 0.08, this.sfxBus, 3); }
  beep(go) { if (!this._ok()) return; const t = this.now; if (go) { this._drum(t, 0.9, 60); this._tone(t, 'sine', 55, 40, 0.6, 0.6); this._bell(NOTE(D + 24), t, 0.14); } else { this._tone(t, 'sine', 140, 80, 0.25, 0.5); this._noise(t, 0.05, 'lowpass', 600, 0.25, this.sfxBus); } }
  quake() { if (!this._ok()) return; const t = this.now; this._noise(t, 1.8, 'lowpass', 120, 0.7, this.sfxBus); this._tone(t, 'sine', 42, 32, 1.6, 0.4); }
  boom() { if (!this._ok()) return; const t = this.now; this._noise(t, 2.6, 'lowpass', 220, 1, this.sfxBus); this._tone(t, 'sine', 60, 24, 2, 0.7); this._noise(t + 0.05, 0.6, 'bandpass', 800, 0.35, this.sfxBus); }
  cheer() { if (!this._ok()) return; const t = this.now; [0, 7, 12].forEach((o, i) => this._bell(NOTE(D + 31 + o), t + i * 0.12, 0.06)); }
  whoosh() { if (!this._ok()) return; const t = this.now; const f = this._noise(t, 0.5, 'bandpass', 300, 0.25, this.sfxBus, 1.1); f.frequency.exponentialRampToValueAtTime(1800, t + 0.45); }
  star(i) { if (!this._ok()) return; const t = this.now; const f = this._noise(t, 0.3, 'lowpass', 300, 0.35, this.sfxBus); f.frequency.exponentialRampToValueAtTime(2000, t + 0.25); this._bell(NOTE(D + 31 + [0, 5, 12][i]), t + 0.05, 0.1); }
  best() { if (!this._ok()) return; const t = this.now; [0, 3, 7, 12].forEach((o, i) => this._bell(NOTE(D + 36 + o), t + i * 0.09, 0.06)); }
  victory() {
    if (!this._ok()) return; const t = this.now;
    for (let i = 0; i < 6; i++) this._drum(t + i * 0.09, 0.3 + i * 0.1, 70 + i * 6);
    this._drum(t + 0.6, 1, 55);
    this._bell(NOTE(D + 24), t + 0.6, 0.22); this._bell(NOTE(D + 31), t + 0.95, 0.14); this._bell(NOTE(D + 36), t + 1.3, 0.12);
    this._tone(t + 0.6, 'sawtooth', NOTE(D + 12), NOTE(D + 12), 2.4, 0.05); this._tone(t + 0.6, 'sawtooth', NOTE(D + 19), NOTE(D + 19), 2.4, 0.04);
  }
  failure() {
    if (!this._ok()) return; const t = this.now;
    [[D + 17, 0], [D + 15, 0.4], [D + 13, 0.8], [D + 12, 1.2]].forEach(([n, d]) => this._tone(t + d, 'triangle', NOTE(n), NOTE(n) * 0.99, 0.6, 0.14));
    this._tone(t + 1.2, 'sawtooth', NOTE(D), NOTE(D - 1), 1.6, 0.08);
    this._noise(t, 1.5, 'lowpass', 180, 0.4, this.sfxBus);
  }
}
