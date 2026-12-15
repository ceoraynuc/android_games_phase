// shared page-side helpers for movement-lab adapters (serialised into the page as strings)
export const hideUi = `(() => {
  const st = document.createElement('style');
  st.textContent = 'body *{visibility:hidden !important} canvas{visibility:visible !important}';
  document.head.appendChild(st);
})()`;
// standard lab sequence (30 fps stepped). stick y = forward (camera-relative or world, per adapter)
export const standard = (walkMag = 0.4) => [
  { name: 'idle-walk-stop', place: 'flat', steps: [[15, {}], [75, { y: walkMag }], [30, {}]] },
  { name: 'run-turn-stop', place: 'flat', steps: [[60, { y: 1 }], [45, { turn: Math.PI, mag: 1 }], [30, {}]] },
  { name: 'jump-land', place: 'flat', steps: [[20, { y: 1 }], [40, { y: 1, jump: true }], [20, {}]] },
  { name: 'wall-bump', place: 'wall', steps: [[60, { y: 1 }], [15, {}]] },
];
