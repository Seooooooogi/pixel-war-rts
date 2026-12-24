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
