// World coordinates are shared by the encounter triggers, roads and field map.
export const adventureBounds = { width: 30, north: -118 };
export const skirmishBounds = { width: 14, north: -23 };
export const camps = [
  { x: 4, z: -20 },
  { x: 4, z: -73 },
];
export const caches = [
  { x: -26, z: -32 },
  { x: -24, z: -60 },
  { x: 27, z: -41 },
  { x: 24, z: -64 },
];
export const prisoner = { x: 26, z: -55 };
export const mill = { x: 20, z: -46 };
export const sites = [
  { name: 'Bandit Bridge', x: 0, z: -10 },
  {
    name: 'Whispering Woods',
    x: -18,
    z: -47,
    reserves: ['bandit', 'shield', 'bandit', 'bandit', 'archer'],
    army: ['archer', 'bandit', 'shield', 'archer', 'bandit'],
  },
  {
    name: 'Windmill Village',
    x: 18,
    z: -47,
    reserves: ['shield', 'bomber', 'shield', 'bomber'],
    army: ['bomber', 'shield', 'bandit', 'bomber', 'bandit'],
  },
  {
    name: 'Bonk’s Camp',
    x: 0,
    z: -87,
    army: ['shield', 'shield', 'bandit', 'archer', 'bomber'],
    reserves: ['shield', 'baron', 'shield', 'archer', 'bomber'],
  },
  { name: 'Black Knight', x: 0, z: -112, army: ['boss'] },
];
export function roadX(z) {
  return 18 * Math.max(0, Math.min(1, (-z - 22) / 18, (z + 72) / 18));
}
export function hazardPositions(time) {
  return { log: -45 + (time % 5) * 3.4, angle: (time * 1.4) % (2 * Math.PI) };
}
export const passOpen = (stages) => stages[1] === 2 || stages[2] === 2;
export function nextSite(stages, x) {
  if (stages[0] !== 2) return 0;
  if (!passOpen(stages)) return x > 0 ? 2 : 1;
  return stages[3] === 2 ? 4 : 3;
}
