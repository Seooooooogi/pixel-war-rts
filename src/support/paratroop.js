// Paratroopers: a unit that is never raised at the headquarters. A transport plane drops it anywhere outside the reach of the enemy headquarters, behind the front as well.
// Two calls bring them: 'para', which every side has in the open field, and Colonel Bennett's own 'drop', which is cheaper, sooner and lands closer together.
// Men under parachutes are easy to hit: every enemy squad in reach fires at them, machine guns best of all, and a flak gun (battle.flaks) from further away. What they took is dealt out as they touch the ground.
// A battle can begin with such a drop: jumpIn() puts one on its way without price or question; see jumpstart.js and missions-jump.js.
//   battle.jumps = [side 0, side 1]   may this side call 'para'? Without it: everywhere but in missions, the story and the first lesson
//   battle.flaks = [{ x, y, team }]   guns that fire at parachutes of the other side; whoever puts them there also draws them and takes them away
// Drops are entries of battle.support.list like every other call, so a save keeps them by itself. Rules, the computer's use, its defence and the picture are all here.
'use strict';
const CHUTE = {
  range: 15, reach: 20,             // how far squads and flak guns fire at men in the air
  fire: { mg: 60, rifle: 24, assault: 14, tank: 18, heavy: 18, scout: 36, carrier: 56, para: 20, flak: 45 }, guard: 26, // health a second, by a whole squad at the nearest man
  busy: .35,                        // share of it from a squad that already has a target on the ground
  shaken: 25, loose: [.9, 1.8],     // suppression on landing, and seconds before a man is out of his harness and shoots
  nerve: .8,                        // suppression paratroopers take: they are used to being surrounded
  most: 3,                          // squads of them one side may have, with those in the air
};
// range, near ... as in WEAPONS: carbines and folding stocks, quick up close, short of breath further out
WEAPONS.para = { range: 13, near: .53, far: .2, damage: 35, fear: 2, every: [1, 1.85], burst: 1, sound: 'rifle', kind: 'para' };
UNITS.para = { name: '공수 분대', size: 5, manpower: 240, fuel: 0, refill: 24, time: 0, pace: 1.08 };
MELEE.hurt.para = 46;
// what each faction does differently, in the shape of FACTIONS. A faction that has a row `para` of its own keeps it; one without any gets the squad above
const PARAS = {
  allies: { unit: { name: '공수 분대', refill: 22 }, line: '5명. 가까이서 카빈을 빠르게 쏩니다' },
  axis: { unit: { name: '강하엽병 분대', size: 4, refill: 27, hp: 108 }, arms: { range: 13.5, near: .38, far: .18, damage: 28, fear: 2.3, every: [1.55, 2.45], burst: 3, gap: .12, sound: 'mg' }, line: '4명. 자동소총으로 조금 더 멀리 쏩니다' },
};
for (const side in PARAS) if (FACTIONS[side]) FACTIONS[side].units.para ??= PARAS[side];
for (const side in FACTIONS) blend(side, 'arms', 'para', WEAPONS.para); // now, because a save may name it
{ // jump smocks: olive with a scarf, and mottled green under a helmet without a brim
  const skin = [240, 190, 150], own = {
    allies: { coat: [150, 146, 84], legs: [142, 134, 80], helmet: [104, 118, 60], pack: [196, 170, 112], skin, scarf: [222, 120, 60] },
    axis: { coat: [126, 140, 104], legs: [86, 98, 104], helmet: [96, 108, 92], pack: [120, 104, 74], skin, scarf: [220, 196, 96] },
  };
  for (const side in own) if (LOOKS[side]) LOOKS[side].para ??= TEAMS.push(own[side]) - 1;
}
SUPPORT.para = { manpower: 260, fuel: 40, first: 240, wait: 200, fuse: 9, fall: 4, off: 18, high: 12, speed: 17, radius: 3.6, apart: 2 }; // apart: between two men along the way the plane flies
Object.assign(SUPPORT.drop, { ring: 2.6, manpower: 240 }); // ring: his men come down in a circle this wide instead
CALLS.para = { name: '공수부대', key: 'Backquote', letter: '`', price: SUPPORT.para, turns: true, hint: '내릴 곳', done: () => `공수부대가 ${SUPPORT.para.fuse}초 뒤에 내립니다` };
CALLS.drop.done = () => `공수부대가 ${SUPPORT.drop.fuse}초 뒤에 내립니다`;
PLAIN_CALLS.push('para');

/* ---------- who may call them ---------- */
const JUMPS = ['drop', 'para'];
const jumping = a => a.kind === 'drop' || a.kind === 'para';
const mayJump = t => battle.jumps ? !!battle.jumps[t] : !battle.mission && !battle.saga && !battle.lesson;
const plainCalls = t => mayJump(t) && !(bossOf(t) && [bossOf(t).call, learnedCall(t)].includes('drop')) ? PLAIN_CALLS : PLAIN_CALLS.filter(k => k !== 'para'); // whoever has the better one does not need the other. From callsOf() in boss.js
const jumpKind = t => JUMPS.find(k => callsOf(t).includes(k));
const jumpers = t => (battle.support?.list || []).reduce((n, a) => n + (jumping(a) && a.team === t && a.left > 0 ? a.marks.length : reserved(a, t)), 0); // men in the air count for the cap
const paraSquads = t => squads.filter(s => s.team === t && s.type === 'para' && s.men.length).length + (battle.support?.list || []).filter(a => jumping(a) && a.team === t && a.left > 0).length;

/* ---------- one drop ---------- */
function jumpSpots(a) { // where the men would come down in still air: in a circle, or in a line along the way the plane flies
  const p = SUPPORT[a.kind], n = unitOf(a.team, 'para').size, ux = Math.cos(a.yaw), uy = Math.sin(a.yaw);
  return Array.from({ length: n }, (_, k) => { if (p.ring) { const q = k * 6.283 / Math.max(1, n - 1) + a.yaw, r = k ? p.ring : .3; return [a.x + Math.cos(q) * r, a.y + Math.sin(q) * r]; } const r = (k - (n - 1) / 2) * p.apart; return [a.x + ux * r, a.y + uy * r]; });
}
const dryGround = (x, y) => !nav[cellAt(x, y)] && kindAt(x, y) !== KIND_WATER;
function setMarks(a) { // a.marks: [x, y, how much later than the first he touches the ground]; a.hurt: what each took on the way down; a.by: who hit him last
  const gust = Math.max(1, skyWind) - 1, drift = () => (Math.random() - .5) * (1 + gust * 3.4); // a storm scatters them
  a.marks = jumpSpots(a).map(([x, y], k) => { const p = freeNear(clamp(x + drift(), -33, 33), clamp(y + drift(), -33, 33)); return [...(dryGround(...p) && edgeOf(...p) < .97 ? p : freeNear(a.x, a.y)), k * .25]; });
  a.hurt = a.marks.map(() => 0); a.by = a.marks.map(() => null);
}
const JUMP_RULES = { // for MORE in support.js
  not: t => fielded(t) + dropping(t) + missing(t) + unitOf(t, 'para').size > MATCH.cap ? '병력 한도에 닿았습니다' : paraSquads(t) >= CHUTE.most ? `공수부대는 한 번에 ${CHUTE.most}개 분대까지입니다` : '',
  where: (t, x, y) => { const [bx, by] = BASES[1 - t], home = BASES[t]; return Math.hypot(x - bx, y - by) < SUPPORT.para.off ? '적 본부 가까이에는 내릴 수 없습니다' : !dryGround(x, y) || !reachable(...freeNear(...home))[cellAt(x, y)] ? '내릴 땅이 없습니다' : ''; },
  make(a) { setMarks(a); if (a.team !== me) { hear('alarm'); tell('적 공수부대가 내려옵니다. 떠 있는 동안 쏘세요'); } },
  step(a, dt, was) {
    if (was > 6.3 && a.left <= 6.3) hear('plane', a.x, a.y, { loud: .8 });
    if (a.left > 0) { if (a.left < SUPPORT[a.kind].fall + 1) chuteFire(a, dt); return; }
    if (!a.done) { a.done = 1; land(a); }
    a.over = a.left < -12;
  },
};
MORE.para = { ...JUMP_RULES, common: true }; // common: not a commander's own, so it does not wait for him and he does not make it cheaper
MORE.drop = JUMP_RULES;
function jumpIn(t, x, y, { yaw = flightTo(t, x, y), left = SUPPORT.para.fuse, plan } = {}) { // a drop that belongs to the battle itself: at its start, or as help sent by a mission or a story. plan: index in POINTS, for the computer
  const a = { kind: 'para', team: t, x, y, yaw, left, done: 0, warned: new Map(), marks: [], turn: 1, free: true };
  if (plan !== undefined) a.plan = plan;
  setMarks(a); support().list.push(a);
  return a;
}
const chuteHigh = (a, k) => (a.left - a.marks[k][2]) / SUPPORT[a.kind].fall; // 1: he leaves the plane, 0: he stands on the ground
function chuteFire(a, dt) {
  a.hurt ??= a.marks.map(() => 0); a.by ??= a.marks.map(() => null); // from a save of before there was any fire at them
  const whole = unitOf(a.team, 'para').hp || RULES.hp, up = a.marks.map((_, k) => k).filter(k => { const h = chuteHigh(a, k); return h > .02 && h < .95 && a.hurt[k] < whole; });
  if (!up.length) return;
  const flash = (battle.time * 4 | 0) !== ((battle.time - dt) * 4 | 0);
  const at = (x, y, range, rate, s) => {
    let best = -1, least = range;
    for (const k of up) { const d = Math.hypot(a.marks[k][0] - x, a.marks[k][1] - y); if (d < least) { least = d; best = k; } }
    if (best < 0) return;
    a.hurt[best] += rate * dt; if (s) { a.by[best] = s; betray(s); }
    if (flash) chuteTracer(a, best, x, y, s ? s.type : 'flak');
  };
  for (const s of squads) {
    const rate = CHUTE.fire[s.type] ?? (isGuard(s) ? CHUTE.guard : 0);
    if (s.team === a.team || !rate || !s.men.length || s.riding || s.convoy || s.state === 'retreat' || mood(s) === 2 || (crewed(s.type) && s.setup > 0)) continue;
    const hands = armored(s) ? 1 : s.men.length / s.size, busy = s.men.some(m => m.target) ? CHUTE.busy : 1;
    at(s.x, s.y, Math.min(CHUTE.range, SIGHT.man * skyReach()), rate * hands * busy * aimOf(s) * (mood(s) ? .5 : 1), s);
  }
  for (const g of battle.flaks || []) if (g.team !== a.team) at(g.x, g.y, CHUTE.reach, CHUTE.fire.flak * battle.aim[g.team], null);
}
function chuteTracer(a, k, x, y, type) {
  const [mx, my] = a.marks[k], high = chuteHigh(a, k) * SUPPORT[a.kind].high + 1.2, p = project(x, y, 1.6), q = project(mx, my, high);
  shots.push({ x0: Math.round(p.sx), y0: Math.round(p.sy), d0: p.d + 1, x1: q.sx, y1: q.sy, d1: q.d + 20, age: 0, long: .12, big: type === 'flak' });
  hear(type === 'flak' ? 'at' : type in CARS || type === 'mg' ? 'mg' : 'rifle', x, y, { loud: .6 });
}
function land(a) { // they come down where they were seen falling, with the wounds they took on the way, and gather from there
  const s = missionSquad(a.team, 'para', a.x, a.y, chart.front[a.team]), all = s.men.slice();
  all.forEach((m, k) => {
    const goal = [m.x, m.y], [x, y] = a.marks[k] || goal;
    m.x = x; m.y = y; m.goal = goal; m.field = distanceField(goal[0], goal[1], cellAt(x, y)); m.moving = true;
    m.shot = CHUTE.loose[0] + Math.random() * (CHUTE.loose[1] - CHUTE.loose[0]);
  });
  s.state = 'move'; s.fear = CHUTE.shaken;
  if (a.plan !== undefined) s.plan = POINTS[a.plan];
  if (a.team === me) { hear('ready'); tell(`${s.name} 도착`); }
  all.forEach((m, k) => { if (a.hurt?.[k] > 0) { wound(m, a.hurt[k], a.by[k]); if (m.hp <= 0) kill(m); } });
}
{
  const scare = frighten, stepCalls = stepSupport, fetch = robotFetch;
  frighten = (q, amount, by) => scare(q, q.type === 'para' ? amount * CHUTE.nerve : amount, by);
  stepSupport = dt => { const u = battle.support; if (u && !u.ready.para) { u.ready.para = [0, 1].map(() => battle.time + 30); u.look.para = [0, 0]; } stepCalls(dt); }; // a match saved before there were any
  robotFetch = (s, foes) => robotCatch(s) || fetch(s, foes); // from units() in match.js
}

/* ---------- the computer ---------- */
function cutBy(t, k) { // how many points the other side would be cut off from without point k
  const foe = 1 - t, home = POINTS.findIndex(p => p === homeOf(foe)), mine = n => n !== k && (n === home || POINTS[n].owner === foe), got = new Set([home]), next = [home];
  while (next.length) for (const n of POINTS[next.pop()].links) if (mine(n) && !got.has(n)) { got.add(n); next.push(n); }
  return POINTS.filter((p, n) => n !== k && p.owner === foe && p.supplied && !got.has(n)).length;
}
function robotJump(t, own, foes, kind) { // onto a flag nobody seems to hold, best of all a star, or one whose loss cuts others off from the enemy's headquarters
  if (own.length < 4 || battle.lesson || MORE[kind].not(t)) return;
  const home = chart.front[t];
  let best = null, top = .6;
  POINTS.forEach((p, k) => {
    if (p.kind === 'base' || p.owner === t || (battle.mission && t && p.kind !== 'victory')) return;
    const [x, y] = freeNear(p.x - Math.cos(home) * 2, p.y - Math.sin(home) * 2), guard = foes.filter(o => nearPoint(o, p, 14)).reduce((n, o) => n + strength(o), 0);
    if (guard > .8 || (battle.flaks || []).some(g => g.team !== t && Math.hypot(g.x - x, g.y - y) < CHUTE.reach) || whyNotHere(t, kind, x, y)) return;
    const v = (p.kind === 'victory' ? 3 : 1) - guard * 1.5 - own.filter(o => o.plan === p && o.state !== 'retreat').length * 1.2 + (p.owner === 1 - t ? .5 + cutBy(t, k) * .6 : 0) + Math.random() * .8;
    if (v > top) { top = v; best = [x, y, k]; }
  });
  const u = support(), save = u.save = u.save || [0, 0];
  if (best && whyNoCall(t, kind)) { if (battle.time > save[t] + 20 && stock[t].manpower > 100) save[t] = battle.time + 60; return; } // hold back the next squad for a moment, see bossSaving()
  if (best && callSupport(t, kind, best[0], best[1])) { save[t] = 0; support().list[support().list.length - 1].plan = best[2]; laterOn(t, kind, 50); }
}
const bossSaving = t => { const kind = bossOf(t)?.call === 'reserve' ? 'reserve' : jumpKind(t); return !!kind && (battle.support?.save?.[t] || 0) > battle.time && stock[t].manpower < callTerms(t, kind).manpower; };
const CATCH = { from: 27, stand: 8, most: 2, every: 1 }; // the defence: from how far squads come, how far from the middle they stop to shoot, how many go
function robotCatch(s) { // true while a squad is on its way to meet paratroopers, or waits for them with its weapons up
  for (const a of battle.support?.list || []) {
    if (!jumping(a) || a.team === s.team) continue;
    if (!a.met || battle.time >= a.met.at) meetJump(a, s.team);
    if (!a.met.who.includes(s.id)) continue;
    if (!fitToFetch(s) || s.target || (s.hitAgo < 1.5 && a.left > 2)) { a.met.who = a.met.who.filter(id => id !== s.id); continue; } // another fight comes first
    const d = Math.hypot(s.x - a.x, s.y - a.y), face = angleTo(s, a);
    if (d > CATCH.stand + 3) { if (s.state === 'hold' || Math.hypot(s.dest[0] - a.x, s.dest[1] - a.y) > CATCH.stand + 3) { s.plan = null; const k = (d - CATCH.stand) / d; sendTo(s, ...freeNear(lerp(s.x, a.x, k), lerp(s.y, a.y, k)), face, false); } }
    else if (a.left <= 0) { a.met.who = a.met.who.filter(id => id !== s.id); continue; } // they are down: now it is an ordinary fight
    else if (Math.abs(turnBy(s.face, face)) > .5) sendTo(s, s.x, s.y, face, false);
    return true;
  }
  return false;
}
function meetJump(a, t) { // whoever is close enough to be there in time; the last squad at a star had better stay
  const own = squads.filter(s => s.team === t && s.men.length && !s.convoy), kept = (a.met?.who || []).filter(id => own.some(s => s.id === id));
  a.met = { at: battle.time + CATCH.every, who: kept };
  if (a.left < 0 || kept.length >= CATCH.most) return;
  const list = own.filter(s => !kept.includes(s.id) && fitToFetch(s) && !s.target && s.hitAgo > 3 && (!rear(s.type) || s.type === 'mg') && !(s.plan?.kind === 'victory' && nearPoint(s, s.plan, 8) && Math.hypot(s.x - a.x, s.y - a.y) > CHUTE.range && !own.some(o => o !== s && nearPoint(o, s.plan, 9))))
    .map(s => [Math.hypot(s.x - a.x, s.y - a.y), s]).filter(([d]) => d < CATCH.from).sort((p, q) => p[0] - q[0]);
  for (const [, s] of list.slice(0, CATCH.most - kept.length)) { a.met.who.push(s.id); s.think = 0; }
}

/* ---------- the picture ---------- */
let jumpChute = null;
function bakeJump() { // a parachute for one man: smaller than the crate's, fastened at his shoulders
  newTarget(50, 70, 25, 60); clearTarget();
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3; capsule([0, 0, 1.9], [Math.cos(a) * .95, Math.sin(a) * .95, 3.5], .03, .03, () => [120, 108, 92], 'solid'); }
  for (let h = 0; h <= 1.571; h += .12) for (let a = 0; a < 6.283; a += .12 / Math.max(.2, Math.cos(h))) { const r = Math.cos(h) * 1.05; sphere(Math.cos(a) * r, Math.sin(a) * r, 3.5 + Math.sin(h) * .75, .13, Math.floor(a / 1.0472) % 2 ? [236, 228, 206] : [204, 184, 132], 'solid'); }
  for (let a = 0; a < 6.283; a += .3) for (let r = .15; r < 1.05; r += .25) castShadow(Math.cos(a) * r, Math.sin(a) * r, 3.6, .2, 1, 0);
  jumpChute = cut(outline);
  useTarget(field);
}
function drawJumpZone(kind, a, color, left, top) { // the ring, a cross for each man, and for a line of them an arrow the way the plane flies
  const p = SUPPORT[kind], b = { ...a, kind, team: a.team ?? me };
  ringOf(a.x, a.y, p.radius, color, left, top, 2);
  for (const [x, y] of a.marks?.length ? a.marks : jumpSpots(b)) marker(x, y, color, left, top);
  if (p.ring) return;
  const ux = Math.cos(a.yaw), uy = Math.sin(a.yaw), end = p.radius + 3, put = (f, s) => groundDot(a.x + ux * f - uy * s, a.y + uy * f + ux * s, color, left, top);
  for (let f = p.radius + .6; f < end; f += .24) put(f, 0);
  for (let k = 0; k < 1.3; k += .2) { put(end - k, k * .6); put(end - k, -k * .6); }
}
function drawJump(a, left, top) { // from drawBossCall() in boss.js
  const p = SUPPORT[a.kind], color = a.team !== me ? RED : YELLOW, whole = unitOf(a.team, 'para').hp || RULES.hp;
  if (a.left > 0 && (STILL || a.left > 3 || (clock * 6 | 0) % 2)) drawJumpZone(a.kind, a, color, left, top);
  if (!jumpChute) bakeJump();
  if (a.left > 0) a.marks.forEach(([x, y], k) => {
    const up = Math.max(0, chuteHigh(a, k));
    if (up > 1) return;
    const high = up * p.high, sway = STILL ? 0 : Math.sin(a.left * 2.2 + k) * .3 * Math.min(1, up * 3), q = project(x + sway, y - sway, high), g = project(x + sway + SHADOW_X * high, y - sway + SHADOW_Y * high, 0);
    const man = soldierFrames[frameOf(lookOf(a.team, 'para'), 2, a.hurt?.[k] >= whole ? up ? POSE_WINDUP : POSE_DEAD : POSE_IDLE)], sx = Math.round(q.sx) - left, sy = Math.round(q.sy) - top;
    drawShadow(man, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(man, sx, sy, q.d + 20);
    if (up > 0 && up < .93) { drawShadow(jumpChute, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(jumpChute, sx, sy, q.d + 20); }
  });
  const r = (p.fall - a.left) * p.speed;
  if (Math.abs(r) < 66) {
    const f = parcelPlane(a.yaw, a.team), x = a.x + Math.cos(a.yaw) * r, y = a.y + Math.sin(a.yaw) * r, q = project(x, y, p.high), g = project(x + SHADOW_X * p.high, y + SHADOW_Y * p.high, 0);
    drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 32);
  }
  return true;
}
function drawParaBadge(s, x, y) { // a parachute
  for (const [i, j, w] of [[4, 1, 5], [3, 2, 7], [2, 3, 9], [3, 4, 1], [6, 4, 1], [9, 4, 1], [4, 5, 1], [6, 5, 1], [8, 5, 1], [5, 6, 3], [6, 7, 1]]) flat(x + i, y + j, w, 1, INK);
}
