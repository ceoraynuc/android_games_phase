// Contestant visuals driven by the simulation: an idle/walk/run gait picked by speed with hysteresis
// and blended smoothly; the step cycle advances with the distance covered so planted feet move at
// exactly the ground speed (no foot sliding); each foot keeps its own lane (they never cross); arms
// swing against the legs; lean into starts, back on stops and sideways into turns; stretch on take-off and squash on landing, arms up in the air,
// flailing while falling, waving when showboating, wobble when shoved, sweat when panicking, plus a
// blob shadow on the tile below and a marker over the player.
import { MeshBuilder, Vector3, StandardMaterial, Color3, Mesh, Matrix } from '@babylonjs/core';
import { buildBean, radialTexture, plastic, C3 } from './props.js';

const lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

export class BeanView {
  constructor(scene, mats, look, key, isPlayer) {
    this.scene = scene;
    this.parts = buildBean(scene, look, key, mats, { tess: isPlayer ? 32 : 24 });
    this.root = this.parts.root;
    this.phase = Math.random() * 6; this.squash = 0; this.squashV = 0; this.yaw = 0; this.lean = 0; this.spin = 0;
    this.blink = 2 + Math.random() * 3; this.wasGround = true; this.airT = 0;
    // blob shadow: one shared thin-instanced quad for every contestant
    this.blobIdx = BeanView.acquireBlob(scene);
    if (isPlayer) {
      const mk = MeshBuilder.CreateCylinder('marker', { diameterTop: 0.6, diameterBottom: 0, height: 0.55, tessellation: 4 }, scene);
      mk.material = plastic(scene, 'markerM', '#FFD43B', { emissive: 0.5, rim: 0.3 });
      mk.rotation.x = 0; this.marker = mk;
      const halo = MeshBuilder.CreateTorus('halo', { diameter: 1.05, thickness: 0.09, tessellation: 32 }, scene);
      halo.material = plastic(scene, 'haloM', '#FFD43B', { emissive: 0.6, rim: 0 }); halo.isPickable = false;
      this.halo = halo;
    }
    // sweat drop for panicking contestants
    this.sweat = MeshBuilder.CreateSphere('sweat', { diameter: 0.14, segments: 6 }, scene);
    this.sweat.material = BeanView.sweatMat || (BeanView.sweatMat = plastic(scene, 'sweatM', '#8FD3FF', { spec: 1, power: 90, emissive: 0.2 }));
    this.sweat.parent = this.parts.head; this.sweat.position.set(0.33, 0.3, 0.1); this.sweat.scaling.set(0.8, 1.2, 0.8); this.sweat.setEnabled(false);
  }

  static acquireBlob(scene) {
    let B = BeanView.blob;
    if (!B || B.scene !== scene) {
      const m = new StandardMaterial('blobM', scene); m.diffuseTexture = radialTexture(scene, 'blobTex'); m.diffuseTexture.hasAlpha = true; m.useAlphaFromDiffuseTexture = true;
      m.disableLighting = true; m.emissiveColor = new Color3(1, 1, 1); m.zOffset = -2;
      const mesh = MeshBuilder.CreateGround('blobs', { width: 1.2, height: 1.2 }, scene); mesh.material = m; mesh.isPickable = false;
      const buf = new Float32Array(32 * 16);
      mesh.thinInstanceSetBuffer('matrix', buf, 16, false);
      mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true;
      B = BeanView.blob = { scene, mesh, buf, used: new Array(32).fill(false), dirty: false };
    }
    const i = B.used.indexOf(false); B.used[i] = true; return i;
  }
  static flushBlobs() { const B = BeanView.blob; if (B && B.dirty) { B.mesh.thinInstanceBufferUpdated('matrix'); B.dirty = false; } }
  setVisible(v) { this.root.setEnabled(v); if (!v) this.setBlob(null); if (this.marker) { this.marker.setEnabled(v); if (!v) this.halo.setEnabled(false); } }

  setBlob(p, k = 1) {
    const B = BeanView.blob; if (!B || this.blobIdx < 0) return;
    const o = this.blobIdx * 16;
    B.buf.fill(0, o, o + 16);
    if (p) { B.buf[o] = k; B.buf[o + 5] = 1; B.buf[o + 10] = k; B.buf[o + 12] = p.x; B.buf[o + 13] = p.y; B.buf[o + 14] = p.z; B.buf[o + 15] = 1; }
    B.dirty = true;
  }

  dispose() { this.setBlob(null); if (BeanView.blob) BeanView.blob.used[this.blobIdx] = false; this.blobIdx = -1; const mat = this.parts.mat; this.root.dispose(false, false); mat.diffuseTexture?.dispose(); mat.dispose(); if (this.marker) { this.marker.dispose(false, true); this.halo.dispose(false, true); } }

  // b: sim bean; arena for shadows; dt render dt; t time; extra: { celebrate, sad, pose }
  update(b, arena, dt, t, extra = {}) {
    const P = this.parts;
    this.root.position.set(b.x, b.y, b.z);
    dt = Math.max(1e-4, dt);
    const sp = Math.hypot(b.vx, b.vz);
    const ground = !!b.onGround;
    // ---- gait: idle / walk / run with hysteresis, smoothed weights (no pops between them) ----
    if (this.gait === undefined) { this.gait = 'idle'; this.runW = 0; this.moveW = 0; this.lastSp = 0; this.accF = 0; this.roll = 0; this.lastYaw = b.yaw || 0; }
    if (this.gait === 'idle' && sp > 0.45) this.gait = 'walk';
    if (this.gait === 'walk' && sp > 4.4) this.gait = 'run';
    if (this.gait === 'run' && sp < 3.5) this.gait = 'walk';
    if (this.gait !== 'idle' && sp < 0.25) this.gait = 'idle';
    const ease = (k) => Math.min(1, dt * k);
    this.runW += ((this.gait === 'run' ? 1 : 0) - this.runW) * ease(7);
    this.moveW += ((ground && this.gait !== 'idle' ? Math.min(1, sp / 1.1) : 0) - this.moveW) * ease(ground ? 12 : 18);
    const rw = this.runW, mw = this.moveW;
    // forward acceleration (lean into a start, lean back on a hard stop)
    const acc = (sp - this.lastSp) / dt; this.lastSp = sp;
    this.accF += (Math.max(-30, Math.min(30, acc)) - this.accF) * ease(10);
    // facing + turn lean (roll into the turn, scaled by speed)
    const targetYaw = sp > 0.5 ? Math.atan2(b.vx, b.vz) : b.yaw;
    const prevYaw = this.yaw;
    this.yaw = angLerp(this.yaw, extra.faceYaw ?? targetYaw, ease(12));
    let dy = this.yaw - prevYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    const yawRate = dy / dt;
    this.roll += (Math.max(-0.22, Math.min(0.22, -yawRate * sp * 0.018)) * (ground ? 1 : 0.4) - this.roll) * ease(8);
    this.root.rotation.y = this.yaw + this.spin;
    // landing / take-off squash spring
    if (ground && !this.wasGround) { this.squashV -= Math.min(9, 2 + (b.landV || 6) * 0.5); }
    if (!ground && this.wasGround && b.vy > 3) this.squashV += 6;
    this.wasGround = ground;
    this.squashV += (-this.squash * 160 - this.squashV * 12) * dt;
    this.squash += this.squashV * dt;
    // ---- stride: the cycle (two steps) advances with the distance covered, so planted feet move
    // backwards at exactly the ground speed (no sliding). Walk: long stance, low lift. Run: short
    // stance with a flight phase, higher knees, more bounce.
    const cycWalk = Math.min(1.15, 0.5 + sp * 0.22), cycRun = Math.min(1.75, 0.95 + sp * 0.13);
    const cyc = cycWalk + (cycRun - cycWalk) * rw;
    const duty = 0.62 + (0.36 - 0.62) * rw;
    if (ground) this.phase = (this.phase + sp * dt / cyc) % 1;
    const L = duty * cyc;                     // how far a foot travels under the body while planted
    const lift = 0.07 + 0.09 * rw;
    const feet = [0, 0.5].map((off) => {
      const u = (this.phase + off) % 1;
      if (u < duty) { const s = u / duty; return { z: (0.5 - s) * L, y: 0, pitch: 0, s: -1 }; }
      const s = (u - duty) / (1 - duty), e = s * s * (3 - 2 * s);
      return { z: (-0.5 + e) * L, y: lift * Math.sin(Math.PI * s), pitch: -0.5 * Math.sin(Math.PI * s), s };
    });
    // body bounce: walking rides highest over the planted foot, running dips on contact and rises in flight
    const ph2 = Math.cos(4 * Math.PI * (this.phase - duty / 2));
    const bob = mw * (0.022 * (0.5 + 0.5 * ph2) * (1 - rw) + rw * (0.035 - 0.05 * (0.5 + 0.5 * ph2)));
    let sy = 1 + this.squash * 0.35 - mw * rw * 0.03 * (0.5 + 0.5 * ph2);
    if (!ground) sy += Math.max(-0.1, Math.min(0.14, b.vy * 0.012));
    const sxz = 1 / Math.sqrt(Math.max(0.6, sy));
    P.body.scaling.set(sxz, sy, sxz);
    P.body.position.y = ground ? bob : 0.02;
    if (!(ground && mw > 0.05)) P.body.position.y += Math.sin(t * 2.2 + this.phase * 6) * 0.01 * (ground ? 1 : 0);
    const leanT = ground ? (sp / 6.2) * (0.05 + 0.13 * rw) + Math.max(-0.16, Math.min(0.12, this.accF * 0.006)) : 0.04;
    this.lean = lerp(this.lean, leanT, ease(9));
    P.body.rotation.x = this.lean;
    const sway = mw * (1 - rw) * 0.035 * Math.sin(2 * Math.PI * this.phase);  // walking waddle side to side
    P.body.rotation.z = (b.stagger > 0 ? Math.sin(t * 40) * 0.25 : 0) + this.roll + sway;
    // ---- feet: each in its own lane (never crossing), opposite phase ----
    const lane = 0.17 + 0.02 * rw;
    const air = !ground;
    this.airK = lerp(this.airK || 0, air ? 1 : 0, ease(air ? 14 : 20));
    const ak = this.airK;
    for (let i = 0; i < 2; i++) {
      const f = P.feet[i], g = feet[i], sx = i ? 1 : -1;
      // in the air: one foot tucked forward, the other trailing (a hop pose)
      const az = i ? -0.1 : 0.14, ay = i ? 0.1 : 0.16;
      const gz = 0.05 + g.z * mw, gy = 0.05 + g.y * mw;
      f.position.x = sx * lane;
      f.position.z = gz * (1 - ak) + az * ak;
      f.position.y = gy * (1 - ak) + (0.05 + ay) * ak;
      f.rotation.x = g.pitch * mw * (1 - ak) - 0.35 * ak;
    }
    // arms
    const falling = !b.alive || (b.vy < -9);
    // arms swing against the legs: left arm back when the left foot is forward
    const armAmp = (0.5 + 0.55 * rw) * mw / Math.max(0.2, L / 2);
    let aL = 0, aR = 0, zL = -0.15, zR = 0.15;
    if (extra.celebrate) { aL = aR = -2.6 + Math.sin(t * 10) * 0.4; zL = -0.5; zR = 0.5; this.spin += dt * 3 * (Math.sin(t * 2) > 0.6 ? 1 : 0); }
    else if (extra.sad) { aL = aR = 0.2; zL = -0.05; zR = 0.05; }
    else if (falling) { aL = -2.4 + Math.sin(t * 22) * 0.7; aR = -2.4 + Math.cos(t * 20) * 0.7; zL = -0.6; zR = 0.6; }
    else if (!ground) { aL = aR = -2.0; zL = -0.45; zR = 0.45; }
    else if (b.waving) { aR = -2.7; zR = 0.5 + Math.sin(t * 12) * 0.45; }
    else if (mw > 0.05) { aL = feet[0].z * armAmp + (Math.sin(t * 1.7 + this.phase) * 0.06) * (1 - mw); aR = feet[1].z * armAmp; zL = -0.15 - 0.15 * rw * mw; zR = -zL; }
    else { aL = Math.sin(t * 1.7 + this.phase) * 0.06; aR = -aL; }
    if (!extra.celebrate) this.spin = lerp(this.spin, 0, ease(6));
    const ak2 = ease(mw > 0.05 && ground ? 22 : 14);
    P.arms[0].rotation.x = lerp(P.arms[0].rotation.x, aL, ak2);
    P.arms[1].rotation.x = lerp(P.arms[1].rotation.x, aR, ak2);
    P.arms[0].rotation.z = lerp(P.arms[0].rotation.z, zL, ak2);
    P.arms[1].rotation.z = lerp(P.arms[1].rotation.z, zR, ak2);
    // eyes: blink, look scared when falling
    this.blink -= dt;
    const blinkS = this.blink < 0.12 ? 0.15 : 1;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3.5;
    const scared = falling || (b.panic > 0.5) || extra.sad;
    for (const e of P.eyes) { e.white.scaling.y = blinkS * (scared ? 1.22 : 1); e.white.scaling.x = scared ? 1.12 : 1; e.pupil.position.y = (extra.sad ? -0.05 : 0) - 0.02; }
    this.sweat.setEnabled(!!(b.panic > 0.45 && b.alive && !extra.celebrate));
    if (this.sweat.isEnabled()) this.sweat.position.y = 0.3 - ((t * 0.8) % 1) * 0.35;
    // shadow on the tile below
    let sy0 = null;
    if (arena) {
      for (let f = 0; f < arena.floorCount; f++) {
        if (arena.floorY[f] <= b.y + 0.05) { const tl = arena.support(f, b.x, b.z); if (tl) { sy0 = tl.y + (tl.anim ? tl.anim.y : 0); break; } }
      }
    }
    if (sy0 !== null && b.y - sy0 < 8) {
      const hh = b.y - sy0, k = Math.max(0.35, 1 - hh * 0.12);
      this.setBlob({ x: b.x, y: sy0 + 0.02, z: b.z }, k);
    } else this.setBlob(null);
    if (this.marker) {
      this.marker.position.set(b.x, b.y + 2.05 + Math.sin(t * 4) * 0.08, b.z);
      this.marker.rotation.y += dt * 2.5;
      this.marker.setEnabled(b.alive && !extra.hideMarker);
      if (sy0 !== null && b.alive && !extra.hideMarker) { this.halo.setEnabled(true); this.halo.position.set(b.x, sy0 + 0.06, b.z); const k = 1 + Math.sin(t * 5) * 0.06; this.halo.scaling.set(k, 1, k); }
      else this.halo.setEnabled(false);
    }
  }
}
