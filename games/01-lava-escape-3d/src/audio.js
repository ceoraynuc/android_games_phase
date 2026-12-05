// All sound effects and music are synthesized with the Web Audio API — no audio files.
export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.musicTimer = null;
    this.musicMode = null;
    this.step = 0;
    this.nextNoteTime = 0;
    this.noiseBuf = null;
    this.suspendedByApp = false;
  }

  // Must be called from a user gesture (browsers block audio until then).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.settings.sfx ? 0.9 : 0;
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.settings.music ? 0.32 : 0;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended' && !this.suspendedByApp) this.ctx.resume().catch(() => {});
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 0.9 : 0, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.32 : 0, t, 0.05);
  }

  appPause() { this.suspendedByApp = true; if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  appResume() { this.suspendedByApp = false; if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }

  get ok() { return !!this.ctx && this.ctx.state === 'running'; }

  // ---------- primitives ----------
  tone({ type = 'square', f0 = 440, f1 = null, dur = 0.15, vol = 0.3, attack = 0.005, when = 0, bus = null }) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.3, type = 'lowpass', f0 = 800, f1 = null, q = 1, when = 0, bus = null }) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // ---------- sound effects ----------
  click() { this.tone({ type: 'triangle', f0: 660, f1: 880, dur: 0.07, vol: 0.2 }); }
  jump() { this.tone({ type: 'square', f0: 260, f1: 620, dur: 0.16, vol: 0.13 }); }
  land() { this.noise({ dur: 0.08, vol: 0.12, f0: 500, f1: 150 }); }
  coin() {
    this.tone({ type: 'square', f0: 988, dur: 0.08, vol: 0.12 });
    this.tone({ type: 'square', f0: 1319, dur: 0.22, vol: 0.12, when: 0.07 });
  }
  gem() {
    [1047, 1319, 1568, 2093].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.18, vol: 0.16, when: i * 0.06 }));
  }
  bubble(intensity = 0.5) {
    const f = 90 + Math.random() * 120;
    this.tone({ type: 'sine', f0: f, f1: f * 2.6, dur: 0.12 + Math.random() * 0.1, vol: 0.12 * intensity });
    this.noise({ dur: 0.18, vol: 0.05 * intensity, type: 'bandpass', f0: 300, f1: 120, q: 4 });
  }
  fall() { this.tone({ type: 'sawtooth', f0: 700, f1: 90, dur: 0.9, vol: 0.12 }); }
  sizzle() {
    this.noise({ dur: 0.8, vol: 0.3, type: 'highpass', f0: 2500, f1: 900 });
    this.tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 0.6, vol: 0.12 });
  }
  checkpoint() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone({ type: 'sine', f0: f, dur: 0.35, vol: 0.18, when: i * 0.08 }));
  }
  crack() { this.noise({ dur: 0.25, vol: 0.18, type: 'bandpass', f0: 1200, f1: 300, q: 2 }); }
  hit() { this.tone({ type: 'square', f0: 180, f1: 80, dur: 0.18, vol: 0.18 }); this.noise({ dur: 0.12, vol: 0.15, f0: 1500, f1: 300 }); }
  beep(high = false) { this.tone({ type: 'square', f0: high ? 1046 : 523, dur: high ? 0.45 : 0.16, vol: 0.16 }); }
  victory() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    const durs = [0.12, 0.12, 0.12, 0.25, 0.12, 0.12, 0.6];
    let w = 0;
    notes.forEach((f, i) => {
      this.tone({ type: 'square', f0: f, dur: durs[i] + 0.05, vol: 0.13, when: w });
      this.tone({ type: 'triangle', f0: f / 2, dur: durs[i] + 0.05, vol: 0.12, when: w });
      w += durs[i];
    });
  }
  failure() {
    [392, 370, 349, 262].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.16, when: i * 0.22 }));
  }

  // ---------- music (tiny lookahead sequencer) ----------
  startMusic(mode = 'game') {
    if (!this.ctx) return;
    if (this.musicMode === mode && this.musicTimer) return;
    this.stopMusic();
    this.musicMode = mode;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.schedule(), 60);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicMode = null;
  }

  schedule() {
    if (!this.ok) { this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.1 : 0; return; }
    const menu = this.musicMode === 'menu';
    const bpm = menu ? 96 : 132;
    const stepDur = 60 / bpm / 2; // eighth notes
    // A minor pentatonic flavoured riff, original.
    const bassLine = menu ? [45, 45, 52, 52, 48, 48, 43, 43] : [45, 45, 57, 45, 48, 48, 60, 50, 43, 43, 55, 43, 40, 40, 52, 47];
    const lead = menu
      ? [69, null, 72, null, 76, 74, 72, null, 67, null, 69, null, 72, null, null, null]
      : [69, 72, 74, 76, null, 76, 74, 72, 67, 69, 72, null, 64, 67, 69, null, 69, 72, 74, 79, 76, null, 74, 72, 74, 72, 69, 67, 69, null, null, null];
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
    while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
      const t = this.nextNoteTime - this.ctx.currentTime;
      const s = this.step;
      const b = bassLine[s % bassLine.length];
      this.tone({ type: 'triangle', f0: midi(b), dur: stepDur * 0.9, vol: 0.35, when: t, bus: this.musicBus });
      const l = lead[s % lead.length];
      if (l) this.tone({ type: menu ? 'sine' : 'square', f0: midi(l), dur: stepDur * 1.6, vol: menu ? 0.22 : 0.09, when: t, bus: this.musicBus });
      if (!menu) {
        if (s % 4 === 0) this.tone({ type: 'sine', f0: 140, f1: 45, dur: 0.18, vol: 0.5, when: t, bus: this.musicBus });
        if (s % 4 === 2) this.noise({ dur: 0.1, vol: 0.16, type: 'highpass', f0: 1800, when: t, bus: this.musicBus });
        this.noise({ dur: 0.03, vol: 0.05, type: 'highpass', f0: 7000, when: t, bus: this.musicBus });
      }
      this.nextNoteTime += stepDur;
      this.step++;
    }
  }
}
