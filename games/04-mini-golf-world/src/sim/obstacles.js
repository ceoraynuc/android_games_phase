// Moving and static obstacles. Each one exposes its collision shapes at hole time t; the 3D view
// reads the same pose functions, so what you see is exactly what the ball hits.

const TAU = Math.PI * 2;
const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export function makeObstacles(course) {
  const list = [];
  for (const o of course.def.objects || []) {
    if (!o.at) continue;
    const [c, r] = o.at;
    const [cx, cz] = course.center({ c, r });
    const off = o.off || [0, 0];
    const b = { ...o, x: cx + off[0], z: cz + off[1], y: course.at(c, r) ? course.at(c, r).h : 0 };
    list.push(b);
  }
  return list;
}

export const millAngle = (o, t) => (o.phase || 0) + t * (o.speed || 1.1);
export const millBlocked = (o, t) => {
  const n = o.blades || 4, a = millAngle(o, t);
  for (let k = 0; k < n; k++) if (Math.abs(wrap(a + (k * TAU) / n)) < 0.32) return true;
  return false;
};
export const logOffset = (o, t) => Math.sin((t / (o.period || 4)) * TAU + (o.phase || 0)) * (o.amp || 1.2);
export const logVel = (o, t) => Math.cos((t / (o.period || 4)) * TAU + (o.phase || 0)) * (o.amp || 1.2) * (TAU / (o.period || 4));
export const armAngle = (o, t) => (o.phase || 0) + t * (o.speed || 0.9);
// gate lift 0 (sunk, open) .. 1 (raised, blocking): holds open, rises, holds shut, sinks
export const gateLift = (o, t) => {
  const p = ((t / (o.period || 5) + (o.phase || 0)) % 1 + 1) % 1;
  if (p < 0.4) return 0;
  if (p < 0.5) return (p - 0.4) / 0.1;
  if (p < 0.9) return 1;
  return 1 - (p - 0.9) / 0.1;
};

// shapes for the physics at time t
//   circles: {x,z,r,e,vx,vz,bumper}   segs: {ax,az,bx,bz,r,e,cx,cz,w,vx,vz}   boxes: {x0,z0,x1,z1,e}
export function shapesAt(obs, t, out) {
  out.circles.length = 0; out.segs.length = 0; out.boxes.length = 0; out.boosts.length = 0;
  for (const o of obs) {
    switch (o.type) {
      case 'bumper': out.circles.push({ x: o.x, z: o.z, r: o.rad || 0.3, e: 1.05, vx: 0, vz: 0, bumper: o }); break;
      case 'post': out.circles.push({ x: o.x, z: o.z, r: o.rad || 0.25, e: 0.55, vx: 0, vz: 0 }); break;
      case 'mill': {
        // lane runs along z through the opening cell; the mill house fills `half` cells on each side
        const h = o.half || 1, d = 0.42;
        out.boxes.push({ x0: o.x - 0.5 - h, z0: o.z - d, x1: o.x - 0.42, z1: o.z + d, e: 0.5 });
        out.boxes.push({ x0: o.x + 0.42, z0: o.z - d, x1: o.x + 0.5 + h, z1: o.z + d, e: 0.5 });
        if (millBlocked(o, t)) out.boxes.push({ x0: o.x - 0.45, z0: o.z - d - 0.12, x1: o.x + 0.45, z1: o.z - d + 0.02, e: 0.45 });
        break;
      }
      case 'log': {
        const off = logOffset(o, t), v = logVel(o, t), L = (o.len || 1.4) / 2;
        if (o.axis === 'z') out.segs.push({ ax: o.x, az: o.z + off - L, bx: o.x, bz: o.z + off + L, r: 0.17, e: 0.5, vx: 0, vz: v });
        else out.segs.push({ ax: o.x + off, az: o.z - L, bx: o.x + off, bz: o.z + L, r: 0.17, e: 0.5, vx: v, vz: 0 });
        break;
      }
      case 'arm': {
        const n = o.n || 2, R = o.R || 1.5, a = armAngle(o, t), w = o.speed || 0.9;
        out.circles.push({ x: o.x, z: o.z, r: 0.2, e: 0.5, vx: 0, vz: 0 });
        for (let k = 0; k < n; k++) {
          const ang = a + (k * TAU) / n;
          out.segs.push({ ax: o.x, az: o.z, bx: o.x + Math.cos(ang) * R, bz: o.z + Math.sin(ang) * R, r: 0.09, e: 0.6, cx: o.x, cz: o.z, w });
        }
        break;
      }
      case 'gate': {
        if (gateLift(o, t) > 0.15) {
          const w = o.w || 3;
          out.boxes.push({ x0: o.x - 0.5, z0: o.z - 0.16, x1: o.x - 0.5 + w, z1: o.z + 0.16, e: 0.4 });
        }
        break;
      }
      case 'boost': out.boosts.push({ x: o.x, z: o.z, r: o.rad || 0.45, dx: o.dir[0], dz: o.dir[1], o }); break;
      default: break;
    }
  }
  return out;
}

export const hasMovers = (obs) => obs.some((o) => ['mill', 'log', 'arm', 'gate'].includes(o.type));
