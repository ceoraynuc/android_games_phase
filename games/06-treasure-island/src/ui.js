// Treasure Island UI: beach-shack signage and sailing kit (painted driftwood planks with rope
// lashings, a brass compass, luggage tags, a woven palm mat, a clam shell for the pearls) and a
// hand-drawn chart of the real island. Fonts: Pirata One (titles) + Fredoka (text).
import { ICONS } from './icons.js';
import { EXPEDITIONS } from './sim/levels.js';
import { heightAt } from './sim/terrain.js';

const fmt = (t) => { if (t === undefined || t === null) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const KEY_COL = { bronze: '#c9803d', silver: '#c9d3de', gold: '#ffc53d', rusty: '#a35b2c' };

// ---------- the chart (drawn from the real heightfield) ----------
const VIEW = { x0: -48, x1: 74, z0: -34, z1: 40 };
function fitView(w, h, lift) {
  const use = 1 - lift * 2;
  const sc = Math.min(w / 126, h * use / 68), zr = h / sc, xr = w / sc;
  VIEW.x0 = 12 - xr / 2; VIEW.x1 = 12 + xr / 2;
  VIEW.z1 = 3 + use / 2 * zr; VIEW.z0 = VIEW.z1 - zr;
}
let chartCache = null;
function chartBase(w, h) {
  if (chartCache && chartCache.width === w && chartCache.height === h && chartCache.lift === VIEW.lift) return chartCache;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  // sea: watercolour turquoise with hatched swells
  const g = c.createRadialGradient(w * 0.45, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.7);
  g.addColorStop(0, '#9fe3dc'); g.addColorStop(1, '#5fb9c4');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(14,77,115,0.18)'; c.lineWidth = 1.4;
  for (let y = 12; y < h; y += 18) for (let x = (y / 18 % 2) * 22; x < w; x += 44) { c.beginPath(); c.arc(x, y, 6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  // land from the heightfield
  const img = c.getImageData(0, 0, w, h), d = img.data;
  const sx = (VIEW.x1 - VIEW.x0) / w, sz = (VIEW.z1 - VIEW.z0) / h;
  const H = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = heightAt(VIEW.x0 + i * sx, VIEW.z1 - j * sz);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = H[j * w + i], k = (j * w + i) * 4;
    if (v < -0.4) { if (v > -1.4) { d[k] = d[k] * 0.7 + 170 * 0.3; d[k + 1] = d[k + 1] * 0.7 + 236 * 0.3; d[k + 2] = d[k + 2] * 0.7 + 222 * 0.3; } continue; }
    let r = 243, gg = 217, b = 164;
    if (v > 1.6) { const t = Math.min(1, (v - 1.6) / 1.2); r = 243 - t * 140; gg = 217 - t * 40; b = 164 - t * 70; }
    if (v > 5) { const t = Math.min(1, (v - 5) / 4); r -= t * 30; gg -= t * 40; b -= t * 20; }
    d[k] = r; d[k + 1] = gg; d[k + 2] = b;
  }
  c.putImageData(img, 0, 0);
  // ink contours
  c.fillStyle = 'rgba(122,86,52,0.85)';
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const v = H[j * w + i];
    for (const lv of [0, 3, 6, 9]) {
      if ((v >= lv) !== (H[j * w + i + 1] >= lv) || (v >= lv) !== (H[(j + 1) * w + i] >= lv)) { c.globalAlpha = lv === 0 ? 1 : 0.45; c.fillRect(i, j, lv === 0 ? 1.6 : 1, lv === 0 ? 1.6 : 1); }
    }
  }
  c.globalAlpha = 1;
  // compass rose
  const rx = w - 58, ry = h - 58;
  c.save(); c.translate(rx, ry); c.strokeStyle = '#7a5634'; c.fillStyle = '#7a5634'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(0, 0, 30, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 24, 0, 7); c.stroke();
  for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -38); c.lineTo(6, 0); c.lineTo(-6, 0); c.closePath(); c.fillStyle = i % 2 ? '#7a5634' : '#ff7a59'; c.fill(); }
  c.fillStyle = '#0e4d73'; c.font = '700 14px "Fredoka"'; c.textAlign = 'center'; c.fillText('N', 0, -42);
  c.restore();
  cv.lift = VIEW.lift; chartCache = cv; return cv;
}
export function toChart(x, z, w, h) { return { x: (x - VIEW.x0) / (VIEW.x1 - VIEW.x0) * w, y: (VIEW.z1 - z) / (VIEW.z1 - VIEW.z0) * h }; }
function drawChart(cv, { save, selected = 0, you = null, showRoute = true, lift = 0 }) {
  const w = cv.width, h = cv.height, c = cv.getContext('2d');
  VIEW.lift = lift; fitView(w, h, lift);
  c.drawImage(chartBase(w, h), 0, 0);
  const P = EXPEDITIONS.map((E) => toChart(E.mapX[0], E.mapX[1], w, h));
  if (showRoute) {
    c.setLineDash([4, 7]); c.lineWidth = 2.6; c.strokeStyle = 'rgba(122,86,52,0.9)'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(P[0].x, P[0].y);
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; c.quadraticCurveTo((a.x + b.x) / 2 + (i % 2 ? 30 : -30), (a.y + b.y) / 2 - 24, b.x, b.y); }
    c.stroke(); c.setLineDash([]);
  }
  EXPEDITIONS.forEach((E, i) => {
    const p = P[i], open = save ? save.isUnlocked(E.n) : true, done = save && save.data.pearls[E.n];
    const s = i === selected - 1 ? 1.35 : 1;
    c.save(); c.translate(p.x, p.y); c.scale(s, s);
    if (i === selected - 1) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); }
    c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = open ? (done ? '#2e9e5b' : '#e8402c') : 'rgba(122,86,52,0.55)';
    c.beginPath(); c.moveTo(-11, -11); c.lineTo(11, 11); c.moveTo(11, -11); c.lineTo(-11, 11); c.stroke();
    c.restore();
    c.font = '400 19px "Pirata One"'; c.textAlign = 'center'; c.fillStyle = open ? '#0e4d73' : 'rgba(14,77,115,0.5)';
    c.fillText(E.name, p.x, p.y + 30 * s);
  });
  if (you) {
    const p = toChart(you.x, you.z, w, h);
    c.fillStyle = '#ff7a59'; c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.beginPath(); c.arc(p.x, p.y, 8, 0, 7); c.fill(); c.stroke();
    c.font = '600 13px "Fredoka"'; c.fillStyle = '#0e4d73'; c.fillText('You', p.x, p.y - 14);
  }
}

export class UI {
  constructor(root, audio) {
    this.root = root; this.audio = audio; this.game = null; this.layer = null; this.hudEl = null; this.sub = null;
  }
  bind(game) { this.game = game; }
  tap(el, fn) {
    el.addEventListener('click', (e) => { e.preventDefault(); this.audio.unlock(); this.audio.play('ui'); fn(e); });
  }
  clear() { this.root.querySelectorAll('.scr, .hud, .toastbox, .result, .clothes').forEach((n) => n.remove()); this.hudEl = null; this.sub = null; }
  screen(cls, html) { const d = document.createElement('div'); d.className = 'scr ' + cls; d.innerHTML = html; this.root.appendChild(d); return d; }

  // ---------- splash ----------
  loading() {
    const d = document.createElement('div'); d.className = 'splash'; d.setAttribute('data-testid', 'splash');
    d.innerHTML = `<div class="splash-in"><div class="rose"><div class="rose-needle"></div></div><h1>Treasure Island</h1><p>Rowing to Gullwing Isle</p><div class="wake"><i></i></div></div>`;
    this.root.appendChild(d); this.splash = d;
  }
  progress(p) { if (this.splash) this.splash.querySelector('.wake i').style.width = Math.round(p * 100) + '%'; }
  hideSplash() { if (this.splash) { this.splash.classList.add('gone'); setTimeout(() => this.splash && this.splash.remove(), 700); } }

  // ---------- main menu: the arrow signpost ----------
  menu(save) {
    this.clear();
    const d = save.data, next = Math.min(4, d.unlocked), E = EXPEDITIONS[next - 1];
    const done = d.treasure;
    const s = this.screen('menu', `
      <div class="titleboard"><span class="rope l"></span><span class="rope r"></span><h1>Treasure<br>Island</h1><p>${done ? 'You found the treasure. Go back for every pearl.' : 'Three keys, one treasure, home before sunset.'}</p></div>
      <div class="purse" aria-label="Doubloons and pearls"><span class="ic">${ICONS.pouch}</span><b>${d.purse}</b><span class="pearl-mini"></span><b>${save.totalPearls()}</b><small>/12</small></div>
      <div class="signpost">
        <div class="post"></div>
        <button class="arrow a1" data-testid="play"><span class="nm">${done ? 'Sail again' : d.trips ? 'Set sail' : 'Set sail'}</span><span class="sm">${E.name}</span></button>
        <button class="arrow a2 left" data-testid="map"><span class="nm">Island chart</span><span class="sm">${Math.min(d.unlocked, 4)} of 4 open</span></button>
        <button class="arrow a3" data-testid="satchel"><span class="nm">Satchel</span><span class="sm">${d.keys.length} of 3 keys</span></button>
        <button class="arrow a4 left" data-testid="settings"><span class="nm">Settings</span></button>
      </div>`);
    this.tap(s.querySelector('[data-testid=play]'), () => this.game.start(next));
    this.tap(s.querySelector('[data-testid=map]'), () => this.chart(save));
    this.tap(s.querySelector('[data-testid=satchel]'), () => this.satchel(null, save));
    this.tap(s.querySelector('[data-testid=settings]'), () => this.settings(save, () => this.menu(save)));
    this.sub = null;
  }
  back() {
    if (this.sub) { const f = this.sub; this.sub = null; f(); return true; }
    return false;
  }

  // ---------- level select: the chart ----------
  chart(save, sel = null) {
    this.clear();
    let selected = sel || Math.min(4, save.data.unlocked);
    const s = this.screen('chartscr', `
      <canvas class="chart" width="800" height="400" aria-label="Chart of Gullwing Isle"></canvas>
      <button class="tagbtn backtag" data-testid="back">${ICONS.back}<span>Beach</span></button>
      <h2 class="charttitle">Gullwing Isle</h2>
      <div class="luggage" data-testid="exp-card"></div>`);
    const cv = s.querySelector('canvas');
    const fit = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width); cv.height = Math.round(r.height); drawChart(cv, { save, selected, lift: 0.17 }); };
    requestAnimationFrame(fit);
    const card = s.querySelector('.luggage');
    const render = () => {
      const E = EXPEDITIONS[selected - 1], open = save.isUnlocked(E.n), d = save.data;
      const pearls = d.pearls[E.n] || 0;
      card.innerHTML = `<span class="hole"></span>
        <div class="lg-n">${E.n}</div>
        <div class="lg-t"><h3>${E.name}</h3><p>${E.sub}</p></div>
        <div class="lg-s"><div class="clam-mini">${[1, 2, 3].map((k) => `<i class="${k <= pearls ? 'on' : ''}"></i>`).join('')}</div><small>Best ${fmt(d.best[E.n])}</small></div>
        ${open ? '<button class="sailbtn" data-testid="sail">' + ICONS.sail + '<span>Set sail</span></button>' : '<div class="lockedtag">' + ICONS.lock + '<span>Finish ' + EXPEDITIONS[E.n - 2].name + ' first</span></div>'}`;
      const b = card.querySelector('[data-testid=sail]');
      if (b) this.tap(b, () => this.game.start(E.n));
      drawChart(cv, { save, selected, lift: 0.17 });
    };
    render();
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 60;
      EXPEDITIONS.forEach((E) => { const p = toChart(E.mapX[0], E.mapX[1], cv.width, cv.height); const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; best = E.n; } });
      if (best) { selected = best; this.audio.play('ui'); render(); }
    });
    this.exposeMarks = () => EXPEDITIONS.map((E) => ({ n: E.n, ...toChart(E.mapX[0], E.mapX[1], cv.width, cv.height) }));
    this.tap(s.querySelector('[data-testid=back]'), () => this.menu(save));
    this.sub = () => this.menu(save);
  }

  // ---------- satchel (menu or in-game) ----------
  satchel(island, save, body) {
    const inGame = !!island;
    if (!inGame) this.clear(); else this._overlayClear();
    const d = save.data;
    const keys = ['bronze', 'silver', 'gold'];
    const have = (k) => (island ? island.inv.has(k) : false) || d.keys.includes(k);
    const s = this.screen('mat' + (inGame ? ' over' : ''), `
      <div class="weave">
        <h2>Satchel</h2>
        <div class="matgrid">
          <div class="slots">${keys.map((k) => `<div class="slot ${have(k) ? 'has' : ''}" style="--kc:${KEY_COL[k]}">${ICONS.key}<span>${k[0].toUpperCase() + k.slice(1)} key</span></div>`).join('')}
            ${island && island.inv.has('rusty') ? `<div class="slot has" style="--kc:${KEY_COL.rusty}">${ICONS.key}<span>Rusty key</span></div>` : ''}
            ${island && island.inv.has('chart') ? `<div class="slot has">${ICONS.chart}<span>Torn chart</span></div>` : ''}
            <div class="slot has coinslot">${ICONS.coin}<span>${inGame ? island.coinsTaken + ' of ' + island.coinTotal + ' here' : d.purse + ' doubloons'}</span></div>
          </div>
          <canvas class="chart small" width="420" height="220"></canvas>
        </div>
        <button class="tagbtn closetag" data-testid="back">${inGame ? ICONS.replay : ICONS.back}<span>${inGame ? 'Back to the island' : 'Beach'}</span></button>
      </div>`);
    const cv = s.querySelector('canvas');
    requestAnimationFrame(() => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width); cv.height = Math.round(r.height); drawChart(cv, { save, selected: island ? island.n : 0, you: body ? body.pos : null, showRoute: !inGame, lift: 0 }); });
    const close = () => { if (inGame) { s.remove(); this.game.resume(); } else this.menu(save); };
    this.tap(s.querySelector('[data-testid=back]'), close);
    this.sub = close;
  }

  // ---------- settings ----------
  settings(save, onBack, over = false) {
    if (!over) this.clear(); else this._overlayClear();
    const S = save.settings;
    const opt = (k, vals, labels) => `<div class="opts" data-k="${k}">${vals.map((v, i) => `<button data-val="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${labels[i]}</button>`).join('')}</div>`;
    const s = this.screen('mat settingsmat' + (over ? ' over' : ''), `
      <div class="weave">
        <h2>Settings</h2>
        <div class="setrows">
          <label>Graphics</label>${opt('graphics', ['auto', 'low', 'medium', 'high'], ['Auto', 'Low', 'Medium', 'High'])}
          <label>Music</label>${opt('music', [true, false], ['On', 'Off'])}
          <label>Sound</label>${opt('sfx', [true, false], ['On', 'Off'])}
          <label>Vibration</label>${opt('haptics', [true, false], ['On', 'Off'])}
          <label>Buttons</label>${opt('ctlSize', [0.85, 1, 1.15], ['Small', 'Normal', 'Big'])}
          <label>Look speed</label>${opt('camSens', [0.7, 1, 1.4], ['Slow', 'Normal', 'Fast'])}
        </div>
        <p class="note">Auto starts on Medium and steps down if your phone struggles. Shadows (High) apply after a restart.</p>
        <button class="tagbtn closetag" data-testid="back">${ICONS.back}<span>Done</span></button>
      </div>`);
    s.querySelectorAll('.opts').forEach((o) => o.querySelectorAll('button').forEach((b) => this.tap(b, () => {
      const k = o.dataset.k; let v = b.dataset.val;
      if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v)) v = +v;
      save.setSetting(k, v);
      o.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      if (k === 'graphics') { this.game.autoMode = v === 'auto'; this.game.setQuality(v === 'auto' ? 'medium' : v); }
      if (k === 'music' || k === 'sfx') this.audio.applySettings();
      if (k === 'ctlSize') this.game.controls.setLayout(v, save.settings.ctlAlpha);
    })));
    this.tap(s.querySelector('[data-testid=back]'), () => { if (over) s.remove(); onBack(); });
    this.sub = () => { if (over) s.remove(); onBack(); };
  }

  // ---------- intro / tutorial ----------
  intro(E) {
    this.clear();
    const s = this.screen('introscr', `
      <div class="introbanner"><small>Expedition ${E.n} of 4</small><h2>${E.name}</h2><p>${E.sub}</p></div>
      <button class="tagbtn skiptag" data-testid="skip"><span>Skip</span>${ICONS.back.replace('M19 7L9 16l10 9', 'M13 7l10 9-10 9')}</button>`);
    this.tap(s.querySelector('[data-testid=skip]'), () => this.game.skipIntro());
  }
  tutorial() {
    const s = document.createElement('div'); s.className = 'clothes'; s.setAttribute('data-testid', 'tutorial');
    s.innerHTML = `<div class="line"></div>
      <div class="card c1"><span class="peg"></span><div class="pic joy"><i></i></div><h4>Walk</h4><p>Drag on the left</p></div>
      <div class="card c2"><span class="peg"></span><div class="pic swipe"><i></i></div><h4>Look</h4><p>Swipe on the right</p></div>
      <div class="card c3"><span class="peg"></span><div class="pic jumpp">${ICONS.back.replace('M19 7L9 16l10 9', 'M7 19l9-10 9 10')}</div><h4>Jump</h4><p>Coral float</p></div>
      <div class="card c4"><span class="peg"></span><div class="pic grabp">Grab</div><h4>Grab</h4><p>Lights up near things</p></div>
      <div class="card c5"><span class="peg"></span><div class="pic sunp"></div><h4>Sunset</h4><p>Finish before dark</p></div>
      <button class="sailbtn okbtn" data-testid="tutorial-ok">${ICONS.sail}<span>Let's go</span></button>`;
    this.root.appendChild(s);
    this.tap(s.querySelector('[data-testid=tutorial-ok]'), () => { s.remove(); this.game.tutorialDone(); });
  }

  // ---------- HUD ----------
  hudShow(E, island, keep = false) {
    this._overlayClear();
    if (keep && this.hudEl) return;
    this.root.querySelectorAll('.scr, .hud, .result').forEach((n) => n.remove());
    const h = document.createElement('div'); h.className = 'hud';
    h.innerHTML = `
      <div class="compass" aria-hidden="true"><div class="dial"><b>N</b></div><div class="needle"></div><div class="cap"></div></div>
      <div class="qtag" data-testid="quest"><span class="hole"></span><small class="qstep"></small><span class="qtext"></span><em class="qdist"></em></div>
      <div class="sunarc" aria-label="Time until sunset"><svg viewBox="0 0 200 60"><path class="track" d="" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="4" stroke-dasharray="2 7" stroke-linecap="round"/><path class="gold" d="" fill="none" stroke="#ffc53d" stroke-width="5" stroke-linecap="round"/><line x1="0" y1="56" x2="200" y2="56" stroke="#0e4d73" stroke-width="3"/></svg><i class="sun"></i></div>
      <div class="rings"></div>
      <div class="pouchc"><span class="ic">${ICONS.coin}</span><b class="cn">0</b><small class="ct"></small></div>
      <button class="hudbtn satchelbtn" data-testid="satchel-btn" aria-label="Satchel">${ICONS.satchel}</button>
      <button class="hudbtn pausebtn" data-testid="pause" aria-label="Pause">${ICONS.pause}</button>
      <div class="toastbox"></div>`;
    this.root.appendChild(h);
    this.hudEl = h;
    this.h = { needle: h.querySelector('.needle'), dial: h.querySelector('.dial'), qtext: h.querySelector('.qtext'), qstep: h.querySelector('.qstep'), qdist: h.querySelector('.qdist'), sun: h.querySelector('.sun'), gold: h.querySelector('.gold'), rings: h.querySelector('.rings'), cn: h.querySelector('.cn'), ct: h.querySelector('.ct'), qtag: h.querySelector('.qtag'), toast: h.querySelector('.toastbox') };
    this._last = {};
    const pb = h.querySelector('[data-testid=pause]');
    pb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.audio.play('ui'); this.game.pause(); });
    const sb = h.querySelector('[data-testid=satchel-btn]');
    sb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.audio.play('ui'); this.game.openSatchel(); });
    // golden hour arc
    const g = this.game.def.golden / this.game.def.sunset;
    this.h.gold.setAttribute('d', arcPath(0, g));
    h.querySelector('.track').setAttribute('d', arcPath(0, 1));
  }
  hud(d) {
    if (!this.hudEl) return;
    const L = this._last, h = this.h;
    h.needle.style.transform = `rotate(${d.needle}rad)`;
    if (L.quest !== d.quest) { h.qtext.textContent = d.quest; h.qstep.textContent = `${Math.min(d.qIdx + 1, d.qTotal)}/${d.qTotal}`; L.quest = d.quest; }
    const dm = d.dist > 6 ? Math.round(d.dist) + ' m' : 'here';
    if (L.dm !== dm) { h.qdist.textContent = dm; L.dm = dm; }
    const a = Math.PI * (1 - d.sunT);
    h.sun.style.transform = `translate(${100 + Math.cos(a) * 90 - 11}px, ${56 - Math.sin(a) * 50 - 11}px)`;
    h.sun.classList.toggle('low', d.sunT > 0.75);
    if (L.lives !== d.lives) { h.rings.innerHTML = [0, 1, 2].map((i) => `<span class="${i < d.lives ? '' : 'lost'}">${i < d.lives ? ICONS.ring : ICONS.ringLost}</span>`).join(''); L.lives = d.lives; }
    if (L.coins !== d.coins) { h.cn.textContent = d.coins; h.ct.textContent = '/' + d.coinTotal; L.coins = d.coins; }
  }
  coinPop() { if (!this.hudEl) return; const p = this.hudEl.querySelector('.pouchc'); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); }
  questDone() { if (!this.h) return; const q = this.h.qtag; q.classList.remove('flip'); void q.offsetWidth; q.classList.add('flip'); }
  hurt() { if (!this.hudEl) return; this.hudEl.classList.remove('hurt'); void this.hudEl.offsetWidth; this.hudEl.classList.add('hurt'); }
  toast(text, icon, sub) {
    if (!this.h) return;
    const t = document.createElement('div'); t.className = 'toast';
    const ic = icon === 'key' ? `<span class="ti" style="color:${KEY_COL[sub] || '#ffc53d'}">${ICONS.key}</span>` : `<span class="ti">${ICONS[icon] || ICONS.solved}</span>`;
    t.innerHTML = ic + `<span>${text}</span>`;
    this.h.toast.appendChild(t);
    while (this.h.toast.children.length > 2) this.h.toast.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2300);
    setTimeout(() => t.remove(), 2800);
  }

  _overlayClear() { this.root.querySelectorAll('.scr.over').forEach((n) => n.remove()); }

  // ---------- pause: a driftwood board on two ropes ----------
  pause(E, island, save) {
    this._overlayClear();
    const s = this.screen('pausescr over', `
      <div class="board"><span class="rope l"></span><span class="rope r"></span>
        <h2>Resting in the shade</h2>
        <p>${E.name}: ${island.quest.text}</p>
        <div class="tags">
          <button class="tagbtn big" data-testid="resume">${ICONS.sail}<span>Back to it</span></button>
          <button class="tagbtn" data-testid="pause-satchel">${ICONS.satchel}<span>Satchel</span></button>
          <button class="tagbtn" data-testid="pause-settings">${ICONS.gear}<span>Settings</span></button>
          <button class="tagbtn" data-testid="restart">${ICONS.replay}<span>Start over</span></button>
          <button class="tagbtn" data-testid="leave">${ICONS.back}<span>Leave island</span></button>
        </div>
      </div>`);
    this.tap(s.querySelector('[data-testid=resume]'), () => { s.remove(); this.game.resume(); });
    this.tap(s.querySelector('[data-testid=pause-satchel]'), () => { s.remove(); this.game.state = 'play'; this.game.openSatchel(); });
    this.tap(s.querySelector('[data-testid=pause-settings]'), () => { s.remove(); this.settings(save, () => this.pause(E, island, save), true); });
    this.tap(s.querySelector('[data-testid=restart]'), () => this.game.retry());
    this.tap(s.querySelector('[data-testid=leave]'), () => this.game.quitToMenu());
    this.sub = () => { s.remove(); this.game.resume(); };
  }

  // ---------- result: clam shell + plank ----------
  result(E, r, save) {
    this.clear();
    const win = r.win;
    const why = { sunset: 'The sun went down before you finished.', hurt: 'Out of life rings.', tide: 'The tide took your last life ring.' }[r.why] || '';
    const s = this.screen('resultscr' + (win ? ' win' : ' lose'), `
      ${win ? `<div class="clam" data-testid="clam"><div class="shell top"></div><div class="shell bot"></div><div class="pearls">${[1, 2, 3].map((k) => `<i class="p${k} ${k <= r.pearls ? 'on' : ''}"></i>`).join('')}</div></div>` : '<div class="wavebig"></div>'}
      <div class="plank resplank">
        <h2>${win ? (E.final ? 'Treasure found!' : E.name + ' done') : r.why === 'sunset' ? 'Sunset' : 'Swept away'}</h2>
        <p class="why">${win ? (E.final ? 'Kai and Pip found the treasure of Gullwing Isle.' : { 1: 'The Bronze Key is yours.', 2: 'The Silver Key is yours.', 3: 'The Gold Key is yours.' }[E.n]) : why}</p>
        <div class="log">
          <div><small>Time</small><b>${fmt(r.time)}</b>${win && r.newBest && !r.firstClear ? '<em>New best</em>' : ''}</div>
          <div><small>Doubloons</small><b>${r.coins}/${r.coinTotal}</b></div>
          <div><small>Golden hour</small><b>${fmt(E.golden)}</b></div>
          ${win ? `<div><small>Pearls</small><b>${r.pearls}/3</b></div>` : `<div><small>Life rings</small><b>${r.lives}/3</b></div>`}
        </div>
        <div class="tags">
          ${win && E.n < 4 ? '<button class="tagbtn big" data-testid="next">' + ICONS.sail + '<span>Next: ' + EXPEDITIONS[E.n].name + '</span></button>' : ''}
          ${win ? '' : '<button class="tagbtn big" data-testid="retry">' + ICONS.replay + '<span>Try again</span></button>'}
          ${win ? '<button class="tagbtn" data-testid="retry">' + ICONS.replay + '<span>Again</span></button>' : ''}
          <button class="tagbtn" data-testid="menu">${ICONS.chart}<span>Chart</span></button>
        </div>
        <p class="pearlnote">${win ? 'Pearls: finish · every doubloon · before golden hour' : ''}</p>
      </div>`);
    if (win) s.querySelectorAll('.pearls i.on').forEach((p, i) => setTimeout(() => { p.classList.add('drop'); this.audio.play('pearl', i); }, 700 + i * 420));
    const nx = s.querySelector('[data-testid=next]'); if (nx) this.tap(nx, () => this.game.next());
    this.tap(s.querySelector('[data-testid=retry]'), () => this.game.retry());
    this.tap(s.querySelector('[data-testid=menu]'), () => this.chart(save, E.n));
    this.sub = () => this.game.showMenu();
  }
}

function arcPath(a0, a1) {
  const p = (t) => { const a = Math.PI * (1 - t); return [100 + Math.cos(a) * 90, 56 - Math.sin(a) * 50]; };
  const [x0, y0] = p(a0); let d = `M${x0.toFixed(1)} ${y0.toFixed(1)}`;
  for (let i = 1; i <= 16; i++) { const [x, y] = p(a0 + (a1 - a0) * i / 16); d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
  return d;
}
