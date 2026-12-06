// The TV studio around the floor: ball pit, inflatable pillars, audience stands with bobbing bean
// fans, lighting truss with sweeping light cones, the curved LED wall, the host's podium and
// confetti cannons. Three sets: Studio A (pink daytime), Studio B (blue evening) and the rooftop
// special (golden-hour sky, clouds, toy skyline).
import {
  TransformNode, MeshBuilder, Mesh, Vector3, Color3, Color4, Matrix, Quaternion, StandardMaterial, DynamicTexture,
  HemisphericLight, DirectionalLight, ShaderMaterial, Effect, Texture,
} from '@babylonjs/core';
import { plastic, C3, stripeTexture, beanBody, buildBean } from './props.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
export const PIT_Y = -15;

export const THEMES = {
  square: {
    clear: '#F7D6E6', hemiSky: '#FFF1F7', hemiGround: '#FFB3D6', hemi: 0.72, key: '#FFF4E0', keyI: 1.05, rim: '#9CC0FF', rimI: 0.55,
    wallTop: '#2B3F86', wallBottom: '#FF8CC6', stands: '#4C8DFF', standsTrim: '#FFD43B', cone: '#FFF1B8', pillarA: '#FF6FB5', pillarB: '#FFD43B',
    tiles: ['#FFD43B', '#FF6FB5', '#FFF7E8', '#4C8DFF', '#FF6FB5', '#6BD36B', '#FFD43B'], fog: null,
  },
  hex: {
    clear: '#1C2B66', hemiSky: '#DDE8FF', hemiGround: '#5A3D8C', hemi: 0.62, key: '#F4F0FF', keyI: 1.0, rim: '#FF6FB5', rimI: 0.75,
    wallTop: '#0B1640', wallBottom: '#3E6FE8', stands: '#2E4CB8', standsTrim: '#FF6FB5', cone: '#C9DAFF', pillarA: '#4C8DFF', pillarB: '#FFF7E8',
    tiles: ['#4C8DFF', '#FFF7E8', '#FF6FB5'], fog: null,
  },
  sky: {
    clear: '#FFD9B0', hemiSky: '#FFF4E6', hemiGround: '#B97A8E', hemi: 0.66, key: '#FFD9A8', keyI: 1.1, rim: '#FF9CCB', rimI: 0.55,
    wallTop: null, wallBottom: null, stands: '#5B6FD8', standsTrim: '#FFD43B', cone: '#FFF4D0', pillarA: '#6BD36B', pillarB: '#FFF7E8',
    tiles: ['#FFF7E8', '#FFD43B', '#A6E8C8', '#FFF7E8', '#FF9CCB', '#FFD43B', '#A6E8C8'], fog: '#FFD9B0',
  },
};

Effect.ShadersStore.skyDomeVertexShader = `
precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
Effect.ShadersStore.skyDomeFragmentShader = `
precision highp float; varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunDir;
void main(){ vec3 d = normalize(vDir); float h = d.y;
  vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0), 0.6)) : mix(mid, low, clamp(-h*3.0,0.0,1.0));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  c += vec3(1.0,0.85,0.6) * pow(s, 64.0) * 0.9 + vec3(1.0,0.7,0.5) * pow(s, 6.0) * 0.25;
  gl_FragColor = vec4(c, 1.0); }`;

export class Studio {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.t = 0;
    this.hemi = new HemisphericLight('hemi', v3(0.2, 1, -0.3), scene);
    this.key = new DirectionalLight('key', v3(-0.35, -1, 0.55).normalize(), scene);
    this.key.position = v3(14, 30, -22);
    this.rimL = new DirectionalLight('rim', v3(0.4, -0.5, -1).normalize(), scene);
    this.rimL.specular = Color3.Black();
  }

  build(setId, quality, arenaRadius) {
    if (this.host) { const hm = this.host.mat; this.host.root.dispose(false, false); hm.diffuseTexture?.dispose(); hm.dispose(); this.host = null; }
    if (this.root) this.root.dispose(false, true);
    const s = this.scene, th = THEMES[setId];
    this.setId = setId; this.theme = th; this.quality = quality;
    const root = new TransformNode('studio', s); this.root = root;
    s.clearColor = Color4.FromHexString(th.clear + 'FF');
    this.hemi.diffuse = C3(th.hemiSky); this.hemi.groundColor = C3(th.hemiGround); this.hemi.intensity = th.hemi; this.hemi.specular = new Color3(0.15, 0.15, 0.15);
    this.key.diffuse = C3(th.key); this.key.intensity = th.keyI; this.key.specular = new Color3(0.9, 0.9, 0.9);
    this.rimL.diffuse = C3(th.rim); this.rimL.intensity = th.rimI;
    if (th.fog) { s.fogMode = 2; s.fogDensity = 0.0018; s.fogColor = C3(th.fog); } else s.fogMode = 0;
    const R = Math.max(14, arenaRadius + 3.5);
    this.R = R;
    const add = (m) => { m.parent = root; return m; };
    const low = quality === 'low';

    // ---- ball pit ----
    const pitR = R + 1;
    const pitFloor = add(MeshBuilder.CreateDisc('pitFloor', { radius: pitR + 0.5, tessellation: 48 }, s));
    pitFloor.rotation.x = Math.PI / 2; pitFloor.position.y = PIT_Y - 0.9; pitFloor.material = plastic(s, 'pitFloorM', '#16306E', { rim: 0 });
    const tube = add(MeshBuilder.CreateTorus('pitTube', { diameter: pitR * 2 + 1.6, thickness: 1.7, tessellation: 64 }, s));
    tube.position.y = PIT_Y + 0.3; tube.material = plastic(s, 'pitTubeM', '#ffffff', { spec: 0.5, power: 40, tex: stripeTexture(s, th.pillarA, th.pillarB, 'tubeStripes', 24, true) });
    tube.material.diffuseTexture.uScale = 1;
    const balls = add(MeshBuilder.CreateSphere('pitBall', { diameter: 0.9, segments: low ? 4 : 6 }, s));
    balls.material = plastic(s, 'ballM', '#ffffff', { spec: 0.7, power: 60, rim: 0.2 });
    const nb = low ? 420 : quality === 'high' ? 1300 : 800;
    const mats = new Float32Array(nb * 16), cols = new Float32Array(nb * 4);
    const pal = ['#FF6FB5', '#FFD43B', '#4C8DFF', '#6BD36B', '#FFF7E8', '#FF8A3D'].map(C3);
    const rnd = mul(42);
    for (let i = 0; i < nb; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * pitR;
      const m = Matrix.Translation(Math.cos(a) * r, PIT_Y - 0.6 + rnd() * 0.9 + (r > pitR - 2 ? 0.5 : 0), Math.sin(a) * r);
      m.copyToArray(mats, i * 16);
      const c = pal[i % pal.length]; cols.set([c.r, c.g, c.b, 1], i * 4);
    }
    balls.thinInstanceSetBuffer('matrix', mats, 16, true);
    balls.thinInstanceSetBuffer('color', cols, 4, true);
    balls.freezeWorldMatrix(); balls.doNotSyncBoundingInfo = true; balls.alwaysSelectAsActiveMesh = true;
    this.pitBalls = balls;

    // ---- inflatable pillars around the pit ----
    this.pillars = [];
    const pm = plastic(s, 'pillarM', '#ffffff', { spec: 0.6, power: 50, rim: 0.3, tex: stripeTexture(s, th.pillarA, th.pillarB, 'pillarStripes', 10) });
    const np = 8;
    for (let k = 0; k < np; k++) {
      const a = (k / np) * Math.PI * 2 + Math.PI / np;
      const p = add(MeshBuilder.CreateCapsule('pillar', { radius: 0.9, height: 17, tessellation: 16, subdivisions: 1 }, s));
      p.material = pm; p.position.set(Math.cos(a) * (pitR + 2.4), PIT_Y + 8.5, Math.sin(a) * (pitR + 2.4));
      const top = add(MeshBuilder.CreateSphere('pillarTop', { diameter: 1.4, segments: 10 }, s)); top.material = plastic(s, 'pillarTopM' + k, k % 2 ? th.pillarA : th.pillarB, { spec: 0.6 });
      top.parent = p; top.position.y = 9.1;
      this.pillars.push({ m: p, top, a, ph: k * 1.3 });
    }

    // ---- stands + audience (studio sets) / bleachers + skyline (rooftop) ----
    this.audience = null;
    const standsM = plastic(s, 'standsM', th.stands, { spec: 0.25, rim: 0.12 });
    const trimM = plastic(s, 'trimM', th.standsTrim, { spec: 0.4 });
    const tiers = setId === 'sky' ? 2 : 4;
    const arc = setId === 'sky' ? Math.PI * 0.9 : Math.PI * 1.55;
    const arcStart = Math.PI / 2 + (Math.PI * 2 - arc) / 2; // opening faces +z (the LED wall side)
    const seats = [];
    for (let k = 0; k < tiers; k++) {
      const r0 = pitR + 5 + k * 1.9, y = PIT_Y + 11 + k * 1.5;
      // a rounded step: lathe of the step's cross-section, only over the stands' arc
      const prof = [v3(r0 + 1.9, -1.5, 0), v3(r0 + 1.9, 0, 0), v3(r0 + 0.2, 0, 0), v3(r0, -0.1, 0), v3(r0 - 0.05, -0.3, 0), v3(r0, -1.5, 0)];
      const tier = add(MeshBuilder.CreateLathe('tier', { shape: prof, tessellation: 64, arc: arc / (Math.PI * 2), closed: true, sideOrientation: Mesh.DOUBLESIDE }, s));
      tier.material = k % 2 ? trimM : standsM; tier.position.y = y; tier.rotation.y = -arcStart;
      const step = low ? 2.2 : 1.35;
      const n = Math.floor((arc * r0) / step);
      for (let i = 0; i < n; i++) { const a = arcStart + (i + 0.5) / n * arc; seats.push({ x: Math.cos(a) * (r0 - 0.4), y, z: Math.sin(a) * (r0 - 0.4), a, k }); }
    }
    if (setId !== 'sky') {
      // back wall: a glowing gradient cylinder with marquee bulbs
      const wall = add(MeshBuilder.CreateCylinder('wall', { diameter: (pitR + 14) * 2, height: 46, tessellation: 64, sideOrientation: Mesh.BACKSIDE, cap: Mesh.NO_CAP }, s));
      wall.position.y = PIT_Y + 18;
      const wt = new DynamicTexture('wallTex', { width: 512, height: 512 }, s, true), g = wt.getContext();
      const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, th.wallTop); gr.addColorStop(0.55, th.wallTop); gr.addColorStop(0.9, th.wallBottom); gr.addColorStop(1, th.wallBottom);
      g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 32; i++) { g.fillStyle = row === 1 ? 'rgba(255,212,59,0.95)' : 'rgba(255,247,232,0.85)'; g.beginPath(); g.arc(i * 16 + 8 + (row % 2) * 8, 300 + row * 26, 3.4, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(i * 64 + 20, 40, 24, 220); }
      wt.update(true); wt.uScale = 3;
      const wm = new StandardMaterial('wallM', s); wm.emissiveTexture = wt; wm.disableLighting = true; wm.diffuseColor = Color3.Black(); wall.material = wm;
      const ceil = add(MeshBuilder.CreateDisc('ceil', { radius: pitR + 14, tessellation: 48 }, s)); ceil.rotation.x = -Math.PI / 2; ceil.position.y = PIT_Y + 41;
      const cm = new StandardMaterial('ceilM', s); cm.emissiveColor = C3(th.wallTop).scale(0.7); cm.disableLighting = true; ceil.material = cm;
      // lighting truss ring + light cans
      const truss = add(MeshBuilder.CreateTorus('truss', { diameter: R * 2 + 2, thickness: 0.35, tessellation: 64 }, s)); truss.position.y = 16;
      const truss2 = add(MeshBuilder.CreateTorus('truss2', { diameter: R * 2 + 2, thickness: 0.35, tessellation: 64 }, s)); truss2.position.y = 16.9;
      const metal = plastic(s, 'metal', '#C9D1E0', { spec: 0.9, power: 80, rim: 0.1 }); truss.material = metal; truss2.material = metal;
      this._cones(root, R, th, 8, 16.4);
      // LED wall facing the arena across the opening
      this._ledWall(root, pitR + 9, PIT_Y + 21, th);
    } else {
      this._sky(root, th);
      this._cones(root, R, th, 4, 13.5);
      this._ledWall(root, pitR + 9, PIT_Y + 20, th);
    }
    // audience
    if (seats.length) {
      const fan = beanBody(s, 'fanBean', low ? 8 : 12);
      fan.parent = root;
      const ft = new DynamicTexture('fanFace', { width: 64, height: 64 }, s, true), fg = ft.getContext();
      fg.fillStyle = '#ffffff'; fg.fillRect(0, 0, 64, 64);
      fg.fillStyle = '#16306E'; for (const dx of [-5, 5]) { fg.beginPath(); fg.arc(16 + dx, 18, 2.6, 0, Math.PI * 2); fg.fill(); }
      ft.update(true);
      fan.material = plastic(s, 'fanM', '#ffffff', { spec: 0.25, rim: 0.2, tex: ft });
      const n = seats.length, fm = new Float32Array(n * 16), fc = new Float32Array(n * 4);
      const fpal = ['#FF6FB5', '#FFD43B', '#4C8DFF', '#6BD36B', '#FF8A3D', '#26C6C6', '#B78BFF', '#FFF7E8'].map(C3);
      seats.forEach((st, i) => { const c = fpal[(i * 7 + st.k) % fpal.length]; fc.set([c.r, c.g, c.b, 1], i * 4); });
      fan.thinInstanceSetBuffer('matrix', fm, 16, false);
      fan.thinInstanceSetBuffer('color', fc, 4, true);
      fan.alwaysSelectAsActiveMesh = true; fan.doNotSyncBoundingInfo = true;
      this.audience = { mesh: fan, seats, buf: fm, scale: 0.8 };
      this._updateAudience(0, 0);
    }
    // host podium (at the left of the camera's first view)
    this._host(root, R, th);
    // confetti cannons
    this.cannons = [];
    const cm2 = plastic(s, 'cannonM', '#16306E', { spec: 0.6 });
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, r = pitR + 2.4;
      const c = add(MeshBuilder.CreateCylinder('cannon', { diameterTop: 0.9, diameterBottom: 0.6, height: 1.6, tessellation: 12 }, s));
      c.material = cm2; c.position.set(Math.cos(a) * r, 1.2, Math.sin(a) * r);
      c.rotation.z = Math.cos(a) * 0.5; c.rotation.x = -Math.sin(a) * 0.5;
      this.cannons.push(c.position.add(v3(-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4)));
    }
    root.getChildMeshes().forEach((m) => { if (m !== this.audience?.mesh && !this.dynamic.has(m)) m.freezeWorldMatrix(); if (m.material) m.material.freeze?.(); });
  }

  get dynamic() { if (!this._dyn) this._dyn = new Set(); return this._dyn; }

  _cones(root, R, th, n, y) {
    const s = this.scene;
    const ct = new DynamicTexture('coneTex', { width: 16, height: 128 }, s, true), g = ct.getContext();
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0.0)');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 128); ct.hasAlpha = true; ct.update(true);
    const m = new StandardMaterial('coneM', s);
    m.emissiveColor = C3(th.cone); m.diffuseColor = Color3.Black(); m.disableLighting = true; m.opacityTexture = ct; m.alpha = 0.32;
    m.alphaMode = 1; m.backFaceCulling = false;
    this.cones = [];
    const can = plastic(s, 'canM', '#16306E', { spec: 0.7 });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.2;
      const pivot = new TransformNode('conePivot', s); pivot.parent = root; pivot.position.set(Math.cos(a) * (R + 1), y, Math.sin(a) * (R + 1));
      const c = MeshBuilder.CreateCylinder('cone', { diameterTop: 0.5, diameterBottom: 7, height: 20, tessellation: 20, cap: Mesh.NO_CAP }, s);
      c.material = m; c.parent = pivot; c.position.y = -10; c.isPickable = false;
      const box = MeshBuilder.CreateCylinder('can', { diameter: 0.8, height: 1.1, tessellation: 10 }, s); box.material = can; box.parent = pivot;
      this.dynamic.add(c); this.dynamic.add(box);
      this.cones.push({ pivot, a, ph: k * 0.9 });
    }
  }

  _ledWall(root, r, y, th) {
    const s = this.scene;
    const arcA = 1.1;
    const w = MeshBuilder.CreateCylinder('led', { diameter: r * 2, height: 9, tessellation: 64, arc: arcA / (Math.PI * 2), cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE }, s);
    w.parent = root; w.position.y = y; w.rotation.y = -(Math.PI / 2 - arcA / 2) - Math.PI / 2 + Math.PI; // centred on +z
    w.rotation.y = -Math.PI / 2 - arcA / 2 + Math.PI / 2 - Math.PI / 2 + Math.PI;
    const dt = new DynamicTexture('ledTex', { width: 1024, height: 256 }, s, true);
    const m = new StandardMaterial('ledM', s); m.emissiveTexture = dt; m.diffuseColor = Color3.Black(); m.disableLighting = true; m.backFaceCulling = false;
    w.material = m;
    const frame = MeshBuilder.CreateCylinder('ledFrame', { diameter: r * 2 + 0.6, height: 9.8, tessellation: 64, arc: (arcA + 0.04) / (Math.PI * 2), cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE }, s);
    frame.parent = root; frame.position.y = y; frame.rotation.y = w.rotation.y - 0.02; frame.scaling.set(1.01, 1, 1.01);
    frame.material = plastic(s, 'ledFrameM', '#16306E', { spec: 0.4, rim: 0 });
    this.led = { tex: dt, theme: th };
    this.setLed({ title: 'FLOOR IS DISAPPEARING', sub: 'LIVE' });
  }

  setLed({ title, sub, big }) {
    if (!this.led) return;
    const g = this.led.tex.getContext(), W = 1024, H = 256;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16306E'); gr.addColorStop(1, '#2B4FB0');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // LED dot grid
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < W; x += 8) for (let y = 0; y < H; y += 8) g.fillRect(x, y, 3, 3);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (big) {
      g.font = '150px "Titan One", sans-serif'; g.lineWidth = 14; g.strokeStyle = '#16306E'; g.strokeText(big, W / 2, H * 0.5); g.fillStyle = '#FFD43B'; g.fillText(big, W / 2, H * 0.5);
      g.font = '44px "Titan One", sans-serif'; g.fillStyle = '#FF6FB5'; g.fillText(sub || '', W / 2, H * 0.88);
    } else {
      g.font = '82px "Titan One", sans-serif'; g.fillStyle = '#FF6FB5'; g.fillText(title || '', W / 2, H * 0.42);
      g.font = '48px "Titan One", sans-serif'; g.fillStyle = '#FFD43B'; g.fillText(sub || '', W / 2, H * 0.78);
    }
    this.led.tex.update(true);
  }

  _host(root, R, th) {
    const s = this.scene;
    const a = Math.PI * 0.62; // to the left of the opening
    const r = R + 4.2;
    const pod = MeshBuilder.CreateCylinder('podium', { diameterTop: 2.4, diameterBottom: 3, height: 2.2, tessellation: 24 }, s);
    pod.parent = root; pod.position.set(Math.cos(a) * r, -1.1, Math.sin(a) * r);
    pod.material = plastic(s, 'podM', '#ffffff', { tex: stripeTexture(s, th.pillarA, '#FFF7E8', 'podStripes', 6, true) });
    const mats = this.mats;
    const host = buildBean(s, { body: '#FF8A3D', belly: '#FFE7D1', pattern: 'plain', hat: 'none' }, 'host', mats);
    host.root.parent = root; host.root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    host.root.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    host.root.scaling.setAll(1.25);
    // bow-tie + mic
    const bt = plastic(s, 'bowtie', '#FF6FB5');
    for (const sx of [-1, 1]) { const w = MeshBuilder.CreateSphere('bt', { diameter: 0.22, segments: 6 }, s); w.material = bt; w.parent = host.body; w.position.set(sx * 0.1, 0.72, 0.43); w.scaling.set(1, 0.6, 0.4); }
    const mic = MeshBuilder.CreateCylinder('mic', { diameterTop: 0.06, diameterBottom: 0.04, height: 0.3, tessellation: 8 }, s); mic.material = plastic(s, 'micM', '#16306E');
    mic.parent = host.arms[1]; mic.position.set(0, -0.38, 0.06);
    const mh = MeshBuilder.CreateSphere('micHead', { diameter: 0.13, segments: 8 }, s); mh.material = plastic(s, 'micHeadM', '#C9D1E0', { spec: 0.9 }); mh.parent = mic; mh.position.y = -0.18;
    host.arms[1].rotation.x = -1.2;
    this.host = host;
    host.root.getChildMeshes().forEach((m) => this.dynamic.add(m));
  }

  _sky(root, th) {
    const s = this.scene;
    const dome = MeshBuilder.CreateSphere('sky', { diameter: 900, segments: 16, sideOrientation: Mesh.BACKSIDE }, s);
    dome.parent = root; dome.infiniteDistance = true; dome.applyFog = false;
    const sm = new ShaderMaterial('skyM', s, { vertex: 'skyDome', fragment: 'skyDome' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'mid', 'low', 'sunDir'] });
    sm.setColor3('top', C3('#7FB2F0')); sm.setColor3('mid', C3('#FFD3A6')); sm.setColor3('low', C3('#F49AB8')); sm.setVector3('sunDir', v3(-0.3, 0.18, 1));
    sm.backFaceCulling = false; dome.material = sm;
    // puffy clouds (billboards)
    const ct = new DynamicTexture('cloudTex', { width: 256, height: 128 }, s, true), g = ct.getContext();
    g.clearRect(0, 0, 256, 128);
    for (const [x, y, r] of [[70, 80, 40], [120, 62, 52], [175, 78, 38], [100, 92, 34], [150, 95, 34], [200, 92, 26], [45, 96, 24]]) {
      const gr = g.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.8, 'rgba(255,240,232,0.95)'); gr.addColorStop(1, 'rgba(255,230,225,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    ct.hasAlpha = true; ct.update(true);
    const cm = new StandardMaterial('cloudM', s); cm.diffuseTexture = ct; cm.useAlphaFromDiffuseTexture = true; cm.emissiveColor = C3('#FFE9DC'); cm.disableLighting = true; cm.backFaceCulling = false;
    this.clouds = [];
    const rnd = mul(9);
    for (let k = 0; k < 16; k++) {
      const p = MeshBuilder.CreatePlane('cloud', { width: 60 + rnd() * 40, height: 28 + rnd() * 16 }, s);
      p.material = cm; p.parent = root; p.billboardMode = Mesh.BILLBOARDMODE_Y;
      const a = rnd() * Math.PI * 2, r = 120 + rnd() * 140;
      p.position.set(Math.cos(a) * r, -40 + rnd() * 70, Math.sin(a) * r); p.applyFog = false;
      this.clouds.push({ m: p, a, r, sp: 0.004 + rnd() * 0.006 }); this.dynamic.add(p);
    }
    // toy skyline far below
    const bm = [plastic(s, 'b1', '#FFB3D1', { rim: 0.1 }), plastic(s, 'b2', '#B9D3FF', { rim: 0.1 }), plastic(s, 'b3', '#FFE7A0', { rim: 0.1 }), plastic(s, 'b4', '#BDEBD2', { rim: 0.1 })];
    for (let k = 0; k < 46; k++) {
      const a = rnd() * Math.PI * 2, r = 70 + rnd() * 120, h = 20 + rnd() * 50, w = 8 + rnd() * 10;
      const b = MeshBuilder.CreateBox('bld', { width: w, height: h, depth: w }, s); b.material = bm[k % 4]; b.parent = root;
      b.position.set(Math.cos(a) * r, -90 + h / 2, Math.sin(a) * r);
      const cap = MeshBuilder.CreateSphere('bldCap', { diameter: w, segments: 6 }, s); cap.material = bm[(k + 1) % 4]; cap.parent = b; cap.position.y = h / 2; cap.scaling.y = 0.45;
    }
    // rooftop deck below the pit
    const deck = MeshBuilder.CreateCylinder('deck', { diameter: (this.R + 12) * 2, height: 2, tessellation: 48 }, s);
    deck.parent = root; deck.position.y = PIT_Y - 2; deck.material = plastic(s, 'deckM', '#7A5C86', { rim: 0.05 });
    // wind pennants on the pillars are handled by the game (they follow the wind)
  }

  _updateAudience(t, excite) {
    const A = this.audience; if (!A) return;
    const m = Matrix.Identity(), q = Quaternion.Identity(), sc = new Vector3(A.scale, A.scale, A.scale), pos = new Vector3();
    A.seats.forEach((st, i) => {
      const wave = Math.max(0, Math.sin(st.a * 2 - t * 2.4)) ** 6 * (0.3 + excite * 0.6);
      const bob = Math.abs(Math.sin(t * (3 + (i % 5) * 0.4) + i)) * (0.08 + excite * 0.25) + wave;
      pos.set(st.x, st.y + bob, st.z);
      Quaternion.FromEulerAnglesToRef(0, -st.a - Math.PI / 2, Math.sin(t * 2 + i) * 0.08 * (0.5 + excite), q);
      sc.set(A.scale * (1 - bob * 0.15), A.scale * (1 + bob * 0.25), A.scale * (1 - bob * 0.15));
      Matrix.ComposeToRef(sc, q, pos, m);
      m.copyToArray(A.buf, i * 16);
    });
    A.mesh.thinInstanceBufferUpdated('matrix');
  }

  // pillars between the camera and what it looks at turn see-through
  fadeNear(cam, target) {
    if (!this.pillars) return;
    const ax = cam.x, az = cam.z, bx = target.x, bz = target.z, dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    for (const p of this.pillars) {
      const px = p.m.position.x, pz = p.m.position.z;
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
      const d = Math.hypot(ax + dx * u - px, az + dz * u - pz);
      const want = d < 2.6 && u < 0.98 ? 0.18 : 1;
      p.vis = (p.vis ?? 1) + (want - (p.vis ?? 1)) * 0.2;
      p.m.visibility = p.vis; p.top.visibility = p.vis;
    }
  }

  update(dt, info = {}) {
    this.t += dt;
    const t = this.t;
    if (this.cones) for (const c of this.cones) { c.pivot.rotation.x = Math.sin(t * 0.5 + c.ph) * 0.35 - 0.12 * Math.cos(c.a); c.pivot.rotation.z = Math.cos(t * 0.42 + c.ph) * 0.35 + 0.3 * Math.cos(c.a); }
    for (const p of this.pillars) { const w = Math.sin(t * 1.6 + p.ph) * 0.03; p.m.scaling.set(1 + w, 1 - w * 0.5, 1 + w); }
    if (this.clouds) for (const c of this.clouds) { c.a += c.sp * dt; c.m.position.x = Math.cos(c.a) * c.r; c.m.position.z = Math.sin(c.a) * c.r; }
    // audience: every frame on high, every 2nd on medium, every 4th on low
    this._aud = (this._aud || 0) + 1;
    const every = this.quality === 'high' ? 1 : this.quality === 'medium' ? 2 : 4;
    if (this._aud % every === 0) this._updateAudience(t, info.excite || 0);
    if (this.host) {
      const h = this.host, talk = info.hostTalk ? Math.abs(Math.sin(t * 9)) : 0;
      h.body.scaling.set(1 + talk * 0.03, 1 - talk * 0.04 + Math.sin(t * 2) * 0.01, 1 + talk * 0.03);
      h.arms[0].rotation.x = Math.sin(t * 1.8) * 0.25 - (info.hostTalk ? 0.6 + Math.sin(t * 5) * 0.4 : 0);
      h.arms[0].rotation.z = -0.3;
    }
  }
}

function mul(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
