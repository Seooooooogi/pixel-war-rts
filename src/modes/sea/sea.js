// The sea battle: ships in place of squads. A ship is a squad of one "man" of the usual kind, so choosing, sending, fog, supply, buying, score and saving are
// the ones of every match; how she sails, shoots, breaks and sinks is here. What only the ship knows is in m.sea, what belongs to the sea is in battle.sea.
//   sailing    she has way on, turns in a curve and stops slowly
//   guns       every turret has its own arc: side-on all of them bear, head-on a few. Shells take their time and are aimed at where the target will be
//   torpedoes  slow and seen by their wake, so they can be dodged, but a hit below the water tears the hull open
//   damage     where a shell lands decides what breaks: turrets, engine, rudder. Fire eats the hull, water makes her heavy, slow and lopsided
//   sinking    she breaks in two, rolls over, goes down by the bow or the stern, settles or blows up: whatever the damage was
//   the sea    mines, oil rigs that burn, coastal guns, lighthouses, banks of fog, burning oil, boats with survivors
// The map is in seamap.js, the pictures in sealook.js, the buttons and words in seascreen.js.
'use strict';
const NAVY = {
  score: { boat: 3, sub: 6, destroyer: 7, cruiser: 15, battleship: 32, flattop: 26, lander: 2 }, // points the side loses with the ship
  late: 210, again: 150,           // seconds before the first battleship, and after one was lost
  decks: 150,                      // the same for the first carrier
  drown: .6, roll: .55,            // sinks with this share of water in her, or this far over (radians)
  pump: .0065, patch: .016,        // water pumped out a second, and how fast a leak is closed
  mend: .032,                      // share of the hull repaired a second in the harbour
  torpedo: { speed: 5.4, range: 17, damage: 260, leak: .62, spread: .085 },
  mine: { damage: 210, leak: .5, sweep: 6.5, every: 1.3 },
  charge: { reach: 3.4, damage: 95, every: 3.2 },
  sonar: { boat: 6, destroyer: 8.5, cruiser: 4, battleship: 4, flattop: 4, lander: 3, sub: 5 }, // how close a ship finds a submarine under water
  rig: { hp: 420, blast: 6.5, damage: 260, back: 100, burn: 42 },      // back: seconds until the owner of the point has built it up again
  fort: { hp: 460, range: 17, every: [4.2, 5.4], down: 50 },           // down: seconds a silenced gun is out of action
  tanker: .2,                      // fuel a second without any rig
  lamp: 19,                        // how far a lighthouse shows the sea to its owner
  boats: { reach: 2.7, lasts: 55, own: 34, foe: 22 },                  // manpower for a boat of survivors, the own and the enemy's
  fogbank: { radius: 5.2, pace: .32 },
};
// long, wide: the hull. hard: share of the damage of a light, a medium and a heavy shell that goes through. draft: goes over shoals or not. keep: the distance she likes to fight at, as a share of her range
// guns: [place along the hull, the way they look (0 ahead, 1 astern), half their arc, kind]. tubes: torpedoes at a time. beam: they go out sideways
const SHIPS = {
  boat: { hp: 170, speed: 4.5, turn: 1.25, gain: 2, long: 3.7, wide: 1, hard: [1, .9, .8], deep: false, keep: .7, guns: [[1.05, 0, 2.5, 'light']], tubes: 2, reload: 22 },
  sub: { hp: 190, speed: 2.4, turn: .75, gain: .9, long: 5.2, wide: .9, hard: [1, 1, 1], deep: false, keep: .75, guns: [], tubes: 2, reload: 24 },
  destroyer: { hp: 580, speed: 3.3, turn: .8, gain: 1.1, long: 6.8, wide: 1.2, hard: [1, 1, .95], deep: false, keep: .72, guns: [[1.75, 0, 2.35, 'light'], [-1.1, 1, 2.3, 'light'], [-2.2, 1, 2.35, 'light']], tubes: 3, beam: true, reload: 38 },
  cruiser: { hp: 1150, speed: 2.45, turn: .5, gain: .7, long: 9.4, wide: 1.6, hard: [.5, 1, 1], deep: true, keep: .75, guns: [[2.75, 0, 2.3, 'medium'], [1.85, 0, 2.2, 'medium'], [-2.7, 1, 2.35, 'medium'], [-1.65, 1, 3.2, 'light']], tubes: 0 },
  battleship: { hp: 2600, speed: 1.75, turn: .33, gain: .42, long: 13, wide: 2.3, hard: [.2, .6, 1], deep: true, keep: .8, guns: [[3.9, 0, 2.25, 'heavy'], [2.75, 0, 2.2, 'heavy'], [-3.8, 1, 2.3, 'heavy'], [.45, 0, 3.2, 'light'], [-1.9, 1, 3.2, 'light']], tubes: 0 },
  flattop: { hp: 1650, speed: 2, turn: .36, gain: .45, long: 12.4, wide: 2.2, hard: [.5, 1, 1.1], deep: true, keep: .7, guns: [[2.2, 0, 2.4, 'light', .95], [-1.6, 1, 2.4, 'light', .95]], tubes: 0 }, // the last number: how far to starboard the turret stands
};
// size: 0 light, 1 medium, 2 heavy. barrels fire together. loose: how far the shells scatter at full range
const DECK_GUNS = {
  light: { size: 0, range: 14.5, every: [2.8, 3.6], barrels: 1, damage: 15, speed: 22, turn: 1.6, loose: 1.5 },
  medium: { size: 1, range: 21, every: [4.8, 5.8], barrels: 2, damage: 34, speed: 20, turn: .9, loose: 1.8 },
  heavy: { size: 2, range: 28, every: [9, 10.5], barrels: 3, damage: 82, speed: 19, turn: .5, loose: 2.1 },
  shore: { size: 1, range: NAVY.fort.range, every: NAVY.fort.every, barrels: 1, damage: 52, speed: 21, turn: .8, loose: 1.5 },
};
UNITS.boat = { name: '어뢰정', size: 1, room: 3, manpower: 140, fuel: 0, refill: 0, time: 11 };
UNITS.sub = { name: '잠수함', size: 1, room: 5, manpower: 210, fuel: 30, refill: 0, time: 20 };
UNITS.destroyer = { name: '구축함', size: 1, room: 6, manpower: 230, fuel: 15, refill: 0, time: 17 };
UNITS.cruiser = { name: '순양함', size: 1, room: 10, manpower: 340, fuel: 65, refill: 0, time: 27 };
UNITS.flattop = { name: '항공모함', size: 1, room: 14, manpower: 480, fuel: 110, refill: 0, time: 38 };
UNITS.battleship = { name: '전함', size: 1, room: 16, manpower: 520, fuel: 140, refill: 0, time: 42 };
Object.assign(SIGHT, { boat: 17, sub: 13, destroyer: 20, cruiser: 21, battleship: 23, flattop: 22 });
for (const type in SHIPS) { // what the rest of the game asks about a unit's arms
  const h = SHIPS[type], g = h.guns.map(g => DECK_GUNS[g[3]]).sort((a, b) => b.range - a.range)[0];
  WEAPONS[type] = { kind: type, range: g ? g.range : NAVY.torpedo.range * .8, every: g ? g.every : [h.reload, h.reload], damage: 1, fear: 0 };
}
const LINES = { boat: '빠르고 얕게 떠서 기뢰와 암초를 그냥 지나갑니다. 붙어서 어뢰를 쏩니다', sub: '물속에 숨어 다가가 어뢰를 쏩니다. 구축함이 가까이 오면 들킵니다', destroyer: '두루 쓰는 배. 잠수함을 잡고 기뢰를 치우고 옆으로 어뢰를 쏩니다', cruiser: '멀리서 두 발씩 쏘는 포탑 셋. 옆으로 서야 모두 쏩니다', battleship: '가장 멀리서 세 발씩 쏘고 가장 튼튼합니다. 느리고 어뢰에 약합니다', flattop: '함재기 넷이 보이는 적을 알아서 공격합니다. 뒤에 두고 지키세요. 기울거나 불타면 띄우지 못합니다' };
for (const side in FACTIONS) for (const type in LINES) FACTIONS[side].units[type] = { ...(side === 'axis' && type === 'sub' ? { unit: { name: 'U보트' } } : side === 'axis' && type === 'boat' ? { unit: { name: 'S보트' } } : side === 'soviet' && type === 'boat' ? { unit: { name: '쾌속 어뢰정' } } : {}), line: LINES[type] };

const atSea = () => !!chart.naval && !plainLand; // plainLand: landing.js
const isShip = s => s.type in SHIPS;
const diving = m => m.squad.type === 'sub' && !nearPoint(m, homeOf(m.team), 7); // a submarine is up only in its own harbour
const waterIn = m => m.sea.water.reduce((a, b) => a + b, 0) / 4;
const listOf = m => { const w = m.sea.water; return (w[1] + w[3] - w[0] - w[2]) * .62; };  // over to starboard, in radians
const trimOf = m => { const w = m.sea.water; return (w[0] + w[1] - w[2] - w[3]) * .2; };   // down by the bow
const gunOf = g => DECK_GUNS[g[3]];

/* ---------- where ships can go ---------- */
const coast = new Uint8Array(NAV * NAV), solid = (x, y) => (chart.beach ? coast : nav)[cellAt(x, y)] > 0; // what a ship, a torpedo or a shell on the water runs into. coast: on a map with a beach, where nav is the way for men, see landing.js
const smallSea = new Uint8Array(NAV * NAV), deepSea = new Uint8Array(NAV * NAV), underSea = new Uint8Array(NAV * NAV); // underSea: without the ice, see icesea.js
const seaGrid = type => SHIPS[type].deep ? deepSea : type === 'sub' ? underSea : smallSea; // read by gridOf() in cars.js
{
  const plain = prepareNav;
  prepareNav = () => {
    plain();
    if (!chart.naval) return;
    if (chart.beach) layCoast(); // landing.js
    const reef = chart.beach ? coast : nav, grow = (from, to, r) => { to.fill(0); for (let j = 0; j < NAV; j++) for (let i = 0; i < NAV; i++) if (from[j * NAV + i]) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1 && j + y >= 0 && j + y < NAV && i + x >= 0 && i + x < NAV) to[(j + y) * NAV + i + x] = 1; };
    const shallow = reef.slice();
    for (let c = 0; c < NAV * NAV; c++) if (!shallow[c] && chart.shoal(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL)) shallow[c] = 1;
    grow(reef, underSea, 2); smallSea.set(underSea); grow(shallow, deepSea, 3); layIce();
  };
}

/* ---------- what floats on this battlefield ---------- */
function sea() { // belongs to the battle, like battle.air
  if (battle.sea) return battle.sea;
  const s = battle.sea = { shells: [], torpedoes: [], sinking: [], slicks: [], boats: [], splashes: [], id: 0, late: [NAVY.late, NAVY.late], sunk: [0, 0],
    mines: chart.mines.map(([x, y], k) => ({ x, y, x0: x, y0: y, turn: k * 1.7, k })),
    rigs: chart.rigs.map(p => ({ ...p, rig: true, hp: NAVY.rig.hp, back: 0 })),
    forts: chart.forts.map(p => ({ ...p, fort: true, hp: NAVY.fort.hp, down: 0, yaw: Math.atan2(-p.y, -p.x), shot: 3, target: null, kick: 0 })) };
  s.banks = (chart.clear ? [] : [[-13, 2, 1], [13, -2, -1]]).map(([x, y, way]) => ({ x, y, way }));
  for (const b of s.banks) for (let k = 0; k < 4; k++) support().clouds.push({ sea: true, bank: s.banks.indexOf(b), k, x: b.x, y: b.y, r: NAVY.fogbank.radius * (k ? .72 : 1), at: 0, seed: 11 + k * 5 });
  return s;
}
function fitOut(m) { // a new ship
  const h = SHIPS[m.squad.type];
  m.ship = true;
  m.sea = { v: 0, guns: h.guns.map(g => ({ yaw: g[1] ? Math.PI : 0, shot: 1 + Math.random() * 1.5, out: 0, kick: 0 })), load: h.tubes ? 4 : 0, leak: [0, 0, 0, 0], water: [0, 0, 0, 0], fire: 0, engine: 0, rudder: 0, jam: 1, holes: [], zero: 0, on: -1, side: Math.random() < .5 ? 1 : -1, flip: 0, evade: null, sweep: 0 }; // yaw of a turret: from the bow
}
{
  const plain = addSquad;
  addSquad = (...a) => { const s = plain(...a); if (isShip(s)) fitOut(s.men[0]); return s; };
  addSquad.toString = () => String(plain); // saveStamp() reads it: soldiers are made as before, so older saves still fit
  const raised = raise; // newBattle() and the battle behind the menu raise soldiers, who cannot walk on water
  raise = (team, type, off, guest) => raised(team, atSea() && !(type in SHIPS) ? type === 'tank' ? 'cruiser' : type === 'rifle' && !(off < 0) ? 'destroyer' : 'boat' : type, atSea() ? (off || 0) * 2 : off, guest);
}

/* ---------- geometry of a hull ---------- */
function onHull(m, x, y) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = x - m.x, dy = y - m.y; return [dx * c + dy * s, dy * c - dx * s]; } // forward, to starboard
function struckHull(m, x, y, pad = 0) {
  const h = SHIPS[m.squad.type], [a, b] = onHull(m, x, y), end = h.long / 2;
  return Math.abs(a) < end + pad && Math.abs(b) < h.wide / 2 * (1 - Math.max(0, Math.abs(a) / end - .5) * 1.5) + pad;
}
const gapToHull = (m, x, y) => { const h = SHIPS[m.squad.type], [a, b] = onHull(m, x, y); return Math.hypot(Math.max(0, Math.abs(a) - h.long / 2), Math.max(0, Math.abs(b) - h.wide / 2)); };
const velocity = o => o.ship ? [Math.cos(o.yaw) * o.sea.v, Math.sin(o.yaw) * o.sea.v] : [0, 0];
const ships = () => men.filter(m => m.ship);

/* ---------- damage ---------- */
function rip(m, x, y, damage, under, by) { // under: 0 a shell on deck, otherwise how large a leak below the water
  const h = SHIPS[m.squad.type], q = m.sea, [a, b] = onHull(m, x, y), along = clamp(a / h.long, -.48, .48), aside = clamp(b, -h.wide / 2, h.wide / 2), full = hullOf(m.squad.type, m.team).hp, heft = damage / full;
  const size = clamp(Math.sqrt(damage) * .055, .22, 1.15) * (under ? 1.25 : 1);
  q.holes.push([Math.round(along * h.long * 20) / 20, Math.round(aside * 20) / 20, under ? 0 : Math.round((.35 + Math.random() * .75) * 20) / 20, Math.round(size * 20) / 20]);
  if (q.holes.length > 16) q.holes.shift();
  m.squad.hitAgo = 0; m.squad.from = Math.atan2(y - m.y, x - m.x);
  const place = (along < 0 ? 2 : 0) + (aside > 0 ? 1 : 0);
  if (under) q.leak[place] = Math.min(1, q.leak[place] + under * clamp(700 / full, .3, 1.35));
  else if (heft > .035 && Math.random() < .3) q.leak[place] = Math.min(1, q.leak[place] + .16);
  const chance = clamp(heft * 5, .05, .7), told = m.team === me;
  if (along < -.3 && Math.random() < chance) {
    const what = Math.random() < .5 ? 'rudder' : 'engine', was = q[what]; q[what] = 16 + Math.random() * 12; q.jam = Math.random() < .5 ? 1 : -1;
    if (told && was <= 0) tell(`${m.squad.name}: ${what === 'rudder' ? '키가 부서져 맴돕니다' : '기관이 멈춰 느려졌습니다'}`);
  }
  h.guns.forEach((g, k) => { // a turret close to the hit falls silent for a while
    if (Math.abs(g[0] - along * h.long) > .9 || q.guns[k].out > 0 || Math.random() > chance * 1.1) return;
    q.guns[k].out = 22 + Math.random() * 16;
    if (told && gunOf(g).size) tell(`${m.squad.name}: 포탑 하나가 멈췄습니다`);
  });
  if (Math.random() < chance * .75) { if (told && q.fire <= 0) tell(`${m.squad.name}: 불이 났습니다`); q.fire = Math.min(1, q.fire + .3 + heft); }
  if (damage > 60 && !under && m.hp < full * .4 && h.guns.some(g => gunOf(g).size && Math.abs(g[0] - along * h.long) < .9) && Math.random() < .12) { q.boom = true; damage = m.hp * 2 + 1; } // into the magazine
  q.last = under ? 'under' : along;
  wound(m, damage * (.85 + Math.random() * .3), by);
  if (m.hp <= 0) kill(m);
}
function shipLost(m) { // from kill() in combat.js
  const s = m.squad, h = SHIPS[s.type], q = m.sea, w = sea(), roll = listOf(m), trim = trimOf(m), t = m.team;
  const how = q.boom ? 'boom' : Math.abs(roll) > .34 ? 'roll' : q.last === 'under' && h.long > 5 && Math.random() < .6 ? 'break' : trim > .07 ? 'bow' : trim < -.07 ? 'stern' : ['settle', 'bow', 'stern', 'roll', 'break'][Math.random() * (h.long > 6 ? 5 : 4) | 0];
  w.sinking.push({ type: s.type, flag: flagOf(t), x: m.x, y: m.y, yaw: m.yaw, v: q.v, at: battle.time, how, side: roll > .02 ? 1 : roll < -.02 ? -1 : Math.random() < .5 ? 1 : -1, roll, trim, long: 7 + h.long * .9 + (how === 'boom' ? -3 : 0), cut: (Math.random() - .5) * h.long * .22, holes: q.holes, guns: q.guns.map(g => g.yaw), dive: s.type === 'sub' && diving(m), team: t, puffs: 0 });
  score[t] = Math.max(0, score[t] - NAVY.score[s.type]); w.sunk[1 - t]++;
  if (s.type === 'battleship') w.late[t] = battle.time + NAVY.again;
  if (s.type === 'flattop') bigLate(s.type)[t] = battle.time + NAVY.again;
  if (s.type !== 'boat') w.slicks.push({ x: m.x, y: m.y, at: battle.time, r: .8 + h.long * .24, lasts: 24 + h.long * 2, fire: how === 'boom' || q.fire > 0 || Math.random() < .4 });
  const n = s.type === 'battleship' || s.type === 'flattop' ? 4 : s.type === 'cruiser' ? 3 : s.type === 'destroyer' ? 2 : 1;
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = 2.2 + Math.random() * 1.6 + h.long * .12, [x, y] = freeNear(clamp(m.x + Math.cos(a) * r, -33, 33), clamp(m.y + Math.sin(a) * r, -33, 33), smallSea); w.boats.push({ x, y, yaw: Math.random() * 6.283, at: battle.time + 4, team: t }); }
  const big = clamp(h.long / 7, .6, 1.8);
  blasts.push({ x: m.x, y: m.y, age: 0, seed: 7, size: how === 'boom' ? 2.4 : big, high: 1 }); hear('blast', m.x, m.y, { loud: 1.3 }); hear('hull', m.x, m.y, { late: .7, loud: big }); shakeFrom(m.x, m.y, how === 'boom' ? 1 : .5);
  if (how === 'boom') { // everybody close by feels it
    for (let k = 0; k < 4; k++) blasts.push({ x: m.x + (Math.random() - .5) * h.long * .7, y: m.y + (Math.random() - .5) * h.long * .7, age: -.15 - k * .16, seed: k * 13 + 3, size: 1.7, high: 1.4 });
    for (const o of ships()) if (o !== m && o.hp > 0 && gapToHull(o, m.x, m.y) < 3.4) rip(o, m.x, m.y, 110, .1, null);
  }
}
const sinkWord = { boom: '탄약고가 터져 침몰', break: '두 동강 나 침몰', roll: '뒤집혀 침몰', bow: '뱃머리부터 침몰', stern: '배꼬리부터 침몰', settle: '불타며 침몰' };
function sinkNews(s) { // from kill(): what is said when a ship is lost
  const w = sea().sinking.at(-1);
  return `${s.team !== me ? '적 ' : ''}${titled(s)}${w ? `, ${sinkWord[w.how]}` : ' 침몰'}`;
}
function splash(x, y, size, late = 0) { const w = sea(); if (size > 1.6) crackPack(x, y, (size - 1) * .9); w.splashes.push({ x, y, size, age: -late, seed: Math.random() * 99 | 0 }); if (w.splashes.length > 60) w.splashes.shift(); }

/* ---------- shells, torpedoes, mines ---------- */
function salvo(from, gun, o, height, aim, by, team, zero) { // from: { x, y } of the muzzle. o: a ship, a rig or a coastal gun
  const d = Math.hypot(o.x - from.x, o.y - from.y), flight = d / gun.speed + .25, [vx, vy] = velocity(o), loose = gun.loose * (.32 + d / gun.range * .75) * (1.35 - zero * .6) / aim;
  const tx = o.x + vx * flight, ty = o.y + vy * flight, a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * loose * .7, cx = tx + Math.cos(a) * r, cy = ty + Math.sin(a) * r; // the whole salvo is a little off, and each shell a little more
  for (let k = 0; k < gun.barrels; k++) {
    const b = Math.random() * 6.283, q = Math.sqrt(Math.random()) * loose * .75;
    sea().shells.push({ x0: from.x, y0: from.y, z0: height, x: cx + Math.cos(b) * q, y: cy + Math.sin(b) * q, age: -k * .06, flight, high: 1 + d * .13, size: gun.size, damage: gun.damage, team, by });
  }
}
function shellFalls(b) {
  let hit = null;
  for (const o of ships()) if (o.team !== b.team && o.hp > 0 && !diving(o) && struckHull(o, b.x, b.y, .22)) { hit = o; break; }
  if (hit) {
    const h = SHIPS[hit.squad.type];
    blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: [.45, .7, 1.15][b.size], high: .7 }); hear(b.size ? 'blast' : 'grenade', b.x, b.y, { loud: [.8, .8, 1][b.size] }); hear('clang', b.x, b.y);
    if (b.size === 2) shakeFrom(b.x, b.y, .3);
    rip(hit, b.x, b.y, b.damage * h.hard[b.size], 0, b.by);
    return;
  }
  for (const o of [...sea().rigs, ...sea().forts]) if (o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < 2.1 && (o.rig || POINTS[o.point].owner !== b.team)) { blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: .7, high: o.rig ? 1.6 : .5 }); hear('blast', b.x, b.y, { loud: .8 }); return hurtPost(o, b.damage, b.team); }
  if (chart.beach && !chart.wet(b.x, b.y)) return shellAshore(b); // landing.js
  if (solid(b.x, b.y)) { blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: .5 + b.size * .25, high: .4 }); hear('grenade', b.x, b.y); return; }
  splash(b.x, b.y, 1 + b.size * .55); hear('splash', b.x, b.y, { loud: .6 + b.size * .3 });
  if (b.size === 2) for (const o of ships()) if (o.team !== b.team && gapToHull(o, b.x, b.y) < .8) o.sea.leak[Math.random() * 4 | 0] += .05; // a heavy shell close beside her loosens the plates
}
function hurtPost(o, damage, team) { // a rig or a coastal gun
  o.hp -= damage; o.struck = battle.time;
  if (o.hp > 0) return;
  o.hp = 0;
  const p = POINTS[o.point];
  if (o.fort) { o.down = NAVY.fort.down; o.target = null; blasts.push({ x: o.x, y: o.y, age: 0, seed: 5, size: 1.3, high: .6 }); hear('blast', o.x, o.y, { loud: 1.1 }); tell(`${p.name} 침묵`); return; }
  o.back = NAVY.rig.back; o.lost = team;
  const t = rigThing(o); if (t) setStage(t, 1);
  for (let k = 0; k < 6; k++) blasts.push({ x: o.x + (Math.random() - .5) * 3.4, y: o.y + (Math.random() - .5) * 3.4, age: -k * .13, seed: k * 17 + 2, size: 2, high: 1.6 });
  hear('blast', o.x, o.y, { loud: 1.5 }); hear('collapse', o.x, o.y); shakeFrom(o.x, o.y, 1); tell(`${p.name} 폭발. 불붙은 기름을 피하세요`);
  sea().slicks.push({ x: o.x, y: o.y, at: battle.time, r: 4.6, lasts: NAVY.rig.burn, fire: true, rig: true });
  for (const m of ships()) { const d = gapToHull(m, o.x, o.y); if (d < NAVY.rig.blast) rip(m, o.x, o.y, NAVY.rig.damage * (1 - d / NAVY.rig.blast * .7), 0, null); }
}
const rigThing = o => things.find(t => t.kind === 'rig' && Math.abs((t.rect[0] + t.rect[2]) / 2 - o.x) < .1 && Math.abs((t.rect[1] + t.rect[3]) / 2 - o.y) < .1);
const inFlames = (m, g) => g.fire && battle.time - g.at < g.lasts && gapToHull(m, g.x, g.y) < g.r * .8;

function whyNoTorpedo(m) { const h = SHIPS[m.squad.type]; return !h.tubes || m.sea.load > 0 || m.squad.state === 'retreat'; }
function launchFan(m, x, y) { // a fan towards a spot
  const h = SHIPS[m.squad.type], T = NAVY.torpedo, yaw = Math.atan2(y - m.y, x - m.x);
  for (let k = 0; k < h.tubes; k++) {
    const a = yaw + (k - (h.tubes - 1) / 2) * T.spread + (Math.random() - .5) * .03;
    sea().torpedoes.push({ id: sea().id++, x: m.x + Math.cos(a) * h.wide * .8, y: m.y + Math.sin(a) * h.wide * .8, yaw: a, left: T.range / T.speed, team: m.team, by: m.squad, seen: [] });
  }
  m.sea.load = h.reload; hear('launch', m.x, m.y); if (m.squad.type === 'sub') m.squad.loud = battle.time;
}
const TORPEDO_REACH = NAVY.torpedo.range - 1;
function tubesFor(t, x, y) { // the ships that would fire at this spot: at most two, the nearest first
  return ships().filter(m => m.team === t && !whyNoTorpedo(m) && Math.hypot(m.x - x, m.y - y) < TORPEDO_REACH && Math.hypot(m.x - x, m.y - y) > 1).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, 2);
}
SUPPORT.torpedo = { manpower: 0, fuel: 0, first: 0, wait: 0, fuse: 0, radius: 1.2, off: 0 };
CALLS.torpedo = { name: '어뢰 발사', key: 'KeyG', letter: 'G', price: SUPPORT.torpedo, hint: '어뢰를 쏠 곳', done: () => '어뢰 발사. 가까운 배부터 쏩니다' };
{
  const why = whyNoCall, where = whyNotHere, call = callSupport;
  whyNoCall = (t, kind) => kind !== 'torpedo' ? why(t, kind) : !atSea() ? '바다에서만 쏩니다' : ships().some(m => m.team === t && !whyNoTorpedo(m)) ? '' : ships().some(m => m.team === t && SHIPS[m.squad.type].tubes) ? '어뢰를 다시 싣는 중입니다' : '어뢰를 쏠 배가 없습니다';
  whyNotHere = (t, kind, x, y) => kind !== 'torpedo' ? where(t, kind, x, y) : edgeOf(x, y) > .97 ? '전장 밖입니다' : tubesFor(t, x, y).length ? '' : '어뢰가 닿는 배가 없습니다. 더 가까운 곳을 고르세요';
  callSupport = (t, kind, x, y, yaw) => {
    if (kind !== 'torpedo') return call(t, kind, x, y, yaw);
    const list = tubesFor(t, x, y);
    for (const m of list) launchFan(m, x, y);
    return list.length > 0;
  };
}
function orderShell(s, o) { // the guns of a ship on an oil rig or a coastal gun
  if (!isShip(s) || !SHIPS[s.type].guns.length || o.hp <= 0 || o.fort && POINTS[o.point].owner === s.team) return false;
  s.target = null; s.siege = o; s.home = false; s.chase = 0; s.state = 'hold'; s.men[0].moving = false; s.men[0].field = null;
  return true;
}
function burstBelow(m, x, y, damage, leak, by) {
  splash(x, y, 2.6); blasts.push({ x, y, age: 0, seed: Math.random() * 99 | 0, size: 1.2, high: .3 }); hear('blast', x, y, { loud: 1.2 }); shakeFrom(x, y, .5);
  if (m) rip(m, x, y, damage, leak, by);
}
function stepTorpedoes(dt) {
  const w = sea(), T = NAVY.torpedo, all = ships();
  for (const p of w.torpedoes) {
    p.x += Math.cos(p.yaw) * T.speed * dt; p.y += Math.sin(p.yaw) * T.speed * dt; p.left -= dt;
    if (p.left <= 0 || edgeOf(p.x, p.y) > .97) { p.left = 0; continue; }
    if (solid(p.x, p.y)) {
      const rig = w.rigs.find(o => o.hp > 0 && Math.hypot(o.x - p.x, o.y - p.y) < 3.2);
      if (rig) hurtPost(rig, 260, p.team);
      burstBelow(null, p.x, p.y); p.left = 0; continue;
    }
    for (const m of all) if (m.team !== p.team && m.hp > 0 && struckHull(m, p.x, p.y, .12)) { const again = battle.time - (m.sea.torn ?? -9) < 2 ? .35 : 1; m.sea.torn = battle.time; burstBelow(m, p.x, p.y, T.damage * again * (p.light || 1), T.leak * again * (p.light || 1), p.by); p.left = 0; break; }
  }
  w.torpedoes = w.torpedoes.filter(p => p.left > 0);
}
function stepSeaMines(dt) { // they drift in small circles about the place where they were laid
  const w = sea(), all = ships(), gone = new Set();
  for (const n of w.mines) {
    n.turn += dt * .11; n.x = n.x0 + Math.cos(n.turn) * 1.5; n.y = n.y0 + Math.sin(n.turn * .8) * 1.5;
    for (const m of all) {
      if (m.hp <= 0 || gone.has(n)) continue;
      if (m.squad.type !== 'boat' && m.squad.type !== 'sub' && struckHull(m, n.x, n.y, .3)) { gone.add(n); if (m.team === me) tell(`${m.squad.name}: 기뢰에 닿았습니다`); burstBelow(m, n.x, n.y, NAVY.mine.damage, NAVY.mine.leak, null); }
      else if (m.squad.type === 'destroyer' && m.sea.sweep <= 0 && Math.hypot(m.x - n.x, m.y - n.y) < NAVY.mine.sweep) { m.sea.sweep = NAVY.mine.every; gone.add(n); hear('autogun', m.x, m.y); burstBelow(null, n.x, n.y); }
    }
  }
  if (gone.size) w.mines = w.mines.filter(n => !gone.has(n));
}

/* ---------- a ship: guns ---------- */
function seaPrey(m) { // whatever the guns may fire at, the best first
  const s = m.squad, reach = armsOf(s).range + 1, light = reach < 17, out = [];
  for (const o of ships()) {
    if (o.team === m.team || o.hp <= 0 || !spotted(o.squad, m.team) || diving(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > reach || smoked(m, o)) continue;
    out.push([o, -d * .6 + (o.squad === s.target ? 30 : 0) + (light && SHIPS[o.squad.type].hard[0] < .6 ? -7 : 0) + (1 - o.hp / o.max) * 6 + (o === m.target ? 3 : 0)]);
  }
  if (chart.beach) for (const o of squads) if (o.team !== m.team && o.men.length && !isShip(o) && !o.riding && spotted(o, m.team)) { const q = o.men[0], d = Math.hypot(q.x - m.x, q.y - m.y); if (d < reach && !smoked(m, q)) out.push([q, -d * .6 - 3 + (o === s.target ? 30 : 0) + (isTank(o) ? 3 : 0) + (q === m.target ? 3 : 0)]); }
  for (const f of sea().forts) { const d = Math.hypot(f.x - m.x, f.y - m.y), own = POINTS[f.point].owner; if (f.hp > 0 && d < reach && (s.siege === f || own === 1 - m.team)) out.push([f, -d * .6 - 9 + (s.siege === f ? 40 : 0)]); }
  if (s.siege?.rig && s.siege.hp > 0 && Math.hypot(s.siege.x - m.x, s.siege.y - m.y) < reach) out.push([s.siege, 40]);
  return out.sort((a, b) => b[1] - a[1]).map(q => q[0]);
}
function stepGuns(m, dt) {
  const s = m.squad, h = SHIPS[s.type], q = m.sea;
  if ((m.scan -= dt) < 0) { m.scan = .45; q.prey = seaPrey(m); m.target = q.prey[0] || null; const id = m.target ? m.target.ship ? m.target.squad.id : -2 : -1; if (id !== q.on) { q.on = id; q.zero = 0; } }
  const prey = (q.prey || []).filter(o => o.hp > 0);
  h.guns.forEach((g, k) => {
    const gun = gunOf(g), a = q.guns[k], c = Math.cos(m.yaw), n = Math.sin(m.yaw), x = m.x + c * g[0], y = m.y + n * g[0], rest = g[1] ? Math.PI : 0;
    a.kick -= dt;
    if (a.out > 0) { a.out -= dt; return; }
    const to = o => turnBy(m.yaw, Math.atan2(o.y - y, o.x - x)), o = prey.find(o => Math.hypot(o.x - x, o.y - y) < gun.range && Math.abs(turnBy(rest, to(o))) < g[2]);
    const off = turnBy(a.yaw, o ? to(o) : rest);
    a.yaw += clamp(off, -gun.turn * dt, gun.turn * dt); a.shot -= dt * paceOf(s);
    if (!o || a.shot > 0 || Math.abs(off) > .12) return;
    a.shot = gun.every[0] + Math.random() * (gun.every[1] - gun.every[0]); a.kick = .16; betray(s);
    const yaw = m.yaw + a.yaw, out = [.7, 1, 1.5][gun.size], from = { x: x + Math.cos(yaw) * out, y: y + Math.sin(yaw) * out };
    salvo(from, gun, o, [.8, 1.1, 1.4][gun.size], aimOf(s), s, m.team, q.zero); q.flash = battle.time;
    if (gun.size === armsGun(s)) q.zero = Math.min(1, q.zero + .3 / h.guns.length * 2);
    hear(['at', 'cannon', 'heavygun'][gun.size], m.x, m.y);
    if (gun.size === 2) shakeFrom(m.x, m.y, .12);
  });
}
const armsGun = s => Math.max(...SHIPS[s.type].guns.map(g => gunOf(g).size));
function stepTubes(m, dt) {
  const s = m.squad, h = SHIPS[s.type], q = m.sea;
  q.sweep -= dt;
  if (s.type === 'destroyer' || s.type === 'boat') { // depth charges at a submarine that has been found
    if ((q.charge = (q.charge || 0) - dt) < 0) {
      q.charge = .5;
      const o = ships().find(o => o.team !== m.team && o.hp > 0 && diving(o) && spotted(o.squad, m.team) && gapToHull(m, o.x, o.y) < NAVY.charge.reach);
      if (o) { q.charge = NAVY.charge.every; const x = o.x + (Math.random() - .5) * 2.2, y = o.y + (Math.random() - .5) * 2.2, near = gapToHull(o, x, y); splash(x, y, 1.9, .3); hear('splash', x, y, { late: .3 }); hear('blast', x, y, { loud: .7 }); if (near < 1.1) rip(o, x, y, NAVY.charge.damage * (1 - near * .5) * (s.type === 'boat' ? .6 : 1), .2, s); }
    }
  }
  if (!h.tubes) return;
  if (q.load > 0) { q.load -= dt; return; }
  if (!s.target && !robots[m.team] && !battle.watch || (q.look = (q.look || 0) - dt) > 0) return; // the player's ships keep theirs for an order to attack, or for the button
  q.look = .3;
  const T = NAVY.torpedo;
  for (const o of ships()) {
    if (o.team === m.team || o.hp <= 0 || !spotted(o.squad, m.team) || (s.target && o.squad !== s.target) || o.squad.type === 'boat' || diving(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y), [vx, vy] = velocity(o), far = o.squad.type === 'destroyer' ? 7 : 11.5;
    if (d > far) continue;
    let time = d / T.speed; time = Math.hypot(o.x + vx * time - m.x, o.y + vy * time - m.y) / T.speed;
    const x = o.x + vx * time, y = o.y + vy * time, off = Math.abs(turnBy(m.yaw, Math.atan2(y - m.y, x - m.x)));
    if (h.beam ? off < .75 || off > 2.4 : off > .5) continue;
    if (!waterWay(m, x, y)) continue;
    const slip = (Math.random() - .5) * .3 / aimOf(s); // the lead is a guess
    launchFan(m, m.x + (x - m.x) * Math.cos(slip) - (y - m.y) * Math.sin(slip), m.y + (y - m.y) * Math.cos(slip) + (x - m.x) * Math.sin(slip));
    if (s.type === 'boat') q.evade = { yaw: Math.atan2(m.y - o.y, m.x - o.x) + q.side * .5, until: battle.time + 4 }; // and away
    return;
  }
}
function waterWay(a, x, y) { const n = Math.ceil(Math.hypot(x - a.x, y - a.y) / .5); for (let k = 1; k < n; k++) if (solid(lerp(a.x, x, k / n), lerp(a.y, y, k / n))) return false; return true; }

/* ---------- a ship: sailing ---------- */
function stepShip(m, dt) {
  const s = m.squad, h = SHIPS[s.type], q = m.sea, grid = seaGrid(s.type), wet = waterIn(m);
  // damage control, fire and water
  q.engine -= dt; q.rudder -= dt;
  const home = atBase(s) && s.state === 'hold';
  for (let k = 0; k < 4; k++) { q.water[k] = clamp(q.water[k] + (q.leak[k] * .034 - NAVY.pump * (home ? 8 : 1)) * dt, 0, 1); q.leak[k] = Math.max(0, q.leak[k] - NAVY.patch * (home ? 8 : 1) * dt); }
  if (q.fire > 0) { q.fire -= dt * (home ? .3 : .035); wound(m, (5 + m.max * .0035) * Math.min(1, q.fire + .3) * dt, null); s.hitAgo = Math.min(s.hitAgo, 1); }
  if (home) { m.hp = Math.min(m.max, m.hp + m.max * NAVY.mend * dt); q.engine -= dt * 4; q.rudder -= dt * 4; for (const g of q.guns) g.out -= dt * 4; if (s.hitAgo > 2 && (q.heal = (q.heal || 0) - dt) < 0 && q.holes.length) { q.heal = 2; q.holes = q.holes.slice(1); } }
  if (m.hp <= 0 || wet > NAVY.drown || Math.abs(listOf(m)) > NAVY.roll) { q.last ??= 'under'; m.hp = 0; kill(m); return; }

  let want = m.yaw, pace = 0;
  const top = hullOf(s.type, s.team).speed * (1 - wet * .9) * (q.engine > 0 ? .38 : 1) * (q.rudder > 0 ? .8 : 1) * (1 - Math.max(0, .35 - m.hp / m.max)) * throughIce(m);
  if (q.evade && battle.time < q.evade.until) { want = q.evade.yaw; pace = 1; }
  else if (m.moving) {
    const gx = m.goal[0] - m.x, gy = m.goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .9 + h.long * .1 || (gd < 4 && m.stuck > 2) || m.stuck > 9) { m.moving = false; m.field = null; m.stuck = 0; }
    else {
      let tx = gx / gd, ty = gy / gd;
      if (gd > 6 || !straight(m, m.goal, grid)) {
        if (!m.field || m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(m.goal[0], m.goal[1], cellAt(...freeNear(m.x, m.y, grid)), 1e9, grid);
        const [a, b] = downhill(m.field, m.x, m.y, grid);
        if (a || b) { tx = a; ty = b; } else if (grid[cellAt(m.x, m.y)]) { const [a, b] = freeNear(m.x, m.y, grid), d = Math.hypot(a - m.x, b - m.y) || 1; tx = (a - m.x) / d; ty = (b - m.y) / d; }
      }
      want = Math.atan2(ty, tx); pace = clamp(gd / (h.long * .8), .25, 1);
      const off = Math.abs(turnBy(m.yaw, want));
      if (off > 2.1 && gd < h.long * 1.3) { want += Math.PI; pace = -.4; } // a short way back: astern
      else pace *= off > 1.2 ? .4 : off > .6 ? .7 : 1;
    }
  } else if (s.target && s.target.men.length || s.siege) [want, pace] = fightingCourse(m, s.siege || s.target.men[0], dt);
  else if (Math.abs(turnBy(m.yaw, s.face)) > .12) { want = s.face; pace = .12; }

  if (q.rudder > 0 && pace) want = m.yaw + q.jam * 1.2;             // a jammed rudder: she goes round in circles
  const reach = h.long * .5 + 1.1, dir = pace < 0 ? -1 : 1, bx = m.x + Math.cos(m.yaw) * reach * dir, by = m.y + Math.sin(m.yaw) * reach * dir;
  if (solid(bx, by)) pace *= .3;                                   // rocks ahead
  const goal = top * pace; q.v += clamp(goal - q.v, -h.gain * 1.3 * dt, h.gain * dt);
  const way = Math.min(1, Math.abs(q.v) / (h.speed * .55)), swing = h.turn * (.32 + .68 * way) * (1 - wet * .6);
  m.yaw += clamp(turnBy(m.yaw, want), -swing * dt, swing * dt);
  const nx = m.x + Math.cos(m.yaw) * q.v * dt, ny = m.y + Math.sin(m.yaw) * q.v * dt, ox = m.x, oy = m.y, out = grid[cellAt(m.x, m.y)];
  if (out ? !solid(nx, m.y) && !iceStops(m, nx, m.y) : !grid[cellAt(nx, m.y)]) m.x = nx;
  if (out ? !solid(m.x, ny) && !iceStops(m, m.x, ny) : !grid[cellAt(m.x, ny)]) m.y = ny;
  const moved = Math.hypot(m.x - ox, m.y - oy); m.rolled += moved;
  if (Math.abs(q.v) > .2 && moved < Math.abs(q.v) * dt * .3) { q.v *= 1 - 2.5 * dt; q.side = q.flip <= 0 ? -q.side : q.side; if (q.flip <= 0) q.flip = 3; }
  m.stuck = m.moving && moved < h.speed * .12 * dt ? m.stuck + dt : Math.max(0, m.stuck - dt);
  q.flip -= dt;
  apart(m, dt, grid);
  if (q.v > .5 || q.fire > 0 || s.hitAgo < 3) for (const g of sea().slicks) if (inFlames(m, g)) { wound(m, 13 * dt, null); q.fire = Math.min(1, Math.max(q.fire, .15) + dt * .08); }
  if (m.hp <= 0) { q.last ??= 0; kill(m); return; }
  stepGuns(m, dt); stepTubes(m, dt);
}
function fightingCourse(m, o, dt) { // stay at the right distance and turn the side to it, where most guns bear
  const s = m.squad, h = SHIPS[s.type], q = m.sea, d = Math.hypot(o.x - m.x, o.y - m.y), b = angleTo(m, o), run = h.tubes && q.load <= 0 && o.ship && o.squad.type !== 'boat', grid = seaGrid(s.type);
  const under = o.ship && diving(o), best = under ? 1.5 : s.type === 'flattop' ? WINGS.keep : s.type === 'sub' ? 9 : s.type === 'boat' && run ? 6.5 : s.type === 'destroyer' && run ? 7.5 : armsOf(s).range * h.keep;
  if (d > best * 1.12 || !under && smoked(m, o)) { // close in, round whatever lies between
    if ((s.chase -= dt) < 0 || !m.field) { s.chase = 1.6; m.field = distanceField(...freeNear(o.x, o.y, grid), cellAt(...freeNear(m.x, m.y, grid)), 1e9, grid); }
    const [x, y] = straight(m, [o.x, o.y], grid) ? [0, 0] : downhill(m.field, m.x, m.y, grid);
    return [x || y ? Math.atan2(y, x) : b, x || y || canReach(m, o.x, o.y) ? 1 : 0]; // ice between them: wait
  }
  if (!h.beam && run && d > 2.5 || under) return [b, s.type === 'sub' ? .5 : .9]; // the tubes look ahead
  if (s.type === 'sub') return [b + Math.PI, 1];
  if (!o.ship) return [b + q.side * 1.57, Math.abs(turnBy(m.yaw, b + q.side * 1.57)) > .3 ? .3 : 0]; // it does not run away
  if (q.flip <= 0) { const near = turnBy(m.yaw, b) > 0 ? -1 : 1; if (near !== q.side && Math.abs(turnBy(m.yaw, b)) > .5) { q.side = near; q.flip = 5; } }
  const lean = clamp((best * .92 - d) / best, -.5, .8), want = b + q.side * (1.57 + lean), x = m.x + Math.cos(want) * (h.long * .6 + 2.5), y = m.y + Math.sin(want) * (h.long * .6 + 2.5);
  if (q.flip <= 0 && (grid[cellAt(x, y)] || edgeOf(x, y) > .92)) { q.side *= -1; q.flip = 5; }
  return [want, s.type === 'boat' ? 1 : .62];
}
function apart(m, dt, grid) { // hulls do not go through each other
  const h = SHIPS[m.squad.type];
  if (diving(m)) return;
  for (const o of men) {
    if (o === m || !o.ship || diving(o)) continue;
    const g = SHIPS[o.squad.type];
    if (Math.abs(o.x - m.x) + Math.abs(o.y - m.y) > (h.long + g.long) * .75) continue;
    let px = 0, py = 0;
    for (const a of [-.32, 0, .32]) for (const b of [-.32, 0, .32]) {
      const dx = m.x + Math.cos(m.yaw) * h.long * a - o.x - Math.cos(o.yaw) * g.long * b, dy = m.y + Math.sin(m.yaw) * h.long * a - o.y - Math.sin(o.yaw) * g.long * b, d = Math.hypot(dx, dy) || 1, r = (h.wide + g.wide) * .5 + .5;
      if (d < r) { px += dx / d * (r - d); py += dy / d * (r - d); }
    }
    if (!px && !py) continue;
    const k = Math.min(1, dt * 3) * g.long / (h.long + g.long) * 1.5, x = m.x + px * k, y = m.y + py * k;
    if (!grid[cellAt(x, y)]) { m.x = x; m.y = y; }
    m.sea.v *= 1 - dt * .5;
  }
}
{
  const tank = stepTank, squad = stepSquad, back = orderRetreat, move = orderMove, hit = burst, ground = stepTerrain, base = stepBase, match = stepMatch, plan = think, above = lookFromAbove, drops = stepAirdrops, spread = spreadVeil, size = cloudSize;
  stepTank = (m, dt) => m.ship ? stepShip(m, dt) : tank(m, dt);
  stepSquad = (s, dt) => {
    if (!isShip(s)) return squad(s, dt);
    const m = s.men[0]; s.x = m.x; s.y = m.y; s.hitAgo += dt;
    if (s.state !== 'hold' && !m.moving) s.state = 'hold';
    if (s.siege && s.siege.hp <= 0) s.siege = null;
    if (s.target && (!s.target.men.length || battle.time - (s.target.seenAt ?? -99) > 5)) { s.target = null; m.field = null; }
    if ((s.target || s.siege) && s.state === 'hold' && !m.moving) s.face = m.yaw;
  };
  orderMove = (s, ...a) => { s.home = false; return move(s, ...a); };
  const send = sendTo;
  sendTo = (s, x, y, ...a) => { if (isShip(s) && s.men.length) [x, y] = upToIce(s, x, y); return send(s, x, y, ...a); };
  orderRetreat = s => { // a ship goes home under her own steam and can be called back at any time
    if (!isShip(s)) return back(s);
    const [x, y] = BASES[s.team], k = s.id % 5 - 2;
    s.target = s.siege = null; s.plan = null;
    sendTo(s, x + k * 1.9, y + k * 1.9, chart.front[s.team], false); s.home = true; return true;
  };
  burst = b => { // bombs from the air
    if (!atSea() && !chart.beach) return hit(b);
    if (chart.beach && (b.struck || !chart.wet(b.x, b.y))) { hit(b); for (const o of sea().forts) if (o.hp > 0 && POINTS[o.point].owner !== b.team && Math.hypot(o.x - b.x, o.y - b.y) < 2.4) hurtPost(o, (b.w.wreck || 0) * 1.4, b.team); return; }
    if (!b.w.pierce) return hit(b);
    splash(b.x, b.y, 2); blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: b.w.size * .8, high: .5 }); hear('blast', b.x, b.y);
    for (const m of ships()) { const d = gapToHull(m, b.x, b.y); if (m.team !== b.team && m.hp > 0 && d < 1.3) rip(m, b.x, b.y, b.w.pierce * (1 - d * .5), d > .2 ? .15 : 0, b.by || null); }
    for (const o of [...sea().rigs, ...sea().forts]) if (o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < 3) hurtPost(o, b.w.pierce, b.team);
  };
  stepTerrain = dt => { ground(dt); if (chart.naval) stepSea(dt); };
  stepAirdrops = dt => { if (!atSea()) drops(dt); };
  stepBase = (p, dt) => { if (!atSea()) base(p, dt); }; // a harbour cannot be taken: shallow water and booms
  think = (t, dt) => atSea() ? thinkSea(t, dt) : plan(t, dt);
  stepMatch = dt => {
    match(dt);
    if (!atSea() || battle.over) return;
    for (const t of [0, 1]) { const more = NAVY.tanker * battle.pay[t]; stock[t].fuel += more * dt; stock[t].gain[1] += more; } // tankers reach the harbour in any case
    for (const r of sea().rigs) { const p = POINTS[r.point]; if (r.hp > 0 || p.owner === NONE || !p.supplied) continue; const less = MATCH.fuel * (chart.fuel || 1) * battle.pay[p.owner]; stock[p.owner].fuel = Math.max(0, stock[p.owner].fuel - less * dt); stock[p.owner].gain[1] -= less; } // a burnt-out rig pumps nothing
  };
  lookFromAbove = (t, grid) => {
    above(t, grid);
    if (atSea()) for (const p of chart.lamps) if (POINTS[p.point].owner === t) lookFrom(grid, POINTS[p.point].x, POINTS[p.point].y, NAVY.lamp);
  };
  cloudSize = c => c.sea ? c.r : size(c); // banks of fog are clouds of smoke that never thin out, see keepCloud() in support.js
}
const diveHides = (s, team) => { // read by lookAround(): a submarine under water is found only from close by, or when it has just fired
  const m = s.men[0];
  return !!m && !!m.ship && diving(m) && battle.time - (s.loud ?? -99) > 2.5 && !men.some(o => o.ship && o.team === team && Math.hypot(o.x - m.x, o.y - m.y) < NAVY.sonar[o.squad.type] * (iceAt(m.x, m.y) ? ICE.hush : 1));
};
function whyNoShip(t, type) { // from whyNot() in match.js
  if (type !== 'battleship' && type !== 'flattop') return '';
  const wait = bigLate(type)[t] - battle.time, name = UNITS[type].name;
  return squads.some(s => s.team === t && s.type === type && s.men.length) || queues[t].some(q => q.type === type) ? `${josa(name, '은', '는')} 한 척만 둘 수 있습니다` : wait > 0 ? `${josa(name, '은', '는')} ${Math.ceil(wait)}초 뒤에 부를 수 있습니다` : '';
}
const bigLate = type => type === 'battleship' ? sea().late : sea().decks ||= [NAVY.decks, NAVY.decks]; // when each side may have its next one

/* ---------- the sea itself, once a step ---------- */
function stepSea(dt) {
  const w = sea();
  for (const b of w.shells) if ((b.age += dt) >= b.flight) shellFalls(b);
  w.shells = w.shells.filter(b => b.age < b.flight);
  stepTorpedoes(dt); stepSeaMines(dt); stepForts2(dt);
  for (const p of w.splashes) p.age += dt;
  w.splashes = w.splashes.filter(p => p.age < 1.5);
  for (const k of w.sinking) { const q = (battle.time - k.at) / k.long; k.v *= 1 - .7 * dt; const x = k.x + Math.cos(k.yaw) * k.v * dt, y = k.y + Math.sin(k.yaw) * k.v * dt; if (!solid(x, y)) { k.x = x; k.y = y; } if (q > .2 + k.puffs * .19 && k.puffs < 4) { k.puffs++; hear('hull', k.x, k.y, { loud: .5 }); if (k.how !== 'roll' && Math.random() < .5) blasts.push({ x: k.x + (Math.random() - .5) * 2, y: k.y + (Math.random() - .5) * 2, age: 0, seed: k.puffs * 9, size: .8, high: .4 }); } }
  w.sinking = w.sinking.filter(k => battle.time - k.at < k.long + (wreckStays(k) ? 60 : 3));
  w.slicks = w.slicks.filter(g => battle.time - g.at < g.lasts);
  for (const g of w.slicks) if (!g.rig) { g.x += .05 * dt; g.y -= .03 * dt; if (!g.fire && w.slicks.some(o => o.fire && o !== g && Math.hypot(o.x - g.x, o.y - g.y) < (o.r + g.r) * .7)) g.fire = true; } // fire runs from one to the next
  for (const r of w.rigs) if (r.hp <= 0 && POINTS[r.point].owner !== NONE && (r.back -= dt) <= 0) { r.hp = NAVY.rig.hp; const t = rigThing(r); if (t) setStage(t, 0); tell(`${POINTS[r.point].name} 복구`); }
  for (const b of w.boats) {
    if (battle.time < b.at) continue;
    const m = men.find(m => m.ship && m.hp > 0 && !diving(m) && gapToHull(m, b.x, b.y) < NAVY.boats.reach - 1);
    if (!m) continue;
    const pay = NAVY.boats[m.team === b.team ? 'own' : 'foe']; stock[m.team].manpower += pay; b.gone = true;
    if (m.team === me) { hear('ready'); tell(`${m.squad.name}: ${b.team === me ? '생존자를 구했습니다' : '적 생존자를 붙잡았습니다'}. 인력 +${pay}`); }
  }
  w.boats = w.boats.filter(b => !b.gone && battle.time - b.at < NAVY.boats.lasts);
  for (const b of w.banks) { b.x += b.way * NAVY.fogbank.pace * .8 * dt; b.y += b.way * NAVY.fogbank.pace * .55 * dt; if (Math.abs(b.x) > 25) b.way = -Math.sign(b.x); }
  for (const c of support().clouds) if (c.sea) { const b = w.banks[c.bank], a = c.k * 2.1 + battle.time * .015; c.x = b.x + (c.k ? Math.cos(a) * 4.6 : 0); c.y = b.y + (c.k ? Math.sin(a) * 4.6 : 0); }
}
const wreckStays = k => chart.shoal(k.x, k.y) && k.how !== 'roll' && k.type !== 'sub'; // on a shoal the mast keeps looking out
function stepForts2(dt) { // the guns on the shore fire for whoever holds the point
  for (const f of sea().forts) {
    const t = POINTS[f.point].owner, gun = DECK_GUNS.shore;
    f.kick -= dt;
    if (f.hp <= 0) { if ((f.down -= dt) <= 0) f.hp = NAVY.fort.hp; continue; }
    if (battle.time - (f.struck ?? -99) > 12) f.hp = Math.min(NAVY.fort.hp, f.hp + 6 * dt);
    if (t === NONE) { f.target = null; continue; }
    if ((f.scan = (f.scan || 0) - dt) < 0) { f.scan = .5; f.target = ships().filter(o => o.team !== t && o.hp > 0 && !diving(o) && spotted(o.squad, t) && Math.hypot(o.x - f.x, o.y - f.y) < gun.range && !smoked(f, o)).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0] || null; }
    const o = f.target; f.shot -= dt;
    if (!o || o.hp <= 0) continue;
    const off = turnBy(f.yaw, angleTo(f, o)); f.yaw += clamp(off, -gun.turn * dt, gun.turn * dt);
    if (f.shot > 0 || Math.abs(off) > .1) continue;
    f.shot = gun.every[0] + Math.random() * (gun.every[1] - gun.every[0]); f.kick = .16;
    salvo({ x: f.x + Math.cos(f.yaw) * 1.8, y: f.y + Math.sin(f.yaw) * 1.8 }, gun, o, 1.2, battle.aim[t], null, t, .4); hear('cannon', f.x, f.y);
  }
}

/* ---------- the computer ---------- */
const FLEET = ['destroyer', 'boat', 'cruiser', 'sub', 'destroyer', 'battleship', 'cruiser', 'boat', 'flattop', 'destroyer', 'cruiser'];
const QUICK = { boat: .85, sub: .3, destroyer: .75, cruiser: .5, battleship: .4, flattop: .35, lander: .5 }; // how often each gets out of the way of a torpedo
const worthOf = s => (({ boat: 1, sub: 1.5, destroyer: 2.2, cruiser: 4.6, battleship: 9, flattop: 5, lander: .6 })[s.type] ?? .7) * (.35 + .65 * (!isShip(s) ? 1 : s.ghost ? s.men[0].hp / hullOf(s.type, s.team).hp : healthOf(s)));
function thinkSea(t, dt) {
  const own = squads.filter(s => s.team === t && s.men.length && (!chart.beach || isShip(s) && s.type !== 'lander')), foes = knownFoes(t);
  dodgeTorpedoes(t, own, dt);
  if (!battle.lesson) { robotStrike(t, own, foes, dt); robotSeaPlane(t, own, foes, dt); }
  if (!chart.beach && !queues[t].length && (tick[t] += dt) > .7) {
    tick[t] = 0;
    const have = {}; for (const s of own) have[s.type] = (have[s.type] || 0) + 1;
    const w = sea(), gone = (w.gone ||= [{}, {}])[t]; for (const b in SHIPS) { if ((have[b] || 0) < (w.had?.[t][b] || 0)) gone[b] = battle.time; } // what was lost a moment ago is not sent straight after it
    (w.had ||= [{}, {}])[t] = { ...have };
    let want = FLEET.find(b => (have[b] = (have[b] || 0) - 1) < 0 && !whyNoShip(t, b) && !(b === 'boat' && battle.time - (gone.boat ?? -99) < 50));
    if (foes.some(o => o.type === 'sub') && !own.some(s => s.type === 'destroyer')) want = 'destroyer';
    if (stock[t].fuel > 45 && own.length > 2 && own.some(s => s.type === 'cruiser')) { // saves up for a big one, now this kind and now that
      const big = (w.big ||= [0, 1].map(() => Math.random() < .5 ? 'battleship' : 'flattop'))[t], other = big === 'flattop' ? 'battleship' : 'flattop';
      if (!whyNoShip(t, big)) want = big; else if (!whyNoShip(t, other)) { want = other; w.big[t] = other; }
    }
    const cost = want && termsOf(t, want), wait = want === 'battleship' || want === 'flattop' ? 95 : 25;
    if (want && stock[t].fuel < cost.fuel - wait) want = !own.length || stock[t].manpower > 420 && own.length < 5 ? stock[t].fuel > 14 && !own.some(s => s.type === 'destroyer') ? 'destroyer' : battle.time - (gone.boat ?? -99) > 40 ? 'boat' : null : null; // does not sit on its hands for lack of fuel
    if (want) buy(t, want);
  }
  for (const s of own) {
    if ((s.think -= dt) > 0) continue;
    s.think = .9 + Math.random() * .7;
    const m = s.men[0], frac = healthOf(s), wet = waterIn(m);
    if (s.home) { if (atBase(s) && frac > .92 && wet < .05 && m.sea.guns.every(g => g.out <= 0)) s.home = false; else { if (s.state === 'hold' && !atBase(s)) orderRetreat(s); continue; } }
    if (!atBase(s) && (frac < (s.type === 'boat' ? .4 : .33) || wet > .33)) { orderRetreat(s); continue; }
    if (atBase(s) && s.state === 'hold' && !s.target && battle.time > 40 && !chart.beach) { // nobody sails alone against a fleet
      const here = own.filter(o => atBase(o) && !o.home), force = here.reduce((a, o) => a + worthOf(o), 0), out = own.filter(o => !atBase(o)).reduce((a, o) => a + worthOf(o), 0), foe = foes.reduce((a, o) => a + worthOf(o), 0);
      if (force + out < foe * .8 && here.length < 4 && (s.waited = (s.waited || 0) + 1) < 28) continue;
    }
    s.waited = 0;
    if (robotDeck(s, own, foes)) continue; // flattop.js
    if (chart.beach && robotEscort(s, foes)) continue; // landing.js
    const reach = armsOf(s).range + (s.type === 'boat' ? 6 : 4), near = foes.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < reach), seenNow = near.filter(o => !o.ghost && spotted(o, t));
    const ours = own.filter(o => !o.home && Math.hypot(o.x - s.x, o.y - s.y) < 16).reduce((a, o) => a + worthOf(o), 0), theirs = near.reduce((a, o) => a + worthOf(o), 0);
    if (theirs > ours * 1.9 && s.hitAgo < 4 && !atBase(s) && nearPoint(s, BASES[t][0] === undefined ? s : { x: BASES[t][0], y: BASES[t][1] }, 60) && Math.random() < .35) { orderRetreat(s); s.home = Math.random() < .6; continue; }
    const suits = o => (s.type === 'sub' ? { sub: -9, boat: -6, destroyer: -2, cruiser: 4, battleship: 7, flattop: 8, lander: 0 } : s.type === 'boat' ? { sub: 1, boat: 1, destroyer: m.sea.load <= 0 ? 0 : -9, cruiser: m.sea.load <= 0 ? 4 : -9, battleship: m.sea.load <= 0 ? 5 : -9, flattop: m.sea.load <= 0 ? 7 : 1, lander: 4 } : s.type === 'destroyer' ? { sub: 6, boat: 3, destroyer: 2, cruiser: 0, battleship: -1, flattop: 4, lander: 5 } : { sub: -20, boat: 0, destroyer: 2, cruiser: 3, battleship: s.type === 'battleship' ? 4 : 1, flattop: 4, lander: 2 })[o.type] ?? -4;
    if (seenNow.length && (ours > theirs * .55 || m.sea.load <= 0 && SHIPS[s.type].tubes)) {
      const prey = seenNow.map(o => [o, suits(o) - Math.hypot(o.x - s.x, o.y - s.y) * .3 + (1 - o.men[0].hp / o.men[0].max) * 4 + (o === s.target ? 2 : 0)]).filter(q => q[1] > (s.type === 'boat' ? -5 : -12) && (canReach(m, q[0].x, q[0].y) || Math.hypot(q[0].x - s.x, q[0].y - s.y) < armsOf(s).range * .9)).sort((a, b) => b[1] - a[1])[0];
      if (prey) { if (s.target !== prey[0]) { m.moving = false; m.field = null; s.state = 'hold'; orderAttack(s, prey[0]); } continue; }
    }
    if (s.target) continue;
    if (armsOf(s).range > 20 && !s.siege && Math.random() < .25) { // a rig or a gun of the other side within reach
      const o = [...sea().rigs, ...sea().forts].find(o => o.hp > 0 && POINTS[o.point].owner === 1 - t && nearPoint(s, o, armsOf(s).range + 2) && !own.some(q => nearPoint(q, o, NAVY.rig.blast + 1)));
      if (o) { s.siege = o; s.state = 'hold'; m.moving = false; m.field = null; continue; }
    }
    if (s.siege) continue;
    if (s.type !== 'sub' && Math.random() < .3) { const b = sea().boats.filter(b => battle.time > b.at && Math.hypot(b.x - s.x, b.y - s.y) < 9)[0]; if (b && !near.length) { sendTo(s, b.x, b.y, s.face); s.plan = null; continue; } }
    if (s.state === 'move' && Math.random() < .85) continue;
    const on = s.plan;
    if (on && nearPoint(s, on, MATCH.radius) && (on.owner !== t || on.hold < 1) && !on.fight) continue;
    let best = null, top = -1e9;
    for (const p of POINTS) {
      if (p.kind === 'base' || !canReach(m, p.x, p.y)) continue;
      const guard = foes.filter(o => nearPoint(o, p, 11)).reduce((a, o) => a + worthOf(o), 0), friends = own.filter(o => o !== s && o.plan === p && !o.home).reduce((a, o) => a + worthOf(o), 0);
      let v = p.owner === t ? p.kind === 'victory' ? guard ? 5 : 2.2 : guard ? 1.5 : -2 : p.kind === 'victory' ? 6.4 : p.kind === 'fuel' ? 5.4 : 3.4;
      v += -Math.hypot(p.x - s.x, p.y - s.y) * .07 - friends * (p.kind === 'victory' ? .38 : .9) - Math.max(0, guard - friends - worthOf(s)) * .5 + (p === on ? .8 : 0) + Math.random() * 1.1;
      if (SHIPS[s.type].deep && p.kind !== 'victory') v -= 1.6;
      if (v > top) { top = v; best = p; }
    }
    if (best && (best !== on || !nearPoint(s, best, MATCH.radius * .8))) { s.plan = best; const a = Math.random() * 6.283, r = Math.random() * 2.2; sendTo(s, clamp(best.x + Math.cos(a) * r, -31, 31), clamp(best.y + Math.sin(a) * r, -31, 31), chart.front[t] + (Math.random() < .5 ? 1.3 : -1.3)); }
  }
}
function robotSeaPlane(t, own, foes, dt) { // looks over the middle now and then when nothing is known
  const w = sea(); w.plane ||= [40, 40];
  if ((w.plane[t] -= dt) > 0) return;
  w.plane[t] = 12;
  if (foes.length > 1 || whyNoCall(t, 'scout') || stock[t].fuel < 40) return;
  const p = POINTS.filter(p => p.kind === 'victory' && p.owner !== t)[0]; if (p && callSupport(t, 'scout', p.x, p.y)) w.plane[t] = 50;
}
function dodgeTorpedoes(t, own, dt) { // turn along the track of whatever comes, once the lookout has seen it
  for (const p of sea().torpedoes) {
    if (p.team === t) continue;
    for (const s of own) {
      const m = s.men[0], h = SHIPS[s.type], dx = m.x - p.x, dy = m.y - p.y, along = dx * Math.cos(p.yaw) + dy * Math.sin(p.yaw), aside = Math.abs(dy * Math.cos(p.yaw) - dx * Math.sin(p.yaw));
      if (along < 0 || along > 12.5 || aside > h.long * .6 + 1 || p.seen.includes(s.id)) continue;
      p.seen.push(s.id);
      if (Math.random() > QUICK[s.type] * battle.aim[t]) continue;
      const with1 = turnBy(m.yaw, p.yaw), back = turnBy(m.yaw, p.yaw + Math.PI);
      m.sea.evade = { yaw: m.yaw + (Math.abs(with1) < Math.abs(back) ? with1 : back), until: battle.time + Math.min(4, along / NAVY.torpedo.speed + .6) };
    }
  }
}

/* ---------- sounds ---------- */
LOUD.splash = [.34, .06]; LOUD.launch = [.4, .1]; LOUD.hull = [.5, .4]; LOUD.heavygun = [1, .08];
RECIPES.splash = [3, () => { const f = filter(), g = filter(), hz = 700 + Math.random() * 500; return wave(1.1, t => f.push(hiss(), slope(2600, hz, t, .12), .8).band * Math.min(1, t / .02) * Math.exp(-t / .3) * 1.4 + g.push(hiss(), 260).low * Math.exp(-t / .12) * 2); }];
RECIPES.launch = [2, () => { const f = filter(), s = turning(); return wave(1.2, t => f.push(hiss(), slope(1800, 380, t, .16)).low * Math.exp(-t / .22) * 2 + s(110 + 40 * Math.exp(-t / .2)) * .25 * Math.min(1, t / .1) * Math.exp(-t / .5)); }];
RECIPES.hull = [2, () => { const a = turning(), b = turning(), f = filter(), k = 1 + Math.random() * .3; return wave(2.8, t => { const bend = 70 * k + 22 * Math.sin(t * 2.1) + 10 * Math.sin(t * 7.7), v = Math.min(1, t / .25) * Math.exp(-t / 1.1); return Math.tanh((a(bend) + b(bend * 2.76) * .5) * v * 1.2 + f.push(hiss(), 300 + 200 * Math.sin(t * 3), 3).band * v * 1.4); }); }]; // steel groaning
RECIPES.heavygun = [2, () => boom({ time: 1.9, body: .3, from: 1500, low: 120, sub: 70, debris: 0 })];
todo.push('splash', 'launch', 'hull', 'heavygun');
saveKnown('SHIPS', () => SHIPS);
