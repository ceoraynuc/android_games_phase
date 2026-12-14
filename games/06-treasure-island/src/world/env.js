// Gullwing Isle environment: terrain mesh (from the sim heightfield), the lagoon water shader,
// sky dome with a moving sun, clouds, far islets, gulls, and the day → sunset light rig.
import {
  Mesh, VertexData, StandardMaterial, ShaderMaterial, Effect, Color3, Color4, Vector3, MeshBuilder,
  DirectionalLight, HemisphericLight, RawTexture, Texture, DynamicTexture, TransformNode, Vector4,
} from '@babylonjs/core';
import { heightAt, WORLD } from '../sim/terrain.js';
import { SPOTS } from '../sim/layout.js';

const C = (h) => Color3.FromHexString(h);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => new Color3(lerp(a.r, b.r, t), lerp(a.g, b.g, t), lerp(a.b, b.b, t));

// sandy footpaths through the grass (visual only)
const PATHS = [
  [[2, -20], [4, -14], [10, -12], [14, -11]],
  [[0, -6], [2, 0], [4, 5], [5.6, 10], [6, 13]],
  [[-12, 1], [-18, 3.6], [-24, 6.6], [-28, 8]],
  [[18, -9], [24, -6], [28, -4]],
  [[-4, -12], [-2, -6], [0, -2]],
];
function pathDist(x, z) {
  let best = 1e9;
  for (const P of PATHS) for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1];
    const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

Effect.ShadersStore.lagoonVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world; uniform mat4 viewProjection; uniform float time;
varying vec3 vW; varying float vWave;
void main(){
  vec4 w = world * vec4(position,1.0);
  float a = sin(w.x*0.35 + time*1.3) * 0.07 + sin(w.z*0.42 - time*1.1) * 0.06 + sin((w.x+w.z)*0.9 + time*2.3)*0.025;
  w.y += a; vWave = a; vW = w.xyz;
  gl_Position = viewProjection * w;
}`;
Effect.ShadersStore.lagoonFragmentShader = `
precision highp float;
varying vec3 vW; varying float vWave;
uniform sampler2D depthMap; uniform vec4 bounds; uniform float time;
uniform vec3 shallow; uniform vec3 deep; uniform vec3 sky; uniform vec3 sunCol; uniform vec3 sunDir;
uniform vec3 camPos; uniform vec3 fogCol; uniform float fogDen; uniform float caveDim; uniform float quality;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float caust(vec2 p){
  vec2 i = floor(p), f = fract(p); float m = 1.0;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 o = vec2(float(x),float(y)); vec2 h = vec2(hash(i+o), hash(i+o+7.3));
    h = 0.5 + 0.45*sin(time*0.9 + 6.2831*h); m = min(m, length(o + h - f)); }
  return m;
}
void main(){
  vec2 uv = (vW.xz - bounds.xy) / bounds.zw;
  float depth = 4.2;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) depth = texture2D(depthMap, uv).r * 4.2;
  float dt = smoothstep(0.0, 3.4, depth);
  vec3 col = mix(shallow, deep, dt);
  // caustic web in the shallows
  float c = caust(vW.xz*0.55 + vec2(time*0.07, -time*0.05));
  col += vec3(0.9,1.0,0.95) * smoothstep(0.18, 0.0, c) * (1.0 - dt) * 0.35 * quality;
  // view + fresnel sky reflection + sun glint
  vec3 V = normalize(camPos - vW);
  vec3 N = normalize(vec3(-cos(vW.x*0.35 + time*1.3)*0.05, 1.0, cos(vW.z*0.42 - time*1.1)*0.05 + sin(vW.x*1.7+time*1.9)*0.02));
  float fr = pow(1.0 - max(dot(V, N), 0.0), 4.0);
  col = mix(col, sky, fr * 0.55);
  vec3 H = normalize(V + sunDir);
  float spec = pow(max(dot(N, H), 0.0), 180.0);
  col += sunCol * spec * 1.6 * (1.0 - caveDim);
  // foam lines where the sea meets the sand
  float sh = smoothstep(0.42, 0.0, depth);
  float band = sin(depth * 18.0 - time * 2.4 + hash(floor(vW.xz*0.7))*0.6);
  float foam = sh * smoothstep(0.45, 0.95, band) + smoothstep(0.1, 0.0, depth);
  col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.85);
  col *= (1.0 - caveDim * 0.75);
  float alpha = mix(0.42, 0.96, smoothstep(0.0, 1.4, depth));
  alpha = max(alpha, foam * 0.9);
  float dist = length(camPos - vW);
  float f = 1.0 - exp(-pow(dist * fogDen, 1.6));
  col = mix(col, fogCol, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
}`;

Effect.ShadersStore.skydomeVertexShader = `
precision highp float;
attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vP;
void main(){ vP = position; gl_Position = worldViewProjection * vec4(position,1.0); }`;
Effect.ShadersStore.skydomeFragmentShader = `
precision highp float;
varying vec3 vP; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform float caveDim;
void main(){
  vec3 d = normalize(vP);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(horizon, top, pow(max(h, 0.0), 0.55));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.35);
  col = mix(col, horizon * 0.92, smoothstep(0.0, -0.2, d.y));
  gl_FragColor = vec4(col * (1.0 - caveDim * 0.6), 1.0);
}`;

// colours over the day: t = 0 (late morning) .. 1 (sunset)
const KEYS = [
  { t: 0.0, top: '#3d9be0', hor: '#bfe9f2', sun: '#fff4dc', sunI: 1.05, hemi: '#cfeeff', hemiI: 0.5, elev: 0.95, shallow: '#3fd6cf', deep: '#0e5d86', fog: '#c6ebf2' },
  { t: 0.55, top: '#4c9fdc', hor: '#d9eadf', sun: '#ffe3b0', sunI: 1.0, hemi: '#d8ecf5', hemiI: 0.48, elev: 0.6, shallow: '#36cdc6', deep: '#0e5480', fog: '#d8eadf' },
  { t: 0.82, top: '#5a6fc0', hor: '#ffb98a', sun: '#ffb37a', sunI: 0.95, hemi: '#f2c7b0', hemiI: 0.42, elev: 0.28, shallow: '#2fb7b8', deep: '#0d4670', fog: '#f3b996' },
  { t: 1.0, top: '#3b3f8f', hor: '#ff8a68', sun: '#ff8c5a', sunI: 0.8, hemi: '#c79ab8', hemiI: 0.36, elev: 0.07, shallow: '#2a9aa6', deep: '#0b3a60', fog: '#e48f80' },
];
function sampleDay(t) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (t >= KEYS[i].t && t <= KEYS[i + 1].t) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const u = (t - a.t) / Math.max(1e-4, b.t - a.t);
  const o = {};
  for (const k of ['top', 'hor', 'sun', 'hemi', 'shallow', 'deep', 'fog']) o[k] = mix3(C(a[k]), C(b[k]), u);
  for (const k of ['sunI', 'hemiI', 'elev']) o[k] = lerp(a[k], b[k], u);
  return o;
}

export class Environment {
  constructor(scene, quality, tex) {
    this.scene = scene; this.q = quality; this.tex = tex;
    this.time = 0; this.caveDim = 0;
    scene.ambientColor = new Color3(0.25, 0.25, 0.25);
    this.sun = new DirectionalLight('sun', new Vector3(-0.4, -0.8, 0.45), scene);
    this.sun.position = new Vector3(40, 80, -40);
    this.hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, -0.1), scene);
    this.hemi.groundColor = C('#d9c08a');
    this._terrain();
    this._water();
    this._sky();
    this._clouds();
    this._islets();
    this._gulls();
    this.setDay(0);
  }

  _terrain() {
    const s = this.scene;
    const step = this.q === 'low' ? 1.15 : this.q === 'high' ? 0.62 : 0.8;
    const nx = Math.ceil((WORLD.maxX - WORLD.minX) / step), nz = Math.ceil((WORLD.maxZ - WORLD.minZ) / step);
    const pos = [], col = [], uv = [], idx = [];
    const SAND = C('#ecc98a'), WET = C('#cfa565'), SEABED = C('#8fc7b0'), GRASS = C('#5db052'), JUNGLE = C('#2e9e5b'), ROCK = C('#8f857a'), PATH = C('#dcc08a'), CAVE = C('#6f6155');
    const H = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = WORLD.minX + i * step, z = WORLD.minZ + j * step;
      H.push(heightAt(x, z));
    }
    const hAt = (i, j) => H[Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
    const cave = SPOTS.cave;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = WORLD.minX + i * step, z = WORLD.minZ + j * step, h = hAt(i, j);
      pos.push(x, h, z); uv.push(x * 0.18, z * 0.18);
      const slope = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j + 1) - hAt(i, j - 1)) / (2 * step);
      let c;
      if (h < -0.25) c = mix3(WET, SEABED, sstep(-0.25, -2.2, h));
      else if (h < 0.45) c = mix3(WET, SAND, sstep(-0.25, 0.45, h));
      else c = mix3(SAND, GRASS, sstep(2.3, 3.1, h + Math.sin(x * 0.7) * 0.25 + Math.sin(z * 0.53) * 0.25 + (z < -8 ? -0.8 : 0)));
      if (h > 3.2) c = mix3(c, JUNGLE, sstep(3.2, 6, h) * 0.6);
      if (h > 2.2) { const pd = pathDist(x, z); c = mix3(c, PATH, sstep(1.5, 0.55, pd) * 0.9); }
      c = mix3(c, ROCK, sstep(0.55, 0.95, slope));
      const cd = Math.hypot(x - cave.x, z - cave.z);
      if (cd < cave.R + 0.6) c = mix3(c, CAVE, sstep(cave.R + 0.6, cave.R - 1.5, cd));
      const n = 0.94 + Math.sin(x * 1.7 + z * 0.9) * 0.03 + Math.sin(z * 2.3 - x * 0.4) * 0.03;
      col.push(c.r * n, c.g * n, c.b * n, 1);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const norms = [];
    VertexData.ComputeNormals(pos, idx, norms);
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.normals = norms; vd.colors = col; vd.uvs = uv;
    const m = new Mesh('terrain', s); vd.applyToMesh(m); m.hasVertexAlpha = false;
    const mat = new StandardMaterial('terrainMat', s);
    mat.diffuseTexture = this.tex.grain; mat.specularColor = new Color3(0.04, 0.04, 0.03);
    mat.emissiveColor = new Color3(0.0, 0.0, 0.0);
    m.material = mat; m.receiveShadows = true; m.isPickable = false;
    m.freezeWorldMatrix(); mat.freeze();
    this.terrain = m;
  }

  _water() {
    const s = this.scene, N = 256;
    const data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = WORLD.minX + (i + 0.5) / N * (WORLD.maxX - WORLD.minX), z = WORLD.minZ + (j + 0.5) / N * (WORLD.maxZ - WORLD.minZ);
      const d = Math.max(0, Math.min(4.2, -heightAt(x, z)));
      const k = (j * N + i) * 4; data[k] = d / 4.2 * 255; data[k + 1] = 0; data[k + 2] = 0; data[k + 3] = 255;
    }
    const dm = RawTexture.CreateRGBATexture(data, N, N, s, false, false, Texture.BILINEAR_SAMPLINGMODE);
    dm.wrapU = dm.wrapV = Texture.CLAMP_ADDRESSMODE;
    const sub = this.q === 'low' ? 60 : this.q === 'high' ? 150 : 100;
    const w = MeshBuilder.CreateGround('water', { width: 420, height: 400, subdivisions: sub }, s);
    w.position.set(6, 0, 0);
    const mat = new ShaderMaterial('lagoon', s, { vertex: 'lagoon', fragment: 'lagoon' }, {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'time', 'bounds', 'shallow', 'deep', 'sky', 'sunCol', 'sunDir', 'camPos', 'fogCol', 'fogDen', 'caveDim', 'quality'],
      samplers: ['depthMap'], needAlphaBlending: true,
    });
    mat.setTexture('depthMap', dm);
    mat.setFloat('quality', this.q === 'low' ? 0.5 : 1);
    mat.backFaceCulling = true;
    this._waterBounds = [WORLD.minX, WORLD.minZ, WORLD.maxX - WORLD.minX, WORLD.maxZ - WORLD.minZ];
    w.material = mat; w.isPickable = false; w.alphaIndex = 10;
    this.water = w; this.waterMat = mat;
  }

  _sky() {
    const s = this.scene;
    const dome = MeshBuilder.CreateSphere('sky', { diameter: 1600, segments: 18, sideOrientation: Mesh.BACKSIDE }, s);
    const mat = new ShaderMaterial('skyMat', s, { vertex: 'skydome', fragment: 'skydome' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'horizon', 'sunDir', 'sunCol', 'caveDim'] });
    mat.backFaceCulling = false; mat.disableDepthWrite = true;
    dome.material = mat; dome.infiniteDistance = true; dome.isPickable = false; dome.renderingGroupId = 0;
    this.sky = dome; this.skyMat = mat;
  }

  _clouds() {
    const s = this.scene;
    const t = new DynamicTexture('cloud', { width: 256, height: 128 }, s, true);
    const c = t.getContext();
    c.clearRect(0, 0, 256, 128);
    const puffs = [[60, 80, 40], [110, 60, 52], [165, 72, 44], [205, 86, 30], [130, 90, 46], [85, 94, 30]];
    for (const [x, y, r] of puffs) { const g = c.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(255,255,255,0.92)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(190,210,230,0.35)'; c.fillRect(30, 100, 200, 8);
    t.update(); t.hasAlpha = true;
    const mat = new StandardMaterial('cloudMat', s);
    mat.diffuseTexture = t; mat.useAlphaFromDiffuseTexture = true; mat.emissiveColor = new Color3(1, 1, 1); mat.disableLighting = true; mat.backFaceCulling = false;
    this.cloudMat = mat;
    this.clouds = [];
    const n = this.q === 'low' ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const p = MeshBuilder.CreatePlane('cloud' + i, { width: 60 + (i % 3) * 22, height: 26 + (i % 2) * 10 }, s);
      const a = i / n * Math.PI * 2 + 0.3;
      const r = 230 + (i % 4) * 40;
      p.position.set(Math.cos(a) * r, 40 + (i % 3) * 18, Math.sin(a) * r);
      p.billboardMode = Mesh.BILLBOARDMODE_Y; p.material = mat; p.isPickable = false;
      this.clouds.push({ m: p, a, r, sp: 0.004 + (i % 3) * 0.002 });
    }
  }

  _islets() {
    const s = this.scene;
    const mat = new StandardMaterial('isletMat', s);
    mat.diffuseColor = C('#3c8f5a'); mat.specularColor = Color3.Black(); mat.emissiveColor = C('#1d4a3a');
    const sand = new StandardMaterial('isletSand', s); sand.diffuseColor = C('#ecd3a0'); sand.specularColor = Color3.Black();
    const list = [[-150, -120, 26, 16], [170, -90, 30, 22], [210, 80, 22, 12], [-190, 110, 36, 26], [40, 210, 20, 10], [-70, -210, 24, 14]];
    this.islets = [];
    for (const [x, z, r, h] of list) {
      const hill = MeshBuilder.CreateSphere('islet', { diameterX: r * 2, diameterY: h * 2, diameterZ: r * 1.6, segments: 10 }, s);
      hill.position.set(x, -h * 0.35, z); hill.material = mat; hill.isPickable = false;
      const beach = MeshBuilder.CreateCylinder('isletBeach', { diameterTop: r * 2.3, diameterBottom: r * 2.6, height: 1.2, tessellation: 24 }, s);
      beach.scaling.z = 0.85; beach.position.set(x, -0.45, z); beach.material = sand; beach.isPickable = false;
      hill.freezeWorldMatrix(); beach.freezeWorldMatrix();
      this.islets.push(hill, beach);
    }
  }

  _gulls() {
    const s = this.scene;
    const mat = new StandardMaterial('gullMat', s); mat.diffuseColor = new Color3(0.97, 0.97, 0.97); mat.emissiveColor = new Color3(0.4, 0.4, 0.42); mat.specularColor = Color3.Black(); mat.backFaceCulling = false;
    this.gulls = [];
    for (let i = 0; i < 6; i++) {
      const root = new TransformNode('gull' + i, s);
      const mk = (side) => {
        const w = MeshBuilder.CreatePlane('gw', { width: 0.9, height: 0.22 }, s);
        w.material = mat; w.parent = root; w.rotation.x = Math.PI / 2; w.position.x = side * 0.42; w.isPickable = false;
        return w;
      };
      const L = mk(-1), R = mk(1);
      const body = MeshBuilder.CreateSphere('gb', { diameterX: 0.22, diameterY: 0.18, diameterZ: 0.55, segments: 6 }, s);
      body.material = mat; body.parent = root; body.isPickable = false;
      this.gulls.push({ root, L, R, c: [[-10, -14], [30, 0], [-28, 10], [8, 20], [55, 6], [0, -30]][i], r: 10 + i * 2.5, h: 14 + (i % 3) * 4, sp: 0.25 + (i % 3) * 0.08, ph: i * 1.7 });
    }
  }

  setDay(t) {
    this.dayT = t;
    const d = sampleDay(t);
    this.day = d;
    // sun travels from high in the south-east to low in the west
    const az = lerp(-0.9, 2.2, t), el = d.elev;
    const dir = new Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    this.sunDir = dir;
    this.sun.direction = dir.scale(-1);
    this.sun.position = dir.scale(90);
    this._apply();
  }
  _apply() {
    const d = this.day, cd = this.caveDim;
    this.sun.diffuse = d.sun; this.sun.intensity = d.sunI * (1 - cd * 0.88);
    this.sun.specular = d.sun.scale(0.3);
    this.hemi.diffuse = d.hemi; this.hemi.intensity = d.hemiI * (1 - cd * 0.72);
    this.hemi.groundColor = mix3(C('#d9c08a'), C('#3a2a20'), cd);
    const fog = mix3(d.fog, C('#1a1310'), cd * 0.6);
    this.scene.fogMode = 2; this.scene.fogDensity = lerp(0.0042, 0.012, cd); this.scene.fogColor = fog;
    this.scene.clearColor = new Color4(d.hor.r, d.hor.g, d.hor.b, 1);
    this.fog = fog;
    const sm = this.skyMat;
    sm.setColor3('top', d.top); sm.setColor3('horizon', d.hor); sm.setVector3('sunDir', this.sunDir); sm.setColor3('sunCol', d.sun); sm.setFloat('caveDim', cd);
    const wm = this.waterMat;
    wm.setColor3('shallow', d.shallow); wm.setColor3('deep', d.deep); wm.setColor3('sky', mix3(d.hor, d.top, 0.4)); wm.setColor3('sunCol', d.sun);
    wm.setVector3('sunDir', this.sunDir); wm.setColor3('fogCol', fog); wm.setFloat('fogDen', 0.0042); wm.setFloat('caveDim', cd);
    wm.setVector4('bounds', new Vector4(...this._waterBounds));
    if (this.cloudMat) this.cloudMat.emissiveColor = mix3(new Color3(1, 1, 1), d.sun, 0.35 + this.dayT * 0.4);
  }
  setCave(v) { if (Math.abs(v - this.caveDim) > 0.004) { this.caveDim = v; this._apply(); } }

  update(dt, camPos) {
    this.time += dt;
    this.waterMat.setFloat('time', this.time);
    this.waterMat.setVector3('camPos', camPos);
    for (const c of this.clouds) { c.a += c.sp * dt; c.m.position.x = Math.cos(c.a) * c.r; c.m.position.z = Math.sin(c.a) * c.r; }
    for (const g of this.gulls) {
      const a = this.time * g.sp + g.ph;
      g.root.position.set(g.c[0] + Math.cos(a) * g.r, g.h + Math.sin(a * 2) * 1.2, g.c[1] + Math.sin(a) * g.r);
      g.root.rotation.y = -a; g.root.rotation.z = -0.25;
      const f = Math.sin(this.time * 7 + g.ph) * 0.5;
      g.L.rotation.z = f; g.R.rotation.z = -f;
    }
  }
}
