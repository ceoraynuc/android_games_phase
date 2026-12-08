// LocalStorage persistence: unlocked levels, best times, stars, gems, owned ball skins and settings.
import { SKINS } from './skins.js';

const KEY = 'ballrun3d.save.v1';

const DEFAULTS = {
  unlocked: 1,
  best: {},
  bestGems: {},
  stars: {},
  gems: 0,          // gem wallet (spent on skins)
  gemsTotal: 0,     // all gems ever collected
  owned: ['comet'],
  skin: 'comet',
  tutorialDone: false,
  settings: { graphics: 'medium', q2: true, music: true, sfx: true, haptics: true, tilt: false, camSens: 1, ctlSize: 1, ctlAlpha: 0.85 },
};

const clone = (o) => JSON.parse(JSON.stringify(o));

export class SaveData {
  constructor() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        this.data = { ...clone(DEFAULTS), ...p, settings: { ...DEFAULTS.settings, ...(p.settings || {}) } };
        if (!Array.isArray(this.data.owned) || !this.data.owned.length) this.data.owned = ['comet'];
        if (!SKINS.find((s) => s.id === this.data.skin)) this.data.skin = 'comet';
        // v2: phones were started on High (2x resolution) in v1; move everyone to Medium once
        if (!this.data.settings.q2) { if (this.data.settings.graphics === 'high') this.data.settings.graphics = 'medium'; this.data.settings.q2 = true; }
      }
    } catch (e) { /* storage unavailable or corrupt: defaults */ }
  }

  persist() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }

  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }

  isUnlocked(n) { return n <= this.data.unlocked; }
  bestTime(n) { return this.data.best[n]; }
  stars(n) { return this.data.stars[n] || 0; }
  totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }

  owns(id) { return this.data.owned.includes(id); }
  buy(skin) {
    if (this.owns(skin.id)) return true;
    if (this.data.gems < skin.price || this.totalStars() < (skin.stars || 0)) return false;
    this.data.gems -= skin.price;
    this.data.owned.push(skin.id);
    this.data.skin = skin.id;
    this.persist();
    return true;
  }
  equip(id) { if (this.owns(id)) { this.data.skin = id; this.persist(); } }

  recordWin(n, time, gems, stars, maxLevel) {
    const prev = this.data.best[n];
    const newBest = prev === undefined || time < prev;
    if (newBest) this.data.best[n] = Math.round(time * 100) / 100;
    if (gems > (this.data.bestGems[n] || 0)) this.data.bestGems[n] = gems;
    if (stars > (this.data.stars[n] || 0)) this.data.stars[n] = stars;
    this.data.gems += gems;
    this.data.gemsTotal += gems;
    if (n >= this.data.unlocked && n < maxLevel) this.data.unlocked = n + 1;
    this.persist();
    return { newBest, firstClear: prev === undefined };
  }

  reset() {
    const settings = this.data.settings;
    this.data = clone(DEFAULTS);
    this.data.settings = settings;
    this.persist();
  }
}
