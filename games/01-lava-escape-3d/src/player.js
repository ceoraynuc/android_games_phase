import { MeshBuilder, StandardMaterial, Color3, Vector3, TransformNode, DynamicTexture } from '@babylonjs/core';

export const PHYS = {
  gravity: 30, jumpSpeed: 11, runSpeed: 6.5, sprintSpeed: 9.5,
  groundAccel: 55, airAccel: 24, radius: 0.35, height: 1.7,
  coyote: 0.12, jumpBuffer: 0.14, maxFall: 40,
};

function faceTexture(scene) {
  const t = new DynamicTexture('faceTex', { width: 128, height: 128 }, scene, false);
  const c = t.getContext();
  c.fillStyle = '#ffcf9e'; c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#2b1a12';
  c.fillRect(34, 44, 14, 20); c.fillRect(80, 44, 14, 20);
  c.fillStyle = '#ffffff'; c.fillRect(37, 47, 5, 6); c.fillRect(83, 47, 5, 6);
  c.strokeStyle = '#2b1a12'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.arc(64, 74, 22, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  c.fillStyle = 'rgba(255,120,120,0.5)'; c.fillRect(22, 76, 14, 8); c.fillRect(92, 76, 14, 8);
  t.update();
  return t;
}

export class Player {
  constructor(scene, shadowGen) {
    this.scene = scene;
    this.pos = new Vector3(0, 0, 0);
    this.vel = new Vector3(0, 0, 0);
    this.kb = new Vector3(0, 0, 0);
    this.grounded = false;
    this.ground = null;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.facing = 0;
    this.airTime = 0;
    this.animT = 0;
    this.stun = 0;
    this.dead = false;
    this.landedEvent = false;
    this.jumpedEvent = false;
    this.bumpEvent = false;
    this._buildMesh(shadowGen);
  }

  _buildMesh(shadowGen) {
    const s = this.scene;
    const m = (n, hex, em) => { const x = new StandardMaterial(n, s); x.diffuseColor = Color3.FromHexString(hex); x.specularColor = new Color3(0.1, 0.1, 0.1); if (em) x.emissiveColor = Color3.FromHexString(em); return x; };
    this.mats = {
      skin: m('pSkin', '#ffcf9e', '#2a1a10'), shirt: m('pShirt', '#ff5a36', '#2a0a00'), pants: m('pPants', '#2f5bd3', '#050a20'),
      shoe: m('pShoe', '#3a2a22'), hair: m('pHair', '#3a2414'),
    };
    const face = new StandardMaterial('pFace', s);
    face.diffuseTexture = faceTexture(s); face.specularColor = new Color3(0.05, 0.05, 0.05); face.emissiveColor = new Color3(0.15, 0.1, 0.06);
    this.mats.face = face;

    const root = new TransformNode('player', s);
    this.root = root;
    const body = new TransformNode('pBody', s); body.parent = root; this.body = body;
    const box = (n, w, h, d, mat, parent, x, y, z) => {
      const b = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, s);
      b.material = mat; b.parent = parent; b.position.set(x, y, z); b.isPickable = false;
      if (shadowGen) shadowGen.addShadowCaster(b, false);
      return b;
    };
    // torso
    this.torso = box('torso', 0.8, 0.75, 0.42, this.mats.shirt, body, 0, 1.08, 0);
    // head with face on front (+z)
    this.headPivot = new TransformNode('headPivot', s); this.headPivot.parent = body; this.headPivot.position.y = 1.47;
    this.head = box('head', 0.56, 0.52, 0.52, this.mats.skin, this.headPivot, 0, 0.26, 0);
    const faceP = MeshBuilder.CreatePlane('face', { width: 0.5, height: 0.46 }, s);
    faceP.material = face; faceP.parent = this.head; faceP.position.z = 0.265; faceP.rotation.y = Math.PI; faceP.isPickable = false;
    this.hair = box('hair', 0.6, 0.16, 0.56, this.mats.hair, this.head, 0, 0.27, -0.02);
    // limbs on pivots (shoulder / hip) so they swing naturally
    const limb = (n, x, y, w, h, mat, lowerMat) => {
      const piv = new TransformNode(n + 'Piv', s); piv.parent = body; piv.position.set(x, y, 0);
      const upper = box(n, w, h, 0.3, mat, piv, 0, -h / 2, 0);
      if (lowerMat) box(n + 'End', w + 0.02, 0.16, 0.34, lowerMat, piv, 0, -h + 0.06, 0.02);
      return piv;
    };
    this.armL = limb('armL', -0.53, 1.42, 0.26, 0.72, this.mats.shirt, this.mats.skin);
    this.armR = limb('armR', 0.53, 1.42, 0.26, 0.72, this.mats.shirt, this.mats.skin);
    this.legL = limb('legL', -0.2, 0.72, 0.36, 0.72, this.mats.pants, this.mats.shoe);
    this.legR = limb('legR', 0.2, 0.72, 0.36, 0.72, this.mats.pants, this.mats.shoe);

    // blob shadow (always shown; real shadows add to it on High)
    const blob = MeshBuilder.CreateDisc('blob', { radius: 0.5, tessellation: 18 }, s);
    const bm = new StandardMaterial('blobMat', s);
    bm.diffuseColor = new Color3(0, 0, 0); bm.specularColor = new Color3(0, 0, 0); bm.alpha = 0.35; bm.disableLighting = true;
    blob.material = bm; blob.rotation.x = Math.PI / 2; blob.isPickable = false;
    this.blob = blob;
  }

  spawn(p) {
    this.pos.set(p.x, p.y, p.z);
    this.vel.set(0, 0, 0); this.kb.set(0, 0, 0);
    this.grounded = false; this.ground = null; this.dead = false; this.stun = 0; this.airTime = 0;
    this.root.setEnabled(true); this.blob.setEnabled(true);
    this.facing = 0;
    this.sync(0);
  }

  // One fixed physics step. input: {x, y, sprint, jump(bool edge), jumpHeld}, camYaw radians
  step(dt, input, camYaw, world) {
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false;
    if (this.dead) return;
    const P = PHYS;
    // carry with ground platform
    if (this.grounded && this.ground && this.ground.active) {
      this.pos.x += this.ground.dx; this.pos.y += this.ground.dy; this.pos.z += this.ground.dz;
    }
    // kinematic pushes from moving solids
    for (const s of world.solids) {
      if (!s.active || (s.dx === 0 && s.dy === 0 && s.dz === 0)) continue;
      if (s === this.ground) continue;
      if (this._overlaps(s)) {
        const pen = this._penetration(s);
        if (pen) {
          this.pos.x += pen.x; this.pos.z += pen.z;
          if (pen.y > 0) { this.pos.y += pen.y; }
          if (s.isPusher) {
            const len = Math.hypot(pen.x, pen.z) || 1;
            this.kb.set(pen.x / len * 9, 0, pen.z / len * 9);
            this.vel.y = Math.max(this.vel.y, 5); this.grounded = false; this.stun = 0.35; this.bumpEvent = true;
          }
        }
      }
    }

    // input -> desired horizontal velocity (camera relative)
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let wx = rx * input.x + fx * input.y, wz = rz * input.x + fz * input.y;
    const mag = Math.min(1, Math.hypot(wx, wz));
    const speed = input.sprint ? P.sprintSpeed : P.runSpeed;
    const control = this.stun > 0 ? 0.25 : 1;
    const tx = wx * speed, tz = wz * speed;
    const accel = (this.grounded ? P.groundAccel : P.airAccel) * control;
    this.vel.x = approach(this.vel.x, tx, accel * dt);
    this.vel.z = approach(this.vel.z, tz, accel * dt);
    if (mag > 0.1) this.facing = lerpAngle(this.facing, Math.atan2(wx, wz), Math.min(1, dt * 14));
    this.stun = Math.max(0, this.stun - dt);

    // jump
    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    this.jumpBuf = input.jump ? P.jumpBuffer : Math.max(0, this.jumpBuf - dt);
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vel.y = P.jumpSpeed; this.grounded = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.jumpedEvent = true;
    }
    // gravity (slightly stronger when jump released early, for control)
    let g = P.gravity;
    if (this.vel.y > 0 && !input.jumpHeld) g *= 1.6;
    if (this.vel.y < 0) g *= 1.1;
    this.vel.y = Math.max(-P.maxFall, this.vel.y - g * dt);

    // knockback decay
    const kd = Math.exp(-3.5 * dt);
    this.kb.x *= kd; this.kb.z *= kd;

    const vx = this.vel.x + this.kb.x, vz = this.vel.z + this.kb.z;
    const wasGrounded = this.grounded;
    const prevVy = this.vel.y;
    this.grounded = false;
    const prevGround = this.ground;
    this.ground = null;

    // axis separated move + resolve
    this.pos.x += vx * dt; this._resolve(world, 'x', vx);
    this.pos.z += vz * dt; this._resolve(world, 'z', vz);
    this.pos.y += this.vel.y * dt; this._resolve(world, 'y', this.vel.y);

    // ground snap (stay attached when walking down off small moving offsets)
    if (!this.grounded && wasGrounded && this.vel.y <= 0 && prevGround && prevGround.active) {
      const top = prevGround.y + prevGround.hy;
      if (this._withinXZ(prevGround, -0.02) && this.pos.y > top - 0.05 && this.pos.y < top + 0.25) {
        this.pos.y = top; this.vel.y = 0; this.grounded = true; this.ground = prevGround;
      }
    }

    if (this.grounded) {
      if (!wasGrounded && this.airTime > 0.25 && prevVy < -4) this.landedEvent = true;
      this.airTime = 0;
    } else this.airTime += dt;

    // spinning bars
    for (const sp of world.spinners) this._spinnerHit(sp);
  }

  _withinXZ(s, margin) {
    const r = PHYS.radius + margin;
    return this.pos.x > s.x - s.hx - r && this.pos.x < s.x + s.hx + r && this.pos.z > s.z - s.hz - r && this.pos.z < s.z + s.hz + r;
  }

  _overlaps(s) {
    const r = PHYS.radius;
    return this.pos.x + r > s.x - s.hx && this.pos.x - r < s.x + s.hx &&
      this.pos.z + r > s.z - s.hz && this.pos.z - r < s.z + s.hz &&
      this.pos.y + PHYS.height > s.y - s.hy && this.pos.y < s.y + s.hy;
  }

  // smallest push to separate (horizontal preferred, or up onto the top)
  _penetration(s) {
    const r = PHYS.radius;
    const px1 = (s.x + s.hx) - (this.pos.x - r), px2 = (this.pos.x + r) - (s.x - s.hx);
    const pz1 = (s.z + s.hz) - (this.pos.z - r), pz2 = (this.pos.z + r) - (s.z - s.hz);
    const py = (s.y + s.hy) - this.pos.y;
    const opts = [
      { x: px1, y: 0, z: 0, m: px1 }, { x: -px2, y: 0, z: 0, m: px2 },
      { x: 0, y: 0, z: pz1, m: pz1 }, { x: 0, y: 0, z: -pz2, m: pz2 },
    ];
    if (py < 0.5) opts.push({ x: 0, y: py, z: 0, m: py });
    opts.sort((a, b) => a.m - b.m);
    return opts[0];
  }

  _resolve(world, axis, v) {
    const r = PHYS.radius, H = PHYS.height;
    for (const s of world.solids) {
      if (!s.active) continue;
      if (!(this.pos.x + r > s.x - s.hx && this.pos.x - r < s.x + s.hx &&
        this.pos.z + r > s.z - s.hz && this.pos.z - r < s.z + s.hz &&
        this.pos.y + H > s.y - s.hy && this.pos.y < s.y + s.hy)) continue;
      if (axis === 'x') {
        // allow stepping onto a ledge that is only slightly higher
        const top = s.y + s.hy;
        if (top - this.pos.y < 0.3 && this.vel.y <= 0.5) { this.pos.y = top; this.vel.y = 0; this.grounded = true; this.ground = s; continue; }
        this.pos.x = v > 0 ? s.x - s.hx - r - 0.001 : s.x + s.hx + r + 0.001;
        this.vel.x = 0; this.kb.x *= -0.3;
      } else if (axis === 'z') {
        const top = s.y + s.hy;
        if (top - this.pos.y < 0.3 && this.vel.y <= 0.5) { this.pos.y = top; this.vel.y = 0; this.grounded = true; this.ground = s; continue; }
        this.pos.z = v > 0 ? s.z - s.hz - r - 0.001 : s.z + s.hz + r + 0.001;
        this.vel.z = 0; this.kb.z *= -0.3;
      } else {
        if (v <= 0) {
          this.pos.y = s.y + s.hy; this.vel.y = 0; this.grounded = true; this.ground = s;
        } else {
          this.pos.y = s.y - s.hy - H - 0.001; this.vel.y = 0;
        }
      }
    }
  }

  _spinnerHit(sp) {
    const sl = sp.solid;
    const baseY = sl.y + sl.hy;
    const y0 = baseY + sp.y0, y1 = baseY + sp.y1;
    if (this.pos.y > y1 || this.pos.y + PHYS.height < y0) return;
    const px = this.pos.x - sl.x, pz = this.pos.z - sl.z;
    const c = Math.cos(sp.angle), s = Math.sin(sp.angle);
    // bar local axes in world xz: X=(c,-s), Z=(s,c)
    const lx = px * c - pz * s;
    const lz = px * s + pz * c;
    const r = PHYS.radius;
    if (Math.abs(lx) > sp.len + r || Math.abs(lz) > sp.ht + r) return;
    const side = lz >= 0 ? 1 : -1;
    const newLz = side * (sp.ht + r + 0.02);
    // back to world
    const nx = s * side, nz = c * side;
    this.pos.x = sl.x + lx * c + newLz * s;
    this.pos.z = sl.z - lx * s + newLz * c;
    const tangential = Math.abs(sp.speed) * Math.max(1.5, Math.abs(lx));
    const push = 5 + tangential * 1.1;
    this.kb.set(nx * push, 0, nz * push);
    this.vel.x = 0; this.vel.z = 0;
    this.vel.y = Math.max(this.vel.y, 5.5);
    this.grounded = false; this.ground = null; this.stun = 0.4; this.bumpEvent = true;
  }

  // visuals
  sync(dt, world) {
    this.root.position.copyFrom(this.pos);
    this.root.rotation.y = this.facing;
    this.animT += dt;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const k = Math.min(1, dt * 12);
    let aL = 0, aR = 0, lL = 0, lR = 0, armOut = 0, bob = 0, lean = 0;
    if (this.dead) {
      // nothing (hidden / sinking)
    } else if (this.grounded) {
      if (hs > 0.5) {
        const f = hs * 1.55;
        this.runPhase = (this.runPhase || 0) + dt * f;
        const sw = Math.sin(this.runPhase) * Math.min(1, hs / 6) * 0.95;
        aL = sw; aR = -sw; lL = -sw; lR = sw;
        bob = Math.abs(Math.cos(this.runPhase)) * 0.08;
        lean = Math.min(0.25, hs * 0.025);
      } else {
        bob = Math.sin(this.animT * 2.5) * 0.02;
        aL = Math.sin(this.animT * 2.5) * 0.05; aR = -aL;
      }
    } else if (this.vel.y > 0) {
      // jump pose: arms up, one knee up
      aL = -2.6; aR = -2.6; lL = -0.7; lR = 0.25; armOut = 0.25;
    } else {
      // falling: flail when falling for a while
      const fl = this.airTime > 0.45 ? Math.sin(this.animT * 22) * 0.6 : 0;
      aL = -2.2 + fl; aR = -2.2 - fl; lL = 0.3 + fl * 0.5; lR = -0.3 - fl * 0.5; armOut = 0.5;
    }
    this.armL.rotation.x += (aL - this.armL.rotation.x) * k;
    this.armR.rotation.x += (aR - this.armR.rotation.x) * k;
    this.legL.rotation.x += (lL - this.legL.rotation.x) * k;
    this.legR.rotation.x += (lR - this.legR.rotation.x) * k;
    this.armL.rotation.z += (-armOut - this.armL.rotation.z) * k;
    this.armR.rotation.z += (armOut - this.armR.rotation.z) * k;
    this.body.position.y += (bob - this.body.position.y) * k;
    this.body.rotation.x += (lean - this.body.rotation.x) * k;

    // blob shadow onto the surface below
    if (world) {
      let best = -Infinity;
      for (const s of world.solids) {
        if (!s.active) continue;
        const top = s.y + s.hy;
        if (top <= this.pos.y + 0.05 && top > best && Math.abs(this.pos.x - s.x) < s.hx && Math.abs(this.pos.z - s.z) < s.hz) best = top;
      }
      if (best > -Infinity) {
        const hgt = this.pos.y - best;
        const sc = Math.max(0.35, 1 - hgt * 0.12);
        this.blob.setEnabled(!this.dead);
        this.blob.position.set(this.pos.x, best + 0.03, this.pos.z);
        this.blob.scaling.set(sc, sc, sc);
        this.blob.material.alpha = 0.38 * sc;
      } else this.blob.setEnabled(false);
    }
  }

  setVisible(v) { this.root.setEnabled(v); this.blob.setEnabled(v); }
}

function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
