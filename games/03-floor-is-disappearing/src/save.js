// LocalStorage persistence: unlocked episodes, best survival times, applause ratings, coins,
// owned costumes and settings.
import { COSTUMES } from './costumes.js';

export const SAVE_KEY = 'floordisappearing.save.v1';

const DEFAULTS = {
  unlocked: 1,
  best: {},          // episode -> best (shortest) winning time
  applause: {},      // episode -> 1..3
  wins: 0,
  coins: 0,
  owned: ['bubblegum'],
  costume: 'bubblegum',
  tutorialDone: false,
  settings: { graphics: 'medium', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.85 },
};

const clone = (o) => JSON.parse(JSON.stringify(o));

export class SaveData {
  constructor() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        this.data = { ...clone(DEFAULTS), ...p, settings: { ...DEFAULTS.settings, ...(p.settings || {}) } };
        if (!Array.isArray(this.data.owned) || !this.data.owned.length) this.data.owned = ['bubblegum'];
        if (!COSTUMES.find((c) => c.id === this.data.costume)) this.data.costume = 'bubblegum';
      }
    } catch (e) { /* storage unavailable or corrupt: defaults */ }
  }

  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }

  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }

  isUnlocked(n) { return n <= this.data.unlocked; }
  applause(n) { return this.data.applause[n] || 0; }
  totalApplause() { return Object.values(this.data.applause).reduce((a, b) => a + b, 0); }

  owns(id) { return this.data.owned.includes(id); }
  canBuy(c) { return this.data.coins >= c.price && this.totalApplause() >= (c.applause || 0); }
  buy(c) {
    if (this.owns(c.id)) return true;
    if (!this.canBuy(c)) return false;
    this.data.coins -= c.price;
    this.data.owned.push(c.id);
    this.data.costume = c.id;
    this.persist();
    return true;
  }
  wear(id) { if (this.owns(id)) { this.data.costume = id; this.persist(); } }

  addCoins(n) { this.data.coins += n; this.persist(); }

  recordWin(n, time, rating, maxEp) {
    const prev = this.data.best[n];
    const newBest = prev === undefined || time < prev;
    if (newBest) this.data.best[n] = Math.round(time * 10) / 10;
    if (rating > (this.data.applause[n] || 0)) this.data.applause[n] = rating;
    this.data.wins++;
    if (n >= this.data.unlocked && n < maxEp) this.data.unlocked = n + 1;
    this.persist();
    return { newBest, firstWin: prev === undefined };
  }

  reset() {
    const settings = this.data.settings;
    this.data = clone(DEFAULTS);
    this.data.settings = settings;
    this.persist();
  }
}
