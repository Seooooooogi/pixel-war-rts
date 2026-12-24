// Hand grenades against infantry: in a firefight at close range, a man of a rifle or assault squad now and then throws one by himself.
// Both sides alike, no order and no cost. Grenades against tanks (WEAPONS.grenade) and against men in a house (WEAPONS.flush) are separate and unchanged.
// The grenade flies in `shells` and goes off in burst(), like every other explosion, so whatever burst() breaks, it breaks too, by its `wreck`.
'use strict';
WEAPONS.frag = {
  reach: 8.5, least: 3.2,         // how far a man throws, and how close is too close to his own feet
  every: [15, 25], brisk: .7,      // seconds between two grenades of one squad; assault troops need only this share
  chance: .3, look: .5,            // looks for a chance this often, and takes it this often, so squads do not throw in step
  windup: .4, follow: .3,          // seconds with the arm back, and with it stretched out after the throw
  scatter: .9, flight: .95, high: 2.6,
  blast: 1.9, soft: 62, pierce: 0, wreck: 18, fear: 26, size: .6, // over .6 would leave a crater, which is cover
};

function fragSpot(s) { // the best man to throw, and where: into a group, or behind the cover that stops bullets
  const w = WEAPONS.frag;
  let best = null, score = 0;
  for (const q of squads) {
    if (q.team === s.team || !q.men.length || q.inside || q.riding || armored(q) || q.state === 'retreat' || !spotted(q, s.team)) continue;
    if (Math.hypot(q.x - s.x, q.y - s.y) > w.reach + 6) continue;
    for (const o of q.men) {
      if (men.some(f => f.team === s.team && Math.hypot(f.x - o.x, f.y - o.y) < w.blast + .5)) continue; // friends are too close
      const crowd = q.men.filter(n => Math.hypot(n.x - o.x, n.y - o.y) < w.blast * .8).length;
      for (const m of s.men) {
        const d = Math.hypot(o.x - m.x, o.y - m.y);
        if (m.moving || m.rival || d > w.reach * highToss(m, o) || d < w.least) continue;
        const v = crowd + coverFrom(o.x, o.y, m.x, m.y) - d * .1 + (q === s.target ? 1 : 0) - (q.state === 'move' ? 1.5 : 0);
        if (v > score && clearShot(m, o)) { score = v; best = { m, x: o.x, y: o.y }; }
      }
    }
  }
  return best;
}
function fragReady(s) { // in a fight, on their feet, and not busy with a grenade for a tank or a house
  if (!throws(s.type) || armored(s) || s.riding || s.inside || s.state === 'retreat' || mood(s) === 2) return false;
  if (battle.lesson && s.team) return false; // the first lesson stays easy
  if (s.toss > WEAPONS.grenade.wait - 1.5 || s.flushIn > 1.5) return false;
  return s.hitAgo < 4 || battle.time - (s.loud ?? -99) < 4;
}
function stepFrags() { // called once a step, after every man has moved and chosen his pose
  const w = WEAPONS.frag, now = battle.time;
  for (const s of squads) {
    for (const m of s.men) if (m.frag) stepThrow(m, now);
    if (now < (s.fragAt ??= now + Math.random() * 5)) continue;
    s.fragAt = now + w.look;
    if (!s.men.length || !fragReady(s) || Math.random() > w.chance) continue;
    const spot = fragSpot(s);
    if (!spot) continue;
    spot.m.frag = { x: spot.x, y: spot.y, at: now + w.windup, thrown: false };
    s.fragAt = now + (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (s.type === 'assault' ? w.brisk : 1);
  }
}
function stepThrow(m, now) { // stands up with the arm back, throws, and kneels again; an order to move or taking cover indoors stops him
  const w = WEAPONS.frag, s = m.squad, f = m.frag;
  if (m.moving || s.inside || s.state === 'retreat' || mood(s) === 2) { m.frag = null; if (!f.thrown) s.fragAt = now + 2; return; }
  if (!f.thrown && now >= f.at) {
    f.thrown = true;
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * w.scatter / aimOf(s);
    // no `from`: it lands beside them, so a wall between them and the thrower does not help
    shells.push({ x0: m.x, y0: m.y, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, age: 0, team: s.team, by: s, w });
    betray(s); hear('toss', m.x, m.y);
  }
  if (now > f.at + w.follow) { m.frag = null; return; }
  m.yaw = Math.atan2(f.y - m.y, f.x - m.x); m.burst = 0; m.shot = Math.max(m.shot, .35);
  m.pose = f.thrown ? POSE_THROW : POSE_WINDUP;
}

/* ---------- the picture ---------- */
const FRAG_TRAIL = [rgb(255, 250, 224), rgb(226, 214, 184), rgb(176, 164, 144)];
function drawFrags(left, top) { // a dark grenade with a pale streak behind it, so that so small a thing can be followed by eye
  const w = WEAPONS.frag, at = (b, q) => project(lerp(b.x0, b.x, q), lerp(b.y0, b.y, q), lerp(2, .2, q) + Math.sin(q * 3.1416) * w.high);
  for (const b of shells) {
    if (b.w !== w) continue;
    const q = Math.min(1, b.age / w.flight);
    if (b.team !== me && !shownAt(lerp(b.x0, b.x, q), lerp(b.y0, b.y, q))) continue;
    for (let k = 14; k > 0; k--) {
      const back = q - k * .016;
      if (back < 0) continue;
      const p = at(b, back), x = p.sx - left, y = p.sy - top, c = FRAG_TRAIL[Math.min(2, k / 5 | 0)];
      dot(x, y, p.d + 2, c); if (k < 9) dot(x, y + 1, p.d + 2, c);
    }
    const p = at(b, q), x = Math.round(p.sx) - left - 1, y = Math.round(p.sy) - top - 1;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i % 3 || j % 3)) dot(x + i, y + j, p.d + 2.5, i === 1 && j === 1 ? FRAG_TRAIL[0] : INK);
  }
}
