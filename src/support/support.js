// More support beside the air strike: a smoke screen, an artillery barrage and a reconnaissance plane.
// CALLS lists all four in one shape, so the menu, the aiming (airaim.js) and the computer can treat them alike.
// Smoke stops sight and direct fire for both sides; shells that fly over it still land.
'use strict';
const SUPPORT = { // first: seconds before the first call, wait: between two calls of one side, fuse: from the call to its effect
  smoke: { manpower: 50, fuel: 0, first: 30, wait: 50, fuse: 2.2, clouds: 3, apart: 3.7, radius: 3.4, lasts: 18, grow: 1.8, thin: 3, off: 0, through: 1.6 }, // through: how much smoke a shot still gets through
  guns: { manpower: 130, fuel: 35, first: 150, wait: 100, fuse: 5, shells: 10, gap: .75, radius: 5.5, fall: .7, off: 13 },
  scout: { manpower: 40, fuel: 15, first: 45, wait: 60, fuse: 3, lasts: 16, radius: 12, orbit: 6.5, speed: 11, high: 9, off: 0 },
  react: [2, 4.5],                 // how long the computer needs to notice a barrage over its own squads
};
WEAPONS.howitzer = { blast: 2.5, soft: 80, pierce: 95, wreck: 85, fear: 34, size: 1.2 };
LOUD.salvo = [.4, .5]; LOUD.smokepop = [.3, .1];
RECIPES.salvo = [1, () => { const f = filter(), s = turning(); return wave(3.4, t => { let v = 0; for (const at of [0, .32, .7, 1.05]) if (t > at) v += Math.exp(-(t - at) / .4) * Math.min(1, (t - at) / .012); return Math.tanh((f.push(hiss(), 210).low * 3.2 + s(44) * .8) * v); }); }]; // guns a long way off
RECIPES.smokepop = [2, () => { const f = filter(), g = filter(); return wave(2.6, t => f.push(hiss(), slope(2400, 500, t, .03)).low * Math.exp(-t / .05) * 2 + g.push(hiss(), 3200, 1.2).band * Math.min(1, t / .15) * Math.exp(-t / .9) * .5); }];
todo.push('salvo', 'smokepop');

const veil = new Uint8Array(NAV * NAV); // cells full of smoke; lookFrom() in fog.js stops in them
function support() { // belongs to the battle, like battle.air
  if (battle.support) return battle.support;
  veil.fill(0);
  const kinds = Object.keys(CALLS).filter(k => k !== 'air'), each = f => Object.fromEntries(kinds.map(k => [k, [f(k), f(k)]])); // also those added by boss.js
  return battle.support = { list: [], clouds: [], felled: [], ready: each(k => SUPPORT[k].first), look: each(() => 0), veilAt: 0 };
}

/* ---------- what can be called; callsOf() in boss.js says which side has which, in the order of the menu ---------- */
const MORE = {}; // the calls of the commanders, which bring their own rules: see boss.js
const CALLS = {
  air: { name: '공중 폭격', key: 'KeyB', letter: 'B', price: AIR, turns: true, hint: '폭격할 곳', done: () => `폭격기가 ${AIR.fuse}초 뒤에 도착합니다` },
  guns: { name: '포병 사격', key: 'KeyH', letter: 'H', price: SUPPORT.guns, hint: '포격할 곳', done: () => `${SUPPORT.guns.fuse}초 뒤부터 포탄이 떨어집니다` },
  smoke: { name: '연막탄', key: 'KeyN', letter: 'N', price: SUPPORT.smoke, turns: true, hint: '연막을 칠 곳', done: () => '연막탄이 날아갑니다' },
  scout: { name: '정찰기', key: 'KeyJ', letter: 'J', price: SUPPORT.scout, hint: '정찰할 곳', done: () => `정찰기가 ${SUPPORT.scout.fuse}초 뒤에 도착합니다` },
};
const callWait = (t, kind) => kind === 'air' ? airWait(t) : Math.max(0, (support().ready[kind]?.[t] ?? 0) - battle.time, MORE[kind] && !MORE[kind].common ? guardWait(t) : 0); // boss.js: his own call has to wait for him
function whyNoCall(t, kind) {
  if (!callsOf(t).includes(kind)) return `${CALLS[kind].name}: 이 지휘관은 부를 수 없습니다`;
  if (kind === 'air') return whyNoStrike(t);
  const p = callTerms(t, kind), wait = callWait(t, kind);
  return battle.lesson && battle.teaches !== 'calls' ? '튜토리얼에서는 지원을 부를 수 없습니다' : MORE[kind] && !MORE[kind].common && guardWait(t) ? `${josa(bossTitle(t), '이', '가')} ${Math.ceil(guardWait(t))}초 뒤에 돌아옵니다` : wait > 0 ? `${CALLS[kind].name}: ${Math.ceil(wait)}초 뒤에 준비됩니다` : stock[t].manpower < p.manpower ? '인력이 모자랍니다' : stock[t].fuel < p.fuel ? '연료가 모자랍니다' : MORE[kind]?.not?.(t) || '';
}
function whyNotHere(t, kind, x, y) {
  if (kind === 'air') return whyNotThere(t, x, y);
  if (MORE[kind]) return edgeOf(x, y) > .97 ? '전장 밖입니다' : MORE[kind].where(t, x, y);
  const [bx, by] = BASES[1 - t];
  return edgeOf(x, y) > .97 ? '전장 밖입니다' : kind === 'scout' ? '' : Math.hypot(x - bx, y - by) < SUPPORT[kind].off ? '적 본부 근처에는 포격할 수 없습니다' : !seen[t][cellAt(x, y)] ? '아군 시야 안에서만 고를 수 있습니다' : '';
}
const usualYaw = (t, kind, x, y) => flightTo(t, x, y) + (kind === 'smoke' || CALLS[kind].across ? Math.PI / 2 : 0); // a screen stands across the way forward
function callSupport(t, kind, x, y, yaw = usualYaw(t, kind, x, y)) {
  if (kind === 'air') return callStrike(t, x, y, yaw);
  if (whyNoCall(t, kind) || whyNotHere(t, kind, x, y)) return false;
  const p = SUPPORT[kind], a = { kind, team: t, x, y, yaw, left: p.fuse, done: 0, warned: new Map(), marks: [], turn: Math.random() < .5 ? 1 : -1 };
  const cost = callTerms(t, kind); // growth.js: a commander may have learned to do it cheaper
  stock[t].manpower -= cost.manpower; stock[t].fuel -= cost.fuel; support().ready[kind][t] = battle.time + cost.wait;
  if (kind === 'smoke') a.marks = Array.from({ length: p.clouds }, (_, k) => [...cloudAt(a, k), k * .25]);
  if (kind === 'guns') a.marks = Array.from({ length: p.shells }, (_, k) => { const q = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.radius; return [x + Math.cos(q) * r, y + Math.sin(q) * r, k * p.gap + Math.random() * .4]; });
  MORE[kind]?.make?.(a);
  support().list.push(a);
  if (kind === 'guns') { hear('salvo'); if (t !== me) { hear('siren'); tell('적 포격이 옵니다. 붉은 원에서 벗어나세요'); } }
  if (kind === 'scout' && t !== me) tell('적 정찰기가 떴습니다');
  return true;
}
function cloudAt(a, k) { const r = (k - (SUPPORT.smoke.clouds - 1) / 2) * SUPPORT.smoke.apart; return [a.x + Math.cos(a.yaw) * r, a.y + Math.sin(a.yaw) * r]; }

/* ---------- one step ---------- */
function stepSupport(dt) {
  const u = support();
  for (const a of u.list) {
    const was = a.left; a.left -= dt;
    if (MORE[a.kind]) { MORE[a.kind].step(a, dt, was); continue; }
    if (a.kind === 'scout') {
      const p = SUPPORT.scout; // the engine is heard as it arrives and on each turn
      for (let at = 2.3; at > -p.lasts; at -= 3.9) if (was > at && a.left <= at) hear('plane', a.x, a.y, { loud: .55 });
      a.over = a.left < -p.lasts - 6;
      continue;
    }
    if (a.kind === 'guns' && a.left > -SUPPORT.guns.gap * SUPPORT.guns.shells) dodgeGuns(a, dt);
    a.marks.forEach(([x, y, late]) => { if (a.kind === 'guns' && was + late > .95 && a.left + late <= .95) hear('whistle', x, y); });
    while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) {
      const [x, y] = a.marks[a.done++];
      if (a.kind === 'smoke') { u.clouds.push({ x, y, at: battle.time, seed: Math.random() * 99 | 0 }); u.veilAt = 0; hear('smokepop', x, y); continue; }
      shellLands(x, y, a.team, WEAPONS.howitzer);
    }
    a.over = a.done >= a.marks.length;
  }
  if (u.list.some(a => a.over)) u.list = u.list.filter(a => !a.over);
  const t = u.felled.pop(); // one a step, as with bombs
  if (t && !t.stage) setStage(t, 1);
  if (u.clouds.length && battle.time >= u.veilAt) { u.veilAt = battle.time + .4; u.clouds = u.clouds.filter(c => c.sea || battle.time - c.at < SUPPORT.smoke.lasts); spreadVeil(u.clouds); }
  stepBosses(dt);
}
function shellLands(x, y, team, w) {
  const u = support();
  burst({ x, y, team, w }); shakeFrom(x, y, .4);
  const flat = things.filter(t => t.crush && !t.stage && !u.felled.includes(t) && (t.tree ? Math.hypot(middle(t).x - x, middle(t).y - y) < 1.4 : gapTo(t, x, y) < .5));
  if (flat.length) { u.felled.push(...flat); hear('snap', x, y); }
}

/* ---------- smoke ---------- */
function cloudSize(c) { // how far it reaches now; nothing once it is thin
  const p = SUPPORT.smoke, age = battle.time - c.at;
  return age > p.lasts - p.thin * .5 ? 0 : p.radius * Math.sqrt(Math.min(1, age / p.grow));
}
function spreadVeil(clouds) {
  veil.fill(0);
  for (const c of clouds) {
    const r = cloudSize(c), n = Math.ceil(r / CELL), i0 = cellOf(c.x), j0 = cellOf(c.y);
    for (let j = Math.max(0, j0 - n); j <= Math.min(NAV - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(NAV - 1, i0 + n); i++) if (Math.hypot(NAV0 + (i + .5) * CELL - c.x, NAV0 + (j + .5) * CELL - c.y) < r) veil[j * NAV + i] = 1;
  }
}
function smoked(a, b) { // does smoke hide b from a? men a step or two apart still see each other in it
  const clouds = battle.support?.clouds;
  if (!clouds || !clouds.length) return false;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  for (const c of clouds) {
    const r = cloudSize(c), along = (c.x - a.x) * ux + (c.y - a.y) * uy, aside = (c.x - a.x) * uy - (c.y - a.y) * ux;
    if (Math.abs(aside) >= r) continue;
    const half = Math.sqrt(r * r - aside * aside), s = Math.max(0, along - half), e = Math.min(d, along + half);
    if (e - s > SUPPORT.smoke.through) return true;
  }
  return false;
}

savePart('veil', () => veil, v => veil.set(v)); // savestate.js

/* ---------- reconnaissance ---------- */
const scouting = a => a.kind === 'scout' && a.left < 0 && a.left > -SUPPORT.scout.lasts;
function lookFromAbove(t, grid) { // walls hide nothing from the air, smoke does; called by lookAround() in fog.js
  for (const a of support().list) {
    if (a.team !== t || !scouting(a)) continue;
    const r = SUPPORT.scout.radius, n = Math.ceil(r / CELL), i0 = cellOf(a.x), j0 = cellOf(a.y);
    for (let j = Math.max(1, j0 - n); j <= Math.min(NAV - 2, j0 + n); j++) for (let i = Math.max(1, i0 - n); i <= Math.min(NAV - 2, i0 + n); i++) if ((i - i0) ** 2 + (j - j0) ** 2 <= n * n && !veil[j * NAV + i]) grid[j * NAV + i] = 1;
  }
}

/* ---------- the computer ---------- */
const inBarrage = (a, s) => MORE[a.kind] ? MORE[a.kind].hit(a, s) : Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.guns.radius + (s.inside ? .5 : 1.8);
function dodgeGuns(a, dt) { // like dodge() for bombs: out of the circle by the shortest way, once noticed
  const t = 1 - a.team, end = MORE[a.kind] ? MORE[a.kind].end(a) : a.left + SUPPORT.guns.gap * SUPPORT.guns.shells;
  if (!robots[t] && !battle.watch) return;
  for (const s of squads) {
    if (s.team !== t || !s.men.length || s.riding || s.state === 'retreat' || !inBarrage(a, s)) continue;
    if (!a.warned.has(s)) a.warned.set(s, SUPPORT.react[0] + Math.random() * (SUPPORT.react[1] - SUPPORT.react[0]));
    const wait = a.warned.get(s) - dt;
    a.warned.set(s, wait);
    if (wait > 0) continue;
    a.warned.set(s, 4); // and look again if it is still there
    const way = Math.hypot(s.x - a.x, s.y - a.y) > .5 ? angleTo(a, s) : flightTo(1 - t, a.x, a.y), out = SUPPORT.guns.radius + 4;
    const [gx, gy] = MORE[a.kind] ? MORE[a.kind].out(a, s) : [a.x + Math.cos(way) * out, a.y + Math.sin(way) * out];
    const [x, y] = freeNear(clamp(gx, -33, 33), clamp(gy, -33, 33), gridOf(s.type));
    s.target = null; s.siege = null;
    sendTo(s, x, y, s.face, false);
    s.think = Math.max(s.think, Math.min(end, 7)); // do not walk back in while shells are falling
  }
}
function robotSupport(t, own, foes, dt) {
  const look = support().look, due = (kind, every, poor) => { if (!look[kind] || !callsOf(t).includes(kind) || (look[kind][t] -= dt) > 0) return false; look[kind][t] = every * (.7 + Math.random() * .6); return (poor ? !callWait(t, kind) : !whyNoCall(t, kind)) && (MORE[kind] || !savesUp(t, SUPPORT[kind].fuel)); }; // poor: also when it cannot be paid yet
  if (due('smoke', 1.2)) robotSmoke(t, own, foes);
  if (due('guns', 2.2)) robotGuns(t, own, foes);
  if (due('scout', 4)) robotPlane(t, own, foes);
  robotBoss(t, own, foes, due);
}
const laterOn = (t, kind, most) => { support().ready[kind][t] += Math.random() * most; }; // a person does not call again on the very second
function robotSmoke(t, own, foes) { // a screen in front of squads that are held down in the open, across the line of fire
  const stuck = own.filter(s => mood(s) && s.hitAgo < 1.5 && !s.inside && !rear(s.type));
  for (const s of stuck) {
    if (mood(s) < 2 && stuck.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 10).length < 2) continue;
    const near = foes.filter(o => !o.ghost && o.type !== 'mortar').map(o => [Math.hypot(o.x - s.x, o.y - s.y) - (o.type === 'mg' ? 6 : 0), o]).sort((a, b) => a[0] - b[0])[0];
    if (!near) continue;
    const o = near[1], d = Math.hypot(o.x - s.x, o.y - s.y), way = angleTo(s, o), r = clamp(d * .5, 4.2, 7.5);
    if (d < 8.5 || d > 22 || smoked(s, o)) continue;
    if (callSupport(t, 'smoke', s.x + Math.cos(way) * r, s.y + Math.sin(way) * r, way + Math.PI / 2)) { laterOn(t, 'smoke', 35); return; }
  }
}
function robotGuns(t, own, foes) { // squads that sit still close together, first of all around a star
  if (own.length < 4) return;
  const near = foes.filter(o => !o.ghost && o.state === 'hold' && !air().list.some(a => a.team === t && inZone(a, o)));
  let best = null, top = 1.2 * styleOf(t).calls;
  for (const o of near) for (const q of near) {
    const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
    if (Math.hypot(o.x - q.x, o.y - q.y) > SUPPORT.guns.radius * 1.6 || whyNotHere(t, 'guns', x, y)) continue;
    const star = POINTS.some(p => p.kind === 'victory' && p.owner !== t && Math.hypot(p.x - x, p.y - y) < 7) ? 1.25 : 1;
    const v = star * near.reduce((n, s) => n + (Math.hypot(s.x - x, s.y - y) < SUPPORT.guns.radius ? bombWorth(s) * (armored(s) ? .5 : crewed(s.type) ? 1.2 : 1) : 0), 0);
    if (v > top) { top = v; best = [x, y]; }
  }
  if (best && callSupport(t, 'guns', ...best)) laterOn(t, 'guns', 40);
}
function robotPlane(t, own, foes) { // before going for a star nobody can see into, or to find guns that fire from the dark
  if (own.length < 3 || stock[t].manpower < 110) return;
  const hidden = foes.find(o => o.ghost && (o.type === 'mortar' || o.type === 'sniper') && battle.time - o.at > 4);
  const goal = hidden || POINTS.find(p => p.kind === 'victory' && p.owner === 1 - t && !seen[t][cellAt(p.x, p.y)] && own.some(s => s.plan === p && s.state === 'move' && Math.hypot(s.x - p.x, s.y - p.y) < 26));
  if (goal && callSupport(t, 'scout', goal.x, goal.y)) laterOn(t, 'scout', 60);
}

/* ---------- the picture ---------- */
const scoutFrames = [];
function scoutFrame(team, yaw) { // a small plane with one engine and its wing on top, so it cannot be taken for the bomber
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = team * PLANE_DIRS + d;
  if (scoutFrames[k]) return scoutFrames[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], { body, band } = TANK_PAINT[team];
  newTarget(110, 90, 55, 50); clearTarget();
  capsule(P(-2.3, 0, 1.05), P(-.3, 0, .9), .14, .32, () => body, 'solid'); capsule(P(-.3, 0, .9), P(1.2, 0, .85), .34, .28, () => body, 'solid'); capsule(P(1.25, 0, .85), P(1.32, 0, .85), .24, .2, () => STEEL, 'solid');
  capsule(P(.2, 0, 1.2), P(.6, 0, 1.15), .22, .2, () => [150, 190, 206], 'solid');
  slab(a, -.35, .55, -2.9, 2.9, 1.42, 1.56, body); for (const s of [-1, 1]) slab(a, -.33, .53, s > 0 ? 1.7 : -2.2, s > 0 ? 2.2 : -1.7, 1.45, 1.6, band);
  slab(a, -2.45, -1.95, -.95, .95, 1.1, 1.2, body); slab(a, -2.5, -2, -.08, .08, 1.1, 1.85, band);
  scoutFrames[k] = cut(outline);
  useTarget(field);
  return scoutFrames[k];
}
function scoutPlace(a) { // straight in, round and round, and straight out again
  const p = SUPPORT.scout, w = a.turn * p.speed / p.orbit, t = clamp(-a.left, 0, p.lasts), q = a.yaw - a.turn * Math.PI / 2 + w * t, yaw = q + a.turn * Math.PI / 2, r = a.left > 0 ? -a.left * p.speed : Math.max(0, -a.left - p.lasts) * p.speed;
  return { x: a.x + Math.cos(q) * p.orbit + Math.cos(yaw) * r, y: a.y + Math.sin(q) * p.orbit + Math.sin(yaw) * r, yaw };
}
function ringOf(x, y, r, color, left, top, step = 1.6) { // on top of everything, evenly spaced however large it is
  for (let a = 0, n = Math.round(r * 6.283 * 4.4 / step); a < n; a++) { const p = project(x + Math.cos(a / n * 6.283) * r, y + Math.sin(a / n * 6.283) * r, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; flat(sx, sy + 1, 2, 2, INK); flat(sx, sy, 2, 1, color); }
}
function drawCallZone(kind, a, color, left, top) { // the ground a call will reach
  if (kind === 'air') { drawZone(a, color, left, top); return; }
  if (MORE[kind]) { drawBossZone(kind, a, color, left, top); return; }
  if (kind === 'scout') { ringOf(a.x, a.y, SUPPORT.scout.radius, color, left, top, 3); marker(a.x, a.y, color, left, top); return; }
  if (kind === 'guns') {
    ringOf(a.x, a.y, SUPPORT.guns.radius + 1, color, left, top); marker(a.x, a.y, color, left, top);
    for (let k = 0; k < 6; k++) marker(a.x + Math.cos(k * 1.047) * 3.6, a.y + Math.sin(k * 1.047) * 3.6, color, left, top);
    return;
  }
  const spots = Array.from({ length: SUPPORT.smoke.clouds }, (_, k) => cloudAt(a, k)), r = SUPPORT.smoke.radius;
  for (const [x, y] of spots) for (let n = 0; n < 60; n++) { // one outline around all the clouds
    const px = x + Math.cos(n * .1047) * r, py = y + Math.sin(n * .1047) * r;
    if (spots.some(o => Math.hypot(o[0] - px, o[1] - py) < r - .05)) continue;
    const p = project(px, py, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; flat(sx, sy + 1, 2, 2, INK); flat(sx, sy, 2, 1, color);
  }
  for (const [x, y] of spots) marker(x, y, color, left, top);
}
const puffKinds = [];
function bakePuffs() { // round lumps of smoke in three sizes, two tones each
  for (const c of [[236, 230, 216], [212, 206, 198]]) for (const r of [.95, 1.25, 1.55]) {
    newTarget(56, 56, 28, 28); clearTarget();
    sphere(0, 0, 0, r, c, 'solid');
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + r; sphere(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .3 * (k % 2 ? 1 : -.2), r * .6, c, 'solid'); }
    puffKinds.push(cut(() => {}));
  }
  for (const f of puffKinds.slice()) puffKinds.push({ ...f, c: f.c.map(v => rgb((v & 255) * .5 | 0, (v >> 8 & 255) * .57 | 0, (v >> 16 & 255) * .8 | 0)) }); // the same by night, as dark as the ground in weather.js
  useTarget(field);
}
function drawPuff(f, sx, sy, depth, keep) { // keep: the share of its pixels that is drawn, so that it can thin out
  if (sx < -30 || sy < -30 || sx > VW + 30 || sy > VH + 30) return;
  for (let k = 0; k < f.n; k++) {
    const x = sx + f.x[k], y = sy + f.y[k];
    if (x < 0 || y < 0 || x >= VW || y >= VH || (keep < 1 && bayerAt(x, y) > keep)) continue;
    const i = y * VW + x, d = depth + f.d[k];
    if (d > vz[i]) { vz[i] = d; view[i] = f.c[k]; }
  }
}
function drawSmoke(left, top) { // after the fog, or the screen itself would be lost in the dark it makes
  const clouds = support().clouds, p = SUPPORT.smoke;
  if (!clouds.length) return;
  if (!puffKinds.length) bakePuffs();
  for (const c of clouds) {
    if (c.sea) { drawFogBank(c, left, top); continue; } // sealook.js
    const age = battle.time - c.at, grown = Math.sqrt(Math.min(1, age / p.grow)), keep = Math.min(1, (p.lasts - age) / p.thin);
    for (let k = 0; k < 24; k++) {
      const a = hash(k, c.seed) * 6.283 + (STILL ? 0 : Math.sin(battle.time * .35 + k) * .12), r = Math.sqrt((k + .5) / 24) * p.radius * .86 * grown, up = (.5 + hash(k, c.seed + 1) * 1.7) * grown + (STILL ? 0 : Math.sin(battle.time * .7 + k * 2.1) * .18);
      const q = project(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, up), size = Math.min(2, Math.floor(hash(k, c.seed + 2) * 3 * (.4 + grown * .6)));
      drawPuff(puffKinds[size + (k % 3 ? 0 : 3) + (battle.sky?.night ? 6 : 0)], Math.round(q.sx) - left, Math.round(q.sy) - top, q.d, keep);
    }
  }
}
function drawSupport(left, top) {
  for (const a of support().list) {
    const p = SUPPORT[a.kind], color = a.team !== me ? RED : YELLOW, blink = STILL || (clock * 6 | 0) % 2;
    if (MORE[a.kind] && drawBossCall(a, left, top)) continue;
    if (a.kind === 'scout') {
      if (a.team === me && a.left > -p.lasts) ringOf(a.x, a.y, p.radius, YELLOW, left, top, 5);
      const at = scoutPlace(a), f = scoutFrame(a.team, at.yaw), q = project(at.x, at.y, p.high), g = project(at.x + SHADOW_X * p.high, at.y + SHADOW_Y * p.high, 0);
      if (q.sx - left < -60 || q.sx - left > VW + 60 || q.sy - top < -60 || q.sy - top > VH + 160) continue;
      drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top);
      drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 30);
      continue;
    }
    if (a.kind === 'smoke' && a.team !== me) continue; // no warning: smoke hurts nobody
    if (!MORE[a.kind] && (a.left > 2 || blink)) drawCallZone(a.kind, a, color, left, top);
    if (a.kind === 'guns') { // time to the first shell, then what is left of the barrage
      const q = project(a.x + p.radius, a.y + p.radius, 0), x = Math.round(q.sx) - left - 16, y = Math.round(q.sy) - top + 12;
      flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * (a.left > 0 ? a.left / p.fuse : 1 - a.done / p.shells)), 4, a.left > 0 ? color : AMBER);
    }
    for (const [x, y, late] of a.marks) { // shells on their way down, steeply from the side of the guns
      const t = a.left + late, fall = p.fall || .6;
      if (t <= 0 || t > fall) continue;
      const [bx, by] = BASES[a.team], far = Math.hypot(x - bx, y - by) || 1, ux = (bx - x) / far, uy = (by - y) / far, at = k => project(x + ux * k * 9, y + uy * k * 9, k * 16), h = at(t / fall), e = at(t / fall + .09);
      for (let j = 0; j < 4; j++) flat(Math.round(lerp(h.sx, e.sx, j / 3)) - left - 1, Math.round(lerp(h.sy, e.sy, j / 3)) - top - 1, j ? 2 : 3, 3, INK);
    }
  }
}
function drawMiniSupport() {
  for (const a of support().list) {
    if (a.kind === 'smoke' || MORE[a.kind]?.quiet || a.kind === 'rush' || a.kind === 'repair' || a.kind === 'stand' || (a.kind === 'scout' ? a.left < -SUPPORT.scout.lasts : !STILL && (clock * 4 | 0) % 2)) continue;
    const p = project(a.x, a.y, 0), x = p.sx / MINI, y = p.sy / MINI, r = SUPPORT[a.kind].radius * S / MINI;
    for (const [wide, color] of [[3, '#1c1b19'], [1, a.team !== me ? '#de4a3a' : '#ffd60a']]) { mctx.strokeStyle = color; mctx.lineWidth = wide; mctx.beginPath(); mctx.ellipse(x, y, r, r / 2, 0, 0, 6.2832); mctx.stroke(); }
  }
  mctx.lineWidth = 1;
}
