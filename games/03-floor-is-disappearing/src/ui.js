// All 2D screens, styled as a TV party show: a test-card splash, a marquee logo and a rubber buzzer
// on the menu, audience tickets for the episode guide, a wardrobe fitting room, a control-room
// settings desk, a commercial-break pause card, broadcast HUD graphics (LIVE bug, contestant strip,
// studio clock, host lower-thirds) and a podium/replay results band with an applause meter.
import { ICON } from './icons.js';
import { COSTUMES } from './costumes.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const fmt = (s) => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };
const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const APPLAUSE = ['', 'Clap', 'Cheer', 'Standing ovation'];

function bulbs(n) { let s = ''; for (let i = 0; i < n; i++) s += `<i style="--i:${i}"></i>`; return s; }

export class UI {
  constructor(root, audio) {
    this.root = root; this.audio = audio;
    this.layer = h('<div class="screens"></div>');
    this.hudEl = null;
    root.appendChild(this.layer);
  }

  click() { this.audio.play('click'); }
  _bind(el, sel, fn) { el.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.click(); fn(b, e); })); }
  _show(el) { this.layer.innerHTML = ''; this.layer.appendChild(el); return el; }
  clear() { this.layer.innerHTML = ''; if (this.hudEl) { this.hudEl.remove(); this.hudEl = null; } }

  // ---------------- splash: a TV test card ----------------
  loading() {
    this.splash = h(`<div class="testcard">
      <div class="bars">${['#FF6FB5', '#FFD43B', '#4C8DFF', '#6BD36B', '#FFF7E8', '#FF8A3D', '#16306E'].map((c) => `<b style="background:${c}"></b>`).join('')}</div>
      <div class="tc-center">
        <div class="tc-logo"><span>Floor Is</span><span>Disappearing!</span></div>
        <p class="tc-stand">Please stand by, the show starts soon</p>
        <div class="tc-meter"><div class="tc-fill"></div></div>
      </div></div>`);
    this.root.appendChild(this.splash);
  }
  progress(p) { const f = this.splash && this.splash.querySelector('.tc-fill'); if (f) f.style.width = Math.round(p * 100) + '%'; }
  hideSplash() { if (!this.splash) return; this.splash.classList.add('off'); setTimeout(() => { this.splash?.remove(); this.splash = null; }, 500); }

  // ---------------- main menu ----------------
  menu(o) {
    const el = this._show(h(`<div class="menu">
      <div class="marquee"><div class="bulbs">${bulbs(26)}</div><h1 class="logo"><span>Floor Is</span><span>Disappearing!</span></h1></div>
      <div class="wallet">
        <div class="tag-chip" title="Coins">${ICON.coin}<b>${o.coins}</b></div>
        <div class="tag-chip" title="Applause">${ICON.clap}<b>${o.applause}</b></div>
      </div>
      <div class="lower-third host-lt">
        <span class="lt-name">Benny Buzz · your host</span>
        <p class="lt-line">Next up: Episode ${o.ep.n}, ${o.ep.title}. ${o.ep.idea}</p>
      </div>
      <nav class="sticker-row">
        <button class="sticker" data-testid="levels">${ICON.ticket}<span>Episodes</span></button>
        <button class="sticker" data-testid="wardrobe">${ICON.shirt}<span>Wardrobe</span></button>
        <button class="sticker" data-testid="howto">${ICON.mic}<span>Rules</span></button>
        <button class="sticker" data-testid="settings">${ICON.gear}<span>Settings</span></button>
        <button class="sticker icon-only" data-testid="sound" aria-label="Sound">${o.sound ? ICON.sound : ICON.mute}</button>
      </nav>
      <button class="buzzer" data-testid="play" aria-label="Play episode ${o.ep.n}">
        <span class="buzz-collar"></span><span class="buzz-dome"><span class="buzz-word">Play</span></span>
        <span class="buzz-ep">Episode ${o.ep.n}</span>
      </button>
    </div>`));
    this._bind(el, '[data-testid=play]', () => { el.querySelector('.buzzer').classList.add('hit'); this.audio.play('ding'); setTimeout(o.onPlay, 180); });
    this._bind(el, '[data-testid=levels]', o.onEpisodes);
    this._bind(el, '[data-testid=wardrobe]', o.onWardrobe);
    this._bind(el, '[data-testid=howto]', o.onRules);
    this._bind(el, '[data-testid=settings]', o.onSettings);
    this._bind(el, '[data-testid=sound]', (b) => { const on = o.onSound(); b.innerHTML = on ? ICON.sound : ICON.mute; });
  }

  _topbar(title, coins) {
    return `<header class="topbar"><button class="round-back" data-testid="back" aria-label="Back">${ICON.back}</button><h2 class="screen-title">${title}</h2>${coins !== undefined ? `<div class="tag-chip">${ICON.coin}<b>${coins}</b></div>` : '<span></span>'}</header>`;
  }

  // ---------------- episode guide: audience tickets ----------------
  episodes(o) {
    const cur = o.episodes.find((e) => e.n === o.current) || o.episodes[0];
    let tab = cur.set;
    const el = this._show(h(`<div class="sheet guide">${this._topbar('Episode guide', o.save.data.coins)}
      <div class="channels">${o.sets.map((s, i) => `<button class="channel" data-set="${s.id}"><span class="ch-no">CH ${i + 1}</span><span class="ch-name">${s.name}</span><span class="ch-blurb">${s.blurb}</span></button>`).join('')}</div>
      <div class="tickets"></div></div>`));
    const fill = () => {
      el.querySelectorAll('.channel').forEach((c) => c.classList.toggle('on', c.dataset.set === tab));
      const wrap = el.querySelector('.tickets');
      wrap.innerHTML = o.episodes.filter((e) => e.set === tab).map((e) => {
        const open = o.save.isUnlocked(e.n), ap = o.save.applause(e.n), best = o.save.data.best[e.n];
        return `<button class="ticket ${open ? '' : 'locked'} set-${e.set}" data-testid="level-${e.n}" data-n="${e.n}" ${open ? '' : 'aria-disabled="true"'}>
          <span class="stub"><small>Ep</small><b>${e.n}</b></span>
          <span class="tk-body"><span class="tk-title">${e.title}</span><span class="tk-idea">${open ? e.idea : `Win episode ${e.n - 1} to unlock.`}</span>
          <span class="tk-foot">${open ? `<span class="mini-meter" aria-label="${APPLAUSE[ap] || 'Not won yet'}">${[1, 2, 3].map((k) => `<i class="${k <= ap ? 'lit' : ''}"></i>`).join('')}</span><span class="tk-best">${best ? 'Best ' + fmt(best) : `${e.npc + 1} beans · ${e.rounds.length} round${e.rounds.length > 1 ? 's' : ''}`}</span>` : `<span class="tk-lock">${ICON.lock} Locked</span>`}</span></span></button>`;
      }).join('');
      this._bind(wrap, '.ticket:not(.locked)', (b) => o.onPick(+b.dataset.n));
    };
    this._bind(el, '.channel', (b) => { tab = b.dataset.set; fill(); o.onTab(tab); });
    this._bind(el, '[data-testid=back]', o.onBack);
    fill();
  }

  // ---------------- wardrobe ----------------
  wardrobe(o) {
    let sel = o.save.data.costume;
    const el = this._show(h(`<div class="sheet wardrobe">${this._topbar('Wardrobe', o.save.data.coins)}
      <div class="rack"></div><div class="fitting"></div></div>`));
    const draw = () => {
      el.querySelector('.tag-chip b').textContent = o.save.data.coins;
      el.querySelector('.rack').innerHTML = COSTUMES.map((c) => `<button class="hanger ${c.id === sel ? 'sel' : ''} ${o.save.owns(c.id) ? 'own' : ''}" data-id="${c.id}" data-testid="costume-${c.id}" aria-label="${c.name}">
        <span class="swatch" style="--body:${c.body};--belly:${c.belly}"></span>${o.save.data.costume === c.id ? `<span class="worn">${ICON.check}</span>` : ''}${!o.save.owns(c.id) ? `<span class="price">${c.price}</span>` : ''}</button>`).join('');
      const c = COSTUMES.find((x) => x.id === sel), owned = o.save.owns(c.id), worn = o.save.data.costume === c.id;
      const needAp = (c.applause || 0) > o.save.totalApplause();
      el.querySelector('.fitting').innerHTML = `<h3 class="fit-name">${c.name}</h3>
        <p class="fit-note">${owned ? (worn ? 'You are wearing this.' : 'In your wardrobe.') : needAp ? `Needs ${c.applause} applause and ${c.price} coins.` : `${c.price} coins.`}</p>
        ${owned ? `<button class="pill-btn ${worn ? 'done' : ''}" data-testid="wear" ${worn ? 'disabled' : ''}>${worn ? 'Worn' : 'Wear it'}</button>`
          : `<button class="pill-btn buy" data-testid="buy" ${o.save.canBuy(c) ? '' : 'disabled'}>${ICON.coin}<span>Buy · ${c.price}</span></button>`}`;
      this._bind(el.querySelector('.rack'), '.hanger', (b) => { sel = b.dataset.id; o.onPreview(sel); draw(); });
      this._bind(el.querySelector('.fitting'), '[data-testid=wear]', () => { o.onWear(sel); draw(); });
      this._bind(el.querySelector('.fitting'), '[data-testid=buy]', () => { if (o.onBuy(c)) draw(); });
    };
    this._bind(el, '[data-testid=back]', o.onBack);
    draw();
  }

  // ---------------- settings: the control room ----------------
  settings(o) {
    const s = o.settings;
    const seg = (k, opts) => `<div class="keys" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${s[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const rocker = (k, l) => `<label class="rocker-row"><span>${l}</span><button class="rocker ${s[k] ? 'on' : ''}" data-k="${k}" role="switch" aria-checked="${!!s[k]}"><i></i></button></label>`;
    const slider = (k, l, min, max, step) => `<label class="fader"><span>${l}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"></label>`;
    const el = this._show(h(`<div class="sheet desk">${this._topbar('Control room')}
      <div class="desk-grid">
        <section class="desk-card"><h4>Picture</h4>${seg('graphics', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}<p class="hint">Medium is smooth on most phones. Low is fastest.</p>${slider('camSens', 'Camera swipe speed', 0.4, 2, 0.1)}</section>
        <section class="desk-card"><h4>Sound and feel</h4>${rocker('music', 'Show band')}${rocker('sfx', 'Sound effects')}${rocker('haptics', 'Vibration')}</section>
        <section class="desk-card"><h4>Buttons</h4>${slider('ctlSize', 'Button size', 0.8, 1.3, 0.05)}${slider('ctlAlpha', 'Button opacity', 0.4, 1, 0.05)}<button class="text-btn danger" data-testid="reset">Reset progress</button></section>
      </div></div>`));
    el.classList.add('seg-host');
    el.querySelectorAll('.keys').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.click(); g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); o.onChange(g.dataset.k, b.dataset.v); })));
    el.querySelectorAll('.rocker').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); this.click(); const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); o.onChange(b.dataset.k, on); }));
    el.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => o.onChange(r.dataset.k, +r.value)));
    this._bind(el, '[data-testid=reset]', (b) => { if (b.dataset.armed) { o.onReset(); b.textContent = 'Progress reset'; b.disabled = true; } else { b.dataset.armed = '1'; b.textContent = 'Tap again to reset'; } });
    this._bind(el, '[data-testid=back]', o.onBack);
  }

  // ---------------- rules ----------------
  rules(o) {
    const el = this._show(h(`<div class="sheet rules">${this._topbar('How the show works')}
      <div class="rule-cards">
        <div class="rule"><span class="rule-ico flash"></span><h4>Pink means go</h4><p>A tile flashes pink and white, then drops. Step off it.</p></div>
        <div class="rule"><span class="rule-ico crack"></span><h4>Keep moving</h4><p>From episode 2, a tile cracks if you stand on it too long.</p></div>
        <div class="rule"><span class="rule-ico bump"></span><h4>Bump rivals</h4><p>Run into a contestant to knock them back. They can bump you too.</p></div>
        <div class="rule"><span class="rule-ico crown"></span><h4>Last bean wins</h4><p>Each round ends when enough beans fall. Be the last one standing.</p></div>
      </div>
      <p class="controls-note"><b>Move:</b> drag on the left. <b>Look:</b> swipe on the right. <b>Jump:</b> the yellow button. Grab coins for more applause.</p></div>`));
    this._bind(el, '[data-testid=back]', o.onBack);
  }

  // ---------------- in-show ----------------
  intro(o) {
    const el = h(`<div class="intro-layer"><div class="lower-third big-lt slide-in"><span class="lt-name">Episode ${o.ep.n} · ${o.ep.title}</span><p class="lt-line">${o.host}</p></div>
      <button class="skip-tab" data-testid="skip">${ICON.skip}<span>Skip</span></button></div>`);
    this.layer.appendChild(el); this.introEl = el;
    this._bind(el, '[data-testid=skip]', o.onSkip);
  }
  closeIntro() { this.introEl?.remove(); this.introEl = null; }

  tutorial(o) {
    const el = h(`<div class="card-wrap"><div class="cue-card tut">
      <h3>Welcome, contestant!</h3>
      <ol><li><b>Drag</b> on the left side to waddle.</li><li><b>Tap the yellow button</b> to jump gaps.</li><li><b>Pink flashing tiles</b> are about to drop. Move!</li><li>Grab <b>coins</b> for a bigger applause.</li></ol>
      <button class="pill-btn" data-testid="tutorial-ok">I'm ready!</button></div></div>`);
    this.layer.appendChild(el);
    this._bind(el, '[data-testid=tutorial-ok]', () => { el.remove(); o.onOk(); });
  }

  hud(o) {
    if (this.hudEl) this.hudEl.remove();
    const el = h(`<div class="hud">
      <div class="live-bug"><span class="rec"></span><b>LIVE</b><span class="rnd">Round <em>1</em>/${o.ep.rounds.length}</span></div>
      <div class="strip">${o.beans.map((b, i) => `<span class="face ${b.isPlayer ? 'me' : ''}" data-i="${i}" style="--c:${b.look ? b.look.body : '#FF6FB5'}"><i></i><s></s>${b.isPlayer ? '<em>You</em>' : ''}</span>`).join('')}</div>
      <div class="clock-wrap"><div class="studio-clock"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" class="dial"/><circle cx="30" cy="30" r="26" class="sweep" pathLength="60"/></svg><b>0:00</b></div>
        <div class="coin-count">${ICON.coin}<b>0</b></div></div>
      <button class="remote" data-testid="pause" aria-label="Pause">${ICON.pause}</button>
      <div class="banner-slot"></div><div class="count-slot"></div><div class="toast-slot"></div><div class="tip-slot"></div><div class="wind-slot"></div>
    </div>`);
    this.root.insertBefore(el, this.layer);
    this.hudEl = el;
    el.querySelector('[data-testid=pause]').addEventListener('click', (e) => { e.stopPropagation(); this.click(); o.onPause(); });
    this._clockS = -1; this._coins = 0;
  }

  hudUpdate(d) {
    const el = this.hudEl; if (!el) return;
    const s = Math.floor(d.time);
    if (s !== this._clockS) {
      this._clockS = s;
      el.querySelector('.studio-clock b').textContent = fmt(d.time);
      el.querySelector('.studio-clock .sweep').style.strokeDashoffset = 60 - (d.time % 60);
      el.querySelector('.rnd em').textContent = d.round;
      el.querySelector('.live-bug').classList.toggle('sd', !!d.sudden);
    }
    if (d.coins !== this._coins) { this._coins = d.coins; el.querySelector('.coin-count b').textContent = d.coins; }
  }

  coinPop() { const c = this.hudEl && this.hudEl.querySelector('.coin-count'); if (c) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }

  eliminated(b, idx, left) {
    const el = this.hudEl; if (!el) return;
    const f = el.querySelector(`.face[data-i="${idx}"]`); if (f) f.classList.add('out');
    const t = h(`<div class="out-toast"><span class="face mini" style="--c:${b.look ? b.look.body : '#999'}"><i></i></span><b>${b.name} is out!</b><span>${left} left</span></div>`);
    const slot = el.querySelector('.toast-slot'); slot.appendChild(t);
    setTimeout(() => t.classList.add('bye'), 1900); setTimeout(() => t.remove(), 2400);
  }

  countdown(txt) {
    const slot = this.hudEl && this.hudEl.querySelector('.count-slot'); if (!slot) return;
    slot.innerHTML = `<div class="count ${txt === 'GO!' ? 'go' : ''}"><svg viewBox="0 0 100 100" class="burst"><path d="${burstPath()}"/></svg><b>${txt}</b></div>`;
    clearTimeout(this._cdT); this._cdT = setTimeout(() => { slot.innerHTML = ''; }, txt === 'GO!' ? 800 : 900);
  }

  banner(title, sub) {
    const slot = this.hudEl && this.hudEl.querySelector('.banner-slot'); if (!slot) return;
    slot.innerHTML = `<div class="round-card"><b>${title}</b><span>${sub || ''}</span></div>`;
    clearTimeout(this._bnT); this._bnT = setTimeout(() => { const c = slot.firstElementChild; if (c) c.classList.add('bye'); setTimeout(() => { slot.innerHTML = ''; }, 400); }, 2000);
  }

  host(text, ms = 2200) {
    const slot = this.hudEl && this.hudEl.querySelector('.tip-slot'); if (!slot) return;
    slot.innerHTML = `<div class="lower-third tip-lt slide-in"><span class="lt-name">Benny</span><p class="lt-line">${text}</p></div>`;
    clearTimeout(this._tipT); this._tipT = setTimeout(() => { slot.innerHTML = ''; }, ms);
  }

  toast(text) { this.host(text, 2400); }

  wind(dx, dz, camYaw) {
    const slot = this.hudEl && this.hudEl.querySelector('.wind-slot'); if (!slot) return;
    // screen angle of the wind relative to the camera
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const sx = dx * rx + dz * rz, sy = dx * fx + dz * fz;
    const ang = Math.atan2(sx, sy) * 180 / Math.PI;
    slot.innerHTML = `<div class="wind-sign"><span class="wind-arrow" style="transform:rotate(${ang}deg)">${ICON.arrow}</span><b>Gust!</b></div>`;
    clearTimeout(this._wT); this._wT = setTimeout(() => { slot.innerHTML = ''; }, 3800);
  }

  replay(on) {
    if (!this.hudEl) return;
    this.hudEl.classList.toggle('replaying', on);
    let r = this.hudEl.querySelector('.replay-bug');
    if (on && !r) { r = h(`<div class="replay-bug">${ICON.replay}<b>Replay</b></div>`); this.hudEl.appendChild(r); }
    if (!on && r) r.remove();
  }

  pause(o) {
    const el = h(`<div class="ad-break"><div class="bars faint">${['#FF6FB5', '#FFD43B', '#4C8DFF', '#6BD36B', '#FFF7E8', '#FF8A3D', '#16306E'].map((c) => `<b style="background:${c}"></b>`).join('')}</div>
      <div class="cue-card"><span class="cb-tag">Commercial break</span><h3>We'll be right back!</h3>
      <div class="cb-actions"><button class="pill-btn" data-testid="resume">Resume the show</button>
      <button class="sticker" data-testid="pause-settings">${ICON.gear}<span>Settings</span></button>
      <button class="sticker" data-testid="quit">${ICON.exit}<span>Leave the studio</span></button></div></div></div>`);
    this.layer.appendChild(el); this.pauseEl = el;
    this._bind(el, '[data-testid=resume]', o.onResume);
    this._bind(el, '[data-testid=pause-settings]', () => { el.remove(); o.onSettings(); });
    this._bind(el, '[data-testid=quit]', o.onQuit);
  }
  closePause() { this.pauseEl?.remove(); this.pauseEl = null; this.layer.innerHTML = ''; }

  result(o) {
    if (this.hudEl) this.hudEl.classList.add('hidden');
    const rating = o.win ? o.rating : 0;
    const el = this._show(h(`<div class="results ${o.win ? 'win' : 'lose'}">
      ${o.win ? `<div class="applause-meter" aria-label="Applause: ${APPLAUSE[rating]}">
        <svg viewBox="0 0 200 116"><path class="zone z1" d="M18 104 A82 82 0 0 1 59 33"/><path class="zone z2" d="M63 30 A82 82 0 0 1 137 30"/><path class="zone z3" d="M141 33 A82 82 0 0 1 182 104"/>
          <g class="needle" style="--r:${[-80, -55, 0, 55][rating]}deg"><path d="M100 104 L96 40 L100 30 L104 40 Z"/><circle cx="100" cy="104" r="9"/></g></svg>
        <span class="am-label">${APPLAUSE[rating]}</span>
        <span class="am-goal">${rating < 3 ? `Collect ${applauseGoal(o, rating)} coins for ${APPLAUSE[rating + 1].toLowerCase()}` : 'The crowd is on its feet!'}</span></div>` : ''}
      <div class="band">
        <div class="band-sticker">${o.win ? 'Winner!' : 'Eliminated'}</div>
        <div class="band-text">
          <p class="band-title">${o.win ? `You won episode ${o.ep.n}, ${o.ep.title}` : `You came ${ordinal(o.place)} of ${o.total}`}</p>
          <p class="band-stats"><span>${o.win ? 'Time' : 'Survived'} <b>${fmt(o.time)}</b></span><span>${ICON.coin}<b>${o.coins}</b>${o.win ? ` <small>+${o.bonus} prize</small>` : ''}</span>${o.newBest ? '<span class="best-badge">New best!</span>' : ''}</p>
          ${!o.win ? `<p class="band-tip">${failTip(o)}</p>` : ''}
        </div>
        <div class="band-actions">
          <button class="sticker" data-testid="menu">${ICON.tv}<span>Studio</span></button>
          ${o.win ? `<button class="sticker" data-testid="replay">${ICON.replay}<span>Replay</span></button>` : ''}
          ${o.win && o.hasNext ? `<button class="buzzer small" data-testid="next" aria-label="Next episode"><span class="buzz-collar"></span><span class="buzz-dome"><span class="buzz-word">Next</span></span></button>`
            : !o.win ? `<button class="buzzer small" data-testid="retry" aria-label="Try again"><span class="buzz-collar"></span><span class="buzz-dome"><span class="buzz-word">Again</span></span></button>` : ''}
        </div>
      </div></div>`));
    this._bind(el, '[data-testid=menu]', o.onStudio);
    this._bind(el, '[data-testid=replay]', o.onReplay);
    this._bind(el, '[data-testid=retry]', o.onReplay);
    this._bind(el, '[data-testid=next]', o.onNext);
  }
}

function applauseGoal(o, rating) { return rating === 1 ? o.ep.coins[0] : o.ep.coins[1]; }

function failTip(o) {
  const tips = ['Watch for pink flashing tiles and step off early.', 'Stay near the middle where there are more tiles around you.', 'Jump gaps with a run-up: start from the middle of your tile.', 'Keep moving: standing still cracks the floor.', 'Bump rivals toward holes, but keep your own feet on solid tiles.'];
  return tips[(o.ep.n + o.place) % tips.length];
}

function burstPath() {
  let d = '';
  for (let k = 0; k < 24; k++) { const r = k % 2 ? 36 : 49, a = (k / 24) * Math.PI * 2; d += `${k ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)} `; }
  return d + 'Z';
}
