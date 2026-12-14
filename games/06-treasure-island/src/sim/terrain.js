// Gullwing Isle heightfield (pure, no rendering). Sea level is y = 0.
// The island is a sum of smooth blobs plus a little wave noise; the same function drives the
// physics, the terrain mesh, the water depth texture and the hand-drawn chart in the UI.
const BLOBS = [
  // x, z, radius, height
  [0, 2, 44, 6.0],     // main body
  [2, -22, 20, 1.2],   // Gull Cove shelf
  [6, 16, 19, 7.2],    // Lookout Hill
  [-34, 9, 17, 6.6],   // Skull Rock headland
  [24, -8, 15, 1.6],   // east point (Wreck Reef beach)
  [-14, 30, 12, 2.0],  // north jungle
  // reef islets
  [46, -4, 6.6, 4.6],  // reef islet
  [62, 6, 12.5, 5.2],    // wreck islet
];
const SEA_FLOOR = -4.2;
const s = (t) => (t >= 1 ? 0 : (1 - t * t) * (1 - t * t));

export function heightAt(x, z) {
  let f = 0;
  for (let i = 0; i < BLOBS.length; i++) {
    const b = BLOBS[i];
    const dx = x - b[0], dz = z - b[1];
    const d2 = (dx * dx + dz * dz) / (b[2] * b[2]);
    if (d2 < 1) f += b[3] * s(Math.sqrt(d2));
  }
  let h = f - 3.0;
  // gentle dunes / bumps, stronger inland
  const n = Math.sin(x * 0.21 + z * 0.07) * 0.22 + Math.sin(z * 0.17 - x * 0.11) * 0.2 + Math.sin((x + z) * 0.43) * 0.07;
  h += n * Math.min(1, Math.max(0, (h + 0.5) / 3));
  // the cove lagoon is a calm, shallow bowl
  const cl = Math.hypot(x - 2, z + 36);
  if (cl < 9) h -= (1 - cl / 9) * 0.6;
  // Skull Rock cave floor is levelled (the dome sits on it)
  const cv = Math.hypot(x + 35, z - 8);
  if (cv < 10) { const w = cv < 7.6 ? 1 : 1 - (cv - 7.6) / 2.4; h = h + (2.1 - h) * w * w * (3 - 2 * w); }
  return Math.max(SEA_FLOOR, h);
}

export function normalAt(x, z) {
  const e = 0.4;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  const nx = -hx, ny = 2 * e, nz = -hz;
  const l = Math.hypot(nx, ny, nz);
  return { x: nx / l, y: ny / l, z: nz / l };
}

export const WORLD = { minX: -64, maxX: 76, minZ: -60, maxZ: 60, sea: SEA_FLOOR };
