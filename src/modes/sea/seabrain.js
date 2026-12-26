// The sea battle: how the computer leads its ships, and the sounds.
'use strict';
/* ---------- the computer ---------- */
const FLEET = ['destroyer', 'boat', 'cruiser', 'sub', 'destroyer', 'battleship', 'cruiser', 'boat', 'flattop', 'destroyer', 'cruiser'];
const QUICK = { boat: .85, sub: .3, destroyer: .75, cruiser: .5, battleship: .4, flattop: .35, lander: .5 }; // how often each gets out of the way of a torpedo
const worthOf = s => (({ boat: 1, sub: 1.5, destroyer: 2.2, cruiser: 4.6, battleship: 9, flattop: 5, lander: .6 })[s.type] ?? .7) * (.35 + .65 * (!isShip(s) ? 1 : s.ghost ? s.men[0].hp / hullOf(s.type, s.team).hp : healthOf(s)));
function thinkSea(t, dt) {
  const own = squads.filter(s => s.team === t && s.men.length && (!chart.beach || isShip(s) && s.type !== 'lander')), foes = knownFoes(t);
  dodgeTorpedoes(t, own, dt);
  if (!battle.lesson) { robotStrike(t, own, foes, dt); robotSeaPlane(t, own, foes, dt); }
  if (!chart.beach && !queues[t].length && (tick[t] += dt) > .7) {
    tick[t] = 0;
    const have = {}; for (const s of own) have[s.type] = (have[s.type] || 0) + 1;
    const w = sea(), gone = (w.gone ||= [{}, {}])[t]; for (const b in SHIPS) { if ((have[b] || 0) < (w.had?.[t][b] || 0)) gone[b] = battle.time; } // what was lost a moment ago is not sent straight after it
    (w.had ||= [{}, {}])[t] = { ...have };
    let want = FLEET.find(b => (have[b] = (have[b] || 0) - 1) < 0 && !whyNoShip(t, b) && !(b === 'boat' && battle.time - (gone.boat ?? -99) < 50));
    if (foes.some(o => o.type === 'sub') && !own.some(s => s.type === 'destroyer')) want = 'destroyer';
    if (stock[t].fuel > 45 && own.length > 2 && own.some(s => s.type === 'cruiser')) { // saves up for a big one, now this kind and now that
      const big = (w.big ||= [0, 1].map(() => Math.random() < .5 ? 'battleship' : 'flattop'))[t], other = big === 'flattop' ? 'battleship' : 'flattop';
      if (!whyNoShip(t, big)) want = big; else if (!whyNoShip(t, other)) { want = other; w.big[t] = other; }
    }
    const cost = want && termsOf(t, want), wait = want === 'battleship' || want === 'flattop' ? 95 : 25;
    if (want && stock[t].fuel < cost.fuel - wait) want = !own.length || stock[t].manpower > 420 && own.length < 5 ? stock[t].fuel > 14 && !own.some(s => s.type === 'destroyer') ? 'destroyer' : battle.time - (gone.boat ?? -99) > 40 ? 'boat' : null : null; // does not sit on its hands for lack of fuel
    if (want) buy(t, want);
  }
  for (const s of own) {
    if ((s.think -= dt) > 0) continue;
    s.think = .9 + Math.random() * .7;
    const m = s.men[0], frac = healthOf(s), wet = waterIn(m);
    if (s.home) { if (atBase(s) && frac > .92 && wet < .05 && m.sea.guns.every(g => g.out <= 0)) s.home = false; else { if (s.state === 'hold' && !atBase(s)) orderRetreat(s); continue; } }
    if (!atBase(s) && (frac < (s.type === 'boat' ? .4 : .33) || wet > .33)) { orderRetreat(s); continue; }
    if (atBase(s) && s.state === 'hold' && !s.target && battle.time > 40 && !chart.beach) { // nobody sails alone against a fleet
      const here = own.filter(o => atBase(o) && !o.home), force = here.reduce((a, o) => a + worthOf(o), 0), out = own.filter(o => !atBase(o)).reduce((a, o) => a + worthOf(o), 0), foe = foes.reduce((a, o) => a + worthOf(o), 0);
      if (force + out < foe * .8 && here.length < 4 && (s.waited = (s.waited || 0) + 1) < 28) continue;
    }
    s.waited = 0;
    if (robotDeck(s, own, foes)) continue; // flattop.js
    if (chart.beach && robotEscort(s, foes)) continue; // landing.js
    const reach = armsOf(s).range + (s.type === 'boat' ? 6 : 4), near = foes.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < reach), seenNow = near.filter(o => !o.ghost && spotted(o, t));
    const ours = own.filter(o => !o.home && Math.hypot(o.x - s.x, o.y - s.y) < 16).reduce((a, o) => a + worthOf(o), 0), theirs = near.reduce((a, o) => a + worthOf(o), 0);
    if (theirs > ours * 1.9 && s.hitAgo < 4 && !atBase(s) && nearPoint(s, BASES[t][0] === undefined ? s : { x: BASES[t][0], y: BASES[t][1] }, 60) && Math.random() < .35) { orderRetreat(s); s.home = Math.random() < .6; continue; }
    const suits = o => (s.type === 'sub' ? { sub: -9, boat: -6, destroyer: -2, cruiser: 4, battleship: 7, flattop: 8, lander: 0 } : s.type === 'boat' ? { sub: 1, boat: 1, destroyer: m.sea.load <= 0 ? 0 : -9, cruiser: m.sea.load <= 0 ? 4 : -9, battleship: m.sea.load <= 0 ? 5 : -9, flattop: m.sea.load <= 0 ? 7 : 1, lander: 4 } : s.type === 'destroyer' ? { sub: 6, boat: 3, destroyer: 2, cruiser: 0, battleship: -1, flattop: 4, lander: 5 } : { sub: -20, boat: 0, destroyer: 2, cruiser: 3, battleship: s.type === 'battleship' ? 4 : 1, flattop: 4, lander: 2 })[o.type] ?? -4;
    if (seenNow.length && (ours > theirs * .55 || m.sea.load <= 0 && SHIPS[s.type].tubes)) {
      const prey = seenNow.map(o => [o, suits(o) - Math.hypot(o.x - s.x, o.y - s.y) * .3 + (1 - o.men[0].hp / o.men[0].max) * 4 + (o === s.target ? 2 : 0)]).filter(q => q[1] > (s.type === 'boat' ? -5 : -12) && (canReach(m, q[0].x, q[0].y) || Math.hypot(q[0].x - s.x, q[0].y - s.y) < armsOf(s).range * .9)).sort((a, b) => b[1] - a[1])[0];
      if (prey) { if (s.target !== prey[0]) { m.moving = false; m.field = null; s.state = 'hold'; orderAttack(s, prey[0]); } continue; }
    }
    if (s.target) continue;
    if (armsOf(s).range > 20 && !s.siege && Math.random() < .25) { // a rig or a gun of the other side within reach
      const o = [...sea().rigs, ...sea().forts].find(o => o.hp > 0 && POINTS[o.point].owner === 1 - t && nearPoint(s, o, armsOf(s).range + 2) && !own.some(q => nearPoint(q, o, NAVY.rig.blast + 1)));
      if (o) { s.siege = o; s.state = 'hold'; m.moving = false; m.field = null; continue; }
    }
    if (s.siege) continue;
    if (s.type !== 'sub' && Math.random() < .3) { const b = sea().boats.filter(b => battle.time > b.at && Math.hypot(b.x - s.x, b.y - s.y) < 9)[0]; if (b && !near.length) { sendTo(s, b.x, b.y, s.face); s.plan = null; continue; } }
    if (s.state === 'move' && Math.random() < .85) continue;
    const on = s.plan;
    if (on && nearPoint(s, on, MATCH.radius) && (on.owner !== t || on.hold < 1) && !on.fight) continue;
    let best = null, top = -1e9;
    for (const p of POINTS) {
      if (p.kind === 'base' || !canReach(m, p.x, p.y)) continue;
      const guard = foes.filter(o => nearPoint(o, p, 11)).reduce((a, o) => a + worthOf(o), 0), friends = own.filter(o => o !== s && o.plan === p && !o.home).reduce((a, o) => a + worthOf(o), 0);
      let v = p.owner === t ? p.kind === 'victory' ? guard ? 5 : 2.2 : guard ? 1.5 : -2 : p.kind === 'victory' ? 6.4 : p.kind === 'fuel' ? 5.4 : 3.4;
      v += -Math.hypot(p.x - s.x, p.y - s.y) * .07 - friends * (p.kind === 'victory' ? .38 : .9) - Math.max(0, guard - friends - worthOf(s)) * .5 + (p === on ? .8 : 0) + Math.random() * 1.1;
      if (SHIPS[s.type].deep && p.kind !== 'victory') v -= 1.6;
      if (v > top) { top = v; best = p; }
    }
    if (best && (best !== on || !nearPoint(s, best, MATCH.radius * .8))) { s.plan = best; const a = Math.random() * 6.283, r = Math.random() * 2.2; sendTo(s, clamp(best.x + Math.cos(a) * r, -31, 31), clamp(best.y + Math.sin(a) * r, -31, 31), chart.front[t] + (Math.random() < .5 ? 1.3 : -1.3)); }
  }
}
function robotSeaPlane(t, own, foes, dt) { // looks over the middle now and then when nothing is known
  const w = sea(); w.plane ||= [40, 40];
  if ((w.plane[t] -= dt) > 0) return;
  w.plane[t] = 12;
  if (foes.length > 1 || whyNoCall(t, 'scout') || stock[t].fuel < 40) return;
  const p = POINTS.filter(p => p.kind === 'victory' && p.owner !== t)[0]; if (p && callSupport(t, 'scout', p.x, p.y)) w.plane[t] = 50;
}
function dodgeTorpedoes(t, own, dt) { // turn along the track of whatever comes, once the lookout has seen it
  for (const p of sea().torpedoes) {
    if (p.team === t) continue;
    for (const s of own) {
      const m = s.men[0], h = SHIPS[s.type], dx = m.x - p.x, dy = m.y - p.y, along = dx * Math.cos(p.yaw) + dy * Math.sin(p.yaw), aside = Math.abs(dy * Math.cos(p.yaw) - dx * Math.sin(p.yaw));
      if (along < 0 || along > 12.5 || aside > h.long * .6 + 1 || p.seen.includes(s.id)) continue;
      p.seen.push(s.id);
      if (Math.random() > QUICK[s.type] * battle.aim[t]) continue;
      const with1 = turnBy(m.yaw, p.yaw), back = turnBy(m.yaw, p.yaw + Math.PI);
      m.sea.evade = { yaw: m.yaw + (Math.abs(with1) < Math.abs(back) ? with1 : back), until: battle.time + Math.min(4, along / fishOf(p.team).speed + .6) };
    }
  }
}

/* ---------- sounds ---------- */
LOUD.splash = [.34, .06]; LOUD.launch = [.4, .1]; LOUD.hull = [.5, .4]; LOUD.heavygun = [1, .08];
RECIPES.splash = [3, () => { const f = filter(), g = filter(), hz = 700 + Math.random() * 500; return wave(1.1, t => f.push(hiss(), slope(2600, hz, t, .12), .8).band * Math.min(1, t / .02) * Math.exp(-t / .3) * 1.4 + g.push(hiss(), 260).low * Math.exp(-t / .12) * 2); }];
RECIPES.launch = [2, () => { const f = filter(), s = turning(); return wave(1.2, t => f.push(hiss(), slope(1800, 380, t, .16)).low * Math.exp(-t / .22) * 2 + s(110 + 40 * Math.exp(-t / .2)) * .25 * Math.min(1, t / .1) * Math.exp(-t / .5)); }];
RECIPES.hull = [2, () => { const a = turning(), b = turning(), f = filter(), k = 1 + Math.random() * .3; return wave(2.8, t => { const bend = 70 * k + 22 * Math.sin(t * 2.1) + 10 * Math.sin(t * 7.7), v = Math.min(1, t / .25) * Math.exp(-t / 1.1); return Math.tanh((a(bend) + b(bend * 2.76) * .5) * v * 1.2 + f.push(hiss(), 300 + 200 * Math.sin(t * 3), 3).band * v * 1.4); }); }]; // steel groaning
RECIPES.heavygun = [2, () => boom({ time: 1.9, body: .3, from: 1500, low: 120, sub: 70, debris: 0 })];
todo.push('splash', 'launch', 'hull', 'heavygun');
saveKnown('SHIPS', () => SHIPS);
