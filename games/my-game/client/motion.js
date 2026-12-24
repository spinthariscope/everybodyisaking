import { skirmishBounds } from '../shared/adventure.js';
import { wet, kingSpeed } from '../shared/field.js';

// Only preview movement on the player's own screen. Every new snapshot replaces
// the base position, so lag, collisions or a lost key release cannot cause drift.
export function movementPreview(bounds = skirmishBounds) {
  const changes = [];
  function set(x, z, time) {
    const last = changes.at(-1);
    const length = Math.hypot(x, z) || 1;
    if (last && last.x === x / length && last.z === z / length) return;
    changes.push({ time, x: x / length, z: z / length });
  }
  function predict(x, z, now, received, ping) {
    const age = Math.max(0, now - received);
    // Replay recent changes in order, including stops and turns, for at most 140 ms.
    const from = now - Math.min(140, Math.max(0, ping) + age);
    while (changes.length > 1 && changes[1].time <= from) changes.shift();
    if (age > 200) return { x, z };
    for (let i = 0; i < changes.length; i++) {
      const move = changes[i];
      const ms = (changes[i + 1]?.time ?? now) - Math.max(from, move.time);
      const step = ((kingSpeed * ms) / 1000) * (wet(x, z) ? 0.42 : 1);
      x = Math.max(-bounds.width, Math.min(bounds.width, x + move.x * step));
      z = Math.max(bounds.north, Math.min(26, z + move.z * step));
    }
    return { x, z };
  }
  return { set, predict };
}
