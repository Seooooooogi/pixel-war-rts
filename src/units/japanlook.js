// How the Japanese look: men in yellow-green with a cloth hanging from the cap over the neck, wrapped shins and long rifles with the bayonet fixed; small riveted tanks in three colours, light vehicles.
// Loaded after sovietlook.js and sovietboss.js, so that the looks before these keep their numbers in saved battles. No real emblem is shown anywhere.
'use strict';
const FIRST_JAPAN = TEAMS.length; // every look from here on is theirs, also the two of japanboss.js
{
  const plain = putState;
  putState = state => { plain(state); if (battle.side?.includes(JAPAN)) readyJapan(); };
}
const JAPAN_PAINT = { body: [158, 142, 78], patch: [96, 104, 62], earth: [126, 88, 58], band: [222, 176, 84] }, JAPAN_WRECK = { body: [82, 72, 60], patch: [70, 64, 56], earth: [66, 56, 50], band: [62, 54, 48] };
{
  const skin = [240, 190, 150], coat = [196, 192, 100], legs = [172, 166, 90], helmet = [164, 146, 66], flap = [244, 232, 190], wraps = [214, 190, 136], pack = [132, 96, 60];
  const add = look => TEAMS.push({ skin, pack, wraps, ...look }) - 1, plain = { coat, legs, helmet, flap, long: 1.95, fixed: true }, storm = { coat: [150, 146, 84], legs: [138, 126, 78], helmet: [112, 112, 64], pack: [92, 74, 52], scarf: [232, 222, 194], long: 1.75, fixed: true };
  LOOKS[JAPAN] = {
    rifle: add(plain), assault: [add({ ...storm, long: 0, fixed: false, smg: true }), add(storm)], // the first man has the submachine gun
    sniper: add({ coat: [130, 142, 78], legs: [116, 122, 72], helmet: [156, 164, 92], pack: [96, 100, 60], scope: true }),
    medic: add({ coat, legs, helmet: [240, 236, 220], pack: [240, 236, 220], aid: [248, 244, 232] }),
    launcher: add({ ...plain, fixed: false, long: 1.25, charge: [104, 92, 72] }), torch: add({ coat: [160, 150, 88], legs, helmet: [120, 114, 66], flame: [128, 96, 62] }),
  };
  if (UNITS.para) LOOKS[JAPAN].para = add({ coat: [120, 134, 92], legs: [120, 134, 92], helmet: [146, 104, 66], pack: [226, 214, 176], smg: true, scarf: [232, 222, 194] }); // paratroop.js: a green overall and a leather cap
  const type = { rifle: plain, assault: storm };
  GEAR_LOOKS[JAPAN] = Object.fromEntries(GEAR.types.tube.map(k => [k, { auto: GEAR.types.auto.includes(k) ? add({ ...type[k], fixed: false, auto: true, clip: true }) : -1, tube: add({ ...type[k], fixed: false, long: 1.25, charge: [84, 80, 76] }) }]));
}

/* ---------- vehicles, each at its place in the lists of the others: flagOf() 5, wrecks 8, the wreck of the heavy one 2 + 5 ---------- */
// Drawn bit by bit once the start screen is there, or at once when a battle with them begins before that; as in sovietlook.js.
const japanWork = [];
const readyJapan = () => { if (!japanWork.length) return; for (const f of japanWork.splice(0)) f(); useTarget(field); };
{
  const heavies = bakeHeavies, soldiers = bakeSoldiers, sides = drawSides;
  bakeHeavies = () => { heavies(); bakeJapanTurn(false, 2); }; // the turn seen in the menus
  bakeSoldiers = (from = 0, needs) => {
    soldiers(from, needs);
    if (from) return;
    for (const wreck of [false, true]) for (let d = 0; d < TANK_DIRS; d++) if (wreck || d !== 2) japanWork.push(() => bakeJapanTurn(wreck, d));
    for (let team = FIRST_JAPAN; team < TEAMS.length; team++) for (let dir = 0; dir < DIRS; dir++) japanWork.push(() => bakeSovietMan(team, dir));
  };
  drawSides = () => { const two = sides(); if (two.includes(JAPAN)) readyJapan(); return two; };
  const bit = () => { if (sovietWork.length) { setTimeout(bit, 200); return; } const f = japanWork.shift(); if (!f) return; f(); useTarget(field); setTimeout(bit, 30); }; // after the Soviets
  addEventListener('battlefieldready', () => setTimeout(bit, 1600));
}
function bakeJapanTurn(wreck, d) {
  const LAMP = [250, 236, 180], GLASS = [70, 86, 92];
  const paint = wreck ? JAPAN_WRECK : JAPAN_PAINT, dark = paint.body.map(v => v * .78), yaw = d / TANK_DIRS * 6.2832, at = (wreck ? 8 : 5) * TANK_DIRS + d, big = (wreck ? 7 : 5) * TANK_DIRS + d;
  const P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z], limb = (a, b, r0, r1, c) => capsule(P(...a), P(...b), r0, r1, () => c, 'solid');
  const box = (a0, a1, b0, b1, z0, z1, c, front, pattern) => slab(yaw, a0, a1, b0, b1, z0, z1, c, front, pattern), both = f => { f(1); f(-1); };
  const flank = (a0, a1, inner, outer, z0, z1, c, front, pattern) => both(s => box(a0, a1, s > 0 ? inner : -outer, s > 0 ? outer : -inner, z0, z1, c, front, pattern));
  const tip = (list, k, ...p) => { const m = project(...P(...p)); list[k] = [Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]; };
  const wheel = (a, b, r, roll) => { const out = b + Math.sign(b) * .3; limb([a, b - .1, r], [a, b + .1, r], r, r, BOOT); limb([a, out, r], [a, out, r], r * .48, r * .48, dark); limb([a + (roll ? .1 : -.1), out + Math.sign(b) * .18, r + .08], [a + (roll ? -.1 : .1), out + Math.sign(b) * .18, r - .08], .05, .05, paint.body); };
  const links = roll => (a, z) => z > .72 || z < .16 ? (Math.floor((a + 9) * 3 + roll * .5) % 2 ? .9 : -.3) : ((a + 9.1) % .78 < .6 && z > .2 ? .9 : -.8);
  const chassis = roll => { // the same under the tank and the big gun: small wheels, a stepped hull, painted in blotches
    flank(-2.1, 2.1, .74, 1.2, 0, .84, TRACK, .3, links(roll));
    box(-2.15, 2.15, -.84, .84, .42, .9, paint.body, .22); flank(-1.9, 1.75, .8, 1.24, .84, .92, paint.patch);
    box(2.0, 2.28, -.5, .5, .5, .78, dark, .1);
  };

  newTarget(104, 84, 48, 52);
  for (let roll = 0; roll < 2; roll++) { // the tank
    clearTarget(); chassis(roll);
    box(-1.75, 1.2, -1.02, 1.02, .92, 1.3, paint.body, .16); box(-1.9, -.95, -.86, .86, 1.3, 1.36, paint.patch, 0, a => (Math.floor((a + 9) * 5) % 2 ? -1.1 : 0));
    box(-.6, .1, -1.05, 1.05, .93, 1.31, paint.earth); box(.75, 1.22, -1.04, .1, .93, 1.31, paint.patch, .16);
    limb([1.2, .5, 1.12], [1.62, .5, 1.12], .08, .06, STEEL); limb([1.24, .5, 1.12], [1.28, .5, 1.12], .19, .16, paint.body); // the gun in the bow
    both(s => limb([1.95, s * .62, 1.0], [2.02, s * .62, 1.0], .11, .09, LAMP));
    hullFrames[at * 2 + roll] = cut(outline);
  }
  clearTarget(); // a small round turret with a rail around it on short posts, and a stubby gun
  for (const [z, r] of [[1.44, .7], [1.66, .66], [1.8, .52]]) for (let a = 0; a < 6.283; a += .4) limb([-.05, 0, z], [-.05 + Math.cos(a) * (r - .2), Math.sin(a) * (r - .2), z], .22, .2, a > 1.2 && a < 2.6 ? paint.patch : a > 3.9 && a < 5 ? paint.earth : paint.body);
  limb([-.25, .1, 1.94], [-.25, .1, 2.02], .3, .27, dark);
  if (!wreck) for (let a = .7; a < 5.6; a += .24) limb([-.05 + Math.cos(a) * .82, Math.sin(a) * .82, 2.1], [-.05 + Math.cos(a + .24) * .82, Math.sin(a + .24) * .82, 2.1], .045, .045, paint.band);
  limb([.55, 0, 1.6], [.8, 0, 1.61], .24, .18, paint.body); limb([.8, 0, 1.62], [2.05, 0, 1.66], .12, .105, paint.body); limb([2.05, 0, 1.66], [2.15, 0, 1.66], .13, .13, dark);
  for (let a = .7; a < 2.2; a += .15) castShadow(...P(a, 0, 1.64), .12, 1, 0);
  turretFrames[at] = cut(outline); tip(turretMuzzles, at, 2.2, 0, 1.66);

  for (const type in CARS) { // a small six-wheeled armoured car, and a low half-track
    const f = carFrames[type];
    for (let roll = 0; roll < 2; roll++) {
      clearTarget();
      if (type === 'scout') {
        for (const a of [1.3, -.45, -1.3]) for (const b of [-.62, .62]) wheel(a, b, .38, roll);
        box(-1.75, .55, -.7, .7, .55, 1.3, paint.body, .1); box(.55, 1.75, -.5, .5, .55, 1.02, paint.body, .16); box(-1.76, -.9, -.72, .72, .7, 1.31, paint.patch);
        both(s => limb([1.72, s * .4, .86], [1.78, s * .4, .86], .11, .09, LAMP)); limb([.56, .3, 1.16], [.6, .3, 1.16], .1, .1, GLASS);
      } else {
        flank(-2.2, .1, .76, 1.14, 0, .8, TRACK, .2, links(roll)); for (const b of [-.84, .84]) wheel(1.5, b, .44, roll);
        box(.35, 2.2, -.58, .58, .52, 1.2, paint.body, .2); box(-2.25, .4, -1, 1, .76, .98, dark); box(1.0, 1.6, -.6, .6, .54, 1.21, paint.patch);
        flank(-2.25, .45, .88, 1.02, .76, 1.56, paint.body); flank(-1.5, -.6, .9, 1.05, .78, 1.57, paint.earth); box(-2.3, -2.18, -.98, .98, .76, 1.5, paint.body); box(.3, .55, -1, 1, .86, 1.76, paint.body, .2);
        both(s => limb([2.1, s * .42, .94], [2.2, s * .42, .94], .12, .1, LAMP));
      }
      f.hull[at * 2 + roll] = cut(outline);
    }
    clearTarget();
    const men = TEAMS[LOOKS[JAPAN].rifle];
    if (type === 'scout') {
      for (const z of [1.44, 1.62]) for (let a = 0; a < 6.283; a += .5) limb([-.4, 0, z], [-.4 + Math.cos(a) * .26, Math.sin(a) * .26, z], .2, .18, paint.earth);
      limb([-.45, 0, 1.78], [-.45, 0, 1.84], .22, .18, dark); limb([0, 0, 1.56], [.95, 0, 1.6], .075, .055, STEEL);
      tip(f.muzzle, at, 1.05, 0, 1.6);
    } else {
      box(.2, .3, -.4, .4, 1.78, 2.26, paint.body); limb([0, .1, 2.04], [1.4, 0, 2.1], .09, .06, STEEL);
      if (!wreck) { limb([-.42, 0, 1.75], [-.32, 0, 2.12], .23, .2, men.coat); limb([-.3, 0, 2.42], [-.26, 0, 2.42], .25, .24, men.helmet); limb([-.48, 0, 2.34], [-.5, 0, 2.14], .16, .15, men.flap); }
      tip(f.muzzle, at, 1.5, 0, 2.1);
    }
    f.gun[at] = cut(outline);
    if (!CARS[type].load || wreck) continue;
    clearTarget();
    for (const [a, b] of [[-.8, -.5], [-1, .5], [-1.5, -.5], [-1.7, .5]]) { limb([a, b, 1.2], [a, b, 1.5], .24, .22, men.coat); limb([a, b, 1.8], [a, b, 1.8], .25, .25, men.helmet); limb([a - .18, b, 1.72], [a - .2, b, 1.54], .15, .14, men.flap); }
    f.crew[at] = cut(outline);
  }

  newTarget(148, 116, 72, 72); // the big gun: a short thick barrel behind a shield, open to the back, on the chassis of the tank
  for (let roll = 0; roll < 2; roll++) {
    clearTarget(); chassis(roll);
    box(-1.95, 1.3, -.98, .98, .92, 1.16, paint.body, .1); box(-1.9, -1.1, -.9, .9, 1.16, 1.22, dark, 0, a => (Math.floor((a + 9) * 5) % 2 ? -1.1 : 0)); box(-.7, .2, -1, 1, .93, 1.17, paint.earth);
    both(s => limb([1.95, s * .62, 1.0], [2.02, s * .62, 1.0], .11, .09, LAMP));
    heavyHulls[big * 2 + roll] = cut(outline);
  }
  clearTarget();
  box(.55, .75, -.95, .95, 1.18, 2.35, paint.body, .1); flank(-.65, .6, .84, .97, 1.18, 2.2, paint.body); flank(-.35, .2, .86, .99, 1.18, 2.21, paint.patch); box(-.3, .74, -.9, .9, 2.32, 2.42, dark);
  if (!wreck) { const men = TEAMS[LOOKS[JAPAN].rifle]; limb([-.55, -.4, 1.4], [-.5, -.4, 1.85], .25, .22, men.coat); limb([-.45, -.4, 2.15], [-.42, -.4, 2.15], .25, .24, men.helmet); limb([-.62, -.4, 2.08], [-.64, -.4, 1.88], .16, .15, men.flap); }
  limb([.7, 0, 1.78], [1.15, 0, 1.82], .36, .3, dark); limb([1.1, 0, 1.82], [2.35, 0, 1.94], .23, .21, paint.body); limb([2.3, 0, 1.94], [2.5, 0, 1.96], .27, .27, dark); limb([.75, 0, 1.46], [1.7, 0, 1.55], .13, .12, STEEL);
  for (let a = .8; a < 2.5; a += .2) castShadow(...P(a, 0, 1.86), .2, 1, 0);
  heavyGuns[big] = cut(outline); tip(heavyMuzzles, big, 2.6, 0, 1.96);
}
function drawCharges(left, top) { // from drawBlasts(): a thrown charge, turning over in the air
  for (const r of rounds) {
    if (!r.w.thrown || !(r.long > 0)) continue;
    const q = clamp(1 - r.left / r.long, 0, 1), x = lerp(r.from[0], r.x, q), y = lerp(r.from[1], r.y, q);
    if (r.team !== me && !shownAt(x, y)) continue;
    const p = project(x, y, 1.7 + Math.sin(q * 3.1416) * 1.3 - q * .6), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, over = (q * 5 | 0) % 2;
    flat(sx - 2, sy - 2, 4, 4, INK); flat(sx - 1, sy - 1, 2, 2, SMOKE[2]); flat(over ? sx + 2 : sx - 1, over ? sy - 1 : sy + 2, over ? 3 : 2, over ? 2 : 3, INK);
  }
}
