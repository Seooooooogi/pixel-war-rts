// The zombie defence for two: friends hold one post together, each with squads, funds and a production line of their own.
// Both are on side 0, so `me` is 0 on both screens; which of the two a screen belongs to is `seat` (combat.js): 0 made the room, 1 joined.
//   s.seat, p.seat    whose a squad or a weapon is. Nothing else in the game carries one, so every other mode runs as without this file
//   m.purses, m.lines (battle.mission) the funds and the production of both. stock[0] and queues[0] always point at those of one of the two:
//                     on the screen at one's own, while the rules run at seat 0's, and at the right one's wherever somebody pays: see withSeat()
// Rules for other code: whatever pays or raises squads for one of the two has to run inside withSeat(whose, ...). Pay for a kill goes to both, see reward().
// Orders travel through lockstep.js. What is seen and pressed is in coopscreen.js, the room in online.js.
'use strict';
const COOP = {
  start: .8, pay: .72,                 // times the usual funds at the start and pay for a kill, for each of the two
  flow: 1.3, health: 1.04,            // times the usual number of the dead, and their health
  cap: 20,                             // men each may have
  gift: 100, ping: 5,                  // what is sent to the friend at a time; seconds a signal stays
};
const coop = () => !!battle?.mission?.purses;
let purseOf = 0, hushed = false; // whose funds are in stock[0]; true while something of the friend's is worked out, whose words are not for this screen
function takePurse(k) { purseOf = k; if (coop()) { const m = battle.mission; stock[0] = m.purses[k]; queues[0] = m.lines[k]; } }
function withPurse(k, f) { if (!coop()) return f(); const was = purseOf; takePurse(k); try { return f(); } finally { takePurse(was); } }
function withSeat(k, f) { if (!coop() || k === undefined) return f(); const was = hushed; hushed = inSim && k !== seat; try { return withPurse(k, f); } finally { hushed = was; } }

/* ---------- the beginning, and going on alone ---------- */
function beginCoop(level) { // right after newBattle(level), on both machines alike
  purseOf = 0; hushed = false; battle.level = level; beginMission('zombie');
  const m = battle.mission, own = squads.filter(s => !s.team), share = Math.round(ZOMBIE.start * COOP.start);
  stock[0].manpower = share;
  Object.assign(m, { more: COOP.flow, tough: COOP.health, share: COOP.pay, helped: true, pings: [], given: [0, 0], purses: [stock[0], { ...stock[0], gain: [0, 0] }], lines: [queues[0], []] });
  for (const s of own) s.seat = 0;
  withSeat(1, () => { for (const s of own) missionSquad(0, s.type, ...freeNear(-s.x, -s.y), s.face + Math.PI); }); // the friend's come out on the other side of the bunker
  m.pads.filter(p => p.type).forEach((p, k) => { p.seat = k % 2; });
  battle.record = { mode: 'coop', name: '좀비 디펜스 협동', rates: false, note: '버티지 못함' };
}
function endCoop() { // the friend has left: all of it belongs to the one who stays, and it goes on as a battle for one
  const m = battle.mission, [a, b] = m.purses;
  takePurse(0); a.manpower += b.manpower; queues[0].push(...m.lines[1]);
  for (const key of ['purses', 'lines', 'more', 'tough', 'share', 'pings', 'given', 'lostOf']) delete m[key];
  battle.record = { mode: 'zombie', name: '좀비 디펜스', rates: false, note: '' };
  purseOf = 0; hushed = false; let n = 0;
  for (const s of squads) if (!s.team) { delete s.seat; if (s.men.length) s.slot = ++n; }
  for (const p of m.pads) delete p.seat;
}

/* ---------- squads and pay ---------- */
const seatMen = k => squads.reduce((n, s) => n + (s.seat === k && s.men.length ? armored(s) ? room(s.type, 0) : s.size : 0), 0) + battle.mission.lines[k].reduce((n, q) => n + room(q.type, 0), 0); // with those a squad is still short of
{
  const raiseSquad = missionSquad, line = stepTroops, whole = step, squad = stepSquad, spade = stepDig, paid = reward, able = whyNoTroops, back = restock, sell = sellGun, buyOne = buyGun, words = say;
  missionSquad = (team, ...rest) => {
    const s = raiseSquad(team, ...rest);
    if (coop() && !team) { s.seat = purseOf; s.slot = 0; for (let k = 1; !s.slot; k++) if (!squads.some(o => o !== s && o.seat === s.seat && o.men.length && o.slot === k)) s.slot = k; }
    return s;
  };
  whyNoTroops = type => {
    if (!coop()) return able(type);
    if (!(type in TROOPS)) return '여기서는 뽑을 수 없습니다';
    if (queues[0].length >= ZOMBIE.troops.queue) return '대기열이 가득 찼습니다';
    if (seatMen(purseOf) + room(type, 0) > COOP.cap) return `분대는 각자 ${COOP.cap}명까지입니다`;
    return funds() < TROOPS[type][0] ? '자금이 모자랍니다' : '';
  };
  stepTroops = dt => { if (coop()) for (const k of [0, 1]) withSeat(k, () => { stock[0].fuel = 999; line(dt); }); else line(dt); };
  restock = m => { // a lost first squad is replaced for each of the two
    if (!coop()) return back(m);
    const gone = m.lostOf ||= {};
    for (const k of [0, 1]) for (const type of ['rifle', 'flamer']) {
      if (squads.some(s => s.seat === k && s.type === type && s.men.length)) { delete gone[type + k]; continue; }
      gone[type + k] ??= battle.time;
      if (battle.time - gone[type + k] > ZOMBIE.back) { delete gone[type + k]; withSeat(k, () => { const s = missionSquad(0, type, ...freeNear(BASES[0][0], BASES[0][1]), .8); hear('ready'); tell(`${s.name} 도착`); }); }
    }
  };
  stepSquad = (s, dt) => s.seat === undefined ? squad(s, dt) : withSeat(s.seat, () => squad(s, dt)); // fresh men are paid by whose squad it is
  stepDig = (s, dt) => s.seat === undefined ? spade(s, dt) : withSeat(s.seat, () => spade(s, dt));
  reward = o => { // every kill pays both: nobody has to snatch them from the other
    if (!coop()) return paid(o);
    const m = battle.mission, was = m.earned; paid(o); m.purses[1 - purseOf].manpower += m.earned - was;
  };
  buyGun = (k, type) => { const why = buyOne(k, type); if (!why && coop()) battle.mission.pads[k].seat = purseOf; return why; };
  sellGun = k => { const p = battle.mission.pads[k], why = coop() && p.type && p.seat !== purseOf ? '친구가 놓은 무기는 철거할 수 없습니다' : sell(k); if (!why) delete p.seat; return why; };
  step = dt => withPurse(0, () => whole(dt)); // the same on both machines, whatever this screen shows
  say = text => { if (!hushed) words(text); };
}

/* ---------- orders that only this mode has; each is carried out on both machines ---------- */
const PAD_ACTS = { raise: raiseGun, crew: crewGun, sell: k => sellGun(k) };
function whyNotPad(k, act) { // what can be told before it is tried
  const p = battle.mission.pads[k], cash = funds();
  if (act in GUNS) return p.type ? '이미 무기가 있습니다' : cash < padPrice(act, 1) ? '자금이 모자랍니다' : '';
  if (!p.type) return '빈 포좌입니다';
  if (act === 'raise') return p.hp <= 0 || p.level > 2 ? '더 강화할 수 없습니다' : cash < padPrice(p.type, p.level + 1) ? '자금이 모자랍니다' : '';
  if (act === 'crew') return p.hp > 0 ? '사수가 있습니다' : crowdAt(p.x, p.y, 2) ? '포좌에 좀비가 있습니다' : cash < padAgain(p) ? '자금이 모자랍니다' : '';
  return act === 'sell' && coop() && p.seat !== seat ? '친구가 놓은 무기는 철거할 수 없습니다' : '';
}
function padOrder(k, act, face) { // everything that is done to a weapon pit; also what the friend's page asks for, so nothing is taken on trust
  const p = undead() && battle.mission.pads[k];
  if (!p) return false;
  const why = act === 'turn' ? p.type && Number.isFinite(face) ? turnGun(k, face) : '빈 포좌입니다' : Object.hasOwn(PAD_ACTS, act) ? PAD_ACTS[act](k) : Object.hasOwn(GUNS, act) ? buyGun(k, act) : '알 수 없는 명령입니다';
  if (why && !hushed) { hear('no'); say(why); } // the friend was quicker
  return !why;
}
function giveFunds(sum) {
  if (!coop() || !(sum > 0) || stock[0].manpower < sum) return false;
  const m = battle.mission, from = purseOf; m.purses[from].manpower -= sum; m.purses[1 - from].manpower += sum; m.given[from] += sum;
  if (inSim && from !== seat) { const was = hushed; hushed = false; hear('ready'); say(`친구가 자금 ${sum}을 보냈습니다`); hushed = was; }
  return true;
}
function sendPing(x, y) { // "look here"
  if (!coop()) return false;
  const m = battle.mission, by = purseOf; m.pings = m.pings.filter(q => q.by !== by); m.pings.push({ x, y, by, at: battle.time });
  if (inSim && by !== seat) { const was = hushed; hushed = false; hear('alarm'); say('친구가 신호를 보냈습니다'); hushed = was; }
  return true;
}
