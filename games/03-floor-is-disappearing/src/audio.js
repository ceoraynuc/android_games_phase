// Web Audio, all synthesized: a bouncy game-show band (walking bass, organ stabs, claps, hats and a
// brass riff when things get tense), a live studio crowd (murmur, cheers, "oooh", applause) and
// rubbery SFX. No samples.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const vary = (f, amt = 0.04) => f * (1 + (Math.random() * 2 - 1) * amt);

// C6 – Am7 – Dm7 – G7, bass walks
const PROG = [
  { root: 48, chord: [0, 4, 7, 9], walk: [0, 4, 7, 9] },
  { root: 45, chord: [0, 3, 7, 10], walk: [0, 3, 7, 10] },
  { root: 50, chord: [0, 3, 7, 10], walk: [0, 3, 5, 7] },
  { root: 43, chord: [0, 4, 7, 10], walk: [0, 4, 7, 11] },
];

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.level = -1;       // music intensity: -1 off, 0 menu, 1 game, 2 tense
    this.step = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.85;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.connect(this.master);
      this.crowdBus = c.createGain(); this.crowdBus.connect(this.master);
      // small "studio room" for the band
      const d = c.createDelay(); d.delayTime.value = 0.12; const fb = c.createGain(); fb.gain.value = 0.25; const wet = c.createGain(); wet.gain.value = 0.18;
      this.musicBus.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const ch = this.noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      // crowd murmur bed
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.7;
      this.murmur = c.createGain(); this.murmur.gain.value = 0;
      src.connect(bp); bp.connect(this.murmur); this.murmur.connect(this.crowdBus); src.start();
      this.applySettings();
      this._tick();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.05);
    this.crowdBus.gain.setTargetAtTime(this.settings.sfx ? 0.8 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.42 : 0, t, 0.1);
  }

  // ---------- music ----------
  setMusic(level) {
    this.level = level;
    if (this.ctx) this.murmur.gain.setTargetAtTime(level >= 0 ? 0.035 + (level >= 1 ? 0.02 : 0) : 0, this.ctx.currentTime, 0.4);
  }

  _tick() {
    const c = this.ctx;
    const bpm = this.level >= 2 ? 132 : 118;
    const sixteenth = 60 / bpm / 4;
    if (this.nextT === undefined || this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.15) { this._schedule(this.step, this.nextT); this.nextT += sixteenth; this.step++; }
    this._timer = setTimeout(() => this._tick(), 50);
  }

  _schedule(step, t) {
    if (this.level < 0 || !this.settings.music) return;
    const s16 = step % 16, bar = Math.floor(step / 16) % 4, ch = PROG[bar];
    const swing = s16 % 2 === 1 ? 0.025 : 0;
    t += swing;
    // walking bass on quarter notes
    if (s16 % 4 === 0) this._bass(NOTE(ch.root - 12 + ch.walk[s16 / 4]), t, 0.22);
    // organ stabs on the off-beats
    if (s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14) this._organ(ch.chord.map((k) => NOTE(ch.root + 12 + k)), t, this.level === 0 ? 0.06 : 0.08);
    if (this.level >= 1) {
      if (s16 === 0 || s16 === 8) this._kick(t);
      if (s16 === 4 || s16 === 12) this._clap(t, 0.32);
      if (s16 % 2 === 0) this._hat(t, s16 % 4 === 2 ? 0.07 : 0.04);
    }
    if (this.level >= 2) {
      if (s16 % 2 === 1) this._hat(t, 0.035);
      // brass riff on bars 2 and 4
      if ((bar === 1 || bar === 3) && (s16 === 0 || s16 === 3 || s16 === 6)) this._brass([NOTE(ch.root + 24 + ch.chord[s16 === 0 ? 2 : s16 === 3 ? 1 : 3])], t, 0.16, 0.06);
    }
  }

  _env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }

  _osc(type, f, t, dur, peak, bus, a = 0.005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    this._env(g, t, a, peak, dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  _bass(f, t, dur) {
    const c = this.ctx, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o.type = 'square'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 420;
    this._env(g, t, 0.01, 0.16, dur);
    o.connect(lp); lp.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.05);
  }

  _organ(freqs, t, vol) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    this._env(g, t, 0.01, vol, 0.2);
    lp.connect(g); g.connect(this.musicBus);
    for (const f of freqs) for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + 0.25);
    }
  }

  _brass(freqs, t, dur, vol) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.06); lp.Q.value = 2;
    this._env(g, t, 0.03, vol, dur);
    lp.connect(g); g.connect(this.musicBus);
    for (const f of freqs) for (const det of [-8, 0, 8]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
  }

  _kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this._env(g, t, 0.002, 0.5, 0.18);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.2);
  }

  _noiseHit(t, dur, freq, q, vol, bus, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    this._env(g, t, 0.002, vol, dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return f;
  }
  _clap(t, vol) { for (let k = 0; k < 3; k++) this._noiseHit(t + k * 0.011, 0.12, 1500, 1.2, vol, this.musicBus); }
  _hat(t, vol) { this._noiseHit(t, 0.04, 8000, 0.8, vol, this.musicBus, 'highpass'); }

  // ---------- crowd ----------
  cheer(amount = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this._noiseHit(t, 1.4 * amount, 900, 0.6, 0.22 * amount, this.crowdBus);
    f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1300, t + 0.4);
    // whoops
    for (let k = 0; k < 3 * amount; k++) {
      const tt = t + 0.05 + Math.random() * 0.6, o = this._osc('triangle', vary(700, 0.3), tt, 0.35, 0.025, this.crowdBus, 0.05);
      o.frequency.exponentialRampToValueAtTime(vary(1300, 0.2), tt + 0.25);
    }
    this.applause(0.8 * amount);
  }

  applause(amount = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, n = Math.round(60 * amount);
    for (let k = 0; k < n; k++) this._noiseHit(t + Math.random() * 1.6 * amount, 0.03, 2000 + Math.random() * 1500, 1, 0.05 + Math.random() * 0.05, this.crowdBus);
  }

  oooh(down = true) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    for (let v = 0; v < 6; v++) {
      const o = c.createOscillator(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; const base = vary(v < 3 ? 190 : 260, 0.08);
      o.frequency.setValueAtTime(base * (down ? 1.15 : 0.9), t); o.frequency.linearRampToValueAtTime(base * (down ? 0.8 : 1.2), t + 0.9);
      f1.type = 'bandpass'; f1.frequency.value = 420; f1.Q.value = 6;
      f2.type = 'bandpass'; f2.frequency.value = 820; f2.Q.value = 8;
      this._env(g, t, 0.15, 0.045, 1.0);
      o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.crowdBus); o.start(t); o.stop(t + 1.1);
    }
  }

  // ---------- SFX ----------
  play(name, opt = {}) {
    if (!this.ctx || !this.settings.sfx) return;
    const c = this.ctx, t = c.currentTime, B = this.sfxBus, vol = opt.vol ?? 1;
    switch (name) {
      case 'jump': { const o = this._osc('sine', vary(240), t, 0.28, 0.22 * vol, B); o.frequency.exponentialRampToValueAtTime(vary(720), t + 0.16); const o2 = this._osc('triangle', vary(480), t, 0.18, 0.06 * vol, B); o2.frequency.exponentialRampToValueAtTime(1100, t + 0.15); break; }
      case 'land': { const o = this._osc('sine', 150, t, 0.12, 0.25 * vol, B); o.frequency.exponentialRampToValueAtTime(60, t + 0.1); this._noiseHit(t, 0.06, 500, 1, 0.08 * vol, B); break; }
      case 'squeak': { const o = this._osc('sine', vary(1500, 0.1), t, 0.05, 0.025 * vol, B); o.frequency.linearRampToValueAtTime(1900, t + 0.04); break; }
      case 'tick': { this._osc('sine', vary(950, 0.03), t, 0.07, 0.16 * vol, B, 0.001); this._noiseHit(t, 0.03, 2500, 4, 0.08 * vol, B); break; }
      case 'crack': { for (let k = 0; k < 3; k++) this._noiseHit(t + k * 0.03, 0.04, 1800 + k * 400, 3, 0.1 * vol, B); break; }
      case 'drop': { const o = this._osc('sine', 420, t, 0.18, 0.2 * vol, B); o.frequency.exponentialRampToValueAtTime(90, t + 0.16); const f = this._noiseHit(t + 0.05, 0.5, 1200, 0.8, 0.07 * vol, B, 'lowpass'); f.frequency.setValueAtTime(2000, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.5); break; }
      case 'regrow': { const o = this._osc('triangle', 300, t, 0.14, 0.08 * vol, B); o.frequency.exponentialRampToValueAtTime(900, t + 0.12); break; }
      case 'splash': { this._osc('sine', 90, t, 0.25, 0.25 * vol, B); for (let k = 0; k < 14; k++) this._noiseHit(t + Math.random() * 0.35, 0.03, 1200 + Math.random() * 2000, 3, 0.06 * vol, B); break; }
      case 'coin': { this._osc('triangle', 1320, t, 0.12, 0.13 * vol, B); this._osc('triangle', 1760, t + 0.07, 0.22, 0.13 * vol, B); break; }
      case 'bump': { const o = this._osc('square', 320, t, 0.12, 0.08 * vol, B); o.frequency.exponentialRampToValueAtTime(140, t + 0.1); this._osc('sine', 200, t, 0.15, 0.2 * vol, B); break; }
      case 'boing': { const o = this._osc('sine', 180, t, 0.5, 0.25 * vol, B); o.frequency.exponentialRampToValueAtTime(900, t + 0.18); o.frequency.exponentialRampToValueAtTime(500, t + 0.4); break; }
      case 'beep': this._osc('square', opt.go ? 1046 : 660, t, opt.go ? 0.45 : 0.16, 0.12, B); if (opt.go) this._brass([NOTE(72), NOTE(76), NOTE(79)], t, 0.5, 0.12); break;
      case 'click': { const o = this._osc('sine', 600, t, 0.06, 0.12, B); o.frequency.exponentialRampToValueAtTime(950, t + 0.05); break; }
      case 'ding': { for (let k = 0; k < 3; k++) this._osc('triangle', 1568, t + k * 0.12, 0.35, 0.12, B); break; }
      case 'sting': { const ns = [60, 64, 67, 72]; ns.forEach((n, k) => this._brass([NOTE(n)], t + k * 0.09, 0.3, 0.1)); this._brass([NOTE(60), NOTE(64), NOTE(67), NOTE(72)], t + 0.38, 0.6, 0.09); break; }
      case 'out': { // short "wah-wah" for a fallen rival
        const o = this._osc('sawtooth', 330, t, 0.5, 0.06, B, 0.02); o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(250, t + 0.45); break; }
      case 'sad': { [55, 54, 53, 52].forEach((n, k) => { const o = this._osc('sawtooth', NOTE(n), t + k * 0.35, k === 3 ? 0.9 : 0.32, 0.09, B, 0.04); if (k === 3) { o.frequency.linearRampToValueAtTime(NOTE(51), t + 1.9); } }); break; }
      case 'fanfare': { const seq = [[67, 0], [72, 0.14], [76, 0.28], [79, 0.42]]; seq.forEach(([n, d]) => this._brass([NOTE(n)], t + d, 0.22, 0.12)); this._brass([NOTE(72), NOTE(76), NOTE(79), NOTE(84)], t + 0.6, 1.2, 0.11); break; }
      case 'whistle': { const o = this._osc('sine', 600, t, 0.7, 0.1, B, 0.05); o.frequency.exponentialRampToValueAtTime(2200, t + 0.6); break; }
      case 'wind': { const f = this._noiseHit(t, 1.6, 400, 1.2, 0.12, B); f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 0.8); f.frequency.linearRampToValueAtTime(400, t + 1.6); break; }
      case 'swoosh': { const f = this._noiseHit(t, 0.35, 900, 1, 0.12 * vol, B); f.frequency.exponentialRampToValueAtTime(3000, t + 0.3); break; }
      case 'cannon': { this._osc('sine', 110, t, 0.3, 0.3, B); this._noiseHit(t, 0.25, 3000, 0.5, 0.15, B, 'highpass'); break; }
      default: break;
    }
  }
}
