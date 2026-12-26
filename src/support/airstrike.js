// Air strikes: pay, pick a spot your side can see, and a few seconds later a plane drops a stick of bombs along a line.
// The spot is marked for both sides from the moment of the call, so whoever stands there has time to run.
// Rules, the computer's use of it and the picture are here; the button and the aiming are in airaim.js.
'use strict';
const AIR = {
  manpower: 120, fuel: 50,
  first: 120, wait: 90,            // seconds before the first call, and between two calls of one side
  fuse: 6,                         // seconds from the call to the first bomb
  bombs: 5, apart: 2.6, gap: .13,  // how many, how far apart on the line, seconds between two of them
  scatter: .5, off: 9,             // off: no bombs this close to the enemy's headquarters, where fresh squads arrive
  high: 10, fall: .8,              // the plane's height, seconds a bomb takes to come down (only the picture)
  react: [2.2, 5.6],                // how long the computer needs to notice a mark over its own squads
};
WEAPONS.bomb = { blast: 3, soft: 115, pierce: 230, wreck: 200, fear: 60, size: 1.7 };
LOUD.plane = [.5, .5]; LOUD.siren = [.3, 1];
RECIPES.plane = [2, () => { // a propeller engine coming closer, and lower in pitch once it is past
  const a = turning(), b = turning(), c = turning(), f = filter();
  return wave(4.6, t => { const near = Math.exp(-(((t - 2.3) / .85) ** 2)), k = 1.1 - .22 / (1 + Math.exp((2.3 - t) * 5)); return Math.tanh((a(92 * k) + b(138.5 * k) * .7 + c(277 * k) * .35) * near * 1.3 + f.push(hiss(), 500 + near * 1500).low * near * .9); });
}];
RECIPES.siren = [1, () => { const s = turning(), o = turning(); return wave(2.6, t => { const hz = 300 + 260 * Math.sin(Math.min(1, t / 2.6) * 3.1416); return (s(hz) + o(hz * 1.5) * .4) * Math.min(1, t / .2) * Math.min(1, (2.6 - t) / .5); }); }];
todo.push('plane', 'siren');

const air = () => battle.air || (battle.air = { list: [], ready: [AIR.first, AIR.first], look: [0, 0] }); // belongs to the battle, so a new one starts clean
const reachOf = AIR.apart * (AIR.bombs - 1) / 2; // from the middle of the line to its ends
const airWait = t => Math.max(0, air().ready[t] - battle.time);
function whyNoStrike(t) { // what stands in the way of calling at all
  return !callsOf(t).includes('air') ? '이 지휘관은 폭격을 부를 수 없습니다' : battle.lesson ? '튜토리얼에서는 폭격을 부를 수 없습니다' : airWait(t) > 0 ? `비행기가 ${Math.ceil(airWait(t))}초 뒤에 준비됩니다` : stock[t].manpower < AIR.manpower ? '인력이 모자랍니다' : stock[t].fuel < AIR.fuel ? '연료가 모자랍니다' : '';
}
function whyNotThere(t, x, y) {
  const [bx, by] = BASES[1 - t];
  return edgeOf(x, y) > .97 ? '전장 밖입니다' : Math.hypot(x - bx, y - by) < AIR.off ? '적 본부 근처에는 폭격할 수 없습니다' : !seen[t][cellAt(x, y)] ? '아군 시야 안에만 폭격할 수 있습니다' : '';
}
const flightTo = (t, x, y) => Math.atan2(y - BASES[t][1], x - BASES[t][0]); // the plane comes from its own side
function callStrike(t, x, y, yaw = flightTo(t, x, y)) {
  if (whyNoStrike(t) || whyNotThere(t, x, y)) return false;
  stock[t].manpower -= AIR.manpower; stock[t].fuel -= AIR.fuel; air().ready[t] = battle.time + AIR.wait;
  air().list.push({ team: t, x, y, yaw, left: AIR.fuse, dropped: 0, felled: [], heard: false, warned: new Map(), marks: Array.from({ length: AIR.bombs }, (_, k) => bombAt(x, y, yaw, k, AIR.scatter)) });
  if (t !== me) { hear('siren'); tell('적 폭격기가 옵니다. 붉은 표시에서 벗어나세요'); }
  return true;
}
function bombAt(x, y, yaw, k, loose = 0) {
  const r = k * AIR.apart - reachOf;
  return [x + Math.cos(yaw) * r + (Math.random() - .5) * 2 * loose, y + Math.sin(yaw) * r + (Math.random() - .5) * 2 * loose];
}
function gapToLine(a, x, y) { // distance to the line of bombs, and where along it and to which side
  const dx = x - a.x, dy = y - a.y, c = Math.cos(a.yaw), s = Math.sin(a.yaw), along = dx * c + dy * s, aside = dy * c - dx * s;
  return { d: Math.hypot(Math.max(0, Math.abs(along) - reachOf), aside), along, aside };
}
const inZone = (a, s) => (s.inside ? gapToLine(a, ...Object.values(middle(s.inside))).d < WEAPONS.bomb.blast : s.men.some(m => gapToLine(a, m.x, m.y).d < WEAPONS.bomb.blast + .3));

function stepStrikes(dt) {
  const list = air().list;
  for (const a of list) {
    a.left -= dt;
    if (!a.heard && a.left < 2.3) { a.heard = true; hear('plane', a.x, a.y); hear('whistle', a.x, a.y, { late: 1.35, loud: 1.6 }); }
    if (a.left > .4) dodge(a, dt);
    while (a.dropped < AIR.bombs && a.left <= -a.dropped * AIR.gap) {
      const [x, y] = a.marks[a.dropped++];
      burst({ x, y, team: a.team, w: WEAPONS.bomb });
      shakeFrom(x, y, .7);
      const flat = things.filter(t => t.crush && !t.stage && (t.tree ? Math.hypot(middle(t).x - x, middle(t).y - y) < 1.8 : gapTo(t, x, y) < .8));
      a.felled.push(...flat);
      if (flat.length) hear('snap', x, y);
    }
    const t = a.felled.pop(); // one a step: each redraws a corner of the map
    if (t && !t.stage) setStage(t, 1); // the blast itself may have broken it already
  }
  if (list.length && list[0].left < -4) list.shift();
}

/* ---------- the computer ---------- */
function dodge(a, dt) { // squads of the computer run from a mark, once they have noticed it; the player's have to be told
  const t = 1 - a.team;
  if (!robots[t] && !battle.watch) return;
  for (const s of squads) {
    if (s.team !== t || !s.men.length || s.riding || s.state === 'retreat' || !inZone(a, s)) continue;
    if (!a.warned.has(s)) a.warned.set(s, AIR.react[0] + Math.random() * (AIR.react[1] - AIR.react[0]));
    const wait = a.warned.get(s) - dt;
    a.warned.set(s, wait);
    if (wait > 0 || wait < -50) continue;
    a.warned.set(s, -99); // one order is enough
    const g = gapToLine(a, s.x, s.y), side = g.aside < 0 ? -1 : 1, out = WEAPONS.bomb.blast + 2.5, r = clamp(g.along, -reachOf, reachOf), c = Math.cos(a.yaw), n = Math.sin(a.yaw);
    const [x, y] = freeNear(clamp(a.x + c * r - n * out * side, -33, 33), clamp(a.y + n * r + c * out * side, -33, 33), gridOf(s.type));
    s.target = null; s.siege = null;
    sendTo(s, x, y, s.face, false);
    s.think = Math.max(s.think, a.left + 1.2); // no other ideas until the bombs are down
  }
}
const bombWorth = o => o.convoy ? 0 : priceOf(o.type) / 220 * (armored(o) ? healthOf(o) * .6 : o.men.length / o.size) * (o.state === 'hold' ? 1 : .3) * (mood(o) ? 1.25 : 1);
function robotStrike(t, own, foes, dt) { // worth it for two squads close together, or one dug in with something costly
  const a = air();
  if ((a.look[t] -= dt) > 0) return;
  a.look[t] = 1.5 + Math.random() * 1.5;
  const style = styleOf(t);
  if (own.length < 3 || whyNoStrike(t) || savesUp(t, AIR.fuel)) return;
  const near = foes.filter(o => !o.ghost);
  let best = null, top = 1.45 * style.calls;
  for (const o of near) {
    if (o.state !== 'hold' || whyNotThere(t, o.x, o.y)) continue;
    const others = near.filter(q => q !== o && Math.hypot(q.x - o.x, q.y - o.y) < reachOf * 2);
    for (const yaw of [flightTo(t, o.x, o.y), ...others.map(q => angleTo(o, q))]) {
      const mate = others.find(q => angleTo(o, q) === yaw), x = mate ? (o.x + mate.x) / 2 : o.x, y = mate ? (o.y + mate.y) / 2 : o.y, line = { x, y, yaw };
      if (mate && whyNotThere(t, x, y)) continue;
      const v = near.reduce((n, q) => n + (inZone(line, q) ? bombWorth(q) : 0), 0);
      if (v > top) { top = v; best = line; }
    }
  }
  if (best && callStrike(t, best.x, best.y, best.yaw)) a.ready[t] += Math.random() * 30; // a person would not call again on the very second either
}

/* ---------- the picture ---------- */
const planeFrames = [], PLANE_DIRS = 32;
function planeFrame(team, yaw) { // drawn the first time a plane flies this way
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = team * PLANE_DIRS + d;
  if (planeFrames[k]) return planeFrames[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], { body, band } = TANK_PAINT[team];
  newTarget(140, 110, 70, 60); clearTarget();
  slab(a, -.55, .95, -4.3, 4.3, .75, .95, body);
  for (const s of [-1, 1]) { slab(a, -.5, .9, s > 0 ? 2.6 : -3.3, s > 0 ? 3.3 : -2.6, .8, 1, band); capsule(P(.7, s * 1.45, .85), P(1.5, s * 1.45, .85), .36, .3, () => body, 'solid'); capsule(P(1.55, s * 1.45, .85), P(1.6, s * 1.45, .85), .34, .3, () => STEEL, 'solid'); }
  capsule(P(-3.3, 0, 1.15), P(-.6, 0, 1), .22, .46, () => body, 'solid'); capsule(P(-.6, 0, 1), P(2.1, 0, .95), .46, .34, () => body, 'solid');
  capsule(P(.55, 0, 1.38), P(1.15, 0, 1.28), .26, .22, () => [150, 190, 206], 'solid');
  slab(a, -3.5, -2.8, -1.5, 1.5, 1.15, 1.28, body); slab(a, -3.55, -2.85, -.09, .09, 1.2, 2.3, band);
  planeFrames[k] = cut(outline);
  useTarget(field);
  return planeFrames[k];
}
function drawZone(a, color, left, top) { // the ground the bombs will reach, over everything so that no house hides it
  const c = Math.cos(a.yaw), n = Math.sin(a.yaw), wide = WEAPONS.bomb.blast, put = (f, s) => { const p = project(a.x + c * f - n * s, a.y + n * f + c * s, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); };
  for (let r = -reachOf; r <= reachOf; r += .22) { put(r, wide); put(r, -wide); }
  for (let k = -1.571; k <= 1.571; k += .07) { put(reachOf + Math.cos(k) * wide, Math.sin(k) * wide); put(-reachOf - Math.cos(k) * wide, Math.sin(k) * wide); }
  for (let k = 0; k < AIR.bombs; k++) marker(...bombAt(a.x, a.y, a.yaw, k), color, left, top);
  for (const s of [-1, 1]) for (let r = 0; r < 1.3; r += .16) put(reachOf + wide + 1.6 - r, s * r); // which way the plane goes
}
function drawStrikes(left, top) {
  for (const a of air().list) {
    const c = Math.cos(a.yaw), n = Math.sin(a.yaw), v = AIR.apart / AIR.gap;
    if (a.left > 0) {
      if (STILL || a.left > 3 || (clock * 6 | 0) % 2) drawZone(a, a.team !== me ? RED : YELLOW, left, top);
      const p = project(a.x + WEAPONS.bomb.blast, a.y + WEAPONS.bomb.blast, 0), x = Math.round(p.sx) - left - 16, y = Math.round(p.sy) - top + 22; // below the mark, clear of the squads' badges
      flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * a.left / AIR.fuse), 4, a.team !== me ? RED : YELLOW);
    }
    const r = 7 - reachOf - v * a.left; // just past the first bomb when that one lands
    if (Math.abs(r) < 62) {
      const f = planeFrame(a.team, a.yaw), x = a.x + c * r, y = a.y + n * r, p = project(x, y, AIR.high), g = project(x + SHADOW_X * AIR.high, y + SHADOW_Y * AIR.high, 0);
      drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top);
      drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d + 30); // nothing on the ground is as high
    }
    a.marks.forEach(([x, y], k) => { // bombs on their way down
      const t = a.left + k * AIR.gap;
      if (t <= 0 || t > AIR.fall) return;
      const q = 1 - t / AIR.fall, p = project(x - c * 7 * (1 - q), y - n * 7 * (1 - q), AIR.high * (1 - q * q)), e = project(x - c * 7 * (.93 - q), y - n * 7 * (.93 - q), AIR.high * (1 - (q + .07) ** 2));
      for (let j = 0; j < 3; j++) flat(Math.round(lerp(p.sx, e.sx, j / 2)) - left - 1, Math.round(lerp(p.sy, e.sy, j / 2)) - top - 1, 3, 3, INK);
    });
  }
}
function drawMiniStrikes() { // on the small map, so that a call out of sight can be found
  for (const a of air().list) {
    if (a.left < 0 || (!STILL && (clock * 4 | 0) % 2)) continue;
    const p = project(a.x, a.y, 0), x = p.sx / MINI | 0, y = p.sy / MINI | 0;
    for (const [grow, color] of [[1, '#1c1b19'], [0, a.team !== me ? '#de4a3a' : '#ffd60a']]) { mctx.fillStyle = color; mctx.fillRect(x - 7 - grow, y - 1 - grow, 15 + grow * 2, 3 + grow * 2); mctx.fillRect(x - 1 - grow, y - 7 - grow, 3 + grow * 2, 15 + grow * 2); }
  }
}
