// Rocket teams: one man with a launcher and two with carbines. Light on their feet, at home behind a window, deadly to a tank from the side or behind.
// Only the first man fires rockets, and only at tanks; if he falls, the next takes the launcher. A tank outranges them, so they have to lie in wait.
'use strict';
WEAPONS.rocket = { range: 13, perch: 2, every: [5.2, 6.4], aim: 1.3, blast: 1.1, soft: 25, pierce: 185, wreck: 30, fear: 8, size: .5, speed: 24, sure: .97, fade: .022 }; // perch: extra reach from a building, aim: seconds on a new target, sure and fade: chance to hit up close, and what each unit of distance takes away
WEAPONS.carbine = { range: 13, near: .42, far: .14, damage: 34, fear: 1.6, every: [1.6, 2.9], burst: 1 };
UNITS.rocket = { name: '로켓조', size: 3, manpower: 220, fuel: 0, refill: 30, time: 17 };
const ROCKET_LOOK = TEAMS.length; // the man with the launcher; the others look like riflemen
TEAMS.push(
  { coat: [178, 142, 84], legs: [128, 104, 72], helmet: [122, 142, 70], pack: [110, 118, 62], skin: [240, 190, 150], launcher: [104, 116, 66] },
  { coat: [118, 136, 134], legs: [84, 96, 110], helmet: [82, 94, 102], pack: [92, 98, 104], skin: [240, 190, 150], pot: true, launcher: [104, 108, 104] });
LOUD.rocket = [.6, .04];
RECIPES.rocket = [3, () => { // a thump, then the motor tearing away
  const a = filter(), b = filter(), s = turning();
  return wave(1.1, t => Math.tanh((a.push(hiss(), slope(5200, 900, t, .16)).band * (Math.exp(-t / .05) * 1.6 + Math.min(1, t / .04) * Math.exp(-t / .24)) * 1.8 + s(slope(170, 50, t, .05)) * Math.exp(-t / .07) * 1.2 + b.push(hiss(), 420).low * Math.exp(-t / .3) * .7) * 1.4));
}];
todo.unshift('rocket');

const launcher = m => m.squad.type === 'rocket' && m.squad.men[0] === m;
let trails = []; // rockets on their way, and the smoke they leave
function rocketTarget(m) { // rockets are kept for tanks; the carbines deal with men
  const s = m.squad, tube = launcher(m), range = rangeOf(s);
  let best = null, score = -1e9;
  for (const o of men) {
    if (o.team === m.team || o.vehicle !== tube || !spotted(o.squad, m.team)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > range) continue;
    const v = -d - (tube ? o.hp / 60 : coverOf(o, m.x, m.y) * 2.5) + (o.squad === s.target ? 12 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 5 : 0);
    if (v > score && clearShot(m, o)) { score = v; best = o; }
  }
  return best;
}
function rocketShot(m, o, scared) { // the trigger is pulled: a rocket or a carbine round
  const pause = w => (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (scared ? 1.5 : 1);
  if (!launcher(m)) { fire(m, o, WEAPONS.carbine); m.shot = pause(WEAPONS.carbine); return; }
  if (scared === 2) { m.shot = .5; return; } // nobody kneels up with a launcher while pinned
  launch(m, o, armsOf(m.squad), scared);
  m.shot = pause(armsOf(m.squad));
}
function launch(m, o, w, scared) { // one rocket on its way; also for the squads in gear.js
  const d = Math.hypot(o.x - m.x, o.y - m.y), moving = o.squad.state !== 'hold';
  const sure = Math.random() < (w.sure - d * w.fade) * aimOf(m.squad) * (moving ? .88 : 1) * (scared ? .6 : 1), miss = sure ? .5 : 3.6;
  let x = o.x + (Math.random() - .5) * miss, y = o.y + (Math.random() - .5) * miss;
  const wall = firstWall(m, { x, y }), struck = sure && !wall ? o : null;
  if (wall) [x, y] = wall;
  const long = Math.hypot(x - m.x, y - m.y) / w.speed, r = { x, y, from: [m.x, m.y], left: long, team: m.team, by: m.squad, w, struck };
  rounds.push(r);
  if (w.tracer) { tracerShot(m, x, y, long); return; } // soviet.js: a rifle, no rocket
  const [x0, y0] = feetOf(m), yaw = Math.atan2(y - y0, x - x0);
  trails.push({ round: r, x0: x0 + Math.cos(yaw) * .9, y0: y0 + Math.sin(yaw) * .9, x, y, yaw, inside: !!m.squad.inside, age: 0, long, seed: Math.random() * 99 | 0 });
  betray(m.squad); m.recoil = .25; hear('rocket', m.x, m.y);
}
function stepRockets(dt) {
  for (const t of trails) {
    t.age += dt;
    const o = t.round.struck;
    if (o && t.age < t.long) { t.x = t.round.x = o.x; t.y = t.round.y = o.y; } // the tank rolled on while the rocket flew
  }
  trails = trails.filter(t => t.age < t.long + 1.1 && t.age <= battle.time); // a new battle starts with a clean sky
}
function handOver(s) {
  if (s.type === 'flamer' && s.men.length) s.men[0].look = LOOKS[sideOf(s.team)].torch ?? FLAME_LOOK + flagOf(s.team);
  if (s.type === 'rocket' && s.men.length) s.men[0].look = LOOKS[sideOf(s.team)].launcher ?? ROCKET_LOOK + flagOf(s.team); } // whoever stands first carries the launcher

/* ---------- the picture ---------- */
function drawRockets(left, top) {
  for (const t of trails) {
    const q = Math.min(1, t.age / t.long), n = Math.ceil(Math.hypot(t.x - t.x0, t.y - t.y0) * 7), at = k => project(lerp(t.x0, t.x, k), lerp(t.y0, t.y, k), lerp(1.75, 1.2, k));
    for (let k = 0; k < n * q; k++) { // the smoke thins out from the launcher's end
      const age = t.age - k / n * t.long, x = lerp(t.x0, t.x, k / n), y = lerp(t.y0, t.y, k / n);
      if (age < 0 || hash(k, t.seed) < age * 1.1 - .12 || !shownAt(x, y)) continue;
      const p = at(k / n), wide = 1.5 + age * 9, dx = (hash(k, t.seed + 1) - .5) * wide, dy = (hash(k, t.seed + 2) - .5) * wide - age * 5, c = SMOKE[clamp(Math.floor(hash(k, t.seed + 3) * 2 + age), 0, 2)];
      for (let j = 0; j < (k % 2 ? 2 : 3); j++) for (let i = 0; i < (k % 2 ? 2 : 3); i++) dot(p.sx - left + dx + i, p.sy - top + dy + j, p.d + .5, c);
    }
    if (t.age < .3 && shownAt(t.x0, t.y0)) for (let k = 0; k < (t.inside ? 14 : 46); k++) { // the blast out of the back of the tube
      const r = hash(k, t.seed + 4) * (1 + t.age * 7), a = t.yaw + Math.PI + (hash(k, t.seed + 5) - .5) * .9, from = t.inside ? .2 : 1.7;
      const p = project(t.x0 - Math.cos(t.yaw) * from + Math.cos(a) * r, t.y0 - Math.sin(t.yaw) * from + Math.sin(a) * r, 1.6 - r * .2);
      const c = t.age < .09 ? FLASH[k % 3] : SMOKE[k % 3];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dot(p.sx - left + i, p.sy - top + j, p.d + .6, c);
    }
    if (q < 1 && shownAt(lerp(t.x0, t.x, q), lerp(t.y0, t.y, q))) { // the rocket itself, with its flame
      const p = at(q), b = at(Math.max(0, q - .5 / Math.max(1, n / 7)));
      for (let k = 0; k < 10; k++) for (let j = 0; j < 2; j++) dot(lerp(p.sx, b.sx, k / 6) - left, lerp(p.sy, b.sy, k / 6) - top + j, p.d + 1.5, k < 5 ? INK : FLASH[(k - 5) >> 1]);
    }
  }
}

/* ---------- the computer ---------- */
const killers = own => own.filter(s => s.type === 'at').length + own.filter(s => s.type === 'rocket').length * .8 + own.filter(s => isTank(s) && !lobs(s)).length * .5;
function robotKiller(own, foes, want) { // enough to stop the tanks in sight, and one team kept ready once tanks have shown up or are due
  const t = own.length ? own[0].team : 0, n = type => own.filter(s => s.type === type).length, armour = foes.reduce((n, o) => n + (o.type === 'tank' ? 1 : o.type === 'heavy' && !lobs(o) ? 2 : 0), 0), light = lightFoes(foes).length * .5;
  if (armour) (battle.armour = battle.armour || [])[t] = true;
  if (armour + light <= killers(own) && !(own.length > 4 && !n('at') && !n('rocket') && (battle.armour?.[t] || battle.time > 300))) return want;
  // guns and rocket teams in turn; rockets first, for they cost no fuel
  return n('rocket') <= n('at') && n('rocket') < 2 ? 'rocket' : 'at';
}
function ambush(s, tank) { // a house in rocket range of the tank, with a short walk to it
  let best = null, least = 13;
  for (const t of things) {
    if (!(t.hp > t.full * .4) || guestOf(t) || squads.some(o => o !== s && o.team === s.team && o.enter === t)) continue;
    const gap = gapTo(t, tank.x, tank.y), walk = gapTo(t, s.x, s.y);
    if (gap < 2.5 || gap > armsOf(s).range || walk > least || !postsOf(t).some(q => Math.hypot(q.x - tank.x, q.y - tank.y) < armsOf(s).range + 1 && clearShot(q, tank))) continue;
    least = walk; best = t;
  }
  return best;
}
function robotRocket(s, foes) { // true when a rocket team is busy with a tank
  if (s.type !== 'rocket' || s.men.length < 2) return false;
  const near = foes.filter(armored).map(o => [Math.hypot(o.x - s.x, o.y - s.y), o]).filter(a => a[0] < 26).sort((a, b) => a[0] - b[0])[0];
  if (!near) return false;
  const [d, tank] = near;
  if (s.inside) return s.inside.hp > s.inside.full * .3 && d < rangeOf(s) + 6; // let it come
  if (s.enter) return true;
  if (atBase(s) && s.men.length < s.size && d > 16) return false;
  const nest = ambush(s, tank);
  if (nest && orderEnter(s, nest)) { s.plan = null; return true; }
  if (d < rangeOf(s) && s.state === 'hold' && s.men[0].target) return true;
  if (d > 20 || s.target) return !!s.target;
  if (tank.ghost) return false;
  s.plan = null;
  return orderAttack(s, tank);
}
function robotArmour(s, foes) { // a tank stops short of a rocket team it knows of and shells it from out of reach, for a while
  if (!isTank(s)) return false;
  const threat = foes.find(o => { const d = Math.hypot(o.x - s.x, o.y - s.y); return o.type === 'rocket' && d < armsOf(s).range + 1.5 && d > rangeOf(o) + .2; });
  if (!threat) return false;
  if (!s.waryFrom || battle.time - s.waryFrom > 45) s.waryFrom = battle.time;
  if (battle.time - s.waryFrom > 20) return false; // nothing came of it: go on
  s.siege = null; s.target = null;
  if (s.state === 'move' || Math.abs(turnBy(s.face, angleTo(s, threat))) > .5) sendTo(s, s.x, s.y, angleTo(s, threat));
  return true;
}
const rocketPrey = (o, own) => o.type === 'rocket' && own.some(t => isTank(t) && Math.hypot(t.x - o.x, t.y - o.y) < 24); // riflemen clear the way for their tank
