// Field works: sandbags, barbed wire and mines that riflemen and assault troops put up during a match.
// Sandbags and wire are ordinary things (see battlefield.js), so walking, cover, sight and tanks treat them like the rest of the map.
// Each is laid in short pieces, so a tank opens a gap instead of removing the whole row. Mines lie hidden until one goes off or a sniper team spots them.
// Everything is kept in battle.fort as plain data. Both sides live by the same rules. The player's buttons are in fortplace.js.
'use strict';
const FORT = {
  // wide: length of the row, deep: how far it reaches from the middle, time: seconds for a full rifle squad
  bags: { name: '모래주머니', manpower: 25, fuel: 0, time: 8, wide: 4.8, deep: .5, most: 8 },
  wire: { name: '철조망', manpower: 20, fuel: 0, time: 6, wide: 6, deep: .75, most: 8 },
  mine: { name: '지뢰', manpower: 45, fuel: 10, time: 9, wide: 4.4, deep: .6, most: 6 },
  pieces: 3,
  snag: .15,                       // walking speed inside wire
  behind: 1.5,                     // where the squad stands while it works
  reach: 5,                        // men this close to the site do the work
  quiet: 2,                        // seconds without being shot at before they go on
  clear: 7, near: 4.2,             // seconds to take away enemy works, and from how close
  trip: [.8, 1.35],                // how close a man and a tank set off a mine
  spot: 8,                         // a sniper team sees hidden mines from here
  home: 7,                         // nothing is built this close to a headquarters
  flag: 1.1,                       // nor this close to a flagpole
  rough: [0, 3, 28, 60],           // extra walking cost for: open ground, beside a wall, wire, mines somebody has found
};
WEAPONS.mine = { blast: 1.9, soft: 130, pierce: 270, wreck: 40, fear: 45, size: .9 };
LOUD.dig = [.2, .12]; LOUD.click = [.4, .05];
RECIPES.dig = [3, () => { const f = filter(), g = filter(); return wave(.34, t => f.push(hiss(), slope(2600, 700, t, .05), 1.4).band * Math.exp(-t / .07) + (t > .15 ? g.push(hiss(), 500).low * Math.exp(-(t - .15) / .05) * 1.4 : 0)); }]; // a spade, and the earth falling off it
RECIPES.click = [1, () => notes([[0, 1500, .012], [.05, 1100, .012]], { edge: .8 })];
todo.push('dig', 'click');

// works: { id, kind, team, x, y, face, down: [a flag for each piece or mine], known: has the other side found it, by: the squad that laid it }
// sites: the same while being built, with done (0 to 1) and paid
const fort = () => battle.fort || (battle.fort = { works: [], sites: [], next: 1 });
const digs = s => s.type === 'rifle' || s.type === 'assault';
const laid = (t, kind) => fort().works.filter(w => w.team === t && w.kind === kind && w.down.some(d => !d)).length + fort().sites.filter(w => w.team === t && w.kind === kind && w.paid).length;
const along = (w, a, b) => [w.x - Math.sin(w.face) * a + Math.cos(w.face) * b, w.y + Math.cos(w.face) * a + Math.sin(w.face) * b]; // a: along the row, b: towards the enemy
const piecesOf = kind => kind === 'mine' ? 4 : kind === 'bunker' ? 1 : FORT.pieces;
const minesOf = w => [-1.65, -.55, .55, 1.65].map((a, k) => along(w, a, k % 2 ? .45 : -.45));
const josa = (word, a, b) => word + ((word.charCodeAt(word.length - 1) - 0xAC00) % 28 ? a : b); // the particle that fits the last sound
const known = (w, t) => w.team === t || w.known;

/* ---------- where they may stand ---------- */
function footprint(w, room = 0) { // the cells a work covers, and this much around it
  const out = new Set();
  coversCell(w, room, c => { out.add(c); });
  return out;
}
function coversCell(w, room, each) { // calls each(cell) until it says true; the same cell can come more than once
  const f = FORT[w.kind], s = Math.sin(w.face), c = Math.cos(w.face);
  for (let a = -f.wide / 2 - room; a <= f.wide / 2 + room + .01; a += .2) for (let b = -f.deep - room; b <= f.deep + room + .01; b += .25) if (each(cellAt(w.x - s * a + c * b, w.y + c * a + s * b))) return true;
  return false;
}
function whyNotDig(t, kind) { // what stands in the way of the order itself
  const f = FORT[kind];
  return battle.lesson && battle.teaches !== 'dig' ? '튜토리얼에서는 지을 수 없습니다' : laid(t, kind) >= worksMost(kind) ? `${josa(f.name, '은', '는')} ${worksMost(kind)}개까지 둘 수 있습니다` : stock[t].manpower < f.manpower ? '인력이 모자랍니다' : stock[t].fuel < f.fuel ? '연료가 모자랍니다' : '';
}
function whyNotSite(w) {
  if (w.kind === 'charge') return whyNotCharge(w); // indoor.js
  if (w.kind === 'bunker') w.face = bunkerSquare(w.face);
  const f = FORT[w.kind], spots = w.kind === 'bunker' ? bunkerSpots(w) : null;
  if (BASES.some(b => Math.hypot(b[0] - w.x, b[1] - w.y) < FORT.home)) return '본부에 너무 가깝습니다';
  if (POINTS.some(p => p.kind !== 'base' && gapToRow(w, p.x, p.y) < (f.flag || FORT.flag))) return '깃발에서 조금 떨어뜨리세요';
  for (const o of [...fort().works, ...fort().sites]) if (o !== w && known(o, w.team) && o.down.some(d => !d) && (spots || [-.5, 0, .5].map(k => along(w, k * f.wide, 0))).some(q => gapToRow(o, ...q) < .9)) return '이미 다른 시설이 있습니다';
  for (const [x, y] of spots || [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(a => along(w, a / 8 * f.wide, 0))) { if (edgeOf(x, y) > .93) return '전장 밖입니다'; if (chart.wet(x, y) || kindAt(x, y) === KIND_WATER) return '물 위에는 놓을 수 없습니다'; }
  if (w.kind !== 'mine' && coversCell(w, 0, c => dug[c] === 1)) return '참호 안에는 놓을 수 없습니다';
  if (coversCell(w, f.room || 0, c => nav[c] !== 0)) return '자리가 막혀 있습니다';
  const cells = footprint(w);
  if (bunkerSolid(w) && shutsOff(cells)) return '길이 완전히 막힙니다';
  return w.kind === 'bunker' ? whyNotBunker(w, cells) : '';
}
function gapToRow(w, x, y) { // distance from a spot to the row
  const dx = x - w.x, dy = y - w.y, a = -Math.sin(w.face) * dx + Math.cos(w.face) * dy, b = Math.cos(w.face) * dx + Math.sin(w.face) * dy, half = FORT[w.kind].wide / 2;
  return Math.hypot(Math.max(0, Math.abs(a) - half), w.kind === 'bunker' ? Math.max(0, Math.abs(b) - FORT.bunker.deep) : b);
}
function shutsOff(cells) { // sandbags stop men on foot: every flag and headquarters must still be within reach
  for (const c of cells) nav[c] += 100;
  const goals = POINTS.filter(landPoint).map(p => freeNear(p.x, p.y)), got = reachable(...goals[0]), shut = goals.some(g => !got[cellAt(...g)]);
  for (const c of cells) nav[c] -= 100;
  return shut;
}

/* ---------- putting them up and taking them down ---------- */
function orderDig(s, kind, x, y, face, next) { // next: after what the squad is already building
  if (s.state === 'retreat' || !digs(s) || !s.men.length) return false;
  const w = { id: fort().next++, kind, team: s.team, x, y, face, down: Array(piecesOf(kind)).fill(false), known: false, done: 0, paid: false, by: s };
  if (whyNotSite(w)) return false;
  const queue = next && s.dig && s.dig.length ? s.dig : null;
  if (!queue) { s.target = null; s.siege = null; dropDig(s); s.dig = [w]; } else queue.push(w);
  fort().sites.push(w);
  if (!queue) goDig(s);
  return true;
}
function goDig(s) {
  const w = s.dig[0], queue = s.dig;
  s.dig = null; sendTo(s, ...along(w, 0, -FORT.behind - (w.kind === 'bunker' ? FORT.bunker.deep : 0)), w.face, false); s.dig = queue;
}
function dropDig(s) { // any other order ends the work; what was not used comes back
  if (!s.dig) return;
  for (const w of s.dig) { if (w.paid) refund(w); fort().sites.splice(fort().sites.indexOf(w), 1); }
  s.dig = null;
}
function refund(w) { const f = FORT[w.kind], k = 1 - w.done; stock[w.team].manpower += f.manpower * k; stock[w.team].fuel += f.fuel * k; }
const atSite = (s, w) => s.men.filter(m => !m.moving && gapToRow(w, m.x, m.y) < FORT.reach).length;
const working = s => !!s.busy; // read by stepMan(): men with spades do not shoot
function stepForts(dt) { // called once a step, after everyone has moved
  const f = battle.fort;
  for (const s of squads) if (s.men.length) stepDig(s, dt); else if (s.dig) dropDig(s);
  if (!f) return;
  for (const w of f.works) if (w.kind === 'mine') stepMines(w);
  if ((f.look = (f.look || 0) - dt) < 0) {
    f.look = .4; countPieces();
    for (const w of f.works) if (w.kind === 'mine' && !w.known && men.some(m => m.team !== w.team && m.squad.type === 'sniper' && gapToRow(w, m.x, m.y) < FORT.spot && clearShot(m, w))) reveal(w);
  }
  f.works = f.works.filter(w => w.down.some(d => !d));
}
function stepDig(s, dt) {
  const was = s.busy; s.busy = false;
  if (s.dig && (s.target || s.siege || s.enter || s.inside || s.state === 'retreat')) dropDig(s);
  if (s.state !== 'hold' || s.inside || s.riding || s.hitAgo < FORT.quiet || mood(s)) return;
  let w = s.dig && s.dig[0];
  if (!w) { stepClear(s, dt); return; }
  const hands = atSite(s, w);
  if (!hands) { // pushed away, or stopped short: walk back a few times, then give up
    if ((s.digTries = (s.digTries || 0) + 1) > 3) { s.digTries = 0; if (s.team === me) tell(`${s.name}: 그곳에 닿을 수 없습니다`); dropDig(s); } else goDig(s);
    return;
  }
  s.digTries = 0;
  if (!w.paid) {
    const why = whyNotDig(s.team, w.kind) || whyNotSite(w);
    if (why) { if (s.team === me) { hear('no'); tell(why); } dropDig(s); return; }
    stock[s.team].manpower -= FORT[w.kind].manpower; stock[s.team].fuel -= FORT[w.kind].fuel; w.paid = true;
  }
  s.busy = true; toil(s, w, was);
  if ((w.done += dt * (chart.spade || 1) / FORT[w.kind].time * Math.min(1, hands / 5)) < 1) return;
  if (whyNotSite(w)) { w.done = 0; if (s.team === me) tell('자리가 막혀 짓지 못했습니다'); dropDig(s); return; } // something fell there meanwhile
  s.dig.shift(); settle(w); s.busy = false;
  if (s.dig.length) goDig(s); else { s.dig = null; if (w.kind === 'bags') sendTo(s, ...along(w, 0, -.9), w.face, false); else if (w.kind === 'bunker') bunkerManned(s, w); else if (w.kind === 'charge') backFrom(s, w); } // and take cover behind it, or go in
}
function settle(w) { // a site becomes a work
  const f = fort();
  f.sites.splice(f.sites.indexOf(w), 1);
  if (w.kind === 'charge') return armCharge(w); // indoor.js
  f.works.push(w); delete w.done; delete w.paid;
  raiseWork(w); hear(w.kind === 'mine' ? 'click' : 'stone', w.x, w.y, { loud: .6 });
  if (w.team === me) tell(`${FORT[w.kind].name} 설치 완료`);
}
function toil(s, at, was) { // spades and hammers
  if (!was) s.toilAt = 0;
  for (const [k, m] of s.men.entries()) if (!m.moving && !m.rival) { m.pose = (battle.time * 2.2 + k * .37) % 1 < .5 ? POSE_KNEEL : POSE_CRAWL; turn(m, angleTo(m, at), .2); }
  if (battle.time < s.toilAt) return;
  s.toilAt = battle.time + .55;
  const m = s.men[Math.random() * s.men.length | 0]; hear('dig', m.x, m.y);
  puffs.push({ x: lerp(m.x, at.x, .4), y: lerp(m.y, at.y, .4), age: 0, seed: Math.random() * 99 | 0, hit: false });
}
function stepClear(s, dt) { // riflemen standing by enemy wire or mines they know of take them away
  if (!digs(s) || !battle.fort || s.target) { s.clearing = 0; return; }
  const w = fort().works.find(w => w.team !== s.team && !bunkerSolid(w) && known(w, s.team) && gapToRow(w, s.x, s.y) < FORT.near);
  if (!w) { s.clearing = 0; return; }
  s.busy = true; toil(s, w, s.clearing > 0);
  if ((s.clearing = (s.clearing || 0) + dt * Math.min(1, s.men.length / 4)) < FORT.clear) return;
  s.clearing = 0; s.busy = false; razeWork(w);
  if (s.team === me) tell(`${s.name}: 적 ${josa(FORT[w.kind].name, '을', '를')} 제거했습니다`);
}

function pieceOf(w, k) { const f = FORT[w.kind], a = (k + .5) / FORT.pieces - .5, half = f.wide / FORT.pieces / 2; return [along(w, a * f.wide - half, 0), along(w, a * f.wide + half, 0)]; }
function fortPiece(kind, x, y, face, k) { // one piece as a thing on the map, drawn from numbers alone so that a saved battle can make it again
  if (kind === 'bunker') return bunkerThing(x, y, face); // bunker.js
  const w = { kind, x, y, face }, [a, b] = pieceOf(w, k), rect = [Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1];
  const seed = Math.round(x * 7 + y * 13) + k * 5;
  thing(kind, rect, 1.7, stage => kind === 'bags' ? stage ? flattened(...a, ...b, seed, SAND, [196, 170, 120]) : bagRow(w, k) : stage ? flattened(...a, ...b, seed, WOOD, WIRE) : wireRow(w, k, seed), { crush: true });
}
saveMaker('fort', fortPiece); // savestate.js
savePart('forts', () => { countPieces(); return 0; }, () => { if (battle.fort) prepareNav(); }); // wire and found mines are walked round
function raiseWork(w) { // put its pieces on the map
  if (w.kind === 'mine') { if (w.known) roughen(); return; }
  const made = [];
  for (let k = 0; k < w.down.length; k++) {
    fortPiece(w.kind, w.x, w.y, w.face, k);
    const t = things[things.length - 1];
    t.work = w; t.piece = k; t.made = ['fort', w.kind, w.x, w.y, w.face, k];
    if (w.down[k]) t.stage = 1;
    made.push(t);
  }
  const boxes = made.map(t => { pictureOf(t); return t.box; });
  compose(Math.max(0, Math.min(...boxes.map(b => b[0])) - 5), Math.max(0, Math.min(...boxes.map(b => b[1])) - 5), Math.min(MAP_W, Math.max(...boxes.map(b => b[2])) + 5), Math.min(MAP_H, Math.max(...boxes.map(b => b[3])) + 5));
  mapCells(); prepareNav();
  for (const m of men) if (!m.vehicle && !m.squad.inside && nav[cellAt(m.x, m.y)]) [m.x, m.y] = freeNear(m.x, m.y);
  reroute(w, -1);
}
function razeWork(w) {
  if (w.kind === 'mine') { w.down.fill(true); roughen(); prepareNav(); return; }
  for (const t of things) if (t.work === w && !t.stage) setStage(t, 1);
  w.down.fill(true); prepareNav();
}
function clearForts() { // before a match, from healGround(): true when the ground has to be put together again
  const n = things.length;
  for (let k = n - 1; k >= 0; k--) if (things[k].work || things[k].made?.[0] === 'post') things.splice(k, 1); // post: zombiewalls.js
  things.forEach((t, k) => { t.id = k + 1; }); // map.owner points at things by number
  return things.length < n;
}
function reroute(w, team) { // men on the move look for their way again; team: only those who may know, or -1
  for (const m of men) if (m.moving && m.goal && m.squad.team !== (team < 0 ? team : 1 - team) && Math.hypot(m.x - w.x, m.y - w.y) < 16) {
    if (!m.vehicle && nav[cellAt(...m.goal)]) m.goal = freeNear(...m.goal);
    m.field = distanceField(m.goal[0], m.goal[1], cellAt(m.x, m.y), 1e9, gridOf(m.squad.type));
  }
}
function roughen() { // from the end of prepareNav(): wire and found mines make ground that is walked round when possible
  for (const t of things) if (t.strand && !t.stage) { const [x0, y0, x1, y1] = t.strand, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / .2); for (let k = 0; k <= n; k++) for (const d of [-.6, -.2, .2, .6]) { const c = cellAt(lerp(x0, x1, k / n) + d, lerp(y0, y1, k / n)); nearWall[c] = Math.max(nearWall[c], 2); } } // wire that belongs to the map
  if (!battle.fort) return;
  countPieces();
  for (const w of fort().works) {
    if (bunkerSolid(w) || (w.kind === 'mine' && !w.known)) continue;
    const f = FORT[w.kind], n = w.down.length;
    for (let a = -.5; a <= .501; a += .03) { if (w.kind === 'wire' && w.down[clamp(Math.floor((a + .5) * n), 0, n - 1)]) continue; for (let b = -f.deep; b <= f.deep + .01; b += .25) { const c = cellAt(...along(w, a * f.wide, b)); nearWall[c] = Math.max(nearWall[c], w.kind === 'wire' ? 2 : 3); } }
  }
}
const snagged = m => nearWall[cellAt(m.x, m.y)] === 2 ? FORT.snag : 1; // read by stepMan()

/* ---------- mines, shells and tracks ---------- */
function reveal(w) { // the other side has found it
  if (w.known) return;
  w.known = true; roughen(); reroute(w, 1 - w.team);
  if (w.team !== me) tell('적 지뢰를 찾았습니다. 분대를 옆에 세워 두면 제거합니다');
}
function stepMines(w) {
  const spots = minesOf(w);
  for (const m of men) {
    if (m.team === w.team || m.squad.inside || gapToRow(w, m.x, m.y) > 2.2) continue;
    const k = spots.findIndex((p, n) => !w.down[n] && Math.hypot(p[0] - m.x, p[1] - m.y) < FORT.trip[m.vehicle ? 1 : 0]);
    if (k < 0) continue;
    w.down[k] = true;
    burst({ x: spots[k][0], y: spots[k][1], team: w.team, by: w.by, w: WEAPONS.mine, struck: m.vehicle ? m : null });
    if (w.known) { if (w.down.every(d => d)) prepareNav(); } else reveal(w);
    if (!m.squad.horde) tell(w.team !== me ? `${josa(m.squad.name, '이', '가')} 지뢰를 밟았습니다` : `적 ${josa(nameOf(m.team, m.squad.type), '이', '가')} 지뢰를 밟았습니다`);
    return; // one at a time
  }
}
function shellForts(b) { // from burst(): heavy shells cut wire and set off mines
  if (!battle.fort || b.w === WEAPONS.mine || b.w.size <= .6) return;
  for (const w of fort().works) {
    if (bunkerSolid(w) || gapToRow(w, b.x, b.y) > 2) continue;
    if (w.kind === 'mine') {
      minesOf(w).forEach(([x, y], k) => { if (w.down[k] || Math.hypot(x - b.x, y - b.y) > 1.6) return; w.down[k] = true; blasts.push({ x, y, age: -.1 - k * .08, seed: k * 9, size: .8 }); hear('grenade', x, y, { late: .1 + k * .08 }); });
      if (w.known) prepareNav();
    } else for (const t of things) if (t.work === w && !t.stage) { const [p, q] = pieceOf(w, t.piece); if (Math.hypot((p[0] + q[0]) / 2 - b.x, (p[1] + q[1]) / 2 - b.y) < 1.7) setStage(t, 1); }
  }
}
function countPieces() { for (const t of things) if (t.work) t.work.down[t.piece] = t.stage > (t.kind === 'bunker' ? 1 : 0); } // the things know best what still stands, whoever broke it and however

/* ---------- the computer ---------- */
function robotDig(s, own, foes) { // true while a squad is busy with a spade
  const t = s.team, close = foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 15);
  if (s.dig?.[0]?.kind === 'charge') { if (s.hitAgo < 2) { dropDig(s); return false; } return true; }
  if (s.dig) { if ((close || s.hitAgo < 3) && !bunkerStays(s, foes)) { dropDig(s); return false; } return true; }
  if (s.busy) return true; // taking away enemy works
  const p = s.plan;
  if (!digs(s) || close || s.state !== 'hold' || s.inside || s.enter || s.target || s.hitAgo < 6 || s.men.length < 3 || battle.lesson) return false;
  if (!p || p.owner !== t || p.hold < 1 || !nearPoint(s, p, 8) || own.some(o => o !== s && o.dig && o.plan === p)) return false;
  const style = styleOf(t);
  if (!style.dig || (s.digWait || 0) > battle.time) return false;
  s.digWait = battle.time + (4 + Math.random() * 5) / style.dig;
  const here = fort().works.filter(w => w.team === t && nearPoint(w, p, 13)), star = p.kind === 'victory', has = kind => here.filter(w => w.kind === kind).length;
  const site = !chart.indoor && (star || p.kind === 'manpower') && !here.some(w => w.kind === 'bunker') ? robotBunker(t, p) : null;
  if (site) return orderDig(s, 'bunker', site.x, site.y, site.face);
  const open = star ? ['bags', 'mine', 'wire'].filter(k => !has(k)) : has('bags') ? [] : ['bags'], kind = open.length ? open[Math.random() * open.length | 0] : star && has('bags') < 2 ? 'bags' : null;
  // men first: building uses only what is left over
  if (!kind || whyNotDig(t, kind) || stock[t].manpower < FORT[kind].manpower + style.spare || (FORT[kind].fuel && stock[t].fuel < 20) || (star ? 0 : Math.random() < .5)) return false;
  const w = robotSite(t, p, kind, has(kind));
  return !!w && orderDig(s, kind, w.x, w.y, w.face);
}
function robotSite(t, p, kind, side) { // on the way the enemy would come: sandbags by the flag, wire and mines further out
  const [x, y] = freeNear(p.x, p.y), field = distanceField(x, y, -1), foe = BASES[1 - t], path = [];
  let [a, b] = freeNear(...foe);
  for (let k = 0; k < 400 && Math.hypot(a - x, b - y) > 2; k++) { const [dx, dy] = downhill(field, a, b); if (!dx && !dy) break; a += dx * .4; b += dy * .4; if (Math.hypot(a - p.x, b - p.y) < 13) path.push([a, b, Math.atan2(-dy, -dx)]); }
  const want = { bags: 2.6, wire: 6.5, mine: 8.5 }[kind];
  path.sort((q, r) => Math.abs(Math.hypot(q[0] - p.x, q[1] - p.y) - want) - Math.abs(Math.hypot(r[0] - p.x, r[1] - p.y) - want));
  for (const [px, py, face] of path.slice(0, 5)) for (const off of kind === 'bags' ? [side ? 4 : 0, side ? -4 : 2, -2] : [0, 1.5, -1.5]) for (const tilt of [0, .4, -.4]) {
    const w = { id: 0, kind, team: t, x: px - Math.sin(face) * off, y: py + Math.cos(face) * off, face: face + tilt, down: [false] };
    if (!whyNotSite(w)) return w;
  }
  return null;
}

/* ---------- the picture ---------- */
const WIRE = [150, 150, 158], WIRE_LIT = [214, 212, 206], STAKE = [104, 78, 58];
function bagRow(w, piece) { // the same sacks as on the map, laid at any angle; the ends curl back
  const wide = FORT.bags.wide, n = 6, pitch = wide / n;
  for (let row = 0; row < 3; row++) for (let k = 0; k < n - row; k++) {
    const a = (k - (n - row - 1) / 2) * pitch;
    if (clamp(Math.floor((a / wide + .5) * FORT.pieces), 0, FORT.pieces - 1) !== piece) continue;
    const z = .2 + row * .32, bow = -Math.pow(Math.abs(a) / (wide * .5), 2) * .4, [x, y] = along(w, a, bow), [p, q] = [along(w, a - .17, bow), along(w, a + .17, bow)], [tx, ty] = along(w, a - pitch / 2, bow + .2);
    const c = [SAND, [196, 170, 120], [240, 222, 178]][(k + row * 2) % 3];
    capsule([...p, z], [...q, z], .24, .24, () => c, 'solid');
    if (k) for (let h = -.1; h < .2; h += .05) plot(tx, ty, z + h, rampOf(SAND)[0]);
    castShadow(x, y, z, .34);
  }
  const half = wide / FORT.pieces / 2, mid = ((piece + .5) / FORT.pieces - .5) * wide;
  for (let a = mid - half; a <= mid + half; a += .15) { const [x, y] = along(w, a, -Math.pow(Math.abs(a) / (wide * .5), 2) * .4); block(x, y, x, y, 1, 2); }
}
function wireRow(w, piece, seed, [tone, lit, deep] = [WIRE, WIRE_LIT, [92, 90, 104]]) { // crossed stakes with coils of wire strung between them; men can wade through, so no cells are blocked
  const wide = FORT.wire.wide, half = wide / FORT.pieces / 2, mid = ((piece + .5) / FORT.pieces - .5) * wide, wood = () => STAKE;
  for (const a of piece ? [mid + half] : [mid - half, mid + half]) for (const s of [-1, 1]) { const [x0, y0] = along(w, a, -.55 * s), [x1, y1] = along(w, a, .5 * s); capsule([x0, y0, 0], [x1, y1, 1.15], .075, .07, wood, 'solid'); for (const q of [.2, .5, .8]) castShadow(lerp(x0, x1, q), lerp(y0, y1, q), q, .12); }
  for (const s of [-1, 1]) for (let u = 0; u < 1; u += .0022) { // two coils
    const turnAt = u * 6.283 * 4 + s, a = mid - half + u * half * 2 + Math.sin(turnAt) * .14, r = .4 + noise(u * 9 + seed, s) * .1, z = .46 + Math.sin(turnAt) * r, [x, y] = along(w, a, s * .36 + Math.cos(turnAt) * r * .8);
    plot(x, y, Math.max(.04, z), rgb(...(Math.sin(turnAt) > .2 ? lit : Math.cos(turnAt) > 0 ? tone : deep)));
    if ((u / .0022 | 0) % 26 === 0) { for (const d of [-.07, .07]) plot(x + d, y, z + .06, rgb(...lit)); castShadow(x, y, z * .6, .09); } // barbs
  }
}
function drawForts(left, top) { // before the men: mines, sites being built, and the way to them
  if (!battle.fort) return;
  for (const w of fort().works) {
    if (w.kind !== 'mine' || !(known(w, me) || battle.over || battle.watch)) continue;
    minesOf(w).forEach(([x, y], k) => { if (!w.down[k]) drawMine(x, y, w.team, left, top); });
    const [x, y] = along(w, FORT.mine.wide / 2 + .2, 0); drawSign(x, y, w.team, left, top);
  }
  for (const w of fort().sites) {
    if (w.team !== me && !battle.over && !battle.watch) { if (!w.paid || !shownAt(w.x, w.y)) continue; }
    drawRow(w, w.team !== me ? FLAG[w.team] : w.paid ? YELLOW : WHITE, left, top, w.done);
  }
}
function drawMine(x, y, team, left, top) { // a dark plate with a lit rim
  const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, d = p.d + .3;
  for (let j = -2; j <= 2; j++) for (let i = -4; i <= 4; i++) { const r = Math.hypot(i / 4.4, j / 2.3); if (r <= 1) dot(sx + i, sy + j, d, r > .72 ? INK : j < 0 ? rgb(150, 148, 130) : rgb(104, 104, 92)); }
  dot(sx, sy - 1, d + .1, team !== me ? RED : YELLOW); dot(sx + 1, sy - 1, d + .1, team !== me ? RED : YELLOW);
}
function drawSign(x, y, team, left, top) { // a small board on a post, so a field is noticed at a glance
  const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, d = p.d + .4, c = team !== me ? RED : YELLOW;
  for (let k = 0; k < 12; k++) dot(sx, sy - k, d, INK);
  for (let j = 0; j < 7; j++) for (let i = -4; i <= 4; i++) dot(sx + i, sy - 16 + j, d, j === 0 || j === 6 || Math.abs(i) === 4 ? INK : i === 0 && j !== 4 ? INK : c);
}
function drawRow(w, color, left, top, done = 0) { // the outline of a work, filled from one end as it grows
  const f = FORT[w.kind], h = f.wide / 2, b = Math.max(.5, f.deep);
  for (let a = -h; a <= h; a += .13) { const full = done && (a + h) / f.wide < done; for (const s of [-1, 1]) if (full || (a / .39 | 0) % 2) groundDot(...along(w, a, b * s), color, left, top); if (full) groundDot(...along(w, a, 0), color, left, top); }
  for (let s = -b; s <= b; s += .13) for (const a of [-h, h]) groundDot(...along(w, a, s), color, left, top);
  if (w.kind === 'mine') for (const [x, y] of minesOf(w)) drawMine(x, y, w.team, left, top);
  for (let r = 0; r < 1.1; r += .16) for (const s of [-1, 1]) groundDot(...along(w, s * (1.1 - r) * .6, b + .3 + r * .6), color, left, top); // which way it faces
}
