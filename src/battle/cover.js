// Cover that breaks: shells and blasts wear down walls, sandbags, fences, hedges, crates, hay, logs and trees.
// Soft things go at once and leave open ground. Stone walls and sandbags are heavy: first broken (light cover, and a tank can roll over them), then gone.
// Every blast that goes through burst() counts, with its weapon's `wreck` and `blast`. Other code may call coverBlast(), coverWall(), coverBags() and coverStand().
// Rocks, old ruins, tents and the rubble of houses stay for good, so some cover is always left.
'use strict';
const COVER = {
  tough: { fence: 30, crate: 45, hay: 55, hedge: 60, log: 100, tree: 110, sandbags: 150, wall: 210, bags: 110 }, // how much wreck each piece takes; a kind that is not listed never breaks. bags: put up by troops
  weak: .5,                // heavy cover is broken once this share of it is worn away
  reach: .65, edge: .4,    // a blast wears cover down within this share of its radius, and at the edge only this much of its force is left
  piece: 1.5,              // length of one piece of wall
  notice: 12,              // seconds in which a computer squad still reacts to lost cover
};
const COVER_TONES = { wall: [STONE, RUBBLE, RUBBLE], sandbags: [SAND, [196, 170, 120], [240, 222, 178]], bags: [SAND, [196, 170, 120], [240, 222, 178]], hedge: [LEAF_DEEP, LEAF_MID], tree: [LEAF_DEEP, LEAF_MID, WOOD], hay: [HAY], log: [WOOD, BARK] }; // what flies about; wood for the rest
LOUD.sandfall = [.34, .1];
RECIPES.sandfall = [3, () => { // a dull thump, then sand running out
  const a = filter(), b = filter();
  return wave(.7, t => Math.tanh(a.push(hiss(), slope(420, 110, t, .05)).low * Math.exp(-t / .07) * 3) + b.push(hiss(), 3000, .8).band * Math.min(1, t / .06) * Math.exp(-t / .16) * .22);
}];
todo.push('sandfall');

/* ---------- walls and sandbags in short pieces, so that a shell opens a gap ---------- */
const coverWeaken = () => { for (let k = 2; k < recording.length; k += 3) recording[k] = 1; }; // while a stage is being drawn: its cells give light cover only
function coverHeavy(kind, core, height, draw) {
  const [x0, y0, x1, y1] = core;
  thing(kind, [x0 - 1, y0 - 1, x1 + 1, y1 + 1], height, draw, { core, frail: true }); // frail: once broken, a tank rolls over it
  return things[things.length - 1];
}
function coverWall(x0, y0, x1, y1) { // the same wall as stoneWall()
  const along = x1 - x0 > y1 - y0, n = Math.max(1, Math.round((along ? x1 - x0 : y1 - y0) / COVER.piece)), made = [];
  for (let k = 0; k < n; k++) {
    const r = along ? [lerp(x0, x1, k / n), y0, lerp(x0, x1, (k + 1) / n), y1] : [x0, lerp(y0, y1, k / n), x1, lerp(y0, y1, (k + 1) / n)], seed = Math.abs(Math.round(r[0] * 13 + r[1] * 7));
    made.push(coverHeavy('wall', r, 1.5, stage => stage ? coverStones(r, along, stage, seed) : stoneWall(...r)));
  }
  return made;
}
function coverStones([x0, y0, x1, y1], along, stage, seed) { // 1: a jagged stump, 2: loose stones on the ground
  const len = along ? x1 - x0 : y1 - y0, t = .45;
  if (stage === 1) {
    for (let a = 0; a <= len; a += STEP) {
      const h = .28 + hash(Math.floor(a * 2.2), seed) * .32, P = (w, z, c) => along ? plot(x0 + a, y0 + w, z, c) : plot(x0 + w, y0 + a, z, c);
      for (let z = 0; z <= h; z += STEP) P(t, z, masonry(a, z * 1.5, along ? 3 : 2, RUBBLE));
      for (let w = 0; w <= t; w += STEP) P(w, h, rampOf(STONE)[hash(Math.floor(a * 6), seed + Math.floor(w * 6)) > .5 ? 2 : 4]);
      if ((a / STEP | 0) % 5 === 0) along ? castShadow(x0 + a, y0 + .2, h * .6, .26) : castShadow(x0 + .2, y0 + a, h * .6, .26);
    }
    for (let w = 0; w <= t; w += STEP) for (let z = 0; z <= .3; z += STEP) along ? plot(x1, y0 + w, z, masonry(w, z, 2, RUBBLE)) : plot(x0 + t - w, y1, z, masonry(w, z, 3, RUBBLE));
    block(x0, y0, along ? x1 : x0 + t, along ? y0 + t : y1, 1); coverWeaken();
  }
  for (let k = 0; k < (stage === 1 ? 9 : 15); k++) {
    const a = hash(k, seed + 1) * len, off = (hash(k, seed + 2) - .4) * (stage === 1 ? 1.5 : 1.7), x = along ? x0 + a : x0 + off, y = along ? y0 + off : y0 + a, r = .08 + hash(k, seed + 3) * .15;
    sphere(x, y, r * .45, r, k % 3 ? RUBBLE : STONE, 'rough'); castShadow(x, y, r * .5, r);
  }
}
function coverBags(cx, cy, along, n, side = along ? 1 : Math.sign(cx - streamX(cy)) || 1) { // the same row as sandbags(), about two sacks to a piece
  const count = Math.max(1, Math.round(n / 2)), half = n * .46, made = [];
  for (let k = 0; k < count; k++) {
    const from = lerp(-half, half, k / count), to = lerp(-half, half, (k + 1) / count), mid = (from + to) / 2, bow = -Math.pow(Math.abs(mid) / (n * .43), 2) * .5 * side;
    const mine = a => a >= from && (a < to || k === count - 1), at = (a, w) => along ? [cx + a, cy + bow + w] : [cx - bow + w, cy + a];
    const core = along ? [cx + from, cy + bow - .3, cx + to, cy + bow + .3] : [cx - bow - .3, cy + from, cx - bow + .3, cy + to], seed = Math.abs(Math.round(core[0] * 13 + core[1] * 7));
    made.push(coverHeavy('sandbags', core, 2, stage => {
      if (!stage) return sandbags(cx, cy, along, n, side, mine);
      if (stage === 1) { sandbags(cx, cy, along, n, side, (a, row) => !row && mine(a)); coverWeaken(); }
      for (let j = 0; j < (stage === 1 ? 2 : 4); j++) { // burst and thrown about
        const [x, y] = at(lerp(from, to, hash(j, seed)), (hash(j, seed + 1) - .5) * (stage === 1 ? 1.7 : 1.4)), turn = hash(j, seed + 2) * 3.14, dx = Math.cos(turn) * .17, dy = Math.sin(turn) * .17, c = j % 2 ? [196, 170, 120] : SAND;
        capsule([x - dx, y - dy, .1], [x + dx, y + dy, .1], .2, .15, () => c, 'solid'); castShadow(x, y, .1, .22);
      }
      for (let j = 0; j < 26; j++) { const [x, y] = at(lerp(from, to, hash(j, seed + 3)), (hash(j, seed + 4) - .5) * 1.5), r = .05 + hash(j, seed + 5) * .08; sphere(x, y, .02, r, j % 3 ? SAND : [240, 222, 178], 'rough'); }
    }));
  }
  return made;
}

/* ---------- wear ---------- */
const coverLimit = t => t.tough || COVER.tough[t.kind] || 0;
const coverStanding = t => coverLimit(t) > 0 && t.stage < (t.frail ? 2 : 1);
const coverRolls = t => t.crush ? !t.stage : !!t.frail && t.stage === 1; // can a tank run it over?
const coverStops = t => !t.crush && !(t.frail && t.stage) && !(t.kind === 'bunker' && t.stage > 1);               // does it stop a tank?
function coverCore(t) { // the thing itself: rect has room for the picture around it
  if (t.core) return t.core;
  if (t.tree) return t.core = [t.tree.x, t.tree.y, t.tree.x, t.tree.y];
  const [x0, y0, x1, y1] = t.rect, pad = t.kind === 'crate' ? .8 : 1;
  return t.core = [x0 + pad, y0 + pad, x1 - pad, y1 - pad];
}
const coverGap = (t, x, y) => { const [x0, y0, x1, y1] = coverCore(t); return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); };
function coverBlast(x, y, wreck, radius) { // an explosion: wreck as for buildings, radius as for men. Returns what broke
  const reach = radius * COVER.reach, broke = [];
  if (!(wreck > 0)) return broke;
  for (const t of things) {
    if (!coverStanding(t)) continue;
    const gap = coverGap(t, x, y);
    if (gap > reach) continue;
    t.worn = (t.worn || 0) + wreck * (1 - (1 - COVER.edge) * gap / reach) * (.85 + Math.random() * .3);
    const all = coverLimit(t), stage = t.worn >= all ? (t.frail ? 2 : 1) : t.frail && t.worn >= all * COVER.weak ? 1 : t.stage;
    if (stage !== t.stage) broke.push([t, stage]);
  }
  coverChange(broke, { x, y });
  return broke.map(([t]) => t);
}
function coverRoll(t, m) { // under the tracks of tank m
  t.worn = coverLimit(t);
  coverChange([[t, t.frail ? 2 : 1]], m, .5);
}
function coverRedraw(list) { // one picture and one walking map for everything that changed at the same moment
  let x0 = MAP_W, y0 = MAP_H, x1 = 0, y1 = 0;
  for (const t of list) { pictureOf(t); const b = t.box; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  compose(Math.max(0, x0 - 5), Math.max(0, y0 - 5), Math.min(MAP_W, x1 + 5), Math.min(MAP_H, y1 + 5));
  mapCells(); prepareNav();
}
function coverChange(changes, from, force = 1) { // changes: [thing, new stage]
  if (!changes.length) return;
  const near = squads.filter(s => s.men.length && s.state === 'hold' && !s.inside && !s.riding && !armored(s) && changes.some(([t]) => coverGap(t, s.x, s.y) < 6)), before = near.map(coverMean);
  let opened = false;
  for (const [t, stage] of changes) {
    if (t.frail && !t.stage) opened = true;
    t.stage = stage; if (t.tree) t.tree.down = stage > 0;
  }
  coverRedraw(changes.map(([t]) => t));
  for (const [t] of changes) coverDebris(t, from, force);
  for (const [t, stage] of changes) if (t.oil && stage) oilGoes(t); // terrain-more.js
  brokeRules(changes); // terrain-story.js
  if (opened) for (const m of men) if (m.vehicle && m.moving) m.field = distanceField(m.goal[0], m.goal[1], cellAt(m.x, m.y), 1e9, gridOf(m.squad.type)); // a tank on its way may take the gap
  near.forEach((s, k) => {
    if (coverMean(s) > before[k] - .35) return;
    if (robots[s.team] || battle.watch) { s.coverLost = battle.time; s.think = Math.min(s.think, .3 + Math.random() * .6); }
    else if (s.team === me && battle.time - (s.coverTold ?? -99) > 10) { s.coverTold = battle.time; tell(`${s.name}: 엄폐물이 부서졌습니다`); }
  });
}
const coverMean = s => s.men.reduce((a, m) => a + coverFacing(m.x, m.y, s.face), 0) / s.men.length;

/* ---------- things put up or taken away during a battle ---------- */
function coverStand(list) { // list: things just made with thing(), coverWall() or coverBags(). They go away again before the next battle
  for (const t of list) t.built = true;
  coverRedraw(list);
  for (const m of men) if (!m.squad.inside && !m.vehicle && nav[cellAt(m.x, m.y)]) [m.x, m.y] = freeNear(m.x, m.y);
}
const coverTouched = t => !!(t.built || t.worn); // healGround() has something to do
function coverReset() { // from healGround(), before the picture is put together again
  for (let k = things.length - 1; k >= 0; k--) if (things[k].built) things.splice(k, 1); else things[k].worn = 0;
}

/* ---------- the picture and the sound ---------- */
const coverSandy = t => t.kind === 'sandbags' || t.kind === 'bags';
function coverDebris(t, from, force) {
  const [x0, y0, x1, y1] = coverCore(t), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  hear(t.kind === 'wall' ? 'stone' : coverSandy(t) ? 'sandfall' : 'snap', mx, my);
  if (!shownAt(mx, my)) return;
  sameBattle();
  const tones = (COVER_TONES[t.kind] || [WOOD, WOOD, DARK]).flatMap(c => [rampOf(c)[2], rampOf(c)[3]]), tall = t.tree ? 3 : 1, dusty = t.kind === 'wall' || coverSandy(t);
  for (let k = 0; k < (t.tree ? 22 : 14); k++) throwBrick(lerp(x0, x1, Math.random()), lerp(y0, y1, Math.random()), (.2 + Math.random() * .8) * tall, tones, .75 * force, 0, from);
  for (let k = 0; k < (dusty ? 7 : 3); k++) clouds.push({ x: lerp(x0, x1, Math.random()), y: lerp(y0, y1, Math.random()), z: .3 + Math.random() * .6, vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1, vz: .4 + Math.random() * .7, r: 2 + Math.random() * 2.5, age: -Math.random() * .1, long: .8 + Math.random() * .8, low: dusty });
}

/* ---------- the computer ---------- */
function robotCover(s) { // the cover it stood behind is gone: shift to better cover close by. True when it moves
  if (s.coverLost === undefined || s.state !== 'hold') return false;
  if (s.inside || armored(s) || battle.time - s.coverLost > COVER.notice) { s.coverLost = undefined; return false; }
  if (mood(s) === 2) return false; // pinned: later
  s.coverLost = undefined;
  const face = s.hitAgo < 3 && s.from !== undefined ? s.from : s.face, p = s.plan && nearPoint(s, s.plan, 7) ? s.plan : null, leash = p && p.owner !== s.team ? MATCH.radius : 7;
  let best = null, top = s.men.reduce((a, m) => a + coverFacing(m.x, m.y, face), 0) / s.men.length + (crewed(s.type) ? .8 : .5);
  for (let k = 0; k < 7; k++) {
    const x = s.x + (k ? Math.cos(k * 1.047) * 4.5 : 0), y = s.y + (k ? Math.sin(k * 1.047) * 4.5 : 0);
    if (p && !nearPoint({ x, y }, p, leash)) continue;
    const slots = chooseSlots(s, x, y, face, s.men.length), v = slots.reduce((a, q) => a + q[2], 0) / slots.length - (k ? .25 : 0);
    if (v > top) { top = v; best = [x, y]; }
  }
  if (!best) return false;
  sendTo(s, best[0], best[1], face);
  return true;
}
