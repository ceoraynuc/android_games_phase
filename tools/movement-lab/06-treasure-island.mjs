import { hideUi, standard } from './_common.mjs';
// Treasure Island: Kai on Gullwing Isle. Stick y = world direction the lab sets via camYaw = facing.
export default {
  title: 'Treasure Island',
  setup: new Function(`
    ${hideUi};
    const g = window.__game, L = window.__lab;
    g.save.data.tutorialDone = true; g.start(1);
    g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30;
    g.skipIntro();
    const c = g.controls;
    c.getMove = () => ({ x: L.stick.x, y: L.stick.y });
    c.consumeJump = () => { const j = L.jump; L.jump = false; return j; };
    Object.defineProperty(c, 'jumpHeld', { get: () => L.jumpHeld, set: () => {}, configurable: true });
    c.consumeLook = () => 0;
    g.island.time = 0;
    window.__labYaw = 0;
    g.scene.onBeforeRenderObservable.add(() => {
      const b = g.body, f = window.__labYaw;
      g.camYaw = f; g.island.time = Math.min(g.island.time, 20); g.lookIdle = 0;
      // side-on camera, slowly following the facing so turns stay readable
      window.__camF = window.__camF === undefined ? b.facing : window.__camF + (((b.facing - window.__camF + 9.42478) % 6.28318) - 3.14159) * 0.08;
      const cf = window.__camF, rx = Math.cos(cf), rz = -Math.sin(cf);
      const cam = g.camera, d = 2.9;
      const tx = b.pos.x, ty = Math.max(b.pos.y, -0.4) + 0.6, tz = b.pos.z;
      cam.position.set(tx + rx * d, ty + 0.25, tz + rz * d);
      cam.setTarget(new cam.position.constructor(tx, ty, tz));
    });
    window.__labStep = () => g.scene.render();
    window.__labState = () => { const b = g.body; return { x: +b.pos.x.toFixed(2), y: +b.pos.y.toFixed(2), z: +b.pos.z.toFixed(2), sp: +b.speed.toFixed(2), gr: b.grounded, wade: b.wading, deep: b.inDeep, ph: g.hero.phase && +g.hero.phase.toFixed(2) }; };
  `),
  place: new Function('p', `
    const g = window.__game, b = g.body;
    const spots = { flat: { x: 2, z: -21, f: 0 }, slope: { x: 6, z: -2, f: 0 }, shore: { x: 2, z: -23.5, f: Math.PI } };
    let s = spots[p] || spots.flat;
    if (p === 'wall') {
      // nearest tall box collider: stand 3 m in front of it, facing it
      let best = null, bd = 1e9;
      for (const c of g.island.colliders) { if (c.kind !== 'box' || c.off || c.y1 - c.y0 < 1.2) continue; const d = Math.hypot(c.x - 2, c.z + 21); if (d < bd) { bd = d; best = c; } }
      const cs = Math.cos(best.rot || 0), sn = Math.sin(best.rot || 0);
      // local -z face normal in world
      const nx = -sn * -1, nz = -cs; const off = best.hd + 3.2;
      s = { x: best.x - sn * 0 + (sn) * -off, z: best.z - cs * off, f: Math.atan2(best.x - (best.x - sn * off), best.z - (best.z - cs * off)) };
      window.__labWall = best;
    }
    b.spawnAt({ x: s.x, y: 0, z: s.z }, s.f);
    b.pos.y = b.groundAt(s.x, s.z, 50, g.island.colliders).g;
    window.__labYaw = s.f; g.camYaw = s.f; window.__camF = s.f;
    for (let i = 0; i < 4; i++) g.scene.render();
  `),
  scenarios: [
    ...standard(0.4),
    { name: 'slope', place: 'slope', steps: [[70, { y: 0.4 }], [50, { y: 1 }]] },
    { name: 'shore-water', place: 'shore', steps: [[150, { y: 0.45 }], [20, {}]] },
    // Dec 15: run straight out to sea; the shoreline stops Kai at waist depth (never on deep water)
    { name: 'shore-run', place: 'shore', steps: [[240, { y: 1 }], [20, {}]] },
  ],
};
