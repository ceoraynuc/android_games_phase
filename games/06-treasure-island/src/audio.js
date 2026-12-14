// Treasure Island sound: everything synthesised with WebAudio (no files). Music is a ukulele strum
// + steel-drum melody + shaker over I–vi–IV–V; ambience is surf and gulls; SFX are marimba,
// wood, sand and splash sounds. When the sun is low the melody thins and a low drum comes in.
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]; // C Am F G
const MEL = [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 84, 81, 79, 76, 74, 72];

export class AudioManager {
  constructor(settings) {
    this.settings = settings; this.ctx = null; this.started = false; this.danger = 0; this.cave = 0;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.settings.music ? 0.32 : 0; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = this.settings.sfx ? 0.75 : 0; this.sfx.connect(this.master);
    this.amb = c.createGain(); this.amb.gain.value = this.settings.sfx ? 0.22 : 0; this.amb.connect(this.master);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this._surf();
    this.step = 0; this.nextT = c.currentTime + 0.1; this.bpm = 102;
    this.timer = setInterval(() => this._schedule(), 90);
  }
  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(this.settings.music ? 0.32 : 0, t, 0.1);
    this.sfx.gain.setTargetAtTime(this.settings.sfx ? 0.75 : 0, t, 0.1);
    this.amb.gain.setTargetAtTime(this.settings.sfx ? 0.22 : 0, t, 0.1);
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setDanger(v) { this.danger = v; }
  setCave(v) {
    this.cave = v;
    if (this.surfGain && this.ctx) this.surfGain.gain.setTargetAtTime(0.9 * (1 - v * 0.8), this.ctx.currentTime, 0.3);
  }

  _surf() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
    const g = c.createGain(); g.gain.value = 0.5;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.12; const lg = c.createGain(); lg.gain.value = 0.38; lfo.connect(lg); lg.connect(g.gain);
    this.surfGain = c.createGain(); this.surfGain.gain.value = 0.9;
    src.connect(lp); lp.connect(g); g.connect(this.surfGain); this.surfGain.connect(this.amb);
    src.start(); lfo.start();
  }

  _schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / this.bpm / 2; // eighth notes
    while (this.nextT < c.currentTime + 0.3) {
      this._musicStep(this.step, this.nextT);
      this.step++; this.nextT += spb;
    }
    // a gull now and then
    if (Math.random() < 0.012 && this.cave < 0.5) this._gull();
  }
  _musicStep(s, t) {
    const bar = Math.floor(s / 8) % 4, beat = s % 8;
    const ch = CHORDS[bar];
    const dz = this.danger;
    // ukulele strum on the off-beat pattern (D - D U - U D U)
    if ([0, 2, 3, 5, 6, 7].includes(beat) && !(dz > 0.7 && beat % 2)) {
      const up = beat === 3 || beat === 5 || beat === 7;
      ch.forEach((n, i) => this._pluck(NOTE(n + 12), t + (up ? (2 - i) : i) * 0.012, beat === 0 ? 0.11 : 0.07));
    }
    // steel drum melody every quarter (thins at sunset)
    if (beat % 2 === 0 && (dz < 0.6 || beat === 0)) {
      const m = MEL[(s / 2 | 0) % MEL.length];
      if ((s / 2 | 0) % 8 !== 7) this._steel(NOTE(m), t, 0.09 * (1 - dz * 0.4));
    }
    // shaker
    this._shaker(t, beat % 2 ? 0.035 : 0.06);
    // bass
    if (beat === 0 || beat === 5) this._bass(NOTE(ch[0] - 24), t);
    // low drum when the sun is low / in the cave
    if ((dz > 0.45 || this.cave > 0.5) && (beat === 0 || beat === 4 || (dz > 0.8 && beat === 6))) this._drum(t);
  }
  _env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _pluck(f, t, v) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'square'; o2.frequency.value = f * 1.002;
    const g2 = c.createGain(); g2.gain.value = 0.18;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.25);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(this.music);
    this._env(g, t, 0.004, 0.42, v);
    o.start(t); o2.start(t); o.stop(t + 0.5); o2.stop(t + 0.5);
  }
  _steel(f, t, v) {
    const c = this.ctx, g = c.createGain(); g.connect(this.music);
    [[1, 1], [2.0, 0.45], [3.01, 0.22], [4.2, 0.1]].forEach(([r, a]) => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * r;
      const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 0.7);
    });
    this._env(g, t, 0.006, 0.6, v);
  }
  _shaker(t, v) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
    const g = c.createGain(); src.connect(hp); hp.connect(g); g.connect(this.music);
    this._env(g, t, 0.003, 0.06, v); src.start(t, Math.random()); src.stop(t + 0.1);
  }
  _bass(f, t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
    o.connect(g); g.connect(this.music); this._env(g, t, 0.01, 0.35, 0.22); o.start(t); o.stop(t + 0.45);
  }
  _drum(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    o.connect(g); g.connect(this.music); this._env(g, t, 0.005, 0.32, 0.4); o.start(t); o.stop(t + 0.4);
  }
  _gull() {
    const c = this.ctx, t = c.currentTime;
    for (let k = 0; k < 2 + (Math.random() * 2 | 0); k++) {
      const o = c.createOscillator(), g = c.createGain(), tt = t + k * 0.28;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, tt); o.frequency.exponentialRampToValueAtTime(900, tt + 0.22);
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3;
      o.connect(bp); bp.connect(g); g.connect(this.amb); this._env(g, tt, 0.02, 0.22, 0.08); o.start(tt); o.stop(tt + 0.3);
    }
  }

  // ---------- SFX ----------
  _tone(type, f0, f1, dur, v, delay = 0, bus = null) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(g); g.connect(bus || this.sfx); this._env(g, t, 0.004, dur, v); o.start(t); o.stop(t + dur + 0.05);
  }
  _noise(dur, v, ftype, f, delay = 0, q = 1) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, src = c.createBufferSource(); src.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = ftype; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); src.connect(fl); fl.connect(g); g.connect(this.sfx);
    this._env(g, t, 0.004, dur, v); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  marimba(n, delay = 0, v = 0.3) { const f = NOTE(n); this._tone('sine', f, f, 0.32, v, delay); this._tone('sine', f * 4, f * 4, 0.08, v * 0.3, delay); }
  play(name, p = 1) {
    if (!this.ctx || !this.settings.sfx) return;
    const r = 0.94 + Math.random() * 0.12;
    switch (name) {
      case 'ui': this._tone('triangle', 520 * r, 380, 0.07, 0.25); this._noise(0.03, 0.15, 'bandpass', 1800); break;
      case 'jump': this._tone('sine', 300 * r, 620 * r, 0.16, 0.22); this._noise(0.08, 0.08, 'highpass', 3000); break;
      case 'land': this._noise(0.12, 0.25 * p, 'lowpass', 700); this._tone('sine', 120, 70, 0.1, 0.2 * p); break;
      case 'step-sand': this._noise(0.05, 0.06, 'bandpass', 2400 * r, 0, 0.8); break;
      case 'step-wood': this._tone('triangle', 210 * r, 160, 0.05, 0.1); break;
      case 'step-stone': this._noise(0.04, 0.07, 'bandpass', 1300 * r, 0, 2); break;
      case 'step-water': this._noise(0.12, 0.1, 'bandpass', 900 * r, 0, 0.7); break;
      case 'coin': this.marimba(84 + (p % 3) * 2, 0, 0.22); this.marimba(91 + (p % 3) * 2, 0.06, 0.18); break;
      case 'key': [79, 84, 88, 91].forEach((n, i) => this.marimba(n, i * 0.07, 0.24)); break;
      case 'chest': this._noise(0.35, 0.2, 'bandpass', 500, 0, 4); for (let i = 0; i < 8; i++) this.marimba(86 + (i % 4) * 3, 0.15 + i * 0.05, 0.12); break;
      case 'locked': this._tone('square', 180, 150, 0.08, 0.12); this._tone('square', 160, 120, 0.1, 0.12, 0.1); break;
      case 'plate': this._tone('sine', 90, 60, 0.2, 0.35); this.marimba(72, 0.05, 0.22); break;
      case 'tikidown': this.marimba(67, 0, 0.18); this.marimba(64, 0.1, 0.14); break;
      case 'solved': [72, 76, 79, 84, 88].forEach((n, i) => this.marimba(n, i * 0.09, 0.26)); break;
      case 'gate': for (let i = 0; i < 5; i++) this._tone('triangle', 380 + i * 30, 300, 0.05, 0.14, i * 0.07); break;
      case 'lift': this._tone('sine', 140, 220, 0.18, 0.2); break;
      case 'drop': this._tone('sine', 120, 50, 0.22, 0.4); this._noise(0.1, 0.2, 'lowpass', 500); break;
      case 'light': this._noise(0.35, 0.22, 'bandpass', 1100, 0, 0.8); this.marimba(67 + p * 3, 0.05, 0.2); break;
      case 'fizzle': this._noise(0.5, 0.2, 'highpass', 2500); this._tone('sine', 500, 160, 0.45, 0.15); break;
      case 'unlock': [0, 0.18, 0.36].forEach((d, i) => { this._tone('square', 900 - i * 120, 600, 0.05, 0.1, d); this.marimba(76 + i * 4, d + 0.04, 0.2); }); this._tone('sine', 70, 40, 1.2, 0.4, 0.5); break;
      case 'dig': for (let i = 0; i < 4; i++) this._noise(0.12, 0.18, 'bandpass', 900 + i * 120, i * 0.32, 1.2); break;
      case 'risen': this._tone('sine', 60, 120, 0.8, 0.35); [72, 79, 84, 91].forEach((n, i) => this.marimba(n, 0.3 + i * 0.1, 0.24)); break;
      case 'gangplank': this._tone('triangle', 180, 90, 0.4, 0.25); this._noise(0.4, 0.2, 'lowpass', 900); break;
      case 'hurt': this._tone('square', 420, 180, 0.18, 0.15); this._noise(0.12, 0.2, 'lowpass', 1200); break;
      case 'swept': this._noise(0.8, 0.35, 'lowpass', 1100); this._tone('sine', 600, 140, 0.7, 0.15); break;
      case 'spikes': this._tone('square', 1400, 900, 0.05, 0.06); break;
      case 'checkpoint': this._noise(0.4, 0.15, 'bandpass', 700); this.marimba(79, 0.1, 0.18); break;
      case 'quest': this.marimba(84, 0, 0.2); this.marimba(88, 0.08, 0.2); break;
      case 'win': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => this._steel(NOTE(n), this.ctx.currentTime + i * 0.13, 0.16)); break;
      case 'lose': [67, 64, 60, 55].forEach((n, i) => this._steel(NOTE(n), this.ctx.currentTime + i * 0.2, 0.12)); break;
      case 'pearl': this.marimba(91 + p * 2, 0, 0.26); this._noise(0.08, 0.1, 'highpass', 5000); break;
      default: break;
    }
  }
}
