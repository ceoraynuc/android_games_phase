// GLSL (v2 "Night Trials"): the night sky dome (horizon light pollution, low clouds lit from below,
// a few stars) and the city floor far below the tracks (street grid, lit roofs, haze).
import { Effect, ShaderMaterial, Color3, Vector3 } from '@babylonjs/core';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),u.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
float fbm3(vec2 p){ float v=0., a=.5; for(int i=0;i<3;i++){ v+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
`;

Effect.ShadersStore.brSkyVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position,1.); gl_Position.z = gl_Position.w*.9999; }`;

Effect.ShadersStore.brSkyFragmentShader = `
precision highp float;
varying vec3 vDir;
uniform float time;
uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cLow; uniform vec3 cSun; uniform vec3 cSun2; uniform vec3 cCloud; uniform vec3 cFog;
uniform float stars; uniform float band;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  float az = atan(d.x, d.z);
  vec3 col = mix(cLow, cMid, smoothstep(-.02, .2, y));
  col = mix(col, cTop, smoothstep(.16, .62, y));
  // light pollution: warm haze over the whole horizon, colder pockets in some directions
  float hy = max(y, 0.);
  col += cSun * exp(-hy * 10.) * .32;
  col += cSun2 * exp(-hy * 16.) * .14 * (.5 + .5 * sin(az * 3. + 1.3));
  // low cloud deck, lit from below by the city
  vec2 q = d.xz / (y + .12);
  float n = fbm(q * .55 + vec2(time * .006, time * .002));
  float cl = smoothstep(.42, .78, n) * smoothstep(.0, .1, y) * smoothstep(.75, .25, y);
  vec3 cc = cCloud * (1.2 + 1.4 * exp(-hy * 6.)) + cSun * .08;
  col = mix(col, cc, cl * band);
  // a few stars through the gaps
  vec2 sg = floor(d.xz / (y + .6) * 120.);
  float st = step(.993, h21(sg)) * smoothstep(.35, .8, y) * stars * (1. - cl);
  col += vec3(.8, .85, 1.) * st * (.5 + .5 * sin(time * 1.7 + h21(sg + 3.) * 30.));
  col = mix(col, cFog, smoothstep(.0, -.15, y));
  gl_FragColor = vec4(col, 1.);
}`;

Effect.ShadersStore.brCityVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world; uniform mat4 viewProjection;
varying vec3 vW;
void main(){ vec4 w = world * vec4(position,1.); vW = w.xyz; gl_Position = viewProjection * w; }`;

Effect.ShadersStore.brCityFragmentShader = `
precision highp float;
varying vec3 vW;
uniform float time; uniform vec3 camPos; uniform vec3 cWin; uniform vec3 cGround; uniform vec3 cFog; uniform vec3 cLamp; uniform vec3 cAve; uniform float quality;
${NOISE}
void main(){
  vec2 p = vW.xz;
  vec2 cell = p / 26.; vec2 id = floor(cell); vec2 f = fract(cell);
  float sx = smoothstep(.1, .07, f.x), sz = smoothstep(.1, .07, f.y);
  float street = max(sx, sz);
  float r = h21(id);
  vec3 col = cGround * (.7 + r * .9);
  // roofs: lit windows / skylights seen from above
  vec2 wid = floor(p / 2.2);
  vec2 wf = fract(p / 2.2);
  float lit = step(.9 - r * .06, h21(wid + id * 7.31)) * (1. - street) * step(.25, wf.x) * step(.25, wf.y) * step(wf.x, .75) * step(wf.y, .75);
  col += cWin * lit * (.35 + .4 * h21(wid + 2.));
  // sodium street lights with a soft pool, cyan avenues every few blocks
  float lamps = street * (.55 + .45 * step(.5, fract((p.x + p.y) * .18)));
  col += cLamp * lamps * .55;
  float ave = step(mod(id.x, 4.), .5) * sx + step(mod(id.y, 5.), .5) * sz;
  col += cAve * ave * .45;
  // traffic: moving light dots along the streets
  if (quality > .5) {
    float tr = step(.93, fract(p.y * .08 - time * .9 + r)) * sx + step(.93, fract(p.x * .08 + time * .7 + r)) * sz;
    col += mix(vec3(1., .25, .3), vec3(1., .95, .85), step(.5, r)) * tr * .7;
  }
  float dist = length(p - camPos.xz);
  // average out the fine pattern far away (no shimmer), then haze
  col = mix(col, cGround * 1.6 + cLamp * .16, smoothstep(140., 420., dist));
  col = mix(col, cFog, .18 + .7 * smoothstep(60., 700., dist));
  gl_FragColor = vec4(col, 1.);
}`;

export function skyMaterial(scene) {
  const m = new ShaderMaterial('brSkyMat', scene, { vertex: 'brSky', fragment: 'brSky' }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'time', 'cTop', 'cMid', 'cLow', 'cSun', 'cSun2', 'cCloud', 'cFog', 'stars', 'band'],
  });
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  return m;
}

export function cityMaterial(scene) {
  const m = new ShaderMaterial('brCityMat', scene, { vertex: 'brCity', fragment: 'brCity' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'time', 'camPos', 'cWin', 'cGround', 'cFog', 'cLamp', 'cAve', 'quality'],
  });
  m.setVector3('camPos', Vector3.Zero());
  m.setFloat('quality', 1);
  return m;
}

export const C3 = (h) => Color3.FromHexString(h);

export function applyMood(sky, city, M) {
  sky.setColor3('cTop', C3(M.top)); sky.setColor3('cMid', C3(M.mid)); sky.setColor3('cLow', C3(M.low));
  sky.setColor3('cSun', C3(M.sun)); sky.setColor3('cSun2', C3(M.sun2)); sky.setColor3('cCloud', C3(M.cloud)); sky.setColor3('cFog', C3(M.fog));
  sky.setFloat('stars', M.stars ?? 0.1); sky.setFloat('band', M.band ?? 0.5);
  city.setColor3('cWin', C3(M.win)); city.setColor3('cGround', C3(M.ground)); city.setColor3('cFog', C3(M.fog));
  city.setColor3('cLamp', C3('#ffaa33')); city.setColor3('cAve', C3(M.sun2));
}
