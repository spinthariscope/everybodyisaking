import { h } from '/client/kit/index.js';
import { orders, kingdoms, distance, catapult, wet } from '../shared/field.js';

import { roster, rosterCss } from './roster.js';
import { standards } from '../shared/companies.js';
const icons = [
  'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM12 3v17',
  'M3 14l3-3 7 7-3 3m-6 0 5-5m0-3L18 3l4-1-1 5-10 9',
  'm2 10 5-6h10l5 6-10 11zM2 10h20M7 4l5 17 5-17',
  'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM12 3v17',
  'm10 5-7 7 7 7m11-14-7 7 7 7',
  'M4 18h16M5 15 2 5l6 5 4-7 4 7 6-5-3 10z',
];
function icon(index) {
  const i = h('span');
  i.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[index] +
    '"/></svg>';
  return i;
}
const css = `
.royal {position:absolute;inset:0;overflow:hidden;font:800 15px "Bricolage Grotesque",sans-serif;color:#fff7df;--ink:#211d35;--gold:#ffcf53;--panel:#26243ced;--line:2px solid var(--ink)}
.royal * {box-sizing:border-box}
.royal .plate,.royal button{background:var(--panel);border:var(--line);box-shadow:0 3px 0 #16162e55;border-radius:14px}
.royal button{cursor:pointer;font:inherit;color:inherit;padding:10px 14px;transition:background .13s,transform .13s}
.royal button:hover {transform:translateY(-3px);background:#444164}
.royal button:active {transform:translateY(1px)}
.royal button.on{color:var(--ink);background:var(--gold);box-shadow:0 3px 0 #915331}
.royal svg{display:block}
.royal .crest,.royal .mission,.royal .view,.royal .orders,.royal .guide,.royal .cue,.royal .choice,.royal .result {position:absolute}
.royal .mission,.royal .orders,.royal .guide,.royal .cue,.royal .choice,.royal .result{left:50%;translate:-50% 0;text-align:center}
.royal .crest {left:20px;top:20px;display:flex;gap:12px;align-items:center;padding:10px 18px 10px 10px}
.royal .shield {display:grid;place-items:center;width:44px;height:50px;background:var(--banner);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);color:white;padding-bottom:5px}
.royal .name{max-width:140px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.royal .meter {background:#131426;overflow:hidden;height:8px;border-radius:8px;margin:5px 0;width:134px}
.royal .meter div{background:#72dfa3;height:100%;transition:width .2s}
.royal .roll{font-size:13px;color:#ffdfa0}
.royal .mission{top:20px;padding:10px 26px 12px;min-width:280px}
.royal .eyebrow{letter-spacing:2.6px;color:var(--gold);font-size:11px;text-transform:uppercase}
.royal .title{font:400 18px/1.35 Bungee,sans-serif;margin:3px 0 0;text-shadow:none}
.royal .mission .meter{width:100%;height:6px;margin:6px 0 0}
.royal .mission .meter div {background:#ff6565}
.royal .view{right:20px;top:20px}
.royal .perf{position:absolute;right:20px;top:73px;display:flex;gap:9px;align-items:center;padding:7px 11px;font-size:12px;font-variant-numeric:tabular-nums;border-radius:10px}
.royal .perf strong{color:var(--gold)}
.royal .perf span:last-child{color:#92ead0}
.royal .orders {transform-origin:bottom center;bottom:48px;display:flex;gap:7px;white-space:nowrap}
.royal .orders button,.royal .view{display:flex;align-items:center;gap:7px}
.royal .orders button{padding:9px 11px}
.royal kbd {display:inline-grid;place-items:center;font:800 12px "Bricolage Grotesque",sans-serif;min-width:19px;height:20px;padding:0 4px;border-radius:5px;background:#fff2cc;color:var(--ink)}
.royal .on kbd{background:var(--ink);color:var(--gold)}
.royal .guide{bottom:13px;text-shadow:0 2px 3px #191f20,0 0 6px #111;font-size:14px;white-space:nowrap}
.royal .cue {bottom:112px;background:#fff1ca;color:var(--ink);padding:8px 15px;border-radius:10px;box-shadow:0 3px 0 #19152c44}
.royal .cue:empty,.royal [hidden]{display:none!important}
.royal .choice,.royal .result{top:33%;padding:24px;width:min(620px,95%)}
.royal .choice .row{display:flex;gap:10px;margin-top:15px}
.royal .choice button{flex:1;background:#fff1d0;color:var(--ink);padding:14px 6px}
.royal .choice button:hover{background:var(--gold)}
.royal .choice small{display:block;margin-top:6px}
.royal .result .title{font-size:30px;color:var(--gold);margin:7px 0 13px}
.royal .tag {position:absolute;left:0;top:0;translate:-50% -100%;background:var(--ink);font-weight:800;padding:3px 8px;border-radius:9px;white-space:nowrap;border-bottom:3px solid var(--banner);font-size:13px;max-width:168px;text-overflow:ellipsis;overflow:hidden}
@media(max-width:850px),(max-height:550px){
 .royal .perf{top:48px;right:6px;scale:.85;transform-origin:right top}
 .royal .crest{left:6px;top:6px;scale:.8;transform-origin:left top}
 .royal .view{top:6px;right:6px;scale:.8;transform-origin:right top}
 .royal .mission{top:6px;scale:.8;transform-origin:center top}
 .royal .orders{bottom:36px;gap:4px;scale:.9;transform-origin:bottom center}
 .royal .orders button{padding:6px;font-size:13px;gap:4px}
 .royal .orders button svg{display:none}
 .royal .guide{font-size:12px;bottom:8px}
 .royal .cue{bottom:82px;font-size:13px}
}
@media(max-width:580px){.royal .perf{top:118px}.royal .view{top:76px}.royal .mission{left:auto;right:4px;translate:0;transform-origin:right top;scale:.64}.royal .crest{scale:.66}.royal .orders{scale:.72}.royal .guide{font-size:10px}}
`;

export function hud(api, sendOrder, changeView, decree, toggleQuality, command) {
  const company = roster(api);
  const shield = h('div.shield', icon(5)),
    name = h('div.name'),
    hp = h('div'),
    roll = h('div.roll');
  const title = h('div.title'),
    boss = h('div'),
    track = h('div.meter', boss);
  const mode = h('span', 'Tactical view');
  const cue = h('div.cue'),
    end = h('div.plate.result', { hidden: true });
  const btns = orders.map((label, i) =>
    h(
      'button.interactive',
      {
        onclick: (e) => {
          e.currentTarget.blur();
          sendOrder(i);
        },
      },
      icon(i),
      label,
      h('kbd', String(i + 1)),
    ),
  );
  const action = (key, text, fn) =>
    h(
      'button.interactive',
      {
        onclick: (e) => {
          e.currentTarget.blur();
          fn();
        },
      },
      h('kbd', key),
      text,
    );
  const label = h('span'),
    place = h('span');
  const cycle = action('B', label, () => command('cycle'));
  const plant = action('Q', place, () => command('plant'));
  const recall = action('R', 'Recall', () => command('recall'));
  const countdown = h('div.eyebrow');
  const choice = h(
    'div.plate.choice',
    { hidden: true },
    countdown,
    h('div.title', 'Issue a royal decree'),
    h(
      'div.row',
      [
        ['Reinforcements', 'Add 2 knights'],
        ['Sharp swords', 'Attackers hit 50% harder'],
        ['Thick armor', 'Heal and add 50% health'],
      ].map(([t, b], i) =>
        h(
          'button.interactive',
          { onclick: () => decree(i + 1) },
          h('kbd', String(i + 1)),
          ' ' + t,
          h('small', b),
        ),
      ),
    ),
  );
  const fps = h('strong', '– FPS'),
    ping = h('span', '– ms'),
    quality = h('span', 'Auto');
  const perf = h(
    'button.perf.interactive',
    {
      title: 'F · Switch between Auto and Fast graphics',
      onclick(e) {
        e.currentTarget.blur();
        toggleQuality();
      },
    },
    fps,
    ping,
    quality,
  );
  const panel = h(
    'div.royal',
    h('style', css + rosterCss),
    company.open,
    company.book,
    h('div.plate.crest', shield, h('div', name, h('div.meter', hp), roll)),
    h('div.plate.mission', h('div.eyebrow', 'I   ◆   The Greenlands'), title, track),
    h(
      'button.view.interactive',
      {
        onclick: (e) => {
          e.currentTarget.blur();
          changeView();
        },
      },
      h('kbd', 'V'),
      mode,
    ),
    perf,
    h('div.orders', cycle, ...btns, plant, recall),
    h('div.guide', 'WASD  Move    •    Space  Sword    •    Right-click  Throw banner    •    E  Catapult'),
    cue,
    choice,
    end,
  );
  api.hud.append(panel);
  let finished = false;
  const put = (el, t) => {
    if (el.textContent !== t) el.textContent = t;
  };
  const bars = (el, n) => {
    el.style.width = Math.round(n * 100) + '%';
  };
  return {
    panel,
    toggleBook() {
      if (!company.open.hidden) company.toggle();
    },
    performance(value, fast, software, width, height) {
      put(fps, (value ?? '–') + ' FPS');
      put(ping, Math.round(api.rtt()) + ' ms');
      put(quality, (fast ? 'Fast' : 'Auto') + (software ? ' · CPU' : ''));
      perf.title =
        width + ' × ' + height + ' · Network ping · F to switch to ' + (fast ? 'Auto' : 'Fast') + ' graphics';
    },
    showView(high) {
      put(mode, high ? 'Chase view' : 'Tactical view');
    },
    update(state, crown, k) {
      const [id, slot, order, bonus, progress] = crown;
      const troops = state.units.filter((u) => u[1] === slot && u[2] !== 'king');
      const b = crown[8].find((f) => f.id === crown[5]);
      const count = troops.filter((t) => t[12] === b.id).length;
      put(label, b.id + 1 + ' · ' + standards[b.style].name + ' (' + count + ')');
      put(place, b.flying ? 'Flying' : b.planted ? 'Retrieve' : 'Plant');
      cycle.title = 'Cycle companies • promote captains in Squads & shop';
      company.update(
        state,
        crown,
        troops,
        finished || !k[7] || api.spectating || (state.wave === 1 && !bonus),
      );
      const enemies = state.units.filter((u) => u[1] < 0);
      shield.style.setProperty('--banner', kingdoms[slot][1]);
      put(name, (api.spectating ? 'Watching ' : '') + (api.player(id)?.name || kingdoms[slot][0]));
      put(roll, troops.length + ' troops  ·  ' + orders[order]);
      bars(hp, k[7] / k[8]);
      const foe = enemies.find((u) => u[2] === 'boss');
      put(
        title,
        foe
          ? 'The Black Knight'
          : state.wave === 1
            ? 'Bridge secured'
            : k[4] > 5
              ? 'Cross the bridge'
              : 'Bandits left • ' + enemies.length,
      );
      track.hidden = !foe;
      if (foe) bars(boss, foe[7] / foe[8]);
      btns.forEach((b, i) => b.classList.toggle('on', i === order));
      const down = state.units.find((u) => u[2] === 'king' && !u[7]);
      choice.hidden = finished || state.wave !== 1 || !!bonus || !k[7] || api.spectating;
      put(countdown, 'Reinforcements in ' + state.rally + 's');
      const msg = !k[7]
        ? progress
          ? 'Rescuing crown  ' + Math.round(progress * 100) + '%'
          : api.settings.gentle
            ? 'Recovering…'
            : 'An ally can rescue your crown'
        : down
          ? 'Stand by the fallen crown to rescue your ally'
          : state.wave === 1 && bonus
            ? 'Waiting for the other kings…'
            : k[5] > 1
              ? 'Long live the king!'
              : wet(k[3], k[4])
                ? 'Swim to a bank or back to the bridge'
                : distance({ x: k[3], z: k[4] }, catapult) < 3.1
                  ? state.reload
                    ? 'Reloading  ' + state.reload + 's'
                    : 'E   •   Launch everyone nearby!'
                  : foe?.[11]
                    ? 'Get out of the red circle!'
                    : foe && !troops.length
                      ? 'Hold Space to fight the Black Knight'
                      : order === 2
                        ? 'Bring gold to the banner • M to shop'
                        : state.wave === 0 && k[4] < 10 && order === 0
                          ? '2   •   Attack the bandits'
                          : '';
      put(cue, finished ? '' : msg);
    },
    result(r, stats) {
      finished = true;
      company.book.hidden = true;
      company.open.hidden = true;
      choice.hidden = true;
      end.hidden = false;
      cue.textContent = '';
      end.replaceChildren(
        h('div.eyebrow', 'Everybody Is a King'),
        h('div.title', r.text),
        h('div', stats + '   •   Returning to the lobby…'),
      );
    },
  };
}
