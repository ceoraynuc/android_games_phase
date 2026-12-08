// Ball skins (v2 "Night Trials"): chrome / carbon / anodised racing balls, drawn in code.
// Ids are unchanged from v1 so existing saves keep their purchases.
// price = shards from the wallet; stars = total rating needed to unlock it.
export const SKINS = [
  { id: 'comet', name: 'Chrome', price: 0, desc: 'Mirror steel with a cyan timing band', base: '#c9d3de', pat: 'chrome', c2: '#29e1ff', c3: '#5d6878', metal: 0.6, rough: 0.16, trail: '#29e1ff' },
  { id: 'bubblegum', name: 'Carbon', price: 40, desc: 'Woven carbon shell, red pinline', base: '#15181f', pat: 'carbon', c2: '#2a2f3a', c3: '#ff2e4c', metal: 0.3, rough: 0.28, trail: '#ff2e4c' },
  { id: 'lime', name: 'Signal', price: 80, desc: 'Team livery in signal red', base: '#ff2e4c', pat: 'livery', c2: '#f2f5f8', c3: '#07090f', metal: 0.25, rough: 0.2, trail: '#ff2e4c' },
  { id: 'eight', name: 'Black Ice', price: 120, desc: 'Gloss black with cyan pinstripes', base: '#07090f', pat: 'pinstripe', c2: '#29e1ff', c3: '#1c2230', metal: 0.4, rough: 0.05, trail: '#29e1ff' },
  { id: 'melon', name: 'Sodium', price: 160, desc: 'Anodised amber, hex-cut shell', base: '#ffaa33', pat: 'hex', c2: '#b86a10', c3: '#ffd699', metal: 0.85, rough: 0.22, trail: '#ffaa33' },
  { id: 'chrome', name: 'Titanium', price: 220, stars: 15, desc: 'Brushed titanium, blue heat tint', base: '#9aa6b8', pat: 'brushed', c2: '#6f86c8', c3: '#d8dfe8', metal: 1.0, rough: 0.3, trail: '#9ab8ff' },
  { id: 'galaxy', name: 'Holo', price: 300, stars: 25, desc: 'Iridescent shell with a live grid', base: '#1c2230', pat: 'holo', c2: '#29e1ff', c3: '#ff2e4c', metal: 0.6, rough: 0.1, trail: '#29e1ff', glow: 0.35 },
  { id: 'gold', name: 'Champion', price: 400, stars: 35, desc: 'Gold chrome for the full grid', base: '#e8b44a', pat: 'gold', c2: '#fff1c4', c3: '#8a5a10', metal: 1.0, rough: 0.1, trail: '#ffaa33' },
];
