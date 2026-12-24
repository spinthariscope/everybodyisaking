import { armies } from '../shared/armies.js';
import { forts, captureRadius, caches, roadX, camps, prisoner, mill } from '../shared/adventure.js';
import { blastRadius, slamRadius } from '../shared/enemies.js';
import { THREE as T } from '/client/kit/three.js';
import { chests, standards, radius } from '../shared/companies.js';
import { kingdoms, ground, height, span, catapult } from '../shared/field.js';

const gold = 0xffc338,
  oak = 0x925332,
  dark = 0x392941,
  cream = 0xfff1c5;
const shapes = {
  box: new T.BoxGeometry(),
  rock: new T.DodecahedronGeometry(0.5),
  cone: new T.ConeGeometry(0.5, 1, 8),
  drum: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cap: new T.CylinderGeometry(0.36, 0.5, 1, 8),
  gem: new T.OctahedronGeometry(0.5),
  blade: new T.ConeGeometry(0.5, 1, 3, 1, true),
};
const tint = new T.Color();
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
// Batch all rigid details of a model into one vertex-colored mesh.
class Model {
  constructor() {
    this.pos = [];
    this.rgb = [];
  }
  add(shape, color, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    const g = shapes[shape],
      p = g.attributes.position;
    tint.set(color);
    const mat = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz))
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    const v = new T.Vector3();
    for (let i = 0; i < (g.index?.count ?? p.count); i++) {
      v.fromBufferAttribute(p, g.index ? g.index.getX(i) : i).applyMatrix4(mat);
      this.pos.push(v.x, v.y, v.z);
      this.rgb.push(tint.r, tint.g, tint.b);
    }
  }
  box(...args) {
    this.add('box', ...args);
  }
  build(parent, x = 0, y = 0, z = 0) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, colors);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
}
const colors = new T.MeshLambertMaterial({ flatShading: true, vertexColors: true });

function pennant(m, x, y, z, c, size = 1, mark = 0) {
  m.box(oak, x, y + 1.45 * size, z, 0.068 * size, 3 * size, 0.068 * size);
  m.add('gem', gold, x, y + 3 * size, z, 0.21 * size, 0.34 * size, 0.21 * size);
  const cx = x + 0.48 * size,
    cy = y + 2.39 * size;
  m.box(gold, cx, y + 2.84 * size, z, 1.11 * size, 0.07 * size, 0.07 * size);
  m.box(c, cx, cy, z, 0.92 * size, 0.86 * size, 0.052 * size);
  m.box(c, cx, cy - 0.36 * size, z, 0.65 * size, 0.65 * size, 0.05 * size, Math.PI / 4);
  m.box(gold, cx, cy + 0.31 * size, z, 0.93 * size, 0.046 * size, 0.064 * size);
  if (mark === 0) m.box(cream, cx, cy - 0.08 * size, z, 0.33 * size, 0.33 * size, 0.07 * size, Math.PI / 4);
  else if (mark === 1) {
    m.box(cream, cx, cy - 0.13 * size, z, 0.31 * size, 0.31 * size, 0.07 * size, Math.PI / 4);
    for (const d of [-1, 1])
      m.add(
        'drum',
        cream,
        cx + d * 0.105 * size,
        cy - 0.025 * size,
        z,
        0.27 * size,
        0.076 * size,
        0.27 * size,
        0,
        Math.PI / 2,
      );
  } else {
    m.add('drum', cream, cx, cy - 0.07 * size, z, 0.35 * size, 0.08 * size, 0.35 * size, 0, Math.PI / 2);
    for (let i = 0; i < mark; i++)
      m.box(cream, cx, cy - 0.07 * size, z, 0.12 * size, 0.55 * size, 0.07 * size, (i * Math.PI) / mark);
  }
}

export function scenery(stage, sparse = false, adventure = false) {
  // Only decorative details vary. Navigation, ground, bridge and troop models are identical.
  const { scene, sun } = stage,
    m = new Model();
  sun.position.set(-30, 50, 20);
  sun.intensity = 2.05;
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  hemi.intensity = 1.94;
  hemi.groundColor.set(0xd4b7aa);
  let seed = 8971;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const shift = adventure ? 286 : 0;
  const regions = [];
  // Triangulated rolling pasture with a worn road and exposed riverbanks.
  const bank = (x, z) => [x, ground(x, z), z];
  function tri(a, b, c, color) {
    m.pos.push(...a, ...b, ...c);
    tint.set(color);
    for (let j = 0; j < 3; j++) m.rgb.push(tint.r, tint.g, tint.b);
  }
  // Build the extended pasture in strips so distant terrain can be culled.
  for (let iz = -40 - shift; iz < 36; iz++) {
    if (iz >= -span && iz < span) continue;
    for (let ix = -40; ix < 40; ix++) {
      const grass = pick([0x91c951, 0x95cd56, 0x96cb54, 0x97ce57, 0x90c750]);
      const road =
        Math.abs(Math.abs(ix + 0.5) - (adventure ? roadX(iz + 0.5) : 0)) <
        (Math.abs(iz) < 9 ? 2.55 : 3.25) + rand() * 0.55;
      const regionGrass =
        iz < -217
          ? pick([0x756b89, 0x706480, 0x776887])
          : iz < -110
            ? ix < 0
              ? pick([0x3e947e, 0x4b998e])
              : pick([0xe1ae42, 0xefbe54])
            : iz < -71
              ? iz < -99
                ? 0x83ad71
                : 0xa5be56
              : iz < -28
                ? ix < 0
                  ? 0x54985b
                  : 0xced05f
                : grass;
      const col = road
        ? pick([0xeac078, 0xefc880, 0xe9bc76])
        : iz < -28 && (iz < -110 || rand() < 0.88)
          ? regionGrass
          : grass;
      const a = bank(ix, iz),
        b = bank(ix + 1, iz),
        c = bank(ix, iz + 1),
        d = bank(ix + 1, iz + 1);
      tri(a, c, b, col);
      tri(c, d, b, col);
    }
    if (adventure && iz < -21 && (iz + 326) % 16 === 15) {
      regions.push({ mesh: m.build(scene), z: iz - 7 });
      m.pos.length = 0;
      m.rgb.length = 0;
    }
  }
  for (const s of [-1, 1]) {
    m.box(0xb78153, 0, -0.91, s * 5.32, 84, 1.8, 0.65);
    for (let i = 0; i < (sparse ? 24 : 55); i++) {
      const x = rand() * 65 - 32;
      if (Math.abs(x) > 2.7)
        m.add(
          'rock',
          pick([0x938f87, 0xd5bb8c, 0xb6ad98]),
          x,
          -0.48,
          s * (4.9 - rand() * 0.4),
          1 + rand(),
          0.85 + rand() * 0.6,
          1,
        );
    }
  }
  m.box(0x31b8ce, 0, -0.64, 0, 85, 0.08, 10);
  for (let i = 0; i < (sparse ? 50 : 160); i++)
    m.box(
      pick([0x84e5df, 0x42cbdb, 0xcef6eb]),
      rand() * 68 - 34,
      -0.586,
      rand() * 9.8 - 4.9,
      0.25 + rand() * 1.5,
      0.014,
      0.04 + rand() * 0.1,
    );
  for (let i = 0; i < 20; i++) {
    const z = -4.75 + i * 0.5;
    m.box(
      i % 3 ? 0xbe7946 : 0xcf9054,
      0,
      height(0, z) - 0.11,
      z,
      5.24,
      0.23,
      0.48,
      0,
      0.125 * Math.sin(z * 0.314),
    );
    for (const s of [-1, 1]) m.box(dark, 2.1 * s, height(0, z) + 0.032, z, 0.09, 0.03, 0.09);
  }
  for (const s of [-1, 1])
    for (let i = -5; i <= 5; i += 2.5) {
      m.box(oak, s * 2.55, height(0, i) - 0.4, i, 0.26, 2.1, 0.28);
      m.box(0xe2a856, s * 2.55, height(0, i) + 0.52, i, 0.31, 0.14, 0.32);
      if (i < 5)
        m.box(
          oak,
          s * 2.55,
          height(0, i + 1.25) + 0.35,
          i + 1.25,
          0.14,
          0.15,
          2.6,
          0,
          0.12 * Math.sin((i + 1.25) * 0.314),
        );
    }
  for (let i = 0; i < 36; i++) {
    const x = rand() * 115 - 57,
      z = -38 - shift - rand() * 24,
      h = 10 + rand() * 25;
    m.add('cone', pick([0x6f9fba, 0x87a4bb, 0x7899ac]), x, h * 0.5 - 3, z, 22, h, 21);
    m.add('cone', 0xfff9f3, x, h * 0.855 - 2.9, z, 6.48, h * 0.3, 6.4);
  }
  for (let i = 0; i < (sparse ? 8 : 23); i++) {
    const x = rand() * 120 - 60,
      z = -22 - rand() * 33,
      y = 10 + rand() * 17;
    for (let a = 0; a < 4; a++) m.add('rock', 0xfffdf2, x + a * 2, y, z, 7, 2 + rand() * 3, 4);
  }
  function tree(x, z, s) {
    const y = ground(x, z);
    m.add('drum', oak, x, y + s, z, s * 0.41, s * 2.4, s * 0.41);
    if (rand() < 0.4)
      for (let j = 0; j < 3; j++)
        m.add(
          'cone',
          [0x246b55, 0x338152, 0x66a647][j],
          x,
          y + (1.8 + j * 0.9) * s,
          z,
          s * (2.6 - j * 0.43),
          s * 2.45,
          s * (2.6 - j * 0.43),
        );
    else {
      const c = pick([
        [0x5b983a, 0x87b943],
        [0xd49725, 0xffc445],
        [0x328955, 0x62ad42],
      ]);
      m.add('rock', c[0], x, y + s * 2.5, z, s * 3, s * 2.8, s * 2.75);
      m.add('rock', c[1], x - 0.4 * s, y + s * 3.27, z, s * 2.4, s * 2.2, s * 2.3);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < (sparse ? 18 : 65); i++) {
      const z = rand() * 65 - 34;
      if (Math.abs(z) > 6) tree(s * ((adventure && z < 0 ? 32 : 16) + rand() * 16), z, 0.75 + rand() * 1.35);
    }
    for (const [x, z] of [
      [11, 13],
      [15, 19],
      [12, -7],
      [16, -17],
    ])
      tree(x * s, z, 1.4);
    for (let j = 0; j < 6; j++) {
      const z = 9 + j * 2,
        x = 8.25 * s,
        y = ground(x, z);
      m.box(oak, x, y + 0.5, z, 0.19, 1.35, 0.19);
      for (const dy of [0.38, 0.87])
        m.box(0xc98949, x, ground(x, z + 1) + dy, z + 1, 0.12, 0.17, 2.12, 0, -0.5 * (ground(x, z + 2) - y));
    }
    pennant(m, s * 3.25, 0, 5.6, 0x188e85, 1.36, 2);
    pennant(m, s * 3.25, 0, -5.6, 0x78224b, 1.36, 0);
  }
  for (let i = 0; i < (sparse ? 135 : 1350); i++) {
    const x = rand() * 40 - 20,
      z = rand() * 52 - 26,
      y = ground(x, z);
    if (Math.abs(z) < 5.2) continue;
    if (Math.abs(x) < 3.8) {
      m.add('gem', 0xd6a561, x, y + 0.025, z, 0.08 + rand() * 0.32, 0.065, 0.16);
      continue;
    }
    const h = 0.14 + rand() * 0.24;
    for (const a of [-1, 1])
      m.add(
        'blade',
        pick([0x5da23c, 0x78af37, 0xc4dd57]),
        x + a * 0.065,
        y + h * 0.36,
        z,
        0.09,
        h,
        0.1,
        -a * 0.34,
      );
    if (rand() < 0.28)
      m.add('gem', pick([cream, 0xffb719, 0xff7051, 0xc384eb]), x, y + h * 0.83, z, 0.17, 0.16, 0.17);
  }
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * (9 + rand() * 5),
      z = 8 + rand() * 11,
      y = ground(x, z);
    m.add('rock', 0xfff4de, x, y + 0.55, z, 1.34, 1, 1);
    m.box(dark, x - 0.53, y + 0.57, z, 0.49, 0.5, 0.5);
    for (const dx of [-0.33, 0.33])
      for (const dz of [-0.23, 0.23]) m.box(dark, x + dx, y + 0.19, z + dz, 0.13, 0.42, 0.13);
  }
  // Keep, gatehouse, pennants and two tiled-roof cottages.
  const stone = 0xd6cec0,
    roof = 0x346092;
  const keepStart = m.pos.length;
  m.box(stone, 0, 5, -31, 24, 6, 4);
  m.box(dark, 0, 4, -28.94, 3.8, 5, 0.3);
  m.add('drum', dark, 0, 6.5, -28.94, 3.8, 0.33, 3.8, 0, Math.PI / 2);
  for (let i = -11; i <= 11; i += 2) m.box(stone, i, 8.5, -29.4, 1.22, 1.6, 1.2);
  for (const [x, z, h] of [
    [-10, -30, 11],
    [10, -30, 11],
    [-4, -29, 9],
    [4, -29, 9],
    [0, -35, 15],
    [-6, -35, 13],
    [6, -35, 13],
  ]) {
    m.add('drum', stone, x, h / 2 + 2, z, 3.9, h, 3.9);
    m.add('drum', 0xf9e9cc, x, h + 1.65, z, 4.42, 1.3, 4.42);
    m.add('cone', roof, x, h + 4.4, z, 5, 5, 5);
    m.box(dark, x, h - 0.25, z + 1.93, 0.49, 1.36, 0.23);
    pennant(m, x, h + 6.32, z, 0xe33356, 0.9);
  }
  if (adventure) for (let i = keepStart + 2; i < m.pos.length; i += 3) m.pos[i] -= shift;
  if (!adventure)
    for (const x of [-12, 12]) {
      m.box(cream, x, 3.1, -23, 5, 4, 4);
      m.add('cone', 0xcc5740, x, 6, -23, 7.5, 3.7, 7.5);
      m.box(oak, x, 2.9, -20.96, 1.45, 3, 0.14);
      for (const dx of [-1.65, 1.65]) m.box(dark, x + dx, 3.2, -20.92, 0.87, 1, 0.16);
    }
  const mx = adventure ? mill.x : -10,
    mz = adventure ? mill.z - 2.06 : -13;
  const millY = ground(mx, mz);
  const millBody = new Model();
  millBody.add('cap', cream, mx, millY + 3, mz, 4, 6.7, 4);
  millBody.add('cone', 0xb64939, mx, millY + 7.6, mz, 4.4, 3.7, 4.4);
  const tower = millBody.build(scene);
  const blades = new Model();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    blades.box(oak, -Math.sin(a) * 2, Math.cos(a) * 2, 0, 0.18, 4, 0.18, a);
    blades.box(cream, -Math.sin(a) * 2.65, Math.cos(a) * 2.65, 0.06, 0.72, 2.8, 0.09, a);
    for (const j of [1.3, 2.2, 3.1, 4])
      blades.box(oak, -Math.sin(a) * j, Math.cos(a) * j, 0.14, 0.8, 0.08, 0.09, a);
  }
  blades.add('drum', oak, 0, 0, 0.2, 0.63, 0.5, 0.63, 0, Math.PI / 2);
  const rotor = blades.build(scene, mx, millY + (adventure ? 3.3 : 5), mz + 2.06);
  const landmarks = [];
  function landmark(model, x, z, width = 2) {
    landmarks.push({ mesh: model.build(scene, x, ground(x, z), z), x, z, width });
  }
  if (adventure) {
    // Leave both roads clear. Nearby trees fade out of the chase camera's sight line.
    for (const s of [-1, 1]) {
      for (let i = 0; i < (sparse ? 32 : 68); i++) {
        const z = -25 - rand() * 282;
        tree(s * (32 + rand() * 6), z, 0.85 + rand() * 1.5);
      }
      for (let i = 0; i < 15; i++) {
        const z = -27 - i * 5.8;
        const x = s * (roadX(z) + 6 + rand() * 3);
        if (z < -32 && z > -65 && s > 0) continue;
        const pine = new Model(),
          size = 0.75 + rand() * 0.65;
        pine.box(oak, 0, 0.85, 0, 0.48, 2, 0.48);
        for (let j = 0; j < 3; j++)
          pine.add(
            'cone',
            [0x175647, 0x22765b, 0x4fa766][j],
            0,
            (2 + j) * size,
            0,
            (3.2 - j * 0.45) * size,
            2.8 * size,
            (3.2 - j * 0.45) * size,
          );
        landmark(pine, x, z, 2.2);
      }
    }
    for (let i = 0; i < 12; i++) {
      const rock = new Model(),
        size = 2 + rand() * 4;
      rock.add('rock', 0x77868a, 0, 0.7, 0, size, 3 + size * 0.6, size);
      rock.add('rock', 0x568948, 0, 1.6 + size * 0.31, 0, size * 0.85, 1.5, size * 0.8);
      landmark(rock, rand() * 7 - 3.5, -34 - i * 2.5, 3);
    }
    for (const [x, z] of [
      [10, -38],
      [25, -35],
      [11, -52],
      [27, -49],
      [15, -61],
      [6, -31],
    ]) {
      const house = new Model();
      house.box(cream, 0, 1.7, 0, 4.4, 3.7, 3.8);
      house.add('cone', 0xb74436, 0, 4.35, 0, 6.8, 3.2, 6.5);
      house.box(oak, 0, 0.94, 1.93, 1.1, 2, 0.14);
      house.box(stone, 1.25, 4, -0.5, 0.65, 2.7, 0.65);
      for (const d of [-1, 1]) {
        house.box(oak, d * 2.1, 1.8, 1.92, 0.24, 3.7, 0.13);
        house.box(0x40658a, d * 1.26, 2.1, 1.95, 0.73, 1, 0.14);
        house.box(gold, d * 1.26, 2.1, 2.04, 0.1, 1, 0.08);
      }
      landmark(house, x, z, 3.5);
    }
    for (const z of [-80, -86, -92, -197, -207, -215, -252, -265, -295, -304])
      for (const d of [-1, 1]) {
        const tent = new Model();
        if (z > -220) {
          tent.add('cone', 0xa43342, 0, 1.4, 0, 5, 3.2, 5);
          tent.add('cone', dark, 0, 0.8, 1.5, 1.8, 2.2, 1.8);
        } else tent.add('drum', stone, 0, 1.4, 0, 1.4, 3.4, 1.4);
        pennant(tent, 0, 2.8, 0, 0x842449, 1.35, 0);
        landmark(tent, d * (z > -220 ? 8 : 5), z, 2.4);
      }
    // Oversized mushrooms and stacked cheese wheels mark the two Wildlands roads.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        const z = -112 - i * 3.9,
          x = side * (i % 2 ? 26 + rand() * 3 : Math.max(2, roadX(z) - 7 - rand() * 4));
        if (forts.some((f) => Math.hypot(x - f.x, z - f.z) < 6)) continue;
        const m = new Model(),
          r = 0.7 + rand() * 1.2;
        if (side < 0) {
          m.add('drum', cream, 0, 1.1 * r, 0, 0.82 * r, 2.3 * r, 0.82 * r);
          m.add('cone', i % 3 ? 0xde4143 : 0x9556c9, 0, 2.45 * r, 0, 3.6 * r, 1.65 * r, 3.6 * r);
          for (let j = 0; j < 6; j++)
            m.add(
              'rock',
              cream,
              Math.sin(j * 1.05) * r,
              2.4 * r,
              Math.cos(j * 1.05) * r,
              0.46 * r,
              0.36 * r,
              0.46 * r,
            );
        } else {
          for (let j = 0; j <= i % 3; j++) {
            m.add('drum', 0xf6ae27, 0, (j + 0.5) * r, 0, 3 * r, r, 3 * r);
            m.add('drum', 0xffe064, 0, (j + 0.51) * r, 0, 3.04 * r, 0.72 * r, 3.04 * r);
            for (const a of [-0.5, 0.3])
              m.add('gem', 0xbf7625, a * r, (j + 0.5) * r, 1.43 * r, 0.38 * r, 0.4 * r, 0.28 * r);
          }
        }
        landmark(m, x, z, 2.7);
      }
      for (let j = 0; j < 16; j++) {
        const m = new Model(),
          h = 3 + rand() * 5;
        m.add('rock', 0x483d5a, 0, 0.5, 0, 4, h, 4);
        m.add('cone', 0xc16080, 0.4, h * 0.37, 0, 1.4, 2, 1.4);
        landmark(m, side * (13 + rand() * 16), -222 - j * 5.3, 3);
      }
      for (const z of [-207, -263]) {
        const m = new Model();
        m.add('drum', z === -207 ? 0xc58f54 : 0x403751, 0, 3, 0, 5, 6, 5);
        for (let j = 0; j < 8; j++)
          m.box(0x968498, Math.sin(j * 0.785) * 2, 6.4, Math.cos(j * 0.785) * 2, 1, 1.2, 1);
        pennant(m, 0, 6, 0, 0xba2042, 1.7);
        landmark(m, side * 6, z, 3);
      }
    }
    for (const camp of camps) {
      const fire = new Model();
      for (let j = 0; j < 9; j++)
        fire.add('rock', 0x685549, Math.cos(j * 0.7), 0.21, Math.sin(j * 0.7), 0.64, 0.55, 0.62);
      for (let j = -1; j <= 1; j++)
        fire.add('cone', 0xfa5d1e, j * 0.36, 0.87, 0, 0.89, 1.78, 0.96, -j * 0.26);
      fire.add('cone', gold, 0, 0.74, 0.32, 0.88, 1.5, 0.89);
      fire.box(oak, 1.55, 1.22, 0, 0.16, 2.6, 0.18);
      fire.box(0x216348, 1.55, 2.38, 0, 1.26, 1.26, 0.19);
      for (const a of [0, Math.PI / 2]) fire.box(cream, 1.55, 2.38, 0.14, 0.85, 0.22, 0.09, a);
      landmark(fire, camp.x, camp.z, 0);
    }
    const sign = new Model();
    sign.box(oak, 0, 1.55, 0, 0.21, 3.2, 0.2);
    for (const d of [-1, 1]) {
      const y = 2.3 - d * 0.39,
        c = d < 0 ? 0x227754 : 0xc35532;
      sign.box(c, 0, y, 0, 2.6, 0.66, 0.24);
      sign.add('cone', c, 1.45 * d, y, 0, 0.99, 0.86, 0.45, (-d * Math.PI) / 2);
      sign.box(cream, 0, y, 0.14, 1.36, 0.12, 0.07);
    }
    landmark(sign, 0, -23, 1.2);
  }
  const { x, z } = catapult,
    y = height(x, z);
  m.box(oak, x, y + 0.47, z, 2.15, 0.42, 3.1);
  for (const s of [-1, 1]) {
    m.box(0xd49149, x + 0.79 * s, y + 1.15, z, 0.23, 1.79, 0.23);
    for (const k of [-1, 1]) {
      m.add('drum', dark, x + 1.08 * s, y + 0.52, z + k, 0.99, 0.32, 0.99, Math.PI / 2);
      m.add('drum', gold, x + 1.08 * s, y + 0.52, z + k, 0.38, 0.39, 0.38, Math.PI / 2);
    }
  }
  const arm = new Model();
  arm.box(oak, 0, 0, 0, 0.31, 0.32, 3.55);
  arm.box(0xe1a561, 0, 0.15, 1.55, 1.44, 0.35, 1.1);
  arm.box(dark, 0, 0, -1.42, 1.2, 1, 0.75);
  const lever = arm.build(scene, x, y + 1.72, z);
  // The landscape never rotates. Bake the two fixed lights once per flat face
  // instead of evaluating them on every pixel of the hills, castle and trees.
  const landscape = m.build(scene);
  const { color, normal } = landscape.geometry.attributes;
  const direction = sun.position.clone().normalize();
  const light = new T.Color(),
    n = new T.Vector3();
  for (let i = 0; i < normal.count; i += 3) {
    n.fromBufferAttribute(normal, i);
    light
      .copy(hemi.groundColor)
      .lerp(hemi.color, n.y * 0.5 + 0.5)
      .multiplyScalar(hemi.intensity);
    const direct = Math.max(0, n.dot(direction)) * sun.intensity;
    light.r += sun.color.r * direct;
    light.g += sun.color.g * direct;
    light.b += sun.color.b * direct;
    light.multiplyScalar(1 / Math.PI);
    for (let j = i; j < i + 3; j++)
      color.setXYZ(j, color.getX(j) * light.r, color.getY(j) * light.g, color.getZ(j) * light.b);
  }
  landscape.geometry.deleteAttribute('normal');
  landscape.material = new T.MeshBasicMaterial({ vertexColors: true });
  return (time, launch, self, state) => {
    if (adventure) {
      const hidden = (x, z, w) => w && Math.abs(x - self.x) < w && z > self.z + 0.2 && z < self.z + 14;
      for (const l of landmarks) l.mesh.visible = Math.abs(l.z - self.z) < 56 && !hidden(l.x, l.z, l.width);
      for (const r of regions) r.mesh.visible = r.z > self.z - 88 && r.z < self.z + 24;
      tower.visible = rotor.visible = !hidden(mx, mz, 2.7);
    }
    rotor.rotation.z = state.world?.hazards.angle ?? time * 0.42;
    lever.rotation.x = 0.49 - 1.65 * launch;
  };
}

function crown(m, y) {
  m.add('drum', gold, 0, y, 0, 1.02, 0.25, 1.02);
  for (let i = 0; i < 8; i++) {
    const x = 0.445 * Math.sin((i * Math.PI) / 4),
      z = 0.445 * Math.cos((i * Math.PI) / 4);
    m.add('cone', gold, x, y + 0.24, z, 0.29, 0.51, 0.29);
    m.add('gem', 0xffdf56, x, y + 0.5, z, 0.13, 0.16, 0.13);
    if (i % 2 === 0) m.add('gem', 0xff3156, x * 1.15, y, z * 1.15, 0.19, 0.23, 0.19);
  }
}

function stupidHat(m, hat) {
  const yolk = 0xffb422,
    red = 0xe32842;
  const ball = (c, x, y, z, r) => m.add('rock', c, x, y, z, r, r, r);
  m.add('drum', gold, 0, 1.64, 0, 1.1, 0.19, 1.1);
  if (['duck', 'chicken', 'goose'].includes(hat)) {
    const color = hat === 'duck' ? yolk : cream;
    ball(color, 0, 1.92, 0, 1.05);
    const y = hat === 'goose' ? 2.96 : 2.26;
    if (hat === 'goose') m.add('drum', cream, 0, 2.41, -0.24, 0.43, 1.22, 0.43);
    ball(color, 0, y, -0.3, 0.87);
    m.box(0xff7916, 0, y - 0.08, -0.79, 0.65, 0.18, 0.64);
    for (const d of [-1, 1]) {
      ball(cream, d * 0.23, y + 0.06, -0.63, 0.32);
      ball(dark, d * 0.23, y + 0.06, -0.78, 0.16);
      m.add('rock', color, d * 0.54, 1.99, 0, 0.63, 0.25, 0.56, d * 0.58);
    }
    if (hat === 'chicken') for (let j = -1; j <= 1; j++) ball(red, 0, 2.69, -0.3 + j * 0.19, 0.28);
  } else if (hat === 'stack' || hat === 'cake') {
    for (let j = 0; j < 5; j++)
      m.add(
        'drum',
        hat === 'stack' ? (j % 2 ? 0xd58024 : 0xffbb57) : j % 2 ? cream : 0xe94281,
        j * 0.039,
        1.83 + j * 0.19,
        0,
        1.44,
        0.21,
        1.44,
      );
    if (hat === 'stack') m.box(0xffed61, 0.16, 2.77, 0, 0.54, 0.15, 0.5);
    else
      for (const a of [-0.4, 0, 0.4]) {
        m.box(cream, a, 2.85, 0, 0.09, 0.42, 0.09);
        ball(yolk, a, 3.11, 0, 0.17);
      }
  } else if (hat === 'plunger') {
    m.add('cone', red, 0, 1.97, 0, 1.52, 0.84, 1.52);
    m.add('drum', oak, 0, 2.63, 0, 0.19, 1.27, 0.19);
    m.add('drum', red, 0, 3.2, 0, 0.42, 0.22, 0.42);
  } else if (hat === 'fuse') {
    ball(dark, 0, 2.25, 0, 1.33);
    m.box(oak, 0.17, 2.98, 0, 0.13, 0.65, 0.13, -0.56);
    for (let i = 0; i < 4; i++) m.box(i % 2 ? red : yolk, 0.34, 3.26, 0, 0.12, 0.81, 0.11, i * 0.78);
  } else for (let j = 0; j < 3; j++) crown(m, 1.75 + j * 0.53);
  // All officers have enormous waxed moustaches.
  for (const d of [-1, 1]) m.add('rock', 0x592543, d * 0.36, 1.04, -0.59, 0.93, 0.32, 0.27, d * 0.31);
}
export function figure(scene, slot, kind, duke = false, command, crew) {
  const king = kind === 'king',
    boss = kind === 'boss',
    wizard = kind === 'wizard',
    chef = kind === 'chef',
    jester = kind === 'jester',
    cheese = kind === 'cheese',
    enemy = slot < 0;
  const c = command
      ? armies[command].color
      : enemy
        ? ({ archer: 0x15816c, bomber: 0xf66821, shield: 0x4565a4, baron: duke ? 0x4e2d86 : 0x911043 }[
            kind
          ] ?? 0x9f1d42)
        : kingdoms[slot][1],
    armor = enemy ? 0x313047 : 0xb7cbd7;
  const root = group(scene),
    body = group(root),
    m = new Model(),
    sword = new Model();
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.49, 12),
    new T.MeshBasicMaterial({ color: 0x283028, transparent: true, opacity: 0.29, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const mark = king
    ? new T.Mesh(
        new T.RingGeometry(0.83, 0.895, 32),
        new T.MeshBasicMaterial({ color: 0xffec83, side: T.DoubleSide }),
      )
    : null;
  if (mark) {
    mark.rotation.x = -Math.PI / 2;
    scene.add(mark);
  }
  const warning = slamRadius[kind]
    ? new T.Mesh(
        new T.RingGeometry(0.01, slamRadius[kind], 48),
        new T.MeshBasicMaterial({
          color: 0xff3a25,
          transparent: true,
          opacity: 0.46,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      )
    : null;
  if (warning) {
    warning.rotation.x = -Math.PI / 2;
    scene.add(warning);
  }
  const feet = [];
  // Keep arms batched while upright. Only build the two articulated pieces on a fall.
  const arms = [];
  for (const d of [-1, 1]) {
    const boot = new Model();
    boot.box(dark, 0, 0, -0.03, 0.24, 0.33, 0.37);
    feet.push(boot.build(body, d * 0.17, 0.19, 0));
    const arm = new Model();
    arm.add('rock', armor, 0, 0.16, 0, 0.4, 0.36, 0.52);
    arm.box(0xba7652, d * 0.06, -0.09, -0.14, 0.22, 0.25, 0.21);
    arms.push(arm);
    const offset = [d * 0.38, 0.63, 0];
    arm.pos.forEach((n, i) => m.pos.push(n + offset[i % 3]));
    m.rgb.push(...arm.rgb);
  }
  const armCount = m.pos.length / 3;
  m.add('cap', c, 0, 0.65, 0, 0.88, 0.78, 0.73);
  m.box(dark, 0, 0.49, 0, 0.78, 0.14, 0.69);
  m.box(gold, 0, 0.49, -0.36, 0.17, 0.14, 0.06);
  m.box(c, 0, 0.63, 0.41, 0.78, 0.88, 0.1, 0, -0.27);
  m.box(king ? gold : cream, 0, 0.3, 0.52, 0.79, 0.085, 0.12, 0, -0.27);
  m.box(cream, 0, 0.68, 0.48, 0.25, 0.25, 0.055, 0.785, -0.27);
  if (king) {
    m.add('rock', oak, 0, 1.26, 0, 1.12, 1.11, 1.03);
    m.box(0xffbf8a, 0, 1.26, -0.24, 0.82, 0.59, 0.61);
    m.add('rock', 0x984a2b, 0, 1.02, -0.39, 0.92, 0.6, 0.53);
    m.box(0xffb07c, 0, 1.18, -0.58, 0.22, 0.18, 0.18);
    for (const s of [-1, 1]) m.box(dark, 0.23 * s, 1.32, -0.556, 0.079, 0.13, 0.048);
    crown(m, 1.68);
  } else if (wizard || jester || chef || cheese) {
    m.add('drum', 0xffbb7d, 0, 1.23, 0, 0.83, 0.61, 0.83);
    m.add('rock', 0x593249, 0, 1.38, 0.12, 0.92, 0.55, 0.78);
    for (const s of [-1, 1]) m.box(dark, 0.17 * s, 1.25, -0.4, 0.09, 0.12, 0.07);
    m.add('gem', jester ? 0xe32d41 : 0xff9961, 0, 1.14, -0.43, 0.23, 0.2, 0.22);
    if (wizard) {
      m.add('cone', cream, 0, 0.91, -0.38, 0.7, 0.85, 0.38, Math.PI);
      m.add('drum', 0x54258a, 0, 1.54, 0, 1.48, 0.13, 1.48);
      m.add('cone', 0x873ee0, -0.09, 2.08, 0, 1.04, 1.22, 1.04, 0.18);
      m.add('drum', gold, 0, 1.65, 0, 0.97, 0.13, 0.97);
      m.add('gem', 0x80ffff, -0.18, 2.7, 0, 0.24, 0.34, 0.24);
      sword.box(oak, 0, 0.5, 0, 0.1, 2.1, 0.1);
      sword.add('gem', 0x73ffff, 0, 1.6, 0, 0.4, 0.6, 0.4);
      sword.add('drum', gold, 0, 1.33, 0, 0.32, 0.16, 0.32);
    } else if (jester) {
      for (const d of [-1, 1]) {
        m.add('cone', d < 0 ? 0xf63364 : 0x0fceac, d * 0.37, 1.82, 0, 0.68, 1.13, 0.71, -d * 0.86);
        m.add('rock', gold, d * 0.82, 2.18, 0, 0.31, 0.31, 0.31);
        m.add('gem', d < 0 ? 0xf63364 : 0x0fceac, d * 0.31, 0.92, 0, 0.52, 0.58, 0.83);
      }
      m.add('drum', gold, 0, 1.53, 0, 1.05, 0.16, 1.05);
      sword.box(oak, 0, 0.44, 0, 0.13, 1.6, 0.13);
      sword.add('drum', 0xe32d5c, 0, 1.28, 0, 0.84, 1.18, 0.84, Math.PI / 2);
      for (const d of [-1, 1]) sword.add('drum', gold, 0, 1.28, d * 0.49, 0.91, 0.17, 0.91, Math.PI / 2);
      sword.box(cream, 0.41, 1.28, 0, 0.04, 0.34, 0.34, 0, Math.PI / 4);
    } else if (chef) {
      m.add('drum', 0xfffdf3, 0, 1.67, 0, 0.99, 0.52, 0.99);
      for (const d of [-1, 0, 1])
        m.add('rock', 0xfffdf3, d * 0.37, 2.03 - Math.abs(d) * 0.06, 0, 0.84, 0.72, 1.11);
      m.box(cream, 0, 0.64, -0.36, 0.62, 0.67, 0.1);
      m.add('drum', 0xe93d32, 0, 0.98, 0, 0.9, 0.12, 0.9);
      sword.add('drum', 0x603c34, 0, 0.3, 0, 0.86, 0.1, 0.86);
      bread(sword, 0.47);
    } else {
      m.add('drum', 0xd04c30, 0, 1.58, 0, 1.1, 0.25, 1.08, 0.14);
      m.add('rock', gold, 0.13, 1.77, 0, 0.22, 0.24, 0.22);
      for (const d of [-1, 1]) m.add('rock', oak, d * 0.2, 1.04, -0.42, 0.46, 0.21, 0.21, d * 0.22);
      wheel(m, 0, 0.88, 0.53, 0.69);
      wheel(sword, 0, 0.47, 0, 0.45);
    }
  } else {
    m.add('drum', armor, 0, 1.19, 0, 0.93, 0.65, 0.93);
    m.add('rock', armor, 0, 1.46, 0, 0.97, 0.63, 0.95);
    m.add('drum', enemy ? 0x514560 : 0x758295, 0, 1.4, 0, 1.01, 0.115, 1.01);
    m.box(dark, 0, 1.25, -0.398, 0.75, 0.22, 0.18);
    for (const s of [-1, 1]) m.box(enemy ? 0xff5533 : cream, 0.19 * s, 1.24, -0.5, 0.09, 0.092, 0.06);
    m.box(armor, 0, 1.22, -0.509, 0.09, 0.38, 0.08);
    m.add('rock', c, 0, 1.81, 0.08, 0.19, 0.4, 0.67, 0, -0.55);
    m.add('rock', c, 0, 1.76, 0.35, 0.19, 0.35, 0.35);
    if (kind === 'archer') {
      m.add('cone', c, 0, 1.77, 0.04, 1.25, 0.93, 1.2, -0.25);
      m.add('drum', c, 0, 1.51, 0, 1.38, 0.15, 1.28);
      m.add('rock', cream, -0.49, 1.96, 0, 0.18, 0.87, 0.2, 0.53);
    }
    if (kind === 'bomber') {
      m.add('drum', c, 0, 1.5, 0, 1.17, 0.28, 1.1);
      for (const d of [-1, 1]) {
        m.add('drum', gold, d * 0.23, 1.26, -0.51, 0.42, 0.15, 0.42, 0, Math.PI / 2);
        m.add('drum', dark, d * 0.23, 1.26, -0.6, 0.3, 0.08, 0.3, 0, Math.PI / 2);
      }
      m.add('drum', oak, 0, 0.92, 0.63, 0.98, 1.46, 0.93);
      for (const y of [0.43, 1.38]) m.add('drum', gold, 0, y, 0.63, 1, 0.14, 1);
    }
    if (kind === 'baron') {
      m.add('drum', gold, 0, 1.64, 0, 1.09, 0.16, 1.09);
      for (const d of [-1, 1]) {
        if (!duke) m.add('cone', cream, d * 0.57, 1.81, 0, 0.37, 1.2, 0.37, -d * 0.88);
        m.add('rock', gold, d * 0.53, 0.92, 0, 0.58, 0.51, 0.72);
        m.add('rock', 0xe8662b, d * 0.21, 1.06, -0.55, 0.61, 0.26, 0.19, d * 0.32);
      }
    }
    if (duke) {
      // The Duke wears his namesake dumpling as a hat.
      m.add('drum', gold, 0, 1.8, 0, 1.87, 0.15, 1.87);
      m.add('rock', cream, 0, 2.13, 0, 1.64, 0.89, 1.5);
      for (let i = -2; i <= 2; i++)
        m.add('rock', 0xf4d298, i * 0.19, 2.45 - 0.022 * i * i, 0, 0.28, 0.37, 0.35, -i * 0.21);
    }
    if (boss) for (const s of [-1, 1]) m.add('cone', gold, 0.53 * s, 1.61, 0, 0.33, 0.8, 0.35, -s * 0.62);
  }
  if (kind === 'archer') {
    for (const d of [-1, 1]) {
      sword.box(oak, 0, 0.23 + d * 0.44, -0.21, 0.13, 1, 0.14, 0, d * 0.5);
      sword.box(cream, 0, 0.23 + d * 0.45, 0.08, 0.04, 0.95, 0.04);
      sword.add('rock', gold, 0, 0.23 + d * 0.87, 0.04, 0.18, 0.19, 0.18);
    }
    sword.box(cream, 0, 0.2, -0.45, 0.06, 0.06, 1.2);
  } else if (kind === 'bomber') {
    bombModel(sword, 0, 0.44, 0);
  } else if (kind === 'baron') {
    sword.box(oak, 0, 0.34, 0, 0.17, 1.84, 0.17);
    sword.box(dark, 0, 1.13, 0, 0.71, 0.65, 1.24);
    for (const d of [-1, 1]) sword.box(gold, 0, 1.13, d * 0.61, 0.8, 0.75, 0.23);
  } else if (enemy || king || kind === 'knight') {
    if (kind === 'shield') {
      m.box(dark, -0.18, 0.89, -0.59, 1.33, 1.86, 0.25);
      m.box(c, -0.18, 0.89, -0.74, 1.16, 1.67, 0.08);
      for (const d of [-1, 1]) m.box(gold, -0.18 + d * 0.59, 0.9, -0.8, 0.12, 1.76, 0.13);
      m.box(cream, -0.18, 0.9, -0.82, 0.22, 1.65, 0.09);
      m.box(cream, -0.18, 0.9, -0.83, 1.11, 0.22, 0.08);
      m.add('rock', gold, -0.18, 0.9, -0.93, 0.48, 0.48, 0.3);
    }
    if (kind === 'knight') {
      m.box(0x425079, -0.56, 0.73, -0.28, 0.93, 1.28, 0.17);
      m.box(gold, -0.56, 0.73, -0.39, 0.93, 1.28, 0.08);
    }
    m.add('drum', gold, -0.46, 0.66, -0.33, 0.75, 0.11, 0.75, 0, Math.PI / 2);
    m.add('drum', c, -0.46, 0.66, -0.4, 0.63, 0.086, 0.63, 0, Math.PI / 2);
    m.box(cream, -0.46, 0.66, -0.46, 0.253, 0.253, 0.05, 0.78);
    sword.box(gold, 0, 0.14, 0, 0.45, 0.11, 0.14);
    sword.box(king ? 0xcd894d : 0xe6f4ff, 0, 0.64, 0, 0.16, 0.95, 0.09);
    sword.add('cone', king ? 0xf6bc72 : cream, 0, 1.17, 0, 0.21, 0.21, 0.13);
    sword.box(oak, 0, -0.05, 0, 0.105, 0.36, 0.1);
  }
  if (command) stupidHat(m, armies[command].hat);
  if (crew) {
    const trim = armies[crew].color;
    m.add('drum', trim, 0, 1.46, 0, 1.08, 0.18, 1.08);
    if (['hunt', 'scout', 'caravan'].includes(crew)) {
      // Even the foot soldiers have unfortunate beaks.
      m.box(0xff941e, 0, 1.1, -0.64, 0.56, 0.16, 0.45);
      for (const d of [-1, 1]) m.box(0xffad2e, d * 0.21, 0.13, -0.27, 0.32, 0.14, 0.52);
    } else if (crew === 'rival') m.add('cone', trim, 0, 1.98, 0, 0.73, 1.13, 0.73, 0.18);
    else if (crew === 'legion') {
      m.box(cream, 0, 1.87, 0, 0.16, 0.63, 0.16);
      m.add('gem', 0xff8828, 0, 2.28, 0, 0.24, 0.46, 0.24);
    } else if (crew === 'patrol') m.add('drum', 0xef9c36, 0, 1.73, 0, 1.22, 0.2, 1.22);
    else if (crew === 'reclaim') {
      m.add('cone', 0xd73140, 0, 1.88, 0, 0.89, 0.47, 0.89);
      m.box(oak, 0, 2.23, 0, 0.15, 0.6, 0.15);
    } else m.add('gem', gold, 0, 1.96, 0, 0.47, 0.77, 0.47);
  }
  const suit = m.build(body),
    weapon = sword.build(body, 0.49, 0.68, -0.28);
  weapon.rotation.z = -0.23;
  const scale = command ? 1.24 : boss ? 1.67 : kind === 'baron' ? 1.49 : king ? 1.12 : 0.84;
  body.scale.setScalar(scale);
  if (boss) {
    const pony = new Model();
    pony.add('rock', oak, 0, 0.7, 0, 1.14, 0.83, 1.86);
    pony.box(oak, 0, 1.01, -0.86, 0.55, 0.78, 0.48, 0, -0.34);
    pony.box(0xb3613b, 0, 1.23, -1.13, 0.59, 0.48, 0.83);
    for (const d of [-1, 1]) {
      pony.box(dark, d * 0.28, 1.34, -1.18, 0.09, 0.1, 0.08);
      pony.add('cone', oak, d * 0.19, 1.58, -0.96, 0.19, 0.33, 0.16);
      for (const z of [-0.5, 0.48]) pony.box(dark, d * 0.32, 0.31, z, 0.23, 0.59, 0.24);
    }
    pony.build(root);
  }
  const dropped = new Model();
  if (king) crown(dropped, 0.21);
  const loot = king ? dropped.build(root) : null;
  const hit = colors.clone();
  hit.emissive.set(0xff7044);
  const parts = [root, shadow, mark, warning].filter(Boolean);
  return {
    root,
    shadow,
    mark,
    warning,
    body,
    suit,
    weapon,
    feet,
    detachArms() {
      suit.geometry.setDrawRange(armCount, suit.geometry.attributes.position.count - armCount);
      return arms.map((a) => a.build(root));
    },
    loot,
    hit,
    base: colors,
    dispose() {
      for (const part of parts) {
        scene.remove(part);
        part.traverse((o) => {
          o.geometry?.dispose();
          if (o.material !== colors) o.material?.dispose();
        });
      }
      hit.dispose();
    },
  };
}

// Model cylinders point along Y. The rind rolls on its edge around a horizontal axle.
function wheel(m, x, y, z, r) {
  m.add('drum', 0xef8618, x, y, z, 2 * r, 0.8 * r, 2 * r, 0, Math.PI / 2);
  for (const d of [-1, 1]) {
    m.add('drum', 0xffce33, x, y, z + d * r * 0.41, 1.86 * r, 0.04 * r, 1.86 * r, 0, Math.PI / 2);
    for (const [a, b] of [
      [0.35, 0.4],
      [-0.44, 0.24],
      [0.02, -0.45],
    ])
      m.add(
        'drum',
        0xcd7010,
        x + r * a,
        y + r * b,
        z + d * r * 0.44,
        0.36 * r,
        0.04 * r,
        0.36 * r,
        0,
        Math.PI / 2,
      );
  }
}
function bread(m, y) {
  m.add('rock', 0xde7523, 0, y, 0, 0.77, 0.45, 0.48);
  for (const d of [-1, 0, 1]) m.box(0xffdd8f, d * 0.16, y + 0.18, 0, 0.067, 0.045, 0.25, 0, 0, 0.34);
}

export function spell(scene, kind) {
  const m = new Model();
  if (kind === 'bread') bread(m, 0);
  if (kind === 'fire') {
    m.add('rock', 0xff481a, 0, 0, 0, 0.68, 0.68, 0.68);
    m.add('rock', 0xffe854, 0, 0.05, 0, 0.53, 0.54, 0.78);
  }
  if (kind === 'heal') {
    m.box(0x36ff85, 0, 0, 0, 0.25, 0.9, 0.13);
    m.box(0x36ff85, 0, 0, 0, 0.9, 0.25, 0.13);
  }
  return m.build(scene);
}

// Widen the projected line in screen space. A world-space strip becomes almost
// invisible on the far bank when viewed from the low chase camera.
function rangeRing(scene, dashed) {
  const count = 192,
    geometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array(count * 2 * 3), 3);
  const offsets = [],
    indices = [],
    directions = [];
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    directions.push([dx, dz]);
    // XZ tangent and the two sides of the stroke.
    offsets.push(-dz, dx, -1, -dz, dx, 1);
    if (dashed && i % 4 === 3) continue;
    const v = i * 2,
      n = (v + 2) % (count * 2);
    indices.push(v, n, n + 1, v, n + 1, v + 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('stroke', new T.Float32BufferAttribute(offsets, 3));
  const material = new T.ShaderMaterial({
    uniforms: {
      viewport: { value: new T.Vector2() },
      ink: { value: new T.Color(dashed ? 0x72ffff : 0xffdb55) },
    },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    depthTest: !dashed,
    vertexShader: `
      attribute vec3 stroke;
      uniform vec2 viewport;
      varying float side;
      void main(){
        mat4 mvp=projectionMatrix*modelViewMatrix;
        vec4 p=mvp*vec4(position,1.);
        vec4 t=mvp*vec4(stroke.x,0.,stroke.y,0.);
        vec2 delta=(t.xy*p.w-p.xy*t.w)*viewport;
        vec2 normal=vec2(-delta.y,delta.x)/max(length(delta),0.0001);
        p.xy+=normal*stroke.z*4.5*p.w/viewport;
        side=stroke.z;
        gl_Position=p;
      }`,
    fragmentShader: `
      varying float side;
      uniform vec3 ink;
      void main(){
        float edge=smoothstep(.45,.83,abs(side));
        gl_FragColor=vec4(mix(ink,ink*.07,edge),.92-edge*.25);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = dashed ? 4 : 3;
  mesh.onBeforeRender = (renderer) => renderer.getSize(material.uniforms.viewport.value);
  scene.add(mesh);
  let lastX, lastZ, lastSize;
  return (point, size) => {
    mesh.visible = !!point;
    if (!point) return;
    const { x, z } = point;
    if (x === lastX && z === lastZ && size === lastSize) return;
    lastX = x;
    lastZ = z;
    lastSize = size;
    for (let i = 0; i < count; i++) {
      const [dx, dz] = directions[i];
      const px = x + dx * size,
        pz = z + dz * size,
        py = Math.max(-0.58, height(px, pz)) + 0.105;
      vertices.setXYZ(i * 2, px, py, pz);
      vertices.setXYZ(i * 2 + 1, px, py, pz);
    }
    vertices.needsUpdate = true;
  };
}

function bombModel(m, x, y, z) {
  m.add('rock', 0x211e34, x, y, z, 0.87, 0.87, 0.87);
  m.add('drum', gold, x, y + 0.39, z, 0.26, 0.19, 0.26);
  m.box(cream, x + 0.05, y + 0.59, z, 0.07, 0.36, 0.07, -0.36);
  m.add('gem', 0xff641f, x + 0.12, y + 0.81, z, 0.35, 0.48, 0.35);
  m.add('rock', 0xffed68, x + 0.12, y + 0.78, z, 0.26, 0.26, 0.26);
}

export function battlefield(scene) {
  const allChests = [...chests, ...caches];
  const objects = new Map();
  function get(id, create) {
    if (!objects.has(id)) objects.set(id, create());
    const obj = objects.get(id);
    obj.visible = true;
    return obj;
  }
  const activeRing = rangeRing(scene, false);
  const previewRing = rangeRing(scene, true);
  const makeChest = () => {
    const m = new Model();
    m.box(dark, 0, 0.43, 0, 1.48, 0.75, 1);
    m.box(oak, 0, 0.42, 0, 1.53, 0.55, 1.03);
    m.add('drum', 0xb65c2e, 0, 0.77, 0, 1.02, 1.5, 1.02, Math.PI / 2);
    for (const x of [-0.56, 0.56]) {
      m.box(gold, x, 0.52, 0, 0.14, 0.92, 1.09);
      m.add('drum', gold, x, 0.77, 0, 1.06, 0.14, 1.06, Math.PI / 2);
    }
    m.box(gold, 0, 0.69, 0.55, 0.35, 0.37, 0.12);
    m.box(dark, 0, 0.69, 0.62, 0.08, 0.17, 0.04);
    m.add('gem', 0xffec69, 0, 1.85, 0, 0.53, 0.8, 0.53);
    return m.build(scene);
  };
  const makeMerchant = () => {
    const m = new Model(),
      plum = 0x922253,
      red = 0xdb3d50;
    m.box(oak, 0, 1, 0, 2.8, 0.95, 1.55);
    m.box(0xe19747, 0, 1.5, 0, 3, 0.18, 1.84);
    for (const x of [-1.15, 1.15]) {
      m.box(oak, x, 2.13, 0, 0.14, 2.6, 0.14);
      for (const z of [-0.8, 0.8]) {
        m.add('drum', dark, x, 0.55, z, 1.1, 0.24, 1.1, 0, Math.PI / 2);
        m.add('drum', 0xcb7333, x, 0.55, z, 0.82, 0.29, 0.82, 0, Math.PI / 2);
        m.add('drum', gold, x, 0.55, z, 0.27, 0.36, 0.27, 0, Math.PI / 2);
      }
    }
    // A striped awning with scalloped trim over the shopkeeper.
    for (let i = -3; i <= 3; i++) {
      const c = i % 2 ? red : cream;
      m.box(c, i * 0.48, 3.27, 0, 0.49, 0.17, 2.32, 0, 0.12);
      m.add('cap', c, i * 0.48, 2.98, 1.07, 0.5, 0.35, 0.24);
    }
    m.add('cap', plum, 0, 1.83, 0, 0.92, 0.77, 0.78);
    m.add('rock', 0xffba80, 0, 2.24, 0.06, 0.93, 0.91, 0.9);
    m.add('drum', plum, 0, 2.61, 0, 1.12, 0.19, 1.03);
    m.add('cap', red, 0, 2.78, 0, 0.85, 0.32, 0.78);
    m.add('gem', gold, 0, 2.67, 0.54, 0.26, 0.3, 0.12);
    for (const d of [-1, 1]) {
      m.box(dark, d * 0.15, 2.31, 0.48, 0.085, 0.12, 0.075);
      m.add('rock', cream, d * 0.16, 2.09, 0.49, 0.45, 0.21, 0.26, d * 0.24);
    }
    m.add('gem', 0x62e9e3, -0.9, 1.91, 0.52, 0.54, 0.71, 0.48);
    for (let i = 0; i < 4; i++) m.add('drum', gold, 0.87, 1.65 + i * 0.1, 0.5, 0.45, 0.09, 0.45);
    m.add('drum', gold, 0, 3.91, 0, 0.99, 0.24, 0.99, 0, Math.PI / 2);
    m.add('gem', cream, 0, 3.91, 0.15, 0.43, 0.63, 0.12);
    return m.build(scene);
  };
  return (state, own, units, now, aim) => {
    for (const o of objects.values()) o.visible = false;
    const flag = own[5];
    activeRing(flag.planted && !flag.flying ? flag : null, radius[own[2]]);
    previewRing(aim, radius[1]);
    for (const [i, { x, z }] of (state.world ? allChests : chests).entries()) {
      if (state.opened[i]) continue;
      const chest = get('chest' + i, makeChest);
      chest.position.set(x, height(x, z), z);
      chest.rotation.y = x < 0 ? 0.3 : -0.3;
    }
    if (state.world) {
      for (const g of state.world.armies) {
        if (!g.flag) continue;
        const def = armies[g.type],
          dropped = g.order === 'dropped';
        const carried = ['march', 'flee', 'recall'].includes(g.order);
        const [x, z, air] = g.flag;
        const banner = get('opposition' + g.id, () => {
          const m = new Model();
          pennant(m, 0, 0, 0, def.color, 1.34, 1);
          m.add('rock', gold, 0, 4.14, 0, 0.46, 0.46, 0.46);
          return m.build(scene);
        });
        banner.position.set(
          x + (carried ? 1 : 0),
          height(x, z) + air + (dropped ? 0.2 * Math.sin(now * 5) + 0.35 : 0),
          z,
        );
        banner.rotation.z = dropped ? -0.58 : g.order === 'throw' ? now * 8 : 0.07 * Math.sin(now * 4);
        if (dropped) {
          const ring = get('loot' + g.id, () => {
            const m = new Model();
            for (let j = 0; j < 12; j++)
              m.add(
                'gem',
                gold,
                Math.sin(j * 0.524) * 1.58,
                0.27,
                Math.cos(j * 0.524) * 1.58,
                0.3,
                0.53,
                0.3,
              );
            return m.build(scene);
          });
          ring.position.set(x, height(x, z), z);
          ring.rotation.y = now;
          for (const [i, v] of g.men.entries()) {
            const o = get('volunteer' + g.id + '-' + i, () => {
              const m = new Model();
              m.box(def.color, 0, 0.51, 0, 0.68, 0.72, 0.54);
              m.add('rock', 0xffc997, 0, 1, 0, 0.78, 0.72, 0.69);
              for (const d of [-1, 1]) {
                m.box(dark, d * 0.14, 1, 0.3, 0.09, 0.1, 0.07);
                m.box(def.color, d * 0.42, 0.94, 0, 0.19, 0.81, 0.19, -d * 0.45);
              }
              m.box(oak, 0.62, 1.39, 0, 0.07, 1.87, 0.07);
              m.box(0xffffff, 1.04, 2.05, 0, 0.89, 0.59, 0.08);
              return m.build(scene);
            });
            o.position.set(v.x, height(v.x, v.z), v.z);
            o.rotation.z = Math.sin(now * 6 + i) * 0.14;
          }
        }
        if (g.type === 'caravan' && !dropped) {
          const wagon = get('tax' + g.id, () => {
            const m = new Model();
            m.box(oak, 0, 0.58, 0, 1.68, 0.38, 1.4);
            for (const d of [-1, 1]) m.add('drum', dark, d * 0.87, 0.46, 0, 0.85, 0.18, 0.85, Math.PI / 2);
            for (let j = 0; j < 7; j++)
              m.add('rock', gold, 0.46 * Math.cos(j), 0.9 + j * 0.06, 0.42 * Math.sin(j), 0.64, 0.63, 0.63);
            return m.build(scene);
          });
          wagon.position.set(g.x, height(g.x, g.z - 1.7), g.z - 1.7);
        }
      }
      const { wounded, freed, hazards } = state.world;
      for (const [i, f] of forts.entries()) {
        const [owner, progress] = state.world.posts[i];
        const color = owner >= 0 ? kingdoms[owner][1] : 0xffbd36;
        const marker = get('fort' + i + ':' + owner, () => {
          const m = new Model();
          for (let j = 0; j < 32; j++) {
            const x = Math.sin((j * Math.PI) / 16) * captureRadius,
              z = Math.cos((j * Math.PI) / 16) * captureRadius;
            m.add('gem', color, x, ground(x + f.x, z + f.z) - ground(f.x, f.z) + 0.19, z, 0.6, 0.36, 0.6);
          }
          const wall = i % 2 ? 0x83444b : 0x3d6e74;
          m.box(wall, 0, 1.45, -3.45, 3.4, 3, 2.1);
          m.box(oak, 0, 1, -2.32, 1.3, 2, 0.15);
          m.add('cone', color, 0, 3.8, -3.45, 5, 2, 3.5);
          pennant(m, 0, 4.45, -3.45, color, 1.4, owner < 0 ? 1 : 0);
          for (const side of [-1, 1]) m.box(cream, side * 1.15, 2, -2.33, 0.52, 0.72, 0.1);
          return m.build(scene);
        });
        marker.position.set(f.x, ground(f.x, f.z), f.z);
        if (progress > 0 && owner < 0) {
          const beacon = get('raising' + i, () => {
            const m = new Model();
            m.add('gem', gold, 0, 0, 0, 0.84, 1, 0.84);
            return m.build(scene);
          });
          beacon.position.set(f.x, ground(f.x, f.z) + 1 + progress * 4, f.z);
        }
      }
      for (const [id, slot, , x, z, progress] of wounded) {
        const helm = get('wound' + id, () => {
          const m = new Model();
          m.add('rock', 0xa8b5c9, 0, 0.34, 0, 0.97, 0.94, 0.95);
          m.add('drum', kingdoms[slot][1], 0, 0.24, 0, 1.05, 0.22, 1.05);
          m.box(0x9b2036, 0, 1.52, 0, 0.98, 0.98, 0.12);
          for (const a of [0, Math.PI / 2]) m.box(cream, 0, 1.52, 0.12, 0.7, 0.23, 0.07, a);
          return m.build(scene);
        });
        helm.position.set(x, height(x, z) + 0.08 * Math.sin(now * 4), z);
        helm.scale.setScalar(1 + progress * 0.6);
      }
      if (!freed) {
        const cage = get('prisoner', () => {
          const m = new Model();
          for (const side of [-1, 1]) {
            m.box(oak, 0, 1.2 + side * 1.1, 0, 2.3, 0.24, 2.3);
            for (let j = -1; j <= 1; j++) m.box(dark, j * 0.83, 1.2, side * 0.88, 0.12, 2.16, 0.13);
            m.add('cone', side < 0 ? 0xfe3451 : 0x15ceb4, side * 0.42, 1.68, 0, 0.68, 1, 0.68, -side * 0.7);
          }
          m.add('drum', 0xffbf88, 0, 1.2, 0, 0.85, 0.82, 0.85);
          m.box(0x933990, 0, 0.65, 0, 0.93, 0.7, 0.78);
          m.add('gem', gold, 0, 3, 0, 0.57, 0.95, 0.57);
          return m.build(scene);
        });
        cage.position.set(prisoner.x, ground(prisoner.x, prisoner.z), prisoner.z);
      }
      const log = get('log', () => {
        const m = new Model();
        m.add('drum', oak, 0, 0, 0, 1.38, 7, 1.38, Math.PI / 2);
        for (const d of [-1, 1]) {
          m.add('drum', 0xe9ab52, 3.5 * d, 0, 0, 1.26, 0.1, 1.26, Math.PI / 2);
          m.add('drum', dark, 2.7 * d, 0, 0, 1.43, 0.22, 1.43, Math.PI / 2);
        }
        m.box(0x6e361b, 0, 0.68, 0, 6, 0.1, 0.16);
        return m.build(scene);
      });
      log.position.set(-18, height(-18, hazards.log) + 0.66, hazards.log);
      log.rotation.x = hazards.log / 0.66;
    }
    const cart = get('merchant', makeMerchant);
    const { x: cx, z: cz } = state.merchant;
    cart.position.set(cx, height(cx, cz), cz);
    cart.rotation.y = 0.23;
    for (const c of state.crowns) {
      const b = c[5];
      const f = units.get(b.king);
      if (!f) continue;
      const o = get('banner' + c[1] + '-' + b.style, () => {
        const m = new Model();
        pennant(m, 0, 0, 0, kingdoms[c[1]][1], 1, standards[b.style].mark);
        return m.build(scene);
      });
      const carried = !b.planted;
      const x = carried ? f.x : b.x,
        z = carried ? f.z : b.z;
      o.position.set(
        x - (carried ? 1.04 : 0),
        height(x, z) + (carried ? f.air + 0.18 : b.air),
        z + (carried ? 0.22 : 0),
      );
      o.scale.setScalar(carried ? 1 : 1.2);
      o.rotation.z = b.flying ? -0.55 : 0.032 * Math.sin(now * 3);
    }
    state.shots.forEach(([bomb, x, z, tx, tz, t], i) => {
      const projectile = get((bomb ? 'bomb' : 'arrow') + i, () => {
        const m = new Model();
        if (bomb) bombModel(m, 0, 0, 0);
        else {
          m.box(cream, 0, 0, 0, 0.085, 0.085, 1.18);
          m.add('cone', dark, 0, 0, -0.64, 0.29, 0.5, 0.29, 0, -Math.PI / 2);
          m.box(0xf6372d, 0, 0, 0.49, 0.09, 0.24, 0.39);
        }
        return m.build(scene);
      });
      const a = bomb ? Math.min(1, t / 0.73) : t;
      projectile.position.set(
        x + (tx - x) * a,
        height(x, z) * (1 - a) +
          height(tx, tz) * a +
          1.35 -
          a * (bomb ? 0.92 : 0.53) +
          4 * a * (1 - a) * (bomb ? 4.6 : 1.15),
        z + (tz - z) * a,
      );
      projectile.rotation.set(
        bomb ? 0 : (0.5 - a) * 0.85,
        Math.atan2(x - tx, z - tz),
        bomb ? a * 2 * Math.PI : 0,
        'YXZ',
      );
      if (bomb) {
        const danger = get('fuse' + i, () => {
          const m = new Model();
          m.add('drum', 0xff4622, 0, 0, 0, 2 * blastRadius, 0.03, 2 * blastRadius);
          const disc = m.build(scene);
          disc.material = new T.MeshBasicMaterial({ color: 0xff4e16, transparent: true, depthWrite: false });
          return disc;
        });
        danger.position.set(tx, Math.max(-0.55, height(tx, tz)) + 0.16, tz);
        danger.material.opacity = 0.28 + t * 0.26 + 0.12 * Math.sin(t * 32);
        const ring = get('rim' + i, () => {
          const o = new T.Mesh(
            new T.RingGeometry(blastRadius - 0.16, blastRadius, 48),
            new T.MeshBasicMaterial({ color: 0xffb322, side: T.DoubleSide }),
          );
          o.rotation.x = -Math.PI / 2;
          scene.add(o);
          return o;
        });
        ring.position.copy(danger.position);
        ring.position.y += 0.025;
      }
    });
    // Reuse slots even in a long boss fight.
    state.wheels.forEach(([, x, z, angle], i) => {
      const o = get('cheese' + i, () => {
        const root = group(scene),
          m = new Model();
        wheel(m, 0, 0, 0, 1.08);
        m.build(root);
        return root;
      });
      o.position.set(x, height(x, z) + 1.04, z);
      o.rotation.y = angle + Math.PI / 2;
      o.children[0].rotation.z = now * 10;
    });
  };
}
