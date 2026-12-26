// Taking the enemy's headquarters: the second way to win, for both sides, and how the computer goes about it.
// Foot soldiers inside the dashed ring take it; one defender inside stops them. Tanks and squads in houses do not count, as with any flag.
'use strict';
const HQ = {
  open: 180,                       // seconds into the match before a headquarters can be taken, or the first two squads could end it in a minute
  radius: 5.5, capture: 25,       // seconds for one squad; two or more are 1.4 times as fast, as at any flag
  rest: 20, back: 8,               // seconds to win the whole ring back: left alone, with a defender in it
  watch: 10,                       // the computer calls squads home when an enemy comes this close; more, and a fight over the nearest flag would empty the front
  long: 110,                       // seconds an attack may last; when it dares to attack is in styles.js (drive)
};
const homeOf = t => POINTS[t ? 10 : 0];
const hqRing = p => p.kind === 'base' ? HQ.radius : MATCH.radius;
const standsAt = (s, p) => s.men.length > 0 && s.state !== 'retreat' && (!armored(s) || s.type in SHIPS && s.men[0].hp > 0 && (!chart.beach || chart.wet(p.x, p.y))) && !s.riding && (roomsAt(s, p) || (!s.inside && s.men.some(m => Math.hypot(m.x - p.x, m.y - p.y) < hqRing(p) && sameRoom(m, p))));
const invaded = t => homeOf(t).raid > 0;    // enemies stand in the ring: nobody is healed or replaced there
const secondsLeft = p => Math.ceil(p.hold * HQ.capture / (p.raid > 1 ? 1.4 : 1));

function stepBase(p, dt) {
  if (battle.lesson || battle.mission) return; // the first lesson is about the stars, and a mission has its own end
  const t = p.owner, here = [0, 0];
  for (const s of squads) if (standsAt(s, p)) here[s.team]++;
  if (battle.time < HQ.open) { if (here[1 - t] && !p.told) { p.told = true; if (t === me) hear('alarm'); tell(t !== me ? `적 본부는 ${HQ.open / 60}분이 지나야 점령할 수 있습니다` : '적이 아군 본부에 들어왔습니다. 곧 점령을 시작할 수 있습니다'); } if (!here[1 - t]) p.told = false; return; }
  if (!p.raid && here[1 - t]) p.told = false; // say it once for each attack
  p.raid = here[1 - t]; p.fight = here[0] > 0 && here[1] > 0;
  if (!p.raid) { p.hold = Math.min(1, p.hold + dt / (here[t] ? HQ.back : HQ.rest)); return; }
  if (!p.told) { p.told = true; if (t === me) hear('alarm'); tell(t !== me ? '적 본부에 들어갔습니다. 원 안에서 버티면 바로 승리합니다' : '적이 아군 본부에 들어왔습니다. 막지 못하면 바로 집니다'); }
  if (p.fight) return;
  p.hold = Math.max(0, p.hold - dt / HQ.capture * (p.raid > 1 ? 1.4 : 1));
  if (!p.hold) { p.owner = 1 - t; p.hold = 1; p.raid = 0; battle.over = t ? 'won' : 'lost'; battle.how = 'base'; }
}
function resetBases() { for (const t of [0, 1]) Object.assign(homeOf(t), { raid: 0, told: false }); battle.guard = [null, null]; battle.drive = [null, null]; battle.driveAt = [0, 0]; battle.look = [0, 0]; }

/* ---------- the computer ---------- */
const total = list => list.reduce((a, s) => a + strength(s), 0);
const fitFor = s => s.state !== 'retreat' && !s.riding && (armored(s) ? healthOf(s) > .6 : s.men.length > s.size * .6);
function robotPlans(t, own, foes, dt) { // once a second: who defends the headquarters, who attacks the other one
  if (battle.mission || (battle.look[t] -= dt) > 0) return;
  battle.look[t] = 1;
  const plan = styleOf(t).drive, home = homeOf(t), goal = homeOf(1 - t), far = p => (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y);
  const near = foes.filter(o => !o.ghost && nearPoint(o, home, HQ.watch));
  if (home.raid || near.length) {
    const need = Math.max(1, total(near)) * 1.5 + .5, guard = new Set();
    let sum = 0;
    for (const s of own.filter(s => !lobs(s) && s.type !== 'scout' && s.type !== 'medic' && !s.riding).sort(far(home))) { if (sum >= need) break; guard.add(s); sum += strength(s); }
    battle.guard[t] = guard;
  } else battle.guard[t] = null;
  const drive = battle.drive[t];
  if (drive) {
    const left = own.filter(s => drive.squads.has(s) && s.state !== 'retreat');
    if (battle.guard[t] || battle.time - drive.at > HQ.long && !goal.raid || !left.some(s => !armored(s)) || total(left) < drive.force * .4) {
      battle.drive[t] = null; battle.driveAt[t] = battle.time + plan.pause;
      for (const s of drive.squads) s.plan = null;
    }
    return;
  }
  if (battle.guard[t] || battle.time < Math.max(plan.from, battle.driveAt[t])) return;
  const fit = own.filter(s => fitFor(s) && !lobs(s) && !rear(s.type) && s.type !== 'rocket').sort(far(goal)), force = total(own.filter(fitFor));
  if (force < plan.force || force < total(foes) * plan.odds || (!plan.behind && starsOf(t) < starsOf(1 - t))) return;
  const foot = fit.filter(s => !armored(s)), go = [...foot.slice(0, Math.min(plan.men, own.length - 3)), ...fit.filter(isTank).slice(0, 1)]; // the rest keep the stars
  if (go.length < 2 || foot.length < 2) return;
  battle.drive[t] = { squads: new Set(go), at: battle.time, force: total(go) };
  for (const s of go) if (s.state === 'move' && !s.target) march(s, goal, true);
}
function turnToFoe(s, foes) { // hold this spot, turned to whoever is closest
  const o = foes.filter(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 17).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (o && s.state === 'hold' && Math.abs(turnBy(s.face, angleTo(s, o))) > 1) sendTo(s, s.x, s.y, angleTo(s, o));
}
function robotGuard(s, foes) { // true when a squad is busy defending the headquarters
  if (!battle.guard[s.team]?.has(s)) return false;
  const p = homeOf(s.team), d = Math.hypot(p.x - s.x, p.y - s.y);
  if (standsAt(s, p) || (armored(s) && d < 9)) { s.target = null; turnToFoe(s, foes); return true; }
  if (d > 16 && !armored(s)) return orderRetreat(s); // nothing is faster
  if (Math.hypot(s.dest[0] - p.x, s.dest[1] - p.y) > 3 || s.state === 'hold') { s.target = s.siege = null; march(s, p, true); }
  return true;
}
function robotDrive(s, foes) { // true when a squad is on its way to the enemy's headquarters, or in it
  if (!battle.drive[s.team]?.squads.has(s)) return false;
  const p = homeOf(1 - s.team);
  if (standsAt(s, p) || (armored(s) && nearPoint(s, p, 9))) turnToFoe(s, foes); else march(s, p, true);
  return true;
}

/* ---------- the picture ---------- */
const HUT = ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '.#########.', '.###...###.', '.###...###.', '.###...###.']; // marks a headquarters, as the star marks a victory point
function hut(put) {
  const on = (i, j) => HUT[j]?.[i] === '#';
  for (let j = -1; j <= 10; j++) for (let i = -1; i <= 11; i++) if (on(i, j)) put(i - 5, j - 5, false); else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) put(i - 5, j - 5, true);
}
const flashing = p => p.kind === 'base' && p.raid > 0 && (clock * 4 | 0) % 2 === 1;
function drawBaseRings(left, top) { // dashed in the owner's colour; the part already lost is solid in the attacker's
  for (const t of [0, 1]) {
    const p = homeOf(t), taken = 1 - p.hold;
    for (let a = 0; a < 6.283; a += taken ? .035 : .09) {
      const gone = a / 6.283 < taken;
      if (gone || (a / .27 | 0) % 2) groundDot(p.x + Math.cos(a - 2.3) * HQ.radius, p.y + Math.sin(a - 2.3) * HQ.radius, p.fight && flashing(p) ? RED : gone ? FLAG[1 - p.owner] : FLAG[p.owner], left, top);
    }
  }
}
function drawBaseSigns(left, top) {
  for (const t of [0, 1]) {
    const p = homeOf(t), q = project(p.x, p.y, 5.6), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top - 9;
    hut((i, j, edge) => flat(x + i, y + j, 1, 1, edge ? INK : flashing(p) ? RED : FLAG[p.owner]));
  }
}
function baseNews() { // the line under the score while a headquarters is being taken: [text, tone], or nothing
  const ours = homeOf(me), theirs = homeOf(1 - me);
  if (battle.over || battle.mission) return null;
  if (battle.time < HQ.open && !battle.lesson && squads.some(s => s.team === me && standsAt(s, theirs))) return [`적 본부는 ${Math.ceil(HQ.open - battle.time)}초 뒤부터 점령할 수 있습니다`, ''];
  if (ours.raid) return [ours.fight ? '아군 본부에서 교전 중. 뺏기면 바로 집니다' : `아군 본부를 뺏기는 중. ${secondsLeft(ours)}초 안에 막으세요`, 'bad'];
  if (theirs.raid) return [theirs.fight ? '적 본부에서 교전 중. 원 안의 적을 몰아내세요' : `적 본부 점령 중. ${secondsLeft(theirs)}초 버티면 승리`, 'good'];
  return null;
}
