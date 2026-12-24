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

/* ---------- fire ---------- */
function pickTarget(m) {
  const s = m.squad, w = armsOf(s);
  if (s.gear) { const o = tubeTarget(m); if (o) return o; } // gear.js
  if (s.type === 'mortar') return shellTarget(m);
  if (s.type === 'rocket') return rocketTarget(m);
  if (s.type === 'flamer') return flameTarget(m);
  if (s.type === 'at') return heavyTarget(m, s.face, w.arc);
  let best = null, score = -1e9;
  const range = shotReach(m);
  for (const o of men) {
    if (o.team === m.team || (o.vehicle && (s.type === 'sniper' || isTank(o.squad) || bulletproof(o))) || !spotted(o.squad, m.team) || tangled(o)) continue; // small arms do nothing to a tank, and little to light vehicles
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > range || cloakHolds(s, d)) continue;
    if (s.type === 'mg' && !s.inside && Math.abs(turnBy(s.face, angleTo(m, o))) > w.arc) continue;
    const v = (s.type === 'sniper' ? worth(o, d, coverOf(o, m.x, m.y)) : -d - coverOf(o, m.x, m.y) * 2.5) + (o.squad === s.target ? 12 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 5 : 0) - (o.vehicle ? 9 : 0);
    if (v > score && clearShot(m, o)) { score = v; best = o; }
  }
  return best;
}
function fire(m, o, w = armsOf(m.squad), mz = muzzles[frameOf(m.look, dirOf(m), m.pose)]) {
  const s = m.squad, d = Math.hypot(o.x - m.x, o.y - m.y), t = o.squad;
  const c = coverOf(o, m.x, m.y), scared = mood(s);
  let chance = lerp(w.near, w.far, Math.min(1, d / w.range)) * (w.hit || RULES.hit)[c] * (scared === 2 ? RULES.aimPinned : scared ? RULES.aimSuppressed : 1);
  chance *= aimOf(s) * lurkAim(s) * highAim(m, o);
  if (mood(t)) chance *= .65; // lying flat
  const hit = Math.random() < chance, miss = hit ? .1 : 1.5;
  const hx = o.x + (Math.random() - .5) * miss, hy = o.y + (Math.random() - .5) * miss;
  betray(s);
  const a = project(...feetOf(m), -(m.vehicle || s.inside ? 0 : depthAt(m.x, m.y))), b = project(hx, hy, hit ? .9 : Math.random() * .9);
  shots.push({ x0: Math.round(a.sx) + mz[0], y0: Math.round(a.sy) + mz[1], d0: a.d + mz[2], x1: b.sx, y1: b.sy, d1: b.d, age: 0, long: d / 95 });
  puffs.push({ x: hx, y: hy, age: -d / 95, seed: Math.random() * 99 | 0, hit });
  m.recoil = .1;
  hear(w.sound ? w.sound : w === WEAPONS.coax ? 'coax' : s.type === 'mg' ? 'mg' : s.type === 'assault' ? 'smg' : s.type === 'sniper' ? 'sniper' : 'rifle', m.x, m.y);
  if (!hit) hear('crack', hx, hy, { late: d / 95 });
  // bullets frighten everyone close to where they land
  for (const q of squads) {
    if (q.team === m.team || !q.men.length || q.state === 'retreat' || armored(q) || q.riding) continue;
    if (q !== t && !((s.type === 'mg' || m.vehicle || w.spray) && q.men.some(n => Math.hypot(n.x - hx, n.y - hy) < 2.6))) continue;
    const near = q === t ? o : q.men[0];
    frighten(q, w.fear * RULES.fear[coverOf(near, m.x, m.y)], s); q.hitAgo = 0; q.from = angleTo(near, m);
  }
  if (!hit) return;
  wound(o, w.damage * bulletBite(w, o, m) * (.8 + Math.random() * .4) * (t.state === 'retreat' ? RULES.retreatDamage : 1), s);
  if (o.hp <= 0) kill(o);
}
// mortars lob shells over anything, at squads some friend can see
function shellTarget(m) {
  const s = m.squad, w = armsOf(s);
  let best = null, score = -1e9;
  for (const q of squads) {
    if (q.team === m.team || !q.men.length || q.state === 'retreat' || q.riding) continue;
    const d = Math.hypot(q.x - m.x, q.y - m.y);
    if (d > w.range * highReach(m) || d < w.least || !spotted(q, m.team)) continue;
    if (men.some(f => f.team === m.team && Math.hypot(f.x - q.x, f.y - q.y) < Math.max(3.5, w.blast + 1))) continue;
    const v = (q === s.target ? 20 : 0) + (q.state === 'hold' ? 8 : 0) + (q.type === 'sniper' ? 9 : crewed(q.type) ? 5 : 0) - d * .2;
    if (v > score) { score = v; best = q.men[0]; }
  }
  return best;
}
function lob(m, o) {
  const w = armsOf(m.squad), q = o.squad, at = q ? q.men[Math.random() * q.men.length | 0] || o : o, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * w.scatter * (!q || q.state === 'hold' ? 1 : 1.7) / aimOf(m.squad);
  shells.push({ x0: m.x, y0: m.y, x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, age: 0, team: m.team, by: m.squad, w });
  m.recoil = .25; hear(m.vehicle ? 'cannon' : 'mortar', m.x, m.y); hear('whistle', at.x, at.y, { late: w.flight - .95 });
}
// guns that fire a shell flat: tanks first, then dug-in crews, then riflemen; a tank also fires through houses
function heavyTarget(m, face, arc) {
  const s = m.squad, w = armsOf(s);
  let best = null, score = -1e9;
  for (const o of men) {
    if (o.team === m.team || !spotted(o.squad, m.team)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > w.range * highReach(m) || (arc && Math.abs(turnBy(face, angleTo(m, o))) > arc)) continue;
    let v = -d + (o.vehicle ? (s.type === 'at' ? 40 : 9) : crewed(o.squad.type) || o.squad.type === 'rocket' ? 5 : 0) + (o.squad === s.target ? 14 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 6 : 0);
    if (v <= score) continue;
    if (!clearShot(m, o)) { if (!isTank(s) || d > 15) continue; const wall = firstWall(m, o); if (!wall || !buildingAt(...wall)) continue; v -= 10; if (v <= score) continue; }
    score = v; best = o;
  }
  return best;
}
function firstWall(a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  for (let r = 1.6; r < d; r += .3) { const x = lerp(a.x, b.x, r / d), y = lerp(a.y, b.y, r / d); if (navAt(x, y) === 2 || shut[cellAt(x, y)]) return [x, y]; }
  return null;
}
function shoot(m, o, mz) { // a flat shell: it hits the first wall in its way, or lands at the target
  const s = m.squad, w = armsOf(s), q = o.squad, d = Math.hypot(o.x - m.x, o.y - m.y), moving = q && q.state !== 'hold';
  const sure = Math.random() < (o.vehicle ? .92 - d * .014 : .75 - d * .01) * aimOf(s) * highAim(m, o) * (moving ? .85 : 1), miss = !q ? .6 : sure ? .5 : 3.4;
  let x = o.x + (Math.random() - .5) * miss, y = o.y + (Math.random() - .5) * miss;
  const wall = firstWall(m, { x, y }), struck = sure && o.vehicle && !wall ? o : null;
  if (wall) [x, y] = wall;
  const a = project(m.x, m.y, 0), b = project(x, y, .8), long = Math.hypot(x - m.x, y - m.y) / w.speed;
  shots.push({ x0: Math.round(a.sx) + mz[0], y0: Math.round(a.sy) + mz[1], d0: a.d + mz[2], x1: b.sx, y1: b.sy, d1: b.d + 1, age: 0, long, big: true });
  rounds.push({ x, y, from: [m.x, m.y], left: long, team: m.team, by: s, w, struck });
  betray(s); m.recoil = .2; hear(m.vehicle ? 'cannon' : 'at', m.x, m.y);
}
function dent(o, w, fx, fy, by) { // armour: thick in front, thin behind
  if (o.ship) return shipDent(o, w, fx, fy, by); // landing.js
  const a = Math.abs(turnBy(o.yaw, Math.atan2(fy - o.y, fx - o.x)));
  wound(o, w.pierce * hullOf(o.squad.type, o.team).armor[a < .8 ? 0 : a < 2.2 ? 1 : 2] * (.85 + Math.random() * .3), by);
  o.squad.hitAgo = 0; o.squad.from = Math.atan2(fy - o.y, fx - o.x);
  if (o.hp <= 0) kill(o);
}
function burst(b) { // b: where, whose, which weapon, and the tank it struck, if any
  const w = b.w, [fx, fy] = b.from || [b.x, b.y];
  blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: w.size, high: b.struck ? 1.4 : 0 });
  hear(w.kind === 'at' || w === WEAPONS.grenade || w === WEAPONS.frag || w.kind === 'rocket' ? 'grenade' : 'blast', b.x, b.y, { loud: w.kind === 'tank' ? .75 : 1 }); if (b.struck) hear('clang', b.x, b.y);
  const house = struckHouse(b.x, b.y);
  if (house) { batter(house, w.wreck, b); rattle(house, w, b.team, b.by); }
  shellForts(b); doorBlast(b);
  if (w.size > .6 && !chart.indoor && !house && !navAt(b.x, b.y) && kindAt(b.x, b.y) !== KIND_WATER && !chart.bridge(b.x, b.y)) scorch(b.x, b.y);
  if (w.size >= .6 && onIce(b.x, b.y)) breakIce(b);
  coverBlast(b.x, b.y, w.wreck, w.blast);
  if (b.struck) { if (b.struck.hp > 0) dent(b.struck, w, fx, fy, b.by); }
  for (const q of squads) {
    if (q.team === b.team || !q.men.length || armored(q) || q.inside || q.riding) continue;
    const d = Math.min(...q.men.map(m => Math.hypot(m.x - b.x, m.y - b.y)));
    if (d < w.blast * 1.7 && q.state !== 'retreat' && !(chart.indoor && q.men.every(m => blastStops(b, m)))) { frighten(q, w.fear * (1 - d / (w.blast * 2.2)), b.by); q.hitAgo = 0; if (b.from) q.from = Math.atan2(fy - b.y, fx - b.x); }
  }
  for (const m of men.slice()) {
    if (m.team === b.team || m === b.struck || m.squad.inside) continue;
    const d = Math.hypot(m.x - b.x, m.y - b.y);
    if (m.vehicle) { if (d < 1.7) dent(m, w, fx, fy, b.by); continue; }
    if (d > w.blast || blastStops(b, m)) continue;
    wound(m, w.soft * (1 - d / w.blast * .75) * (.75 + Math.random() * .5) * (m.squad.state === 'retreat' ? RULES.retreatDamage : 1) * (inTrench(m.x, m.y) ? inTrench(b.x, b.y) ? 1 : TRENCH.outside : coverFrom(m.x, m.y, fx, fy) === 3 ? .4 : 1), b.by);
    if (m.hp <= 0) kill(m);
  }
}
function batter(house, damage, spot) { // whole, damaged below two thirds, rubble at zero
  house.hp = Math.max(0, house.hp - damage * (.85 + Math.random() * .3)); house.shaken = battle.time;
  const stage = house.hp <= 0 ? 2 : house.hp < house.full * .66 ? 1 : 0;
  const { x: hx, y: hy } = middle(house);
  if (stage === house.stage) { hear('stone', hx, hy); chipHouse(house, spot); return; }
  hear('collapse', hx, hy, { loud: stage === 2 ? 1 : .45 });
  const old = snapHouse(house);
  setStage(house, stage); breakHouse(house, old, spot);
  const [x0, y0, x1, y1] = house.rect, n = stage === 2 ? 9 : 3;
  for (let k = 0; k < n; k++) blasts.push({ x: lerp(x0, x1, Math.random()), y: lerp(y0, y1, .4 + Math.random() * .6), age: -Math.random() * .3, seed: Math.random() * 99 | 0, size: 1.3, high: 2, dust: true });
  if (stage < 2) return;
  cavedIn(house, spot?.by);
  for (const m of men) if (nav[cellAt(m.x, m.y)]) [m.x, m.y] = freeNear(m.x, m.y);
  if (typeof say === 'function') say(`${josa(house.name, '이', '가')} 무너졌습니다`);
}
function kill(o) {
  const s = o.squad, leaks = torch(o);
  if (!s.men.includes(o)) return;
  o = standIn(o); // boss.js
  s.men.splice(s.men.indexOf(o), 1); men.splice(men.indexOf(o), 1);
  if (o.ship) shipLost(o); // sea.js
  else if (o.vehicle) { if (s.type === 'heavy') heavyLost(s); wrecks.push({ type: s.type, flag: flagOf(s.team), x: o.x, y: o.y, hull: o.yaw, turret: o.turret + .4, at: battle.time }); blasts.push({ x: o.x, y: o.y, age: 0, seed: 7, size: 1.5, high: 1 }); hear('blast', o.x, o.y, { loud: 1.2 }); hear('stone', o.x, o.y, { late: .2 }); }
  else hear('fall', o.x, o.y);
  if (!o.vehicle && !s.inside) fallen.push({ x: o.x, y: o.y, team: o.look, dir: dirOf(o), at: battle.time, who: s.id });
  if (fallen.length > (s.horde ? 110 : 40)) fallen.shift();
  lost[o.team]++;
  if (crewed(s.type) && s.men.length) s.setup = Math.max(s.setup, 1.4); // someone else takes over the gun
  if (o.vehicle) spillOut(s);
  if (leaks) tankBursts(o);
  if (!s.men.length) { s.state = 'gone'; if (typeof say === 'function') !s.horde && say(s.type in SHIPS ? sinkNews(s) : s.team !== me ? `적 ${titled(s)} 전멸` : `${titled(s)} 전멸`); }
}
function turn(m, to, rate) { m.yaw += turnBy(m.yaw, to) * Math.min(1, rate); }
const dirOf = m => ((Math.round(m.yaw / 6.2832 * DIRS) % DIRS) + DIRS) % DIRS;

/* ---------- one step ---------- */
function step(dt) {
  battle.time += dt; stepFog(dt); stepWreck(dt); stepRockets(dt); stepStrikes(dt); stepSupport(dt); stepAirdrops(dt); stepTerrain(dt);
  while (wrecks.length && !wrecks[0].taken && battle.time - wrecks[0].at > wreckStay()) wrecks.shift();
  while (fallen.length && battle.time - fallen[0].at > 25) fallen.shift();
  for (const s of squads) if (s.men.length) stepSquad(s, dt);
  for (const m of men.slice()) if (m.hp > 0) m.vehicle ? stepTank(m, dt) : stepMan(m, dt);
  stepFrags(); stepFlames(dt); stepMedics(dt);
  stepForts(dt);
  if (!battle.over) stepMatch(dt);
  for (const b of shells) if ((b.age += dt) > b.w.flight) burst(b);
  shells = shells.filter(b => b.age <= b.w.flight);
  for (const b of rounds.slice()) if ((b.left -= dt) <= 0) burst(b);
  rounds = rounds.filter(b => b.left > 0);
  for (const b of blasts) b.age += dt;
  blasts = blasts.filter(b => b.age < 1.4);
  squads = squads.filter(s => s.men.length);
  for (const s of shots) s.age += dt;
  for (const p of puffs) p.age += dt;
  shots = shots.filter(s => s.age < .4); puffs = puffs.filter(p => p.age < .6);
}
function stepSquad(s, dt) {
  if (stepRiding(s, dt)) return;
  s.x = s.men.reduce((a, m) => a + m.x, 0) / s.men.length; s.y = s.men.reduce((a, m) => a + m.y, 0) / s.men.length;
  s.hitAgo += dt;
  s.fear = Math.max(0, s.fear - dt * (s.hitAgo > RULES.rest ? RULES.calmRested : RULES.calm));
  if (s.state !== 'hold' && s.men.every(m => !m.moving)) s.state = 'hold';
  stepGarrison(s, dt); handOver(s); stepGear(s, dt);
  if (s.state === 'hold' && s.setup > 0) s.setup -= dt * (mood(s) === 2 ? .3 : 1);
  if (s.target) {
    if (!s.target.men.length || s.target.state === 'retreat' || battle.time - (s.target.seenAt ?? -99) > 4) s.target = null; // gone, or lost in the fog
    else if (!s.inside && (s.chase -= dt) < 0) { // close in until most of the squad can see the target
      s.chase = 1;
      const w = armsOf(s), reach = (isTank(s.target) || s.target.inside) && throws(s.type) && !armored(s) ? (s.target.inside ? WEAPONS.grenade.reach : tankReach(s)) : s.type === 'scout' && s.target.type === 'mortar' ? CAR_RULES.under : w.range; // riflemen must close in on a tank
      const den = reach < w.range && bunkerDen(s.target); // bunker.js: close in on the door, and grenades do the rest
      const sees = s.men.filter(m => den ? gapTo(s.target.inside, m.x, m.y) < reach * .85 : s.target.men.some(o => Math.hypot(o.x - m.x, o.y - m.y) < reach * .85 && (lobs(s) || clearShot(m, o)))).length * (s.type !== 'flamer' ? 1 : torchSees(s, reach) ? 9 : 0); // the man with the flame has to get there, not the others
      const face = angleTo(s, s.target), d = Math.hypot(s.target.x - s.x, s.target.y - s.y);
      if (storms(s)) ; // melee.js
      else if (backOff(s, s.target)) ; // heavy.js
      else if (sees * 2 >= s.men.length) { if (s.state === 'move') sendTo(s, s.x, s.y, face); else if (w.arc && Math.abs(turnBy(s.face, face)) > w.arc * .8) sendTo(s, s.x, s.y, face); }
      else if (s.state === 'hold' || Math.hypot(s.dest[0] - (den || s.target).x, s.dest[1] - (den || s.target).y) > reach) sendTo(s, ...towards(s, den || s.target, den ? .8 : reach > WEAPONS.grenade.reach && reach < w.range ? reach * .65 : reach < w.range ? 2.6 : Math.max(4, Math.min(d - 3, w.range * (s.type === 'flamer' ? .5 : chart.sight > 1 ? .85 : .7)))), face);
    }
  }
  if (s.siege) {
    if (wasted(s.siege)) s.siege = null;
    else if ((s.chase -= dt) < 0) {
      s.chase = 1;
      const w = armsOf(s), at = middle(s.siege), d = Math.hypot(at.x - s.x, at.y - s.y), face = angleTo(s, at);
      if (backOff(s, at)) ; // heavy.js: too close for a howitzer
      else if (d > w.range * .85) { if (s.state === 'hold') sendTo(s, ...towards(s, at, w.range * .7), face); }
      else if (s.state === 'move') sendTo(s, s.x, s.y, face);
      else if (s.type === 'at' && Math.abs(turnBy(s.face, face)) > w.arc * .8) sendTo(s, s.x, s.y, face);
    }
  }
  // riflemen and assault troops throw anti-tank grenades on their own when a tank comes close
  if (throws(s.type) && !armored(s) && s.state !== 'retreat' && mood(s) < 2 && (s.toss = (s.toss || 0) - dt) < 0) {
    s.toss = .4;
    for (const o of men) if (o.vehicle && o.team !== s.team && spotted(o.squad, s.team)) {
      const m = s.men.find(f => Math.hypot(o.x - f.x, o.y - f.y) < WEAPONS.grenade.reach && clearShot(f, o));
      if (!m) continue;
      shells.push({ x0: m.x, y0: m.y, x: o.x + Math.random() - .5, y: o.y + Math.random() - .5, from: [m.x, m.y], age: 0, team: s.team, by: s, w: WEAPONS.grenade }); hear('toss', m.x, m.y);
      s.toss = WEAPONS.grenade.wait; break;
    }
  }
  if (atBase(s) && s.state === 'hold' && !s.inside && !invaded(s.team) && !pressed(s)) {
    for (const m of s.men) m.hp = Math.min(m.max, m.hp + m.max * (m.vehicle ? .06 : .14) * dt);
    const price = termsOf(s.team, s.type).refill;
    if (s.men.length < s.size && stock[s.team].manpower >= price && (s.refill += dt) > RULES.reinforceEvery) {
      s.refill = 0; stock[s.team].manpower -= price;
      const [bx, by] = restOf(s), m = addMan(s, ...freeNear(bx + (s.team ? 1.5 : -1.5), by));
      const p = chooseSlots(s, s.x, s.y, s.face, s.size).find(q => s.men.every(o => o === m || Math.hypot(o.x - q[0], o.y - q[1]) > .8)) || [s.x, s.y];
      m.goal = [p[0], p[1]]; m.field = distanceField(p[0], p[1], cellAt(m.x, m.y)); m.moving = true;
    }
  } else s.refill = 0;
}
function towards(s, t, stop) { // a point on the walking route to the target, `stop` short of it
  const grid = gridOf(s.type);
  let [x, y] = freeNear(s.x, s.y, grid);
  shortcut = true; // the length of the way counts here
  const f = distanceField(...freeNear(t.x, t.y, grid), cellAt(x, y), 1e9, grid);
  shortcut = false;
  for (let k = 0; k < 200 && f[cellAt(x, y)] > stop * 10; k++) { const [dx, dy] = downhill(f, x, y, grid); if (!dx && !dy) break; x += dx * .4; y += dy * .4; }
  return [x, y];
}
function stepMan(m, dt) {
  if (grapple(m, dt)) return; // melee.js
  const s = m.squad, scared = mood(s);
  if (m.moving) {
    const goal = m.goal, gx = goal[0] - m.x, gy = goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .18 || (gd < 1.5 && m.stuck > 1.2) || m.stuck > 6) { m.moving = false; m.field = null; m.stuck = 0; m.scan = Math.random() * .3; }
    else {
      let tx, ty;
      if (gd < 3 && straight(m, goal)) { tx = gx / gd; ty = gy / gd; }
      else {
        if (m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(goal[0], goal[1], cellAt(m.x, m.y));
        [tx, ty] = downhill(m.field, m.x, m.y);
        if (!tx && !ty) { tx = gx / gd; ty = gy / gd; }
      }
      let px = 0, py = 0;
      for (const o of men) {
        const dx = m.x - o.x, dy = m.y - o.y, dd = dx * dx + dy * dy;
        if (o.vehicle && dd < 6 && dd > 1e-6) { if (s.wave && o.squad.wave && o.squad.state === 'hold') continue; /* survival.js: past a tank of their own that stands on a bridge */ const d = Math.sqrt(dd), f = (2.45 - d) / d * 1.6; px += dx * f; py += dy * f; continue; }
        if (o === m || dd > 1.2 || dd < 1e-6) continue;
        const d = Math.sqrt(dd), f = (1.1 - d) / d * (o.moving ? 1.2 : .45); px += dx * f; py += dy * f;
      }
      let vx = tx + px, vy = ty + py; const v = Math.hypot(vx, vy) || 1;
      if (v > 1) { vx /= v; vy /= v; }
      const speed = RULES.speed * m.pace * (s.state === 'retreat' ? RULES.retreatSpeed : scared === 2 ? RULES.slowPinned : scared ? RULES.slow : crewed(s.type) ? .85 : s.type === 'assault' ? 1.12 : UNITS[s.type].pace || 1) * snagged(m) * orderPace(s) * skyFoot * [1, 1, TRENCH.mud, chart.wade || TERRAIN.wade][dug[cellAt(m.x, m.y)]] * slopePace(m, vx, vy), ox = m.x, oy = m.y;
      const nx = m.x + vx * speed * dt, ny = m.y + vy * speed * dt;
      if (!navAt(nx, m.y)) m.x = nx;
      if (!navAt(m.x, ny)) m.y = ny;
      const moved = Math.hypot(m.x - ox, m.y - oy);
      m.stuck = moved < speed * dt * .35 ? m.stuck + dt : Math.max(0, m.stuck - dt);
      m.gait = (m.gait + moved / (scared ? 1.1 : 2.2)) % 1;
      m.pose = scared ? (m.gait < .5 ? POSE_CRAWL : POSE_CRAWL2) : Math.floor(m.gait * WALK) % WALK;
      turn(m, Math.atan2(ty, tx), dt * 9);
      return;
    }
  }
  const gunner = crewed(s.type) && s.men[0] === m;
  const was = m.target;
  if ((m.scan -= dt) < 0) { m.scan = .35 + Math.random() * .3; m.target = s.type === 'sniper' && !marksman(m) ? s.men[0].target : s.siege && gunner ? middle(s.siege) : s.inside ? windowTarget(m, pickTarget) : pickTarget(m); if (m.target && m.target !== was && (marksman(m) || launcher(m) || torch(m))) m.shot = Math.max(m.shot, armsOf(s).aim); else if (s.gear && m.target && m.target !== was) m.shot = Math.max(m.shot, gearAim(m, m.target)); }
  if (m.target && m.target.hp <= 0) m.target = null;
  m.recoil -= dt;
  const o = m.target, ready = (!crewed(s.type) || (gunner && s.setup <= 0)) && !working(s);
  turn(m, o && ready ? angleTo(m, o) : s.face, dt * 7);
  const low = !inTrench(m.x, m.y) && coverFacing(m.x, m.y, o ? angleTo(m, o) : s.face) >= 2;
  m.pose = s.inside ? POSE_AIM : scared ? POSE_PRONE : gunner && s.type === 'mortar' && s.setup <= 0 ? POSE_MORTAR : gunner && s.type === 'at' && s.setup <= 0 ? POSE_AT : gunner && s.setup <= 0 ? (m.recoil > 0 ? POSE_MG_FIRE : POSE_MG) : !o && s.hitAgo > 6 && !low && !crewed(s.type) ? POSE_IDLE : s.type === 'sniper' && !low ? POSE_PRONE : m.recoil > 0 ? POSE_KNEEL_FIRE : POSE_KNEEL;
  if (!ready || !o || (s.type === 'sniper' && !marksman(m))) { m.burst = 0; return; }
  if ((m.shot -= dt * paceOf(s)) > 0 || Math.abs(turnBy(m.yaw, angleTo(m, o))) > .35) return;
  const w = armsOf(s);
  if (s.type === 'at') { if (!scared) shoot(m, o, muzzles[frameOf(m.look, dirOf(m), POSE_AT)]); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); return; }
  if (s.type === 'mortar') { if (!scared) lob(m, o); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); return; }
  if (s.type === 'rocket') { rocketShot(m, o, scared); return; }
  if (s.type === 'flamer') { flameShot(m, o, scared); return; }
  if (s.gear && gearShot(m, o, scared)) return;
  if (!m.burst) m.burst = w.burst;
  fire(m, o); m.burst--;
  m.shot = m.burst ? w.gap : (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (scared === 2 ? 2 : scared ? 1.4 : 1);
}

/* ---------- tanks ---------- */
function stepTank(m, dt) {
  const s = m.squad, w = armsOf(s), hull = hullOf(s.type, s.team), grid = gridOf(s.type); // also the light vehicles in cars.js
  m.recoil -= dt;
  if (m.moving) {
    const goal = m.goal, gx = goal[0] - m.x, gy = goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .5 || (gd < 3 && m.stuck > 1.5) || m.stuck > 7) { m.moving = false; m.field = null; m.stuck = 0; }
    else {
      let tx, ty;
      if (gd < 5 && straight(m, goal, grid)) { tx = gx / gd; ty = gy / gd; }
      else {
        if (m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(goal[0], goal[1], cellAt(m.x, m.y), 1e9, grid);
        [tx, ty] = downhill(m.field, m.x, m.y, grid);
        if (!tx && !ty) { tx = gx / gd; ty = gy / gd; }
      }
      const want = Math.atan2(ty, tx), off = turnBy(m.yaw, want);
      m.yaw += clamp(off, -hull.turn * dt, hull.turn * dt);
      const ahead = Math.max(0, Math.cos(off)), v = hull.speed * skyWheels * orderPace(s) * ahead * ahead * ahead * (s.state === 'retreat' ? 1.15 : 1) * slopePace(m, Math.cos(m.yaw), Math.sin(m.yaw)) * dt, ox = m.x, oy = m.y;
      const nx = m.x + Math.cos(m.yaw) * v, ny = m.y + Math.sin(m.yaw) * v, out = grid[cellAt(m.x, m.y)];
      if (out || !grid[cellAt(nx, m.y)]) m.x = nx;
      if (out || !grid[cellAt(m.x, ny)]) m.y = ny;
      const moved = Math.hypot(m.x - ox, m.y - oy);
      m.stuck = Math.abs(off) < .5 && moved < v * .4 ? m.stuck + dt : Math.max(0, m.stuck - dt); m.rolled += moved;
      flatten(m);
    }
  } else if (Math.abs(turnBy(m.yaw, s.face)) > .1) m.yaw += clamp(turnBy(m.yaw, s.face), -hull.turn * dt, hull.turn * dt);
  for (const o of men) { // men step aside, tanks keep their distance
    const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy) || 1, room = o.vehicle ? Math.min(hull.wide || 3.5, hullOf(o.squad.type, o.team).wide || 3.5) : 1.9;
    if (o === m || d >= room || o.squad.inside) continue;
    if (o.moving && !o.vehicle && o.squad.wave && s.wave && s.state === 'hold') continue; // survival.js: nor does one that stands push its own men back
    const k = Math.min(room - d, (o.vehicle ? 1.2 : 3.4) * dt), who = o.vehicle ? m : o, sign = o.vehicle ? -1 : 1, x = who.x + dx / d * k * sign, y = who.y + dy / d * k * sign, free = o.vehicle ? grid : nav;
    if (!free[cellAt(x, y)]) { who.x = x; who.y = y; }
  }
  if (s.type in CARS) return stepCarGun(m, dt);
  if (lobs(s)) return stepHowitzer(m, dt); // heavy.js
  if ((m.scan -= dt) < 0) { m.scan = .4; m.target = s.siege ? middle(s.siege) : heavyTarget(m); }
  const o = m.target && !(m.target.hp <= 0) ? m.target : null;
  m.turret += clamp(turnBy(m.turret, o ? angleTo(m, o) : m.yaw), -hull.turret * dt, hull.turret * dt);
  const mz = tracked(s.type)[2][(flagOf(m.team) * TANK_DIRS) + tankDir(m.turret)];
  if ((m.shot -= dt * paceOf(s)) < 0 && o && Math.abs(turnBy(m.turret, angleTo(m, o))) < .09 && Math.hypot(o.x - m.x, o.y - m.y) < w.range * highReach(m)) { shoot(m, o, mz); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); }
  if ((m.coax -= dt) < 0) { // the machine gun beside the main gun takes riflemen in front of it
    const g = WEAPONS.coax;
    if (!m.burst) { m.prey = men.find(q => q.team !== m.team && !isTank(q.squad) && !tangled(q) && spotted(q.squad, m.team) && Math.hypot(q.x - m.x, q.y - m.y) < g.range * highReach(m) && Math.abs(turnBy(m.turret, angleTo(m, q))) < .4 && clearShot(m, q)); m.burst = m.prey ? g.burst : 0; }
    if (m.burst && m.prey.hp > 0) { fire(m, m.prey, g, mz); m.burst--; m.coax = m.burst ? g.gap : g.every[0] + Math.random() * (g.every[1] - g.every[0]); } else { m.burst = 0; m.coax = .3; }
  }
}
function flatten(m) { // run over trees, hedges, fences, crates, hay, and walls or sandbags already broken
  for (const t of things) {
    if (!coverRolls(t)) continue;
    const [x0, y0, x1, y1] = t.rect, pad = t.tree ? 3.1 : 1;
    if (m.x > x0 + pad - 1.3 && m.x < x1 - pad + 1.3 && m.y > y0 + pad - 1.3 && m.y < y1 - pad + 1.3) { coverRoll(t, m); return; }
  }
}

/* ---------- setting up ---------- */
function prepareNav() {
  for (let j = 0; j < NAV; j++) for (const e of [0, NAV - 1]) { nav[j * NAV + e] = 1; nav[e * NAV + j] = 1; }
  nearWall.fill(0);
  for (let c = NAV + 1; c < NAV * NAV - NAV - 1; c++) if (nav[c - 1] || nav[c + 1] || nav[c - NAV] || nav[c + NAV]) nearWall[c] = 1;
  tankNav.fill(0);
  for (let j = 0; j < NAV; j++) for (let i = 0; i < NAV; i++) {
    if (!hard[j * NAV + i]) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5 && j + y >= 0 && j + y < NAV && i + x >= 0 && i + x < NAV) tankNav[(j + y) * NAV + i + x] = 1;
  }
  roughen();
  prepareWheels();
}
