// Supply drops: now and then a transport plane drops a crate by parachute between the two sides, and the first infantry to reach it keeps it.
// Nobody calls it and nobody owns it. It falls about as far a walk from one headquarters as from the other, and both sides are told at the same moment.
// The spot, the crate and what is in it are always visible, also through the fog; who is walking there is not.
// Rules, the computer's use of it and the picture are all here. Everything is in battle.airdrop as plain data, squads by their id, so it is saved with the battle.
'use strict';
const PARCEL = {
  first: 150, every: [105, 145],   // seconds before the first plane, and between two of them
  warn: 14, fall: 5,               // seconds from the mark on the ground to the landing; the last of them under the parachute
  stay: 75, reach: 3,              // seconds the crate lies there, and how close a man has to come
  clear: 6.5, home: 13, apart: 12, // not this close to a flag, to a headquarters, to the last crate
  even: .06, uneven: .2,           // up to `even` the two walks count as equal; up to `uneven` a spot will do, but then the next one is nearer to the other side
  heal: 9,                         // aid helps every squad of that side this close
  high: 12, speed: 17,             // the plane, only the picture
  far: 30,                         // the computer sends nobody from further away
};
const PARCELS = {
  manpower: { name: '인력', amount: 120, band: [222, 184, 84], text: n => `인력 ${n}을 얻었습니다` },
  fuel: { name: '연료', amount: 35, band: [206, 96, 58], text: n => `연료 ${n}을 얻었습니다` },
  aid: { name: '구급', amount: 0, band: [112, 160, 98], text: () => '병사를 보충하고 치료했습니다' },
};
LOUD.crate = [.4, .1]; LOUD.loot = [.5, .3];
RECIPES.crate = [1, () => { const f = filter(), g = filter(); return wave(.7, t => f.push(hiss(), slope(900, 160, t, .06)).low * Math.exp(-t / .09) * 2.4 + (t > .1 ? g.push(hiss(), 1500, 2).band * Math.exp(-(t - .1) / .05) * .8 : 0)); }]; // a heavy box meets the ground, and its boards creak
RECIPES.loot = [1, () => notes([[0, 660, .09], [.09, 880, .09], [.18, 1320, .2]], { edge: .5 })];
todo.push('crate', 'loot');

// list: { x, y, kind, yaw, left: seconds to the landing, below zero once it lies there, sent: [the id of the squad each computer sends, or null] }
const airdrop = () => battle.airdrop || (battle.airdrop = { next: Math.max(chart.port ? TERRAIN.port.first : PARCEL.first, battle.time + 30), list: [], last: null, made: 0, taken: [0, 0] });
const canLoot = s => s.men.length > 0 && !armored(s) && s.state !== 'retreat' && !s.inside && !s.riding;

/* ---------- one step ---------- */
function stepAirdrops(dt) {
  if (battle.over || battle.lesson || chart.indoor) return;
  const u = airdrop();
  if (battle.time >= u.next) {
    const spot = parcelSpot(u.last);
    const [soon, late] = chart.port ? TERRAIN.port.every : PARCEL.every;
    u.next = battle.time + (spot ? soon + Math.random() * (late - soon) : 10);
    if (spot) sendParcel(...spot);
  }
  for (const a of u.list) {
    const was = a.left; a.left -= dt;
    if (was > PARCEL.fall + 2.3 && a.left <= PARCEL.fall + 2.3) hear('plane', a.x, a.y, { loud: .8 });
    if (a.left > 0) continue;
    if (was > 0) hear('crate', a.x, a.y);
    const by = parcelTaker(a);
    if (by) { a.over = true; openParcel(a, by); } else if (a.left < -PARCEL.stay) a.over = true;
  }
  if (u.list.some(a => a.over)) u.list = u.list.filter(a => !a.over);
}
function sendParcel(x, y, nearer = 0, kind) {
  const u = airdrop(), kinds = Object.keys(PARCELS).filter(k => k !== u.last?.kind), across = angleTo({ x: BASES[0][0], y: BASES[0][1] }, { x: BASES[1][0], y: BASES[1][1] }) + Math.PI / 2;
  kind = kind || kinds[Math.random() * kinds.length | 0]; // never the same twice running
  u.list.push({ x, y, kind, yaw: across + (Math.random() < .5 ? Math.PI : 0), left: PARCEL.warn, sent: [null, null] });
  u.last = { x, y, kind, nearer: nearer || u.last?.nearer || 0 }; u.made++;
  const near = POINTS.reduce((a, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a);
  hear('ready'); tell(`${near.name} 근처에 ${PARCELS[kind].name} 상자가 떨어집니다. 보병을 보내세요`);
}
function parcelSpot(last) { // open ground about as far from one side as from the other: [x, y, which side has the shorter walk]
  const [a, b] = BASES.map(p => distanceField(...freeNear(...p), -1));
  for (let n = 0; n < 2500; n++) {
    const x = Math.random() * 56 - 28, y = Math.random() * 56 - 28, c = cellAt(x, y), off = (a[c] - b[c]) / (a[c] + b[c]), nearer = Math.abs(off) < PARCEL.even ? 0 : Math.sign(off);
    if (nav[c] || tankNav[c] || a[c] === 65535 || b[c] === 65535 || Math.abs(off) > PARCEL.uneven || kindAt(x, y) === KIND_WATER || (chart.port && Math.abs(x) > TERRAIN.port.strip)) continue;
    if (last && (Math.hypot(x - last.x, y - last.y) < PARCEL.apart || (nearer && nearer === last.nearer))) continue;
    if (POINTS.some(p => Math.hypot(p.x - x, p.y - y) < (p.kind === 'base' ? PARCEL.home : PARCEL.clear)) || crowded(x, y)) continue;
    return [x, y, nearer];
  }
  return null;
}
function crowded(x, y) { // a tree or a house would hide the crate, or a squad sent there would spread out behind a wall instead of going to it
  const p = project(x, y, .6);
  if (map.zb[Math.round(p.sy) * MAP_W + Math.round(p.sx)] > p.d + .8) return true; // behind a house
  for (const t of TREES) { const dx = t.x - x, dy = t.y - y, ahead = (dx + dy) / R2; if (!t.down && (Math.hypot(dx, dy) < 2.8 || (ahead > 0 && ahead < 6.5 && Math.abs(dx - dy) / R2 < 2))) return true; }
  for (let j = -1.5; j <= 1.5; j += .5) for (let i = -1.5; i <= 1.5; i += .5) { const c = cellAt(x + i, y + j); if (cover[c] || nav[c]) return true; }
  return false;
}
function parcelTaker(a) { // the squad of the man who stands closest
  let best = null, near = PARCEL.reach;
  for (const m of men) { const d = Math.hypot(m.x - a.x, m.y - a.y); if (d < near && canLoot(m.squad)) { near = d; best = m.squad; } }
  return best;
}
function openParcel(a, s) {
  const p = PARCELS[a.kind], t = s.team, u = airdrop();
  if (a.kind === 'aid') {
    for (const o of squads) if (o.team === t && canLoot(o) && (o === s || Math.hypot(o.x - a.x, o.y - a.y) < PARCEL.heal)) { o.fear = 0; for (const m of o.men) m.hp = m.max; }
    while (s.men.length < s.size && fielded(t) < MATCH.cap) joinSquad(s, a.x, a.y);
  } else stock[t][a.kind] += p.amount;
  u.taken[t]++;
  if (typeof reportRow === 'function') reportRow('챙긴 보급품', ...u.taken);
  if (shown(s)) hear('loot', a.x, a.y);
  tell(t !== me ? `적이 ${p.name} 상자를 챙겼습니다` : `${s.name}: ${p.text(p.amount)}`);
}
function joinSquad(s, x, y) { // a fresh man beside the crate, who goes where the others are or are going
  const mate = s.men[0], m = addMan(s, ...freeNear(x + Math.random() - .5, y + Math.random() - .5)), r = () => (Math.random() - .5) * 2.4;
  const goal = mate.moving && mate.goal ? freeNear(mate.goal[0] + r(), mate.goal[1] + r()) : chooseSlots(s, s.x, s.y, s.face, s.size).find(q => s.men.every(o => o === m || Math.hypot((o.goal || [o.x])[0] - q[0], (o.goal || [0, o.y])[1] - q[1]) > .8)) || freeNear(s.x + r(), s.y + r());
  m.goal = [goal[0], goal[1]]; m.field = distanceField(goal[0], goal[1], cellAt(m.x, m.y)); m.moving = true;
}

/* ---------- the computer ---------- */
function robotAirdrops(t, own, foes, dt) { // once a second: which squad goes for each crate, if any
  const u = airdrop();
  u.look = u.look || [0, 0];
  if (!u.list.length || (u.look[t] -= dt) > 0) return;
  u.look[t] = 1;
  for (const a of u.list) {
    const going = own.find(s => s.id === a.sent[t]);
    if (going && fitToFetch(going)) continue;
    a.sent[t] = null;
    const near = (list, r) => list.filter(o => Math.hypot(o.x - a.x, o.y - a.y) < r).reduce((n, o) => n + strength(o), 0), guard = near(foes, 11), friends = near(own, 12);
    let best = null, least = PARCEL.far;
    for (const s of own) {
      if (!fitToFetch(s) || s.target || s.inside || s.hitAgo < 3 || u.list.some(o => o.sent[t] === s.id)) continue;
      const d = Math.hypot(s.x - a.x, s.y - a.y), p = s.plan;
      if (d / RULES.speed * 1.4 > a.left + PARCEL.stay || guard > Math.max(friends, strength(s)) * 1.3) continue;
      const only = p && p.kind === 'victory' && nearPoint(s, p, 8) && !own.some(o => o !== s && nearPoint(o, p, 9)); // the last squad at a star had better stay
      const v = d + (crewed(s.type) ? 9 : rear(s.type) ? 4 : 0) + (only ? 10 : 0) + (a.kind === 'aid' ? 8 * (s.men.length / s.size) : 0);
      if (v < least) { least = v; best = s; }
    }
    if (best) { a.sent[t] = best.id; best.think = 0; }
  }
}
const fitToFetch = s => canLoot(s) && !s.board && !s.dig && !s.busy && !mood(s) && s.men.length >= s.size * .4 && !battle.guard[s.team]?.has(s) && !battle.drive[s.team]?.squads.has(s);
function robotFetch(s, foes) { // true while a squad is on its way to a crate, or waits for one to land
  const a = airdrop().list.find(o => o.sent[s.team] === s.id);
  if (!a) return false;
  if (mood(s) || (s.hitAgo < 1.5 && foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 13))) { a.sent[s.team] = null; return false; } // the fight comes first
  if (s.state === 'hold' && s.men.some(m => Math.hypot(m.x - a.x, m.y - a.y) < PARCEL.reach * .8)) { turnToFoe(s, foes); return true; }
  if (s.state === 'hold' || Math.hypot(s.dest[0] - a.x, s.dest[1] - a.y) > 1) { s.target = s.siege = null; s.plan = null; sendTo(s, a.x, a.y, Math.atan2(a.y - s.y, a.x - s.x), false); }
  return true;
}

/* ---------- the picture ---------- */
const parcelArt = { crate: {}, chute: null, plane: [] };
function bakeParcels() { // the first time a crate is dropped
  for (const kind in PARCELS) {
    const { band } = PARCELS[kind];
    newTarget(44, 44, 22, 30); clearTarget();
    slab(0, -.85, .85, -.7, .7, 0, 1.15, [182, 138, 88], 0, (a, z) => z > .5 && z < .62 ? -1 : 0);
    for (const x of [-.45, .45]) slab(0, x - .13, x + .13, -.74, .74, 0, 1.2, band);
    parcelArt.crate[kind] = cut(outline);
  }
  newTarget(70, 80, 35, 62); clearTarget();
  for (let k = 0; k < 8; k++) { const a = k * .785 + .4; capsule([0, 0, 1.2], [Math.cos(a) * 1.75, Math.sin(a) * 1.75, 3.1], .035, .035, () => [120, 108, 92], 'solid'); }
  for (let h = 0; h <= 1.571; h += .09) for (let a = 0; a < 6.283; a += .12 / Math.max(.15, Math.cos(h))) { // the canopy, in eight gores of two colours
    const r = Math.cos(h) * 1.95, c = Math.floor(a / .7854) % 2 ? [236, 228, 206] : [204, 184, 132];
    sphere(Math.cos(a) * r, Math.sin(a) * r, 3.1 + Math.sin(h) * 1.35, .17, c, 'solid');
  }
  for (let a = 0; a < 6.283; a += .2) for (let r = .2; r < 1.95; r += .3) castShadow(Math.cos(a) * r, Math.sin(a) * r, 3.4, .25, 1, 0);
  parcelArt.chute = cut(outline);
  useTarget(field);
}
function parcelPlane(yaw, team = -1) { // two engines like the bomber, but broad and pale, with a white band: it belongs to neither side; with a team, in that side's colours
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = (team + 1) * PLANE_DIRS + d;
  if (parcelArt.plane[k]) return parcelArt.plane[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], body = team < 0 ? [198, 190, 164] : TANK_PAINT[team].body, pale = team < 0 ? [240, 236, 222] : TANK_PAINT[team].band;
  newTarget(150, 120, 75, 64); clearTarget();
  slab(a, -.6, 1, -4.7, 4.7, 1.15, 1.35, body);
  for (const s of [-1, 1]) { slab(a, -.55, .95, s > 0 ? 3 : -3.7, s > 0 ? 3.7 : -3, 1.2, 1.4, pale); capsule(P(.7, s * 1.6, 1.2), P(1.6, s * 1.6, 1.2), .38, .32, () => body, 'solid'); capsule(P(1.65, s * 1.6, 1.2), P(1.7, s * 1.6, 1.2), .34, .3, () => STEEL, 'solid'); }
  capsule(P(-3.7, 0, 1.3), P(-1, 0, 1), .26, .66, () => body, 'solid'); capsule(P(-1, 0, 1), P(2.2, 0, 1), .66, .5, () => body, 'solid'); capsule(P(-1.7, 0, 1.1), P(-1.4, 0, 1.06), .64, .66, () => pale, 'solid');
  capsule(P(1.5, 0, 1.45), P(2, 0, 1.3), .28, .24, () => [150, 190, 206], 'solid');
  slab(a, -3.9, -3.1, -1.7, 1.7, 1.35, 1.48, body); slab(a, -3.95, -3.15, -.09, .09, 1.4, 2.6, pale);
  parcelArt.plane[k] = cut(outline);
  useTarget(field);
  return parcelArt.plane[k];
}
function parcelSign(kind, x, y, put) { // 13 by 9, the size of a squad's badge
  put(x - 1, y - 1, 15, 11, INK); put(x, y, 13, 9, WHITE);
  if (kind === 'manpower') { put(x + 5, y + 1, 3, 3, INK); put(x + 4, y + 5, 5, 1, INK); put(x + 3, y + 6, 7, 2, INK); }
  else if (kind === 'fuel') { put(x + 4, y + 2, 6, 6, INK); put(x + 5, y + 1, 3, 1, INK); put(x + 9, y + 1, 2, 2, INK); put(x + 6, y + 4, 2, 3, AMBER); }
  else { put(x + 5, y + 1, 3, 7, COVER_GREEN); put(x + 3, y + 3, 7, 3, COVER_GREEN); }
}
const COVER_GREEN = rgb(44, 128, 62);
function drawAirdrops(left, top) { // over the fog, like the flags: both sides know where it is
  const u = battle.airdrop;
  if (!u || !u.list.length) return;
  if (!parcelArt.chute) bakeParcels();
  for (const a of u.list) {
    const g = project(a.x, a.y, 0), gx = Math.round(g.sx) - left, gy = Math.round(g.sy) - top, up = Math.max(0, a.left / PARCEL.fall), blink = STILL || (clock * 4 | 0) % 2;
    const soon = a.left < -PARCEL.stay + 15; // about to be given up
    if (a.left > 0 || !soon || blink) for (let q = 0; q < 6.283; q += .06) if ((q / .24 | 0) % 2) { const x = a.x + Math.cos(q) * PARCEL.reach, y = a.y + Math.sin(q) * PARCEL.reach, p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; dot(sx, sy + 1, p.d + .5, INK); dot(sx + 1, sy + 1, p.d + .5, INK); dot(sx, sy, p.d + .5, WHITE); dot(sx + 1, sy, p.d + .5, WHITE); }
    let sign = gy - 34;
    if (up > 1) marker(a.x, a.y, WHITE, left, top);
    else {
      const high = up * PARCEL.high, sway = STILL ? 0 : Math.sin(a.left * 2.2) * .35 * Math.min(1, up * 3), p = project(a.x + sway, a.y - sway, high), s = project(a.x + sway + SHADOW_X * high, a.y - sway + SHADOW_Y * high, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, crate = parcelArt.crate[a.kind], open = up > 0 && up < .93;
      drawShadow(crate, Math.round(s.sx) - left, Math.round(s.sy) - top, left, top); if (open) drawShadow(parcelArt.chute, Math.round(s.sx) - left, Math.round(s.sy) - top, left, top);
      drawBody(crate, sx, sy, up ? p.d + 20 : p.d); if (open) drawBody(parcelArt.chute, sx, sy, p.d + 20);
      if (up) sign = Math.min(sign, sy - 62);
    }
    parcelSign(a.kind, gx - 6, sign, flat);
    if (a.left > 0) { flat(gx - 17, gy + 20, 34, 6, INK); flat(gx - 16, gy + 21, Math.ceil(32 * a.left / PARCEL.warn), 4, WHITE); } // time to the landing
    const r = (PARCEL.fall - a.left) * PARCEL.speed; // the plane is over the spot when the crate leaves it
    if (Math.abs(r) < 66) {
      const f = parcelPlane(a.yaw), x = a.x + Math.cos(a.yaw) * r, y = a.y + Math.sin(a.yaw) * r, p = project(x, y, PARCEL.high), s = project(x + SHADOW_X * PARCEL.high, y + SHADOW_Y * PARCEL.high, 0);
      drawShadow(f, Math.round(s.sx) - left, Math.round(s.sy) - top, left, top);
      drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d + 32);
    }
  }
}
function drawMiniAirdrops() { // a white crate on the small map, blinking until it has landed
  for (const a of battle.airdrop?.list || []) {
    if (!STILL && a.left > 0 && (clock * 4 | 0) % 2) continue;
    const p = project(a.x, a.y, 0), x = p.sx / MINI | 0, y = p.sy / MINI | 0;
    mctx.fillStyle = '#1c1b19'; mctx.fillRect(x - 5, y - 5, 11, 11); mctx.fillStyle = '#fff'; mctx.fillRect(x - 4, y - 4, 9, 9);
    mctx.fillStyle = `rgb(${PARCELS[a.kind].band})`; mctx.fillRect(x - 2, y - 2, 5, 5); // not a cross, which would read as first aid
  }
}
