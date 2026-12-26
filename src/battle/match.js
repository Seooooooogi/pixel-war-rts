// The match around the fighting: points, supply, income, raising squads, victory points, and the AI.
// The AI plays either side by the same rules, so it can also be set against itself to test the balance.
'use strict';
const MATCH = {
  score: 300, drain: .33,          // each second the side with fewer victory points loses drain x the difference
  radius: 4, capture: 9,          // seconds for one squad to lower or raise a flag
  income: 4.1, manpower: .5, fuel: .36, upkeep: .05, free: 14, cap: 40, start: [230, 25], queue: 3,
};
// kind: base, manpower, fuel, or victory. links: neighbours that carry supply
const POINTS = [
  { name: '아군 본부', kind: 'base', x: BASES[0][0], y: BASES[0][1], links: [1, 2, 3] },
  { name: '북쪽 목초지', kind: 'fuel', x: -8, y: -23, links: [0, 2, 4] },
  { name: '마을 광장', kind: 'manpower', x: -8, y: -.9, links: [0, 1, 3, 5] },
  { name: '남쪽 과수원', kind: 'fuel', x: -8, y: 24, links: [0, 2, 6] },
  { name: '북쪽 여울', kind: 'victory', x: streamX(-22), y: -22, links: [1, 5, 7] },
  { name: '다리', kind: 'victory', x: streamX(BRIDGE_Y), y: BRIDGE_Y, links: [2, 4, 6, 8] },
  { name: '남쪽 여울', kind: 'victory', x: streamX(21), y: 21, links: [3, 5, 9] },
  { name: '동쪽 농장', kind: 'fuel', x: 24, y: -23, links: [4, 8, 10] },
  { name: '폐허 길목', kind: 'manpower', x: 19.5, y: roadY(19.5), links: [5, 7, 9, 10] },
  { name: '밀밭 너머', kind: 'fuel', x: 24, y: 24, links: [6, 8, 10] },
  { name: '적 본부', kind: 'base', x: BASES[1][0], y: BASES[1][1], links: [7, 8, 9] },
];
const NONE = 2;
let stock = [], score = [0, 0], queues = [[], []], tick = [0, 0], robots = [false, true];
let sectorOf, borders = [];
function prepareSectors() { // every spot belongs to its nearest point
  sectorOf = new Uint8Array(NAV * NAV);
  for (let c = 0; c < NAV * NAV; c++) {
    const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL;
    let best = 1e9;
    POINTS.forEach((p, k) => { const d = Math.hypot(p.x - x, p.y - y) + (p.kind === 'base' ? 3 : 0); if (d < best) { best = d; sectorOf[c] = k; } });
  }
  borders = [];
  for (let c = 0; c < NAV * NAV - NAV - 1; c++) {
    const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL;
    if (edgeOf(x, y) > .94) continue;
    for (const [n, dx, dy] of [[c + 1, CELL / 2, 0], [c + NAV, 0, CELL / 2]]) if (sectorOf[n] !== sectorOf[c]) borders.push([x + dx, y + dy, sectorOf[c], sectorOf[n]]);
  }
}
const EASE = .8; // the enemy's strength on every level, in every mode against the computer: times its aim and its income here, the size of the attacks in survival.js, the number and the health of the dead in zombie.js. 1 is how it was up to step29
function newBattle(level = 1) {
  squads = []; men = []; fallen = []; shots = []; puffs = []; shells = []; rounds = []; blasts = []; wrecks = []; lost = [0, 0]; squadId = 0;
  battle = { over: null, time: 0, side: drawSides(), aim: [1, EASE * [.8, chart.indoor ? .945 : .91, 1][level]], pay: [1, EASE * [.8, .97, 1.17][level]], names: {} };
  stock = [0, 1].map(() => ({ manpower: MATCH.start[0], fuel: MATCH.start[1], gain: [0, 0] })); score = [MATCH.score, MATCH.score]; queues = [[], []]; tick = [0, 0];
  healGround(); resetTerrain(); applySky(skyPick);
  for (const [k, p] of POINTS.entries()) { p.kind = chart.points[k].kind; p.owner = k === 0 ? 0 : k === 10 ? 1 : NONE; p.hold = p.owner === NONE ? 0 : 1; p.by = NONE; p.fight = false; p.supplied = false; }
  resetBases();
  for (const t of [0, 1]) { raise(t, 'rifle', -2); raise(t, 'rifle', 2); }
  supply(); resetFog();
}
const FIERCE = 1.25; // the level above hard: this many times the hard enemy's aim and income, which is what hard was before EASE
{
  const plain = newBattle;
  newBattle = (level = 1) => { plain(Math.min(level, 2)); if (level > 2) { battle.aim[1] *= FIERCE; battle.pay[1] *= FIERCE; } };
  newBattle.toString = () => String(plain); // saveStamp() reads it: a battle is made as before, so older saves still fit
}
function raise(team, type, off = 0) {
  const key = team + type, n = battle.names[key] = (battle.names[key] || 0) + 1, [x, y] = BASES[team], face = chart.front[team], ahead = chart.out[team];
  const s = addSquad(team, type, `${nameOf(team, type)} ${n}`, x + Math.cos(face) * ahead - Math.sin(face) * off, y + Math.sin(face) * ahead + Math.cos(face) * off, face);
  for (let k = firstSlot(team); !s.slot; k++) if (!squads.some(o => o !== s && o.team === team && o.men.length && o.slot === k)) s.slot = k;
  return s;
}
const room = (type, t) => { const u = unitOf(t, type); return u.room || u.size; };
const fielded = t => squads.reduce((n, s) => n + (s.team === t && s.men.length && !s.convoy ? armored(s) ? room(s.type, t) : s.men.length : 0), 0);
const headcount = t => fielded(t) + dropping(t) + queues[t].reduce((n, q) => n + room(q.type, t), 0);
const missing = t => squads.reduce((n, s) => n + (s.team === t && s.men.length ? s.size - s.men.length : 0), 0);
function whyNot(t, type) {
  const u = termsOf(t, type);
  return queues[t].length >= MATCH.queue ? '대기열이 가득 찼습니다' : type === 'heavy' && whyNoHeavy(t) ? whyNoHeavy(t) : type in SHIPS && whyNoShip(t, type) ? whyNoShip(t, type) : headcount(t) + missing(t) + room(type, t) > MATCH.cap ? '병력 한도에 닿았습니다' : stock[t].manpower < u.manpower ? '인력이 모자랍니다' : stock[t].fuel < u.fuel ? '연료가 모자랍니다' : '';
}
function buy(t, type) {
  if (whyNot(t, type)) return false;
  const u = termsOf(t, type);
  stock[t].manpower -= u.manpower; stock[t].fuel -= u.fuel;
  queues[t].push({ type, left: u.time });
  return true;
}
function supply() { // a point pays only while a chain of owned points links it to its headquarters
  for (const p of POINTS) p.supplied = false;
  for (const [t, from] of [[0, 0], [1, 10]]) {
    const next = [from]; POINTS[from].supplied = true;
    while (next.length) for (const k of POINTS[next.pop()].links) if (POINTS[k].owner === t && !POINTS[k].supplied && !raided(POINTS[k])) { POINTS[k].supplied = true; next.push(k); }
  }
}
function stepMatch(dt) {
  for (const p of POINTS) {
    if (p.kind === 'base') { stepBase(p, dt); if (battle.over) return; continue; }
    const here = [0, 0];
    for (const s of squads) if (standsAt(s, p)) here[s.team]++;
    p.fight = here[0] > 0 && here[1] > 0;
    const t = here[0] && !here[1] ? 0 : here[1] && !here[0] ? 1 : NONE;
    if (t === NONE) { if (!p.fight) { if (p.owner === NONE) p.hold = Math.max(0, p.hold - dt / 20); else p.hold = Math.min(1, p.hold + dt / 20); } continue; }
    const speed = dt / MATCH.capture * (here[t] > 1 ? 1.4 : 1);
    if (p.owner === t) p.hold = Math.min(1, p.hold + speed);
    else if (p.owner !== NONE) { p.hold -= speed; if (p.hold <= 0) { p.owner = NONE; p.hold = 0; p.by = t; supply(); if (t !== me) hear('losing'); tell(t !== me ? `거점 위험: ${p.name}` : ''); } }
    else {
      if (p.by !== t) { p.hold -= speed; if (p.hold <= 0) { p.hold = 0; p.by = t; } }
      else if ((p.hold += speed) >= 1) { p.owner = t; p.hold = 1; supply(); hear(t !== me ? 'losing' : 'taken'); tell(t !== me ? `적이 ${p.name} 점령` : `${p.name} 점령`); }
    }
  }
  stepHeavy();
  const held = [starsOf(0), starsOf(1)];
  for (const t of [0, 1]) {
    const own = kind => POINTS.filter(p => p.kind === kind && p.owner === t && p.supplied).length, s = stock[t], n = fielded(t);
    s.gain = [Math.max(.8, MATCH.income * (chart.income || 1) + own('manpower') * MATCH.manpower + own('victory') * .15 - Math.max(0, n - MATCH.free) * MATCH.upkeep) * battle.pay[t], own('fuel') * MATCH.fuel * (chart.fuel || 1) * battle.pay[t]];
    s.manpower += s.gain[0] * dt; s.fuel += s.gain[1] * dt;
    score[t] = Math.max(0, score[t] - Math.max(0, held[1 - t] - held[t]) * MATCH.drain * dt);
    const q = queues[t][0];
    if (q && (q.left -= dt) <= 0) { queues[t].shift(); const made = raise(t, q.type, squadId % 2 ? 1.5 : -1.5); if (t === me) { hear('ready'); tell(`${made.name} 도착`); } }
    if (robots[t] || battle.watch) think(t, dt);
  }
  if (battle.mission) return stepMission(dt);
  if (score[0] <= 0 || score[1] <= 0) { battle.over = score[1] <= 0 ? 'won' : 'lost'; battle.how = 'score'; }
}
const starsOf = t => POINTS.filter(p => p.kind === 'victory' && p.owner === t).length;
const tell = text => { if (text && typeof say === 'function') say(text); };

/* ---------- the AI ---------- */
const strength = s => s.convoy ? s.sham ? 2.2 : .3 : s.type in CARS ? healthOf(s) + .15 : s.type === 'heavy' ? (lobs(s) ? 1.4 : 5) * healthOf(s) + .4 : s.type === 'tank' ? 3 * s.men[0].hp / hullOf(s.type, s.team).hp + .4 : s.men.length / s.size * (s.type === 'mg' ? 1.3 : s.type === 'sniper' || s.type === 'rocket' ? .7 : s.type === 'medic' ? .25 : isGuard(s) ? GUARD.worth : 1) * (mood(s) ? .5 : 1) * (s.inside ? 1.5 : 1) * vetStrength(s);
const nearPoint = (s, p, r) => Math.hypot(s.x - p.x, s.y - p.y) < r;
function think(t, dt) {
  const own = squads.filter(s => s.team === t && s.men.length && !s.convoy), foes = knownFoes(t), style = styleOf(t); // styles.js
  robotStrike(t, own, foes, dt); robotSupport(t, own, foes, dt); robotAirdrops(t, own, foes, dt);
  robotPlans(t, own, foes, dt); robotGear(t, own, foes); // gear.js
  // raise the first kind of squad the plan is short of
  if (!queues[t].length && (tick[t] += dt) > .5) {
    tick[t] = 0;
    const have = {}; for (const s of own) have[s.type] = (have[s.type] || 0) + 1;
    let want = chart.indoor ? null : style.build.find(b => UNITS[b] && (have[b] = (have[b] || 0) - 1) < 0);
    if (!style.save) want = robotGun(own, foes, want); // a side that saves for tanks brings houses down with those
    if (style.sniper || foes.some(o => o.type === 'sniper')) want = robotRaise(own, foes, want);
    want = robotAid(own, foes, want);
    if (!style.save) want = robotFlamer(own, foes, want);
    want = robotKiller(own, foes, want);
    if (battle.guard[t]) { buy(t, 'rifle'); return units(t, own, foes, dt); } // the quickest help for the headquarters
    if (chart.indoor) { robotRaiseIndoors(t, own); return units(t, own, foes, dt); }
    if (bunkerSaving(t) || bossSaving(t)) return units(t, own, foes, dt);
    if (robotSaves(t, own, foes)) return units(t, own, foes, dt); // heavy.js
    want = robotCars(own, foes, want, t);
    const tankFuel = termsOf(t, 'tank').fuel, most = (chart.fuel > 1 ? 3 : 2) + style.tanks;
    // three minutes in, fuel is saved for tanks once there are enough men to hold the line
    const tanks = own.filter(s => s.type === 'tank').length, line = own.length - tanks, plain = chart.fuel > 1, few = (plain ? 3 : 4) + style.line; // where fuel is plentiful tanks come sooner
    if (battle.time > (plain ? 100 : 180) * style.tankTime && want !== 'at' && want !== 'rocket' && want !== 'flamer' && !(want in CARS) && !(want === 'mortar' && !own.some(canSiege)) && tanks < most) {
      if (line >= few && stock[t].fuel >= tankFuel) want = 'tank';
      else if (want && want !== 'tank' && termsOf(t, want).fuel && stock[t].fuel < tankFuel + termsOf(t, want).fuel) want = own.filter(s => s.type === 'rifle').length < 4 ? 'rifle' : 'tank';
    }
    if (want === 'tank' && line >= few && stock[t].fuel > tankFuel * .7) { if (stock[t].fuel >= tankFuel) buy(t, 'tank'); return units(t, own, foes, dt); }
    if (want && termsOf(t, want).fuel > stock[t].fuel + 8) want = own.filter(s => s.type === 'rifle').length < 4 ? 'rifle' : own.filter(s => s.type === 'mg').length < 2 ? 'mg' : null;
    const hurt = own.some(s => atBase(s) && s.men.length < s.size);
    if (want && (!hurt || stock[t].manpower > termsOf(t, want).manpower + 60) && buy(t, want)) { carMade(t, want); if (want === 'flamer') flamerMade(t); if (want === 'medic') medicMade(t); }
  }
  units(t, own, foes, dt);
}
function units(t, own, foes, dt) {
  const style = styleOf(t);
  for (const s of own) {
    if (s.state === 'retreat' || s.riding || (s.think -= dt) > 0) continue;
    s.think = 1.1 + Math.random() * .8;
    const frac = armored(s) ? healthOf(s) : s.men.length / s.size;
    if (!atBase(s) && s.hitAgo < 4 && (frac <= breakPoint(s) * style.nerve || (frac <= .65 && mood(s) === 2))) { orderRetreat(s); continue; }
    const armour = foes.filter(o => isTank(o) && !(o.type === 'heavy' && lobs(o)) && Math.hypot(o.x - s.x, o.y - s.y) < 22);
    if (armour.length && frac <= .7 && s.hitAgo < 3 && !['at', 'tank', 'heavy', 'rocket'].includes(s.type) && !own.some(o => (o.type === 'at' || o.type === 'rocket' || isTank(o)) && Math.hypot(o.x - s.x, o.y - s.y) < 16)) { orderRetreat(s); continue; }
    if (robotHowitzer(s, own, foes)) continue;
    if (robotGuard(s, foes) || robotMedic(s, own, foes)) continue;
    if (robotScout(s, own, foes) || robotCarrier(s, own, foes) || robotBoard(s, own, foes)) continue;
    if (robotFetch(s, foes)) continue;
    if (robotOil(s, foes) || robotRules(s, foes)) continue; // terrain-more.js, terrain-story.js
    if (robotDig(s, own, foes)) continue;
    if (robotCover(s) || robotRocket(s, foes) || robotTorch(s, own, foes) || robotArmour(s, foes) || robotSniper(s, own, foes) || robotHouse(s, foes) || robotHunt(s, own, foes) || robotLurk(s, foes)) continue;
    if (atBase(s) && isTank(s) && s.state === 'hold' && frac < .95) continue;
    if (s.type === 'at' && s.state === 'hold' && armour.length && Math.abs(turnBy(s.face, angleTo(s, armour[0]))) > armsOf(s).arc * .9) { sendTo(s, s.x, s.y, angleTo(s, armour[0])); continue; }
    if (atBase(s) && s.state === 'hold' && s.men.length < s.size && (stock[t].manpower >= termsOf(t, s.type).refill || frac < .6)) continue;
    const close = foes.filter(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 17);
    if (s.state === 'move') { // already on the way: stop and fight if caught in the open by riflemen
      const far = chart.sight > 1 && !armored(s) && close.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 13); // on open ground there is nothing to run to: fire from where they are
      if (!s.target && !rear(s.type) && close.length && ((s.hitAgo < 1 && Math.random() < .5) || (far && Math.random() < .7))) sendTo(s, s.x, s.y, angleTo(s, close[0]));
      continue;
    }
    const open = s.hitAgo < 1.5 && s.from !== undefined && Math.abs(turnBy(s.face, s.from)) > .9; // hit where there is no cover
    s.flank = open ? s.flank + 1 : 0;
    if (s.flank >= 2) { s.flank = 0; sendTo(s, s.x, s.y, s.from); continue; }
    if (s.target) continue;
    if (close.length && !rear(s.type)) {
      const ours = own.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 15).reduce((a, o) => a + strength(o), 0), theirs = close.reduce((a, o) => a + strength(o), 0);
      const prey = close.filter(o => isTank(s) || !isTank(o) || s.gear === 'tube').sort((a, b) => strength(a) - strength(b) + (Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)) * .04)[0];
      if (prey && (ours * upAgainst(s, prey) > theirs * (s.type === 'assault' ? 1.1 : 1.45) * style.odds || (mood(prey) && ours > theirs * .8))) { orderAttack(s, prey); s.plan = null; continue; }
    }
    if (robotDrive(s, foes)) continue;
    const on = s.plan;
    if (on && !armored(s) && nearPoint(s, on, 7) && on.owner !== t && !close.length) { if (!standsAt(s, on) && !s.men.some(m => Math.hypot(m.x - on.x, m.y - on.y) < MATCH.radius)) march(s, on, true); continue; }
    if (on && nearPoint(s, on, 8) && on.owner === t && (close.length || (on.kind === 'victory' && Math.random() < (rear(s.type) ? .95 : style.stay) + holdHill(on, s)))) continue;
    let best = null, top = -1e9;
    for (const p of POINTS) {
      if (p.kind === 'base') continue;
      const guard = foes.filter(o => nearPoint(o, p, 11)).reduce((a, o) => a + strength(o) * uphill(o, p, s), 0), friends = own.filter(o => o !== s && o.plan === p && o.state !== 'retreat').reduce((a, o) => a + strength(o), 0);
      let v = p.owner === t ? (p.kind === 'victory' ? (guard ? 4.5 : rear(s.type) ? 3 : style.keep) : guard ? 2 : -1) : p.kind === 'victory' ? style.star : (rear(s.type) ? 1.5 : style.side) + (p.kind === 'fuel' ? style.fuel : 0);
      v += -Math.hypot(p.x - s.x, p.y - s.y) * .085 - friends * (guard ? .2 : style.crowd) - Math.max(0, guard - friends - 1) * 1.2 + missionPull(t, p) + groundPull(t, p) + Math.random() * .8;
      if (v > top) { top = v; best = p; }
    }
    if (best && (best !== on || !(nearPoint(s, best, 7) || perched(s)))) march(s, best, false);
  }
}
function march(s, p, onto) {
  if (robotBreach(s, p)) return; // indoor.js
  s.plan = p;
  if (!onto && robotEnter(s, p)) return;
  const home = chart.front[s.team], back = onto ? 0 : rear(s.type) ? (s.type === 'mortar' ? 11 : s.type === 'at' ? 6.5 : s.type === 'sniper' ? 9 : 5) : s.type === 'scout' ? 6 : armored(s) ? 3.5 : 2.2, near = knownFoes(s.team).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const face = near && nearPoint(near, p, 22) ? angleTo(p, near) : home;
  const spot = [clamp(p.x - Math.cos(home) * back, -32, 32), clamp(p.y - Math.sin(home) * back + (Math.random() - .5) * 2, -32, 32)];
  sendTo(s, ...(onto ? spot : perch(s, p, ...spot)), face); // terrain-more.js
}
