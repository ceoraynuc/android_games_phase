// DOM UI: splash, main menu, level select, ball shop, settings, how-to, intro banner, tutorial,
// HUD (progress, timer, gems), countdown, banners, popups, pause and results.
import { LEVEL_DEFS, LEVEL_COUNT, MOODS, buildLevel } from './levels.js';
import { SKINS } from './skins.js';
import { drawSkin } from './ball.js';

export function fmtTime(t, cs = true) {
  if (t === undefined || t === null || !isFinite(t)) return '--:--';
  t = Math.max(0, t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}${cs ? '.' + String(c).padStart(2, '0') : ''}`;
}

const I = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5a1 1 0 0 0 1 1h3l4.4 3.7a1 1 0 0 0 1.6-.8V5.6a1 1 0 0 0-1.6-.8L8 8.5H5a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5a1 1 0 0 0 1 1h3l4.4 3.7a1 1 0 0 0 1.6-.8V5.6a1 1 0 0 0-1.6-.8L8 8.5H5a1 1 0 0 0-1 1z"/><path d="M17 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  help: '<svg viewBox="0 0 24 24"><path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 15.8a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm1.4-5.4c-.6.3-.8.6-.8 1.2v.3h-2.3v-.5c0-1.3.6-2.1 1.8-2.7.8-.4 1.1-.8 1.1-1.4 0-.7-.6-1.2-1.4-1.2-.9 0-1.5.5-1.6 1.4H8c.1-2.2 1.7-3.6 4-3.6 2.2 0 3.8 1.3 3.8 3.2 0 1.4-.8 2.5-2.4 3.3z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.5"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.5"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M12 3.2 2.8 11a1 1 0 0 0 .7 1.8H5V20a1 1 0 0 0 1 1h4v-5.5h4V21h4a1 1 0 0 0 1-1v-7.2h1.5a1 1 0 0 0 .7-1.8z"/></svg>',
  restart: '<svg viewBox="0 0 24 24"><path d="M12 4.5V2L7.5 5.8 12 9.5V7a5.5 5.5 0 1 1-5.5 5.5H4A8 8 0 1 0 12 4.5z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M17 10V7.5a5 5 0 0 0-10 0V10H6a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18 10zm-7.5-2.5a2.5 2.5 0 0 1 5 0V10h-5z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M7 4h10l4 5-9 11L3 9z" fill="#4fe8ff" stroke="#1b1446" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 9h18M9 4l-2 5 5 11 5-11-2-5" fill="none" stroke="#1b1446" stroke-width="1.2" opacity=".55"/><path d="M8 5.2 6.4 8.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8.5" fill="#f4f1ff" stroke="#1b1446" stroke-width="2.2"/><path d="M12 8.5V13l3 2" fill="none" stroke="#1b1446" stroke-width="2.4" stroke-linecap="round"/><rect x="9.5" y="1.5" width="5" height="3" rx="1" fill="#1b1446"/></svg>',
  ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#22e4ff" stroke="#1b1446" stroke-width="2"/><path d="M2.8 10.5h18.4M2.8 13.5h18.4" stroke="#f4f1ff" stroke-width="2.4"/><circle cx="8.5" cy="7.5" r="2" fill="#fff" opacity=".8"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M12 3l7 7.5h-4.5V16h-5v-5.5H5z"/><rect x="6" y="18.5" width="12" height="2.6" rx="1.3"/></svg>',
  boost: '<svg viewBox="0 0 24 24"><path d="M4 18l8-7 8 7v-4l-8-7-8 7z"/><path d="M4 11l8-7 8 7V8l-8-6-8 6z" opacity=".6"/></svg>',
  fall: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="5" fill="#ff8fd0" stroke="#1b1446" stroke-width="1.8"/><path d="M12 15v6m-3-3 3 3 3-3" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M4 10.5h16M4 13.5h16" stroke="currentColor" stroke-width="2"/><circle cx="8.5" cy="8" r="1.6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6 4h12l-3 4 3 4H6z"/></svg>',
};
export const ICONS = I;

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
    this.hudEl = null; this.introEl = null;
    this.fxLayer.innerHTML = '';
  }

  _title(cls = '') {
    return `<div class="title ${cls}"><span class="t-ball">BALL</span><span class="t-run">RUN</span><i class="t-3d">3D</i></div>`;
  }

  // ---------- splash ----------
  loading() {
    this.splash = document.createElement('div');
    this.splash.className = 'splash';
    this.splash.innerHTML = `<div class="splash-ball"></div><div class="logo pop">${this._title()}</div><div class="loadbar"><i></i></div><p class="splash-note">Building the sky tracks…</p>`;
    this.root.appendChild(this.splash);
  }
  progress(p) { if (this.splash) this.splash.querySelector('.loadbar i').style.width = Math.round(p * 100) + '%'; }
  hideSplash() { if (!this.splash) return; const s = this.splash; this.splash = null; s.classList.add('out'); setTimeout(() => s.remove(), 450); }

  // ---------- main menu ----------
  mainMenu(save, cb) {
    this.clear();
    const n = cb.nextLevel;
    const D = LEVEL_DEFS[n - 1];
    const muted = !save.settings.music && !save.settings.sfx;
    const el = this._el(`
      <div class="menu">
        <div class="title-card pop">${this._title()}<p class="tagline">Roll fast. Jump far. Don't look down!</p></div>
        <div class="stat-row slide-in-r">
          <div class="pill"><span class="pi star">${I.star}</span><b>${save.totalStars()}</b><small>/${LEVEL_COUNT * 3}</small></div>
          <div class="pill"><span class="pi">${I.gem}</span><b>${save.data.gems}</b></div>
        </div>
        <div class="menu-icons slide-in-l">
          <button class="ibtn cyan" data-testid="levels" aria-label="Levels">${I.grid}<span>Levels</span></button>
          <button class="ibtn pink" data-testid="shop" aria-label="Balls">${I.shop}<span>Balls</span></button>
          <button class="ibtn violet" data-testid="settings" aria-label="Settings">${I.gear}<span>Settings</span></button>
          <button class="ibtn amber" data-testid="sound" aria-label="Sound">${muted ? I.mute : I.sound}<span>Sound</span></button>
          <button class="ibtn lime" data-testid="howto" aria-label="How to play">${I.help}<span>Help</span></button>
        </div>
        <div class="play-wrap pop delay2">
          <button class="btn primary huge" data-testid="play"><span class="bi">${I.play}</span>PLAY</button>
          <div class="play-sub"><small>LEVEL ${n} OF ${LEVEL_COUNT}</small>${D.name}</div>
        </div>
      </div>`, 'screen menu-screen');
    this._bind(el, {
      '[data-testid=play]': () => cb.play(), '[data-testid=levels]': () => cb.levels(), '[data-testid=shop]': () => cb.shop(),
      '[data-testid=settings]': () => cb.settings(), '[data-testid=howto]': () => cb.howto(),
      '[data-testid=sound]': (e, b) => { const on = cb.toggleSound(); b.innerHTML = (on ? I.sound : I.mute) + '<span>Sound</span>'; },
    });
  }

  // ---------- level select ----------
  levelSelect(save, cb) {
    this.clear();
    const cards = LEVEL_DEFS.map((D, i) => {
      const n = i + 1, open = save.isUnlocked(n), st = save.stars(n), best = save.bestTime(n);
      const M = MOODS[Math.floor(i / 3) % MOODS.length];
      const stars = [0, 1, 2].map((q) => `<i class="${q < st ? 'on' : ''}">${I.star}</i>`).join('');
      return `<button class="lcard ${open ? '' : 'locked'} ${best !== undefined ? 'done' : ''}" data-testid="level-${n}" ${open ? '' : 'disabled'} style="--m1:${M.edge};--m2:${M.edge2};--m3:${M.mid};animation-delay:${i * 28}ms">
        <span class="lnum">${n}</span>
        ${open ? `<span class="lstars">${stars}</span>` : `<span class="llock">${I.lock}</span>`}
        <span class="lname">${D.name}</span>
        <span class="lidea">${D.idea}</span>
        <span class="lbest">${best !== undefined ? `${I.clock}${fmtTime(best)}` : open ? '<em>NEW</em>' : '&nbsp;'}</span>
      </button>`;
    }).join('');
    const el = this._el(`
      <div class="topbar"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button>
        <h2 class="heading">SELECT LEVEL</h2>
        <div class="pill"><span class="pi star">${I.star}</span><b>${save.totalStars()}</b><small>/${LEVEL_COUNT * 3}</small></div></div>
      <div class="lgrid">${cards}</div>`, 'screen dim levels-screen');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.lcard:not(.locked)').forEach((b) => b.addEventListener('click', () => { this.audio.click(); cb.start(Number(b.dataset.testid.split('-')[1])); }));
  }

  // ---------- ball shop ----------
  _skinThumb(s, size = 84) {
    const c = document.createElement('canvas');
    c.width = c.height = size * 2;
    const g = c.getContext('2d');
    const tex = document.createElement('canvas'); tex.width = 256; tex.height = 128;
    drawSkin(tex.getContext('2d'), 256, 128, s);
    const R = size * 0.9;
    g.save(); g.beginPath(); g.arc(size, size, R, 0, 7); g.clip();
    // fake sphere mapping: draw the texture squeezed at the edges
    for (let x = -R; x < R; x += 2) {
      const u = 0.25 + Math.asin(x / R) / Math.PI * 0.5;
      const hh = Math.sqrt(R * R - x * x);
      g.drawImage(tex, Math.max(0, Math.min(255, u * 256)), 0, 2, 128, size + x, size - hh, 2, hh * 2);
    }
    const sh = g.createRadialGradient(size - R * 0.35, size - R * 0.4, R * 0.05, size, size, R);
    sh.addColorStop(0, 'rgba(255,255,255,0.65)'); sh.addColorStop(0.25, 'rgba(255,255,255,0.08)'); sh.addColorStop(0.75, 'rgba(0,0,30,0.1)'); sh.addColorStop(1, 'rgba(0,0,40,0.55)');
    g.fillStyle = sh; g.fillRect(0, 0, size * 2, size * 2);
    g.restore();
    return c.toDataURL();
  }

  shop(save, cb, selId) {
    this.clear();
    const sel = SKINS.find((s) => s.id === (selId || save.data.skin)) || SKINS[0];
    cb.preview(sel.id);
    const stars = save.totalStars();
    const cards = SKINS.map((s) => {
      const own = save.owns(s.id), eq = save.data.skin === s.id;
      const locked = !own && stars < (s.stars || 0);
      return `<button class="scard ${s.id === sel.id ? 'sel' : ''} ${own ? 'own' : ''} ${locked ? 'locked' : ''}" data-testid="skin-${s.id}" data-id="${s.id}">
        <img src="${this._skinThumb(s, 40)}" alt=""/>
        <span class="sname">${s.name}</span>
        <span class="sprice">${eq ? `${I.check}ON` : own ? 'OWNED' : locked ? `${I.lock}${s.stars}★` : `${I.gem}${s.price}`}</span>
      </button>`;
    }).join('');
    const own = save.owns(sel.id), eq = save.data.skin === sel.id;
    const need = sel.stars || 0;
    let action;
    if (eq) action = `<button class="btn ghost" disabled>${I.check} EQUIPPED</button>`;
    else if (own) action = `<button class="btn cyan" data-testid="equip">USE THIS BALL</button>`;
    else if (stars < need) action = `<button class="btn ghost" disabled>${I.lock} NEEDS ${need} ★</button>`;
    else action = `<button class="btn primary ${save.data.gems < sel.price ? 'poor' : ''}" data-testid="buy">BUY <span class="price">${I.gem}${sel.price}</span></button>`;
    const el = this._el(`
      <div class="topbar"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button>
        <h2 class="heading">BALLS</h2>
        <div class="pill"><span class="pi">${I.gem}</span><b>${save.data.gems}</b></div></div>
      <div class="shop-info pop"><b class="sh-name">${sel.name}</b><span class="sh-desc">${sel.desc}</span><div class="sh-act">${action}</div><p class="sh-msg"></p></div>
      <div class="shop-panel slide-in-r"><div class="sgrid">${cards}</div></div>`, 'screen shop-screen');
    this._bind(el, {
      '[data-testid=back]': () => cb.back(),
      '[data-testid=equip]': () => { cb.equip(sel.id); this.shop(save, cb, sel.id); },
      '[data-testid=buy]': () => {
        if (cb.buy(sel)) this.shop(save, cb, sel.id);
        else { const m = el.querySelector('.sh-msg'); m.textContent = `Collect ${sel.price - save.data.gems} more gems!`; m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
      },
    });
    el.querySelectorAll('.scard').forEach((b) => b.addEventListener('click', () => { this.audio.click(); this.shop(save, cb, b.dataset.id); }));
  }

  // ---------- settings ----------
  settings(save, cb) {
    this.clear();
    const s = save.settings;
    const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-k="${k}" aria-label="${k}"><i></i></button>`;
    const el = this._el(`
      <div class="panel pop settings-panel">
        <div class="panel-head"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button><h2 class="heading">SETTINGS</h2></div>
        <div class="set-grid">
          <div class="set-row"><span>Music</span>${tog('music')}</div>
          <div class="set-row"><span>Graphics</span>${seg('graphics', [['low', 'Low'], ['high', 'High']])}</div>
          <div class="set-row"><span>Sound effects</span>${tog('sfx')}</div>
          <div class="set-row"><span>Camera speed</span>${seg('camSens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']])}</div>
          <div class="set-row"><span>Vibration</span>${tog('haptics')}</div>
          <div class="set-row"><span>Button size</span>${seg('ctlSize', [[0.85, 'S'], [1, 'M'], [1.2, 'L']])}</div>
          <div class="set-row"><span>Tilt steering</span>${tog('tilt')}</div>
          <div class="set-row"><span>Button opacity</span>${seg('ctlAlpha', [[0.6, '60%'], [0.85, '85%'], [1, '100%']])}</div>
          <div class="set-row"><span>Progress</span><button class="btn danger small" data-testid="reset">RESET</button></div>
        </div>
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
      if (rb.dataset.armed) { cb.reset(); rb.textContent = 'DONE'; rb.disabled = true; return; }
      rb.dataset.armed = '1'; rb.textContent = 'SURE?';
    });
  }

  // ---------- how to play ----------
  howTo(back) {
    this.clear();
    const el = this._el(`
      <div class="panel pop howto-panel">
        <div class="panel-head"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button><h2 class="heading">HOW TO PLAY</h2></div>
        <div class="how-grid">
          <div class="how"><div class="hi joy"><i></i></div><b>Roll</b><span>Drag on the left side</span></div>
          <div class="how"><div class="hi lime">${I.jump}</div><b>Jump</b><span>Hold longer to jump higher</span></div>
          <div class="how"><div class="hi cyan">${I.boost}</div><b>Boost</b><span>Roll over green arrows</span></div>
          <div class="how"><div class="hi swipe">⟷</div><b>Look</b><span>Swipe on the right side</span></div>
        </div>
        <div class="legend">
          <span><i style="background:#ff9d2e"></i>Ramp</span><span><i style="background:#b6ff3b"></i>Boost / mover</span>
          <span><i style="background:#ff3da8"></i>Bounce pad · arm · block</span><span><i style="background:#9a5ae0"></i>Crumbles</span>
          <span><i style="background:#bfefff"></i>Ice</span><span><i style="background:#22e4ff"></i>Gem</span>
        </div>
        <p class="how-note">Reach the finish before the timer runs out. ★ finish · ★★ beat the par time · ★★★ par time + 80% of the gems.</p>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=back]': () => back() });
  }

  // ---------- intro flyover banner ----------
  intro(level, onDone) {
    this.clear();
    const M = MOODS[level.mood];
    const el = this._el(`
      <div class="area-banner" style="--m1:${M.edge};--m2:${M.edge2}"><small>LEVEL ${level.num} · ${M.name.toUpperCase()}</small><b>${level.name}</b><span>${level.idea}</span></div>
      <button class="btn ghost skip" data-testid="skip">SKIP ›</button>`, 'screen intro-screen');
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
      <div class="panel pop tut-panel">
        <h2 class="heading">HOW TO ROLL</h2>
        <div class="how-grid three">
          <div class="how"><div class="hi joy"><i></i></div><b>Drag left side</b><span>to roll your ball</span></div>
          <div class="how"><div class="hi lime">${I.jump}</div><b>Tap JUMP</b><span>at the edge of a gap</span></div>
          <div class="how"><div class="hi cyan">${I.boost}</div><b>Green arrows</b><span>give a speed boost</span></div>
        </div>
        <button class="btn primary" data-testid="tutorial-ok">LET'S ROLL!</button>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=tutorial-ok]': () => { this.clear(); onDone(); } });
  }

  // ---------- HUD ----------
  hud(level, save) {
    this.clear();
    const marks = level.checkpoints.map((c) => `<em style="left:${(c.idx / (level.path.length - 1)) * 100}%"></em>`).join('');
    const el = this._el(`
      <div class="hud">
        <div class="hud-left">
          <div class="hud-level"><span class="lv">${level.num}</span><span class="nm">${level.name}</span></div>
          <div class="prog"><div class="prog-track"><div class="prog-fill"></div>${marks}<b class="prog-me"></b></div><span class="prog-flag">${I.flag}</span></div>
        </div>
        <div class="hud-timer"><span class="ti">${I.clock}</span><b class="tleft">${fmtTime(level.limit, false)}</b><small class="tpar">★★ ${fmtTime(level.par, false)}</small></div>
        <div class="hud-right">
          <div class="pill gems"><span class="pi">${I.gem}</span><b class="gc">0</b><small>/${level.gems.length}</small></div>
          <button class="ibtn round pausebtn" data-testid="pause" aria-label="Pause">${I.pause}</button>
        </div>
        <div class="speedo"><i></i><span>SPEED</span></div>
      </div>
      <div class="count-wrap"></div>
      <div class="banner-wrap"></div>
      <div class="hint-bar"></div>`, 'screen hud-screen');
    el.querySelector('[data-testid=pause]').addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); this.onPause && this.onPause(); });
    this.hudEl = el;
    this.h = {
      fill: el.querySelector('.prog-fill'), me: el.querySelector('.prog-me'), t: el.querySelector('.tleft'), timer: el.querySelector('.hud-timer'),
      gc: el.querySelector('.gc'), gems: el.querySelector('.pill.gems'), speed: el.querySelector('.speedo i'), speedo: el.querySelector('.speedo'),
      count: el.querySelector('.count-wrap'), banner: el.querySelector('.banner-wrap'), hint: el.querySelector('.hint-bar'), par: el.querySelector('.tpar'),
    };
    this._lastGems = 0; this._lastSec = -1;
  }

  updateHud(run, level, frac, speed, boosting) {
    if (!this.h) return;
    const h = this.h;
    const f = Math.max(0, Math.min(1, frac));
    h.fill.style.width = f * 100 + '%';
    h.me.style.left = f * 100 + '%';
    const left = Math.max(0, level.limit - run.time);
    const sec = Math.ceil(left);
    if (sec !== this._lastSec) {
      this._lastSec = sec;
      h.t.textContent = fmtTime(left, false);
      h.timer.classList.toggle('warn', left <= 10);
      if (left <= 10 && left > 0) { this._bump(h.timer); this.audio.tick(); }
    }
    h.par.classList.toggle('gone', run.time > level.par);
    if (run.gems !== this._lastGems) { this._lastGems = run.gems; h.gc.textContent = run.gems; this._bump(h.gems); }
    h.speed.style.width = Math.min(100, (speed / 24) * 100) + '%';
    h.speedo.classList.toggle('boost', boosting);
  }

  _bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  hint(title, text) {
    if (!this.h) return;
    const el = this.h.hint;
    el.innerHTML = `<b>${title}</b>${text}`;
    el.classList.add('show');
    this._later(() => el.classList.remove('show'), 6500);
  }

  count(k) {
    if (!this.h) return;
    const d = document.createElement('div');
    d.className = 'count ' + (k === 'GO!' ? 'go' : '');
    d.textContent = k;
    this.h.count.innerHTML = ''; this.h.count.appendChild(d);
    setTimeout(() => d.remove(), 900);
  }

  banner(text, cls = '') {
    if (!this.h) return;
    const d = document.createElement('div');
    d.className = 'banner ' + cls; d.textContent = text;
    this.h.banner.innerHTML = ''; this.h.banner.appendChild(d);
    setTimeout(() => d.remove(), 1300);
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

  // ---------- pause ----------
  pause(level, run, cb) {
    this.closePause();
    const need = Math.ceil(level.gems.length * 0.8);
    const el = document.createElement('div');
    el.className = 'screen dim pause-screen';
    el.innerHTML = `
      <div class="panel pop pause-panel">
        <h2 class="heading">PAUSED</h2>
        <div class="pause-body">
          <div class="note"><b>GOALS</b>
            <p class="${run.finished ? 'ok' : ''}">${I.star} Reach the finish</p>
            <p class="${run.time <= level.par ? '' : 'miss'}">${I.star}${I.star} Under ${fmtTime(level.par, false)}</p>
            <p class="${run.gems >= need ? 'ok' : ''}">${I.star}${I.star}${I.star} + ${need} gems <small>(${run.gems})</small></p>
          </div>
          <div class="pause-btns">
            <button class="btn primary" data-testid="resume"><span class="bi">${I.play}</span>RESUME</button>
            <div class="row">
              <button class="ibtn round cyan" data-testid="restart" aria-label="Restart">${I.restart}</button>
              <button class="ibtn round violet" data-testid="pause-settings" aria-label="Settings">${I.gear}</button>
              <button class="ibtn round danger" data-testid="menu" aria-label="Home">${I.home}</button>
            </div>
          </div>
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
    const tips = ['Tip: hold JUMP for a higher, longer jump.', 'Tip: boost pads make long gaps easy.', 'Tip: let go of the stick to slow down before bends.', 'Tip: checkpoints keep your progress when you fall.'];
    const need = Math.ceil(level.gems.length * 0.8);
    const el = this._el(win ? `
      <div class="result pop win">
        <div class="ribbon"><span>LEVEL CLEAR!</span></div>
        <div class="res-stars">${[0, 1, 2].map((i) => `<i class="s${i}">${I.star}</i>`).join('')}</div>
        <div class="res-name">LEVEL ${level.num} · ${level.name}</div>
        <div class="res-stats">
          <div class="stat"><span class="si">${I.clock}</span><b class="rt">0:00.00</b><small>par ${fmtTime(level.par, false)}</small></div>
          <div class="stat"><span class="si">${I.gem}</span><b class="rg">0</b><small>of ${level.gems.length} · need ${need}</small></div>
          <div class="stat"><span class="si fall">${I.fall}</span><b>${run.falls}</b><small>falls</small></div>
        </div>
        <div class="res-foot"><div class="newbest">NEW BEST!</div>${res.unlockedSkin ? `<div class="unlock">${I.ball} ${res.unlockedSkin} can be unlocked!</div>` : ''}</div>
        <div class="res-btns">
          <button class="ibtn round danger" data-testid="menu" aria-label="Home">${I.home}</button>
          <button class="ibtn round cyan" data-testid="retry" aria-label="Retry">${I.restart}</button>
          ${cb.next ? `<button class="btn primary" data-testid="next">NEXT<span class="bi">${I.play}</span></button>` : `<button class="btn amber" data-testid="menu2">ALL CLEAR!</button>`}
        </div>
      </div>` : `
      <div class="result pop lose">
        <div class="ribbon red"><span>TIME UP!</span></div>
        <div class="sad-ball"><i></i><i></i><u></u></div>
        <div class="res-name">LEVEL ${level.num} · ${level.name}</div>
        <div class="fail-prog"><div class="fp-track"><i style="width:0%"></i></div><b>${Math.round((run.progress ?? 0) * 100)}%</b><small>of the way</small></div>
        <div class="res-stats two">
          <div class="stat"><span class="si">${I.gem}</span><b>${run.gems}</b></div>
          <div class="stat"><span class="si fall">${I.fall}</span><b>${run.falls}</b><small>falls</small></div>
        </div>
        <p class="tip">${tips[level.num % tips.length]}</p>
        <div class="res-btns">
          <button class="ibtn round danger" data-testid="menu" aria-label="Home">${I.home}</button>
          <button class="btn primary" data-testid="retry"><span class="bi">${I.restart}</span>TRY AGAIN</button>
        </div>
      </div>`, 'screen dim result-screen');
    this._bind(el, { '[data-testid=next]': () => cb.next(), '[data-testid=retry]': () => cb.retry(), '[data-testid=menu]': () => cb.menu(), '[data-testid=menu2]': () => cb.menu() });
    if (!win) { this._later(() => { const i = el.querySelector('.fp-track i'); if (i) i.style.width = Math.round((run.progress ?? 0) * 100) + '%'; }, 300); return; }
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
      this._later(() => { const s = el.querySelector('.s' + i); if (i < res.stars) { s.classList.add('on'); this.audio.star(i); } else s.classList.add('off'); }, 1350 + i * 380);
    }
    if (res.newBest) this._later(() => { el.querySelector('.newbest').classList.add('show'); this.audio.best(); }, 1350 + 3 * 380 + 150);
  }
}
