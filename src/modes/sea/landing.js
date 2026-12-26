// The landing: what is special where sea and land meet (chart.beach, the map is in beachmap.js). Side 0 comes with ships and landing craft, side 1 holds the land with the squads of every other battle.
//   landing craft   whatever side 0 raises for the fight ashore arrives at the anchorage on board a craft (s.cargo says what). Sent to a spot on land, it runs up on the nearest shore, the squad gets out and walks on.
//                   Machine guns, tanks and guns can sink it before that, and then the squad is lost with it
//   ships and land  shells and planes also reach squads ashore; anti-tank guns, tanks and the batteries on the rocks also hit ships. A ship cannot take a flag on land
//   falling back    a landed squad runs to the nearest landing place, where its losses are replaced as at a headquarters while no enemy is near
//   winning         the score, as everywhere. Side 0 can also take the headquarters; its own fleet cannot be taken
// The other sea battles have no beach and know nothing of this file.
'use strict';
const LANDING = {
  reach: 3, back: 6.5, calm: 11,   // how near the shore the ramp goes down; how near a landing place losses are replaced, and how far the enemy has to be for it
  convoy: [1.2, 1.2],               // manpower a second beside what the points give: over the sea for one side, by road for the other
  road: 2.1,                       // the same for the defenders between two friends
  shell: [{ blast: 1.5, soft: 34, pierce: 60, wreck: 32, fear: 16, size: .5 }, { blast: 2.1, soft: 60, pierce: 110, wreck: 70, fear: 26, size: .85 }, { blast: 3, soft: 100, pierce: 210, wreck: 170, fear: 48, size: 1.5 }], // a light, a medium and a heavy shell on land
  plate: .42,                      // share of a shell's armour damage that a ship feels
  bite: { lander: .11, boat: .1 }, // share of a bullet's damage that gets through; the other ships do not notice bullets
  wait: 26, most: 3,               // the computer's boats: seconds one waits for others, and how many go in together
};
LANDING.shell.forEach((w, k) => { WEAPONS['ship' + k] = w; });
SHIPS.lander = { hp: 230, speed: 2.9, turn: 1.1, gain: 1.4, long: 3.6, wide: 1.4, hard: [.8, .8, .7], deep: false, keep: .7, guns: [], tubes: 0 };
UNITS.lander = { name: '상륙정', size: 1, room: 5, manpower: 60, fuel: 0, refill: 0, time: 8 };
WEAPONS.lander = { kind: 'lander', range: 6, every: [9, 9], damage: 1, fear: 0 };
SIGHT.lander = 15;
LINES.lander = '상륙 해안에서 부대를 실어 나릅니다. 땅을 누르면 가까운 해변에 내려 줍니다. 총알에도 약합니다';
for (const side in FACTIONS) FACTIONS[side].units.lander = { line: LINES.lander };

const onBeach = () => !!chart.beach;
const seamen = () => atSea() && (!chart.beach || !me && chosen().every(isShip)); // is it ships that the words and marks on this screen are about?
const wetAt = (x, y) => chart.wet(x, y);
const landPoint = p => !chart.beach || !chart.wet(p.x, p.y);     // can squads on foot get there?
const afloat = s => isShip(s);
function layCoast() { // from prepareNav() in sea.js: what stops a ship, where `nav` is the way for men
  for (let c = 0; c < NAV * NAV; c++) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; coast[c] = edgeOf(x, y) > .95 || chart.dry(x, y) || chart.rigs.some(r => Math.abs(r.x - x) < 2.1 && Math.abs(r.y - y) < 2.1) ? 1 : 0; }
}
function restOf(s) { // where a squad falls back to and is made up to strength: its headquarters, or on the beach the nearest landing place
  if (!chart.beach || s.team || isShip(s)) return BASES[s.team];
  let best = null, top = 1e9;
  for (const p of chart.sites) { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < top) { top = d; best = p; } }
  return best;
}
const pressed = s => chart.beach && !s.team && !isShip(s) && squads.some(o => o.team !== s.team && o.men.length && o.state !== 'retreat' && Math.hypot(o.x - s.x, o.y - s.y) < LANDING.calm && spotted(o, s.team)); // under fire nobody comes ashore to fill the gaps
function shipDent(o, w, fx, fy, by) { // from dent() in combat.js: a gun ashore, a rocket or a grenade hits a ship
  const h = SHIPS[o.squad.type], a = Math.atan2(fy - o.y, fx - o.x), k = (Math.random() - .5) * h.long * .7;
  hear('clang', o.x, o.y);
  rip(o, o.x + Math.cos(o.yaw) * k + Math.cos(a) * h.wide * .3, o.y + Math.sin(o.yaw) * k + Math.sin(a) * h.wide * .3, w.pierce * LANDING.plate, 0, by);
}
const bulletproof = o => o.ship === true && !(o.squad.type in LANDING.bite); // nobody wastes bullets on it

/* ---------- boats ---------- */
function boardBoat(s, cargo) { s.cargo = cargo; s.men[0].sea.side = 1; }
const boatName = (team, cargo) => `${UNITS.lander.name}(${nameOf(team, cargo)})`;
function shoreFor(x, y) { // the water nearest to a spot on land
  let best = [x, y], top = 1e9;
  for (let c = 0; c < NAV * NAV; c++) if (!smallSea[c]) { const a = NAV0 + (c % NAV + .5) * CELL, b = NAV0 + ((c / NAV | 0) + .5) * CELL, d = (a - x) * (a - x) + (b - y) * (b - y); if (d < top) { top = d; best = [a, b]; } }
  return best;
}
function rampSpot(m) { // dry ground a squad can step out on, or null
  for (let r = 1; r < LANDING.reach + 1.5; r += .5) for (let a = 0; a < 6.28; a += .4) { const x = m.x + Math.cos(m.yaw + a) * r, y = m.y + Math.sin(m.yaw + a) * r; if (!navAt(x, y) && !wetAt(x, y)) return [x, y]; }
  return null;
}
let landedShip = (boat, squad) => {};                          // the screen moves its choice from the boat to the squad, see beachlook.js
function goAshore(s, x, y) { // the ramp is down
  const m = s.men[0], [gx, gy] = s.ashore, face = Math.atan2(gy - y, gx - x), type = s.cargo, key = s.team + type, n = battle.names[key] = (battle.names[key] || 0) + 1;
  const made = addSquad(s.team, type, `${nameOf(s.team, type)} ${n}`, x, y, face);
  for (const o of made.men) { o.hp = o.max * (.5 + .5 * Math.min(1, m.hp / m.max * 1.4)); if (!made.men[0].vehicle) { o.x = x + (o.x - x) * .4; o.y = y + (o.y - y) * .4; if (navAt(o.x, o.y)) { o.x = x; o.y = y; } } }
  made.slot = s.slot; made.seenAt = s.seenAt; if (s.seat !== undefined) made.seat = s.seat; if (s.group) made.group = s.group;
  (sea().empties ||= []).push({ x: m.x, y: m.y, yaw: m.yaw, at: battle.time, team: s.team });
  s.men.length = 0; men.splice(men.indexOf(m), 1); s.state = 'gone';
  landedShip(s, made);
  hear('splash', m.x, m.y, { loud: .5 }); hear('ready', x, y); if (s.team === me) tell(`${made.name}: 상륙했습니다`);
  orderMove(made, gx, gy, face);
}
{
  const raised = raise, send = sendTo, squad = stepSquad, look = knownFoes, base = stepBase, plan = think, match = stepMatch, fell = resetBases, reach = canReach, step = stepSea, calls = callStrike;
  raise = (team, type, off = 0, guest) => {
    if (!chart.beach || type in SHIPS) return raised(team, type, off, guest);
    if (team) { if (!battle.time && off > 0) { onLand(() => raised(team, 'at', 0, guest)); type = 'mg'; } return onLand(() => raised(team, type, off, guest)); }
    if (!battle.time && off < 0) return raised(team, 'destroyer', off, guest);
    if (!battle.time && off > 0) for (const [k, cargo] of ['rifle', 'mg'].entries()) { const s = raised(team, 'lander', off + 1.8 + k * 1.8, guest); boardBoat(s, cargo); s.name = boatName(team, cargo); } // the first wave
    const s = raised(team, 'lander', off, guest); boardBoat(s, type); s.name = boatName(team, type);
    return s;
  };
  sendTo = (s, x, y, ...a) => { // a boat sent to land goes to the shore below it
    if (s.type !== 'lander' || !chart.beach) return send(s, x, y, ...a);
    s.ashore = null;
    if (!wetAt(x, y)) { s.ashore = freeNear(x, y); s.tries = 0; [x, y] = shoreFor(...s.ashore); }
    send(s, x, y, ...a);
  };
  stepSquad = (s, dt) => {
    squad(s, dt);
    if (s.type !== 'lander' || !s.ashore || !s.men.length) return;
    const m = s.men[0];
    if (m.moving && !(Math.hypot(m.goal[0] - m.x, m.goal[1] - m.y) < 2.2)) return;
    const spot = rampSpot(m);
    if (spot) goAshore(s, ...spot); else if (!m.moving) { if (++s.tries > 4) s.ashore = null; else { const [x, y] = shoreFor(m.x, m.y); const to = s.ashore, n = s.tries; send(s, x, y, s.face, false); s.ashore = to; s.tries = n; if (!m.moving) s.ashore = null; } }
  };
  canReach = (m, x, y) => chart.beach ? wetAt(x, y) : reach(m, x, y);
  resetBases = () => { fell(); if (chart.held) for (const k of chart.held) { POINTS[k].owner = 1; POINTS[k].hold = 1; } }; // the shore is held when the battle begins
  stepBase = (p, dt) => { if (chart.beach && p === homeOf(1)) onLand(() => base(p, dt)); else base(p, dt); };
  stepMatch = dt => { match(dt); if (chart.beach && !battle.over) { for (const t of [0, 1]) { const more = (t && battle.online ? LANDING.road : LANDING.convoy[t]) * battle.pay[t]; stock[t].manpower += more * dt; stock[t].gain[0] += more; } } };
  stepSea = dt => { step(dt); const w = sea(); if (w.empties) { for (const e of w.empties) { const age = battle.time - e.at; if (age > 1) { const v = Math.min(1.6, (age - 1) * .8) * dt; const x = e.x - Math.cos(e.yaw) * v, y = e.y - Math.sin(e.yaw) * v; if (!solid(x, y)) { e.x = x; e.y = y; } } } w.empties = w.empties.filter(e => battle.time - e.at < 12); } };
  think = (t, dt) => !chart.beach ? plan(t, dt) : t ? thinkShore(plan, dt) : thinkLanding(plan, dt);
  knownFoes = t => { const list = look(t); return ashoreOnly ? list.filter(o => !isShip(o)) : list; };
}
let ashoreOnly = false;                                          // while the computer thinks about its squads on land, ships are none of their business
let plainLand = false;                                           // while true, atSea() says no: for the parts of the game that do something else at sea
function onLand(f) { const was = plainLand; plainLand = true; try { return f(); } finally { plainLand = was; } }

/* ---------- the computer that holds the shore ---------- */
function thinkShore(plan, dt) {
  const ship = knownFoes(1).filter(o => isShip(o) && o.type !== 'lander');
  if (ship.length && !battle.lesson) robotStrike(1, squads.filter(s => s.team === 1 && s.men.length), ship, dt * .5); // bombs for a ship that lies still
  ashoreOnly = true;
  try { onLand(() => plan(1, dt)); } finally { ashoreOnly = false; }
}

/* ---------- the computer that lands ---------- */
const LANDING_FORCE = ['rifle', 'rifle', 'destroyer', 'mg', 'rifle', 'cruiser', 'assault', 'rifle', 'rocket', 'mg', 'tank', 'flattop', 'rifle', 'cruiser', 'assault', 'tank', 'medic', 'rifle'];
function siteWorth(k, foes) { // which of the landing places: the one with the least in front of it, near what is still to be taken
  const [x, y] = chart.sites[k];
  return foes.filter(o => !isShip(o) && Math.hypot(o.x - x, o.y - y) < 13).reduce((a, o) => a + strength(o), 0) - POINTS.filter(p => p.kind === 'victory' && p.owner !== 0 && Math.hypot(p.x - x, p.y - y) < 14).length * 1.2 + (k === 1 ? .8 : 0);
}
function thinkLanding(plan, dt) {
  const own = squads.filter(s => s.team === 0 && s.men.length), foes = knownFoes(0), w = sea(), boats = own.filter(s => s.type === 'lander'), troops = own.filter(s => !isShip(s));
  w.site ??= Math.random() < .5 ? 0 : 2;
  if ((w.siteAt = (w.siteAt ?? 50) - dt) < 0) { w.siteAt = 35; w.site = [0, 1, 2].map(k => [k, siteWorth(k, foes) + Math.random() + (k === w.site ? -.7 : 0)]).sort((a, b) => a[1] - b[1])[0][0]; }
  plan(0, dt); // the ships, see thinkSea()
  if (!queues[0].length && (tick[0] += dt) > .7) {
    tick[0] = 0;
    const have = {}; for (const s of own) { const k = s.cargo && isShip(s) ? s.cargo : s.type; have[k] = (have[k] || 0) + 1; }
    let want = LANDING_FORCE.find(b => (have[b] = (have[b] || 0) - 1) < 0 && !(b in SHIPS && whyNoShip(0, b)));
    const deck = ['cruiser', 'flattop', 'battleship', 'cruiser'].find(b => (have['+' + b] = (have['+' + b] ?? own.filter(s => s.type === b).length) - 1) < 0 && !whyNoShip(0, b) && room(b, 0) + headcount(0) < MATCH.cap - 6); // the oil goes into big ships once enough men are ashore
    if (deck && troops.length + boats.length > 3 && stock[0].fuel >= termsOf(0, deck).fuel) want = deck;
    if (foes.some(isTank) && !own.some(s => (s.cargo || s.type) === 'rocket')) want = 'rocket';
    if (want && stock[0].fuel < termsOf(0, want).fuel - 12) want = troops.length + boats.length < 6 ? 'rifle' : stock[0].manpower > 460 ? 'mg' : null;
    const space = MATCH.cap - headcount(0) - missing(0);
    if (want && room(want, 0) > space) want = space >= 5 ? 'rifle' : null;
    if (want) buy(0, want);
  }
  for (const s of boats) {
    if ((s.think -= dt) > 0) continue;
    s.think = 1;
    if (s.ashore || s.state === 'move') continue;
    const here = boats.filter(o => !o.ashore && o.state === 'hold');
    if (atBase(s) && here.length < LANDING.most && (s.waited = (s.waited || 0) + 1) < LANDING.wait && troops.length < 5) continue;
    const [x, y] = chart.sites[w.site], a = Math.random() * 6.283, r = 2 + Math.random() * 3.5;
    for (const [k, o] of here.entries()) { const [bx, by] = freeNear(clamp(x + Math.cos(a + k * 2.1) * r, -32, 32), clamp(y + Math.sin(a + k * 2.1) * r, -32, 32)); o.waited = 0; orderMove(o, bx, by, chart.front[0]); }
  }
  if (troops.length) { ashoreOnly = true; try { onLand(() => { robotSupport(0, troops, knownFoes(0), dt); units(0, troops, knownFoes(0), dt); }); } finally { ashoreOnly = false; } }
}
function robotEscort(s, foes) { // a warship off the beach: silence the batteries, then lie where her guns reach the fight. Guns fire by themselves
  const m = s.men[0], w = sea(), reach = armsOf(s).range;
  if (s.type === 'sub' || s.type === 'boat' || s.type === 'lander') return false;
  const fort = w.forts.filter(f => f.hp > 0 && POINTS[f.point].owner === 1 && Math.hypot(f.x - s.x, f.y - s.y) < reach + 6).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (fort && reach > 20) { if (s.siege !== fort) { s.siege = fort; s.target = null; s.state = 'hold'; m.moving = false; m.field = null; } return true; }
  if (s.siege) return true;
  if (s.state === 'move' && Math.random() < .85) return true;
  if (battle.time < 60 && s.type === 'destroyer') return false; // the points at sea first
  const near = squads.filter(o => o.team === 0 && o.men.length && !isShip(o) && o.hitAgo < 6)[0], [x, y] = near ? [near.x, near.y] : chart.sites[w.site ?? 0], to = shoreFor(x, y), back = s.type === 'destroyer' ? 3 : reach * .3, k = (s.id % 3 - 1) * 5;
  const gx = clamp(to[0] - back / R2 + k / R2, -31, 31), gy = clamp(to[1] + back / R2 + k / R2, -31, 31);
  if (Math.hypot(gx - s.x, gy - s.y) > 6) sendTo(s, gx, gy, chart.front[0], false);
  return true;
}
saveKnown('LANDING.shell', () => LANDING.shell);
function shellAshore(b) { // from shellFalls() in sea.js: a ship's shell on land
  burst({ x: b.x, y: b.y, team: b.team, w: LANDING.shell[b.size], by: b.by });
  if (b.size) shakeFrom(b.x, b.y, .2 * b.size);
}
