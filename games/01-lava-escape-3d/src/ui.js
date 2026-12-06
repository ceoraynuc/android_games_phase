// DOM UI: splash, main menu, level select, settings, how-to, HUD, pause, results, intro, tutorial.
import { LEVELS, LEVEL_COUNT, PAR, CHAPTERS, chapterOf } from './levels.js';

export function fmtTime(t) {
  if (t === undefined || t === null || !isFinite(t)) return '--:--';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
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
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffdc3a" stroke="#16245c" stroke-width="2.2"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#5fd8ff" stroke-width="1.4"/><path d="M12 7.6l1.3 2.7 3 .4-2.2 2 .5 3-2.6-1.4-2.6 1.4.5-3-2.2-2 3-.4z" fill="#fffbe0"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M7 4h10l4 5-9 11L3 9z" fill="#4fe8ff" stroke="#0b2d6b" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 9h18M9 4l-2 5 5 11 5-11-2-5" fill="none" stroke="#0b2d6b" stroke-width="1.2" opacity=".55"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8.5" fill="#fff4e0" stroke="#2a1745" stroke-width="2.2"/><path d="M12 8.5V13l3 2" fill="none" stroke="#2a1745" stroke-width="2.4" stroke-linecap="round"/><rect x="9.5" y="1.5" width="5" height="3" rx="1" fill="#2a1745"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#ff6b1f"/><path d="M12 11c.5 2 3 3 3 5.5a3 3 0 0 1-6 0c0-1.6 1.2-2.4 1.6-3 .2 1 .6 1.4 1.1 1.4 0-1.6-.4-2.6.3-3.9z" fill="#ffc93c"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 8.5 3.1C20.5 15.8 12 21 12 21z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M12 3l7 7.5h-4.5V16h-5v-5.5H5z"/><rect x="6" y="18.5" width="12" height="2.6" rx="1.3"/></svg>',
  sprint: '<svg viewBox="0 0 24 24"><path d="M4 6l7 6-7 6zM12 6l7 6-7 6z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v17H5.5A1.5 1.5 0 0 1 4 18.5zM13 3h5.5A1.5 1.5 0 0 1 20 4.5v14a1.5 1.5 0 0 1-1.5 1.5H13z"/><path d="M6.5 7h2.5M6.5 10h2.5M15 7h2.5M15 10h2.5" stroke="#2a1745" stroke-width="1.4" stroke-linecap="round"/></svg>',
  hand: '<svg viewBox="0 0 24 24"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l5.2.9a2 2 0 0 1 1.6 2.3l-1 5.6A2.5 2.5 0 0 1 15.4 21H10a2.5 2.5 0 0 1-2-1l-3.6-4.8a1.5 1.5 0 0 1 2.3-1.9L9 15z" fill="#fff4e0" stroke="#2a1745" stroke-width="1.6" stroke-linejoin="round"/></svg>',
};
export const ICONS = I;

const MECH = ['Jump', 'Crumble', 'Drift', 'Spin', 'Push', 'Bounce', 'Sprint', 'Mix', 'Speed', 'Rescue',
  'Canyon', 'Twin', 'Chains', 'Blades', 'Slide', 'Drift', 'Alley', 'Springs', 'Arches', 'Rescue',
  'Slopes', 'Sink', 'Stairs', 'Garden', 'Ashfall', 'Quake', 'Spiral', 'Bridge', 'Wall', 'Escape'];

export class UI {
  constructor(root, audio) {
    this.root = root;
    this.audio = audio;
    this.layer = document.createElement('div'); this.layer.className = 'layer'; root.appendChild(this.layer);
    this.hud = null;
    this.timers = [];
  }

  _el(html, cls = 'screen') {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    this.layer.appendChild(d);
    return d;
  }

  _bind(el, map) {
    for (const [sel, fn] of Object.entries(map)) {
      el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.click();
        fn(e, b);
      }));
    }
  }

  _later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }

  clear() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.layer.innerHTML = '';
    if (this.countEl) { this.countEl.remove(); this.countEl = null; }
  }

  // ---------- splash ----------
  loading() {
    this.splash = document.createElement('div');
    this.splash.className = 'splash';
    this.splash.innerHTML = `
      <div class="logo pop">${this._title()}</div>
      <div class="loadbar"><i></i></div>
      <p class="splash-note">Heating up the volcano…</p>`;
    this.root.appendChild(this.splash);
  }

  progress(p) { if (this.splash) this.splash.querySelector('.loadbar i').style.width = Math.round(p * 100) + '%'; }

  hideSplash() {
    if (!this.splash) return;
    const s = this.splash; this.splash = null;
    s.classList.add('out');
    setTimeout(() => s.remove(), 450);
  }

  _title(small = false) {
    return `<div class="title ${small ? 'small' : ''}"><span class="t-lava">LAVA</span><span class="t-escape">ESCAPE</span><span class="t-3d">3D</span></div>`;
  }

  // ---------- main menu ----------
  mainMenu(save, cb) {
    this.clear();
    const next = cb.nextLevel;
    const L = LEVELS[next - 1];
    const stars = save.totalStars();
    const muted = !save.settings.music && !save.settings.sfx;
    const el = this._el(`
      <div class="menu">
        <div class="title-card pop">${this._title()}<p class="tagline">The floor is lava — and it's rising!</p></div>
        <div class="stat-row slide-in-r">
          <div class="pill"><span class="pi">${I.star}</span>${stars}<small>/${LEVEL_COUNT * 3}</small></div>
          <div class="pill"><span class="pi">${I.coin}</span><b class="coins">${save.data.totalCoins}</b></div>
        </div>
        <div class="menu-icons slide-in-l">
          <button class="ibtn sky" data-testid="levels" aria-label="Levels">${I.grid}<span>Levels</span></button>
          <button class="ibtn violet" data-testid="settings" aria-label="Settings">${I.gear}<span>Settings</span></button>
          <button class="ibtn gold" data-testid="sound" aria-label="Sound">${muted ? I.mute : I.sound}<span>Sound</span></button>
          <button class="ibtn mint" data-testid="howto" aria-label="How to play">${I.help}<span>Help</span></button>
          <button class="ibtn pink" data-testid="story" aria-label="Story">${I.book}<span>Story</span></button>
        </div>
        <div class="play-wrap pop delay2">
          <button class="btn primary huge" data-testid="play"><span class="bi">${I.play}</span>PLAY</button>
          <div class="play-sub"><small>CHAPTER ${chapterOf(next).num} · ${chapterOf(next).name}</small>LEVEL ${next} · ${L.name}</div>
        </div>
      </div>`, 'screen menu-screen');
    this._bind(el, {
      '[data-testid=play]': () => cb.play(),
      '[data-testid=levels]': () => cb.levels(),
      '[data-testid=settings]': () => cb.settings(),
      '[data-testid=howto]': () => cb.howto(),
      '[data-testid=story]': () => cb.story(),
      '[data-testid=sound]': (e, b) => { const on = cb.toggleSound(); b.innerHTML = (on ? I.sound : I.mute) + '<span>Sound</span>'; },
    });
  }

  // ---------- level select (3 chapters x 10 levels) ----------
  levelSelect(save, cb, chapter) {
    this.clear();
    const firstOpen = CHAPTERS.filter((c) => save.isUnlocked(c.from)).pop() || CHAPTERS[0];
    const ch = CHAPTERS[(chapter || this._lastCh || firstOpen.num) - 1];
    this._lastCh = ch.num;
    const cards = LEVELS.slice(ch.from - 1, ch.to).map((L, k) => {
      const n = ch.from + k, i = n - 1;
      const open = save.isUnlocked(n);
      const st = save.stars(n);
      const best = save.bestTime(n);
      const starRow = [0, 1, 2].map((q) => `<i class="${q < st ? 'on' : ''}">${I.star}</i>`).join('');
      const story = n % 10 === 0 ? '<span class="lstory">★ STORY</span>' : '';
      return `<button class="lcard ${open ? '' : 'locked'} ${best !== undefined ? 'done' : ''} b${L.biome}" data-testid="level-${n}" ${open ? '' : 'disabled'} style="animation-delay:${k * 35}ms">
        ${story}<span class="lnum">${n}</span>
        ${open ? `<span class="lstars">${starRow}</span>` : `<span class="llock">${I.lock}</span>`}
        <span class="lname">${L.name}</span>
        <span class="lmech">${MECH[i]}</span>
        <span class="lbest">${best !== undefined ? `${I.clock}${fmtTime(best)}` : open ? 'NEW' : '&nbsp;'}</span>
      </button>`;
    }).join('');
    const tabs = CHAPTERS.map((c) => {
      const open = save.isUnlocked(c.from);
      let stars = 0; for (let n = c.from; n <= c.to; n++) stars += save.stars(n);
      return `<button class="chtab ${c.num === ch.num ? 'on' : ''} ${open ? '' : 'locked'}" data-ch="${c.num}" data-testid="chapter-${c.num}" style="--chc:${c.color}">
        <b>${c.num}</b><span>${c.name}</span><em>${open ? `${I.star}${stars}/30` : I.lock}</em></button>`;
    }).join('');
    const el = this._el(`
      <div class="topbar"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button>
        <h2 class="heading">CHAPTER ${ch.num} <small>${ch.name}</small></h2>
        <div class="pill"><span class="pi">${I.star}</span>${save.totalStars()}<small>/${LEVEL_COUNT * 3}</small></div></div>
      <div class="chtabs">${tabs}</div>
      ${save.isUnlocked(ch.from) ? '' : `<div class="chlock">${I.lock}<b>Finish Chapter ${ch.num - 1} to open ${ch.name}</b></div>`}
      <div class="lgrid">${cards}</div>`, 'screen dim levels-screen');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.chtab').forEach((t) => t.addEventListener('click', () => { this.audio.click(); this.levelSelect(save, cb, Number(t.dataset.ch)); }));
    el.querySelectorAll('.lcard:not(.locked)').forEach((b) => b.addEventListener('click', () => { this.audio.click(); cb.start(Number(b.dataset.testid.split('-')[1])); }));
  }

  // ---------- story: chapter cards + cutscene subtitles ----------
  chapterCard(ch, onDone) {
    this.clear();
    const el = this._el(`
      <div class="chcard" style="--chc:${ch.color}">
        <small>CHAPTER ${ch.num}</small><b>${ch.name}</b><span>${ch.sub}</span>
        <div class="chlevels">Levels ${ch.from}–${ch.to}</div>
      </div>
      <button class="btn ghost skip" data-testid="skip">GO ›</button>`, 'screen chcard-screen');
    let done = false;
    const fin = () => { if (done) return; done = true; this.clear(); onDone(); };
    this._bind(el, { '[data-testid=skip]': fin });
    el.addEventListener('click', fin);
    el.style.pointerEvents = 'auto';
    this.audio.whoosh();
    this._later(fin, 3200);
  }

  _portrait(w) {
    if (!w || !w.name) return '';
    return `<div class="portrait" style="--pc:${w.color};--pa:${w.acc}"><i class="visor"><u></u><u></u></i></div>`;
  }

  storyStart(onSkip, onNext) {
    this.clear();
    const el = this._el(`
      <div class="lbox top"></div><div class="lbox bot"></div>
      <div class="story-line"><div class="sl-who"></div><div class="sl-text"><b class="sl-name"></b><p></p><p class="ur" dir="rtl" lang="ur"></p></div></div>
      <div class="story-dots"></div>
      <button class="btn ghost skip" data-testid="skip">SKIP ›</button>`, 'screen story-screen');
    el.style.pointerEvents = 'auto';
    this._bind(el, { '[data-testid=skip]': () => onSkip() });
    el.addEventListener('click', () => onNext());
    this.storyEl = el;
  }

  storyLine(who, text, ur, i, n) {
    const el = this.storyEl; if (!el) return;
    const box = el.querySelector('.story-line');
    box.classList.remove('show'); void box.offsetWidth;
    box.classList.toggle('narr', !who.name);
    box.classList.toggle('end', who === undefined || (!who.name && /THE END/.test(text)));
    el.querySelector('.sl-who').innerHTML = this._portrait(who);
    el.querySelector('.sl-name').textContent = who.name || '';
    el.querySelector('.sl-text p').textContent = text;
    const u = el.querySelector('.ur'); u.textContent = ur || ''; u.style.display = ur ? '' : 'none';
    box.classList.add('show');
    el.querySelector('.story-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
  }

  storyEnd() { this.storyEl = null; this.clear(); }

  // ---------- settings ----------
  settings(save, cb, fromPause) {
    this.clear();
    const s = save.settings;
    const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const tog = (k) => `<button class="toggle ${s[k] ? 'on' : ''}" data-k="${k}"><i></i></button>`;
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
          <div class="set-row"><span>Button opacity</span>${seg('ctlAlpha', [[0.55, '55%'], [0.8, '80%'], [1, '100%']])}</div>
          ${fromPause ? '' : '<div class="set-row"><span>Progress</span><button class="btn danger small" data-testid="reset">RESET</button></div>'}
        </div>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      this.audio.click();
      sg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      const k = sg.dataset.k; let v = b.dataset.v;
      if (k !== 'graphics') v = Number(v);
      cb.change(k, v);
    })));
    el.querySelectorAll('.toggle').forEach((t) => t.addEventListener('click', () => {
      const on = !t.classList.contains('on');
      t.classList.toggle('on', on);
      cb.change(t.dataset.k, on);
      this.audio.click();
    }));
    const rb = el.querySelector('[data-testid=reset]');
    if (rb) rb.addEventListener('click', () => {
      this.audio.click();
      if (rb.dataset.armed) { cb.reset(); rb.textContent = 'DONE'; rb.disabled = true; return; }
      rb.dataset.armed = '1'; rb.textContent = 'SURE?';
    });
  }

  // ---------- how to play ----------
  howto(cb) {
    this.clear();
    const el = this._el(`
      <div class="panel pop howto-panel">
        <div class="panel-head"><button class="ibtn round back" data-testid="back" aria-label="Back">${I.back}</button><h2 class="heading">HOW TO PLAY</h2></div>
        <div class="how-grid">
          <div class="how"><div class="hi joy"><i></i></div><b>Move</b><span>Drag on the left side</span></div>
          <div class="how"><div class="hi mint">${I.jump}</div><b>Jump</b><span>Hold longer to jump higher</span></div>
          <div class="how"><div class="hi sky">${I.sprint}</div><b>Sprint</b><span>Toggle for long gaps</span></div>
          <div class="how"><div class="hi swipe">⟷</div><b>Look</b><span>Swipe on the right side</span></div>
        </div>
        <div class="legend">
          <span><i style="background:#ffad45"></i>Crumbles</span><span><i style="background:#5cc4ff"></i>Drifts</span>
          <span><i style="background:#b48cff"></i>Lift</span><span><i style="background:#ff5fa2"></i>Bounce pad</span>
          <span><i style="background:#ff4d5e"></i>Spinner</span><span><i style="background:#ffc93c"></i>Pusher</span>
          <span><i style="background:#4fe8ff"></i>Checkpoint</span>
        </div>
      </div>`, 'screen dim');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
  }

  // ---------- HUD ----------
  showHud(level, onPause) {
    this.hideHud();
    const h = document.createElement('div');
    h.className = 'hud';
    h.innerHTML = `
      <div class="hud-left">
        <div class="hud-level"><span class="lv">${level.num}</span><span class="nm">${level.name}</span></div>
        <div class="prog"><div class="prog-track"><div class="prog-lava"></div><div class="prog-fill"></div>${level.platforms.map((p, i) => p.type === 'checkpoint' ? `<em style="left:${this._frac(level, p.z) * 100}%"></em>` : '').join('')}<b class="prog-me"></b><span class="prog-flag">${I.flame}</span></div></div>
      </div>
      <div class="hud-center"><div class="timer"><span class="ti">${I.clock}</span><span class="tv">0:00.00</span></div></div>
      <div class="hud-right">
        <div class="pill coinpill"><span class="pi">${I.coin}</span><b class="cv">0</b></div>
        <div class="pill gempill"><span class="pi">${I.gem}</span><b class="gv">0</b></div>
        <div class="lives">${[0, 1, 2].map(() => `<i>${I.heart}</i>`).join('')}</div>
        <button class="ibtn round pause-btn" data-testid="pause" aria-label="Pause">${I.pause}</button>
      </div>
      <div class="danger-vig"></div>
      <div class="hintbar"></div>
      <div class="popups"></div>`;
    this.root.appendChild(h);
    this.hud = h;
    this._hudLevel = level;
    h.querySelector('.pause-btn').addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); onPause(); });
    this.hudEls = {
      tv: h.querySelector('.tv'), cv: h.querySelector('.cv'), gv: h.querySelector('.gv'), coinpill: h.querySelector('.coinpill'), gempill: h.querySelector('.gempill'),
      fill: h.querySelector('.prog-fill'), lava: h.querySelector('.prog-lava'), me: h.querySelector('.prog-me'), lives: h.querySelectorAll('.lives i'),
      danger: h.querySelector('.danger-vig'), hint: h.querySelector('.hintbar'), popups: h.querySelector('.popups'), timer: h.querySelector('.timer'),
    };
    this._last = {};
  }

  _frac(level, z) { return Math.max(0, Math.min(1, (z - level.spawn.z) / (level.finishZ - level.spawn.z))); }

  hideHud() { if (this.hud) { this.hud.remove(); this.hud = null; } }

  updateHud(d) {
    if (!this.hud) return;
    const E = this.hudEls, last = this._last;
    E.tv.textContent = fmtTime(d.time);
    E.timer.classList.toggle('over', d.time > d.par);
    if (last.coins !== d.coins) { E.cv.textContent = d.coins; if (last.coins !== undefined) this._bump(E.coinpill); last.coins = d.coins; }
    if (last.gems !== d.gems) { E.gv.textContent = d.gems; if (last.gems !== undefined) this._bump(E.gempill); last.gems = d.gems; }
    E.fill.style.width = (d.progress * 100).toFixed(1) + '%';
    E.me.style.left = (d.progress * 100).toFixed(1) + '%';
    E.lava.style.width = (d.lavaProgress * 100).toFixed(1) + '%';
    if (last.lives !== d.lives) { E.lives.forEach((h, i) => h.classList.toggle('lost', i >= d.lives)); last.lives = d.lives; }
    const dz = Math.max(0, Math.min(1, 1 - (d.lavaDist - 1.2) / 4));
    E.danger.style.opacity = (dz * (0.75 + 0.25 * Math.sin(performance.now() / 120))).toFixed(2);
  }

  _bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  hint(text) {
    if (!this.hud) return;
    const h = this.hudEls.hint;
    h.classList.remove('show');
    if (!text) return;
    h.textContent = text;
    void h.offsetWidth; h.classList.add('show');
    clearTimeout(this._hintT);
    this._hintT = setTimeout(() => h.classList.remove('show'), 4200);
  }

  popup(x, y, text, cls = '') {
    if (!this.hud) return;
    const p = document.createElement('div');
    p.className = 'popup ' + cls;
    p.textContent = text;
    p.style.left = x + 'px'; p.style.top = y + 'px';
    this.hudEls.popups.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }

  banner(title, sub, cls = '') {
    const b = document.createElement('div');
    b.className = 'banner ' + cls;
    b.innerHTML = `<div class="banner-in"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    this.root.appendChild(b);
    setTimeout(() => b.classList.add('out'), 1900);
    setTimeout(() => b.remove(), 2400);
  }

  toast(text, cls = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    t.textContent = text;
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 1300);
  }

  countdown(text) {
    if (this.countEl) this.countEl.remove();
    const c = document.createElement('div');
    c.className = 'count ' + (text === 'GO!' ? 'go' : '');
    c.textContent = text;
    this.root.appendChild(c);
    this.countEl = c;
    if (text === 'GO!') setTimeout(() => { if (this.countEl === c) { c.remove(); this.countEl = null; } }, 700);
  }
  removeCountdown() { if (this.countEl) { this.countEl.remove(); this.countEl = null; } }

  flash(cls = '') {
    const f = document.createElement('div');
    f.className = 'flash ' + cls;
    this.root.appendChild(f);
    setTimeout(() => f.remove(), 600);
  }

  // ---------- intro (flyover with subtitles) ----------
  intro(level, onSkip) {
    this.clear();
    const el = this._el(`
      <div class="area-banner"><small>LEVEL ${level.num}</small><b>${level.name}</b><span>${level.tag}</span></div>
      <div class="sticky"><b>GOALS</b>
        <p>${I.star} Escape the lava</p><p>${I.clock} Finish under ${fmtTime(level.par).slice(0, 4)}</p><p>${I.coin} Grab 80% of coins</p></div>
      <div class="subtitle"><span></span></div>
      <button class="btn ghost skip" data-testid="skip">SKIP ›</button>`, 'screen intro-screen');
    this._bind(el, { '[data-testid=skip]': () => onSkip() });
    this.subEl = el.querySelector('.subtitle span');
  }
  subtitle(text) { if (this.subEl) { this.subEl.textContent = text; this.subEl.parentElement.classList.toggle('show', !!text); } }

  tutorial() {
    const t = document.createElement('div');
    t.className = 'tutorial';
    t.innerHTML = `
      <div class="tut-left"><div class="tut-joy"><i></i></div><div class="tut-hand">${I.hand}</div><b>DRAG TO RUN</b></div>
      <div class="tut-right"><div class="tut-hand tap">${I.hand}</div><b>TAP TO JUMP</b></div>`;
    this.root.appendChild(t);
    setTimeout(() => t.classList.add('out'), 4600);
    setTimeout(() => t.remove(), 5200);
  }

  // ---------- pause ----------
  pause(run, level, cb) {
    this.clear();
    const goals = [
      [false, I.star, 'Escape the lava'],
      [false, I.clock, `Under ${fmtTime(level.par).slice(0, 4)} (now ${fmtTime(run.time).slice(0, 4)})`],
      [run.coins / Math.max(1, run.coinsTotal) >= 0.8, I.coin, `80% coins (${run.coins}/${run.coinsTotal})`],
    ];
    const el = this._el(`
      <div class="pause-wrap">
        <div class="panel pop pause-panel">
          <h2 class="heading big">PAUSED</h2>
          <button class="btn primary" data-testid="resume"><span class="bi">${I.play}</span>RESUME</button>
          <div class="btn-row">
            <button class="ibtn sky" data-testid="restart" aria-label="Restart">${I.restart}<span>Restart</span></button>
            <button class="ibtn violet" data-testid="pause-settings" aria-label="Settings">${I.gear}<span>Settings</span></button>
            <button class="ibtn danger" data-testid="quit" aria-label="Home">${I.home}<span>Home</span></button>
          </div>
        </div>
        <div class="sticky pop delay1"><b>LEVEL ${level.num} GOALS</b>${goals.map(([ok, ic, t]) => `<p class="${ok ? 'ok' : ''}">${ic} ${t}</p>`).join('')}</div>
      </div>`, 'screen dim');
    this._bind(el, {
      '[data-testid=resume]': () => cb.resume(), '[data-testid=restart]': () => cb.restart(),
      '[data-testid=pause-settings]': () => cb.settings(), '[data-testid=quit]': () => cb.quit(),
    });
  }

  // ---------- results ----------
  victory(res, cb) {
    this.clear();
    const el = this._el(`
      <div class="result pop win">
        <div class="ribbon"><span>ESCAPED!</span></div>
        <div class="res-stars">${[0, 1, 2].map((i) => `<i class="s${i}">${I.star}</i>`).join('')}</div>
        <div class="res-name">LEVEL ${res.level} · ${res.name}</div>
        <div class="res-stats">
          <div class="stat"><span class="si">${I.clock}</span><b class="rt">0:00.00</b><small>par ${fmtTime(res.par).slice(0, 4)}</small></div>
          <div class="stat"><span class="si">${I.coin}</span><b class="rc">0</b><small>of ${res.coinsTotal}</small></div>
          <div class="stat"><span class="si">${I.gem}</span><b class="rg">0</b><small>of ${res.gemsTotal}</small></div>
        </div>
        <div class="newbest ${res.newBest ? '' : 'hide'}">NEW BEST!</div>
        <div class="res-btns">
          <button class="ibtn round danger" data-testid="menu" aria-label="Home">${I.home}</button>
          <button class="ibtn round sky" data-testid="replay" aria-label="Replay">${I.restart}</button>
          ${res.hasNext ? `<button class="btn primary" data-testid="next">NEXT<span class="bi">${I.play}</span></button>` : `<button class="btn gold" data-testid="levels">ALL CLEAR!</button>`}
        </div>
      </div>`, 'screen dim result-screen');
    this._bind(el, {
      '[data-testid=next]': () => cb.next(), '[data-testid=replay]': () => cb.replay(),
      '[data-testid=menu]': () => cb.menu(), '[data-testid=levels]': () => cb.levels(),
    });
    // count up, then stamp stars one by one
    const rt = el.querySelector('.rt'), rc = el.querySelector('.rc'), rg = el.querySelector('.rg');
    const t0 = performance.now();
    const dur = 900;
    let lastTick = 0;
    const step = () => {
      if (!el.isConnected) return;
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      rt.textContent = fmtTime(res.time * e);
      rc.textContent = Math.round(res.coins * e);
      rg.textContent = Math.round(res.gems * e);
      if (performance.now() - lastTick > 70 && k < 1) { lastTick = performance.now(); this.audio.tick(); }
      if (k < 1) requestAnimationFrame(step);
    };
    this._later(() => requestAnimationFrame(step), 350);
    for (let i = 0; i < 3; i++) {
      this._later(() => {
        const s = el.querySelector('.s' + i);
        if (i < res.stars) { s.classList.add('on'); this.audio.star(i); } else s.classList.add('off');
      }, 1350 + i * 380);
    }
    if (res.newBest) this._later(() => { el.querySelector('.newbest').classList.add('show'); this.audio.best(); }, 1350 + 3 * 380 + 150);
  }

  failure(res, cb) {
    this.clear();
    const pct = Math.round(res.progress * 100);
    const tips = ['Tip: tap SPRINT before the long gaps.', 'Tip: checkpoints push the lava back when you respawn.', 'Tip: hold JUMP for a higher jump.', 'Tip: orange tiles crumble — don\'t stop on them!'];
    const el = this._el(`
      <div class="result pop lose">
        <div class="ribbon red"><span>TOO HOT!</span></div>
        <div class="res-name">LEVEL ${res.level} · ${res.name}</div>
        <div class="fail-prog"><div class="fp-track"><i style="width:0%"></i></div><b>${pct}%</b><small>of the way</small></div>
        <div class="res-stats two">
          <div class="stat"><span class="si">${I.clock}</span><b>${fmtTime(res.time)}</b></div>
          <div class="stat"><span class="si">${I.coin}</span><b>${res.coins}</b></div>
        </div>
        <p class="tip">${tips[res.level % tips.length]}</p>
        <div class="res-btns">
          <button class="ibtn round danger" data-testid="menu" aria-label="Home">${I.home}</button>
          <button class="btn primary" data-testid="retry"><span class="bi">${I.restart}</span>TRY AGAIN</button>
        </div>
      </div>`, 'screen dim result-screen');
    this._bind(el, { '[data-testid=retry]': () => cb.retry(), '[data-testid=menu]': () => cb.menu() });
    this._later(() => { el.querySelector('.fp-track i').style.width = pct + '%'; }, 300);
  }
}

export { PAR };
