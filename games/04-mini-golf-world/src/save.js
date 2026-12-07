// LocalStorage persistence: unlocked holes per course, best strokes, clover ratings, the latest
// scorecard of each course (for the tournament page), tournament places and settings.
export const SAVE_KEY = 'minigolfworld.save.v1';

const DEFAULTS = {
  unlocked: [1, 0],          // holes unlocked per course (course II opens after course I hole 9)
  best: {},                  // holeId -> fewest strokes
  clover: {},                // holeId -> 1..3
  card: [Array(9).fill(null), Array(9).fill(null)], // latest strokes per hole (null = not played)
  place: {},                 // course -> best tournament place (1..4)
  holesPlayed: 0,
  tutorialDone: false,
  settings: { graphics: 'medium', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.9, guide: true },
};
const clone = (o) => JSON.parse(JSON.stringify(o));

export const cloverFor = (strokes, par, holed) => (!holed ? 0 : strokes < par ? 3 : strokes === par ? 2 : 1);

export class SaveData {
  constructor() {
    this.data = clone(DEFAULTS);
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        this.data = { ...clone(DEFAULTS), ...p, settings: { ...DEFAULTS.settings, ...(p.settings || {}) } };
        if (!Array.isArray(this.data.unlocked)) this.data.unlocked = [1, 0];
        if (!Array.isArray(this.data.card) || this.data.card.length !== 2) this.data.card = clone(DEFAULTS.card);
      }
    } catch (e) { /* storage unavailable or corrupt: defaults */ }
  }
  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }
  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.persist(); }

  isUnlocked(ci, hi) { return hi < (this.data.unlocked[ci] || 0); }
  courseOpen(ci) { return (this.data.unlocked[ci] || 0) > 0; }
  best(id) { return this.data.best[id]; }
  clover(id) { return this.data.clover[id] || 0; }
  totalClovers() { return Object.values(this.data.clover).reduce((a, b) => a + b, 0); }

  // returns { newBest, firstClear }
  recordHole(def, strokes, holed) {
    const id = def.id, d = this.data;
    const prev = d.best[id];
    const newBest = holed && (prev === undefined || strokes < prev);
    if (newBest) d.best[id] = strokes;
    const cl = cloverFor(strokes, def.par, holed);
    if (cl > (d.clover[id] || 0)) d.clover[id] = cl;
    d.card[def.course][def.index] = holed ? strokes : strokes + 1;
    d.holesPlayed++;
    // the next hole opens either way (a picked-up hole still counts on the card)
    if (def.index + 2 > (d.unlocked[def.course] || 0) && def.index < 8) d.unlocked[def.course] = def.index + 2;
    if (def.index === 8 && def.course === 0 && !(d.unlocked[1] > 0)) d.unlocked[1] = 1;
    this.persist();
    return { newBest, firstClear: prev === undefined && holed, clover: cl };
  }
  recordPlace(ci, place) { if (!this.data.place[ci] || place < this.data.place[ci]) this.data.place[ci] = place; this.persist(); }
  reset() { const s = this.data.settings; this.data = clone(DEFAULTS); this.data.settings = s; this.persist(); }
}
