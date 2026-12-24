// World coordinates are shared by the encounter triggers, roads and field map.
export const adventureBounds = { width: 30, north: -310 };
export const skirmishBounds = { width: 14, north: -23 };
export const camps = [
  { x: 4, z: -20 },
  { x: 4, z: -73 },
  { x: 4, z: -110 },
  { x: 4, z: -190 },
  { x: 4, z: -228 },
  { x: 4, z: -279 },
];
export const caches = [
  { x: -26, z: -32 },
  { x: -24, z: -60 },
  { x: 27, z: -41 },
  { x: 24, z: -64 },
  { x: -27, z: -128 },
  { x: 26, z: -151 },
  { x: -13, z: -182 },
  { x: 27, z: -238 },
  { x: -28, z: -270 },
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
  {
    name: 'Mushroom Marsh',
    x: -18,
    z: -145,
    army: ['bandit', 'bandit', 'shield', 'archer', 'bandit'],
    reserves: ['shield', 'bomber', 'bandit', 'archer'],
  },
  {
    name: 'Cheese Ridge',
    x: 18,
    z: -145,
    army: ['shield', 'shield', 'archer', 'archer'],
    reserves: ['bomber', 'shield', 'bomber', 'bandit'],
  },
  {
    name: 'Duke Dumpling',
    x: 0,
    z: -207,
    army: ['shield', 'bandit', 'shield', 'bandit'],
    reserves: ['shield', 'baron', 'shield'],
  },
  {
    name: 'Iron Gate',
    x: 0,
    z: -260,
    army: ['shield', 'archer', 'shield', 'bandit'],
    reserves: ['bandit', 'shield', 'bandit'],
  },
  { name: 'Black Knight', x: 0, z: -304, army: ['boss'] },
];
export const forts = [
  { name: 'Forge', x: -25, z: -69, gate: 0, perk: '+20% melee damage' },
  { name: 'Range', x: 25, z: -69, gate: 0, perk: 'Remove Bonk’s archers', target: 3, cut: 'archer' },
  { name: 'Infirmary', x: -25, z: -170, gate: 3, perk: 'Recover in 1 second' },
  { name: 'Powder Mill', x: 25, z: -170, gate: 3, perk: 'Remove Duke’s bombers', target: 6, cut: 'bomber' },
  { name: 'Barracks', x: -24, z: -242, gate: 6, perk: 'Remove gate shields', target: 7, cut: 'shield' },
  { name: 'Bell Tower', x: 24, z: -242, gate: 6, perk: 'Remove castle escort', target: 8, cut: 'escort' },
];
export const captureRadius = 4;
export const captureSeconds = 5;
export const roads = [
  [0, 23],
  [0, -22],
  [18, -40],
  [18, -54],
  [0, -72],
  [0, -113],
  [18, -135],
  [18, -163],
  [0, -188],
  [0, -305],
];
export function roadX(z) {
  for (let i = 1; i < roads.length; i++) {
    const [x, a] = roads[i - 1],
      [y, b] = roads[i];
    if (z >= b) return x + ((y - x) * (z - a)) / (b - a);
  }
  return 0;
}
export function hazardPositions(time) {
  return { log: -45 + (time % 5) * 3.4, angle: (time * 1.4) % (2 * Math.PI) };
}
export const passOpen = (stages) => stages[1] === 2 || stages[2] === 2;

export const wildOpen = (s) => s[4] === 2 || s[5] === 2;
export function campOpen(s, i) {
  return [s[0] === 2, passOpen(s), s[3] === 2, wildOpen(s), s[6] === 2, s[7] === 2][i];
}
export function available(s, i) {
  if (i === 0) return true;
  if (i <= 2) return s[0] === 2;
  if (i === 3) return passOpen(s);
  if (i <= 5) return s[3] === 2;
  if (i === 6) return wildOpen(s);
  return s[i - 1] === 2;
}
export function nextSite(stages, x) {
  if (stages[0] !== 2) return 0;
  if (!passOpen(stages)) return x > 0 ? 2 : 1;
  if (stages[3] !== 2) return 3;
  if (!wildOpen(stages)) return x > 0 ? 5 : 4;
  if (stages[6] !== 2) return 6;
  return stages[7] === 2 ? 8 : 7;
}
