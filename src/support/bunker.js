// Bunkers: a dugout of logs, earth and sandbags that riflemen and assault troops put up during a match.
// Ordering, paying and digging are those of the other field works (fortify.js). Once it stands it is a small building:
// going in, windows, grenades and shelling (garrison.js, batter() in combat.js) and the collapse (wreck.js) need nothing of their own.
// Two things differ from a house. It has firing slits in front and at the sides but only a door behind, so it can be taken from the rear;
// and its rubble is low: men and tanks cross it. Like a house it belongs to whoever is inside, whichever side built it.
'use strict';
FORT.bunker = {
  name: '벙커', manpower: 120, fuel: 15, time: 16, wide: 4.6, deep: 1.5, most: 2, // most: standing or being built at once, for each side
  hp: 480,       // a house has 650. Four shells of a tank, five of an anti-tank gun, seven hits of a mortar
  flag: 3,       // room to a flagpole
  room: .25,     // open ground wanted all round
  road: 3.2,     // and to the way of a convoy
};
COVER_TONES.bunker = [WOOD, SAND, BARK];
const isBunker = t => t.kind === 'bunker';            // a work or the thing itself
const bunkerSolid = w => w.kind === 'bags' || w.kind === 'bunker'; // works that stand in the way, unlike wire and mines
const bunkerSquare = a => Math.round(a / (Math.PI / 2)) * Math.PI / 2; // it stands along the axes of the map, as houses do
function bunkerRect(x, y, face) { const f = FORT.bunker, side = Math.abs(Math.cos(face)) > .5, a = side ? f.deep : f.wide / 2, b = side ? f.wide / 2 : f.deep; return [x - a, y - b, x + a, y + b]; }
const bunkerSide = angle => SIDES.findIndex(s => Math.abs(turnBy(s, angle)) < .1);

/* ---------- where it may stand ---------- */
function bunkerSpots(w) { // points along the edge and the middle of its ground
  const f = FORT.bunker, out = [];
  for (const a of [-.5, -.25, 0, .25, .5]) for (const b of [-1, 0, 1]) out.push(along(w, a * f.wide, b * f.deep));
  return out;
}
function whyNotBunker(w, cells) { // beyond what holds for every work: from whyNotSite()
  const f = FORT.bunker, m = battle.mission;
  if (m && m.path && m.path.some(([x, y]) => gapToRow(w, x, y) < f.road)) return '차량이 지나갈 길입니다';
  if (men.some(o => o.vehicle && gapToRow(w, o.x, o.y) < 1.2)) return '차량이 자리를 막고 있습니다';
  return bunkerStopsTanks(cells) ? '전차 길이 완전히 막힙니다' : '';
}
function bunkerStopsTanks(cells) {
  const grid = tankNav.slice(), goals = POINTS.map(p => [p.x, p.y]), reach = g => { const start = freeNear(...BASES[chart.beach ? 1 : 0], g), got = reachable(...start, g); return goals.map(p => !!got[cellAt(...freeNear(...p, g))]); };
  const was = reach(tankNav);
  for (const c of cells) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5) grid[c + y * NAV + x] = 1;
  return reach(grid).some((ok, k) => was[k] && !ok);
}

/* ---------- the thing on the map, and who goes in ---------- */
function bunkerThing(x, y, face) { // made from numbers alone, so that a saved battle can make it again
  const rect = bunkerRect(x, y, face), f = FORT.bunker;
  thing('bunker', rect, 2.6, stage => stage > 1 ? bunkerRubble(rect, face) : bunkerPicture(rect, face, stage === 1), { hp: f.hp, full: f.hp, name: f.name, front: face });
}
function bunkerPosts(house) { // three slits in front, the middle one first, and one at each side
  const f = FORT.bunker, c = middle(house), w = { x: c.x, y: c.y, face: house.front }, out = [];
  const add = (a, b, da, db, angle) => { for (let r = .4; r < 2.5; r += .1) { const [x, y] = along(w, a + da * r, b + db * r); if (navAt(x, y) !== 2) { out.push({ side: bunkerSide(angle), x, y, wall: along(w, a + da * .05, b + db * .05) }); return; } } };
  for (const a of [0, -1.45, 1.45]) add(a, f.deep, 0, 1, house.front);
  for (const s of [-1, 1]) add(s * f.wide / 2, .1, s, 0, house.front + s * Math.PI / 2);
  return out;
}
const bunkerDoor = house => { const c = middle(house); return freeNear(...along({ x: c.x, y: c.y, face: house.front }, 0, -FORT.bunker.deep - .9)); };
const bunkerHeard = (s, t) => !!s.inside && isBunker(s.inside) && men.some(m => m.team === t && !m.squad.riding && gapTo(s.inside, m.x, m.y) < 6); // from behind nobody shows at the slits, but whoever stands beside it knows it is held: from lookAround()
function bunkerDen(foe) { const house = foe.inside; if (!house || !isBunker(house)) return null; const [x, y] = bunkerDoor(house); return { x, y }; }
function bunkerManned(s, w) { // finished: the squad that built it goes in
  const house = things.find(t => t.work === w);
  if (house && canEnter(s)) orderEnter(s, house);
}

/* ---------- the computer ---------- */
function robotBunker(t, p) { // where to build one at this flag, if it may. Seldom where a house stands empty for the same job
  const f = FORT.bunker, key = t + p.name, plans = fort().plans || (fort().plans = {}), now = battle.time;
  let plan = plans[key];
  if (laid(t, 'bunker') >= worksMost('bunker') || fielded(t) < 10 || (plan && plan.wait > now)) return null;
  if (!plan || !plan.site || whyNotSite(plan.site)) plan = plans[key] = { wait: now + 40, site: bunkerSite(t, p) }; // looking all round takes a moment, so not again and again
  if (!plan.site) return null;
  if (stock[t].manpower < f.manpower + 10 || stock[t].fuel < f.fuel) { // hold back the next squad for a moment, but not for long, and not soon again
    if ((plan.saved || -99) < now - 100) { plan.saved = now; fort().saving = fort().saving || [0, 0]; fort().saving[t] = now + 16; }
    plan.wait = 0; return null;
  }
  plan.wait = now + 40;
  return { ...plan.site };
}
const bunkerStays = (s, foes) => s.dig[0].kind === 'bunker' && s.dig[0].paid && s.hitAgo >= 3 && !foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 10); // half-built, it is worth finishing with the enemy further off
const bunkerSaving = t => !!battle.fort?.sites.some(w => w.kind === 'bunker' && w.team === t && !w.paid) || ((battle.fort?.saving || [])[t] || 0) > battle.time && laid(t, 'bunker') < 2 && stock[t].manpower < FORT.bunker.manpower + 40; // from think()
function bunkerSite(t, p) {
  const f = FORT.bunker;
  if (Math.random() < .6 && things.some(o => o.hp > 0 && gapTo(o, p.x, p.y) < 6 && guestOf(o)?.team !== t)) return null;
  const front = chart.front[t], list = [];
  for (let dy = -11; dy <= 11; dy += .5) for (let dx = -11; dx <= 11; dx += .5) { // every spot around the flag that is not on the enemy's side of it; best close by and behind
    const d = Math.hypot(dx, dy), ahead = dx * Math.cos(front) + dy * Math.sin(front);
    if (d >= 5 && d <= 11 && ahead < 1) list.push([ahead * .25 + Math.abs(d - 6), p.x + dx, p.y + dy]);
  }
  list.sort((a, b) => a[0] - b[0]);
  let close = 0; // the full check costs a moment, so only a few of them
  for (const [, x, y] of list) {
    const w = { id: 0, kind: 'bunker', team: t, x, y, face: bunkerSquare(Math.atan2(p.y - y, p.x - x)), down: [false] };
    if (nav[cellAt(x, y)] || bunkerSpots(w).some(q => nav[cellAt(...q)] || kindAt(...q) === KIND_WATER)) continue;
    if (![0, -1.45, 1.45].some(a => { const [ex, ey] = along(w, a, f.deep + .5); return clearShot({ x: ex, y: ey }, p); })) continue;
    const why = whyNotSite(w);
    if (!why) return w;
    if (why.includes('길') && ++close > 6) break; // it got as far as the search for ways round
  }
  return null;
}

/* ---------- the picture ---------- */
const BUNKER_LOG = [126, 96, 68], BUNKER_EARTH = [112, 98, 66], BUNKER_TOP = 1.75;
function bunkerWalls([x0, y0, x1, y1], face, draw) { // the two walls the viewer sees: along x at y1, along y at x1. role: front, back or flank
  for (const [n, from, to, at] of [[0, x0, x1, y1], [1, y0, y1, x1]]) {
    const off = Math.abs(turnBy(face, SIDES[n]));
    draw(n, from, to, at, off < .1 ? 'front' : off > 3 ? 'back' : 'flank', (a, out, z) => n ? [at + out, a, z] : [a, at + out, z]);
  }
}
function bunkerPicture(rect, face, hurt) {
  const inner = [rect[0] + .4, rect[1] + .4, rect[2] - .4, rect[3] - .4], [x0, y0, x1, y1] = inner, seed = Math.abs(Math.round(x0 * 7 + y0 * 13));
  bunkerWalls(inner, face, (n, from, to, at, role, P) => {
    const mid = (from + to) / 2, len = to - from;
    const hole = (a, z) => role === 'back' ? Math.abs(a - mid) < .55 && z < 1.5 : z > .98 && z < 1.42 && Math.abs(a - mid) < (role === 'front' ? len / 2 - .3 : .6) && !(role === 'front' && Math.abs(Math.abs(a - mid) - .72) < .1);
    for (let a = from; a <= to; a += STEP) for (let z = 0; z <= BUNKER_TOP; z += STEP) {
      if (hurt && noise(a * 1.1 + seed, z * 1.2 + n * 9) > .68 && z > .5) { plot(...P(a, -.15, z), rampOf(DARK)[1]); continue; }
      const course = z / .3, seam = course - Math.floor(course) < .2, black = hurt && noise(a * .9, z + seed) > .55 ? 1 : 0;
      plot(...P(a, 0, z), hole(a, z) ? rampOf(DARK)[z > 1.3 ? 0 : 1] : rampOf(BUNKER_LOG)[clamp((n ? 2 : 3) - (seam ? 2 : 0) - black + (hash(Math.floor(course), Math.floor(a * 1.3) + seed) > .8 ? 1 : 0), 0, 4)]);
    }
    // sandbags banked against the wall, up to the slits; the door stays open
    for (let row = 0; row < 3; row++) for (let a = from + .1 + row % 2 * .3; a <= to; a += .72) {
      if (role === 'back' && Math.abs(a - mid) < .95) continue;
      if (hurt && hash(Math.floor(a * 5), row + seed) > .62) continue;
      const z = .2 + row * .3, c = [SAND, [196, 170, 120], [240, 222, 178]][Math.floor(hash(Math.floor(a * 9), row + n * 3 + seed) * 3)], p = P(a - .16, .28 - row * .09, z), q = P(a + .16, .28 - row * .09, z);
      capsule(p, q, .22, .22, () => c, 'solid'); castShadow(p[0], p[1], z, .3);
    }
  });
  const over = .22, top = BUNKER_TOP;
  for (let x = x0 - over; x <= x1 + over; x += .045) for (let y = y0 - over; y <= y1 + over; y += .045) { // earth heaped on the roof
    const e = Math.min(x - x0 + over, x1 + over - x, y - y0 + over, y1 + over - y), h = Math.min(.55, e * .75) + (noise(x * 2.2, y * 2.2) - .5) * .14, v = noise(x * 1.7 + 4, y * 1.7) + (hash(x * 9 | 0, y * 9 | 0) - .5) * .35;
    if (hurt && noise(x * .9 + seed, y * .9) > .58) { plot(x, y, top - .25, rampOf(DARK)[(Math.floor(x * 2.4) + 9) % 2]); continue; }
    plot(x, y, top + h, v > .52 ? rgb(...GRASS[clamp(Math.floor(v * 4), 0, 3)]) : rampOf(BUNKER_EARTH)[clamp(Math.floor(v * 5) + 1, 0, 4)]);
  }
  for (const [a, b] of [[[x0 - over, y1 + over], [x1 + over, y1 + over]], [[x1 + over, y0 - over], [x1 + over, y1 + over]]]) capsule([...a, top + .04], [...b, top + .04], .15, .15, () => WOOD, 'solid'); // the beams along the edge
  for (let k = 0; k < (hurt ? 9 : 0); k++) { const x = lerp(rect[0], rect[2] + .5, hash(k, seed)), y = k % 2 ? rect[3] + .2 : lerp(rect[1], rect[3], hash(k, seed + 1)), r = .1 + hash(k, seed + 2) * .14; sphere(x, y, r * .5, r, k % 3 ? SAND : BUNKER_LOG, 'rough'); castShadow(x, y, r * .5, r); }
  shadowBox(x0, y0, x1, y1, top + .5);
  block(rect[0] + .05, rect[1] + .05, rect[2] - .05, rect[3] - .05, 2);
}
function bunkerRubble([x0, y0, x1, y1], face) { // a low heap of earth and sacks with logs sticking out
  const seed = Math.abs(Math.round(x0 * 7 + y0 * 13)), lie = Math.abs(Math.cos(face)) > .5;
  for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) {
    const e = Math.min(x - x0, x1 - x, y - y0, y1 - y), h = Math.min(.5, e * .5) * (.4 + noise(x * 1.3 + seed, y * 1.3) * 1.1) - .05, v = noise(x * 2.4, y * 2.4 + seed) + (hash(x * 9 | 0, y * 9 | 0) - .5) * .3;
    if (h > 0) plot(x, y, h, v > .72 ? rampOf(DARK)[1] : rampOf(BUNKER_EARTH)[clamp(Math.floor(v * 5), 0, 4)]);
  }
  for (let k = 0; k < 7; k++) { const x = lerp(x0 + .5, x1 - .5, hash(k, seed)), y = lerp(y0 + .5, y1 - .5, hash(k, seed + 1)), a = hash(k, seed + 2) * 1.2 + (lie ? 1 : -.5), l = .7 + hash(k, seed + 3) * .7; capsule([x - Math.cos(a) * l, y - Math.sin(a) * l, .2], [x + Math.cos(a) * l, y + Math.sin(a) * l, .3 + hash(k, seed + 4) * .5], .13, .12, () => k % 3 ? BUNKER_LOG : DARK, 'solid'); castShadow(x, y, .3, .4); }
  for (let k = 0; k < 16; k++) { const x = lerp(x0 - .2, x1 + .3, hash(k, seed + 5)), y = lerp(y0 - .2, y1 + .3, hash(k, seed + 6)); capsule([x - .14, y, .18], [x + .14, y + .08, .18], .19, .17, () => k % 2 ? SAND : [196, 170, 120], 'solid'); castShadow(x, y, .15, .24); }
  block(x0 + .3, y0 + .3, x1 - .3, y1 - .3, 0, 1); // light cover that can be walked over
}
