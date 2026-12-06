import { ICONS } from './ui.js';

// Touch controls: floating virtual joystick (left), camera swipe (right), a big JUMP button and
// optional tilt steering (device orientation).
// Keyboard works too for desktop testing, but no keyboard or mouse is needed.
export class Controls {
  constructor(root, { onPause, onFirstInput } = {}) {
    this.root = root;
    this.onPause = onPause;
    this.onFirstInput = onFirstInput;
    this.moveX = 0; this.moveY = 0;
    this.jumpQueued = false; this.jumpHeld = false;
        this.lookDX = 0; this.lookDY = 0;
    this.keys = new Set();
    this.enabled = false;
    this.joyPointer = null; this.lookPointer = null;
    this.joyRadius = 54;
    this.el = null;
    this._bindKeys();
  }

  mount() {
    if (this.el) this.el.remove();
    const el = document.createElement('div');
    el.className = 'controls';
    el.innerHTML = `
      <div class="joy-zone"><div class="joy-base idle"><div class="joy-knob"></div></div></div>
      <div class="look-zone"></div>
      <div class="act-btn jump-btn" data-testid="jump"><span class="i">${ICONS.jump}</span><span class="l">JUMP</span></div>`;
    el.style.setProperty('--ctl-size', this.size ?? 1);
    el.style.setProperty('--ctl-alpha', this.alpha ?? 0.8);
    this.root.appendChild(el);
    this.el = el;
    this.joyZone = el.querySelector('.joy-zone');
    this.joyBase = el.querySelector('.joy-base');
    this.joyKnob = el.querySelector('.joy-knob');
    this.lookZone = el.querySelector('.look-zone');
    this.jumpBtn = el.querySelector('.jump-btn');
    this._placeJoyHome();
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
    this.el = null;
    this.enabled = false;
    this.reset();
  }

  reset() {
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false;
    this.lookDX = 0; this.lookDY = 0; this.joyPointer = null; this.lookPointer = null;
    if (this.joyKnob) { this.joyKnob.style.transform = ''; this._placeJoyHome(); this.joyBase.classList.add('idle'); }
    if (this.jumpBtn) this.jumpBtn.classList.remove('down');
  }

  // ---------- tilt steering ----------
  setTilt(on) {
    this.tiltOn = on;
    this.tiltX = 0; this.tiltY = 0; this.tiltBase = null;
    if (on && !this._tiltBound) {
      this._tiltBound = true;
      const start = () => window.addEventListener('deviceorientation', (e) => this._onTilt(e));
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') start(); }).catch(() => {});
      } else start();
    }
  }
  recalibrateTilt() { this.tiltBase = null; }
  _onTilt(e) {
    if (!this.tiltOn || e.beta === null) return;
    const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 90;
    // landscape: beta = left/right roll of the phone, gamma = forward/back
    const side = ang === 270 || ang === -90 ? -1 : 1;
    const steer = e.beta * side;
    const fwd = -e.gamma * side;
    if (!this.tiltBase) this.tiltBase = { steer, fwd };
    const dz = (v) => (Math.abs(v) < 3 ? 0 : (v - Math.sign(v) * 3) / 18);
    this.tiltX = Math.max(-1, Math.min(1, dz(steer - this.tiltBase.steer)));
    this.tiltY = Math.max(-1, Math.min(1, dz(fwd - this.tiltBase.fwd)));
  }

  _placeJoyHome() {
    const r = this.joyZone.getBoundingClientRect();
    this.joyHome = { x: Math.min(120, r.width * 0.45), y: r.height - 100 };
    this.joyBase.style.left = this.joyHome.x + 'px';
    this.joyBase.style.top = this.joyHome.y + 'px';
  }

  _first() { if (this.onFirstInput) this.onFirstInput(); }

  _bindTouch() {
    const z = this.joyZone;
    const setKnob = (dx, dy) => {
      const len = Math.hypot(dx, dy);
      const max = this.joyRadius;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      let nx = dx / max, ny = -dy / max;
      const m = Math.hypot(nx, ny);
      if (m < 0.12) { nx = 0; ny = 0; }
      this.moveX = nx; this.moveY = ny;
    };
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.joyPointer !== null) return;
      this.joyPointer = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (_) {}
      const r = z.getBoundingClientRect();
      this.joyOrigin = { x: Math.max(70, e.clientX - r.left), y: Math.min(r.height - 70, Math.max(70, e.clientY - r.top)) };
      this.joyBase.style.left = this.joyOrigin.x + 'px';
      this.joyBase.style.top = this.joyOrigin.y + 'px';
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
      this.joyPointer = null;
      this.moveX = 0; this.moveY = 0;
      this.joyKnob.style.transform = '';
      this._placeJoyHome();
      this.joyBase.classList.add('idle');
    };
    z.addEventListener('pointerup', joyEnd);
    z.addEventListener('pointercancel', joyEnd);
    z.addEventListener('lostpointercapture', joyEnd);

    const lz = this.lookZone;
    lz.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.lookPointer !== null) return;
      this.lookPointer = e.pointerId;
      try { lz.setPointerCapture(e.pointerId); } catch (_) {}
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    lz.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer) return;
      this.lookDX += e.clientX - this.lookLast.x;
      this.lookDY += e.clientY - this.lookLast.y;
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    const lookEnd = (e) => { if (e.pointerId === this.lookPointer) this.lookPointer = null; };
    lz.addEventListener('pointerup', lookEnd);
    lz.addEventListener('pointercancel', lookEnd);
    lz.addEventListener('lostpointercapture', lookEnd);

    const jb = this.jumpBtn;
    jb.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); this._first();
      try { jb.setPointerCapture(e.pointerId); } catch (_) {}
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
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.jumpHeld = false;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Joystick vector (x right, y forward) combined with keyboard.
  getMove() {
    let x = this.moveX, y = this.moveY;
    if (this.tiltOn && this.joyPointer === null) { x += this.tiltX; y += this.tiltY; }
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
    let dx = this.lookDX, dy = this.lookDY;
    if (this.keys.has('KeyQ')) dx -= 6;
    if (this.keys.has('KeyE')) dx += 6;
    this.lookDX = 0; this.lookDY = 0;
    return { dx, dy };
  }

  consumeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }
}
