// Hand-to-hand fighting: men on foot who get within a few steps of each other go at it with bayonets, knives and rifle butts.
// Both sides alike, no order and no cost. Riflemen, assault troops and commanders' guards go for an enemy who is this close by themselves; everyone else only defends himself.
// A squad ordered to attack runs the last steps in when the enemy is suppressed or is a weapon crew: first pin them, then go in.
// Not from or into houses and vehicles, not while retreating, and not against zombies, who have teeth and rules of their own (zombie.js).
// man.rival is whom he fights, man.spot0 where he stood before; all state is on men and squads, so a save keeps it by itself.
'use strict';
const MELEE = {
  notice: 3.4,                       // how close an enemy has to come before a man goes for him
  reach: 1.35, over: 1.8,          // how far a blow carries; across a wall or sandbags that block the way a little further
  most: 2,                         // men who may set upon the same enemy
  every: [.85, 1.35], first: [.2, .6], // seconds between two blows, and before the first
  sure: .6, unaware: 1.25,         // chance that a blow lands; more against a man who is not fighting back
  pinned: 1.35, shaky: [1, .8, .5],// more against a man pinned to the ground; and how well a calm, a suppressed and a pinned man strikes
  hurt: { rifle: 38, assault: 52, guard: 52, crew: 28 }, // damage of one blow
  full: 5,                         // rifle squads with fewer men than this hit a little harder
  fear: 2, pace: 1.2,              // suppression from a blow; how much faster than walking he runs at his enemy
  charge: 8, crew: 4.5,                     // how far a squad with an order to attack runs in; at a weapon crew that is not suppressed only from this close
  tangled: 1.3,                    // seconds after a blow during which others do not shoot into the fight
  give: 1.4, rest: 2.5,            // seconds without getting closer before he gives up, and until he tries again
};
LOUD.clash = [.3, .07]; LOUD.stab = [.3, .07];
RECIPES.clash = [4, () => { // wood and steel knocking together
  const f = filter(), k = .85 + Math.random() * .4, a = turning(), b = turning();
  return wave(.32, t => (a(1720 * k) * .5 + b(2890 * k) * .35) * Math.exp(-t / .05) + f.push(hiss(), slope(1500, 420, t, .02), 1.4).band * Math.exp(-t / .03) * 1.6);
}];
RECIPES.stab = [4, () => { // a dull blow on cloth
  const f = filter(), g = filter(), s = turning(), k = .85 + Math.random() * .3;
  return wave(.26, t => f.push(hiss(), slope(900, 180, t, .03)).low * Math.exp(-t / .04) * 2 + s(slope(150 * k, 60, t, .04)) * Math.exp(-t / .05) * .8 + g.push(hiss(), 3400, 1.5).band * Math.exp(-t / .012) * .5);
}];
todo.push('clash', 'stab');

const brawls = s => !s.horde && !armored(s) && !s.inside && !s.riding && s.state !== 'retreat' && !undead(); // may this squad be in a hand-to-hand fight at all?
const pounces = s => (throws(s.type) || isGuard(s)) && !working(s) && !mood(s) && !(battle.lesson && s.team); // those who start one; in the first lesson the enemy does not
const brawling = s => battle.time - (s.brawlAt ?? -99) < 1.6;
const tangled = o => battle.time - (o.tangle ?? -99) < MELEE.tangled; // read wherever small arms choose a target: nobody shoots into a scuffle
const blowOf = s => (s.type === 'rifle' ? MELEE.hurt.rifle * Math.sqrt(MELEE.full / s.size) : MELEE.hurt[isGuard(s) ? 'guard' : s.type] || MELEE.hurt.crew) * bladeOf(s); // japan.js

function wayTo(m, o) { // a clear run at him; at the very end something low may stand between the two. Returns how far a blow has to carry, or 0
  const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy), n = Math.ceil(d / .2);
  let low = false;
  for (let k = 1; k < n; k++) {
    const c = cellAt(m.x + dx * k / n, m.y + dy * k / n);
    if (nav[c] === 2 || shut[c] || nearWall[c] > 1) return 0; // a house, a closed door, wire or known mines
    if (nav[c]) { low = true; if (d * (1 - k / n) > MELEE.over - .2) return 0; }
  }
  return low ? MELEE.over : MELEE.reach;
}
function walksOff(m, o) { // he is on his way somewhere else, not towards this enemy
  if (!m.moving || !m.goal) return false;
  const gx = m.goal[0] - m.x, gy = m.goal[1] - m.y, g = Math.hypot(gx, gy), dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy) || 1;
  return g > 1.2 && Math.hypot(m.goal[0] - o.x, m.goal[1] - o.y) > 3.5 && (gx * dx + gy * dy) / (g * d) < .3;
}
function rivalFor(m) {
  const s = m.squad, keen = pounces(s) && !(battle.time < m.winded);
  let best = null, near = keen ? MELEE.notice : MELEE.over;
  for (const o of men) {
    if (o.team === m.team || Math.abs(o.x - m.x) > near || Math.abs(o.y - m.y) > near) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d >= near || !brawls(o.squad) || o.hp <= 0 || (!keen && o.rival !== m) || !spotted(o.squad, m.team) || walksOff(m, o)) continue;
    if (m.spot0 && Math.hypot(o.x - m.spot0[0], o.y - m.spot0[1]) > MELEE.notice + 1) continue; // he does not let himself be drawn away
    if (o.rival !== m && men.filter(q => q.rival === o && q !== m).length >= MELEE.most) continue;
    if (wayTo(m, o)) { near = d; best = o; }
  }
  return best;
}
function grapple(m, dt) { // from stepMan(): true while he fights hand to hand and does nothing else
  const s = m.squad, now = battle.time;
  let o = m.rival;
  if (o && (!(o.hp > 0) || !brawls(s) || !brawls(o.squad) || Math.hypot(o.x - m.x, o.y - m.y) > MELEE.notice + 1 || walksOff(m, o))) { o = m.rival = null; m.peekAt = 0; }
  if (!o) {
    if (brawls(s) && !(now < m.peekAt)) { m.peekAt = now + .2 + Math.random() * .15; o = rivalFor(m); }
    if (!o) { if (m.spot0) backToPost(m); return false; }
    m.rival = o; m.burst = 0; m.frag = null; m.gapWas = 99; m.gapAt = now;
    m.blowAt = Math.max(m.blowAt || 0, now + MELEE.first[0] + Math.random() * (MELEE.first[1] - MELEE.first[0]));
    if (!m.moving && !m.spot0) m.spot0 = [m.x, m.y];
  }
  const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy) || .01, reach = wayTo(m, o), close = d < (reach || MELEE.reach);
  m.recoil -= dt;
  if (!close) {
    if (d < m.gapWas - .15) { m.gapWas = d; m.gapAt = now; }
    if (!reach || now - m.gapAt > MELEE.give) { m.rival = null; m.winded = now + MELEE.rest; return false; } // cannot get at him
    if (!pounces(s) && !m.moving) { m.rival = null; return false; } // crews stay by their weapon
    dash(m, dx / d, dy / d, dt);
    return true;
  }
  shove(m, o, dt);
  turn(m, angleTo(m, o), dt * 12);
  const since = now - (m.swung ?? -99);
  m.pose = since < .24 ? POSE_STAB : mood(s) === 2 && since > .6 ? POSE_KNEEL : POSE_PARRY;
  if (now >= m.blowAt && Math.abs(turnBy(m.yaw, angleTo(m, o))) < .5) landBlow(m, o);
  return true;
}
function dash(m, ux, uy, dt) { // the last steps, at a run
  const s = m.squad, v = RULES.speed * m.pace * MELEE.pace * snagged(m) * orderPace(s) * skyFoot * [1, 1, TRENCH.mud, chart.wade || TERRAIN.wade][dug[cellAt(m.x, m.y)]] * slopePace(m, ux, uy) * dt, x = m.x + ux * v, y = m.y + uy * v, x0 = m.x, y0 = m.y;
  if (!navAt(x, m.y)) m.x = x;
  if (!navAt(m.x, y)) m.y = y;
  shove(m, null, dt);
  m.gait = (m.gait + Math.hypot(m.x - x0, m.y - y0) / 2.2) % 1;
  m.pose = Math.floor(m.gait * WALK) % WALK;
  turn(m, Math.atan2(uy, ux), dt * 12);
}
function shove(m, o, dt) { // comrades spread out around an enemy, and the two who fight do not stand inside each other
  let px = 0, py = 0;
  for (const q of men) {
    if (q === m || q.vehicle || q.squad.inside) continue;
    const dx = m.x - q.x, dy = m.y - q.y, dd = dx * dx + dy * dy, room = q === o ? 1.15 : 1;
    if (dd >= room * room || dd < 1e-6) continue;
    const e = Math.sqrt(dd), f = (room - e) / e; px += dx * f; py += dy * f;
  }
  const k = Math.min(1, 5 * dt), x = m.x + px * k, y = m.y + py * k;
  if (!navAt(x, m.y)) m.x = x;
  if (!navAt(m.x, y)) m.y = y;
}
function landBlow(m, o) { // aimOf() without the weather: a sandstorm spoils shots, not blows
  const s = m.squad, q = o.squad, now = battle.time, back = o.rival !== m;
  m.swung = now; m.blowAt = now + (MELEE.every[0] + Math.random() * (MELEE.every[1] - MELEE.every[0])) / paceOf(s);
  m.tangle = o.tangle = now; s.brawlAt = q.brawlAt = now; betray(s);
  q.hitAgo = 0; q.from = angleTo(o, m);
  if (!o.rival && !walksOff(o, m)) { // now he defends himself
    o.rival = m; o.burst = 0; o.frag = null; o.gapWas = 99; o.gapAt = now; o.blowAt = Math.max(o.blowAt || 0, now + MELEE.first[1]);
    if (!o.moving && !o.spot0) o.spot0 = [o.x, o.y];
  }
  const sure = MELEE.sure * aimOf(s) / skyAim * MELEE.shaky[mood(s)] * (back ? MELEE.unaware : 1) * (mood(q) === 2 ? MELEE.pinned : 1) * highBlow(m, o);
  m.blow = [o.x, o.y, false];
  if (Math.random() >= sure) { hear('clash', o.x, o.y); return; }
  puffs.push({ x: o.x, y: o.y, age: 0, seed: Math.random() * 99 | 0, hit: true });
  m.blow[2] = true; hear('stab', o.x, o.y);
  frighten(q, MELEE.fear, s);
  wound(o, blowOf(s) * (.8 + Math.random() * .4), s);
  if (o.hp <= 0) kill(o);
}
function backToPost(m) { // the fight is over: back to where he stood
  const [x, y] = m.spot0, s = m.squad;
  m.spot0 = null;
  if (m.moving || !brawls(s) || Math.hypot(x - m.x, y - m.y) < .4) return;
  m.goal = [x, y]; m.field = distanceField(x, y, cellAt(m.x, m.y)); m.moving = true; m.stuck = 0;
}
function storms(s) { // from stepSquad(), for a squad with a target: true when it goes in with cold steel instead of keeping its distance
  const q = s.target;
  if (!pounces(s) || !brawls(s) || !brawls(q) || Math.hypot(q.x - s.x, q.y - s.y) > MELEE.charge) return false;
  if (brawling(s) && s.men.some(m => m.rival)) return true; // already in it
  if (!(mood(q) || (rear(q.type) && Math.hypot(q.x - s.x, q.y - s.y) < MELEE.crew)) || s.men.length < q.men.length - (mood(q) === 2 ? 1 : 0)) return false;
  if (s.state === 'hold' || Math.hypot(s.dest[0] - q.x, s.dest[1] - q.y) > 1.5) sendTo(s, q.x, q.y, angleTo(s, q));
  return true;
}

/* ---------- the picture ---------- */
const badgeAside = s => brawling(s) ? s.team === me ? -9 : 9 : 0; // from badgeAt(): the badges of two squads in one scuffle would cover each other
const BLADES = ['#.......#', '##.....##', '.##...##.', '..##.##..', '...###...', '..##.##..', '#.#...#.#', '.#.....#.', '#.#...#.#'];
function drawBrawl(s, x, y) { // crossed blades over the badge of a squad that is fighting hand to hand
  if (!brawling(s) || (s.team !== me && squads.some(q => q.team === me && brawling(q) && Math.hypot(q.x - s.x, q.y - s.y) < 4))) return; // one sign for both
  const up = STILL ? 0 : (clock * 6 | 0) % 2, bx = x + 2, by = y - 13 - up;
  flat(bx - 2, by - 2, 13, 13, INK);
  BLADES.forEach((row, j) => { for (let i = 0; i < 9; i++) if (row[i] === '#') flat(bx + i, by + j, 1, 1, j > 5 ? YELLOW : WHITE); });
}
function drawBlows(left, top) { // the sweep of a blade, and sparks where it was parried
  for (const m of men) {
    const age = battle.time - (m.swung ?? -9);
    if (age > .2 || !m.blow || !shown(m.squad)) continue;
    const [x, y, hit] = m.blow, a = project(m.x, m.y, 1.5), b = project(x, y, 1.4), dx = b.sx - a.sx, dy = b.sy - a.sy, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, q = Math.min(1, age / .1);
    if (hit) for (let k = 0; k <= 16 * q; k++) { // a crescent across the enemy
      const e = k / 16 * 2 - 1, wide = age < .12 ? 2 : 1, bow = (1 - e * e) * 4;
      for (let w = 0; w < wide; w++) dot(b.sx - left + ux * (bow + w - 2) - uy * e * 9, b.sy - top + uy * (bow + w - 2) + ux * e * 9, b.d + 3, w ? FLASH[1] : WHITE);
    } else for (let k = 0; k < 9; k++) { const c = hash(k, m.squad.id) * 6.283, r = 1 + age * 34 * (.4 + hash(k, 7)); dot((a.sx + b.sx) / 2 - left + Math.cos(c) * r, (a.sy + b.sy) / 2 - top + Math.sin(c) * r * .7, b.d + 3, FLASH[k % 3]); }
  }
}
