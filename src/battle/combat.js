// Squads, orders, directional cover, suppression, gun arcs, shells, tanks, collapsing houses and retreat.
// Distances are world units (a soldier is about 2.4 tall). All balance numbers are in RULES and WEAPONS.
'use strict';
const RULES = {
  hp: 100, speed: 2.5, retreatSpeed: 1.75, retreatDamage: .3,
  hit: [1.3, 1, .5, .22, .2],       // chance to hit on: road or water, open ground, light cover, heavy cover, inside a building
  fear: [1.2, 1, .8, .58, .5],         // suppression taken in the same places
  suppressed: 50, pinned: 85, calm: 3, calmRested: 11, rest: 1.6,
  slow: .42, slowPinned: .14, aimSuppressed: .5, aimPinned: .18,
  reinforceEvery: 2.4,
};
const WEAPONS = {
  rifle: { range: 14, near: .5, far: .2, damage: 40, fear: 2, every: [1.3, 2.6], burst: 1 },
  assault: { range: 9, near: .5, far: .16, damage: 25, fear: 1.6, every: [.9, 1.6], burst: 4, gap: .09 },
  mortar: { range: 25, least: 7, every: [5, 6.4], setup: 2, flight: 1.7, high: 11, blast: 2.7, soft: 80, pierce: 45, wreck: 70, fear: 34, scatter: 1.9, size: 1 },
  // soft: damage to men, pierce: to tanks (times ARMOR), wreck: to buildings
  at: { range: 21, every: [3, 3.8], arc: .55, setup: 2.6, blast: 1.2, soft: 45, pierce: 220, wreck: 110, fear: 14, size: .5, speed: 60 },
  tank: { range: 17, every: [3.3, 4.1], blast: 1.9, soft: 72, pierce: 145, wreck: 130, fear: 20, size: .7, speed: 55 },
  coax: { range: 12, near: .15, far: .06, damage: 28, fear: 2, every: [1.8, 2.6], burst: 5, gap: .11 },
  grenade: { reach: 4.6, wait: 7, flight: .7, high: 2, blast: 1.3, soft: 15, pierce: 100, wreck: 30, fear: 6, size: .5 },
  mg: { range: 18.5, near: .17, far: .08, damage: 34, fear: 3.8, every: [1.5, 2.1], burst: 7, gap: .1, arc: .62, setup: 2.4 },
};
// size, cost to raise, cost of one replacement, seconds to raise
const TANK = { hp: 600, speed: 2.9, turn: 1.5, turret: 2.1, armor: [.5, 1, 1.5] }; // front, side, rear
const UNITS = {
  rifle: { name: '소총 분대', size: 5, manpower: 200, fuel: 0, refill: 18, time: 14 },
  mg: { name: '기관총반', size: 3, manpower: 200, fuel: 0, refill: 24, time: 17 },
  assault: { name: '돌격 분대', size: 4, manpower: 220, fuel: 25, refill: 24, time: 16 },
  mortar: { name: '박격포반', size: 3, manpower: 200, fuel: 35, refill: 24, time: 20 },
  at: { name: '대전차포반', size: 3, manpower: 200, fuel: 15, refill: 24, time: 18 },
  tank: { name: '전차', size: 1, room: 6, manpower: 320, fuel: 85, refill: 0, time: 26 },
};
const crewed = type => type === 'mg' || type === 'mortar' || type === 'at';
const BASES = [[-19.5, -1.8], [31, -1.2]];

/* ---------- walking: a distance field per soldier, grown only as far as it needs to go ---------- */
const nearWall = new Uint8Array(NAV * NAV), tankNav = new Uint8Array(NAV * NAV); // tankNav leaves room for the tracks
const cellAt = (x, y) => cellOf(y) * NAV + cellOf(x);
let shortcut = false; // while true, routes do not go out of their way to stay in a trench
const stepHeads = new Int32Array(256), stepAround = [-NAV - 1, -NAV, -NAV + 1, -1, 1, NAV - 1, NAV, NAV + 1], stepSide = [[-1, -NAV], null, [1, -NAV], null, null, [-1, NAV], null, [1, NAV]];
let stepCells = new Int32Array(1 << 16), stepNext = new Int32Array(1 << 16);
function distanceField(sx, sy, from, cap = 1e9, grid = nav) { // cells wait in 256 lists by distance; no single step may cost 256 or more
  const dist = new Uint16Array(NAV * NAV).fill(65535), start = cellAt(sx, sy), onFoot = grid === nav, trench = onFoot && !shortcut ? chart.dug ? TRENCH.heavy : reedy ? FRONT.reeds.heavy : null : null, rough = FORT.rough;
  stepHeads.fill(-1); stepCells[0] = start; stepNext[0] = -1; stepHeads[0] = 0; dist[start] = 0;
  let used = 1, waiting = 1;
  for (let d = 0; waiting && d <= cap; d++) {
    let k = stepHeads[d & 255];
    stepHeads[d & 255] = -1;
    for (; k >= 0; k = stepNext[k]) {
      const c = stepCells[k]; waiting--;
      if (dist[c] !== d) continue;
      if (c === from) cap = Math.min(cap, d + 40); // a margin, in case he is pushed off his line
      for (let q = 0; q < 8; q++) {
        const n = c + stepAround[q];
        if (grid[n]) continue;
        const side = stepSide[q];
        if (side && (grid[c + side[0]] || grid[c + side[1]])) continue;
        const next = d + (side ? 7 : 5) + (onFoot ? rough[nearWall[n]] + (trench ? trench[dug[n]] : 0) : (nav[n] ? 4 : 0) + (nearWall[n] === 3 ? 60 : 0)) + (tall !== null && tall[c] > tall[n] ? Math.min(20, tall[c] - tall[n]) : 0); // uphill is slow
        if (!(next < dist[n])) continue;
        dist[n] = next;
        if (used === stepCells.length) { const a = new Int32Array(used * 2), b = new Int32Array(used * 2); a.set(stepCells); b.set(stepNext); stepCells = a; stepNext = b; }
        stepCells[used] = n; stepNext[used] = stepHeads[next & 255]; stepHeads[next & 255] = used++; waiting++;
      }
    }
  }
  return dist;
}
const reachMark = new Uint8Array(NAV * NAV), reachCells = new Int32Array(NAV * NAV);
function reachable(x, y, grid = nav) { // the cells distanceField() would reach, without the distances; good until the next call
  reachMark.fill(0);
  let used = 1; const start = cellAt(x, y);
  reachCells[0] = start; reachMark[start] = 1;
  for (let k = 0; k < used; k++) {
    const c = reachCells[k];
    const w = !grid[c - 1], e = !grid[c + 1], n = !grid[c - NAV], s = !grid[c + NAV]; // written out for speed: past a corner only where both sides are free
    if (w && !reachMark[c - 1]) { reachMark[c - 1] = 1; reachCells[used++] = c - 1; }
    if (e && !reachMark[c + 1]) { reachMark[c + 1] = 1; reachCells[used++] = c + 1; }
    if (n) {
      const a = c - NAV;
      if (!reachMark[a]) { reachMark[a] = 1; reachCells[used++] = a; }
      if (w && !reachMark[a - 1] && !grid[a - 1]) { reachMark[a - 1] = 1; reachCells[used++] = a - 1; }
      if (e && !reachMark[a + 1] && !grid[a + 1]) { reachMark[a + 1] = 1; reachCells[used++] = a + 1; }
    }
    if (s) {
      const a = c + NAV;
      if (!reachMark[a]) { reachMark[a] = 1; reachCells[used++] = a; }
      if (w && !reachMark[a - 1] && !grid[a - 1]) { reachMark[a - 1] = 1; reachCells[used++] = a - 1; }
      if (e && !reachMark[a + 1] && !grid[a + 1]) { reachMark[a + 1] = 1; reachCells[used++] = a + 1; }
    }
  }
  return reachMark;
}
function freeNear(x, y, grid = nav) {
  for (let r = 0; r < 9; r += .5) for (let a = 0; a < 6.28; a += .5) if (!grid[cellAt(x + Math.cos(a) * r, y + Math.sin(a) * r)]) return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  return [x, y];
}
function straight(m, goal, grid = nav) { // clear with a little shoulder room on both sides
  const dx = goal[0] - m.x, dy = goal[1] - m.y, d = Math.hypot(dx, dy) || 1, sx = -dy / d * .2, sy = dx / d * .2, n = Math.ceil(d / .3);
  for (let k = 1; k <= n; k++) {
    const x = m.x + dx * k / n, y = m.y + dy * k / n, w = k === n ? 0 : 1; // the last step may touch cover
    if (grid[cellAt(x + sx * w, y + sy * w)] || grid[cellAt(x - sx * w, y - sy * w)] || nearWall[cellAt(x, y)] > 1) return false; // nor through wire or known mines
  }
  return true;
}
function downhill(field, x, y, grid = nav) {
  let c = cellAt(x, y), aim = null;
  for (let k = 0; k < 6; k++) {
    let best = field[c], next = -1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = c + dy * NAV + dx;
      if (grid[n] || field[n] >= best || (dx && dy && (grid[c + dx] || grid[c + dy * NAV]))) continue;
      best = field[n]; next = n;
    }
    if (next < 0) break;
    c = next;
    const p = [NAV0 + (c % NAV + .5) * CELL, NAV0 + (Math.floor(c / NAV) + .5) * CELL];
    if (k && !straight({ x, y }, p, grid)) break;
    aim = p;
  }
  if (!aim) return [0, 0];
  const tx = aim[0] - x, ty = aim[1] - y, d = Math.hypot(tx, ty) || 1;
  return [tx / d, ty / d];
}

/* ---------- cover ---------- */
const kindAt = (x, y) => { const p = project(x, y, 0); return map.kinds[clamp(p.sy | 0, 0, MAP_H - 1) * MAP_W + clamp(p.sx | 0, 0, MAP_W - 1)]; };
const freshCraters = [];
const inCrater = (x, y) => freshCraters.some(c => Math.hypot(x - c[0], y - c[1]) < 1.35) || chart.craters.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r * .95);
// trenches and deep mud, on maps that have them (chart.dug)
const TRENCH = {
  storm: 3.5,        // whoever is this close, in the same trench or looking down into it, shoots at men in the open
  outside: .35,      // damage from a blast on the ground above
  mud: .8,           // walking speed in deep mud
  heavy: [2, 0, 3, 3], // extra walking cost: on level ground, in a trench, in deep mud, in a ford; only on a map with trenches.
};
const inTrench = (x, y) => dug[cellAt(x, y)] === 1;
const depthAt = (x, y) => chart.deep ? chart.deep(x, y) : 0;
// 3 heavy, 2 light, 1 open, 0 exposed: only what stands between the man and the shooter counts
function coverFrom(x, y, ax, ay) {
  const dx = ax - x, dy = ay - y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  if (inTrench(x, y)) return d > TRENCH.storm ? 3 : 1;
  let best = 0;
  if (d > 2.2) for (const r of [.45, .85, 1.25]) for (const w of [-.35, 0, .35]) best = Math.max(best, cover[cellAt(x + ux * r - uy * w, y + uy * r + ux * w)]);
  if (best === 2) return 3;
  if (best === 1 || inCrater(x, y)) return 2;
  const kind = kindAt(x, y);
  return kind === KIND_ROAD || kind === KIND_WATER ? 0 : 1;
}
const coverFacing = (x, y, face) => coverFrom(x, y, x + Math.cos(face) * 10, y + Math.sin(face) * 10);
function clearShot(a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .4);
  for (let k = 2; k < n - 1; k++) { const c = cellAt(lerp(a.x, b.x, k / n), lerp(a.y, b.y, k / n)); if (nav[c] === 2 || shut[c]) return false; } // shut: closed doors, indoor.js
  return !overHill(a, b) && !smoked(a, b);
}
// where each man of a squad would stand: the best cover near the point, for that facing
function chooseSlots(squad, cx, cy, face, count) {
  if (armored(squad)) { const [x, y] = freeNear(cx, cy, gridOf(squad.type)); return [[x, y, 1, 0]]; }
  [cx, cy] = freeNear(cx, cy);
  if (chart.indoor) [cx, cy] = [cx, cy].map(v => Math.floor(v / CELL) * CELL + CELL / 2); // with walls all round, one side must not stand closer to them than the other
  const near = distanceField(cx, cy, -1, 48), taken = [], list = [];
  for (const o of squads) if (o !== squad && o.team === squad.team) for (const m of o.men) taken.push(m.goal || [m.x, m.y]);
  for (let y = cy - 3.5; y <= cy + 3.5; y += .5) for (let x = cx - 3.5; x <= cx + 3.5; x += .5) {
    if (near[cellAt(x, y)] === 65535 || nearWall[cellAt(x, y)] > 1 || taken.some(t => Math.hypot(t[0] - x, t[1] - y) < 1)) continue;
    const c = coverFacing(x, y, face), d = Math.hypot(x - cx, y - cy);
    list.push([x, y, c, [-.5, 0, 1.3, 2.9][c] - d * .55 + (tall === null ? 0 : (levelAt(x, y) - levelAt(cx, cy)) * FRONT.high.slot)]);
  }
  list.sort((a, b) => b[3] - a[3]);
  const out = [];
  for (const gap of [1.25, .9, .5]) for (const s of list) {
    if (out.length >= count) break;
    if (out.every(o => Math.hypot(o[0] - s[0], o[1] - s[1]) >= gap)) out.push(s);
  }
  while (out.length < count) out.push([cx, cy, 1, 0]);
  return out;
}

/* ---------- squads and orders ---------- */
let squads = [], men = [], fallen = [], shots = [], puffs = [], shells = [], rounds = [], blasts = [], wrecks = [], lost = [0, 0], battle = { over: null, time: 0 };
let squadId = 0;
let seat = 0; const isOwn = s => s.team === 1 - me || s.seat === undefined || s.seat === seat; // which of two friends on one side this screen belongs to, and whether a squad is his (coop.js). Rules never ask
let me = 0; // the side of whoever looks at this screen: always 0 but for the guest of an online match. Rules never ask for it, only pictures, sounds, words and the player's own orders
const didWin = () => battle.over === (me ? 'lost' : 'won'); // battle.over is told from side 0
function addSquad(team, type, name, x, y, face) {
  const s = { id: squadId++, team, type, name, men: [], fear: 0, hitAgo: 9, state: 'hold', face, x, y, dest: [x, y], setup: 0, refill: 0, target: null, slot: 0, plan: null, think: Math.random() * 1.5, flank: 0, size: unitOf(team, type).size, xp: 0, rank: 0 };
  squads.push(s);
  const slots = chooseSlots(s, x, y, face, s.size);
  for (const p of slots) addMan(s, p[0], p[1]);
  return s;
}
function addMan(s, x, y) {
  const m = { squad: s, team: s.team, look: lookOf(s.team, s.type, s.men.length), vehicle: armored(s), turret: s.face, rolled: 0, coax: 0, prey: null, x, y, yaw: s.face, max: armored(s) ? hullOf(s.type, s.team).hp : unitOf(s.team, s.type).hp || RULES.hp, hp: armored(s) ? hullOf(s.type, s.team).hp : unitOf(s.team, s.type).hp || RULES.hp, goal: null, field: null, gait: Math.random(), pace: .94 + Math.random() * .12, pose: POSE_IDLE, shot: Math.random() * 1.5, recoil: 0, burst: 0, scan: Math.random() * .4, target: null, stuck: 0, moving: false };
  s.men.push(m); men.push(m);
  return m;
}
function sendTo(s, x, y, face, run) {
  leaveHouse(s); climbOut(s); s.enter = null; dropDig(s);
  const slots = chooseSlots(s, x, y, face, s.men.length), free = s.men.slice();
  s.dest = [x, y]; s.face = face; s.state = run ? 'retreat' : 'move'; s.setup = setupOf(s);
  slots.forEach((p, k) => { // the gunner takes the first, best place; the others take whichever is closest
    let pick = 0;
    if (!(crewed(s.type) && k === 0)) free.forEach((m, i) => { if (Math.hypot(m.x - p[0], m.y - p[1]) < Math.hypot(free[pick].x - p[0], free[pick].y - p[1])) pick = i; });
    const m = free.splice(pick, 1)[0];
    m.goal = [p[0], p[1]]; m.field = distanceField(p[0], p[1], cellAt(m.x, m.y), 1e9, gridOf(s.type)); m.moving = true; m.stuck = 0; m.burst = 0;
  });
}
function orderMove(s, x, y, face) { if (s.state === 'retreat') return false; s.target = null; s.siege = null; sendTo(s, x, y, face, false); return true; }
function orderAttack(s, enemy) {
  if (s.state === 'retreat') return false;
  if (s.type === 'sniper' && armored(enemy)) { if (s.team === me) tell('저격총은 전차와 차량에 통하지 않습니다'); return false; }
  if (s.type in CARS && isTank(enemy)) { if (s.team === me) tell(`${nameOf(s.team, s.type)}의 총은 전차에 통하지 않습니다`); return false; }
  if (s.riding) sendTo(s, s.x, s.y, angleTo(s, enemy));
  if (s.inside && Math.hypot(enemy.x - s.x, enemy.y - s.y) > rangeOf(s) + 2) leaveHouse(s);
  s.target = enemy; s.siege = null; s.enter = null; s.board = null; s.chase = 0;
  return true;
}
const canSiege = s => isTank(s) || s.type === 'at' || s.type === 'mortar';
function orderSiege(s, house) { // bring a building down
  if (s.state === 'retreat' || !canSiege(s) || wasted(house) || guestOf(house)?.team === s.team) return false;
  s.siege = house; s.target = null; s.chase = 0;
  return true;
}
const middle = t => !t.rect ? { x: t.x, y: t.y } : ({ x: (t.rect[0] + t.rect[2]) / 2, y: (t.rect[1] + t.rect[3]) / 2 });
const buildingAt = (x, y, pad = .7) => things.find(t => t.hp > 0 && x > t.rect[0] - pad && x < t.rect[2] + pad && y > t.rect[1] - pad && y < t.rect[3] + pad);
function orderRetreat(s) {
  if (s.riding) return orderRetreat(s.riding); // the half-track takes them home
  if (s.state === 'retreat') return false;
  if (s.weary) { if (s.team === me) tell('지친 낙오 분대는 뛰어서 후퇴할 수 없습니다. 이동 명령으로 데려오세요'); return false; } // missions-war.js
  const [x, y] = restOf(s);
  s.target = null; s.siege = null; s.fear = 0; s.plan = null;
  sendTo(s, x + (s.id % 3 - 1) * 2.4 * (s.team ? -1 : 1), y + (s.id % 2 ? 1.8 : -1.8), chart.front[s.team], true);
  return true;
}
const atBase = s => { const [x, y] = restOf(s); return Math.hypot(s.x - x, s.y - y) < 6.5; }; // restOf: the headquarters, or on the beach a landing place (landing.js)
const mood = s => s.state === 'retreat' || armored(s) ? 0 : s.fear >= RULES.pinned ? 2 : s.fear >= RULES.suppressed ? 1 : 0;
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
