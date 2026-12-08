// LocalStorage persistence: unlocked levels, best times, ratings (ember marks), coins, idols, settings.
// Same key as v1, so existing progress carries over; new fields get defaults.
const KEY = 'lavaescape3d.save.v1';

const DEFAULTS = {
  unlocked: 1,
  best: {},
  bestCoins: {},
  stars: {},
  totalCoins: 0,
  tutorialDone: false,
  storySeen: {},
  relics: {},
  v4: true,
  settings: { graphics: 'auto', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.8 },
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
        if (!this.data.stars) this.data.stars = {};
        // v1 saves: every cleared level gets at least one star
        for (const k of Object.keys(this.data.best)) if (!this.data.stars[k]) this.data.stars[k] = 1;
        // v2 saves had 10 levels: clearing level 10 now opens chapter 2 (level 11)
        if (this.data.best[10] !== undefined && this.data.unlocked < 11) this.data.unlocked = 11;
        if (!this.data.storySeen || typeof this.data.storySeen !== 'object') this.data.storySeen = {};
        if (!this.data.relics || typeof this.data.relics !== 'object') this.data.relics = {};
        // v4: every older save moves to the automatic graphics setting once (v3 defaulted to High,
        // which lagged on phones); later choices are kept
        if (!parsed.v4) { this.data.settings.graphics = 'auto'; this.data.v4 = true; this.persist(); }
        if (!['auto', 'low', 'medium', 'high'].includes(this.data.settings.graphics)) this.data.settings.graphics = 'auto';
      }
    } catch (e) { /* storage unavailable or corrupt: keep defaults */ }
  }

  persist() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }

  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }

  isUnlocked(level) { return level <= this.data.unlocked; }
  bestTime(level) { return this.data.best[level]; }
  bestCoins(level) { return this.data.bestCoins[level] || 0; }
  stars(level) { return this.data.stars[level] || 0; }
  totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }

  recordWin(level, time, coins, stars, maxLevel) {
    const prev = this.data.best[level];
    const newBest = prev === undefined || time < prev;
    if (newBest) this.data.best[level] = Math.round(time * 100) / 100;
    if (coins > (this.data.bestCoins[level] || 0)) this.data.bestCoins[level] = coins;
    if (stars > (this.data.stars[level] || 0)) this.data.stars[level] = stars;
    this.data.totalCoins += coins;
    if (level >= this.data.unlocked && level < maxLevel) this.data.unlocked = level + 1;
    this.persist();
    return { newBest, firstClear: prev === undefined };
  }

  recordRelic(level) { if (!this.data.relics) this.data.relics = {}; this.data.relics[level] = true; this.persist(); }
  hasRelic(level) { return !!(this.data.relics && this.data.relics[level]); }
  relicCount() { return Object.keys(this.data.relics || {}).length; }

  seen(key) { return !!(this.data.storySeen && this.data.storySeen[key]); }
  markSeen(key) { if (!this.data.storySeen || typeof this.data.storySeen !== 'object') this.data.storySeen = {}; this.data.storySeen[key] = true; this.persist(); }

  completedCount() { return Object.keys(this.data.best).length; }

  reset() {
    const settings = this.data.settings;
    this.data = clone(DEFAULTS);
    this.data.settings = settings;
    this.persist();
  }
}
