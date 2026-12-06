// Web Audio: layered synthwave music (pad / bass / drums / arp) whose intensity follows the ball's
// speed, a continuous rolling hum tied to speed and surface, and pitch-varied synthesized SFX. No samples.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const vary = (f, amt = 0.05) => f * (1 + (Math.random() * 2 - 1) * amt);

// chord progressions (MIDI roots + triad offsets)
const SONGS = {
  menu: { bpm: 100, chords: [[52, [0, 3, 7, 10]], [48, [0, 4, 7, 11]], [55, [0, 4, 7, 9]], [50, [0, 3, 7, 10]]], drums: false },
  game: { bpm: 128, chords: [[52, [0, 3, 7]], [48, [0, 4, 7]], [55, [0, 4, 7]], [50, [0, 3, 7]]], drums: true },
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
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.connect(this.master);
      // simple feedback-delay "room" for the music
      const d = c.createDelay(); d.delayTime.value = 0.36; const fb = c.createGain(); fb.gain.value = 0.28; const wet = c.createGain(); wet.gain.value = 0.22;
      this.musicBus.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(this.master);
      this.layers = {};
      for (const k of ['pad', 'bass', 'drums', 'arp']) { const g = c.createGain(); g.gain.value = 0; g.connect(this.musicBus); this.layers[k] = g; }
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      // rolling hum: filtered noise + a low sine whose pitch follows the ball's speed
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 220; lp.Q.value = 0.8;
      this.rollF = lp;
      this.rumble = c.createGain(); this.rumble.gain.value = 0;
      src.connect(lp); lp.connect(this.rumble); this.rumble.connect(this.sfxBus); src.start();
      const hum = c.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 60; this.humOsc = hum;
      this.humG = c.createGain(); this.humG.gain.value = 0;
      hum.connect(this.humG); this.humG.connect(this.sfxBus); hum.start();
      this.applySettings();
      if (this.pendingMusic) { const m = this.pendingMusic; this.pendingMusic = null; this.startMusic(m); }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.55 : 0, t, 0.1);
  }

  appPause() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  appResume() { if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); }

  // ---------- music ----------
  startMusic(mode) {
    if (!this.ctx) { this.pendingMusic = mode; return; }
    if (this.mode === mode && this.timer) return;
    this.stopMusic(true);
    this.mode = mode;
    const song = SONGS[mode];
    this.song = song;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.08;
    this._setLayers(0);
    this.timer = setInterval(() => this._schedule(), 25);
  }

  stopMusic(quick) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.mode = null;
    if (this.ctx && this.layers) for (const g of Object.values(this.layers)) g.gain.setTargetAtTime(0, this.ctx.currentTime, quick ? 0.02 : 0.15);
  }

  // music intensity (0..1) from speed / boost
  setDanger(d) {
    if (Math.abs(d - this.danger) < 0.04) return;
    this.danger = d;
    if (!this.ctx) return;
    this._setLayers(d);
  }

  // rolling sound: k = speed 0..1 (0 when airborne), ice = smoother hiss
  setRoll(k, ice) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rumble.gain.setTargetAtTime(k * (ice ? 0.18 : 0.32), t, 0.06);
    this.rollF.frequency.setTargetAtTime(ice ? 2400 + k * 2000 : 160 + k * 520, t, 0.08);
    this.humOsc.frequency.setTargetAtTime(45 + k * 75, t, 0.08);
    this.humG.gain.setTargetAtTime(ice ? 0.02 : k * 0.16, t, 0.06);
  }

  _setLayers(d) {
    if (!this.layers || !this.song) return;
    const t = this.ctx.currentTime, L = this.layers;
    const game = this.song.drums;
    L.pad.gain.setTargetAtTime(game ? 0.16 - d * 0.05 : 0.22, t, 0.3);
    L.bass.gain.setTargetAtTime(game ? 0.32 : 0.14, t, 0.3);
    L.drums.gain.setTargetAtTime(game ? 0.45 + d * 0.25 : 0, t, 0.3);
    L.arp.gain.setTargetAtTime(game ? 0.06 + d * 0.12 : 0.07, t, 0.3);
  }

  _schedule() {
    const c = this.ctx;
    if (!c || !this.song) return;
    const spb = 60 / this.song.bpm / 4; // 16th note
    while (this.nextT < c.currentTime + 0.15) {
      this._playStep(this.step, this.nextT, spb);
      this.step++;
      this.nextT += spb;
    }
  }

  _playStep(step, t, spb) {
    const song = this.song;
    const bar = Math.floor(step / 16) % song.chords.length;
    const s = step % 16;
    const [root, tri] = song.chords[bar];
    const L = this.layers;
    if (s === 0) for (const o of tri) this._pad(NOTE(root + o), t, spb * 16, L.pad);
    const fast = this.danger > 0.55;
    if (song.drums) {
      if (s % 4 === 0) this._kick(t);
      if (s === 4 || s === 12) this._snare(t);
      if (s % 2 === 0 || fast) this._hat(t, s % 4 === 2 ? 0.5 : 0.25);
      if ([0, 3, 6, 8, 10, 14].includes(s)) this._bass(NOTE(root - 12 + (s === 14 ? 7 : 0)), t, spb * 1.6);
    } else if (s === 0 || s === 8) this._bass(NOTE(root - 12), t, spb * 7);
    const arpEvery = song.drums ? (fast ? 1 : 2) : 4;
    if (s % arpEvery === 0) {
      const seq = [0, 1, 2, 1, 2, 3, 2, 1];
      const o = tri[seq[(s / arpEvery) % seq.length] % tri.length];
      this._arp(NOTE(root + 12 + o), t, spb * 0.9);
    }
  }

  _env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _pad(f, t, dur, out) {
    const c = this.ctx;
    const g = c.createGain(); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    for (const det of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.1); }
    lp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.4); g.gain.setValueAtTime(0.18, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _bass(f, t, dur) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(220, t + dur);
    const g = c.createGain(); this._env(g, t, 0.01, 0.6, dur);
    o.connect(lp); lp.connect(g); g.connect(this.layers.bass); o.start(t); o.stop(t + dur + 0.05);
  }

  _arp(f, t, dur) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    const g = c.createGain(); this._env(g, t, 0.005, 0.4, dur);
    o.connect(lp); lp.connect(g); g.connect(this.layers.arp); o.start(t); o.stop(t + dur + 0.05);
  }

  _kick(t) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = c.createGain(); this._env(g, t, 0.003, 1, 0.22);
    o.connect(g); g.connect(this.layers.drums); o.start(t); o.stop(t + 0.25);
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

  _snare(t) { this._noise(t, 0.16, 'bandpass', 1800, 0.55, this.layers.drums, 0.7); this._tone(t, 'triangle', 190, 120, 0.1, 0.25, this.layers.drums); }
  _hat(t, v) { this._noise(t, 0.045, 'highpass', 7500, v, this.layers.drums); }

  _tone(t, type, f0, f1, dur, vol, out, a = 0.005) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); this._env(g, t, a, vol, dur);
    o.connect(g); g.connect(out || this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------- SFX ----------
  _ok() { return this.ctx && this.ctx.state === 'running'; }
  get now() { return this.ctx.currentTime; }

  click() { if (!this._ok()) return; this._tone(this.now, 'triangle', vary(880, 0.03), 660, 0.06, 0.25); }
  tick() { if (!this._ok()) return; this._tone(this.now, 'square', vary(1400, 0.02), 1400, 0.025, 0.06); }
  jump() {
    if (!this._ok()) return; const t = this.now, f = vary(330, 0.07);
    this._tone(t, 'square', f, f * 2.1, 0.14, 0.12); this._tone(t, 'sine', f * 2, f * 3.2, 0.12, 0.12);
    this._noise(t, 0.08, 'highpass', 3000, 0.08, this.sfxBus);
  }
  bounce() { if (!this._ok()) return; const t = this.now; this._tone(t, 'sine', 180, 900, 0.32, 0.4); this._tone(t + 0.02, 'triangle', 360, 1500, 0.25, 0.18); }
  land(k = 0.5) {
    if (!this._ok()) return; const t = this.now;
    this._tone(t, 'sine', vary(140, 0.08), 55, 0.12, 0.25 + k * 0.35);
    this._noise(t, 0.09 + k * 0.08, 'lowpass', 900, 0.15 + k * 0.25, this.sfxBus);
  }
  footstep() { if (!this._ok()) return; this._noise(this.now, 0.035, 'bandpass', vary(1400, 0.2), 0.05, this.sfxBus, 1.5); }
  boost() {
    if (!this._ok()) return; const t = this.now;
    const f = this._noise(t, 0.55, 'bandpass', 500, 0.4, this.sfxBus, 1.5); f.frequency.exponentialRampToValueAtTime(5000, t + 0.5);
    this._tone(t, 'sawtooth', 220, 880, 0.35, 0.12); this._tone(t + 0.05, 'square', 440, 1760, 0.3, 0.07);
  }
  spring() { if (!this._ok()) return; const t = this.now; this._tone(t, 'sine', 160, 1100, 0.4, 0.4); this._tone(t, 'triangle', 320, 1800, 0.3, 0.16); this._tone(t + 0.12, 'sine', 900, 1300, 0.25, 0.08); }
  clang(k = 0.6) { if (!this._ok()) return; const t = this.now; this._tone(t, 'square', vary(520, 0.1), 300, 0.2, 0.15 + k * 0.15); this._tone(t, 'sine', vary(1300, 0.05), 900, 0.4, 0.1); this._noise(t, 0.1, 'bandpass', 2500, 0.3, this.sfxBus, 2); }
  coin() {
    if (!this._ok()) return;
    const now = this.now;
    this.combo = now - this.comboT < 0.9 ? Math.min(this.combo + 1, 10) : 0;
    this.comboT = now;
    const base = 988 * Math.pow(2, this.combo / 12);
    this._tone(now, 'square', base, base, 0.07, 0.11);
    this._tone(now + 0.065, 'square', base * 1.335, base * 1.335, 0.16, 0.11);
    this._tone(now + 0.065, 'sine', base * 2.67, base * 2.67, 0.2, 0.06);
  }
  gem() {
    if (!this._ok()) return;
    const now = this.now;
    this.combo = now - this.comboT < 0.8 ? Math.min(this.combo + 1, 12) : 0;
    this.comboT = now;
    const n = 76 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][this.combo];
    this._tone(now, 'sine', NOTE(n), NOTE(n), 0.22, 0.16);
    this._tone(now + 0.04, 'triangle', NOTE(n + 7), NOTE(n + 7), 0.18, 0.08);
    this._tone(now, 'square', NOTE(n + 12), NOTE(n + 12), 0.05, 0.03);
  }
  checkpoint() { if (!this._ok()) return; const t = this.now; [[72, 0], [76, 0.09], [79, 0.18], [84, 0.27]].forEach(([n, d]) => { this._tone(t + d, 'triangle', NOTE(n), NOTE(n), 0.45, 0.2); this._tone(t + d, 'sine', NOTE(n + 12), NOTE(n + 12), 0.3, 0.06); }); }
  crack() { if (!this._ok()) return; const t = this.now; this._noise(t, 0.18, 'bandpass', vary(700, 0.15), 0.4, this.sfxBus, 2); this._tone(t, 'square', 90, 50, 0.12, 0.12); }
  crumble() { if (!this._ok()) return; this._noise(this.now, 0.5, 'lowpass', 500, 0.35, this.sfxBus); }
  hit() { if (!this._ok()) return; const t = this.now; this._tone(t, 'square', vary(220, 0.1), 80, 0.18, 0.25); this._noise(t, 0.12, 'bandpass', 900, 0.3, this.sfxBus); }
  fall() { if (!this._ok()) return; this._tone(this.now, 'sine', 900, 160, 0.7, 0.18, null, 0.02); }
  sizzle() {
    if (!this._ok()) return; const t = this.now;
    this._noise(t, 1.1, 'highpass', 2400, 0.55, this.sfxBus);
    this._noise(t, 0.6, 'lowpass', 300, 0.6, this.sfxBus);
    this._tone(t, 'sawtooth', 300, 60, 0.6, 0.18);
  }
  blorp(k) { if (!this._ok()) return; this._tone(this.now, 'sine', vary(220, 0.3), 70, 0.18, 0.05 + k * 0.18); }
  beep(go) { if (!this._ok()) return; const f = go ? 1046 : 523; this._tone(this.now, 'square', f, f, go ? 0.35 : 0.12, 0.18); if (go) this._tone(this.now, 'sine', f * 2, f * 2, 0.35, 0.1); }
  quake() { if (!this._ok()) return; const t = this.now; this._noise(t, 1.6, 'lowpass', 140, 0.6, this.sfxBus); this._tone(t, 'sine', 48, 36, 1.5, 0.35); }
  boom() { if (!this._ok()) return; const t = this.now; this._noise(t, 2.2, 'lowpass', 260, 0.9, this.sfxBus); this._tone(t, 'sine', 70, 28, 1.8, 0.6); this._noise(t + 0.05, 0.5, 'bandpass', 900, 0.3, this.sfxBus); }
  cheer() { if (!this._ok()) return; const t = this.now; [67, 71, 74, 79].forEach((n, i) => this._tone(t + i * 0.08, 'triangle', NOTE(n), NOTE(n), 0.3, 0.16)); }
  whoosh() { if (!this._ok()) return; const f = this._noise(this.now, 0.4, 'bandpass', 400, 0.25, this.sfxBus, 1.2); f.frequency.exponentialRampToValueAtTime(2400, this.now + 0.35); }
  star(i) { if (!this._ok()) return; const t = this.now; const n = [76, 79, 84][i] || 84; this._tone(t, 'triangle', NOTE(n), NOTE(n), 0.35, 0.28); this._tone(t, 'sine', NOTE(n + 12), NOTE(n + 12), 0.4, 0.12); this._noise(t, 0.08, 'lowpass', 400, 0.3, this.sfxBus); }
  best() { if (!this._ok()) return; const t = this.now; [72, 76, 79, 84, 88].forEach((n, i) => this._tone(t + i * 0.06, 'square', NOTE(n), NOTE(n), 0.14, 0.08)); }
  victory() {
    if (!this._ok()) return; const t = this.now;
    const mel = [[72, 0, 0.15], [76, 0.15, 0.15], [79, 0.3, 0.15], [84, 0.45, 0.5], [79, 0.95, 0.15], [84, 1.1, 0.7]];
    for (const [n, d, l] of mel) { this._tone(t + d, 'square', NOTE(n), NOTE(n), l, 0.12); this._tone(t + d, 'triangle', NOTE(n - 12), NOTE(n - 12), l, 0.2); }
    this._noise(t + 0.45, 0.6, 'highpass', 6000, 0.12, this.sfxBus);
  }
  failure() {
    if (!this._ok()) return; const t = this.now;
    [[67, 0], [66, 0.22], [65, 0.44], [64, 0.66]].forEach(([n, d]) => this._tone(t + d, 'triangle', NOTE(n), NOTE(n - 0.5), 0.3, 0.2));
    this._tone(t + 0.9, 'sawtooth', NOTE(52), NOTE(40), 0.8, 0.12);
  }
}
