import { h } from '/client/kit/index.js';
import { kingdoms } from '../shared/field.js';
import { sites, available, roads, forts, campOpen, camps, prisoner, caches } from '../shared/adventure.js';
import { chests } from '../shared/companies.js';

export const mapCss = `
.royal button.atlas{position:absolute;right:18px;top:119px;display:grid;justify-items:center;gap:5px;padding:5px 5px 6px;border-radius:14px;background:#241e32ef;color:#ffe3a1;font-size:11px;letter-spacing:1px;z-index:1}
.royal .atlas canvas{width:clamp(85px,min(14vw,21vh),152px);border-radius:9px;display:block}
.royal .atlas.large{z-index:3;left:50%;top:50%;right:auto;translate:-50% -50%;box-shadow:0 0 0 100vmax #13132988}
.royal .atlas.large canvas{width:min(46vw,calc((100vh - 95px)*.56),340px)}
.royal .atlas .legend{display:none}
.royal .atlas.large .legend{display:block;font:600 11px/1.45 sans-serif;color:#fff5db;white-space:pre-line;letter-spacing:0}
.royal .atlas .ledger{display:none}
.royal .atlas.large .ledger{display:block;grid-column:2;grid-row:1;white-space:pre-line;text-align:left;padding:10px;font:600 clamp(10px,2vh,15px)/1.36 sans-serif;color:#ffedbc;letter-spacing:0;align-self:center;min-width:175px}
.royal .atlas.large .legend,.royal .atlas.large span:last-child{grid-column:1/-1}
.royal button.atlas:hover{transform:none}
@media(max-height:550px),(max-width:850px){.royal button.atlas:not(.large){top:92px;right:6px;font-size:9px;padding:3px}.royal button.atlas:not(.large) canvas{width:min(14vw,28vh,99px)}}
@media(max-width:580px){.royal button.atlas:not(.large){top:151px}}
`;
const X = (x) => 84 + x * 2.34,
  Y = (z) => 13 + (z + 310) * 0.81;
export function atlas() {
  const canvas = h('canvas', { width: 336, height: 600 });
  const label = h('span', 'G · MAP');
  const ledger = h('span.ledger');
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
    ledger,
    h('span.legend', '! Army · ? Last sighting · Ring = you\n+ Camp · M Merchant · $ Gold'),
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
    for (const [z, end, color] of [
      [-310, -220, '#b8a4ae'],
      [-220, -106, '#a3bc92'],
      [-106, 26, '#e7ca89'],
    ]) {
      c.fillStyle = color;
      c.fillRect(11, Y(z), 146, Y(end) - Y(z));
    }
    for (const side of [-1, 1]) {
      c.beginPath();
      for (const [x, z] of roads) c.lineTo(X(side * x), Y(z));
      c.lineJoin = 'round';
      c.lineWidth = 6;
      c.strokeStyle = '#ae7956';
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = cream;
      c.stroke();
    }
    c.fillStyle = '#6fbac4';
    c.fillRect(0, Y(-4), 168, 7);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#895431';
      c.fillRect(77, Y(-5) + i * 2.5, 14, 1.9);
    }
    for (const x of [25, 32, 50, 57]) polygon('#316347', [x - 6, Y(-38)], [x, Y(-55)], [x + 6, Y(-38)]);
    for (const x of [110, 138, 145]) {
      c.fillStyle = cream;
      c.fillRect(x - 5, Y(-46), 10, 7);
      polygon('#b7432d', [x - 6, Y(-46)], [x, Y(-56)], [x + 6, Y(-46)]);
    }
    for (const x of [70, 84, 98]) {
      c.fillStyle = '#655174';
      c.fillRect(x - 6, 16, 12, 9);
      polygon('#423150', [x - 8, 16], [x, 5], [x + 8, 16]);
    }
    for (const [i, site] of sites.entries()) {
      const x = X(site.x),
        y = Y(site.z);
      const names = ['Bridge', 'Woods', 'Village', 'Bonk', 'Marsh', 'Ridge', 'Duke', 'Gate', 'Castle'];
      if ([1, 2, 4, 5].includes(i)) text(names[i], x, y + 16, 10);
      else text(names[i], x - 15 - names[i].length * 2, y + 3, 10);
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
      const open = available(w.stages, i);
      dot(x, y, 7, clear ? '#247e62' : active ? '#b73638' : open ? '#e69629' : '#96876b', ink);
      c.fillStyle = 'white';
      c.font = 'bold 11px sans-serif';
      c.fillText(clear ? '✓' : active ? '!' : open ? '◆' : '·', x, y + 4);
    }
    for (const [i, site] of camps.entries()) {
      if (!campOpen(w.stages, i)) continue;
      const x = X(site.x) + 8,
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
    const guide = forts
      .map((f, i) => {
        const [owner, progress] = w.posts[i],
          x = X(f.x),
          y = Y(f.z);
        const ready = w.stages[f.gate] === 2;
        dot(x, y, 8, owner >= 0 ? kingdoms[owner][1] : ready ? '#aa5818' : '#796c68', cream);
        c.fillStyle = 'white';
        c.font = 'bold 10px sans-serif';
        c.fillText(owner >= 0 ? '✓' : String.fromCharCode(65 + i), x, y + 3);
        const status =
          owner >= 0 ? '✓' : progress ? Math.floor(progress * 100) + '%' : !ready ? 'Locked' : '';
        return (
          String.fromCharCode(65 + i) +
          '   ' +
          f.name +
          '   ' +
          status +
          '\n' +
          (f.target && w.stages[f.target] === 2 && owner < 0 ? '10 gold each' : f.perk)
        );
      })
      .join('\n\n');
    if (button.classList.contains('large')) {
      const summary = 'BANNER POSTS   •   Q\n\n' + guide;
      if (ledger.textContent !== summary) ledger.textContent = summary;
    }
    for (const g of w.armies) {
      const x = X(g.x),
        y = Y(g.z),
        lost = g.order === 'lost',
        loot = g.order === 'dropped';
      dot(x, y, 8, lost ? '#796b73' : loot ? '#fed24e' : '#a32044', cream);
      c.fillStyle = loot ? ink : cream;
      c.font = 'bold 12px sans-serif';
      c.fillText(lost ? '?' : loot ? '$' : '!', x, y + 4);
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
