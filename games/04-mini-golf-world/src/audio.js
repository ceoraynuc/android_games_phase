// Web Audio, all synthesised: a harp + flute + soft pad score (day: D major, night: E minor with a
// celesta), birdsong and a brook by day, crickets and wind chimes by night, and wooden putting SFX.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const vary = (f, a = 0.03) => f * (1 + (Math.random() * 2 - 1) * a);

const SCORES = {
  day: { bpm: 84, prog: [[62, [0, 4, 7, 11]], [59, [0, 3, 7, 10]], [55, [0, 4, 7, 11]], [57, [0, 5, 7, 9]]], mel: [74, 76, 78, 81, 79, 78, 76, 74, 71, 74, 76, 78, 76, 74, 73, 74] },
  night: { bpm: 70, prog: [[64, [0, 3, 7, 10]], [60, [0, 4, 7, 11]], [55, [0, 4, 7, 9]], [59, [0, 3, 7, 10]]], mel: [76, 79, 83, 81, 79, 78, 76, 71, 72, 76, 79, 78, 76, 74, 71, 76] },
};

export class AudioManager {
  constructor(settings) { this.settings = settings; this.ctx = null; this.level = -1; this.step = 0; this.mood = 'day'; this.rollG = null; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.9;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.connect(this.master);
      this.ambBus = c.createGain(); this.ambBus.connect(this.master);
      // a soft hall for the harp and flute
      const d1 = c.createDelay(); d1.delayTime.value = 0.23; const d2 = c.createDelay(); d2.delayTime.value = 0.37;
      const fb = c.createGain(); fb.gain.value = 0.35; const wet = c.createGain(); wet.gain.value = 0.32; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      this.musicBus.connect(d1); d1.connect(lp); lp.connect(d2); d2.connect(fb); fb.connect(d1); lp.connect(wet); d2.connect(wet); wet.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const ch = this.noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      // brook / night wind bed
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      this.bedF = c.createBiquadFilter(); this.bedF.type = 'bandpass'; this.bedF.frequency.value = 1400; this.bedF.Q.value = 0.6;
      this.bed = c.createGain(); this.bed.gain.value = 0;
      src.connect(this.bedF); this.bedF.connect(this.bed); this.bed.connect(this.ambBus); src.start();
      // rolling hush (volume follows ball speed)
      const rs = c.createBufferSource(); rs.buffer = this.noise; rs.loop = true;
      const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 500; this.rollF = rf;
      this.rollG = c.createGain(); this.rollG.gain.value = 0;
      rs.connect(rf); rf.connect(this.rollG); this.rollG.connect(this.sfxBus); rs.start();
      this.applySettings();
      this._tick();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.05);
    this.ambBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.1);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.36 : 0, t, 0.1);
  }

  setMood(mood) { this.mood = mood; if (this.ctx) { this.bedF.frequency.setTargetAtTime(mood === 'day' ? 1500 : 500, this.ctx.currentTime, 0.5); } }
  setMusic(level) { this.level = level; if (this.ctx) this.bed.gain.setTargetAtTime(level >= 0 ? (this.mood === 'day' ? 0.018 : 0.03) : 0, this.ctx.currentTime, 0.6); }

  _tick() {
    const c = this.ctx, S = SCORES[this.mood];
    const eighth = 60 / (S.bpm + (this.level >= 2 ? 10 : 0)) / 2;
    if (this.nextT === undefined || this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.2) { this._schedule(this.step, this.nextT); this.nextT += eighth; this.step++; }
    this._ambient();
    this._timer = setTimeout(() => this._tick(), 60);
  }

  _schedule(step, t) {
    if (this.level < 0 || !this.settings.music) return;
    const S = SCORES[this.mood], s8 = step % 8, bar = Math.floor(step / 8) % 4, [root, ch] = S.prog[bar];
    // harp (day) / celesta (night) arpeggio: up and back down
    const pat = [0, 1, 2, 3, 2, 1, 2, 3];
    const n = root + ch[pat[s8] % ch.length] + (s8 >= 3 && s8 <= 5 ? 12 : 0);
    if (this.mood === 'day') this._pluck(NOTE(n), t, 0.11); else this._bell(NOTE(n + 12), t, 0.06);
    if (s8 === 0) { this._pad(root - 12, ch, t, (60 / S.bpm) * 4); this._pluck(NOTE(root - 12), t, 0.12, 1.6); }
    // flute phrase every other bar
    if (this.level >= 1 && Math.floor(step / 8) % 2 === 0 && s8 % 2 === 0) {
      const mi = (Math.floor(step / 16) * 4 + s8 / 2) % S.mel.length;
      this._flute(NOTE(S.mel[mi]), t, (60 / S.bpm) * 0.95);
    }
    if (this.level >= 2 && s8 % 4 === 0) this._drum(t);
  }

  _ambient() {
    const c = this.ctx; if (this.level < 0 || !this.settings.sfx) return;
    const now = c.currentTime;
    if (!this._nextAmb || now > this._nextAmb) {
      this._nextAmb = now + 1.5 + Math.random() * 4;
      if (this.mood === 'day') this._bird(now + Math.random() * 0.4);
      else { this._cricket(now); if (Math.random() < 0.4) this._chime(now + 0.3); }
    }
  }

  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _osc(type, f, t, dur, peak, a = 0.005, bus = this.musicBus) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    this._env(g, t, a, peak, dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + a + dur + 0.05); return o;
  }
  _pluck(f, t, v = 0.1, dur = 1.1) { this._osc('triangle', f, t, dur, v); this._osc('sine', f * 2, t, dur * 0.5, v * 0.35); }
  _bell(f, t, v) { this._osc('sine', f, t, 1.6, v); this._osc('sine', f * 2.76, t, 0.5, v * 0.3); this._osc('sine', f * 5.4, t, 0.2, v * 0.12); }
  _pad(root, ch, t, dur) {
    const c = this.ctx;
    for (const iv of ch.slice(0, 3)) {
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = NOTE(root + 12 + iv); o.detune.value = (Math.random() - 0.5) * 12;
      f.type = 'lowpass'; f.frequency.value = this.mood === 'day' ? 900 : 650;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.018, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + dur + 0.1);
    }
  }
  _flute(f, t, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.08); g.gain.setValueAtTime(0.055, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.3);
    o.connect(g); g.connect(this.musicBus); o.start(t); lfo.start(t); o.stop(t + dur * 1.4); lfo.stop(t + dur * 1.4);
    const n = c.createBufferSource(); n.buffer = this.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2; const ng = c.createGain();
    this._env(ng, t, 0.04, 0.012, dur); n.connect(bp); bp.connect(ng); ng.connect(this.musicBus); n.start(t, Math.random()); n.stop(t + dur + 0.1);
  }
  _drum(t) { const o = this._osc('sine', 110, t, 0.3, 0.08); o.frequency.exponentialRampToValueAtTime(60, t + 0.25); }
  _bird(t) {
    const c = this.ctx, base = 2200 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), tt = t + i * 0.11;
      o.type = 'sine'; o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.5), tt + 0.05); o.frequency.exponentialRampToValueAtTime(base * 0.9, tt + 0.09);
      this._env(g, tt, 0.01, 0.025, 0.08); o.connect(g); g.connect(this.ambBus); o.start(tt); o.stop(tt + 0.12);
    }
  }
  _cricket(t) {
    const c = this.ctx;
    for (let i = 0; i < 6; i++) { const tt = t + i * 0.045; const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 4400 + Math.random() * 200; this._env(g, tt, 0.004, 0.006, 0.03); o.connect(g); g.connect(this.ambBus); o.start(tt); o.stop(tt + 0.05); }
  }
  _chime(t) { const f = NOTE(84 + [0, 3, 7, 10, 12][Math.floor(Math.random() * 5)]); this._osc('sine', f, t, 2.2, 0.02, 0.005, this.ambBus); this._osc('sine', f * 2.9, t, 0.7, 0.006, 0.005, this.ambBus); }

  _noiseHit(t, freq, q, peak, dur, type = 'bandpass') {
    const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain();
    this._env(g, t, 0.002, peak, dur); n.connect(f); f.connect(g); g.connect(this.sfxBus); n.start(t, Math.random()); n.stop(t + dur + 0.05); return f;
  }

  sfx(name, k = 1) {
    if (!this.ctx || !this.settings.sfx) return;
    const c = this.ctx, t = c.currentTime;
    const o = (type, f, dur, peak, a = 0.002) => this._osc(type, f, t, dur, peak, a, this.sfxBus);
    switch (name) {
      case 'putt': o('sine', vary(820), 0.07, 0.35 * Math.min(1, 0.4 + k)); o('triangle', vary(1650), 0.03, 0.12); this._noiseHit(t, 3000, 1.2, 0.18 * (0.5 + k), 0.03); break;
      case 'wall': o('sine', vary(this.mood === 'day' ? 380 : 620), 0.06, Math.min(0.25, 0.06 + k * 0.05)); this._noiseHit(t, 1800, 1, Math.min(0.12, k * 0.04), 0.03); break;
      case 'post': o('sine', vary(300), 0.08, Math.min(0.25, 0.06 + k * 0.05)); break;
      case 'bumper': { const x = o('sine', vary(260), 0.25, 0.25); x.frequency.exponentialRampToValueAtTime(520, t + 0.18); o('triangle', 780, 0.12, 0.05); break; }
      case 'land': o('sine', vary(140), 0.12, Math.min(0.3, k * 0.08)); this._noiseHit(t, 600, 0.8, Math.min(0.12, k * 0.04), 0.06); break;
      case 'water': {
        const f = this._noiseHit(t, 1200, 0.7, 0.3, 0.45, 'lowpass'); f.frequency.exponentialRampToValueAtTime(250, t + 0.4);
        for (let i = 0; i < 5; i++) { const tt = t + 0.15 + i * 0.07 + Math.random() * 0.05; const b = c.createOscillator(), g = c.createGain(); b.type = 'sine'; b.frequency.setValueAtTime(vary(500, 0.3), tt); b.frequency.exponentialRampToValueAtTime(1100, tt + 0.05); this._env(g, tt, 0.003, 0.06, 0.06); b.connect(g); g.connect(this.sfxBus); b.start(tt); b.stop(tt + 0.1); }
        break;
      }
      case 'lip': for (let i = 0; i < 3; i++) this._osc('sine', vary(1300), t + i * 0.05, 0.05, 0.08, 0.002, this.sfxBus); break;
      case 'cup': {
        for (let i = 0; i < 4; i++) this._osc('sine', vary(950 - i * 90), t + i * 0.06, 0.06, 0.16 - i * 0.03, 0.002, this.sfxBus);
        const root = this.mood === 'day' ? 74 : 76;
        [0, 4, 7, 11, 12, 16, 19].forEach((iv, i) => this._osc('triangle', NOTE(root + iv), t + 0.3 + i * 0.06, 1.2, 0.07, 0.004, this.sfxBus));
        break;
      }
      case 'boost': { for (let i = 0; i < 6; i++) this._osc('sine', NOTE(84 + i * 2), t + i * 0.04, 0.4, 0.04, 0.004, this.sfxBus); break; }
      case 'page': { const f = this._noiseHit(t, 2600, 0.6, 0.07, 0.22, 'bandpass'); f.frequency.exponentialRampToValueAtTime(900, t + 0.2); break; }
      case 'tap': this._osc('triangle', NOTE(81), t, 0.25, 0.05, 0.002, this.sfxBus); break;
      case 'rating': { const root = this.mood === 'day' ? 74 : 76; this._osc('sine', NOTE(root + [0, 7, 12][Math.min(2, k - 1)] + 12), t, 1.4, 0.08, 0.004, this.sfxBus); this._osc('sine', NOTE(root + 19 + (k - 1) * 2), t, 0.6, 0.03, 0.004, this.sfxBus); break; }
      case 'fail': [71, 69, 66, 62].forEach((m, i) => this._osc('sine', NOTE(m), t + i * 0.22, 0.5, 0.06, 0.04, this.sfxBus)); break;
      case 'win': { const root = this.mood === 'day' ? 62 : 64; [0, 4, 7, 12, 16, 19, 24].forEach((iv, i) => { this._osc('triangle', NOTE(root + iv), t + i * 0.09, 1.6, 0.07, 0.004, this.sfxBus); }); break; }
      case 'aim': this._osc('sine', NOTE(86 + Math.round(k * 10)), t, 0.06, 0.012, 0.002, this.sfxBus); break;
      default: break;
    }
  }

  roll(speed) {
    if (!this.rollG) return;
    const v = this.settings.sfx ? Math.min(0.12, speed * 0.02) : 0;
    this.rollG.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    this.rollF.frequency.setTargetAtTime(300 + speed * 120, this.ctx.currentTime, 0.05);
  }
}
