export const enemyTypes = {
  archer: { name: 'Archers', hp: 29, tip: 'Sidestep their arrows or rush the back row.' },
  shield: { name: 'Shield bearers', hp: 51, tip: 'Flank their shields or knock them off balance.' },
  bomber: { name: 'Bomb throwers', hp: 31, tip: 'Leave the orange circle before the fuse burns out.' },
  baron: { name: 'Baron Bonk', hp: 105, tip: 'Dodge his red hammer slam, then rush in.' },
  bandit: { name: 'Bandits', hp: 42, tip: 'Keep your Knights between you and their swords.' },
};
export const enemyOptions = [
  { value: 'mixed', label: 'Mixed • all enemy types' },
  ...Object.entries(enemyTypes).map(([value, e]) => ({ value, label: e.name })),
];
export const blastRadius = 3.15;
export const slamRadius = { baron: 3.6, boss: 4.4 };

export function formation(mode, extra) {
  if (mode === 'mixed')
    return extra
      ? ['shield', 'bandit', 'archer', 'bomber']
      : ['archer', 'shield', 'baron', 'bandit', 'bomber', 'bandit'];
  const size = mode === 'baron' ? 1 : mode === 'bandit' ? (extra ? 4 : 6) : extra ? 2 : 3;
  return Array(size).fill(mode);
}

export function blocksHit(unit, from) {
  if (unit.kind !== 'shield' || unit.y > 0) return false;
  const dx = from.x - unit.x,
    dz = from.z - unit.z;
  return -Math.sin(unit.face) * dx - Math.cos(unit.face) * dz > Math.hypot(dx, dz) * 0.4;
}
