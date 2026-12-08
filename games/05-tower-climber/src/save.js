// LocalStorage persistence (shared save tech, own data): floors unlocked, best time / seals / coins per
// floor, the crown purse, owned and worn tabards, tutorial flag and settings.
export const SAVE_KEY = 'towerclimber.save.v1';

const DEFAULTS = {
  unlocked: 1,
  best: {},      // floor -> best time (s)
  seals: {},     // floor -> 1..3
  coins: {},     // floor -> most crowns found in one climb
  purse: 0,      // crowns to spend on tabards
  owned: ['squire'],
  skin: 'squire',
  climbs: 0,
  tutorialDone: false,
  cupLifted: false,
  settings: { graphics: 'auto', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.9 },
};
const clone = (o) => JSON.parse(JSON.stringify(o));

// 1 seal for the climb, +1 at or under par time, +1 with no falls
export const sealsFor = (time, par, falls) => 1 + (time <= par ? 1 : 0) + (falls === 0 ? 1 : 0);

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
  totalSeals() { return Object.values(this.data.seals).reduce((a, b) => a + b, 0); }

  recordClimb(n, time, par, falls, coins) {
    const d = this.data;
    const prev = d.best[n];
    const newBest = prev === undefined || time < prev;
    if (newBest) d.best[n] = time;
    const seals = sealsFor(time, par, falls);
    if (seals > (d.seals[n] || 0)) d.seals[n] = seals;
    if (coins > (d.coins[n] || 0)) d.coins[n] = coins;
    d.purse += coins;
    d.climbs++;
    if (n + 1 > d.unlocked && n < 10) d.unlocked = n + 1;
    if (n === 10) d.cupLifted = true;
    this.persist();
    return { newBest, seals, firstClear: prev === undefined, prevBest: prev };
  }
  buySkin(id, price) {
    if (this.data.owned.includes(id)) { this.data.skin = id; this.persist(); return true; }
    if (this.data.purse < price) return false;
    this.data.purse -= price; this.data.owned.push(id); this.data.skin = id; this.persist(); return true;
  }
  reset() { const s = this.data.settings; this.data = clone(DEFAULTS); this.data.settings = s; this.persist(); }
}
