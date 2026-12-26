// How the Soviets look: men in olive with a rolled greatcoat across the chest, a small sloped tank, the rocket truck, light vehicles and ships.
// Loaded after every other file that adds looks to TEAMS on loading, so that those keep their numbers in saved battles.
'use strict';
const FIRST_SOVIET = TEAMS.length; // every look from here to FIRST_JAPAN is theirs, also the two of sovietboss.js
{ // the dead of the zombie modes take their numbers after these looks (bakeDead() in zombielook.js): a battle saved with other numbers is moved to those of now
  const plain = putState;
  savePart('deadAt', () => deadAt, () => {});
  putState = state => {
    plain(state);
    const was = state.parts.deadAt ?? FIRST_SOVIET, by = deadAt && was && deadAt - was; // without the number: saved before there were Soviets. 0: no dead had been drawn on that page, so there are none in the save
    if (by) { for (const m of men) if (m.look >= was) m.look += by; for (const f of fallen) if (f.team >= was) f.team += by; }
    if (was > FIRST_SOVIET && !undead()) { // up to step53 the Soviets and the Japanese of a save with 0 were taken for the dead, and kept so: turn them back
      const back = was - FIRST_SOVIET, top = deadAt || was; for (const m of men) if (m.look >= top) m.look -= back; for (const f of fallen) if (f.team >= top) f.team -= back;
    }
    if (battle.side?.includes(SOVIET)) readySoviets();
  };
}
const SOVIET_PAINT = { body: [104, 120, 82], band: [196, 74, 56] }, SOVIET_WRECK = { body: [80, 70, 64], band: [60, 52, 50] };
{
  const skin = [240, 190, 150], coat = [164, 116, 74], legs = [118, 92, 62], helmet = [88, 106, 66], roll = [212, 194, 158], pack = [98, 74, 54];
  const add = look => TEAMS.push({ skin, pack, ...look }) - 1, plain = { coat, legs, helmet, roll, maxim: true }, storm = { coat: [138, 96, 66], legs: [104, 100, 66], helmet: [88, 106, 66], pack: [78, 62, 48], plate: [156, 168, 160], smg: true };
  LOOKS[SOVIET] = {
    rifle: add(plain), assault: add(storm),
    sniper: add({ coat: [118, 128, 70], legs: [104, 108, 66], helmet: [140, 146, 88], pack: [92, 96, 60], scope: true }),
    medic: add({ coat, legs, helmet: [240, 236, 220], pack: [240, 236, 220], aid: [248, 244, 232] }),
    launcher: add({ ...plain, long: 2.75 }), torch: add({ coat: [142, 98, 64], legs, helmet: [76, 94, 58], flame: [118, 88, 60] }),
  };
  if (UNITS.para) LOOKS[SOVIET].para = add({ coat: [132, 142, 128], legs: [104, 108, 78], helmet: [98, 74, 54], pack: [214, 190, 132], smg: true, scarf: [188, 62, 50] }); // paratroop.js: a grey-green smock and a leather cap
  const type = { rifle: plain, assault: storm };
  GEAR_LOOKS[SOVIET] = Object.fromEntries(GEAR.types.tube.map(k => [k, { auto: GEAR.types.auto.includes(k) ? add({ ...type[k], auto: true, pan: true }) : -1, tube: add({ ...type[k], smg: false, long: 2.75 }) }]));
}

/* ---------- vehicles, each at its place in the lists of the others: flagOf() 4, wrecks 3, the wreck of the heavy one 2 + 4 ---------- */
// Drawing all of them takes about a second, so it does not hold up the page: it is done bit by bit once the start screen is there, and at once when a battle with the Soviets begins before that.
const sovietWork = []; // what is still to be drawn
const readySoviets = () => { if (!sovietWork.length) return; for (const f of sovietWork.splice(0)) f(); useTarget(field); };
{
  const heavies = bakeHeavies, soldiers = bakeSoldiers, sides = drawSides;
  bakeHeavies = () => { heavies(); bakeSovietTurn(false, 2); }; // the turn seen in the menus
  bakeSoldiers = (from = 0, needs) => {
    if (from) { soldiers(from, needs); return; }
    let n = 0;
    soldiers(0, () => n++ < FIRST_SOVIET * DIRS * POSES); // their places stay empty for now
    for (const wreck of [false, true]) for (let d = 0; d < TANK_DIRS; d++) if (wreck || d !== 2) sovietWork.push(() => bakeSovietTurn(wreck, d));
    for (let team = FIRST_SOVIET; team < FIRST_JAPAN; team++) for (let dir = 0; dir < DIRS; dir++) sovietWork.push(() => bakeSovietMan(team, dir));
  };
  drawSides = () => { const two = sides(); if (two.includes(SOVIET)) readySoviets(); return two; };
  const bit = () => { const f = sovietWork.shift(); if (!f) return; f(); useTarget(field); setTimeout(bit, 30); };
  addEventListener('battlefieldready', () => setTimeout(bit, 1500));
}
function bakeSovietMan(team, dir) { // as in bakeSoldiers()
  newTarget(84, 64, 42, 44);
  for (let pose = 0; pose < POSES; pose++) {
    clearTarget();
    const m = project(...soldier(0, 0, dir / DIRS * 6.2832, pose, team, drawLimb)), k = frameOf(team, dir, pose);
    castLimbs();
    soldierFrames[k] = cut(outline); muzzles[k] = [Math.round(m.sx - OX), Math.round(m.sy - OY), m.d];
  }
}
function bakeSovietTurn(wreck, d) {
  const LAMP = [250, 236, 180], GLASS = [70, 86, 92];
  {
    const paint = wreck ? SOVIET_WRECK : SOVIET_PAINT, dark = paint.body.map(v => v * .78), yaw = d / TANK_DIRS * 6.2832, at = (wreck ? 3 : 4) * TANK_DIRS + d, big = (wreck ? 6 : 4) * TANK_DIRS + d;
    const P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z], limb = (a, b, r0, r1, c) => capsule(P(...a), P(...b), r0, r1, () => c, 'solid');
    const box = (a0, a1, b0, b1, z0, z1, c, front, pattern) => slab(yaw, a0, a1, b0, b1, z0, z1, c, front, pattern), both = f => { f(1); f(-1); };
    const flank = (a0, a1, inner, outer, z0, z1, c, front, pattern) => both(s => box(a0, a1, s > 0 ? inner : -outer, s > 0 ? outer : -inner, z0, z1, c, front, pattern));
    const tip = (list, k, ...p) => { const m = project(...P(...p)); list[k] = [Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]; };
    const wheel = (a, b, r, roll) => { const out = b + Math.sign(b) * .3; limb([a, b - .1, r], [a, b + .1, r], r, r, BOOT); limb([a, out, r], [a, out, r], r * .48, r * .48, dark); limb([a + (roll ? .1 : -.1), out + Math.sign(b) * .18, r + .08], [a + (roll ? -.1 : .1), out + Math.sign(b) * .18, r - .08], .05, .05, paint.body); };

    newTarget(104, 84, 48, 52); // the tank: everything slopes, five big wheels, the turret well forward
    for (let roll = 0; roll < 2; roll++) {
      clearTarget();
      const links = (a, z) => z > .8 || z < .16 ? (Math.floor((a + 9) * 3 + roll * .5) % 2 ? .9 : -.3) : ((a + 9.2) % 1 < .86 ? .9 : -.8);
      flank(-2.4, 2.35, .85, 1.38, 0, .93, TRACK, .3, links);
      box(-2.45, 2.45, -.95, .95, .45, .95, paint.body, .2);
      for (let k = 0; k < 5; k++) box(-2.45 + k * .1, 2.42 - k * .2, -1.4 + k * .1, 1.4 - k * .1, .93 + k * .09, 1.03 + k * .09, paint.body, .22); // the slopes, in thin steps
      box(-1.95, -1.15, -.6, .6, 1.38, 1.46, dark, 0, a => (Math.floor((a + 9) * 5) % 2 ? -1.2 : 0));
      both(s => limb([-2.05, s * 1.1, 1.2], [-1.35, s * 1.1, 1.2], .19, .19, dark)); // fuel drums on the side
      hullFrames[at * 2 + roll] = cut(outline);
    }
    clearTarget();
    for (const [z, r] of [[1.58, .78], [1.82, .68], [1.98, .52]]) for (let a = 0; a < 6.283; a += .4) limb([.3, 0, z], [.3 + Math.cos(a) * (r - .22) * 1.25, Math.sin(a) * (r - .22), z], .26, .24, paint.body);
    box(-.75, -.3, -.5, .5, 1.5, 1.98, paint.body);
    if (!wreck) both(s => limb([.1, s * .74, 1.78], [.12, s * .76, 1.78], .13, .13, paint.band)); // a small red mark
    limb([1.1, 0, 1.72], [1.4, 0, 1.73], .28, .22, paint.body); limb([1.35, 0, 1.74], [3.35, 0, 1.82], .12, .1, paint.body);
    limb([.05, .02, 2.12], [.05, .02, 2.18], .34, .32, dark);
    for (let a = 1.3; a < 3.4; a += .15) castShadow(...P(a, 0, 1.78), .12, 1, 0);
    turretFrames[at] = cut(outline); tip(turretMuzzles, at, 3.45, 0, 1.82);

    for (const type in CARS) { // the small four-wheeled armoured car, and a half-track lent by the Allies
      const f = carFrames[type];
      for (let roll = 0; roll < 2; roll++) {
        clearTarget();
        if (type === 'scout') {
          for (const a of [1.05, -1.05]) for (const b of [-.66, .66]) wheel(a, b, .42, roll);
          for (let k = 0; k < 4; k++) box(-1.5 + k * .1, 1.55 - k * .16, -.72 + k * .09, .72 - k * .09, .55 + k * .2, .76 + k * .2, paint.body, .16);
          both(s => limb([1.5, s * .42, .86], [1.56, s * .42, .86], .11, .09, LAMP)); limb([.72, 0, 1.12], [.76, 0, 1.12], .13, .13, GLASS);
        } else {
          const links = (a, z) => z > .8 || z < .16 ? (Math.floor((a + 9) * 3 + roll * .5) % 2 ? .9 : -.3) : ((a + 9.1) % .7 < .5 && z > .2 ? .8 : -.7);
          flank(-2.2, .25, .78, 1.18, 0, .86, TRACK, .2, links); for (const b of [-.88, .88]) wheel(1.55, b, .46, roll);
          box(.5, 2.3, -.62, .62, .55, 1.3, paint.body, .12); box(-2.3, .5, -1.02, 1.02, .8, 1.02, dark);
          flank(-2.3, .55, .9, 1.04, .8, 1.72, paint.body); box(-2.36, -2.24, -1, 1, .8, 1.6, paint.body); box(.4, .66, -1.02, 1.02, .9, 1.95, paint.body, .16);
          both(s => limb([2.2, s * .45, 1], [2.3, s * .45, 1], .12, .1, LAMP));
          if (!wreck) both(s => limb([-1, s * 1.1, 1.35], [-1, s * 1.12, 1.35], .13, .13, paint.band));
        }
        f.hull[at * 2 + roll] = cut(outline);
      }
      clearTarget();
      const men = TEAMS[LOOKS[SOVIET].rifle];
      if (type === 'scout') { // an open turret with one man's head in it
        box(-.42, .42, -.42, .42, 1.3, 1.72, paint.body, .16); limb([.3, 0, 1.6], [1.5, 0, 1.68], .08, .06, STEEL);
        if (!wreck) limb([-.08, 0, 1.92], [-.05, 0, 1.94], .23, .22, men.helmet);
        tip(f.muzzle, at, 1.65, 0, 1.68);
      } else {
        box(.34, .44, -.42, .42, 1.95, 2.5, paint.body); limb([.1, .1, 2.24], [1.5, 0, 2.3], .09, .06, STEEL);
        if (!wreck) { limb([-.3, 0, 1.9], [-.2, 0, 2.3], .24, .2, men.coat); limb([-.18, 0, 2.62], [-.14, 0, 2.62], .26, .25, men.helmet); }
        tip(f.muzzle, at, 1.6, 0, 2.3);
      }
      f.gun[at] = cut(outline);
      if (!CARS[type].load || wreck) continue;
      clearTarget();
      for (const [a, b] of [[-.75, -.5], [-.95, .5], [-1.45, -.5], [-1.65, .5]]) { limb([a, b, 1.35], [a, b, 1.65], .24, .22, men.coat); limb([a, b, 1.95], [a, b, 1.95], .25, .25, men.helmet); }
      f.crew[at] = cut(outline);
    }

    newTarget(148, 116, 72, 72); // the rocket truck: three axles, a closed cab, and rails over the bed that turn a little
    for (let roll = 0; roll < 2; roll++) {
      clearTarget();
      for (const a of [2.05, -1.15, -2.1]) for (const b of [-.82, .82]) wheel(a, b, .5, roll);
      box(-2.8, 2.6, -.55, .55, .62, .86, dark); box(1.35, 2.75, -.55, .55, .86, 1.5, paint.body, .12);
      flank(1.35, 2.6, .55, 1.02, .92, 1.04, paint.body, .3); // mudguards
      box(.25, 1.4, -.92, .92, .86, 2.1, paint.body, .16); box(.3, 1.3, -.86, .86, 2.1, 2.2, dark);
      both(s => limb([1.36, s * .42, 1.76], [1.3, s * .42, 1.86], .22, .2, wreck ? dark : GLASS)); both(s => limb([2.7, s * .62, 1.3], [2.78, s * .62, 1.3], .14, .12, LAMP));
      box(-2.8, .05, -1, 1, .92, 1.06, dark);
      heavyHulls[big * 2 + roll] = cut(outline);
    }
    clearTarget();
    const up = a => 1.62 + (a + 2.6) * .3; // the slope of the rails
    limb([-1.4, .5, 1.1], [-1, .5, up(-1)], .08, .08, STEEL); limb([-1.4, -.5, 1.1], [-1, -.5, up(-1)], .08, .08, STEEL);
    for (let k = 0; k < 6; k++) {
      const b = (k - 2.5) * .33; limb([-2.6, b, up(-2.6)], [.95, b, up(.95)], .055, .055, STEEL);
      if (!wreck) for (const z of [.17, -.17]) { limb([-1.9, b, up(-1.9) + z], [-.35, b, up(-.35) + z], .1, .1, paint.body.map(v => v * 1.12)); limb([-.35, b, up(-.35) + z], [-.1, b, up(-.1) + z], .1, .03, paint.band); }
    }
    for (const a of [-2.3, -.7, .7]) limb([a, -.9, up(a)], [a, .9, up(a)], .07, .07, dark);
    for (let a = -2.4; a < .9; a += .3) for (let b = -.8; b <= .8; b += .4) castShadow(...P(a, b, up(a)), .16, 1, 0);
    heavyGuns[big] = cut(outline); tip(heavyMuzzles, big, 1, 0, up(1));
  }
}
function drawSalvo(b, left, top) { // from drawBlasts(): one rocket on its way, with its flame and a short trail
  const q = b.age / b.w.flight;
  if (q < 0) return;
  for (let k = 5; k >= 0; k--) {
    const t = Math.max(0, q - k * .022), x = lerp(b.x0, b.x, t), y = lerp(b.y0, b.y, t);
    if (b.team !== me && !shownAt(x, y)) continue;
    const p = project(x, y, 2 + Math.sin(t * 3.1416) * b.w.high - t * 1.5), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
    if (k > 2) flat(sx, sy, 2, 2, SMOKE[k - 3]); else if (k) flat(sx, sy, 2, 2, FLASH[k]); else flat(sx, sy, 2, 3, INK);
  }
  if (q > .6) { const g = project(b.x, b.y, 0); for (let a = 0; a < 6.283; a += .8) dot(g.sx - left + Math.cos(a) * 11 * (1.2 - q), g.sy - top + Math.sin(a) * 5.5 * (1.2 - q), g.d + .5, INK); }
}
