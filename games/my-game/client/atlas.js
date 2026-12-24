import { h } from '/client/kit/index.js';
import { kingdoms } from '../shared/field.js';
import { sites, passOpen, camps, prisoner, caches } from '../shared/adventure.js';
import { chests } from '../shared/companies.js';

export const mapCss = `
.royal button.atlas{position:absolute;right:18px;top:119px;display:grid;justify-items:center;gap:5px;padding:5px 5px 6px;border-radius:14px;background:#241e32ef;color:#ffe3a1;font-size:11px;letter-spacing:1px;z-index:1}
.royal .atlas canvas{width:clamp(85px,min(14vw,21vh),152px);border-radius:9px;display:block}
.royal .atlas.large{z-index:3;left:50%;top:50%;right:auto;translate:-50% -50%;box-shadow:0 0 0 100vmax #13132988}
.royal .atlas.large canvas{width:min(82vw,calc((100vh - 95px)*.56),340px)}
.royal .atlas .legend{display:none}
.royal .atlas.large .legend{display:block;font:600 11px/1.45 sans-serif;color:#fff5db;white-space:pre-line;letter-spacing:0}
.royal button.atlas:hover{transform:none}
@media(max-height:550px),(max-width:850px){.royal button.atlas:not(.large){top:92px;right:6px;font-size:9px;padding:3px}.royal button.atlas:not(.large) canvas{width:min(14vw,28vh,99px)}}
@media(max-width:580px){.royal button.atlas:not(.large){top:151px}}
`;
const X = (x) => 84 + x * 2.34,
  Y = (z) => 11 + (z + 118) * 1.88;
export function atlas() {
  const canvas = h('canvas', { width: 336, height: 600 });
  const label = h('span', 'G · MAP');
  const button = h(
    'button.interactive.atlas',
    {
      hidden: true,
      title: 'Greenlands • G to expand the map',
      onclick: (e) => {
        e.currentTarget.blur();
        toggle();
      },
    },
    canvas,
    h('span.legend', 'Ring = you · Red dots = wounded\n+ Camp · M Merchant · $ Gold'),
    label,
  );
  const c = canvas.getContext('2d');
  const explored = new Set(),
    treasures = [...chests, ...caches, prisoner];
  let last = -Infinity;
  function toggle() {
    if (button.hidden) return;
    label.textContent = button.classList.toggle('large') ? 'G · CLOSE MAP' : 'G · MAP';
    last = -Infinity;
  }
  const ink = '#453139',
    cream = '#fff3c5';
  function dot(x, y, r, color, stroke) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.lineWidth = 1.5;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function polygon(color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y] of p) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  function text(t, x, y, size, color = ink) {
    c.textAlign = 'center';
    c.font = 'bold ' + size + 'px Georgia,serif';
    c.lineWidth = 2.5;
    c.strokeStyle = '#fff2c4';
    c.strokeText(t, x, y);
    c.fillStyle = color;
    c.fillText(t, x, y);
  }
  function paint() {
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = '#eed7a2';
    c.fillRect(0, 0, 168, 300);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = 84 + s * (72 + Math.sin(i * 7) * 5),
          y = 11 + i * 26;
        dot(x, y, 13, '#ceb681');
        polygon('#998973', [x - 9, y + 7], [x, y - 10], [x + 10, y + 7]);
        polygon(cream, [x - 4, y - 3], [x, y - 10], [x + 4, y - 3]);
      }
    }
    c.fillStyle = '#a4bb79';
    c.beginPath();
    c.ellipse(41, 141, 32, 52, -0.16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#6fbac4';
    c.fillRect(0, Y(-4), 168, 16);
    for (const side of [-1, 1]) {
      c.beginPath();
      for (const [x, z] of [
        [0, 23],
        [0, -22],
        [18, -40],
        [18, -54],
        [0, -72],
        [0, -114],
      ])
        c.lineTo(X(side * x), Y(z));
      c.lineJoin = 'round';
      c.lineWidth = 7;
      c.strokeStyle = '#ae7956';
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = cream;
      c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      c.fillStyle = '#895431';
      c.fillRect(76, Y(-5) + i * 3.5, 16, 2.8);
    }
    for (let i = 0; i < 10; i++) {
      const x = 18 + (i % 2) * 34 + (i % 3) * 4,
        y = 112 + Math.floor(i / 2) * 15;
      polygon('#316347', [x - 6, y + 7], [x, y - 10], [x + 6, y + 7]);
      polygon('#548653', [x - 5, y], [x, y - 12], [x + 5, y]);
    }
    for (const [x, y] of [
      [113, 122],
      [145, 135],
      [128, 155],
      [146, 164],
    ]) {
      c.fillStyle = cream;
      c.fillRect(x - 6, y, 12, 10);
      polygon('#b7432d', [x - 9, y], [x, y - 10], [x + 9, y]);
      c.fillStyle = ink;
      c.fillRect(x - 2, y + 3, 4, 7);
    }
    for (const x of [69, 84, 99]) {
      c.fillStyle = '#746079';
      c.fillRect(x - 6, 17, 12, 11);
      polygon('#3a4c70', [x - 8, 17], [x, 6], [x + 8, 17]);
    }
    for (const [i, site] of sites.entries()) {
      const x = X(site.x),
        y = Y(site.z);
      text(
        ['Bridge', 'Woods', 'Village', 'Bonk', 'Castle'][i],
        x - (i === 2 ? 4 : 0),
        i === 4 ? y + 17 : y - 11,
        11,
      );
    }
  }
  paint();
  const base = document.createElement('canvas');
  base.width = 336;
  base.height = 600;
  base.getContext('2d').drawImage(canvas, 0, 0);
  function update(state, own, locked) {
    const w = state.world;
    button.hidden = !w || locked;
    if (button.hidden) {
      button.classList.remove('large');
      label.textContent = 'G · MAP';
      return;
    }
    const now = performance.now();
    if (now - last < 95) return;
    last = now;
    const kings = state.units.filter((u) => u[2] === 'king');
    c.drawImage(base, 0, 0, 168, 300);
    for (const [i, site] of sites.entries()) {
      const x = X(site.x),
        y = Y(site.z);
      const clear = w.stages[i] === 2,
        active = w.stages[i] === 1;
      const open =
        i === 0 ||
        (i < 3 && w.stages[0] === 2) ||
        (i === 3 && passOpen(w.stages)) ||
        (i === 4 && w.stages[3] === 2);
      dot(x, y, 7, clear ? '#247e62' : active ? '#b73638' : open ? '#e69629' : '#96876b', ink);
      c.fillStyle = 'white';
      c.font = 'bold 11px sans-serif';
      c.fillText(clear ? '✓' : active ? '!' : open ? '◆' : '·', x, y + 4);
    }
    for (const [i, site] of camps.entries()) {
      if (i ? !passOpen(w.stages) : w.stages[0] !== 2) continue;
      const x = X(site.x) + 2,
        y = Y(site.z);
      dot(x, y, 7, '#258556', cream);
      c.fillStyle = cream;
      c.fillRect(x - 4, y - 1, 8, 2);
      c.fillRect(x - 1, y - 4, 2, 8);
    }
    for (const [i, t] of treasures.entries()) {
      if (kings.some((u) => Math.hypot(u[3] - t.x, u[4] - t.z) < 10)) explored.add(i);
      if (!explored.has(i) || (i === treasures.length - 1 ? w.freed : state.opened[i])) continue;
      const x = X(t.x),
        y = Y(t.z);
      dot(x, y, 6, '#ffc93c', ink);
      c.fillStyle = ink;
      c.fillText(i === treasures.length - 1 ? '!' : '$', x, y + 4);
    }
    const cart = state.merchant;
    text('M', X(cart.x), Y(cart.z), 11);
    for (const [, slot, , x, z] of w.wounded) dot(X(x), Y(z), 3, '#d02537', kingdoms[slot][1]);
    for (const u of kings.sort((a, b) => Number(a[1] === own[1]) - Number(b[1] === own[1]))) {
      const x = X(u[3]),
        y = Y(u[4]);
      if (u[1] === own[1]) dot(x, y, 9, cream, ink);
      dot(x, y, 6, u[7] ? kingdoms[u[1]][1] : '#ce263c', ink);
      c.fillStyle = 'white';
      c.font = 'bold 9px sans-serif';
      c.fillText(u[7] ? String(u[1] + 1) : '†', x, y + 3);
    }
  }
  return { button, update, toggle };
}
