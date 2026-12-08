// Tower Climber's own icon set: heraldic shapes drawn as inline SVG (shield, seal, pennant, crown).
const svg = (body, vb = '0 0 48 48', cls = '') => `<svg class="ico ${cls}" viewBox="${vb}" aria-hidden="true">${body}</svg>`;

export const SHIELD_PATH = 'M24 3 L43 8 C43 26 37 38 24 45 C11 38 5 26 5 8 Z';

export const ICONS = {
  jumpShield: svg(`<path d="${SHIELD_PATH}" class="sh-body"/><path d="${SHIELD_PATH}" class="sh-rim" fill="none"/><path d="M14 27 L24 16 L34 27" class="sh-mark" fill="none"/><path d="M17 34 L24 27 L31 34" class="sh-mark thin" fill="none"/>`),
  boot: svg(`<path d="M17 8 h9 v16 l9 6 c3 2 4 5 4 8 H12 Z" class="boot"/><path d="M26 13 C32 7 39 7 44 9 C39 11 34 13 30 17 M26 18 C31 14 37 14 41 16 C37 17 33 19 30 22" class="wing" fill="none"/>`),
  pause: svg('<path d="M10 6 H38 V40 L24 33 L10 40 Z" class="pn"/><rect x="18" y="13" width="4" height="13" rx="1" class="pn-mark"/><rect x="26" y="13" width="4" height="13" rx="1" class="pn-mark"/>'),
  crownCoin: svg('<circle cx="24" cy="24" r="20" class="coin-o"/><circle cx="24" cy="24" r="15.5" class="coin-i"/><path d="M14 30 V18 L19 24 L24 15 L29 24 L34 18 V30 Z" class="coin-c"/>'),
  hourglass: svg('<path d="M13 6 H35 M13 42 H35 M16 6 C16 17 24 19 24 24 C24 29 16 31 16 42 M32 6 C32 17 24 19 24 24 C24 29 32 31 32 42" fill="none" class="hg"/><path d="M19 38 C20 33 24 31 24 29 C24 31 28 33 29 38 Z" class="hg-sand"/>'),
  heart: svg(`<path d="${SHIELD_PATH}" class="life"/>`),
  seal: svg('<path d="M24 3 l4 3 5-1 2 4 5 2-1 5 3 4-3 4 1 5-5 2-2 4-5-1-4 3-4-3-5 1-2-4-5-2 1-5-3-4 3-4-1-5 5-2 2-4 5 1z" class="seal-wax"/><circle cx="24" cy="24" r="11" class="seal-ring" fill="none"/><path d="M17 28 V20 L20.5 24 L24 18 L27.5 24 L31 20 V28 Z" class="seal-mark"/>'),
  back: svg('<path d="M28 10 L14 24 L28 38" fill="none" class="stroke"/>'),
  close: svg('<path d="M14 14 L34 34 M34 14 L14 34" fill="none" class="stroke"/>'),
  play: svg('<path d="M17 11 L37 24 L17 37 Z" class="fill"/>'),
  retry: svg('<path d="M35 18 A13 13 0 1 0 37 28" fill="none" class="stroke"/><path d="M37 8 V19 H26" fill="none" class="stroke"/>'),
  keep: svg('<path d="M12 42 V16 H16 V11 H20 V16 H22 V11 H26 V16 H28 V11 H32 V16 H36 V42 Z" class="fill"/><path d="M21 42 V33 A3 3 0 0 1 27 33 V42 Z" class="cut"/>'),
  tabard: svg('<path d="M15 7 L24 11 L33 7 L41 14 L35 20 V42 H13 V20 L7 14 Z" class="fill"/><path d="M17 30 L24 23 L31 30" fill="none" class="cut-s"/>'),
  settings: svg('<path d="M24 6 L27 12 L34 10 L34 17 L41 20 L37 26 L41 32 L34 34 L33 41 L27 38 L24 44 L21 38 L15 41 L14 34 L7 32 L11 26 L7 20 L14 17 L14 10 L21 12 Z" class="fill"/><circle cx="24" cy="25" r="6" class="cut"/>'),
  sound: svg('<path d="M8 19 H16 L26 10 V38 L16 29 H8 Z" class="fill"/><path d="M31 17 C34 20 34 28 31 31 M36 13 C41 19 41 29 36 35" fill="none" class="stroke"/>'),
  mute: svg('<path d="M8 19 H16 L26 10 V38 L16 29 H8 Z" class="fill"/><path d="M32 19 L42 29 M42 19 L32 29" fill="none" class="stroke"/>'),
  lock: svg('<rect x="13" y="21" width="22" height="18" rx="3" class="fill"/><path d="M17 21 V16 A7 7 0 0 1 31 16 V21" fill="none" class="stroke"/>'),
  flag: svg('<path d="M12 6 V44" class="stroke" fill="none"/><path d="M14 8 H38 L32 15 L38 22 H14 Z" class="fill"/>'),
  cup: svg('<path d="M14 7 H34 V16 C34 24 29 28 24 28 C19 28 14 24 14 16 Z" class="fill"/><path d="M14 10 H8 C8 17 11 20 15 20 M34 10 H40 C40 17 37 20 33 20" fill="none" class="stroke"/><path d="M21 28 H27 V34 H31 V40 H17 V34 H21 Z" class="fill"/>'),
};

// the 3-step rating as wax seals: n of 3 pressed
export function sealsRow(n, cls = '') {
  return `<span class="seals ${cls}" role="img" aria-label="${n} of 3 seals">${[0, 1, 2].map((i) => `<span class="sealslot ${i < n ? 'on' : ''}" style="--i:${i}">${ICONS.seal}</span>`).join('')}</span>`;
}
