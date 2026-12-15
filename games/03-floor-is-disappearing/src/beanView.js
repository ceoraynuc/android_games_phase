// Contestant visuals driven by the simulation: waddle cycle matched to speed (feet step, body
// squashes on each step, arms swing), stretch on take-off and squash on landing, arms up in the air,
// flailing while falling, waving when showboating, wobble when shoved, sweat when panicking, plus a
// blob shadow on the tile below and a marker over the player.
import { MeshBuilder, Vector3, StandardMaterial, Color3, Mesh, Matrix } from '@babylonjs/core';
import { buildBean, radialTexture, plastic, C3 } from './props.js';
import { Gait } from './gait.js';

const lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

export class BeanView {
  constructor(scene, mats, look, key, isPlayer) {
    this.scene = scene;
    this.parts = buildBean(scene, look, key, mats, { tess: isPlayer ? 32 : 24 });
    this.root = this.parts.root;
    this.gait = new Gait({ legLen: 0.42 }); this.gait.phase = Math.random(); this.phase = 0; this.squash = 0; this.squashV = 0; this.yaw = 0; this.lean = 0; this.spin = 0;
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
    const sp = Math.hypot(b.vx, b.vz);
    const moving = b.onGround && sp > 0.6;
    const targetYaw = sp > 0.5 ? Math.atan2(b.vx, b.vz) : b.yaw;
    // turn-rate limit (Dec 15): the body eases round but never faster than ~11 rad/s on the ground
    // (a 180° turn takes ~0.3 s; slower in the air), so it no longer snaps to face a new direction
    { const want = angLerp(this.yaw, extra.faceYaw ?? targetYaw, Math.min(1, dt * 12)) - this.yaw;
      const lim = (extra.faceYaw !== undefined ? 30 : b.onGround ? 11 : 7) * dt;
      this.yaw += Math.max(-lim, Math.min(lim, want)); }
    this.root.rotation.y = this.yaw + this.spin;
    // landing / take-off squash spring
    if (b.onGround && !this.wasGround) { this.squashV -= Math.min(9, 2 + (b.landV || 6) * 0.5); }
    if (!b.onGround && this.wasGround && b.vy > 3) this.squashV += 6;
    this.wasGround = b.onGround;
    this.squashV += (-this.squash * 160 - this.squashV * 12) * dt;
    this.squash += this.squashV * dt;
    // gait (src/gait.js): phase and step length come from the real ground speed, so a planted foot
    // stays planted (no sliding); calm walk at low speed, run above ~1.6 m/s with hysteresis
    const G = this.gait.update(dt, b.onGround ? sp : 0, { grounded: b.onGround, yaw: this.yaw });
    this.phase = G.phase * Math.PI * 2;
    const step = moving ? Math.sin(this.phase * 2) * G.amp : 0;
    const bob = (b.onGround ? G.bob * 0.6 : 0) + Math.sin(t * 2.2 + this.phase) * 0.012 * (1 - G.amp);
    let sy = 1 + this.squash * 0.35 + (moving ? -Math.abs(step) * 0.04 : 0);
    if (!b.onGround) sy += Math.max(-0.1, Math.min(0.14, b.vy * 0.012));
    const sxz = 1 / Math.sqrt(Math.max(0.6, sy));
    P.body.scaling.set(sxz, sy, sxz);
    P.body.position.y = bob;
    this.lean = lerp(this.lean, b.onGround ? G.lean : 0, Math.min(1, dt * 8));
    P.body.rotation.x = this.lean;
    // stagger (bumped): a damped wobble plus a lean back, like a body catching its balance
    P.body.rotation.z = (b.stagger > 0 ? Math.sin(t * 26) * 0.18 * Math.min(1, b.stagger * 2) : 0) + step * 0.04 * (1 - G.run) - G.roll;
    if (b.stagger > 0) P.body.rotation.x -= 0.18 * Math.min(1, b.stagger * 2);
    // feet: each foot follows its virtual leg (0.42 m): straight line under the hip while planted,
    // an arc while swinging; in their own lanes (x = +-0.17)
    const LEG = 0.42;
    const swing = Math.sin(G.hipL) * LEG; // for the arms below
    if (b.onGround) {
      P.feet[0].position.z = 0.05 + Math.sin(G.hipL) * LEG; P.feet[1].position.z = 0.05 + Math.sin(G.hipR) * LEG;
      P.feet[0].position.y = 0.05 + G.footLiftL * (0.07 + 0.07 * G.run); P.feet[1].position.y = 0.05 + G.footLiftR * (0.07 + 0.07 * G.run);
      P.feet[0].rotation.x = -G.ankleL; P.feet[1].rotation.x = -G.ankleR;
    } else {
      // tucked in the air
      P.feet[0].position.z = lerp(P.feet[0].position.z, 0.14, Math.min(1, dt * 10)); P.feet[1].position.z = lerp(P.feet[1].position.z, -0.04, Math.min(1, dt * 10));
      P.feet[0].position.y = lerp(P.feet[0].position.y, 0.12, Math.min(1, dt * 10)); P.feet[1].position.y = lerp(P.feet[1].position.y, 0.08, Math.min(1, dt * 10));
    }
    // arms
    const falling = !b.alive || (b.vy < -9);
    let aL = 0, aR = 0, zL = -0.15, zR = 0.15;
    if (extra.celebrate) { aL = aR = -2.6 + Math.sin(t * 10) * 0.4; zL = -0.5; zR = 0.5; this.spin += dt * 3 * (Math.sin(t * 2) > 0.6 ? 1 : 0); }
    else if (extra.sad) { aL = aR = 0.2; zL = -0.05; zR = 0.05; }
    else if (falling) { aL = -2.4 + Math.sin(t * 22) * 0.7; aR = -2.4 + Math.cos(t * 20) * 0.7; zL = -0.6; zR = 0.6; }
    else if (!b.onGround) { aL = aR = -2.0; zL = -0.45; zR = 0.45; }
    else if (b.waving) { aR = -2.7; zR = 0.5 + Math.sin(t * 12) * 0.45; }
    else if (moving) { aL = -G.armL * 1.1; aR = -G.armR * 1.1; }
    else { aL = Math.sin(t * 1.7 + this.phase) * 0.06; aR = -aL; }
    if (!extra.celebrate) this.spin = lerp(this.spin, 0, Math.min(1, dt * 6));
    P.arms[0].rotation.x = lerp(P.arms[0].rotation.x, aL, Math.min(1, dt * 14));
    P.arms[1].rotation.x = lerp(P.arms[1].rotation.x, aR, Math.min(1, dt * 14));
    P.arms[0].rotation.z = lerp(P.arms[0].rotation.z, zL, Math.min(1, dt * 14));
    P.arms[1].rotation.z = lerp(P.arms[1].rotation.z, zR, Math.min(1, dt * 14));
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
