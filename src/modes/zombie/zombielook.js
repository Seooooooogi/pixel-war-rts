// What the zombie defence looks like: the dead, the weapons in their pits and the signs over them. The rules are in zombie.js.
// The pictures are drawn when the graveyard is first laid out (GRAVEYARD.prepare), so that starting the game takes no longer than before.
'use strict';
const DEAD_LOOKS = { // more entries for TEAMS (sprites.js). dead: arms stretched out and no weapon. Field grey and torn, no badges of any kind
  walker: [
    { coat: [138, 152, 138], legs: [78, 82, 84], helmet: [82, 90, 92], pack: [92, 74, 62], skin: [168, 214, 118], pot: true, dead: true },
    { coat: [150, 132, 116], legs: [70, 72, 78], helmet: [84, 66, 58], pack: [120, 66, 58], skin: [190, 220, 128], dead: true },
  ],
  runner: [{ coat: [206, 198, 168], legs: [96, 88, 84], helmet: [60, 48, 46], pack: [186, 62, 54], skin: [206, 232, 120], dead: true }],
  helmet: [{ coat: [92, 104, 122], legs: [62, 68, 80], helmet: [136, 150, 168], pack: [118, 130, 146], skin: [150, 200, 110], pot: true, plate: [136, 150, 168], dead: true }],
  bomber: [{ coat: [126, 104, 84], legs: [84, 70, 62], helmet: [70, 74, 72], pack: [232, 84, 52], skin: [214, 230, 96], flame: [232, 84, 52], dead: true }],
  officer: [{ coat: [66, 72, 78], legs: [48, 50, 58], helmet: [58, 62, 72], pack: [58, 62, 72], skin: [140, 226, 140], cap: [150, 52, 50], dead: true }],
};
let deadAt = 0; // where they begin in TEAMS, 0 before they are drawn
const deadFrom = () => deadAt || 1e9, deadLookAt = {};
const deadLook = kind => { const list = deadLookAt[kind] || deadLookAt.walker || [0]; return list[Math.random() * list.length | 0]; };
const DEAD_POSES = new Set([POSE_IDLE, POSE_CRAWL, POSE_CRAWL2, POSE_DEAD]);
function bakeDead() {
  if (deadAt) return;
  deadAt = TEAMS.length;
  for (const kind in DEAD_LOOKS) deadLookAt[kind] = DEAD_LOOKS[kind].map(t => TEAMS.push(t) - 1);
  bakeSoldiers(deadAt, pose => pose < WALK || DEAD_POSES.has(pose));
  bakeEmpty(); bakeQuad();
}

/* ---------- the weapons ---------- */
const PAD_POSE = { mg: [POSE_MG, POSE_MG_FIRE], mortar: [POSE_MORTAR, POSE_MORTAR], at: [POSE_AT, POSE_AT], flame: [POSE_KNEEL, POSE_KNEEL_FIRE] };
const padLook = type => lookOf(0, type === 'flame' ? 'flamer' : type);
const emptyFrames = {}, quadFrames = [], quadCrew = [], quadMuzzles = [];
function bakeEmpty() { // the same weapons with nobody at them: the man's own limbs are left out
  newTarget(84, 64, 42, 44);
  for (const type in PAD_POSE) for (let dir = 0; dir < DIRS; dir++) {
    const t = TEAMS[padLook(type)], own = new Set([t.coat, t.legs, t.skin, t.pack]);
    clearTarget();
    soldier(0, 0, dir / DIRS * 6.2832, PAD_POSE[type][0], padLook(type), (a, b, r0, r1, c) => { if (own.has(c) || (c === BOOT && r0 < .2) || (c === t.helmet && r0 > .2)) return; drawLimb(a, b, r0, r1, c); });
    castLimbs(); (emptyFrames[type] ||= []).push(cut(outline));
  }
}
function bakeQuad() { // four barrels on a turntable, a man in the seat and one who feeds it
  newTarget(120, 96, 60, 58);
  const PAINT = [150, 148, 92], DARK = [104, 104, 70], BRASS = [214, 168, 84], t = TEAMS[lookOf(0, 'rifle')];
  for (let d = 0; d < TANK_DIRS; d++) {
    const yaw = d / TANK_DIRS * 6.2832, P = (a, b, z) => [Math.cos(yaw) * a - Math.sin(yaw) * b, Math.sin(yaw) * a + Math.cos(yaw) * b, z], limb = (a, b, r0, r1, c) => capsule(P(...a), P(...b), r0, r1, () => c, 'solid');
    clearTarget();
    for (const [x, y] of [[1.3, 1.1], [1.3, -1.1], [-1.4, 1.1], [-1.4, -1.1]]) limb([0, 0, .3], [x, y, .1], .13, .15, DARK); // the cross it stands on
    slab(yaw, -.9, .5, -.7, .7, .28, .62, PAINT);
    for (const s of [-1, 1]) { slab(yaw, -.35, .4, s > 0 ? .55 : -.75, s > 0 ? .75 : -.55, .6, 1.75, PAINT); limb([-.15, s * .98, 1.05], [-.15, s * .98, 1.5], .22, .22, DARK); limb([-.15, s * .98, 1.62], [.05, s * .98, 1.62], .1, .1, BRASS); }
    quadMuzzles.push([]);
    for (const s of [-1, 1]) for (const z of [1.12, 1.62]) {
      limb([-.5, s * .36, z], [.55, s * .36, z + .06], .14, .14, STEEL); limb([.55, s * .36, z + .06], [2.35, s * .34, z + .26], .08, .065, STEEL); limb([2.3, s * .34, z + .25], [2.6, s * .34, z + .3], .11, .13, INKY);
      const m = project(...P(2.7, s * .34, z + .3)); quadMuzzles[d].push([Math.round(m.sx - OX), Math.round(m.sy - OY), m.d]);
    }
    for (const b of [-.24, 0, .24]) limb([.62, b, .75], [.58, b, 1.02], .12, .12, PAINT); // a low shield
    for (let a = -1; a < 2.4; a += .2) castShadow(...P(a, 0, 1.2), .3, 1, 0);
    quadFrames.push(cut(outline));
    clearTarget();
    const man = (x, y, low) => { limb([x, y, .75 - low], [x + .1, y, 1.45 - low], .28, .32, t.coat); limb([x + .12, y, 1.6 - low], [x + .14, y, 1.78 - low], .2, .21, t.skin); limb([x + .1, y, 1.92 - low], [x + .16, y, 1.92 - low], .3, .29, t.helmet); };
    man(-.95, 0, -.1); for (const s of [-1, 1]) limb([-.8, s * .3, 1.4], [-.35, s * .3, 1.35], .12, .1, t.coat);
    man(-.5, 1.6, .35); limb([-.45, 1.4, .95], [-.15, 1.1, 1.3], .12, .1, t.coat); limb([-.5, 1.75, .4], [-.3, 1.75, .2], .18, .14, t.legs);
    quadCrew.push(cut(outline));
  }
}
function gunMuzzle(kind, yaw, k = 0) { return kind === 'how' ? heavyMuzzles[tankDir(yaw)] : quadMuzzles[tankDir(yaw)]?.[k] || [0, -20, 0]; }

function drawPads(m, left, top) {
  for (const p of m.pads) {
    if (!p.type) continue;
    const q = project(p.x, p.y, 0), sx = Math.round(q.sx) - left, sy = Math.round(q.sy) - top;
    if (sx < -70 || sy < -30 || sx > VW + 70 || sy > VH + 70) continue;
    const put = (f, d = 0, dx = 0) => { drawShadow(f, sx, sy, left, top); drawBody(f, sx + dx, sy, q.d + d); }, manned = p.hp > 0;
    if (p.type === 'how') { put(heavyHulls[tankDir(p.face) * 2]); put(heavyGuns[tankDir(p.yaw)], .02, p.recoil > 0 ? -Math.round(Math.cos(p.yaw + .785) * 2) : 0); }
    else if (p.type === 'quad') { put(quadFrames[tankDir(p.yaw)], 0, p.recoil > 0 ? (Math.random() * 3 | 0) - 1 : 0); if (manned) put(quadCrew[tankDir(p.yaw)], .02); }
    else if (manned) put(soldierFrames[frameOf(padLook(p.type), dirOf(p), PAD_POSE[p.type][p.recoil > 0 || p.fired > 0 ? 1 : 0])]);
    else put(emptyFrames[p.type][dirOf(p)]);
  }
}

/* ---------- signs ---------- */
const PLUS = ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'];
function padSign(p, x, y, m) { // over a pit: a cross where a weapon can go, stripes for the level, what the crew has left
  const chosenOne = typeof padOpen === 'function' && padOpen() === p.k, blink = (clock * 3 | 0) % 2;
  if (!p.type) {
    const can = funds() >= GUNS.mg.price[0], lift = STILL || !can ? 0 : blink;
    for (const [grow, c] of [[1, INK], [0, can ? YELLOW : [WHITE][0]]]) PLUS.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') flat(x - 3 + i - grow, y - 12 + j - grow - lift, 1 + grow * 2, 1 + grow * 2, c); });
    return;
  }
  const up = p.type === 'how' ? 46 : 36;
  if (p.hp <= 0) { flat(x - 4, y - up - 6, 9, 13, blink ? RED : INK); flat(x - 1, y - up - 4, 3, 6, WHITE); flat(x - 1, y - up + 3, 3, 2, WHITE); return; }
  const w = p.level * 5 + 1; if (p.level > 3) levelSign(p, x, y - up, chosenOne ? WHITE : isOwn(p) ? YELLOW : PAL); else { flat(x - (w >> 1), y - up, w, 5, INK); for (let k = 0; k < p.level; k++) flat(x - (w >> 1) + 1 + k * 5, y - up + 1, 4, 3, chosenOne ? WHITE : isOwn(p) ? YELLOW : PAL); }
  const bar = (row, share, c) => { flat(x - 8, y - up + row, 17, 4, INK); flat(x - 7, y - up + row + 1, Math.round(15 * clamp(share, 0, 1)), 2, c); };
  if (p.hp < ZOMBIE.crew) bar(5, p.hp / ZOMBIE.crew, p.hp < ZOMBIE.crew * .4 ? RED : WHITE);
  if (p.type === 'mg' && p.heat > .45) bar(9, p.heat, p.hot && blink ? RED : AMBER);
  if (p.type === 'quad' && p.shot > .3) bar(9, 1 - p.shot / val(pitGun(p).load, p), WHITE);
}
function gateSign(g, x, y) {
  if (g.hp >= gateFull(g) * .97) return;
  const share = g.hp / gateFull(g), w = 26;
  flat(x - w / 2 - 1, y - 26, w + 2, 6, g.hp ? INK : (clock * 3 | 0) % 2 ? RED : INK); if (g.hp) flat(x - w / 2, y - 25, Math.ceil(w * share), 4, share < .35 ? RED : share < .7 ? AMBER : WHITE); else flat(x - w / 2, y - 25, w, 4, INK);
}
function graveSign(x, y, left, top) { // an arrow at the edge of the picture towards an open grave; nothing where it can be seen
  const p = project(x, y, 0), sx = p.sx - left, sy = p.sy - top;
  if (sx > 0 && sy > 0 && sx < VW && sy < VH) return;
  const px = Math.round(clamp(sx, 12, VW - 13)), py = Math.round(clamp(sy, 12, VH - 13)), a = Math.atan2(sy - py, sx - px), c = Math.cos(a), s = Math.sin(a);
  for (const [grow, tone] of [[2, INK], [0, RED]]) for (let r = -4 - grow; r <= 5 + grow; r += .5) { const half = (5 + grow - r) * .55; for (let w = -half; w <= half; w += .5) flat(Math.round(px + c * r - s * w), Math.round(py + s * r + c * w), 1, 1, tone); }
}
function padReach(p, type, level, left, top) { // the ground a weapon covers
  const g = type === p.type ? pitGun(p) : GUNS[type], r = val(g.range, { level }), arc = g.arc || Math.PI;
  for (let a = -arc; a <= arc; a += .5 / r) { const x = p.x + Math.cos(p.face + a) * r, y = p.y + Math.sin(p.face + a) * r; if (edgeOf(x, y) < .96) groundDot(x, y, YELLOW, left, top); if (g.least) groundDot(p.x + Math.cos(p.face + a) * g.least, p.y + Math.sin(p.face + a) * g.least, WHITE, left, top); }
  if (g.arc) for (const s of [-1, 1]) for (let q = 1.8; q < r; q += .5) groundDot(p.x + Math.cos(p.face + s * arc) * q, p.y + Math.sin(p.face + s * arc) * q, YELLOW, left, top);
}
Object.assign(MISSION_PLAY.zombie, {
  over(m, left, top) {
    for (const k of chart.lines ? m.open.slice(0, 1) : m.open) graveSign(chart.graves[k].x, chart.graves[k].y, left, top);
    const at = q => { const p = project(q.x, q.y, 0); return [Math.round(p.sx) - left, Math.round(p.sy) - top]; };
    for (const g of m.gates) gateSign(g, ...at(g));
    for (const p of m.pads) padSign(p, ...at(p), m);
  },
  mini(m) {
    const put = (q, c, r) => { const p = project(q.x, q.y, 0); mctx.fillStyle = c; mctx.fillRect((p.sx / MINI | 0) - r, (p.sy / MINI | 0) - r, r * 2 + 1, r * 2 + 1); };
    for (const p of m.pads) put(p, p.type ? p.hp > 0 ? '#ffd60a' : '#de4a3a' : '#1c1b19', 1);
    for (const g of m.gates) if (g.hp <= 0) put(g, '#de4a3a', 1);
    put({ x: coreAt()[0], y: coreAt()[1] }, '#f4f0e4', 2);
  },
});
{ // the weapons stay in the picture after the battle, when missions draw nothing more
  const plain = drawMissionGround;
  drawMissionGround = (left, top) => {
    if (!undead()) return plain(left, top);
    drawPads(battle.mission, left, top);
    const k = typeof padOpen === 'function' ? padOpen() : -1, p = battle.mission.pads[k];
    if (p?.type) padReach(p, p.type, p.level, left, top);
  };
}
