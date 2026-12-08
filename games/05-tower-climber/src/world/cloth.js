// Cloth shader for banners, pennants and the gate curtains: a plane that hangs from its top edge
// (or its pole side) and waves in the wind, lit by the sun with fog. One material per texture.
import { ShaderMaterial, Effect, Vector3, Color3 } from '@babylonjs/core';

Effect.ShadersStore.clothVertexShader = `
precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
uniform mat4 world; uniform mat4 viewProjection;
uniform float time; uniform float amp; uniform float gust; uniform float hangX; uniform float phase;
varying vec2 vUV; varying vec3 vN; varying vec3 vW;
void main(){
  // hang = how far this vertex is from the fixed edge (top edge when hangX = 0, left edge when 1)
  float hang = mix(1.0 - uv.y, uv.x, hangX);
  float w = sin(time * (2.2 + gust * 3.0) + uv.y * 5.0 + uv.x * 4.0 + phase) * 0.5
          + sin(time * (3.7 + gust * 4.0) + uv.x * 9.0 - uv.y * 3.0 + phase * 1.7) * 0.25;
  vec3 p = position;
  p.z += w * amp * hang * (1.0 + gust * 1.6);
  p.x += gust * hang * amp * 0.8 * hangX;
  vec4 wp = world * vec4(p, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(world) * vec3(-w * 0.6 * hang, 0.0, 1.0));
  vUV = uv;
  gl_Position = viewProjection * wp;
}`;
Effect.ShadersStore.clothFragmentShader = `
precision highp float;
varying vec2 vUV; varying vec3 vN; varying vec3 vW;
uniform sampler2D tex; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 ambient;
uniform vec3 eye; uniform vec3 fogColor; uniform float fogDensity; uniform float cutTail;
void main(){
  vec2 uv = vUV;
  // swallowtail notch at the free end
  if (cutTail > 0.5 && uv.y < 0.16 && abs(uv.x - 0.5) < (0.16 - uv.y) * 2.2) discard;
  if (cutTail > 1.5 && uv.x > 0.84 && abs(uv.y - 0.5) < (uv.x - 0.84) * 2.0) discard;
  vec4 c = texture2D(tex, uv);
  if (c.a < 0.3) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float d = max(dot(n, -sunDir), 0.0) * 0.75 + 0.25 * abs(dot(n, -sunDir));
  vec3 col = c.rgb * (ambient + sunCol * d);
  // fake thread sheen
  col += pow(max(dot(reflect(sunDir, n), normalize(eye - vW)), 0.0), 12.0) * 0.06;
  float dist = length(eye - vW);
  float f = exp(-pow(fogDensity * dist, 2.0));
  gl_FragColor = vec4(mix(fogColor, col, clamp(f, 0.0, 1.0)), 1.0);
}`;

export function clothMaterial(scene, name, tex, env, opts = {}) {
  const m = new ShaderMaterial(name, scene, { vertex: 'cloth', fragment: 'cloth' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'time', 'amp', 'gust', 'hangX', 'phase', 'sunDir', 'sunCol', 'ambient', 'eye', 'fogColor', 'fogDensity', 'cutTail'],
    samplers: ['tex'],
  });
  m.backFaceCulling = false;
  m.setTexture('tex', tex);
  m.setFloat('amp', opts.amp ?? 0.25);
  m.setFloat('gust', 0);
  m.setFloat('hangX', opts.hangX ?? 0);
  m.setFloat('phase', opts.phase ?? 0);
  m.setFloat('cutTail', opts.cutTail ?? 1);
  m._gust = 0;
  const sun = env.sunDir, sc = env.sunColor, amb = env.ambientColor;
  m.onBindObservable.add(() => {
    const e = m.getEffect();
    e.setFloat('time', env.time);
    e.setFloat('gust', m._gust);
    e.setVector3('sunDir', sun);
    e.setColor3('sunCol', sc);
    e.setColor3('ambient', amb);
    e.setVector3('eye', scene.activeCamera ? scene.activeCamera.globalPosition : Vector3.Zero());
    e.setColor3('fogColor', scene.fogColor || new Color3(0.75, 0.86, 0.95));
    e.setFloat('fogDensity', scene.fogDensity || 0);
  });
  return m;
}

// a subdivided plane in local XY (normal +z), uv.x 0..1 left->right, uv.y 0..1 bottom->top.
// anchor 'top': the top edge sits at y = 0 and the cloth hangs down; 'left': the left edge at x = 0.
import { Mesh as _Mesh, VertexData as _VD } from '@babylonjs/core';
export function clothPlane(name, scene, w, h, nx = 8, ny = 12, anchor = 'top') {
  const pos = [], uv = [], idx = [], nrm = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      const x = anchor === 'left' ? u * w : (u - 0.5) * w;
      const y = anchor === 'top' ? (v - 1) * h : (v - 0.5) * h;
      pos.push(x, y, 0); uv.push(u, v); nrm.push(0, 0, 1);
    }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const vd = new _VD(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.normals = nrm;
  const m = new _Mesh(name, scene); vd.applyToMesh(m);
  return m;
}
