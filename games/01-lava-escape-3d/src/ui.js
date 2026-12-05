import { LEVEL_COUNT, LEVEL_NAMES } from './levels.js';

export function fmtTime(t) {
  if (t === undefined || t === null) return '--:--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

// DOM-based UI layer. Every screen is rebuilt on show; handlers come from Game.
export class UI {
  constructor(root, audio) {
    this.root = root;
    this.audio = audio;
    this.screen = null;
    this.hud = null;
  }

  clear() {
    if (this.screen) this.screen.remove();
    this.screen = null;
  }

  _mk(html, cls = 'screen') {
    this.clear();
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    this.root.appendChild(el);
    this.screen = el;
    return el;
  }

  _on(el, sel, fn) {
    el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { this.audio.unlock(); this.audio.click(); fn(e, b); }));
  }

  loading() {
    this._mk('<div>LAVA ESCAPE 3D</div><div class="bar"><i></i></div>', 'loading');
  }

  mainMenu(save, h) {
    const done = save.completedCount();
    const el = this._mk(`
      <h1 class="title">LAVA ESCAPE 3D</h1>
      <div class="subtitle">The floor is lava — and it's rising. Run, jump, escape!</div>
      <div class="menu-col">
        <button class="btn big green" data-a="play" data-testid="play">▶ PLAY</button>
        <div class="menu-row">
          <button class="btn small" data-a="levels" data-testid="levels">LEVELS</button>
          <button class="btn small blue" data-a="settings" data-testid="settings">SETTINGS</button>
          <button class="btn small gray" data-a="howto" data-testid="howto">HOW TO PLAY</button>
        </div>
      </div>
      <div class="stats">🏁 ${done}/${LEVEL_COUNT} levels cleared · 🪙 ${save.data.totalCoins} coins banked</div>`, 'screen main-menu');
    this._on(el, '[data-a=play]', () => h.play());
    this._on(el, '[data-a=levels]', () => h.levels());
    this._on(el, '[data-a=settings]', () => h.settings());
    this._on(el, '[data-a=howto]', () => h.howto());
  }

  levelSelect(save, h) {
    let grid = '';
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const un = save.isUnlocked(n);
      const best = save.bestTime(n);
      const cls = !un ? 'locked' : best !== undefined ? 'done' : '';
      grid += `<button class="lvl ${cls}" data-l="${n}" data-testid="level-${n}" ${un ? '' : 'aria-disabled="true"'}>
        ${un ? `<span class="n">${n}</span><span class="t">${best !== undefined ? '⏱ ' + fmtTime(best) : LEVEL_NAMES[n - 1]}</span>` : `<span class="lock">🔒</span><span class="t">Level ${n}</span>`}
      </button>`;
    }
    const el = this._mk(`<div class="panel">
      <h2>SELECT LEVEL</h2>
      <div class="levels">${grid}</div>
      <button class="btn small gray" data-a="back" data-testid="back">◀ BACK</button>
    </div>`, 'screen dim');
    this._on(el, '[data-l]', (e, b) => {
      const n = +b.dataset.l;
      if (save.isUnlocked(n)) h.start(n);
      else { b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 200 }); }
    });
    this._on(el, '[data-a=back]', () => h.back());
  }

  settings(save, h, fromPause = false) {
    const s = save.settings;
    const seg = (key, opts) => `<span class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
    const el = this._mk(`<div class="panel">
      <h2>SETTINGS</h2>
      <div class="setting"><span>Graphics</span>${seg('graphics', [['low', 'LOW'], ['high', 'HIGH']])}</div>
      <div class="setting"><span>Music</span>${seg('music', [[true, 'ON'], [false, 'OFF']])}</div>
      <div class="setting"><span>Sound effects</span>${seg('sfx', [[true, 'ON'], [false, 'OFF']])}</div>
      <div class="setting"><span>Camera speed</span>${seg('camSens', [[0.6, 'SLOW'], [1, 'NORMAL'], [1.6, 'FAST']])}</div>
      ${fromPause ? '' : '<div class="setting"><span>Progress</span><button class="btn small gray" data-a="reset" data-testid="reset">RESET</button></div>'}
      <button class="btn small" data-a="back" data-testid="back">◀ BACK</button>
    </div>`, 'screen dim');
    el.querySelectorAll('.seg').forEach((sg) => {
      sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        this.audio.unlock();
        const k = sg.dataset.k;
        let v = b.dataset.v;
        if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v)) v = +v;
        h.change(k, v);
        sg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        this.audio.click();
      }));
    });
    this._on(el, '[data-a=back]', () => h.back());
    const rb = el.querySelector('[data-a=reset]');
    if (rb) {
      let armed = false;
      rb.addEventListener('click', () => {
        if (!armed) { armed = true; rb.textContent = 'TAP AGAIN'; rb.classList.remove('gray'); return; }
        h.reset(); rb.textContent = 'DONE ✓'; rb.disabled = true;
      });
    }
  }

  howto(h) {
    const el = this._mk(`<div class="panel">
      <h2>HOW TO PLAY</h2>
      <div class="howto">
        <b>Goal:</b> reach the golden trophy island before the rising lava catches you.<br>
        <b>Move:</b> drag on the left side (joystick). <b>Look:</b> swipe on the right side.<br>
        <b>Jump:</b> green button. <b>Sprint:</b> blue button (tap to toggle) — needed for long gaps.<br>
        <b>Orange platforms</b> crumble a moment after you land. <b>Blue</b> ones move.
        <b>Red bars</b> spin — jump over them! <b>Yellow blocks</b> push you.<br>
        <b>Checkpoints</b> (glowing pads) save your spot. You have 3 lives per run.<br>
        Collect 🪙 coins and 💎 gems (worth 5). Beat your best time!
      </div>
      <button class="btn small" data-a="back" data-testid="back">◀ BACK</button>
    </div>`, 'screen dim');
    this._on(el, '[data-a=back]', () => h.back());
  }

  pause(h) {
    const el = this._mk(`<div class="panel">
      <h2>PAUSED</h2>
      <div class="menu-col">
        <button class="btn green" data-a="resume" data-testid="resume">▶ RESUME</button>
        <button class="btn" data-a="restart" data-testid="restart">↻ RESTART</button>
        <button class="btn blue" data-a="settings" data-testid="pause-settings">SETTINGS</button>
        <button class="btn gray" data-a="quit" data-testid="quit">MAIN MENU</button>
      </div>
    </div>`, 'screen dim');
    this._on(el, '[data-a=resume]', () => h.resume());
    this._on(el, '[data-a=restart]', () => h.restart());
    this._on(el, '[data-a=settings]', () => h.settings());
    this._on(el, '[data-a=quit]', () => h.quit());
  }

  victory(r, h) {
    const el = this._mk(`<div class="panel">
      <h2>🏆 ESCAPED!</h2>
      <p>Level ${r.level} · ${r.name}</p>
      <div class="results">
        <span class="k">Time</span><span class="v">${fmtTime(r.time)} ${r.newBest ? '<span class="newbest">NEW BEST!</span>' : ''}</span>
        <span class="k">Best</span><span class="v">${fmtTime(r.best)}</span>
        <span class="k">Coins</span><span class="v">🪙 ${r.coins} / ${r.coinsTotal}</span>
        <span class="k">Gems</span><span class="v">💎 ${r.gems} / ${r.gemsTotal}</span>
        <span class="k">Lives left</span><span class="v">${'❤️'.repeat(r.lives)}</span>
      </div>
      <div class="menu-row">
        ${r.hasNext ? '<button class="btn green" data-a="next" data-testid="next">NEXT LEVEL ▶</button>' : '<button class="btn green" data-a="menu2" data-testid="finish-all">ALL LEVELS DONE! 🎉</button>'}
        <button class="btn small" data-a="replay" data-testid="replay">↻ REPLAY</button>
        <button class="btn small gray" data-a="menu" data-testid="menu">MENU</button>
      </div>
    </div>`, 'screen dim');
    this._on(el, '[data-a=next]', () => h.next());
    this._on(el, '[data-a=replay]', () => h.replay());
    this._on(el, '[data-a=menu]', () => h.menu());
    this._on(el, '[data-a=menu2]', () => h.levels());
  }

  failure(r, h) {
    const el = this._mk(`<div class="panel">
      <h2 style="color:#ff6a4a">🔥 BURNED!</h2>
      <p>The lava got you on level ${r.level}. You made it ${Math.round(r.progress * 100)}% of the way.</p>
      <div class="results">
        <span class="k">Time</span><span class="v">${fmtTime(r.time)}</span>
        <span class="k">Coins</span><span class="v">🪙 ${r.coins}</span>
      </div>
      <div class="menu-row">
        <button class="btn green" data-a="retry" data-testid="retry">↻ TRY AGAIN</button>
        <button class="btn small gray" data-a="menu" data-testid="menu">MENU</button>
      </div>
    </div>`, 'screen dim');
    this._on(el, '[data-a=retry]', () => h.retry());
    this._on(el, '[data-a=menu]', () => h.menu());
  }

  // ---------- HUD ----------
  showHud(level, onPause) {
    this.hideHud();
    const el = document.createElement('div');
    el.className = 'hud';
    const cps = level.platforms.filter((p) => p.type === 'checkpoint').map((p) => p.z / level.finishZ);
    el.innerHTML = `
      <div class="top">
        <div class="left">
          <span class="chip" data-testid="timer"><span class="ico">⏱</span><span id="hTime">0:00.00</span></span>
          <span class="chip"><span class="ico">🪙</span><span id="hCoins">0</span></span>
          <span class="chip"><span class="ico">💎</span><span id="hGems">0</span></span>
        </div>
        <div class="center">
          <div class="progress"><div class="fill" id="hProg"></div><div class="lava" id="hLava"></div>
            ${cps.map((c) => `<div class="cp" style="left:${(c * 100).toFixed(1)}%"></div>`).join('')}</div>
          <div class="lava-warn" id="hWarn">Lava rising…</div>
        </div>
        <div class="right"><span class="chip hearts" id="hLives"></span><span class="chip">L${level.num}</span></div>
      </div>
      <button class="pause-btn" data-testid="pause" aria-label="Pause">❚❚</button>`;
    this.root.appendChild(el);
    el.querySelector('.pause-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.audio.click(); onPause(); });
    this.hud = el;
    this.h = {
      time: el.querySelector('#hTime'), coins: el.querySelector('#hCoins'), gems: el.querySelector('#hGems'),
      prog: el.querySelector('#hProg'), lava: el.querySelector('#hLava'), warn: el.querySelector('#hWarn'), lives: el.querySelector('#hLives'),
    };
    this._last = {};
  }

  hideHud() { if (this.hud) this.hud.remove(); this.hud = null; }

  updateHud(s) {
    if (!this.hud) return;
    const set = (k, v, fn) => { if (this._last[k] !== v) { this._last[k] = v; fn(v); } };
    set('time', fmtTime(s.time), (v) => { this.h.time.textContent = v; });
    set('coins', `${s.coins}/${s.coinsTotal}`, (v) => { this.h.coins.textContent = v; });
    set('gems', `${s.gems}/${s.gemsTotal}`, (v) => { this.h.gems.textContent = v; });
    set('prog', Math.round(s.progress * 200), () => { this.h.prog.style.width = (s.progress * 100).toFixed(1) + '%'; });
    set('lava', Math.round(s.lavaProgress * 200), () => { this.h.lava.style.width = (Math.max(0, s.lavaProgress) * 100).toFixed(1) + '%'; });
    set('lives', s.lives, (v) => { this.h.lives.textContent = '❤️'.repeat(Math.max(0, v)) + '🖤'.repeat(Math.max(0, 3 - v)); });
    const d = s.lavaDist;
    const txt = s.lavaWaiting ? 'Lava wakes up soon…' : d < 0 ? 'IN THE LAVA!' : `Lava ${d.toFixed(1)} m below`;
    set('warn', txt, (v) => { this.h.warn.textContent = v; });
    set('hot', d < 3 && !s.lavaWaiting, (v) => this.h.warn.classList.toggle('hot', v));
  }

  toast(text, color) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    if (color) t.style.color = color;
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 1700);
  }

  flash() {
    const f = document.createElement('div');
    f.className = 'flash';
    this.root.appendChild(f);
    setTimeout(() => f.remove(), 650);
  }

  countdown(n) {
    let el = this.root.querySelector('.countdown');
    if (!el) { el = document.createElement('div'); el.className = 'countdown'; this.root.appendChild(el); }
    el.innerHTML = `<span>${n}</span>`;
    if (n === 'GO!') setTimeout(() => el.remove(), 900);
  }

  removeCountdown() { const el = this.root.querySelector('.countdown'); if (el) el.remove(); }
}
