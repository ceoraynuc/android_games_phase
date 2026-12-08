// The world around the climb: daylight sky, sun + sky light, aerial fog, the valley far below with
// fields, woods and a village, distant hills and watch-towers, the cloud sea and circling birds,
// and the tower itself (masonry wall, string courses, windows, battlements, turret and flag).
import {
  MeshBuilder, StandardMaterial, ShaderMaterial, Effect, Color3, Color4, Vector3, DirectionalLight, HemisphericLight,
  Mesh, SpriteManager, Sprite, Scene, TransformNode, Matrix, Quaternion,
} from '@babylonjs/core';
import { TOWER_R, FLOOR_COUNT, floorLayout } from '../sim/levels.js';
import { masonry, valley, hills, cloudPuff, rng, heraldry } from './textures.js';
import { roundedBox, lathe } from './geom.js';
import { clothMaterial, clothPlane } from './cloth.js';

Effect.ShadersStore.skyVertexShader = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`;
Effect.ShadersStore.skyFragmentShader = `
precision highp float; varying vec3 vDir; uniform vec3 sunDir; uniform vec3 zenith; uniform vec3 horizon; uniform vec3 haze; uniform float warm;
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, haze, smoothstep(0.08, -0.25, h));
  float s = max(dot(d, -sunDir), 0.0);
  col += vec3(1.0, 0.93, 0.78) * (pow(s, 600.0) * 3.0 + pow(s, 18.0) * 0.22 + pow(s, 3.0) * 0.06 * (1.0 + warm));
  col = mix(col, col * vec3(1.06, 0.98, 0.9), warm * smoothstep(0.4, 0.0, h));
  gl_FragColor = vec4(col, 1.0);
}`;

export const GROUND_Y = -3.2;

export class Environment {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality;
    this.time = 0;
    this.sunDir = new Vector3(-0.42, -0.72, -0.55).normalize();
    this.sunColor = new Color3(1.0, 0.95, 0.86);
    this.ambientColor = new Color3(0.5, 0.56, 0.64);
    scene.clearColor = new Color4(0.75, 0.86, 0.95, 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogColor = new Color3(0.78, 0.87, 0.95);
    scene.fogDensity = 0.0032;
    scene.ambientColor = new Color3(0.35, 0.38, 0.42);

    this.sun = new DirectionalLight('sun', this.sunDir.clone(), scene);
    this.sun.intensity = 1.55;
    this.sun.diffuse = this.sunColor.clone();
    this.sun.specular = new Color3(0.3, 0.28, 0.25);
    this.sky = new HemisphericLight('skyLight', new Vector3(0.1, 1, 0.2), scene);
    this.sky.intensity = 0.85;
    this.sky.diffuse = new Color3(0.78, 0.86, 1.0);
    this.sky.groundColor = new Color3(0.55, 0.5, 0.42);
    this.sky.specular = Color3.Black();
    // cool fill from the far side so the shaded half of the tower reads as stone, not black
    this.fill = new DirectionalLight('fill', new Vector3(0.55, -0.25, 0.65).normalize(), scene);
    this.fill.intensity = 0.55; this.fill.diffuse = new Color3(0.62, 0.72, 0.92); this.fill.specular = Color3.Black();
    this.fill.shadowEnabled = false;

    this._sky();
    this._valley();
    this._tower();
    this._clouds();
    this._birds();
  }

  _sky() {
    const s = this.scene;
    const dome = MeshBuilder.CreateSphere('skyDome', { diameter: 4000, segments: 24, sideOrientation: Mesh.BACKSIDE }, s);
    const m = new ShaderMaterial('skyMat', s, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'sunDir', 'zenith', 'horizon', 'haze', 'warm'] });
    m.backFaceCulling = false;
    m.setVector3('sunDir', this.sunDir);
    m.setColor3('zenith', new Color3(0.27, 0.55, 0.88));
    m.setColor3('horizon', new Color3(0.72, 0.86, 0.96));
    m.setColor3('haze', new Color3(0.78, 0.87, 0.95));
    m.setFloat('warm', 0);
    m.disableDepthWrite = true;
    dome.material = m; dome.infiniteDistance = true; dome.isPickable = false; dome.applyFog = false;
    this.skyMat = m;
    this.dome = dome;
  }

  // late floors are lit by a warmer afternoon sun
  setFloorMood(n) {
    const k = Math.max(0, (n - 7) / 3);
    this.skyMat.setFloat('warm', k);
    this.sunColor.copyFromFloats(1.0, 0.95 - k * 0.05, 0.86 - k * 0.12);
    this.sun.diffuse.copyFrom(this.sunColor);
  }

  _valley() {
    const s = this.scene, q = this.quality;
    const ground = MeshBuilder.CreateGround('valley', { width: 3600, height: 3600, subdivisions: 4 }, s);
    ground.position.y = GROUND_Y;
    const gm = new StandardMaterial('valleyMat', s);
    gm.diffuseTexture = valley(s, q === 'low' ? 1024 : 2048);
    gm.diffuseTexture.uScale = gm.diffuseTexture.vScale = 1;
    gm.specularColor = Color3.Black(); gm.diffuseColor = new Color3(0.72, 0.75, 0.68);
    ground.material = gm; ground.receiveShadows = true; ground.isPickable = false;
    ground.freezeWorldMatrix(); gm.freeze();
    // lawn + path ring at the foot of the tower
    const lawn = MeshBuilder.CreateCylinder('lawn', { height: 0.2, diameter: 80, tessellation: 48 }, s);
    lawn.position.y = GROUND_Y;
    const lm = new StandardMaterial('lawnMat', s); lm.diffuseColor = new Color3(0.3, 0.46, 0.2); lm.specularColor = Color3.Black(); lm.zOffset = -2;
    lawn.material = lm; lawn.receiveShadows = true;
    // trees: a merged trunk+canopy, thin-instanced
    const r = rng(77);
    const trunk = MeshBuilder.CreateCylinder('trunk', { height: 3, diameterTop: 0.5, diameterBottom: 0.8, tessellation: 6 }, s);
    trunk.position.y = 1.5;
    const crown = MeshBuilder.CreateSphere('canopy', { diameter: 5, segments: 5 }, s);
    crown.position.y = 4.6; crown.scaling.y = 1.15;
    const crown2 = MeshBuilder.CreateSphere('canopy2', { diameter: 3.6, segments: 5 }, s);
    crown2.position.set(1.0, 5.8, 0.4);
    const tm = new StandardMaterial('trunkMat', s); tm.diffuseColor = new Color3(0.36, 0.25, 0.16); tm.specularColor = Color3.Black();
    const cm = new StandardMaterial('canopyMat', s); cm.diffuseColor = new Color3(0.27, 0.48, 0.24); cm.specularColor = Color3.Black();
    trunk.material = tm; crown.material = cm; crown2.material = cm;
    const tree = Mesh.MergeMeshes([trunk, crown, crown2], true, true, undefined, false, true);
    tree.name = 'tree';
    const n = q === 'low' ? 160 : 360;
    const mats = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 32 + Math.pow(r(), 0.7) * 380;
      if (Math.abs(Math.sin(a) * d) < 14 && Math.cos(a) > 0) continue; // the road
      const sc = 0.8 + r() * 0.8;
      Matrix.Compose(new Vector3(sc, sc * (0.9 + r() * 0.3), sc), Quaternion.RotationAxis(Vector3.Up(), r() * 6.28), new Vector3(Math.sin(a) * d, GROUND_Y, Math.cos(a) * d)).copyToArray(mats, i * 16);
    }
    tree.thinInstanceSetBuffer('matrix', mats, 16, true);
    tree.isPickable = false;
    // village cottages near the road
    const wall = roundedBox('cottage', s, 4, 3, 5, 0.15, 1);
    wall.position.y = 1.5;
    const roof = MeshBuilder.CreateCylinder('roof', { height: 5.6, diameter: 4.6, tessellation: 3 }, s);
    roof.rotation.x = Math.PI / 2; roof.rotation.z = Math.PI / 2; roof.position.y = 3.8; roof.scaling.set(1, 1, 0.8);
    const wm = new StandardMaterial('cottageMat', s); wm.diffuseColor = new Color3(0.93, 0.9, 0.82); wm.specularColor = Color3.Black();
    const rm = new StandardMaterial('roofMat', s); rm.diffuseColor = new Color3(0.62, 0.27, 0.2); rm.specularColor = Color3.Black();
    wall.material = wm; roof.material = rm;
    const cottage = Mesh.MergeMeshes([wall, roof], true, true, undefined, false, true);
    const nc = 26, cm2 = new Float32Array(nc * 16);
    for (let i = 0; i < nc; i++) {
      const d = 46 + i * 7 + r() * 6, side = i % 2 ? 1 : -1;
      const x = Math.sin(d * 0.02) * 60 * 0 + side * (9 + r() * 5), z = -d;
      Matrix.Compose(new Vector3(1, 0.9 + r() * 0.3, 1), Quaternion.RotationAxis(Vector3.Up(), (r() - 0.5) * 0.5), new Vector3(x + Math.sin(-z * 0.02) * 60 * 0.3, GROUND_Y, z)).copyToArray(cm2, i * 16);
    }
    cottage.thinInstanceSetBuffer('matrix', cm2, 16, true);
    // far hills ring (no fog: already painted hazy)
    const ring = MeshBuilder.CreateCylinder('hills', { height: 260, diameter: 3000, tessellation: 64, cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE }, s);
    ring.position.y = GROUND_Y + 100;
    const hm = new StandardMaterial('hillsMat', s);
    hm.diffuseTexture = hills(s); hm.diffuseTexture.hasAlpha = true; hm.useAlphaFromDiffuseTexture = true;
    hm.diffuseTexture.uScale = 2;
    hm.emissiveColor = new Color3(1, 1, 1); hm.disableLighting = true; hm.fogEnabled = false; hm.backFaceCulling = false;
    ring.material = hm; ring.isPickable = false;
    // two far watch-towers on hills
    const fm = new StandardMaterial('farTower', s); fm.diffuseColor = new Color3(0.62, 0.66, 0.74); fm.specularColor = Color3.Black();
    const fr = new StandardMaterial('farRoof', s); fr.diffuseColor = new Color3(0.32, 0.4, 0.62); fr.specularColor = Color3.Black();
    for (const [a, d, h] of [[2.2, 520, 60], [4.1, 640, 46]]) {
      const t = MeshBuilder.CreateCylinder('farT', { height: h, diameter: 14, tessellation: 12 }, s);
      t.position.set(Math.sin(a) * d, GROUND_Y + h / 2 + 18, Math.cos(a) * d); t.material = fm;
      const c = MeshBuilder.CreateCylinder('farC', { height: 16, diameterTop: 0, diameterBottom: 17, tessellation: 12 }, s);
      c.position.set(t.position.x, t.position.y + h / 2 + 8, t.position.z); c.material = fr;
      const hill = MeshBuilder.CreateSphere('farHill', { diameter: 120, segments: 8 }, s);
      hill.scaling.y = 0.3; hill.position.set(t.position.x, GROUND_Y, t.position.z); hill.material = lm;
    }
  }

  _tower() {
    const s = this.scene, q = this.quality;
    const top = floorLayout(FLOOR_COUNT).topY - 0.7;
    this.towerTop = top;
    const h = top - GROUND_Y;
    const wall = MeshBuilder.CreateCylinder('towerWall', { height: h, diameter: TOWER_R * 2, tessellation: q === 'low' ? 48 : 80, cap: Mesh.NO_CAP }, s);
    wall.position.y = GROUND_Y + h / 2;
    const mas = masonry(s, q === 'low' ? 256 : 512, '#8A8F99', 3);
    const wm = new StandardMaterial('towerMat', s);
    wm.diffuseTexture = mas.albedo; wm.diffuseTexture.uScale = Math.round(Math.PI * 2 * TOWER_R / 4); wm.diffuseTexture.vScale = h / 4;
    if (q !== 'low') { wm.bumpTexture = mas.normal; wm.bumpTexture.uScale = wm.diffuseTexture.uScale; wm.bumpTexture.vScale = wm.diffuseTexture.vScale; wm.bumpTexture.level = 0.7; }
    wm.specularColor = new Color3(0.05, 0.05, 0.05);
    wall.material = wm; wall.receiveShadows = true; wall.isPickable = false;
    this.towerMat = wm; this.masonry = mas;
    // plinth
    const plinth = MeshBuilder.CreateCylinder('plinth', { height: 3.2, diameterTop: TOWER_R * 2 + 0.6, diameterBottom: TOWER_R * 2 + 2.2, tessellation: 64 }, s);
    plinth.position.y = GROUND_Y + 1.6;
    const pm = new StandardMaterial('plinthMat', s); pm.diffuseTexture = masonry(s, 256, '#7F848E', 8).albedo; pm.diffuseTexture.uScale = 16; pm.diffuseTexture.vScale = 0.8; pm.specularColor = Color3.Black();
    plinth.material = pm;
    // string courses at each floor + batter bands
    const band = MeshBuilder.CreateCylinder('band', { height: 0.38, diameter: TOWER_R * 2 + 0.5, tessellation: 64, cap: Mesh.NO_CAP }, s);
    const bm = new StandardMaterial('bandMat', s); bm.diffuseColor = new Color3(0.5, 0.49, 0.47); bm.specularColor = Color3.Black();
    band.material = bm; band.isVisible = true;
    for (let n = 2; n <= FLOOR_COUNT; n++) { const b = band.createInstance('band' + n); b.position.y = floorLayout(n).base - 0.9; }
    band.position.y = top - 0.25;
    // windows: arched dark openings with stone frames, a few per floor
    const win = this._windowProto();
    const r = rng(5);
    this.windows = [];
    for (let n = 1; n <= FLOOR_COUNT; n++) {
      const L = floorLayout(n);
      for (let k = 0; k < 4; k++) {
        const th = -(L.angle0 + 0.6 + k * 1.55 + r() * 0.3);
        const y = L.base + 3.2 + r() * 2.5;
        const w = win.createInstance('win');
        w.position.set(Math.sin(th) * (TOWER_R + 0.02), y, Math.cos(th) * (TOWER_R + 0.02));
        w.rotation.y = th;
        this.windows.push({ th, y });
      }
    }
    // battlements: merlons around the top, a walkway ring, a turret with a slate cone and the royal flag
    const merlon = roundedBox('merlon', s, 1.2, 1.3, 0.8, 0.08, 1);
    merlon.material = wm;
    const nm = 30;
    for (let i = 0; i < nm; i++) {
      const a = i / nm * Math.PI * 2;
      const m = i === 0 ? merlon : merlon.createInstance('merlon' + i);
      m.position.set(Math.sin(a) * (TOWER_R - 0.4), top + 0.65, Math.cos(a) * (TOWER_R - 0.4)); m.rotation.y = a;
    }
    const deck = MeshBuilder.CreateCylinder('deck', { height: 0.4, diameter: TOWER_R * 2, tessellation: 64 }, s);
    deck.position.y = top - 0.2; deck.material = bm;
    const turret = MeshBuilder.CreateCylinder('turret', { height: 9, diameter: 7, tessellation: 40 }, s);
    turret.position.y = top + 4.5; turret.material = wm;
    const cone = MeshBuilder.CreateCylinder('cone', { height: 8, diameterTop: 0, diameterBottom: 8.4, tessellation: 40 }, s);
    cone.position.y = top + 13; const sm = new StandardMaterial('slate', s); sm.diffuseColor = new Color3(0.22, 0.32, 0.56); sm.specularColor = new Color3(0.15, 0.15, 0.2); cone.material = sm;
    const pole = MeshBuilder.CreateCylinder('flagpole', { height: 7, diameter: 0.18, tessellation: 8 }, s);
    pole.position.y = top + 20; const gm = new StandardMaterial('gilt', s); gm.diffuseColor = new Color3(0.85, 0.64, 0.25); gm.specularColor = new Color3(0.9, 0.75, 0.4); gm.specularPower = 40; pole.material = gm;
    this.gilt = gm;
    const fl = clothPlane('royalFlag', s, 6, 3, 12, 6, 'left');
    fl.position.set(0, top + 22, 0);
    fl.material = clothMaterial(s, 'royalCloth', heraldry(s, '#2D4C9C', '#D9A441', 'sun', 'royalTex', 512, 256), this, { amp: 0.45, hangX: 1, cutTail: 2 });
    this.royalFlag = fl;
  }

  _windowProto() {
    const s = this.scene;
    const frame = MeshBuilder.CreateBox('wf', { width: 1.5, height: 2.4, depth: 0.3 }, s);
    const arch = MeshBuilder.CreateCylinder('wa', { height: 0.3, diameter: 1.5, tessellation: 16 }, s);
    arch.rotation.x = Math.PI / 2; arch.position.y = 1.2;
    const fm = new StandardMaterial('winFrame', s); fm.diffuseColor = new Color3(0.6, 0.6, 0.6); fm.specularColor = Color3.Black();
    frame.material = fm; arch.material = fm;
    const hole = MeshBuilder.CreateBox('wh', { width: 0.9, height: 1.9, depth: 0.34 }, s); hole.position.y = -0.1;
    const holeT = MeshBuilder.CreateCylinder('wht', { height: 0.34, diameter: 0.9, tessellation: 14 }, s); holeT.rotation.x = Math.PI / 2; holeT.position.y = 0.85;
    const hm = new StandardMaterial('winHole', s); hm.diffuseColor = new Color3(0.08, 0.09, 0.14); hm.emissiveColor = new Color3(0.07, 0.05, 0.03); hm.specularColor = Color3.Black();
    hole.material = hm; holeT.material = hm;
    const sill = MeshBuilder.CreateBox('ws', { width: 1.8, height: 0.18, depth: 0.5 }, s); sill.position.y = -1.25; sill.material = fm;
    const m = Mesh.MergeMeshes([frame, arch, hole, holeT, sill], true, true, undefined, false, true);
    m.name = 'window';
    // bake: face outward along local +z
    m.setEnabled(true); m.isVisible = false;
    return m;
  }

  _clouds() {
    const s = this.scene, q = this.quality;
    const tex = cloudPuff(s);
    const n = q === 'low' ? 70 : 150;
    const sm = new SpriteManager('clouds', '', n + 20, { width: 256, height: 256 }, s);
    sm.texture = tex; sm.fogEnabled = true; sm.isPickable = false; sm.renderingGroupId = 0;
    sm.disableDepthWrite = true;
    const r = rng(91);
    this.cloudSprites = [];
    for (let i = 0; i < n; i++) {
      const sp = new Sprite('c' + i, sm);
      const sea = i < n * 0.55, high = !sea && i < n * 0.8;
      const a = r() * Math.PI * 2, d = sea ? 30 + Math.pow(r(), 0.6) * 520 : high ? 40 + Math.pow(r(), 0.7) * 420 : 120 + r() * 500;
      sp.position = new Vector3(Math.sin(a) * d, sea ? 36 + r() * 5 : high ? 58 + r() * 4 : 18 + r() * 110, Math.cos(a) * d);
      const sz = sea ? 40 + r() * 70 : 30 + r() * 50;
      sp.width = sz * 1.6; sp.height = sz;
      sp._drift = 0.3 + r() * 0.6; sp._a = a; sp._d = d;
      this.cloudSprites.push(sp);
    }
    this.cloudMgr = sm;
  }

  _birds() {
    const s = this.scene;
    const bm = new StandardMaterial('birdMat', s); bm.diffuseColor = new Color3(0.2, 0.22, 0.26); bm.specularColor = Color3.Black(); bm.backFaceCulling = false;
    this.birds = [];
    const r = rng(12);
    for (let i = 0; i < 4; i++) {
      const root = new TransformNode('bird' + i, s);
      const body = MeshBuilder.CreateSphere('bb', { diameter: 0.3, segments: 4 }, s); body.scaling.set(0.6, 0.6, 1.6); body.parent = root; body.material = bm;
      const wl = MeshBuilder.CreatePlane('bwl', { width: 1.0, height: 0.35 }, s); wl.parent = root; wl.material = bm; wl.rotation.x = Math.PI / 2; wl.setPivotPoint(new Vector3(0.5, 0, 0)); wl.position.x = -0.5;
      const wr = wl.clone('bwr'); wr.parent = root; wr.setPivotPoint(new Vector3(-0.5, 0, 0)); wr.position.x = 0.5;
      this.birds.push({ root, wl, wr, r: 24 + r() * 30, y: 8 + r() * 80, spd: 0.12 + r() * 0.1, ph: r() * 6.28, flap: 6 + r() * 3 });
    }
  }

  update(dt, focusY) {
    this.time += dt;
    const t = this.time;
    for (const sp of this.cloudSprites) {
      sp._a += sp._drift * dt / sp._d * 2;
      sp.position.x = Math.sin(sp._a) * sp._d; sp.position.z = Math.cos(sp._a) * sp._d;
    }
    for (const b of this.birds) {
      const a = b.ph + t * b.spd;
      const y = b.y + Math.sin(t * 0.3 + b.ph) * 2;
      b.root.position.set(Math.sin(a) * b.r, y, Math.cos(a) * b.r);
      b.root.rotation.y = a + Math.PI / 2;
      const f = Math.sin(t * b.flap + b.ph) * 0.6;
      b.wl.rotation.z = f; b.wr.rotation.z = -f;
    }
  }
}
