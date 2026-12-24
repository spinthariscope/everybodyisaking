import { roamingOptions } from './shared/armies.js';
import { marches } from './shared/march.js';
import {
  adventureBounds,
  forts,
  captureRadius,
  captureSeconds,
  available,
  campOpen,
  wildOpen,
  skirmishBounds,
  caches,
  sites,
  passOpen,
  camps,
  hazardPositions,
  prisoner,
  mill,
} from './shared/adventure.js';
import { enemyTypes, enemyOptions, formation, blastRadius, slamRadius, blocksHit } from './shared/enemies.js';
import {
  banner,
  classes,
  standards,
  chests,
  tradeRange,
  radius,
  landingPoint,
  prices,
  recall,
} from './shared/companies.js';
import { defineGame, clamp, isNum } from '../../server/kit/index.js';
import { kingSpeed, wet, catapult, distance, span } from './shared/field.js';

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
    journey: {
      label: 'Journey',
      default: 'adventure',
      options: [
        { value: 'adventure', label: 'Adventure • The Greenlands' },
        { value: 'skirmish', label: 'Skirmish • Bridge and boss' },
      ],
    },
    opposition: {
      label: 'Bridge opponents',
      default: 'mixed',
      options: enemyOptions.map((o) => (o.value === 'mixed' ? { ...o, label: 'Mixed patrol' } : o)),
    },
    roaming: { label: 'Roaming armies • Adventure', default: 'mixed', options: roamingOptions },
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
    ['Q / right click', 'Plant to guard / throw to charge'],
    ['M', 'Banner perks and traveling merchant'],
    ['R', 'Recall troops to your side'],
    ['Space', 'Swing sword'],
    ['E', 'Launch nearby allies'],
    ['V', 'Change view'],
    ['G', 'Expand adventure map'],
  ],
  create(ctx) {
    const mode = enemyOptions.find((o) => o.value === ctx.settings.opposition)?.value || 'mixed';
    const adventure = ctx.settings.journey !== 'skirmish';
    const bounds = adventure ? adventureBounds : skirmishBounds;
    const treasures = adventure ? [...chests, ...caches] : chests;
    // 0 dormant, 1 engaged, 2 cleared. Each branch owns its own group.
    const stages = sites.map((_, i) => (i === 0 ? 1 : 0));
    const posts = forts.map(() => ({ owner: -1, progress: 0, guarded: false }));
    const taken = (i) => posts[i].owner >= 0;
    const recoveryTime = () => (taken(2) ? 1 : 2);
    let freed = false,
      secondStop = false;
    const shots = [];
    const squads = new Map(),
      enemies = [];
    let serial = 0,
      nextLaunch = 0,
      wave = 0,
      rally = 0,
      peak = 0,
      ended = false;
    let effects = [];
    const opened = treasures.map(() => false);
    let earnings = 0,
      reward = null,
      firstDefeat = false;
    const cart = { x: -8, z: 16 };
    // Stop at the near bank until the kings clear the bridge.
    const route = [
      { x: -7.6, z: 10 },
      { x: -6, z: 7.6 },
      { x: 0, z: 5.5 },
      { x: 0, z: -5.5 },
      { x: -4, z: -9 },
    ];
    if (adventure) route.push({ x: -4, z: -20 });
    let stop = 0;
    const showcase = ctx.settings.showcase !== false;
    const special = showcase || Math.random() < 0.2;
    const rotating = ['wizard', 'jester', 'chef'];
    rotating.splice(Math.floor(Math.random() * rotating.length), 1);
    const offers = ['knight', ...rotating, ...(special ? ['cheese'] : []), 'feast'];
    const canTrade = (s) => living(s.k) && (wave === 1 || (!s.k.y && distance(s.k, cart) <= tradeRange));
    function award(reason, at, amount = 10) {
      earnings += amount;
      for (const squad of squads.values()) squad.gold += amount;
      reward = { reason, amount, until: ctx.time + 2.6 };
      effects.push(['coin', rnd(at.x), rnd(at.z)]);
    }
    function travel(friends, dt) {
      if (stop < route.length && (stop < 2 || wave > 0)) {
        const target = route[stop];
        stepTo(cart, target, adventure && passOpen(stages) ? 12 : wave ? 5 : 2.4, dt, false);
        if (distance(cart, target) < 0.1) {
          Object.assign(cart, target);
          stop++;
          if (adventure && stop === route.length && passOpen(stages)) {
            secondStop = true;
            for (const s of squads.values()) {
              s.hired = false;
              s.feasted = false;
            }
          }
        }
      }
      for (const [i, chest] of treasures.entries()) {
        if (opened[i] || !friends.some((s) => living(s.k) && !s.k.y && distance(s.k, chest) < 2)) continue;
        opened[i] = true;
        award('Treasure found', chest);
      }
    }
    const wheels = [],
      meals = [];
    const base = (s, b) => b.spot || s.k;
    const location = (s, b) => {
      if (!b.flight) return { ...point(base(s, b)), air: b.spot ? 0 : s.k.y };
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

    function recruit(s, kind) {
      const [dx, dz] = [
        [-1.7, 1.5],
        [-0.85, 3.1],
        [0, 1.65],
        [0.85, 3.1],
        [1.7, 1.5],
        [-2.6, 3],
        [2.6, 3],
        [0, 4.2],
        [-1.65, 4.7],
        [1.65, 4.7],
        [-3.3, 4],
        [3.3, 4],
        [-2.3, 6],
        [2.3, 6],
      ][s.troops.length] ?? [
        (((s.troops.length - 14) % 5) - 2) * 1.6,
        7.4 + Math.floor((s.troops.length - 14) / 5) * 1.5,
      ];
      const u = unit(s.k.slot, kind, s.k.x + dx, s.k.z + dz, classes[kind].hp);
      Object.assign(u, { dx, dz });
      s.troops.push(u);
    }
    function reinforcements(s) {
      recruit(s, 'knight');
      recruit(s, 'knight');
    }

    const roaming = marches({
      mode: adventure ? (ctx.settings.roaming ?? 'mixed') : 'off',
      enemies,
      unit,
      stepTo,
      enemyTurn,
      award,
      recruit,
      stages,
      posts,
      launchBody,
      shoot,
    });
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
        adventure && stages[0] === 2
          ? camps.filter((_, i) => campOpen(stages, i)).at(-1).z
          : wave === 2
            ? -9
            : 18 + (slot > 1 ? 3 : 0),
        100,
      );
      const s = {
        id: p.id,
        active: true,
        k,
        troops: [],
        banner: banner(),
        gold: earnings,
        feasted: false,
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
      if (count > peak && wave === 0 && !roaming.practice) {
        const line = formation(mode, peak > 0).map((kind) =>
          adventure && mode === 'mixed' && kind === 'baron' ? 'bandit' : kind,
        );
        for (const [i, kind] of line.entries()) {
          const j = enemies.length;
          let x = ((j % 5) - 2) * 1.8,
            z = -9 - 2.3 * Math.floor(j / 5);
          if (!peak && line.length <= 3) x = (i - (line.length - 1) / 2) * 3;
          if (mode === 'mixed' && !peak) {
            x = [-3.7, -1.9, 0, 1.9, 3.7, 0][i];
            z = [-10, -8, -9.5, -8, -10, -11.5][i];
          }
          const foe = unit(-1, kind, x, z, mode === 'baron' ? 175 : enemyTypes[kind].hp);
          foe.site = 0;
          enemies.push(foe);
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
      const b = s.banner;
      if (type === 'style' && Number.isInteger(d) && standards[d]) b.style = d;
      if (type === 'recall') recall(s, ctx.time);
      if (type === 'plant' && !b.flight) {
        if (b.spot) recall(s, ctx.time);
        else {
          b.spot = point(s.k);
          b.regroup = 0;
        }
      }
      if (type === 'throw' && !b.flight && isNum(d?.x) && isNum(d?.z)) {
        b.charge = true;
        b.regroup = 0;
        b.flight = { ...point(base(s, b)), start: ctx.time };
        b.spot = landingPoint(s.k, d, bounds);
      }
      if (type === 'buy' && canTrade(s) && offers.includes(d) && s.gold >= prices[d]) {
        if (d === 'feast') {
          const army = [s.k, ...s.troops].filter(living);
          if (s.feasted || !army.some((u) => u.hp < u.max)) return;
          s.feasted = true;
          for (const u of army) {
            u.hp = u.max;
            effects.push(['heal', rnd(u.x), rnd(u.z)]);
          }
        } else {
          if (s.hired) return;
          s.hired = true;
          recruit(s, d);
          effects.push(['hire', s.k.x, s.k.z]);
        }
        s.gold -= prices[d];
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
      if (taken(0) && from.slot >= 0 && ['king', 'jester', 'knight'].includes(from.kind)) n *= 1.2;
      if (blocksHit(to, from)) {
        n *= 0.4;
        effects.push(['block', rnd(to.x), rnd(to.z)]);
      }
      if (to.kind === 'baron') push = 0;
      // Beyond the bridge, troops are more vulnerable. Crowns keep their usual protection.
      if (adventure && wave > 0 && from.slot === -1 && to.kind !== 'king') n *= 1.85;
      if (to.kind === 'knight') n *= 0.65;
      if (to.fortified) n *= 0.75;
      to.hp = Math.max(0, to.hp - n * (from.slot === -1 && ctx.settings.gentle ? 0.5 : 1));
      to.hurt = ctx.time + 0.16;
      const dx = to.x - from.x,
        dz = to.z - from.z;
      const length = Math.hypot(dx, dz);
      const nx = length ? dx / length : Math.sin(to.id),
        nz = length ? dz / length : Math.cos(to.id);
      if (push && living(to)) launchBody(to, nx, nz, push);
      if (!living(to)) {
        if (to.slot < 0 && !to.column && wave === 0 && !firstDefeat) {
          firstDefeat = true;
          award('First foe down', to);
        }
        effects.push([
          'fall',
          rnd(to.x),
          rnd(to.z),
          to.slot,
          to.id,
          rnd(nx * Math.max(push, 3)),
          rnd(nz * Math.max(push, 3)),
        ]);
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

    function launchBody(u, dx, dz, speed) {
      u.vx = dx * speed;
      u.vz = dz * speed;
      u.vy = Math.max(3.7, speed * 0.8);
      u.y = 0.01;
      u.bounce = speed >= 6;
    }

    function shoot(u, v, bomb = u.kind === 'bomber') {
      const duration = bomb ? 1.55 : Math.max(0.25, distance(u, v) / 16);
      shots.push({ bomb, source: point(u), ...point(v), at: ctx.time + duration, duration });
      u.ready = ctx.time + (bomb ? 3.9 : 1.85);
      u.swing = ctx.time + 0.3;
    }

    function projectiles(allies, dt) {
      for (let i = shots.length - 1; i >= 0; i--) {
        const shot = shots[i];
        if (shot.at > ctx.time) continue;
        shots.splice(i, 1);
        if (shot.bomb) {
          effects.push(['blast', rnd(shot.x), rnd(shot.z)]);
          for (const a of allies)
            if (distance(a, shot) <= blastRadius) damage({ ...shot, slot: -1 }, a, 11, 6.8);
          // A bad lob can also scatter the thrower's own front line.
          for (const e of enemies)
            if (living(e) && !e.y && e.kind !== 'baron' && distance(e, shot) <= blastRadius) {
              const angle = Math.atan2(e.x - shot.x, e.z - shot.z);
              launchBody(e, Math.sin(angle), Math.cos(angle), 4);
            }
        } else {
          const hit = nearest(shot, allies);
          if (hit && distance(hit, shot) < 1.05) damage({ ...shot.source, slot: -1 }, hit, 8);
        }
      }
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
          if (!living(a) || a.kind === 'boss' || a.kind === 'baron') continue;
          // A friendly pratfall never costs health.
          launchBody(a, dx, dz, a.slot < 0 ? 6 : 4);
        }
      }
    }

    function stance(s) {
      if (!living(s.k) || !s.banner.spot) return 0;
      return s.banner.charge ? 1 : 2;
    }
    function soldiers(s, allies, dt) {
      const { k, banner: b } = s;
      if (b.flight && ctx.time - b.flight.start >= 0.55) b.flight = null;
      const center = !living(k) || b.flight ? k : base(s, b);
      const order = stance(s);
      const pace = b.style === 2 ? 1.25 : 1;
      const force = s.troops.filter(living);
      const planted = b.spot && !b.flight && living(k);
      const targets =
        b.flight || ctx.time < b.regroup
          ? []
          : enemies.filter((e) => living(e) && distance(e, center) <= radius[order]);
      for (const [i, u] of force.entries()) {
        u.fortified = b.style === 0 && distance(u, center) < radius[order];
        if (u.y > 0) continue;
        let dest;
        if (!living(k) || planted) {
          const angle = (2 * Math.PI * i) / force.length;
          dest = { x: center.x + Math.sin(angle) * 1.8, z: center.z + Math.cos(angle) * 1.8 };
        } else dest = { x: k.x + u.dx, z: k.z + u.dz };
        if (u.kind === 'chef') heal(u, allies);
        const v = nearest(u, targets);
        if (u.kind !== 'chef' && v && distance(u, center) < radius[order] + 5) {
          const range = { knight: 1.65, jester: 2.3, wizard: 9, cheese: 10 }[u.kind];
          if (distance(u, v) <= range + (v.kind === 'boss' ? 0.55 : 0)) {
            fight(u, v, (s.bonus === 2 ? 1.5 : 1) * (b.style === 1 ? 1.25 : 1));
            continue;
          }
          if (order === 1 || u.kind === 'knight' || u.kind === 'jester') {
            stepTo(u, v, (u.kind === 'jester' ? 10 : 8) * pace, dt);
            continue;
          }
        }
        if (distance(u, dest) > 0.15) stepTo(u, dest, 8.4 * pace, dt);
        else u.face = 0;
      }
    }

    function enemyTurn(u, allies, dt) {
      const v =
        nearest(
          u,
          allies.filter((a) => a.kind === 'knight' && distance(a, u) < 3.6),
        ) || nearest(u, allies);
      if (!v || u.y > 0) return;
      if (adventure && u.site > 0) {
        const home = u.home ?? sites[u.site];
        if (distance(u, home) > 20 || distance(v, home) > 24) {
          if (distance(u, home) > 4) stepTo(u, home, 4, dt);
          return;
        }
      }
      const d = distance(u, v);
      if (u.kind === 'archer' || u.kind === 'bomber') {
        const reach = u.kind === 'archer' ? 12 : 13;
        if (d <= reach) {
          // Fan out volleys in the practice encounters so individual fuses can be read.
          if (!u.alert && mode === u.kind) u.ready = ctx.time + (u.id % 3) * 0.38;
          u.alert = true;
          u.face = Math.atan2(u.x - v.x, u.z - v.z);
          if (ctx.time >= u.ready) shoot(u, v);
        } else if (u.alert || enemies.some((e) => e.site === u.site && e.hp < e.max)) stepTo(u, v, 3, dt);
        return;
      }
      if (slamRadius[u.kind]) {
        const baron = u.kind === 'baron';
        if (baron && !u.alert && d > 10 && u.hp === u.max) return;
        u.alert = true;
        if (u.wind) {
          if (ctx.time >= u.wind) {
            for (const a of allies)
              if (distance(u, a) < slamRadius[u.kind]) damage(u, a, baron ? 13 : 18, baron ? 6.4 : 8.8);
            effects.push(['slam', rnd(u.x), rnd(u.z), slamRadius[u.kind]]);
            u.wind = 0;
            u.swing = ctx.time + 0.3;
            u.ready = ctx.time + (baron ? 2.6 : 2.15);
          }
        } else if (d < (baron ? 3 : 3.4) && ctx.time >= u.ready) u.wind = ctx.time + (baron ? 0.8 : 1);
        else if (d > 1.9) stepTo(u, v, baron ? 3.2 : 3.7, dt);
      } else if (d < 1.55) {
        if (u.kind === 'shield') attack(u, v, 7, 1.6, 4.2);
        else attack(u, v, 9, 1.12);
      } else if (d < 8 || u.alert || u.hp < u.max) {
        u.alert = true;
        stepTo(u, v, u.kind === 'shield' ? 2.9 : 3.5, dt);
      }
    }

    // A hard hit can bowl over one bystander on the way down. Transfer
    // momentum only, and cap the secondary impulse below the chaining threshold.
    function collideOnLanding(u, units) {
      if (u.vy >= 0 || u.y > 1.05 || !u.bounce) return;
      const speed = Math.hypot(u.vx, u.vz);
      if (speed < 6) return;
      for (const other of units) {
        if (other === u || !living(other) || other.y || slamRadius[other.kind] || other.safe > ctx.time)
          continue;
        const dx = other.x - u.x,
          dz = other.z - u.z;
        if (dx * dx + dz * dz > 1.05 || dx * u.vx + dz * u.vz <= 0) continue;
        launchBody(other, u.vx / speed, u.vz / speed, Math.min(4.5, speed * 0.55));
        u.vx *= 0.45;
        u.vz *= 0.45;
        effects.push(['bump', rnd(other.x), rnd(other.z)]);
        break;
      }
    }

    function physics(units, dt) {
      for (const u of units) {
        if (u.y > 0) {
          collideOnLanding(u, units);
          u.x += u.vx * dt;
          u.z += u.vz * dt;
          u.vy -= 20 * dt;
          u.y = Math.max(0, u.y + u.vy * dt);
          if (!u.y) {
            effects.push(['land', rnd(u.x), rnd(u.z)]);
            if (u.bounce) {
              u.bounce = false;
              u.vy = -u.vy * 0.34;
              u.vx *= 0.42;
              u.vz *= 0.42;
              u.y = 0.01;
            } else u.vx = u.vy = u.vz = 0;
          }
        }
      }
      for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (a.y || !living(a)) continue;
        for (let j = 0; j < i; j++) {
          const b = units[j];
          if (b.y || !living(b)) continue;
          const d = distance(a, b),
            r =
              a.kind === 'boss' || b.kind === 'boss'
                ? 1.45
                : a.kind === 'baron' || b.kind === 'baron'
                  ? 1.12
                  : 0.87;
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
        u.x = clamp(u.x, -bounds.width, bounds.width);
        u.z = clamp(u.z, bounds.north, 26);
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
      ...(u.command ? [u.command] : u.crew ? [null, u.crew] : []),
    ];
    function packBanner(s) {
      const b = s.banner,
        p = location(s, b);
      return {
        king: s.k.id,
        style: b.style,
        planted: !!b.spot,
        flying: !!b.flight,
        target: b.flight ? point(b.spot) : undefined,
        x: rnd(p.x),
        z: rnd(p.z),
        air: rnd(p.air),
      };
    }
    const reserves = new Set();
    function startEncounter(i, friends, second = false) {
      const site = sites[i];
      stages[i] = 1;
      const line = second ? [...site.reserves] : [...site.army];
      const nearby = friends.filter((s) => distance(s.k, site) < 22).length;
      if (i !== 8) for (let n = 1; n < nearby; n++) line.push('shield', 'bandit', 'archer');
      if (i === 6) line.push('bomber', 'bomber');
      if (i === 8 && !taken(5)) line.push('shield', 'archer', 'bandit');
      const cut = forts.find((f, j) => f.target === i && taken(j))?.cut;
      for (const [j, kind] of line.filter((kind) => kind !== cut).entries()) {
        const hp =
          kind === 'boss'
            ? 400 * friends.length + 100
            : kind === 'baron'
              ? 270 + 70 * nearby
              : enemyTypes[kind].hp;
        const foe = unit(
          -1,
          kind,
          site.x + (kind === 'boss' ? 0 : ((j % 5) - 2) * 1.8),
          site.z + (second ? (i === 1 ? 6 : -5) : 0) - 2 * Math.floor(j / 5),
          hp,
        );
        foe.site = i;
        foe.alert = true;
        enemies.push(foe);
      }
    }

    function recover(s, friends, dt) {
      const camp = living(s.k) && !s.k.y && camps.find((c, i) => distance(s.k, c) < 4 && campOpen(stages, i));
      for (const u of s.troops) {
        if (living(u)) continue;
        // A planted guard banner can tend another king's wounded too.
        const field = friends.some(
          (a) =>
            living(a.k) && stance(a) === 2 && !a.banner.flight && distance(a.banner.spot, u) <= radius[2],
        );
        u.recovery = camp || field ? (u.recovery || 0) + dt : 0;
        if (u.recovery < recoveryTime()) continue;
        if (camp) {
          u.x = s.k.x + u.dx;
          u.z = s.k.z + u.dz;
        }
        u.recovery = 0;
        u.hp = Math.ceil(u.max * (camp ? 1 : 0.6));
        u.safe = ctx.time + 2;
        u.bounce = false;
        u.ready = ctx.time + 0.25;
        effects.push(['heal', rnd(u.x), rnd(u.z)]);
      }
    }

    function capturePosts(friends, dt) {
      for (const [j, f] of forts.entries()) {
        const post = posts[j];
        if (taken(j) || stages[f.gate] !== 2) continue;
        const holder = friends.find((s) => stance(s) === 2 && distance(s.banner.spot, f) <= captureRadius);
        if (!holder) {
          post.progress = 0;
          continue;
        }
        if (!post.guarded) {
          post.guarded = true;
          for (const side of [-1, 1]) {
            const foe = unit(-1, 'bandit', f.x + side * 3, f.z - 6, enemyTypes.bandit.hp);
            foe.home = f;
            foe.site = sites.length + j;
            foe.alert = true;
            enemies.push(foe);
          }
        }
        if (enemies.some((e) => living(e) && distance(e, f) < captureRadius)) continue;
        post.progress = Math.min(1, post.progress + dt / captureSeconds);
        if (post.progress >= 1) {
          post.owner = holder.k.slot;
          award(f.name + ' taken', f);
          // A split party can sabotage an active fight as well as a future one.
          if (f.target)
            for (const e of enemies)
              if (
                living(e) &&
                e.site === f.target &&
                (e.kind === f.cut || (f.cut === 'escort' && e.kind !== 'boss'))
              ) {
                e.hp = 0;
                effects.push(['coin', rnd(e.x), rnd(e.z)]);
              }
        }
      }
    }
    function explore(friends, dt) {
      for (const s of friends) recover(s, friends, dt);
      if (!wave) return;
      const finder = !freed && friends.find((s) => living(s.k) && distance(s.k, prisoner) < 2.6);
      if (finder) {
        freed = true;
        recruit(finder, 'jester');
        award('Jester rescued', prisoner);
        effects.push(['hire', prisoner.x, prisoner.z]);
      }
      capturePosts(friends, dt);
      for (let i = 1; i < sites.length; i++) {
        if (stages[i] === 2 || !available(stages, i)) continue;
        const site = sites[i];
        if (!stages[i]) {
          if (
            friends.some(
              (s) =>
                living(s.k) &&
                (distance(s.k, site) < 14 ||
                  (s.banner.spot && !s.banner.flight && distance(s.banner.spot, site) < 10)),
            )
          )
            startEncounter(i, friends);
        } else if (!enemies.some((e) => living(e) && e.site === i)) {
          if (site.reserves && !reserves.has(i)) {
            reserves.add(i);
            startEncounter(i, friends, true);
            continue;
          }
          if (i < 3 && !passOpen(stages)) {
            const sign = i === 1 ? -1 : 1;
            route.push({ x: sign * 18, z: -41 }, { x: sign * 18, z: -55 }, { x: -4, z: -73 });
          }
          if ((i === 4 || i === 5) && !wildOpen(stages))
            route.push({ x: site.x, z: -145 }, { x: -4, z: -190 });
          if ([3, 6, 7].includes(i)) {
            route.push({ x: -4, z: i === 3 ? -110 : i === 6 ? -228 : -279 });
            for (const s of friends) if (living(s.k) && distance(s.k, site) < 24) s.k.hp = s.k.max;
          }
          stages[i] = 2;
          if (i !== 8) award(site.name + ' cleared', site);
        }
      }
    }

    function hazards(units) {
      const { log, angle } = hazardPositions(ctx.time);
      for (const u of units) {
        if (!living(u) || u.y || u.safe > ctx.time || u.hazardUntil > ctx.time || slamRadius[u.kind])
          continue;
        const dx = u.x - mill.x;
        if (Math.abs(u.x + 18) < 3.7 && Math.abs(u.z - log) < 0.95) {
          launchBody(u, 0, 1, 6.1);
        } else if (
          Math.abs(u.z - mill.z) < 1.05 &&
          Math.abs(dx) < 3.4 &&
          Math.abs(Math.sin(2 * (angle - Math.atan2(-2.5, dx)))) < 0.34
        ) {
          launchBody(u, 1, 0, 7);
        } else continue;
        u.hazardUntil = ctx.time + 1.6;
        effects.push(['bump', rnd(u.x), rnd(u.z)]);
      }
    }

    function tick(dt) {
      if (ended) return;
      const friends = [...squads.values()].filter((s) => s.active);
      if (!friends.length) return;
      for (const s of friends) kingTurn(s, friends, dt);

      travel(friends, dt);
      if (adventure) explore(friends, dt);
      const allies = friends.flatMap((s) => [s.k, ...s.troops]).filter(living);
      for (const s of friends) soldiers(s, allies, dt);
      projectiles(allies, dt);
      if (adventure) roaming.tick(ctx.time, wave, friends, allies.filter(living), dt);
      for (const u of enemies) if (living(u) && (!u.column || u.stand)) enemyTurn(u, allies, dt);
      const active = [...allies, ...enemies.filter(living)];
      if (adventure && wave > 0) hazards(active);
      physics(active, dt);
      const fallen = friends.every((s) => !living(s.k));
      let result;
      if (fallen && !ctx.settings.gentle) result = 'The crowns have fallen';
      else if (wave === 0 && !enemies.some(living) && !roaming.pending()) {
        shots.length = 0;
        wave = 1;
        stages[0] = 2;
        award('Bridge secured', { x: 0, z: -6 });
        rally = ctx.time + 22;
        for (const s of friends)
          if (living(s.k)) {
            s.k.hp = 100;
            recall(s, ctx.time);
          }
      } else if (wave === 1 && (ctx.time >= rally || friends.every((s) => s.bonus || !living(s.k)))) {
        for (const s of friends)
          if (!s.bonus) {
            s.bonus = 1;
            reinforcements(s);
          }
        wave = 2;
        if (!adventure) enemies.push(unit(-1, 'boss', 0, -21, 340 * friends.length + 55));
      } else if (wave === 2 && (adventure ? stages[8] === 2 : !enemies.some(living)))
        result = 'The Greenlands are free!';
      const units = [...friends.flatMap((s) => [s.k, ...s.troops.filter(living)]), ...enemies.filter(living)];
      ctx.broadcast('state', {
        wave,
        world: adventure
          ? {
              stages: [...stages],
              armies: roaming.snapshot(ctx.time),
              practice: roaming.practice && wave === 0,
              claim: roaming.claim(ctx.time),
              posts: posts.map((p) => [p.owner, rnd(p.progress)]),
              freed,
              secondStop,
              hazards: hazardPositions(ctx.time),
              wounded: friends.flatMap((s) =>
                s.troops
                  .filter((u) => !living(u))
                  .map((u) => [
                    u.id,
                    u.slot,
                    u.kind,
                    rnd(u.x),
                    rnd(u.z),
                    rnd((u.recovery || 0) / recoveryTime()),
                  ]),
              ),
            }
          : null,
        rally: Math.max(0, Math.ceil(rally - ctx.time)),
        reload: Math.max(0, Math.ceil(nextLaunch - ctx.time)),
        crowns: friends.map((s) => [
          s.id,
          s.k.slot,
          stance(s),
          s.bonus,
          rnd(s.save / 1.25),
          packBanner(s),
          s.gold,
          s.hired,
          canTrade(s),
          s.feasted,
        ]),
        opened: [...opened],
        merchant: { x: rnd(cart.x), z: rnd(cart.z), offers },
        rewardGold: reward?.amount ?? 10,
        reward: reward && reward.until > ctx.time ? reward.reason : null,
        earnings,
        shots: shots.map((s) => [
          s.bomb ? 1 : 0,
          rnd(s.source.x),
          rnd(s.source.z),
          rnd(s.x),
          rnd(s.z),
          rnd(1 - (s.at - ctx.time) / s.duration),
        ]),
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
