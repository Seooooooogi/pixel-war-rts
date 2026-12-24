// Flamethrower teams: one man with the tank on his back and three with carbines. The flame reaches only a few steps, but neither cover, trench nor wall helps against it.
// Only the first man carries the flamethrower; if he falls, the next takes it, and now and then his tank goes up and burns whoever stands beside him.
// Jets and burning ground live in battle.jets and battle.fires, so a new battle starts clean and a saved one keeps them.
'use strict';
WEAPONS.flamer = {
  range: 8.5, every: [2.2, 2.9], aim: .5, // every: seconds between two jets, aim: on a new target
  long: 1.1, wide: 1.05, sway: .13, speed: 13, // seconds a jet lasts, how far beside it men burn, how far it sweeps, how fast it reaches out
  burn: 90,                       // health a second to a man in the jet
  room: 46,                       // health a second to every man in a building it reaches
  fear: 46, pierce: 42, wreck: 26, // once a jet: suppression, damage to a vehicle (times its armour), damage to the building
  patch: { r: 1.15, long: 4.5, burn: 11, fear: 13 }, // the ground that goes on burning, a second
  leak: .35, spill: 42, near: 1.9, // the chance that the tank goes up with its carrier, the damage to those beside him, how near
};
UNITS.flamer = { name: '화염방사조', size: 4, manpower: 240, fuel: 30, refill: 30, time: 19 };
const FLAME_LOOK = TEAMS.length; // the man with the tank; the others look like riflemen
TEAMS.push(
  { coat: [150, 132, 84], legs: [122, 98, 66], helmet: [104, 116, 62], pack: [186, 84, 56], skin: [240, 190, 150], flame: [186, 84, 56] },
  { coat: [100, 114, 116], legs: [78, 88, 100], helmet: [70, 80, 90], pack: [186, 84, 56], skin: [240, 190, 150], pot: true, flame: [176, 74, 58] });
LOUD.flame = [.5, .12];
RECIPES.flame = [3, () => { // a click, then a long roar that breaks off
  const a = filter(), b = filter(), n = filter();
  return wave(1.5, t => {
    const on = Math.min(1, t / .07) * (t > 1.1 ? Math.exp(-(t - 1.1) / .1) : 1), flutter = .75 + n.push(hiss(), 14).low * 3;
    return Math.tanh((a.push(hiss(), slope(900, 420, t, .3)).low * 1.8 + b.push(hiss(), 2300, .8).band * .45) * on * flutter * 1.5);
  });
}];
todo.unshift('flame');

const torch = m => m.squad.type === 'flamer' && m.squad.men[0] === m;
const torchSees = (s, reach) => s.target.men.some(o => Math.hypot(o.x - s.men[0].x, o.y - s.men[0].y) < reach * .9 && clearShot(s.men[0], o));
const throws = type => !rear(type) && type !== 'flamer'; // squads that carry hand grenades
const flames = () => battle.jets || (battle.fires = battle.fires || [], battle.jets = []);
function flameTarget(m) { // the flame goes first for those whom bullets do not reach
  const s = m.squad, tube = torch(m), range = tube ? armsOf(s).range : WEAPONS.carbine.range;
  let best = null, score = -1e9;
  for (const o of men) {
    if (o.team === m.team || (o.vehicle && !tube) || !spotted(o.squad, m.team) || tangled(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > range) continue;
    const hid = coverOf(o, m.x, m.y);
    const v = -d + (tube ? hid * .8 + (crewed(o.squad.type) ? 2 : 0) - (o.vehicle ? 8 : 0) : -hid * 2.5) + (o.squad === s.target ? 12 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 5 : 0);
    if (v > score && clearShot(m, o)) { score = v; best = o; }
  }
  return best;
}
function flameShot(m, o, scared) { // the trigger is pulled: a jet of flame, or a carbine round
  const pause = w => (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (scared ? 1.5 : 1), w = armsOf(m.squad);
  if (!torch(m)) { fire(m, o, WEAPONS.carbine); m.shot = pause(WEAPONS.carbine); return; }
  if (scared === 2) { m.shot = .5; return; } // pinned: he keeps his head down
  const yaw = angleTo(m, o), far = Math.min(w.range + .6, Math.hypot(o.x - m.x, o.y - m.y) + .8);
  flames().push({ m, by: m.squad, team: m.team, x: m.x, y: m.y, yaw, far, to: o.squad, house: o.squad.inside || null, age: 0, hit: false, seed: Math.random() * 99 | 0 });
  betray(m.squad); m.recoil = w.long; hear('flame', m.x, m.y);
  m.shot = w.long + pause(w);
}
const jetYaw = j => j.yaw + Math.sin(j.age / WEAPONS.flamer.long * 6.283) * WEAPONS.flamer.sway;
function jetReach(j) { // how far it comes now: it grows from the nozzle and stops at the first wall
  const far = Math.min(j.far, .8 + j.age * WEAPONS.flamer.speed), a = jetYaw(j), wall = firstWall(j, { x: j.x + Math.cos(a) * far, y: j.y + Math.sin(a) * far });
  return wall ? Math.hypot(wall[0] - j.x, wall[1] - j.y) : far;
}
function stepFlames(dt) { // called once a step
  const patch = WEAPONS.flamer.patch, list = flames(), aim = j => aimOf(j.by);
  for (const j of list) {
    const w = armsOf(j.by);
    j.age += dt;
    if (j.m.hp <= 0 || j.m.moving || j.by.state === 'retreat') { j.age = 9; continue; } // cut off
    const a = jetYaw(j), far = jetReach(j), cx = Math.cos(a), cy = Math.sin(a);
    j.m.yaw = a;
    if (!j.hit && far >= Math.min(j.far, w.range) * .8) { // once, when it gets there
      j.hit = true;
      const x = j.x + cx * far, y = j.y + cy * far, house = j.house && guestOf(j.house) === j.to ? j.house : null;
      if (house) batter(house, w.wreck, { x, y, by: j.by });
      for (const q of squads) {
        if (q.team === j.team || !q.men.length || armored(q) || q.riding || q.state === 'retreat' || (q.inside && q.inside !== house)) continue;
        if (q.inside || q.men.some(m => Math.hypot(m.x - x, m.y - y) < 3)) { frighten(q, w.fear * aim(j), j.by); q.hitAgo = 0; q.from = angleTo(q, j); }
      }
      for (const m of men.slice()) if (m.team !== j.team && m.vehicle && Math.hypot(m.x - x, m.y - y) < 2.2) dent(m, w, j.x, j.y, j.by);
      if (!house && !navAt(x, y) && kindAt(x, y) !== KIND_WATER) battle.fires.push({ x, y, team: j.team, by: j.by, age: 0, seed: j.seed });
    }
    for (const m of men.slice()) {
      if (m.team === j.team || m.vehicle || m.hp <= 0) continue;
      if (m.squad.inside) { if (j.hit && m.squad.inside === j.house) scald(m, w.room * dt * aim(j), j.by); continue; }
      const dx = m.x - j.x, dy = m.y - j.y, on = dx * cx + dy * cy;
      if (on > .3 && on < far + .5 && Math.abs(dx * cy - dy * cx) < w.wide * (.45 + .55 * on / w.range)) scald(m, w.burn * dt * aim(j), j.by);
    }
  }
  battle.jets = list.filter(j => j.age < WEAPONS.flamer.long);
  for (const f of battle.fires) {
    f.age += dt;
    for (const m of men.slice()) {
      if (m.team === f.team || m.vehicle || m.squad.inside || m.hp <= 0 || Math.hypot(m.x - f.x, m.y - f.y) > patch.r) continue;
      if (m.squad.state !== 'retreat') frighten(m.squad, patch.fear * dt, f.by);
      m.squad.hitAgo = 0; scald(m, patch.burn * dt, f.by);
    }
  }
  battle.fires = battle.fires.filter(f => f.age < (f.long || patch.long));
}
function scald(m, amount, by) {
  wound(m, amount * (m.squad.state === 'retreat' ? RULES.retreatDamage : 1), by);
  if (m.hp <= 0) kill(m);
}
function tankBursts(o) { // called from kill(): the man with the tank is gone
  const w = armsOf(o.squad);
  if (Math.random() > w.leak) return;
  blasts.push({ x: o.x, y: o.y, age: 0, seed: Math.random() * 99 | 0, size: .7, high: .8 }); hear('grenade', o.x, o.y);
  flames(); battle.fires.push({ x: o.x, y: o.y, team: NONE, by: null, age: 0, seed: Math.random() * 99 | 0 }); // this one burns friend and foe
  for (const m of men.slice()) if (m !== o && !m.vehicle && !m.squad.inside && Math.hypot(m.x - o.x, m.y - o.y) < w.near) scald(m, w.spill, null);
}

/* ---------- the picture ---------- */
const HEAT = [rgb(255, 250, 220), rgb(255, 226, 120), rgb(250, 172, 60), rgb(230, 104, 44), rgb(172, 62, 44)];
function drawFlames(left, top) {
  flames();
  const blob = (x, y, d, size, c) => { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (size < 3 || (i % (size - 1)) || (j % (size - 1))) dot(x + i, y + j, d, c); };
  for (const f of battle.fires) { // tongues that lick up from the ground, and a little smoke
    if (!shownAt(f.x, f.y)) continue;
    const g = project(f.x, f.y, 0), life = f.age / (f.long || WEAPONS.flamer.patch.long), n = 54 * (1 - life * life);
    for (let k = 0; k < n; k++) {
      const t = (battle.time * (1 + hash(k, f.seed) * .7) + hash(k, f.seed + 1)) % 1, a = hash(k, f.seed + 2) * 6.283, r = Math.sqrt(hash(k, f.seed + 3)) * 15 * (1 - t * .45);
      const c = t > .78 && k % 3 === 0 ? SMOKE[3] : HEAT[clamp(Math.floor(t * 4 + hash(k, f.seed + 4)), 0, 4)];
      blob(g.sx - left + Math.cos(a) * r, g.sy - top + Math.sin(a) * r * .5 - t * 15, g.d + 2 + Math.sin(a) * .8, t < .5 ? 3 : 2, c);
    }
  }
  for (const j of battle.jets) {
    if (!shownAt(j.x, j.y) && !shownAt(j.x + Math.cos(j.yaw) * j.far, j.y + Math.sin(j.yaw) * j.far)) continue;
    const far = jetReach(j), a = jetYaw(j), low = depthAt(j.x, j.y);
    for (let k = 0; k < 250; k++) { // bright and narrow at the nozzle, wide, red and rolling upward at the far end
      const q = (battle.time * 2.1 + hash(k, j.seed)) % 1, r = 1.15 + q * Math.max(0, far - 1.15), wide = .06 + q * q * 1.15, b = (hash(k, j.seed + 1) - .5) * wide * 2, up = 1.05 - low * (1 - q) - q * .45 + hash(k, j.seed + 2) * q * 1.5;
      const p = project(j.x + Math.cos(a) * r - Math.sin(a) * b, j.y + Math.sin(a) * r + Math.cos(a) * b, up), hot = q * 2.6 + hash(k, j.seed + 3) * 1.6 + Math.abs(b) / wide * .7;
      blob(p.sx - left, p.sy - top, p.d + 1.2, q < .25 ? 2 : q < .6 ? 3 : 4, q > .82 && k % 5 === 0 ? SMOKE[3] : HEAT[clamp(Math.floor(hot), 0, 4)]);
    }
  }
}

/* ---------- the computer ---------- */
const dugIn = o => !!o.inside || (crewed(o.type) && o.type !== 'mortar') || inTrench(o.x, o.y);
function robotFlamer(own, foes, want) { // one team against an enemy who sits in houses, bunkers or trenches, or behind machine guns
  const t = own.length ? own[0].team : 0, had = battle.torch = battle.torch || [0, 0];
  if (own.length < 4 || battle.time < 110 || battle.time < had[t] || own.some(s => s.type === 'flamer') || foes.filter(dugIn).length < (chart.dug || battle.time > 240 ? 1 : 2)) return want;
  if (stock[t].fuel < termsOf(t, 'flamer').fuel) return want;
  return 'flamer';
}
const flamerMade = t => { battle.torch[t] = battle.time + 150; }; // not one after the other
function robotTorch(s, own, foes) { // true when a flamethrower team is after a dug-in enemy
  if (s.type !== 'flamer' || mood(s) || s.men.length < 2 || (atBase(s) && s.men.length < s.size)) return false;
  if (s.target) return true;
  const prey = foes.filter(o => !armored(o) && dugIn(o) && Math.hypot(o.x - s.x, o.y - s.y) < 22).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (!prey) return false;
  const sum = list => list.reduce((a, o) => a + strength(o), 0), by = list => list.filter(o => Math.hypot(o.x - prey.x, o.y - prey.y) < 17);
  if (sum(by(own)) < sum(by(foes)) * .9) return false; // not alone
  s.plan = null;
  if (prey.ghost) { sendTo(s, ...towards(s, prey, 9), angleTo(s, prey)); return true; }
  return orderAttack(s, prey);
}
