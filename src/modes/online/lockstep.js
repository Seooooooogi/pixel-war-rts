// Two copies of one match kept in step. Only orders travel: both machines work out the same battle from the same start, the same dice and the same orders.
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
const onMap = v => typeof v === 'number' && Number.isFinite(v) ? clamp(v, -34, 34) : undefined;
const CARRY = {
  own: { put: s => s.id, take: (v, t) => squads.find(s => s.id === v && (coop() ? s.seat : s.team) === t && s.men.length) },
  squad: { put: s => s.id, take: v => squads.find(s => s.id === v && s.men.length) },
  house: { put: h => h.rect.slice(0, 2), take: v => Array.isArray(v) ? things.find(h => (h.hp > 0 || h.oil && !h.stage) && h.rect[0] === v[0] && h.rect[1] === v[1]) : undefined }, // not by number: things come and go while the order is on its way
  post: { put: o => [o.rig ? 'rigs' : 'forts', o.point], take: v => Array.isArray(v) && atSea() && (v[0] === 'rigs' || v[0] === 'forts') ? sea()[v[0]].find(o => o.hp > 0 && o.point === v[1]) : undefined }, // an oil rig or a coastal gun
  spot: { put: v => v, take: onMap },
  turn: { put: v => v, take: v => typeof v === 'number' && Number.isFinite(v) ? v : undefined },
  'turn?': { put: v => v, take: v => CARRY.turn.take(v) }, // may be left out
  word: { put: v => v, take: v => typeof v === 'string' && v.length < 24 ? v : undefined },
  flag: { put: v => v ? 1 : 0, take: v => !!v },
  side: { put: () => 0, take: (v, t) => coop() ? 0 : t }, // two friends are on one side
};
// relayOrder(name, how each argument travels, does it look possible right now?): the function keeps its name and its use; in an online match
// it is sent, and carried out on both machines a moment later. The answer the caller gets is only a guess from what is on the screen
function relayOrder(name, kinds, likely = s => s.state !== 'retreat') {
  const plain = globalThis[name];
  if (typeof plain !== 'function') return; // the balance tool runs the rules without the screen
  relays.set(name, { kinds, plain });
  globalThis[name] = (...a) => {
    if (!duel || inSim || duel.done) return plain(...a);
    if (!likely(...a)) return false;
    duel.out.push([name, ...kinds.map((k, n) => a[n] === undefined ? null : CARRY[k].put(a[n]))]);
    return true;
  };
}
const chair = () => coop() ? seat : me; // which of the two this page is; `team` below is the sender's
function carryOut(order, team) { // inside the simulation; an order that no longer makes sense is dropped, on both machines alike
  if (!Array.isArray(order)) return;
  const [name, ...sent] = order;
  if (name === 'halt') { duel.halted = !!sent[0]; duel.onHalt(duel.halted, team); return; }
  const r = relays.get(name);
  if (!r || battle.over) return;
  const args = r.kinds.map((k, n) => sent[n] === null || sent[n] === undefined ? undefined : CARRY[k].take(sent[n], team));
  if (r.kinds.some((k, n) => args[n] === undefined && !k.endsWith('?'))) return;
  try { withSeat(team, () => r.plain(...args)); } catch (e) { console.error('order failed', name, e); }
}
relayOrder('orderMove', ['own', 'spot', 'spot', 'turn']);
relayOrder('orderAttack', ['own', 'squad']);
relayOrder('orderEnter', ['own', 'house'], (s, h) => s.state !== 'retreat' && (s.inside === h || !guestOf(h)));
relayOrder('orderSiege', ['own', 'house'], (s, h) => s.state !== 'retreat' && canSiege(s) && !wasted(h));
relayOrder('orderRetreat', ['own']);
relayOrder('orderShell', ['own', 'post'], s => SHIPS[s.type]?.guns.length > 0);
relayOrder('orderBoard', ['own', 'own'], (s, car) => s.riding === car || canBoard(s, car));
relayOrder('orderUnload', ['own'], car => !!riderOf(car));
relayOrder('orderDig', ['own', 'word', 'spot', 'spot', 'turn', 'flag'], s => s.state !== 'retreat' && digs(s));
relayOrder('buy', ['side', 'word'], (t, type) => !whyNot(t, type));
relayOrder('callSupport', ['side', 'word', 'spot', 'spot', 'turn?'], (t, kind, x, y) => !whyNoCall(t, kind) && !whyNotHere(t, kind, x, y));
relayOrder('padOrder', ['turn', 'word', 'turn?'], (k, act) => act === 'turn' || !whyNotPad(k, act)); // the zombie defence for two: coop.js
relayOrder('giveFunds', ['turn'], sum => coop() && funds() >= sum);
relayOrder('sendPing', ['spot', 'spot'], coop);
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
  if (coop()) for (const p of battle.mission.purses) add(p.manpower);
  if (undead()) { const m = battle.mission; add(m.gauge); add(m.kills); for (const p of m.pads) { add(p.hp); add(p.level); add(p.yaw); add(p.shot); } for (const g of m.gates) add(g.hp); for (const q of m.lobs || []) { add(q.x); add(q.y); add(q.at); } for (const w of [m.rail, m.deep]) if (w) { add(w.at); add(w.n); add(w.left); add(w.load); } }
  for (const s of squads) { add(s.id); add(s.fear); add(s.setup); add(s.men.length); add(s.face); add(s.seenAt); }
  for (const m of men) { add(m.x); add(m.y); add(m.hp); add(m.yaw); }
  for (const t of things) if (t.hp !== undefined && t.hp !== t.full) add(t.hp);
  if (battle.sea) { const w = battle.sea; for (const m of men) if (m.ship) { add(m.sea.v); add(m.sea.load); add(m.sea.fire); m.sea.water.forEach(add); } for (const list of [w.shells, w.torpedoes, w.mines]) { add(list.length); for (const o of list) { add(o.x); add(o.y); } } for (const o of [...w.rigs, ...w.forts]) add(o.hp); }
  return h >>> 0;
}

/* ---------- turns ---------- */
// say(message) sends one plain object to the other machine; it may get lost, come twice or late
function beginDuel({ say: tell, epoch, onHalt = () => {}, onSplit = () => {}, now = () => performance.now() }) { // right after newBattle() or putState(), done alike on both machines
  duel = {
    tell, epoch, onHalt, onSplit, now, done: false, halted: false,
    turn: 0, step: 0, owed: 0, lag: 3,
    out: [],                   // orders given since the last turn was closed
    sent: new Map(), next: 0,  // own turns by number; the next one to close
    got: new Map(), need: 0,   // the other side's turns; the first one still missing
    ack: 0,                    // the other side has all own turns before this one
    sums: new Map(), theirs: new Map(),
    waits: 0, heardAt: now(), saidAt: -1e9, stamp: null, trips: [], ahead: 0, seenAt: now(),
  };
  closeTurns();
  return duel;
}
function closeTurns() { // orders given now belong to the turn `lag` ahead; every turn needs a list, if only an empty one
  const d = duel;
  while (d.next < d.turn + d.lag) { d.sent.set(d.next, d.out); d.out = []; d.next++; }
}
function sayTurns() { // everything the other side has not confirmed, so a lost message needs no asking
  const d = duel, list = [];
  let size = 0;
  for (let t = d.ack; t < d.next; t++) { const text = JSON.stringify(d.sent.get(t) || []).length; if (list.length && size + text > DUEL.keep) break; size += text; list.push(d.sent.get(t) || []); }
  const at = d.now(), last = [...d.sums].at(-1);
  d.saidAt = at;
  d.tell({ k: 'o', e: d.epoch, t: d.ack, l: list, a: d.need, n: d.turn, s: Math.round(at), r: d.stamp && [d.stamp[0], Math.round(at - d.stamp[1])], h: last });
}
function hearTurns(m) {
  const d = duel;
  if (!d || m.e !== d.epoch || !Array.isArray(m.l) || !Number.isInteger(m.t)) return;
  const at = d.now(); d.heardAt = at;
  m.l.forEach((list, k) => { const t = m.t + k; if (t >= d.need && t < d.turn + 64 && !d.got.has(t) && Array.isArray(list)) d.got.set(t, list.slice(0, 200)); });
  while (d.got.has(d.need)) d.need++;
  if (m.a > d.ack && m.a <= d.next) { for (let t = d.ack; t < m.a; t++) if (t < d.turn) d.sent.delete(t); d.ack = m.a; }
  if (typeof m.s === 'number') d.stamp = [m.s, at];
  if (Array.isArray(m.r)) { // there and back, without the time it lay on the other side
    const trip = at - m.r[0] - m.r[1];
    if (trip >= 0 && trip < 1e4) { d.trips.push(trip); if (d.trips.length > 40) d.trips.shift(); const slow = [...d.trips].sort((a, b) => a - b)[d.trips.length * .9 | 0]; d.ping = slow; d.lag = clamp(Math.ceil(slow / 2 / (DUEL.tick * DUEL.turn * 1000) + .7) + 1, ...DUEL.lag); }
  }
  if (Number.isInteger(m.n)) d.ahead = m.n + (d.ping || 0) / 2 / (DUEL.tick * DUEL.turn * 1000) - d.turn;
  if (Array.isArray(m.h)) { d.theirs.set(m.h[0], m.h[1]); compare(m.h[0]); }
}
function compare(t) {
  const d = duel;
  if (d.done || !d.sums.has(t) || !d.theirs.has(t)) return;
  if (d.sums.get(t) !== d.theirs.get(t)) { console.warn('the two battlefields differ at turn', t); d.done = true; d.onSplit(t); }
  for (const map of [d.sums, d.theirs]) for (const k of map.keys()) if (k < t) map.delete(k);
}
function stepTurn() { // one step of the battle, when its turn has arrived from both sides
  const d = duel;
  if (d.step === 0) {
    if (!d.got.has(d.turn)) return false;
    if (d.turn % DUEL.check === 0) { d.sums.set(d.turn, withPurse(0, duelSum)); if (d.sums.size > 12) d.sums.delete(d.sums.keys().next().value); compare(d.turn); if (d.done) return false; }
    const lists = [d.sent.get(d.turn) || [], d.got.get(d.turn)], first = d.turn % 2; // neither side always goes first
    withDice(true, () => { for (const t of [first, 1 - first]) for (const order of lists[t === chair() ? 0 : 1]) carryOut(order, t); });
    d.got.delete(d.turn);
  }
  if (!d.halted) withDice(true, () => step(DUEL.tick));
  if (++d.step === DUEL.turn) { d.step = 0; if (d.turn < d.ack) d.sent.delete(d.turn); d.turn++; closeTurns(); sayTurns(); }
  if (battle.over) d.done = true;
  return true;
}
function stepDuel() { // every frame, and by a timer while the page is hidden
  const d = duel, at = d.now(), dt = Math.min(document.hidden ? 1.6 : .25, (at - d.seenAt) / 1000); d.seenAt = at;
  if (d.done) { if (battle.over) withDice(true, () => step(Math.min(.05, dt))); return; } // the smoke clears behind the result
  if (at - d.saidAt > (d.ack < d.next ? DUEL.again : DUEL.idle)) sayTurns();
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
