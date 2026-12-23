import {
  banner,
  classes,
  standards,
  piles,
  radius,
  throwRange,
  prices,
  disband,
  promote,
  recall,
} from './shared/companies.js';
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
  settings: {
    showcase: { label: 'Playtest • all five classes', default: true },
    gentle: { label: 'Little Kings • half damage and automatic rescues', default: false },
  },
  scoreboard: [
    { key: 'foes', label: 'Foes defeated' },
    { key: 'saves', label: 'Crowns rescued' },
    { key: 'flights', label: 'Catapult trips' },
  ],
  controls: [
    ['WASD', 'Move'],
    ['1–3', 'Guard / Attack / Gather'],
    ['Q / right click', 'Plant or retrieve / throw banner'],
    ['B / M', 'Cycle banners / manage squads and shop'],
    ['R', 'Recall all banners'],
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
    const stock = piles.map(() => 12);
    const showcase = ctx.settings.showcase !== false;
    const special = showcase || Math.random() < 0.2;
    const wheels = [],
      meals = [];
    const flagOf = (s) => s.flags.find((b) => b.id === s.selected);
    const captain = (s, b) => (b.id ? s.troops.find((t) => t.id === b.captain) : s.k);
    const base = (s, b) => b.spot || captain(s, b);
    const location = (s, b) => {
      if (!b.flight) return { ...point(base(s, b)), air: b.spot ? 0 : captain(s, b).y };
      const { x, z, start } = b.flight,
        t = clamp((ctx.time - start) / 0.55, 0, 1);
      return { x: x + (b.spot.x - x) * t, z: z + (b.spot.z - z) * t, air: Math.sin(Math.PI * t) * 4 };
    };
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

    function recruit(s, kind, flag = 0) {
      const [dx, dz] = [
        [-1.7, 1.5],
        [-0.85, 3.1],
        [0, 1.65],
        [0.85, 3.1],
        [1.7, 1.5],
        [-2.6, 3],
        [2.6, 3],
        [0, 4.2],
      ][s.troops.length];
      const u = unit(s.k.slot, kind, s.k.x + dx, s.k.z + dz, classes[kind].hp);
      Object.assign(u, { dx, dz, flag, cargo: 0 });
      s.troops.push(u);
    }
    function reinforcements(s) {
      recruit(s, 'knight');
      recruit(s, 'knight');
    }

    function join(p) {
      if (squads.has(p.id)) {
        squads.get(p.id).active = true;
        return;
      }
      const slot = [0, 1, 2, 3].find((i) => ![...squads.values()].some((s) => s.active && s.k.slot === i));
      if (slot === undefined) return;
      for (const [id, s] of squads) if (s.k.slot === slot) squads.delete(id);
      const k = unit(
        slot,
        'king',
        [-2.05, 2.05, -6.3, 6.3][slot],
        wave === 2 ? -9 : 18 + (slot > 1 ? 3 : 0),
        100,
      );
      const s = {
        id: p.id,
        active: true,
        k,
        troops: [],
        flags: [banner(0, k.id)],
        selected: 0,
        gold: 0,
        hired: false,
        input: {},
        until: 0,
        save: 0,
        bonus: 0,
      };
      squads.set(p.id, s);
      for (const kind of ['knight', 'wizard', 'jester', 'chef', showcase ? 'cheese' : 'knight'])
        recruit(s, kind);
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
      const b = flagOf(s);
      if (type === 'order' && Number.isInteger(d) && orders[d]) b.order = d;
      if (type === 'select' && s.flags.some((f) => f.id === d)) s.selected = d;
      if (type === 'style' && Number.isInteger(d) && standards[d]) b.style = d;
      if (type === 'recall') recall(s);
      if (type === 'plant' && !b.flight) b.spot = b.spot ? null : point(s.k);
      if (type === 'throw' && !b.flight && isNum(d?.x) && isNum(d?.z)) {
        const x = clamp(d.x, -14, 14),
          z = clamp(d.z, -23, 26);
        const scale = Math.min(1, throwRange / (Math.hypot(x - s.k.x, z - s.k.z) || 1));
        b.flight = { ...point(base(s, b)), start: ctx.time };
        b.spot = { x: s.k.x + (x - s.k.x) * scale, z: s.k.z + (z - s.k.z) * scale };
      }
      if (type === 'promote' || type === 'assign') {
        const u = s.troops.find((t) => t.id === d && living(t));
        if (u && !s.flags.some((f) => f.captain === d)) {
          if (type === 'promote') promote(s, u);
          else u.flag = b.id;
        }
      }
      if (type === 'disband') disband(s, b.id);
      if (
        type === 'buy' &&
        !s.hired &&
        (d === 'knight' || (d === 'cheese' && special)) &&
        s.gold >= prices[d]
      ) {
        s.gold -= prices[d];
        s.hired = true;
        recruit(s, d, b.id);
        effects.push(['hire', s.k.x, s.k.z]);
      }
      if (type === 'launch') launch(s);
      if (type === 'decree' && wave === 1 && !s.bonus && [1, 2, 3].includes(d)) {
        s.bonus = d;
        if (d === 1) reinforcements(s);
        if (d === 3) for (const u of [s.k, ...s.troops].filter(living)) u.hp = u.max = Math.ceil(u.max * 1.5);
      }
    }

    function damage(from, to, n, push = 0) {
      if (!living(to) || to.safe > ctx.time || to.y > 1) return;
      if (to.kind === 'knight') n *= 0.65;
      if (to.fortified) n *= 0.75;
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
          recall(s);
          if (rescuer) ctx.addStat(rescuer.id, 'saves', 1);
          effects.push(['rescue', k.slot]);
        }
        return;
      }
      if (k.y > 0 || ctx.time > s.until) return;
      stepTo(k, { x: k.x + input.x, z: k.z + input.z }, kingSpeed, dt, false);
      if (input.attack && k.ready <= ctx.time) {
        const v = nearest(k, enemies);
        if (v && distance(k, v) < 3.1)
          attack(k, v, s.bonus === 2 ? 32 : 21, 0.48, v.kind === 'boss' ? 0 : 3.5);
        else {
          k.swing = ctx.time + 0.26;
          k.ready = ctx.time + 0.4;
        }
      }
    }

    function gather(s, u, anchor, style, dt) {
      if (u.cargo) {
        if (distance(u, anchor) > 1.1) stepTo(u, anchor, 7, dt);
        else {
          s.gold += u.cargo;
          u.cargo = 0;
          effects.push(['coin', rnd(u.x), rnd(u.z)]);
        }
        return true;
      }
      let best = -1,
        d = Infinity;
      for (const [i, [x, z]] of piles.entries()) {
        const r = distance(u, { x, z });
        if (stock[i] && distance(anchor, { x, z }) <= radius[2] && r < d) {
          best = i;
          d = r;
        }
      }
      if (best < 0) return false;
      const [x, z] = piles[best];
      if (d > 1.1) stepTo(u, { x, z }, 6, dt);
      else if (ctx.time >= u.ready) {
        stock[best]--;
        u.cargo = style === 2 ? 10 : 5;
        u.swing = ctx.time + 0.3;
        u.ready = ctx.time + 1.3;
      }
      return true;
    }

    function heal(u, allies) {
      if (ctx.time < u.ready) return;
      let target,
        urgency = 1;
      for (const a of allies) {
        if (!living(a) || distance(a, u) > 9 || a.hp >= a.max || a.hp / a.max >= urgency) continue;
        target = a;
        urgency = a.hp / a.max;
      }
      if (!target) return;
      u.swing = ctx.time + 0.32;
      u.ready = ctx.time + 1.6;
      u.face = Math.atan2(u.x - target.x, u.z - target.z);
      meals.push({ target, at: ctx.time + 0.42 });
      effects.push(['bread', rnd(u.x), rnd(u.z), rnd(target.x), rnd(target.z)]);
    }

    function fight(u, v, power) {
      if (u.ready > ctx.time) return;
      u.face = Math.atan2(u.x - v.x, u.z - v.z);
      if (u.kind === 'knight') return attack(u, v, 9 * power, 0.82);
      u.swing = ctx.time + 0.36;
      if (u.kind === 'wizard') {
        u.ready = ctx.time + 1.25;
        effects.push(['fire', rnd(u.x), rnd(u.z), rnd(v.x), rnd(v.z)]);
        for (const e of enemies) if (distance(e, v) < 2.25) damage(u, e, (e === v ? 15 : 6) * power);
      } else if (u.kind === 'jester') {
        u.ready = ctx.time + 1.05;
        effects.push(['hammer', rnd(v.x), rnd(v.z)]);
        for (const e of enemies)
          if (distance(u, e) < 2.45) damage(u, e, 19 * power, e.kind === 'boss' ? 0 : 4.6);
      } else if (u.kind === 'cheese') {
        u.ready = ctx.time + 2.9;
        wheels.push({
          id: ++serial,
          owner: u,
          x: u.x,
          z: u.z,
          face: u.face,
          hit: new Set([u.id]),
          power,
          until: ctx.time + 1.65,
        });
      }
    }

    function projectiles(allies, dt) {
      for (let i = meals.length - 1; i >= 0; i--) {
        const { target, at } = meals[i];
        if (ctx.time < at) continue;
        meals.splice(i, 1);
        if (!living(target) || !allies.includes(target)) continue;
        target.hp = Math.min(target.max, target.hp + 15);
        effects.push(['heal', rnd(target.x), rnd(target.z)]);
      }
      for (let i = wheels.length - 1; i >= 0; i--) {
        const w = wheels[i];
        if (ctx.time > w.until) {
          wheels.splice(i, 1);
          continue;
        }
        const dx = -Math.sin(w.face),
          dz = -Math.cos(w.face);
        w.x += dx * 11 * dt;
        w.z += dz * 11 * dt;
        for (const a of [...allies, ...enemies]) {
          if (!living(a) || w.hit.has(a.id) || a.y > 1 || distance(a, w) > 1.22) continue;
          w.hit.add(a.id);
          if (a.slot < 0) damage(w.owner, a, 17 * w.power);
          if (!living(a) || a.kind === 'boss') continue;
          // A friendly pratfall never costs health.
          const speed = a.slot < 0 ? 6 : 4;
          a.vx = dx * speed;
          a.vz = dz * speed;
          a.vy = speed * 0.85;
          a.y = 0.01;
        }
      }
    }

    function soldiers(s, allies, dt) {
      const { k } = s;
      for (const b of s.flags) {
        if (b.flight && ctx.time - b.flight.start >= 0.55) b.flight = null;
        const leader = captain(s, b);
        const center = !living(k) || b.flight ? k : base(s, b);
        const order = living(k) ? b.order : 0;
        const force = s.troops.filter((u) => living(u) && u.flag === b.id);
        const planted = b.spot && !b.flight && living(k);
        const targets = enemies.filter((e) => living(e) && distance(e, center) <= radius[order]);
        for (const [i, u] of force.entries()) {
          u.fortified = b.style === 0 && distance(u, center) < radius[order];
          if (u.y > 0) continue;
          const isCaptain = leader === u;
          let dest;
          if (!living(k) || (planted && !isCaptain && (!b.id || distance(leader, center) < 2))) {
            const angle = (2 * Math.PI * i) / force.length;
            dest = { x: center.x + Math.sin(angle) * 1.8, z: center.z + Math.cos(angle) * 1.8 };
          } else if (isCaptain) dest = planted ? center : { x: k.x + (b.id === 1 ? -2 : 2), z: k.z + 2 };
          else dest = { x: leader.x + u.dx, z: leader.z + u.dz };
          if (u.kind === 'chef') heal(u, allies);
          // With a carried banner, the captain deposits at the king and the company at its captain.
          if (order === 2 && !b.flight && gather(s, u, isCaptain && !planted ? k : center, b.style, dt))
            continue;
          const v = nearest(u, targets);
          if (u.kind !== 'chef' && order !== 2 && v && distance(u, center) < radius[order] + 5) {
            const range = { knight: 1.65, jester: 2.3, wizard: 9, cheese: 10 }[u.kind];
            if (distance(u, v) <= range + (v.kind === 'boss' ? 0.55 : 0)) {
              fight(u, v, (s.bonus === 2 ? 1.5 : 1) * (b.style === 1 ? 1.25 : 1));
              continue;
            }
            if (order === 1 || u.kind === 'knight' || u.kind === 'jester') {
              stepTo(u, v, u.kind === 'jester' ? 10 : 8, dt);
              continue;
            }
          }
          if (distance(u, dest) > 0.15) stepTo(u, dest, 8.4, dt);
          else u.face = 0;
        }
      }
    }

    function enemyTurn(u, allies, dt) {
      const v =
        nearest(
          u,
          allies.filter((a) => a.kind === 'knight' && distance(a, u) < 3.6),
        ) || nearest(u, allies);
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
      u.flag ?? 0,
      u.cargo || 0,
    ];
    function tick(dt) {
      if (ended) return;
      const friends = [...squads.values()].filter((s) => s.active);
      if (!friends.length) return;
      for (const s of friends) kingTurn(s, friends, dt);

      const allies = friends.flatMap((s) => [s.k, ...s.troops]).filter(living);
      for (const s of friends) soldiers(s, allies, dt);
      projectiles(allies, dt);
      for (const u of enemies) if (living(u)) enemyTurn(u, allies, dt);
      for (const s of friends)
        for (const b of [...s.flags]) if (b.id && !living(captain(s, b))) disband(s, b.id);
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
            recall(s);
          }
      } else if (wave === 1 && (ctx.time >= rally || friends.every((s) => s.bonus || !living(s.k)))) {
        for (const s of friends)
          if (!s.bonus) {
            s.bonus = 1;
            reinforcements(s);
          }
        wave = 2;
        enemies.push(unit(-1, 'boss', 0, -21, 340 * friends.length + 55));
      } else if (wave === 2 && !enemies.some(living)) result = 'The Greenlands are free!';
      const units = [...friends.flatMap((s) => [s.k, ...s.troops.filter(living)]), ...enemies.filter(living)];
      ctx.broadcast('state', {
        wave,
        rally: Math.max(0, Math.ceil(rally - ctx.time)),
        reload: Math.max(0, Math.ceil(nextLaunch - ctx.time)),
        crowns: friends.map((s) => [
          s.id,
          s.k.slot,
          flagOf(s).order,
          s.bonus,
          rnd(s.save / 1.25),
          s.selected,
          s.gold,
          s.hired,
          s.flags.map((b) => {
            const p = location(s, b);
            return {
              id: b.id,
              captain: b.captain,
              style: b.style,
              order: b.order,
              planted: !!b.spot,
              flying: !!b.flight,
              x: rnd(p.x),
              z: rnd(p.z),
              air: rnd(p.air),
            };
          }),
        ]),
        stock: [...stock],
        special,
        wheels: wheels.map((w) => [w.id, rnd(w.x), rnd(w.z), rnd(w.face)]),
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
