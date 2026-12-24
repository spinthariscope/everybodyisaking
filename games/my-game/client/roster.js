import { h } from '/client/kit/index.js';
import { classes, standards, prices } from '../shared/companies.js';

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
.royal .stall{background:#15152c;border-radius:12px;margin:12px 0;padding:10px;text-align:left}
.royal .stall strong{color:var(--gold)}
.royal .stall .store{margin:7px 0;flex-wrap:wrap;gap:5px}
.royal .stall button{padding:6px 9px;font-size:13px;flex:auto;background:#ffcf53;color:#211d35;border-radius:8px}
.royal .stall button:disabled{background:#585473;color:#e0dce7;opacity:.7;cursor:default;transform:none}
.royal .stall small{font-size:12px;color:#deddee}
.royal .book .emblem{width:9px;background:#ffc83e;align-self:stretch;border-radius:4px}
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
  const action = h('span', 'Banner');
  const open = button(action, toggle);
  open.classList.add('manage');
  open.prepend(h('kbd', 'M'));
  open.append(coins);
  let previous = '';
  const market = h('div.market');
  function update(state, crown, troops, locked, choosing) {
    const [, slot, , , , flag, gold, hired, nearby, feasted] = crown;
    const wounded = state.units.some((u) => u[1] === slot && u[7] > 0 && u[7] < u[8]);
    const label = nearby ? 'Trade' : 'Banner';
    if (action.textContent !== label) action.textContent = label;
    if (coins.textContent !== gold + ' gold') coins.textContent = gold + ' gold';
    open.hidden = locked || choosing;
    if (open.hidden) book.hidden = true;
    if (book.hidden && !choosing) return;
    const signature = JSON.stringify([
      flag.style,
      flag.planted,
      gold,
      hired,
      feasted,
      nearby,
      wounded,
      choosing,
      troops.map((t) => t[0]),
    ]);
    if (signature === previous) return;
    previous = signature;
    const send = (type, arg) => api.send(type, arg);
    const scroll = book.scrollTop;
    const army = troops.map(([, , kind]) =>
      h(
        'div.person',
        h('div.emblem'),
        h('div.roletag', h('div', classes[kind].name), h('small', classes[kind].role)),
      ),
    );
    if (state.world) {
      const missing = state.world.wounded.filter((u) => u[1] === slot);
      if (missing.length)
        army.push(
          h(
            'small.footer',
            'Wounded: ' +
              missing.map((u) => classes[u[2]].name).join(', ') +
              '. Plant a banner by their helmets or visit a campfire.',
          ),
        );
    }
    const shop = h('div.store');
    for (const kind of state.merchant.offers) {
      const feast = kind === 'feast';
      const sold = feast ? feasted : hired;
      if (sold && !feast) continue;
      const name = feast ? 'Feast' : classes[kind].name;
      const offer = button(
        name + ' · ' + (sold ? 'Sold' : prices[kind]),
        () => send('buy', kind),
        false,
        !nearby || sold || gold < prices[kind] || (feast && !wounded),
      );
      offer.title = feast ? 'Fully heal your surviving army' : classes[kind].role;
      shop.append(offer);
    }
    const section = h(
      'div.stall',
      h('strong', 'Traveling merchant  ·  ' + gold + ' gold'),
      shop,
      h(
        'small',
        !nearby
          ? 'Visit the striped cart or shop when the bridge is clear.'
          : (hired ? 'Recruit hired. ' : 'One hire per stop. ') +
              (feasted ? 'Feast served.' : 'A feast heals your standing army and king.'),
      ),
    );
    if (choosing) {
      market.replaceChildren(section);
      return;
    }
    book.replaceChildren(
      h('header', h('div.title', 'Royal banner'), button('Close ×', toggle)),
      h(
        'div.tabs',
        standards.map((s, i) => button(s.name, () => send('style', i), flag.style === i)),
      ),
      h('small', standards[flag.style].perk + ' · ' + (flag.planted ? 'Planted' : 'Carried')),
      section,
      ...army,
      h('small.footer', 'Chests and bandits reward every king. Spend only your own gold.'),
      h('small.footer', 'The battle continues while this menu is open.'),
    );
    book.scrollTop = scroll;
  }
  return { open, book, market, toggle, update };
}
