// Light vehicles: a scout car that sees far and moves fast, and a half-track that carries one infantry squad.
// Bullets hurt both a little, unlike a tank; shells, rockets and grenades hurt them badly. Neither can take a flag.
// A squad on board stays in `squads` (it keeps its card) with s.riding = the half-track, but its men leave `men`, so nothing can see, shoot or draw them.
'use strict';
// front, side and rear armour as for TANK; thin: the share of a bullet's damage that gets through; wide: how far away others keep; load: carries a squad
const CARS = {
  scout: { hp: 200, speed: 5, turn: 2.7, turret: 3.6, armor: [.85, 1.1, 1.3], thin: .2, wide: 2.9, hum: 1.5, tracks: 0 },
  carrier: { hp: 380, speed: 3.9, turn: 1.9, turret: 3, armor: [.75, 1, 1.3], thin: .08, wide: 3.3, hum: 1.15, tracks: .6, load: true },
};
WEAPONS.scout = { range: 14, near: .34, far: .13, damage: 30, fear: 2.6, every: [1.5, 2.1], burst: 4, gap: .14, bite: .55, sound: 'autogun' }; // bite: takes the place of `thin`, for a gun made to pierce light armour
WEAPONS.carrier = { range: 14, near: .15, far: .07, damage: 30, fear: 3, every: [1.8, 2.5], burst: 6, gap: .1, sound: 'coax' };
UNITS.scout = { name: '정찰차', size: 1, room: 3, manpower: 200, fuel: 25, refill: 0, time: 16 };
UNITS.carrier = { name: '장갑차', size: 1, room: 4, manpower: 240, fuel: 40, refill: 0, time: 20 };
SIGHT.scout = 27; SIGHT.carrier = 18;
const CAR_RULES = { reach: 5, bail: [15, 75], sway: 1.35, under: 5.5, heavy: 1.8 }; // reach: how close a squad must be to climb in; bail: damage to each man when his half-track is destroyed; sway: longer pauses between bursts on the move; under: a scout car drives in under a mortar's shortest range; heavy: a machine gun squad gets this much more through
LOUD.autogun = [.4, .04];
RECIPES.autogun = [3, () => gun({ time: .5, sharp: .005, body: .05, from: 4200, to: 380, thump: 135, tail: .1 })];
todo.unshift('autogun');

const armored = s => s.type === 'tank' || s.type === 'heavy' || s.type in CARS || s.type in SHIPS; // sea.js
const healthOf = s => s.men[0].hp / hullOf(s.type, s.team).hp;         // of a vehicle, also a remembered one
const riderOf = car => squads.find(s => s.riding === car && s.men.length);
const wheelNav = new Uint8Array(NAV * NAV);                     // where the scout car can go: it breaks fences, but goes around trees
const gridOf = type => type in SHIPS ? seaGrid(type) : type === 'scout' ? wheelNav : type === 'tank' || type === 'heavy' || type === 'carrier' ? tankNav : nav;
function prepareWheels() { // called at the end of prepareNav()
  wheelNav.set(tankNav);
  for (const t of TREES) if (!t.down) {
    const ci = cellOf(t.x), cj = cellOf(t.y);
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5 && cj + y >= 0 && cj + y < NAV && ci + x >= 0 && ci + x < NAV) wheelNav[(cj + y) * NAV + ci + x] = 1;
  }
}

/* ---------- climbing in and out ---------- */
const behindCar = (car, far = 3) => { const m = car.men[0]; return [m.x - Math.cos(m.yaw) * far, m.y - Math.sin(m.yaw) * far]; };
const canBoard = (s, car) => (canEnter(s) || s.type === 'flamer' || s.type === 'medic') && s.state !== 'retreat' && car.type === 'carrier' && car.team === s.team && car.men.length > 0 && car.state !== 'retreat' && !riderOf(car) && !squads.some(o => o !== s && o.board === car && o.men.length);
function orderBoard(s, car) {
  if (s.riding === car) return true;
  if (!canBoard(s, car)) return false;
  s.target = null; s.siege = null;
  walkToCar(s, car);
  return true;
}
function walkToCar(s, car) { // close up behind it, whatever the cover
  const [x, y] = behindCar(car), yaw = car.men[0].yaw;
  sendTo(s, x, y, yaw, false);
  s.men.forEach((m, k) => { const a = yaw + Math.PI / 2, off = k % 2 ? .5 : -.5, far = (k >> 1) * .8, [gx, gy] = freeNear(x + Math.cos(a) * off - Math.cos(yaw) * far, y + Math.sin(a) * off - Math.sin(yaw) * far); m.goal = [gx, gy]; m.field = distanceField(gx, gy, cellAt(m.x, m.y)); });
  s.board = car; s.boardAt = [car.x, car.y]; s.boardIn = 1;
}
function climbIn(s, car) {
  s.board = null; s.riding = car; s.state = 'hold'; s.target = null; s.setup = 0;
  for (const m of s.men) { m.moving = false; m.field = null; m.goal = null; m.target = null; m.burst = 0; men.splice(men.indexOf(m), 1); }
  hear('ack', car.x, car.y);
  if (s.team === me) tell(`${s.name}: 장갑차에 탔습니다`);
}
function climbOut(s) { // called from sendTo(), so any order to move also gets a squad out
  const car = s.riding;
  s.board = null;
  if (!car) return;
  s.riding = null;
  const c = car.men[0], yaw = c ? c.yaw : s.face, [x, y] = c ? behindCar(car, 2.5) : [s.x, s.y];
  s.men.forEach((m, k) => { [m.x, m.y] = freeNear(x + Math.cos(yaw + 1.57) * (k % 3 - 1) * .8 - Math.cos(yaw) * (k / 3 | 0) * .8, y + Math.sin(yaw + 1.57) * (k % 3 - 1) * .8 - Math.sin(yaw) * (k / 3 | 0) * .8); m.yaw = yaw + Math.PI; men.push(m); });
  s.x = x; s.y = y; s.dest = [x, y];
  if (armsOf(s).setup) s.setup = setupOf(s);
}
function orderUnload(car) { // the squad gets out here and takes cover close by; the half-track stops for it
  const s = car.type === 'carrier' && riderOf(car);
  if (!s || car.state === 'retreat') return false;
  if (car.state === 'move') sendTo(car, car.x, car.y, car.men[0].yaw);
  sendTo(s, ...behindCar(car, 4), car.men[0].yaw, false);
  return true;
}
function spillOut(car, by) { // the half-track is lost with a squad on board
  const s = riderOf(car);
  if (!s) return;
  s.x = car.x; s.y = car.y;
  climbOut(s); s.state = 'hold'; s.fear = 90; s.hitAgo = 0;
  for (const m of s.men.slice()) { wound(m, CAR_RULES.bail[0] + Math.random() * (CAR_RULES.bail[1] - CAR_RULES.bail[0]), by); if (m.hp <= 0) kill(m); }
}
function stepRiding(s, dt) { // true for a squad on board: nothing else happens to it
  const car = s.riding || s.board;
  if (!car) return false;
  if (s.riding) {
    const c = car.men[0];
    if (!c) { climbOut(s); return false; }
    s.x = c.x; s.y = c.y; s.fear = Math.max(0, s.fear - dt * RULES.calmRested); s.hitAgo += dt;
    for (const m of s.men) { m.x = c.x; m.y = c.y; }
    return true;
  }
  if (!car.men.length || car.state === 'retreat' || riderOf(car)) { s.board = null; if (s.state === 'move') sendTo(s, s.x, s.y, s.face); return false; }
  if (car.state === 'hold' && s.men.every(m => Math.hypot(m.x - car.x, m.y - car.y) < CAR_RULES.reach)) { climbIn(s, car); return true; }
  if ((s.boardIn -= dt) < 0) { // it moved on, or someone stopped short: go after it
    s.boardIn = 1;
    if (s.state === 'hold' || Math.hypot(car.x - s.boardAt[0], car.y - s.boardAt[1]) > 2) walkToCar(s, car);
  }
  return false;
}

/* ---------- guns ---------- */
function carTarget(m) { // men and other light vehicles; a tank is left alone
  const s = m.squad, w = armsOf(s);
  let best = null, score = -1e9;
  for (const o of men) {
    if (o.team === m.team || isTank(o.squad) || !spotted(o.squad, m.team) || tangled(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > w.range * highReach(m)) continue;
    const v = -d - (o.vehicle ? (w.bite ? -4 : 8) : coverOf(o, m.x, m.y) * 2.5) + (o.squad === s.target ? 12 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 5 : 0);
    if (v > score && clearShot(m, o)) { score = v; best = o; }
  }
  return best;
}
function stepCarGun(m, dt) { // the rest of stepTank() for these two
  const s = m.squad, w = armsOf(s), hull = hullOf(s.type, s.team);
  if ((m.scan -= dt) < 0) { m.scan = .35; m.target = carTarget(m); }
  const o = m.target && m.target.hp > 0 && !m.target.squad.riding ? m.target : null;
  m.turret += clamp(turnBy(m.turret, o ? angleTo(m, o) : m.yaw), -hull.turret * dt, hull.turret * dt);
  if ((m.shot -= dt * paceOf(s)) > 0) return;
  if (!o || Math.abs(turnBy(m.turret, angleTo(m, o))) > .2) { m.burst = 0; return; }
  if (!m.burst) m.burst = w.burst;
  fire(m, o, w, carFrames[s.type].muzzle[flagOf(m.team) * TANK_DIRS + tankDir(m.turret)]); m.burst--;
  m.shot = m.burst ? w.gap : (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * (m.moving ? CAR_RULES.sway : 1);
}
function bulletBite(w, o, from) { // how much of a bullet's damage reaches a man, or gets through light armour
  if (!o.vehicle) return 1;
  o.squad.hitAgo = 0; o.squad.from = angleTo(o, from);
  if (Math.random() < .3) hear('clang', o.x, o.y, { loud: .3 });
  if (o.ship) return LANDING.bite[o.squad.type] || 0;
  return w.bite || (CARS[o.squad.type]?.thin || 0) * (w.kind === 'mg' ? CAR_RULES.heavy : 1);
}

/* ---------- the picture: hull, gun and, on the half-track, the helmets of those on board ---------- */
const carFrames = {}; // by type: hull[(paint * TANK_DIRS + dir) * 2 + roll], gun and muzzle[paint * TANK_DIRS + dir], crew[team * TANK_DIRS + dir]
function bakeCars() { // called at the end of bakeTanks(), which has set the drawing buffer
  for (const type in CARS) {
    const f = carFrames[type] = { hull: [], gun: [], muzzle: [], crew: [] };
    TANK_PAINT.forEach((paint, n) => {
      const dark = paint.body.map(v => v * .72);
      for (let d = 0; d < TANK_DIRS; d++) {
        const yaw = d / TANK_DIRS * 6.2832, P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z];
        const limb = (a, b, r0, r1, c) => { capsule(P(...a), P(...b), r0, r1, () => c, 'solid'); };
        const wheel = (a, b, r, roll) => { // a tyre with a hub that turns
          limb([a, b - .12, r], [a, b + .12, r], r, r, BOOT); const out = b + Math.sign(b) * .42;
          limb([a, out, r], [a, out, r], r * .48, r * .48, dark); limb([a + (roll ? .1 : -.1), out + Math.sign(b) * .2, r + .08], [a + (roll ? -.1 : .1), out + Math.sign(b) * .2, r - .08], .05, .05, paint.body);
        };
        for (let roll = 0; roll < 2; roll++) {
          clearTarget();
          if (type === 'scout') {
            for (const a of [1.15, -1.15]) for (const b of [-.8, .8]) wheel(a, b, .46, roll);
            slab(yaw, -1.75, 1.75, -.72, .72, .5, 1.12, paint.body, .3);
            slab(yaw, -1.5, .75, -.62, .62, 1.12, 1.5, paint.body, n === 1 ? .85 : .4);
            if (n === 1) { for (const b of [-.55, .55]) limb([-1.5, b, 1.95], [.3, b, 1.95], .045, .045, STEEL); for (const a of [-1.5, .3]) limb([a, -.55, 1.95], [a, .55, 1.95], .045, .045, STEEL); } // the frame of the aerial
            for (const s of [-1, 1]) slab(yaw, -1.65, -.65, s > 0 ? .72 : -.98, s > 0 ? .98 : -.72, .95, 1.06, dark);
            for (const s of [-1, 1]) limb([1.72, s * .5, .92], [1.8, s * .5, .92], .12, .1, [250, 236, 180]);
            limb([-1.3, -.5, 1.5], [-1.45, -.55, 3.1], .05, .035, STEEL); // the radio mast
          } else {
            const links = (a, z) => z > .8 || z < .16 ? ((Math.floor((a + 9) * 3 + roll * .5)) % 2 ? .9 : -.3) : ((a + 9.1) % .7 < .5 && z > .2 ? .8 : -.7);
            for (const s of [-1, 1]) slab(yaw, -2.2, .25, s > 0 ? .78 : -1.18, s > 0 ? 1.18 : -.78, 0, .86, TRACK, .2, links);
            for (const b of [-.88, .88]) wheel(1.55, b, .46, roll);
            slab(yaw, .5, n === 1 ? 2.45 : 2.3, -.62, .62, .55, 1.3, paint.body, n === 1 ? 1.1 : .12); // the engine: a sloping nose on the Axis one
            slab(yaw, -2.3, .5, -1.02, 1.02, .8, 1.02, dark);                        // the floor
            for (const s of [-1, 1]) slab(yaw, -2.3, .55, s > 0 ? .9 : -1.04, s > 0 ? 1.04 : -.9, .8, 1.72, paint.body); // open at the top
            slab(yaw, -2.36, -2.24, -1, 1, .8, 1.6, paint.body); slab(yaw, .4, .66, -1.02, 1.02, .9, 1.95, paint.body, .16);
            for (const s of [-1, 1]) limb([2.2, s * .45, 1], [2.3, s * .45, 1], .12, .1, [250, 236, 180]);
          }
          f.hull.push(cut(outline));
        }
        clearTarget();
        let tip;
        if (type === 'scout') {
          slab(yaw, -.62, .6, -.52, .52, 1.5, 2.02, paint.body, .24); slab(yaw, -.5, -.24, -.53, .53, 1.6, 2.03, paint.band);
          limb([.45, 0, 1.78], [1.95, 0, 1.84], .1, .07, STEEL); limb([-.12, .2, 2.05], [-.12, .2, 2.12], .2, .18, STEEL); tip = P(2.1, 0, 1.85);
        } else { // a shielded machine gun over the cab; its man goes with it. The hull turns under it, so it stands on the middle line
          slab(yaw, .34, .44, -.42, .42, 1.95, 2.5, paint.body); limb([.1, .1, 2.24], [1.5, 0, 2.3], .09, .06, STEEL);
          if (n < 2) { limb([-.3, 0, 1.9], [-.2, 0, 2.3], .24, .2, TEAMS[n].coat); limb([-.18, 0, 2.62], [-.14, 0, 2.62], .26, .25, TEAMS[n].helmet); }
          tip = P(1.6, 0, 2.3);
        }
        f.gun.push(cut(outline));
        const m = project(...tip); f.muzzle.push([Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]);
        if (!CARS[type].load || n > 1) continue;
        clearTarget();
        for (const [a, b] of [[-.75, -.5], [-.95, .5], [-1.45, -.5], [-1.65, .5]]) { limb([a, b, 1.35], [a, b, 1.65], .24, .22, TEAMS[n].coat); limb([a, b, 1.95], [a, b, 1.95], .25, .25, TEAMS[n].helmet); }
        f.crew.push(cut(outline));
      }
    });
  }
  bakeHeavies();
}
function carParts(m) { // what main.js puts on the ground for one of these: the hull, and what stands on it
  const f = carFrames[m.squad.type], k = flagOf(m.team) * TANK_DIRS, d = tankDir(m.yaw), top = [f.gun[k + tankDir(m.turret)]];
  if (f.crew.length && riderOf(m.squad)) top.unshift(f.crew[k + d]);
  return [f.hull[(k + d) * 2 + (Math.floor(m.rolled * 5) & 1)], top];
}
function carWreck(k) { const f = carFrames[k.type], n = wreckCoat(k) * TANK_DIRS; return [f.hull[(n + tankDir(k.hull)) * 2], f.gun[n + tankDir(k.turret)]]; }
function drawCarBadge(s, x, y) { // inside the 13 by 9 badge
  if (s.type === 'scout') { flat(x + 2, y + 4, 9, 2, INK); flat(x + 4, y + 2, 4, 2, INK); flat(x + 8, y + 2, 3, 1, INK); flat(x + 3, y + 6, 2, 2, INK); flat(x + 8, y + 6, 2, 2, INK); return; }
  flat(x + 1, y + 3, 7, 3, INK); flat(x + 8, y + 4, 4, 2, INK); flat(x + 1, y + 7, 6, 1, INK); flat(x + 9, y + 6, 2, 2, INK); flat(x + 6, y + 1, 4, 1, INK); flat(x + 6, y + 2, 1, 1, INK);
}
function drawLoad(s, x, y) { // one light for each man on board, under the health bar
  const r = s.type === 'carrier' && riderOf(s);
  if (!r) return;
  const w = r.men.length * 3 + 1, px = x + 6 - (w >> 1);
  flat(px, y + 15, w, 4, INK); for (let k = 0; k < r.men.length; k++) flat(px + 1 + k * 3, y + 16, 2, 2, YELLOW);
}
function ringCar(car, color, left, top, r = 3.1) { const m = car.men[0]; if (m) for (let a = 0; a < 6.283; a += .05) groundDot(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, color, left, top); }

/* ---------- the player's orders ---------- */
let aimedCar = null; // the half-track under the pointer that a picked squad would climb into
const ridable = car => car && car.type === 'carrier' && !picked.has(car) && chosen().some(s => s.riding !== car && canBoard(s, car)) ? car : null;
const rideAt = at => ridable(squadAt(at, me));
function boardCar(car) { // the first squad that fits climbs in; the rest wait beside it
  let taken = false, any = false;
  const list = chosen();
  for (const s of list) {
    if (s.riding === car || s === car) continue;
    if (!taken && orderBoard(s, car)) { taken = any = true; continue; }
    const [x, y] = behindCar(car, 5); any = orderMove(s, x, y, car.men[0].yaw) || any;
  }
  if (any) { hear('ack'); orders.push({ x: car.x, y: car.y, at: clock, color: YELLOW }); }
  plan = null;
}
const loadedCars = () => [...new Set(chosen().map(s => s.riding || s).filter(s => s.type === 'carrier' && s.state !== 'retreat' && riderOf(s)))];
function unloadPicked() {
  let any = false;
  for (const car of loadedCars()) any = orderUnload(car) || any;
  if (any) { hear('ack'); plan = null; say('장갑차에서 내립니다'); }
}
function describeCar(s) { // the line on the card
  const h = healthOf(s), full = s.type === 'carrier' && riderOf(s);
  if (atBase(s) && h < 1 && s.state === 'hold') return ['수리 중', ''];
  if (h < .4) return ['파손 심함', 'bad'];
  if (full) return ['분대 태움', 'good'];
  return s.state === 'move' ? ['이동 중', ''] : h < .75 ? ['파손됨', 'warn'] : [s.type === 'carrier' ? '빈 차' : '정상', 'good'];
}
const unloadButton = document.getElementById('unload');
const refreshCars = () => { unloadButton.hidden = !loadedCars().length; };
unloadButton.addEventListener('click', () => { if (active()) unloadPicked(); unloadButton.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyO' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && active()) unloadPicked(); });

/* ---------- the computer ---------- */
const lightFoes = foes => foes.filter(o => o.type in CARS);
const carKillers = o => o.type === 'at' || o.type === 'rocket' || (isTank(o) && !lobs(o));
function robotCars(own, foes, want, t) { // an early scout car in some matches, a half-track in some, and never many
  const n = type => own.filter(s => s.type === type).length, had = battle.cars = battle.cars || [{}, {}], mine = had[t];
  if (mine.scout === undefined) { mine.scout = Math.random() < .6 ? 1 : 0; mine.carrier = Math.random() < .6 ? 1 : 0; mine.from = 50 + Math.random() * 60; Object.assign(mine, styleOf(t).cars); } // what this side means to raise
  if (own.length < 3 || lightFoes(foes).length > 1) return want;
  if (mine.scout && !n('scout') && battle.time > mine.from && battle.time < 420 && stock[t].fuel >= termsOf(t, 'scout').fuel) return 'scout';
  if (mine.carrier && !n('carrier') && own.length > 3 && battle.time > mine.from + 100 && stock[t].fuel >= termsOf(t, 'carrier').fuel) return 'carrier';
  return want;
}
const carMade = (t, type) => { const c = battle.cars?.[t]; if (c && c[type]) c[type]--; };
function robotFlee(s, foes) { // light armour does not stay near anything that pierces it
  const threat = foes.find(o => carKillers(o) && Math.hypot(o.x - s.x, o.y - s.y) < armsOf(o).range * highReach(o) + (o.type === 'rocket' && o.inside ? 2 : 0) + 1 && (o.type !== 'at' || Math.abs(turnBy(o.face ?? angleTo(o, s), angleTo(o, s))) < WEAPONS.at.arc + .2));
  if (!threat) return false;
  if (s.type === 'scout' && !isTank(threat) && threat.men.length < 2) return false; // one man left: finish him
  const a = angleTo(threat, s), home = BASES[s.team], away = [s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 12], to = [lerp(away[0], home[0], .35), lerp(away[1], home[1], .35)];
  s.target = null; s.plan = null; s.fledAt = battle.time;
  sendTo(s, clamp(to[0], -32, 32), clamp(to[1], -32, 32), angleTo(s, threat));
  return true;
}
function robotScout(s, own, foes) { // true when it has something better to do than follow the others
  if (s.type !== 'scout') return false;
  if (atBase(s) && healthOf(s) < .95) return true; // under repair
  if (s.state === 'move' && battle.time - (s.fledAt ?? -99) < 3) return true;
  if (robotFlee(s, foes)) return true;
  if (s.target) return true;
  const guards = o => foes.filter(q => q !== o && !carKillers(q) && Math.hypot(q.x - o.x, q.y - o.y) < 9).reduce((a, q) => a + strength(q), 0);
  const prey = foes.filter(o => !o.inside && !o.ghost && (o.type === 'sniper' || o.type === 'mortar' || o.type === 'mg' || o.type in CARS || o.men.length <= 2) && !isTank(o) && Math.hypot(o.x - s.x, o.y - s.y) < 26 && !foes.some(q => carKillers(q) && Math.hypot(q.x - o.x, q.y - o.y) < 14) && guards(o) < 1.3)
    .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (prey && healthOf(s) > .5) { s.plan = null; orderAttack(s, prey); return true; }
  return false;
}
function robotCarrier(s, own, foes) { // fetch a fresh squad at the headquarters, set it down short of a flag, stay as long as it is needed, and go back for the next
  if (s.type !== 'carrier') return false;
  const load = riderOf(s), coming = own.find(o => o.board === s);
  if (load) {
    if (atBase(s) && (load.men.length < load.size || healthOf(s) < .8)) { if (load.men.length < load.size) orderUnload(s); return true; }
    const p = s.trip, near = foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 15);
    if (p && (nearPoint(s, p, 9) || (near && s.hitAgo < 1.5) || (s.state === 'hold' && !atBase(s)))) {
      orderUnload(s); s.trip = null; s.plan = p; load.plan = p; load.think = 0;
      return true;
    }
    if (p && s.state === 'move') return true;
    const to = s.trip = dropPoint(s, own, foes, -1);
    if (!to) { orderUnload(s); return true; }
    load.plan = to; march(s, to, false);
    return true;
  }
  s.trip = null;
  if (s.state === 'move' && battle.time - (s.fledAt ?? -99) < 3) return true;
  if (!atBase(s) && robotFlee(s, foes)) return true;
  if (coming && s.state === 'hold') return true; // wait for them
  const [hx, hy] = BASES[s.team];
  if (atBase(s)) return healthOf(s) < .95 || (s.waited = (s.waited || 0) + 1) < 12; // nobody came for a while: help out in front
  s.waited = 0;
  const calm = !foes.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 18), fresh = queues[s.team].some(q => q.type === 'rifle' || q.type === 'assault' || q.type === 'mg') || own.some(o => canEnter(o) && atBase(o));
  if (calm && fresh && s.state === 'hold') { s.plan = null; sendTo(s, hx + Math.cos(chart.front[s.team]) * 2.5, hy + Math.sin(chart.front[s.team]) * 2.5, chart.front[s.team]); return true; }
  return false;
}
function dropPoint(s, own, foes, least) { // a flag worth taking; least: how much it must be worth
  let best = null, top = least;
  for (const p of POINTS) {
    if (p.kind === 'base' || p.owner === s.team) continue;
    const guard = foes.filter(o => nearPoint(o, p, 11)).reduce((a, o) => a + strength(o), 0), friends = own.filter(o => !o.riding && o.plan === p).length;
    const v = (p.kind === 'victory' ? 6 : 4) - guard * 1.1 - friends * 1.5 - Math.hypot(p.x - s.x, p.y - s.y) * .04 + Math.random();
    if (v > top) { top = v; best = p; }
  }
  return best;
}
function robotBoard(s, own, foes) { // a full squad at the headquarters takes the half-track that stands there
  if (s.board) return true;
  if (!atBase(s) || !['rifle', 'assault', 'mg'].includes(s.type) || s.men.length < s.size || s.state === 'retreat') return false;
  const car = own.find(o => o.type === 'carrier' && atBase(o) && o.state === 'hold' && healthOf(o) > .8 && canBoard(s, o));
  return !!car && !!dropPoint(car, own, foes, 1) && orderBoard(s, car); // not when there is nowhere to go, or they would climb in and out at home
}
