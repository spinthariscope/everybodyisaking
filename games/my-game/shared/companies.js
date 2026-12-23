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
export const banner = () => ({ order: 0, style: 0, spot: null, flight: null });

export function recall(s) {
  s.banner.spot = s.banner.flight = null;
  s.banner.order = 0;
}
