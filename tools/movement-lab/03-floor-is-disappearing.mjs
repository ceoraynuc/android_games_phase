import { hideUi } from './_common.mjs';
// The Floor Is Disappearing: the player bean in episode 1. Stick y = forward along the lab yaw.
export default {
  title: 'The Floor Is Disappearing',
  setup: new Function(`
    ${hideUi};
    const g = window.__game, L = window.__lab;
    window.__seed = 7;
    g.save.data.tutorialDone = true;
    g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30;
    g.start(1);
    const c = g.controls;
    c.getMove = () => ({ x: L.stick.x, y: L.stick.y });
    c.consumeJump = () => { const j = L.jump; L.jump = false; return j; };
    Object.defineProperty(c, 'jumpHeld', { get: () => L.jumpHeld, set: () => {}, configurable: true });
    if (c.consumeLook) c.consumeLook = () => 0;
    window.__labYaw = 0;
    g.scene.onBeforeRenderObservable.add(() => {
      const m = g.match; if (!m) return; const b = m.player;
      g.camYaw = window.__labYaw; g.lookYaw = 0;
      window.__camF = window.__camF === undefined ? b.yaw : window.__camF + (((b.yaw - window.__camF + 9.42478) % 6.28318) - 3.14159) * 0.08;
      const cf = window.__camF, rx = Math.cos(cf), rz = -Math.sin(cf);
      if (!window.__labCam) { const C = g.camera.constructor; window.__labCam = new C('labCam', g.camera.position.clone(), g.scene); window.__labCam.minZ = 0.05; window.__labCam.fov = 0.8; }
      const cam = window.__labCam; g.scene.activeCamera = cam;
      const d = 2.6, ty = b.y + 0.35;
      cam.position.set(b.x + rx * d, b.y + 0.12, b.z + rz * d); for (const v of (g.beanViews || [])) { if (v.halo) v.halo.setEnabled(false); if (v.marker) v.marker.setEnabled(false); }
      cam.setTarget(new cam.position.constructor(b.x, ty, b.z));
    });
    window.__labStep = () => g.scene.render();
    window.__labState = () => { const b = g.match.player; return { x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), sp: +Math.hypot(b.vx, b.vz).toFixed(2), gr: b.onGround, alive: b.alive, phase: g.match.phase }; };
    // wait for the intro, skip it, then the countdown
    for (let i = 0; i < 400 && g.state !== 'intro'; i++) g.scene.render();
    g._endIntro();
    for (let i = 0; i < 400 && g.match.phase !== 'live'; i++) g.scene.render();
  `),
  place: new Function('p', `
    const g = window.__game, m = g.match, b = m.player;
    // face the arena centre so the run stays on the floor
    const f = Math.atan2(-b.x, -b.z);
    window.__labYaw = f; g.camYaw = f; window.__camF = f; b.yaw = f;
    for (let i = 0; i < 2; i++) g.scene.render();
  `),
  scenarios: [
    { name: 'idle-walk-stop', steps: [[10, {}], [60, { y: 0.4 }], [25, {}]] },
    { name: 'run-turn-stop', steps: [[40, { y: 1 }], [40, { turn: Math.PI, mag: 1 }], [25, {}]] },
    { name: 'jump-land', steps: [[12, { y: 1 }], [36, { y: 1, jump: true }], [20, {}]] },
  ],
};
