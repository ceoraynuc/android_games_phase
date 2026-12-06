// Tiny vector helpers shared by the pure (Babylon-free) modules: levels, physics, autopilot.
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = (a) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const norm = (a) => { const l = len(a) || 1; return V(a.x / l, a.y / l, a.z / l); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const fwdOf = (h) => V(Math.sin(h), 0, Math.cos(h));
export const rightOf = (h) => V(Math.cos(h), 0, -Math.sin(h));

// Axes of a box turned by yaw (about Y) then pitch (nose up, about its own right axis).
// Same convention as Babylon's rotation (x = pitch, y = yaw) in a left-handed world.
export function axes(yaw, pitch = 0) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = V(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const r = V(Math.cos(yaw), 0, -Math.sin(yaw));
  const u = cross(f, r);
  return { r, u, f };
}

// deterministic hash in [0,1)
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
