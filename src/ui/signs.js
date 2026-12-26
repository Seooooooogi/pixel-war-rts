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
    drawRank(s, x, y); drawBossMarks(s, x, y); drawGear(s, x, y); drawBrawl(s, x, y); drawSlope(s, x, y); drawTie(s, x, y);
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
