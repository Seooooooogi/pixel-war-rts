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
const LINES = { boat: '빠르고 물에 얕게 잠겨 기뢰와 암초를 그냥 지나갑니다. 가까이 붙어 어뢰를 쏩니다', sub: '물속에 숨어 다가가 어뢰를 쏩니다. 구축함이 가까이 오면 들킵니다', destroyer: '두루 쓸모 있는 배입니다. 잠수함을 잡고 기뢰를 치우며 옆으로 어뢰를 쏩니다', cruiser: '멀리서 두 발씩 쏘는 포탑이 셋입니다. 옆으로 서야 모두 쏠 수 있습니다', battleship: '가장 멀리서 세 발씩 쏘고 가장 튼튼합니다. 느리고 어뢰에 약합니다', flattop: '함재기가 보이는 적을 알아서 공격합니다. 뒤에 두고 지키세요. 기울거나 불타면 띄우지 못합니다' };

/* ---------- what sets the ships of each army apart ---------- */
// ships: by type. unit: in place of the same words in UNITS (extra: manpower on top), hull: of those in SHIPS (never long, wide, guns or deep: the pictures and the ways are shared),
//        more: the difference in a few words, for the player
// light, medium, heavy: in place of the same words in DECK_GUNS. torpedo: of those in NAVY.torpedo. wings: of those in WINGS (flattop.js)
// care: times the pumps (pump), how fast a fire goes out (quench), the guns against planes (flak), how far her destroyers hear a submarine (ears) and how far her own submarines are heard (noise)
// boats, subs ...: what the computer builds first is in order. The armies are meant to differ and still win about equally often: measure with rts/balance-tool/sim.js after every change
const FLEETS = {
  allies: {
    line: '싸고 잘 버팁니다. 대공포와 잠수함 탐지가 강하고 물과 불을 빨리 잡지만, 어뢰가 약하고 포의 사거리가 짧습니다',
    light: { every: [2.6, 3.4] }, medium: { every: [4.5, 5.4], range: 20.5 }, heavy: { range: 27, every: [8.6, 10] }, torpedo: { damage: 235, leak: .56 }, wings: { rearm: 11, build: 20 },
    care: { pump: 1.3, quench: 1.6, flak: 1.35, ears: 1.25 },
    ships: {
      destroyer: { unit: { name: '호위 구축함', extra: -10 }, more: '잠수함을 멀리서 찾아내고 대공포가 강합니다' },
      cruiser: { more: '포를 자주 쏘지만 사거리가 조금 짧습니다' },
      battleship: { more: '물과 불을 빨리 잡아 오래 버팁니다' },
      flattop: { more: '돌아온 함재기를 빨리 다시 띄웁니다' },
      boat: { more: '어뢰의 위력이 조금 약합니다' },
      sub: { more: '어뢰의 위력이 조금 약합니다' },
    },
  },
  axis: {
    line: '멀리서 정확하게 쏘고 장갑이 두껍습니다. 잠수함이 잘 들키지 않지만, 큰 배가 비싸고 함재기가 세 대뿐입니다',
    light: { range: 15 }, medium: { range: 22, loose: 1.65 }, heavy: { range: 29.5, loose: 1.9 }, wings: { most: 3 },
    care: { noise: .75 },
    ships: {
      boat: { unit: { name: 'S보트' }, hull: { speed: 4.8 }, more: '가장 빠릅니다' },
      sub: { unit: { name: 'U보트' }, hull: { reload: 21 }, more: '소리가 작아 잘 들키지 않고 어뢰를 빨리 장전합니다' },
      destroyer: { hull: { hp: 610 }, more: '조금 더 튼튼하고 포가 멀리 나갑니다' },
      cruiser: { unit: { extra: 10 }, hull: { hard: [.44, .92, .96] }, more: '조금 비싸지만 장갑이 두껍고 멀리서 정확하게 쏩니다' },
      battleship: { unit: { name: '중장갑 전함', extra: 40, fuel: 150 }, hull: { hp: 2800, speed: 1.65, hard: [.18, .52, .94] }, more: '장갑이 가장 두껍고 멀리 쏩니다. 비싸고 느립니다' },
      flattop: { unit: { name: '경항공모함', extra: -60, fuel: 95 }, more: '값이 싸지만 함재기가 세 대뿐입니다' },
    },
  },
  soviet: {
    line: '어뢰정과 잠수함이 싸고 빨리 나옵니다. 순양함도 빠르지만, 포탄이 넓게 흩어지고 큰 배의 선체가 약합니다',
    light: { damage: 16 }, medium: { every: [4.5, 5.5], loose: 2 }, heavy: { damage: 86, loose: 2.4 }, wings: { rearm: 15 },
    care: {},
    ships: {
      boat: { unit: { name: '쾌속 어뢰정', extra: -15, time: 9 }, hull: { hp: 185, reload: 20 }, more: '싸고 튼튼하며 빨리 나옵니다' },
      sub: { unit: { extra: -20, time: 17 }, more: '값이 싸고 빨리 나옵니다' },
      destroyer: { more: '포탄 한 발이 조금 더 강합니다' },
      cruiser: { unit: { name: '쾌속 순양함' }, hull: { speed: 2.75, hp: 1090 }, more: '빠르고 자주 쏘지만 포탄이 흩어지고 선체가 약합니다' },
      battleship: { unit: { extra: -40, fuel: 125 }, hull: { hp: 2400 }, more: '값이 싸고 한 발이 강하지만 덜 튼튼합니다' },
      flattop: { unit: { extra: -20 }, more: '값이 조금 싸지만 함재기를 다시 띄우는 데 오래 걸립니다' },
    },
  },
  japan: {
    line: '어뢰가 가장 멀리 가고 가장 강합니다. 항공모함에 함재기가 다섯 대 실리지만, 불이 잘 꺼지지 않고 대공포가 약합니다',
    medium: { damage: 36, every: [5.1, 6.1] }, heavy: { damage: 92, every: [9.8, 11.4] }, torpedo: { range: 21, speed: 5.9, damage: 285 }, wings: { most: 5, build: 30, hp: 34 },
    care: { quench: .65, flak: .75, pump: .85 },
    ships: {
      boat: { more: '어뢰가 멀리 가지만 불에 약합니다' },
      sub: { unit: { name: '대형 잠수함', extra: 15 }, hull: { hp: 215, speed: 2.6, reload: 26 }, more: '크고 빠르지만 조금 비싸고 장전이 느립니다' },
      destroyer: { unit: { name: '뇌격 구축함', extra: 10 }, hull: { tubes: 4, reload: 40 }, more: '어뢰 네 발을 한꺼번에 멀리 쏩니다' },
      cruiser: { more: '한 발이 강하지만 천천히 쏩니다' },
      battleship: { unit: { extra: 20 }, more: '포탄 한 발이 가장 강하지만 천천히 쏩니다' },
      flattop: { unit: { extra: 20 }, more: '함재기가 다섯 대입니다. 잃으면 채우는 데 오래 걸립니다' },
    },
  },
};
for (const side in FACTIONS) for (const type in LINES) {
  const own = FLEETS[side]?.ships[type] || {}, best = SHIPS[type].guns.map(g => g[3]).sort((a, b) => DECK_GUNS[b].range - DECK_GUNS[a].range)[0], gun = best && { ...DECK_GUNS[best], ...FLEETS[side]?.[best] };
  FACTIONS[side].units[type] = { ...(own.unit && { unit: own.unit }), ...(own.hull && { hull: own.hull }), arms: gun ? { range: gun.range, every: gun.every } : { range: (FLEETS[side]?.torpedo?.range || NAVY.torpedo.range) * .8 }, line: own.more ? `${LINES[type]}. ${FACTIONS[side].name}: ${own.more}` : LINES[type] };
}
const fleetMix = {};
function fleetPart(t, part, base) { // the whole table with what this side has in place of it, made once
  const side = sideOf(t), kept = fleetMix[side] ||= {};
  return kept[part] ||= { ...base, ...FLEETS[side]?.[part] };
}
const fishOf = t => fleetPart(t, 'torpedo', NAVY.torpedo), careOf = t => fleetPart(t, 'care', CARE), CARE = { pump: 1, quench: 1, flak: 1, ears: 1, noise: 1 };

const atSea = () => !!chart.naval && !plainLand; // plainLand: landing.js
const isShip = s => s.type in SHIPS;
const diving = m => m.squad.type === 'sub' && !nearPoint(m, homeOf(m.team), 7); // a submarine is up only in its own harbour
const waterIn = m => m.sea.water.reduce((a, b) => a + b, 0) / 4;
const listOf = m => { const w = m.sea.water; return (w[1] + w[3] - w[0] - w[2]) * .62; };  // over to starboard, in radians
const trimOf = m => { const w = m.sea.water; return (w[0] + w[1] - w[2] - w[3]) * .2; };   // down by the bow
const gunOf = (g, t) => fleetPart(t, g[3], DECK_GUNS[g[3]]);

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
    for (const g of groundRules()) g.ways?.(reef, grow);
  };
}

/* ---------- what floats on this battlefield ---------- */
function sea() { // belongs to the battle, like battle.air
  if (battle.sea) return battle.sea;
  const s = battle.sea = { shells: [], torpedoes: [], sinking: [], slicks: [], boats: [], splashes: [], id: 0, late: [NAVY.late, NAVY.late], sunk: [0, 0],
    mines: chart.mines.map(([x, y], k) => ({ x, y, x0: x, y0: y, turn: k * 1.7, k })),
    rigs: chart.rigs.map(p => ({ ...p, rig: true, hp: NAVY.rig.hp, back: 0 })),
    forts: chart.forts.map(p => ({ ...p, fort: true, hp: NAVY.fort.hp, down: 0, yaw: Math.atan2(-p.y, -p.x), shot: 3, target: null, kick: 0 })) };
  s.banks = (chart.clear ? [] : chart.banks || [[-13, 2, 1], [13, -2, -1]]).map(([x, y, way]) => ({ x, y, way }));
  for (const b of s.banks) for (let k = 0; k < 4; k++) support().clouds.push({ sea: true, bank: s.banks.indexOf(b), k, x: b.x, y: b.y, r: NAVY.fogbank.radius * (k ? .72 : 1), at: 0, seed: 11 + k * 5 });
  return s;
}
function fitOut(m) { // a new ship
  const h = hullOf(m.squad.type, m.team);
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
    if (told && gunOf(g, m.team).size) tell(`${m.squad.name}: 포탑 하나가 멈췄습니다`);
  });
  if (Math.random() < chance * .75) { if (told && q.fire <= 0) tell(`${m.squad.name}: 불이 났습니다`); q.fire = Math.min(1, q.fire + .3 + heft); }
  if (damage > 60 && !under && m.hp < full * .4 && h.guns.some(g => gunOf(g, m.team).size && Math.abs(g[0] - along * h.long) < .9) && Math.random() < .12) { q.boom = true; damage = m.hp * 2 + 1; } // into the magazine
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
