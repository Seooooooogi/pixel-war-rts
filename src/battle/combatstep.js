// One step of the battle for every squad and man, tanks, and setting up. The tables are in combat.js.
'use strict';
/* ---------- one step ---------- */
function step(dt) {
  battle.time += dt; stepFog(dt); stepWreck(dt); stepRockets(dt); stepStrikes(dt); stepSupport(dt); stepAirdrops(dt); stepTerrain(dt);
  while (wrecks.length && !wrecks[0].taken && battle.time - wrecks[0].at > wreckStay()) wrecks.shift();
  while (fallen.length && battle.time - fallen[0].at > 25) fallen.shift();
  for (const s of squads) if (s.men.length) stepSquad(s, dt);
  for (const m of men.slice()) if (m.hp > 0) m.vehicle ? stepTank(m, dt) : stepMan(m, dt);
  stepFrags(); stepFlames(dt); stepMedics(dt);
  stepForts(dt);
  if (!battle.over) stepMatch(dt);
  for (const b of shells) if ((b.age += dt) > b.w.flight) burst(b);
  shells = shells.filter(b => b.age <= b.w.flight);
  for (const b of rounds.slice()) if ((b.left -= dt) <= 0) burst(b);
  rounds = rounds.filter(b => b.left > 0);
  for (const b of blasts) b.age += dt;
  blasts = blasts.filter(b => b.age < 1.4);
  squads = squads.filter(s => s.men.length);
  for (const s of shots) s.age += dt;
  for (const p of puffs) p.age += dt;
  shots = shots.filter(s => s.age < .4); puffs = puffs.filter(p => p.age < .6);
}
function stepSquad(s, dt) {
  if (stepRiding(s, dt)) return;
  s.x = s.men.reduce((a, m) => a + m.x, 0) / s.men.length; s.y = s.men.reduce((a, m) => a + m.y, 0) / s.men.length;
  s.hitAgo += dt;
  s.fear = Math.max(0, s.fear - dt * (s.hitAgo > RULES.rest ? RULES.calmRested : RULES.calm));
  if (s.state !== 'hold' && s.men.every(m => !m.moving)) s.state = 'hold';
  stepGarrison(s, dt); handOver(s); stepGear(s, dt);
  if (s.state === 'hold' && s.setup > 0) s.setup -= dt * (mood(s) === 2 ? .3 : 1);
  if (s.target) {
    if (!s.target.men.length || s.target.state === 'retreat' || battle.time - (s.target.seenAt ?? -99) > 4) s.target = null; // gone, or lost in the fog
    else if (!s.inside && (s.chase -= dt) < 0) { // close in until most of the squad can see the target
      s.chase = 1;
      const w = armsOf(s), reach = (isTank(s.target) || s.target.inside) && throws(s.type) && !armored(s) ? (s.target.inside ? WEAPONS.grenade.reach : tankReach(s)) : s.type === 'scout' && s.target.type === 'mortar' ? CAR_RULES.under : w.range; // riflemen must close in on a tank
      const den = reach < w.range && bunkerDen(s.target); // bunker.js: close in on the door, and grenades do the rest
      const sees = s.men.filter(m => den ? gapTo(s.target.inside, m.x, m.y) < reach * .85 : s.target.men.some(o => Math.hypot(o.x - m.x, o.y - m.y) < reach * .85 && (lobs(s) || clearShot(m, o)))).length * (s.type !== 'flamer' ? 1 : torchSees(s, reach) ? 9 : 0); // the man with the flame has to get there, not the others
      const face = angleTo(s, s.target), d = Math.hypot(s.target.x - s.x, s.target.y - s.y);
      if (storms(s)) ; // melee.js
      else if (backOff(s, s.target)) ; // heavy.js
      else if (sees * 2 >= s.men.length) { if (s.state === 'move') sendTo(s, s.x, s.y, face); else if (w.arc && Math.abs(turnBy(s.face, face)) > w.arc * .8) sendTo(s, s.x, s.y, face); }
      else if (s.state === 'hold' || Math.hypot(s.dest[0] - (den || s.target).x, s.dest[1] - (den || s.target).y) > reach) sendTo(s, ...towards(s, den || s.target, den ? .8 : reach > WEAPONS.grenade.reach && reach < w.range ? reach * .65 : reach < w.range ? 2.6 : Math.max(4, Math.min(d - 3, w.range * (s.type === 'flamer' ? .5 : chart.sight > 1 ? .85 : .7)))), face);
    }
  }
  if (s.siege) {
    if (wasted(s.siege)) s.siege = null;
    else if ((s.chase -= dt) < 0) {
      s.chase = 1;
      const w = armsOf(s), at = middle(s.siege), d = Math.hypot(at.x - s.x, at.y - s.y), face = angleTo(s, at);
      if (backOff(s, at)) ; // heavy.js: too close for a howitzer
      else if (d > w.range * .85) { if (s.state === 'hold') sendTo(s, ...towards(s, at, w.range * .7), face); }
      else if (s.state === 'move') sendTo(s, s.x, s.y, face);
      else if (s.type === 'at' && Math.abs(turnBy(s.face, face)) > w.arc * .8) sendTo(s, s.x, s.y, face);
    }
  }
  // riflemen and assault troops throw anti-tank grenades on their own when a tank comes close
  if (throws(s.type) && !armored(s) && s.state !== 'retreat' && mood(s) < 2 && (s.toss = (s.toss || 0) - dt) < 0) {
    s.toss = .4;
    for (const o of men) if (o.vehicle && o.team !== s.team && spotted(o.squad, s.team)) {
      const m = s.men.find(f => Math.hypot(o.x - f.x, o.y - f.y) < WEAPONS.grenade.reach && clearShot(f, o));
      if (!m) continue;
      shells.push({ x0: m.x, y0: m.y, x: o.x + Math.random() - .5, y: o.y + Math.random() - .5, from: [m.x, m.y], age: 0, team: s.team, by: s, w: WEAPONS.grenade }); hear('toss', m.x, m.y);
      s.toss = WEAPONS.grenade.wait; break;
    }
  }
  if (atBase(s) && s.state === 'hold' && !s.inside && !invaded(s.team) && !pressed(s)) {
    for (const m of s.men) m.hp = Math.min(m.max, m.hp + m.max * (m.vehicle ? .06 : .14) * dt);
    const price = termsOf(s.team, s.type).refill;
    if (s.men.length < s.size && stock[s.team].manpower >= price && (s.refill += dt) > RULES.reinforceEvery) {
      s.refill = 0; stock[s.team].manpower -= price;
      const [bx, by] = restOf(s), m = addMan(s, ...freeNear(bx + (s.team ? 1.5 : -1.5), by));
      const p = chooseSlots(s, s.x, s.y, s.face, s.size).find(q => s.men.every(o => o === m || Math.hypot(o.x - q[0], o.y - q[1]) > .8)) || [s.x, s.y];
      m.goal = [p[0], p[1]]; m.field = distanceField(p[0], p[1], cellAt(m.x, m.y)); m.moving = true;
    }
  } else s.refill = 0;
}
function towards(s, t, stop) { // a point on the walking route to the target, `stop` short of it
  const grid = gridOf(s.type);
  let [x, y] = freeNear(s.x, s.y, grid);
  shortcut = true; // the length of the way counts here
  const f = distanceField(...freeNear(t.x, t.y, grid), cellAt(x, y), 1e9, grid);
  shortcut = false;
  for (let k = 0; k < 200 && f[cellAt(x, y)] > stop * 10; k++) { const [dx, dy] = downhill(f, x, y, grid); if (!dx && !dy) break; x += dx * .4; y += dy * .4; }
  return [x, y];
}
function stepMan(m, dt) {
  if (grapple(m, dt)) return; // melee.js
  const s = m.squad, scared = mood(s);
  if (m.moving) {
    const goal = m.goal, gx = goal[0] - m.x, gy = goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .18 || (gd < 1.5 && m.stuck > 1.2) || m.stuck > 6) { m.moving = false; m.field = null; m.stuck = 0; m.scan = Math.random() * .3; }
    else {
      let tx, ty;
      if (gd < 3 && straight(m, goal)) { tx = gx / gd; ty = gy / gd; }
      else {
        if (m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(goal[0], goal[1], cellAt(m.x, m.y));
        [tx, ty] = downhill(m.field, m.x, m.y);
        if (!tx && !ty) { tx = gx / gd; ty = gy / gd; }
      }
      let px = 0, py = 0;
      for (const o of men) {
        const dx = m.x - o.x, dy = m.y - o.y, dd = dx * dx + dy * dy;
        if (o.vehicle && dd < 6 && dd > 1e-6) { if (s.wave && o.squad.wave && o.squad.state === 'hold') continue; /* survival.js: past a tank of their own that stands on a bridge */ const d = Math.sqrt(dd), f = (2.45 - d) / d * 1.6; px += dx * f; py += dy * f; continue; }
        if (o === m || dd > 1.2 || dd < 1e-6) continue;
        const d = Math.sqrt(dd), f = (1.1 - d) / d * (o.moving ? 1.2 : .45); px += dx * f; py += dy * f;
      }
      let vx = tx + px, vy = ty + py; const v = Math.hypot(vx, vy) || 1;
      if (v > 1) { vx /= v; vy /= v; }
      const speed = RULES.speed * m.pace * (s.state === 'retreat' ? RULES.retreatSpeed : scared === 2 ? RULES.slowPinned : scared ? RULES.slow : crewed(s.type) ? .85 : s.type === 'assault' ? 1.12 : UNITS[s.type].pace || 1) * snagged(m) * orderPace(s) * skyFoot * [1, 1, TRENCH.mud, chart.wade || TERRAIN.wade][dug[cellAt(m.x, m.y)]] * slopePace(m, vx, vy), ox = m.x, oy = m.y;
      const nx = m.x + vx * speed * dt, ny = m.y + vy * speed * dt;
      if (!navAt(nx, m.y)) m.x = nx;
      if (!navAt(m.x, ny)) m.y = ny;
      const moved = Math.hypot(m.x - ox, m.y - oy);
      m.stuck = moved < speed * dt * .35 ? m.stuck + dt : Math.max(0, m.stuck - dt);
      m.gait = (m.gait + moved / (scared ? 1.1 : 2.2)) % 1;
      m.pose = scared ? (m.gait < .5 ? POSE_CRAWL : POSE_CRAWL2) : Math.floor(m.gait * WALK) % WALK;
      turn(m, Math.atan2(ty, tx), dt * 9);
      return;
    }
  }
  const gunner = crewed(s.type) && s.men[0] === m;
  const was = m.target;
  if ((m.scan -= dt) < 0) { m.scan = .35 + Math.random() * .3; m.target = s.type === 'sniper' && !marksman(m) ? s.men[0].target : s.siege && gunner ? middle(s.siege) : s.inside ? windowTarget(m, pickTarget) : pickTarget(m); if (m.target && m.target !== was && (marksman(m) || launcher(m) || torch(m))) m.shot = Math.max(m.shot, armsOf(s).aim); else if (s.gear && m.target && m.target !== was) m.shot = Math.max(m.shot, gearAim(m, m.target)); }
  if (m.target && m.target.hp <= 0) m.target = null;
  m.recoil -= dt;
  const o = m.target, ready = (!crewed(s.type) || (gunner && s.setup <= 0)) && !working(s);
  turn(m, o && ready ? angleTo(m, o) : s.face, dt * 7);
  const low = !inTrench(m.x, m.y) && coverFacing(m.x, m.y, o ? angleTo(m, o) : s.face) >= 2;
  m.pose = s.inside ? POSE_AIM : scared ? POSE_PRONE : gunner && s.type === 'mortar' && s.setup <= 0 ? POSE_MORTAR : gunner && s.type === 'at' && s.setup <= 0 ? POSE_AT : gunner && s.setup <= 0 ? (m.recoil > 0 ? POSE_MG_FIRE : POSE_MG) : !o && s.hitAgo > 6 && !low && !crewed(s.type) ? POSE_IDLE : s.type === 'sniper' && !low ? POSE_PRONE : m.recoil > 0 ? POSE_KNEEL_FIRE : POSE_KNEEL;
  if (!ready || !o || (s.type === 'sniper' && !marksman(m))) { m.burst = 0; return; }
  if ((m.shot -= dt * paceOf(s)) > 0 || Math.abs(turnBy(m.yaw, angleTo(m, o))) > .35) return;
  const w = armsOf(s);
  if (s.type === 'at') { if (!scared) shoot(m, o, muzzles[frameOf(m.look, dirOf(m), POSE_AT)]); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); return; }
  if (s.type === 'mortar') { if (!scared) lob(m, o); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); return; }
  if (s.type === 'rocket') { rocketShot(m, o, scared); return; }
  if (s.type === 'flamer') { flameShot(m, o, scared); return; }
  if (s.gear && gearShot(m, o, scared)) return;
  if (!m.burst) m.burst = w.burst;
  fire(m, o); m.burst--;
  m.shot = m.burst ? w.gap : (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (scared === 2 ? 2 : scared ? 1.4 : 1);
}

/* ---------- tanks ---------- */
function stepTank(m, dt) {
  const s = m.squad, w = armsOf(s), hull = hullOf(s.type, s.team), grid = gridOf(s.type); // also the light vehicles in cars.js
  m.recoil -= dt;
  if (m.moving) {
    const goal = m.goal, gx = goal[0] - m.x, gy = goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .5 || (gd < 3 && m.stuck > 1.5) || m.stuck > 7) { m.moving = false; m.field = null; m.stuck = 0; }
    else {
      let tx, ty;
      if (gd < 5 && straight(m, goal, grid)) { tx = gx / gd; ty = gy / gd; }
      else {
        if (m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(goal[0], goal[1], cellAt(m.x, m.y), 1e9, grid);
        [tx, ty] = downhill(m.field, m.x, m.y, grid);
        if (!tx && !ty) { tx = gx / gd; ty = gy / gd; }
      }
      const want = Math.atan2(ty, tx), off = turnBy(m.yaw, want);
      m.yaw += clamp(off, -hull.turn * dt, hull.turn * dt);
      const ahead = Math.max(0, Math.cos(off)), v = hull.speed * skyWheels * orderPace(s) * ahead * ahead * ahead * (s.state === 'retreat' ? 1.15 : 1) * slopePace(m, Math.cos(m.yaw), Math.sin(m.yaw)) * dt, ox = m.x, oy = m.y;
      const nx = m.x + Math.cos(m.yaw) * v, ny = m.y + Math.sin(m.yaw) * v, out = grid[cellAt(m.x, m.y)];
      if (out || !grid[cellAt(nx, m.y)]) m.x = nx;
      if (out || !grid[cellAt(m.x, ny)]) m.y = ny;
      const moved = Math.hypot(m.x - ox, m.y - oy);
      m.stuck = Math.abs(off) < .5 && moved < v * .4 ? m.stuck + dt : Math.max(0, m.stuck - dt); m.rolled += moved;
      flatten(m);
    }
  } else if (Math.abs(turnBy(m.yaw, s.face)) > .1) m.yaw += clamp(turnBy(m.yaw, s.face), -hull.turn * dt, hull.turn * dt);
  for (const o of men) { // men step aside, tanks keep their distance
    const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy) || 1, room = o.vehicle ? Math.min(hull.wide || 3.5, hullOf(o.squad.type, o.team).wide || 3.5) : 1.9;
    if (o === m || d >= room || o.squad.inside) continue;
    if (o.moving && !o.vehicle && o.squad.wave && s.wave && s.state === 'hold') continue; // survival.js: nor does one that stands push its own men back
    const k = Math.min(room - d, (o.vehicle ? 1.2 : 3.4) * dt), who = o.vehicle ? m : o, sign = o.vehicle ? -1 : 1, x = who.x + dx / d * k * sign, y = who.y + dy / d * k * sign, free = o.vehicle ? grid : nav;
    if (!free[cellAt(x, y)]) { who.x = x; who.y = y; }
  }
  if (s.type in CARS) return stepCarGun(m, dt);
  if (lobs(s)) return stepHowitzer(m, dt); // heavy.js
  if ((m.scan -= dt) < 0) { m.scan = .4; m.target = s.siege ? middle(s.siege) : heavyTarget(m); }
  const o = m.target && !(m.target.hp <= 0) ? m.target : null;
  m.turret += clamp(turnBy(m.turret, o ? angleTo(m, o) : m.yaw), -hull.turret * dt, hull.turret * dt);
  const mz = tracked(s.type)[2][(flagOf(m.team) * TANK_DIRS) + tankDir(m.turret)];
  if ((m.shot -= dt * paceOf(s)) < 0 && o && Math.abs(turnBy(m.turret, angleTo(m, o))) < .09 && Math.hypot(o.x - m.x, o.y - m.y) < w.range * highReach(m)) { shoot(m, o, mz); m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]); }
  if ((m.coax -= dt) < 0) { // the machine gun beside the main gun takes riflemen in front of it
    const g = WEAPONS.coax;
    if (!m.burst) { m.prey = men.find(q => q.team !== m.team && !isTank(q.squad) && !tangled(q) && spotted(q.squad, m.team) && Math.hypot(q.x - m.x, q.y - m.y) < g.range * highReach(m) && Math.abs(turnBy(m.turret, angleTo(m, q))) < .4 && clearShot(m, q)); m.burst = m.prey ? g.burst : 0; }
    if (m.burst && m.prey.hp > 0) { fire(m, m.prey, g, mz); m.burst--; m.coax = m.burst ? g.gap : g.every[0] + Math.random() * (g.every[1] - g.every[0]); } else { m.burst = 0; m.coax = .3; }
  }
}
function flatten(m) { // run over trees, hedges, fences, crates, hay, and walls or sandbags already broken
  for (const t of things) {
    if (!coverRolls(t)) continue;
    const [x0, y0, x1, y1] = t.rect, pad = t.tree ? 3.1 : 1;
    if (m.x > x0 + pad - 1.3 && m.x < x1 - pad + 1.3 && m.y > y0 + pad - 1.3 && m.y < y1 - pad + 1.3) { coverRoll(t, m); return; }
  }
}

/* ---------- setting up ---------- */
function prepareNav() {
  for (let j = 0; j < NAV; j++) for (const e of [0, NAV - 1]) { nav[j * NAV + e] = 1; nav[e * NAV + j] = 1; }
  nearWall.fill(0);
  for (let c = NAV + 1; c < NAV * NAV - NAV - 1; c++) if (nav[c - 1] || nav[c + 1] || nav[c - NAV] || nav[c + NAV]) nearWall[c] = 1;
  tankNav.fill(0);
  for (let j = 0; j < NAV; j++) for (let i = 0; i < NAV; i++) {
    if (!hard[j * NAV + i]) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5 && j + y >= 0 && j + y < NAV && i + x >= 0 && i + x < NAV) tankNav[(j + y) * NAV + i + x] = 1;
  }
  roughen();
  prepareWheels();
}
