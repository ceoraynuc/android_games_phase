// Touch controls for Treasure Island: a rope-ring joystick with a painted float (left), camera
// swipe (right half), a coral life-float Jump button and a turquoise Grab plank that lights up
// when Kai is next to something. Keyboard for desktop testing (WASD/arrows, Space, E, Esc).
// (Pointer handling shares the input technique of the earlier games; the look is this game's own.)
export class Controls {
  constructor(root, { onPause, onFirstInput } = {}) {
    this.root = root; this.onPause = onPause; this.onFirstInput = onFirstInput;
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false; this.grabQueued = false;
    this.lookDX = 0; this.keys = new Set(); this.enabled = false;
    this.joyPointer = null; this.lookPointer = null; this.joyRadius = 50; this.el = null; this.size = 1; this.alpha = 0.92;
    this._bindKeys();
  }

  mount() {
    if (this.el) this.el.remove();
    const el = document.createElement('div');
    el.className = 'pad';
    el.innerHTML = `
      <div class="pad-joy" data-testid="joyzone"><div class="ring idle"><div class="float"></div></div></div>
      <div class="pad-look" data-testid="lookzone"></div>
      <button class="pad-grab" data-testid="grab" aria-label="Grab"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 26V13a3 3 0 0 1 6 0v9-12a3 3 0 0 1 6 0v12-9a3 3 0 0 1 6 0v11-6a3 3 0 0 1 6 0v12c0 8-6 14-14 14h-2c-5 0-8-2-11-6l-6-8a3 3 0 0 1 5-4z" fill="currentColor"/></svg><span>Grab</span></button>
      <button class="pad-jump" data-testid="jump" aria-label="Jump"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8 L36 22 H28 V38 H20 V22 H12 Z" fill="currentColor"/></svg></button>`;
    el.style.setProperty('--pad-size', this.size);
    el.style.setProperty('--pad-alpha', this.alpha);
    this.root.appendChild(el);
    this.el = el;
    this.joyZone = el.querySelector('.pad-joy');
    this.joyBase = el.querySelector('.ring');
    this.joyKnob = el.querySelector('.float');
    this.lookZone = el.querySelector('.pad-look');
    this.jumpBtn = el.querySelector('.pad-jump');
    this.grabBtn = el.querySelector('.pad-grab');
    this.grabLabel = this.grabBtn.querySelector('span');
    this._placeJoyHome();
    this._bindTouch();
    this.enabled = true;
  }
  setLayout(size, alpha) { this.size = size; this.alpha = alpha; if (this.el) { this.el.style.setProperty('--pad-size', size); this.el.style.setProperty('--pad-alpha', alpha); } }
  setHidden(h) { if (this.el) this.el.style.display = h ? 'none' : ''; }
  setGrab(label) {
    if (!this.grabBtn) return;
    const on = !!label;
    this.grabBtn.classList.toggle('live', on);
    if (on && this.grabLabel.textContent !== label) this.grabLabel.textContent = label;
  }
  unmount() { if (this.el) this.el.remove(); this.el = null; this.enabled = false; this.reset(); }
  reset() {
    this.moveX = 0; this.moveY = 0; this.jumpQueued = false; this.jumpHeld = false; this.grabQueued = false;
    this.lookDX = 0; this.joyPointer = null; this.lookPointer = null;
    if (this.joyKnob) { this.joyKnob.style.transform = ''; this._placeJoyHome(); this.joyBase.classList.add('idle'); }
  }
  _placeJoyHome() {
    const r = this.joyZone.getBoundingClientRect();
    this.joyHome = { x: Math.min(112, r.width * 0.4), y: r.height - 92 };
    this.joyBase.style.left = this.joyHome.x + 'px'; this.joyBase.style.top = this.joyHome.y + 'px';
  }
  _first() { if (this.onFirstInput) this.onFirstInput(); }

  _bindTouch() {
    const z = this.joyZone;
    const setKnob = (dx, dy) => {
      const len = Math.hypot(dx, dy), max = this.joyRadius * this.size;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      let nx = dx / max, ny = -dy / max;
      if (Math.hypot(nx, ny) < 0.1) { nx = 0; ny = 0; }
      this.moveX = nx; this.moveY = ny;
    };
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this._first();
      if (this.joyPointer !== null) return;
      this.joyPointer = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      const r = z.getBoundingClientRect();
      this.joyOrigin = { x: Math.max(66, e.clientX - r.left), y: Math.min(r.height - 66, Math.max(66, e.clientY - r.top)) };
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
      this.lookDX += e.clientX - this.lookLast.x;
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
    const gb = this.grabBtn;
    gb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._first(); this.grabQueued = true; gb.classList.add('down'); });
    const gEnd = () => gb.classList.remove('down');
    gb.addEventListener('pointerup', gEnd); gb.addEventListener('pointercancel', gEnd);
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.enabled) return;
      if (e.code === 'Space') { this.jumpQueued = true; this.jumpHeld = true; e.preventDefault(); }
      if (e.code === 'KeyE' || e.code === 'Enter') this.grabQueued = true;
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
  consumeLook() { const dx = this.lookDX; this.lookDX = 0; return dx; }
  consumeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }
  consumeGrab() { const g = this.grabQueued; this.grabQueued = false; return g; }
}
