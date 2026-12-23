import { h } from '/client/kit/index.js';
import { classes, standards, prices } from '../shared/companies.js';
import { orders } from '../shared/field.js';

export const rosterCss = `
.royal .manage{position:absolute;left:20px;top:115px;display:flex;align-items:center;gap:10px;font-size:13px;padding:7px 11px}
.royal .manage strong,.royal .book strong{color:var(--gold)}
.royal .book {position:absolute;z-index:4;top:50%;left:50%;translate:-50% -50%;padding:18px;width:min(490px,96%);max-height:94%;overflow:auto;background:#22203a;box-shadow:0 7px 0 #171529,0 0 0 100vmax #160e2859;text-shadow:none;overscroll-behavior:contain}
.royal .book header,.royal .person,.royal .tabs,.royal .store{display:flex;align-items:center;gap:7px}
.royal .book header{justify-content:space-between}
.royal .book button{font-size:13px;border-radius:9px;padding:7px 10px;background:#433e61;box-shadow:0 2px 0 #100d23}
.royal .book button.on{background:var(--gold)}
.royal .book button:hover{background:#655789;color:white;transform:none}
.royal .book button:disabled{opacity:.55;cursor:default;transform:none}
.royal .tabs{margin:10px 0 5px}
.royal .tabs button{flex:1}
.royal .person{padding:6px 0;border-bottom:1px solid #ffffff21}
.royal .book small{display:block;color:#c7c4de;font-size:12px;font-weight:650;line-height:1.35}
.royal .book .roletag{margin-right:auto}
.royal .book .store{margin-top:12px;flex-wrap:wrap}
.royal .book .emblem{width:9px;background:#ffc83e;align-self:stretch;border-radius:4px}
.royal .book .flag1{background:#ff7b91}
.royal .book .flag2{background:#76e6c0}
.royal .book .footer{margin-top:8px}
@media(max-width:850px),(max-height:550px){.royal .manage{top:82px;left:6px;scale:.85;transform-origin:left top}.royal .book{padding:10px 15px}.royal .book button{padding:5px 7px}.royal .person{padding:4px 0}}
`;

export function roster(api) {
  const coins = h('strong', '0 gold');
  const button = (text, fn, active = false, disabled = false) =>
    h(
      'button.interactive' + (active ? '.on' : ''),
      {
        disabled,
        onclick(e) {
          e.currentTarget.blur();
          fn();
        },
      },
      text,
    );
  const book = h('div.plate.book.interactive', { hidden: true });
  function toggle() {
    book.hidden = !book.hidden;
  }
  const open = button('Squads & shop', toggle);
  open.classList.add('manage');
  open.prepend(h('kbd', 'M'));
  open.append(coins);
  let previous = '',
    previousGold;
  const balance = h('strong');
  const offers = new Map();
  function update(state, crown, troops, locked) {
    const [, , , , , selected, gold, hired, flags] = crown;
    if (coins.textContent !== gold + ' gold') coins.textContent = gold + ' gold';
    open.hidden = locked;
    if (locked) book.hidden = true;
    if (book.hidden) return;
    const flag = flags.find((b) => b.id === selected);
    const signature = JSON.stringify([
      selected,
      hired,
      flags.map((f) => [f.id, f.style, f.order, f.planted]),
      troops.map((t) => [t[0], t[12]]),
    ]);
    // Preserve focus and pending clicks as simultaneous deliveries update the balance.
    if (gold !== previousGold) {
      balance.textContent = 'Special shop · ' + gold + ' gold';
      for (const [kind, offer] of offers) offer.disabled = gold < prices[kind];
      previousGold = gold;
    }
    if (signature === previous) return;
    previous = signature;
    const send = (type, arg = 0) => api.send(type, arg);
    const scroll = book.scrollTop;
    const army = troops.map((t) => {
      const [id, , kind] = t;
      const captain = flags.find((b) => b.captain === id);
      const label = classes[kind];
      const row = h(
        'div.person',
        h('div.emblem.flag' + t[12]),
        h(
          'div.roletag',
          h('div', label.name + ' · ' + (captain ? 'Captain ' : '') + (t[12] + 1)),
          h('small', label.role),
        ),
      );
      if (captain)
        row.append(button('Select ' + (t[12] + 1), () => send('select', t[12]), selected === t[12]));
      else {
        if (t[12] !== selected) row.append(button('Join ' + (selected + 1), () => send('assign', id)));
        if (flags.length < 3) row.append(button('Promote', () => send('promote', id)));
      }
      return row;
    });
    const shop = h('div.store', balance);
    offers.clear();
    if (hired) shop.append(h('span', 'Recruit hired'));
    else
      for (const kind of ['knight', 'cheese']) {
        if (kind === 'cheese' && !state.special) continue;
        const offer = button(
          classes[kind].name + ' · ' + prices[kind],
          () => send('buy', kind),
          false,
          gold < prices[kind],
        );
        offers.set(kind, offer);
        shop.append(offer);
      }
    book.replaceChildren(
      h('header', h('div.title', 'Royal companies'), button('Close ×', toggle)),
      h(
        'div.tabs',
        flags.map((f) =>
          button(
            f.id + 1 + ' · ' + (f.id ? 'Captain' : 'King') + ' · ' + orders[f.order],
            () => send('select', f.id),
            f.id === selected,
          ),
        ),
      ),
      h('small', 'Promote to start a company. Use Join to move troops to the selected banner.'),
      h(
        'div.tabs',
        standards.map((s, i) => button(s.name, () => send('style', i), flag.style === i)),
      ),
      h('small', standards[flag.style].perk + ' · ' + (flag.planted ? 'Planted' : 'Carried')),
      ...army,
      shop,
      h(
        'small.footer',
        'Gather at gold piles to earn coins. One hire per battle. ' +
          (state.special ? 'Rare Cheesemonger in stock!' : 'No rare recruit this time.'),
      ),
      h(
        'div.footer',
        selected
          ? button('Merge into royal company', () => send('disband'))
          : h('small', 'The battle continues while this menu is open.'),
      ),
    );
    book.scrollTop = scroll;
  }
  return { open, book, toggle, update };
}
