// Emberfall Vale — procedural terrain dressing over the hand-placed map.
// A seeded scatter of pines, palms, rocks, flowers, houses and collectibles,
// plus the biome field that decides what the ground looks like anywhere.

import { WORLD, TOWNS, LANDMARKS, ROADS, RIVER, LAKE } from "./data.js";

// Small deterministic PRNG so the vale is the same vale every visit.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Smooth value noise for biome borders and ground mottling.
const GRID = 64;
const noiseGrid = (() => {
  const rng = makeRng(20261224);
  const g = new Float32Array(GRID * GRID);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return g;
})();
export function noise(x, y, scale = 900) {
  const gx = (x / scale) % (GRID - 1), gy = (y / scale) % (GRID - 1);
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => noiseGrid[((j % GRID) * GRID + (i % GRID))];
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
  const bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
  return top + (bot - top) * sy;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1));
  const ex = ax + dx * t - px, ey = ay + dy * t - py;
  return Math.hypot(ex, ey);
}
export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++)
    best = Math.min(best, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return best;
}
export const distToRoad = (x, y) =>
  Math.min(...ROADS.map((r) => distToPolyline(x, y, r)));
export const distToRiver = (x, y) => distToPolyline(x, y, RIVER);
export const inLake = (x, y) => {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
};

// Biome weights at a point: coast, meadow, pinewood, desert, snow.
export function biomeAt(x, y) {
  const n = noise(x, y, 1100) - 0.5;
  const desert = clamp01((x - 2900 + n * 700) / 650) * clamp01((y - 1500) / 700);
  const snow = clamp01((x - 3450 + n * 600) / 600) * clamp01((1500 - y) / 650)
    + clamp01((420 - y + n * 300) / 500) * 0.8;
  const pine = clamp01((y < 1750 ? (1750 - y) / 900 : 0) + (x > 2100 ? (x - 2100) / 1600 : 0) - 0.25 + n * 0.5);
  const coast = clamp01((520 - x + n * 350) / 420);
  const meadow = clamp01(1 - desert - snow - coast);
  return { coast, meadow, pine: clamp01(pine - desert - snow), desert, snow: clamp01(snow) };
}

export function isWater(x, y) {
  return inLake(x, y) || distToRiver(x, y) < 46 || x < 90 + noise(x, y, 500) * 130;
}

function clearOfPlaces(x, y, pad = 60) {
  for (const t of TOWNS) if (Math.hypot(x - t.x, y - t.y) < t.r * 0.92) return false;
  for (const l of LANDMARKS) if (Math.hypot(x - l.x, y - l.y) < 120 + pad) return false;
  return distToRoad(x, y) > 52 && !isWater(x, y);
}

export function buildWorld() {
  const rng = makeRng(987654321);
  const trees = [], rocks = [], flowers = [], tufts = [], shards = [], herbs = [];
  const houses = [], fences = [], campfires = [], lamps = [];

  // Forest and scrub: density follows the biome field.
  for (let i = 0; i < 5200; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    const b = biomeAt(x, y);
    const roll = rng();
    if (!clearOfPlaces(x, y)) continue;
    if (b.pine > 0.32 && roll < b.pine) trees.push({ x, y, kind: "pine", s: 0.8 + rng() * 0.7, hue: rng() });
    else if (b.desert > 0.45 && roll < 0.16) trees.push({ x, y, kind: "palm", s: 0.8 + rng() * 0.5, hue: rng() });
    else if (b.meadow > 0.4 && roll < 0.22) trees.push({ x, y, kind: "oak", s: 0.8 + rng() * 0.8, hue: rng() });
    else if (b.snow > 0.4 && roll < 0.3) trees.push({ x, y, kind: "frostpine", s: 0.8 + rng() * 0.6, hue: rng() });
  }
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!clearOfPlaces(x, y, 10)) continue;
    const b = biomeAt(x, y);
    if (rng() < 0.35 + b.snow * 0.5) rocks.push({ x, y, s: 0.5 + rng() * 1.3, rot: rng() * 6.28, snow: b.snow });
  }
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    const b = biomeAt(x, y);
    if (isWater(x, y) || distToRoad(x, y) < 34) continue;
    if (b.meadow > 0.35 && rng() < 0.75)
      flowers.push({ x, y, c: ["#f6d365", "#ef8fb5", "#ffffff", "#b49ae0"][Math.floor(rng() * 4)] });
    else if (rng() < 0.5) tufts.push({ x, y, s: 0.7 + rng() * 0.8, dry: b.desert });
  }

  // Houses ring each town green; a well, lamps and fences finish the square.
  for (const town of TOWNS) {
    for (let i = 0; i < town.houses; i++) {
      const a = (i / town.houses) * Math.PI * 2 + rng() * 0.35;
      const d = town.r * (0.52 + rng() * 0.34);
      houses.push({
        x: town.x + Math.cos(a) * d, y: town.y + Math.sin(a) * d * 0.82,
        w: 74 + rng() * 46, h: 58 + rng() * 30, roof: town.roof, wall: town.wall,
        flip: rng() < 0.5, chimney: rng() < 0.7, town: town.id,
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      lamps.push({ x: town.x + Math.cos(a) * town.r * 0.42, y: town.y + Math.sin(a) * town.r * 0.36 });
    }
    campfires.push({ x: town.x + 40, y: town.y + town.r * 0.55, town: town.id });
  }
  // Wayfarer campfires along the long roads: rest stops between towns.
  for (const [x, y] of [[1900, 1900], [2750, 2080], [900, 2050], [2500, 3050], [3200, 950]])
    campfires.push({ x: x + 90, y: y + 70, town: null });

  // Collectibles: 24 sun shards near landmarks and shores, 16 moonherbs.
  const shardSpots = [...LANDMARKS.map((l) => [l.x + 150, l.y + 120]),
    ...TOWNS.map((t) => [t.x - t.r * 0.7, t.y + t.r * 0.5]),
    [LAKE.x - 300, LAKE.y + 190], [LAKE.x + 360, LAKE.y - 120], [300, 1500],
    [4600, 3300], [2400, 500], [700, 3300], [4300, 1900], [1600, 700],
    [1100, 420], [3850, 3250]];
  shardSpots.slice(0, 24).forEach(([x, y], i) =>
    shards.push({ id: i, x: x + (rng() - 0.5) * 60, y: y + (rng() - 0.5) * 60, taken: false }));
  for (let i = 0; i < 16; i++) {
    let x, y, tries = 0;
    do { x = 300 + rng() * (WORLD.w - 600); y = 300 + rng() * (WORLD.h - 600); tries++; }
    while ((isWater(x, y) || distToRoad(x, y) < 40) && tries < 40);
    herbs.push({ id: i, x, y, taken: false });
  }

  // Collision circles: houses, landmark bases, big trees and rocks.
  const solids = [];
  for (const h of houses) solids.push({ x: h.x, y: h.y + 6, r: Math.max(h.w, h.h) * 0.46 });
  for (const l of LANDMARKS) if (l.kind !== "bridge") solids.push({ x: l.x, y: l.y, r: 62 });
  for (const t of trees) if (t.s > 1.05) solids.push({ x: t.x, y: t.y + 8, r: 15 * t.s });
  for (const r of rocks) if (r.s > 1.15) solids.push({ x: r.x, y: r.y, r: 22 * r.s });

  return { trees, rocks, flowers, tufts, shards, herbs, houses, fences, campfires, lamps, solids };
}

export function collide(world, p, radius = 18) {
  for (const s of world.solids) {
    const dx = p.x - s.x, dy = p.y - s.y;
    const d = Math.hypot(dx, dy), min = s.r + radius;
    if (d > 0.001 && d < min) { p.x = s.x + (dx / d) * min; p.y = s.y + (dy / d) * min; }
  }
  p.x = Math.max(40, Math.min(WORLD.w - 40, p.x));
  p.y = Math.max(40, Math.min(WORLD.h - 40, p.y));
}
