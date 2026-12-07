// Sky, light rig, fog, the meadow / lake, background layers and post-processing for each course.
// Course I "Mushroom Hollow": low honey sun, warm haze, god rays on High.
// Course II "Crystal Mere": moonlight, violet horizon, stars, a still lake.
import {
  Color3, Color4, Vector3, Mesh, MeshBuilder, StandardMaterial, ShaderMaterial, Effect, HemisphericLight,
  DirectionalLight, ShadowGenerator, DefaultRenderingPipeline, VolumetricLightScatteringPostProcess,
  GlowLayer, VertexData, ImageProcessingConfiguration, TransformNode,
} from '@babylonjs/core';
import { meadowTex } from './textures.js';

export const THEMES = {
  hollow: {
    night: false,
    skyTop: '#86a9d6', skyMid: '#f4c48e', skyLow: '#ffe1a8', sunCol: '#fff1c8',
    sunDir: [-0.66, -0.27, 0.7], key: '#ffc274', keyI: 2.5, hemiSky: '#c7d3ff', hemiGround: '#7a6430', hemiI: 0.6,
    fog: '#f2c88e', fogD: 0.016, hill1: '#a7a96a', hill2: '#d6b98a', exposure: 1.1, contrast: 1.2,
    water: { deep: '#1d4f57', shallow: '#3f8f86', sky: '#ffd9a0' },
  },
  mere: {
    night: true,
    skyTop: '#0b1433', skyMid: '#2b2c6b', skyLow: '#8a6fd0', sunCol: '#e9f0ff',
    sunDir: [0.5, -0.42, 0.76], key: '#c4d4ff', keyI: 1.35, hemiSky: '#6f7fd6', hemiGround: '#1c2040', hemiI: 0.66,
    fog: '#23255a', fogD: 0.024, hill1: '#1a2250', hill2: '#3a3278', exposure: 1.08, contrast: 1.16,
    water: { deep: '#060d2c', shallow: '#22357a', sky: '#4a3f98' },
  },
};

const c3 = (h) => Color3.FromHexString(h);

Effect.ShadersStore.skyVertexShader = `precision highp float;
attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position,1.0); gl_Position.z = gl_Position.w*0.9999; }`;
Effect.ShadersStore.skyFragmentShader = `precision highp float;
varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunCol; uniform vec3 sunDir; uniform float time; uniform float night;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float y = d.y;
  vec3 col = mix(low, mid, smoothstep(-0.02, 0.18, y)); col = mix(col, top, smoothstep(0.15, 0.75, y));
  vec3 s = normalize(-sunDir); float sd = max(dot(d, s), 0.0);
  if (night < 0.5) {
    col += sunCol * (pow(sd, 6.0)*0.35 + pow(sd, 60.0)*0.6) ;
    col = mix(col, sunCol, smoothstep(0.9993, 0.9997, sd));
  } else {
    // moon with a soft halo
    col += sunCol * pow(sd, 18.0) * 0.25;
    float m = smoothstep(0.99955, 0.9997, sd); vec3 mc = sunCol * (0.9 + 0.1*n(d.xy*300.0)); col = mix(col, mc, m);
    // stars
    vec2 sp = d.xz / (abs(d.y)+0.35) * 140.0; float st = step(0.996, h(floor(sp))) * smoothstep(0.05, 0.4, y);
    float tw = 0.6 + 0.4*sin(time*2.0 + h(floor(sp))*40.0); col += vec3(0.9,0.92,1.0) * st * tw;
  }
  // painterly clouds
  vec2 cp = d.xz / (y + 0.25) * 1.6 + vec2(time*0.006, time*0.002);
  float c = smoothstep(0.5, 0.85, fbm(cp)) * smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(0.55, 0.9, y));
  vec3 cc = night < 0.5 ? mix(vec3(1.0,0.93,0.82), sunCol, pow(sd,3.0)) : vec3(0.42,0.4,0.72);
  col = mix(col, cc, c * (night < 0.5 ? 0.75 : 0.45));
  gl_FragColor = vec4(col, 1.0);
}`;

Effect.ShadersStore.pondVertexShader = `precision highp float;
attribute vec3 position; uniform mat4 world; uniform mat4 viewProjection; varying vec3 vW;
void main(){ vec4 w = world * vec4(position,1.0); vW = w.xyz; gl_Position = viewProjection * w; }`;
Effect.ShadersStore.pondFragmentShader = `precision highp float;
varying vec3 vW; uniform vec3 cam; uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform vec3 skyc; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 fogCol; uniform float fogD; uniform float night;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 p = vW.xz;
  float e = 0.08;
  float a = n(p*2.2 + vec2(time*0.25, time*0.18)) + 0.5*n(p*5.0 - vec2(time*0.35, -time*0.22));
  float bx = n((p+vec2(e,0.0))*2.2 + vec2(time*0.25, time*0.18)) + 0.5*n((p+vec2(e,0.0))*5.0 - vec2(time*0.35, -time*0.22));
  float bz = n((p+vec2(0.0,e))*2.2 + vec2(time*0.25, time*0.18)) + 0.5*n((p+vec2(0.0,e))*5.0 - vec2(time*0.35, -time*0.22));
  vec3 nrm = normalize(vec3((a-bx)*0.55, 1.0, (a-bz)*0.55));
  vec3 v = normalize(cam - vW);
  float fr = pow(1.0 - max(dot(nrm, v), 0.0), 3.0);
  vec3 col = mix(shallow, deep, 0.55 + 0.25*a);
  col = mix(col, skyc, clamp(fr*0.85 + 0.08, 0.0, 1.0));
  vec3 s = normalize(-sunDir); vec3 r = reflect(-v, nrm);
  float sp = pow(max(dot(r, s), 0.0), night > 0.5 ? 220.0 : 160.0);
  col += sunCol * sp * (night > 0.5 ? 1.4 : 2.0);
  float dist = length(cam - vW); float f = 1.0 - exp(-pow(fogD*dist, 2.0));
  col = mix(col, fogCol, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export function waterMaterial(scene, theme, name = 'pond') {
  const T = THEMES[theme];
  const m = new ShaderMaterial(name, scene, { vertex: 'pond', fragment: 'pond' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'cam', 'time', 'deep', 'shallow', 'skyc', 'sunDir', 'sunCol', 'fogCol', 'fogD', 'night'],
  });
  m.setColor3('deep', c3(T.water.deep)); m.setColor3('shallow', c3(T.water.shallow)); m.setColor3('skyc', c3(T.water.sky));
  m.setVector3('sunDir', new Vector3(...T.sunDir)); m.setColor3('sunCol', c3(T.sunCol)); m.setColor3('fogCol', c3(T.fog));
  m.setFloat('fogD', T.fogD); m.setFloat('night', T.night ? 1 : 0); m.setFloat('time', 0); m.setVector3('cam', Vector3.Zero());
  const obs = scene.onBeforeRenderObservable.add(() => {
    const cam = scene.activeCamera; if (!cam) return;
    m.setFloat('time', (scene.__gameTime || 0)); m.setVector3('cam', cam.globalPosition);
  });
  m.onDisposeObservable.add(() => scene.onBeforeRenderObservable.remove(obs));
  return m;
}

export class Environment {
  constructor(scene, theme, quality) {
    this.scene = scene; this.theme = theme; this.T = THEMES[theme];
    this.root = new TransformNode('env', scene);
    this.disposables = [];
    const T = this.T;
    scene.clearColor = Color4.FromColor3(c3(T.fog), 1);
    scene.fogMode = 2; scene.fogDensity = T.fogD; scene.fogColor = c3(T.fog);
    scene.ambientColor = new Color3(0.25, 0.25, 0.25);
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = T.exposure; ip.contrast = T.contrast;
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new Color4(0.12, 0.08, 0.04, 0); ip.vignetteStretch = 0.4;
    if (T.night) ip.vignetteColor = new Color4(0.02, 0.02, 0.08, 0);

    // light rig
    this.hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, -0.1), scene);
    this.hemi.diffuse = c3(T.hemiSky); this.hemi.groundColor = c3(T.hemiGround); this.hemi.intensity = T.hemiI; this.hemi.specular = new Color3(0.1, 0.1, 0.1);
    this.sun = new DirectionalLight('sun', new Vector3(...T.sunDir).normalize(), scene);
    this.sun.diffuse = c3(T.key); this.sun.intensity = T.keyI; this.sun.specular = c3(T.key).scale(0.6);
    this.sun.position = new Vector3(...T.sunDir).normalize().scale(-30);
    this.disposables.push(this.hemi, this.sun);

    // sky dome
    const sky = MeshBuilder.CreateSphere('sky', { diameter: 400, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    const sm = new ShaderMaterial('skyMat', scene, { vertex: 'sky', fragment: 'sky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'mid', 'low', 'sunCol', 'sunDir', 'time', 'night'] });
    sm.setColor3('top', c3(T.skyTop)); sm.setColor3('mid', c3(T.skyMid)); sm.setColor3('low', c3(T.skyLow)); sm.setColor3('sunCol', c3(T.sunCol));
    sm.setVector3('sunDir', new Vector3(...T.sunDir).normalize()); sm.setFloat('night', T.night ? 1 : 0); sm.setFloat('time', 0);
    sm.backFaceCulling = false; sm.disableDepthWrite = true; sm.fogEnabled = false;
    sky.material = sm; sky.infiniteDistance = true; sky.isPickable = false; sky.renderingGroupId = 0; sky.applyFog = false;
    this.skyMat = sm; this.sky = sky; sky.parent = this.root;
    this.disposables.push(sky, sm);
    this._skyObs = scene.onBeforeRenderObservable.add(() => sm.setFloat('time', scene.__gameTime || 0));

    // ground: meadow (Course I) or the still lake (Course II)
    if (!T.night) {
      const g = MeshBuilder.CreateDisc('meadow', { radius: 90, tessellation: 48 }, scene);
      g.rotation.x = Math.PI / 2; g.position.y = -0.36;
      const gm = new StandardMaterial('meadowMat', scene);
      gm.diffuseTexture = meadowTex(scene, false); gm.diffuseTexture.uScale = 36; gm.diffuseTexture.vScale = 36;
      gm.specularColor = new Color3(0.02, 0.02, 0.02); gm.diffuseColor = new Color3(1, 1, 1);
      g.material = gm; g.receiveShadows = true; g.parent = this.root; g.freezeWorldMatrix(); g.isPickable = false;
      this.ground = g; this.disposables.push(g, gm);
    } else {
      const g = MeshBuilder.CreateGround('lake', { width: 220, height: 220, subdivisions: 1 }, scene);
      g.position.y = -0.48; g.material = waterMaterial(scene, 'mere', 'lake'); g.parent = this.root; g.isPickable = false;
      this.ground = g; this.disposables.push(g, g.material);
    }
    this.buildHills();
    this.setQuality(quality);
  }

  // two rings of soft hill silhouettes with painted gradients (vertex colours), faded by fog
  buildHills() {
    const T = this.T, scene = this.scene;
    const mk = (R, amp, base, col, seed, name) => {
      const N = 96, pos = [], colr = [], idx = [];
      const top = c3(col), bot = c3(T.fog);
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const hgt = base + amp * (0.55 + 0.45 * Math.sin(a * 3 + seed) * Math.sin(a * 7 + seed * 2.1) + 0.25 * Math.sin(a * 13 + seed * 0.7));
        const x = Math.cos(a) * R, z = Math.sin(a) * R;
        pos.push(x, -1, z, x, hgt, z);
        colr.push(bot.r, bot.g, bot.b, 1, top.r, top.g, top.b, 1);
        if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const m = new Mesh(name, scene);
      const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.colors = colr;
      const nr = []; VertexData.ComputeNormals(pos, idx, nr); vd.normals = nr; vd.applyToMesh(m);
      const mat = new StandardMaterial(name + 'M', scene);
      mat.disableLighting = true; mat.emissiveColor = new Color3(1, 1, 1); mat.backFaceCulling = false; mat.fogEnabled = true;
      m.material = mat; m.useVertexColors = true; m.parent = this.root; m.isPickable = false; m.freezeWorldMatrix();
      this.disposables.push(m, mat);
      return m;
    };
    mk(95, 16, 4, T.hill2, 1.3, 'hillsFar');
    mk(62, 9, 1, T.hill1, 4.1, 'hillsNear');
  }

  setQuality(q) {
    const scene = this.scene;
    this.quality = q;
    if (this.shadow) { this.shadow.dispose(); this.shadow = null; }
    if (this.pipeline) { this.pipeline.dispose(); this.pipeline = null; }
    if (this.godrays) { this.godrays.dispose(scene.activeCamera); this.godrays = null; }
    if (this.glow) { this.glow.dispose(); this.glow = null; }
    if (q !== 'low') {
      const sg = new ShadowGenerator(q === 'high' ? 2048 : 1024, this.sun);
      sg.usePercentageCloserFiltering = true;
      sg.filteringQuality = q === 'high' ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
      sg.bias = 0.0025; sg.normalBias = 0.02; sg.darkness = this.T.night ? 0.45 : 0.32;
      this.sun.autoCalcShadowZBounds = true;
      this.shadow = sg;
      for (const m of this.casters || []) sg.addShadowCaster(m, true);
    }
    const cam = scene.activeCamera;
    if (q === 'high' && cam) {
      const p = new DefaultRenderingPipeline('post', false, scene, [cam]);
      p.fxaaEnabled = true;
      p.bloomEnabled = true; p.bloomThreshold = this.T.night ? 0.8 : 0.9; p.bloomWeight = this.T.night ? 0.28 : 0.16; p.bloomKernel = 48; p.bloomScale = 0.5;
      p.depthOfFieldEnabled = true; p.depthOfFieldBlurLevel = 0; p.depthOfField.fStop = 7; p.depthOfField.focalLength = 38; p.depthOfField.focusDistance = 4000;
      p.imageProcessingEnabled = false;
      this.pipeline = p;
      if (!this.T.night) {
        const sunMesh = MeshBuilder.CreateSphere('sunDisc', { diameter: 14, segments: 8 }, scene);
        const sd = new Vector3(...this.T.sunDir).normalize();
        sunMesh.position = sd.scale(-150); sunMesh.isPickable = false;
        const smat = new StandardMaterial('sunDiscM', scene); smat.emissiveColor = c3('#fff0c0'); smat.disableLighting = true; smat.fogEnabled = false; sunMesh.material = smat;
        sunMesh.applyFog = false;
        const gr = new VolumetricLightScatteringPostProcess('godrays', 0.5, cam, sunMesh, 60, 1, scene.getEngine(), false, scene);
        gr.exposure = 0.07; gr.decay = 0.95; gr.weight = 0.4; gr.density = 0.8;
        this.godrays = gr; this.sunMesh = sunMesh;
      }
      const gl = new GlowLayer('glow', scene, { mainTextureRatio: 0.35, blurKernelSize: 24 });
      gl.intensity = this.T.night ? 0.42 : 0.22;
      for (const m of this.glowMeshes || []) gl.addIncludedOnlyMesh(m);
      this.glow = gl;
    } else if (this.sunMesh) { this.sunMesh.dispose(); this.sunMesh = null; }
  }

  setCasters(meshes) {
    this.casters = meshes;
    if (this.shadow) { this.shadow.getShadowMap().renderList.length = 0; for (const m of meshes) this.shadow.addShadowCaster(m, true); }
  }
  setGlow(meshes) {
    this.glowMeshes = meshes;
    if (this.glow) { this.glow.dispose(); const gl = new GlowLayer('glow', this.scene, { mainTextureRatio: 0.35, blurKernelSize: 24 }); gl.intensity = this.T.night ? 0.42 : 0.22; for (const m of meshes) gl.addIncludedOnlyMesh(m); this.glow = gl; }
  }

  // keep the shadow frustum around the play area and the focus on the ball
  update(focus, camDist) {
    if (this.shadow) {
      const d = new Vector3(...this.T.sunDir).normalize();
      this.sun.position = focus.subtract(d.scale(25));
      this.sun.shadowMinZ = 1; this.sun.shadowMaxZ = 60;
      this.sun.orthoLeft = -9; this.sun.orthoRight = 9; this.sun.orthoTop = 9; this.sun.orthoBottom = -9;
    }
    if (this.pipeline && this.pipeline.depthOfFieldEnabled) this.pipeline.depthOfField.focusDistance = Math.max(800, camDist * 1000);
  }

  dispose() {
    const scene = this.scene;
    scene.onBeforeRenderObservable.remove(this._skyObs);
    if (this.shadow) this.shadow.dispose();
    if (this.pipeline) this.pipeline.dispose();
    if (this.godrays) this.godrays.dispose(scene.activeCamera);
    if (this.glow) this.glow.dispose();
    if (this.sunMesh) this.sunMesh.dispose();
    for (const d of this.disposables) d.dispose();
    this.root.dispose();
  }
}
