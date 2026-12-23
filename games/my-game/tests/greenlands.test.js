import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../server.js';
import bot from '../bot.js';
import { movementPreview } from '../client/motion.js';

function room(n = 1, gentle = false) {
  const ctx = {
    time: 0,
    settings: { gentle },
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

test('four separate commands, validated input, and a reconnect without duplicate troops', () => {
  const { match, players, tick, send, king } = room(4);
  const initial = king().slice(3, 5);
  send(0, 'order', 2);
  send(0, 'order', 99);
  send(0, 'input', { x: Infinity, z: -1 });
  send(1, 'order', 3);
  send(2, 'decree', 1);
  const s = tick();
  assert.deepEqual(king().slice(3, 5), initial);
  assert.deepEqual(
    s.crowns.map((c) => c[2]),
    [2, 3, 0, 0],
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

for (const n of [1, 2, 3, 4])
  test(n + ' bot-led squad(s) can cross, choose upgrades and win', () => {
    const { ctx, players, send, tick } = room(n);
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
    const phases = new Set();
    for (let i = 0; i < 1200 && !ctx.result; i++) {
      const state = tick();
      phases.add(state.wave);
      for (const think of brains) think(state);
    }
    assert.deepEqual([...phases], [0, 1, 2]);
    assert.equal(ctx.result, 'The Greenlands are free!');
  });

test('an ally can bring a crown back into the same battle', () => {
  const { ctx, tick, king, send } = room(2);
  send(0, 'order', 2);
  send(1, 'order', 2);
  let rescues = 0;
  ctx.addStat = (id, key) => {
    if (id === 'p1' && key === 'saves') rescues++;
  };
  for (let i = 0; i < 130; i++) {
    if (i < 86) send(0, 'input', { x: 0, z: -1 });
    tick();
  }
  assert.equal(king()[7], 0);
  assert.ok(!ctx.result);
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
  send(0, 'order', 1);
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
