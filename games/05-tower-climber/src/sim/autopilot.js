// Test-only autopilot: produces joystick-style input that climbs a floor. Used by the headless
// browser test (through the real on-screen controls) and the Node simulation. Never used in play.
// (Adapted from Game 1's autopilot tech for tower space: progress is +z, the wall is at x = 0.)

export function autoInput(course, body, run, camYaw) {
  const n = course.level.platforms.length;
  const curIdx = run.curIdx ?? 0;
  const ti = Math.min(n - 1, Math.max(curIdx, run.lastGroundIdx) + 1);
  const tgt = course.solids[ti];
  const cur = course.solids[Math.min(n - 1, curIdx)];
  const p = body.pos;
  const tgtTop = tgt.y + tgt.hy, curTop = cur.y + cur.hy;
  let tx = tgt.x, tz = tgt.z - tgt.hz * 0.3;
  let jump = false, wait = false, sprint = !!tgt.p.gapSprint;

  // ladder to the next platform: walk to its foot and push towards the wall
  if (tgt.p.viaLadder !== undefined && !body.climbing) {
    const ld = course.ladders[tgt.p.viaLadder];
    if (Math.abs(p.z - ld.z) > 0.35 || p.x > 1.0) { tx = 0.5; tz = ld.z; }
    else return toStick(-1, 0, camYaw, false, false);
  }
  if (body.climbing) return toStick(-1, 0, camYaw, false, false);

  let dx = tx - p.x, dz = tz - p.z;
  // rotating beams (also on the way to a ladder): hop when a beam will reach us in ~0.2 s
  let beamHop = false, beamWait = false;
  if (body.grounded || (body.coyote > 0 && body.vel.y <= 0)) {
    for (const sp of course.spinners) {
      if (sp.solid !== cur && sp.solid !== tgt) continue;
      const sd = sp.solid;
      const rx = p.x + body.vel.x * 0.12 - sd.x, rz = p.z + body.vel.z * 0.12 - sd.z;
      if (Math.hypot(rx, rz) > sp.len + 0.6) continue;
      if (sp.solid === tgt && !body.grounded) continue;
      const phi = Math.atan2(rx * Math.sin(sp.angle) + rz * Math.cos(sp.angle), rx * Math.cos(sp.angle) - rz * Math.sin(sp.angle));
      const m = ((phi % Math.PI) + Math.PI) % Math.PI;
      const tHit = sp.speed > 0 ? (Math.PI - m) / sp.speed : m / -sp.speed;
      if (sp.solid === cur && tHit < 0.24) beamHop = true;
      if (sp.solid === tgt && tHit > 0.3 && tHit < 0.75) beamWait = true;
    }
  }
  const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
  const canJump = body.grounded || (body.coyote > 0 && body.vel.y <= 0);
  if (canJump && tgt.p.viaLadder === undefined) {
    const look = 0.45 + Math.hypot(body.vel.x, body.vel.z) * 0.05;
    const ax = p.x + dx * look, az = p.z + dz * look;
    const onCur = Math.abs(ax - cur.x) < cur.hx && Math.abs(az - cur.z) < cur.hz;
    const lift = (q) => q.p.move && q.p.move.axis === 'y';
    if (tgtTop - curTop > 1.55) {
      if (p.z > cur.z + cur.hz - 1.0) wait = true; // riding a lift: wait at the front edge
    } else if (lift(tgt) && (tgtTop - curTop < -1.6 || tgt.dy > 0.004 && tgtTop - curTop > 0.6)) {
      if (p.z > cur.z + cur.hz - 1.0) wait = true; // the lift is too low / rising past: wait for it
    } else if (!onCur) {
      const zs = (q) => q.p.move && q.p.move.axis === 'z';
      if (zs(tgt) || zs(cur)) {
        const liveGap = (tgt.z - tgt.hz) - (cur.z + cur.hz);
        const closing = (tgt.dz - cur.dz) <= 0;
        if (liveGap > 2.4 || (liveGap > 1.8 && !closing)) wait = true; else jump = true;
      } else jump = true;
    }
    // wind: never jump into a gust
    for (const w of course.winds) {
      if (p.z + 4 > w.z0 && p.z < w.z1 && p.y > w.y0 && p.y < w.y1 && (w.active || w.warn || w.blowing) && !onCur) { if (jump) { jump = false; wait = true; } }
    }
    if (beamWait && jump) { jump = false; wait = true; }
  }
  if (beamHop) { jump = true; wait = false; }
  if (wait) return toStick(0, 0, camYaw, false, false);
  return toStick(dx, dz, camYaw, jump, sprint || Math.max(0, (tgt.z - tgt.hz) - (cur.z + cur.hz)) > 3.2);
}

function toStick(dx, dz, camYaw, jump, sprint) {
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  return { x: dx * rx + dz * rz, y: dx * fx + dz * fz, jump, sprint };
}
