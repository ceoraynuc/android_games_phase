// Test-only autopilot: produces joystick-style input that plays through a course. Used by the
// headless browser test (through the real on-screen controls) and the Node level simulation.
// Never used in normal play.

export function autoInput(course, body, run, camYaw) {
  const n = course.level.platforms.length;
  const curIdx = run.curIdx ?? 0;
  const ti = Math.min(n - 1, Math.max(curIdx, run.lastGroundIdx) + 1);
  const tgt = course.solids[ti];
  const cur = course.solids[Math.min(n - 1, curIdx)];
  const p = body.pos;
  const tgtTop = tgt.y + tgt.hy, curTop = cur.y + cur.hy;
  let tx = tgt.x, tz = tgt.z - tgt.hz * 0.35;
  let dx = tx - p.x, dz = tz - p.z;
  const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
  const gap = Math.max(0, (tgt.z - tgt.hz) - (cur.z + cur.hz));
  let jump = false, wait = false;
  const canJump = body.grounded || (body.coyote > 0 && body.vel.y <= 0); // coyote time, like a player
  if (canJump) {
    const look = 0.45 + Math.hypot(body.vel.x, body.vel.z) * 0.05;
    const ax = p.x + dx * look, az = p.z + dz * look;
    const onCur = Math.abs(ax - cur.x) < cur.hx && Math.abs(az - cur.z) < cur.hz;
    // too high to reach yet (riding a lift): wait near the front edge
    if (tgtTop - curTop > 1.7 && !cur.bounce) {
      if (p.z > cur.z + cur.hz - 1.0) wait = true;
    } else if (!onCur) {
      // drifting target not lined up yet: wait at the edge
      const zs = (q) => q.p.move && q.p.move.axis === 'z';
      if (zs(tgt) || zs(cur)) {
        // sliding stone: wait at the edge until the gap closes
        const liveGap = (tgt.z - tgt.hz) - (cur.z + cur.hz);
        const closing = (tgt.dz - cur.dz) <= 0;
        if (liveGap > 2.5 || (liveGap > 1.9 && !closing)) wait = true; else jump = true;
      } else if (tgt.p.type === 'moving' && tgt.p.move.axis === 'x') {
        const vx = tgt.dx * 60;
        const lead = tgt.x + vx * 0.45;
        if (Math.abs(lead - p.x) > tgt.hx + 0.2) wait = true; else jump = true;
      } else jump = true;
    }
    // spinner bars: hop when a bar will reach us in ~0.2 s (it then passes under the jump)
    for (const sp of course.spinners) {
      if (sp.solid !== cur && sp.solid !== tgt) continue;
      const sd = sp.solid;
      const rx = p.x + body.vel.x * 0.12 - sd.x, rz = p.z + body.vel.z * 0.12 - sd.z;
      if (Math.hypot(rx, rz) > sp.len + 0.6) continue;
      if (sp.solid === tgt && !body.grounded) continue;
      const phi = Math.atan2(rx * Math.sin(sp.angle) + rz * Math.cos(sp.angle), rx * Math.cos(sp.angle) - rz * Math.sin(sp.angle));
      const m = ((phi % Math.PI) + Math.PI) % Math.PI;
      const tHit = sp.speed > 0 ? (Math.PI - m) / sp.speed : m / -sp.speed;
      if (sp.solid === cur && tHit < 0.24) { jump = true; wait = false; }
      // about to jump onto a spinner island while a bar sweeps the landing spot: hold on a moment
      if (sp.solid === tgt && jump && tHit > 0.3 && tHit < 0.75) { jump = false; wait = true; }
    }
  }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const k = wait ? 0 : 1;
  return { x: (dx * rx + dz * rz) * k, y: (dx * fx + dz * fz) * k, jump: jump && !wait, sprint: gap > 3.6 || !!tgt.p.gapSprint };
}
