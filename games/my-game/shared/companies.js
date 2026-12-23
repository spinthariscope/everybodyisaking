// Banner indices persist when a captain falls. Slot zero always belongs to the king.
export const standards = [
  { name: 'Fortress', perk: 'Take 25% less damage', mark: 0 },
  { name: 'Valor', perk: 'Deal 25% more damage', mark: 2 },
  { name: 'Fortune', perk: 'Bring home double gold', mark: 1 },
];
export const classes = {
  knight: { name: 'Knight', hp: 85, role: 'Draws attacks and blocks damage' },
  wizard: { name: 'Wizard', hp: 36, role: 'Hurls explosive fireballs' },
  jester: { name: 'Jester', hp: 52, role: 'Flips into a hammer smash' },
  chef: { name: 'Chef', hp: 46, role: 'Tosses healing bread • never attacks' },
  cheese: { name: 'Cheesemonger', hp: 48, role: 'Rolls cheese through both armies' },
};
export const piles = [
  [-5, 14],
  [5, 14],
  [-6, 7],
  [7, 9],
  [-7, -9],
  [7, -10],
];
export const radius = [5, 11, 8];
export const throwRange = 15;
export const prices = { knight: 10, cheese: 20 };
export const banner = (id, captain) => ({ id, captain, order: 0, style: id, spot: null, flight: null });

export function disband(s, id) {
  if (!id) return;
  for (const u of s.troops) if (u.flag === id) u.flag = 0;
  s.flags = s.flags.filter((b) => b.id !== id);
  if (s.selected === id) s.selected = 0;
}

export function promote(s, u) {
  const id = [1, 2].find((i) => !s.flags.some((b) => b.id === i));
  if (!id || !u?.hp || s.flags.some((b) => b.captain === u.id)) return;
  s.flags.push(banner(id, u.id));
  u.flag = id;
  s.selected = id;
}

export function recall(s) {
  for (const b of s.flags) {
    b.spot = b.flight = null;
    b.order = 0;
  }
}
