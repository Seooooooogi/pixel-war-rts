// Soldiers and trees, drawn once per direction and pose with the original renderer, then reused.
// The camera never turns, so a frame looks the same wherever it stands. Each pixel keeps its depth,
// so a soldier still goes behind walls, trees and other soldiers pixel by pixel.
'use strict';
const DIRS = 16, WALK = 8, TREE_FRAMES = 16;
const POSE_IDLE = WALK, POSE_AIM = WALK + 1, POSE_KNEEL = WALK + 2, POSE_KNEEL_FIRE = WALK + 3;
const POSE_CRAWL = WALK + 4, POSE_CRAWL2 = WALK + 5, POSE_PRONE = WALK + 6, POSE_MG = WALK + 7, POSE_MG_FIRE = WALK + 8, POSE_DEAD = WALK + 9, POSE_MORTAR = WALK + 10, POSE_AT = WALK + 11, POSE_WINDUP = WALK + 12, POSE_THROW = WALK + 13, POSE_PARRY = WALK + 14, POSE_STAB = WALK + 15, POSES = WALK + 16; // the last two: throwing a grenade
const SCALE = 1;
const TEAMS = [ // in pairs, but for the Soviets (sovietlook.js) and the Japanese (japanlook.js): the Allies in khaki, the Axis in field grey under a steel helmet that comes down over the neck (pot); see lookOf() in faction.js
  { coat: [206, 176, 98], legs: [152, 122, 78], helmet: [122, 142, 70], pack: [214, 190, 132], skin: [240, 190, 150], mark: [244, 196, 74] },
  { coat: [150, 168, 160], legs: [92, 104, 116], helmet: [82, 94, 102], pack: [150, 104, 74], skin: [240, 190, 150], mark: [206, 72, 58], pot: true },
  // assault squads: darker smocks and short submachine guns
  { coat: [120, 128, 72], legs: [150, 120, 78], helmet: [146, 96, 58], pack: [92, 84, 58], skin: [240, 190, 150], smg: true },
  { coat: [94, 104, 104], legs: [82, 92, 108], helmet: [142, 70, 70], pack: [70, 62, 66], skin: [240, 190, 150], smg: true, pot: true },
];
const BLADE = [232, 236, 240], GUN = [70, 52, 44], STEEL = [58, 60, 72], BOOT = [58, 44, 42], INKY = [48, 40, 42];

// Figures keep flat, clean colour: only the outer silhouette is darkened, and the lower right a little more.
function outline() {
  const empty = i => zb[i] < -1e8, rim = [];
  for (let iy = 1; iy < H - 1; iy++) for (let ix = 1; ix < W - 1; ix++) {
    const i = iy * W + ix;
    if (empty(i)) continue;
    if (empty(i + 1) || empty(i + W)) rim.push(i, .5); else if (empty(i - 1) || empty(i - W)) rim.push(i, .74);
  }
  for (let k = 0; k < rim.length; k += 2) tint(rim[k], rim[k + 1], rim[k + 1] * .96, rim[k + 1] * 1.12);
}
function cut(edges = shadeEdges) { // collect what was drawn into the small buffer as a reusable frame
  edges();
  const body = [], shadow = [];
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const i = iy * W + ix;
    if (zb[i] > -1e8) body.push([ix - OX, iy - OY, pix[i], zb[i]]);
    if (shadowMask[i]) shadow.push([ix - OX, iy - OY, shadowMask[i]]);
  }
  return {
    n: body.length, x: Int16Array.from(body, b => b[0]), y: Int16Array.from(body, b => b[1]), c: Uint32Array.from(body, b => b[2]), d: Float32Array.from(body, b => b[3]),
    sn: shadow.length, sx: Int16Array.from(shadow, b => b[0]), sy: Int16Array.from(shadow, b => b[1]), s: Uint8Array.from(shadow, b => b[2]),
  };
}
function clearTarget() { zb.fill(-1e9); groundZ.fill(-1e9); shadowMask.fill(0); pix.fill(0); }

// x, y: ground position. add(a, b, r0, r1, colour) draws one limb.
function soldier(px, py, yaw, pose, team, add0) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), k = SCALE;
  const P = (a, b, c) => [px + (fx * a - fy * b) * k, py + (fy * a + fx * b) * k, c * k];
  const add = (a, b, r0, r1, c) => add0(a, b, r0 * k, r1 * k, c);
  if (pose >= POSE_CRAWL && pose <= POSE_PRONE || pose === POSE_DEAD) return lying(P, add, pose, TEAMS[team]);
  const mg = pose === POSE_MG || pose === POSE_MG_FIRE, tube = pose === POSE_MORTAR || pose === POSE_AT;
  const stab = pose === POSE_STAB, blade = stab || pose === POSE_PARRY; // hand to hand, melee.js
  const toss = pose === POSE_WINDUP || pose === POSE_THROW, t = TEAMS[team], walking = pose < WALK, kneel = pose === POSE_KNEEL || pose === POSE_KNEEL_FIRE || mg || tube, aim = kneel || pose === POSE_AIM;
  const phase = pose / WALK * 6.283, swing = walking ? Math.sin(phase) : 0;
  const bob = walking ? Math.abs(Math.cos(phase)) * .06 : 0;
  const hipZ = kneel ? .72 : 1.24 + bob, lean = walking ? .2 : stab ? .42 : aim || blade ? .16 : .04, shA = Math.sin(lean) * .9, shZ = hipZ + Math.cos(lean) * .88;
  const recoil = pose === POSE_KNEEL_FIRE ? -.1 : pose === POSE_MG_FIRE ? -.07 : 0;
  // legs: b < 0 is the left side
  const leg = (side, s) => {
    let knee, foot;
    if (kneel) { knee = side < 0 ? P(.5, -.2, .66) : P(.12, .2, .14); foot = side < 0 ? P(.48, -.22, .12) : P(-.5, .22, .14); }
    else if (walking) {
      const lift = Math.max(0, Math.cos(phase) * side) * .3;
      knee = P(.12 + s * .3, side * .17, .68 + lift * .5); foot = P(s * .56 - lift * .3, side * .17, .12 + lift);
    } else { const st = stab ? side * -.46 : aim || toss || blade ? side * -.24 : 0; knee = P(st * .6 + .05, side * .18, .68); foot = P(st, side * .22, .12); }
    const hip = P(0, side * .15, hipZ);
    add(hip, knee, .18, .14, t.legs); add(knee, foot, .135, .11, t.wraps || BOOT);
    const toe = [foot[0] + fx * .16 * k, foot[1] + fy * .16 * k, Math.max(.07, foot[2] - .04)];
    add(foot, toe, .11, .1, BOOT);
  };
  leg(-1, -swing); leg(1, swing);
  if (t.cap) for (const side of [-1, 1]) add(P(0, side * .1, hipZ), P(kneel ? .1 : -.06, side * .2, kneel ? .4 : .72), .27, .27, t.coat); // the skirts of his coat
  const neck = P(shA, 0, shZ + .06), head = P(shA + .06, 0, shZ + .34);
  add(P(0, 0, hipZ), neck, .29, .33, t.coat);
  if (t.flame) for (const b of [.2, -.2]) { add(P(shA - .42, b, shZ - .62), P(shA - .4, b, shZ + .06), .2, .2, t.flame); add(P(shA - .4, b, shZ + .2), P(shA - .4, b, shZ + .24), .1, .1, STEEL); } // two bottles
  else if (t.aid) { add(P(-.04, .4, hipZ - .02), P(-.02, .4, hipZ + .14), .2, .2, t.aid); add(P(shA - .36, 0, shZ - .4), P(shA - .34, 0, shZ - .08), .23, .23, t.pack); } // a satchel
  else add(P(shA - .36, 0, shZ - .36), P(shA - .34, 0, shZ - .14), .2, .2, t.pack);
  add(neck, head, .12, .13, t.skin); add(head, head, .22, .22, t.skin);
  if (t.scarf) add(P(shA + .05, 0, shZ + .02), P(shA + .05, 0, shZ + .06), .24, .24, t.scarf);
  // a helmet: a wide brim under a dome; a sniper wears a hood that falls over his shoulders
  if (t.cap) { add(P(shA - .02, 0, shZ + .5), P(shA + .02, 0, shZ + .52), .25, .25, t.cap); add(P(shA - .06, 0, shZ + .66), P(shA + .06, 0, shZ + .72), .33, .33, t.helmet); add(P(shA + .26, 0, shZ + .46), P(shA + .34, 0, shZ + .42), .12, .1, BOOT); } // an officer's peaked cap
  else if (t.scope) add(P(shA - .16, 0, shZ + .08), P(shA - .02, 0, shZ + .44), .36, .28, t.helmet);
  else if (!t.civil) add(P(shA - .02, 0, shZ + .47), P(shA + .08, 0, shZ + .47), .31, .3, t.helmet);
  if (!t.cap) add(P(shA + .02, 0, shZ + .56), P(shA + .02, 0, shZ + .58), .27, .27, t.helmet);
  if (t.flap) for (const b of [.13, -.13]) add(P(shA - .24, b, shZ + .4), P(shA - .32, b * 1.3, shZ + .04), .13, .12, t.flap); // a cloth over the neck
  if (t.sabre) add(P(.12, -.4, hipZ - .02), P(-.95, -.5, hipZ - .52), .07, .06, t.sabre); // at his left side
  if (t.pot) for (const b of [.2, -.2]) add(P(shA - .2, b * .8, shZ + .3), P(shA + .02, b * 1.25, shZ + .38), .17, .14, t.helmet); // over the neck and ears
  if (t.faust) { add(P(shA - .5, .34, shZ - .62), P(shA - .44, -.2, shZ + .3), .075, .075, t.faust); add(P(shA - .44, -.2, shZ + .3), P(shA - .42, -.36, shZ + .56), .21, .1, t.faust); } // a single shot slung on his back
  if (t.roll && !t.aid) { add(P(shA + .06, .3, shZ), P(shA + .24, 0, shZ - .3), .12, .12, t.roll); add(P(shA + .24, 0, shZ - .3), P(shA - .04, -.36, hipZ + .16), .12, .12, t.roll); } // a rolled greatcoat over one shoulder
  if (t.plate) add(P(shA + .2, 0, shZ - .5), P(shA + .24, 0, shZ - .1), .2, .24, t.plate); // steel on his chest
  if (t.dead) { // both arms stretched out before him, one a little lower, and nothing in his hands
    for (const side of [-1, 1]) {
      const low = swing * side * .12, hand = P(shA + 1, side * (side > 0 ? .3 : .24), shZ - .02 + low);
      add(P(shA, side * .36, shZ - .04), hand, .13, .1, t.coat); add(hand, P(shA + 1.16, side * .24, shZ - .04 + low), .11, .09, t.skin);
    }
    return P(shA + 1, 0, shZ);
  }
  if (t.civil) { // missions-indoor.js: no weapon. On his knees his hands are tied behind his back
    for (const side of [-1, 1]) {
      const el = kneel ? P(shA - .22, side * .42, shZ - .4) : P(shA - .04 + swing * side * -.12, side * .44, shZ - .42), hand = kneel ? P(shA - .42, side * .08, shZ - .62) : P(shA + .06 + swing * side * -.3, side * .42, shZ - .82);
      add(P(shA, side * .36, shZ - .04), el, .13, .11, t.coat); add(el, hand, .11, .09, t.coat); add(hand, hand, .1, .1, t.skin);
    }
    return P(shA + .5, 0, shZ);
  }
  // rifle and arms
  const eye = shZ + .14;
  if (pose === POSE_AT) { // behind an anti-tank gun: shield, wheels, split trail, long barrel
    for (let b = -.66; b <= .67; b += .165) add(P(1, b, .35), P(.92, b, 1.3 - Math.abs(b) * .25), .1, .1, t.helmet);
    for (const b of [.82, -.82]) { add(P(.85, b, .4), P(.85, b, .4), .38, .38, BOOT); add(P(.85, b * 1.1, .4), P(.85, b * 1.1, .4), .17, .17, STEEL); add(P(.7, b * .3, .45), P(-.7, b * .8, .1), .08, .07, GUN); }
    add(P(.5, 0, .92), P(1.9, 0, .96), .15, .12, STEEL); add(P(1.9, 0, .96), P(3, 0, 1), .1, .09, STEEL); add(P(3, 0, 1), P(3.12, 0, 1), .15, .15, STEEL);
  } else if (tube) { // feeding a mortar
    add(P(1, 0, .12), P(1, 0, .12), .26, .26, GUN); add(P(1, 0, .15), P(1.42, 0, 1.35), .15, .13, STEEL);
    for (const b of [.35, -.35]) add(P(1.3, 0, .95), P(1.75, b, .05), .055, .055, GUN);
  }
  if (mg) { // a heavier gun on a tripod
    const mount = P(1, 0, .92);
    for (const [a, b] of [[1.55, .4], [1.55, -.4], [.55, .1]]) add(mount, P(a, b, .05), .06, .06, GUN);
    add(P(1, .34, .86), P(1, .34, .86), .17, .17, t.helmet); // ammunition box
    if (t.maxim) { for (let b = -.4; b <= .41; b += .2) if (Math.abs(b) > .1) add(P(1.3, b, .72), P(1.26, b, 1.3), .1, .1, t.helmet); for (const b of [.44, -.44]) add(P(1.05, b, .3), P(1.05, b, .3), .28, .28, BOOT); } // a shield and two wheels
  }
  const knife = blade && (t.smg || t.charge || t.aid || t.flame || t.launcher || t.scope || t.auto), pike = blade && !knife; // a short or heavy weapon stays in the left hand and the right one takes a knife
  const butt = pike ? stab ? P(shA + .25, .2, shZ - .3) : P(shA - .05, .4, shZ - .6) : tube ? P(shA - .1, .4, shZ - .5) : mg ? P(.45 + recoil, .08, 1.12) : aim ? P(shA + .14 + recoil, .2, eye - .06) : P(shA + .1, .34, shZ - .72);
  const muzzle = pike ? stab ? P(shA + 1.75, -.02, shZ - .12) : P(shA + 1.05, -.2, shZ + .5) : pose === POSE_AT ? P(3.2, 0, 1) : tube ? P(1.42, 0, 1.4) : mg ? P(2.15 + recoil, 0, 1.1) : aim ? P(shA + (t.long || (t.scope ? 2.05 : t.aid ? .8 : 1.62)) + recoil, .12, eye + .02) : P(shA + .52, -.42, shZ + .22);
  const at = q => [lerp(butt[0], muzzle[0], q), lerp(butt[1], muzzle[1], q), lerp(butt[2], muzzle[2], q)];
  if (t.scope && aim && !mg && !tube) add(P(shA + .42 + recoil, .17, eye + .1), P(shA + .82 + recoil, .15, eye + .11), .075, .075, STEEL);
  if (t.launcher && !mg && !tube) { // a rocket launcher: a wide tube over the shoulder, or slung across the chest on the march
    const q = k => aim ? P(shA - .1 + recoil + k, .26, eye + .08) : P(shA + .05 + k * .5, .3 - k * .42, shZ - .12 + k * .3);
    add(q(-1), q(.95), .15, .15, t.launcher); add(q(-1.1), q(-1), .2, .17, STEEL); add(q(.95), q(1.25), .2, .07, [196, 154, 74]);
    if (aim) add(P(shA + .32 + recoil, .22, eye - .25), P(shA + .32 + recoil, .24, eye), .06, .06, GUN);
  } else if (t.auto && !mg && !tube) { // an automatic weapon: a heavy barrel, a magazine or belt box, and two legs when he aims
    add(butt, at(.5), .12, .11, GUN); add(at(.5), muzzle, .1, .085, STEEL); add(at(.45), [at(.45)[0], at(.45)[1], at(.45)[2] - .24], .11, .1, INKY);
    if (t.clip) add([at(.42)[0], at(.42)[1], at(.42)[2] + .1], [at(.36)[0], at(.36)[1], at(.36)[2] + .38], .1, .09, INKY); // a magazine standing on top
    if (t.pan) add([at(.42)[0], at(.42)[1], at(.42)[2] + .13], [at(.42)[0], at(.42)[1], at(.42)[2] + .17], .26, .26, STEEL); // a drum lying flat on top
    if (aim) for (const b of [.26, -.26]) add(at(.86), P(shA + 1.5, .12 + b, hipZ - .1), .05, .05, STEEL);
  } else if (t.charge && !mg && !tube) { add(butt, at(.75), .08, .08, GUN); add(at(.78), at(1), .25, .2, t.charge); // a charge on a short stick
  } else if (t.aid) { if (pose === POSE_AIM || pose === POSE_KNEEL_FIRE) add(at(.55), muzzle, .07, .06, STEEL); } // only a pistol
  else if (t.flame && !mg && !tube) { add(butt, at(.5), .08, .08, GUN); add(at(.5), muzzle, .09, .11, t.flame); add(muzzle, muzzle, .14, .14, STEEL); add(butt, P(shA - .4, .2, shZ - .5), .06, .06, INKY); } // the lance and its hose
  else if (!tube) add(butt, at(.6), mg ? .13 : .09, mg ? .12 : .07, mg ? STEEL : GUN); if (!tube && !t.launcher && !t.aid && !t.flame && !(t.charge && !mg) && !(t.auto && !mg)) add(at(.6), t.smg && !mg ? at(.72) : muzzle, mg ? .1 : .06, mg ? .08 : .05, STEEL);
  if (pike) { const a = at(1), b = at(1.36); add(a, b, .1, .08, BLADE); }
  else if (t.fixed && !mg && !tube) add(at(1), at(1.24), .07, .05, BLADE); // his bayonet stays on
  const arm = (side, hand) => {
    const sh = P(shA, side * .36, shZ - .04);
    const el = [(sh[0] + hand[0]) / 2 - fy * side * .1 * k, (sh[1] + hand[1]) / 2 + fx * side * .1 * k, (sh[2] + hand[2]) / 2 - .14 * k];
    add(sh, el, .13, .11, t.coat); add(el, hand, .11, .09, t.coat); add(hand, hand, .1, .1, t.skin);
    if (t.aid) add([lerp(sh[0], el[0], .5), lerp(sh[1], el[1], .5), lerp(sh[2], el[2], .5)], [lerp(sh[0], el[0], .7), lerp(sh[1], el[1], .7), lerp(sh[2], el[2], .7)], .15, .15, t.aid); // a white band
  };
  if (pose === POSE_AT) { arm(1, P(.6, .2, .95)); arm(-1, P(.6, -.2, .95)); } else if (tube) { arm(1, P(1.05, .22, 1.3)); arm(-1, P(1.05, -.2, .8)); }
  else if (knife) { const hand = stab ? P(shA + .9, .1, shZ - .02) : P(shA + .1, .56, shZ + .42), tip = stab ? P(shA + 1.55, .02, shZ - .04) : P(shA + .3, .5, shZ + 1.02); arm(1, hand); arm(-1, at(.55)); add(hand, tip, .11, .08, BLADE); }
  else if (toss) { const hand = pose === POSE_THROW ? P(shA + .72, .3, shZ + .3) : P(shA - .5, .46, shZ + .62); arm(1, hand); arm(-1, at(.55)); if (pose === POSE_WINDUP) add(hand, [hand[0], hand[1], hand[2] + .16], .13, .11, GUN); } else { arm(1, at(.22)); arm(-1, at(mg ? .3 : .55)); }
  return muzzle;
}
function lying(P, add, pose, t) { // face down with the rifle forward, crawling, or fallen
  const dead = pose === POSE_DEAD, s = pose === POSE_CRAWL ? .22 : pose === POSE_CRAWL2 ? -.22 : 0, z = .2;
  for (const side of [-1, 1]) {
    const k = side * s, knee = P(-.75 + k * .6, side * (.2 + Math.abs(k) * .7), .15), foot = P(-1.3 + k, side * (dead ? .42 : .24), .12);
    add(P(-.1, side * .14, z), knee, .17, .13, t.legs); add(knee, foot, .13, .11, t.wraps || BOOT);
  }
  add(P(-.1, 0, z + .04), P(.7, 0, z + .1), .27, .3, t.coat);
  if (!dead && t.flame) for (const b of [.18, -.18]) add(P(.05, b, z + .36), P(.6, b, z + .38), .18, .18, t.flame);
  else if (!dead) add(P(.25, 0, z + .32), P(.45, 0, z + .34), .17, .16, t.pack);
  const lift = dead ? 0 : .14;
  add(P(.95, 0, z + .08 + lift), P(1.05, dead ? .1 : 0, z + .06 + lift), .2, .2, t.skin);
  add(P(1.0, 0, z + .2 + lift), P(1.04, 0, z + .2 + lift), dead ? .22 : .28, dead ? .22 : .27, dead ? BOOT : t.helmet);
  if (dead) { add(P(1.5, -.55, .12), P(1.5, -.55, .16), .24, .2, t.helmet); add(P(.6, .3, z), P(1.1, .75, .1), .12, .09, t.coat); add(P(.6, -.3, z), P(.2, -.8, .1), .12, .09, t.coat); return P(1, 0, .2); }
  if (t.dead) { for (const side of [-1, 1]) { add(P(.6, side * .3, z), P(1.3 + side * s, side * .34, .2), .12, .1, t.coat); add(P(1.3 + side * s, side * .34, .2), P(1.5 + side * s, side * .32, .16), .11, .09, t.skin); } return P(1.4, 0, .3); }
  if (t.launcher) { add(P(.3, .32, .4), P(2.1 + s * .3, .2, .42), .15, .15, t.launcher); add(P(2.1 + s * .3, .2, .42), P(2.4 + s * .3, .2, .42), .2, .07, [196, 154, 74]); }
  const muzzle = P((t.long > 2 ? 3.1 : t.long ? .5 + t.long : t.scope ? 2.5 : 2.1) + s * .3, .05, .34);
  if (!dead && t.faust) { add(P(-.2, -.1, z + .34), P(.7, .1, z + .4), .075, .075, t.faust); add(P(.7, .1, z + .4), P(.95, .14, z + .42), .2, .1, t.faust); }
  if (!dead && t.auto) { add(P(.9 + s * .3, .2, .34), muzzle, .1, .085, STEEL); if (pose === POSE_PRONE) for (const b of [.22, -.18]) add(P(1.8, .08, .34), P(1.85, .08 + b, .05), .05, .05, STEEL); }
  if (!t.aid) add(P(.8 + s * .3, .22, .34), P(1.5 + s * .3, .12, .34), .08, .07, GUN); if (!t.aid) add(P(1.5 + s * .3, .12, .34), muzzle, .055, .05, STEEL);
  add(P(.6, .3, z), P(1.05 + s * .3, .24, .28), .12, .09, t.coat); add(P(.6, -.3, z), P(1.4 - s * .3, -.08, .26), .12, .09, t.coat);
  return muzzle;
}
const limbs = [];
const drawLimb = (a, b, r0, r1, c) => { capsule(a, b, r0, r1, () => c, 'solid'); limbs.push(a, b, r0); };
function castLimbs() {
  for (let i = 0; i < limbs.length; i += 3) {
    const a = limbs[i], b = limbs[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .1));
    for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), limbs[i + 2] * .9, 1, 0);
    if (b[2] < .2) castShadow(b[0], b[1], 0, .2, 2, 0);
  }
  limbs.length = 0;
}
let soldierFrames = [], muzzles = [];
function bakeSoldiers(from = 0, needs = () => true) { // needs(pose): false saves the drawing of a pose that this look never takes
  newTarget(84, 64, 42, 44);
  for (let team = from; team < TEAMS.length; team++) for (let dir = 0; dir < DIRS; dir++) for (let pose = 0; pose < POSES; pose++) {
    if (!needs(pose)) { const k = frameOf(team, dir, 0); soldierFrames.push(soldierFrames[k]); muzzles.push(muzzles[k]); continue; }
    clearTarget();
    const m = soldier(0, 0, dir / DIRS * 6.2832, pose, team, drawLimb);
    castLimbs();
    const p = project(...m);
    soldierFrames.push(cut(outline)); muzzles.push([Math.round(p.sx - OX), Math.round(p.sy - OY), p.d]);
  }
}
const frameOf = (team, dir, pose) => (team * DIRS + dir) * POSES + pose;

/* ---------- tanks: the hull and the turret are separate frames, so the gun can turn on its own ---------- */
const TANK_DIRS = 32, hullFrames = [], turretFrames = [], turretMuzzles = [];
const TANK_PAINT = [{ body: [158, 156, 92], band: [238, 232, 210] }, { body: [130, 142, 146], band: [58, 60, 70] }, { body: [82, 70, 68], band: [60, 50, 52] }]; // the last is a wreck
const TRACK = [74, 66, 66];
// a turned box; front > 0 slopes its front face back
function slab(yaw, a0, a1, b0, b1, z0, z1, c, front = 0, pattern = null) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), ramp = rampOf(c), st = .055;
  const put = (a, b, z, base) => plot(cs * a - sn * b, sn * a + cs * b, z, ramp[clamp(Math.floor(base + (pattern ? pattern(a, z) : 0)), 0, 4)]);
  const side = (na, nb) => { const nx = cs * na - sn * nb, ny = sn * na + cs * nb; return nx + ny > 0 ? 2.25 + ny * .95 - nx * .75 : -1; };
  const at = z => a1 - front * (z - z0) / (z1 - z0);
  for (let a = a0; a <= at(z1); a += st) for (let b = b0; b <= b1; b += st) put(a, b, z1, 3.5);
  for (const [na, edge] of [[1, null], [-1, a0]]) { const l = side(na, 0); if (l < 0 && !(na > 0 && front)) continue; for (let b = b0; b <= b1; b += st) for (let z = z0; z <= z1; z += st) put(edge === null ? at(z) : edge, b, z, na > 0 && front ? Math.max(2, l + .8) : l); }
  for (const [nb, edge] of [[1, b1], [-1, b0]]) { const l = side(0, nb); if (l >= 0) for (let a = a0; a <= a1; a += st) for (let z = z0; z <= z1; z += st) if (a <= at(z)) put(a, edge, z, l); }
  for (let a = a0; a <= a1; a += .3) for (let b = b0; b <= b1; b += .3) for (let z = z0; z <= z1; z += .3) castShadow(cs * a - sn * b, sn * a + cs * b, z, .22, 1, 0);
}
function bakeTanks() {
  newTarget(104, 84, 48, 52);
  for (const [n, paint] of TANK_PAINT.entries()) for (let d = 0; d < TANK_DIRS; d++) { // n: 0 the round Allied tank, 1 the square Axis one with skirts, 2 a wreck
    const yaw = d / TANK_DIRS * 6.2832, P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z];
    for (let roll = 0; roll < 2; roll++) { // two track positions
      clearTarget();
      const links = (a, z) => z > .82 || z < .16 ? ((Math.floor((a + 9) * 3 + roll * .5 * 1) + 0) % 2 ? .9 : -.3) : ((a + 9.1) % .86 < .62 && z > .2 && z < .72 ? .8 : -.7);
      for (const s of [-1, 1]) slab(yaw, -2.45, 2.45, s > 0 ? .85 : -1.4, s > 0 ? 1.4 : -.85, 0, .95, TRACK, .25, links);
      slab(yaw, -2.4, 2.5, -.95, .95, .45, n === 1 ? 1.26 : 1.32, paint.body, n === 1 ? .35 : .95);
      for (const s of [-1, 1]) slab(yaw, -2.35, 1.5, s > 0 ? .8 : -1.45, s > 0 ? 1.45 : -.8, 1, 1.14, paint.body);
      slab(yaw, -2.2, -1.2, -.7, .7, 1.32, 1.46, paint.body, 0, a => (Math.floor((a + 9) * 5) % 2 ? -1.4 : 0));
      if (n === 1) for (const s of [-1, 1]) slab(yaw, -1.95, 1.75, s > 0 ? 1.52 : -1.58, s > 0 ? 1.58 : -1.52, .5, 1.3, paint.body.map(v => v * .9), 0, a => ((a + 9) % .92 < .1 ? -1.6 : 0)); // skirts in plates
      hullFrames.push(cut(outline));
    }
    clearTarget();
    if (n) { // square, with a bin behind
      slab(yaw, -1.15, 1.05, -.85, .85, 1.34, 2.12, paint.body, .3);
      slab(yaw, -.95, -.6, -.86, .86, 1.5, 2.13, paint.band);
      slab(yaw, -1.7, -1.1, -.7, .7, 1.46, 2.02, paint.body);
    } else { // cast in one piece, round
      for (const [z, r] of [[1.55, .92], [1.85, .84]]) for (let a = 0; a < 6.283; a += .35) capsule(P(-.05, 0, z), P(-.05 + Math.cos(a) * (r - .3) * 1.2, Math.sin(a) * (r - .3), z), .34, .32, () => paint.body, 'solid');
      capsule(P(-.75, 0, 1.75), P(-1.35, 0, 1.75), .5, .36, () => paint.body, 'solid');
      for (const s of [-1, 1]) capsule(P(-.75, s * .72, 1.72), P(-.5, s * .78, 1.72), .2, .2, () => paint.band, 'solid');
    }
    capsule(P(.95, 0, 1.75), P(1.25, 0, 1.76), .3, .24, () => paint.body, 'solid'); capsule(P(1.2, 0, 1.78), P(3.3, 0, 1.86), .13, .1, () => paint.body, 'solid'); if (n) capsule(P(3.25, 0, 1.86), P(3.5, 0, 1.87), .18, .18, () => STEEL, 'solid');
    capsule(P(-.25, .3, 2.15), P(-.25, .3, 2.24), .3, .28, () => STEEL, 'solid');
    for (let a = 1.2; a < 3.4; a += .15) castShadow(...P(a, 0, 1.8), .12, 1, 0);
    turretFrames.push(cut(outline));
    const m = project(...P(3.6, 0, 1.87)); turretMuzzles.push([Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]);
  }
  bakeCars();
}
const tankDir = yaw => ((Math.round(yaw / 6.2832 * TANK_DIRS) % TANK_DIRS) + TANK_DIRS) % TANK_DIRS;

/* ---------- flags on the points: three owners, small or large for victory points (the star itself is drawn over the pole) ---------- */
const flagFrames = [], FLAG_WAVE = 8, FLAG_CLOTH = [[232, 194, 92], [88, 132, 196], [232, 226, 210]];
function bakeFlags() {
  newTarget(56, 72, 14, 62);
  for (let star = 0; star < 2; star++) for (const cloth of FLAG_CLOTH) for (let f = 0; f < FLAG_WAVE; f++) {
    clearTarget();
    const top = star ? 5.6 : 4.4, len = star ? 2.5 : 1.9, tall = star ? 1.6 : 1.2, ramp = rampOf(cloth);
    capsule([0, 0, 0], [0, 0, top], .09, .07, () => [150, 120, 92], 'solid'); sphere(0, 0, top + .1, .15, [240, 210, 120], 'solid');
    for (let a = .05; a < len; a += .04) for (let h = 0; h < tall; h += .04) {
      const wave = Math.sin(a * 2.6 - f / FLAG_WAVE * 6.2832) * .16 * a;
      plot(a * .8, -a * .6 + wave, top - .1 - tall + h, ramp[wave > .06 * a ? 4 : wave < -.08 * a ? 2 : 3]);
    }
    for (let z = 0; z < top; z += .15) castShadow(0, 0, z, .1, 1, 0);
    for (let a = 0; a < len; a += .2) for (let h = 0; h < tall; h += .3) castShadow(a * .8, -a * .6, top - tall + h, .16, 1, 0);
    flagFrames.push(cut(outline));
  }
}

/* ---------- trees: a loop of sway frames, stepped at 8 fps like the original ---------- */
const treeKinds = [];
function bakeTrees(sizes = [[.95, 330, 500], [.8, 280, 900], [1.12, 400, 1400]], grow = growTree) {
  for (const [scale, count, seed] of sizes) {
    newTarget(96, 96, 48, 82);
    leaves = [];
    grow(0, 0, scale, count, seed);
    const bark = pix.slice(), barkZ = zb.slice(), frames = [];
    for (let f = 0; f < TREE_FRAMES; f++) {
      clearTarget(); pix.set(bark); zb.set(barkZ);
      const a = f / TREE_FRAMES * 6.2832;
      for (const leaf of leaves) {
        const reach = clamp((leaf.z - 1.6) / 3, .2, 1);
        const dx = Math.round((Math.sin(a + leaf.x * .5 + leaf.z * .7) + .5 * Math.sin(2 * a + leaf.k * 1.7)) * reach * .85), dy = Math.round(Math.sin(a + leaf.y + leaf.k) * reach * .45);
        for (let n = 0; n < leaf.pixels.length; n += 4) {
          const ix = leaf.pixels[n] + dx, iy = leaf.pixels[n + 1] + dy, i = iy * W + ix;
          if (ix < 0 || iy < 0 || ix >= W || iy >= H || leaf.pixels[n + 2] <= zb[i]) continue;
          zb[i] = leaf.pixels[n + 2]; pix[i] = leaf.pixels[n + 3];
        }
      }
      frames.push(cut());
    }
    treeKinds.push({ frames, leaves });
  }
}
