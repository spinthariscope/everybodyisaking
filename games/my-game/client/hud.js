import { armies } from '../shared/armies.js';
import { atlas, mapCss } from './atlas.js';
import {
  sites,
  forts,
  captureRadius,
  wildOpen,
  campOpen,
  camps,
  passOpen,
  nextSite,
  prisoner,
} from '../shared/adventure.js';
import { enemyTypes, blastRadius } from '../shared/enemies.js';
import { h } from '/client/kit/index.js';
import { orders, kingdoms, distance, catapult, wet } from '../shared/field.js';

import { roster, rosterCss } from './roster.js';
import { standards, radius } from '../shared/companies.js';
function crest() {
  const i = h('span');
  i.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linejoin="round" stroke-linecap="round"><path d="M4 18h16M5 15 2 5l6 5 4-7 4 7 6-5-3 10z"/></svg>';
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
.royal .landing{position:absolute;left:0;top:0;pointer-events:none;width:0;height:0}
.royal .landing svg{position:absolute;left:-20px;top:-44px;filter:drop-shadow(0 2px 1px #13233866)}
.royal .throwHint.aiming{color:#82ffff}
.royal .throwHint{display:flex;align-items:center;background:var(--panel);border-radius:12px;padding:0 12px;color:var(--gold);font-size:13px}
.royal .choice{z-index:3;top:50%;translate:-50% -50%;max-height:96%;overflow:auto;padding:15px;background:#25223c}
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

export function hud(api, changeView, decree, toggleQuality, command) {
  const company = roster(api);
  const map = atlas();
  const shield = h('div.shield', crest()),
    name = h('div.name'),
    hp = h('div'),
    roll = h('div.roll');
  const region = h('div.eyebrow', 'I   ◆   The Greenlands'),
    title = h('div.title'),
    boss = h('div'),
    track = h('div.meter', boss);
  const mode = h('span', 'Tactical view');
  const cue = h('div.cue'),
    end = h('div.plate.result', { hidden: true });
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
  const place = h('span');
  const plant = action('Q', place, () => command('plant'));
  const recall = action('R', 'Recall', () => command('recall'));
  const countdown = h('div.eyebrow');
  const choice = h(
    'div.plate.choice.interactive',
    { hidden: true },
    countdown,
    company.market,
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
  const landing = h('div.landing', { hidden: true });
  landing.innerHTML =
    '<svg width="40" height="56" viewBox="0 0 40 56" stroke="#122e46" stroke-width="2" stroke-linejoin="round"><ellipse cx="20" cy="44" rx="17" ry="7" fill="#35edff48" stroke-width="5"/><ellipse cx="20" cy="44" rx="17" ry="7" fill="none" stroke="#8fffff" stroke-width="2.5"/><path fill="#f2ffff" d="M18 44V6h4v38z"/><path fill="#66ffff" d="M20 7h18l-5 7 5 7H20Z"/><circle cx="20" cy="44" r="3.5" fill="#fff"/></svg>';
  const hint = h('div.throwHint', 'Right-click • Throw to charge');
  const panel = h(
    'div.royal',
    h('style', css + rosterCss + mapCss),
    map.button,
    landing,
    company.open,
    company.book,
    h('div.plate.crest', shield, h('div', name, h('div.meter', hp), roll)),
    h('div.plate.mission', region, title, track),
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
    h('div.orders', plant, hint, recall),
    h('div.guide', 'WASD  Move    •    Space  Sword    •    Carry banner to follow    •    E  Catapult'),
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
    get bookOpen() {
      return !company.book.hidden || map.button.classList.contains('large');
    },
    showAim(pos, foes, flying, holding) {
      if (!pos && landing.hidden) return;
      landing.hidden = !pos;
      if (pos) landing.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px)';
      hint.classList.toggle('aiming', !!pos);
      put(
        hint,
        pos
          ? (flying ? 'Charging' : holding ? 'Release Q' : 'Right-click') +
              ' • ' +
              radius[1] +
              ' m radius • ' +
              foes +
              (foes === 1 ? ' foe' : ' foes')
          : 'Right-click • Throw to charge',
      );
    },
    toggleMap: map.toggle,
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
      const b = crown[5];
      put(place, b.flying ? 'Flying' : b.planted ? 'Retrieve' : 'Plant to guard');
      company.update(
        state,
        crown,
        troops,
        finished || !k[7] || api.spectating,
        state.wave === 1 && !bonus && !finished && !!k[7] && !api.spectating,
      );
      const enemies = state.units.filter((u) => u[1] < 0);
      shield.style.setProperty('--banner', kingdoms[slot][1]);
      put(name, (api.spectating ? 'Watching ' : '') + (api.player(id)?.name || kingdoms[slot][0]));
      put(roll, troops.length + ' troops  ·  ' + orders[order] + ' · ' + standards[b.style].name);
      bars(hp, k[7] / k[8]);
      const w = state.world;
      const near = (u) => Math.hypot(k[3] - u[3], k[4] - u[4]);
      const foe = enemies.find((u) => u[2] === 'boss' && (!w || near(u) < 25));
      const baron = enemies.find((u) => u[2] === 'baron' && (!w || near(u) < 24));
      const danger = state.shots.some(
        ([bomb, , , x, z]) => bomb && Math.hypot(k[3] - x, k[4] - z) < blastRadius,
      );
      const opponent = api.settings.opposition || 'mixed';
      put(
        title,
        foe
          ? 'The Black Knight'
          : state.wave === 1
            ? 'Bridge secured'
            : k[4] > 5
              ? enemyTypes[opponent]?.name || 'Cross the bridge'
              : baron
                ? 'Baron Bonk • ' + enemies.length + ' left'
                : 'Enemies left • ' + enemies.length,
      );
      track.hidden = !foe && (!baron || k[4] > 5);
      if (baron) bars(boss, baron[7] / baron[8]);
      if (foe) bars(boss, foe[7] / foe[8]);
      const down = state.units.find((u) => u[2] === 'king' && !u[7]);
      choice.hidden = finished || state.wave !== 1 || !!bonus || !k[7] || api.spectating;
      const prize = w?.claim;
      const spoils = prize
        ? (prize.joined
            ? prize.slot === slot
              ? prize.joined + ' joined you'
              : kingdoms[prize.slot][0] + ' gained ' + prize.joined
            : 'Flag seized') +
          ' • +' +
          prize.gold +
          ' gold each'
        : '';
      put(
        countdown,
        (spoils || 'Bridge secured • +10 gold each') + ' • ' + state.rally + 's to trade and choose',
      );
      let msg = !k[7]
        ? progress
          ? 'Rescuing crown  ' + Math.round(progress * 100) + '%'
          : api.settings.gentle
            ? 'Recovering…'
            : 'An ally can rescue your crown'
        : danger
          ? 'Bomb! Leave the orange circle'
          : baron?.[11] && Math.hypot(k[3] - baron[3], k[4] - baron[4]) < 4.5
            ? 'Dodge the hammer!'
            : down
              ? 'Stand by the fallen crown to rescue your ally'
              : state.wave === 1 && bonus && !w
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
                          : state.reward
                            ? state.reward + ' • +' + state.rewardGold + ' gold each'
                            : crown[8] && state.wave !== 1 && crown[6] >= 10
                              ? 'M   •   Trade with the traveling merchant'
                              : state.wave === 0 && k[4] < 10 && order === 0
                                ? 'Throw your banner across the bridge'
                                : '';
      map.update(state, crown, finished || !choice.hidden || !company.book.hidden);
      if (w) {
        const pos = { x: k[3], z: k[4] };
        const wounds = w.wounded.filter((a) => a[1] === slot);
        const close = w.wounded.filter((a) => Math.hypot(a[3] - k[3], a[4] - k[4]) < 6);
        const progress = Math.max(0, ...[...wounds, ...close].map((a) => a[5]));
        put(
          region,
          k[4] < -220
            ? 'III   ◆   Black Kingdom'
            : k[4] < -106
              ? 'II   ◆   Wildlands'
              : 'I   ◆   The Greenlands',
        );
        const postIndex = forts.findIndex((f) => distance(pos, f) < 15 && w.stages[f.gate] === 2);
        const post = forts[postIndex];
        const objective = nextSite(w.stages, k[3]);
        const here = sites.findIndex((site, i) => w.stages[i] === 1 && distance(pos, site) < 21);
        const goal = sites[here >= 0 ? here : objective];
        const bearing = (pt) => {
          const x = pt.x - pos.x,
            z = pt.z - pos.z;
          return (
            ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
              Math.round((Math.atan2(x, -z) * 4) / Math.PI + 8) % 8
            ] +
            ' ' +
            Math.round(distance(pos, pt)) +
            ' m'
          );
        };
        if (state.wave === 2 || (state.wave === 1 && bonus)) {
          put(
            title,
            here >= 0
              ? goal.name
              : !passOpen(w.stages) && k[4] > -30
                ? '← Woods   •   Village →'
                : w.stages[3] === 2 && !wildOpen(w.stages) && k[4] > -128 && k[4] < -95
                  ? '← Marsh   •   Ridge →'
                  : goal.name + ' ' + bearing(goal),
          );
        }
        if (wounds.length)
          put(roll, troops.length + ' troops · ' + orders[order] + ' · ' + wounds.length + ' down');
        if (k[7] && !danger && !baron?.[11] && !foe?.[11]) {
          if (down) msg = 'Fallen king  ' + bearing({ x: down[3], z: down[4] }) + ' • stand by the crown';
          else if (progress) msg = 'Recovering soldiers • ' + Math.ceil(progress * 100) + '%';
          else if (close.length)
            msg = b.planted
              ? 'Retrieve your banner, then plant it here'
              : 'Q  •  Plant here to recover wounded troops';
          else if (wounds.length && !msg) msg = 'Wounded • plant by helmets or visit a camp marked +';
          else if (!w.freed && distance(pos, prisoner) < 10) msg = 'Free the Jester  ' + bearing(prisoner);
          else if (
            state.wave === 2 &&
            !msg &&
            camps.some((c, i) => distance(pos, c) < 4 && campOpen(w.stages, i))
          )
            msg = 'Rest camp • wounded soldiers recover here';
          else if (state.wave === 2 && !msg && here < 0 && !passOpen(w.stages))
            msg = 'Clear either route • G shows optional banner posts';
          if (post && !down) {
            const [owner, ratio] = w.posts[postIndex];
            const benefit = post.target && w.stages[post.target] === 2 ? '10 gold each' : post.perk;
            const inside = distance(pos, post) <= captureRadius;
            if (owner < 0) {
              const defending = state.crowns.some((c) => c[2] === 2 && distance(c[5], post) <= captureRadius);
              const blocked = enemies.some((u) => Math.hypot(u[3] - post.x, u[4] - post.z) < captureRadius);
              msg =
                post.name +
                ' • ' +
                (defending
                  ? (blocked ? 'Clear the circle • ' : 'Defend • ') + Math.floor(ratio * 100) + '%'
                  : inside
                    ? (b.planted ? 'R then Q' : 'Tap Q') + ' • ' + benefit
                    : bearing(post) + ' • ' + benefit);
            } else if (inside && !state.reward) msg = post.name + ' secured • ' + benefit + ' • R to recall';
          } else if (!msg && state.wave === 2 && here < 0) msg = 'G • View optional banner posts';
        }
      }
      if (w && k[7] && !down && !danger && !foe && !baron) {
        const spotted = w.armies
          .filter((g) => g.flag)
          .sort((a, b) => distance(a, { x: k[3], z: k[4] }) - distance(b, { x: k[3], z: k[4] }));
        const g = spotted[0];
        if (g) {
          const def = armies[g.type],
            range = Math.round(Math.hypot(g.x - k[3], g.z - k[4]));
          if (w.practice || range < 18) {
            put(region, def.name);
            put(title, g.order === 'dropped' ? 'Seize the banner' : def.leader + ' • ' + g.order);
            if (g.order === 'dropped')
              msg =
                'Walk to the gold ring • ' +
                range +
                ' m' +
                (g.men.length ? ' • ' + g.men.length + ' surrendering' : '');
            else if (!state.reward) msg = def.cry + '  •  Defeat the officer and take the flag';
          }
        } else if (w.practice) {
          put(title, w.armies.length ? 'Find the last sighting' : 'Finish the stragglers');
        }
      }
      if (
        spoils &&
        state.wave !== 1 &&
        k[7] &&
        !danger &&
        !down &&
        !baron?.[11] &&
        !foe?.[11] &&
        state.reward?.endsWith('defeated')
      )
        msg = spoils;
      put(
        cue,
        finished || !choice.hidden
          ? ''
          : msg || (!state.wave && k[4] > 10 ? enemyTypes[opponent]?.tip || '' : ''),
      );
    },
    result(r, stats) {
      finished = true;
      company.book.hidden = true;
      company.open.hidden = true;
      map.button.hidden = true;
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
