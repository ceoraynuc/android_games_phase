// Shaders and per-chapter looks (v4 "cinematic volcanic").
//  * lava: cooled crust plates drifting on molten rock, glowing seams, hot pulses, swell; all from a
//    small tileable noise texture (3 texture reads per pixel, no procedural hashing => cheap on phones)
//  * lava fall: scrolling molten curtain for the canyon walls
//  * sky: ash-sky gradient with a hazy low sun, drifting ash clouds and an eruption glow
//  * LavaGlowPlugin: adds the lava's light to every rock material (warm under-light that grows as the
//    lava rises towards it), so the lava is the main light source without any real-time point lights
import { ShaderMaterial, Effect, RawTexture, Texture, Constants, MaterialPluginBase, RawCubeTexture, Color3, Vector3 } from '@babylonjs/core';

// ---------------------------------------------------------------- noise texture (RGBA, tileable)
let NOISE = null;
export function noiseTexture(scene) {
  if (NOISE && NOISE.getScene() === scene) return NOISE;
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const lattice = (period, seed) => {
    const g = new Float32Array(period * period);
    let a = seed;
    for (let i = 0; i < g.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; g[i] = a / 4294967296; }
    return (x, y) => {
      const fx = x * period / N, fy = y * period / N;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => g[((j % period + period) % period) * period + ((i % period + period) % period)];
      return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    };
  };
  const o = [lattice(4, 11), lattice(8, 23), lattice(16, 37), lattice(32, 51), lattice(64, 77)];
  // cellular (worley) distance for crust plates, tileable
  const cells = 9, pts = [];
  let s = 991;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.15 + rnd() * 0.7) / cells * N, (j + 0.15 + rnd() * 0.7) / cells * N]);
  const cs = N / cells;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let d1 = 1e9, d2 = 1e9;
      const ci = Math.floor(x / cs), cj = Math.floor(y / cs);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ci + di, jj = cj + dj;
        const wi = (ii + cells) % cells, wj = (jj + cells) % cells;
        const p = pts[wj * cells + wi];
        const px = p[0] + (ii - wi) * cs, py = p[1] + (jj - wj) * cs;
        const dx = x - px, dy = y - py;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      const edge = Math.min(1, (d2 - d1) / 18); // 0 at plate seams
      const k = (y * N + x) * 4;
      const f1 = o[0](x, y) * 0.5 + o[1](x, y) * 0.3 + o[2](x, y) * 0.2;
      const f2 = o[2](x, y) * 0.45 + o[3](x, y) * 0.35 + o[4](x, y) * 0.2;
      data[k] = f1 * 255; data[k + 1] = f2 * 255; data[k + 2] = edge * 255; data[k + 3] = o[1](x * 2 % N, y * 2 % N) * 255;
    }
  }
  NOISE = new RawTexture(data, N, N, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  NOISE.wrapU = NOISE.wrapV = Texture.WRAP_ADDRESSMODE;
  NOISE.name = 'lavaNoise';
  return NOISE;
}

// ---------------------------------------------------------------- lava
Effect.ShadersStore.lavaVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world; uniform mat4 viewProjection;
uniform float time; uniform sampler2D noiseTex;
varying vec3 vW; varying float vSwell;
void main() {
  vec4 w = world * vec4(position, 1.0);
  vec2 q = w.xz * 0.018 + vec2(time * 0.004, time * 0.006);
  float n = texture2D(noiseTex, q).r;
  float sw = (n - 0.5) * 0.35 + sin(w.x * 0.21 + time * 0.5) * 0.04 + sin(w.z * 0.17 - time * 0.4) * 0.04;
  w.y += sw;
  vSwell = sw; vW = w.xyz;
  gl_Position = viewProjection * w;
}`;
Effect.ShadersStore.lavaFragmentShader = `
precision highp float;
varying vec3 vW; varying float vSwell;
uniform float time; uniform sampler2D noiseTex;
uniform vec3 camPos; uniform vec3 fogColor; uniform float fogDensity; uniform float heat; uniform float quality;
uniform vec3 cCrust; uniform vec3 cDeep; uniform vec3 cMolten; uniform vec3 cHot; uniform float crustAmt;
void main() {
  vec2 p = vW.xz;
  // Crust-dominant lava: plates of cooled black crust (worley cells, .b = distance to the seam)
  // drift slowly on molten rock; the seams glow, heat bleeds into the plate rims, and a few open
  // pools of churning molten rock break through. Three texture reads + one for the warp.
  vec2 flow = vec2(0.006, 0.011) * time;
  vec4 w0 = texture2D(noiseTex, p * 0.0065 + flow * 0.15);
  vec2 q = p * 0.034 + (w0.gb - 0.5) * 0.16;
  vec4 a = texture2D(noiseTex, q + flow);
  vec4 b = texture2D(noiseTex, q * 2.13 + vec2(0.37, 0.11) - flow * 0.5);
  // open molten pools where the large-scale field is low (the crust has broken up)
  float poolF = w0.r * 0.75 + a.r * 0.45;
  float crust = smoothstep(0.37, 0.47, poolF) * crustAmt;
  // main cracks between plates (width varies along the seam) + fine hairline cracks
  float wid = 0.05 + 0.09 * b.r;
  float main = 1.0 - smoothstep(0.0, wid, a.b);
  float hair = (1.0 - smoothstep(0.0, 0.05, b.b)) * smoothstep(0.08, 0.25, a.b) * 0.55;
  float rim = exp(-a.b * 7.0);
  // slow hot pulses travelling along the cracks
  float pulse = 0.5 + 0.5 * sin(time * 1.3 + a.a * 8.0 + p.x * 0.04 - p.y * 0.03);
  // crust plate: near-black, ash-grey speckle on the higher parts, dull red where it is thin
  vec3 plate = cCrust * (0.55 + 0.9 * b.a) + cDeep * rim * (0.55 + 0.25 * pulse);
  plate += vec3(0.05, 0.045, 0.04) * smoothstep(0.55, 0.9, b.g) * (1.0 - rim);
  // molten rock: convection cells in the pools, white-hot at the hottest points
  float conv = a.g * 0.6 + b.a * 0.5;
  vec3 melt = mix(cDeep * 1.3, cMolten, smoothstep(0.2, 0.65, conv));
  melt = mix(melt, cHot, smoothstep(0.62, 0.95, conv) * (0.6 + 0.4 * pulse));
  float glow = max(main * (0.75 + 0.25 * pulse), hair);
  float m = mix(1.0, glow, crust);
  m = clamp(m + heat * 0.18 * crust * rim, 0.0, 1.0);
  vec3 crackCol = mix(cMolten, cHot, main * pulse * 0.6);
  vec3 col = mix(plate, mix(melt, crackCol, crust), m);
  // fresnel sheen of the crust (a faint reflection of the hazy sky)
  vec3 V = normalize(camPos - vW);
  float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
  col += fogColor * fr * 0.3 * (1.0 - m);
  // emissive boost so only the molten parts reach the bloom threshold
  col *= 0.9 + m * (0.45 + quality * 0.45);
  float d = length(camPos - vW);
  float f = exp(-pow(d * fogDensity, 2.0));
  gl_FragColor = vec4(mix(fogColor, col, f), 1.0);
}`;

export function lavaMaterial(scene, theme) {
  const m = new ShaderMaterial('lava', scene, { vertex: 'lava', fragment: 'lava' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'time', 'camPos', 'fogColor', 'fogDensity', 'heat', 'quality', 'cCrust', 'cDeep', 'cMolten', 'cHot', 'crustAmt'],
    samplers: ['noiseTex'],
  });
  m.setTexture('noiseTex', noiseTexture(scene));
  m.setFloat('time', 0); m.setFloat('heat', 0); m.setFloat('quality', 1);
  m.setColor3('cCrust', Color3.FromHexString('#1A0E0A'));
  m.setColor3('cDeep', Color3.FromHexString(theme.lavaDeep));
  m.setColor3('cMolten', Color3.FromHexString('#FF5A1F'));
  m.setColor3('cHot', Color3.FromHexString('#FFC266'));
  m.setFloat('crustAmt', theme.crust);
  m.backFaceCulling = true;
  return m;
}

// ---------------------------------------------------------------- lava fall (canyon / crater walls)
Effect.ShadersStore.lavafallVertexShader = `
precision highp float;
attribute vec3 position; attribute vec2 uv;
uniform mat4 worldViewProjection; uniform mat4 world;
varying vec2 vUv; varying vec3 vW;
void main() { vUv = uv; vW = (world * vec4(position, 1.0)).xyz; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
Effect.ShadersStore.lavafallFragmentShader = `
precision highp float;
varying vec2 vUv; varying vec3 vW;
uniform float time; uniform sampler2D noiseTex; uniform vec3 camPos; uniform vec3 fogColor; uniform float fogDensity;
void main() {
  vec4 n = texture2D(noiseTex, vec2(vUv.x * 0.7, vUv.y * 0.25 + time * 0.22));
  vec4 m = texture2D(noiseTex, vec2(vUv.x * 1.6 + 0.3, vUv.y * 0.6 + time * 0.45));
  float streak = smoothstep(0.25, 0.85, n.g * 0.7 + m.r * 0.5);
  float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  vec3 col = mix(vec3(0.35, 0.05, 0.01), vec3(1.0, 0.36, 0.08), streak);
  col = mix(col, vec3(1.0, 0.75, 0.35), smoothstep(0.75, 1.0, streak) * 0.8);
  col *= 1.4;
  float d = length(camPos - vW);
  float f = exp(-pow(d * fogDensity, 2.0));
  float a = edge * (0.75 + 0.25 * streak);
  gl_FragColor = vec4(mix(fogColor, col, f), a);
}`;

export function lavafallMaterial(scene) {
  const m = new ShaderMaterial('lavafall', scene, { vertex: 'lavafall', fragment: 'lavafall' }, {
    attributes: ['position', 'uv'],
    uniforms: ['worldViewProjection', 'world', 'time', 'camPos', 'fogColor', 'fogDensity'],
    samplers: ['noiseTex'], needAlphaBlending: true,
  });
  m.setTexture('noiseTex', noiseTexture(scene));
  m.backFaceCulling = false;
  return m;
}

// ---------------------------------------------------------------- sky dome
Effect.ShadersStore.skyVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main() { vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999; }`;
Effect.ShadersStore.skyFragmentShader = `
precision highp float;
varying vec3 vDir;
uniform vec3 cZenith; uniform vec3 cHorizon; uniform vec3 cLow; uniform vec3 cSun; uniform vec3 sunDir; uniform vec3 cGlow;
uniform float time; uniform float eruption; uniform sampler2D noiseTex;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  // haze gradient: a thin warm band at the horizon, quickly darkening into an ash ceiling
  vec3 col = mix(cHorizon, cZenith, smoothstep(0.0, 0.32, h));
  col = mix(cLow, col, smoothstep(-0.2, 0.01, h));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  // ash cloud masses: billowy (two octaves), heavier towards the zenith, drifting with the wind
  vec2 uv = d.xz / (h + 0.18);
  vec4 n1 = texture2D(noiseTex, uv * 0.11 + vec2(time * 0.003, 0.0));
  vec4 n2 = texture2D(noiseTex, uv * 0.37 - vec2(time * 0.006, time * 0.002) + n1.rg * 0.1);
  float dens = n1.r * 0.7 + n2.g * 0.45 + smoothstep(0.05, 0.6, h) * 0.18;
  float cloud = smoothstep(0.46, 0.78, dens) * smoothstep(-0.01, 0.12, h);
  // cloud colour: dark ash on top, under-lit by the lava/volcano near the horizon,
  // silver-edged where the sun is behind it
  float edge = smoothstep(0.78, 0.5, dens);
  vec3 cloudCol = cZenith * (0.75 + 0.35 * n2.r);
  cloudCol += cGlow * eruption * 0.55 * smoothstep(0.35, 0.0, h) * (0.5 + 0.5 * n1.g);
  cloudCol += cSun * pow(s, 10.0) * (0.25 + 1.4 * edge);
  col = mix(col, cloudCol, cloud * 0.9);
  // sun: a pale disk muted by ash where the clouds cover it, wide warm halo
  float cover = 1.0 - cloud * 0.85;
  col += cSun * (pow(s, 1400.0) * 2.4 * cover + pow(s, 40.0) * 0.38 * cover + pow(s, 5.0) * 0.12);
  // the volcano's glow along the horizon
  col += cGlow * eruption * smoothstep(0.2, 0.0, abs(h - 0.02)) * (0.35 + 0.35 * n1.g);
  gl_FragColor = vec4(col, 1.0);
}`;

export function skyMaterial(scene) {
  const m = new ShaderMaterial('sky', scene, { vertex: 'sky', fragment: 'sky' }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'cZenith', 'cHorizon', 'cLow', 'cSun', 'sunDir', 'cGlow', 'time', 'eruption'],
    samplers: ['noiseTex'],
  });
  m.setTexture('noiseTex', noiseTexture(scene));
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  return m;
}

// ---------------------------------------------------------------- lava light on every rock material
export const LAVA_LIGHT = { y: -6, color: new Color3(1.0, 0.32, 0.08), strength: 1.0, fall: 0.42 };

export class LavaGlowPlugin extends MaterialPluginBase {
  constructor(material) {
    super(material, 'LavaGlow', 200, { LAVAGLOW: false });
    this._enable(true);
  }
  prepareDefines(defines) { defines.LAVAGLOW = true; }
  getClassName() { return 'LavaGlowPlugin'; }
  getUniforms() {
    return {
      ubo: [{ name: 'lavaGlowY', size: 1, type: 'float' }, { name: 'lavaGlowCol', size: 3, type: 'vec3' }, { name: 'lavaGlowFall', size: 1, type: 'float' }],
      fragment: '#ifdef LAVAGLOW\nuniform float lavaGlowY;\nuniform vec3 lavaGlowCol;\nuniform float lavaGlowFall;\n#endif',
    };
  }
  bindForSubMesh(ubo) {
    ubo.updateFloat('lavaGlowY', LAVA_LIGHT.y);
    ubo.updateFloat('lavaGlowFall', LAVA_LIGHT.fall);
    const c = LAVA_LIGHT.color, s = LAVA_LIGHT.strength;
    ubo.updateFloat3('lavaGlowCol', c.r * s, c.g * s, c.b * s);
  }
  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    // PBR: `finalColor` before fog; light falls off with height above the lava and is strongest on
    // faces that look down at it
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `
#ifdef LAVAGLOW
      float lgH = max(vPositionW.y - lavaGlowY, 0.0);
      float lgK = exp(-lgH * lavaGlowFall) * (0.62 - 0.5 * normalW.y);
      finalColor.rgb += lavaGlowCol * lgK * (0.35 + 0.65 * surfaceAlbedo.rgb * 2.5);
#endif
`,
    };
  }
}

// ---------------------------------------------------------------- tiny environment cube for PBR
export function envCube(scene, theme) {
  const S = 8;
  const top = Color3.FromHexString(theme.zenith), hor = Color3.FromHexString(theme.horizon), low = Color3.FromHexString('#FF5A1F');
  const face = (fn) => {
    const d = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const c = fn(x / (S - 1), y / (S - 1)); const k = (y * S + x) * 4;
      d[k] = Math.min(255, c.r * 255); d[k + 1] = Math.min(255, c.g * 255); d[k + 2] = Math.min(255, c.b * 255); d[k + 3] = 255;
    }
    return d;
  };
  const side = (u, v) => (v < 0.5 ? Color3.Lerp(top, hor, v * 2) : Color3.Lerp(hor, low.scale(0.7), (v - 0.5) * 2));
  const faces = [face(side), face(side), face(() => top), face(() => low.scale(0.8)), face(side), face(side)];
  const t = new RawCubeTexture(scene, faces, S, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, false, false, Texture.BILINEAR_SAMPLINGMODE);
  t.name = 'envCube';
  return t;
}

// ---------------------------------------------------------------- chapter looks
// fog/sky/light per chapter; `lavaDeep` is the dark red of the lava, `crust` how much crust floats on it
export const THEMES = [
  { // 1 · Ember Shore — low sun through ash, amber haze
    name: 'Ember Shore',
    zenith: '#2B2423', horizon: '#B8673C', low: '#4A1E10', sun: '#FFC27A', sunDir: [-0.55, 0.13, 0.82], glow: '#FF5A1F', eruption: 0.35,
    fog: '#5E3D31', fogD: 0.0105, hemiSky: '#9C8C86', hemiGround: '#FF6A2A', hemiK: 0.55, sunK: 2.4, sunCol: '#FFC48A', lavaK: 1.0,
    lavaDeep: '#8E1A06', crust: 1.0, exposure: 1.05,
    stone: { top: [0.6, 0.56, 0.52], edge: [0.74, 0.69, 0.63], side: [0.22, 0.2, 0.19], low: [0.1, 0.08, 0.075] },
  },
  { // 2 · Ash Canyons — no sun, smoke, red under-light, lava falls
    name: 'Ash Canyons',
    zenith: '#1E1716', horizon: '#7A3826', low: '#3A140A', sun: '#E07A4A', sunDir: [0.3, 0.55, 0.78], glow: '#FF3A10', eruption: 0.55,
    fog: '#5A2E20', fogD: 0.0135, hemiSky: '#7E6A62', hemiGround: '#FF5418', hemiK: 0.8, sunK: 1.25, sunCol: '#FFA070', lavaK: 1.35,
    lavaDeep: '#7A1204', crust: 0.85, lavaFall: 0.11, exposure: 1.12,
    stone: { top: [0.5, 0.47, 0.45], edge: [0.62, 0.58, 0.54], side: [0.17, 0.155, 0.15], low: [0.07, 0.055, 0.05] },
  },
  { // 3 · Inferno Peak — erupting summit, sulphur light, temple stone
    name: 'Inferno Peak',
    zenith: '#2A1712', horizon: '#B5502A', low: '#6A1E08', sun: '#FFD27A', sunDir: [0.5, 0.22, 0.83], glow: '#FF6A1F', eruption: 1.0,
    fog: '#6A3424', fogD: 0.012, hemiSky: '#A08A70', hemiGround: '#FF6420', hemiK: 0.55, sunK: 2.0, sunCol: '#FFD6A0', lavaK: 1.2,
    lavaDeep: '#9A1E06', crust: 0.7, exposure: 1.05,
    stone: { top: [0.66, 0.58, 0.48], edge: [0.74, 0.66, 0.55], side: [0.36, 0.31, 0.26], low: [0.16, 0.12, 0.1] },
  },
];

export const v3 = (a) => new Vector3(a[0], a[1], a[2]);
