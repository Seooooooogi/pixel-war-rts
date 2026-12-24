// Infantry inside buildings: going in and out, fighting from the windows, being driven out, and the computer's use of it.
// Any thing made with building() can be used, on any map. One squad to a house.
// A man inside stands at a "post": a spot just outside the wall by a window, so the ordinary rules for sight and shots apply to him.
'use strict';
const SIDES = [Math.PI / 2, 0, -Math.PI / 2, Math.PI]; // the way each side of a house looks
const INSIDE = 4; // the cover level of a man at a window, one better than heavy cover
WEAPONS.flush = { reach: 4.8, wait: 6.5, flight: .7, high: 2, blast: 1.5, soft: 75, pierce: 0, wreck: 14, fear: 50, size: .5 };
const canEnter = s => s.type === 'rifle' || s.type === 'mg' || s.type === 'assault' || s.type === 'sniper' || s.type === 'rocket' || s.type === 'para' || isGuard(s);
const guestOf = house => squads.find(s => s.inside === house && s.men.length);
const coverOf = (m, ax, ay) => m.squad.inside ? INSIDE : coverFrom(m.x, m.y, ax, ay);
const gapTo = (house, x, y) => { const [x0, y0, x1, y1] = house.rect; return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); };

function postsOf(house) { // the front ones line up with the painted windows; side: 0 lower left, 1 lower right, 2 and 3 behind
  if (house.posts) return house.posts;
  if (isBunker(house)) return house.posts = bunkerPosts(house); // bunker.js
  const [x0, y0, x1, y1] = house.rect, out = [], n = Math.max(2, Math.floor((x1 - x0) / 1.7)), rows = Math.max(1, Math.floor((y1 - y0) / 2.2));
  const add = (side, x, y, dx, dy) => { for (let r = .4; r < 2.5; r += .1) if (navAt(x + dx * r, y + dy * r) !== 2) { out.push({ side, x: x + dx * r, y: y + dy * r, wall: [x + dx * .2, y + dy * .2] }); return; } };
  for (let k = 0; k < n; k++) { const x = lerp(x0, x1, (k + .5) / n); add(0, x, y1, 0, 1); add(2, x, y0, 0, -1); }
  for (let k = 0; k < rows; k++) { const y = rows === 1 ? (y0 + y1) / 2 : lerp(y0, y1, (k + .5) / rows); add(1, x1, y, 1, 0); add(3, x0, y, -1, 0); }
  return house.posts = out;
}
function doorOf(s, house) { // the spot by the walls with the shortest walk
  const field = distanceField(...freeNear(s.x, s.y), -1);
  if (isBunker(house)) { const door = bunkerDoor(house); return field[cellAt(...door)] < 65535 ? door : null; }
  let best = null, least = 65535;
  for (const p of postsOf(house)) { const [x, y] = freeNear(p.x, p.y), d = field[cellAt(x, y)]; if (d < least) { least = d; best = [x, y]; } }
  return best;
}
function orderEnter(s, house) {
  if (s.state === 'retreat' || !canEnter(s) || house.stage > 1) return false;
  if (s.inside === house) return true;
  if (guestOf(house)) return false;
  const door = doorOf(s, house);
  if (!door) return false;
  s.target = null; s.siege = null;
  sendTo(s, door[0], door[1], angleTo(s, middle(house)), false);
  s.enter = house; s.door = door;
  return true;
}
function takePost(m, p) { m.post = p; m.x = p.x; m.y = p.y; }
function goInside(s) {
  const house = s.enter, posts = postsOf(house), free = posts.slice();
  s.inside = house; s.enter = null; s.state = 'hold';
  if (crewed(s.type)) s.setup = 1.8;
  if (isBunker(house)) s.face = house.front;
  const off = n => Math.abs(turnBy(house.front ?? chart.front[s.team], SIDES[n])), sides = [0, 1, 2, 3].sort((a, b) => off(a) - off(b));
  s.men.forEach((m, k) => { // one to each side first, to keep watch all round; the first man, who has the gun, looks towards the enemy
    m.moving = false; m.field = null; m.goal = null; m.target = null; m.burst = 0;
    const i = Math.max(0, free.findIndex(p => p.side === sides[k % 4]));
    takePost(m, free.length ? free.splice(i, 1)[0] : posts[k % posts.length]);
  });
  hear('ack', s.x, s.y);
  if (s.team === me) tell(`${s.name}: ${isBunker(house) ? '벙커' : '건물'}에 자리 잡았습니다`);
}
function leaveHouse(s) {
  if (!s.inside) return;
  const door = s.door || [s.x, s.y];
  s.inside = null;
  s.men.forEach((m, k) => { m.post = null; m.target = null; [m.x, m.y] = freeNear(door[0] + Math.cos(k * 1.4) * .5, door[1] + Math.sin(k * 1.4) * .5); });
  s.x = door[0]; s.y = door[1];
}
function stepGarrison(s, dt) { // called for every squad: walking in, and throwing grenades into occupied houses
  const house = s.enter;
  if (house) {
    const guest = guestOf(house);
    if (house.stage > 1) s.enter = null;
    else if (s.men.every(m => Math.hypot(m.x - s.door[0], m.y - s.door[1]) < 4.6)) {
      if (!guest) goInside(s);
      else { s.enter = null; if (guest.team !== s.team) orderAttack(s, guest); else if (s.team === me) tell('이미 다른 분대가 들어가 있습니다'); }
    } else if (s.state === 'hold') s.enter = null;
  }
  if (s.inside || !throws(s.type) || armored(s) || s.state === 'retreat' || mood(s) === 2 || (s.flushIn = (s.flushIn || 0) - dt) > 0) return;
  s.flushIn = .4;
  for (const q of squads) {
    if (q.team === s.team || !q.inside || !q.men.length || !spotted(q, s.team)) continue;
    const m = s.men.find(f => gapTo(q.inside, f.x, f.y) < WEAPONS.flush.reach);
    if (!m) continue;
    const [x0, y0, x1, y1] = q.inside.rect;
    shells.push({ x0: m.x, y0: m.y, x: clamp(m.x, x0 + .3, x1 - .3), y: clamp(m.y, y0 + .3, y1 - .3), from: [m.x, m.y], age: 0, team: s.team, by: s, w: WEAPONS.flush });
    hear('toss', m.x, m.y); s.flushIn = WEAPONS.flush.wait * (s.type === 'assault' ? .6 : 1); break;
  }
}
function windowTarget(m, seek) { // shoot from this window, or change to one that has a target
  let best = seek(m);
  if (best) return best;
  const s = m.squad, w = armsOf(s), range = shotReach(m), taken = new Set(s.type === 'sniper' || launcher(m) ? [m.post] : s.men.map(o => o.post)), near = [];
  for (const o of men) if (o.team !== m.team && (launcher(m) ? o.vehicle : !isTank(o.squad) && !(o.vehicle && s.type !== 'mg' && s.type !== 'rifle')) && spotted(o.squad, m.team)) { const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < range + 5) near.push([d, o]); }
  near.sort((a, b) => a[0] - b[0]);
  for (const [, o] of near.slice(0, 6)) for (const p of postsOf(s.inside)) {
    if (taken.has(p) || Math.hypot(o.x - p.x, o.y - p.y) > range || !clearShot(p, o)) continue;
    if (crewed(s.type) && s.men[0] === m && p.side !== m.post.side) s.setup = 2; // the gun is carried across the room
    if (s.type === 'sniper' || launcher(m)) swapPost(m, p);
    takePost(m, p); m.shot = Math.max(m.shot, .4);
    return o;
  }
  return null;
}
const struckHouse = (x, y) => buildingAt(x, y) || things.find(t => t.hp > 0 && gapTo(t, x, y) < 1.4 && guestOf(t));
function rattle(house, w, team, by) { // a shell or grenade that struck the building also reaches the men in it
  const s = guestOf(house);
  if (!s || s.team === team) return;
  frighten(s, w.fear * .8, by); s.hitAgo = 0;
  for (const m of s.men.slice()) {
    if (Math.random() < .5) continue;
    wound(m, w.soft * (.4 + Math.random() * .4), by);
    if (m.hp <= 0) kill(m);
  }
}
function cavedIn(house, by) { // the building came down on whoever was inside
  const s = guestOf(house);
  if (!s) return;
  leaveHouse(s); s.enter = null;
  for (const m of s.men.slice()) { wound(m, 25 + Math.random() * 110, by); if (m.hp <= 0) kill(m); }
  s.fear = 100; s.hitAgo = 0; s.dest = [s.x, s.y];
}

/* ---------- the computer ---------- */
function robotEnter(s, p) { // on the way to a point: machine guns like a house that overlooks it, riflemen hold one near a point already won
  if (s.type === 'sniper') { const nest = nestFor(s, p); return !!nest && orderEnter(s, nest); }
  if (s.type !== 'mg' && s.type !== 'rocket' && !(s.type === 'rifle' && (p.owner === s.team ? Math.random() < .5 : chart.rooms && Math.random() < .6))) return false;
  const near = chart.rooms && p.owner !== s.team ? freeHouse(s, p, TERRAIN.rooms) : null, house = near || freeHouse(s, p, s.type === 'mg' ? 16 : 10); // in town the flag is taken from the window
  return !!house && orderEnter(s, house);
}
function freeHouse(s, p, reach) { // the nearest sound, empty building with a window towards p
  const [hx, hy] = BASES[s.team], far = Math.hypot(p.x - hx, p.y - hy);
  let best = null, least = 1e9;
  for (const t of things) {
    if (!(t.hp > t.full * .5) || guestOf(t) || squads.some(o => o !== s && o.team === s.team && o.enter === t)) continue;
    const gap = gapTo(t, p.x, p.y), c = middle(t), d = gap + Math.max(0, Math.hypot(c.x - hx, c.y - hy) - far); // not one on the enemy's side of p
    if (gap > reach || d >= least || !postsOf(t).some(q => clearShot(q, p))) continue;
    least = d; best = t;
  }
  return best;
}
function robotGun(own, foes, want) { // a garrison calls for something that can bring the house down
  return foes.some(o => o.inside) && own.length > 3 && !own.some(canSiege) ? 'mortar' : want;
}
function robotHouse(s, foes) { // true when a squad in or against a house has nothing else to decide
  const t = s.team;
  if (canSiege(s)) {
    if (s.siege) { if (foes.some(o => o.inside === s.siege)) return true; s.siege = null; }
    else if (!atBase(s) || s.men.length > s.size * .6) { const o = foes.find(o => o.inside && Math.hypot(o.x - s.x, o.y - s.y) < armsOf(s).range + (isTank(s) ? 5 : 20)); if (o && orderSiege(s, o.inside)) return true; }
    return false;
  }
  if (!s.inside) { // caught by a stronger enemy beside a house: take shelter in it, unless busy with a flag
    const near = foes.filter(o => !o.ghost && !isTank(o) && Math.hypot(o.x - s.x, o.y - s.y) < 17), sum = list => list.reduce((a, o) => a + strength(o), 0);
    if (!canEnter(s) || s.state !== 'hold' || !near.length || Math.random() < .4 || (s.plan && s.plan.owner !== t && nearPoint(s, s.plan, MATCH.radius + 1))) return false;
    if (sum(squads.filter(o => o.team === t && o.men.length && Math.hypot(o.x - s.x, o.y - s.y) < 15)) > sum(near) * 1.2) return false;
    const house = freeHouse(s, near[0], 19);
    return !!house && gapTo(house, s.x, s.y) < 8 && orderEnter(s, house);
  }
  const p = s.plan, low = s.inside.hp < s.inside.full * .3;
  if (!low && foes.some(o => Math.hypot(o.x - s.x, o.y - s.y) < rangeOf(s) + 3)) return true;
  if (!low && p && (p.owner === t || rear(s.type)) && Math.random() < .96) return true;
  leaveHouse(s); s.dest = [s.x, s.y]; s.plan = null;
  return false;
}

/* ---------- the player's orders and the picture ---------- */
const hostile = house => { const g = guestOf(house); return g && g.team !== me && shown(g) ? g : null; };
const usesHouse = s => canSiege(s) || canEnter(s) || s.type === 'flamer'; // a flamethrower can burn out whoever is inside
const goesIn = house => !house.oil && !hostile(house) && chosen().some(canEnter); // the order would be to enter, not to destroy
function useHouse(s, house) {
  const foe = hostile(house);
  if (foe) return canSiege(s) ? orderSiege(s, house) : orderAttack(s, foe);
  if (!goesIn(house) && canSiege(s)) return orderSiege(s, house);
  const taken = squads.some(o => o !== s && o.team === me && o.men.length && (o.inside === house || o.enter === house));
  if (canEnter(s) && !taken && !house.oil) return orderEnter(s, house);
  const c = middle(house); // the rest take cover beside it
  return orderMove(s, c.x, c.y, facingFor(s, c.x, c.y));
}
function drawAtWindow(m, sx, sy, depth) { // only head, shoulders and rifle show above the sill
  if (m.post.side > 1 || mood(m.squad)) return;
  const f = soldierFrames[frameOf(m.look, dirOf(m), POSE_AIM)];
  const low = isBunker(m.squad.inside) ? 7 : 0; // the slits of a bunker lie lower than a window
  for (let k = 0; k < f.n; k++) if (f.y[k] < -10 - low * .6) dotOver(sx + f.x[k], sy + f.y[k] + low, depth + f.d[k], f.c[k]);
}
function dotOver(x, y, d, color) { if (x < 0 || y < 0 || x >= VW || y >= VH) return; const i = y * VW + x; if (d > vz[i]) { vz[i] = d; view[i] = color; } }
const feetOf = m => m.post ? m.post.wall : [m.x, m.y];
function ringHouse(house, color, left, top) {
  const [x0, y0, x1, y1] = house.rect, p = .9;
  for (let x = x0 - p; x <= x1 + p; x += .3) for (const y of [y0 - p, y1 + p]) groundDot(x, y, color, left, top);
  for (let y = y0 - p; y <= y1 + p; y += .3) for (const x of [x0 - p, x1 + p]) groundDot(x, y, color, left, top);
}
