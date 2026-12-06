// GLSL: the synthwave sky dome (gradient, striped sun, stars, aurora/nebula bands) and the
// sea of clouds far below the tracks.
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
uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cLow; uniform vec3 cSun; uniform vec3 cSun2; uniform vec3 cBand; uniform vec3 cBand2; uniform vec3 cFog;
uniform vec3 sunDir; uniform float stars; uniform float band;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(cLow, cMid, smoothstep(-.02, .22, y));
  col = mix(col, cTop, smoothstep(.18, .75, y));
  col = mix(col, cFog, smoothstep(.02, -.2, y));
  // big synthwave sun with horizontal cuts in its lower half
  vec3 sd = normalize(sunDir);
  float sa = acos(clamp(dot(d, sd), -1., 1.));
  float R = .2;
  float sv = (y - sd.y) / R;                    // -1 bottom .. 1 top of the disc
  float disc = 1. - smoothstep(R - .004, R + .004, sa);
  float cuts = step(.0, sv) + (1. - step(.0, sv)) * step(.5, fract(sv * 7. * (1. - sv*.5) + time*.15));
  vec3 sunCol = mix(cSun2, cSun, smoothstep(-.9, .8, sv));
  col = mix(col, sunCol * 1.15, disc * cuts);
  col += cSun2 * exp(-sa * 6.) * .5 + cSun * exp(-sa * 22.) * .25;
  // aurora / nebula ribbons
  vec2 q = d.xz / (y + .35);
  float n = fbm(q * 1.2 + vec2(time * .02, 0.));
  float rib = smoothstep(.15, .0, abs(sin(q.x * .9 + n * 3. + time * .05) * .5 - (y - .35))) * smoothstep(.1, .35, y) * smoothstep(.95, .5, y);
  col += mix(cBand, cBand2, n) * rib * band * (.6 + .4 * n);
  // stars
  vec2 sg = floor(d.xz / (y + .6) * 110.);
  float st = step(.986, h21(sg)) * smoothstep(.25, .7, y) * stars;
  col += vec3(1.) * st * (.45 + .55 * sin(time * 2.5 + h21(sg + 3.) * 30.));
  gl_FragColor = vec4(col, 1.);
}`;

Effect.ShadersStore.brCloudVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world; uniform mat4 viewProjection;
varying vec3 vW;
void main(){ vec4 w = world * vec4(position,1.); vW = w.xyz; gl_Position = viewProjection * w; }`;

Effect.ShadersStore.brCloudFragmentShader = `
precision highp float;
varying vec3 vW;
uniform float time; uniform vec3 camPos; uniform vec3 cCloud; uniform vec3 cShade; uniform vec3 cFog; uniform vec3 cGlow; uniform float quality;
${NOISE}
void main(){
  vec2 p = vW.xz * .012 + vec2(time * .01, time * .004);
  float n = quality > .5 ? fbm(p * 2.) : fbm3(p * 2.);
  float n2 = fbm3(p * 5. - vec2(time * .02, 0.));
  float puff = smoothstep(.35, .75, n * .75 + n2 * .35);
  vec3 col = mix(cShade, cCloud, puff);
  col += cGlow * pow(1. - puff, 3.) * .25;
  float dist = length(vW.xz - camPos.xz);
  col = mix(col, cFog, smoothstep(60., 420., dist));
  float a = smoothstep(900., 500., dist);
  gl_FragColor = vec4(col, a);
}`;

export function skyMaterial(scene) {
  const m = new ShaderMaterial('brSkyMat', scene, { vertex: 'brSky', fragment: 'brSky' }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'time', 'cTop', 'cMid', 'cLow', 'cSun', 'cSun2', 'cBand', 'cBand2', 'cFog', 'sunDir', 'stars', 'band'],
  });
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  return m;
}

export function cloudMaterial(scene) {
  const m = new ShaderMaterial('brCloudMat', scene, { vertex: 'brCloud', fragment: 'brCloud' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'time', 'camPos', 'cCloud', 'cShade', 'cFog', 'cGlow', 'quality'],
    needAlphaBlending: true,
  });
  m.setVector3('camPos', Vector3.Zero());
  m.setFloat('quality', 1);
  return m;
}

export const C3 = (h) => Color3.FromHexString(h);

export function applyMood(sky, cloud, M) {
  sky.setColor3('cTop', C3(M.top)); sky.setColor3('cMid', C3(M.mid)); sky.setColor3('cLow', C3(M.low));
  sky.setColor3('cSun', C3(M.sun)); sky.setColor3('cSun2', C3(M.sun2));
  sky.setColor3('cBand', C3(M.edge)); sky.setColor3('cBand2', C3(M.edge2)); sky.setColor3('cFog', C3(M.fog));
  sky.setFloat('stars', M.stars ?? 0.7); sky.setFloat('band', M.band ?? 0.35);
  sky.setVector3('sunDir', new Vector3(...(M.sunDir || [0, 0.09, 1])));
  cloud.setColor3('cCloud', C3(M.cloud)); cloud.setColor3('cShade', C3(M.ground)); cloud.setColor3('cFog', C3(M.fog)); cloud.setColor3('cGlow', C3(M.sun2));
}
