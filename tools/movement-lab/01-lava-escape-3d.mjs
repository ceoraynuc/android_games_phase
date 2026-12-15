import { hideUi } from './_common.mjs';
// Lava Escape 3D: the skeletal runner on level 1 (lava held back). Stick is camera-relative (yaw 0 = +z).
const sideCam = `
  const pos = window.__labPos();
  const pp = window.__labPrev || { ...pos }; const dx = pos.x - pp.x, dz = pos.z - pp.z; window.__labPrev = { ...pos };
  const dl = Math.hypot(dx, dz);
  if (!window.__labDir) window.__labDir = { x: 0, z: 1 };
  if (dl > 0.004 && dl < 1) { const D = window.__labDir; D.x += (dx / dl - D.x) * 0.12; D.z += (dz / dl - D.z) * 0.12; const n = Math.hypot(D.x, D.z) || 1; D.x /= n; D.z /= n; }
  if (!window.__labCam) { const C = g.camera.constructor; window.__labCam = new C('labCam', g.camera.position.clone(), g.scene); window.__labCam.minZ = 0.05; window.__labCam.fov = 0.8; }
  const cam = window.__labCam; g.scene.activeCamera = cam;
  const D = window.__labDir, d = window.__labDist || 3.2;
  cam.position.set(pos.x + D.z * d, pos.y + (window.__labH || 0.9), pos.z - D.x * d);
  cam.setTarget(new cam.position.constructor(pos.x, pos.y + (window.__labT || 0.85), pos.z));
`;
export { sideCam };
export default {
  title: 'Lava Escape 3D',
  setup: new Function(`
    ${hideUi};
    const g = window.__game, L = window.__lab;
    g.save.data.tutorialDone = true; g.save.data.introSeen = { 1: true };
    g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30;
    g._start(1);
    for (let i = 0; i < 300 && g.state !== 'playing'; i++) g.scene.render();
    const c = g.controls;
    c.getMove = () => ({ x: L.stick.x, y: L.stick.y });
    c.consumeJump = () => { const j = L.jump; L.jump = false; return j; };
    Object.defineProperty(c, 'jumpHeld', { get: () => L.jumpHeld, set: () => {}, configurable: true });
    Object.defineProperty(c, 'sprint', { get: () => L.sprint, set: () => {}, configurable: true });
    if (c.consumeLook) c.consumeLook = () => ({ dx: 0, dy: 0 });
    window.__labPos = () => g.player.pos;
    g.scene.onBeforeRenderObservable.add(() => { g.camYaw = 0; if (g.run) g.run.lavaWait = 999; ${sideCam} });
    window.__labStep = () => g.scene.render();
    window.__labState = () => { const p = g.player; return { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), gr: p.grounded, st: g.state }; };
  `),
  place: new Function('p', `
    const g = window.__game; const S = g.level.spawn;
    g.player.spawn(p === 'crates' ? { ...S, x: S.x - 2.3, z: S.z + 0.5 } : S); window.__labDir = null; window.__labPrev = null;
    for (let i = 0; i < 4; i++) g.scene.render();
  `),
  scenarios: [
    { name: 'idle-walk-stop', steps: [[10, {}], [60, { y: 0.4 }], [25, {}]] },
    { name: 'jog-run-stop', steps: [[30, { y: 0.75 }], [30, { y: 1 }], [25, {}]] },
    { name: 'sprint-turn', steps: [[30, { y: 1, sprint: true }], [30, { turn: Math.PI / 2, mag: 1 }], [20, {}]] },
    { name: 'jump-land', steps: [[12, { y: 1 }], [36, { y: 1, jump: true }], [20, {}]] },
    { name: 'crate-bump', place: 'crates', steps: [[45, { y: -1 }], [15, {}]] },
  ],
};
