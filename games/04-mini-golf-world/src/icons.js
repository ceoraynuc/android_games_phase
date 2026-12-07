// Ink-drawn SVG icons and drawings for the storybook UI.
let s = 7;
const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const j = (v, a) => (v + (r() - 0.5) * a).toFixed(1);

export const ICON = {
  eye: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 25c6-9 13-13 19-13s13 4 19 13c-6 8-13 12-19 12S11 33 5 25z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="24" cy="24.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="24" cy="24.5" r="2.4" fill="currentColor"/></svg>',
  lens: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M28 28l11 11" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M15 20h10M20 15v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  bookmark: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 6h20v35l-10-8-10 8z" fill="currentColor"/><path d="M19 15v10M29 15v10" stroke="var(--vellum)" stroke-width="3" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  sound: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 19h8l10-8v26l-10-8H8z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 17c3 4 3 10 0 14M37 13c5 6 5 16 0 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  flag: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22 56V8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M22 9c8-3 14 4 24 0v17c-10 4-16-3-24 0" fill="var(--honey)" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="22" cy="56" rx="12" ry="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

// one clover leaf (heart shape) pointing up; rotated three times to make the clover
const LEAF = 'M0 0 C -14 -6 -18 -22 -9 -28 C -4 -31 0 -27 0 -23 C 0 -27 4 -31 9 -28 C 18 -22 14 -6 0 0 Z';
export function clover(n, size = 64, cls = '') {
  const leaves = [0, 120, 240].map((a, i) => `<g transform="rotate(${a})"><path class="leaf ${i < n ? 'on' : 'off'}" style="--i:${i}" d="${LEAF}"/></g>`).join('');
  return `<svg class="clover ${cls}" viewBox="-36 -36 72 72" width="${size}" height="${size}" aria-label="${n} of 3 clover leaves"><path class="stem" d="M2 4 C 6 16 10 24 18 32" fill="none"/>${leaves}</svg>`;
}

// tally marks: groups of five
export function tally(n) {
  s = 11 + n;
  let out = '', x = 4;
  const groups = Math.ceil(n / 5) || 0;
  for (let g = 0; g < groups; g++) {
    const k = Math.min(5, n - g * 5);
    for (let i = 0; i < Math.min(4, k); i++) { out += `<path d="M${j(x + i * 7, 1.5)} ${j(6, 2)} L${j(x + i * 7 + 1, 1.5)} ${j(36, 2)}"/>`; }
    if (k === 5) out += `<path d="M${j(x - 4, 2)} ${j(30, 2)} L${j(x + 27, 2)} ${j(11, 2)}"/>`;
    x += 38;
  }
  const w = Math.max(40, x);
  return `<svg class="tally" viewBox="0 0 ${w} 42" height="34" style="width:${(w * 34) / 42}px" aria-hidden="true">${out}</svg>`;
}

// a hand-inked hairline frame for any box (non-scaling stroke)
export function inkFrame(seed = 3, inset = 6) {
  s = seed * 131 + 7;
  const pts = [];
  const side = (x0, y0, x1, y1) => { for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(`${j(x0 + (x1 - x0) * t, 0.6)},${j(y0 + (y1 - y0) * t, 0.6)}`); } };
  const a = inset / 4, b = 100 - inset / 4;
  side(a, a, b, a); side(b, a, b, b); side(b, b, a, b); side(a, b, a, a);
  return `<svg class="ink-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}" vector-effect="non-scaling-stroke"/></svg>`;
}

// torn/deckled edges as a CSS clip-path polygon
export function deckle(seed = 1, amp = 3, edges = 'trbl') {
  s = seed * 977 + 3;
  const P = [];
  const n = 26;
  const e = (k) => edges.includes(k);
  for (let i = 0; i <= n; i++) P.push(`${((i / n) * 100).toFixed(2)}% ${e('t') ? (r() * amp).toFixed(1) : 0}px`);
  for (let i = 1; i <= n; i++) P.push(`calc(100% - ${e('r') ? (r() * amp).toFixed(1) : 0}px) ${((i / n) * 100).toFixed(2)}%`);
  for (let i = n - 1; i >= 0; i--) P.push(`${((i / n) * 100).toFixed(2)}% calc(100% - ${e('b') ? (r() * amp).toFixed(1) : 0}px)`);
  for (let i = n - 1; i >= 1; i--) P.push(`${e('l') ? (r() * amp).toFixed(1) : 0}px ${((i / n) * 100).toFixed(2)}%`);
  return `polygon(${P.join(',')})`;
}

// the hole drawn as an ink plate from its map
export function plate(def) {
  const map = def.map, R = map.length, Cn = Math.max(...map.map((x) => x.length));
  const at = (c, rr) => (rr < 0 || c < 0 || rr >= R ? ' ' : map[rr][c] || ' ');
  const pass = (ch) => ch !== ' ' && ch !== undefined;
  const U = 10;
  let cells = '', edges = '', marks = '';
  s = R * 31 + Cn;
  for (let rr = 0; rr < R; rr++) for (let c = 0; c < Cn; c++) {
    const ch = at(c, rr); if (!pass(ch)) continue;
    const x = c * U, y = rr * U;
    const cls = ch === 'w' ? 'w' : ch === 's' ? 's' : ch === 'c' ? 'c' : ch >= '1' && ch <= '3' ? 'h' + ch : '^v<>'.includes(ch) ? 'ramp' : 'f';
    cells += `<rect class="${cls}" x="${x}" y="${y}" width="${U + 0.3}" height="${U + 0.3}"/>`;
    if ('^v<>'.includes(ch)) { const rot = { '^': 0, v: 180, '<': -90, '>': 90 }[ch]; marks += `<path class="arrow" d="M-2.5 2 L0 -2.5 L2.5 2" transform="translate(${x + U / 2} ${y + U / 2}) rotate(${rot})"/>`; }
    const lv = (q) => (q >= '1' && q <= '3' ? +q : 0);
    for (const [dc, dr, x0, y0, x1, y1] of [[0, -1, x, y, x + U, y], [0, 1, x, y + U, x + U, y + U], [-1, 0, x, y, x, y + U], [1, 0, x + U, y, x + U, y + U]]) {
      const nb = at(c + dc, rr + dr);
      if (!pass(nb)) edges += `<path d="M${j(x0, 0.8)} ${j(y0, 0.8)} L${j(x1, 0.8)} ${j(y1, 0.8)}"/>`;
      else if (lv(nb) !== lv(ch) && !'^v<>wSH'.includes(nb) && !'^v<>wSH'.includes(ch)) edges += `<path class="step" d="M${x0} ${y0} L${x1} ${y1}"/>`;
    }
    if (ch === 'S') marks += `<circle class="tee" cx="${x + U / 2}" cy="${y + U / 2}" r="2.4"/>`;
    if (ch === 'H') marks += `<circle class="cup" cx="${x + U / 2}" cy="${y + U / 2}" r="2.2"/><path class="pole" d="M${x + U / 2} ${y + U / 2} V${y - 6}"/><path class="pennant" d="M${x + U / 2} ${y - 6} l7 2.2 l-7 2.2z"/>`;
  }
  for (const o of def.objects || []) {
    const [c, rr] = o.at, off = o.off || [0, 0];
    const x = (c + 0.5 + off[0]) * U, y = (rr + 0.5 - off[1]) * U;
    if (o.type === 'bumper' || o.type === 'post') marks += `<circle class="ob" cx="${x}" cy="${y}" r="${(o.rad || 0.3) * U}"/>`;
    else if (o.type === 'boost') marks += `<circle class="ring" cx="${x}" cy="${y}" r="${(o.rad || 0.45) * U}"/>`;
    else if (o.type === 'arm') marks += `<path class="ob-line" d="M${x - (o.R || 1.5) * U} ${y} H${x + (o.R || 1.5) * U}"/><circle class="ob" cx="${x}" cy="${y}" r="2"/>`;
    else if (o.type === 'gate') marks += `<rect class="gate" x="${c * U}" y="${y - 1.5}" width="${(o.w || 3) * U}" height="3"/>`;
    else if (o.type === 'mill') marks += `<rect class="mill" x="${x - (o.half + 0.5) * U}" y="${y - 4}" width="${(2 * o.half + 1) * U}" height="8" rx="3"/><circle class="tee" cx="${x}" cy="${y}" r="2.6"/>`;
    else if (o.type === 'log') marks += `<path class="ob-line" d="M${x} ${y - 4.5} V${y + 4.5}"/><path class="dash" d="M${x - (o.amp || 1.2) * U} ${y} H${x + (o.amp || 1.2) * U}"/>`;
  }
  return `<svg class="plate" viewBox="-8 -10 ${Cn * U + 16} ${R * U + 18}" preserveAspectRatio="xMidYMid meet" aria-label="map of ${def.name}"><g class="cells">${cells}</g><g class="edges">${edges}</g><g class="marks">${marks}</g></svg>`;
}
