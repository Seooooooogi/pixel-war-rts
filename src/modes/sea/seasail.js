// The sea battle: how a ship sails, and the sea itself once a step.
'use strict';
/* ---------- a ship: sailing ---------- */
function stepShip(m, dt) {
  const s = m.squad, h = hullOf(s.type, m.team), q = m.sea, grid = seaGrid(s.type), wet = waterIn(m), care = careOf(m.team);
  // damage control, fire and water
  q.engine -= dt; q.rudder -= dt;
  const home = atBase(s) && s.state === 'hold';
  for (let k = 0; k < 4; k++) { q.water[k] = clamp(q.water[k] + (q.leak[k] * .034 - NAVY.pump * care.pump * (home ? 8 : 1)) * dt, 0, 1); q.leak[k] = Math.max(0, q.leak[k] - NAVY.patch * (home ? 8 : 1) * dt); }
  if (q.fire > 0) { q.fire -= dt * (home ? .3 : .035 * care.quench); wound(m, (5 + m.max * .0035) * Math.min(1, q.fire + .3) * dt, null); s.hitAgo = Math.min(s.hitAgo, 1); }
  if (home) { m.hp = Math.min(m.max, m.hp + m.max * NAVY.mend * dt); q.engine -= dt * 4; q.rudder -= dt * 4; for (const g of q.guns) g.out -= dt * 4; if (s.hitAgo > 2 && (q.heal = (q.heal || 0) - dt) < 0 && q.holes.length) { q.heal = 2; q.holes = q.holes.slice(1); } }
  if (m.hp <= 0 || wet > NAVY.drown || Math.abs(listOf(m)) > NAVY.roll) { q.last ??= 'under'; m.hp = 0; kill(m); return; }

  let want = m.yaw, pace = 0;
  const top = h.speed * (1 - wet * .9) * (q.engine > 0 ? .38 : 1) * (q.rudder > 0 ? .8 : 1) * (1 - Math.max(0, .35 - m.hp / m.max)) * throughIce(m) * paceRules(m, Math.cos(m.yaw), Math.sin(m.yaw)); // terrain-story.js: a current
  if (q.evade && battle.time < q.evade.until) { want = q.evade.yaw; pace = 1; }
  else if (m.moving) {
    const gx = m.goal[0] - m.x, gy = m.goal[1] - m.y, gd = Math.hypot(gx, gy);
    if (gd < .9 + h.long * .1 || (gd < 4 && m.stuck > 2) || m.stuck > 9) { m.moving = false; m.field = null; m.stuck = 0; }
    else {
      let tx = gx / gd, ty = gy / gd;
      if (gd > 6 || !straight(m, m.goal, grid)) {
        if (!m.field || m.field[cellAt(m.x, m.y)] === 65535) m.field = distanceField(m.goal[0], m.goal[1], cellAt(...freeNear(m.x, m.y, grid)), 1e9, grid);
        const [a, b] = downhill(m.field, m.x, m.y, grid);
        if (a || b) { tx = a; ty = b; } else if (grid[cellAt(m.x, m.y)]) { const [a, b] = freeNear(m.x, m.y, grid), d = Math.hypot(a - m.x, b - m.y) || 1; tx = (a - m.x) / d; ty = (b - m.y) / d; }
      }
      want = Math.atan2(ty, tx); pace = clamp(gd / (h.long * .8), .25, 1);
      const off = Math.abs(turnBy(m.yaw, want));
      if (off > 2.1 && gd < h.long * 1.3) { want += Math.PI; pace = -.4; } // a short way back: astern
      else pace *= off > 1.2 ? .4 : off > .6 ? .7 : 1;
    }
  } else if (s.target && s.target.men.length || s.siege) [want, pace] = fightingCourse(m, s.siege || s.target.men[0], dt);
  else if (Math.abs(turnBy(m.yaw, s.face)) > .12) { want = s.face; pace = .12; }

  if (q.rudder > 0 && pace) want = m.yaw + q.jam * 1.2;             // a jammed rudder: she goes round in circles
  const reach = h.long * .5 + 1.1, dir = pace < 0 ? -1 : 1, bx = m.x + Math.cos(m.yaw) * reach * dir, by = m.y + Math.sin(m.yaw) * reach * dir;
  if (solid(bx, by)) pace *= .3;                                   // rocks ahead
  const goal = top * pace; q.v += clamp(goal - q.v, -h.gain * 1.3 * dt, h.gain * dt);
  const way = Math.min(1, Math.abs(q.v) / (h.speed * .55)), swing = h.turn * (.32 + .68 * way) * (1 - wet * .6);
  m.yaw += clamp(turnBy(m.yaw, want), -swing * dt, swing * dt);
  const nx = m.x + Math.cos(m.yaw) * q.v * dt, ny = m.y + Math.sin(m.yaw) * q.v * dt, ox = m.x, oy = m.y, out = grid[cellAt(m.x, m.y)];
  if (out ? !solid(nx, m.y) && !iceStops(m, nx, m.y) : !grid[cellAt(nx, m.y)]) m.x = nx;
  if (out ? !solid(m.x, ny) && !iceStops(m, m.x, ny) : !grid[cellAt(m.x, ny)]) m.y = ny;
  const moved = Math.hypot(m.x - ox, m.y - oy); m.rolled += moved;
  if (Math.abs(q.v) > .2 && moved < Math.abs(q.v) * dt * .3) { q.v *= 1 - 2.5 * dt; q.side = q.flip <= 0 ? -q.side : q.side; if (q.flip <= 0) q.flip = 3; }
  m.stuck = m.moving && moved < h.speed * .12 * dt ? m.stuck + dt : Math.max(0, m.stuck - dt);
  q.flip -= dt;
  apart(m, dt, grid);
  if (q.v > .5 || q.fire > 0 || s.hitAgo < 3) for (const g of sea().slicks) if (inFlames(m, g)) { wound(m, 13 * dt, null); q.fire = Math.min(1, Math.max(q.fire, .15) + dt * .08); }
  if (m.hp <= 0) { q.last ??= 0; kill(m); return; }
  stepGuns(m, dt); stepTubes(m, dt);
}
function fightingCourse(m, o, dt) { // stay at the right distance and turn the side to it, where most guns bear
  const s = m.squad, h = hullOf(s.type, m.team), q = m.sea, d = Math.hypot(o.x - m.x, o.y - m.y), b = angleTo(m, o), run = h.tubes && q.load <= 0 && o.ship && o.squad.type !== 'boat', grid = seaGrid(s.type);
  const under = o.ship && diving(o), best = under ? 1.5 : s.type === 'flattop' ? WINGS.keep : s.type === 'sub' ? 9 : s.type === 'boat' && run ? 6.5 : s.type === 'destroyer' && run ? 7.5 : armsOf(s).range * h.keep;
  if (d > best * 1.12 || !under && smoked(m, o)) { // close in, round whatever lies between
    if ((s.chase -= dt) < 0 || !m.field) { s.chase = 1.6; m.field = distanceField(...freeNear(o.x, o.y, grid), cellAt(...freeNear(m.x, m.y, grid)), 1e9, grid); }
    const [x, y] = straight(m, [o.x, o.y], grid) ? [0, 0] : downhill(m.field, m.x, m.y, grid);
    return [x || y ? Math.atan2(y, x) : b, x || y || canReach(m, o.x, o.y) ? 1 : 0]; // ice between them: wait
  }
  if (!h.beam && run && d > 2.5 || under) return [b, s.type === 'sub' ? .5 : .9]; // the tubes look ahead
  if (s.type === 'sub') return [b + Math.PI, 1];
  if (!o.ship) return [b + q.side * 1.57, Math.abs(turnBy(m.yaw, b + q.side * 1.57)) > .3 ? .3 : 0]; // it does not run away
  if (q.flip <= 0) { const near = turnBy(m.yaw, b) > 0 ? -1 : 1; if (near !== q.side && Math.abs(turnBy(m.yaw, b)) > .5) { q.side = near; q.flip = 5; } }
  const lean = clamp((best * .92 - d) / best, -.5, .8), want = b + q.side * (1.57 + lean), x = m.x + Math.cos(want) * (h.long * .6 + 2.5), y = m.y + Math.sin(want) * (h.long * .6 + 2.5);
  if (q.flip <= 0 && (grid[cellAt(x, y)] || edgeOf(x, y) > .92)) { q.side *= -1; q.flip = 5; }
  return [want, s.type === 'boat' ? 1 : .62];
}
function apart(m, dt, grid) { // hulls do not go through each other
  const h = SHIPS[m.squad.type];
  if (diving(m)) return;
  for (const o of men) {
    if (o === m || !o.ship || diving(o)) continue;
    const g = SHIPS[o.squad.type];
    if (Math.abs(o.x - m.x) + Math.abs(o.y - m.y) > (h.long + g.long) * .75) continue;
    let px = 0, py = 0;
    for (const a of [-.32, 0, .32]) for (const b of [-.32, 0, .32]) {
      const dx = m.x + Math.cos(m.yaw) * h.long * a - o.x - Math.cos(o.yaw) * g.long * b, dy = m.y + Math.sin(m.yaw) * h.long * a - o.y - Math.sin(o.yaw) * g.long * b, d = Math.hypot(dx, dy) || 1, r = (h.wide + g.wide) * .5 + .5;
      if (d < r) { px += dx / d * (r - d); py += dy / d * (r - d); }
    }
    if (!px && !py) continue;
    const k = Math.min(1, dt * 3) * g.long / (h.long + g.long) * 1.5, x = m.x + px * k, y = m.y + py * k;
    if (!grid[cellAt(x, y)]) { m.x = x; m.y = y; }
    m.sea.v *= 1 - dt * .5;
  }
}
{
  const tank = stepTank, squad = stepSquad, back = orderRetreat, move = orderMove, hit = burst, ground = stepTerrain, base = stepBase, match = stepMatch, plan = think, above = lookFromAbove, drops = stepAirdrops, spread = spreadVeil, size = cloudSize;
  stepTank = (m, dt) => m.ship ? stepShip(m, dt) : tank(m, dt);
  stepSquad = (s, dt) => {
    if (!isShip(s)) return squad(s, dt);
    const m = s.men[0]; s.x = m.x; s.y = m.y; s.hitAgo += dt;
    if (s.state !== 'hold' && !m.moving) s.state = 'hold';
    if (s.siege && s.siege.hp <= 0) s.siege = null;
    if (s.target && (!s.target.men.length || battle.time - (s.target.seenAt ?? -99) > 5)) { s.target = null; m.field = null; }
    if ((s.target || s.siege) && s.state === 'hold' && !m.moving) s.face = m.yaw;
  };
  orderMove = (s, ...a) => { s.home = false; return move(s, ...a); };
  const send = sendTo;
  sendTo = (s, x, y, ...a) => { if (isShip(s) && s.men.length) [x, y] = upToIce(s, x, y); return send(s, x, y, ...a); };
  orderRetreat = s => { // a ship goes home under her own steam and can be called back at any time
    if (!isShip(s)) return back(s);
    const [x, y] = BASES[s.team], k = s.id % 5 - 2;
    s.target = s.siege = null; s.plan = null;
    sendTo(s, x + k * 1.9, y + k * 1.9, chart.front[s.team], false); s.home = true; return true;
  };
  burst = b => { // bombs from the air
    if (!atSea() && !chart.beach) return hit(b);
    if (chart.beach && (b.struck || !chart.wet(b.x, b.y))) { hit(b); for (const o of sea().forts) if (o.hp > 0 && POINTS[o.point].owner !== b.team && Math.hypot(o.x - b.x, o.y - b.y) < 2.4) hurtPost(o, (b.w.wreck || 0) * 1.4, b.team); return; }
    if (!b.w.pierce) return hit(b);
    splash(b.x, b.y, 2); blasts.push({ x: b.x, y: b.y, age: 0, seed: Math.random() * 99 | 0, size: b.w.size * .8, high: .5 }); hear('blast', b.x, b.y);
    for (const m of ships()) { const d = gapToHull(m, b.x, b.y); if (m.team !== b.team && m.hp > 0 && d < 1.3) rip(m, b.x, b.y, b.w.pierce * (1 - d * .5), d > .2 ? .15 : 0, b.by || null); }
    for (const o of [...sea().rigs, ...sea().forts]) if (o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < 3) hurtPost(o, b.w.pierce, b.team);
  };
  stepTerrain = dt => { ground(dt); if (chart.naval) stepSea(dt); };
  stepAirdrops = dt => { if (!atSea()) drops(dt); };
  stepBase = (p, dt) => { if (!atSea()) base(p, dt); }; // a harbour cannot be taken: shallow water and booms
  think = (t, dt) => atSea() ? thinkSea(t, dt) : plan(t, dt);
  stepMatch = dt => {
    match(dt);
    if (!atSea() || battle.over) return;
    for (const t of [0, 1]) { const more = NAVY.tanker * battle.pay[t]; stock[t].fuel += more * dt; stock[t].gain[1] += more; } // tankers reach the harbour in any case
    for (const r of sea().rigs) { const p = POINTS[r.point]; if (r.hp > 0 || p.owner === NONE || !p.supplied) continue; const less = MATCH.fuel * (chart.fuel || 1) * battle.pay[p.owner]; stock[p.owner].fuel = Math.max(0, stock[p.owner].fuel - less * dt); stock[p.owner].gain[1] -= less; } // a burnt-out rig pumps nothing
  };
  lookFromAbove = (t, grid) => {
    above(t, grid);
    if (atSea()) for (const p of chart.lamps) if (POINTS[p.point].owner === t) lookFrom(grid, POINTS[p.point].x, POINTS[p.point].y, NAVY.lamp);
  };
  cloudSize = c => c.sea ? c.r : size(c); // banks of fog are clouds of smoke that never thin out, see keepCloud() in support.js
}
const diveHides = (s, team) => { // read by lookAround(): a submarine under water is found only from close by, or when it has just fired
  const m = s.men[0];
  return !!m && !!m.ship && diving(m) && battle.time - (s.loud ?? -99) > 2.5 && !men.some(o => o.ship && o.team === team && Math.hypot(o.x - m.x, o.y - m.y) < NAVY.sonar[o.squad.type] * (o.squad.type === 'destroyer' ? careOf(team).ears : 1) * careOf(m.team).noise * (iceAt(m.x, m.y) ? ICE.hush : 1));
};
function whyNoShip(t, type) { // from whyNot() in match.js
  if (type !== 'battleship' && type !== 'flattop') return '';
  const wait = bigLate(type)[t] - battle.time, name = nameOf(t, type);
  return squads.some(s => s.team === t && s.type === type && s.men.length) || queues[t].some(q => q.type === type) ? `${josa(name, '은', '는')} 한 척만 둘 수 있습니다` : wait > 0 ? `${josa(name, '은', '는')} ${Math.ceil(wait)}초 뒤에 부를 수 있습니다` : '';
}
const bigLate = type => type === 'battleship' ? sea().late : sea().decks ||= [NAVY.decks, NAVY.decks]; // when each side may have its next one

/* ---------- the sea itself, once a step ---------- */
function stepSea(dt) {
  const w = sea();
  for (const b of w.shells) if ((b.age += dt) >= b.flight) shellFalls(b);
  w.shells = w.shells.filter(b => b.age < b.flight);
  stepTorpedoes(dt); stepSeaMines(dt); stepForts2(dt);
  for (const p of w.splashes) p.age += dt;
  w.splashes = w.splashes.filter(p => p.age < 1.5);
  for (const k of w.sinking) { const q = (battle.time - k.at) / k.long; k.v *= 1 - .7 * dt; const x = k.x + Math.cos(k.yaw) * k.v * dt, y = k.y + Math.sin(k.yaw) * k.v * dt; if (!solid(x, y)) { k.x = x; k.y = y; } if (q > .2 + k.puffs * .19 && k.puffs < 4) { k.puffs++; hear('hull', k.x, k.y, { loud: .5 }); if (k.how !== 'roll' && Math.random() < .5) blasts.push({ x: k.x + (Math.random() - .5) * 2, y: k.y + (Math.random() - .5) * 2, age: 0, seed: k.puffs * 9, size: .8, high: .4 }); } }
  w.sinking = w.sinking.filter(k => battle.time - k.at < k.long + (wreckStays(k) ? 60 : 3));
  w.slicks = w.slicks.filter(g => battle.time - g.at < g.lasts);
  for (const g of w.slicks) if (!g.rig) { g.x += .05 * dt; g.y -= .03 * dt; if (!g.fire && w.slicks.some(o => o.fire && o !== g && Math.hypot(o.x - g.x, o.y - g.y) < (o.r + g.r) * .7)) g.fire = true; } // fire runs from one to the next
  for (const r of w.rigs) if (r.hp <= 0 && POINTS[r.point].owner !== NONE && (r.back -= dt) <= 0) { r.hp = NAVY.rig.hp; const t = rigThing(r); if (t) setStage(t, 0); tell(`${POINTS[r.point].name} 복구`); }
  for (const b of w.boats) {
    if (battle.time < b.at) continue;
    const m = men.find(m => m.ship && m.hp > 0 && !diving(m) && gapToHull(m, b.x, b.y) < NAVY.boats.reach - 1);
    if (!m) continue;
    const pay = NAVY.boats[m.team === b.team ? 'own' : 'foe']; stock[m.team].manpower += pay; b.gone = true;
    if (m.team === me) { hear('ready'); tell(`${m.squad.name}: ${b.team === me ? '생존자를 구했습니다' : '적 생존자를 붙잡았습니다'}. 인력 +${pay}`); }
  }
  w.boats = w.boats.filter(b => !b.gone && battle.time - b.at < NAVY.boats.lasts);
  for (const b of w.banks) { b.x += b.way * NAVY.fogbank.pace * .8 * dt; b.y += b.way * NAVY.fogbank.pace * .55 * dt; if (Math.abs(b.x) > 25) b.way = -Math.sign(b.x); }
  for (const c of support().clouds) if (c.sea) { const b = w.banks[c.bank], a = c.k * 2.1 + battle.time * .015; c.x = b.x + (c.k ? Math.cos(a) * 4.6 : 0); c.y = b.y + (c.k ? Math.sin(a) * 4.6 : 0); }
}
const wreckStays = k => chart.shoal(k.x, k.y) && k.how !== 'roll' && k.type !== 'sub'; // on a shoal the mast keeps looking out
function stepForts2(dt) { // the guns on the shore fire for whoever holds the point
  for (const f of sea().forts) {
    const t = POINTS[f.point].owner, gun = DECK_GUNS.shore;
    f.kick -= dt;
    if (f.hp <= 0) { if ((f.down -= dt) <= 0) f.hp = NAVY.fort.hp; continue; }
    if (battle.time - (f.struck ?? -99) > 12) f.hp = Math.min(NAVY.fort.hp, f.hp + 6 * dt);
    if (t === NONE) { f.target = null; continue; }
    if ((f.scan = (f.scan || 0) - dt) < 0) { f.scan = .5; f.target = ships().filter(o => o.team !== t && o.hp > 0 && !diving(o) && spotted(o.squad, t) && Math.hypot(o.x - f.x, o.y - f.y) < gun.range && !smoked(f, o)).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0] || null; }
    const o = f.target; f.shot -= dt;
    if (!o || o.hp <= 0) continue;
    const off = turnBy(f.yaw, angleTo(f, o)); f.yaw += clamp(off, -gun.turn * dt, gun.turn * dt);
    if (f.shot > 0 || Math.abs(off) > .1) continue;
    f.shot = gun.every[0] + Math.random() * (gun.every[1] - gun.every[0]); f.kick = .16;
    salvo({ x: f.x + Math.cos(f.yaw) * 1.8, y: f.y + Math.sin(f.yaw) * 1.8 }, gun, o, 1.2, battle.aim[t], null, t, .4); hear('cannon', f.x, f.y);
  }
}
