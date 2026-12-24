// Selecting and ordering squads, the signs drawn on the battlefield, and the panels around it.
'use strict';
const picked = new Set();
const COVER_COLORS = [rgb(222, 74, 58), rgb(250, 246, 226), rgb(255, 206, 60), rgb(96, 206, 92)];
const WHITE = rgb(250, 246, 226), YELLOW = rgb(255, 214, 10), RED = rgb(222, 74, 58), INK = rgb(28, 27, 25), AMBER = rgb(240, 150, 50);
const PAL = rgb(118, 196, 120); // a friend's squads and weapons: coop.js
const FLAG = [rgb(206, 176, 98), rgb(104, 142, 190), rgb(226, 220, 204)];
const mine = () => battle.watch ? [] : squads.filter(s => s.team === me && s.men.length && !s.convoy && isOwn(s)).sort((a, b) => a.slot - b.slot);
const chosen = () => squads.filter(s => picked.has(s) && s.men.length);

/* ---------- signs on the ground ---------- */
function groundDot(x, y, color, left, top) { // two pixels wide with a dark underline, or it reads as a flower
  const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
  for (const i of [0, 1]) { dot(sx + i, sy + 1, p.d + .5, INK); dot(sx + i, sy, p.d + .5, color); }
}
function hidden(x, y, left, top) { // a pixel of the view that a standing building covers
  const t = x >= 0 && y >= 0 && x < VW && y < VH && map.owner[(y + top) * MAP_W + x + left];
  return !!t && things[t - 1]?.hp > 0;
}
const ringDot = (x, y, color, left, top) => ringSpot(project(x, y, 0), color, left, top);
function ringSpot(p, color, left, top) { // like groundDot, and still to be seen, thinner, on a building that stands in front
  const sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
  if (hidden(sx, sy, left, top) && p.d + .5 <= vz[sy * VW + sx]) flat(sx, sy, 2, 1, color); else for (const i of [0, 1]) { dot(sx + i, sy + 1, p.d + .5, INK); dot(sx + i, sy, p.d + .5, color); }
}
function marker(x, y, color, left, top) { // a small diamond with a dark edge
  const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
  for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) {
    const r = Math.abs(i) + Math.abs(j) * 2;
    if (r <= 6) flat(sx + i, sy + j, 1, 1, r >= 5 ? INK : color); // always on top, so cover never hides it
  }
}
let plan = null, orders = [];
function drawArc(x, y, face, color, left, top, type = 'mg') {
  const w = armsFor(me, type), far = w.range * highReach({ x, y });
  for (const side of [-1, 1]) for (let r = 1.4; r < far; r += .42) groundDot(x + Math.cos(face + side * w.arc) * r, y + Math.sin(face + side * w.arc) * r, color, left, top);
  for (let a = -w.arc; a <= w.arc; a += .022) groundDot(x + Math.cos(face + a) * far, y + Math.sin(face + a) * far, color, left, top);
}
function drawGroundSigns(left, top) {
  if (!chart.only) drawFlagSigns(left, top); // a map made for one mode shows no flags
  if (aimedCar) ringCar(aimedCar, YELLOW, left, top);
  drawMissionGround(left, top);
  drawSquadSigns(left, top);
}
const signSpots = new WeakMap(); // for a list of borders or a point: where its signs are on the map
function spotsOf(of, key, make) {
  let s = signSpots.get(of);
  if (!s || s.key !== key || s.map !== map || s.lifted !== lifted) signSpots.set(of, s = { key, map, lifted, list: make() });
  return s.list;
}
function drawFlagSigns(left, top) {
  const lines = spotsOf(borders, borders.length, () => borders.map(([x, y]) => project(x, y, 0)));
  for (let n = 0; n < borders.length; n++) { // sector borders, in the colour of whoever holds one side
    const a = borders[n][2], b = borders[n][3], i = POINTS[a].owner, j = POINTS[b].owner;
    if (i === j && i !== NONE) continue;
    const p = lines[n];
    dot(p.sx - left, p.sy - top, p.d + .4, FLAG[i !== NONE ? i : j]);
  }
  for (const pt of POINTS) { // capture rings: the filled part is how far the flag has come
    if (pt.kind === 'base') continue;
    const by = pt.owner === NONE ? pt.by : pt.owner, shift = pt.fight && (clock * 4 | 0) % 2;
    const ring = spotsOf(pt, pt.x + pt.y * 1e4 + MATCH.radius * 1e8, () => { const r = MATCH.radius, list = []; for (let a = 0; a < 6.283; a += .035) list.push(project(pt.x + Math.cos(a - 2.3) * r, pt.y + Math.sin(a - 2.3) * r, 0)); return list; });
    for (let a = 0, n = 0; a < 6.283; a += .035, n++) {
      const done = a / 6.283 < pt.hold && by !== NONE;
      if (!done && (a / .105 | 0) % 2) continue;
      ringSpot(ring[n], shift ? RED : done ? FLAG[by] : WHITE, left, top);
    }
  }
  drawBaseRings(left, top);
}
function drawSquadSigns(left, top) {
  for (const s of chosen()) {
    if (s.riding) { ringCar(s.riding, WHITE, left, top); continue; }
    if ((['sniper', 'rocket', 'flamer', 'medic'].includes(s.type) || (s.type === 'heavy' && lobs(s))) && s.state === 'hold') for (let a = 0, r = s.type === 'medic' ? MEDIC.reach : rangeOf(s); a < 6.283; a += .045) { const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r; if (edgeOf(x, y) < .94) groundDot(x, y, YELLOW, left, top); } // how far he reaches
    if (s.inside) { ringHouse(s.inside, WHITE, left, top); continue; }
    if (isShip(s)) { drawShipSigns(s, left, top); continue; } // sealook.js
    if (isTank(s)) { const m = s.men[0], r = s.type === 'heavy' ? 3.5 : 2.9; for (let a = 0; a < 6.283; a += .05) groundDot(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, WHITE, left, top); if (r > 3 && lobs(s) && s.state === 'hold') for (let a = 0, w = armsOf(s).least; a < 6.283; a += .09) groundDot(s.x + Math.cos(a) * w, s.y + Math.sin(a) * w, YELLOW, left, top); } // the inner ring: too close to hit
    else if (armored(s)) ringCar(s, WHITE, left, top, 2.6);
    else for (const m of s.men) {
      for (let a = 0; a < 6.283; a += .13) groundDot(m.x + Math.cos(a) * .72, m.y + Math.sin(a) * .72, WHITE, left, top);
    }
    if (armsOf(s).arc && !(plan && plan.arc)) {
      const at = s.state === 'move' ? s.men[0].goal : [s.men[0].x, s.men[0].y];
      drawArc(at[0], at[1], s.face, s.state === 'hold' && s.setup <= 0 ? YELLOW : WHITE, left, top, s.type);
    }
  }
  if (aimed && goesIn(aimed)) ringHouse(aimed, YELLOW, left, top);
  if (plan) {
    if (plan.arc) drawArc(plan.arc[0], plan.arc[1], plan.face, WHITE, left, top, plan.arcType);
    if (plan.drag) for (let r = .8; r < 4; r += .3) groundDot(plan.x + Math.cos(plan.face) * r, plan.y + Math.sin(plan.face) * r, YELLOW, left, top);
  }
  orders = orders.filter(o => clock - o.at < .5);
  for (const o of orders) { const r = 1.3 - (clock - o.at) * 2; for (let a = 0; a < 6.283; a += .15) groundDot(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, o.color, left, top); }
}
function flat(x, y, w, h, color) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < VW && b < VH) view[b * VW + a] = color; } }
function drawMarkers(left, top) {
  for (const s of chosen()) if (s.state === 'move' && !isShip(s)) for (const m of s.men) if (m.moving) marker(m.goal[0], m.goal[1], COVER_COLORS[coverFacing(m.goal[0], m.goal[1], s.face)], left, top);
  if (plan) for (const [x, y, c] of plan.slots) marker(x, y, seamen() ? WHITE : COVER_COLORS[c], left, top);
}
const badgeAt = s => { if (s.inside) { const c = middle(s.inside), q = project(c.x, c.y, s.inside.height * .85); return [Math.round(q.sx), Math.round(q.sy) - 14]; } const p = project(s.x, s.y, 0); return [Math.round(p.sx) + badgeAside(s), Math.round(p.sy) - (armored(s) ? 46 : 38)]; };
function drawBadges(left, top) {
  drawCarry(left, top);
  drawHouses(left, top); if (!chart.only) drawBaseSigns(left, top);
  if (!chart.only) for (const pt of POINTS) if (pt.kind === 'victory') {
    const p = project(pt.x, pt.y, 5.6), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top - 9;
    star((i, j, edge) => flat(x + i, y + j, 1, 1, edge ? INK : pt.owner < 2 ? FLAG[pt.owner] : WHITE));
  }
  for (const s of squads) {
    if (!s.men.length || !shown(s) || s.riding || (s.horde && s.horde !== 'tiger')) continue; // zombie.js: a horde carries no badge
    const [bx, by] = badgeAt(s), x = bx - left - 7, y = by - top, m = mood(s), blink = (clock * 4 | 0) % 2;
    drawRank(s, x, y); drawBossMarks(s, x, y); drawGear(s, x, y); drawBrawl(s, x, y); drawSlope(s, x, y);
    flat(x - 1, y - 1, 15, 11, picked.has(s) ? YELLOW : m && blink ? RED : INK); flat(x, y, 13, 9, s.state === 'retreat' ? WHITE : isOwn(s) ? FLAG[s.team] : PAL);
    if (s.state === 'retreat') { for (let k = 0; k < 4; k++) { const i = s.team ? 8 - k + 1 : 4 + k - 1; flat(i + x, y + 4 - k, 1, k * 2 + 1, INK); } }
    else if (s.type === 'tank') { flat(x + 2, y + 5, 9, 3, INK); flat(x + 4, y + 2, 4, 3, INK); flat(x + 8, y + 3, 4, 1, INK); }
    else if (s.type === 'heavy') drawHeavyBadge(s, x, y);
    else if (s.type in CARS) drawCarBadge(s, x, y);
    else if (isShip(s)) drawShipBadge(s, x, y);
    else if (isGuard(s)) drawGuardBadge(s, x, y);
    else if (s.type === 'para') drawParaBadge(s, x, y);
    else if (s.type === 'at') { flat(x + 3, y + 3, 9, 1, INK); flat(x + 5, y + 2, 1, 4, INK); flat(x + 4, y + 5, 3, 3, INK); flat(x + 1, y + 7, 3, 1, INK); }
    else if (s.type === 'mortar') { for (let k = 0; k < 5; k++) flat(x + 4 + k, y + 6 - k, 2, 1, INK); flat(x + 3, y + 7, 7, 1, INK); }
    else if (s.type === 'assault') { for (const dx of [2, 6]) for (let k = 0; k < 4; k++) { flat(x + dx + k, y + 1 + k, 2, 1, INK); flat(x + dx + 3 - k, y + 4 + k, 2, 1, INK); } }
    else if (s.type === 'sniper') { flat(x + 6, y, 1, 3, INK); flat(x + 6, y + 6, 1, 3, INK); flat(x + 2, y + 4, 3, 1, INK); flat(x + 8, y + 4, 3, 1, INK); flat(x + 6, y + 4, 1, 1, INK); flat(x + 4, y + 1, 5, 1, INK); flat(x + 4, y + 7, 5, 1, INK); flat(x + 3, y + 2, 1, 5, INK); flat(x + 9, y + 2, 1, 5, INK); }
    else if (s.type === 'rocket') { for (let k = 0; k < 6; k++) flat(x + 2 + k, y + 7 - k, 2, 1, INK); flat(x + 8, y + 1, 3, 1, INK); flat(x + 9, y + 1, 2, 3, INK); flat(x + 1, y + 5, 1, 3, INK); flat(x + 1, y + 7, 3, 1, INK); }
    else if (s.type === 'flamer') { for (const [i, h] of [[4, 3], [5, 5], [6, 7], [7, 6], [8, 3]]) flat(x + i, y + 8 - h, 1, h, INK); flat(x + 6, y + 5, 1, 3, FLAG[s.team]); flat(x + 9, y + 3, 1, 2, INK); }
    else if (s.type === 'medic') { flat(x + 5, y + 1, 3, 7, INK); flat(x + 3, y + 3, 7, 3, INK); flat(x + 6, y + 2, 1, 5, WHITE); flat(x + 4, y + 4, 5, 1, WHITE); }
    else if (s.type === 'mg') { flat(x + 2, y + 3, 9, 2, INK); flat(x + 5, y + 5, 1, 2, INK); flat(x + 4, y + 7, 1, 1, INK); flat(x + 6, y + 7, 1, 1, INK); }
    else for (let k = 0; k < 7; k++) { flat(x + 3 + k, y + 1 + k, 1, 1, INK); flat(x + 9 - k, y + 1 + k, 1, 1, INK); }
    if (armored(s)) { const h = healthOf(s); flat(x - 1, y + 11, 15, 4, INK); flat(x, y + 12, Math.ceil(13 * h), 2, h > .55 ? WHITE : h > .3 ? AMBER : RED); drawLoad(s, x, y); continue; }
    const w = s.size * 3 + 1, px = bx - left - (w >> 1);
    flat(px, y + 11, w, 4, INK);
    for (let k = 0; k < s.size; k++) if (k < s.men.length) flat(px + 1 + k * 3, y + 12, 2, 2, s.men[k].hp > 55 ? WHITE : AMBER);
    if (s.fear > 12 && s.state !== 'retreat') { flat(x - 1, y + 16, 15, 3, INK); flat(x, y + 17, Math.round(13 * s.fear / 100), 1, m === 2 ? RED : m ? AMBER : YELLOW); }
    if (crewed(s.type) && s.state === 'hold' && s.setup > 0) { flat(x - 1, y - 5, 15, 3, INK); flat(x, y - 4, Math.round(13 * clamp(1 - s.setup / setupOf(s), 0, 1)), 1, WHITE); }
  }
}

function drawHouses(left, top) { // how much a building has left, while it is being shelled or aimed at
  for (const t of things) {
    if (!t.hp || (t !== aimed && !(battle.time - (t.shaken ?? -9) < 4) && !chosen().some(s => s.siege === t))) continue;
    const c = middle(t), p = project(c.x, c.y, t.height * .8), x = Math.round(p.sx) - left - 14, y = Math.round(p.sy) - top;
    flat(x - 1, y - 1, 30, 5, INK); flat(x, y, Math.ceil(28 * t.hp / t.full), 3, t.hp > t.full * .66 ? WHITE : AMBER);
  }
}
let aimed = null;
function flagAt([vx, vy], touch = !!act && act.kind !== 'order') { // the flag whose star, pole, cloth or ring is under the pointer, also where a building hides it
  const wide = touch ? Math.max(9, 16 / scale) : 7, over = buildingUnder([vx, vy]), ring = MATCH.radius * (over ? ringOver(over) : 1);
  let best = null, least = 1;
  if (!chart.only) for (const p of POINTS) {
    if (p.kind === 'base' || offStorey(p)) continue;
    const foot = project(p.x, p.y, 0), star = p.kind === 'victory', dx = vx + camLeft() - foot.sx, up = foot.sy - camTop() - vy;
    const high = foot.sy - project(p.x, p.y, star ? 5.6 : 4.4).sy, top = high + (star ? 14 : 2) + (touch ? 5 : 0);
    const pole = up > 0 && up < top && dx > -wide && dx < (up > high * .6 && up < high ? 26 : wide), w = unprojectMap(vx + camLeft(), vy + camTop());
    const d = Math.min(pole ? Math.abs(dx) / 40 : 1, Math.hypot(w.x - p.x, w.y - p.y) / ring);
    if (d < least) { least = d; best = p; }
  }
  return best;
}
const ringShare = new WeakMap();
function ringOver(house) { // how much of a hidden ring wins over the building in front of it: all of it, unless too little of the building would be left to press
  if (ringShare.has(house)) return ringShare.get(house);
  const id = things.indexOf(house) + 1;
  let all = 0, lost = 0;
  for (let y = 0; y < MAP_H; y += 3) for (let x = 0; x < MAP_W; x += 3) if (map.owner[y * MAP_W + x] === id) {
    const w = unprojectMap(x, y); all++;
    if (POINTS.some(p => p.kind !== 'base' && Math.hypot(w.x - p.x, w.y - p.y) < MATCH.radius)) lost++;
  }
  const share = lost > all * .4 ? .5 : 1; ringShare.set(house, share); return share;
}
const spotAt = at => { const w = toWorld(at), p = flagAt(at); return p && Math.hypot(w.x - p.x, w.y - p.y) > MATCH.radius ? { x: p.x, y: p.y } : w; }; // a star or a pole stands for the ground at its foot
const houseAt = at => flagAt(at) ? null : buildingUnder(at);
function buildingUnder([vx, vy]) { const id = map.owner[clamp(Math.floor(vy) + camTop(), 0, MAP_H - 1) * MAP_W + clamp(Math.floor(vx) + camLeft(), 0, MAP_W - 1)], t = id && things[id - 1]; return t && (t.hp > 0 || t.oil && !t.stage) ? t : null; }

/* ---------- finding things under the pointer ---------- */
const toView = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - padX) / scale, (e.clientY - r.top - padY) / scale]; };
const toWorld = ([vx, vy]) => unprojectMap(vx + camLeft(), vy + camTop());
function unprojectMap(sx, sy) { const u = (sx - MAP_OX) / S, v = (sy - MAP_OY) / (S * SIN), [x, y] = chart.lift ? hitGround(heightsOf(chart), chart.most, (u + v) / R2, (v - u) / R2) : [(u + v) / R2, (v - u) / R2]; return { x: clamp(x, -HALF, HALF), y: clamp(y, -HALF, HALF) }; }
const squadAt = (at, team) => squadNear(at, team, 13).s;
function squadNear([vx, vy], team, reach, only) {
  let best = null;
  for (const s of squads) {
    if (only && s !== only || s.team !== team || !s.men.length || !shown(s) || s.riding || s.horde || ((s.convoy || !isOwn(s)) && s.team === me)) continue;
    const [bx, by] = badgeAt(s);
    if (Math.abs(vx + camLeft() - bx) < 9 && Math.abs(vy + camTop() - by - 6) < 10) return { s, d: 0 };
    for (const m of s.men) { const p = project(m.x, m.y, 0), d = Math.hypot(p.sx - camLeft() - vx, p.sy - 10 - camTop() - vy) - (m.vehicle ? 12 : 0); if (d < reach) { reach = d; best = s; } }
  }
  return { s: best, d: reach };
}
const pickedAt = new WeakMap(); // when each squad was last chosen, to take turns where several stand on one spot
let picks = 0;
function tapOwn(at) { // the squad a tap means. One already chosen gains nothing from being tapped, so its neighbours come first
  const near = touchReach(), house = buildingUnder(at), guest = house && guestOf(house), foe = squadNear(at, 1 - me, near), on = [];
  for (const s of mine()) {
    if (s.riding) continue;
    const d = squadNear(at, me, near * 1.3, s);
    if (d.s) on.push({ s, d: d.d });
  }
  const hit = on.filter(o => o.d === 0), sure = hit.length ? hit : on.filter(o => o.d < near && !(foe.s && foe.d < o.d));
  if (sure.length) {
    if (multi) return sure.sort((a, b) => a.d - b.d)[0].s;
    const others = sure.filter(o => !picked.has(o.s));
    if (!others.length || picked.size > 1) return sure.sort((a, b) => a.d - b.d)[0].s;
    if (others.length < sure.length) others.sort((a, b) => (pickedAt.get(a.s) || 0) - (pickedAt.get(b.s) || 0)); else others.sort((a, b) => a.d - b.d);
    return others[0].s;
  }
  if (foe.s || flagAt(at, true)) return null;
  if (guest && guest.team === me && (multi || !picked.has(guest))) return guest;
  const by = on.filter(o => !picked.has(o.s)).sort((a, b) => a.d - b.d)[0]; // a near miss
  return by && !house ? by.s : null;
}
function pick(list, add) { if (list.length > 1) list = list.filter(s => !s.riding); if (!add) picked.clear(); for (const s of list) add && picked.has(s) ? picked.delete(s) : (picked.add(s), pickedAt.set(s, ++picks)); plan = null; if (list.length) { hear('tick'); shoutOrder('pick'); } }

/* ---------- orders ---------- */
function facingFor(s, x, y) { // look at the nearest enemy, or the way the squad is heading
  let near = 24, face = Math.hypot(x - s.x, y - s.y) > 1 ? Math.atan2(y - s.y, x - s.x) : s.face;
  for (const o of squads) if (o.team !== s.team && o.men.length && shown(o)) { const d = Math.hypot(o.x - x, o.y - y); if (d < near) { near = d; face = Math.atan2(o.y - y, o.x - x); } }
  return face;
}
function spread(list, x, y, face) { // several squads line up side by side
  return list.map((s, k) => { const off = (k - (list.length - 1) / 2) * (seamen() ? 6.5 : 5); return [s, x - Math.sin(face) * off, y + Math.cos(face) * off]; });
}
function planAt(x, y, face) {
  const list = chosen().filter(s => s.state !== 'retreat');
  if (!list.length) return null;
  const f = face ?? facingFor(list[0], x, y), slots = [];
  let arc = null, arcType = 'mg';
  for (const [s, px, py] of spread(list, x, y, f)) { const got = chooseSlots(s, px, py, f, s.men.length); slots.push(...got); if (armsOf(s).arc) { arc = got[0]; arcType = s.type; } }
  return { x, y, face: f, slots, arc, arcType, drag: face !== undefined };
}
function command(x, y, face) {
  const list = chosen(), f = face ?? (list[0] && facingFor(list[0], x, y));
  let any = false;
  for (const [s, px, py] of spread(list, x, y, f)) any = orderMove(s, px, py, f) || any;
  if (any) { orders.push({ x, y, at: clock, color: WHITE }); hear('ack'); shoutOrder('move'); }
  plan = null;
}
function siege(house) {
  let any = false;
  for (const s of chosen()) any = useHouse(s, house) || any;
  if (any) { hear('ack'); shoutOrder('house', house); }
  const c = middle(house); if (any) orders.push({ x: c.x, y: c.y, at: clock, color: goesIn(house) ? YELLOW : RED });
  plan = null;
}
function attack(enemy) {
  let any = false;
  for (const s of chosen()) any = orderAttack(s, enemy) || any;
  if (any) { hear('ack'); shoutOrder('attack'); }
  if (any) orders.push({ x: enemy.x, y: enemy.y, at: clock, color: RED });
  plan = null;
}
function retreat() { let any = false; for (const s of chosen()) any = orderRetreat(s) || any; if (any) { hear('retreat'); shoutOrder('back'); } if (any) say(seamen() ? '항구로 돌아갑니다. 항구에서 배를 고칩니다' : '후퇴합니다. 본부에서 인력으로 병사를 채웁니다'); plan = null; }

/* ---------- mouse, trackpad and touch ---------- */
// Mouse: left picks, right orders. Touch: a squad (or its card) is dragged to where it should go; dragging bare ground moves the view.
let act = null, multi = false;
const fingers = new Map();
const boxSign = $('box'), active = () => running && !battle.over;
const touchReach = () => Math.max(13, 24 / scale);
const inside = (el, e) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
const drop = () => { act = null; plan = null; aimed = null; aimedCar = null; boxSign.style.display = 'none'; };
function touched(at) { // the squad under a finger, the nearer one when two sides are close together
  const own = squadNear(at, me, touchReach()), foe = squadNear(at, 1 - me, touchReach());
  return !foe.s || (own.s && own.d <= foe.d) ? { own: own.s } : { foe: foe.s };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!active()) return;
  const touch = e.pointerType === 'touch';
  if (touch) { usesTouch(); openMake(false); fingers.set(e.pointerId, [e.clientX, e.clientY]); }
  if (touch && fingers.size === 2) { // a second finger: zoom, or call off a drag
    if (act && act.kind === 'send' && act.moved) say('이동을 취소했습니다');
    drop(); act = { kind: 'pinch', ...grip() }; canvas.setPointerCapture(e.pointerId); return;
  }
  if (act) return;
  canvas.setPointerCapture(e.pointerId);
  const right = e.button === 2 || (e.button === 0 && e.ctrlKey), at = toView(e), own = touch && !battle.watch && touched(at).own;
  act = { kind: battle.watch ? 'pan' : own ? 'send' : touch ? 'touch' : e.button === 1 ? 'pan' : right ? 'order' : 'select', squad: own, from: at, screen: [e.clientX, e.clientY], last: [e.clientX, e.clientY], world: toWorld(at), moved: false, id: e.pointerId };
  if (act.kind === 'select') plan = null;
  if (e.button === 1) e.preventDefault();
});
function grip() { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, wide: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }
function pinch() {
  const g = grip(), step = stretched(g.wide / act.wide);
  cam.x -= (g.x - act.x) / scale; cam.y -= (g.y - act.y) / scale;
  if (step) { zoomAt(step, g.x, g.y); act.wide = g.wide; }
  act.x = g.x; act.y = g.y; hold();
}
let hover = null;
function moved(e) {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  const at = toView(e);
  if (!act) { hover = e.pointerType === 'touch' ? null : at; return; }
  if (act.kind === 'pinch') { if (fingers.size === 2) pinch(); return; }
  if (e.pointerId !== act.id) return;
  if (!act.moved && Math.hypot(e.clientX - act.screen[0], e.clientY - act.screen[1]) > 10) {
    act.moved = true;
    if (act.kind === 'send' && !picked.has(act.squad)) pick([act.squad], multi);
  }
  if (!act.moved) return;
  if (act.kind === 'send') act.last = [e.clientX, e.clientY]; // carry() does the rest each frame
  else if (act.kind === 'pan' || act.kind === 'touch') { cam.x -= (e.clientX - act.last[0]) / scale; cam.y -= (e.clientY - act.last[1]) / scale; act.last = [e.clientX, e.clientY]; hold(); }
  else if (act.kind === 'select') {
    const x0 = Math.min(e.clientX, act.screen[0]), y0 = Math.min(e.clientY, act.screen[1]);
    boxSign.style.cssText = `display:block;left:${x0}px;top:${y0}px;width:${Math.abs(e.clientX - act.screen[0])}px;height:${Math.abs(e.clientY - act.screen[1])}px`;
  } else { const w = toWorld(at); act.face = Math.atan2(w.y - act.world.y, w.x - act.world.x); plan = planAt(act.world.x, act.world.y, act.face); }
}
function goalOf([x, y]) { // what a dragged squad would do if it were let go here
  const e = { clientX: x, clientY: y };
  if (inside(mini, e)) { const r = mini.getBoundingClientRect(); return { ...unprojectMap((x - r.left) / r.width * MAP_W, (y - r.top) / r.height * MAP_H) }; }
  if (!inside(canvas, e) || (phone.matches && y > $('squads').getBoundingClientRect().top)) return null;
  const at = toView(e), near = touched(at), house = !near.foe && chosen().some(usesHouse) && houseAt(at);
  if (near.own && near.own === act.squad && !act.card && Math.hypot(x - act.screen[0], y - act.screen[1]) < 34) return null; // back where it started
  if (!act.card && Math.hypot(x - act.screen[0], y - act.screen[1]) < 22) return null; // a finger that slipped, not an order
  const ride = near.own && near.own !== act.squad ? ridable(near.own) : null;
  return { ...spotAt(at), foe: near.foe, house: ride ? null : house || null, ride };
}
function carry(dt) { // each frame of a drag: scroll at the edges, show where the squad would stand
  if (!act || act.kind !== 'send' || !act.moved) return;
  const [x, y] = act.last, r = canvas.getBoundingClientRect(), low = phone.matches ? $('squads').getBoundingClientRect().top : r.bottom, right = Math.min(r.right, innerWidth), edge = 46;
  if (y > r.top && y < low && !inside(mini, { clientX: x, clientY: y })) {
    const push = (a, b, v) => v < a + edge ? (v - a - edge) / edge : v > b - edge ? (v - b + edge) / edge : 0;
    const px = push(r.left, right, x), py = act.card && !act.clear ? 0 : push(r.top, low, y);
    if (y < low - edge) act.clear = true; // a card starts at the lower edge; do not scroll until the finger has left it
    cam.x += px * 260 * dt; cam.y += py * 210 * dt; hold();
  }
  const g = act.goal = goalOf(act.last), key = g && !g.foe && !g.house && !g.ride ? `${g.x * 4 | 0},${g.y * 4 | 0}` : '';
  aimed = g && g.house || null; aimedCar = g && g.ride || null;
  if (!key) plan = null; else if (key !== act.key) plan = planAt(g.x, g.y);
  act.key = key;
}
function drawCarry(left, top) { // a dashed line from the squad to the finger, and a ring wide enough to show around it
  if (!act || act.kind !== 'send' || !act.moved || !act.goal) return;
  const g = act.goal, to = g.foe || g.ride || (g.house ? middle(g.house) : g), b = project(to.x, to.y, 0), color = g.foe || (g.house && !goesIn(g.house)) ? RED : YELLOW;
  for (const s of chosen()) {
    if (s.state === 'retreat') continue;
    const a = project(s.x, s.y, 0), d = Math.hypot(b.sx - a.sx, b.sy - a.sy);
    for (let r = 10 + clock * 14 % 8; r < d - 14; r += 8) for (let k = 0; k < 4; k++) flat(Math.round(lerp(a.sx, b.sx, (r + k) / d)) - left, Math.round(lerp(a.sy, b.sy, (r + k) / d)) - top, 2, 2, color);
  }
  const wide = Math.max(20, 36 / scale);
  for (let k = 0; k < 96; k++) { const x = Math.round(b.sx - left + Math.cos(k / 96 * 6.2832) * wide), y = Math.round(b.sy - top + Math.sin(k / 96 * 6.2832) * wide * .6); flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); }
}
function released(e) {
  fingers.delete(e.pointerId);
  if (act && act.kind === 'pinch') { if (!fingers.size) act = null; return; }
  if (!act || e.pointerId !== act.id) return;
  const a = act, at = toView(e);
  if (!active()) { drop(); return; }
  if (!a.card && tapPad(at, a)) { drop(); return; } // zombiescreen.js
  if (a.kind === 'send') {
    if (!a.moved) { const s = !a.card && (tapOwn(at) || a.squad); drop(); if (s) pick([s], multi); return; }
    a.last = [e.clientX, e.clientY]; const g = goalOf(a.last); drop();
    if (!g) return;
    if (!chosen().some(s => s.state !== 'retreat')) { hear('no'); say('후퇴 중에는 명령할 수 없습니다'); return; }
    if (g.foe) attack(g.foe); else if (g.ride) boardCar(g.ride); else if (g.house) siege(g.house); else command(g.x, g.y);
    setMulti(false); return;
  }
  const own = a.kind === 'touch' && !a.moved && tapOwn(at), to = a.moved ? a.world : spotAt(at), house = !a.moved && houseAt(at);
  act = null; boxSign.style.display = 'none';
  if (own) { pick([own], multi); return; }
  if (a.kind === 'select' && a.moved) {
    const x0 = Math.min(at[0], a.from[0]) + camLeft(), x1 = Math.max(at[0], a.from[0]) + camLeft(), y0 = Math.min(at[1], a.from[1]) + camTop(), y1 = Math.max(at[1], a.from[1]) + camTop();
    pick(mine().filter(s => s.men.some(m => { const p = project(m.x, m.y, 0); return p.sx > x0 && p.sx < x1 && p.sy - 8 > y0 && p.sy - 8 < y1; })), e.shiftKey);
  } else if (a.kind === 'select') { const s = squadAt(at, me); pick(s ? [s] : [], e.shiftKey); }
  else if (a.kind === 'order' || (a.kind === 'touch' && !a.moved)) {
    const foe = !a.moved && (a.kind === 'touch' ? touched(at).foe : squadAt(at, 1 - me));
    if (!chosen().length) say(a.kind === 'touch' ? (seamen() ? '배를 끌어 갈 곳에 놓으세요' : '분대를 끌어 갈 곳에 놓으세요') : seamen() ? '먼저 배를 선택하세요' : '먼저 분대를 선택하세요');
    else if (foe) attack(foe); else if (!a.moved && rideAt(at)) boardCar(rideAt(at)); else if (house && chosen().some(usesHouse)) siege(house); else command(to.x, to.y, a.moved ? a.face : undefined);
    if (a.kind === 'touch') setMulti(false);
  }
}
function calledOff(e) { fingers.delete(e.pointerId); if (!act || act.kind === 'pinch' || act.id === e.pointerId) { if (act && act.kind === 'pinch' && fingers.size) return; drop(); } }
for (const el of [canvas, $('cards')]) { el.addEventListener('pointermove', moved); el.addEventListener('pointerup', released); el.addEventListener('pointercancel', calledOff); }
// a second finger anywhere else on the screen also calls off a drag
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && act && act.kind === 'send' && act.id !== e.pointerId && e.target !== canvas) { if (act.moved) say('이동을 취소했습니다'); drop(); } }, true);
canvas.addEventListener('pointerleave', () => { hover = null; if (!act) plan = null; });
// a card is dragged up onto the ground in the same way; dragging it sideways scrolls the row
$('cards').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'), s = b && mine().find(q => q.slot === +b.dataset.k);
  if (e.pointerType !== 'touch' || !s || !active() || act) return;
  usesTouch(); openMake(false);
  act = { kind: 'send', card: true, squad: s, screen: [e.clientX, e.clientY], last: [e.clientX, e.clientY], moved: false, id: e.pointerId };
});
$('cards').addEventListener('pointermove', e => { if (act && act.card && act.moved && act.id === e.pointerId && !$('cards').hasPointerCapture(e.pointerId)) $('cards').setPointerCapture(e.pointerId); });

/* ---------- buttons for fingers ---------- */
function usesTouch() { document.body.classList.add('touch'); }
if (matchMedia('(pointer:coarse)').matches) usesTouch();
function setMulti(on) { multi = on; $('multi').setAttribute('aria-pressed', on); }
function openMake(on) { $('make').classList.toggle('open', on); $('open').setAttribute('aria-expanded', on); }
$('multi').addEventListener('click', () => { setMulti(!multi); if (multi) say('분대를 차례로 누르세요. 그중 하나를 끌면 함께 갑니다'); });
$('all').addEventListener('click', () => pick(mine().filter(s => s.men.length)));
$('open').addEventListener('click', () => openMake(!$('make').classList.contains('open')));
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.code]) { down.add(e.code); e.preventDefault(); return; }
  if (!active()) return;
  const n = /^Digit([1-9])$/.exec(e.code), make = BUYS.find(b => b[1] === e.code);
  if (n) { const s = mine().find(q => q.slot === +n[1]); if (s) { if (picked.has(s) && picked.size === 1) focusOn(s); pick([s], e.shiftKey); } }
  else if (make) { if (e.code === 'Slash') e.preventDefault(); order(make[0]); } // some browsers search the page with it
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyR') retreat();
  else if (e.code === 'KeyF') pick(mine().filter(s => s.men.length));
  else if (e.code === 'Escape') pick([]);
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
function focusOn(s) { const p = project(s.x, s.y, 0); cam.x = p.sx; cam.y = p.sy; hold(); }

/* ---------- sound switch ---------- */
function showSound() { $('sound').textContent = muted || !volume ? '소리 끔' : '소리 켬'; $('sound').setAttribute('aria-pressed', !muted && volume > 0); $('volume').value = muted ? 0 : Math.round(volume * 100); }
function toggleSound() { muted = !muted; if (!muted && !volume) volume = .7; setVolume(); showSound(); hear('ack'); }
$('sound').addEventListener('click', () => { toggleSound(); $('sound').blur(); });
$('volume').addEventListener('input', () => { volume = $('volume').value / 100; muted = volume === 0; setVolume(); showSound(); });
$('volume').addEventListener('change', () => hear('rifle'));
showSound();

/* ---------- the way to win, kept in sight ---------- */
let lead = 0, warned = 0;
function refreshScore() {
  document.body.classList.toggle('mission', !!battle.mission);
  if (battle.mission) return showMission();
  const us = starsOf(me), them = starsOf(1 - me), d = us - them, rate = Math.round(Math.abs(d) * MATCH.drain * 60), left = Math.ceil(score[d > 0 ? 1 - me : me] / (Math.abs(d) * MATCH.drain * 60));
  $('us').textContent = Math.ceil(score[me]); $('them').textContent = Math.ceil(score[1 - me]);
  POINTS.filter(p => p.kind === 'victory').forEach((p, k) => { const b = $('stars').children[k]; b.className = 'o' + p.owner; b.setAttribute('aria-label', `${p.name}, ${p.owner === NONE ? '중립' : p.owner === me ? '아군' : '적'}. 누르면 그곳을 봅니다`); });
  $('now').className = d > 0 ? 'good' : d < 0 ? 'bad' : '';
  $('now').textContent = phone.matches && d ? (d > 0 ? `적 점수 1분에 ${rate}점 감소, ${left}분 안에 승리` : `아군 점수 1분에 ${rate}점 감소, ★을 빼앗으세요`) : d > 0 ? `적 점수가 1분에 ${rate}점씩 줄어듭니다. 이대로면 ${left}분 안에 승리` : d < 0 ? `아군 점수가 1분에 ${rate}점씩 줄어듭니다. ★을 빼앗으세요` : us ? '★ 수가 같아 점수가 멈췄습니다. 하나 더 차지하세요' : atSea() ? '★을 더 많이 차지하세요' : '★을 더 많이 차지하거나 적 본부를 점령하세요';
  const news = !battle.watch && baseNews(); // more urgent than the stars
  if (battle.watch) showWatch(d, rate, left); else if (news) [$('now').textContent, $('now').className] = news;
  $('us').className = d < 0 ? 'drop' : ''; $('them').className = d > 0 ? 'drop' : '';
  if (!running || battle.over || battle.watch) return;
  if (Math.sign(d) !== lead) { lead = Math.sign(d); if (d < 0) { hear('alarm'); say(chart.beach && !me && battle.time < 5 ? '상륙정을 골라 해변을 누르세요. ★을 빼앗을 때까지 아군 점수가 줄어듭니다' : '적이 ★을 더 많이 쥐었습니다. 아군 점수가 줄어듭니다'); } else if (d > 0) say('★을 더 많이 쥐었습니다. 적 점수가 줄어듭니다'); }
  const low = score[me] < 50 ? 2 : score[me] < 100 ? 1 : 0;
  if (low > warned) { warned = low; hear('alarm'); say(`아군 점수가 ${low === 2 ? 50 : 100}점 아래입니다. 0점이 되면 집니다`); }
}
$('stars').innerHTML = POINTS.filter(p => p.kind === 'victory').map(p => `<button type="button" title="${p.name}"><svg viewBox="-1 -1 13 12" width="26" height="24" shape-rendering="crispEdges" aria-hidden="true"></svg></button>`).join('');
for (const svg of $('stars').querySelectorAll('svg')) { let out = ''; star((i, j, edge) => { out += `<path class="${edge ? 'edge' : 'fill'}" d="M${i + 5} ${j + 5}h1v1h-1z"/>`; }); svg.innerHTML = out; }
$('mission').addEventListener('click', () => { focusOn(missionSpot()); $('mission').blur(); });
$('stars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const p = POINTS.filter(p => p.kind === 'victory')[[...$('stars').children].indexOf(b)], q = project(p.x, p.y, 0); cam.x = q.sx; cam.y = q.sy; hold(); b.blur(); });

/* ---------- panels ---------- */
let toastTimer = 0;
function say(text) { if (!battle.watch) toast(text); } // these are written for the player; a spectator gets watch.js's own
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }
const BUYS = [['rifle', 'KeyQ', 'Q'], ['mg', 'KeyE', 'E'], ['assault', 'KeyT', 'T'], ['sniper', 'KeyC', 'C'], ['mortar', 'KeyG', 'G'], ['at', 'KeyZ', 'Z'], ['rocket', 'KeyV', 'V'], ['flamer', 'Comma', ','], ['medic', 'Period', '.'], ['scout', 'KeyY', 'Y'], ['carrier', 'KeyU', 'U'], ['tank', 'KeyX', 'X'], ['heavy', 'Slash', '/']];
function order(type) { if (battle.watch) return; const why = whyNot(me, type); if (why) { hear('no'); say(why); } else { buy(me, type); hear('ack'); say(`준비 중: ${nameOf(me, type)}`); } }
function makePanels() {
  $('buys').innerHTML = BUYS.map(([type, , key]) => { const u = termsOf(me, type); return `<button type="button" data-type="${type}" aria-label="${nameOf(me, type)}, 인력 ${u.manpower}${u.fuel ? `, 연료 ${u.fuel}` : ''}"><canvas class="face" aria-hidden="true"></canvas><kbd class="mouse">${key}</kbd><b>${nameOf(me, type)}</b><span><u class="man">${u.manpower}</u>${u.fuel ? `<u class="fuel">${u.fuel}</u>` : ''}</span></button>`; }).join('');
  $('buys').dataset.side = sideOf(me);
  for (const b of $('buys').children) b.title = factionOf(0).units[b.dataset.type]?.line || '';
  drawFaces($('buys'), BUYS.map(b => b[0])); paintSides(); // ui.js, sidepick.js
}
addEventListener('mapchange', makePanels); // prices can differ from map to map
$('buys').addEventListener('click', e => { const b = e.target.closest('button'); if (b && active()) { order(b.dataset.type); b.blur(); } });
$('cards').addEventListener('click', e => { const b = e.target.closest('button'), s = b && mine().find(q => q.slot === +b.dataset.k); if (s) { if (picked.has(s) && picked.size === 1) focusOn(s); pick([s], e.shiftKey || multi); b.blur(); } });
$('back').addEventListener('click', () => { retreat(); $('back').blur(); });
function describe(s) {
  if (!s.men.length) return ['전멸', 'bad'];
  if (s.state === 'retreat') return ['후퇴 중', ''];
  if (brawling(s)) return ['백병전 중', 'warn']; // melee.js
  if (s.riding) return ['장갑차에 탐', 'good'];
  if (s.board) return ['장갑차로 가는 중', ''];
  if (s.type in CARS) return describeCar(s);
  if (isShip(s)) return describeShip(s); // seascreen.js
  if (s.dig || s.busy) return fortWords(s);
  if (s.siege) return ['건물 포격 중', ''];
  if (s.enter) return ['건물로 가는 중', ''];
  if (isTank(s)) { const h = healthOf(s); return s.state === 'move' ? ['이동 중', ''] : s.setup > 0 ? ['포격 준비 중', ''] : atBase(s) && h < 1 ? ['수리 중', ''] : h < .4 ? ['파손 심함', 'bad'] : h < .75 ? ['파손됨', 'warn'] : ['정상', 'good']; }
  const m = mood(s);
  if (m === 2) return ['고착, 후퇴하세요', 'bad'];
  if (m === 1) return ['제압당함', 'warn'];
  if (s.gearing) return s.hitAgo > GEAR.calm ? [`장비 받는 중 ${Math.ceil(s.gearing.left)}초`, 'good'] : ['총격에 보급 멈춤', 'warn'];
  if (s.inside && s.men.length && POINTS.some(p => (p.owner !== me || p.hold < 1) && standsAt(s, p))) return ['건물에서 점령 중', 'good'];
  if (s.inside) return s.setup > 0 && crewed(s.type) ? ['설치 중', ''] : s.inside.hp < s.inside.full * .35 ? [isBunker(s.inside) ? '벙커가 무너지려 함' : '건물이 무너지려 함', 'bad'] : [isBunker(s.inside) ? '벙커 안' : '건물 안', 'good'];
  if (s.state === 'move') return ['이동 중', ''];
  if (s.saves) return ['부상병 구하는 중', 'good'];
  if (s.tends) return ['치료 중', 'good'];
  if (atBase(s) && s.men.length < s.size && !invaded(me)) return stock[me].manpower >= termsOf(me, s.type).refill ? ['병사 채우는 중', ''] : ['인력 부족', 'warn'];
  if (crewed(s.type) && s.setup > 0) return ['설치 중', ''];
  const at = POINTS.find(p => (p.owner !== me || p.hold < 1) && standsAt(s, p));
  if (at) return at.fight ? [at.kind === 'base' ? '본부 다투는 중' : '거점 다투는 중', 'warn'] : [at === homeOf(1 - me) ? '적 본부 점령 중' : at === homeOf(me) ? '본부 되찾는 중' : '점령 중', at === homeOf(1 - me) ? 'good' : ''];
  if (lurking(s)) return ['매복 중', 'good'];
  const c = Math.round(s.men.reduce((a, x) => a + coverFacing(x.x, x.y, s.face), 0) / s.men.length);
  return [['노출됨', '엄폐 없음', '약한 엄폐', '강한 엄폐'][c], ['bad', '', 'warn', 'good'][c]];
}
const before = new Map();
const SHORT = { rifle: '소총', mg: '기관', assault: '돌격', sniper: '저격', mortar: '박격', at: '대전', rocket: '로켓', flamer: '화염', medic: '의무', scout: '정찰', carrier: '장갑', tank: '전차', para: '공수' }; // on narrow cards
for (const k in BOSSES) SHORT[k] = '호위';
let shownCard = null;
function fitCards(cards, list) { // on a phone the cards become narrower before the row has to scroll, so that every squad stays one tap away
  const each = cards.clientWidth / (list.length || 1), narrow = phone.matches && each < 118;
  cards.classList.toggle('narrow', narrow); cards.classList.toggle('tiny', narrow && each < 76);
  cards.classList.toggle('wide', cards.scrollWidth > cards.clientWidth + 1); // only a row that overflows scrolls sideways
  const one = picked.size === 1 ? [...picked][0] : null;
  if (one !== shownCard && !(act && act.card)) { // a squad chosen on the ground: bring its card into view
    shownCard = one;
    const b = one && cards.children[list.indexOf(one)];
    if (b && b.offsetLeft < cards.scrollLeft) cards.scrollLeft = b.offsetLeft; else if (b && b.offsetLeft + b.offsetWidth > cards.scrollLeft + cards.clientWidth) cards.scrollLeft = b.offsetLeft + b.offsetWidth - cards.clientWidth;
  }
}
function refreshPanels() {
  if (hover && !act && active() && chosen().length) {
    const w = spotAt(hover), foe = squadAt(hover, 1 - me), own = squadAt(hover, me);
    aimedCar = foe ? null : ridable(own);
    aimed = !foe && !aimedCar && chosen().some(usesHouse) ? houseAt(hover) : null;
    canvas.style.cursor = foe || aimed ? 'crosshair' : own ? 'pointer' : 'default';
    plan = foe || own || aimed ? null : planAt(w.x, w.y);
  } else if (!act && active()) { plan = null; aimed = null; aimedCar = null; canvas.style.cursor = hover && squadAt(hover, me) ? 'pointer' : 'default'; }
  const list = mine(), cards = $('cards'), key = list.map(s => s.id + s.name).join();
  for (const s of picked) if (!s.men.length) picked.delete(s);
  if (cards.dataset.key !== key) {
    cards.dataset.key = key;
    cards.innerHTML = list.map(s => `<button type="button" data-k="${s.slot}"><canvas class="face" aria-hidden="true"></canvas><b><span class="full">${s.slot}. ${s.name}</span><span class="short">${s.slot} ${s.type === 'heavy' ? (lobs(s) ? '자주' : '티거') : SHORT[s.cargo || s.type] || s.name}</span></b><span class="pips"></span><span class="how"></span></button>`).join('');
    drawFaces(cards, list.map(s => s.type));
  }
  fitCards(cards, list);
  list.forEach((s, k) => {
    const b = cards.children[k], [how, tone] = describe(s), m = mood(s);
    b.setAttribute('aria-pressed', picked.has(s)); b.setAttribute('aria-label', `${s.slot}. ${s.name}, ${how}`);
    const pips = armored(s) ? Array.from({ length: 5 }, (_, i) => `<i class="${healthOf(s) > i / 5 ? 'on' : ''}"></i>`).join('') : Array.from({ length: s.size }, (_, i) => `<i class="${i < s.men.length ? (s.men[i].hp > 55 ? 'on' : 'hurt') : ''}"></i>`).join('');
    if (b.pips !== pips) b.querySelector('.pips').innerHTML = b.pips = pips;
    showRank(b, s); showGear(b, s); // gearpick.js
    b.querySelector('.how').textContent = how; b.querySelector('.how').className = 'how ' + tone;
    if (m > (before.get(s) || 0)) say(`${s.name}: ${m === 2 ? '고착됐습니다. 후퇴하세요' : '제압당했습니다'}`);
    before.set(s, m);
  });
  refreshPlacing();
  refreshCars(); refreshGear();
  $('back').disabled = !chosen().some(s => s.state !== 'retreat');
  const st = stock[me], plus = n => `+${Math.round(n * 60)}`;
  $('mp').textContent = Math.floor(st.manpower); $('mpg').textContent = `${plus(st.gain[0])}/분`;
  $('fu').textContent = Math.floor(st.fuel); $('fug').textContent = `${plus(st.gain[1])}/분`;
  $('pop').textContent = `${fielded(me)}/${MATCH.cap}`;
  refreshScore(); refreshStrike();
  const q = queues[me][0];
  $('queue').textContent = q ? `${nameOf(me, q.type)} ${Math.ceil(q.left)}초${queues[me].length > 1 ? ` · 대기 ${queues[me].length - 1}` : ''}` : atSea() && !(chart.beach && me) ? chart.beach ? '상륙 준비' : '함선 건조' : '병력 생산';
  $('open').textContent = q ? `생산 ${Math.ceil(q.left)}초` : '생산';
  for (const b of $('buys').children) b.classList.toggle('no', !!whyNot(me, b.dataset.type));
  refreshHud(); // ui.js
  if (battle.over && $('panel').hidden && battle.watch) endWatch();
  else if (battle.over && $('panel').hidden && !document.body.classList.contains('insaga')) {
    const t = Math.round(battle.time), won = didWin();
    hear(won ? 'won' : 'lost'); $('goal').hidden = won; $('more').open = false;
    $('title').textContent = won ? '승리' : '패배';
    $('story').textContent = `${battle.mission ? missionStory(battle.over) : battle.how === 'quit' ? (won ? '상대가 대전을 포기했습니다.' : '대전을 포기했습니다.') : battle.how === 'base' ? (won ? '적 본부를 점령했습니다.' : '적이 아군 본부를 점령했습니다.') : won ? '★을 더 오래 지켜 적 점수를 0으로 만들었습니다.' : '적이 ★을 더 오래 쥐고 있어 아군 점수가 0이 됐습니다.'} ${Math.floor(t / 60)}분 ${t % 60}초, ${atSea() ? `아군 배 ${sea().sunk[1 - me]}척과 적 배 ${sea().sunk[me]}척이 가라앉았습니다.` : `아군 ${lost[me]}명과 적군 ${lost[1 - me]}명이 쓰러졌습니다.${styleStory()}`}`;
    $('levels').hidden = false;
    $('go').textContent = '다시 하기'; $('panel').hidden = false; $('go').focus({ preventScroll: true });
    campaign.over(won);
  }
}
let fresh = true;
$('go').addEventListener('click', () => {
  if (fresh || battle.over) {
    const level = +document.querySelector('input[name=level]:checked').value;
    newBattle(level); campaign.begin(level); setStyles(watchChosen()); chooseBosses(); before.clear(); picked.clear(); fresh = false; lead = warned = 0;
    if (watchChosen()) beginWatch(); else { pick([mine()[0]]); focusOn(mine()[0]); }
  }
  if (!battle.time && !undead() && document.body.classList.contains('touch')) say(seamen() ? '배를 끌어 갈 곳에 놓으세요' : '분대를 끌어 갈 곳에 놓으세요');
  $('levels').hidden = true; $('panel').hidden = true; running = true; $('go').blur();
});
$('help').addEventListener('click', () => { if (battle.over || !running) return; running = false; $('title').textContent = '잠시 멈춤'; $('story').textContent = battle.mission ? missionStory() : `지금 점수는 아군 ${Math.ceil(score[me])}, 적 ${Math.ceil(score[1 - me])}입니다. 적 점수를 먼저 0으로 만들거나 적 본부를 점령하면 이깁니다.${styleStory()}`; $('goal').hidden = false; $('more').open = true; $('go').textContent = '이어서 하기'; if (battle.watch) pauseWatch(); $('panel').hidden = false; $('go').focus({ preventScroll: true }); });
