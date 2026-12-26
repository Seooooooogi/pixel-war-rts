// Commanders: how the computer uses them, and how they and their calls look. The rules are in boss.js.
'use strict';
/* ---------- the computer ---------- */
function robotBoss(t, own, foes, due) { // due(kind, seconds): is it time to think about that call, and could it be made; from robotSupport()
  if (due('rush', 1.2)) robotRush(t, own, foes);
  if (due('stand', 1.2)) robotStand(t, own, foes);
  if (due('dive', 1.5)) robotDive(t, own, foes);
  if (due('repair', 1.5)) robotRepair(t, own);
  if (due('creep', 2.2)) robotCreep(t, own, foes);
  for (const kind of JUMPS) if (due(kind, 3, true)) robotJump(t, own, foes, kind); // paratroop.js
  for (const kind in MORE) if (MORE[kind].robot && due(kind, MORE[kind].every, MORE[kind].poor)) MORE[kind].robot(t, own, foes); // bossmore.js, sovietboss.js
}
function robotRush(t, own, foes) { // two squads or more in a fight close by: to win it, or to get out of being held down
  const near = foes.filter(o => !o.ghost);
  for (const s of own) {
    if (!canRush(s) || rear(s.type) || atBase(s) || !near.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 14)) continue;
    const group = own.filter(o => canRush(o) && !rear(o.type) && Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.rush.radius && (o.hitAgo < 2 || o.target));
    if (group.length < 2) continue;
    const ours = group.reduce((n, o) => n + strength(o), 0), theirs = near.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 15).reduce((n, o) => n + strength(o), 0);
    if (!(group.some(o => mood(o)) || group.length > 2 || group.some(o => o.target)) || ours < theirs * .7) continue;
    if (callSupport(t, 'rush', s.x, s.y)) { laterOn(t, 'rush', 30); return; }
  }
}
function robotStand(t, own, foes) { // two squads that hold their ground against as many or more
  const near = foes.filter(o => !o.ghost), firm = own.filter(o => canRush(o) && !atBase(o) && o.state === 'hold' && o.hitAgo < 2);
  for (const s of firm) {
    const group = firm.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.stand.radius);
    if (group.length < 2) continue;
    const ours = group.reduce((n, o) => n + strength(o), 0), theirs = near.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 17).reduce((n, o) => n + strength(o), 0);
    if (theirs < ours * .7 && !group.some(o => mood(o))) continue;
    if (callSupport(t, 'stand', s.x, s.y)) { laterOn(t, 'stand', 30); return; }
  }
}
function robotDive(t, own, foes) { // a tank or a gun that stands still, or squads close around one spot
  let best = null, top = 1.15;
  const near = foes.filter(o => !o.ghost && o.state === 'hold');
  for (const o of near) {
    if (whyNotHere(t, 'dive', o.x, o.y) || air().list.some(a => a.team === t && inZone(a, o))) continue;
    const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < SUPPORT.dive.radius ? bombWorth(s) * (isTank(s) ? 1.3 : crewed(s.type) || s.inside ? 1.2 : 1) : 0), 0);
    if (v > top) { top = v; best = o; }
  }
  if (best && callSupport(t, 'dive', best.x, best.y)) laterOn(t, 'dive', 35);
}
function robotRepair(t, own) {
  const s = own.filter(o => canMend(o) && healthOf(o) < .6 && !(atBase(o) && o.state === 'hold')).sort((a, b) => priceOf(b.type) - priceOf(a.type))[0];
  if (s && callSupport(t, 'repair', s.x, s.y)) laterOn(t, 'repair', 25);
}
function robotCreep(t, own, foes) { // along the line through squads that sit still
  if (own.length < 4) return;
  const near = foes.filter(o => !o.ghost && o.state === 'hold' && !support().list.some(a => a.team === t && a.marks.length && Math.hypot(a.x - o.x, a.y - o.y) < 8));
  let best = null, top = 1.2;
  for (const o of near) for (const q of near) {
    const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
    if (Math.hypot(o.x - q.x, o.y - q.y) > creepLong * 2 + 2 || whyNotHere(t, 'creep', x, y)) continue;
    let yaw = o === q ? flightTo(t, x, y) : angleTo(o, q);
    if (Math.abs(turnBy(yaw, flightTo(t, x, y))) > Math.PI / 2) yaw += Math.PI; // away from the own side
    const a = { x, y, yaw, left: 0 }, v = near.reduce((n, s) => n + (MORE.creep.hit(a, s) ? bombWorth(s) * (armored(s) ? .5 : crewed(s.type) ? 1.2 : 1) : 0), 0);
    if (v > top) { top = v; best = [x, y, yaw]; }
  }
  if (best && callSupport(t, 'creep', ...best)) laterOn(t, 'creep', 40);
}

/* ---------- the picture ---------- */
const diveFrames = [];
function diveFrame(team, yaw) { // one engine, bent wings and fixed wheels, so it cannot be taken for the other planes
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = team * PLANE_DIRS + d;
  if (diveFrames[k]) return diveFrames[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], { body, band } = TANK_PAINT[team], rod = (x, y, r0, r1, c) => capsule(P(...x), P(...y), r0, r1, () => c, 'solid');
  newTarget(120, 100, 60, 55); clearTarget();
  for (let f = -.45; f <= .5; f += .16) for (const s of [-1, 1]) { rod([f, s * .3, 1], [f, s * 1.2, .7], .12, .12, body); rod([f, s * 1.2, .7], [f, s * 2.5, 1.05], .12, .1, body); rod([f, s * 2.5, 1.05], [f, s * 3.3, 1.27], .1, .09, band); }
  for (const s of [-1, 1]) { rod([.35, s * 1.2, .65], [.4, s * 1.2, .2], .16, .13, body); rod([.4, s * 1.2, .12], [.4, s * 1.2, .12], .2, .2, BOOT); }
  rod([-2.8, 0, 1.2], [-.4, 0, 1.05], .16, .36, body); rod([-.4, 0, 1.05], [1.6, 0, .98], .38, .32, body); rod([1.65, 0, .98], [1.75, 0, .98], .28, .16, STEEL); rod([-.4, 0, 1.4], [.5, 0, 1.38], .22, .22, [150, 190, 206]);
  slab(a, -2.85, -2.3, -1.1, 1.1, 1.2, 1.3, body); slab(a, -2.9, -2.3, -.08, .08, 1.2, 2, band);
  diveFrames[k] = cut(outline);
  useTarget(field);
  return diveFrames[k];
}
function drawBossZone(kind, a, color, left, top) { // the ground a call will reach
  const p = SUPPORT[kind];
  if (MORE[kind].zone) { MORE[kind].zone(a, color, left, top); return; }
  if (kind !== 'creep') { if (jumping({ kind })) drawJumpZone(kind, a, color, left, top); else ringOf(a.x, a.y, p.radius, color, left, top, 2); return; }
  const put = (f, s) => { const q = project(...creepAt(a, f, s), 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); }, end = creepLong + 2, wide = p.half + 1;
  for (let f = -end; f <= end; f += .24) { put(f, wide); put(f, -wide); }
  for (let s = -wide; s <= wide; s += .24) { put(-end, s); put(end, s); }
  for (let r = 0; r < p.rows; r++) for (const s of [-1, 1]) for (let k = 0; k < 1.8; k += .2) put(r * p.step - creepLong + 1.2 - k, s * k * .55); // arrows: which way it walks
}
function drawBossCall(a, left, top) { // true when this file has drawn it
  const p = SUPPORT[a.kind], color = a.team !== me ? RED : YELLOW;
  if (MORE[a.kind].paint) return MORE[a.kind].paint(a, color, left, top);
  if (a.kind === 'rush' || a.kind === 'repair' || a.kind === 'stand') {
    if (a.left <= 0 && (a.team === me || shownAt(a.x, a.y))) ringOf(a.x, a.y, p.radius * (STILL ? 1 : Math.min(1, -a.left * 2 + .2)), color, left, top, 2);
    return true;
  }
  if (a.kind === 'creep') {
    if (a.left > 2 || STILL || (clock * 6 | 0) % 2) drawBossZone('creep', a, color, left, top);
    const q = project(a.x + p.half + 1, a.y + p.half + 1, 0), x = Math.round(q.sx) - left - 16, y = Math.round(q.sy) - top + 14;
    flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * (a.left > 0 ? a.left / p.fuse : 1 - a.done / a.marks.length)), 4, a.left > 0 ? color : AMBER);
    return false; // the shells on their way down are the same as in a barrage
  }
  if (a.kind === 'dive') {
    if (a.left > 0 && (STILL || (clock * 8 | 0) % 2)) { drawBossZone('dive', a, color, left, top); marker(a.x, a.y, color, left, top); }
    const t = a.left, yaw = a.yaw, r = -t * p.speed * (t > 0 ? .8 : 1.2), high = t > 0 ? lerp(p.low, p.high, Math.min(1, t / 2)) : lerp(p.low, p.high, Math.min(1, -t / 2.5)); // down along the line of flight, and up again
    if (Math.abs(r) < 60) {
      const f = diveFrame(a.team, yaw), x = a.x + Math.cos(yaw) * r, y = a.y + Math.sin(yaw) * r, q = project(x, y, high), g = project(x + SHADOW_X * high, y + SHADOW_Y * high, 0);
      drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 32);
    }
    if (t > 0 && t < p.fall) { const q = project(a.x, a.y, p.low * t / p.fall); flat(Math.round(q.sx) - left - 2, Math.round(q.sy) - top - 3, 4, 6, INK); }
    return true;
  }
  return jumping(a) && drawJump(a, left, top); // paratroop.js
}
function drawBossMarks(s, x, y) { // left of a squad's badge: two arrows up while it storms, a shield while it stands firm, a cross while it is being repaired
  drawMoreMarks(s, x, y); drawSovietMarks(s, x, y); drawJapanMarks(s, x, y); // bossmore.js, sovietboss.js, japanboss.js
  if (rushing(s)) { const lift = STILL ? 0 : (clock * 5 | 0) % 2; flat(x - 9, y - 1, 7, 10, INK); for (const j of [0, 4]) for (const [i, k] of [[2, 0], [1, 1], [3, 1], [0, 2], [4, 2], [2, 1]]) flat(x - 8 + i, y + 1 + j + k - lift, 1, 1, YELLOW); }
  if (standing(s)) { flat(x - 11, y, 9, 10, INK); flat(x - 10, y + 1, 7, 4, WHITE); flat(x - 9, y + 5, 5, 2, WHITE); flat(x - 8, y + 7, 3, 1, WHITE); flat(x - 7, y + 8, 1, 1, WHITE); }
  if (mending(s)) { flat(x - 11, y, 9, 9, INK); flat(x - 8, y + 1, 3, 7, WHITE); flat(x - 10, y + 3, 7, 3, WHITE); }
}
function drawGuardBadge(s, x, y) { // a star in the squad's badge
  [[6, 1, 1], [6, 2, 1], [5, 3, 3], [2, 4, 9], [4, 5, 5], [4, 6, 5], [3, 7, 3], [7, 7, 3]].forEach(([i, j, w]) => flat(x + i, y + j, w, 1, INK));
}
