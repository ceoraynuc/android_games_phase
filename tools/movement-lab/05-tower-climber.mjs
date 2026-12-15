import { hideUi } from './_common.mjs';
// Tower Climber: Wren the squire on floor 1. The game's stick is camera-relative in tower space.
export default {
  title: 'Tower Climber',
  setup: new Function(`
    ${hideUi};
    const g = window.__game, L = window.__lab;
    g.save.data.tutorialDone = true;
    g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30;
    g.start(1); g.skipIntro();
    for (let i = 0; i < 10; i++) g.scene.render();
    const c = g.controls;
    c.getMove = () => ({ x: L.stick.x, y: L.stick.y });
    c.consumeJump = () => { const j = L.jump; L.jump = false; return j; };
    Object.defineProperty(c, 'jumpHeld', { get: () => L.jumpHeld, set: () => {}, configurable: true });
    Object.defineProperty(c, 'sprint', { get: () => L.sprint, set: () => {}, configurable: true });
    c.consumeLook = () => ({ dx: 0, dy: 0 });
    g.scene.onBeforeRenderObservable.add(() => {
      const r = g.squire.root, f = r.rotation.y;
      if (g.run) g.run.time = Math.min(g.run.time, 5);
      // side-on to the direction of travel (from the root's world motion), smoothed
      const pp = window.__labPrev || r.position.clone(); const dx = r.position.x - pp.x, dz = r.position.z - pp.z; window.__labPrev = r.position.clone();
      const dl = Math.hypot(dx, dz);
      if (!window.__labDir) window.__labDir = { x: Math.sin(f), z: Math.cos(f) };
      if (dl > 0.004 && dl < 1) { const D = window.__labDir; D.x += (dx / dl - D.x) * 0.12; D.z += (dz / dl - D.z) * 0.12; const n = Math.hypot(D.x, D.z) || 1; D.x /= n; D.z /= n; }
      if (!window.__labCam) { const C = g.camera.constructor; window.__labCam = new C('labCam', g.camera.position.clone(), g.scene); window.__labCam.minZ = 0.05; window.__labCam.fov = 0.8; }
      const cam = window.__labCam; g.scene.activeCamera = cam;
      const D = window.__labDir, d = 2.8, p = r.position;
      cam.position.set(p.x + D.z * d, p.y + 0.6, p.z - D.x * d);
      cam.setTarget(new cam.position.constructor(p.x, p.y + 0.55, p.z));
    });
    window.__labStep = () => g.scene.render();
    window.__labState = () => { const b = g.body; return { x: +b.pos.x.toFixed(2), y: +b.pos.y.toFixed(2), z: +b.pos.z.toFixed(2), sp: +Math.hypot(b.vel.x, b.vel.z).toFixed(2), gr: b.grounded, st: g.state }; };
  `),
  place: new Function('p', `
    const g = window.__game; g.body.spawnAt(g.level.spawn); window.__labDir = null; window.__labPrev = null;
    for (let i = 0; i < 4; i++) g.scene.render();
  `),
  scenarios: [
    { name: 'idle-walk-stop', steps: [[10, {}], [60, { x: 0.4 }], [25, {}]] },
    { name: 'run-turn-stop', steps: [[30, { x: 1 }], [30, { from: Math.PI / 2, turn: -Math.PI / 2, mag: 1 }], [25, {}]] },
    { name: 'sprint', steps: [[22, { x: 1, sprint: true }], [20, {}]] },
    { name: 'jump-land', steps: [[12, { x: 1 }], [36, { x: 1, jump: true }], [20, {}]] },
    { name: 'wall-bump', steps: [[40, { y: 1 }], [15, {}]] },
  ],
};
