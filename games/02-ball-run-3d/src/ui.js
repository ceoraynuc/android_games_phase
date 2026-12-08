// DOM UI, v2 "Night Trials": race-broadcast overlay. Splash, main menu (vertical skewed list),
// track list with mini-maps, garage, setup, briefing, intro lower-third, tutorial, timing-tower HUD,
// five-light start gantry, split banners, pause board, timing-board results and the DNF screen.
import { LEVEL_DEFS, LEVEL_COUNT, MOODS, buildLevel } from './levels.js';
import { SKINS } from './skins.js';
import { drawSkin } from './ball.js';

export function fmtTime(t, cs = true) {
  if (t === undefined || t === null || !isFinite(t)) return '--:--';
  t = Math.max(0, t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}${cs ? '.' + String(c).padStart(2, '0') : ''}`;
}
export function fmtDelta(d) {
  if (!isFinite(d)) return '--';
  const a = Math.abs(d);
  return (d < 0 ? '−' : '+') + (a >= 60 ? fmtTime(a) : a.toFixed(2));
}
const code = (n) => 'T' + String(n).padStart(2, '0');

// line icons (24 grid, stroked with currentColor)
const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" ${extra}>${d}</svg>`;
const I = {
  back: S('<path d="M15 5l-7 7 7 7"/>'),
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v6H9v-6H4z"/><rect x="5" y="20" width="14" height="2"/></svg>',
  lock: S('<rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  sound: S('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  mute: S('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5m0-5l-5 5"/>'),
  shard: '<svg viewBox="0 0 24 24"><path d="M12 2l6 8-6 12-6-12z" fill="#29E1FF"/><path d="M12 2l6 8H6z" fill="#BDF6FF"/></svg>',
};
export const ICONS = I;

// three rising skewed bars = the 3-tier rating (finish / under par / perfect run)
const rating = (n, cls = '') => `<span class="rate ${cls}" aria-label="rating ${n} of 3">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const RATE_NAMES = ['Finished', 'Under par', 'Perfect run'];

// level data cache (for mini-maps)
const LVL = new Map();
const lvl = (n) => { if (!LVL.has(n)) LVL.set(n, buildLevel(n)); return LVL.get(n); };

// mini-map of a level path: x right, +z up. Air segments dashed; splits cyan, finish chequer.
export function miniMap(L, { w = 240, h = 150, mark = null, pad = 12 } = {}) {
  const P = L.path;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of P) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
  const sc = Math.min((w - pad * 2) / Math.max(1, x1 - x0), (h - pad * 2) / Math.max(1, z1 - z0));
  const ox = (w - (x1 - x0) * sc) / 2, oy = (h - (z1 - z0) * sc) / 2;
  const X = (q) => (ox + (q.x - x0) * sc).toFixed(1), Y = (q) => (h - oy - (q.z - z0) * sc).toFixed(1);
  const segs = []; let cur = null;
  P.forEach((q, i) => {
    if (i % 2 && i !== P.length - 1) return;
    if (!cur || cur.air !== q.air) { if (cur) cur.pts.push(`${X(q)},${Y(q)}`); cur = { air: q.air, pts: [] }; segs.push(cur); }
    cur.pts.push(`${X(q)},${Y(q)}`);
  });
  const lines = segs.map((s) => `<polyline class="${s.air ? 'mm-air' : 'mm-road'}" points="${s.pts.join(' ')}"/>`).join('');
  const glow = segs.filter((s) => !s.air).map((s) => `<polyline class="mm-glow" points="${s.pts.join(' ')}"/>`).join('');
  const cps = L.checkpoints.map((c) => `<rect class="mm-cp" x="${(+X(c) - 3).toFixed(1)}" y="${(+Y(c) - 3).toFixed(1)}" width="6" height="6" transform="rotate(45 ${X(c)} ${Y(c)})"/>`).join('');
  const s0 = P[0], F = L.finish;
  let mk = '';
  if (mark !== null) { const q = P[Math.max(0, Math.min(P.length - 1, mark))]; mk = `<g class="mm-x" transform="translate(${X(q)} ${Y(q)})"><circle r="7"/><path d="M-4-4L4 4M4-4L-4 4"/></g>`; }
  return `<svg class="minimap" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${glow}${lines}${cps}
    <rect class="mm-start" x="${(+X(s0) - 4).toFixed(1)}" y="${(+Y(s0) - 4).toFixed(1)}" width="8" height="8"/>
    <g transform="translate(${X(F)} ${Y(F)})"><rect class="mm-fin" x="-6" y="-6" width="12" height="12"/><rect class="mm-fin2" x="-6" y="-6" width="6" height="6"/><rect class="mm-fin2" x="0" y="0" width="6" height="6"/></g>${mk}</svg>`;
}

export class UI {
  constructor(root, audio) {
    this.root = root;
    this.audio = audio;
    this.layer = document.createElement('div'); this.layer.className = 'layer'; root.appendChild(this.layer);
    this.fxLayer = document.createElement('div'); this.fxLayer.className = 'fx-layer'; root.appendChild(this.fxLayer);
    this.hudEl = null;
    this.timers = [];
  }

  _el(html, cls = 'screen') {
    const d = document.createElement('div');
    d.className = cls; d.innerHTML = html;
    this.layer.appendChild(d);
    return d;
  }

  _bind(el, map) {
    for (const [sel, fn] of Object.entries(map)) {
      el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); fn(e, b); }));
    }
  }

  _later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }

  clear() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.layer.innerHTML = '';
    this.hudEl = null; this.introEl = null; this.h = null;
    this.fxLayer.innerHTML = '';
  }

  _logo(cls = '') {
    return `<div class="logo ${cls}"><b>BALL RUN</b><span class="logo-3d">3D</span><em>Night Trials</em></div>`;
  }

  _back(label = 'Menu') { return `<button class="back" data-testid="back" aria-label="Back">${I.back}<span>${label}</span></button>`; }

  // ---------- splash ----------
  loading() {
    this.splash = document.createElement('div');
    this.splash.className = 'splash';
    this.splash.innerHTML = `${this._logo()}<div class="loadbar"><i></i></div><p class="splash-note">Powering the test tracks</p>`;
    this.root.appendChild(this.splash);
  }
  progress(p) { if (this.splash) this.splash.querySelector('.loadbar i').style.width = Math.round(p * 100) + '%'; }
  hideSplash() { if (!this.splash) return; const s = this.splash; this.splash = null; s.classList.add('out'); setTimeout(() => s.remove(), 450); }

  // ---------- main menu ----------
  mainMenu(save, cb) {
    this.clear();
    const n = cb.nextLevel;
    const D = LEVEL_DEFS[n - 1];
    const on = save.settings.music || save.settings.sfx;
    const cleared = Object.keys(save.data.best).length;
    const skin = SKINS.find((s) => s.id === save.data.skin) || SKINS[0];
    const gfx = { low: 'Low', medium: 'Medium', high: 'High' }[save.settings.graphics] || 'Medium';
    const row = (id, k, v, cls = '') => `<button class="mrow ${cls}" data-testid="${id}"><span class="k">${k}</span><span class="v">${v}</span></button>`;
    const el = this._el(`
      <div class="menu">
        ${this._logo('wipe')}
        <nav class="mlist wipe d1">
          ${row('play', 'Race', `<b>${code(n)}</b> ${D.name}`, 'primary')}
          ${row('levels', 'Tracks', `${cleared} of ${LEVEL_COUNT} cleared`)}
          ${row('shop', 'Garage', skin.name)}
          ${row('settings', 'Setup', `Graphics ${gfx}`)}
          ${row('howto', 'Briefing', 'Controls and rating')}
        </nav>
        <aside class="session wipe-r">
          <div class="ses-row">${rating(3, 'sm on-all')}<b>${save.totalStars()}</b><small>/${LEVEL_COUNT * 3}</small></div>
          <div class="ses-row">${I.shard}<b>${save.data.gems}</b><small>shards</small></div>
          <button class="sound-tog ${on ? '' : 'off'}" data-testid="sound" aria-label="Sound">${on ? I.sound : I.mute}</button>
        </aside>
      </div>`, 'screen menu-screen');
    this._bind(el, {
      '[data-testid=play]': () => cb.play(), '[data-testid=levels]': () => cb.levels(), '[data-testid=shop]': () => cb.shop(),
      '[data-testid=settings]': () => cb.settings(), '[data-testid=howto]': () => cb.howto(),
      '[data-testid=sound]': (e, b) => { const v = cb.toggleSound(); b.innerHTML = v ? I.sound : I.mute; b.classList.toggle('off', !v); },
    });
  }

  // ---------- track list ----------
  levelSelect(save, cb, selN) {
    this.clear();
    let sel = selN || Math.min(save.data.unlocked, LEVEL_COUNT);
    for (let k = 1; k <= save.data.unlocked; k++) if (save.bestTime(k) === undefined) { sel = selN || k; break; }
    const rows = LEVEL_DEFS.map((D, i) => {
      const n = i + 1, open = save.isUnlocked(n), best = save.bestTime(n);
      return `<button class="trow ${open ? '' : 'locked'} ${n === sel ? 'sel' : ''}" data-testid="level-${n}" data-n="${n}" ${open ? '' : 'disabled'}>
        <span class="tcode">${code(n)}</span>
        <span class="tname">${D.name}</span>
        <span class="tbest">${open ? (best !== undefined ? fmtTime(best) : 'New') : I.lock}</span>
        ${open ? rating(save.stars(n)) : '<span class="rate"></span>'}
      </button>`;
    }).join('');
    const el = this._el(`
      <div class="topbar wipe">${this._back()}<h2 class="heading">Tracks</h2>
        <div class="tb-stat">${rating(3, 'sm on-all')}<b>${save.totalStars()}</b><small>/${LEVEL_COUNT * 3}</small></div></div>
      <div class="tracks">
        <div class="tlist wipe d1">${rows}</div>
        <div class="tpreview wipe-r"></div>
      </div>`, 'screen dim tracks-screen');
    const pv = el.querySelector('.tpreview');
    const show = (n) => {
      sel = n;
      const L = lvl(n), M = MOODS[L.mood], best = save.bestTime(n);
      el.querySelectorAll('.trow').forEach((r) => r.classList.toggle('sel', Number(r.dataset.n) === n));
      pv.innerHTML = `
        <div class="pv-head"><b>${code(n)}</b><span>${L.name}</span><small>${M.name}</small></div>
        <div class="pv-map">${miniMap(L, { w: 300, h: 150 })}</div>
        <div class="pv-stats">
          <div><small>Par</small><b>${fmtTime(L.par, false)}</b></div>
          <div><small>Limit</small><b>${fmtTime(L.limit, false)}</b></div>
          <div><small>Best</small><b>${best !== undefined ? fmtTime(best) : '--'}</b></div>
          <div><small>Splits</small><b>${L.checkpoints.length}</b></div>
        </div>
        <button class="cta" data-testid="race">Race ${code(n)}</button>`;
      pv.querySelector('[data-testid=race]').addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); cb.start(n); });
    };
    show(sel);
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.trow:not(.locked)').forEach((b) => b.addEventListener('click', () => { this.audio.click(); show(Number(b.dataset.n)); }));
    const sr = el.querySelector('.trow.sel');
    if (sr) { const list = el.querySelector('.tlist'); list.scrollTop = Math.max(0, sr.offsetTop - list.clientHeight / 2 + sr.offsetHeight / 2); }
  }

  // ---------- garage ----------
  _skinThumb(s, size = 84) {
    const c = document.createElement('canvas');
    c.width = c.height = size * 2;
    const g = c.getContext('2d');
    const tex = document.createElement('canvas'); tex.width = 256; tex.height = 128;
    drawSkin(tex.getContext('2d'), 256, 128, s);
    const R = size * 0.9;
    g.save(); g.beginPath(); g.arc(size, size, R, 0, 7); g.clip();
    for (let x = -R; x < R; x += 2) {
      const u = 0.25 + Math.asin(x / R) / Math.PI * 0.5;
      const hh = Math.sqrt(R * R - x * x);
      g.drawImage(tex, Math.max(0, Math.min(255, u * 256)), 0, 2, 128, size + x, size - hh, 2, hh * 2);
    }
    const sh = g.createRadialGradient(size - R * 0.35, size - R * 0.4, R * 0.05, size, size, R);
    sh.addColorStop(0, 'rgba(255,255,255,0.6)'); sh.addColorStop(0.25, 'rgba(255,255,255,0.06)'); sh.addColorStop(0.75, 'rgba(0,0,10,0.12)'); sh.addColorStop(1, 'rgba(0,0,10,0.6)');
    g.fillStyle = sh; g.fillRect(0, 0, size * 2, size * 2);
    g.restore();
    return c.toDataURL();
  }

  shop(save, cb, selId) {
    this.clear();
    const sel = SKINS.find((s) => s.id === (selId || save.data.skin)) || SKINS[0];
    cb.preview(sel.id);
    const stars = save.totalStars();
    const rows = SKINS.map((s) => {
      const own = save.owns(s.id), eq = save.data.skin === s.id;
      const locked = !own && stars < (s.stars || 0);
      const st = eq ? `<em class="eq">${I.check}Fitted</em>` : own ? '<em>Owned</em>' : locked ? `<em class="lk">${I.lock}${rating(3, 'xs on-all')}${s.stars}</em>` : `<em class="pr">${I.shard}${s.price}</em>`;
      return `<button class="grow ${s.id === sel.id ? 'sel' : ''} ${locked ? 'locked' : ''}" data-testid="skin-${s.id}" data-id="${s.id}">
        <img src="${this._skinThumb(s, 26)}" alt=""/><span class="gname">${s.name}</span>${st}</button>`;
    }).join('');
    const own = save.owns(sel.id), eq = save.data.skin === sel.id;
    const need = sel.stars || 0;
    let action;
    if (eq) action = `<button class="cta ghost" disabled>${I.check} Fitted</button>`;
    else if (own) action = '<button class="cta" data-testid="equip">Fit this ball</button>';
    else if (stars < need) action = `<button class="cta ghost" disabled>${I.lock} Needs rating ${need}</button>`;
    else action = `<button class="cta ${save.data.gems < sel.price ? 'poor' : ''}" data-testid="buy">Buy for ${sel.price} shards</button>`;
    const el = this._el(`
      <div class="topbar wipe">${this._back()}<h2 class="heading">Garage</h2>
        <div class="tb-stat">${I.shard}<b>${save.data.gems}</b><small>shards</small></div></div>
      <div class="spec wipe d1"><small>${eq ? 'Fitted ball' : own ? 'In your garage' : 'For sale'}</small><b class="sp-name">${sel.name}</b><span class="sp-desc">${sel.desc}</span>${action}<p class="sp-msg"></p></div>
      <div class="glist wipe-r">${rows}</div>`, 'screen garage-screen');
    this._bind(el, {
      '[data-testid=back]': () => cb.back(),
      '[data-testid=equip]': () => { cb.equip(sel.id); this.shop(save, cb, sel.id); },
      '[data-testid=buy]': () => {
        if (cb.buy(sel)) this.shop(save, cb, sel.id);
        else { const m = el.querySelector('.sp-msg'); m.textContent = `You need ${sel.price - save.data.gems} more shards.`; m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
      },
    });
    el.querySelectorAll('.grow').forEach((b) => b.addEventListener('click', () => { this.audio.click(); this.shop(save, cb, b.dataset.id); }));
  }

  // ---------- setup ----------
  settings(save, cb) {
    this.clear();
    const s = save.settings;
    const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-k="${k}" aria-label="${k}"><span>Off</span><span>On</span></button>`;
    const el = this._el(`
      <div class="topbar wipe">${this._back('Back')}<h2 class="heading">Setup</h2></div>
      <div class="board setup wipe d1">
        <div class="set-row wide"><span>Graphics</span>${seg('graphics', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>
        <div class="set-row"><span>Music</span>${tog('music')}</div>
        <div class="set-row"><span>Sound effects</span>${tog('sfx')}</div>
        <div class="set-row"><span>Vibration</span>${tog('haptics')}</div>
        <div class="set-row"><span>Tilt steering</span>${tog('tilt')}</div>
        <div class="set-row"><span>Camera speed</span>${seg('camSens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']])}</div>
        <div class="set-row"><span>Button size</span>${seg('ctlSize', [[0.85, 'S'], [1, 'M'], [1.2, 'L']])}</div>
        <div class="set-row"><span>Button opacity</span>${seg('ctlAlpha', [[0.6, '60%'], [0.85, '85%'], [1, '100%']])}</div>
        <div class="set-row"><span>Progress</span><button class="mini danger" data-testid="reset">Reset all</button></div>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      this.audio.click();
      sg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      const k = sg.dataset.k; let v = b.dataset.v;
      if (k !== 'graphics') v = Number(v);
      save.setSetting(k, v); cb.changed(k);
    })));
    el.querySelectorAll('.toggle').forEach((t) => t.addEventListener('click', () => {
      const on = !t.classList.contains('on');
      t.classList.toggle('on', on);
      save.setSetting(t.dataset.k, on); cb.changed(t.dataset.k);
      this.audio.click();
    }));
    const rb = el.querySelector('[data-testid=reset]');
    rb.addEventListener('click', () => {
      this.audio.click();
      if (rb.dataset.armed) { cb.reset(); rb.textContent = 'Progress reset'; rb.disabled = true; return; }
      rb.dataset.armed = '1'; rb.textContent = 'Tap again to reset';
    });
  }

  // ---------- briefing ----------
  howTo(back) {
    this.clear();
    const el = this._el(`
      <div class="topbar wipe">${this._back()}<h2 class="heading">Briefing</h2></div>
      <div class="board brief wipe d1">
        <section><h3>Controls</h3>
          <p><b>Roll</b>Drag anywhere on the left half</p>
          <p><b>Jump</b>Tap the jump plate, hold for more height</p>
          <p><b>Look</b>Swipe on the right half</p>
        </section>
        <section><h3>Track parts</h3>
          <p><i class="chip" style="--c:#29E1FF"></i>Cyan arrows boost you</p>
          <p><i class="chip" style="--c:#FFAA33"></i>Amber chevrons are ramps</p>
          <p><i class="chip" style="--c:#FF2E4C"></i>Red means launch pads and machines</p>
          <p><i class="chip crack"></i>Cracked panels drop away</p>
          <p><i class="chip" style="--c:#9EE8FF"></i>Glass coolant lanes are slippery</p>
        </section>
        <section><h3>Rating</h3>
          ${RATE_NAMES.map((t, i) => `<p>${rating(i + 1, 'sm')}<span><b>${t}</b>${['Reach the finish gantry', 'Beat the par time', 'Under par with 80% of the shards'][i]}</span></p>`).join('')}
        </section>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=back]': () => back() });
  }

  // ---------- intro lower-third ----------
  intro(level, onDone) {
    this.clear();
    const M = MOODS[level.mood];
    const el = this._el(`
      <div class="lower3"><b class="l3-code">${code(level.num)}</b><div class="l3-body"><span class="l3-name">${level.name}</span><small>${M.name} district, ${level.idea.toLowerCase()}</small></div>
        <div class="l3-par"><small>Par</small><b>${fmtTime(level.par, false)}</b></div></div>
      <button class="skip" data-testid="skip">Skip flyover</button>`, 'screen intro-screen');
    let done = false;
    const fin = () => { if (done) return; done = true; this.introEl = null; this.clear(); onDone(); };
    this._bind(el, { '[data-testid=skip]': fin });
    this.introEl = { fin };
    this.audio.whoosh();
  }
  skipIntro() { if (this.introEl) this.introEl.fin(); }

  // ---------- tutorial (first play) ----------
  tutorial(onDone) {
    this.clear();
    const el = this._el(`
      <div class="board tut wipe">
        <h3>Before your first run</h3>
        <ol>
          <li><b>Drag the left half</b>to roll the ball</li>
          <li><b>Tap jump</b>just before a gap, hold it to fly further</li>
          <li><b>Beat par</b>to rate higher. The delta shows if you are ahead (cyan) or behind (red)</li>
        </ol>
        <button class="cta" data-testid="tutorial-ok">Start the run</button>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=tutorial-ok]': () => { this.clear(); onDone(); } });
  }

  // ---------- HUD ----------
  hud(level) {
    this.clear();
    const ticks = level.checkpoints.map((c) => `<em style="left:${(c.idx / (level.path.length - 1)) * 100}%"></em>`).join('');
    const segs = Array.from({ length: 14 }, () => '<i></i>').join('');
    const el = this._el(`
      <div class="hud">
        <div class="tower">
          <div class="tw-head"><b>${code(level.num)}</b><span>${level.name}</span></div>
          <div class="tw-row big"><span>Time</span><b class="t-run">0:00.00</b></div>
          <div class="tw-row delta"><span>Par</span><b class="t-delta">${fmtTime(level.par, false)}</b></div>
          <div class="tw-row left"><span>Left</span><b class="t-left">${fmtTime(level.limit, false)}</b></div>
          <div class="tw-row shards"><span>Shards</span><b><i class="gc">0</i><small>/${level.gems.length}</small></b></div>
        </div>
        <div class="sector"><div class="sec-track"><i class="sec-fill"></i>${ticks}<b class="sec-me"></b><u class="sec-fin"></u></div></div>
        <button class="pausebtn" data-testid="pause" aria-label="Pause">${I.pause}</button>
        <div class="speedo"><div class="sp-num"><b class="kmh">0</b><small>km/h</small></div><div class="sp-segs">${segs}</div></div>
      </div>
      <div class="count-wrap"></div>
      <div class="banner-wrap"></div>
      <div class="hint-bar"></div>`, 'screen hud-screen');
    el.querySelector('[data-testid=pause]').addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); this.onPause && this.onPause(); });
    this.hudEl = el;
    this.h = {
      fill: el.querySelector('.sec-fill'), me: el.querySelector('.sec-me'), t: el.querySelector('.t-run'), left: el.querySelector('.t-left'),
      leftRow: el.querySelector('.tw-row.left'), delta: el.querySelector('.t-delta'), deltaRow: el.querySelector('.tw-row.delta'),
      gc: el.querySelector('.gc'), gems: el.querySelector('.tw-row.shards'), kmh: el.querySelector('.kmh'), segs: [...el.querySelectorAll('.sp-segs i')], speedo: el.querySelector('.speedo'),
      count: el.querySelector('.count-wrap'), banner: el.querySelector('.banner-wrap'), hint: el.querySelector('.hint-bar'),
    };
    this._lastGems = 0; this._lastSec = -1; this._f = 0; this._split = 0; this._delta = 0; this._lastSeg = -1;
  }

  updateHud(run, level, frac, speed, boosting) {
    if (!this.h) return;
    const h = this.h;
    const f = Math.max(0, Math.min(1, frac));
    h.fill.style.width = f * 100 + '%';
    h.me.style.left = f * 100 + '%';
    h.t.textContent = fmtTime(run.time);
    const left = Math.max(0, level.limit - run.time);
    const sec = Math.ceil(left);
    if (sec !== this._lastSec) {
      this._lastSec = sec;
      h.left.textContent = fmtTime(left, false);
      h.leftRow.classList.toggle('warn', left <= 10);
      if (left <= 10 && left > 0) { this._bump(h.leftRow); this.audio.tick(); }
    }
    // live delta vs an even par pace
    this._delta = run.time - level.par * f;
    if (++this._f % 6 === 0 && run.time > 0.5 && f > 0.02) {
      h.deltaRow.firstElementChild.textContent = 'Delta';
      h.delta.textContent = fmtDelta(this._delta);
      h.deltaRow.classList.toggle('ahead', this._delta <= 0);
      h.deltaRow.classList.toggle('behind', this._delta > 0);
    }
    if (run.gems !== this._lastGems) { this._lastGems = run.gems; h.gc.textContent = run.gems; this._bump(h.gems); }
    const kmh = Math.round(speed * 3.6);
    if (this._f % 3 === 0) h.kmh.textContent = kmh;
    const lit = Math.min(14, Math.round((speed / 24) * 14));
    if (lit !== this._lastSeg) { this._lastSeg = lit; h.segs.forEach((s, i) => s.classList.toggle('on', i < lit)); }
    h.speedo.classList.toggle('boost', boosting);
  }

  _bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  hint(title, text) {
    if (!this.h) return;
    const el = this.h.hint;
    el.innerHTML = `<b>${title}</b><span>${text}</span>`;
    el.classList.add('show');
    this._later(() => el.classList.remove('show'), 6500);
  }

  // five-light start gantry: 3 → two lights, 2 → four, 1 → five, GO → lights out
  count(k) {
    if (!this.h) return;
    let g = this.h.count.querySelector('.gantry');
    if (!g) {
      this.h.count.innerHTML = `<div class="gantry">${Array.from({ length: 5 }, () => '<span class="lamp"><i></i><i></i></span>').join('')}<b class="go">GO</b></div>`;
      g = this.h.count.querySelector('.gantry');
    }
    const lamps = [...g.querySelectorAll('.lamp')];
    if (k === 'GO!') {
      lamps.forEach((l) => l.classList.remove('on'));
      g.classList.add('out');
      clearTimeout(this._gT); this._gT = setTimeout(() => g.remove(), 1100);
      return;
    }
    const n = { 3: 2, 2: 4, 1: 5 }[k] ?? 5;
    lamps.forEach((l, i) => l.classList.toggle('on', i < n));
  }

  banner(text, cls = '') {
    if (!this.h) return;
    const d = document.createElement('div');
    d.className = 'banner ' + cls;
    if (cls === 'cp') {
      this._split++;
      const dl = this._delta;
      d.classList.add(dl <= 0 ? 'ahead' : 'behind');
      d.innerHTML = `<span>Split ${this._split}</span><b>${fmtDelta(dl)}</b>`;
    } else if (cls === 'boost') d.innerHTML = '<span>Boost</span>';
    else if (cls === 'fall') d.innerHTML = '<span>Off track</span><b>back to split</b>';
    else d.innerHTML = `<span>${text}</span>`;
    this.h.banner.innerHTML = ''; this.h.banner.appendChild(d);
    setTimeout(() => d.remove(), 1400);
  }

  popup(p, text, cls = '') {
    if (!p || !isFinite(p.x)) return;
    const d = document.createElement('div');
    d.className = 'popup ' + cls; d.textContent = text;
    d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
    this.fxLayer.appendChild(d);
    setTimeout(() => d.remove(), 800);
  }

  flash(cls) {
    const d = document.createElement('div');
    d.className = 'flash ' + cls;
    this.fxLayer.appendChild(d);
    setTimeout(() => d.remove(), 450);
  }

  _targets(level, run) {
    const need = Math.ceil(level.gems.length * 0.8);
    const late = run.time > level.par;
    const t = [
      [false, 'Reach the finish gantry'],
      [late, `Finish under ${fmtTime(level.par, false)}`],
      [late, `Under par with ${need} shards (${run.gems} so far)`],
    ];
    return t.map(([miss, txt], i) => `<p class="${miss ? 'miss' : ''}">${rating(i + 1, 'xs')}<span>${txt}</span></p>`).join('');
  }

  // ---------- pause ----------
  pause(level, run, cb) {
    this.closePause();
    const el = document.createElement('div');
    el.className = 'screen dim pause-screen';
    el.innerHTML = `
      <div class="board pause wipe">
        <div class="pz-head"><b>Session paused</b><span>${code(level.num)} ${level.name}</span><em>${fmtTime(run.time)}</em></div>
        <div class="pz-body">
          <nav class="mlist">
            <button class="mrow primary" data-testid="resume"><span class="k">Resume</span></button>
            <button class="mrow" data-testid="restart"><span class="k">Restart</span><span class="v">from the start line</span></button>
            <button class="mrow" data-testid="pause-settings"><span class="k">Setup</span></button>
            <button class="mrow" data-testid="menu"><span class="k">Quit</span><span class="v">to the menu</span></button>
          </nav>
          <div class="targets"><h3>Targets</h3>${this._targets(level, run)}</div>
        </div>
      </div>`;
    this.layer.appendChild(el);
    this.pauseEl = el;
    this._bind(el, {
      '[data-testid=resume]': () => cb.resume(), '[data-testid=restart]': () => { this.closePause(); cb.restart(); },
      '[data-testid=pause-settings]': () => { this.closePause(); cb.settings(); }, '[data-testid=menu]': () => { this.closePause(); cb.menu(); },
    });
  }
  closePause() { if (this.pauseEl) { this.pauseEl.remove(); this.pauseEl = null; } }

  // ---------- results ----------
  results(win, level, run, res, cb) {
    this.clear();
    const tips = ['Hold jump for a longer flight.', 'Boost pads make the long gaps easy.', 'Let go of the stick to scrub speed before bends.', 'Splits save your place when you go off track.'];
    const need = Math.ceil(level.gems.length * 0.8);
    if (win) {
      const d = run.time - level.par;
      const el = this._el(`
        <div class="board result win wipe">
          <div class="rs-head"><b>${code(level.num)}</b><span>${level.name}</span><em class="tag">Classified</em><em class="newbest">New best</em></div>
          <div class="rs-body">
            <div class="timing">
              <div class="tr big"><span>Time</span><b class="rt">0:00.00</b></div>
              <div class="tr"><span>Par</span><b>${fmtTime(level.par)}</b></div>
              <div class="tr ${d <= 0 ? 'ahead' : 'behind'}"><span>Delta</span><b>${fmtDelta(d)}</b></div>
              <div class="tr"><span>Shards</span><b><i class="rg">0</i> / ${level.gems.length}</b></div>
              <div class="tr"><span>Off tracks</span><b>${run.falls}</b></div>
              <div class="tr"><span>Best</span><b>${fmtTime(res.best)}</b></div>
            </div>
            <div class="grade">
              <div class="rate big">${[0, 1, 2].map((i) => `<i class="b${i}"></i>`).join('')}</div>
              <b class="grade-name">&nbsp;</b>
              <small>${res.stars < 3 ? (res.stars < 2 ? `Beat ${fmtTime(level.par, false)} to rate higher` : `${need} shards under par for a perfect run`) : 'Top rating on this track'}</small>
            </div>
          </div>
          ${res.unlockedSkin ? `<p class="unlock">${res.unlockedSkin} is ready in the garage</p>` : ''}
          <div class="rs-btns">
            <button class="plate" data-testid="menu">Menu</button>
            <button class="plate" data-testid="retry">Retry</button>
            ${cb.next ? `<button class="cta" data-testid="next">Next track ${code(level.num + 1)}</button>` : '<button class="cta" data-testid="menu2">All tracks cleared</button>'}
          </div>
        </div>`, 'screen dim result-screen');
      this._bind(el, { '[data-testid=next]': () => cb.next(), '[data-testid=retry]': () => cb.retry(), '[data-testid=menu]': () => cb.menu(), '[data-testid=menu2]': () => cb.menu() });
      const rt = el.querySelector('.rt'), rg = el.querySelector('.rg');
      const t0 = performance.now() + 350, dur = 900;
      let lastTick = 0;
      const step = () => {
        if (!el.isConnected) return;
        const k = Math.max(0, Math.min(1, (performance.now() - t0) / dur));
        const e = 1 - Math.pow(1 - k, 3);
        rt.textContent = fmtTime(run.time * e);
        rg.textContent = Math.round(run.gems * e);
        if (performance.now() - lastTick > 70 && k > 0 && k < 1) { lastTick = performance.now(); this.audio.tick(); }
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      for (let i = 0; i < 3; i++) {
        this._later(() => {
          const b = el.querySelector('.b' + i);
          if (i < res.stars) { b.classList.add('on'); this.audio.star(i); el.querySelector('.grade-name').textContent = RATE_NAMES[i]; } else b.classList.add('off');
        }, 1350 + i * 380);
      }
      if (res.newBest) this._later(() => { el.querySelector('.newbest').classList.add('show'); this.audio.best(); }, 1350 + 3 * 380 + 150);
      return;
    }
    const prog = Math.round((run.progress ?? 0) * 100);
    const idx = Math.round((run.progress ?? 0) * (level.path.length - 1));
    const el = this._el(`
      <div class="board result dnf wipe">
        <div class="rs-head"><b class="dnf-tag">DNF</b><span>${code(level.num)} ${level.name}</span><em class="tag">Time limit reached</em></div>
        <div class="rs-body">
          <div class="dnf-map">${miniMap(level, { w: 260, h: 130, mark: idx })}</div>
          <div class="timing">
            <div class="tr big"><span>Stopped at</span><b>${prog}%</b></div>
            <div class="dnf-bar"><i style="width:0%"></i></div>
            <div class="tr"><span>Limit</span><b>${fmtTime(level.limit, false)}</b></div>
            <div class="tr"><span>Shards</span><b>${run.gems}</b></div>
            <div class="tr"><span>Off tracks</span><b>${run.falls}</b></div>
          </div>
        </div>
        <p class="tip">${tips[level.num % tips.length]}</p>
        <div class="rs-btns">
          <button class="plate" data-testid="menu">Menu</button>
          <button class="cta red" data-testid="retry">Retry ${code(level.num)}</button>
        </div>
      </div>`, 'screen dim result-screen');
    this._bind(el, { '[data-testid=retry]': () => cb.retry(), '[data-testid=menu]': () => cb.menu() });
    this._later(() => { const i = el.querySelector('.dnf-bar i'); if (i) i.style.width = prog + '%'; }, 300);
  }
}
