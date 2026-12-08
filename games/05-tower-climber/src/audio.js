// Tower Climber sound: everything synthesised with WebAudio (nothing downloaded).
// Music: a plucked lute (Karplus-Strong) over a frame drum in D dorian; a recorder joins on high
// floors and the wind bed grows with height. SFX: cloth whoosh, thump, stone/wood steps, crown bell,
// horn call, falling whistle, brass fanfare, clanks and gusts.
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null; this.ready = false;
    this.music = null; this.intensity = 0; this.height = 0; this.windLevel = 0;
    this.lute = new Map();
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.settings.music ? 0.55 : 0; this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.settings.sfx ? 0.9 : 0; this.sfxBus.connect(this.master);
    // small hall reverb (synthetic impulse)
    const len = c.sampleRate * 1.6, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * 0.6; }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.22; this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this._wind();
    this.ready = true;
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.55 : 0, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 0.9 : 0, t, 0.05);
  }

  _lute(freq) {
    const key = Math.round(freq * 10);
    if (this.lute.has(key)) return this.lute.get(key);
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 1.6), buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const period = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(period);
    for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[p], b = ring[(p + 1) % period];
      const v = (a + b) * 0.5 * 0.996;
      ring[p] = v; d[i] = a; p = (p + 1) % period;
    }
    this.lute.set(key, buf);
    return buf;
  }

  _pluck(t, midi, vol = 0.3, bus = this.musicBus, pan = 0) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this._lute(NOTE(midi));
    const g = c.createGain(); g.gain.value = vol;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    src.connect(f); f.connect(g);
    if (p) { p.pan.value = pan; g.connect(p); p.connect(bus); p.connect(this.verb); } else { g.connect(bus); }
    src.start(t); src.stop(t + 1.6);
  }

  _drum(t, low = true, vol = 0.5) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(low ? 110 : 240, t); o.frequency.exponentialRampToValueAtTime(low ? 55 : 160, t + 0.18);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.35 : 0.12));
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.4);
    const n = c.createBufferSource(); n.buffer = this.noise; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = low ? 400 : 2200; nf.Q.value = 1.2;
    const ng = c.createGain(); ng.gain.setValueAtTime(vol * (low ? 0.25 : 0.35), t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    n.connect(nf); nf.connect(ng); ng.connect(this.musicBus); n.start(t, Math.random()); n.stop(t + 0.1);
  }

  _recorder(t, midi, dur, vol = 0.09) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = NOTE(midi); o2.frequency.value = NOTE(midi) * 2;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 3; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 3000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + dur - 0.08); g.gain.linearRampToValueAtTime(0, t + dur);
    const g2 = c.createGain(); g2.gain.value = 0.15;
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(this.musicBus); g.connect(this.verb);
    o.start(t); o2.start(t); lfo.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // music: 'menu' | 'climb' | 'none'
  playMusic(kind) {
    if (!this.ctx) return;
    if (this.music && this.music.kind === kind) return;
    this.stopMusic();
    if (kind === 'none') return;
    const c = this.ctx;
    const bpm = kind === 'menu' ? 84 : 104, beat = 60 / bpm / 2; // 6/8: eighth notes
    // D dorian progression: Dm - C - Dm - Am / F - C - G - Am
    const prog = kind === 'menu' ? [[50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 60]] : [[50, 57, 62, 65], [48, 55, 60, 64], [53, 57, 60, 65], [45, 52, 57, 64]];
    const tune = [74, 72, 69, 72, 74, 76, 77, 76, 74, 72, 69, 67, 69, 72, 74, 69];
    const st = { kind, step: 0, next: c.currentTime + 0.1, timer: null };
    const tick = () => {
      while (st.next < c.currentTime + 0.25) {
        const s = st.step, bar = Math.floor(s / 6) % 4, pos = s % 6, ch = prog[bar];
        const t = st.next;
        if (pos === 0) this._pluck(t, ch[0] - 12, 0.32, this.musicBus, -0.2);
        const arp = [1, 2, 3, 2, 1, 2][pos];
        this._pluck(t, ch[arp], 0.16 + (pos === 0 ? 0.06 : 0), this.musicBus, 0.25);
        if (kind === 'climb') {
          if (pos === 0 || pos === 3) this._drum(t, pos === 0, 0.35 + this.intensity * 0.25);
          else if (this.intensity > 0.3 && pos === 5) this._drum(t, false, 0.18);
          if (this.intensity > 0.55 && pos === 0 && bar % 2 === 0) this._recorder(t, tune[(Math.floor(s / 12)) % tune.length], beat * 5.5);
        } else if (pos === 0 && bar === 0) this._drum(t, true, 0.18);
        st.step++; st.next += beat;
      }
    };
    st.timer = setInterval(tick, 60); tick();
    this.music = st;
  }
  stopMusic() { if (this.music) { clearInterval(this.music.timer); this.music = null; } }
  setIntensity(v) { this.intensity = Math.max(0, Math.min(1, v)); }

  _wind() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start();
    this.windGain = g; this.windFilter = f;
  }
  // height 0..1 up the tower; gust 0..1
  setWind(height, gust = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.025 + height * 0.06 + gust * 0.18, t, 0.25);
    this.windFilter.frequency.setTargetAtTime(380 + height * 300 + gust * 500, t, 0.3);
  }

  _env(node, t, a, peak, d) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _noiseHit(t, freq, q, vol, dur, type = 'bandpass', sweepTo = null) {
    const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); f.Q.value = q;
    const g = c.createGain(); this._env(g, t, 0.01, vol, dur);
    n.connect(f); f.connect(g); g.connect(this.sfxBus); n.start(t, Math.random() * 1.5); n.stop(t + dur + 0.05);
  }
  _tone(t, type, f0, f1, vol, dur, verb = false) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this._env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(this.sfxBus); if (verb) g.connect(this.verb);
    o.start(t); o.stop(t + dur + 0.05);
  }

  play(name, opt = {}) {
    if (!this.ready || !this.settings.sfx) return;
    const c = this.ctx, t = c.currentTime, v = 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'jump': this._noiseHit(t, 700 * v, 0.9, 0.22, 0.18, 'bandpass', 2200); this._tone(t, 'sine', 260 * v, 420 * v, 0.05, 0.12); break;
      case 'land': this._tone(t, 'sine', 120 * v, 50, 0.35 * (opt.k ?? 1), 0.16); this._noiseHit(t, 300, 0.8, 0.18 * (opt.k ?? 1), 0.1, 'lowpass'); break;
      case 'stepStone': this._noiseHit(t, 1800 * v, 1.5, 0.06, 0.05, 'bandpass'); break;
      case 'stepWood': this._tone(t, 'triangle', 190 * v, 140, 0.1, 0.06); this._noiseHit(t, 900 * v, 2, 0.04, 0.04); break;
      case 'coin': this._tone(t, 'sine', 1568 * v, null, 0.12, 0.35, true); this._tone(t, 'sine', 1568 * 2.76 * v, null, 0.04, 0.2); this._tone(t + 0.06, 'sine', 2093 * v, null, 0.08, 0.3, true); break;
      case 'checkpoint': this._horn(t, [62, 69, 74]); break;
      case 'fall': this._tone(t, 'sine', 1200, 200, 0.12, 0.9, true); this._noiseHit(t, 800, 0.5, 0.08, 0.9, 'bandpass', 300); break;
      case 'bump': this._tone(t, 'triangle', 160 * v, 90, 0.28, 0.12); this._noiseHit(t, 600, 2, 0.12, 0.07); break;
      case 'crumble': this._noiseHit(t, 500, 0.7, 0.2, 0.5, 'lowpass', 150); this._noiseHit(t + 0.1, 1500, 3, 0.05, 0.2); break;
      case 'creak': this._tone(t, 'sawtooth', 90 * v, 70, 0.04, 0.3); break;
      case 'clank': this._tone(t, 'square', 320 * v, 300, 0.05, 0.08); this._tone(t, 'sine', 1200 * v, null, 0.05, 0.25, true); break;
      case 'ladder': this._tone(t, 'triangle', 230 * v, 160, 0.08, 0.05); break;
      case 'gust': this._noiseHit(t, 400, 0.6, 0.12, 1.2, 'bandpass', 1400); break;
      case 'tap': this._pluck(t, 74 + (opt.p || 0), 0.22, this.sfxBus); break;
      case 'unfurl': this._noiseHit(t, 1200, 0.8, 0.1, 0.25, 'bandpass', 500); this._pluck(t + 0.05, 69, 0.18, this.sfxBus); break;
      case 'seal': this._tone(t, 'sine', 140, 60, 0.4, 0.2); this._noiseHit(t, 400, 1, 0.12, 0.08, 'lowpass'); break;
      case 'buy': [74, 78, 81, 86].forEach((m, i) => this._pluck(t + i * 0.07, m, 0.22, this.sfxBus)); break;
      case 'victory': this._fanfare(t); break;
      case 'fail': [69, 67, 65, 62].forEach((m, i) => this._pluck(t + i * 0.22, m, 0.3, this.sfxBus)); break;
      default: break;
    }
  }

  _horn(t, notes) {
    const c = this.ctx;
    notes.forEach((m, i) => {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = NOTE(m - 12);
      f.type = 'lowpass'; f.frequency.setValueAtTime(400, t + i * 0.16); f.frequency.linearRampToValueAtTime(1600, t + i * 0.16 + 0.08);
      const d = i === notes.length - 1 ? 0.6 : 0.15;
      g.gain.setValueAtTime(0.0001, t + i * 0.16); g.gain.exponentialRampToValueAtTime(0.13, t + i * 0.16 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + d);
      o.connect(f); f.connect(g); g.connect(this.sfxBus); g.connect(this.verb);
      o.start(t + i * 0.16); o.stop(t + i * 0.16 + d + 0.05);
    });
  }
  _fanfare(t) {
    this._horn(t, [62, 66, 69, 74]);
    this._horn(t + 0.75, [69, 74]);
    [86, 90, 93, 98].forEach((m, i) => this._tone(t + 0.8 + i * 0.09, 'sine', NOTE(m), null, 0.06, 0.9, true));
    this._drum(t, true, 0.4); this._drum(t + 0.75, true, 0.4);
  }
}
