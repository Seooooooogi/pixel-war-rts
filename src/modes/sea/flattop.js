// The aircraft carrier, 'flattop' in the code because 'carrier' is the half-track. She fights with her planes and keeps out of gun range herself.
//   her planes     four of them. Whatever the side can see within reach is attacked by itself; an order to attack, or the call 'wing' with a spot on the map, says where to go instead
//   the attack     two carry a torpedo, let go low over the water, which can be dodged like any other; two dive with a bomb, also at small boats, rigs, guns and men ashore
//   flak           the light guns of every ship fire at planes that come close, and so do machine guns and tanks ashore. A lost plane is replaced on board, which takes a while
//   the deck       a ship that lists, burns or lies in her harbour under repair cannot launch
// Ships are in sea.js, the pictures in flattoplook.js. Planes are kept in battle.sea.planes, the hangar in men[0].sea.wing: both are saved by themselves.
'use strict';
const WINGS = {
  most: 4, reach: 30, least: 2,    // planes on board, how far they fly, and how many of them it takes to go out by itself
  speed: 7.6, turn: 1.9, hp: 40, high: 4.4,
  gap: .8, rearm: 13, build: 24,   // seconds: between two take-offs, until a plane that has landed is ready again, until a lost one is replaced
  stay: 34, look: 9,               // seconds in the air before they turn back; how far round the spot they look for something to attack
  sight: 8, drop: 6.2, tilt: .2,   // drop: how far from the ship a torpedo is let go. tilt: the list from which nothing can take off
  torpedo: .6, run: 11,            // damage as a share of a ship's torpedo, and how far it runs
  keep: 21,                        // how close she goes to what she attacks
};
const FLAK = { boat: 5, sub: 0, destroyer: 15, cruiser: 17, battleship: 20, flattop: 13, lander: 3, mg: 11, tank: 5, heavy: 5, scout: 7, carrier: 9 }; // damage a second to the nearest plane
const FLAK_REACH = 7.5;
WEAPONS.wingbomb = { blast: 2.1, soft: 70, pierce: 120, wreck: 120, fear: 40, size: 1.2 };
SUPPORT.wing = { manpower: 0, fuel: 0, first: 0, wait: 0, fuse: 0, radius: WINGS.look, off: 0 };
CALLS.wing = { name: '함재기 출격', key: 'KeyU', letter: 'U', price: SUPPORT.wing, hint: '함재기를 보낼 곳', done: () => '함재기 출격. 그 주변에서 만난 적을 공격합니다' };

const wingsOf = t => fleetPart(t, 'wings', WINGS); // each army's own, see FLEETS in sea.js
const isDeck = m => m.ship && m.squad.type === 'flattop';
const hangar = m => m.sea.wing ||= { ready: wingsOf(m.team).most, rest: [], build: 0, look: 2, next: 0, wave: null };
const planes = () => sea().planes ||= [];
const aloft = s => planes().filter(p => p.by === s).length;
function whyNoFlight(m) { // what keeps her planes on deck
  return Math.abs(listOf(m)) > WINGS.tilt || waterIn(m) > .35 ? '배가 기울어 함재기를 띄울 수 없습니다' : m.sea.fire > .6 ? '갑판이 불타 함재기를 띄울 수 없습니다' : hangar(m).ready < 1 ? '함재기가 아직 준비되지 않았습니다' : '';
}
const deckFor = (t, x, y) => ships().filter(m => m.team === t && m.hp > 0 && isDeck(m) && !whyNoFlight(m) && Math.hypot(m.x - x, m.y - y) < WINGS.reach + 4).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
const sendWing = (m, to, x, y) => { hangar(m).wave = { n: hangar(m).ready, to, x, y }; };
{
  const why = whyNoCall, where = whyNotHere, call = callSupport;
  whyNoCall = (t, kind) => {
    if (kind !== 'wing') return why(t, kind);
    const own = atSea() ? ships().filter(m => m.team === t && m.hp > 0 && isDeck(m)) : [];
    return !own.length ? '항공모함이 있어야 합니다' : own.some(m => !whyNoFlight(m)) ? '' : whyNoFlight(own[0]);
  };
  whyNotHere = (t, kind, x, y) => kind !== 'wing' ? where(t, kind, x, y) : edgeOf(x, y) > .97 ? '전장 밖입니다' : deckFor(t, x, y) ? '' : '함재기가 닿지 않는 곳입니다. 더 가까운 곳을 고르세요';
  callSupport = (t, kind, x, y, yaw) => {
    if (kind !== 'wing') return call(t, kind, x, y, yaw);
    const m = deckFor(t, x, y);
    if (m) sendWing(m, null, x, y);
    return !!m;
  };
}

/* ---------- what they attack ---------- */
const landPrey = s => !isShip(s) && !s.riding && s.state !== 'retreat';
function wingWorth(s, o) { // o: a squad or a ship the side can see
  return (o === s.target ? 40 : 0) + (isShip(o) ? { boat: -5, sub: 1, destroyer: 2, cruiser: 6, battleship: 8, flattop: 10, lander: 4 }[o.type] + (1 - healthOf(o)) * 4 : isTank(o) ? 3 : armored(o) ? 0 : crewed(o.type) ? 0 : -2) - Math.hypot(o.x - s.x, o.y - s.y) * .25;
}
const seesPrey = (o, t) => o.team !== t && o.men.length > 0 && o.men[0].hp > 0 && spotted(o, t) && !diving(o.men[0]) && (isShip(o) || landPrey(o));
function wingPrey(m) {
  const s = m.squad;
  if (s.siege && s.siege.hp > 0 && Math.hypot(s.siege.x - m.x, s.siege.y - m.y) < WINGS.reach) return s.siege;
  let best = null, top = -1e9;
  for (const o of squads) if (seesPrey(o, m.team) && Math.hypot(o.x - m.x, o.y - m.y) < WINGS.reach) { const v = wingWorth(s, o); if (v > top) { top = v; best = o; } }
  return best;
}
function preyNear(p, x, y, r) { // for planes that have arrived where something was
  let best = null, top = r;
  for (const o of squads) if (seesPrey(o, p.team)) { const d = Math.hypot(o.x - x, o.y - y); if (d < top) { top = d; best = o; } }
  if (best) return best;
  return [...sea().rigs, ...sea().forts].find(o => o.hp > 0 && POINTS[o.point].owner === 1 - p.team && Math.hypot(o.x - x, o.y - y) < 3.5) || null;
}
const preyLives = (o, t) => o.men ? seesPrey(o, t) : o.hp > 0;
const spotOf = o => o.men ? o.men[0] : o;

/* ---------- one step ---------- */
function stepWings(dt) {
  if (!sea().planes && !ships().some(isDeck)) return;
  for (const m of ships()) if (isDeck(m) && m.hp > 0) stepDeck(m, dt);
  const list = planes();
  for (const p of list) stepPlane(p, dt);
  if (list.length) stepFlak(list, dt);
  if (list.some(p => p.gone)) sea().planes = list.filter(p => !p.gone);
  const w = sea();
  if (w.falls) { for (const f of w.falls) { f.age += dt; f.x += Math.cos(f.yaw) * 5 * dt; f.y += Math.sin(f.yaw) * 5 * dt; if (!f.down && f.age > 1.1) { f.down = true; if (f.wet = !solid(f.x, f.y)) { splash(f.x, f.y, 1.3); hear('splash', f.x, f.y); } else { blasts.push({ x: f.x, y: f.y, age: 0, seed: 3, size: .8, high: .3 }); hear('grenade', f.x, f.y); } } } w.falls = w.falls.filter(f => !f.down); }
}
function stepDeck(m, dt) {
  const s = m.squad, w = hangar(m), W = wingsOf(m.team), pace = atBase(s) ? 2 : 1;
  w.rest = w.rest.map(v => v - dt * pace);
  while (w.rest.length && w.rest[0] <= 0) { w.rest.shift(); w.ready++; }
  if (w.ready + w.rest.length + aloft(s) < W.most) { if ((w.build += dt * pace) > W.build) { w.build = 0; w.ready++; } } else w.build = 0;
  w.next -= dt; w.look -= dt;
  if (w.wave) {
    if (w.next > 0) return;
    if (whyNoFlight(m) || w.wave.n < 1) { w.wave = null; return; }
    w.wave.n--; w.ready--; w.next = WINGS.gap;
    const list = planes(), k = (s.sent = (s.sent || 0) + 1), c = Math.cos(m.yaw), n = Math.sin(m.yaw);
    list.push({ by: s, team: m.team, bomb: k % 2 === 0, x: m.x + c * 3, y: m.y + n * 3, z: 1.4, yaw: m.yaw, roll: 0, hp: W.hp, home: false, armed: true, age: 0, to: w.wave.to, tx: w.wave.x, ty: w.wave.y });
    hear('plane', m.x, m.y, { loud: .45 });
    return;
  }
  if (w.look > 0 || w.ready < WINGS.least || whyNoFlight(m)) return;
  w.look = 1;
  const o = wingPrey(m); if (o) sendWing(m, o, spotOf(o).x, spotOf(o).y);
}
function stepPlane(p, dt) {
  p.age += dt;
  const deck = p.by.men[0];
  if (p.age > WINGS.stay) p.home = true;
  let gx = p.tx, gy = p.ty, high = WINGS.high, free = false; // free: no turning, he flies over the place and comes round again
  if (!p.home) {
    if (p.to && !preyLives(p.to, p.team)) p.to = null;
    if (!p.to && Math.hypot(p.x - p.tx, p.y - p.ty) < WINGS.look) p.to = preyNear(p, p.tx, p.ty, WINGS.look);
    if (p.to) {
      const o = spotOf(p.to), d0 = Math.hypot(o.x - p.x, o.y - p.y), [vx, vy] = velocity(o), low = !p.bomb && o.ship && p.to.type !== 'boat' && p.to.type !== 'lander';
      const late = low ? Math.min(d0, WINGS.drop) / fishOf(p.team).speed + Math.max(0, d0 - WINGS.drop) / WINGS.speed : d0 / WINGS.speed + .3;
      p.tx = o.x; p.ty = o.y; gx = o.x + vx * late; gy = o.y + vy * late;
      const d = Math.hypot(gx - p.x, gy - p.y), off = Math.abs(turnBy(p.yaw, Math.atan2(gy - p.y, gx - p.x)));
      if (low) {
        high = d < WINGS.drop + 5 ? 1 : WINGS.high;
        if (d < WINGS.drop && d > 2.5 && off < .22 && p.z < 1.8 && !solid(p.x, p.y) && waterWay(p, gx, gy)) letFall(p);
        else free = d < 4.5 && off > .3;
      } else {
        high = d < 5 ? 2.2 : WINGS.high + 1;
        if (d < 1) dropBomb(p, o); else free = d < 4.2 && off > .8;
      }
    } else if (Math.hypot(p.x - p.tx, p.y - p.ty) < 3) { free = true; if ((p.round = (p.round || 0) + dt) > 3) p.home = true; } // nothing here: a look round, and back
  }
  if (p.home) {
    const to = deck && deck.hp > 0 ? deck : ships().find(m => m.team === p.team && m.hp > 0 && isDeck(m) && m.squad !== p.by);
    if (to && to !== deck) p.by = to.squad;
    [gx, gy] = to ? [to.x - Math.cos(to.yaw) * 2, to.y - Math.sin(to.yaw) * 2] : BASES[p.team];
    const d = Math.hypot(gx - p.x, gy - p.y);
    high = to && d < 6 ? 1.4 + d * .4 : WINGS.high;
    if (d < 1.6) { p.gone = true; if (to) hangar(to).rest.push(wingsOf(p.team).rearm); return; }
    free = d < 3.5 && Math.abs(turnBy(p.yaw, Math.atan2(gy - p.y, gx - p.x))) > 1;
  }
  const off = turnBy(p.yaw, Math.atan2(gy - p.y, gx - p.x)), bend = free ? 0 : clamp(off, -WINGS.turn * dt, WINGS.turn * dt);
  p.yaw += bend; p.roll += (clamp(bend / dt / WINGS.turn, -1, 1) * .6 - p.roll) * Math.min(1, dt * 5);
  p.z += clamp(high - p.z, -3.2 * dt, 2.4 * dt);
  p.x += Math.cos(p.yaw) * WINGS.speed * dt; p.y += Math.sin(p.yaw) * WINGS.speed * dt;
}
function letFall(p) { // a torpedo
  const slip = (Math.random() - .5) * .12;
  sea().torpedoes.push({ id: sea().id++, x: p.x, y: p.y, yaw: p.yaw + slip, left: WINGS.run / fishOf(p.team).speed, team: p.team, by: p.by, seen: [], light: WINGS.torpedo });
  splash(p.x, p.y, .8); hear('launch', p.x, p.y, { loud: .6 }); p.armed = false; p.home = true;
}
function dropBomb(p, o) {
  const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.5 / aimOf(p.by);
  burst({ x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r, team: p.team, w: WEAPONS.wingbomb, by: p.by }); hear('whistle', o.x, o.y, { loud: .5 });
  p.armed = false; p.home = true;
}
function stepFlak(list, dt) {
  const w = sea();
  w.flak = (w.flak || []).filter(f => (f.age += dt) < .5);
  for (const s of squads) {
    const v = FLAK[s.type], m = s.men[0];
    if (!v || !m || s.riding || s.state === 'retreat' || m.ship && diving(m)) continue;
    let near = null, top = FLAK_REACH;
    for (const p of list) if (p.team !== s.team && !p.gone) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < top) { top = d; near = p; } }
    if (!near) continue;
    near.hp -= v * (m.ship ? careOf(s.team).flak : 1) * aimOf(s) * dt * (.4 + Math.random() * 1.2);
    if ((s.flakAt = (s.flakAt || 0) - dt) < 0) { s.flakAt = .28; w.flak.push({ x0: m.x, y0: m.y, x: near.x + (Math.random() - .5) * 1.6, y: near.y + (Math.random() - .5) * 1.6, z: near.z + (Math.random() - .5), age: 0, team: s.team }); if ((s.flakLoud = (s.flakLoud || 0) + 1) % 4 === 1) hear('autogun', m.x, m.y, { loud: .6 }); }
    if (near.hp <= 0) { near.gone = true; (w.falls ||= []).push({ x: near.x, y: near.y, z: near.z, yaw: near.yaw, team: near.team, age: 0 }); if (near.team !== me) tell('적 함재기 격추'); }
  }
}
{
  const step = stepSea, above = lookFromAbove;
  stepSea = dt => { step(dt); stepWings(dt); };
  lookFromAbove = (t, grid) => {
    above(t, grid);
    if (!atSea() || !sea().planes) return;
    const r = WINGS.sight, n = Math.ceil(r / CELL);
    for (const p of sea().planes) if (p.team === t) { const i0 = cellOf(p.x), j0 = cellOf(p.y); for (let j = Math.max(1, j0 - n); j <= Math.min(NAV - 2, j0 + n); j++) for (let i = Math.max(1, i0 - n); i <= Math.min(NAV - 2, i0 + n); i++) if ((i - i0) * (i - i0) + (j - j0) * (j - j0) <= n * n && !veil[j * NAV + i]) grid[j * NAV + i] = 1; }
  };
}

/* ---------- the computer ---------- */
function robotDeck(s, own, foes) { // true: she has been told what to do. She stays behind the others, out of reach of guns
  if (s.type !== 'flattop') return false;
  const m = s.men[0], near = foes.filter(o => isShip(o)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  s.target = null; s.siege = null;
  if (near && Math.hypot(near.x - s.x, near.y - s.y) < 15 && !atBase(s)) { orderRetreat(s); s.home = Math.random() < .5; return true; }
  if (s.state === 'move' && Math.random() < .8) return true;
  const line = own.filter(o => o !== s && !o.home && !atBase(o)), [bx, by] = BASES[s.team];
  if (!line.length) { if (!atBase(s)) orderRetreat(s); return true; }
  const fx = line.reduce((a, o) => a + o.x, 0) / line.length, fy = line.reduce((a, o) => a + o.y, 0) / line.length, d = Math.hypot(fx - bx, fy - by) || 1, k = Math.max(5, d - 13) / d, x = bx + (fx - bx) * k, y = by + (fy - by) * k;
  if (Math.hypot(x - m.x, y - m.y) > 6) sendTo(s, clamp(x, -31, 31), clamp(y, -31, 31), chart.front[s.team], false);
  return true;
}
