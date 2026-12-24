import { armies } from './armies.js';
import { distance } from './field.js';
import { sites, forts } from './adventure.js';
import { enemyTypes } from './enemies.js';

const pos = (u) => ({ x: u.x, z: u.z });
const alive = (u) => u.hp > 0;
const round = (v) => Math.round(v * 100) / 100;
const closest = (origin, list) =>
  list.reduce((a, b) => (!a || distance(origin, b) < distance(origin, a) ? b : a), null);
const offset = (p, x, z) => ({
  x: Math.max(-28, Math.min(28, p.x + x)),
  z: Math.max(-307, Math.min(23, p.z + z)),
});
const act = (g, order, now, seconds) => {
  g.order = order;
  g.until = now + seconds;
};
const meeting = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
const recruitClass = { shield: 'knight', archer: 'wizard', bandit: 'jester', bomber: 'cheese' };

export function marches({
  mode,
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
}) {
  const practice = Object.hasOwn(armies, mode);
  let groups = [],
    next = 0,
    serial = 0,
    milestone = 0,
    claim = null;
  const queue = [];
  function dispatch(type, at, now) {
    const def = armies[type],
      boss = unit(-1, 'bandit', at.x, at.z, type === 'legion' ? 135 : type === 'scout' ? 42 : 74);
    boss.command = type;
    const troops = def.line.map((kind, j) =>
      unit(-1, kind, at.x + ((j % 4) - 1.5) * 1.45, at.z - 2 - Math.floor(j / 4) * 1.35, enemyTypes[kind].hp),
    );
    const g = {
      id: ++serial,
      type,
      boss,
      troops,
      start: at,
      order: 'march',
      until: now + 1.5,
      born: now,
      way: 0,
      turn: 0,
      ready: now + 2,
      volunteers: [],
    };
    for (const u of troops) u.crew = type;
    for (const u of [boss, ...troops]) {
      u.column = g.id;
      u.alert = true;
      enemies.push(u);
    }
    groups.push(g);
  }
  function schedule(now, wave, kings) {
    if (mode === 'off' || !kings.length) return;
    if (practice) {
      if (!serial) dispatch(mode, { x: 0, z: -6 }, now);
      return;
    }
    if (wave !== 2) return;
    const progress = 1 + Number(stages[3] === 2) + Number(stages[6] === 2) + Number(stages[7] === 2);
    if (groups.filter((g) => !g.dropped).length >= 2 || (now < next && progress <= milestone)) return;
    const front = kings.reduce((a, b) => (a.z < b.z ? a : b));
    if (!queue.length) {
      // Shuffle without replacement. Keep the first encounter small.
      const pool = Object.keys(armies);
      if (!serial) queue.push(pool.splice(Math.floor(Math.random() * 2), 1)[0]);
      while (pool.length) queue.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    const side = front.x > 0 ? -1 : 1;
    const at = offset(front, side * 12, front.z < -275 ? 23 : -24);
    dispatch(queue.shift(), at, now);
    milestone = progress;
    next = now + (mode === 'rapid' ? 15 : 60);
  }
  function route(g, kings, focus) {
    const { boss: b, start: p } = g;
    const side = p.x > 0 ? 1 : -1;
    if (practice && distance(b, p) > 11) return p;
    let path = [offset(p, -side * 22, 10), offset(p, side * 8, -10)];
    switch (g.type) {
      case 'hunt': {
        const isolation = (k) => Math.min(60, ...kings.filter((o) => o !== k).map((o) => distance(o, k)));
        return kings.reduce((a, k) => (isolation(k) > isolation(a) ? k : a));
      }
      case 'relief':
        return (
          closest(
            b,
            sites.filter((s, i) => stages[i] === 1),
          ) || focus
        );
      case 'reclaim': {
        const post = closest(
          b,
          forts.filter((f, i) => posts[i].owner >= 0 && !f.target),
        );
        return (
          post ||
          closest(
            b,
            forts.filter((f) => !f.target),
          )
        );
      }
      case 'legion':
      case 'rival':
        return focus;
      case 'caravan':
        path = [offset(p, side * 15, 0), offset(p, -side * 26, -6)];
        break;
      case 'scout':
        path = [focus, offset(p, side * 11, -12)];
        break;
    }
    if (distance(b, path[g.way]) < 2) g.way = 1 - g.way;
    return path[g.way];
  }
  function fall(g, now) {
    g.dropped = pos(g.boss);
    g.panic = now;
    g.order = 'dropped';
    const survivors = g.troops.filter(alive);
    for (const [i, u] of survivors.entries()) {
      // The first volunteer always stands down. The rest bolt or make a last stand.
      if (i % 3 === 0 && g.volunteers.length < 2) {
        g.volunteers.push({ kind: u.kind, ...pos(u) });
        u.hp = 0;
      } else if (i % 3 === 1) u.flee = true;
      else u.stand = true;
    }
  }
  function panic(g, now, friends, dt) {
    const claimant =
      now - g.panic >= 1.25 &&
      !g.claimed &&
      friends.find((s) => alive(s.k) && !s.k.y && distance(s.k, g.dropped) < 2.7);
    if (claimant) {
      g.claimed = true;
      let joined = 0;
      for (const v of g.volunteers) {
        if ((claimant.defectors || 0) >= 6) break;
        recruit(claimant, recruitClass[v.kind]);
        claimant.defectors = (claimant.defectors || 0) + 1;
        joined++;
      }
      g.volunteers = [];
      const gold = g.type === 'caravan' ? 30 : 10;
      claim = { slot: claimant.k.slot, joined, gold, until: now + 4 };
      award(armies[g.type].leader + ' defeated', g.dropped, gold);
    }
    for (const u of g.troops.filter(alive)) {
      if (u.flee || now - g.panic > 8) {
        u.flee = true;
        u.stand = false;
        if (!u.y) stepTo(u, offset(g.dropped, u.id % 2 ? 17 : -17, -16), 6, dt);
        if (now - g.panic > 11 || distance(u, g.dropped) > 16) u.hp = 0;
      }
    }
    if (now - g.panic > 30) {
      g.claimed = true;
      g.volunteers = [];
    }
  }
  function orders(g, now, kings, allies, dt) {
    const b = g.boss,
      near = closest(b, kings);
    const goal = route(g, kings, near);
    const focus = g.type === 'hunt' && kings.includes(goal) ? goal : near,
      d = distance(b, focus);
    const nearestAlly = closest(b, allies);
    const distressed = g.type === 'caravan' || g.type === 'scout';
    if (g.order === 'march' && now >= g.until) {
      if (g.type === 'scout' && d < 23) {
        for (const other of groups)
          if (other !== g && !other.dropped && distance(b, other.boss) < 45) other.alert = pos(focus);
      }
      const defending = g.type === 'reclaim' && distance(b, goal) < 3;
      if (defending || d < 17 || (d < 26 && b.hp < b.max) || distance(b, nearestAlly) < 9) {
        if (distressed && !g.ran) {
          g.ran = true;
          act(g, 'flee', now, 1.9);
        } else if (
          g.type === 'reclaim' ||
          g.type === 'patrol' ||
          g.type === 'caravan' ||
          (g.type === 'rival' && g.turn % 2)
        ) {
          g.spot = pos(b);
          act(g, 'guard', now, 4);
        } else {
          g.from = pos(b);
          g.spot = meeting(b, focus, Math.min(1, 13 / Math.max(1, d)));
          act(g, 'throw', now, 0.7);
        }
        g.turn++;
      }
    }
    if (g.order === 'throw' && now >= g.until) act(g, 'charge', now, 4.5);
    if (['guard', 'charge', 'flee'].includes(g.order) && (now >= g.until || d > 30)) {
      act(g, 'recall', now, 1.4);
      g.spot = null;
    }
    if (g.order === 'recall' && now >= g.until) {
      act(g, 'march', now, 0.65);
      g.alert = null;
    }
    if (g.order === 'march' && !b.y) {
      const target = g.alert || goal;
      if (distance(b, target) > 1) stepTo(b, target, g.type === 'scout' ? 5.2 : 3.8, dt);
    }
    if (g.order === 'flee' && !b.y) stepTo(b, offset(b, b.x >= focus.x ? 8 : -8, -6), 4.2, dt);
    if (g.order === 'charge' || g.order === 'guard') {
      if (g.type === 'relief' && now > g.ready && d < 14) {
        // Sometimes the captain drops his own bomb.
        shoot(b, g.turn % 2 ? b : focus, true);
        g.ready = now + 4;
      }
      if (distance(b, g.spot) > 3 && !b.y) stepTo(b, g.spot, 5, dt);
      else if (distance(b, nearestAlly) < 2.7) enemyTurn(b, allies, dt);
      if (now > g.ready && !b.y && distance(b, nearestAlly) < 3) {
        // Pancake flips, duck stampedes and the Legion's human bowling ball hit both sides.
        g.ready = now + 4;
        if (['patrol', 'hunt', 'legion', 'rival'].includes(g.type)) {
          for (const u of [...allies, ...g.troops])
            if (alive(u) && !u.y && distance(b, u) < 3.7)
              launchBody(
                u,
                (u.x - b.x) / Math.max(1, distance(b, u)),
                (u.z - b.z) / Math.max(1, distance(b, u)),
                g.type === 'legion' ? 7 : 4,
              );
        }
      }
    }
    for (const [i, u] of g.troops.entries()) {
      if (!alive(u) || u.y) continue;
      const charging = g.order === 'charge',
        defending = g.order === 'guard';
      const anchor = charging || defending ? g.spot : b;
      const targets = allies.filter(
        (a) => alive(a) && distance(a, anchor) < (charging ? 12 : defending ? 8 : 3),
      );
      if (targets.length && g.order !== 'recall' && g.order !== 'throw') enemyTurn(u, targets, dt);
      else {
        const row = Math.floor(i / 4) + 1;
        const slot = defending
          ? offset(
              anchor,
              3 * Math.sin((i * 6.28) / g.troops.length),
              3 * Math.cos((i * 6.28) / g.troops.length),
            )
          : offset(anchor, ((i % 4) - 1.5) * 1.55, -row * 1.65);
        stepTo(u, slot, charging ? 6 : 5.6, dt);
      }
    }
  }
  function tick(now, wave, friends, allies, dt) {
    const kings = friends.map((s) => s.k).filter(alive);
    schedule(now, wave, kings);
    for (const g of groups) {
      if (!alive(g.boss) && !g.dropped) fall(g, now);
      if (g.dropped) panic(g, now, friends, dt);
      else if (kings.length) orders(g, now, kings, allies, dt);
      const p = g.dropped || g.boss;
      g.visible = kings.some((k) => distance(k, p) <= 29);
      if (g.visible) g.last = pos(p);
      if (
        !practice &&
        !g.dropped &&
        now - g.born > 45 &&
        !g.visible &&
        g.troops.every((u) => !alive(u) || kings.every((k) => distance(k, u) > 30))
      ) {
        for (const u of [g.boss, ...g.troops]) u.hp = 0;
        g.claimed = true;
      }
    }
    groups = groups.filter((g) => !g.claimed || g.troops.some(alive));
    for (let i = enemies.length - 1; i >= 0; i--)
      if (enemies[i].column && !alive(enemies[i])) enemies.splice(i, 1);
  }
  function snapshot(now) {
    return groups
      .filter((g) => g.last && !g.claimed)
      .map((g) => {
        const common = { type: g.type, id: g.id, x: round(g.last.x), z: round(g.last.z) };
        if (!g.visible) return { ...common, order: 'lost' };
        const flight = g.order === 'throw',
          t = flight ? Math.max(0, Math.min(1, 1 - (g.until - now) / 0.7)) : 1;
        const p = g.dropped || (flight ? meeting(g.from, g.spot, t) : g.spot) || g.boss;
        return {
          ...common,
          order: g.order,
          leader: g.boss.id,
          flag: [round(p.x), round(p.z), flight ? round(Math.sin(t * Math.PI) * 4) : 0],
          men: g.volunteers,
        };
      });
  }
  return {
    tick,
    snapshot,
    practice,
    claim: (now) => (claim && (now < claim.until || practice) ? claim : null),
    pending: () => groups.some((g) => !g.claimed),
  };
}
