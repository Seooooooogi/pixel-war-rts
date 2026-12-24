// One heavy weapon for each side: the Allies' self-propelled howitzer, which throws big shells over everything from far behind, and the Axis heavy tank, which hardly anything pierces from the front.
// Both are the type 'heavy'; what differs is in FACTIONS (faction.js). They come late, cost a lot, and a side has only one at a time; after a loss the next takes a while.
// battle.heavy holds when each side lost its last one and what the computer has in mind. Saves keep it by themselves.
'use strict';
const HEAVY = { from: 360, again: 150, swing: .4 }; // from: seconds into the battle; again: seconds after a loss; swing: how far the howitzer turns on its hull, which has to turn for the rest
WEAPONS.heavy = { range: 19, every: [4.3, 5.3], blast: 2.1, soft: 80, pierce: 215, wreck: 165, fear: 24, size: .85, speed: 60 };
UNITS.heavy = { name: '중화기', size: 1, room: 8, manpower: 380, fuel: 110, refill: 0, time: 40 };
SIGHT.heavy = 16;

const isTank = s => s.type === 'tank' || s.type === 'heavy'; // tracked, and bullets do nothing to it
const lobs = s => s.type === 'mortar' || (s.type === 'heavy' && !!armsOf(s).flight); // throws its shells over anything, at what friends can see
const heavyBook = () => battle.heavy = battle.heavy || { lost: [-999, -999], from: [], told: false };
const heavyOf = t => squads.find(s => s.team === t && s.type === 'heavy' && s.men.length && !s.convoy);
const heavyLost = s => { heavyBook().lost[s.team] = battle.time; }; // from kill()
const heavyWait = t => Math.max(HEAVY.from, heavyBook().lost[t] + HEAVY.again) - battle.time;
const clockText = n => { n = Math.ceil(n); return n >= 60 ? `${n / 60 | 0}분 ${n % 60}초` : `${n}초`; };
function whyNoHeavy(t) { // from whyNot()
  if (heavyOf(t) || queues[t].some(q => q.type === 'heavy')) return '중화기는 한 대만 둘 수 있습니다';
  return heavyWait(t) > 0 ? `중화기는 ${clockText(heavyWait(t))} 뒤에 부를 수 있습니다` : '';
}
function stepHeavy() { // from stepMatch(): tell the player once that it can be had
  const book = heavyBook();
  if (book.told || battle.lesson || battle.time < HEAVY.from) return;
  book.told = true;
  if (battle.time < HEAVY.from + 5) tell(`이제 ${nameOf(me, 'heavy')}를 부를 수 있습니다`);
}

/* ---------- the howitzer: the rest of stepTank() for a gun that lobs ---------- */
function stepHowitzer(m, dt) { // it stands still to fire, and needs a moment to get ready after every move
  const s = m.squad, w = armsOf(s), hull = hullOf(s.type, s.team);
  if ((m.scan -= dt) < 0) { m.scan = .5; m.target = s.siege ? middle(s.siege) : shellTarget(m); }
  const o = m.target && !(m.target.hp <= 0) ? m.target : null, still = s.state === 'hold' && !m.moving;
  if (o && still && Math.abs(turnBy(m.yaw, angleTo(m, o))) > HEAVY.swing * .8) s.face = angleTo(m, o); // the hull follows in stepTank()
  const want = m.yaw + (o && still ? clamp(turnBy(m.yaw, angleTo(m, o)), -HEAVY.swing, HEAVY.swing) : 0);
  m.turret += clamp(turnBy(m.turret, want), -hull.turret * dt, hull.turret * dt);
  if ((m.shot -= dt * paceOf(s)) > 0 || !o || !still || s.setup > 0 || Math.abs(turnBy(m.turret, angleTo(m, o))) > .08) return;
  const d = Math.hypot(o.x - m.x, o.y - m.y);
  if (d > w.range * highReach(m) || d < w.least) return;
  lob(m, o); betray(s);
  m.shot = w.every[0] + Math.random() * (w.every[1] - w.every[0]);
}

function backOff(s, at) { // from stepSquad(): a howitzer told to fire at something too close first drives away from it. True: on its way
  if (s.type !== 'heavy' || !lobs(s)) return false;
  const { least } = armsOf(s), d = Math.hypot(at.x - s.x, at.y - s.y);
  if (d >= least + .5) return s.backing = s.backing && s.state === 'move'; // let it finish
  if (s.state === 'move' && s.backing) return true;
  const home = BASES[s.team], out = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1].map(a => { const b = angleTo(at, s) + a, [x, y] = freeNear(clamp(at.x + Math.cos(b) * (least + 4), -32, 32), clamp(at.y + Math.sin(b) * (least + 4), -32, 32), tankNav); return { x, y, v: Math.abs(a) * 4 + Math.hypot(x - home[0], y - home[1]) * .2 + (Math.hypot(x - at.x, y - at.y) < least + 1 ? 99 : 0) }; }).sort((a, b) => a.v - b.v)[0];
  if (out.v > 90) return false;
  sendTo(s, out.x, out.y, angleTo(out, at)); s.backing = true;
  return true;
}

/* ---------- the computer ---------- */
function robotSaves(t, own, foes) { // from think(): true while it buys nothing else, because its heavy weapon is next
  const book = heavyBook(), style = styleOf(t);
  if (book.from[t] === undefined) book.from[t] = HEAVY.from + (style.tankTime < 1 ? 0 : style.tankTime > 1 ? 90 : 20) + Math.random() * 140;
  const u = termsOf(t, 'heavy'), line = own.filter(s => !armored(s)).length;
  if (battle.time < book.from[t] - 40 || heavyWait(t) > 40 || heavyOf(t) || line < 4 || headcount(t) + missing(t) + room('heavy', t) > MATCH.cap) return false;
  if (foes.filter(o => o.type === 'heavy' || o.type === 'tank').length > killers(own)) return false; // first something against what is already here
  if (!whyNot(t, 'heavy')) { buy(t, 'heavy'); return true; }
  return stock[t].fuel > u.fuel * .55 && stock[t].manpower > u.manpower * .3;
}
const robotKeeps = t => battle.heavy && battle.time > (battle.heavy.from[t] ?? 1e9) - 40 && heavyWait(t) < 40 && !heavyOf(t); // calls leave the fuel alone then
function robotHowitzer(s, own, foes) { // true: it stays well behind the others, within reach of the enemy, and moves away from whoever comes close
  if (s.type !== 'heavy' || !lobs(s)) return false;
  const w = armsOf(s), far = o => Math.hypot(o.x - s.x, o.y - s.y), home = BASES[s.team], close = foes.filter(o => !o.ghost && far(o) < w.least + 1).sort((a, b) => far(a) - far(b))[0];
  if (atBase(s) && s.state === 'hold' && healthOf(s) < .95) return true; // under repair
  if (close && !atBase(s)) {
    if (s.state === 'move' && battle.time - (s.fledAt ?? -99) < 4) return true;
    const a = angleTo(close, s);
    s.fledAt = battle.time; s.target = null;
    sendTo(s, clamp(lerp(s.x + Math.cos(a) * 12, home[0], .4), -32, 32), clamp(lerp(s.y + Math.sin(a) * 12, home[1], .4), -32, 32), angleTo(s, close));
    return true;
  }
  if (s.state === 'move' || s.men[0].target) return true;
  const stars = POINTS.filter(p => p.kind === 'victory'), aims = [...foes.filter(o => !o.ghost), ...stars.filter(p => p.owner !== s.team), ...stars].map(p => ({ p, v: Math.hypot(p.x - home[0], p.y - home[1]) + (p.men ? 0 : 6) + (p.owner === s.team ? 20 : 0) })).sort((a, b) => a.v - b.v);
  if (!aims.length) return true;
  const { p } = aims[0], d = far(p);
  if (d < w.range * .85 && d > w.least + 3) return true;
  const whole = Math.hypot(p.x - home[0], p.y - home[1]) || 1, back = Math.min(whole * .9, w.range * .68); // on the line from there to its headquarters
  const x = p.x + (home[0] - p.x) / whole * back, y = p.y + (home[1] - p.y) / whole * back;
  if (Math.hypot(x - s.x, y - s.y) > 3 && !foes.some(o => Math.hypot(o.x - x, o.y - y) < w.least)) sendTo(s, clamp(x, -32, 32), clamp(y, -32, 32), Math.atan2(p.y - y, p.x - x));
  return true;
}

/* ---------- the pictures ---------- */
const heavyHulls = [], heavyGuns = [], heavyMuzzles = []; // laid out like those of the tanks: 0 the Allied one, 1 the Axis one, then the wreck of each
function bakeHeavies() { // called at the end of bakeCars()
  newTarget(148, 116, 72, 72);
  for (let n = 0; n < 4; n++) for (let d = 0; d < TANK_DIRS; d++) {
    const axis = n & 1, paint = TANK_PAINT[Math.min(n, 2)], dark = paint.body.map(v => v * .8), yaw = d / TANK_DIRS * 6.2832;
    const P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z], limb = (a, b, r0, r1, c) => capsule(P(...a), P(...b), r0, r1, () => c, 'solid');
    for (let roll = 0; roll < 2; roll++) {
      clearTarget();
      const top = axis ? 1.12 : .95, links = (a, z) => z > top - .13 || z < .16 ? (Math.floor((a + 9) * 3 + roll * .5) % 2 ? .9 : -.3) : ((a + 9.1) % .8 < .6 && z > .2 && z < top - .2 ? .8 : -.7);
      if (axis) { // broad tracks, a square hull with steps instead of slopes
        for (const s of [-1, 1]) slab(yaw, -2.95, 2.85, s > 0 ? .95 : -1.75, s > 0 ? 1.75 : -.95, 0, top, TRACK, .3, links);
        slab(yaw, -2.9, 2.75, -1.05, 1.05, .5, 1.25, paint.body, .2);
        slab(yaw, -2.85, 1.95, -1.72, 1.72, 1.16, 1.62, paint.body, .1);
        for (const s of [-1, 1]) slab(yaw, -2.8, -1.7, s > 0 ? .35 : -1.35, s > 0 ? 1.35 : -.35, 1.62, 1.7, dark, 0, a => (Math.floor((a + 9) * 5) % 2 ? -1.2 : 0));
        for (const s of [-1, 1]) limb([-3, s * .55, 1.25], [-3, s * .55, 1.95], .2, .2, STEEL); // exhausts
        limb([2.05, .75, 1.42], [2.15, .75, 1.42], .15, .12, [250, 236, 180]);
      } else { // the hull of a Sherman with a tall open box on it, and a round pulpit at one side
        for (const s of [-1, 1]) slab(yaw, -2.5, 2.5, s > 0 ? .85 : -1.4, s > 0 ? 1.4 : -.85, 0, top, TRACK, .25, links);
        slab(yaw, -2.45, 2.6, -.95, .95, .45, 1.2, paint.body, .85);
        slab(yaw, -2.45, 1.5, -1.42, 1.42, 1, 1.22, dark);
        for (const s of [-1, 1]) slab(yaw, -1.9, 1.35, s > 0 ? 1.24 : -1.42, s > 0 ? 1.42 : -1.24, 1.2, 2.25, paint.body);
        slab(yaw, -1.98, -1.82, -1.4, 1.4, 1.2, 1.95, paint.body);
        for (const s of [-1, 1]) slab(yaw, 1.2, 1.5, s > 0 ? .4 : -1.42, s > 0 ? 1.42 : -.4, 1.2, 2.3, paint.body, .2);
        limb([1.1, -1.2, 1.5], [1.1, -1.2, 2.55], .5, .5, paint.body); limb([1.1, -1.2, 2.72], [1.9, -1.2, 2.8], .08, .06, STEEL);
        slab(yaw, -2.4, -2.05, -1.1, 1.1, 1.2, 1.6, paint.band);
        if (n < 2) for (const [a, b] of [[-1.3, .65], [-1.35, -.55]]) { limb([a, b, 1.6], [a, b, 2.15], .3, .26, TEAMS[0].coat); limb([a, b, 2.5], [a, b, 2.5], .28, .28, TEAMS[0].helmet); }
      }
      heavyHulls.push(cut(outline));
    }
    clearTarget();
    let tip;
    if (axis) {
      for (const z of [1.72, 2.05, 2.36]) for (let a = 0; a < 6.283; a += .3) limb([-.35, 0, z], [-.35 + Math.cos(a) * .72, Math.sin(a) * .74, z], .4, .36, paint.body);
      slab(yaw, -.2, .75, -.95, .95, 1.62, 2.55, paint.body, .1);
      slab(yaw, -1.95, -1.25, -.7, .7, 1.75, 2.35, dark); slab(yaw, -.75, -.5, -1.12, 1.12, 1.8, 2.3, paint.band);
      limb([.8, 0, 2.08], [1.15, 0, 2.08], .46, .36, paint.body); limb([1.1, 0, 2.08], [2.7, 0, 2.14], .2, .17, paint.body); limb([2.7, 0, 2.14], [4.5, 0, 2.2], .14, .12, paint.body); limb([4.45, 0, 2.2], [4.85, 0, 2.21], .23, .23, STEEL);
      limb([-.45, .5, 2.6], [-.45, .5, 2.86], .34, .32, STEEL); tip = P(5, 0, 2.21);
      for (let a = 1; a < 4.8; a += .15) castShadow(...P(a, 0, 2.1), .14, 1, 0);
    } else {
      limb([-.4, 0, 1.75], [.7, 0, 1.95], .26, .3, STEEL); slab(yaw, .85, 1, -.4, .4, 1.5, 2.45, dark);
      limb([.9, 0, 2], [2.7, 0, 2.55], .22, .19, paint.body); limb([.9, 0, 1.72], [1.9, 0, 2], .14, .12, STEEL); limb([2.6, 0, 2.52], [2.8, 0, 2.58], .24, .24, STEEL); tip = P(2.95, 0, 2.62);
      for (let a = 1; a < 2.8; a += .15) castShadow(...P(a, 0, 2.1), .14, 1, 0);
    }
    heavyGuns.push(cut(outline));
    const m = project(...tip); heavyMuzzles.push([Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]);
  }
}
const tracked = type => type === 'heavy' ? [heavyHulls, heavyGuns, heavyMuzzles] : [hullFrames, turretFrames, turretMuzzles]; // the pictures of a type
function drawHeavyBadge(s, x, y) { // inside the 13 by 9 badge
  if (lobs(s)) { flat(x + 1, y + 5, 9, 3, INK); flat(x + 2, y + 3, 5, 2, INK); for (let k = 0; k < 4; k++) flat(x + 7 + k, y + 4 - k, 2, 1, INK); return; }
  flat(x + 1, y + 5, 11, 3, INK); flat(x + 3, y + 1, 5, 4, INK); flat(x + 8, y + 2, 5, 2, INK);
}
