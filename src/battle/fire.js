// Shooting: who is seen and hit, suppression, shells and blasts. The tables are in combat.js.
'use strict';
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
  burstRules(b); // terrain-story.js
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
  if (fallen.length > (s.horde ? chart.bodies ?? 110 : 40)) fallen.shift();
  lost[o.team]++;
  if (crewed(s.type) && s.men.length) s.setup = Math.max(s.setup, 1.4); // someone else takes over the gun
  if (o.vehicle) spillOut(s);
  if (leaks) tankBursts(o);
  if (!s.men.length) { s.state = 'gone'; if (typeof say === 'function') !s.horde && say(s.type in SHIPS ? sinkNews(s) : s.team !== me ? `적 ${titled(s)} 전멸` : `${titled(s)} 전멸`); }
}
function turn(m, to, rate) { m.yaw += turnBy(m.yaw, to) * Math.min(1, rate); }
const dirOf = m => ((Math.round(m.yaw / 6.2832 * DIRS) % DIRS) + DIRS) % DIRS;
