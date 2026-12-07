// The storybook UI: vellum pages, ink, a ribbon bookmark, a course book, a scorecard page.
// The game sets `ui.on.<action>` callbacks; every control has a data-testid for the tests.
import { ICON, clover, tally, inkFrame, deckle, plate } from './icons.js';
import { COURSES } from './sim/holes.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const VERDICT = (strokes, par, holed) => {
  if (!holed) return 'The ink ran dry';
  if (strokes === 1) return 'Hole in one!';
  const d = strokes - par;
  return d <= -3 ? 'Albatross!' : d === -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : `${d} over par`;
};
const RIVALS = [
  { name: 'Bramble', note: 'a hedgehog who never hurries', off: [1, 3] },
  { name: 'Wisp', note: 'a moth who putts by moonlight', off: [-2, 5] },
  { name: 'Old Thistle', note: 'champion, eleven summers running', off: [-1, -3] },
];

export class UI {
  constructor(root, audio) {
    this.root = root; this.audio = audio; this.on = {};
    this.layer = el('<div class="layer"></div>'); root.appendChild(this.layer);
    this.hudEl = null;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      e.stopPropagation();
      this.audio.sfx(b.dataset.act === 'play' || b.dataset.act === 'next' ? 'page' : 'tap');
      const fn = this.on[b.dataset.act]; if (fn) fn(b.dataset.v, b);
    });
  }

  // ---------- splash ----------
  loading() {
    this.splash = el(`<div class="splash">
      <div class="splash-page" style="clip-path:${deckle(2, 4)}">
        <div class="splash-flag">${ICON.flag}</div>
        <h1 class="splash-title">Mini Golf<br>World</h1>
        <p class="splash-sub">Opening the book</p>
        <div class="splash-line"><span></span></div>
      </div></div>`);
    this.root.appendChild(this.splash);
  }
  progress(p) { if (this.splash) this.splash.querySelector('.splash-line span').style.width = `${Math.round(p * 100)}%`; }
  hideSplash() { if (!this.splash) return; this.splash.classList.add('gone'); const s = this.splash; this.splash = null; setTimeout(() => s.remove(), 700); }

  clear() { this.layer.innerHTML = ''; this.layer.className = 'layer'; }
  screen(cls, html) { this.clear(); const n = el(`<div class="screen ${cls}">${html}</div>`); this.layer.appendChild(n); return n; }

  // ---------- main menu: title page + contents + ribbon ----------
  showMenu(info) {
    const { save, next } = info;
    const c2 = save.courseOpen(1);
    const played = (ci) => save.data.card[ci].filter((x) => x !== null).length;
    const nextDef = COURSES[next.ci].holes[next.hi];
    this.screen('menu', `
      <div class="title-page" style="clip-path:${deckle(5, 4, 'rb')}">
        <h1 class="book-title">Mini Golf World</h1>
        <p class="book-sub">Eighteen enchanted holes, kept in one old book.</p>
        <nav class="contents" aria-label="Contents">
          <p class="contents-head">Contents</p>
          <button class="toc" data-act="course" data-v="0" data-testid="course-1"><span class="num">I</span><span class="name">Mushroom Hollow</span><span class="lead"></span><span class="pg">${played(0)} of 9</span></button>
          <button class="toc ${c2 ? '' : 'sealed'}" data-act="course" data-v="1" data-testid="course-2"><span class="num">II</span><span class="name">Crystal Mere</span><span class="lead"></span><span class="pg">${c2 ? `${played(1)} of 9` : `${ICON.lock} sealed`}</span></button>
          <button class="toc" data-act="book" data-testid="levels"><span class="num"></span><span class="name">The course book</span><span class="lead"></span><span class="pg">${save.totalClovers()} leaves</span></button>
          <button class="toc" data-act="howto" data-testid="howto"><span class="num"></span><span class="name">How to putt</span><span class="lead"></span><span class="pg">one page</span></button>
          <button class="toc" data-act="settings" data-testid="settings"><span class="num"></span><span class="name">Settings</span><span class="lead"></span><span class="pg"></span></button>
        </nav>
      </div>
      <button class="ribbon" data-act="play" data-testid="play" aria-label="Tee off at hole ${next.hi + 1}">
        <span class="ribbon-cloth"><span class="ribbon-main">Tee off</span><span class="ribbon-sub">${COURSES[next.ci].numeral} · hole ${next.hi + 1}</span></span>
      </button>
      <p class="menu-next"><em>${nextDef.name}</em>, par ${nextDef.par}</p>`);
  }

  // ---------- course book: hole plate + scorecard ----------
  showBook(ci, sel, save) {
    const course = COURSES[ci];
    const open = save.courseOpen(ci);
    const rows = course.holes.map((h, i) => {
      const id = `${course.id}-${i + 1}`, un = save.isUnlocked(ci, i), b = save.best(id);
      return `<button class="card-row ${i === sel ? 'sel' : ''} ${un ? '' : 'sealed'}" data-act="pick" data-v="${i}" data-testid="level-${i + 1}" ${un ? '' : 'aria-disabled="true"'}>
        <span class="c-no">${i + 1}</span><span class="c-name">${h.name}</span><span class="c-par">${h.par}</span>
        <span class="c-best">${b ?? (un ? '–' : '')}</span><span class="c-clover">${un ? clover(save.clover(id), 24) : ICON.lock}</span></button>`;
    }).join('');
    const h = course.holes[sel];
    const canPlay = save.isUnlocked(ci, sel);
    const total = course.holes.reduce((a, x, i) => a + (save.best(`${course.id}-${i + 1}`) || 0), 0);
    const allBest = course.holes.every((x, i) => save.best(`${course.id}-${i + 1}`) !== undefined);
    this.screen('book', `
      <div class="spread">
        <section class="page left" style="clip-path:${deckle(11 + ci, 2.5, 'tlb')}">
          <button class="close" data-act="back" data-testid="back">‹ Close book</button>
          <p class="chapter">Course ${course.numeral} · ${course.name}${allBest ? ` · best round ${total}` : ''}</p>
          <div class="plate-wrap">${open ? plate(h) : '<p class="sealed-note">This chapter opens when you finish hole 9 of Mushroom Hollow.</p>'}</div>
          ${!open ? `<p class="hole-tip">${course.blurb}</p>` : ''}
          ${open ? `<h2 class="hole-name">${sel + 1}. ${h.name}</h2><p class="hole-tip">${h.tip}</p>` : ''}
          ${open ? `<button class="tab-btn" data-act="playHole" data-v="${sel}" data-testid="play-hole" ${canPlay ? '' : 'disabled'}>${canPlay ? `Play hole ${sel + 1}` : 'Sealed'}</button>` : ''}
        </section>
        <div class="spine"></div>
        <section class="page right" style="clip-path:${deckle(21 + ci, 2.5, 'trb')}">
          <div class="card-head"><span>Hole</span><span></span><span>Par</span><span>Best</span><span>Leaves</span></div>
          <div class="card-rows">${rows}</div>
        </section>
        <nav class="tabs">${COURSES.map((c, i) => `<button class="tab ${i === ci ? 'on' : ''} ${save.courseOpen(i) ? '' : 'sealed'}" data-act="bookCourse" data-v="${i}" data-testid="tab-${i + 1}" aria-label="Course ${c.numeral}">${c.numeral}</button>`).join('')}</nav>
      </div>`);
  }

  // ---------- settings: circled choices ----------
  showSettings(s, fromPause) {
    const row = (k, label, opts) => `<div class="set-row"><span class="set-label">${label}</span><span class="keys" data-k="${k}">${opts.map(([v, t]) => `<button class="key ${String(s[k]) === String(v) ? 'on' : ''}" data-act="set" data-v="${k}:${v}" data-k="${k}" data-val="${v}">${t}</button>`).join('')}</span></div>`;
    this.screen('sheet settings' + (fromPause ? ' over' : ''), `
      <div class="sheet-page wide" style="clip-path:${deckle(31, 3)}">
        <button class="close" data-act="back" data-testid="back">‹ Back</button>
        <h2 class="sheet-title">Settings</h2>
        <div class="set-grid">
        ${row('graphics', 'Picture', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}
        ${row('music', 'Music', [[true, 'On'], [false, 'Off']])}
        ${row('sfx', 'Sounds', [[true, 'On'], [false, 'Off']])}
        ${row('haptics', 'Vibration', [[true, 'On'], [false, 'Off']])}
        ${row('guide', 'Aim dots', [[true, 'On'], [false, 'Off']])}
        ${row('camSens', 'Camera turn', [[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']])}
        ${row('ctlSize', 'Button size', [[0.85, 'Small'], [1, 'Normal'], [1.2, 'Large']])}
        ${row('ctlAlpha', 'Button ink', [[0.6, 'Faint'], [0.9, 'Normal'], [1, 'Bold']])}
        </div>
        <button class="link danger" data-act="resetSave" data-testid="reset">Erase all scores</button>
      </div>`);
  }
  markSetting(k, v) { this.layer.querySelectorAll(`.keys[data-k="${k}"] .key`).forEach((b) => b.classList.toggle('on', b.dataset.val === String(v))); }

  showHowTo() {
    this.screen('sheet howto', `
      <div class="sheet-page wide" style="clip-path:${deckle(41, 3)}">
        <button class="close" data-act="back" data-testid="back">‹ Back</button>
        <h2 class="sheet-title">How to putt</h2>
        <div class="how">
          <figure><svg viewBox="0 0 120 80" class="how-ill"><circle cx="60" cy="22" r="6" class="ball"/><path d="M60 30 C60 46 62 56 64 66" class="pull"/><path d="M60 14 V2" class="aimline"/><path d="M58 66 l6 6 l6-6" class="pull"/></svg>
            <figcaption><b>Pull back, let go.</b> Drag anywhere on the lower part of the screen. Pull away from where you want to go. The violet vial shows how hard.</figcaption></figure>
          <figure><svg viewBox="0 0 120 80" class="how-ill"><path d="M14 40 C40 14 80 14 106 40 C80 66 40 66 14 40z" class="pull"/><circle cx="60" cy="40" r="11" class="pull"/><path d="M10 10 H110" class="aimline"/></svg>
            <figcaption><b>Look around.</b> Drag along the top of the screen, or with two fingers, to turn. Pinch or tap the lens to zoom. The eye shows the whole hole.</figcaption></figure>
          <figure>${clover(3, 70)}<figcaption><b>Clover leaves.</b> One for holing out, two for par, three for under par. Water costs a stroke. At par + 4 the ink runs dry.</figcaption></figure>
        </div>
      </div>`);
  }

  // ---------- intro card while the camera flies over the hole ----------
  showIntro(def, course) {
    this.screen('intro', `
      <div class="intro-card" style="clip-path:${deckle(51 + def.index, 3)}">
        <p class="intro-chapter">Course ${course.numeral} · ${course.name}</p>
        <h2 class="intro-title">Hole ${def.index + 1}<br><em>${def.name}</em></h2>
        <p class="intro-par">Par ${def.par}</p>
      </div>
      <button class="skip" data-act="skip" data-testid="skip">Skip</button>`);
  }

  // ---------- HUD ----------
  showHud(def, course, s) {
    this.clear();
    const h = el(`<div class="hud" style="--ctl:${s.ctlSize};--ink-a:${s.ctlAlpha}">
      <div class="tag" aria-live="polite"><span class="tag-hole"></span>
        <p class="tag-no">Hole ${def.index + 1}</p><p class="tag-name">${def.name}</p><p class="tag-par">${course.numeral} · par ${def.par}</p></div>
      <div class="strokes"><div class="tally-wrap" data-testid="tally"></div><p class="strokes-label"><span class="n">0</span> strokes</p></div>
      <button class="mark pause" data-act="pause" data-testid="pause" aria-label="Pause">${ICON.bookmark}</button>
      <div class="vial" aria-hidden="true"><svg viewBox="0 0 40 120"><defs><clipPath id="vialClip"><path d="M14 4h12v22c8 5 11 12 11 22v58a10 10 0 01-10 10H13A10 10 0 013 106V48c0-10 3-17 11-22z"/></clipPath></defs>
        <g clip-path="url(#vialClip)"><rect class="vial-fill" x="0" y="120" width="40" height="120"/></g>
        <path class="vial-glass" d="M14 4h12v22c8 5 11 12 11 22v58a10 10 0 01-10 10H13A10 10 0 013 106V48c0-10 3-17 11-22z"/>
        <path class="vial-tick" d="M30 60h6M30 82h6M30 104h6"/></svg><span class="vial-label">soft</span></div>
      <div class="stamps"><button class="mark" data-act="survey" data-testid="survey" aria-label="See the whole hole">${ICON.eye}</button>
        <button class="mark" data-act="zoom" data-testid="zoom" aria-label="Zoom">${ICON.lens}</button></div>
      <p class="pip-line" data-testid="tip"></p>
      <p class="toast"></p>
    </div>`);
    this.layer.appendChild(h); this.hudEl = h;
    this._tally = h.querySelector('.tally-wrap'); this._strokes = h.querySelector('.strokes-label .n');
    this._vial = h.querySelector('.vial'); this._vialFill = h.querySelector('.vial-fill'); this._vialLabel = h.querySelector('.vial-label');
    this._tip = h.querySelector('.pip-line'); this._toast = h.querySelector('.toast');
    this.setStrokes(0, def.par);
  }
  setStrokes(n, par) {
    if (!this.hudEl) return;
    this._tally.innerHTML = n ? tally(n) : '<span class="tally-empty">no strokes yet</span>';
    this._strokes.textContent = n;
    this.hudEl.querySelector('.strokes-label').style.visibility = n ? 'visible' : 'hidden';
    this.hudEl.querySelector('.strokes').classList.toggle('over', n > par);
    this._tally.classList.remove('ink-in'); void this._tally.offsetWidth; this._tally.classList.add('ink-in');
  }
  setPower(p, on) {
    if (!this.hudEl) return;
    this._vial.classList.toggle('on', on);
    this._vialFill.setAttribute('y', String(118 - p * 112));
    this._vialLabel.textContent = p < 0.3 ? 'soft' : p < 0.65 ? 'firm' : p < 0.92 ? 'strong' : 'full';
  }
  tip(text, ms = 5200) {
    if (!this._tip) return;
    this._tip.textContent = text; this._tip.classList.add('on');
    clearTimeout(this._tipT); if (ms) this._tipT = setTimeout(() => this._tip && this._tip.classList.remove('on'), ms);
  }
  hideTip() { if (this._tip) this._tip.classList.remove('on'); }
  toast(text) {
    if (!this._toast) return;
    this._toast.textContent = text; this._toast.classList.remove('on'); void this._toast.offsetWidth; this._toast.classList.add('on');
  }
  hudMode(mode) { if (this.hudEl) this.hudEl.dataset.mode = mode; }

  // ---------- tutorial (first play) ----------
  showTutorial() {
    const t = el(`<div class="tutorial" data-testid="tutorial">
      <div class="tut-page" style="clip-path:${deckle(61, 3)}">
        <p class="tut-from">Pip, your caddie, says:</p>
        <p class="tut-text">Hello! Put your finger down anywhere low on the screen and pull back, like a slingshot. Let go to putt.</p>
        <svg class="tut-hand" viewBox="0 0 120 70"><circle cx="60" cy="16" r="6" class="ball"/><path class="pull" d="M60 26 V60"/><circle class="finger" cx="60" cy="30" r="7"/></svg>
        <button class="tab-btn" data-act="tutorialOk" data-testid="tutorial-ok">Got it</button>
      </div></div>`);
    this.layer.appendChild(t);
  }
  hideTutorial() { const t = this.layer.querySelector('.tutorial'); if (t) t.remove(); }

  // ---------- pause: the book closes to its cover ----------
  showPause() {
    const p = el(`<div class="pause-cover" data-testid="pause-menu">
      <div class="cover">
        <p class="cover-title">Mini Golf World</p><p class="cover-sub">The book is resting</p>
        <button class="gilt primary" data-act="resume" data-testid="resume">Resume</button>
        <button class="gilt" data-act="restart" data-testid="restart">Replay this hole</button>
        <button class="gilt" data-act="pauseSettings" data-testid="pause-settings">Settings</button>
        <button class="gilt" data-act="pauseBook" data-testid="pause-book">Course book</button>
        <button class="gilt" data-act="quit" data-testid="quit">Contents</button>
      </div></div>`);
    this.layer.appendChild(p);
  }
  hidePause() { this.layer.querySelectorAll('.pause-cover, .screen.over').forEach((n) => n.remove()); }

  // ---------- result: scorecard page from the right ----------
  showResult(r) {
    const { def, course, strokes, holed, rec, best, last } = r;
    const verdict = VERDICT(strokes, def.par, holed);
    const leaves = rec.clover;
    const body = holed
      ? `<p class="res-line">${strokes} ${strokes === 1 ? 'stroke' : 'strokes'}, par ${def.par}</p>
         <div class="res-clover">${clover(leaves, 92, 'press')}</div>
         <p class="res-best">${rec.newBest && best !== undefined ? 'A new best for this hole' : `Your best here is ${best}`}</p>`
      : `<p class="res-line">Picked up after ${strokes} strokes. It counts as ${strokes + 1} on your card.</p>
         <div class="res-clover">${clover(0, 92, 'press')}</div>
         <p class="res-best">Try a softer first putt, then take the next one closer.</p>`;
    const nextLabel = last ? 'See the final card' : 'Next hole';
    const n = el(`<div class="result ${holed ? 'won' : 'lost'}" data-testid="result">
      <section class="res-page" style="clip-path:${deckle(71 + def.index, 3, 'tlb')}">
        <p class="res-hole">${course.numeral}.${def.index + 1} · ${def.name}</p>
        <h2 class="verdict">${verdict}</h2>
        ${body}
        <div class="res-actions">
          ${holed ? `<button class="tab-btn" data-act="next" data-testid="next">${nextLabel}</button><button class="link" data-act="retry" data-testid="retry">Play again</button>`
    : `<button class="tab-btn" data-act="retry" data-testid="retry">Try again</button><button class="link" data-act="next" data-testid="next">${last ? 'Final card' : 'Next hole'}</button>`}
          <button class="link" data-act="book" data-testid="menu">Course book</button>
        </div>
      </section></div>`);
    this.clear(); this.layer.appendChild(n);
    if (holed) setTimeout(() => { for (let i = 0; i < leaves; i++) setTimeout(() => this.audio.sfx('rating', i + 1), i * 260); }, 650);
  }

  // ---------- tournament: final card + standings ----------
  showTournament(ci, card, save) {
    const course = COURSES[ci];
    const pars = course.holes.map((h) => h.par), parT = pars.reduce((a, b) => a + b, 0);
    const mine = card.reduce((a, b) => a + (b || 0), 0);
    let seed = ci * 13 + mine;
    const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
    const field = [{ name: 'You', note: 'with Pip on the bag', total: mine, you: true }, ...RIVALS.map((r) => ({ name: r.name, note: r.note, total: parT + Math.round(r.off[ci] + (rnd() - 0.5) * 2) }))];
    field.sort((a, b) => a.total - b.total || (a.you ? -1 : 1));
    const place = field.findIndex((f) => f.you) + 1;
    save.recordPlace(ci, place);
    const mark = (s, p) => (s === null ? '<td></td>' : `<td><span class="sc ${s < p - 1 ? 'eagle' : s < p ? 'birdie' : s === p ? '' : s === p + 1 ? 'bogey' : 'dbl'}">${s}</span></td>`);
    const flowers = ['honey', 'violet', 'petal'];
    const rel = (t) => (t === parT ? 'level' : t < parT ? `${parT - t} under` : `${t - parT} over`);
    this.screen('book tourney', `
      <div class="spread" data-testid="tournament">
        <section class="page left" style="clip-path:${deckle(81, 2.5, 'tlb')}">
          <p class="chapter">Course ${course.numeral} · final card</p>
          <h2 class="hole-name">${course.name}</h2>
          <table class="fullcard"><tr><th>Hole</th>${pars.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Total</th></tr>
            <tr class="par"><th>Par</th>${pars.map((p) => `<td>${p}</td>`).join('')}<td>${parT}</td></tr>
            <tr class="you"><th>You</th>${card.map((s, i) => mark(s, pars[i])).join('')}<td><b>${mine}</b></td></tr></table>
          <p class="card-key"><span class="sc birdie">3</span> under par <span class="sc bogey">5</span> over par</p>
          <p class="hole-tip">${mine <= parT ? `You went round ${rel(mine)} par.` : `${rel(mine)} par. The course book keeps your best rounds.`}</p>
        </section>
        <div class="spine"></div>
        <section class="page right" style="clip-path:${deckle(82, 2.5, 'trb')}">
          <p class="chapter">The Hollow Cup, standings</p>
          <ol class="standings">${field.map((f, i) => `<li class="${f.you ? 'you' : ''}"><span class="pl">${i + 1}</span><span class="who"><b>${f.name}</b><small>${f.note}</small></span><span class="tot">${f.total}</span>${i < 3 ? `<span class="pressed ${flowers[i]}" aria-hidden="true"></span>` : ''}</li>`).join('')}</ol>
          <div class="res-actions">
            ${ci === 0 ? '<button class="tab-btn" data-act="course" data-v="1" data-testid="next-course">Open Crystal Mere</button>' : '<button class="tab-btn" data-act="course" data-v="0" data-testid="next-course">Back to the Hollow</button>'}
            <button class="link" data-act="course" data-v="${ci}" data-testid="replay-course">Play the course again</button>
            <button class="link" data-act="menu" data-testid="menu">Contents</button>
          </div>
        </section>
      </div>`);
    return place;
  }

  confirm(text, yes) {
    const n = el(`<div class="confirm"><div class="sheet-page small" style="clip-path:${deckle(91, 3)}"><p>${text}</p><div class="res-actions"><button class="tab-btn" data-act="confirmYes">Yes, erase</button><button class="link" data-act="confirmNo">Keep them</button></div></div></div>`);
    this.layer.appendChild(n);
    this.on.confirmYes = () => { n.remove(); yes(); };
    this.on.confirmNo = () => n.remove();
  }
}

export { inkFrame };
