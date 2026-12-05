// LocalStorage persistence: unlocked levels, best times, coins and settings.
const KEY = 'lavaescape3d.save.v1';

const DEFAULTS = {
  unlocked: 1,            // highest playable level (1-based)
  best: {},               // level -> best time in seconds
  bestCoins: {},          // level -> most coins collected in one run
  totalCoins: 0,          // coins banked across all wins
  settings: { graphics: 'high', music: true, sfx: true, camSens: 1 },
};

function clone(o) { return JSON.parse(JSON.stringify(o)); }

export class SaveData {
  constructor() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...clone(DEFAULTS), ...parsed, settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) } };
      }
    } catch (e) { /* storage unavailable or corrupt: keep defaults */ }
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
  }

  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }

  isUnlocked(level) { return level <= this.data.unlocked; }
  bestTime(level) { return this.data.best[level]; }
  bestCoins(level) { return this.data.bestCoins[level] || 0; }

  // Records a finished run. Returns { newBest }.
  recordWin(level, time, coins, maxLevel) {
    const prev = this.data.best[level];
    const newBest = prev === undefined || time < prev;
    if (newBest) this.data.best[level] = Math.round(time * 100) / 100;
    if (coins > (this.data.bestCoins[level] || 0)) this.data.bestCoins[level] = coins;
    this.data.totalCoins += coins;
    if (level >= this.data.unlocked && level < maxLevel) this.data.unlocked = level + 1;
    this.persist();
    return { newBest };
  }

  completedCount() { return Object.keys(this.data.best).length; }

  reset() {
    const settings = this.data.settings;
    this.data = clone(DEFAULTS);
    this.data.settings = settings;
    this.persist();
  }
}
