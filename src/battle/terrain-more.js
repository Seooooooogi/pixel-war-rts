// What the battlefields of maps-front.js do to a fight, beside terrain.js. Both sides live by the same rules.
//   train   the rail bridge: every minute and a half a train comes through. It hides one bank from the other, and whoever stands on the track gets out of its way
//   lift    hills: whoever stands higher sees and shoots farther, hits better, throws farther and strikes harder; climbing is slow, and nobody sees or shoots through a hill
//   reeds   the marsh: men in the reeds who have not fired for a while are not seen until somebody is close; wading is slow, and vehicles stay on the planks
//   works   the tank works: whoever holds the assembly hall gets a finished tank now and then, for nothing
//   oil     the depot: tanks of oil that a shell blows up, one setting off the next, and the ground burns for a while
// What belongs to a match is plain data in battle.train, battle.works and battle.oil, so it is saved with it.
// battle.mission.plain = true: no trains, no finished tanks, and burning oil goes out at once.
'use strict';
const FRONT = {
  train: { first: 65, every: 88, warn: 8, speed: 8.5, long: 30, half: 1.15, room: 1.5, wide: 2.75, ahead: 8, far: 15, push: 6.5 }, // long: of the whole train; half: half its width; room, wide: how far from the track men and vehicles are safe; ahead, far: how early each is pushed off it
  high: { // the same on every map with hills. `level` is the difference in height that counts as one; every share below is for one level, and more height counts for more, up to `most` levels
    level: 2.4, most: 1.6, eye: 1, // eye: how much higher than both ends a hill has to be to hide one from the other
    sight: .3, reach: .08,         // farther sight and range, by the height of the ground one stands on
    down: .22, up: .18,            // better aim downhill, worse aim uphill
    toss: .25, blow: .15,          // how far a grenade goes, how sure a blow lands
    climb: [.9, 1.15], slow: .5, fast: 1.12, // speed lost for the slope, on foot and on wheels or tracks; the slowest climb and the fastest way down
    perch: 11, pull: .9, stay: .15, slot: .6, // the computer: how near high ground a gun looks for it, how much more a flag on a hill is worth, and how much more often it stays there; and how much men who pick their places like to stand higher
  },
  reeds: { quiet: 4, found: 6, heavy: [0, 0, 0, 2] },      // seconds since the last shot, how near an enemy finds them, extra walking cost in the water
  works: { every: 150, door: 3.4, pull: .7 },              // seconds for one tank, where it stands, and how much more the computer wants the hall
  oil: { chain: 6, fuse: .45, burn: 24, patches: 6, near: 4, own: 5.6 }, // chain: tanks this near go up too; seconds until it goes up, how long the ground burns, on how many spots; the computer: how near an enemy, how far its own men
};
WEAPONS.oil = { blast: 4.4, soft: 105, pierce: 110, wreck: 150, fear: 60, size: 1.9 };
Object.assign(COVER_TONES, { oiltank: [[206, 200, 186], [168, 112, 84], DARK], drums: [[70, 102, 110], [142, 88, 64], DARK], logpile: [WOOD, BARK] });
COVER.tough.drums = 40;
LOUD.horn = [.42, 1]; LOUD.train = [.3, .3];
RECIPES.horn = [2, () => { const a = turning(), b = turning(), f = filter(); return wave(1.9, t => { const on = (t < .55 ? 1 : t < .75 ? .05 : 1) * Math.min(1, t / .06) * (t > 1.6 ? Math.exp(-(t - 1.6) / .09) : 1); return (a(622) * .4 + b(740) * .34 + f.push(hiss(), 2400, 1.4).band * .2) * on; }); }]; // two short pulls on a steam whistle
RECIPES.train = [2, () => { const f = filter(), g = filter(); return wave(.5, t => Math.tanh(f.push(hiss(), 190).low * (Math.exp(-t / .06) + .8 * Math.exp(-Math.abs(t - .22) / .05)) * 3) + g.push(hiss(), 1500, .8).band * Math.exp(-t / .12) * .3); }];
todo.push('horn', 'train');

let tall = null, reedy = null; // the height of each cell in tenths, cells with reeds; null on every other map
function layGround() { // from bakeBattlefield(), before anything is drawn
  const grid = f => { const g = new Uint8Array(NAV * NAV); for (let c = 0; c < g.length; c++) g[c] = f(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) ? 1 : 0; return g; };
  const t = chart.lift ? heightsOf(chart) : null;
  lifted = t && ((x, y) => heightIn(t, x, y));
  tall = t && new Uint8Array(NAV * NAV).map((_, c) => Math.round(chart.lift(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) * 10));
  reedy = chart.reeds ? grid(chart.reeds) : null;
  layRules(); // terrain-story.js
}
const plainMission = () => !!battle.mission?.plain;
function stepFront(dt) { // from stepTerrain()
  if (chart.train) stepTrain(dt);
  if (chart.works) stepWorks(dt);
  if (battle.oil) stepOil();
  stepRules(dt); // terrain-story.js
  if (chart.runway || chart.drill) stepLand(dt); // terrain-land.js
}

/* ---------- the train ---------- */
const trainNow = () => battle.train ||= { next: FRONT.train.first, n: 0, warned: false, run: null }; // run: { dir, x: where its head is }
const trackOf = dir => -dir * chart.train;
function layTrain() { // the cells behind the wagons: seen and shot through by nobody
  if (!chart.train) return;
  const r = battle.train?.run, rule = FRONT.train;
  shut.fill(0);
  if (!r) return;
  const ty = trackOf(r.dir), a = r.dir > 0 ? r.x - rule.long : r.x, b = r.dir > 0 ? r.x : r.x + rule.long;
  if (b < NAV0 || a > -NAV0) return;
  for (let j = cellOf(ty - rule.half + .3); j <= cellOf(ty + rule.half - .3); j++) for (let i = cellOf(a); i <= cellOf(b); i++) shut[j * NAV + i] = 1;
}
function stepTrain(dt) {
  const q = trainNow(), rule = FRONT.train;
  if (plainMission()) return;
  if (!q.run) {
    if (!q.warned && battle.time > q.next - rule.warn) { q.warned = true; const dir = q.n % 2 ? -1 : 1; hear('horn', -dir * 26, trackOf(dir)); tell('기적이 울립니다. 곧 열차가 지나가니 선로에서 비켜서세요'); }
    if (battle.time > q.next) { const dir = q.n % 2 ? -1 : 1; q.run = { dir, x: -dir * 39 }; q.n++; }
    return;
  }
  const r = q.run, ty = trackOf(r.dir), was = Math.floor(r.x / 5);
  r.x += r.dir * rule.speed * dt;
  if (Math.floor(r.x / 5) !== was) hear('train', clamp(r.x, -34, 34), ty);
  if (r.dir * r.x > 39 + rule.long) { q.run = null; q.warned = false; q.next = battle.time + rule.every - (78 + rule.long) / rule.speed; layTrain(); return; }
  layTrain();
  for (const m of men.slice()) {
    if (m.hp <= 0 || m.squad.inside || m.squad.riding) continue;
    const on = (m.x - r.x) * r.dir, dy = m.y - ty, wide = m.vehicle ? rule.wide : rule.room; // on: ahead of its head
    if (on < -rule.long - .5 || on > (m.vehicle ? rule.far : rule.ahead) || Math.abs(dy) >= wide) continue;
    const grid = gridOf(m.squad.type);
    let side = dy < 0 ? -1 : 1;
    if (grid[cellAt(m.x, ty + side * (wide + .1))]) side = -side; // the rail of the bridge is in the way
    const y = m.y + side * Math.min(rule.push * dt, wide + .02 - side * dy);
    if (!grid[cellAt(m.x, y)] || grid[cellAt(m.x, m.y)]) m.y = y;
    m.stuck = 0; // he waits for it to pass
    if (on > .3 || on < -rule.long || Math.abs(m.y - ty) > rule.half - .25) continue;
    wound(m, m.vehicle ? 260 * dt : 400, null);
    if (m.hp <= 0) kill(m);
  }
}
savePart('train', () => 0, layTrain);

/* ---------- high ground ---------- */
const levelAt = (x, y) => tall === null ? 0 : tall[cellAt(x, y)] / 10 / FRONT.high.level;  // 0 at the foot of the hills
const rise = (a, b) => tall === null ? 0 : clamp(levelAt(a.x, a.y) - levelAt(b.x, b.y), -FRONT.high.most, FRONT.high.most); // by how many levels a stands above b
const highSight = m => sightRules(m) * (tall === null ? 1 : 1 + FRONT.high.sight * Math.min(FRONT.high.most, levelAt(m.x, m.y))); // from lookAround()
const highReach = m => tall === null ? 1 : 1 + FRONT.high.reach * Math.min(FRONT.high.most, levelAt(m.x, m.y)); // of every gun, from rangeOf() and where targets are picked
function highAim(m, o) { // from fire() and shoot()
  if (tall === null) return aimRules(m, o);
  const k = rise(m, o);
  return aimRules(m, o) * (1 + k * (k > 0 ? FRONT.high.down : FRONT.high.up));
}
const highToss = (m, o) => 1 + FRONT.high.toss * rise(m, o); // from fragSpot()
const highBlow = (m, o) => 1 + FRONT.high.blow * rise(m, o); // from landBlow()
function slopePace(m, ux, uy) { // times the speed, for a step in that direction; from stepMan(), stepTank() and dash()
  if (lifted === null) return paceRules(m, ux, uy);
  const rule = FRONT.high, slope = (lifted(m.x + ux * .6, m.y + uy * .6) - lifted(m.x, m.y)) / .6;
  return paceRules(m, ux, uy) * clamp(1 - slope * (slope > 0 ? rule.climb[m.vehicle ? 1 : 0] : .4), rule.slow, rule.fast);
}
function overHill(a, b) { // from clearShot(): the ground between two men is higher than both of them can look over
  if (tall === null) return false;
  const top = Math.max(tall[cellAt(a.x, a.y)], tall[cellAt(b.x, b.y)]) + FRONT.high.eye * 10, n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .5);
  for (let k = 1; k < n; k++) if (tall[cellAt(lerp(a.x, b.x, k / n), lerp(a.y, b.y, k / n))] > top) return true;
  return false;
}
const upAgainst = (s, q) => tall === null ? 1 : highAim(s, q) / highAim(q, s); // the computer: what its strength is worth against a squad above or below it
const uphill = (o, p, s) => tall === null ? 1 : upAgainst(o, p.owner === s.team ? p : s); // how much more an enemy near a flag counts when it stands above us: a hill is stormed together or not at all
const holdHill = (p, s) => tall === null ? 0 : FRONT.high.stay * levelAt(p.x, p.y); // a hill once taken is not left again
const perched = s => tall !== null && s.state === 'hold' && Math.hypot(s.x - s.dest[0], s.y - s.dest[1]) < 3; // from units(): it stands where march() sent it, though that may be some way from the flag
function perch(s, p, x, y) { // from march(): guns that keep behind a flag climb a hill, if there is one from which they reach it; whoever guards a flag stands on the high side of it
  if (tall === null || armored(s)) return [x, y];
  const gun = ['mg', 'mortar', 'sniper', 'at'].includes(s.type), home = chart.front[s.team], here = levelAt(x, y), near = knownFoes(s.team).sort((o, q) => Math.hypot(o.x - p.x, o.y - p.y) - Math.hypot(q.x - p.x, q.y - p.y))[0], face = near && nearPoint(near, p, 22) ? angleTo(p, near) : home;
  if (p.owner !== s.team && !(gun && near && nearPoint(near, p, 22))) return [x, y]; // a flag nobody defends is simply taken
  const reach = gun ? Math.min(armsOf(s).range * .8, 14) : MATCH.radius - 1.4; // guards stay inside the ring
  let best = null, least = gun ? FRONT.high.perch : reach;
  for (let b = -28.5; b <= 28.5; b += 1.5) for (let a = -28.5; a <= 28.5; a += 1.5) {
    if (nav[cellAt(a, b)] || Math.hypot(a - p.x, b - p.y) > reach) continue;
    const up = levelAt(a, b);
    if (up < here + .4 || levelAt(a - 1, b - 1) < up - .3 || levelAt(a + 1, b + 1) < up - .3) continue;
    const d = Math.hypot(a - x, b - y) + Math.max(0, (a - p.x) * Math.cos(home) + (b - p.y) * Math.sin(home)) * 1.5 - (up - here) * 2; // not beyond the flag
    if (d - 2.5 >= least) continue;
    const good = d - [-1, 0, 1, 2.5][coverFacing(a, b, face)]; // a trench or a rock up there is better still
    if (good < least) { least = good; best = [a, b]; }
  }
  return best || [x, y];
}
function drawSlope(s, x, y) { // from drawBadges(): an arrow beside the badge while a squad fires at somebody well below it, or above it
  if (tall === null || s.state === 'retreat' || s.team !== me) return;
  const o = s.men.find(m => m.target && m.target.squad)?.target, k = o ? rise(s, o) : 0;
  if (Math.abs(k) < .3) return;
  if (s.gear || s.gearing) x -= 12; // the sign of its weapon stands there, gear.js
  for (let j = 0; j < 6; j++) { const w = k > 0 ? Math.min(j, 3) : Math.min(5 - j, 3), stem = k > 0 ? j > 3 : j < 2; flat(x - 9 + (stem ? 2 : 3 - w) - 1, y + j + 1, (stem ? 3 : w * 2 + 1) + 2, 3, INK); }
  for (let j = 0; j < 6; j++) { const w = k > 0 ? Math.min(j, 3) : Math.min(5 - j, 3), stem = k > 0 ? j > 3 : j < 2; flat(x - 9 + (stem ? 2 : 3 - w), y + j + 2, stem ? 3 : w * 2 + 1, 1, k > 0 ? YELLOW : RED); }
}

/* ---------- the reeds ---------- */
const inReeds = (x, y) => reedy !== null && reedy[cellAt(x, y)] === 1;
function reedsHide(s, team) { // from lurksFrom()
  if (reedy === null || armored(s) || s.inside || s.riding || s.state === 'retreat' || battle.time - (s.loud ?? -99) < FRONT.reeds.quiet) return false;
  return s.men.filter(m => inReeds(m.x, m.y)).length * 3 >= s.men.length * 2 && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < FRONT.reeds.found);
}

/* ---------- the assembly hall ---------- */
const groundPull = (t, p) => chart.beach && chart.wet(p.x, p.y) ? -99 : (tall === null ? 0 : FRONT.high.pull * levelAt(p.x, p.y)) + (chart.works && p === POINTS[chart.works] && !plainMission() ? FRONT.works.pull : 0) + landPull(p) + pullRules(t, p); // what high ground, and the hall, are worth to the computer beside their star
function stepWorks(dt) {
  const w = battle.works ||= { by: NONE, part: 0, made: [0, 0] }, p = POINTS[chart.works], t = p.owner;
  if (plainMission() || t === NONE || p.hold < 1 || p.fight) return;
  if (w.by !== t) { w.by = t; w.part = Math.min(w.part, .3); if (t === me) tell('조립 공장을 차지하고 있으면 곧 전차가 완성됩니다'); } // the other side takes over what stands on the line
  w.part = Math.min(1, w.part + dt / FRONT.works.every);
  if (w.part < 1 || headcount(t) + missing(t) + room('tank', t) > MATCH.cap) return;
  w.part = 0; w.made[t]++;
  const s = raise(t, 'tank', 0, true), m = s.men[0], side = Math.sign(BASES[t][1] - p.y) || 1;
  [m.x, m.y] = freeNear(p.x, p.y + side * FRONT.works.door, tankNav);
  m.moving = false; m.goal = null; m.field = null; s.x = m.x; s.y = m.y; s.dest = [m.x, m.y]; s.state = 'hold';
  hear('ready', m.x, m.y);
  tell(t === me ? `조립 공장에서 ${s.name} 완성` : '적이 조립 공장에서 전차를 완성했습니다');
}

/* ---------- the oil ---------- */
function oilGoes(t) { // from coverChange(): a tank is torn open
  const c = middle(t);
  (battle.oil ||= []).push({ x: c.x, y: c.y, at: battle.time + FRONT.oil.fuse, done: false });
}
function stepOil() {
  for (const q of battle.oil.slice()) {
    if (q.done || battle.time < q.at) continue;
    q.done = true;
    flames();
    burst({ x: q.x, y: q.y, team: NONE, by: null, w: WEAPONS.oil }); shakeFrom(q.x, q.y, 1);
    const next = things.filter(t => t.oil && !t.stage && Math.hypot(middle(t).x - q.x, middle(t).y - q.y) < FRONT.oil.chain);
    if (next.length) coverChange(next.map(t => [t, 1]), q);
    for (let k = 0; k < FRONT.oil.patches; k++) {
      const a = k * 6.28319 / (FRONT.oil.patches - 1), r = k ? 2.1 : 0, x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r;
      if (nav[cellAt(x, y)] !== 2) battle.fires.push({ x, y, team: NONE, by: null, age: 0, long: plainMission() ? .5 : FRONT.oil.burn + k, seed: Math.random() * 99 | 0 });
    }
  }
  if (battle.oil.length && battle.time - battle.oil[0].at > 45) battle.oil.shift();
}
const wasted = t => t.stage > (t.oil ? 0 : 1); // a building in ruins, or a tank that is gone
function robotOil(s, foes) { // a gun that sees the enemy beside a tank of oil shoots at the tank
  if (!chart.oil || !canSiege(s) || s.state === 'retreat' || mood(s)) return false;
  if (s.siege?.oil) { if (!wasted(s.siege) && oilPrey(s.siege, s, foes)) return true; s.siege = null; return false; }
  if (s.siege || (atBase(s) && s.type !== 'mortar')) return false;
  const reach = armsOf(s).range * .95;
  for (const t of things) {
    if (!t.oil || t.stage) continue;
    const c = middle(t), d = Math.hypot(c.x - s.x, c.y - s.y);
    if (d < reach && d > (armsOf(s).least || 6) && oilPrey(t, s, foes)) return orderSiege(s, t);
  }
  return false;
}
function oilPrey(t, s, foes) {
  const c = middle(t);
  return foes.some(o => !o.ghost && !o.inside && Math.hypot(o.x - c.x, o.y - c.y) < FRONT.oil.near) && !squads.some(o => o.team === s.team && o.men.some(m => Math.hypot(m.x - c.x, m.y - c.y) < FRONT.oil.own));
}

/* ---------- the picture ---------- */
let wagons = null; // engine, tender, closed wagon, flat wagon, for each way it goes
function bakeWagons() {
  const kept = { pix, zb, ground, shadowMask, groundZ, kinds, W, H, OX, OY }, IRON = [62, 66, 78], RED = [156, 62, 52], PLANK = [142, 84, 66], GREY = [118, 116, 118], CANVAS = [132, 136, 92];
  const made = {};
  newTarget(130, 110, 65, 72);
  for (const dir of [1, -1]) made[dir] = ['engine', 'tender', 'closed', 'flat'].map(kind => {
    clearTarget();
    const X = a => a * dir, bx = (a, b, y0, z0, y1, z1, c, n) => box(Math.min(X(a), X(b)), y0, z0, Math.max(X(a), X(b)), y1, z1, c, n), long = kind === 'engine' ? 3.4 : kind === 'tender' ? 1.8 : 3;
    for (let a = -long + .5; a < long; a += kind === 'engine' ? .95 : 1.25) for (const y of [-.8, .85]) capsule([X(a), y, .36], [X(a), y + .06, .36], .34, .34, () => kind === 'engine' ? RED : IRON, 'solid');
    bx(-long, long, -.85, .5, .85, .78, IRON, 3);
    if (kind === 'engine') {
      capsule([X(-1.2), 0, 1.5], [X(3), 0, 1.5], .74, .74, () => IRON, 'solid'); capsule([X(3), 0, 1.5], [X(3.2), 0, 1.5], .6, .5, () => GREY, 'solid');
      bx(-3.3, -1.3, -1, .78, 1, 2.75, IRON, 5); bx(-3.5, -1.1, -1.1, 2.75, 1.1, 2.95, RED, 6); bx(3.2, 3.5, -.95, .3, .95, .75, RED, 7);
      capsule([X(2.3), 0, 2.1], [X(2.3), 0, 3], .22, .3, () => IRON, 'solid'); sphere(X(1), 0, 2.25, .32, [214, 174, 92], 'solid'); sphere(X(3.35), 0, 2.1, .2, [255, 240, 190], 'solid');
      for (let a = -2.7; a < -1.8; a += .05) for (let z = 1.8; z < 2.4; z += .05) plot(X(a), 1.08, z, rampOf(DARK)[1]);
    } else if (kind === 'tender') { bx(-1.7, 1.7, -.95, .78, .95, 1.75, IRON, 8); for (let k = 0; k < 40; k++) sphere(X(hash(k, 3) * 3 - 1.5), hash(k, 4) * 1.5 - .75, 1.75 + hash(k, 5) * .25, .2, [48, 44, 52], 'rough'); }
    else if (kind === 'closed') { bx(-2.85, 2.85, -1, .78, 1, 2.6, PLANK, 9); for (let y = -1.05; y <= 1.05; y += .04) for (let a = -2.95; a <= 2.95; a += .04) plot(X(a), y, 2.6 + .3 * (1 - y * y / 1.1), rampOf(GREY)[y > .2 ? 3 : 2]); for (let a = -2.8; a < 2.8; a += .04) for (let z = .85; z < 2.55; z += .05) if (Math.abs(a) > .62 && Math.abs(a) < .7 || Math.abs((a * 2.2 % 1 + 1) % 1) < .06) plot(X(a), 1.06, z, rampOf(PLANK)[1]); }
    else { bx(-2.85, 2.85, -1, .78, 1, .95, PLANK, 10); capsule([X(-1.7), 0, 1.35], [X(1.6), 0, 1.35], .72, .72, () => CANVAS, 'rough'); capsule([X(-.4), 0, 1.7], [X(.9), 0, 1.7], .62, .5, () => CANVAS, 'rough'); capsule([X(1.4), 0, 1.75], [X(2.8), 0, 1.75], .1, .09, () => CANVAS, 'solid'); }
    for (let a = -long; a <= long; a += .4) for (const y of [-.6, 0, .6]) for (let z = .4; z < (kind === 'flat' ? 1.7 : 2.6); z += .5) castShadow(X(a), y, z, .5);
    return cut(outline);
  });
  ({ pix, zb, ground, shadowMask, groundZ, kinds, W, H, OX, OY } = kept);
  return wagons = made;
}
const TRAIN_PARTS = [[0, -3.5], [1, -8.9], [2, -13.9], [3, -20.1], [2, -26.3]]; // which picture, how far behind the head its middle is
function drawTrain(left, top) {
  const q = battle.train, r = q?.run;
  if (q?.warned && !r && !STILL && Math.floor(clock * 4) % 2) { // red lamps along the track it will take
    const ty = trackOf(q.n % 2 ? -1 : 1);
    for (let x = -32; x <= 32; x += 4) { const p = project(x, ty, .3), a = Math.round(p.sx) - left, b = Math.round(p.sy) - top; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) dot(a + i, b + j, p.d + .3, FLASH[2]); }
  }
  if (!r) return;
  const made = wagons || bakeWagons(), ty = trackOf(r.dir);
  for (const [kind, back] of TRAIN_PARTS) {
    const x = r.x + r.dir * back;
    if (Math.abs(x) > 34.6) continue; // it comes out of nowhere at the rim of the ground
    const p = project(x, ty, 0), f = made[r.dir][kind], sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
    drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
  }
  for (let n = 0; n < 70; n++) { // steam, left hanging behind the chimney
    const t = (battle.time * .5 + hash(n, 71)) % 1, x = r.x - r.dir * (1.2 + t * 9), p = project(x, ty, 3.1 + t * 2.6);
    if (Math.abs(x) > 34) continue;
    const a = p.sx - left + (hash(n, 72) - .5) * (3 + t * 14), b = p.sy - top + (hash(n, 73) - .5) * (2 + t * 7);
    if (hash(n, 74) > 1.1 - t) continue;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) dot(a + i, b + j, p.d + 3, SMOKE[clamp((n & 1) + (t > .5 ? 0 : 1), 0, 2)]);
  }
}
function drawOilSmoke(left, top) { for (const q of battle.oil || []) if (q.done && shownAt(q.x, q.y)) smoke(q, left, top); lateRules(left, top); }
function drawWorks(left, top) { // how far the tank in the hall is, under the flag
  const w = battle.works;
  if (!chart.works || !w || w.by === NONE || plainMission()) return;
  const p = project(POINTS[chart.works].x, POINTS[chart.works].y, 0), x = Math.round(p.sx) - left - 15, y = Math.round(p.sy) - top + 7;
  flat(x - 1, y - 1, 32, 5, INK); flat(x, y, Math.ceil(30 * w.part), 3, FLAG[w.by]);
}
