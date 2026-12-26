// The sea battle: shells, torpedoes, mines and the guns of a ship. The tables are in sea.js.
'use strict';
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
    const h = hullOf(hit.squad.type, hit.team);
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

function whyNoTorpedo(m) { const h = hullOf(m.squad.type, m.team); return !h.tubes || m.sea.load > 0 || m.squad.state === 'retreat'; }
function launchFan(m, x, y) { // a fan towards a spot
  const h = hullOf(m.squad.type, m.team), T = fishOf(m.team), yaw = Math.atan2(y - m.y, x - m.x);
  for (let k = 0; k < h.tubes; k++) {
    const a = yaw + (k - (h.tubes - 1) / 2) * T.spread + (Math.random() - .5) * .03;
    sea().torpedoes.push({ id: sea().id++, x: m.x + Math.cos(a) * h.wide * .8, y: m.y + Math.sin(a) * h.wide * .8, yaw: a, left: T.range / T.speed, team: m.team, by: m.squad, seen: [] });
  }
  m.sea.load = h.reload; hear('launch', m.x, m.y); if (m.squad.type === 'sub') m.squad.loud = battle.time;
}
const TORPEDO_REACH = NAVY.torpedo.range - 1; // of the Allies, for the lesson
function tubesFor(t, x, y) { // the ships that would fire at this spot: at most two, the nearest first
  const reach = fishOf(t).range - 1;
  return ships().filter(m => m.team === t && !whyNoTorpedo(m) && Math.hypot(m.x - x, m.y - y) < reach && Math.hypot(m.x - x, m.y - y) > 1).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, 2);
}
SUPPORT.torpedo = { manpower: 0, fuel: 0, first: 0, wait: 0, fuse: 0, radius: 1.2, off: 0 };
CALLS.torpedo = { name: '어뢰 발사', key: 'KeyG', letter: 'G', price: SUPPORT.torpedo, hint: '어뢰를 쏠 곳', done: () => '어뢰 발사. 가까운 배부터 쏩니다' };
{
  const why = whyNoCall, where = whyNotHere, call = callSupport;
  whyNoCall = (t, kind) => kind !== 'torpedo' ? why(t, kind) : !atSea() ? '바다에서만 쏩니다' : ships().some(m => m.team === t && !whyNoTorpedo(m)) ? '' : ships().some(m => m.team === t && SHIPS[m.squad.type].tubes) ? '어뢰를 다시 장전하는 중입니다' : '어뢰를 쏠 배가 없습니다';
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
  const w = sea(), all = ships();
  for (const p of w.torpedoes) {
    const T = fishOf(p.team);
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
  const s = m.squad, h = hullOf(s.type, m.team), q = m.sea;
  if ((m.scan -= dt) < 0) { m.scan = .45; q.prey = seaPrey(m); m.target = q.prey[0] || null; const id = m.target ? m.target.ship ? m.target.squad.id : -2 : -1; if (id !== q.on) { q.on = id; q.zero = 0; } }
  const prey = (q.prey || []).filter(o => o.hp > 0);
  h.guns.forEach((g, k) => {
    const gun = gunOf(g, m.team), a = q.guns[k], c = Math.cos(m.yaw), n = Math.sin(m.yaw), x = m.x + c * g[0], y = m.y + n * g[0], rest = g[1] ? Math.PI : 0;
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
const armsGun = s => Math.max(...SHIPS[s.type].guns.map(g => gunOf(g, s.team).size));
function stepTubes(m, dt) {
  const s = m.squad, h = hullOf(s.type, m.team), q = m.sea;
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
  const T = fishOf(m.team);
  for (const o of ships()) {
    if (o.team === m.team || o.hp <= 0 || !spotted(o.squad, m.team) || (s.target && o.squad !== s.target) || o.squad.type === 'boat' || diving(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y), [vx, vy] = velocity(o), far = (o.squad.type === 'destroyer' ? 7 : 11.5) * T.range / NAVY.torpedo.range;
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
