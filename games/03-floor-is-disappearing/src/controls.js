// Touch controls: a floating rubber joystick pad (left half), camera swipe (right half) and the big
// yellow spring JUMP button. Keyboard works too for desktop testing (WASD/arrows, Space, Q/E, Esc).
import { ICON } from './icons.js';

export class Controls {
  constructor(root, { onPause, onFirstInput } = {}) {
    this.root = root;
    this.onPause = onPause;
    this.onFirstInput = onFirstInput;
    this.moveX = 0; this.moveY = 0;
    this.jumpQueued = false; this.jumpHeld = false;
    this.lookDX = 0;
    this.keys = new Set();
    this.enabled = false;
    this.joyPointer = null; this.lookPointer = null;
    this.joyRadius = 52;
    this.el = null;
    this._bindKeys();
  }

  mount() {
    if (this.el) this.el.remove();
    const el = document.createElement('div');
    el.className = 'pad-layer';
    el.innerHTML = `
      <div class="pad-zone"><div class="pad rest"><div class="pad-dome"></div></div></div>
      <div class="swipe-zone"></div>
      <button class="spring-btn" data-testid="jump" aria-label="Jump"><span class="spring-ico">${ICON.spring}</span><span class="spring-txt">JUMP</span></button>`;
    el.style.setProperty('--ctl-size', this.size ?? 1);
    el.style.setProperty('--ctl-alpha', this.alpha ?? 0.85);
    this.root.appendChild(el);
    this.el = el;
    this.joyZone = el.querySelector('.pad-zone');
    this.joyBase = el.querySelector('.pad');
    this.joyKnob = el.querySelector('.pad-dome');
    this.lookZone = el.querySelector('.swipe-zone');
    this.jumpBtn = el.querySelector('.spring-btn');
    this._home();
    this._bindTouch();
    this.enabled = true;
  }

  setLayout(size, alpha) {
    this.size = size; this.alpha = alpha;
    if (this.el) { this.el.style.setProperty('--ctl-size', size); this.el.style.setProperty('--ctl-alpha', alpha); }
  }
  setHidden(h) { if (this.el) this.el.style.display = h ? 'none' : ''; }

  unmount() {
    if (this.el) this.el.remove();
    this.el = null; this.enabled = false;
    this.reset();
  }

  reset() {
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false;
    this.lookDX = 0; this.joyPointer = null; this.lookPointer = null;
    if (this.joyKnob) { this.joyKnob.style.transform = ''; this._home(); this.joyBase.classList.add('rest'); }
    if (this.jumpBtn) this.jumpBtn.classList.remove('down');
  }

  _home() {
    const r = this.joyZone.getBoundingClientRect();
    this.joyHomePos = { x: Math.min(118, r.width * 0.42), y: r.height - 96 };
    this.joyBase.style.left = this.joyHomePos.x + 'px';
    this.joyBase.style.top = this.joyHomePos.y + 'px';
  }

  _first() { if (this.onFirstInput) this.onFirstInput(); }

  _bindTouch() {
    const z = this.joyZone;
    const setKnob = (dx, dy) => {
      const len = Math.hypot(dx, dy), max = this.joyRadius;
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
      this.joyOrigin = { x: Math.max(66, e.clientX - r.left), y: Math.min(r.height - 66, Math.max(66, e.clientY - r.top)) };
      this.joyBase.style.left = this.joyOrigin.x + 'px';
      this.joyBase.style.top = this.joyOrigin.y + 'px';
      this.joyBase.classList.remove('rest');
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
      this.joyKnob.style.transform = '';
      this._home(); this.joyBase.classList.add('rest');
    };
    z.addEventListener('pointerup', joyEnd);
    z.addEventListener('pointercancel', joyEnd);
    z.addEventListener('lostpointercapture', joyEnd);

    const lz = this.lookZone;
    lz.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.lookPointer !== null) return;
      this.lookPointer = e.pointerId;
      try { lz.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      this.lookLast = e.clientX;
    });
    lz.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer) return;
      this.lookDX += e.clientX - this.lookLast; this.lookLast = e.clientX;
    });
    const lookEnd = (e) => { if (e.pointerId === this.lookPointer) this.lookPointer = null; };
    lz.addEventListener('pointerup', lookEnd);
    lz.addEventListener('pointercancel', lookEnd);
    lz.addEventListener('lostpointercapture', lookEnd);

    const jb = this.jumpBtn;
    jb.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); this._first();
      try { jb.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      this.jumpQueued = true; this.jumpHeld = true; jb.classList.add('down');
    });
    const jEnd = () => { this.jumpHeld = false; jb.classList.remove('down'); };
    jb.addEventListener('pointerup', jEnd);
    jb.addEventListener('pointercancel', jEnd);
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') { this.jumpQueued = true; this.jumpHeld = true; e.preventDefault(); }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.onPause) this.onPause(); }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space') this.jumpHeld = false; });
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

  consumeLook() {
    let dx = this.lookDX;
    if (this.keys.has('KeyQ')) dx -= 6;
    if (this.keys.has('KeyE')) dx += 6;
    this.lookDX = 0;
    return dx;
  }

  consumeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }
}
