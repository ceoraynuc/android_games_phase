// GLSL for the animated lava surface and the gradient sky dome.
import { Effect, ShaderMaterial, Vector3, Color3 } from '@babylonjs/core';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),u.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
float fbm3(vec2 p){ float v=0., a=.5; for(int i=0;i<3;i++){ v+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
`;

Effect.ShadersStore.lavaVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world; uniform mat4 viewProjection; uniform float time;
varying vec3 vW;
${NOISE}
void main(){
  vec4 w = world * vec4(position,1.);
  float wave = sin(w.x*.35+time*1.3)*.08 + sin(w.z*.28-time*1.1)*.08 + (vnoise(w.xz*.15+time*.2)-.5)*.25;
  w.y += wave;
  vW = w.xyz;
  gl_Position = viewProjection * w;
}`;

Effect.ShadersStore.lavaFragmentShader = `
precision highp float;
varying vec3 vW;
uniform float time; uniform float heat; uniform float quality;
uniform vec3 camPos; uniform vec3 fogColor; uniform float fogDensity;
uniform vec3 cHot; uniform vec3 cVeryHot; uniform vec3 cCrust;
${NOISE}
vec2 vor(vec2 p){ vec2 n=floor(p), f=fract(p); float d1=8., d2=8.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j));
    vec2 o=vec2(h21(n+g), h21(n+g+19.1)); o=.5+.4*sin(time*.35+6.2831*o);
    vec2 r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; } }
  return vec2(sqrt(d1), sqrt(d2)); }
void main(){
  vec2 p = vW.xz*.075;
  vec2 q = vec2(fbm3(p*.8+vec2(0.,time*.035)), fbm3(p*.8+vec2(5.2,1.3)-time*.03));
  vec2 fp = p + 1.3*q + vec2(time*.012, time*.035);
  vec2 v = vor(fp*1.5);
  float edge = v.y - v.x;
  float n = quality > .5 ? fbm(fp*2.6+3.) : fbm3(fp*2.6+3.);
  float cover = smoothstep(.36, .6, fbm3(fp*.55 - vec2(time*.015, 0.)));
  float plate = smoothstep(.05, .2, edge) * cover;
  vec3 molten = mix(cHot, cVeryHot, smoothstep(.6, .3, n));
  vec3 crustCol = cCrust * (.55 + .9*n);
  vec3 col = mix(molten, crustCol, plate*.94);
  float seam = (1. - smoothstep(0., .08, edge)) * cover;
  float hdr = quality > .5 ? 2.2 : 1.;
  col += cVeryHot * seam * hdr;
  col += cHot * .6 * (1. - smoothstep(.05, .16, edge)) * cover;
  col += cVeryHot * (1. - cover) * smoothstep(.5, .2, n) * (hdr - 1.) * .6;
  float pulse = .9 + .1*sin(time*2.2 + n*7. + vW.x*.1);
  col *= pulse * (1. + heat*.35);
  float dist = length(vW - camPos);
  float fog = 1. - exp(-pow(fogDensity*dist, 2.));
  col = mix(col, fogColor, clamp(fog*.9, 0., 1.));
  gl_FragColor = vec4(col, 1.);
}`;

Effect.ShadersStore.skyVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main(){ vDir = position; gl_Position = worldViewProjection * vec4(position,1.); gl_Position.z = gl_Position.w*.9999; }`;

Effect.ShadersStore.skyFragmentShader = `
precision highp float;
varying vec3 vDir;
uniform float time;
uniform vec3 cZenith; uniform vec3 cMid; uniform vec3 cHorizon; uniform vec3 cBelow; uniform vec3 cCloud; uniform vec3 sunDir;
uniform float stars;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(cHorizon, cMid, smoothstep(.0, .28, y));
  col = mix(col, cZenith, smoothstep(.22, .85, y));
  col = mix(col, cBelow, smoothstep(.0, -.25, y));
  float s = max(dot(d, normalize(sunDir)), 0.);
  col += cHorizon*pow(s, 6.)*.55 + vec3(1.,.85,.6)*pow(s, 60.)*.8;
  // clouds: soft fbm band, lit from below by the lava glow
  vec2 cp = d.xz/(y+.18)*1.4 + vec2(time*.006, time*.002);
  float c = fbm(cp*1.3);
  float band = smoothstep(.02, .14, y) * (1. - smoothstep(.35, .7, y));
  float cl = smoothstep(.5, .78, c) * band;
  vec3 cloudCol = mix(cCloud, cHorizon*1.15, smoothstep(.75, .5, c)*.6);
  col = mix(col, cloudCol, cl*.85);
  // stars near the zenith
  vec2 sg = floor(d.xz/(y+.6)*90.);
  float st = step(.985, h21(sg)) * smoothstep(.35, .8, y) * stars;
  col += vec3(1.,.95,.9)*st*(.5+.5*sin(time*2.+h21(sg+3.)*30.));
  gl_FragColor = vec4(col, 1.);
}`;

export function lavaMaterial(scene) {
  const m = new ShaderMaterial('lavaMat', scene, { vertex: 'lava', fragment: 'lava' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'time', 'heat', 'quality', 'camPos', 'fogColor', 'fogDensity', 'cHot', 'cVeryHot', 'cCrust'],
  });
  m.setColor3('cHot', new Color3(1.0, 0.33, 0.05));
  m.setColor3('cVeryHot', new Color3(1.25, 0.86, 0.32));
  m.setColor3('cCrust', new Color3(0.2, 0.05, 0.09));
  m.setFloat('heat', 0); m.setFloat('quality', 1);
  m.setVector3('camPos', Vector3.Zero());
  return m;
}

export function skyMaterial(scene) {
  const m = new ShaderMaterial('skyMat', scene, { vertex: 'sky', fragment: 'sky' }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'time', 'cZenith', 'cMid', 'cHorizon', 'cBelow', 'cCloud', 'sunDir', 'stars'],
  });
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  return m;
}

// Per-level sky moods (biome index from levels.js)
export const BIOMES = [
  { name: 'Sunset', zenith: '#2a1b5c', mid: '#8a3d86', horizon: '#ff9a5a', below: '#7a2a2a', cloud: '#ffc0a8', fog: '#c8607a', fogD: 0.0075, stars: 0.2, sun: [-0.5, 0.25, 0.8], hemi: '#a9b4ff' },
  { name: 'Dusk', zenith: '#1d1748', mid: '#6b2f7d', horizon: '#ff7a5c', below: '#6a2030', cloud: '#f7a3b5', fog: '#a2507a', fogD: 0.0078, stars: 0.5, sun: [0.6, 0.2, 0.75], hemi: '#9aa6ff' },
  { name: 'Ember', zenith: '#2b1030', mid: '#7d2448', horizon: '#ff6a3a', below: '#701c1c', cloud: '#ff9e86', fog: '#b0464f', fogD: 0.0082, stars: 0.3, sun: [-0.3, 0.18, 0.9], hemi: '#b49cff' },
  { name: 'Twilight', zenith: '#10123a', mid: '#3d2a78', horizon: '#ff7f50', below: '#4c1a32', cloud: '#c6a2ff', fog: '#6e3f86', fogD: 0.008, stars: 1.0, sun: [0.4, 0.15, 0.9], hemi: '#8aa0ff' },
  { name: 'Inferno', zenith: '#1a0a1e', mid: '#5c1530', horizon: '#ff5a2a', below: '#5a1010', cloud: '#ff8a6a', fog: '#8f2a35', fogD: 0.0088, stars: 0.6, sun: [0, 0.12, 1], hemi: '#c09aff' },
  { name: 'Ashfall', zenith: '#120814', mid: '#43122a', horizon: '#ff4630', below: '#3c0c12', cloud: '#c0646e', fog: '#6a2232', fogD: 0.0092, stars: 0.8, sun: [0.3, 0.1, 1], hemi: '#c8a0ff' },
];
