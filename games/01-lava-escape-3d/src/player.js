// The hero (Zain): physics body (physics.js) + the robot rig (rig.js) + a soft contact shadow.
// Rendering is interpolated between fixed physics steps so motion stays smooth at any frame rate.
import { StandardMaterial, Color3, MeshBuilder, Vector3 } from '@babylonjs/core';
import { Body, PHYS } from './physics.js';
import { RobotRig, CAST, HERO_H } from './rig.js';

export { PHYS };

export class Player extends Body {
  constructor(scene, shadowGen, blobTex) {
    super();
    this.scene = scene;
    this.shadowGen = shadowGen;
    this.rpos = { x: 0, y: 0, z: 0 }; // rendered (interpolated) position
    this.pose = null;
    this.ready = false;
    const blob = MeshBuilder.CreateGround('blob', { width: 1.3, height: 1.3 }, scene);
    const bm = new StandardMaterial('blobMat', scene);
    bm.diffuseTexture = blobTex; bm.useAlphaFromDiffuseTexture = true; bm.disableLighting = true; bm.emissiveColor = Color3.White();
    bm.zOffset = -3;
    blob.material = bm; blob.isPickable = false;
    this.blob = blob;
  }

  async load() {
    this.rig = await RobotRig.create(this.scene, { id: 'hero', cast: CAST.zain, shadowGen: this.shadowGen });
    this.root = this.rig.root;
    this.heroMats = this.rig.mats;
    this.groups = this.rig.groups;
    this.ready = true;
    return this;
  }

  get weights() { return this.rig ? this.rig.w : {}; }
  get squash() { return this.rig.squash; }
  get tilt() { return this.rig.tilt; }

  spawnAt(p) {
    super.spawnAt(p);
    this.prev = { x: p.x, y: p.y, z: p.z };
    this.rpos.x = p.x; this.rpos.y = p.y; this.rpos.z = p.z;
  }

  step(dt, input, camYaw, course) {
    this.prev = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
    super.step(dt, input, camYaw, course);
  }

  spawn(p) {
    this.spawnAt(p);
    this.setVisible(true);
    if (this.rig) { this.rig.stopOne(true); this.rig.sq.s = 1; this.rig.sq.v = 0; this.rig.setFace(null); }
    this.pose = null;
    this.sync(1 / 60, null, 1);
  }

  setFace(n) { if (this.rig) this.rig.setFace(n); }

  // events from the game
  onJump() { if (this.rig) this.rig.jumpStart(this.vel.y); }
  onBounce() { if (this.rig) { this.rig.jumpStart(this.vel.y); this.rig.sq.s = 1.18; this.rig.setFace('Surprised'); } }
  onLand(speed) { if (this.rig) { this.rig.land(speed); this.rig.setFace(null); } }
  _one(name, opts) { this.pose = name; if (this.rig) this.rig.play(name, opts); }
  celebrate() { this._one('Dance', { loop: true }); this.setFace(null); }
  wave() { if (!this.rig || this.rig.oneShot) return; this._one('Wave', {}); }
  sulk() { this._one('No', { loop: true, speed: 0.8 }); this.setFace('Sad'); }
  die() { this._one('Death', { speed: 1.3, hold: true }); this.setFace('Sad'); }

  // alpha: 0..1 between the previous and the current physics step
  sync(dt, world, alpha = 1) {
    const a = Math.max(0, Math.min(1, alpha));
    const pv = this.prev || this.pos;
    const gnd = this.grounded && this.ground && (this.ground.dx || this.ground.dy || this.ground.dz);
    const k = gnd ? 1 : a; // on a moving platform, stay glued to the platform's latest position
    this.rpos.x = pv.x + (this.pos.x - pv.x) * k;
    this.rpos.y = pv.y + (this.pos.y - pv.y) * k;
    this.rpos.z = pv.z + (this.pos.z - pv.z) * k;
    if (this.rig) {
      if (this.rig.oneShot === null) this.pose = null;
      this.rig.update(dt, {
        x: this.rpos.x, y: this.rpos.y, z: this.rpos.z, vx: this.vel.x, vy: this.vel.y, vz: this.vel.z,
        facing: this.facing, grounded: this.grounded, airTime: this.airTime, dead: this.dead,
      });
    }
    // soft contact shadow onto the surface below
    if (world) {
      const best = world.course.groundBelow(this.rpos.x, this.rpos.z, this.rpos.y);
      if (best > -Infinity && this.root && this.root.isEnabled()) {
        const hgt = this.rpos.y - best;
        const sc = Math.max(0.35, 1 - hgt * 0.1);
        this.blob.setEnabled(true);
        this.blob.position.set(this.rpos.x, best + 0.04, this.rpos.z);
        this.blob.scaling.set(sc, 1, sc);
        this.blob.visibility = Math.min(1, 0.9 * sc);
      } else this.blob.setEnabled(false);
    }
  }

  setVisible(v) { if (this.root) this.root.setEnabled(v); this.blob.setEnabled(v); }

  // world-space point above the head (for UI popups)
  headPos() { return new Vector3(this.rpos.x, this.rpos.y + HERO_H + 0.3, this.rpos.z); }
}
