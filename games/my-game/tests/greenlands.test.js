import { armies } from '../shared/armies.js';
import { forts } from '../shared/adventure.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../server.js';
import { blocksHit } from '../shared/enemies.js';
import { landingPoint, throwRange } from '../shared/companies.js';
import bot from '../bot.js';
import { movementPreview } from '../client/motion.js';

function room(
  n = 1,
  gentle = false,
  showcase = true,
  opposition = 'mixed',
  journey = 'skirmish',
  roaming = 'off',
) {
  const ctx = {
    time: 0,
    settings: { gentle, showcase, opposition, journey, roaming },
    addStat() {},
    broadcast(t, state) {
      this.state = state;
    },
    endMatch(r) {
      this.result = r.text;
    },
  };
  const match = game.create(ctx);
  const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i }));
  players.forEach((p) => match.onPlayerJoin(p));
  const send = (i, t, d) => match.onMessage(players[i], t, d);
  const tick = (steps = 1) => {
    for (let i = 0; i < steps; ++i) {
      ctx.time += 0.05;
      match.tick(0.05);
    }
    return ctx.state;
  };
  const king = (i = 0) => ctx.state.units.find((u) => u[1] === i && u[2] === 'king');
  tick();
  return { ctx, send, tick, match, players, king };
}

test('independent banner actions, validated input, and a reconnect without duplicate troops', () => {
  const { match, players, tick, send, king } = room(4);
  const initial = king().slice(3, 5);
  send(0, 'plant');
  send(0, 'order', 1);
  send(0, 'input', { x: Infinity, z: -1 });
  send(1, 'throw', { x: 0, z: 4 });
  send(2, 'decree', 1);
  const s = tick();
  assert.deepEqual(king().slice(3, 5), initial);
  assert.deepEqual(
    s.crowns.map((c) => c[2]),
    [2, 1, 0, 0],
  );
  match.onPlayerLeave(players[1]);
  assert.equal(tick().crowns.length, 3);
  match.onPlayerJoin(players[1]);
  assert.equal(tick().units.filter((u) => u[1] >= 0).length, 24);
  assert.equal(king(1)[7], 100);
});

test('the catapult only launches in range and has a cooldown', () => {
  const { send, tick, king } = room();
  send(0, 'launch');
  assert.equal(tick().reload, 0);
  for (let i = 0; i < 33; i++) {
    send(0, 'input', { x: 0.7, z: -1 });
    tick();
  }
  send(0, 'launch');
  assert.equal(tick().reload, 5);
  tick(12);
  assert.ok(king()[5] > 5);
  tick(24);
  assert.equal(king()[5], 0);
  assert.ok(king()[4] < -5);
});

test('an idle crown cannot drift indefinitely after losing input', () => {
  const { send, tick, king } = room();
  send(0, 'input', { x: 999, z: 0 });
  tick(20);
  const x = king()[3];
  assert.ok(x < 1.3 && x > 0);
  tick(30);
  assert.equal(king()[3], x);
});

function automatedParty(n, journey = 'adventure', roaming = 'off') {
  const party = room(n, false, true, 'mixed', journey, roaming);
  const { players, send, tick } = party;
  const brains = [];
  players.forEach((p, i) =>
    bot.mount({
      me: p.id,
      on(t, fn) {
        brains.push(fn);
      },
      send(t, d) {
        send(i, t, d);
      },
    }),
  );
  for (const think of brains) think(party.ctx.state);
  return {
    ...party,
    advance() {
      const state = tick();
      for (const think of brains) think(state);
      return state;
    },
  };
}
for (const journey of ['skirmish', 'adventure'])
  for (const n of [1, 2, 3, 4])
    test(journey + ' • ' + n + ' bot-led squads can finish', () => {
      const { ctx, advance } = automatedParty(n, journey);
      let split = false;
      const phases = new Set();
      for (let i = 0; i < 3000 && !ctx.result; i++) {
        const state = advance();
        phases.add(state.wave);
        const st = state.world?.stages;
        if (st?.[1] === 1 && st[2] === 1) split = true;
        if (st?.[3]) assert.ok(st[1] === 2 || st[2] === 2);
        if (st?.[4] || st?.[5]) assert.equal(st[3], 2);
        if (st?.[6]) assert.ok(st[4] === 2 || st[5] === 2);
        if (st?.[7]) assert.equal(st[6], 2);
        if (st?.[8]) assert.equal(st[7], 2);
      }
      if (journey === 'adventure') {
        assert.equal(split, n > 1);
        assert.deepEqual(ctx.state.world.stages, [2, 2, n === 1 ? 0 : 2, 2, 2, n === 1 ? 0 : 2, 2, 2, 2]);
        assert.ok(ctx.state.world.secondStop);
      }
      assert.deepEqual([...phases], [0, 1, 2]);
      assert.equal(ctx.result, 'The Greenlands are free!');
    });

test('an ally can bring a crown back into the same battle', () => {
  const { ctx, tick, king, send } = room(2);
  send(0, 'plant');
  send(1, 'plant');
  let rescues = 0;
  ctx.addStat = (id, key) => {
    if (id === 'p1' && key === 'saves') rescues++;
  };
  for (let i = 0; i < 160; i++) {
    if (i < 86) send(0, 'input', { x: 0, z: -1 });
    tick();
  }
  assert.equal(king()[7], 0);
  assert.ok(!ctx.result);
  send(1, 'recall');
  for (let i = 0; i < 170 && !rescues; i++) {
    const dx = king()[3] - king(1)[3],
      dz = king()[4] - king(1)[4],
      length = Math.max(1, Math.hypot(dx, dz));
    send(1, 'input', { x: dx / length, z: dz / length, attack: true });
    tick();
  }
  assert.equal(rescues, 1);
  assert.equal(king()[7], 65);
});

test('a missed decree gives two soldiers and cannot be claimed twice', () => {
  const { ctx, tick, send } = room(1, true);
  for (let i = 0; i < 75; i++) {
    if (i === 35) send(0, 'throw', { x: 0, z: -8 });
    send(0, 'input', { x: 0, z: -1, attack: true });
    tick();
  }
  for (let i = 0; i < 500 && !ctx.state.wave; i++) tick();
  assert.equal(ctx.state.wave, 1);
  const before = ctx.state.units.filter((u) => u[1] === 0).length;
  for (let i = 0; i < 460 && ctx.state.wave === 1; i++) tick();
  send(0, 'decree', 1);
  assert.equal(tick().units.filter((u) => u[1] === 0).length, before + 2);
  assert.equal(ctx.state.crowns[0][3], 1);
});

test('movement preview responds before the next snapshot and yields to the server on release', () => {
  const preview = movementPreview();
  preview.set(0, -1, 100);
  assert.ok(preview.predict(0, 18, 116, 90, 50).z < 18);
  preview.set(0, 0, 120);
  const stopped = preview.predict(0, 18, 140, 120, 50);
  assert.ok(Math.abs(stopped.z - (18 - 0.02 * 6.7)) < 0.001);
  assert.deepEqual(preview.predict(1, 17, 250, 240, 50), { x: 1, z: 17 });
});

test('movement preview limits lag, diagonals, water speed and map edges', () => {
  const preview = movementPreview();
  preview.set(1, 1, 0);
  const p = preview.predict(0, 0, 500, 490, 800);
  assert.ok(Math.abs(Math.hypot(p.x, p.z) - 6.7 * 0.14) < 0.001);
  assert.deepEqual(preview.predict(0, 0, 500, 200, 0), { x: 0, z: 0 });
  assert.deepEqual(preview.predict(14, 26, 510, 490, 80), { x: 14, z: 26 });
  preview.set(0, -1, 600);
  assert.ok(Math.abs(preview.predict(5, 0, 700, 700, 100).z + 0.67 * 0.42) < 0.001);
});

test('the showcase army fights, feeds wounded allies and rolls cheese through friendly ranks', () => {
  const { ctx, tick, send } = room();
  assert.deepEqual(
    ctx.state.units.slice(1, 6).map((u) => u[2]),
    ['knight', 'wizard', 'jester', 'chef', 'cheese'],
  );
  assert.ok(ctx.state.merchant.offers.includes('cheese'));
  const seen = new Set();
  for (let i = 0; i < 240; i++) {
    if (i < 75) send(0, 'input', { x: 0, z: -1, attack: true });
    const state = tick();
    for (const e of state.effects) seen.add(e[0]);
    if (state.wheels.length && state.units.some((u) => u[1] === 0 && u[5] > 0)) seen.add('friendly launch');
  }
  for (const event of ['fire', 'hammer', 'bread', 'heal', 'friendly launch'])
    assert.ok(seen.has(event), event);
});

test('each king has one banner for the whole army, even with old captain messages', () => {
  const { ctx, tick, send } = room(2);
  const [, knight, wizard] = ctx.state.units;
  send(0, 'promote', knight[0]);
  send(0, 'select', 1);
  send(0, 'assign', wizard[0]);
  send(0, 'style', 1);
  send(0, 'throw', { x: -2, z: -23 });
  const first = tick();
  assert.ok(first.crowns[0][5].flying);
  assert.equal(first.crowns[0][5].king, first.units[0][0]);
  assert.equal(first.crowns[1][5].planted, false);
  send(1, 'plant');
  const landed = tick(58);
  assert.equal(landed.crowns[0][2], 1);
  assert.equal(landed.crowns[1][2], 2);
  assert.equal(landed.crowns[0][5].z, 3);
  assert.equal(landed.crowns[0][5].style, 1);
  assert.equal(landed.crowns[1][5].style, 0);
  assert.ok(landed.units.slice(1, 6).every((u) => u[4] < 12));
  send(0, 'recall');
  const recalled = tick().crowns;
  assert.equal(recalled[0][5].planted, false);
  assert.equal(recalled[0][2], 0);
  assert.equal(recalled[1][5].planted, true);
});

function walk(send, tick, steps, x, z) {
  let state;
  for (let i = 0; i < steps; i++) {
    send(0, 'input', { x, z });
    state = tick();
  }
  send(0, 'input', { x: 0, z: 0 });
  return state;
}
test('one discovery pays everyone exactly once and only the buyer spends gold', () => {
  const { ctx, tick, send, match, players } = room(2);
  const start = ctx.state.merchant.z;
  const found = walk(send, tick, 17, -0.6, -1);
  assert.ok(found.merchant.z < start);
  assert.deepEqual(found.opened, [true, false]);
  assert.deepEqual(
    found.crowns.map((c) => c[6]),
    [10, 10],
  );
  send(1, 'buy', 'knight'); // away from the cart
  send(0, 'buy', 'feast'); // already healthy
  send(0, 'buy', 'cheese'); // too expensive
  assert.deepEqual(
    tick().crowns.map((c) => c[6]),
    [10, 10],
  );
  send(0, 'buy', 'knight');
  match.onPlayerLeave(players[1]);
  tick(12);
  match.onPlayerJoin(players[1]);
  const result = tick(60);
  assert.equal(result.earnings, 10);
  assert.deepEqual(
    result.crowns.map((c) => c[6]),
    [0, 10],
  );
  assert.deepEqual(
    result.crowns.map((c) => c[7]),
    [true, false],
  );
});
test('a normal merchant rolls a shared roster once and enforces one hire per king', (t) => {
  const roll = t.mock.method(Math, 'random', () => 0.95);
  for (const available of [false, true]) {
    roll.mock.mockImplementation(() => (available ? 0.1 : 0.95));
    const { ctx, tick, send } = room(1, true, false);
    const offers = ctx.state.merchant.offers;
    assert.equal(offers.includes('cheese'), available);
    assert.equal(ctx.state.units[5][2], 'knight');
    walk(send, tick, 33, 0, -1);
    send(0, 'throw', { x: 0, z: -8 });
    walk(send, tick, 48, 0, -1);
    for (let i = 0; i < 350 && !ctx.state.wave; i++) tick();
    const rally = tick();
    assert.equal(rally.wave, 1);
    assert.equal(rally.earnings, 20);
    assert.ok(rally.crowns[0][8]);
    assert.deepEqual(rally.merchant.offers, offers);
    send(0, 'buy', 'cheese');
    send(0, 'buy', 'knight');
    send(0, 'buy', 'knight');
    const end = tick();
    assert.equal(end.crowns[0][6], available ? 0 : 10);
    assert.equal(end.units.at(-1)[2], available ? 'cheese' : 'knight');
    assert.equal(tick(110).merchant.z, -9);
  }
});
test('a king can win combat gold for a player who stays on the hill', () => {
  const { ctx, tick, send } = room(2, true);
  walk(send, tick, 32, 0, -1);
  send(0, 'throw', { x: 0, z: -8 });
  walk(send, tick, 47, 0, -1);
  for (let i = 0; i < 220 && ctx.state.earnings === 0; i++) tick();
  assert.ok(ctx.state.earnings >= 10);
  assert.deepEqual(ctx.state.opened, [false, false]);
  assert.equal(ctx.state.crowns[1][6], ctx.state.earnings);
});

test('recall in midair cancels the throw and old orders cannot move a banner', () => {
  const { send, tick, king } = room();
  send(0, 'throw', { x: 7, z: 1 });
  tick(4);
  send(0, 'recall');
  send(0, 'order', 2);
  const c = tick(20).crowns[0];
  assert.equal(c[2], 0);
  assert.equal(c[5].flying, false);
  assert.deepEqual([c[5].x, c[5].z], king().slice(3, 5));
});

test('a feast heals surviving troops and leaves the hire available', () => {
  const { ctx, tick, send } = room(1, false, false);
  walk(send, tick, 33, 0, -1);
  send(0, 'throw', { x: 0, z: -8 });
  walk(send, tick, 48, 0, -1);
  for (let i = 0; i < 350 && !ctx.state.wave; i++) tick();
  assert.equal(ctx.state.wave, 1);
  assert.ok(ctx.state.units.some((u) => u[7] < u[8]));
  send(0, 'buy', 'feast');
  send(0, 'buy', 'feast');
  const healed = tick();
  assert.equal(healed.crowns[0][6], 10);
  assert.ok(healed.units.every((u) => u[7] === u[8]));
  send(0, 'buy', 'knight');
  assert.equal(tick().crowns[0][6], 0);
});

test('throw preview and in-flight target agree with the landed banner at map and range limits', () => {
  const { king } = room();
  const origin = { x: king()[3], z: king()[4] };
  assert.deepEqual(landingPoint(origin, origin), origin);
  assert.deepEqual(landingPoint(origin, { x: -30, z: 33 }), { x: -14, z: 26 });
  for (const aim of [
    { x: 0, z: 14 },
    { x: -5, z: 1 },
    { x: 99, z: -99 },
    { x: -30, z: 33 },
  ]) {
    const { send, tick } = room();
    const point = landingPoint(origin, aim);
    assert.ok(Math.hypot(point.x - origin.x, point.z - origin.z) <= throwRange + 1e-6);
    send(0, 'throw', aim);
    const flight = tick().crowns[0][5];
    assert.deepEqual(flight.target, point);
    const result = tick(12).crowns[0][5];
    assert.equal(result.flying, false);
    assert.ok(Math.hypot(result.x - point.x, result.z - point.z) < 0.01);
  }
});

test('the mixed playtest includes every enemy and still rewards the first defeat', () => {
  const { ctx, tick, send } = room();
  assert.deepEqual(
    new Set(ctx.state.units.filter((u) => u[1] === -1).map((u) => u[2])),
    new Set(['archer', 'shield', 'baron', 'bandit', 'bomber']),
  );
  walk(send, tick, 35, 0, -1);
  send(0, 'throw', { x: 0, z: -8 });
  for (let i = 0; i < 250 && !ctx.state.earnings; i++) tick();
  assert.equal(ctx.state.earnings, 10);
});

test('shield coverage depends on facing and breaks when airborne', () => {
  const unit = { kind: 'shield', x: 0, z: 0, face: Math.PI, y: 0 };
  assert.ok(blocksHit(unit, { x: 0, z: 2 }));
  assert.ok(!blocksHit(unit, { x: 0, z: -2 }));
  assert.ok(!blocksHit(unit, { x: 3, z: 0 }));
  assert.ok(!blocksHit({ ...unit, y: 0.6 }, { x: 0, z: 2 }));
});

for (const kind of ['shield', 'archer', 'bomber', 'baron', 'bandit']) {
  test('practice encounter • ' + kind, () => {
    const { ctx, tick, send } = room(1, true, true, kind);
    const enemies = ctx.state.units.filter((u) => u[1] === -1);
    assert.ok(enemies.length && enemies.every((u) => u[2] === kind));
    const seen = new Set();
    for (let i = 0; i < 320 && !ctx.state.wave; i++) {
      if (i === 35) send(0, 'throw', { x: 0, z: -9 });
      if (i < 80) send(0, 'input', { x: 0, z: -1, attack: true });
      const s = tick();
      for (const shot of s.shots) seen.add(shot[0] ? 'bomb' : 'arrow');
      for (const e of s.effects) seen.add(e[0]);
      for (const u of s.units) {
        if (u[11]) seen.add('warning');
        assert.ok(u.slice(3, 8).every(Number.isFinite));
      }
    }
    assert.equal(ctx.state.wave, 1, kind);
    assert.ok(seen.has('fall'));
    const expected = {
      shield: ['block'],
      archer: ['arrow'],
      bomber: ['bomb', 'blast'],
      baron: ['warning', 'slam'],
      bandit: [],
    };
    for (const event of expected[kind]) assert.ok(seen.has(event), event);
  });
}

test('hard hits bounce, transfer momentum and settle during a mixed charge', () => {
  const { tick, send, ctx } = room(1, true);
  let bounce = false,
    collision = false;
  for (let i = 0; i < 320 && !ctx.state.wave; i++) {
    if (i === 35) send(0, 'throw', { x: 0, z: -9 });
    if (i < 80) send(0, 'input', { x: 0, z: -1, attack: true });
    const s = tick();
    if (s.effects.some((e) => e[0] === 'bump')) collision = true;
    if (s.effects.some((e) => e[0] === 'land') && s.units.some((u) => u[5] === 0.01)) bounce = true;
  }
  assert.ok(bounce && collision);
  assert.ok(tick(45).units.every((u) => u[5] === 0));
});

for (const method of ['camp', 'guard', 'ally'])
  test('recover an actual casualty via ' + method, () => {
    const { advance, tick, send, king, ctx } = automatedParty(method === 'ally' ? 2 : 1);
    let wounded;
    for (let i = 0; i < 1400 && !ctx.result && !wounded; i++) wounded = advance().world.wounded[0];
    assert.ok(wounded);
    const [id, owner, , x, z] = wounded;
    const i = method === 'ally' ? 1 - owner : owner;
    send(i, 'recall');
    const goal = method === 'camp' ? [4, -20] : [x, z];
    for (let j = 0; j < 250; j++) {
      const dx = goal[0] - king(i)[3],
        dz = goal[1] - king(i)[4],
        d = Math.hypot(dx, dz);
      if (d < 2) break;
      send(i, 'input', { x: dx / d, z: dz / d });
      tick();
    }
    send(i, 'input', { x: 0, z: 0 });
    if (method !== 'camp') send(i, 'plant');
    const progress = tick(18).world.wounded.find((u) => u[0] === id)?.[5];
    assert.ok(progress > 0 && progress < 1);
    const recovered = tick(22).units.find((u) => u[0] === id);
    assert.equal(recovered[1], owner);
    assert.equal(recovered[7], Math.ceil(recovered[8] * (method === 'camp' ? 1 : 0.6)));
  });

test('gold is shared while the rescued Jester joins only the finder once', () => {
  const { ctx, king, send, tick, advance } = automatedParty(2);
  for (let i = 0; i < 900 && ctx.state.world.stages[2] !== 2; i++) advance();
  assert.equal(ctx.state.world.stages[2], 2);
  for (const i of [0, 1]) {
    send(i, 'input', { x: 0, z: 0 });
    send(i, 'recall');
  }
  function visit(x, z) {
    for (let j = 0; j < 180; j++) {
      const dx = x - king(1)[3],
        dz = z - king(1)[4],
        d = Math.hypot(dx, dz);
      if (d < 1) break;
      send(1, 'input', { x: dx / d, z: dz / d });
      tick();
    }
    send(1, 'input', { x: 0, z: 0 });
    return tick(5);
  }
  const gold = ctx.state.crowns.map((c) => c[6]);
  visit(27, -41);
  assert.deepEqual(
    visit(27, -41).crowns.map((c) => c[6]),
    gold.map((n) => n + 10),
  );
  const count = () =>
    ctx.state.crowns.map((c) => ctx.state.units.filter((u) => u[1] === c[1] && u[2] === 'jester').length);
  const before = count();
  assert.ok(visit(26, -55).world.freed);
  visit(26, -55);
  assert.deepEqual(
    count(),
    before.map((n, i) => n + i),
  );
});

function detour(party, index) {
  const { ctx, tick, advance, king, send } = party;
  const f = forts[index],
    i = index % 2;
  const stage = [2, 2, 5, 5, 6, 6][index];
  for (let n = 0; n < 2400 && ctx.state.world.stages[stage] !== 2; n++) advance();
  assert.equal(ctx.state.world.stages[stage], 2);
  for (const j of [0, 1]) {
    send(j, 'recall');
    send(j, 'input', { x: 0, z: 0 });
  }
  for (let n = 0; n < 240; n++) {
    const dx = f.x - king(i)[3],
      dz = f.z - king(i)[4],
      d = Math.hypot(dx, dz);
    if (d < 1) break;
    send(i, 'input', { x: dx / d, z: dz / d });
    tick();
  }
  send(i, 'input', { x: 0, z: 0 });
  tick(8);
}
for (const [j, f] of forts.entries())
  test('plant and defend ' + f.name + ' for the whole party', () => {
    const party = automatedParty(2);
    const { tick, send, advance, ctx } = party;
    detour(party, j);
    const i = j % 2;
    send(i, 'throw', { x: f.x, z: f.z });
    assert.deepEqual(tick(25).world.posts[j], [-1, 0]);
    send(i, 'recall');
    send(i, 'plant');
    assert.ok(tick(8).world.posts[j][1] > 0);
    send(i, 'recall');
    assert.equal(tick().world.posts[j][1], 0);
    const gold = ctx.state.crowns.map((c) => c[6]);
    send(i, 'plant');
    assert.deepEqual(tick(200).world.posts[j], [i, 1]);
    assert.deepEqual(
      tick(120).crowns.map((c) => c[6]),
      gold.map((n) => n + 10),
    );
    send(i, 'recall');
    if (f.target) {
      let seen = false;
      for (let n = 0; n < 1000 && !ctx.result; n++) {
        const s = advance();
        if (s.world.stages[f.target] === 2) break;
        if (s.world.stages[f.target] !== 1) continue;
        const kinds = s.units.filter((u) => u[1] === -1).map((u) => u[2]);
        if (!kinds.length) continue;
        seen = true;
        if (f.cut === 'escort') assert.deepEqual(kinds, ['boss']);
        else assert.ok(!kinds.includes(f.cut));
      }
      assert.ok(seen);
    }
  });

for (const [type, def] of Object.entries(armies)) {
  test('roaming playtest • ' + def.name + ' • steal the flag and convert survivors', () => {
    const { advance, ctx } = automatedParty(1, 'adventure', type);
    const first = ctx.state;
    assert.equal(first.world.armies[0].type, type);
    assert.equal(first.units.filter((u) => u[1] === -1).length, def.line.length + 1);
    assert.equal(first.units.filter((u) => u[12] === type).length, 1);
    const phases = new Set();
    let volunteers = 0;
    for (let i = 0; i < 600 && !ctx.result && !ctx.state.wave; i++) {
      const s = advance();
      const g = s.world.armies[0];
      if (!g) continue;
      phases.add(g.order);
      if (g.order === 'dropped') volunteers = Math.max(volunteers, g.men.length);
    }
    assert.equal(ctx.state.wave, 1);
    assert.ok(phases.has('march') && phases.has('dropped'));
    if (['hunt', 'legion', 'relief', 'rival'].includes(type))
      assert.ok(phases.has('throw') && phases.has('charge'));
    if (['caravan', 'scout'].includes(type)) assert.ok(phases.has('flee'));
    if (['reclaim', 'patrol'].includes(type)) assert.ok(phases.has('guard'));
    assert.ok(volunteers > 0 && volunteers <= 2);
    assert.equal(
      ctx.state.units.filter((u) => u[1] === 0).length + ctx.state.world.wounded.length,
      6 + volunteers,
    );
    assert.equal(
      ctx.state.crowns[0][6],
      (type === 'caravan' ? 30 : 10) + 10 + ctx.state.opened.filter(Boolean).length * 10,
    );
  });
}
test('army sightings freeze out of sight and update on rediscovery', () => {
  const { tick, send } = room(1, true, true, 'mixed', 'adventure', 'reclaim');
  let s = tick();
  for (let i = 0; i < 60; i++) {
    send(0, 'input', { x: 1, z: 0 });
    s = tick();
  }
  assert.equal(s.world.armies[0].order, 'lost');
  assert.deepEqual(tick(15).world.armies[0], s.world.armies[0]);
  for (let i = 0; i < 210; i++) {
    send(0, 'input', { x: -0.64, z: -1 });
    s = tick();
    if (s.world.armies[0].order !== 'lost') break;
  }
  assert.notEqual(s.world.armies[0].order, 'lost');
});

test('two kings share a captured flag reward and only its finder recruits', () => {
  const { advance, ctx } = automatedParty(2, 'adventure', 'legion');
  for (let i = 0; i < 600 && !ctx.state.wave; i++) advance();
  const { world, units, crowns, opened } = ctx.state;
  assert.equal(ctx.state.wave, 1);
  assert.ok(world.claim.joined >= 1);
  for (const c of crowns) {
    const total =
      units.filter((u) => u[1] === c[1]).length + world.wounded.filter((u) => u[1] === c[1]).length;
    assert.equal(total, 6 + (world.claim.slot === c[1] ? world.claim.joined : 0));
    assert.equal(c[6], 20 + opened.filter(Boolean).length * 10);
  }
});
test('normal dispatch waits for the bridge and begins with a scout or patrol', () => {
  const { advance, ctx } = automatedParty(1, 'adventure', 'mixed');
  for (let i = 0; i < 500; i++) {
    const s = advance();
    if (s.wave < 2) assert.deepEqual(s.world.armies, []);
    if (s.world.armies.length) break;
  }
  assert.ok(['scout', 'patrol'].includes(ctx.state.world.armies[0].type));
});
test('Skirmish ignores roaming practice selections', () => {
  const { ctx } = room(1, false, true, 'mixed', 'skirmish', 'rival');
  assert.equal(ctx.state.world, null);
  assert.ok(!ctx.state.units.some((u) => u[12]));
});
