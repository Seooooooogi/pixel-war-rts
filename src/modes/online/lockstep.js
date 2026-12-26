// The copies of one match kept in step, one for each player: two, or up to four (team.js). Only orders travel: both machines work out the same battle from the same start, the same dice and the same orders.
// Nothing here knows how messages travel (wires.js) or what the player sees of the lobby (online.js).
//   inSim        true while the rules are being worked out: then Math.random() gives the shared dice, otherwise the browser's own
//   duel         the online match that is going on, or null. Every other kind of match runs exactly as without this file
// Rules for other code: nothing in step() may depend on `me`, the camera, the sound or the clock on the wall, and whatever a player does to the
// battlefield has to go through a function named in relayOrder(). Pictures and sounds that throw dice inside step() belong in offStage().
'use strict';
let inSim = false, duel = null;
let diceAt = 1; // where the shared dice are
{
  const own = Math.random;
  Math.random = () => {
    if (!inSim) return own();
    let t = diceAt = (diceAt + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function withDice(on, f) { const was = inSim; inSim = on; try { return f(); } finally { inSim = was; } }
savePart('dice', () => diceAt, v => { diceAt = v; });

// what is only seen or heard: it may differ between the two screens, so it must not touch the shared dice
const offStage = (...names) => { for (const name of names) { const plain = globalThis[name]; if (typeof plain !== 'function') continue; globalThis[name] = (...a) => inSim ? withDice(false, () => plain(...a)) : plain(...a); } };
offStage('hear', 'say', 'breakHouse', 'chipHouse', 'stepWreck', 'coverDebris', 'splinter');

const DUEL = {
  tick: 1 / 30, turn: 4,       // seconds of one step, steps of one turn: orders take effect at the start of a turn
  lag: [2, 9],                 // an order takes effect this many turns after it was given, by how long messages take
  check: 8,                    // turns between two comparisons of the battlefields
  again: 220, idle: 450,       // milliseconds: until unanswered orders are sent again, and between two signs of life
  keep: 3300,                  // characters in one message at most
};

/* ---------- orders ---------- */
// what may be sent, and how each argument travels. own: a squad of whoever gives the order. The side is never sent: it is the sender's
const relays = new Map();
let taping = null; // replay.js writes every order down: { local(name, kinds, args, plain), sent(order, from) }
const onMap = v => typeof v === 'number' && Number.isFinite(v) ? clamp(v, -34, 34) : undefined;
const CARRY = {
  own: { put: s => s.id, take: (v, c) => { const [t, k] = placeOf(c); return squads.find(s => s.id === v && s.team === t && (k === undefined || s.seat === k) && s.men.length); } },
  squad: { put: s => s.id, take: v => squads.find(s => s.id === v && s.men.length) },
  house: { put: h => h.rect.slice(0, 2), take: v => Array.isArray(v) ? things.find(h => (h.hp > 0 || h.oil && !h.stage) && h.rect[0] === v[0] && h.rect[1] === v[1]) : undefined }, // not by number: things come and go while the order is on its way
  post: { put: o => [o.rig ? 'rigs' : 'forts', o.point], take: v => Array.isArray(v) && atSea() && (v[0] === 'rigs' || v[0] === 'forts') ? sea()[v[0]].find(o => o.hp > 0 && o.point === v[1]) : undefined }, // an oil rig or a coastal gun
  spot: { put: v => v, take: onMap },
  turn: { put: v => v, take: v => typeof v === 'number' && Number.isFinite(v) ? v : undefined },
  'turn?': { put: v => v, take: v => CARRY.turn.take(v) }, // may be left out
  word: { put: v => v, take: v => typeof v === 'string' && v.length < 24 ? v : undefined },
  flag: { put: v => v ? 1 : 0, take: v => !!v },
  side: { put: () => 0, take: (v, c) => placeOf(c)[0] },
};
// relayOrder(name, how each argument travels, does it look possible right now?): the function keeps its name and its use; in an online match
// it is sent, and carried out on both machines a moment later. The answer the caller gets is only a guess from what is on the screen
const heldOrders = []; // given while the battlefield is on its way: carried out here alone they would throw the match off again, so beginDuel() sends them
const holdOrder = order => { if (heldOrders.n !== battle.online) { heldOrders.length = 0; heldOrders.n = battle.online; } if (heldOrders.length < 40) heldOrders.push(order); };
function relayOrder(name, kinds, likely = s => s.state !== 'retreat') {
  const plain = globalThis[name];
  if (typeof plain !== 'function') return; // the balance tool runs the rules without the screen
  relays.set(name, { kinds, plain });
  globalThis[name] = (...a) => {
    const wait = !duel || duel.done;
    if (inSim) return plain(...a);
    if (wait && (!battle.online || battle.over)) return taping ? taping.local(name, kinds, a, plain) : plain(...a);
    if (!likely(...a)) return false;
    const order = [name, ...kinds.map((k, n) => a[n] === undefined ? null : CARRY[k].put(a[n]))];
    if (wait) holdOrder(order); else duel.out.push(order);
    return true;
  };
}
const chair = () => coop() ? seat : paired() ? battle.pair.chairs.findIndex(c => c && c[0] === me && c[1] === seat) : me; // which of the players this page is; `from` below is the sender's
function carryOut(order, from) { // inside the simulation; an order that no longer makes sense is dropped, on both machines alike
  if (!Array.isArray(order)) return;
  const [name, ...sent] = order;
  if (name === 'halt') { duel.halted = !!sent[0]; duel.onHalt(duel.halted, from); return; }
  taping?.sent(order, from);
  const r = relays.get(name);
  if (!r || battle.over) return;
  const args = r.kinds.map((k, n) => sent[n] === null || sent[n] === undefined ? undefined : CARRY[k].take(sent[n], from));
  if (r.kinds.some((k, n) => args[n] === undefined && !k.endsWith('?'))) return;
  const [side, place] = placeOf(from);
  try { withSeat(place, () => r.plain(...args), side); } catch (e) { console.error('order failed', name, e); }
}
relayOrder('orderMove', ['own', 'spot', 'spot', 'turn']);
relayOrder('orderAttack', ['own', 'squad']);
relayOrder('orderEnter', ['own', 'house'], (s, h) => s.state !== 'retreat' && (s.inside === h || !guestOf(h)));
relayOrder('orderSiege', ['own', 'house'], (s, h) => s.state !== 'retreat' && canSiege(s) && !wasted(h));
relayOrder('orderRetreat', ['own']);
relayOrder('orderPlace', ['own', 'turn'], () => true); // squadorder.js
relayOrder('orderGroup', ['own', 'turn'], () => true);
relayOrder('orderShell', ['own', 'post'], s => SHIPS[s.type]?.guns.length > 0);
relayOrder('orderBoard', ['own', 'own'], (s, car) => s.riding === car || canBoard(s, car));
relayOrder('orderUnload', ['own'], car => !!riderOf(car));
relayOrder('orderDig', ['own', 'word', 'spot', 'spot', 'turn', 'flag'], s => s.state !== 'retreat' && digs(s));
relayOrder('buy', ['side', 'word'], (t, type) => !whyNot(t, type));
relayOrder('callSupport', ['side', 'word', 'spot', 'spot', 'turn?'], (t, kind, x, y) => !whyNoCall(t, kind) && !whyNotHere(t, kind, x, y));
relayOrder('padOrder', ['turn', 'word', 'turn?'], (k, act) => act === 'turn' || !whyNotPad(k, act)); // the zombie defence for two: coop.js
relayOrder('postOrder', ['turn', 'word'], (k, act) => !whyNotPost(k, act)); // zombiewalls.js
relayOrder('studyOrder', ['word', 'turn'], kind => !whyNotStudy(kind)); // zombiestudy.js
relayOrder('kitOrder', ['own', 'word', 'turn'], (s, kind) => !whyNotKit(s, kind));
relayOrder('giveFunds', ['side', 'turn'], (t, sum) => stock[t].manpower >= sum);
relayOrder('giveFuel', ['side', 'turn'], (t, sum) => stock[t].fuel >= sum); // team.js
relayOrder('sendPing', ['side', 'spot', 'spot'], () => true);
relayOrder('orderGear', ['own', 'word'], (s, kind) => !whyNotGear(s, kind)); // gear.js, from step18
for (const [name, table] of [['buy', () => UNITS], ['orderDig', () => FORT], ['callSupport', () => CALLS], ['orderGear', () => GEAR.types]]) { // words from the other machine: only those the table has
  const r = relays.get(name), plain = r?.plain;
  if (!r) continue;
  r.plain = (...a) => { const row = Object.hasOwn(table(), a[1]) && table()[a[1]]; return row && typeof row === 'object' ? plain(...a) : false; };
}

/* ---------- are the two battlefields still the same? ---------- */
const sumParts = new Float64Array(1), sumWords = new Uint32Array(sumParts.buffer);
function duelSum() {
  let h = 2166136261;
  const add = v => { sumParts[0] = +v || 0; h = Math.imul(h ^ sumWords[0], 16777619); h = Math.imul(h ^ sumWords[1], 16777619); };
  add(battle.time); add(diceAt); add(squadId); add(men.length); add(things.length); add(score[0]); add(score[1]);
  for (const s of stock) { add(s.manpower); add(s.fuel); }
  for (const p of POINTS) { add(p.owner); add(p.hold); }
  for (const t of [0, 1]) for (const p of sharesOf(t)?.purses || []) { add(p.manpower); add(p.fuel); }
  if (undead()) { const m = battle.mission; add(m.gauge); add(m.kills); for (const p of m.pads) { add(p.hp); add(p.level); add(p.way || 0); add(p.yaw); add(p.shot); } for (const v of Object.values(m.study || {})) add(v); if (m.deals) { add(m.deals.n); add(m.deals.won); add(m.deals.pact?.left || 0); } for (const g of m.gates) { add(g.hp); add(g.tier || 0); } add(m.post?.level || 0); add(m.post?.fixes || 0); add(m.post?.mended || 0); for (const q of m.lobs || []) { add(q.x); add(q.y); add(q.at); } for (const w of [m.rail, m.deep, m.surge]) if (w) { add(w.at); add(w.n); add(w.left); add(w.load); } }
  for (const s of squads) { add(s.id); add(s.fear); add(s.setup); add(s.men.length); add(s.face); add(s.seenAt); }
  for (const m of men) { add(m.x); add(m.y); add(m.hp); add(m.yaw); }
  for (const t of things) if (t.hp !== undefined && t.hp !== t.full) add(t.hp);
  if (battle.sea) { const w = battle.sea; for (const m of men) if (m.ship) { add(m.sea.v); add(m.sea.load); add(m.sea.fire); m.sea.water.forEach(add); } for (const list of [w.shells, w.torpedoes, w.mines]) { add(list.length); for (const o of list) { add(o.x); add(o.y); } } for (const o of [...w.rigs, ...w.forts]) add(o.hp); }
  return h >>> 0;
}

/* ---------- turns ---------- */
// say(message) sends one plain object to all the other machines; it may get lost, come twice or late. A turn begins when it has come from everybody.
// others: the numbers of the other players, see chair(); origin: whose battlefield this one was made from, for when two have sent one at a time
function beginDuel({ say: tell, epoch, others = [1 - chair()], origin = -1, onHalt = () => {}, onSplit = () => {}, now = () => performance.now() }) { // right after newBattle() or putState(), done alike on all machines
  const self = chair();
  duel = {
    tell, epoch, origin, onHalt, onSplit, now, done: false, halted: false,
    self, chairs: [self, ...others].sort((a, b) => a - b),
    turn: 0, step: 0, owed: 0, lag: 3,
    out: [],                   // orders given since the last turn was closed
    sent: new Map(), next: 0,  // own turns by number; the next one to close
    sums: new Map(),
    waits: 0, heardAt: now(), saidAt: -1e9, ahead: 0, seenAt: now(),
    peers: new Map(others.map(c => [c, {
      got: new Map(), need: 0, // his turns; the first one still missing
      ack: 0,                  // he has all own turns before this one
      theirs: new Map(), stamp: null, trips: [], ping: 0, ahead: 0, heardAt: now(),
    }])),
  };
  if (heldOrders.n === battle.online) duel.out.push(...heldOrders);
  heldOrders.length = 0;
  closeTurns();
  return duel;
}
const ackOf = d => { let least = d.peers.size ? Infinity : d.next; for (const p of d.peers.values()) least = Math.min(least, p.ack); return least; }; // everybody has the own turns before this one
function closeTurns() { // orders given now belong to the turn `lag` ahead; every turn needs a list, if only an empty one
  const d = duel;
  while (d.next < d.turn + d.lag) { d.sent.set(d.next, d.out); d.out = []; d.next++; }
}
function sayTurns() { // everything somebody has not confirmed, so a lost message needs no asking
  const d = duel, list = [], from = ackOf(d);
  if (!d.peers.size) return;
  let size = 0;
  for (let t = from; t < d.next; t++) { const text = JSON.stringify(d.sent.get(t) || []).length; if (list.length && size + text > DUEL.keep) break; size += text; list.push(d.sent.get(t) || []); }
  const at = d.now(), last = [...d.sums].at(-1);
  d.saidAt = at;
  d.tell({ k: 'o', e: d.epoch, f: d.origin, c: d.self, t: from, l: list, n: d.turn, s: Math.round(at), h: last, p: [...d.peers].map(([c, p]) => [c, p.need, p.stamp && p.stamp[0], p.stamp && Math.round(at - p.stamp[1])]) }); // p, for each of the others: the first turn missing, and his clock with the time since then
}
function hearTurns(m) {
  const d = duel, p = d && m.e === d.epoch && m.f === d.origin && d.peers.get(m.c);
  if (!p || !Array.isArray(m.l) || !Number.isInteger(m.t)) return;
  const at = d.now(), mine = Array.isArray(m.p) && m.p.find(q => Array.isArray(q) && q[0] === d.self); d.heardAt = p.heardAt = at;
  m.l.forEach((list, k) => { const t = m.t + k; if (t >= p.need && t < d.turn + 64 && !p.got.has(t) && Array.isArray(list)) p.got.set(t, list.slice(0, 200)); });
  while (p.got.has(p.need)) p.need++;
  if (mine && mine[1] > p.ack && mine[1] <= d.next) { const was = ackOf(d); p.ack = mine[1]; for (let t = was; t < ackOf(d); t++) if (t < d.turn) d.sent.delete(t); }
  if (typeof m.s === 'number') p.stamp = [m.s, at];
  if (mine && typeof mine[2] === 'number' && typeof mine[3] === 'number') { // there and back, without the time it lay on the other side
    const trip = at - mine[2] - mine[3];
    if (trip >= 0 && trip < 1e4) { p.trips.push(trip); if (p.trips.length > 40) p.trips.shift(); p.ping = [...p.trips].sort((a, b) => a - b)[p.trips.length * .9 | 0]; d.ping = Math.max(...[...d.peers.values()].map(q => q.ping)); d.lag = clamp(Math.ceil(d.ping / 2 / (DUEL.tick * DUEL.turn * 1000) + .7) + 1, ...DUEL.lag); }
  }
  if (Number.isInteger(m.n)) { p.ahead = m.n + p.ping / 2 / (DUEL.tick * DUEL.turn * 1000) - d.turn; let sum = 0; for (const q of d.peers.values()) sum += q.ahead; d.ahead = sum / d.peers.size; }
  if (Array.isArray(m.h)) { p.theirs.set(m.h[0], m.h[1]); compare(m.h[0]); }
}
function compare(t) {
  const d = duel;
  if (d.done || !d.sums.has(t)) return;
  let all = true;
  for (const p of d.peers.values()) {
    if (!p.theirs.has(t)) { all = false; continue; }
    if (d.sums.get(t) !== p.theirs.get(t)) { console.warn('the two battlefields differ at turn', t); d.done = true; d.onSplit(t); return; }
  }
  if (all) for (const map of [d.sums, ...[...d.peers.values()].map(p => p.theirs)]) for (const k of map.keys()) if (k < t) map.delete(k);
}
const lateOnes = () => [...duel.peers].filter(([, p]) => !p.got.has(duel.turn)).map(([c]) => c); // whose orders for this turn are still missing
function stepTurn() { // one step of the battle, when its turn has arrived from everybody
  const d = duel;
  if (d.step === 0) {
    if (lateOnes().length) return false;
    if (d.turn % DUEL.check === 0) { d.sums.set(d.turn, atRest(duelSum)); if (d.sums.size > 12) d.sums.delete(d.sums.keys().next().value); for (const p of d.peers.values()) if (p.theirs.size > 12) p.theirs.delete(p.theirs.keys().next().value); compare(d.turn); if (d.done) return false; }
    const all = d.chairs.length;
    withDice(true, () => { for (let k = 0; k < all; k++) { const c = d.chairs[(d.turn + k) % all]; for (const order of (c === d.self ? d.sent.get(d.turn) : d.peers.get(c).got.get(d.turn)) || []) carryOut(order, c); } }); // nobody always goes first
    for (const p of d.peers.values()) p.got.delete(d.turn);
  }
  if (!d.halted) withDice(true, () => step(DUEL.tick));
  if (++d.step === DUEL.turn) { d.step = 0; if (d.turn < ackOf(d) || !d.peers.size) d.sent.delete(d.turn); d.turn++; closeTurns(); sayTurns(); }
  if (battle.over) d.done = true;
  return true;
}
function stepDuel() { // every frame, and by a timer while the page is hidden
  const d = duel, at = d.now(), dt = Math.min(document.hidden ? 1.6 : .25, (at - d.seenAt) / 1000); d.seenAt = at;
  if (d.done) { if (battle.over) withDice(true, () => step(Math.min(.05, dt))); return; } // the smoke clears behind the result
  if (at - d.saidAt > (ackOf(d) < d.next ? DUEL.again : DUEL.idle)) sayTurns();
  d.owed = Math.min(d.owed + dt * (d.ahead > 1 ? 1.2 : d.ahead < -1 ? .93 : 1), document.hidden ? 1.6 : .4); // whoever is behind hurries a little, whoever is ahead lingers
  const from = performance.now();
  while (d.owed >= DUEL.tick) {
    if (!stepTurn()) { d.waits += dt; d.owed = Math.min(d.owed, DUEL.tick); return; }
    d.waits = 0; d.owed -= DUEL.tick;
    if (d.done || (!document.hidden && performance.now() - from > 28)) return;
  }
}
const duelOrder = (...order) => { if (duel && !duel.done) duel.out.push(order); };

/* ---------- a whole battlefield in pieces, for whoever came back or has drifted off ---------- */
async function packText(text) { // to letters that may travel in a message
  let bytes = new TextEncoder().encode(text), kind = 'r';
  if (typeof CompressionStream === 'function') { bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); kind = 'z'; }
  let out = ''; for (let k = 0; k < bytes.length; k += 8190) out += String.fromCharCode(...bytes.subarray(k, k + 8190));
  return kind + btoa(out);
}
async function unpackText(text) {
  const bytes = Uint8Array.from(atob(text.slice(1)), c => c.charCodeAt(0));
  if (text[0] === 'r') return new TextDecoder().decode(bytes);
  const from = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), parts = [];
  for (let size = 0; ;) { const { done, value } = await from.read(); if (done) break; if ((size += value.length) > 2e7) { from.cancel(); throw Error('too much'); } parts.push(value); }
  return new Blob(parts).text();
}
