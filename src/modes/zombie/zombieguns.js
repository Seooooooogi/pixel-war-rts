// Zombie defence: the weapons in the pits. Their table is GUNS in zombie.js.
'use strict';
/* ---------- the weapons in the pits ---------- */
function noteGun(p) { // its own line in the report after the battle, like a squad's
  const m = battle.mission, n = m.sold = (m.sold || 0) + 1, kind = { how: 'heavy', quad: 'at', flame: 'flamer' }[p.type] || p.type;
  p.by.id = -10 - n;
  if (battle.report) battle.report.squads[p.by.id] = { team: 0, type: kind, name: `${GUNS[p.type].name} 포좌`, look: lookOf(0, kind), vehicle: p.type === 'how', down: 0, tanks: 0, flags: 0, lost: 0, worth: 0, rank: 0, gone: false };
}
const padPrice = (type, level) => level > 3 ? wayPrice(type, level) : GUNS[type].price[level - 1]; // wayPrice: zombiepits.js
const padWorth = (p, most = 1e9) => { let sum = 0; for (let l = 1; l <= Math.min(p.level, most); l++) sum += padPrice(p.type, l); return sum; };
const padAgain = p => Math.round(padWorth(p, PITS.crew) * ZOMBIE.again), padBack = p => Math.round(padWorth(p) * ZOMBIE.sell * (p.hp > 0 ? 1 : .5));
function armPad(p, type) { Object.assign(p, { type, level: 1, way: 0, hp: ZOMBIE.crew, shot: .8, scan: 0, heat: 0, hot: false, burst: 0, mag: GUNS[type].mag?.[0] || 0, recoil: 0, prey: null, by: { pad: type, team: 0, type: { mg: 'mg', flame: 'flamer', mortar: 'mortar', at: 'at' }[type] || 'at', men: [], id: 0, rank: 0, state: 'hold' } }); noteGun(p); }
// what the player may do with a pit. Each returns a word why not, or nothing when it is done
function buyGun(k, type) {
  const m = battle.mission, p = m.pads[k], price = padPrice(type, 1);
  if (p.type) return '이미 무기가 있습니다';
  if (funds() < price) return '자금이 모자랍니다';
  stock[0].manpower -= price; armPad(p, type); return '';
}
function turnGun(k, face) { const p = battle.mission.pads[k]; p.face = face; p.prey = null; p.scan = 0; return ''; }
function crewGun(k) {
  const p = battle.mission.pads[k], price = padAgain(p);
  if (!p.type || p.hp > 0) return '이미 사수가 있습니다';
  if (crowdAt(p.x, p.y, 2)) return '포좌에 좀비가 있습니다';
  if (funds() < price) return '자금이 모자랍니다';
  stock[0].manpower -= price; p.hp = ZOMBIE.crew; p.shot = 1; return '';
}
function sellGun(k) { const p = battle.mission.pads[k]; if (!p.type) return '빈 포좌입니다'; stock[0].manpower += padBack(p); Object.assign(p, { type: null, level: 0, hp: 0, prey: null, by: null }); return ''; }

const val = (v, p) => Array.isArray(v) ? v[Math.min(p.level, v.length) - 1] : v;
function preyFor(p, g) { // the nearest it may shoot at, not always the very nearest, so that a crew does not waste its fire on one man
  const reach = val(g.range, p), list = [];
  for (const s of squads) if (s.horde) for (const o of s.men) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d > reach || (g.arc && Math.abs(turnBy(p.face, angleTo(p, o))) > g.arc)) continue;
    const big = DEAD[s.horde].boss, v = d + Math.random() * 4 + (p.type === 'at' ? (big ? -60 : s.horde === 'helmet' || s.horde === 'officer' || s.horde === 'shield' ? -14 : 0) : DEAD[s.horde].hard ? 30 : s.horde === 'bomber' ? -3 : s.horde === 'helmet' && p.type === 'mg' ? 4 : 0);
    list.push([v, o]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < Math.min(6, list.length); k++) if (clearShot(p, list[k][1])) return list[k][1];
  return null;
}
function crowdFor(p, g, blast) { // where a shell does most: a few of them at random, and whoever stands round them; aimed ahead of their steps
  const reach = val(g.range, p), all = []; let best = null, top = 0;
  for (const s of squads) if (s.horde) for (const o of s.men) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < reach && d > g.least) all.push(o); }
  for (let k = 0; k < Math.min(14, all.length); k++) { const o = all[Math.random() * all.length | 0], v = DEAD[o.squad.horde].boss ? 14 : crowdAt(o.x, o.y, blast * .8) + 1.5 * square(o.x, o.y) / -40; if (v > top || !best) { top = v; best = o; } }
  return best;
}
const padMuzzle = (p, pose, type) => muzzles[frameOf(lookOf(0, type), dirOf(p), pose)];
function tracer(p, mz, x, y, big) { const a = project(p.x, p.y, 0), b = project(x, y, .9); shots.push({ x0: Math.round(a.sx) + mz[0], y0: Math.round(a.sy) + mz[1], d0: a.d + mz[2], x1: b.sx, y1: b.sy, d1: b.d, age: 0, long: Math.hypot(x - p.x, y - p.y) / (big ? 60 : 95), big }); }
const softness = (o, how) => o.vehicle ? { pierce: .3, ball: .06 * (chart.eases?.[battle.mission?.level] ?? 1), shell: .8 }[how] : DEAD[o.squad.horde]?.[how] ?? 1;
function strike(o, amount, how, p) { if (o.hp <= 0) return; wound(o, amount * softness(o, how) * (.85 + Math.random() * .3), p.by); if (o.hp <= 0) kill(o); }
function line(p, yaw, far, wide, most, each) { // whoever stands in the way of a shot, nearest first
  const c = Math.cos(yaw), s = Math.sin(yaw), hit = [];
  for (const q of squads) if (q.horde) for (const o of q.men) { const dx = o.x - p.x, dy = o.y - p.y, on = dx * c + dy * s; if (on > .5 && on < far && Math.abs(dx * s - dy * c) < (o.vehicle ? 1.6 : wide)) hit.push([on, o]); }
  hit.sort((a, b) => a[0] - b[0]);
  const got = hit.slice(0, most), shield = p.type === 'at' || pitGun(p).how ? -1 : got.findIndex(h => h[1].squad.horde === 'shield'); if (shield >= 0) got.length = shield + 1; // steel plate: only a shell goes through it to those behind
  for (const h of got) each(h[1]);
  return got.length ? got[got.length - 1][0] : 0;
}
function stepGun(p, dt) {
  const g = pitGun(p); p.recoil -= dt;
  if (p.hp < ZOMBIE.crew && battle.time - (p.hitAt ?? -9) > 5) p.hp = Math.min(ZOMBIE.crew, p.hp + 14 * dt);
  if (p.type === 'mg') { p.heat = Math.max(0, p.heat - g.cool * dt * (p.hot ? 1.8 : 1)); if (p.hot && p.heat < .2) p.hot = false; }
  if (p.type === 'flame' && p.fired > 0) { p.fired -= dt; return; } // the jet sweeps by itself, see stepFlames()
  if ((p.scan -= dt) < 0 || (p.prey && p.prey.hp <= 0)) { p.scan = .25 + Math.random() * .15; p.prey = g.least ? crowdFor(p, g, shellOf(p).blast) : preyFor(p, g); }
  const o = p.prey; p.shot -= dt;
  if (!o) { p.burst = 0; if (p.type === 'quad' && p.mag < val(g.mag, p) && p.shot < -2) { p.mag = val(g.mag, p); } if (g.arc) turn(p, p.face, dt * 3); return; }
  const to = angleTo(p, o); turn(p, to, dt * (p.type === 'how' ? 3 : 8));
  if (p.shot > 0 || p.hot || Math.abs(turnBy(p.yaw, to)) > .25) return;
  if (p.type === 'mg') {
    if (!p.burst) p.burst = g.burst;
    const yaw = to + (Math.random() - .5) * .09, d = Math.hypot(o.x - p.x, o.y - p.y), far = line(p, yaw, val(g.range, p), .5, 1 + val(g.through, p), q => strike(q, val(g.damage, p), g.how || 'ball', p)) || d + 2;
    tracer(p, padMuzzle(p, POSE_MG_FIRE, 'mg'), p.x + Math.cos(yaw) * far, p.y + Math.sin(yaw) * far); p.recoil = .07; hear('mg', p.x, p.y);
    p.heat += val(g.heat, p); if (p.heat >= 1) { p.hot = true; p.burst = 0; }
    p.shot = --p.burst > 0 ? val(g.gap, p) : g.every;
  } else if (p.type === 'quad') {
    p.shot = 0;
    for (let n = 0; n < 2 && p.shot <= 0; n++) { // four barrels: two rounds at a time, and the whole gun sways across the crowd
      const yaw = p.yaw + Math.sin(battle.time * 2.6 + p.k) * g.sway * .5 + (Math.random() - .5) * g.sway, r = val(g.range, p) * .95, far = line(p, yaw, r, .6, 1 + val(g.through, p), q => strike(q, val(g.damage, p), q.vehicle ? 'shell' : 'flak', p)) || r * (.6 + Math.random() * .4);
      const x = p.x + Math.cos(yaw) * far, y = p.y + Math.sin(yaw) * far;
      tracer(p, gunMuzzle('quad', p.yaw, p.mag & 3), x, y); if (p.mag % 5 === 0) puffs.push({ x, y, age: -far / 95, seed: Math.random() * 99 | 0, hit: false });
      if (p.way) forkShot(p, g, x, y, far / 95);
      p.mag--;
    }
    p.recoil = .05; hear('flak', p.x, p.y); p.shot = p.mag > 0 ? g.gap * 2 : val(g.load, p); if (p.mag <= 0) p.mag = val(g.mag, p);
  } else if (p.type === 'at') {
    const r = val(g.range, p), far = line(p, to, r, .65, Math.ceil(val(g.through, p) * (chart.pierce ?? 1)), q => strike(q, val(g.damage, p) * (q.vehicle ? 1.25 : 1), 'shell', p)) || Math.hypot(o.x - p.x, o.y - p.y), x = p.x + Math.cos(to) * far, y = p.y + Math.sin(to) * far;
    tracer(p, padMuzzle(p, POSE_AT, 'at'), x, y, true); blasts.push({ x, y, age: -far / 60, seed: Math.random() * 99 | 0, size: .45, high: .6 }); hear('at', p.x, p.y); p.recoil = .2; p.shot = val(g.every, p); if (p.way) forkShot(p, g, x, y, far / 60);
  } else if (p.type === 'flame') {
    flames().push({ m: p, by: p.by, team: 0, x: p.x, y: p.y, yaw: to, far: Math.min(val(g.range, p), Math.hypot(o.x - p.x, o.y - p.y) + 2), to: o.squad, house: null, age: 0, hit: false, seed: Math.random() * 99 | 0 });
    p.by.power = val(g.power, p) * (chart.burn ?? 1); p.moving = false; p.fired = WEAPONS.flamer.long; hear('flame', p.x, p.y); p.shot = val(g.every, p); if (p.way) forkShot(p, g, o.x, o.y, .5);
  } else { // mortar and howitzer
    const w = shellOf(p), a = Math.random() * 6.28, r = Math.random() * w.scatter, slow = o.vehicle || o.up > 0 || battle.time - (o.rest ?? -9) < .1 ? 0 : o.pace * w.flight * .85, [ux, uy] = o.way || [0, 0];
    shells.push({ x0: p.x, y0: p.y, x: o.x + ux * slow + Math.cos(a) * r, y: o.y + uy * slow + Math.sin(a) * r, age: 0, team: 0, by: p.by, w });
    p.recoil = .3; hear(p.type === 'how' ? 'cannon' : 'mortar', p.x, p.y); hear('whistle', o.x, o.y, { late: .6 }); if (p.type === 'how') { shakeFrom(p.x, p.y, .3); const mz = gunMuzzle('how', p.yaw); shots.push({ ...flashAt(p, mz) }); }
    if (p.way) forkShot(p, g, shells.at(-1).x, shells.at(-1).y, w.flight);
    p.shot = g.salvo && (p.burst = (p.burst || g.salvo[0]) - 1) ? g.salvo[1] : val(g.every, p) * (.9 + Math.random() * .2);
  }
}
const flashAt = (p, mz) => { const a = project(p.x, p.y, 0), x = Math.round(a.sx) + mz[0], y = Math.round(a.sy) + mz[1]; return { x0: x, y0: y, d0: a.d + mz[2], x1: x + Math.cos(p.yaw + .785) * 40, y1: y + Math.sin(p.yaw + .785) * 20 - 26, d1: a.d + 9, age: 0, long: 9, big: true }; }; // only the flash: the shell itself is drawn on its way
