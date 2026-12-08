// DOM UI (v4, carved stone and ember): splash, main menu, the climb (level select), settings, help,
// HUD with the heat gauge, pause, results on a stele, intro letterbox, chapter cards, story subtitles.
import { LEVELS, LEVEL_COUNT, PAR, CHAPTERS, chapterOf } from './levels.js';

export function fmtTime(t) {
  if (t === undefined || t === null || !isFinite(t)) return '–:––';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
const short = (t) => fmtTime(t).slice(0, -3);

// engraved line icons (one stroke weight, no fills except where noted)
const svg = (body, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const I = {
  sun: svg('<circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="9.2" stroke-dasharray="2 2.2"/>', 'sun'),
  stone: svg('<path d="M12 3l4 5-4 13-4-13z"/><path d="M8 8h8"/>', 'stone'),
  idol: svg('<path d="M7 9h10v8l-2 3H9l-2-3z"/><path d="M6 9l2-5h8l2 5"/><path d="M10 13h.01M14 13h.01M11 16.5h2"/>', 'idol'),
  flame: svg('<path d="M12 3c1 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2.5 1.6-4.2 2.6-5 0 1.6.8 2.6 1.6 2.6 0-3.2-.6-5.3.8-8.1z"/>'),
  glass: svg('<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'),
  pause: svg('<path d="M9.5 7v10M14.5 7v10"/>'),
  play: svg('<path d="M8 5.5l11 6.5-11 6.5z"/>'),
  restart: svg('<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4v4h4"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/>'),
  home: svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  map: svg('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>'),
  book: svg('<path d="M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5zM19 4h-4a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4z"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .8-1 1.5v.6M12 17h.01"/>'),
  sound: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  lock: svg('<rect x="5.5" y="10.5" width="13" height="9.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
  jump: svg('<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/>'),
  sprint: svg('<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>'),
  beacon: svg('<path d="M8 21h8M9 21l1-7h4l1 7M7 14h10M12 3c.6 2 3 3 3 6a3 3 0 0 1-6 0c0-1.4 1-2.4 1.6-3 0 .9.4 1.4.9 1.4 0-1.8-.4-3 .5-4.4z"/>'),
};
export const ICONS = I;
const ROMAN = ['I', 'II', 'III'];
const marks = (n, cls = '') => `<span class="marks ${cls}">${[0, 1, 2].map((i) => `<i class="mark ${i < n ? 'lit' : ''}"></i>`).join('')}</span>`;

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

  // ---------- splash: the title, and a crack that fills with lava as the game loads ----------
  loading() {
    this.splash = document.createElement('div');
    this.splash.className = 'splash';
    this.splash.innerHTML = `
      <div class="wordmark">Lava Escape<small>The climb out of Mount Ember</small></div>
      <div class="crack"><i></i></div>
      <p>Waking the volcano…</p>`;
    this.root.appendChild(this.splash);
  }

  progress(p) { if (this.splash) this.splash.querySelector('.crack i').style.width = Math.round(p * 100) + '%'; }

  hideSplash() {
    if (!this.splash) return;
    const s = this.splash; this.splash = null;
    s.classList.add('out');
    setTimeout(() => s.remove(), 450);
  }

  // ---------- level loading veil: ash-dark cover with a smouldering ember while shaders compile ----------
  veil(on) {
    if (on) {
      if (this.veilEl) return;
      const v = document.createElement('div');
      v.className = 'veil';
      v.innerHTML = '<i class="veil-ember"></i>';
      this.root.appendChild(v);
      this.veilEl = v;
    } else if (this.veilEl) {
      const v = this.veilEl; this.veilEl = null;
      v.classList.add('out');
      setTimeout(() => v.remove(), 420);
    }
  }

  // ---------- main menu: inscription on the left, Zain and the lava on the right ----------
  mainMenu(save, cb) {
    this.clear();
    const next = cb.nextLevel;
    const L = LEVELS[next - 1];
    const ch = chapterOf(next);
    const fresh = save.completedCount() === 0;
    const muted = !save.settings.music && !save.settings.sfx;
    const el = this._el(`
      <div class="menu-col">
        <div class="menu-title settle"><div class="wordmark">Lava Escape<small>The climb out of Mount Ember</small></div><div class="rule"></div></div>
        <div class="menu-actions">
          <div class="continue settle d1">
            <button class="slab" data-testid="play">${I.play}${fresh ? 'Begin the climb' : 'Continue the climb'}</button>
            <div class="where">Chapter ${ROMAN[ch.num - 1]}, ${ch.name}<b>Level ${next}: ${L.name}</b></div>
          </div>
          <div class="menu-links settle d2">
            <button class="link" data-testid="levels">${I.map}Chapters</button>
            <button class="link" data-testid="story">${I.book}Story</button>
            <button class="link" data-testid="settings">${I.gear}Settings</button>
            <button class="link" data-testid="howto">${I.help}How to play</button>
            <button class="link" data-testid="sound" aria-label="Sound">${muted ? I.mute : I.sound}<span>${muted ? 'Sound off' : 'Sound on'}</span></button>
          </div>
        </div>
      </div>
      <div class="menu-tally settle d3">
        <span class="tally" title="Ember marks"><i class="mark lit" style="width:10px;height:10px"></i>${save.totalStars()}<small>/ ${LEVEL_COUNT * 3}</small></span>
        <span class="tally" title="Sun coins">${I.sun}${save.data.totalCoins}</span>
        <span class="tally" title="Ember idols">${I.idol}${save.relicCount()}<small>/ ${LEVEL_COUNT}</small></span>
      </div>`, 'screen menu-screen');
    this._bind(el, {
      '[data-testid=play]': () => cb.play(),
      '[data-testid=levels]': () => cb.levels(),
      '[data-testid=settings]': () => cb.settings(),
      '[data-testid=howto]': () => cb.howto(),
      '[data-testid=story]': () => cb.story(),
      '[data-testid=sound]': (e, b) => { const on = cb.toggleSound(); b.innerHTML = (on ? I.sound : I.mute) + `<span>${on ? 'Sound on' : 'Sound off'}</span>`; },
    });
  }

  // ---------- the climb: ten hexagon stones on a switchback trail per chapter ----------
  levelSelect(save, cb, chapter) {
    this.clear();
    const firstOpen = CHAPTERS.filter((c) => save.isUnlocked(c.from)).pop() || CHAPTERS[0];
    const ch = CHAPTERS[(chapter || this._lastCh || firstOpen.num) - 1];
    this._lastCh = ch.num;
    const nextOpen = (() => { for (let n = 1; n <= save.data.unlocked; n++) if (save.bestTime(n) === undefined) return n; return -1; })();
    const pos = (k) => ({ x: 6 + k * 9.8, y: (k % 2 ? 30 : 66) - k * 1.8 });
    const nodes = LEVELS.slice(ch.from - 1, ch.to).map((L, k) => {
      const n = ch.from + k;
      const open = save.isUnlocked(n);
      const best = save.bestTime(n);
      const p = pos(k);
      const name = `<span class="nname">${L.name}</span>`;
      return `<div class="node ${open ? '' : 'locked'} ${best !== undefined ? 'done' : ''} ${n === nextOpen ? 'next' : ''}" style="left:${p.x}%;top:${p.y}%">
        ${k % 2 ? name : ''}
        <button class="hexbtn" data-testid="level-${n}" ${open ? '' : 'disabled'} aria-label="Level ${n}: ${L.name}">${open ? n : I.lock}</button>
        <i class="idol-dot ${save.hasRelic(n) ? 'found' : ''}" title="Ember idol"></i>
        ${open ? marks(save.stars(n)) : ''}
        ${k % 2 ? '' : name}
        ${n % 10 === 0 ? '<span class="story-tag">Story</span>' : ''}
      </div>`;
    }).join('');
    const trail = LEVELS.slice(ch.from - 1, ch.to).map((_, k) => { const p = pos(k); return `${k ? 'L' : 'M'}${p.x} ${p.y}`; }).join(' ');
    const tabs = CHAPTERS.map((c) => {
      const open = save.isUnlocked(c.from);
      let st = 0; for (let n = c.from; n <= c.to; n++) st += save.stars(n);
      return `<button class="ch-tab ${c.num === ch.num ? 'on' : ''} ${open ? '' : 'locked'}" data-ch="${c.num}" data-testid="chapter-${c.num}"><b>${ROMAN[c.num - 1]}</b><span>${c.name}</span><span class="muted">${open ? `${st} / 30 marks` : 'Locked'}</span></button>`;
    }).join('');
    const el = this._el(`
      <div class="ls-top">
        <button class="hexbtn" data-testid="back" aria-label="Back">${I.back}</button>
        <h2>${ch.name}<small>Chapter ${ROMAN[ch.num - 1]}: ${ch.sub}</small></h2>
        <span class="tally">${I.idol}${save.relicCount()}<small>/ ${LEVEL_COUNT} idols</small></span>
      </div>
      <div class="ch-tabs">${tabs}</div>
      <div class="climb">
        <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${trail}" vector-effect="non-scaling-stroke"/></svg>
        ${nodes}
        ${save.isUnlocked(ch.from) ? '' : `<div class="ch-locked-note stele">Finish chapter ${ROMAN[ch.num - 2]} to open ${ch.name}.</div>`}
      </div>`, 'screen levels-screen');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.ch-tab').forEach((t) => t.addEventListener('click', () => { this.audio.click(); this.levelSelect(save, cb, Number(t.dataset.ch)); }));
    el.querySelectorAll('.node:not(.locked) .hexbtn').forEach((b) => b.addEventListener('click', () => { this.audio.click(); cb.start(Number(b.dataset.testid.split('-')[1])); }));
  }

  // ---------- story: chapter cards + cutscene subtitles ----------
  chapterCard(ch, onDone) {
    this.clear();
    const el = this._el(`
      <div class="chcard settle"><div class="num">${ROMAN[ch.num - 1]}</div><h2>${ch.name}</h2><div class="rule"></div><p>${ch.sub}</p></div>
      <button class="link skip" data-testid="skip">Continue ${I.play}</button>`, 'screen chcard-screen');
    let done = false;
    const fin = () => { if (done) return; done = true; this.clear(); onDone(); };
    this._bind(el, { '[data-testid=skip]': fin });
    el.addEventListener('click', fin);
    this.audio.whoosh();
    this._later(fin, 3600);
  }

  storyStart(onSkip, onNext) {
    this.clear();
    const el = this._el(`
      <div class="lbox top"></div><div class="lbox bot"></div>
      <div class="story-dots"></div>
      <div class="story-line"><div class="who"></div><p class="txt"></p><p class="ur" dir="rtl" lang="ur"></p></div>
      <button class="link skip" data-testid="skip">Skip ${I.play}</button>`, 'screen story-screen');
    this._bind(el, { '[data-testid=skip]': () => onSkip() });
    el.addEventListener('click', () => onNext());
    this.storyEl = el;
  }

  storyLine(who, text, ur, i, n) {
    const el = this.storyEl; if (!el) return;
    const box = el.querySelector('.story-line');
    box.classList.remove('show'); void box.offsetWidth;
    box.classList.toggle('narr', !(who && who.name));
    box.classList.toggle('end', i === n - 1 && !(who && who.name));
    el.querySelector('.who').innerHTML = who && who.name ? `<i style="background:${who.color};box-shadow:0 0 0 1px ${who.acc}"></i>${who.name}` : '';
    el.querySelector('.txt').textContent = text;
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
    const tog = (k, label) => `<button class="toggle ${s[k] ? 'on' : ''}" data-k="${k}" aria-label="${label}"><i></i></button>`;
    const tierNote = () => (s.graphics === 'auto' ? `Auto picks the best smooth setting (now ${cb.tier ? cb.tier() : 'medium'})` : 'Lower it if the game stutters');
    const el = this._el(`
      <div class="stele settings-panel settle">
        <div class="panel-head"><button class="hexbtn" data-testid="back" aria-label="Back">${I.back}</button><h2>Settings</h2></div>
        <div class="set-grid">
          <div class="set-row"><span>Graphics<small class="tier-note">${tierNote()}</small></span>${seg('graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Med'], ['high', 'High']])}</div>
          <div class="set-row"><span>Music</span>${tog('music', 'Music')}</div>
          <div class="set-row"><span>Camera speed</span>${seg('camSens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']])}</div>
          <div class="set-row"><span>Sound effects</span>${tog('sfx', 'Sound effects')}</div>
          <div class="set-row"><span>Button size</span>${seg('ctlSize', [[0.85, 'S'], [1, 'M'], [1.2, 'L']])}</div>
          <div class="set-row"><span>Vibration</span>${tog('haptics', 'Vibration')}</div>
          <div class="set-row"><span>Button opacity</span>${seg('ctlAlpha', [[0.55, '55%'], [0.8, '80%'], [1, '100%']])}</div>
          ${fromPause ? '' : '<div class="set-row"><span>Progress<small>Clears levels, marks and idols</small></span><button class="link reset" data-testid="reset">Erase progress</button></div>'}
        </div>
      </div>`, 'screen dim center');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
    el.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      this.audio.click();
      sg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      const k = sg.dataset.k; let v = b.dataset.v;
      if (k !== 'graphics') v = Number(v);
      cb.change(k, v);
      if (k === 'graphics') el.querySelector('.tier-note').textContent = tierNote();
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
      if (rb.dataset.armed) { cb.reset(); rb.textContent = 'Progress erased'; rb.disabled = true; return; }
      rb.dataset.armed = '1'; rb.textContent = 'Tap again to erase';
    });
  }

  // ---------- how to play ----------
  howto(cb) {
    this.clear();
    const el = this._el(`
      <div class="stele howto-panel settle">
        <div class="panel-head"><button class="hexbtn" data-testid="back" aria-label="Back">${I.back}</button><h2>How to play</h2></div>
        <div class="how-grid">
          <div class="how"><span class="hexbtn">${I.map}</span><b>Move</b>Drag anywhere on the left half</div>
          <div class="how"><span class="hexbtn">${I.jump}</span><b>Jump</b>Hold longer to jump higher</div>
          <div class="how"><span class="hexbtn">${I.sprint}</span><b>Sprint</b>Tap before long gaps</div>
          <div class="how"><span class="hexbtn">${I.restart}</span><b>Look</b>Swipe on the right half</div>
        </div>
        <div class="rule"></div>
        <div class="legend">
          <span><i style="background:#2a1a14;box-shadow:0 0 6px #ff6a20"></i><span><b>Glowing crust</b>Cracks, then falls</span></span>
          <span><i style="background:#9a8f80;box-shadow:0 0 6px #e8d35c"></i><span><b>Rune stones</b>Drift, lift and slide</span></span>
          <span><i style="background:#bdb5aa"></i><span><b>Pumice</b>Sinks while you stand on it</span></span>
          <span><i style="background:#e8d35c"></i><span><b>Steam vent</b>Launches you up</span></span>
          <span><i style="background:#9a7040;box-shadow:0 0 6px #ff5a1f"></i><span><b>Sweeper</b>Hop the bronze beam</span></span>
          <span><i style="background:#cfc3b2"></i><span><b>Ram</b>Slip past behind it</span></span>
          <span><i style="background:#ffb347"></i><span><b>Waystone</b>Light it to save your place</span></span>
          <span><i style="background:#e8d35c;box-shadow:0 0 6px #e8d35c"></i><span><b>Ember idol</b>One hidden on every level</span></span>
        </div>
      </div>`, 'screen dim center');
    this._bind(el, { '[data-testid=back]': () => cb.back() });
  }

  // ---------- HUD ----------
  showHud(level, onPause) {
    this.hideHud();
    const h = document.createElement('div');
    h.className = 'hud';
    const span = level.finishY - level.lavaStart;
    const cps = level.platforms.filter((p) => p.type === 'checkpoint').map((p) => `<i class="cp" style="bottom:${(((p.y + p.h / 2) - level.lavaStart) / span * 100).toFixed(1)}%"></i>`).join('');
    h.innerHTML = `
      <div class="gauge"><div class="lava"></div>${cps}</div>
      <div class="gauge-me"></div>
      <div class="hud-level">${level.name}<small>Level ${level.num}</small></div>
      <div class="hud-right">
        <span class="val timer">${I.glass}<b class="tv">0:00</b></span>
        <span class="val coinv">${I.sun}<b class="cv">0</b></span>
        <span class="val gemv">${I.stone}<b class="gv">0</b></span>
        ${level.relic ? `<span class="val idol-slot">${I.idol}</span>` : ''}
        <span class="lives">${[0, 1, 2].map(() => I.flame).join('')}</span>
        <button class="hexbtn pause-btn" data-testid="pause" aria-label="Pause">${I.pause}</button>
      </div>
      <div class="danger-vig"></div>
      <div class="hintbar"></div>
      <div class="popups"></div>`;
    this.root.appendChild(h);
    this.hud = h;
    h.querySelector('.pause-btn').addEventListener('click', (e) => { e.stopPropagation(); this.audio.click(); onPause(); });
    const g = h.querySelector('.gauge');
    this.hudEls = {
      tv: h.querySelector('.tv'), cv: h.querySelector('.cv'), gv: h.querySelector('.gv'), coinv: h.querySelector('.coinv'), gemv: h.querySelector('.gemv'),
      lava: h.querySelector('.gauge .lava'), me: h.querySelector('.gauge-me'), gauge: g, lives: h.querySelectorAll('.lives .ico'), idol: h.querySelector('.idol-slot'),
      danger: h.querySelector('.danger-vig'), hint: h.querySelector('.hintbar'), popups: h.querySelector('.popups'), timer: h.querySelector('.timer'),
    };
    this._last = {};
  }

  hideHud() { if (this.hud) { this.hud.remove(); this.hud = null; } }

  updateHud(d) {
    if (!this.hud) return;
    const E = this.hudEls, last = this._last;
    const ts = short(d.time);
    if (last.ts !== ts) { E.tv.textContent = ts; last.ts = ts; }
    E.timer.classList.toggle('over', d.time > d.par);
    if (last.coins !== d.coins) { E.cv.textContent = d.coins; if (last.coins !== undefined) this._bump(E.coinv); last.coins = d.coins; }
    if (last.gems !== d.gems) { E.gv.textContent = d.gems; if (last.gems !== undefined) this._bump(E.gemv); last.gems = d.gems; }
    if (E.idol && last.relic !== d.relic) { E.idol.classList.toggle('found', !!d.relic); last.relic = d.relic; }
    const gh = E.gauge.clientHeight || 160, gt = E.gauge.offsetTop;
    E.lava.style.height = (d.lavaProgress * 100).toFixed(1) + '%';
    E.me.style.top = (gt + gh * (1 - d.heroProgress) - 7).toFixed(0) + 'px';
    if (last.lives !== d.lives) { E.lives.forEach((ic, i) => ic.classList.toggle('lost', i >= d.lives)); last.lives = d.lives; }
    const dz = Math.max(0, Math.min(1, 1 - (d.lavaDist - 1.2) / 4));
    E.danger.style.opacity = (dz * (0.75 + 0.25 * Math.sin(performance.now() / 140))).toFixed(2);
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
    b.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    this.root.appendChild(b);
    setTimeout(() => b.classList.add('out'), 1900);
    setTimeout(() => b.remove(), 2400);
  }

  toast(text, cls = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    t.textContent = text;
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  countdown(text) {
    if (this.countEl) this.countEl.remove();
    const c = document.createElement('div');
    c.className = 'count ' + (text === 'Go' ? 'go' : '');
    c.textContent = text;
    this.root.appendChild(c);
    this.countEl = c;
    if (text === 'Go') setTimeout(() => { if (this.countEl === c) { c.remove(); this.countEl = null; } }, 700);
  }
  removeCountdown() { if (this.countEl) { this.countEl.remove(); this.countEl = null; } }

  flash(cls = '') {
    const f = document.createElement('div');
    f.className = 'flash ' + cls;
    this.root.appendChild(f);
    setTimeout(() => f.remove(), 600);
  }

  // ---------- intro: letterboxed flyover, title card, goals ----------
  intro(level, onSkip) {
    this.clear();
    const el = this._el(`
      <div class="lbox top"></div><div class="lbox bot"></div>
      <div class="intro-title settle"><small>Level ${level.num}, chapter ${ROMAN[(level.chapter || 1) - 1]}</small><b>${level.name}</b><span>${level.tag}</span></div>
      <div class="intro-goals settle d2"><div><i class="mark lit"></i>Reach the beacon</div><div><i class="mark"></i>Under ${short(level.par)}</div><div><i class="mark"></i>Most of the sun coins</div></div>
      <div class="subtitle"><span></span></div>
      <button class="link skip" data-testid="skip">Skip ${I.play}</button>`, 'screen intro-screen');
    this._bind(el, { '[data-testid=skip]': () => onSkip() });
    this.subEl = el.querySelector('.subtitle span');
  }
  subtitle(text) { if (this.subEl) { this.subEl.textContent = text; this.subEl.parentElement.classList.toggle('show', !!text); } }

  tutorial() {
    const t = document.createElement('div');
    t.className = 'tutorial';
    t.innerHTML = `
      <div class="tut-left"><div class="tut-ring"></div>Drag to run</div>
      <div class="tut-right"><div class="tut-tap"></div>Tap to jump</div>`;
    this.root.appendChild(t);
    setTimeout(() => t.classList.add('out'), 4600);
    setTimeout(() => t.remove(), 5200);
  }

  // ---------- pause ----------
  pause(run, level, cb) {
    this.clear();
    const goals = [
      [false, 'Reach the beacon'],
      [run.time <= level.par, `Under ${short(level.par)} (now ${short(run.time)})`],
      [run.coins / Math.max(1, run.coinsTotal) >= 0.8, `Sun coins ${run.coins} of ${run.coinsTotal} (need ${Math.ceil(run.coinsTotal * 0.8)})`],
    ];
    if (run.hasRelic) goals.push([!!run.relic, run.relic ? 'Ember idol found' : 'Ember idol hidden somewhere off the path']);
    const el = this._el(`
      <div class="stele pause-panel settle">
        <div>
          <h2>Paused</h2>
          <div class="pause-actions">
            <button class="slab" data-testid="resume">${I.play}Resume</button>
            <button class="link" data-testid="restart">${I.restart}Restart level</button>
            <button class="link" data-testid="pause-settings">${I.gear}Settings</button>
            <button class="link" data-testid="quit">${I.home}Leave to menu</button>
          </div>
        </div>
        <div>
          <div class="goals-title">${level.name}</div>
          <ul class="goals">${goals.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}"><i class="mark ${ok ? 'lit' : ''}"></i>${t}</li>`).join('')}</ul>
        </div>
      </div>`, 'screen dim center');
    this._bind(el, {
      '[data-testid=resume]': () => cb.resume(), '[data-testid=restart]': () => cb.restart(),
      '[data-testid=pause-settings]': () => cb.settings(), '[data-testid=quit]': () => cb.quit(),
    });
  }

  // ---------- results: a stele on the right, Zain at the lit beacon on the left ----------
  victory(res, cb) {
    this.clear();
    const el = this._el(`
      <div class="stele result-stele settle">
        <h2>Escaped</h2>
        <div class="lvl">Level ${res.level}<br><b>${res.name}</b></div>
        ${marks(0, 'big')}
        <ul class="ledger">
          <li><span>Time</span><b class="rt">0:00.00<small>par ${short(res.par)}</small></b></li>
          <li><span>Sun coins</span><b><span class="rc">0</span><small>of ${res.coinsTotal}</small></b></li>
          <li><span>Heartstones</span><b><span class="rg">0</span><small>of ${res.gemsTotal}</small></b></li>
          ${res.hasRelic ? `<li class="${res.relic ? 'yes' : ''}"><span>Ember idol</span><b>${res.relic ? 'Found' : 'Still hidden'}</b></li>` : ''}
        </ul>
        <div class="newbest">New best time</div>
        <div class="res-actions">
          ${res.hasNext ? `<button class="slab" data-testid="next">Next level ${I.play}</button>` : `<button class="slab" data-testid="levels">All chapters</button>`}
          <button class="link" data-testid="replay">${I.restart}Replay</button>
          <button class="link" data-testid="menu">${I.home}Menu</button>
        </div>
      </div>`, 'screen result-screen');
    this._bind(el, {
      '[data-testid=next]': () => cb.next(), '[data-testid=replay]': () => cb.replay(),
      '[data-testid=menu]': () => cb.menu(), '[data-testid=levels]': () => cb.levels(),
    });
    const rt = el.querySelector('.rt'), rc = el.querySelector('.rc'), rg = el.querySelector('.rg');
    const parSmall = `<small>par ${short(res.par)}</small>`;
    const t0 = performance.now() + 300, dur = 900;
    let lastTick = 0;
    const step = () => {
      if (!el.isConnected) return;
      const k = Math.max(0, Math.min(1, (performance.now() - t0) / dur));
      const e = 1 - Math.pow(1 - k, 3);
      rt.innerHTML = fmtTime(res.time * e) + parSmall;
      rc.textContent = Math.round(res.coins * e);
      rg.textContent = Math.round(res.gems * e);
      if (performance.now() - lastTick > 80 && k > 0 && k < 1) { lastTick = performance.now(); this.audio.tick(); }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    const M = el.querySelectorAll('.marks.big .mark');
    for (let i = 0; i < 3; i++) {
      this._later(() => { if (i < res.stars) { M[i].classList.add('lit', 'ignite'); this.audio.star(i); } }, 1300 + i * 420);
    }
    if (res.newBest) this._later(() => { el.querySelector('.newbest').classList.add('show'); this.audio.best(); }, 1300 + 3 * 420 + 150);
  }

  failure(res, cb) {
    this.clear();
    const pct = Math.round(res.progress * 100);
    const tips = [
      'Sprint before the long gaps, then jump right at the edge.',
      'A lit waystone pushes the lava back when you return to it.',
      'Hold jump for a higher jump; tap it for a short hop.',
      'Glowing crust cracks a moment after you land. Keep moving.',
      'Bronze sweepers glow on the side that is coming at you.',
    ];
    const el = this._el(`
      <div class="stele result-stele lose settle">
        <h2>The lava took you</h2>
        <div class="lvl">Level ${res.level}<br><b>${res.name}</b></div>
        <div class="climbbar"><i></i></div>
        <div class="muted" style="font-size:13.5px">You climbed ${pct}% of the way</div>
        <ul class="ledger">
          <li><span>Time</span><b>${fmtTime(res.time)}</b></li>
          <li><span>Sun coins</span><b>${res.coins}</b></li>
        </ul>
        <p class="tip">${tips[res.level % tips.length]}</p>
        <div class="res-actions">
          <button class="slab" data-testid="retry">${I.restart}Try again</button>
          <button class="link" data-testid="menu">${I.home}Menu</button>
        </div>
      </div>`, 'screen result-screen');
    this._bind(el, { '[data-testid=retry]': () => cb.retry(), '[data-testid=menu]': () => cb.menu() });
    this._later(() => { el.querySelector('.climbbar i').style.width = pct + '%'; }, 300);
  }
}

export { PAR };
