// Two people on one side: against another pair, or together against the computer. Each has squads, funds, a production line and a commander of their own;
// the side has its flags, its score, its sight and the waiting times of the support calls together.
//   battle.pair = { chairs, sides, pings }   only in such a match, and saved with it
//     chairs[c]   [side, seat] of everybody who plays, by number; null once they have left. chair() in lockstep.js says which one this page is
//     sides[t]    null for the computer, otherwise what the two of side t have, by seat: purses, lines (production), boss, away (when he is back), given, gone
//   s.seat        whose a squad is, 0 or 1 within its side, as in coop.js
// stock[t], queues[t], battle.boss[t] and battle.away[t] always point at those of one seat: the first one's while the rules run, those of whoever pays or
// calls inside withSeat(seat, f, side), and on the screen one's own. So match.js, boss.js, support.js and the rest know nothing of all this.
// Loaded after every file with rules and before lockstep.js. What is seen and pressed is in teamscreen.js, the room in online.js.
'use strict';
const PAIR = {
  start: .7, pay: .6,          // times the usual funds at the start, and the usual income, for each of the two; whoever holds a side alone gets more, twice the speed of production and a third squad to begin with
  alone: 2.5,                  // shares for whoever holds a side alone against two; two against the computer
  foe: 1.4,                    // times the income of a computer that has two against it, on top of the level
  cap: 20,                     // men each may have
  over: 6,                     // so many more when the two squads of 예비대 투입 come at once; otherwise there would hardly ever be room for them
  gift: { manpower: 100, fuel: 20 },
};
const paired = () => !!battle?.pair;
const goneFrom = (t, k) => !!battle.pair.sides[t].gone[k], aloneOn = t => { const S = battle.pair?.sides[t]; return !!S && S.gone.some(g => g); };
const heirOf = (t, k) => battle.pair?.sides[t]?.gone[k] ? 1 - k : k; // who has what belonged to seat k

const sharesAlone = t => battle.pair.sides[1 - t]?.gone.every(g => !g) ? PAIR.alone : 2;

/* ---------- the beginning ---------- */
function beginPair({ chairs, bosses, foe = null }) { // right after newBattle(), on all machines alike. chairs: [side, seat] or null for each; bosses: the commander each has chosen; foe: the computer's
  const own = [0, 1].map(t => chairs.some(c => c?.[0] === t));
  beginBoss(...own.map((mine, t) => mine ? null : foe));
  const side = t => ({ at: 0, purses: [0, 1].map(() => ({ ...stock[t], gain: [0, 0] })), lines: [[], []], boss: [null, null], away: [null, null], given: [0, 0], gone: [0, 1].map(k => !chairs.some(c => c?.[0] === t && c[1] === k)) });
  const pair = { chairs: chairs.map(c => c && [...c]), sides: own.map((mine, t) => mine ? side(t) : null), pings: [] };
  battle.pair = pair;
  own.forEach((mine, t) => { if (!mine) battle.pay[t] *= PAIR.foe; });
  pair.sides.forEach((S, t) => {
    if (!S) return;
    const share = PAIR.start * (S.gone.some(g => g) ? sharesAlone(t) : 1);
    S.purses.forEach((p, k) => { for (const what of ['manpower', 'fuel']) p[what] = S.gone[k] ? 0 : Math.round(p[what] * share); });
    let k = 0; for (const s of squads) if (s.team === t) { s.seat = S.gone[k] ? 1 - k : k; k = 1 - k; }
  });
  for (const [t, S] of pair.sides.entries()) if (S) {
    stock[t] = S.purses[0]; queues[t] = S.lines[0];
    const taken = [];
    for (const k of [0, 1]) if (!S.gone[k]) withSeat(k, () => {
      const wish = bosses[chairs.findIndex(c => c?.[0] === t && c[1] === k)], fits = BOSSES[wish]?.side === sideOf(t);
      battle.boss[t] = fits && !taken.includes(wish) ? wish : bossesOf(sideOf(t)).find(b => !taken.includes(b)) || null; // each commander is there once
      if (!battle.boss[t]) return;
      taken.push(battle.boss[t]); callGuard(t);
    }, t);
    if (S.gone.some(g => g)) withSeat(S.gone[0] ? 1 : 0, () => raise(t, 'rifle', 0), t); // in place of the second commander's guard
    for (const k of [0, 1]) withSeat(k, () => {}, t); // both stand written down in S
    recount(t);
  }
}
function recount(t) { const n = [0, 0]; for (const s of squads) if (s.team === t && s.men.length && !s.convoy) s.slot = ++n[s.seat]; } // the keys 1 to 9 count one's own squads

/* ---------- one of the two leaves: the other has it all ---------- */
function leavePair(c) { // between two steps, on one machine; the others get the battlefield from there. Says whether anybody is left on that side
  const seatOf = battle.pair.chairs[c];
  if (!seatOf) return true;
  const [t, k] = seatOf, S = battle.pair.sides[t], heir = 1 - k;
  battle.pair.chairs[c] = null;
  if (S.gone[heir]) return false;
  withSeat(k, () => { battle.boss[t] = null; battle.away[t] = null; }, t); // his guards stay, but he does not come back
  for (const what of ['manpower', 'fuel']) { S.purses[heir][what] += S.purses[k][what]; S.purses[k][what] = 0; }
  S.lines[heir].push(...S.lines[k]); S.lines[k].length = 0; S.gone[k] = true;
  for (const s of squads) if (s.team === t && s.seat === k) s.seat = heir;
  recount(t);
  return true;
}

/* ---------- whose is what ---------- */
const seatHead = (t, k) => { // the men of one of the two, with those on their way and those a squad is still short of
  const S = battle.pair.sides[t], own = S.gone[1 - k];
  return squads.reduce((n, s) => n + (s.team === t && (own || s.seat === k) && s.men.length && !s.convoy ? armored(s) ? room(s.type, t) : s.size : 0), 0)
    + S.lines[k].reduce((n, q) => n + room(q.type, t), 0) + (battle.support?.list || []).reduce((n, a) => n + (a.team === t && heirOf(t, a.seat ?? 0) === k ? reserved(a, t) + (jumping(a) && a.left > 0 ? a.marks.length : 0) : 0), 0)
    + withPurse(k, () => guardWait(t) ? unitOf(t, battle.boss[t]).size : 0, t);
};
const seatCap = t => aloneOn(t) ? MATCH.cap : PAIR.cap;
const seatFull = (t, more) => seatHead(t, purseAt[t]) + more > seatCap(t) ? aloneOn(t) ? '병력 한도에 닿았습니다' : `분대는 각자 ${PAIR.cap}명까지 뽑을 수 있습니다` : '';
const pairOn = t => battle.pair?.sides[t] || null;
const everyBoss = () => [...battle.boss || [], ...(battle.pair?.sides || []).flatMap(S => S ? S.boss : [])]; // from wreckStay() in sovietboss.js
{
  const match = stepMatch, comeUp = raise, able = whyNot, heavyWhy = whyNoHeavy, call = callSupport, down = land, crate = openParcel, back = refund, chiefs = stepBosses;
  raise = (team, ...rest) => {
    const s = comeUp(team, ...rest);
    if (pairOn(team)) { s.seat = purseAt[team]; s.slot = 0; for (let k = firstSlot(team, s.seat); !s.slot; k++) if (!squads.some(o => o !== s && o.team === team && o.seat === s.seat && o.men.length && o.slot === k)) s.slot = k; }
    return s;
  };
  stepMatch = dt => { // the income of the side is shared out, and both lines go on
    if (!paired()) return match(dt);
    const { sides } = battle.pair, was = sides.map(S => S && { manpower: S.purses[0].manpower, fuel: S.purses[0].fuel });
    sides.forEach((S, t) => { if (S) queues[t] = []; }); // match.js would raise the first one's squads, and tell both
    match(dt);
    sides.forEach((S, t) => {
      if (!S) return;
      queues[t] = S.lines[0];
      const [first] = S.purses, more = { manpower: first.manpower - was[t].manpower, fuel: first.fuel - was[t].fuel }, gain = first.gain, share = PAIR.pay * (aloneOn(t) ? sharesAlone(t) : 1);
      Object.assign(first, was[t]);
      S.purses.forEach((p, k) => { const part = S.gone[k] ? 0 : share; p.manpower += more.manpower * part; p.fuel += more.fuel * part; p.gain = gain.map(g => g * part); });
      if (battle.over) return;
      S.lines.forEach((line, k) => {
        if (!line[0] || (line[0].left -= aloneOn(t) ? dt * 2 : dt) > 0) return;
        const { type } = line.shift();
        withSeat(k, () => { const made = raise(t, type, squadId % 2 ? 1.5 : -1.5); if (t === me) { hear('ready'); tell(`${made.name} 도착`); } }, t);
      });
    });
  };
  whyNot = (t, type) => able(t, type) || (pairOn(t) ? seatFull(t, room(type, t)) : '');
  whyNoHeavy = t => heavyWhy(t) || (pairOn(t)?.lines.some(line => line.some(q => q.type === 'heavy')) ? '중화기는 편마다 한 대만 둘 수 있습니다' : '');
  for (const kind of JUMPS) { // paratroop.js: the number of such squads goes for the side, the men for whoever calls them
    const why = MORE[kind].not;
    MORE[kind].not = t => !pairOn(t) ? why(t) : seatFull(t, unitOf(t, 'para').size) || (paraSquads(t) >= CHUTE.most ? `공수부대는 편마다 ${CHUTE.most}개 분대까지입니다` : '');
  }
  const reserves = MORE.reserve.not, mended = MORE.salvage.where;
  MORE.reserve.not = t => reserves(t) || (pairOn(t) ? seatFull(t, SUPPORT.reserve.squads * unitOf(t, 'rifle').size - (aloneOn(t) ? 0 : PAIR.over)) : '');
  MORE.salvage.where = (t, x, y) => mended(t, x, y) || (pairOn(t) ? seatFull(t, room(revived(wreckAt(x, y)), t)) : '');
  for (const rule of new Set(Object.values(MORE))) { // what a call brings belongs to whoever made it; what it takes from two comes from the richer one
    const go = rule.step;
    rule.step = (a, ...rest) => {
      if (!paired()) return go(a, ...rest);
      const foe = 1 - a.team, [p, q] = pairOn(foe)?.purses || [], own = () => pairOn(a.team) ? withPurse(heirOf(a.team, a.seat ?? 0), () => go(a, ...rest), a.team) : go(a, ...rest);
      return p ? withPurse(q.manpower > p.manpower ? 1 : 0, own, foe) : own();
    };
  }
  callSupport = (t, kind, ...rest) => { const did = call(t, kind, ...rest); if (did && pairOn(t) && kind !== 'air') battle.support.list.at(-1).seat = purseAt[t]; return did; };
  land = a => pairOn(a.team) ? withSeat(heirOf(a.team, a.seat ?? 0), () => down(a), a.team) : down(a);
  openParcel = (a, s) => pairOn(s.team) ? withSeat(s.seat, () => crate(a, s), s.team) : crate(a, s);
  refund = w => pairOn(w.team) ? withSeat(heirOf(w.team, w.by.seat), () => back(w), w.team) : back(w);
  stepBosses = dt => { // each commander comes back to his own
    if (!paired()) return chiefs(dt);
    const { sides } = battle.pair, all = battle.boss;
    battle.boss = all.map((b, t) => sides[t] ? null : b); chiefs(dt); battle.boss = all;
    sides.forEach((S, t) => { if (S) for (const k of [0, 1]) if (!S.gone[k]) withSeat(k, () => chiefBack(t), t); });
  };
  const hall = stepWorks;
  stepWorks = dt => { // terrain-more.js: the tanks that come out of the factory go to one and the other in turn
    const t = POINTS[chart.works].owner; return pairOn(t) ? withSeat(heirOf(t, (battle.works?.made[t] || 0) & 1), () => hall(dt), t) : hall(dt); };
  function chiefBack(t) { // as in stepBosses()
    if (!battle.boss[t] || guardOf(t)) return;
    if (battle.away[t] === null) { battle.away[t] = battle.time + backOf(t); if (t === me) tell(`${bossTitle(t)}이 쓰러졌습니다. ${backOf(t)}초 뒤에 새 호위대와 돌아옵니다`); }
    else if (battle.time >= battle.away[t]) { callGuard(t); if (t === me) { hear('ready'); tell(`${bossTitle(t)}이 돌아왔습니다`); } }
  }
}

/* ---------- orders that only this has ---------- */
function giveFuel(t, sum) { // manpower goes through giveFunds() in coop.js
  const S = pairOn(t), from = purseAt[t];
  if (!S || S.gone[1 - from] || !(sum > 0) || S.purses[from].fuel < sum) return false;
  S.purses[from].fuel -= sum; S.purses[1 - from].fuel += sum;
  toldFriend(t, from, 'ready', `팀원이 연료 ${sum}을 보냈습니다`);
  return true;
}
