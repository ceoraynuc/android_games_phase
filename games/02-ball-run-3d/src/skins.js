// Ball skins: each is drawn in code (canvas texture) and has its own material feel.
// price = gems from the wallet; stars = total stars needed to unlock it.
export const SKINS = [
  { id: 'comet', name: 'Comet', price: 0, desc: 'Cyan racer with a lime stripe', base: '#22e4ff', pat: 'stripes', c2: '#f4f1ff', c3: '#1b1446', metal: 0.1, rough: 0.18, trail: '#22e4ff' },
  { id: 'bubblegum', name: 'Bubblegum', price: 40, desc: 'Pink with polka dots', base: '#ff5fb8', pat: 'dots', c2: '#ffe3f3', c3: '#b01e72', metal: 0.0, rough: 0.3, trail: '#ff5fb8' },
  { id: 'lime', name: 'Lime Zap', price: 80, desc: 'Electric lime zigzag', base: '#b6ff3b', pat: 'zig', c2: '#1b1446', c3: '#e8ffc0', metal: 0.05, rough: 0.22, trail: '#b6ff3b' },
  { id: 'eight', name: 'Lucky 8', price: 120, desc: 'Classic pool ball', base: '#1b1446', pat: 'eight', c2: '#f4f1ff', c3: '#1b1446', metal: 0.0, rough: 0.08, trail: '#9a7aff' },
  { id: 'melon', name: 'Melon', price: 160, desc: 'Juicy watermelon', base: '#2bd16b', pat: 'melon', c2: '#0f7a3a', c3: '#c8ffb0', metal: 0.0, rough: 0.35, trail: '#2bd16b' },
  { id: 'chrome', name: 'Chrome', price: 220, stars: 15, desc: 'Mirror-polished steel', base: '#d8e2ff', pat: 'chrome', c2: '#ffffff', c3: '#8090b0', metal: 1.0, rough: 0.06, trail: '#e8f0ff' },
  { id: 'galaxy', name: 'Galaxy', price: 300, stars: 25, desc: 'A pocket full of stars', base: '#2a0f5e', pat: 'galaxy', c2: '#ff3da8', c3: '#22e4ff', metal: 0.2, rough: 0.12, trail: '#b03dff', glow: 0.25 },
  { id: 'gold', name: 'Gold Rush', price: 400, stars: 35, desc: 'Solid gold, champion only', base: '#ffc93c', pat: 'gold', c2: '#fff1b0', c3: '#b37a00', metal: 1.0, rough: 0.14, trail: '#ffd34f' },
];
