import { defineGame, clamp, isNum } from '../../server/kit/index.js';
import { kingSpeed, orders, wet, catapult, distance, span } from './shared/field.js';

const rnd = (x) => Math.round(x * 100) / 100;
const point = ({ x, z }) => ({ x, z });
const living = (u) => u.hp > 0;
const nearest = (u, list) => {
  let best,
    d = Infinity;
  for (const v of list) {
    const r = distance(u, v);
    if (living(v) && r < d) {
      best = v;
      d = r;
    }
  }
  return best;
};

export default defineGame({
  id: 'my-game',
  name: 'Everybody Is a King',
  description:
    'Cross the Greenlands with your own little army. Break the blockade and topple the Black Knight together.',
  minPlayers: 1,
  maxPlayers: 4,
  tickRate: 20,
  resultsSeconds: 8,
  settings: { gentle: { label: 'Little Kings • half damage and automatic rescues', default: false } },
  scoreboard: [
    { key: 'foes', label: 'Foes defeated' },
    { key: 'saves', label: 'Crowns rescued' },
    { key: 'flights', label: 'Catapult trips' },
  ],
  controls: [
    ['WASD', 'Move'],
    ['1–5', 'Army orders'],
    ['Space', 'Swing sword'],
    ['E', 'Launch nearby allies'],
    ['V', 'Change view'],
  ],
  create(ctx) {
    const squads = new Map(),
      enemies = [];
    let serial = 0,
      nextLaunch = 0,
      wave = 0,
      rally = 0,
      peak = 0,
      ended = false;
    let effects = [];
    const unit = (slot, kind, x, z, max) => ({
      id: ++serial,
      slot,
      kind,
      x,
      z,
      hp: max,
      max,
      y: 0,
      vy: 0,
      vx: 0,
      vz: 0,
      face: slot < 0 ? Math.PI : 0,
      ready: 0,
      swing: 0,
      hurt: 0,
      wind: 0,
      safe: 0,
    });

    function recruit(s, n) {
      for (let i = 0; i < n; ++i) {
        const j = s.troops.length;
        const [dx, dz] = [
          [-1.6, 1.4],
          [0, 1.7],
          [1.6, 1.4],
          [-0.9, 3.05],
          [0.9, 3.05],
          [-2.4, 3],
          [2.4, 3],
        ][j];
        const a = unit(
          s.k.slot,
          j === 3 || j === 4 ? 'bow' : 'guard',
          s.k.x + dx,
          s.k.z + dz,
          j === 3 || j === 4 ? 33 : 46,
        );
        Object.assign(a, { dx, dz });
        s.troops.push(a);
      }
    }

    function join(p) {
      if (squads.has(p.id)) {
        squads.get(p.id).active = true;
        return;
      }
      const slot = [0, 1, 2, 3].find((i) => ![...squads.values()].some((s) => s.active && s.k.slot === i));
      if (slot === undefined) return;
      for (const [id, s] of squads) if (s.k.slot === slot) squads.delete(id);
      const k = unit(slot, 'king', [-2.05, 2.05, -6.3, 6.3][slot], wave === 2 ? -9 : 18 + (slot > 1 ? 3 : 0), 100);
      const s = { id: p.id, active: true, k, troops: [], order: 0, input: {}, until: 0, save: 0, bonus: 0 };
      squads.set(p.id, s);
      recruit(s, 5);
      const count = [...squads.values()].filter((s) => s.active).length;
      if (count > peak && wave === 0) {
        for (let i = 0; i < (peak ? 4 : 6); i++) {
          const j = enemies.length;
          enemies.push(unit(-1, 'bandit', ((j % 5) - 2) * 1.8, -9 - 2.3 * Math.floor(j / 5), 42));
        }
      }
      peak = Math.max(peak, count);
    }

    function launch(s) {
      if (ctx.time < nextLaunch || distance(s.k, catapult) > 3.1 || s.k.y > 0) return;
      nextLaunch = ctx.time + 5;
      effects.push(['launch']);
      for (const a of squads.values()) {
        if (!a.active) continue;
        for (const u of [a.k, ...a.troops]) {
          if (!living(u) || distance(u, catapult) > 3.7 || u.y > 0) continue;
          if (u === a.k) ctx.addStat(a.id, 'flights', 1);
          u.vx = -u.x * 0.6 + Math.sin(u.id) * 1.8;
          u.vz = -12.8;
          u.vy = 16;
          u.y = 0.01;
        }
      }
    }

    function message(p, type, d) {
      const s = squads.get(p.id);
      if (ended || !s?.active || !living(s.k)) return;
      if (type === 'input' && isNum(d?.x) && isNum(d?.z)) {
        s.input = { x: clamp(d.x, -1, 1), z: clamp(d.z, -1, 1), attack: d.attack === true };
        s.until = ctx.time + 0.48;
      }
      if (type === 'order' && Number.isInteger(d) && orders[d]) {
        s.order = d;
        s.hold = point(s.k);
        s.called = ctx.time;
      }
      if (type === 'launch') launch(s);
      if (type === 'decree' && wave === 1 && !s.bonus && [1, 2, 3].includes(d)) {
        s.bonus = d;
        if (d === 1) recruit(s, 2);
        if (d === 3) for (const u of [s.k, ...s.troops].filter(living)) u.hp = u.max = Math.ceil(u.max * 1.5);
      }
    }

    function damage(from, to, n, push = 0) {
      if (!living(to) || to.safe > ctx.time || to.y > 1) return;
      to.hp = Math.max(0, to.hp - n * (from.slot === -1 && ctx.settings.gentle ? 0.5 : 1));
      to.hurt = ctx.time + 0.16;
      if (push && living(to)) {
        const m = push / Math.max(0.1, distance(from, to));
        to.vx = (to.x - from.x) * m;
        to.vz = (to.z - from.z) * m;
        to.vy = push * 0.53;
        to.y = 0.01;
      }
      if (!living(to)) {
        effects.push(['fall', rnd(to.x), rnd(to.z), to.slot]);
        if (from.slot >= 0) {
          const owner = [...squads.values()].find((s) => s.k.slot === from.slot);
          if (owner) ctx.addStat(owner.id, 'foes', 1);
        }
        to.fell = ctx.time;
        to.y = to.vy = to.vx = to.vz = 0;
      }
    }

    function stepTo(u, target, speed, dt, navigate = true) {
      let { x, z } = target;
      // Route ordinary walkers via the bridge entrance. A launch can ignore this.
      if (navigate && !wet(u.x, u.z)) {
        const sign = Math.sign(u.z);
        if (Math.abs(u.z) >= span && z * sign < span && Math.abs(u.x) > 2) {
          x = Math.sign(u.x) * 1.45;
          z = sign * (span + 0.8);
        } else if (Math.abs(u.z) < span || (Math.abs(z) < span && !wet(x, z)) || z * sign < 0) {
          x = clamp(x, -1.85, 1.85);
        }
      }
      const dx = x - u.x,
        dz = z - u.z,
        d = Math.hypot(dx, dz);
      if (d < 0.08) return;
      const m = Math.min(1, (dt * speed * (wet(u.x, u.z) ? 0.42 : 1)) / d);
      u.x += dx * m;
      u.z += dz * m;
      u.face = Math.atan2(-dx, -dz);
    }

    function attack(u, v, n, cool, push = 0) {
      u.face = Math.atan2(u.x - v.x, u.z - v.z);
      if (u.ready > ctx.time) return;
      u.ready = ctx.time + cool;
      u.swing = ctx.time + 0.26;
      if (u.kind === 'bow') effects.push(['arrow', rnd(u.x), rnd(u.z), rnd(v.x), rnd(v.z)]);
      damage(u, v, n, push);
    }

    function kingTurn(s, friends, dt) {
      const { k, input } = s;
      if (!living(k)) {
        const rescuer = friends.find((a) => living(a.k) && a.k.y === 0 && distance(k, a.k) < 2.6);
        s.save = rescuer ? s.save + dt : 0;
        if (s.save >= 1.25 || (ctx.settings.gentle && ctx.time - k.fell > 4)) {
          k.hp = 65;
          k.safe = ctx.time + 3;
          s.save = 0;
          s.order = 0;
          if (rescuer) ctx.addStat(rescuer.id, 'saves', 1);
          effects.push(['rescue', k.slot]);
        }
        return;
      }
      if (k.y > 0 || ctx.time > s.until) return;
      stepTo(k, { x: k.x + input.x, z: k.z + input.z }, kingSpeed, dt, false);
      if (input.attack && k.ready <= ctx.time) {
        const v = nearest(k, enemies);
        if (v && distance(k, v) < 3.1) attack(k, v, s.bonus === 2 ? 32 : 21, 0.48, v.kind === 'boss' ? 0 : 3.5);
        else {
          k.swing = ctx.time + 0.26;
          k.ready = ctx.time + 0.4;
        }
      }
    }

    function soldiers(s, dt) {
      const { k } = s;
      const order = living(k) ? s.order : 3;
      const line = order === 2 ? s.hold : k;
      const force = s.troops.filter(living);
      let regrouped = true;
      for (const [i, u] of force.entries()) {
        if (u.y > 0) {
          regrouped = false;
          continue;
        }
        const v = nearest(u, enemies),
          bow = u.kind === 'bow',
          angle = (i * 2 * Math.PI) / force.length;
        const dest =
          order === 3
            ? { x: k.x + Math.sin(angle) * 1.8, z: k.z + Math.cos(angle) * 1.8 }
            : { x: line.x + u.dx, z: line.z + u.dz };
        if (distance(u, dest) > 1.5) regrouped = false;
        const range = bow ? 8.7 : 1.52;
        const engage =
          v &&
          order !== 4 &&
          (order === 1 || (distance(v, line) < (order === 0 ? 8 : bow ? 8 : 3.3) && distance(u, line) < 10));
        if (engage && distance(u, v) < range + (v.kind === 'boss' ? 0.6 : 0)) {
          attack(u, v, (bow ? 9 : 8) * (s.bonus === 2 ? 1.5 : 1), bow ? 1.15 : 0.83);
        } else {
          stepTo(u, engage ? v : dest, order === 4 ? 10 : order === 1 ? 8 : 7.3, dt);
          if (!engage && distance(u, dest) < 0.25) u.face = order === 3 ? angle + Math.PI : 0;
        }
      }
      if (order === 4 && (regrouped || ctx.time - s.called > 5)) s.order = 0;
    }

    function enemyTurn(u, allies, dt) {
      const v = nearest(u, allies);
      if (!v || u.y > 0) return;
      const d = distance(u, v);
      if (u.kind === 'boss') {
        if (u.wind) {
          if (ctx.time >= u.wind) {
            for (const a of allies) if (distance(u, a) < 4.4) damage(u, a, 18, 8.8);
            effects.push(['slam', rnd(u.x), rnd(u.z)]);
            u.wind = 0;
            u.swing = ctx.time + 0.3;
            u.ready = ctx.time + 2.15;
          }
        } else if (d < 3.4 && ctx.time >= u.ready) u.wind = ctx.time + 1;
        else if (d > 1.9) stepTo(u, v, 3.7, dt);
      } else if (d < 1.55) attack(u, v, 9, 1.12);
      else if (d < 8 || u.alert) {
        u.alert = true;
        stepTo(u, v, 3.5, dt);
      }
    }

    function physics(units, dt) {
      for (const u of units) {
        if (u.y > 0) {
          u.x += u.vx * dt;
          u.z += u.vz * dt;
          u.vy -= 20 * dt;
          u.y = Math.max(0, u.y + u.vy * dt);
          if (!u.y) effects.push(['land', rnd(u.x), rnd(u.z)]);
        }
      }
      for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (a.y || !living(a)) continue;
        for (let j = 0; j < i; j++) {
          const b = units[j];
          if (b.y || !living(b)) continue;
          const d = distance(a, b),
            r = a.kind === 'boss' || b.kind === 'boss' ? 1.45 : 0.87;
          if (d >= r) continue;
          const f = ((r - d) * 0.42) / (d || 1);
          const x = (d ? a.x - b.x : 1) * f,
            z = (a.z - b.z) * f;
          a.x += x;
          a.z += z;
          b.x -= x;
          b.z -= z;
        }
      }
      for (const u of units) {
        u.x = clamp(u.x, -14, 14);
        u.z = clamp(u.z, -23, 26);
      }
    }

    const pack = (u) => [
      u.id,
      u.slot,
      u.kind,
      rnd(u.x),
      rnd(u.z),
      rnd(u.y),
      rnd(u.face),
      Math.ceil(u.hp),
      u.max,
      +(u.swing > ctx.time),
      +(u.hurt > ctx.time),
      +(u.wind > ctx.time),
    ];
    function tick(dt) {
      if (ended) return;
      const friends = [...squads.values()].filter((s) => s.active);
      if (!friends.length) return;
      for (const s of friends) kingTurn(s, friends, dt);
      for (const s of friends) soldiers(s, dt);
      const allies = friends.flatMap((s) => [s.k, ...s.troops]).filter(living);
      for (const u of enemies) if (living(u)) enemyTurn(u, allies, dt);
      physics([...allies, ...enemies.filter(living)], dt);
      const fallen = friends.every((s) => !living(s.k));
      let result;
      if (fallen && !ctx.settings.gentle) result = 'The crowns have fallen';
      else if (wave === 0 && !enemies.some(living)) {
        wave = 1;
        rally = ctx.time + 22;
        for (const s of friends)
          if (living(s.k)) {
            s.k.hp = 100;
            s.order = 0;
          }
      } else if (wave === 1 && (ctx.time >= rally || friends.every((s) => s.bonus || !living(s.k)))) {
        for (const s of friends)
          if (!s.bonus) {
            s.bonus = 1;
            recruit(s, 2);
          }
        wave = 2;
        enemies.push(unit(-1, 'boss', 0, -21, 340 * friends.length + 55));
      } else if (wave === 2 && !enemies.some(living)) result = 'The Greenlands are free!';
      const units = [...friends.flatMap((s) => [s.k, ...s.troops.filter(living)]), ...enemies.filter(living)];
      ctx.broadcast('state', {
        wave,
        rally: Math.max(0, Math.ceil(rally - ctx.time)),
        reload: Math.max(0, Math.ceil(nextLaunch - ctx.time)),
        crowns: friends.map((s) => [s.id, s.k.slot, s.order, s.bonus, rnd(s.save / 1.25)]),
        units: units.map(pack),
        effects,
      });
      effects = [];
      if (result) {
        ended = true;
        ctx.endMatch({ text: result });
      }
    }
    return {
      onPlayerJoin: join,
      onPlayerLeave(p) {
        const s = squads.get(p.id);
        if (s) s.active = false;
      },
      onMessage: message,
      tick,
    };
  },
});
