// Fighting inside a building: the rules of every map made by indoorMap() (maps-indoor.js), the same for both sides.
//   doors     a closed door stops eyes and bullets, not feet. It opens for anybody close by, falls shut a little later, and an explosion beside it tears it out for good
//   walls     explosions wear the inner walls down. A charge (폭약, one of the field works) opens a gap at once and stuns whoever is behind
//   blasts    no explosion reaches past a wall that still stands
//   flags     only men in the same room as a flag, or with an open line to it, take or hold it
//   no sky    nothing comes from above: no planes, shells, parachutes or weather. Smoke is thrown by hand, and a commander whose own call needs the sky leads with his voice
//   on foot   no vehicles, mortars, anti-tank guns or rocket teams
// What a match changes is plain data in battle.doors and battle.charges, so it is saved with it. The grid of closed doors, `shut`, is worked out from it.
'use strict';
const INDOOR = {
  door: { near: 1.5, stay: 3.5, look: .1, torn: 14, reach: .8 },  // how close a man opens it, seconds it stays open, seconds between two looks, wreck that tears it out, how far past it an explosion still does
  out: ['tank', 'heavy', 'scout', 'carrier', 'mortar', 'at', 'rocket'],
  own: { drop: 'rush', repair: 'rush', creep: 'stand', rush: 'rush', stand: 'stand', dive: 'stand', muster: 'muster', focus: 'focus', burn: 'rush', volley: 'stand', dread: 'dread', surge: 'rush', reserve: 'muster', cloak: 'cloak', stalk: 'stand', night: 'dread', salvage: 'rush', raid: 'muster', tunnel: 'muster', snare: 'stand', oath: 'oath', broadside: 'dread', jam: 'focus', decoy: 'stand' }, // what each commander's call is indoors
  calls: ['smoke'],
  build: { // what each style raises, in this order, in place of `build` in styles.js
    plain: ['rifle', 'mg', 'assault', 'rifle', 'flamer', 'rifle', 'assault', 'medic', 'mg', 'rifle'],
    rush: ['rifle', 'assault', 'assault', 'rifle', 'flamer', 'assault', 'rifle', 'mg', 'assault', 'medic'],
    hold: ['rifle', 'mg', 'rifle', 'mg', 'rifle', 'assault', 'sniper', 'medic', 'rifle', 'flamer'],
    armour: ['rifle', 'assault', 'flamer', 'rifle', 'mg', 'assault', 'flamer', 'rifle', 'medic', 'rifle'], // no armour in here: fire in its place
  },
  breach: { fuse: 3, walk: 34, room: 9, wait: [28, 50], spare: 20 }, // seconds until it goes off; the computer: longest way to the wall, how near the flag, seconds between two tries of a squad, manpower kept
};
FORT.charge = { name: '폭약', manpower: 30, fuel: 5, time: 4, wide: 1.8, deep: .5, most: 2 };
WEAPONS.charge = { blast: 4.6, soft: 78, pierce: 0, wreck: 70, fear: 95, size: 1.5 };
Object.assign(COVER.tough, { partition: 340 });
COVER_TONES.partition = [[228, 216, 190], [178, 112, 86], RUBBLE];
for (const kind of ['shelf', 'desk', 'table', 'counter', 'barricade', 'bench', 'sofa', 'kiosk']) COVER_TONES[kind] = [WOOD, [104, 72, 56], [236, 230, 210]];
COVER_TONES.cabinet = [[138, 146, 146], DARK, [236, 230, 210]]; COVER_TONES.plant = [LEAF_DEEP, LEAF_MID];
LOUD.door = [.16, .06];
RECIPES.door = [2, () => { const f = filter(), g = filter(), s = turning(); return wave(.42, t => f.push(hiss(), 340).low * (Math.exp(-t / .03) + (t > .2 ? Math.exp(-(t - .2) / .04) * .8 : 0)) * 2.2 + g.push(s(slope(210, 330, t, .2)), 900, 4).band * .12 * Math.min(1, t / .05) * Math.exp(-t / .12)); }]; // a latch, a hinge, and wood against the stop
todo.push('door');

const shut = new Uint8Array(NAV * NAV); // cells behind which nothing is seen: closed doors. Read by lookFrom(), clearShot() and firstWall()
const doorsNow = () => battle.doors || (battle.doors = chart.doors.map(d => ({ open: d.arch, gone: d.arch, until: 0 })));
const doorCells = new WeakMap();
function cellsOfDoor(d) {
  let list = doorCells.get(d);
  if (!list) { list = []; for (let y = d.rect[1] + .25; y < d.rect[3]; y += .5) for (let x = d.rect[0] + .25; x < d.rect[2]; x += .5) list.push(cellAt(x, y)); doorCells.set(d, list); }
  return list;
}
function layDoors() { // the grid from the data: at the start of a match, on another map and in a loaded match
  shut.fill(0);
  if (chart.indoor) doorsNow().forEach((d, k) => { if (!d.open) for (const c of cellsOfDoor(chart.doors[k])) shut[c] = 1; });
}
function setDoor(k, open, gone = false) {
  const d = doorsNow()[k], at = chart.doors[k];
  if (gone) d.gone = true;
  if (d.open === open) return;
  d.open = open; for (const c of cellsOfDoor(at)) shut[c] = open ? 0 : 1;
  if (!gone) hear('door', at.x, at.y);
}
const gapToDoor = (d, x, y) => Math.hypot(Math.max(d.rect[0] - x, 0, x - d.rect[2]), Math.max(d.rect[1] - y, 0, y - d.rect[3]));
function stepIndoor(dt) { // from stepTerrain()
  const rule = INDOOR.door, now = doorsNow();
  if ((battle.doorLook = (battle.doorLook || 0) - dt) < 0) {
    battle.doorLook = rule.look;
    for (let k = 0; k < now.length; k++) {
      const d = now[k], at = chart.doors[k];
      if (d.gone) continue;
      if (men.some(m => Math.abs(m.x - at.x) < 4 && Math.abs(m.y - at.y) < 4 && gapToDoor(at, m.x, m.y) < rule.near - .5)) { d.until = battle.time + rule.stay; setDoor(k, true); }
      else if (d.open && battle.time > d.until) setDoor(k, false);
    }
  }
  if (battle.charges?.length) stepCharges(dt);
}
savePart('doors', () => 0, layDoors);
addEventListener('mapchange', () => { shut.fill(0); doorView = []; document.body.classList.toggle('indoors', !!chart.indoor); }); // newBattle() lays the doors of the new map

/* ---------- walls between two spots ---------- */
function walled(ax, ay, bx, by, doors = false) { // does a wall stand between them? doors: a closed one counts too. The ends themselves do not
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / .3);
  for (let k = 1; k < n; k++) { const c = cellAt(lerp(ax, bx, k / n), lerp(ay, by, k / n)); if (nav[c] === 2 || (doors && shut[c])) return true; }
  return false;
}
const sameRoom = (m, p) => !chart.indoor || !walled(m.x, m.y, p.x, p.y, true);                 // from standsAt(): may he take this flag?
const blastStops = (b, m) => !!chart.indoor && walled(b.x, b.y, m.x, m.y, true);              // from burst()
function doorBlast(b) { // from burst(), before anybody is hurt: the door is gone and the blast goes on through it
  if (!chart.indoor || b.w.wreck < INDOOR.door.torn) return;
  doorsNow().forEach((d, k) => { if (!d.gone && gapToDoor(chart.doors[k], b.x, b.y) < INDOOR.door.reach) { setDoor(k, true, true); hear('snap', chart.doors[k].x, chart.doors[k].y); splinter(chart.doors[k], b); } });
}
function splinter(d, from) { // only for the eye
  if (!shownAt(d.x, d.y)) return;
  sameBattle();
  const tones = [WOOD, [104, 72, 56]].flatMap(c => [rampOf(c)[2], rampOf(c)[3]]);
  for (let k = 0; k < 16; k++) throwBrick(lerp(d.rect[0], d.rect[2], hash(k, 1)), lerp(d.rect[1], d.rect[3], hash(k, 2)), .2 + hash(k, 3) * 1.3, tones, .8, 0, from);
}
function wallEdges(grid) { // from wholeWalls(): indoors every wall hangs together, so only the far half of what is seen is added, not the whole building
  const next = [];
  for (let c = NAV; c < NAV * NAV - NAV; c++) if (!grid[c] && nav[c] === 2 && (grid[c - 1] && nav[c - 1] === 2 || grid[c + 1] && nav[c + 1] === 2 || grid[c - NAV] && nav[c - NAV] === 2 || grid[c + NAV] && nav[c + NAV] === 2)) next.push(c);
  for (const c of next) grid[c] = 1;
}

/* ---------- charges ---------- */
const partitionAt = (x, y, near = .3) => { let best = null, least = near; for (const t of things) if (t.kind === 'partition' && t.stage < 2) { const d = coverGap(t, x, y); if (d < least) { least = d; best = t; } } return best; };
const acrossWall = t => t.core[2] - t.core[0] > t.core[3] - t.core[1] ? Math.PI / 2 : 0; // the way through it
function chargeSide(t, face) { // where the squad stands to set it, or null when there is no room
  const c = middle(t), x = c.x - Math.cos(face) * 1.5, y = c.y - Math.sin(face) * 1.5;
  return nav[cellAt(x, y)] || shut[cellAt(x, y)] ? null : [x, y];
}
function whyNotCharge(w) { // from whyNotSite(): puts it straight onto the wall too
  const t = partitionAt(w.x, w.y, .9);
  if (!t) return '안쪽 벽에만 붙일 수 있습니다';
  const c = middle(t), a = acrossWall(t);
  w.x = c.x; w.y = c.y; w.face = Math.cos(w.face - a) >= 0 ? a : a - Math.PI;
  if ((battle.charges || []).some(q => Math.hypot(q.x - w.x, q.y - w.y) < 1) || fort().sites.some(o => o !== w && o.kind === 'charge' && o.team === w.team && Math.hypot(o.x - w.x, o.y - w.y) < 1)) return '이미 폭약을 붙이는 벽입니다';
  return chargeSide(t, w.face) ? '' : '벽 앞에 설 자리가 없습니다';
}
let chargeWay = { key: '' }; // the last answer, for the outline under the pointer
function aimCharge(s, x, y, flip) { // from siteNow(): the wall under the pointer, from the side the squad has the shorter way to
  const t = partitionAt(x, y, 2.4);
  if (!t) return { x, y, face: s.face };
  const c = middle(t), a = acrossWall(t), key = [s.id, cellAt(s.x, s.y), t.id].join();
  if (chargeWay.key !== key) { const field = distanceField(...freeNear(s.x, s.y), -1), far = f => { const p = chargeSide(t, f); return p ? field[cellAt(...p)] : 65536; }; chargeWay = { key, face: far(a) <= far(a - Math.PI) ? a : a - Math.PI }; }
  return { x: c.x, y: c.y, face: chargeWay.face + (flip ? Math.PI : 0) };
}
function armCharge(w) { // from settle(): the site is done, the fuse burns
  (battle.charges ||= []).push({ x: w.x, y: w.y, face: w.face, team: w.team, by: w.by, left: INDOOR.breach.fuse });
  hear('click', w.x, w.y);
  if (w.team === me) tell(`폭약 설치 완료. ${INDOOR.breach.fuse}초 뒤에 터집니다`);
  else if (squads.some(s => s.team === me && s.men.length && Math.hypot(s.x - w.x, s.y - w.y) < 7)) { hear('alarm'); tell('벽 너머에서 폭약을 붙이는 소리가 납니다'); }
}
function backFrom(s, w) { // and the squad steps aside, out of the line of the gap
  const [x, y] = along(w, 0, -1.6), side = [3.2, -3.2].map(a => along(w, a, -1.8)).find(p => !nav[cellAt(...p)] && !walled(x, y, ...p));
  sendTo(s, ...(side || [x, y]), w.face, false);
}
function stepCharges(dt) {
  for (const q of battle.charges.slice()) {
    if ((q.left -= dt) > 0) continue;
    battle.charges.splice(battle.charges.indexOf(q), 1);
    const t = partitionAt(q.x, q.y);
    if (t) { t.worn = coverLimit(t); coverChange([[t, 2]], { x: q.x - Math.cos(q.face), y: q.y - Math.sin(q.face) }, 1.4); }
    burst({ x: q.x, y: q.y, team: q.team, by: q.by, w: WEAPONS.charge, from: [q.x - Math.cos(q.face) * 2, q.y - Math.sin(q.face) * 2] });
    shakeFrom(q.x, q.y, .5); reroute(q, -1);
  }
}

/* ---------- what cannot come in ---------- */
const tooBig = type => !!chart.indoor && INDOOR.out.includes(type);
const indoorCalls = t => { const b = bossOf(t); return b ? [INDOOR.own[b.call], ...INDOOR.calls] : INDOOR.calls; }; // from callsOf()
const indoorSwap = { tank: 'assault', heavy: 'assault', mortar: 'mg', at: 'mg', rocket: 'rifle', scout: 'rifle', carrier: 'rifle' }; // who comes in their place where a mode names its squads
const inRooms = type => tooBig(type) ? indoorSwap[type] : type;
{
  const plain = whyNot, dig = whyNotDig, gear = whyNotGear;
  whyNot = (t, type) => tooBig(type) ? '실내에는 들어올 수 없습니다' : plain(t, type);
  whyNotDig = (t, kind) => chart.indoor && kind === 'bunker' ? '실내에는 벙커를 지을 수 없습니다' : !chart.indoor && kind === 'charge' ? '폭약은 실내 전장에서만 씁니다' : dig(t, kind);
  whyNotGear = (s, kind) => chart.indoor && kind === 'tube' ? '실내에는 전차가 없어 쓸 일이 없습니다' : gear(s, kind);
}

/* ---------- the computer ---------- */
function robotRaiseIndoors(t, own) { // from think(): the first kind of squad its list is short of
  const have = {}; for (const s of own) have[s.type] = (have[s.type] || 0) + 1;
  let want = (INDOOR.build[battle.style?.[t]] || INDOOR.build.plain).find(b => (have[b] = (have[b] || 0) - 1) < 0);
  if (!want) return;
  const u = termsOf(t, want), hurt = own.some(s => atBase(s) && s.men.length < s.size);
  if (u.fuel > stock[t].fuel + 8) want = own.filter(s => s.type === 'rifle').length < 5 ? 'rifle' : 'mg';
  if (!hurt || stock[t].manpower > termsOf(t, want).manpower + 60) buy(t, want);
}
function robotBreach(s, p) { // from march(): not through the door they are waiting behind, but through the wall beside it. True when it goes to set a charge
  const t = s.team, rule = INDOOR.breach;
  if (!chart.indoor || !digs(s) || s.men.length < 3 || s.target || s.hitAgo < 4 || p.owner === t || p.kind === 'base' && !battle.drive[t] || (s.breachAt || 0) > battle.time) return false;
  if (whyNotDig(t, 'charge') || stock[t].manpower < FORT.charge.manpower + rule.spare || !knownFoes(t).some(o => nearPoint(o, p, rule.room))) return false;
  s.breachAt = battle.time + rule.wait[0] + Math.random() * (rule.wait[1] - rule.wait[0]);
  const field = distanceField(...freeNear(s.x, s.y), -1, rule.walk * 12);
  let best = null, least = 1e9;
  for (const q of things) {
    if (q.kind !== 'partition' || q.stage > 1) continue;
    const c = middle(q), a = acrossWall(q);
    if (Math.hypot(c.x - p.x, c.y - p.y) > rule.room) continue;
    for (const face of [a, a - Math.PI]) {
      const near = chargeSide(q, face), far = chargeSide(q, face + Math.PI);
      if (!near || !far || field[cellAt(...near)] === 65535 || walled(...far, p.x, p.y) || !walled(...near, p.x, p.y, true)) continue; // from outside, into the room of the flag
      if (chart.doors.some(d => gapToDoor(d, c.x, c.y) < 1.6)) continue; // beside the door they would only meet the same guns
      const v = field[cellAt(...near)] + Math.random() * 60;
      if (v < least) { least = v; best = { ...c, face }; }
    }
  }
  if (!best || !orderDig(s, 'charge', best.x, best.y, best.face)) return false;
  s.plan = p;
  return true;
}

/* ---------- the picture ---------- */
const doorArt = new WeakMap();
function doorPicture(d, open) { // both halves, drawn once like any other thing on the map; swung open they stand against the ends of the wall
  let art = doorArt.get(d);
  if (!art) doorArt.set(d, art = [false, true].map(swung => ({ rect: [d.rect[0] - 1, d.rect[1] - 1, d.rect[2] + 1, d.rect[3] + 1], height: 2, stages: [], draw: () => {
    const leaf = [122, 78, 54], panel = [98, 62, 48], half = d.wide / 2, top = WALL.high - .12;
    for (const s of [-1, 1]) for (let a = 0; a <= half; a += STEP) for (let z = 0; z <= top; z += STEP) {
      const deep = a > .16 && a < half - .16 && (z > .2 && z < .72 || z > .9 && z < top - .15), knob = a > half - .2 && a < half - .08 && z > .76 && z < .88;
      const c = knob ? rampOf([214, 174, 92])[4] : rampOf(deep ? panel : leaf);
      for (const w of [0, .1]) {
        const u = swung ? s * (half - w) : s * (half - a), v = swung ? .4 + a : w; // along the wall, across it
        const [x, y] = d.along ? [d.x + u, d.y + v] : [d.x + v, d.y + u], facing = d.along !== swung;
        plot(x, y, z, knob ? c : z > top - .06 ? c[4] : c[facing ? 3 : 2]);
      }
    }
  } })));
  return pictureOf(art[open ? 1 : 0], 0);
}
let doorView = []; // what the player saw last; a door that moves out of sight gives nobody away
function drawIndoors(left, top) {
  const now = doorsNow();
  chart.doors.forEach((d, k) => {
    if (d.arch) return;
    const beside = d.along ? shownAt(d.x, d.y - 1) || shownAt(d.x, d.y + 1) : shownAt(d.x - 1, d.y) || shownAt(d.x + 1, d.y);
    if (beside || doorView[k] === undefined) doorView[k] = now[k].gone ? 2 : now[k].open ? 1 : 0;
    if (doorView[k] === 2) return;
    const p = doorPicture(d, doorView[k] === 1);
    for (let n = 0; n < p.i.length; n++) {
      const x = p.i[n] % MAP_W - left, y = (p.i[n] / MAP_W | 0) - top;
      if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
      const i = y * VW + x;
      if (p.d[n] > vz[i]) { vz[i] = p.d[n]; view[i] = p.c[n]; }
    }
  });
  for (const q of battle.charges || []) { // a packet on the wall with a light that blinks faster and faster
    if (q.team !== me && !shownAt(q.x - Math.cos(q.face), q.y - Math.sin(q.face)) && !allSeen()) continue;
    const p = project(q.x - Math.cos(q.face) * .7, q.y - Math.sin(q.face) * .7, 1), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, lit = Math.sin(18 / (q.left + .35)) > 0, over = Math.cos(q.face) + Math.sin(q.face) > 0 ? 3 : .5; // on the far side of a wall it shows above it
    for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const rim = Math.abs(j) === 3 || Math.abs(i) === 4; dot(sx + i, sy + j, p.d + over, rim ? INK : rgb(196, 160, 96)); }
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 1; i++) dot(sx + i, sy + j, p.d + over + .1, lit ? RED : INK);
  }
}
