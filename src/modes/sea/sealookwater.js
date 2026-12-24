// How the sea battle looks: ships going down, the water and the signs. The bodies of the ships are in sealook.js.
'use strict';
/* ---------- going down ---------- */
const halves = new WeakMap(), halfOf = (k, n) => { let h = halves.get(k); if (!h) halves.set(k, h = [{}, {}]); return h[n]; }; // what the pictures of a sinking ship are kept under
function drawSinking(k, left, top) {
  const h = SHIPS[k.type], age = battle.time - k.at, q = Math.min(1.15, age / k.long), stays = wreckStays(k), high = bodyOf(k.type).high, e = v => ease(clamp(v, 0, 1)), flag = k.flag, ends = [];
  const floor = v => stays ? Math.max(v, -high * .42) : v, start = k.dive ? -1.1 : -.15;
  if (k.how === 'break' || k.how === 'boom') { // the two halves tilt towards the break
    const a = h.long / 2, sharp = (k.how === 'boom' ? .95 : .75) * (stays ? .4 : 1), tip = sharp * e(q * 1.7), up = floor(start - e(q * 1.1 - .1) * h.long * .3 - q * .3);
    for (const [from, to, way] of [[k.cut, a, -1], [-a, k.cut, 1]]) { const mid = (from + to) / 2, half = (to - from) / 2; ends.push({ from, to, mid, trim: way * tip, roll: k.side * q * .25, up: up + Math.sin(tip) * half * .35, off: mid * (1 + e(q * 2) * .1) }); }
  } else {
    const roll = k.how === 'roll' ? k.roll + (k.side * 2.95 - k.roll) * e(q * 1.35) : k.roll + k.side * q * .2, way = k.how === 'bow' ? 1 : k.how === 'stern' ? -1 : 0;
    const trim = k.trim + way * e(q * 1.25) * (stays ? .2 : h.long > 9 ? .8 : 1), up = floor(k.how === 'settle' ? start - e(q) * (high + .6) : k.how === 'roll' ? start - Math.max(0, q - .45) * 4.4 : start + Math.sin(Math.abs(trim)) * h.long * .16 - e(q * 1.15 - .15) * (h.long * .5 + 1.4));
    ends.push({ from: -99, to: 99, mid: 0, trim, roll, up, off: 0, whole: true });
  }
  for (const [n, d] of ends.entries()) {
    const o = halfOf(k, n), x = k.x + Math.cos(k.yaw) * d.off, y = k.y + Math.sin(k.yaw) * d.off, p = project(x, y, 0);
    const f = tornView(o, () => tornBody(k.type, k.holes, d.from, d.to, d.mid), 'gone', k.type, flag, k.yaw, d.roll, d.trim, d.up);
    drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d);
    h.guns.forEach((g, i) => { // the turrets go down with her, and fall off when she turns over
      if (g[0] < d.from || g[0] >= d.to || Math.abs(d.roll) > 1.2) return;
      const [gx, gy, z] = onDeck({ x, y, yaw: k.yaw }, g[0] - d.mid, g[4] || 0, SEATS[k.type][i], d.roll, d.trim, d.up), t = project(gx, gy, z);
      if (z > -.1) drawBody(seaView(g[3], 2, k.yaw + k.guns[i]), Math.round(t.sx) - left, Math.round(t.sy) - top, t.d + .03);
    });
    if (q < .8 && !k.dive) plume(x, y, Math.max(.3, 1 + d.up), 1 - q * .8, true, n * 31 + 7, left, top);
  }
  if (q < 1.1) for (let n = 0; n < 26 + h.long * 7; n++) { // water boiling over her
    const a = hash(n, 5) * 6.283, r = Math.sqrt(hash(n, 6)), t = STILL ? .5 : (battle.time * .8 + hash(n, 7)) % 1, f = (hash(n, 8) - .5) * h.long * (1 - q * .3), g = project(k.x + Math.cos(k.yaw) * f + Math.cos(a) * r * (.6 + h.wide * .6), k.y + Math.sin(k.yaw) * f + Math.sin(a) * r * (.6 + h.wide * .6), 0);
    if (t < .25 + q * .6) foam(g.sx - left, g.sy - top, t < .3 ? 7 : 4);
  }
}

/* ---------- on the water ---------- */
function foam(x, y, v) { onWater(x | 0, y | 0, left0, top0, v > 5 ? 3 : v > 4 ? 2 : 1); } // v: 4 faint to 7 white; the tables are in ambient.js
let left0 = 0, top0 = 0;
const FOAM = [rgb(236, 246, 240), rgb(188, 220, 220), rgb(136, 186, 194)], OIL = [.42, .4, .5];
const wakeTrails = new WeakMap();
function drawWake(m, left, top) {
  const h = SHIPS[m.squad.type], under = diving(m), v = Math.abs(m.sea.v);
  let t = wakeTrails.get(m); if (!t) wakeTrails.set(m, t = { list: [], next: 0 });
  if (t.next <= battle.time || t.next > battle.time + 1) { t.next = battle.time + .16; if (v > .3) t.list.push([m.x - Math.cos(m.yaw) * h.long * .42, m.y - Math.sin(m.yaw) * h.long * .42, battle.time, m.yaw, v / h.speed]); }
  while (t.list.length && battle.time - t.list[0][2] > 5.5) t.list.shift();
  const strong = under ? .25 : 1;
  for (const [n, [x, y, at, yaw, k]] of t.list.entries()) {
    const age = (battle.time - at) / 5.5, w = h.wide * .3 + age * h.long * .28 * k;
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      if (hash(n * 3 + j + (at * 7 | 0), s + 9) > (1 - age) * strong * (.5 + k * .5)) continue;
      const r = w * (s * (1 - j * .1)), p = project(x - Math.sin(yaw) * r + (hash(at * 9 | 0, j) - .5) * .4, y + Math.cos(yaw) * r + (hash(at * 9 | 0, j + 4) - .5) * .4, 0);
      foam(p.sx - left, p.sy - top, age < .3 ? 6 : 4); if (age < .5) foam(p.sx - left + 1, p.sy - top, 4);
    }
    if (age < .35 && !under) for (let j = 0; j < 5; j++) { const r = (hash(at * 5 | 0, j) - .5) * h.wide * .8, p = project(x - Math.sin(yaw) * r, y + Math.cos(yaw) * r, 0); if (hash(j, at * 11 | 0) > age * 2) foam(p.sx - left, p.sy - top, 6); }
  }
  if (v > .4 && !under) for (let n = 0; n < 16 * h.wide; n++) { // the bow wave
    const a = hash(n, 2), s = n % 2 ? 1 : -1, back = a * h.long * .42, w = h.wide * (.12 + Math.min(.5, a * 1.1)) + a * .25, f = h.long * .5 - back, p = project(m.x + Math.cos(m.yaw) * f - Math.sin(m.yaw) * w * s, m.y + Math.sin(m.yaw) * f + Math.cos(m.yaw) * w * s, 0);
    if (hash(n, STILL ? 1 : battle.time * 9 | 0) < v / h.speed * (1 - a * .6)) { foam(p.sx - left, p.sy - top, 7); foam(p.sx - left + 1, p.sy - top, 5); }
  }
}
function drawSea(left, top) { // before the ships
  if (!atSea()) return;
  const w = sea(); left0 = left; top0 = top;
  for (const g of w.slicks) {
    const age = battle.time - g.at, r = g.r * Math.min(1, .35 + age * .25), p = project(g.x, g.y, 0), fade = Math.min(1, (g.lasts - age) / 6);
    for (let y = -Math.ceil(r * 5); y <= r * 5; y++) for (let x = -Math.ceil(r * 10); x <= r * 10; x++) {
      const X = Math.round(p.sx) + x - left, Y = Math.round(p.sy) + y - top; if (X < 0 || Y < 0 || X >= VW || Y >= VH) continue;
      const i = (Y + top) * MAP_W + X + left; if (map.kinds[i] !== KIND_WATER || map.covered[i]) continue;
      const d = Math.hypot(x / 10, y / 5) / r + (noise((X + left) * .16, (Y + top) * .3) - .5) * .7; if (d > fade) continue;
      shadeAt(Y * VW + X, d > .8 ? .8 : OIL[0], d > .8 ? .84 : OIL[1], d > .8 ? .9 : OIL[2]);
    }
  }
  for (const m of men) if (m.ship && shown(m.squad)) drawWake(m, left, top);
  for (const t of w.torpedoes) if (t.team === me || allSeen() || shownAt(t.x, t.y)) {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), gone = (NAVY.torpedo.range / NAVY.torpedo.speed - t.left) * NAVY.torpedo.speed;
    for (let k = 0; k < 44; k++) { const r = k * .12; if (r > gone) break; if (hash(k, (t.x + t.y) * 6 | 0) < k / 50) continue; const p = project(t.x - c * r + (hash(k, 3) - .5) * .02 * k, t.y - s * r + (hash(k, 4) - .5) * .02 * k, 0), X = p.sx - left | 0, Y = p.sy - top | 0; flatWater(X, Y, FOAM[k < 12 ? 0 : k < 28 ? 1 : 2]); if (k < 20) flatWater(X + 1, Y, FOAM[1]); }
    for (let k = 0; k < 7; k++) { const p = project(t.x + c * k * .08, t.y + s * k * .08, 0); dot(p.sx - left, p.sy - top, p.d + .4, k > 5 ? RED : INK); dot(p.sx - left, p.sy - top - 1, p.d + .4, INK); }
  }
  for (const n of w.mines) {
    if (!allSeen() && !shownAt(n.x, n.y)) continue;
    const p = project(n.x, n.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top + (STILL ? 0 : Math.round(Math.sin(battle.time * 2 + n.k) * .8)), put = (i, j, c) => dot(x + i, y + j, p.d + .7, c);
    for (let j = -6; j <= 0; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, (j + 2.6) * 1.05) < 3.9) put(i, j, i + j < -5 ? SMOKE[2] : i + j < -1 ? SMOKE[3] : INK);
    for (const [i, j] of [[-4, -6], [0, -8], [4, -6], [-5, -3], [5, -3]]) { put(i, j, RED); }
    for (let a = 0; a < 6.283; a += .4) foam(x + Math.cos(a) * 6, y + 1 + Math.sin(a) * 2.4, 4);
  }
  for (const b of w.boats) {
    if (battle.time < b.at || !allSeen() && b.team !== me && !shownAt(b.x, b.y)) continue;
    const p = project(b.x, b.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top + (STILL ? 0 : Math.round(Math.sin(battle.time * 2.2 + b.yaw))), put = (i, j, c) => dot(x + i, y + j, p.d + .6, c), late = NAVY.boats.lasts - (battle.time - b.at) < 10 && (battle.time * 3 | 0) % 2;
    for (let i = -7; i <= 7; i++) { const e = Math.abs(i) > 5; if (!e) put(i, 1, INK); for (let j = e ? -2 : -1; j < 1; j++) put(i, j, i === -7 || i === 7 ? INK : j < 0 ? WHITE : AMBER); }
    for (const i of [-3, 0, 3]) { put(i, -3, FLAG[b.team]); put(i + 1, -3, FLAG[b.team]); put(i, -2, FLAG[b.team]); put(i + 1, -2, INK); put(i, -4, WHITE); put(i + 1, -4, WHITE); }
    if (!late) for (let a = 0; a < 6.283; a += .3) foam(x + Math.cos(a) * 11, y + Math.sin(a) * 5, 5);
  }
  for (const k of w.sinking) if (allSeen() || k.team === me || shownAt(k.x, k.y)) drawSinking(k, left, top);
  for (const f of w.forts) {
    const p = project(f.x - Math.cos(f.yaw) * (f.kick > 0 ? .15 : 0), f.y - Math.sin(f.yaw) * (f.kick > 0 ? .15 : 0), .35), own = POINTS[f.point].owner;
    drawBody(seaView('shore', f.hp <= 0 ? 2 : own === NONE ? 0 : flagOf(own), f.yaw), Math.round(p.sx) - left, Math.round(p.sy) - top, p.d + .1);
  }
}
function flatWater(x, y, c) { if (x < 0 || y < 0 || x >= VW || y >= VH) return; const i = (y + top0) * MAP_W + x + left0; if (map.kinds[i] === KIND_WATER && !map.covered[i] && !underTree(i)) view[y * VW + x] = c; }
function plume(x, y, z, thick, flame, seed, left, top) { // smoke from a fire or a funnel
  const g = project(x, y, z), n = Math.round((flame ? 42 : 14) * thick), high = flame ? 40 : 20;
  for (let k = 0; k < n; k++) {
    const t = ((STILL ? 3 : battle.time) * (flame ? .42 : .5) + hash(k, seed)) % 1, w = (flame ? 3 : 1) + t * (flame ? 10 : 6), X = g.sx - left + (hash(k, seed + 1) - .5) * w + t * (flame ? 10 : 8), Y = g.sy - top - t * high;
    const c = flame && t < .16 ? FLASH[t < .06 ? 0 : 1 + k % 2] : SMOKE[flame ? clamp(3 - Math.floor(t * 2.7), 1, 3) : k % 2 ? 2 : 1], big = flame || t > .4 ? 2 : 1;
    for (let j = 0; j < big; j++) for (let i = 0; i < big; i++) dot(X + i, Y + j, g.d + 3, c);
  }
}
function drawSeaFire(left, top) { // after the ships: smoke, burning oil, shells and the water they throw up
  if (!atSea()) return;
  const w = sea(); left0 = left; top0 = top;
  for (const m of men) {
    if (!m.ship || !shown(m.squad) || diving(m)) continue;
    const q = m.sea, [roll, trim, up] = poseOf(m), share = m.hp / m.max, h = SHIPS[m.squad.type], fire = q.fire > 0, n = fire ? Math.min(3, 1 + (q.fire * 2.5 | 0)) : share < .35 ? 1 : 0;
    for (let k = 0; k < n; k++) { const at = q.holes[q.holes.length - 1 - k * 2] || [(k - 1) * h.long * .2, 0], [x, y, z] = onDeck(m, at[0], at[1] * .6, .8, roll, trim, up); plume(x, y, z, fire ? .45 + q.fire * .6 : .5, fire, k * 17 + m.squad.id, left, top); }
    if (Math.abs(q.v) > .3 && h.long > 5) { const [x, y, z] = onDeck(m, h.long > 12 ? -.45 : -.2, 0, bodyOf(m.squad.type).high * .62, roll, trim, up); plume(x, y, z, .8, false, m.squad.id, left, top); }
  }
  for (const g of w.slicks) if (g.fire && (allSeen() || shownAt(g.x, g.y))) {
    const age = battle.time - g.at, r = g.r * Math.min(1, .3 + age * .3) * .8, fade = Math.min(1, (g.lasts - age) / 7), n = g.r * g.r * 7 * fade;
    for (let k = 0; k < n; k++) { // tongues of flame, each with a bright foot
      const a = hash(k, 71) * 6.283, d = Math.sqrt(hash(k, 72)) * r, p = project(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, 0), t = ((STILL ? 1 : battle.time * .9) + hash(k, 73)) % 1, h = Math.round((3 + 6 * hash(k, 74)) * Math.sin(t * 3.1416) * (1.25 - d / r * .6)), X = p.sx - left | 0, Y = p.sy - top | 0;
      for (let j = 0; j <= h; j++) { const w = j < h * .5 ? 1 : 0, sway = j > h * .6 ? 1 : 0, c = FLASH[j < h * .3 ? 0 : j < h * .7 ? 1 : 2]; for (let i = -w; i <= w; i++) dot(X + i + sway, Y - j, p.d + .5 + j * .01, i && c === FLASH[0] ? FLASH[1] : c); }
    }
    for (let k = 0; k < Math.ceil(g.r / 1.6); k++) { const a = k * 2.4; plume(g.x + Math.cos(a) * r * .5, g.y + Math.sin(a) * r * .5, .4, fade * .8, true, k * 13 + 3, left, top); }
  }
  for (const r of w.rigs) if (r.hp <= 0) plume(r.x - .4, r.y - .4, 2, r.back > NAVY.rig.back - NAVY.rig.burn ? 1.4 : .5, r.back > NAVY.rig.back - NAVY.rig.burn, 5, left, top);
    else if (r.hp < NAVY.rig.hp * .7) plume(r.x + .6, r.y, 2.4, .6, true, 5, left, top);
  for (const f of w.forts) if (f.hp <= 0) plume(f.x, f.y, .6, .7, f.down > NAVY.fort.down - 15, 9, left, top);
  for (const b of w.shells) {
    if (b.age < 0) continue;
    const q = b.age / b.flight, x = lerp(b.x0, b.x, q), y = lerp(b.y0, b.y, q); if (b.team !== me && !allSeen() && !shownAt(x, y)) continue;
    const z = k => lerp(b.z0, 0, k) + Math.sin(k * 3.1416) * b.high, p = project(x, y, z(q)), o = project(lerp(b.x0, b.x, q - .035), lerp(b.y0, b.y, q - .035), z(Math.max(0, q - .035))), wide = b.size + 1;
    for (let k = 0; k < 5; k++) flat(Math.round(lerp(p.sx, o.sx, k / 4)) - left, Math.round(lerp(p.sy, o.sy, k / 4)) - top, wide, k ? 1 : 2, k < 2 ? INK : FLASH[k < 4 ? 1 : 2]);
    if (b.age < .09) { const g = project(b.x0, b.y0, b.z0), a = Math.atan2(b.y - b.y0, b.x - b.x0), e = project(b.x0 + Math.cos(a), b.y0 + Math.sin(a), b.z0), dx = (e.sx - g.sx) / 10, dy = (e.sy - g.sy) / 10, n = [26, 44, 90][b.size], l = [8, 12, 22][b.size]; for (let k = 0; k < n; k++) { const r = hash(k, 3) * l, s = (hash(k, 5) - .5) * r * .7; dot(g.sx - left + dx * r - dy * s, g.sy - top + dy * r + dx * s, g.d + 3, FLASH[r > l * .65 ? 2 : r > l * .3 ? 1 : 0]); } }
  }
  for (const p of w.splashes) {
    if (p.age < 0 || !allSeen() && !shownAt(p.x, p.y)) continue;
    const g = project(p.x, p.y, 0), t = p.age / 1.5, high = p.size * 21, n = p.size * 46;
    for (let k = 0; k < n; k++) { // a column that rises, hangs and falls apart
      const u = hash(k, p.seed), r = (hash(k, p.seed + 1) - .5) * (3 + t * 9) * p.size * (.5 + u * .7), late = p.age * (1.7 + u), z = high * u * 4 * Math.max(0, late / 2.4 * (1 - late / 2.4)) * 1.1; if (late > 2.4) continue;
      const X = g.sx - left + r, Y = g.sy - top - z; dot(X, Y, g.d + 1.5, FOAM[k % 3 ? 0 : 1]); dot(X, Y + 1, g.d + 1.5, FOAM[k % 2]); dot(X + 1, Y, g.d + 1.5, FOAM[1]);
    }
    for (let a = 0; a < 6.283; a += .16) if (hash(a * 20 | 0, p.seed) > t * .8) foam(g.sx - left + Math.cos(a) * (4 + t * 16) * p.size, g.sy - top + Math.sin(a) * (2 + t * 8) * p.size, 6);
  }
}
const BANKS = []; // one thick cloud drawn beforehand: how white each pixel becomes, 0 to 4
function bankPicture(k) {
  if (BANKS[k]) return BANKS[k];
  const w = 128, h = 76, a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) + (noise(x * .09 + k * 20, y * .16 + k * 9) - .5) * .7 + (noise(x * .25, y * .4 + k * 5) - .5) * .25;
    a[y * w + x] = clamp(Math.floor((1 - d) * 5.5 + (bayerAt(x, y) - .5) * .9), 0, 4);
  }
  return BANKS[k] = { w, h, a };
}
const bankMix = [null, null]; // by day, by night: for each thickness and colour, how it looks through the fog
function mixOf(night) {
  const pale = night ? [104, 112, 142] : [214, 222, 222], t = new Uint8Array(5 * 768);
  for (let v = 0; v < 5; v++) for (let c = 0; c < 3; c++) for (let q = 0; q < 256; q++) t[v * 768 + c * 256 + q] = lerp(q, pale[c], v * .15);
  return bankMix[night] = t;
}
function drawFogBank(c, left, top) { // from drawSmoke() in support.js; the sea and the ships still show faintly through it
  const { w, h, a } = bankPicture(c.k), p = project(c.x, c.y, .6), k = c.r / 5.2, x0 = Math.round(p.sx - w / 2 * k) - left, y0 = Math.round(p.sy - h / 2 * k) - top, W1 = Math.round(w * k), H1 = Math.round(h * k), night = battle.sky?.night ? 1 : 0, mix = bankMix[night] || mixOf(night);
  const cols = Int32Array.from({ length: Math.max(0, W1) }, (_, x) => x / k | 0);
  for (let y = Math.max(0, -y0); y < H1 && y + y0 < VH; y++) for (let x = Math.max(0, -x0), row = (y / k | 0) * w; x < W1 && x + x0 < VW; x++) {
    const v = a[row + cols[x]]; if (!v) continue;
    const i = (y + y0) * VW + x + x0; if (vz[i] < -1e8) continue;
    const q = view[i], n = v * 768; view[i] = 0xff000000 | mix[n + (q & 255)] | mix[n + 256 + (q >> 8 & 255)] << 8 | mix[n + 512 + (q >> 16 & 255)] << 16;
  }
}

/* ---------- signs ---------- */
function drawShipSigns(s, left, top) { // the outline of a chosen ship, how far she shoots, and where she is going
  const m = s.men[0], h = SHIPS[s.type], c = Math.cos(m.yaw), n = Math.sin(m.yaw), a0 = h.long / 2 + .5, b0 = h.wide / 2 + .5;
  for (let a = 0; a < 6.283; a += .5 / (h.long + 4)) { const f = Math.cos(a) * a0, b = Math.sin(a) * b0; groundDot(m.x + c * f - n * b, m.y + n * f + c * b, WHITE, left, top); }
  if (picked.size === 1) for (let a = 0, r = s.type === 'flattop' ? WINGS.reach : h.guns.length ? armsOf(s).range : NAVY.torpedo.range; a < 6.283; a += .04) { const x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (edgeOf(x, y) < .97) groundDot(x, y, YELLOW, left, top); }
  if (m.moving && m.goal) marker(m.goal[0], m.goal[1], WHITE, left, top);
}
const HULL_BADGE = { boat: [3, 7, [[5, 2]]], sub: [2, 9, [[6, 2]]], destroyer: [2, 9, [[4, 1], [8, 1]]], cruiser: [1, 11, [[3, 2], [6, 3], [9, 2]]], battleship: [1, 11, [[3, 3], [5, 5], [6, 5], [9, 3]]], flattop: [0, 13, [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 4], [8, 4], [9, 1], [10, 1], [11, 1], [12, 1]]], lander: [3, 7, [[3, 3], [9, 2]]] };
function drawShipBadge(s, x, y) {
  const [at, wide, towers] = HULL_BADGE[s.type];
  flat(x + at, y + 5, wide, 1, INK); flat(x + at + 1, y + 6, wide - 2, 1, INK);
  for (const [i, h] of towers) flat(x + i, y + 5 - Math.min(4, h), 1, Math.min(4, h), INK);
  if (s.type === 'sub') for (let i = 1; i < 12; i += 2) flat(x + i, y + 7, 1, 1, INK);
  if (waterIn(s.men[0]) > .08) flat(x - 1, y + 16, 15, 3, INK), flat(x, y + 17, Math.round(13 * clamp(waterIn(s.men[0]) / NAVY.drown, 0, 1)), 1, rgb(104, 190, 226)); // how full of water she is
}
