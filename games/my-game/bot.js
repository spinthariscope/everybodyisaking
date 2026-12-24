import { sites, nextSite } from './shared/adventure.js';
// A second crown for solo play. Cross by the bridge and prioritize rescues.
export default {
  mount(api) {
    api.on('state', ({ units, crowns, wave, world }) => {
      const self = crowns.find((c) => c[0] === api.me);
      if (!self) return;
      const me = units.find((u) => u[1] === self[1] && u[2] === 'king');
      if (!me?.[7]) return;
      if (wave === 1 && !self[3]) api.send('decree', 2);
      const dist = (u) => Math.hypot(u[3] - me[3], u[4] - me[4]);
      const save = units.find((u) => u[2] === 'king' && !u[7]);
      const stage = world ? nextSite(world.stages, self[1] % 2 ? 1 : -1) : 0;
      const goal = sites[stage];
      const foe = units
        .filter(
          (u) =>
            u[1] === -1 &&
            (!world || world.practice || dist(u) < 18 || Math.hypot(u[3] - goal.x, u[4] - goal.z) < 17),
        )
        .sort((a, b) => dist(a) - dist(b))[0];
      const dropped = world?.armies?.find(
        (g) => g.order === 'dropped' && Math.hypot(me[3] - g.x, me[4] - g.z) < 18,
      );
      const target =
        save ||
        (dropped ? [0, 0, 'flag', dropped.x, dropped.z] : null) ||
        foe ||
        (world && stage ? [0, 0, 'road', goal.x, goal.z] : null);
      const banner = self[5];
      if ((save || !foe) && banner.planted) api.send('recall');
      else if (
        !save &&
        foe &&
        !banner.flying &&
        dist(target) < 14 &&
        (!banner.planted || Math.hypot(target[3] - banner.x, target[4] - banner.z) > 9)
      )
        api.send('throw', { x: target[3], z: target[4] });
      let x = 0,
        z = 0;
      if (target && dist(target) > 1.8) {
        x = target[3] - me[3];
        z = target[4] - me[4];
        if (Math.sign(me[4]) !== Math.sign(target[4]) || Math.abs(me[4]) < 5) {
          x = -me[3];
          if (Math.abs(x) > 1.8 && Math.abs(me[4]) > 5) z = 0;
        }
      }
      const len = Math.hypot(x, z) || 1;
      api.send('input', { x: x / len, z: z / len, attack: !save && !!target && dist(target) < 3 });
    });
    return { destroy() {} };
  },
};
