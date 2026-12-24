export const standards = [
  { name: 'Fortress', perk: 'Take 25% less damage', mark: 0 },
  { name: 'Valor', perk: 'Deal 25% more damage', mark: 2 },
  { name: 'Swift', perk: 'Troops move 25% faster', mark: 1 },
];
export const classes = {
  knight: { name: 'Knight', hp: 85, role: 'Draws attacks and blocks damage' },
  wizard: { name: 'Wizard', hp: 36, role: 'Hurls explosive fireballs' },
  jester: { name: 'Jester', hp: 52, role: 'Flips into a hammer smash' },
  chef: { name: 'Chef', hp: 46, role: 'Tosses healing bread • never attacks' },
  cheese: { name: 'Cheesemonger', hp: 48, role: 'Rolls cheese through both armies' },
};
export const chests = [
  { x: -5, z: 13 },
  { x: 7, z: -9 },
];
export const tradeRange = 5;
export const radius = [5, 11, 6];
export const throwRange = 15;
export const prices = { knight: 10, wizard: 15, jester: 15, chef: 20, cheese: 20, feast: 10 };
export const banner = () => ({ charge: false, regroup: 0, style: 0, spot: null, flight: null });

export function recall(s, now = 0) {
  s.banner.spot = s.banner.flight = null;
  s.banner.charge = false;
  s.banner.regroup = now + 1.25;
}
