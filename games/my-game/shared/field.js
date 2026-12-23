// World units are metres. North (toward the castle) is negative Z.
export const kingSpeed = 6.7;
export const orders = ['Follow', 'Charge', 'Hold', 'Defend', 'Retreat'];
export const kingdoms = [
  ['Azure', '#2266ef', 'diamond'],
  ['Rose', '#ef3865', 'heart'],
  ['Violet', '#9543ed', 'star'],
  ['Sun', '#fa9416', 'sun'],
];
export const catapult = { x: 4.6, z: 8.5 };
export const span = 5,
  halfWidth = 2.55;
export const wet = (x, z) => Math.abs(z) < span && Math.abs(x) > halfWidth;
export function ground(x, z) {
  const bank = Math.max(0, Math.abs(z) - span);
  const slope = Math.min(1, bank / 6);
  return (
    slope *
      (0.17 * Math.sin(x * 0.7 + z * 0.25) +
        0.15 * Math.cos(x * 0.56 - z * 0.38) +
        Math.max(0, Math.abs(x) - 7) * 0.14) +
    2.2 * Math.exp(-(((z - 16) / 6) ** 2)) * slope +
    Math.min(3, Math.max(0, -z - 16) * 0.2)
  );
}
export function height(x, z) {
  if (Math.abs(z) >= span) return ground(x, z);
  return wet(x, z) ? -0.84 : 0.4 * Math.cos((z * Math.PI) / (2 * span));
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
