import { THREE as T } from '/client/kit/three.js';
import { height } from '../shared/field.js';

// Short-lived visual bodies only. Gameplay hits, launches and recoveries are
// resolved by the host, so these constraints never move a living player.
export function ragdoll(f, vx, vz) {
  const scale = f.body.scale.x,
    angle = f.angle;
  const hands = f.detachArms();
  const parts = [...f.feet, ...hands];
  const up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(),
    shift = new T.Vector3();
  const yaw = new T.Quaternion().setFromAxisAngle(up, angle);
  const root = f.root;
  const origin = root.position.clone();
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  for (const m of parts) {
    root.add(m);
    m.scale.setScalar(scale);
  }
  if (f.warning) f.warning.visible = false;
  f.suit.material = f.base;
  const particles = [],
    links = [];
  const step = 1 / 60;
  function joint(x, y, z, r) {
    const p = new T.Vector3(x, y, z).multiplyScalar(scale).applyQuaternion(yaw).add(origin);
    const prev = p
      .clone()
      .addScaledVector(
        new T.Vector3(vx * (0.6 + y * 0.46) + x * 3, 4 + y + z, vz * (0.6 + y * 0.46) + z * 2),
        -step,
      );
    particles.push({ p, prev, r: r * scale });
    return p;
  }
  function link(a, b) {
    links.push({ a, b, length: a.distanceTo(b) });
  }
  const hip = joint(0, 0.5, 0, 0.31),
    head = joint(0, 1.36, 0.04, 0.49);
  link(hip, head);
  const shoulders = [],
    tips = [];
  for (const d of [-1, 1]) {
    const shoulder = joint(0.37 * d, 0.85, 0, 0.2);
    shoulders.push(shoulder);
    link(shoulder, head);
    link(shoulder, hip);
    const boot = joint(0.18 * d, 0.13, -0.14, 0.17);
    tips.push(boot);
    link(boot, hip);
  }
  link(...shoulders);
  for (const [i, d] of [-1, 1].entries()) {
    const hand = joint(0.54 * d, 0.56, -0.21, 0.16);
    link(hand, shoulders[i]);
    tips.push(hand);
  }
  function simulate() {
    for (const { p, prev } of particles) {
      shift.subVectors(p, prev).multiplyScalar(0.99);
      prev.copy(p);
      p.add(shift);
      p.y -= 20 * step * step;
    }
    for (let j = 0; j < 5; j++) {
      for (const { a, b, length } of links) {
        shift.subVectors(b, a);
        shift.multiplyScalar(0.5 * (1 - length / Math.max(0.001, shift.length())));
        a.add(shift);
        b.sub(shift);
      }
      for (const { p, prev, r } of particles) {
        const floor = height(p.x, p.z) + r;
        if (p.y >= floor) continue;
        const speed = p.y - prev.y;
        p.y = floor;
        prev.y = floor + Math.min(0, speed) * 0.3;
        prev.x += 0.25 * (p.x - prev.x);
        prev.z += 0.25 * (p.z - prev.z);
      }
    }
  }
  let age = 0,
    remaining = 0;
  const basis = new T.Matrix4(),
    right = new T.Vector3(),
    front = new T.Vector3();
  return (dt) => {
    age += dt;
    remaining += Math.min(0.1, dt);
    while (remaining >= step) {
      simulate();
      remaining -= step;
    }
    axis.subVectors(head, hip).normalize();
    right.subVectors(shoulders[1], shoulders[0]).normalize();
    front.crossVectors(right, axis).normalize();
    right.crossVectors(axis, front);
    f.body.quaternion.setFromRotationMatrix(basis.makeBasis(right, axis, front));
    const size = scale * Math.min(1, Math.max(0, (1.75 - age) / 0.35));
    f.body.scale.setScalar(size);
    f.body.position.copy(hip).addScaledVector(axis, -0.5 * size);
    for (const [i, m] of parts.entries()) {
      const start = i < 2 ? hip : shoulders[i - 2];
      m.position.lerpVectors(start, tips[i], 0.68);
      m.quaternion.setFromUnitVectors(up, shift.subVectors(start, tips[i]).normalize()).multiply(yaw);
      m.scale.setScalar(size);
    }
    f.weapon.visible = false;
    f.shadow.position.set(hip.x, height(hip.x, hip.z) + 0.08, hip.z);
    f.shadow.scale.setScalar(size);
    return age >= 1.75;
  };
}
