// A second crown for solo play. Cross by the bridge and prioritize rescues.
export default {
  mount(api) {
    api.on('state', ({ units, crowns, wave }) => {
      const self = crowns.find((c) => c[0] === api.me);
      if (!self) return;
      const me = units.find((u) => u[1] === self[1] && u[2] === 'king');
      if (!me?.[7]) return;
      if (wave === 1 && !self[3]) api.send('decree', 2);
      const dist = (u) => Math.hypot(u[3] - me[3], u[4] - me[4]);
      const save = units.find((u) => u[2] === 'king' && !u[7]);
      const target = save || units.filter((u) => u[1] === -1).sort((a, b) => dist(a) - dist(b))[0];
      const banner = self[5];
      if (save && banner.planted) api.send('recall');
      else if (
        !save &&
        target &&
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
