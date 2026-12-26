// Zombie defence: the dead and the big one, what they do each step.
'use strict';
/* ---------- the dead ---------- */
const deadGrid = new Map(), deadKey = (x, y) => (Math.floor(y / 1.3) + 200) * 512 + Math.floor(x / 1.3) + 200; // who is near whom, made anew every step
function gridDead() { for (const c of deadGrid.values()) c.length = 0; for (const s of squads) if (s.horde && !DEAD[s.horde].boss) for (const o of s.men) { const k = deadKey(o.x, o.y), c = deadGrid.get(k); if (c) c.push(o); else deadGrid.set(k, [o]); } }
function crowdAt(x, y, r) { // how many of them stand within r
  let n = 0; const w = Math.ceil(r / 1.3);
  for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) { const c = deadGrid.get(deadKey(x + i * 1.3, y + j * 1.3)); if (c) for (const o of c) if (Math.hypot(o.x - x, o.y - y) < r) n++; }
  return n;
}
const HULL_GAP = 1.3; // they stand round a tank, not in it
let ourMen = [], officers = []; // of this step
const gateAhead = (m, x, y) => m.gates.find(g => g.hp > 0 && (chart.lines ? Math.abs(y - g.y) < chart.gate + .7 && g.x - x > -.3 && g.x - x < 1 : onX(g) ? Math.abs(y - g.y) < chart.gate + .7 && Math.sign(x) === Math.sign(g.x) && Math.abs(x) > chart.post[0] - .3 && Math.abs(x) < chart.post[0] + 1 : Math.abs(x - g.x) < chart.gate + .7 && Math.sign(y) === Math.sign(g.y) && Math.abs(y) > chart.post[1] - .3 && Math.abs(y) < chart.post[1] + 1));
function decide(o, m) { // where to, and what is within reach of his teeth: { man } or { pad } or { gate } or bunker
  o.prey = null; o.foe = '';
  const closed = !DEAD[o.squad.horde].low && gateAhead(m, o.x, o.y), out = square(o.x, o.y);
  let near = 4.5, man = null;
  for (const q of ourMen) { const d = Math.hypot(q.x - o.x, q.y - o.y) - (q.vehicle ? HULL_GAP : 0); if (d < near && (d < 1.2 || (!closed && straight(o, [q.x, q.y])))) { near = d; man = q; } }
  if (closed && !(man && near < 1.2)) { o.foe = 'gate'; o.at = m.gates.indexOf(closed); o.way = onX(closed) ? [-outward(closed), 0] : [0, -outward(closed)]; }
  else if (man) { o.foe = 'man'; o.prey = man; o.way = [(man.x - o.x) / (near || 1), (man.y - o.y) / (near || 1)]; }
  else {
    if (rimOf(o.x, o.y) < 0) for (const p of m.pads) if (p.type && p.hp > 0 && !chart.lines?.some(l => o.x < l !== p.x < l)) { const d = Math.hypot(p.x - o.x, p.y - o.y); if (d < near) { near = d; o.foe = 'pad'; o.at = p.k; o.way = [(p.x - o.x) / (d || 1), (p.y - o.y) / (d || 1)]; } }
    if (!o.foe) { if (out < 3.1) { o.foe = 'bunker'; const c = coreAt(); o.way = [(c[0] - o.x) / (out || 1), (c[1] - o.y) / (out || 1)]; } else o.way = chart.march?.(o) || downhill(waysIn(), o.x, o.y); }
  }
  o.quick = officers.some(q => q !== o && Math.hypot(q.x - o.x, q.y - o.y) < 7) ? 1.45 : 1;
}
function stepDead(o, dt) {
  const m = battle.mission, k = DEAD[o.squad.horde];
  if (o.up > 0) { o.up -= dt; o.pose = o.up > .55 ? (o.up * 3 | 0) % 2 ? POSE_CRAWL : POSE_CRAWL2 : 0; return; }
  if ((o.think -= dt) < 0 || !o.way) { o.think = .2 + Math.random() * .16; decide(o, m); }
  if (o.prey && o.prey.hp <= 0) { o.prey = null; o.foe = ''; }
  if (k.act && k.act(o, dt, m)) { o.rest = battle.time; return; } // he has something of his own to do, see zombieboss.js
  const pad = o.foe === 'pad' ? m.pads[o.at] : null, gate = o.foe === 'gate' ? m.gates[o.at] : null;
  const reach = o.prey ? Math.hypot(o.prey.x - o.x, o.prey.y - o.y) < 1.15 + (k.wide || 0) + (o.prey.vehicle ? HULL_GAP : 0) : pad ? pad.hp > 0 && Math.hypot(pad.x - o.x, pad.y - o.y) < 1.75 : gate ? gate.hp > 0 && outOf(gate, o.x, o.y) < .75 : o.foe === 'bunker' && square(o.x, o.y) < 2.75;
  let [tx, ty] = o.way, px = 0, py = 0;
  if (reach) {
    if (k === DEAD.bomber) { o.slain = 'self'; wound(o, 1e6, null); kill(o); return; }
    if ((o.bite -= dt) < 0) {
      o.bite = .75 + Math.random() * .35;
      if (o.prey) { wound(o.prey, k.bite * (o.prey.vehicle ? ZOMBIE.troops.bitten : 1), null); o.prey.squad.hitAgo = 0; if (o.prey.hp <= 0) kill(o.prey); }
      else if (pad) hurtPad(pad, k.bite);
      else if (gate) hurtGate(gate, k.smash || k.bite);
      else hurtBunker(k.bite * .35, o.x, o.y); // concrete: once they are at the wall there are some seconds left to drive them off
      hear('gnaw', o.x, o.y);
    }
    tx *= .15; ty *= .15;
  }
  const key = deadKey(o.x, o.y);
  for (let j = -512; j <= 512; j += 512) for (let i = -1; i <= 1; i++) { const c = deadGrid.get(key + j + i); if (c) for (const q of c) { const dx = o.x - q.x, dy = o.y - q.y, dd = dx * dx + dy * dy; if (q === o || dd > 1 || dd < 1e-6) continue; const e = Math.sqrt(dd), f = (1 - e) / e * .9; px += dx * f; py += dy * f; } }
  const v = o.pace * o.quick * snagged(o) * dt, vx = tx + px, vy = ty + py, n = Math.max(1, Math.hypot(vx, vy)), x0 = o.x, y0 = o.y;
  let nx = o.x + vx / n * v, ny = o.y + vy / n * v;
  const shut = !k.low && (chart.lines || rimOf(x0, y0) > -.1) && gateAhead(m, nx, ny); // nobody gets past boards that still stand
  if (shut && chart.lines) { if (outOf(shut, x0, y0) > -.1 && shut.x - nx < .5) nx = Math.min(x0, nx); }
  else if (shut) { if (onX(shut)) { if (Math.abs(nx) < chart.post[0] + .5) nx = x0; } else if (Math.abs(ny) < chart.post[1] + .5) ny = y0; }
  if (!navAt(nx, o.y) || navAt(o.x, o.y)) o.x = nx; if (!navAt(o.x, ny) || navAt(o.x, o.y)) o.y = ny;
  const went = Math.hypot(o.x - x0, o.y - y0);
  o.gait = (o.gait + (reach ? dt * 1.6 : went / (k === DEAD.runner ? 2.1 : 1.6))) % 1; o.pose = k.low ? o.gait < .5 ? POSE_CRAWL : POSE_CRAWL2 : Math.floor(o.gait * WALK) % WALK;
  turn(o, Math.atan2(o.way[1], o.way[0]), dt * 6);
}
function hurtPad(p, d) { p.hp -= d; p.hitAt = battle.time; if (p.hp <= 0) { p.hp = 0; p.fell = battle.time; hear('alarm'); tell(`${GUNS[p.type].name} 사수가 쓰러졌습니다. 포좌를 눌러 다시 배치하세요`); const m = battle.mission; for (const s of [-.7, .7]) layDown(m, p.x + s, p.y + .4, lookOf(0, 'mg')); } }
function hurtGate(g, d) {
  if (g.hp <= 0) return;
  g.hp = Math.max(0, g.hp - d); g.hitAt = battle.time;
  if (!g.hp) { const at = project(g.x, g.y, 0), o = project(0, 0, 0); hear('collapse', g.x, g.y, { loud: .5 }); hear('alarm'); tell(`${chart.words?.[battle.mission.gates.indexOf(g)] || `${at.sx < o.sx ? '왼쪽' : '오른쪽'} ${at.sy < o.sy ? '위' : '아래'}`} 문이 뚫렸습니다`); }
  showGate(g);
}
function showGate(g) { // its three pieces fall one after the other
  const own = things.filter(t => t.kind === 'barrier' && Math.hypot(middle(t).x - g.x, middle(t).y - g.y) < 2.5), stand = Math.ceil(g.hp / gateFull(g) * own.length - .01);
  own.forEach((t, k) => { const stage = (g.tier || 0) * 2 + (k < stand ? 0 : 1); if (t.stage !== stage) { t.stage = stage; pictureOf(t); const [x0, y0, x1, y1] = t.box; compose(Math.max(0, x0 - 5), Math.max(0, y0 - 5), Math.min(MAP_W, x1 + 5), Math.min(MAP_H, y1 + 5)); hear('snap', g.x, g.y); } }); // they block no cells, so the ways stay as they are
}
function hurtBunker(d, x, y) { // gathered into blows worth hearing
  const m = battle.mission, house = bunkerOf();
  m.sore += d; m.soreAt = battle.time;
  if (m.sore < 24 || !house || house.hp <= 0) return;
  batter(house, m.sore, { x, y }); m.sore = 0;
}
function layDown(m, x, y, look) { m.rising.push({ x, y, at: battle.time + ZOMBIE.rise }); if (look !== undefined) fallen.push({ x, y, team: look, dir: Math.random() * DIRS | 0, at: battle.time, who: -1 }); }
function stepRising(m) { // our own dead
  for (const r of m.rising) {
    if (men.some(o => o.raised > r.at - ZOMBIE.rise && Math.hypot(o.x - r.x, o.y - r.y) < 2)) { r.at = 0; continue; } // the medics were quicker
    if (battle.fires?.some(f => Math.hypot(f.x - r.x, f.y - r.y) < 1.5)) { r.at = 0; continue; } // burnt: he stays down
    if (battle.time < r.at || r.at === 0) continue;
    r.at = 0;
    const k = fallen.findIndex(f => f.team < deadFrom() && Math.hypot(f.x - r.x, f.y - r.y) < .6);
    if (k >= 0) fallen.splice(k, 1);
    rouse('walker', r.x, r.y, 1); hear('groan', r.x, r.y);
    if (!m.told.risen) { m.told.risen = true; tell('쓰러진 아군이 좀비로 일어났습니다. 불에 태우면 막을 수 있습니다'); }
  }
  m.rising = m.rising.filter(r => r.at > 0);
}

/* ---------- the big one ---------- */
function roadIn(g) { // from a grave through the nearest gate to the wall of the building in the middle
  if (g.way) return g.way.map(p => p.slice());
  const gate = battle.mission.gates.slice().sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0], u = Math.sign(gate.x), v = Math.sign(gate.y), far = Math.hypot(gate.x, gate.y);
  return gate.x && gate.y ? [onX(gate) ? [gate.x + u * 4.6, gate.y] : [gate.x, gate.y + v * 4.6], [gate.x, gate.y], [gate.x / far * 5, gate.y / far * 5]] : [[u * 14, v * 14], [u * 5, v * 5]];
}
const bossesAt = n => [chart.bosses[(n - 1) % 3], ...(n > 3 ? [chart.bosses[n % 3]] : [])]; // which of them come the n-th time: from the fourth on two at once
const bossHealth = (kind, m) => DEAD[kind].hp * (1 + (m.tigers - 1) * (m.tigers > 3 ? .6 : .8)) * ZOMBIE.level.health[m.level] * EASE * (m.tough || 1);
function wakeBoss(m, kind, from) { WAKE[kind](m, from); }
const WAKE = { tiger: wakeTiger };
function wakeTiger(m, from) {
  const g = chart.graves[from], path = roadIn(g);
  const o = rouse('tiger', ...(g.start || [g.x, g.y]), 0), hp = bossHealth('tiger', m);
  Object.assign(o, { vehicle: true, paint: 3, hp, max: hp, up: 0, turret: o.yaw, path, leg: 0, ram: 0 });
  shakeFrom(g.x, g.y, .7); hear('alarm'); hear('blast', g.x, g.y); tell(`좀비 티거가 ${graveSide(from)}에서 밀고 들어옵니다`);
}
const cube = v => v * v * v; // not **: browsers differ in its last digit
function stepTiger(o, dt) { // it knows no way round and fires nothing: it drives over whatever is in front of it
  const m = battle.mission, [cx, cy] = coreAt(), [gx, gy] = o.path[o.leg], d = Math.hypot(gx - o.x, gy - o.y), last = o.leg === o.path.length - 1, off = turnBy(o.yaw, last && d < .6 ? Math.atan2(cy - o.y, cx - o.x) : Math.atan2(gy - o.y, gx - o.x));
  if (d < 1.2 && !last) { o.leg++; return; }
  o.recoil -= dt; o.yaw += clamp(off, -.7 * dt, .7 * dt); o.turret = o.yaw + Math.sin(battle.time * .5 + o.squad.id) * .3;
  if (d > .6) { const v = barred(o) ? 0 : o.pace * cube(Math.max(0, Math.cos(off))) * dt; o.x += Math.cos(o.yaw) * v; o.y += Math.sin(o.yaw) * v; o.rolled += v; }
  else if ((o.ram -= dt) < 0) { o.ram = 2.3; hurtBunker(46, (o.x + cx) * .5, (o.y + cy) * .5); shakeFrom(o.x, o.y, .5); hear('stone', o.x, o.y); }
  for (const g of m.gates) if (g.hp > 0 && Math.hypot(g.x - o.x, g.y - o.y) < 3.4 && hurtGate(g, 1e6) !== false) shakeFrom(g.x, g.y, .6);
  for (const p of m.pads) if (p.type && p.hp > 0 && Math.hypot(p.x - o.x, p.y - o.y) < 3) hurtPad(p, 150 * dt);
  for (const q of ourMen) if (q.hp > 0 && Math.hypot(q.x - o.x, q.y - o.y) < (q.vehicle ? 4 : 2.2)) { wound(q, (q.vehicle ? 90 : 260) * dt, null); q.squad.hitAgo = 0; if (q.hp <= 0) kill(q); }
}
