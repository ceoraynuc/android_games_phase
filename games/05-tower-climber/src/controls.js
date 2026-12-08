import { ICONS } from './icons.js';

// Touch controls: a floating iron buckler joystick (left), camera swipe (right half), a heater-shield
// Jump button and a winged-boot Sprint toggle. Keyboard works too for desktop testing.
// (Pointer handling shared from Game 1's input tech; the look is Tower Climber's own.)
export class Controls {
  constructor(root, { onPause, onFirstInput } = {}) {
    this.root = root; this.onPause = onPause; this.onFirstInput = onFirstInput;
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false; this.sprint = false;
    this.lookDX = 0; this.lookDY = 0; this.keys = new Set(); this.enabled = false;
    this.joyPointer = null; this.lookPointer = null; this.joyRadius = 52; this.el = null;
    this.size = 1; this.alpha = 0.9;
    this._bindKeys();
  }

  mount() {
    if (this.el) this.el.remove();
    const el = document.createElement('div');
    el.className = 'ctl';
    el.innerHTML = `
      <div class="ctl-joyzone" data-testid="joyzone"><div class="buckler idle"><div class="buckler-boss"></div></div></div>
      <div class="ctl-look" data-testid="lookzone"></div>
      <button class="ctl-sprint" data-testid="sprint" aria-label="Sprint">${ICONS.boot}</button>
      <button class="ctl-jump" data-testid="jump" aria-label="Jump">${ICONS.jumpShield}</button>`;
    el.style.setProperty('--ctl-size', this.size);
    el.style.setProperty('--ctl-alpha', this.alpha);
    this.root.appendChild(el);
    this.el = el;
    this.joyZone = el.querySelector('.ctl-joyzone');
    this.joyBase = el.querySelector('.buckler');
    this.joyKnob = el.querySelector('.buckler-boss');
    this.lookZone = el.querySelector('.ctl-look');
    this.jumpBtn = el.querySelector('.ctl-jump');
    this.sprintBtn = el.querySelector('.ctl-sprint');
    this._placeJoyHome();
    this._bindTouch();
    this.enabled = true;
    this.setSprint(this.sprint);
  }

  setLayout(size, alpha) {
    this.size = size; this.alpha = alpha;
    if (this.el) { this.el.style.setProperty('--ctl-size', size); this.el.style.setProperty('--ctl-alpha', alpha); }
  }
  setHidden(h) { if (this.el) this.el.style.display = h ? 'none' : ''; }
  unmount() { if (this.el) this.el.remove(); this.el = null; this.enabled = false; this.reset(); }
  reset() {
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false;
    this.lookDX = 0; this.lookDY = 0; this.joyPointer = null; this.lookPointer = null;
    if (this.joyKnob) { this.joyKnob.style.transform = ''; this._placeJoyHome(); this.joyBase.classList.add('idle'); }
    if (this.jumpBtn) this.jumpBtn.classList.remove('down');
  }
  setSprint(on) { this.sprint = on; if (this.sprintBtn) this.sprintBtn.classList.toggle('on', on); }

  _placeJoyHome() {
    const r = this.joyZone.getBoundingClientRect();
    this.joyHome = { x: Math.min(118, r.width * 0.42), y: r.height - 96 };
    this.joyBase.style.left = this.joyHome.x + 'px';
    this.joyBase.style.top = this.joyHome.y + 'px';
  }
  _first() { if (this.onFirstInput) this.onFirstInput(); }

  _bindTouch() {
    const z = this.joyZone;
    const setKnob = (dx, dy) => {
      const len = Math.hypot(dx, dy), max = this.joyRadius * this.size;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      let nx = dx / max, ny = -dy / max;
      if (Math.hypot(nx, ny) < 0.12) { nx = 0; ny = 0; }
      this.moveX = nx; this.moveY = ny;
    };
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.joyPointer !== null) return;
      this.joyPointer = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      const r = z.getBoundingClientRect();
      this.joyOrigin = { x: Math.max(70, e.clientX - r.left), y: Math.min(r.height - 70, Math.max(70, e.clientY - r.top)) };
      this.joyBase.style.left = this.joyOrigin.x + 'px'; this.joyBase.style.top = this.joyOrigin.y + 'px';
      this.joyBase.classList.remove('idle');
      setKnob(e.clientX - r.left - this.joyOrigin.x, e.clientY - r.top - this.joyOrigin.y);
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointer) return;
      e.preventDefault();
      const r = z.getBoundingClientRect();
      setKnob(e.clientX - r.left - this.joyOrigin.x, e.clientY - r.top - this.joyOrigin.y);
    });
    const joyEnd = (e) => {
      if (e.pointerId !== this.joyPointer) return;
      this.joyPointer = null; this.moveX = 0; this.moveY = 0;
      this.joyKnob.style.transform = ''; this._placeJoyHome(); this.joyBase.classList.add('idle');
    };
    z.addEventListener('pointerup', joyEnd); z.addEventListener('pointercancel', joyEnd); z.addEventListener('lostpointercapture', joyEnd);

    const lz = this.lookZone;
    lz.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.lookPointer !== null) return;
      this.lookPointer = e.pointerId;
      try { lz.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    lz.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer) return;
      this.lookDX += e.clientX - this.lookLast.x; this.lookDY += e.clientY - this.lookLast.y;
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    const lookEnd = (e) => { if (e.pointerId === this.lookPointer) this.lookPointer = null; };
    lz.addEventListener('pointerup', lookEnd); lz.addEventListener('pointercancel', lookEnd); lz.addEventListener('lostpointercapture', lookEnd);

    const jb = this.jumpBtn;
    jb.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); this._first();
      try { jb.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      this.jumpQueued = true; this.jumpHeld = true; jb.classList.add('down');
    });
    const jEnd = () => { this.jumpHeld = false; jb.classList.remove('down'); };
    jb.addEventListener('pointerup', jEnd); jb.addEventListener('pointercancel', jEnd);

    const sb = this.sprintBtn;
    sb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._first(); this.setSprint(!this.sprint); });
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') { this.jumpQueued = true; this.jumpHeld = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.setSprint(true);
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.onPause) this.onPause(); }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.jumpHeld = false;
      if (this.enabled && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) this.setSprint(false);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  getMove() {
    let x = this.moveX, y = this.moveY;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }
  consumeLook() { const dx = this.lookDX, dy = this.lookDY; this.lookDX = 0; this.lookDY = 0; return { dx, dy }; }
  consumeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }
}
