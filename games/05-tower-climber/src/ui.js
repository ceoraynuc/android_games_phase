// Tower Climber UI: heraldry. Everything is cloth that hangs (swallowtail banners on gilded rods),
// shields and red wax seals. Written from scratch for this game.
import { ICONS, sealsRow, SHIELD_PATH } from './icons.js';
import { FLOORS } from './sim/levels.js';
import { SKINS } from './world/squire.js';

const fmt = (t) => { if (t === undefined || t === null) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sealBtn = (label, testid, extra = '') => `<button class="wax" data-testid="${testid}" ${extra}><span class="wax-disc">${ICONS.seal}</span><span class="wax-label">${label}</span></button>`;

export class UI {
  constructor(root, audio) {
    this.root = root; this.audio = audio; this.game = null; this.screen = null;
    this.layer = document.createElement('div'); this.layer.className = 'layer'; root.appendChild(this.layer);
    this.over = document.createElement('div'); this.over.className = 'over'; root.appendChild(this.over);
    this.fx = document.createElement('div'); this.fx.className = 'fxlayer'; root.appendChild(this.fx);
    root.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) this.audio.play('tap', { p: Math.floor(Math.random() * 3) * 2 }); });
  }
  bind(game) { this.game = game; }

  // ---------- splash ----------
  loading() {
    this.splash = document.createElement('div');
    this.splash.className = 'splash';
    this.splash.innerHTML = `
      <div class="splash-cloth">
        <svg class="splash-charge" viewBox="0 0 100 120" aria-hidden="true"><path d="M30 110 V40 H24 V22 H33 V30 H41 V22 H50 V30 H59 V22 H67 V30 H76 V22 H76 V40 H70 V110 Z" /><path d="M44 110 V92 A6 6 0 0 1 56 92 V110 Z" class="door"/></svg>
        <h1>Tower Climber</h1>
        <p>The Skyward Keep</p>
        <div class="thread"><i></i></div>
      </div>`;
    this.root.appendChild(this.splash);
  }
  progress(p) { if (this.splash) this.splash.querySelector('.thread i').style.width = Math.round(p * 100) + '%'; }
  hideSplash() { if (!this.splash) return; this.splash.classList.add('gone'); const s = this.splash; setTimeout(() => s.remove(), 700); this.splash = null; }

  _set(html, cls) {
    this.layer.className = 'layer ' + cls;
    this.layer.innerHTML = html;
    this.screen = cls;
  }
  hideOverlays() { this.over.innerHTML = ''; this.over.className = 'over'; }

  // ---------- main menu: the great banner ----------
  menu(d) {
    const g = this.game;
    g.menuView = 'menu';
    this.hideOverlays();
    this._set(`
      <div class="rod rod-menu"><i></i></div>
      <nav class="banner banner-menu drop">
        <div class="banner-inner">
          <h1 class="title">Tower Climber</h1>
          <p class="subtitle">Ten floors up to the Sun Cup</p>
          <div class="next-floor"><span class="nf-shield">${shieldNum(d.next)}</span><span><b>${d.cup ? 'Climb again' : 'Next climb'}</b> ${esc(d.floor.name)}</span></div>
          <ul class="menu-list">
            <li><button data-testid="floors">${ICONS.keep}<span>Floors</span><em>${d.unlocked} of 10 open</em></button></li>
            <li><button data-testid="wardrobe">${ICONS.tabard}<span>Wardrobe</span><em>${d.purse} crowns</em></button></li>
            <li><button data-testid="settings">${ICONS.settings}<span>Settings</span><em>Graphics, sound, controls</em></button></li>
          </ul>
        </div>
        ${sealBtn('Climb', 'play', 'aria-label="Climb the next floor"')}
      </nav>
      <div class="purse" aria-label="Crowns and seals">${ICONS.crownCoin}<b>${d.purse}</b><span class="purse-seals">${ICONS.seal}<b>${d.seals}</b></span></div>
      <button class="sound-tab" data-testid="sound" aria-label="Sound">${this.audio.settings.music || this.audio.settings.sfx ? ICONS.sound : ICONS.mute}</button>`, 'menu');
    const L = this.layer;
    L.querySelector('[data-testid=play]').onclick = () => g.start(d.next);
    L.querySelector('[data-testid=floors]').onclick = () => this.floors(d.next);
    L.querySelector('[data-testid=wardrobe]').onclick = () => this.wardrobe();
    L.querySelector('[data-testid=settings]').onclick = () => this.settings(() => this.menu(g.menuData()));
    L.querySelector('[data-testid=sound]').onclick = () => {
      const on = !(this.audio.settings.music || this.audio.settings.sfx);
      g.save.setSetting('music', on); g.save.setSetting('sfx', on); this.audio.applySettings();
      L.querySelector('[data-testid=sound]').innerHTML = on ? ICONS.sound : ICONS.mute;
    };
  }
  back() {
    if (this.screen === 'menu') return false;
    this.menu(this.game.menuData()); return true;
  }

  // ---------- floors: the tower elevation + a detail banner ----------
  floors(sel) {
    const g = this.game, list = g.floorsData();
    g.menuView = 'floors';
    sel = Math.min(sel, list.filter((f) => f.open).length || 1);
    const bands = list.slice().reverse().map((f) => `
      <button class="storey ${f.open ? '' : 'locked'} ${f.n === sel ? 'sel' : ''}" data-floor="${f.n}" data-testid="floor-${f.n}" aria-label="Floor ${f.n}">
        <span class="storey-shield">${shieldNum(f.n, f.open)}</span>
        <span class="storey-wall"><i class="win"></i><i class="win"></i>${f.seals ? `<span class="storey-seals">${'<i></i>'.repeat(f.seals)}</span>` : ''}</span>
        <span class="storey-name">${f.open ? esc(f.name) : 'Locked'}</span>
      </button>`).join('');
    this._set(`
      <button class="back-tab" data-testid="back" aria-label="Back">${ICONS.back}<span>Back</span></button>
      <section class="elevation">
        <div class="crown-top">${ICONS.cup}</div>
        <div class="storeys">${bands}</div>
        <div class="foot">The Gate</div>
      </section>
      <div class="rod rod-detail"><i></i></div>
      <aside class="banner banner-detail drop" id="detail"></aside>`, 'floors');
    const L = this.layer;
    L.querySelector('[data-testid=back]').onclick = () => this.menu(g.menuData());
    const show = (n) => {
      const f = list[n - 1];
      L.querySelectorAll('.storey').forEach((b) => b.classList.toggle('sel', +b.dataset.floor === n));
      const det = L.querySelector('#detail');
      det.classList.remove('drop'); void det.offsetWidth; det.classList.add('drop');
      det.innerHTML = `
        <div class="banner-inner">
          <p class="kicker">Floor ${n} of 10</p>
          <h2>${esc(f.name)}</h2>
          <p class="tag">${esc(f.tag)}</p>
          <dl class="facts">
            <div><dt>Best time</dt><dd>${fmt(f.best)}</dd></div>
            <div><dt>Par</dt><dd>${fmt(f.par)}</dd></div>
            <div><dt>Crowns found</dt><dd>${f.coins} of ${f.total}</dd></div>
          </dl>
          ${sealsRow(f.seals, 'small')}
        </div>
        ${sealBtn('Climb', 'climb', `aria-label="Climb floor ${n}"`)}`;
      det.querySelector('[data-testid=climb]').onclick = () => g.start(n);
    };
    const selEl = L.querySelector('.storey.sel'); if (selEl) selEl.scrollIntoView({ block: 'center' });
    L.querySelectorAll('.storey').forEach((b) => { b.onclick = () => { const n = +b.dataset.floor; if (list[n - 1].open) { show(n); this.audio.play('unfurl'); } else this.toast('Climb the floor below to open this one'); }; });
    show(sel);
  }

  // ---------- wardrobe: tabards on a rail ----------
  wardrobe() {
    const g = this.game, d = g.save.data;
    g.menuView = 'wardrobe';
    let sel = d.skin;
    const render = () => {
      const sk = SKINS.find((s) => s.id === sel);
      const owned = d.owned.includes(sel), worn = d.skin === sel;
      this._set(`
        <button class="back-tab" data-testid="back" aria-label="Back">${ICONS.back}<span>Back</span></button>
        <div class="purse">${ICONS.crownCoin}<b>${d.purse}</b></div>
        <section class="rail">
          <div class="rail-bar"><i></i></div>
          <div class="hangers">${SKINS.map((s) => `
            <button class="hanger ${s.id === sel ? 'sel' : ''} ${d.owned.includes(s.id) ? 'own' : ''}" data-skin="${s.id}" aria-label="${esc(s.name)}">
              <span class="hook"></span>
              <svg viewBox="0 0 60 80" class="tabard-svg"><path d="M14 4 L30 10 L46 4 L58 16 L48 24 V76 H12 V24 L2 16 Z" fill="${s.tabard}" stroke="${s.trim}" stroke-width="3"/><path d="M20 46 L30 36 L40 46" fill="none" stroke="${s.trim}" stroke-width="4"/></svg>
              <span class="hanger-name">${esc(s.name)}</span>
              <span class="hanger-price">${d.owned.includes(s.id) ? (d.skin === s.id ? 'Worn' : 'Owned') : `${ICONS.crownCoin}${s.price}`}</span>
            </button>`).join('')}</div>
          <div class="rail-info"><h2>${esc(sk.name)}</h2><p>${esc(sk.note)}. Crowns you pick up on a climb go into your purse.</p>
            ${worn ? '<p class="worn">Wren is wearing this</p>' : sealBtn(owned ? 'Wear' : `Buy ${sk.price}`, 'wear', d.purse < sk.price && !owned ? 'disabled' : '')}
          </div>
        </section>`, 'wardrobe');
      const L = this.layer;
      L.querySelector('[data-testid=back]').onclick = () => { g.setSkin(d.skin); this.menu(g.menuData()); };
      L.querySelectorAll('.hanger').forEach((b) => { b.onclick = () => { sel = b.dataset.skin; g.setSkin(sel); render(); }; });
      const w = L.querySelector('[data-testid=wear]');
      if (w) w.onclick = () => { if (g.save.buySkin(sel, sk.price)) { this.audio.play('buy'); g.setSkin(sel); render(); } else this.toast(`You need ${sk.price - d.purse} more crowns`); };
    };
    render();
  }

  // ---------- settings ----------
  settings(onBack, inPause = false) {
    const g = this.game, s = g.save.settings;
    const seg = (k, opts) => `<div class="opts" data-k="${k}">${opts.map(([v, l]) => `<button data-val="${v}" class="${String(s[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const html = `
      <div class="sheet-wrap">
        <div class="rod rod-sheet"><i></i></div>
        <section class="banner banner-sheet drop">
          <div class="banner-inner">
            <h2>Settings</h2>
            <div class="rows">
              <div class="row"><span>Graphics</span>${seg('graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>
              <div class="row"><span>Music</span>${seg('music', [[true, 'On'], [false, 'Off']])}</div>
              <div class="row"><span>Sounds</span>${seg('sfx', [[true, 'On'], [false, 'Off']])}</div>
              <div class="row"><span>Vibration</span>${seg('haptics', [[true, 'On'], [false, 'Off']])}</div>
              <div class="row"><span>Camera speed</span>${seg('camSens', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']])}</div>
              <div class="row"><span>Button size</span>${seg('ctlSize', [[0.85, 'Small'], [1, 'Normal'], [1.2, 'Large']])}</div>
              <div class="row"><span>Button look</span>${seg('ctlAlpha', [[0.6, 'See-through'], [0.9, 'Solid']])}</div>
            </div>
            ${inPause ? '' : '<button class="link-btn" data-testid="reset">Start the climb over</button>'}
          </div>
        </section>
        <button class="back-tab" data-testid="back" aria-label="Back">${ICONS.back}<span>Back</span></button>
      </div>`;
    const host = inPause ? this.over : this.layer;
    if (inPause) { this.over.className = 'over dim'; this.over.innerHTML = html; } else this._set(html, 'settings');
    host.querySelectorAll('.opts').forEach((o) => o.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const k = o.dataset.k; let v = b.dataset.val;
        if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v)) v = +v;
        g.save.setSetting(k, v);
        o.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        if (k === 'graphics') g.setQuality(v === 'auto' ? 'medium' : v, v === 'auto');
        if (k === 'music' || k === 'sfx') this.audio.applySettings();
        if (k === 'ctlSize' || k === 'ctlAlpha') g.controls.setLayout(g.save.settings.ctlSize, g.save.settings.ctlAlpha);
      };
    }));
    const rs = host.querySelector('[data-testid=reset]');
    if (rs) rs.onclick = () => { if (rs.dataset.armed) { g.save.reset(); g.setSkin('squire'); this.toast('Progress cleared'); onBack(); } else { rs.dataset.armed = 1; rs.textContent = 'Tap again to clear all floors and crowns'; } };
    host.querySelector('[data-testid=back]').onclick = onBack;
  }

  // ---------- climbing ----------
  floorTitle(n, f) {
    this._set(`
      <div class="rod rod-title"><i></i></div>
      <div class="banner banner-title drop"><div class="banner-inner"><p class="kicker">Floor ${n}</p><h2>${esc(f.name)}</h2><p class="tag">${esc(f.tag)}</p></div></div>
      <button class="skip" data-testid="skip">Skip</button>`, 'intro');
    this.layer.querySelector('[data-testid=skip]').onclick = () => this.game.skipIntro();
  }
  hideFloorTitle() { this.hud(this.game.hudData(true)); }

  hud(d) {
    this.hideOverlays();
    const cps = d.checkpoints.map((c) => `<i class="rail-flag ${c.on ? 'on' : ''}" style="bottom:${(c.at * 100).toFixed(1)}%"></i>`).join('');
    this._set(`
      <div class="hud-ribbon"><span class="hr-num">${d.floor}</span><span class="hr-name">${esc(d.name)}</span></div>
      <div class="hud-lives" aria-label="Shields left">${[0, 1, 2].map((i) => `<span class="life ${i < d.lives ? 'on' : ''}">${ICONS.heart}</span>`).join('')}</div>
      <div class="hud-stats"><span class="hs-time">${ICONS.hourglass}<b data-hud="time">${fmt(d.time)}</b></span><span class="hs-coins">${ICONS.crownCoin}<b data-hud="coins">${d.coins}</b><em>/${d.total}</em></span></div>
      <div class="hud-rail" aria-label="Progress up the floor"><span class="rail-top">${ICONS.flag}</span><div class="rail-shaft">${cps}<i class="rail-wren" data-hud="wren" style="bottom:${(d.progress * 100).toFixed(1)}%"></i></div></div>
      <button class="pause-tab" data-testid="pause" aria-label="Pause">${ICONS.pause}</button>
      <div class="hint" data-hud="hint"></div>`, 'hud');
    this.layer.querySelector('[data-testid=pause]').onclick = () => this.game.pause();
    this._hud = { time: this.layer.querySelector('[data-hud=time]'), coins: this.layer.querySelector('[data-hud=coins]'), wren: this.layer.querySelector('[data-hud=wren]'), hint: this.layer.querySelector('[data-hud=hint]'), lives: this.layer.querySelectorAll('.life'), flags: this.layer.querySelectorAll('.rail-flag') };
  }
  updateHud(d) {
    const h = this._hud; if (!h || this.screen !== 'hud') return;
    h.time.textContent = fmt(d.time);
    h.time.classList.toggle('over-par', d.time > d.par);
    h.coins.textContent = d.coins;
    h.wren.style.bottom = (d.progress * 100).toFixed(1) + '%';
    d.checkpoints.forEach((c, i) => h.flags[i] && h.flags[i].classList.toggle('on', c.on));
  }
  coinPop() { const el = this.layer.querySelector('.hs-coins'); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
  loseLife(lives) {
    const ls = this.layer.querySelectorAll('.life');
    ls.forEach((l, i) => { const was = l.classList.contains('on'); l.classList.toggle('on', i < lives); if (was && i >= lives) l.classList.add('broken'); });
  }
  hint(text) {
    const h = this._hud && this._hud.hint; if (!h) return;
    h.textContent = text; h.classList.remove('show'); void h.offsetWidth; h.classList.add('show');
    clearTimeout(this._hintT); this._hintT = setTimeout(() => h.classList.remove('show'), 4200);
  }
  floatText(x, y, text) {
    const el = document.createElement('div'); el.className = 'float'; el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    this.fx.appendChild(el); setTimeout(() => el.remove(), 900);
  }
  flash() { const el = document.createElement('div'); el.className = 'flash'; this.fx.appendChild(el); setTimeout(() => el.remove(), 600); }
  toast(text, kind = '') {
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = text;
    this.fx.appendChild(el); setTimeout(() => el.classList.add('out'), 2400); setTimeout(() => el.remove(), 3000);
  }

  tutorial(done) {
    this.over.className = 'over dim';
    this.over.innerHTML = `
      <div class="tut">
        <div class="rod rod-tut"><i></i></div>
        <section class="banner banner-tut drop"><div class="banner-inner">
          <h2>How to climb</h2>
          <div class="tut-steps">
            <figure><div class="tut-ico tut-joy"><i></i></div><figcaption>Drag on the left to run around the tower. Push up to step towards the wall and climb ladders.</figcaption></figure>
            <figure><div class="tut-ico">${ICONS.jumpShield}</div><figcaption>Tap the shield to jump. Hold it for a higher jump.</figcaption></figure>
            <figure><div class="tut-ico tut-swipe"><i></i></div><figcaption>Swipe on the right to look around. Fall three times and the climb ends.</figcaption></figure>
          </div>
        </div>${sealBtn('Got it', 'tutorial-ok')}</section>
      </div>`;
    this.over.querySelector('[data-testid=tutorial-ok]').onclick = () => { this.hideOverlays(); done(); };
  }

  pause() {
    const g = this.game;
    this.over.className = 'over dim';
    this.over.innerHTML = `
      <div class="pause-wrap">
        <div class="rod rod-pause"><i></i></div>
        <section class="banner banner-pause drop"><div class="banner-inner">
          <p class="kicker">Floor ${g.floor}</p><h2>Paused</h2>
          <ul class="menu-list">
            <li><button data-testid="pause-settings">${ICONS.settings}<span>Settings</span></button></li>
            <li><button data-testid="restart">${ICONS.retry}<span>Restart this floor</span></button></li>
            <li><button data-testid="quit">${ICONS.keep}<span>Back to the Keep</span></button></li>
          </ul>
        </div>${sealBtn('Resume', 'resume')}</section>
      </div>`;
    const O = this.over;
    O.querySelector('[data-testid=resume]').onclick = () => { this.hideOverlays(); g.resume(); };
    O.querySelector('[data-testid=restart]').onclick = () => g.restart();
    O.querySelector('[data-testid=quit]').onclick = () => g.quitToMenu();
    O.querySelector('[data-testid=pause-settings]').onclick = () => this.settings(() => this.pause(), true);
  }

  // ---------- results ----------
  result(r) {
    const g = this.game;
    this.hideOverlays();
    if (r.win) {
      const f = FLOORS[r.floor - 1];
      this._set(`
        <div class="rod rod-result"><i></i></div>
        <section class="banner banner-result drop">
          <div class="banner-inner">
            <p class="kicker">${r.last ? 'The top of the Skyward Keep' : `Floor ${r.floor} of 10`}</p>
            <h2>${r.last ? 'The Sun Cup is yours!' : `${esc(f.name)} climbed`}</h2>
            <div class="stamp">${sealsRow(r.seals, 'big stamping')}<p class="seal-key">${sealKey(r)}</p></div>
            <dl class="facts">
              <div><dt>Time</dt><dd>${fmt(r.time)} <small>par ${fmt(r.par)}</small></dd></div>
              <div><dt>Crowns</dt><dd>${r.coins} of ${r.total}</dd></div>
              <div><dt>Falls</dt><dd>${r.falls}</dd></div>
            </dl>
            ${r.newBest && r.prevBest !== undefined ? '<p class="best-ribbon">New best time</p>' : ''}
          </div>
          <div class="result-actions">
            <button class="link-btn" data-testid="menu">${ICONS.keep}<span>The Keep</span></button>
            <button class="link-btn" data-testid="retry">${ICONS.retry}<span>Again</span></button>
            ${r.last ? sealBtn('Floors', 'next') : sealBtn('Next floor', 'next')}
          </div>
        </section>`, 'result win');
      const L = this.layer;
      L.querySelector('[data-testid=next]').onclick = () => (r.last ? this.floors(10) : g.start(r.floor + 1));
      L.querySelectorAll('.stamping .sealslot.on').forEach((el, i) => setTimeout(() => { el.classList.add('pressed'); this.audio.play('seal'); }, 650 + i * 380));
    } else {
      this._set(`
        <div class="rod rod-result"><i></i></div>
        <section class="banner banner-result torn drop">
          <div class="banner-inner">
            <p class="kicker">Floor ${r.floor}</p>
            <h2>You fell three times</h2>
            <p class="tag">You got ${r.reached}% of the way up this floor. Pennants save your place, so raise them as you go.</p>
            <dl class="facts"><div><dt>Time</dt><dd>${fmt(r.time)}</dd></div><div><dt>Crowns</dt><dd>${r.coins} of ${r.total}</dd></div></dl>
          </div>
          <div class="result-actions">
            <button class="link-btn" data-testid="menu">${ICONS.keep}<span>The Keep</span></button>
            ${sealBtn('Try again', 'retry')}
          </div>
        </section>`, 'result lose');
    }
    const L = this.layer;
    L.querySelector('[data-testid=menu]').onclick = () => g.quitToMenu();
    L.querySelector('[data-testid=retry]').onclick = () => g.restart();
  }
}

function sealKey(r) {
  const miss = [];
  if (r.time > r.par) miss.push('beat par');
  if (r.falls > 0) miss.push('climb without a fall');
  return miss.length ? `For ${3 - r.seals > 1 ? 'all three' : 'the last seal'}: ${miss.join(' and ')}.` : 'All three seals: under par and no falls.';
}

function shieldNum(n, open = true) {
  return `<svg viewBox="0 0 48 48" class="shield-num ${open ? '' : 'locked'}" aria-hidden="true"><path d="${SHIELD_PATH}" class="sn-body"/><path d="${SHIELD_PATH}" class="sn-rim" fill="none"/>${open ? `<text x="24" y="30" text-anchor="middle">${n}</text>` : `<g transform="translate(12 10) scale(0.5)">${ICONS.lock.replace(/<\/?svg[^>]*>/g, '')}</g>`}</svg>`;
}
