// LocalStorage persistence (shared save tech, own data): expeditions unlocked, best time / pearls /
// doubloons per expedition, keys and chart pieces found, the purse, tutorial flag and settings.
export const SAVE_KEY = 'treasureisland.save.v1';

const DEFAULTS = {
  unlocked: 1,
  best: {},     // expedition -> best time (s)
  pearls: {},   // expedition -> 1..3
  coins: {},    // expedition -> most doubloons found in one trip
  purse: 0,
  keys: [],     // 'bronze' | 'silver' | 'gold'
  trips: 0,
  tutorialDone: false,
  treasure: false,
  settings: { graphics: 'auto', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.92 },
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const KEY_OF = { 1: 'bronze', 2: 'silver', 3: 'gold' };

export class SaveData {
  constructor() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { const p = JSON.parse(raw); this.data = { ...clone(DEFAULTS), ...p, settings: { ...DEFAULTS.settings, ...(p.settings || {}) } }; }
    } catch (e) { /* storage unavailable or corrupt: defaults */ }
  }
  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }
  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }
  isUnlocked(n) { return n <= this.data.unlocked; }
  totalPearls() { return Object.values(this.data.pearls).reduce((a, b) => a + b, 0); }

  recordTrip(n, r) {
    const d = this.data;
    d.trips++;
    if (!r.win) { this.persist(); return { newBest: false, firstClear: false }; }
    const prev = d.best[n];
    const newBest = prev === undefined || r.time < prev;
    if (newBest) d.best[n] = r.time;
    if (r.pearls > (d.pearls[n] || 0)) d.pearls[n] = r.pearls;
    if (r.coins > (d.coins[n] || 0)) d.coins[n] = r.coins;
    d.purse += r.coins + (r.bonus || 0);
    if (KEY_OF[n] && !d.keys.includes(KEY_OF[n])) d.keys.push(KEY_OF[n]);
    if (n + 1 > d.unlocked && n < 4) d.unlocked = n + 1;
    if (n === 4) d.treasure = true;
    this.persist();
    return { newBest, firstClear: prev === undefined, prevBest: prev };
  }
  reset() { const s = this.data.settings; this.data = clone(DEFAULTS); this.data.settings = s; this.persist(); }
}
