// world.js — the island itself: terrain height, surface colours, and set dressing
// (trees, village houses, harbour boats, clouds, birds). All deterministic from a seed.
import { WORLD } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Terrain height in metres. Sea is y=0; the volcano cone, rolling hills, a flattened
// airfield shelf and a coast that falls into the sea. Runway area is forced flat.
export function terrainHeight(x, z) {
  const dIsland = Math.hypot(x, z * 0.92);
  const coast = 1 - smooth(WORLD.islandRadius * 0.72, WORLD.islandRadius, dIsland);
  if (coast <= 0) return -14;
  const v = WORLD.volcano;
  const dVolc = Math.hypot(x - v.x, z - v.z);
  const cone = v.peak * Math.pow(Math.max(0, 1 - dVolc / v.radius), 1.65);
  const hills = 46 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6)
    + 30 * Math.sin(x * 0.0042) * Math.sin(z * 0.0036 + 2.1)
    + 14 * Math.sin(x * 0.011 + z * 0.007);
  let h = (26 + hills + cone) * coast;
  // Rice-terrace shelf on the south-east slope: quantise into steps.
  const terraceMask = smooth(300, 900, x) * smooth(-200, 500, z) * (1 - smooth(1200, 1900, Math.hypot(x - 900, z - 700)));
  if (terraceMask > 0.02 && h > 8) {
    const stepped = Math.round(h / 13) * 13;
    h = h * (1 - terraceMask * 0.85) + stepped * terraceMask * 0.85;
  }
  // Airfield shelf: blend to a flat 18 m around the runway and village.
  const r = WORLD.runway;
  const dField = Math.hypot(x - r.x, (z - r.z) * 0.55);
  const flat = 1 - smooth(320, 780, dField);
  h = h * (1 - flat) + 18 * flat;
  return h;
}

export function isRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.width / 2 && Math.abs(z - r.z) <= r.length / 2;
}
export const runwayAltitude = () => 18;

// Surface colour for a terrain cell, by height, slope and place. Terrace bands
// alternate flooded green / gold; the cone goes forest → rock → ash near the crater.
export function surfaceColour(x, z, h, slope, ambient) {
  let rgb;
  if (h < 1.5) rgb = [232, 214, 160];                                   // sand
  else if (h > 470) rgb = [104, 96, 96];                                // ash
  else if (h > 330) rgb = [96, 88, 80];                                 // bare rock
  else if (slope > 0.85) rgb = [110, 102, 88];
  else {
    const terrace = x > 250 && z > -100 && Math.hypot(x - 900, z - 700) < 1250 && h > 20 && h < 190;
    if (terrace) {
      const band = Math.floor(h / 13) % 3;
      rgb = band === 0 ? [86, 168, 92] : band === 1 ? [124, 196, 96] : [196, 186, 92];
    } else {
      const patch = Math.sin(x * 0.006) * Math.cos(z * 0.005) > 0.25;
      rgb = patch ? [74, 140, 70] : [52, 116, 62];                      // fields / forest
      if (h < 30) rgb = [96, 164, 84];                                  // coastal plain
    }
  }
  const shade = clamp(ambient * (1 - slope * 0.16), 0.45, 1.08);
  return `rgb(${rgb.map((c) => Math.round(clamp(c * shade, 0, 255))).join(',')})`;
}

// --- set dressing, built once -------------------------------------------------
export function buildDressing(seed = 7) {
  const rng = makeRng(seed);
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 520; i++) {
    const x = (rng() - 0.5) * 4400, z = (rng() - 0.5) * 4400;
    const h = terrainHeight(x, z);
    if (h < 6 || h > 330 || isRunway(x, z)) continue;
    if (Math.hypot(x - WORLD.village.x, z - WORLD.village.z) < 260) continue;
    trees.push({ x, z, y: h, s: 0.8 + rng() * 0.9, palm: h < 34 });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2, d = 40 + rng() * 300;
    const x = WORLD.village.x + Math.cos(a) * d, z = WORLD.village.z + Math.sin(a) * d * 0.8;
    if (isRunway(x, z)) continue;
    houses.push({ x, z, y: terrainHeight(x, z), w: 16 + rng() * 14, h: 9 + rng() * 8,
      rot: rng() * Math.PI, roof: ['#b5522e', '#8c4a2f', '#c46a35', '#7a5a3a'][i % 4] });
  }
  const boats = [];
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2, d = 2350 + rng() * 700;
    boats.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, rot: rng() * Math.PI * 2, s: 0.8 + rng() });
  }
  const clouds = [];
  for (let i = 0; i < 34; i++) {
    clouds.push({ x: (rng() - 0.5) * 7000, y: 620 + rng() * 420, z: (rng() - 0.5) * 7000,
      s: 130 + rng() * 240, puffs: 4 + Math.floor(rng() * 4), seed: rng() * 10 });
  }
  return { trees, houses, boats, clouds };
}
