// The battlefield: a village, a stream with a bridge and a ford, fields, hedges and cover.
// The ground and every thing standing on it are drawn once and kept apart, so a thing can change
// (a house collapses, a hedge is run over) and only its own part of the picture is put together again. World units: x runs down-right on screen, y runs down-left.
'use strict';
const HALF = 36, MAP_W = 968, MAP_H = 520, MAP_OX = 484, MAP_OY = 262;
const STONE = [216, 206, 184], SLATE = [120, 112, 110], TILE = [168, 96, 70], DARK = [44, 40, 50];
const PLASTER = [226, 208, 176], SAND = [224, 202, 152], WOOD = [138, 104, 72], HAY = [214, 178, 92], RUBBLE = [172, 160, 146];
const WATER_TONES = [[34, 102, 108], [44, 122, 120], [62, 146, 134], [94, 172, 150]];
const BANK_TONES = [[166, 154, 126], [184, 172, 142], [200, 188, 158], [214, 204, 176]];
const ROAD_TONES = [[158, 134, 100], [174, 150, 112], [188, 164, 124], [200, 178, 138]];
const SOIL_TONES = [[74, 58, 56], [96, 76, 62], [120, 96, 72], [146, 120, 88]];
const WHEAT_TONES = [[150, 122, 58], [176, 146, 68], [198, 168, 82], [214, 186, 100]];

const streamX = y => 7 + Math.sin(y * .13) * 3.2 + Math.sin(y * .31 + 1) * .8;
const streamHalf = y => 2.1 + (noise(y * .3 + 9, 3) - .5) * .9;
const roadY = x => Math.sin(x * .09 + .5) * 2.4 - 1;
const laneX = y => -14 + Math.sin(y * .1) * 2;
const BRIDGE_Y = roadY(7), BRIDGE_HALF = 1.7, FORDS = [21, -22];
const WHEAT = [[17, 7, 31, 19], [-33, -30, -23, -17]];
const CRATERS = [[1, -12, 1.9], [13, -7, 1.5], [15, 3.6, 1.3], [-4, 10, 1.7], [-1, 4.4, 1.2], [20, -16, 2], [-24, 12, 1.6], [12, 25, 1.8], [25, 1.5, 1.3], [-6, -20, 1.5], [-20, 25, 1.4], [29, -7, 1.6], [2, 29, 1.5], [14, -25, 1.4], [-28, -3, 1.2], [-8.5, 20, 1.3]];

/* ---------- walkability: half-unit cells, 1 = low cover, 2 = tall (also blocks shots) ---------- */
const CELL = .5, NAV = 152, NAV0 = -38;
const nav = new Uint8Array(NAV * NAV).fill(1), hard = new Uint8Array(NAV * NAV); // hard = stops a tank too
const cellOf = v => clamp(Math.floor((v - NAV0) / CELL), 0, NAV - 1);
const navAt = (x, y) => nav[cellOf(y) * NAV + cellOf(x)];
// cover: 1 = light (hedge, fence, crate, tree), 2 = heavy (stone, sandbags, buildings)
let recording = [];
const cover = new Uint8Array(NAV * NAV);
function block(x0, y0, x1, y1, value, strength = value) {
  for (let j = cellOf(y0); j <= cellOf(y1); j++) for (let i = cellOf(x0); i <= cellOf(x1); i++) {
    recording.push(j * NAV + i, value, strength);
  }
}
const edgeOf = (x, y) => Math.pow(Math.pow(Math.abs(x) / HALF, 6) + Math.pow(Math.abs(y) / HALF, 6), 1 / 6);
const inWater = (x, y) => Math.abs(x - streamX(y)) < streamHalf(y);
const onBridge = (x, y) => Math.abs(y - BRIDGE_Y) < BRIDGE_HALF && Math.abs(x - streamX(y)) < 4;
const onFord = y => FORDS.some(f => Math.abs(y - f) < 2.2);
const openNav = new Uint8Array(NAV * NAV), dug = new Uint8Array(NAV * NAV); // dug: 1 in a trench, 2 in deep mud, see maps-war.js
function openGround() {
  for (let j = 0; j < NAV; j++) for (let i = 0; i < NAV; i++) {
    const x = NAV0 + (i + .5) * CELL, y = NAV0 + (j + .5) * CELL;
    openNav[j * NAV + i] = edgeOf(x, y) > .95 || (chart.naval && !chart.beach ? chart.dry(x, y) : chart.wet(x, y)) || (chart.shut && chart.shut(x, y)) ? 1 : 0; // chart: the map in play, see maps.js; ships need water
    dug[j * NAV + i] = chart.dug ? chart.dug(x, y) : chart.ford && chart.ford(x, y) ? 3 : 0; // 3: wading
  }
}

/* ---------- ground ---------- */
const toneOf = (tones, v, ix, iy) => rgb(...tones[clamp(Math.floor(v * 4 + (bayerAt(ix, iy) - .5) * .7), 0, 3)]);
function groundColor(x, y, ix, iy, i) {
  const edge = edgeOf(x, y);
  if (edge > 1.05) return 0;
  const rough = edge + (noise(x * .9, y * .9) - .5) * .06, fine = hash(ix, iy);
  if (rough > 1.01) return 0;
  if (rough > .965 && fine < (rough - .965) / .045) return 0;
  const half = streamHalf(y), a = Math.abs(x - streamX(y));
  if (onBridge(x, y)) {
    kinds[i] = KIND_ROAD;
    return rampOf(STONE)[Math.floor((x + 40) * 1.5) % 2 ? 3 : (fine > .9 ? 2 : 4)];
  }
  if (a < half) {
    if (onFord(y) && noise(x * 1.7, y * 1.7) > .5) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, noise(x * 3, y * 3) * .8, ix, iy); }
    kinds[i] = KIND_WATER;
    const shore = a / half;
    return toneOf(WATER_TONES, (onFord(y) ? .4 : .1) + shore * shore * .6 + (noise(x * .6, y * .3) - .5) * .35, ix, iy);
  }
  for (const [cx, cy, r] of CRATERS) {
    if (Math.abs(x - cx) > r * 1.4 || Math.abs(y - cy) > r * 1.4) continue;
    const t = Math.hypot(x - cx, y - cy) / r + (noise(x * 2.2, y * 2.2) - .5) * .35;
    if (t > 1.12) continue;
    kinds[i] = KIND_ROAD;
    // lit from the upper left: the near-right wall catches light, the upper-left wall is in shade
    const slope = ((x - cx) * .8 + (y - cy) * .3) / r;
    return toneOf(SOIL_TONES, t > .82 ? .85 : .2 + t * .25 + slope * .4, ix, iy);
  }
  if (a < half + .5 + noise(x * 1.5, y * 1.5) * .9) {
    kinds[i] = KIND_BANK;
    if (fine > .97) return rgb(232, 224, 200);
    return toneOf(BANK_TONES, .2 + noise(x * 3, y * 3) * .6, ix, iy);
  }
  const wobble = (noise(x * 1.2, y * 1.2) - .5) * 1.1;
  const dRoad = Math.abs(y - roadY(x)) + wobble, dLane = Math.abs(x - laneX(y)) + wobble * .9;
  const square = Math.hypot((x + 14) / 1.2, y + 2) + wobble;
  if (dRoad < 1.55 || dLane < 1.05 || square < 4.4) {
    kinds[i] = KIND_ROAD;
    const rut = square > 4.4 && Math.abs((dRoad < 1.55 ? dRoad : dLane) - .7) < .16 ? -.22 : 0;
    return toneOf(ROAD_TONES, .3 + noise(x * 1.6, y * 1.6) * .5 + rut + (fine > .96 ? .3 : 0), ix, iy);
  }
  for (const [x0, y0, x1, y1] of WHEAT) if (x > x0 && x < x1 && y > y0 && y < y1) {
    kinds[i] = KIND_WHEAT;
    const row = Math.floor((y + 40) * 1.6) % 2 ? .16 : -.12;
    return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + row, ix, iy);
  }
  kinds[i] = KIND_GRASS;
  const t = noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .3 + (fine - .5) * .5 - .06;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}

/* ---------- buildings, after the masonry in pixel-plays' Stari Most ---------- */
const STEP = .05;
function masonry(a, z, base, c) {
  const fz = z * 1.6, course = Math.floor(fz), fa = a * 1.2 + (course % 2) * .5, brick = Math.floor(fa);
  const mortar = fz - course < .14 || fa - brick < .1, tone = hash(brick, course);
  return rampOf(c)[clamp(base + (tone > .75 ? 1 : tone < .2 ? -1 : 0) - (mortar ? 1 : 0), 0, 4)];
}
function shadowBox(x0, y0, x1, y1, z1) {
  for (let x = x0; x <= x1; x += .4) for (let y = y0; y <= y1; y += .4) for (let z = .2; z <= z1; z += .5) castShadow(x, y, z, .5);
}
function opening(face, at, wall, z0, z1, half) {
  for (let a = at - half; a <= at + half; a += STEP) for (let z = z0; z <= z1; z += STEP) {
    const frame = Math.abs(a - at) > half - .1 || z > z1 - .1;
    const c = frame ? rampOf(WOOD)[face === 'y' ? 3 : 2] : rampOf(DARK)[1];
    if (face === 'y') plot(a, wall + .08, z, c); else plot(wall + .08, a, z, c);
  }
}
const holed = (x, y) => noise(x * .75 + 3, y * .75 + 11) > .56;
function roof(x0, y0, x1, y1, z, rise, c, hurt) {
  const yc = (y0 + y1) / 2, half = (y1 - y0) / 2;
  for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .04) {
    if (hurt && holed(x, y)) continue;
    const q = Math.abs(y - yc) / half, row = Math.floor(q * half * 3.4) % 2;
    plot(x, y, z + rise * (1 - q), rampOf(c)[clamp((y > yc ? 3 : 1) + row - (hash(x * 3 | 0, y * 9 | 0) > .85 ? 1 : 0), 0, 4)]);
  }
}
function house(x0, y0, x1, y1, z1, c, wall = STONE, hurt = false) {
  // a damaged house has bites out of its walls, soot, and holes in the roof over charred rafters
  const top = a => hurt ? z1 - Math.max(0, noise(a * .7 + x0, 7) - .5) * z1 * 1.3 : z1, soot = (a, z) => hurt && noise(a * .9 + 5, z * .9 + x0) > .6 ? 1 : 0;
  for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = top(a); z <= h; z += STEP) plot(a, y1, z, masonry(a, z, 3 - soot(a, z), wall));
  for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = top(a + 40); z <= h; z += STEP) plot(x1, a, z, masonry(a, z, 2 - soot(a, z), wall));
  if (hurt) {
    for (let a = x0; a <= x1; a += STEP) for (let z = 0; z <= z1; z += STEP) plot(a, y1 - .3, z, rampOf(DARK)[z % 1.4 < .2 ? 2 : 1]);
    for (let a = y0; a <= y1; a += STEP) for (let z = 0; z <= z1; z += STEP) plot(x1 - .3, a, z, rampOf(DARK)[1]);
    for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, z1 - .1, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]);
    for (let x = x0 + .4; x < x1; x += 1) for (const s of [-1, 1]) capsule([x, (y0 + y1) / 2, z1 + (y1 - y0) * .4], [x, s < 0 ? y0 : y1, z1], .08, .08, () => WOOD);
    for (let k = 0; k < 26; k++) {
      const front = k % 2, x = front ? lerp(x0, x1, hash(k, x0)) : x1 + .2 + hash(k, 3) * .9, y = front ? y1 + .2 + hash(k, 4) * .9 : lerp(y0, y1, hash(k, y0)), r = .1 + hash(k, 5) * .24;
      sphere(x, y, r * .5, r, k % 4 ? RUBBLE : c, 'rough'); castShadow(x, y, r * .5, r);
    }
  }
  const rise = (y1 - y0) * .42, yc = (y0 + y1) / 2, half = (y1 - y0) / 2;
  for (let y = y0; y <= y1; y += STEP) for (let h = 0; h <= rise * (1 - Math.abs(y - yc) / half); h += STEP) if (!hurt || !holed(x1, y)) plot(x1, y, z1 + h, masonry(y, z1 + h, 2, wall));
  const n = Math.max(2, Math.floor((x1 - x0) / 1.7));
  for (let k = 0; k < n; k++) {
    const cx = lerp(x0, x1, (k + .5) / n);
    if (k === (n >> 1)) opening('y', cx, y1, 0, 2.5, .5); else opening('y', cx, y1, 1.2, 2.3, .38);
    if (z1 > 4) opening('y', cx, y1, 3.8, 4.8, .36);
  }
  opening('x', yc, x1, 1.2, 2.3, .38);
  if (z1 > 4) opening('x', yc, x1, 3.8, 4.8, .36);
  roof(x0 - .25, y0 - .25, x1 + .25, y1 + .25, z1, rise, c, hurt);
  if (!hurt) box(x0 + .6, yc - .9, z1 + .5, x0 + 1.2, yc - .3, z1 + rise + .8, SLATE, x0);
  shadowBox(x0, y0, x1, y1, z1 + rise * .5);
  shadowBox(x0, yc - .4, x1, yc + .4, z1 + rise);
  block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
}
function church(x0, y0, hurt) {
  house(x0 + 3, y0, x0 + 10, y0 + 4.6, 5.4, SLATE, STONE, hurt);
  const x1 = x0 + 3.2, y1 = y0 + 4.2, z1 = 9.5;
  for (let a = x0; a <= x1; a += STEP) for (let z = 0; z <= z1; z += STEP) plot(a, y1 + .5, z, masonry(a, z, 3, STONE));
  for (let a = y0 + .4; a <= y1 + .5; a += STEP) for (let z = 0; z <= z1; z += STEP) plot(x1, a, z, masonry(a, z, 2, STONE));
  opening('y', x0 + 1.6, y1 + .5, 0, 2.3, .5); opening('y', x0 + 1.6, y1 + .5, 7, 8.6, .4); opening('x', y0 + 2.5, x1, 7, 8.6, .4);
  // a pyramid spire
  const cx = x0 + 1.6, cy = y0 + 2.55;
  for (let x = -1.85; x <= 1.85; x += .04) for (let y = -2.3; y <= 2.3; y += .04) {
    const qx = Math.abs(x) / 1.85, qy = Math.abs(y) / 2.3, q = Math.max(qx, qy);
    const base = qy > qx ? (y > 0 ? 3 : 1) : (x > 0 ? 2 : 3);
    if (hurt) { plot(cx + x * .9, cy + y * .9, z1 + .05, rampOf(DARK)[1]); if (noise(x * 1.1 + 9, y * 1.1) > .5) continue; }
    plot(cx + x, cy + y, z1 + 3.4 * (1 - q), rampOf(SLATE)[clamp(base + Math.floor(q * 9) % 2, 0, 4)]);
  }
  shadowBox(x0, y0 + .4, x1, y1 + .5, z1 + 1);
  block(x0 - .3, y0 - .3, x1 + .3, y1 + .8, 2);
}
// tall 1: an old ruin that still blocks shots. Lower: a fresh collapse, heavy cover with ways in
function ruin(x0, y0, x1, y1, c, seed, tall = 1, pieces = 46) {
  const top = (a, z) => tall * Math.round((z + noise(a * .55 + seed, seed) * 3 - 1.2 + (hash(Math.floor(a * 1.2), seed) - .5) * .8) * 1.6) / 1.6;
  const wall = (along, from, to, fixed, height, base, inner) => {
    for (let a = from; a <= to; a += STEP) {
      const h = Math.max(.25, top(a + fixed, height));
      for (let z = 0; z <= h; z += STEP) {
        const col = masonry(a, z, base, z > h - .3 || inner ? RUBBLE : c);
        if (along === 'x') plot(a, fixed, z, col); else plot(fixed, a, z, col);
      }
      for (let w = -.35; w <= 0; w += STEP) along === 'x' ? plot(a, fixed + w, h, rampOf(c)[4]) : plot(fixed + w, a, h, rampOf(c)[4]);
      if ((a * 20 | 0) % 6 === 0) for (let z = .2; z < h; z += .4) along === 'x' ? castShadow(a, fixed, z, .35) : castShadow(fixed, a, z, .35);
    }
  };
  wall('x', x0, x1, y0 + .35, 2.6, 3, true); wall('y', y0, y1, x0 + .35, 2.6, 2, true);
  wall('x', x0, x1, y1, .9, 3, false); wall('y', y0, y1, x1, 1.2, 2, false);
  if (tall < 1) for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) { // the heap inside
    const h = Math.max(0, noise(x * .8 + seed, y * .8) - .25) * 1.3 * Math.min(1, Math.min(x - x0, x1 - x, y - y0, y1 - y));
    plot(x, y, h + .02, rampOf(noise(x * 2, y * 2 + seed) > .62 ? TILE : RUBBLE)[clamp(Math.floor(1.2 + noise(x * 3.1, y * 3.1) * 3), 0, 4)]);
  }
  for (let k = 0; k < pieces; k++) {
    const x = lerp(x0 - .7, x1 + 1, hash(k, seed)), y = lerp(y0 + .3, y1 + 1, hash(k, seed + 1)), r = .12 + hash(k, seed + 2) * .3;
    sphere(x, y, r * .5, r, hash(k, seed + 3) > .7 ? TILE : RUBBLE, 'rough'); castShadow(x, y, r * .5, r);
  }
  for (const t of [.3, .55, .7]) capsule([lerp(x0, x1, t), y0 + .6, .4 + 1.3 * tall], [lerp(x0, x1, t + .22), y1 - 1, .15], .11, .1, () => WOOD);
  if (tall === 1) return block(x0 - .3, y0 - .3, x1 + .5, y1 + .5, 2);
  for (let a = x0; a < x1; a += .5) for (const y of [y0 + .3, y1 - .1]) if (Math.abs(a - (x0 + x1) / 2) > .9) block(a, y, a, y, 1, 2);
  for (let a = y0; a < y1; a += .5) for (const x of [x0 + .3, x1 - .1]) if (Math.abs(a - (y0 + y1) / 2) > .9) block(x, a, x, a, 1, 2);
}

/* ---------- cover ---------- */
function stoneWall(x0, y0, x1, y1) {
  const alongX = x1 - x0 > y1 - y0, len = alongX ? x1 - x0 : y1 - y0, t = .45;
  for (let a = 0; a <= len; a += STEP) {
    const h = .95 + (hash(Math.floor(a * 2.2), x0) - .5) * .22;
    const P = (w, z, c) => alongX ? plot(x0 + a, y0 + w, z, c) : plot(x0 + w, y0 + a, z, c);
    for (let z = 0; z <= h; z += STEP) P(t, z, masonry(a, z * 1.5, alongX ? 3 : 2, RUBBLE));
    for (let w = 0; w <= t; w += STEP) P(w, h, rampOf(STONE)[hash(Math.floor(a * 2.2), 5) > .6 ? 3 : 4]);
    if ((a / STEP | 0) % 5 === 0) for (const z of [.2, .6, .95]) alongX ? castShadow(x0 + a, y0 + .2, z, .28) : castShadow(x0 + .2, y0 + a, z, .28);
  }
  const ex = alongX ? x1 : x0 + t, ey = alongX ? y0 : y1;
  for (let w = 0; w <= t; w += STEP) for (let z = 0; z <= .95; z += STEP) alongX ? plot(x1, ey + w, z, masonry(w, z, 2, RUBBLE)) : plot(ex - w, y1, z, masonry(w, z, 3, RUBBLE));
  block(x0, y0, alongX ? x1 : x0 + t, alongX ? y0 + t : y1, 1, 2);
}
function sandbags(cx, cy, alongX, n, side = alongX ? 1 : Math.sign(cx - streamX(cy)) || 1, keep = () => true) { // keep(place along the row, layer): draw only some of the sacks
  const pitch = .92;
  for (let row = 0; row < 3; row++) for (let k = 0; k < n - row; k++) {
    const a = (k - (n - row - 1) / 2) * pitch, z = .2 + row * .32;
    if (!keep(a, row)) continue;
    const bow = -Math.pow(Math.abs(a) / (n * .43), 2) * .5; // the ends curl back
    const x = alongX ? cx + a : cx - bow * side, y = alongX ? cy + bow * side : cy + a;
    const dx = alongX ? .17 : 0, dy = alongX ? 0 : .17;
    const c = [SAND, [196, 170, 120], [240, 222, 178]][(k + row * 2) % 3];
    capsule([x - dx, y - dy, z], [x + dx, y + dy, z], .24, .24, () => c, 'solid');
    // a dark tie between neighbouring sacks keeps each one readable
    if (k) for (let h = -.1; h < .2; h += .05) plot(x - (alongX ? pitch / 2 : -.2), y - (alongX ? -.2 : pitch / 2), z + h, rampOf(SAND)[0]);
    castShadow(x, y, z, .34);
    block(x - .15, y - .15, x + .15, y + .15, 1, 2);
  }
}
function hedge(x0, y0, x1, y1, seed) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len * 5);
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = lerp(x0, x1, t) + (hash(k, seed) - .5) * .9, y = lerp(y0, y1, t) + (hash(k, seed + 1) - .5) * .9;
    const r = .28 + hash(k, seed + 2) * .3, z = .25 + hash(k, seed + 3) * 1.15, tone = hash(k, seed + 4) + z * .3;
    sphere(x, y, z, r, tone > 1 ? LEAF_SILVER : tone > .55 ? LEAF_MID : LEAF_DEEP, 'rough');
    castShadow(x, y, z, r * 1.1);
    block(x, y, x, y, 1);
  }
}
function fence(x0, y0, x1, y1) {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5), wood = () => WOOD;
  for (let k = 0; k <= n; k++) {
    const x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n);
    capsule([x, y, 0], [x, y, 1.15], .1, .09, wood); castShadow(x, y, .5, .12); castShadow(x, y, 1, .12);
    if (k === n || hash(k, x0) > .86) continue;
    const nx = lerp(x0, x1, (k + 1) / n), ny = lerp(y0, y1, (k + 1) / n);
    for (const z of [.5, .95]) capsule([x, y, z], [nx, ny, z + (hash(k, z) - .5) * .12], .06, .06, wood);
    for (let q = 0; q < 1; q += .12) castShadow(lerp(x, nx, q), lerp(y, ny, q), .9, .08);
    block(Math.min(x, nx), Math.min(y, ny), Math.max(x, nx), Math.max(y, ny), 1);
  }
}
function crate(x, y, s, seed) {
  box(x, y, 0, x + s, y + s, s * .9, WOOD, seed); shadowBox(x, y, x + s, y + s, s * .9); block(x, y, x + s, y + s, 1);
}
function hayBale(x, y) {
  capsule([x - .45, y, .55], [x + .45, y, .55], .55, .55, () => HAY, 'rough'); castShadow(x, y, .6, .9); block(x - .7, y - .5, x + .7, y + .5, 1);
}

const TREES = [];
const TREE_SPOTS = [[-31, 8], [-29, 14], [-25, 19], [-31, 27], [-24, 30], [-16, 30], [-9, 31], [-4, 25], [-2, 17], [-33, -9], [-30, -13], [-19, -31], [-11, -30], [-3, -31], [-1, -25], [2, -19], [16, -31], [23, -29], [30, -25], [31, -17], [25, -21], [18, -11], [32, 3], [16, 22], [22, 25], [29, 25], [24, 31], [13, 31], [0, 32], [33, 12], [-33, 20]];

function camp(x0, y0, x1, y1, c) { // a headquarters tent, open towards the lower right
  roof(x0, y0, x1, y1, .15, 2.3, c);
  const yc = (y0 + y1) / 2, half = (y1 - y0) / 2;
  for (let y = y0; y <= y1; y += STEP) for (let h = 0; h <= .15 + 2.3 * (1 - Math.abs(y - yc) / half); h += STEP) plot(x1 - .05, y, h, Math.abs(y - yc) < .55 * (1 - h / 2.6) ? rampOf(DARK)[1] : rampOf(c)[2]);
  shadowBox(x0, yc - half * .6, x1, yc + half * .6, 1.4); shadowBox(x0, yc - .2, x1, yc + .2, 2.4);
  block(x0, y0, x1, y1, 2);
}
/* ---------- things: whatever stands on the ground, each with its own picture, shadow and cells ---------- */
const things = [];
// rect and height bound the picture. crush: a tank flattens it. hp: shells can wreck it. draw(stage) draws one stage
function thing(kind, rect, height, draw, more = {}) { things.push({ kind, rect, height, draw, stage: 0, stages: [], id: things.length + 1, ...more }); }
function building(rect, height, hp, draw, name) { thing('building', rect, height, draw, { hp, full: hp, name }); }
const TENT = [[206, 186, 132], [134, 156, 178]];
function placeThings() {
  const home = (x0, y0, x1, y1, z, c, wall = STONE) => building([x0, y0, x1, y1], z + 4, 650, k => k < 2 ? house(x0, y0, x1, y1, z, c, wall, k === 1) : ruin(x0, y0, x1, y1, wall, x0 + 50, .5, 90), '건물');
  building([-27, -11.5, -17, -6.9], 14, 1200, k => k < 2 ? church(-27, -11.5, k === 1) : (ruin(-24, -11.5, -17, -6.9, STONE, 91, .6, 110), ruin(-27, -11.1, -23.8, -6.8, STONE, 17, .95, 60)), '교회');
  home(-11, -11, -5, -6.6, 5.6, TILE, PLASTER); home(-24.5, 2.6, -18.5, 6.8, 5.6, TILE); home(-11, 3.4, -6.4, 7, 3.4, SLATE, PLASTER);
  home(-23, 12, -18, 15.6, 3.4, TILE, PLASTER); home(-10.6, 12, -6, 15.6, 3.5, TILE); home(24.6, -14.5, 30.4, -10, 5.5, SLATE);
  home(15.4, 10.2, 19.8, 13.8, 3.4, TILE, PLASTER); // a farmhouse at the edge of the wheat, so the east has as many houses near the bridge as the west
  const still = (rect, height, draw) => thing('still', rect, height, draw), soft = (kind, rect, height, draw) => thing(kind, rect, height, draw, { crush: true });
  still([-10.8, -18.6, -5.6, -14.4], 5, () => ruin(-10.8, -18.6, -5.6, -14.4, STONE, 71));
  // a battered house east of the bridge, still good enough to hold: the village lies west, so the east needs a strongpoint too
  building([17.6, -6.4, 23, -2.6], 8, 650, k => k < 2 ? house(17.6, -6.4, 23, -2.6, 3.6, SLATE, PLASTER, true) : ruin(17.6, -6.4, 23, -2.6, PLASTER, 33, .5, 90), '건물');
  const wall = coverWall; // cover.js
  for (const side of [-1, 1]) { const y = BRIDGE_Y + side * BRIDGE_HALF - (side > 0 ? 0 : .45), cx = streamX(y); wall(cx - 4, y, cx + 4, y + .45); }
  still([-10, -35, 18, 35], 2, () => {
    for (let k = 0; k < 90; k++) {
      const y = -34 + 68 * hash(k, 21), r = .22 + hash(k, 22) * .5, x = streamX(y) + (k % 2 ? 1 : -1) * (streamHalf(y) + (hash(k, 23) - .4) * .9);
      if (Math.abs(y - BRIDGE_Y) < 3 || onFord(y)) continue;
      sphere(x, y, r * .28, r, STONE, 'rough'); castShadow(x, y, r * .6, r * .9);
    }
  });
  for (const [x0, y0, x1, y1, t] of [[-27.6, -3.2, -24.6, -.2, 0], [-29, 2.6, -26.2, 5.4, 0], [30.8, 3.4, 33.6, 6.2, 1], [30.8, -7.4, 33.6, -4.8, 1]]) still([x0, y0, x1, y1], 3, () => camp(x0, y0, x1, y1, TENT[t]));
  for (const r of [[-3.4, -8, -2.95, -3.6], [-3.4, 2, -2.95, 7], [-26, 0.9, -19, 1.35], [-31, -4, -25, -3.55], [24, -8.6, 31, -8.15], [15, -20, 15.45, -14]]) wall(...r);
  for (const [x, y, along, n] of [[1.6, -4.4, false, 6], [1.8, 3.6, false, 6], [13.4, -3.6, false, 6], [13.6, 6.4, false, 6], [-14, 4, true, 5], [1, 21.5, false, 6], [12.4, 18, false, 6], [-.4, -25, false, 5], [12.8, -21, false, 5], [-1, -16, false, 5], [11.5, -15, false, 5]]) coverBags(x, y, along, n);
  // hedges and fences come in short pieces, so a tank opens a gap instead of removing the whole row
  const pieces = (x0, y0, x1, y1, size, put) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / size)); for (let k = 0; k < n; k++) put(lerp(x0, x1, k / n), lerp(y0, y1, k / n), lerp(x0, x1, (k + 1) / n), lerp(y0, y1, (k + 1) / n), k); };
  for (const [x0, y0, x1, y1, seed] of [[16, 6.2, 32, 6.2, 11], [32, 7, 32, 19, 12], [17, 20, 28, 20, 13], [-34, -16, -22, -16, 14], [-22, -30, -22, -17.5, 15], [-17, 20, -9, 20, 16], [-3, 20, -3, 30, 17], [20, -19, 33, -19, 18], [13, -32, 13, -27.5, 19], [-32, 10.5, -26, 10.5, 20]])
    pieces(x0, y0, x1, y1, 2, (a, b, c, d, k) => soft('hedge', [a - 1, b - 1, c + 1, d + 1], 2.4, stage => stage ? flattened(a, b, c, d, seed + k * 7, LEAF_DEEP, LEAF_MID) : hedge(a, b, c, d, seed + k * 7)));
  for (const [x0, y0, x1, y1] of [[-6, 9, -6, 12], [-24, 9.6, -17, 9.6], [-29, 7.4, -29, 10], [18, 2.6, 30, 2.6], [-20, -26, -8, -26]])
    pieces(x0, y0, x1, y1, 3, (a, b, c, d, k) => soft('fence', [a - 1, b - 1, c + 1, d + 1], 1.5, stage => stage ? flattened(a, b, c, d, k * 5 + a, WOOD, WOOD) : fence(a, b, c, d)));
  for (const [x, y, s, seed] of [[-23.8, -3.4, .9, 41], [29.6, 4.6, .9, 42], [-12.2, -5.4, 1, 3], [-11, -5.6, .8, 4], [-17.6, 2.4, 1, 5], [16.6, -8.6, 1.1, 6], [23.6, -4, .9, 7]])
    soft('crate', [x - .8, y - .8, x + s + .8, y + s + .8], 1.4, stage => stage ? flattened(x, y, x + s, y + s, seed, WOOD, WOOD) : crate(x, y, s, seed));
  for (const [x, y] of [[22.4, 10], [24.6, 14.4], [28, 11], [22, 17], [-29, -21], [-26, -26], [-31, -27]]) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
  plant(TREE_SPOTS);
}
function plant(spots) {
  spots.forEach(([x, y], k) => { // the swaying crown is drawn on top as frames; here are its shadow and trunk
    const tree = { x, y, kind: chart.trees[k % chart.trees.length], phase: hash(k, 77) * TREE_FRAMES | 0, down: false };
    TREES.push(tree);
    thing('tree', [x - 3.4, y - 3.4, x + 3.4, y + 3.4], 7.5, stage => {
      if (stage) { // felled
        capsule([x, y, 0], [x, y, .45], .3, .28, () => BARK, 'rough'); capsule([x + .5, y + .2, .3], [x + 3, y + 1.1, .3], .28, .14, () => BARK, 'rough');
        for (let n = 0; n < 60; n++) sphere(x + 2 + hash(n, k) * 1.4, y + .4 + hash(n, k + 1) * 1.6, .15 + hash(n, k + 2) * .8, .2 + hash(n, k + 3) * .2, n % 3 ? LEAF_MID : LEAF_DEEP, 'rough');
        for (let q = 0; q < 1; q += .1) castShadow(x + .5 + q * 2.8, y + .2 + q, .4, .6);
        return;
      }
      for (const leaf of treeKinds[tree.kind].leaves) if (leaf.k % 2 === 0) castShadow(x + leaf.x, y + leaf.y, leaf.z, leaf.r);
      for (let z = 0; z < 2.4; z += .3) castShadow(x, y, z, .26);
      block(x - .3, y - .3, x + .3, y + .3, 1);
    }, { crush: true, tree });
  });
}
function flattened(x0, y0, x1, y1, seed, a, b) { // splinters and leaves pressed into the ground, no longer cover
  for (let k = 0; k < 16; k++) {
    const t = hash(k, seed), x = lerp(x0, x1, t) + (hash(k, seed + 1) - .5) * 1.1, y = lerp(y0, y1, t) + (hash(k, seed + 2) - .5) * 1.1, r = .08 + hash(k, seed + 3) * .13;
    if (k % 3) sphere(x, y, r * .4, r, k % 2 ? a : b, 'rough'); else capsule([x, y, .06], [x + hash(k, seed + 4) * .8 - .4, y + hash(k, seed + 5) * .8 - .4, .06], .06, .05, () => a);
  }
}

let field, bench; // the finished picture's buffers, and spare ones to draw a single thing in
const holdTarget = () => ({ pix, zb, ground, shadowMask, groundZ, kinds });
function useTarget(t) { ({ pix, zb, ground, shadowMask, groundZ, kinds } = t); W = MAP_W; H = MAP_H; OX = MAP_OX; OY = MAP_OY; }
function screenBox([x0, y0, x1, y1], height) {
  const xs = [], ys = [];
  for (const x of [x0 - .6, x1 + 1.4]) for (const y of [y0 - .6, y1 + 1.4]) for (const z of [0, height]) { for (const p of [project(x, y, z), project(x + SHADOW_X * z, y + SHADOW_Y * z, 0)]) { xs.push(p.sx); ys.push(p.sy); } }
  return [Math.max(0, Math.floor(Math.min(...xs)) - 3), Math.max(0, Math.floor(Math.min(...ys)) - 3), Math.min(MAP_W, Math.ceil(Math.max(...xs)) + 3), Math.min(MAP_H, Math.ceil(Math.max(...ys)) + 3)];
}
function pictureOf(t, stage = t.stage) { // draw one stage on the spare buffers and keep its pixels
  if (t.stages[stage]) return t.stages[stage];
  useTarget(bench); recording = [];
  t.draw(stage);
  const [x0, y0, x1, y1] = t.box || (t.box = screenBox(t.rect, t.height)), i = [], c = [], d = [], s = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const n = y * MAP_W + x;
    if (zb[n] > -1e8) { i.push(n); c.push(pix[n]); d.push(zb[n]); zb[n] = -1e9; }
    if (shadowMask[n]) { s.push(n, shadowMask[n]); shadowMask[n] = 0; }
  }
  useTarget(field);
  return t.stages[stage] = { i: Int32Array.from(i), c: Uint32Array.from(c), d: Float32Array.from(d), s: Int32Array.from(s), cells: recording };
}
let groundAge = 0; // see drawGround() in main.js
function compose(x0 = 0, y0 = 0, x1 = MAP_W, y1 = MAP_H) { // put one rectangle of the picture together
  groundAge++;
  useTarget(field);
  for (let y = y0; y < y1; y++) { const a = y * W + x0, b = y * W + x1; pix.set(map.floor.subarray(a, b), a); zb.set(groundZ.subarray(a, b), a); shadowMask.fill(0, a, b); map.owner.fill(0, a, b); }
  const inside = n => { const x = n % W; return x >= x0 && x < x1 && n >= y0 * W && n < y1 * W; };
  for (const t of things) {
    const b = t.box || [0, 0, W, H];
    if (b[0] >= x1 || b[2] <= x0 || b[1] >= y1 || b[3] <= y0) continue;
    const p = pictureOf(t), whole = b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1;
    for (let k = 0; k < p.i.length; k++) { const n = p.i[k]; if ((whole || inside(n)) && p.d[k] > zb[n]) { zb[n] = p.d[k]; pix[n] = p.c[k]; map.owner[n] = t.hp || t.oil ? t.id : 0; } }
    for (let k = 0; k < p.s.length; k += 2) { const n = p.s[k]; if ((whole || inside(n)) && shadowMask[n] < p.s[k + 1]) shadowMask[n] = p.s[k + 1]; }
  }
  bakeOcclusion(x0, y0, x1, y1);
  for (let y = y0; y < y1; y++) for (let n = y * W + x0; n < y * W + x1; n++) {
    const open = ground[n] && zb[n] === groundZ[n];
    map.shade[n] = shadowMask[n]; map.flags[n] = open && !shadowMask[n] ? 1 : 0; map.covered[n] = !open || map.bare[n] ? 1 : 0;
  }
  if (skyCoat) coatSnow(x0, y0, x1, y1);
  applyShadows(groundZ, x0, y0, x1, y1);
  shadeEdges(x0, y0, x1, y1);
}
function mapCells() { // what can be walked on, what gives cover, and what stops a tank
  nav.set(openNav); hard.set(openNav); cover.fill(0);
  for (const t of things) {
    const c = pictureOf(t).cells;
    for (let k = 0; k < c.length; k += 3) { nav[c[k]] = Math.max(nav[c[k]], c[k + 1]); cover[c[k]] = Math.max(cover[c[k]], c[k + 2]); if (coverStops(t)) hard[c[k]] = 1; }
  }
  if (chart.ford) for (let c = 0; c < dug.length; c++) if (dug[c] === 3) hard[c] = 1; // see terrain.js
  iceCut();
}
function setStage(t, stage) {
  if (t.stage === stage) return;
  t.stage = stage; if (t.tree) t.tree.down = stage > 0;
  const [x0, y0, x1, y1] = t.box;
  compose(Math.max(0, x0 - 5), Math.max(0, y0 - 5), Math.min(MAP_W, x1 + 5), Math.min(MAP_H, y1 + 5));
  mapCells(); prepareNav();
}
function bakeBattlefield() {
  newTarget(MAP_W, MAP_H, MAP_OX, MAP_OY); bench = holdTarget();
  newTarget(MAP_W, MAP_H, MAP_OX, MAP_OY); field = holdTarget();
  layGround(); openGround(); // terrain-more.js
  pix.fill(rgb(255, 255, 255));
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = chart.ground(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = (g.x + g.y) / R2 * COS - (chart.sunk ? chart.sunk() * 2 : 0); // the floor of a trench lies further from the eye, so its near edge hides men's feet
  }
  groundZ.set(zb);
  const n = MAP_W * MAP_H;
  map = { pix, zb, kinds, floor: pix.slice(), flags: new Uint8Array(n), covered: new Uint8Array(n), bare: new Uint8Array(n), shade: new Uint8Array(n), owner: new Uint16Array(n) };
  chart.place();
  for (const t of things) { pictureOf(t); if (t.hp) { pictureOf(t, 1); pictureOf(t, 2); } }
  compose(); mapCells();
  map.tufts = growTufts(); map.water = chart.streaks();
}
// grass and wheat blades, sorted by row so a frame only visits the rows on screen
function growTufts() {
  const dark = c => rgb(c[0] * .54, c[1] * .52, c[2] * .72), WHEAT_BLADES = [[150, 122, 58], [176, 146, 68], [206, 176, 88], [224, 198, 112], [240, 218, 140]];
  const grass = chart.grass || GRASS, lit = [grass, WHEAT_BLADES].map(r => r.map(c => rgb(...c))), dim = [grass, WHEAT_BLADES].map(r => r.map(dark));
  const list = [], rows = new Int32Array(H + 1);
  for (let iy = 0; iy < H; iy++) {
    rows[iy] = list.length;
    for (let ix = 1; ix < W - 1; ix++) {
      const i = iy * W + ix, wheat = kinds[i] === KIND_WHEAT;
      if ((!wheat && kinds[i] !== KIND_GRASS) || hash(ix * 3, iy * 5) > (wheat ? .22 : chart.turf || .15)) continue;
      const height = (wheat ? 2 : 1) + (hash(ix, iy * 2) * 3 | 0), base = Math.round(noise(ix * .09, iy * .18) * 2.2);
      const flower = !wheat && hash(ix * 7, iy) < .02, colors = [], shaded = [];
      for (let k = 1; k <= height; k++) {
        const tone = clamp(base + k, 1, 4), r = wheat ? 1 : 0;
        shaded.push(dim[r][tone]); colors.push(flower && k === height ? rgb(...(hash(ix, iy) > .5 ? [250, 246, 226] : [214, 74, 58])) : lit[r][tone]);
      }
      list.push({ ix, iy, colors, shaded, phase: Math.floor((ix * .11 + iy * .19 + hash(ix, iy) * .9) / 6.2832 * 64) & 63 });
    }
  }
  rows[H] = list.length;
  return { list, rows };
}
function growStreaks() {
  const out = [];
  for (let k = 0; k < 900; k++) {
    const y = -35 + 70 * hash(k, 32), x = streamX(y) + (hash(k, 31) - .5) * 4;
    out.push({ off: x - streamX(y), y, speed: .8 + hash(k, 33), len: 2 + (hash(k, 34) * 3 | 0), color: hash(k, 35) > .72 ? rgb(150, 208, 180) : rgb(104, 180, 158) });
  }
  return { list: out };
}
