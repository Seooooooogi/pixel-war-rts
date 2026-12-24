// What moves by itself on the battlefield: running and standing water, wind over the wheat, drifting leaves, sand and snow,
// chimney smoke, birds and fireflies. Only a picture: nothing here is saved, and nothing feeds back into the fighting.
// Everything is worked out from `clock` and the map in play, so it fits any map. A map may say more about itself (all of it optional):
//   flow(x, y)   which way open water runs there and how fast, [dx, dy] in the world; [0, 0] is standing water
//   lane(x, y)   for a winding stream: [how far down the stream, how far off its middle]
//   air          'leaves', 'sand' or 'snow': what the wind carries. Without it a white map has snow and any other a few leaves
//   leafTones    colours of the leaves
// Without flow() all open water stands. Water is KIND_WATER on a map where wet() is true somewhere; otherwise it is ice.
'use strict';
const AMBIENT = {
  beat: 12,          // steps a second in which water and wind move
  run: 17,           // pixels a second for a current of 1
  gust: 52,          // pixels a second at which a gust crosses the fields
  leaves: { few: 90, many: 520 }, ribbons: { snow: 130, sand: 120 }, powder: 26, glitter: 260,
  flock: 27,         // seconds from one flock of birds to the next
  flies: 90,
};
MAPS[0].lane ??= (x, y) => [y * 1.05, x - streamX(y)];
MAPS[0].flow ??= (x, y) => [streamX(y + .5) - streamX(y - .5), 1];
const breeze = () => typeof skyWind === 'number' ? skyWind : 1; // a windy sky may set skyWind

/* ---------- colours: each step has a ready-made table for red, green and blue, so it works on any water, lit or in shade ---------- */
const GLINT = new Uint32Array(6 * 768); // 1 light, 2 bright, 3 foam, 4 dark, 5 wind on grass and wheat
[[1.08, 10, 15, 13], [1.14, 34, 42, 36], [.34, 152, 164, 156], [.84, 0, 0, 3], [1.13, 15, 14, 4]].forEach(([k, ...add], n) => add.forEach((a, ch) => {
  for (let v = 0; v < 256; v++) GLINT[(n + 1) * 768 + ch * 256 + v] = Math.min(255, v * k + a) << ch * 8;
}));
const glinting = (c, n) => (0xff000000 | GLINT[n * 768 + (c & 255)] | GLINT[n * 768 + 256 + (c >> 8 & 255)] | GLINT[n * 768 + 512 + (c >> 16 & 255)]) >>> 0;

/* ---------- patterns: 64 lanes of running water, then 64 of standing water, each 256 pixels long and closed to a loop ---------- */
const LANES = 128, laneMarks = new Uint8Array(LANES * 256), laneGrain = new Uint8Array(LANES * 256), lanePace = new Float32Array(LANES), laneAt = new Int32Array(LANES);
for (let n = 0; n < LANES; n++) {
  const still = n >= 64;
  lanePace[n] = still ? (n % 2 ? 1 : -1) * (2.5 + hash(n, 51) * 4) : .72 + hash(n, 51) * .56;
  const mark = (at, len, v) => { for (let j = 0; j < len; j++) laneMarks[n * 256 + (at + j & 255)] = v; };
  for (let k = 0; k < 7; k++) mark(hash(k, n + 300) * 256 | 0, 7 + hash(k, n + 301) * 16 | 0, 4);
  for (let k = 0; k < (still ? 13 : 9); k++) {
    const at = hash(k, n + 400) * 256 | 0, len = 4 + hash(k, n + 401) * (still ? 9 : 14) | 0;
    mark(at, len, 1);
    if (hash(k, n + 402) > .5) mark(at + (len >> 2), Math.max(2, len >> 1), 2);
  }
  for (let j = 0; j < 256; j += 3) { const v = hash(j, n + 500) * 255; for (let q = 0; q < 3; q++) laneGrain[n * 256 + (j + q & 255)] = v; }
}
const SWELL = Uint8Array.from({ length: 256 }, (_, k) => { const q = (k % 64) / 64; return q < .34 ? 2 : q < .55 ? 1 : 0; }); // standing water glitters on the crests only
const GUSTS = Uint8Array.from({ length: 256 }, (_, k) => k > 20 && k < 58 || k > 140 && k < 162 ? 2 : k > 12 && k < 66 || k > 134 && k < 170 ? 1 : 0);

/* ---------- reading the map, once after it has been drawn ---------- */
let scene = null; // belongs to one map: the open water pixel by pixel, the wind bands of the grass, the chimneys
function readScene() {
  const pixels = [], rows = new Int32Array(MAP_H + 1), kindOf = map.kinds;
  let open = false;
  for (let y = -HALF; y < HALF && !open; y += .5) for (let x = -HALF; x < HALF; x += .5) if (chart.wet(x, y)) { open = true; break; }
  if (open) for (let iy = 0; iy < MAP_H; iy++) { rows[iy] = pixels.length; for (let ix = 0; ix < MAP_W; ix++) if (kindOf[iy * MAP_W + ix] === KIND_WATER) pixels.push(iy * MAP_W + ix); }
  rows[MAP_H] = pixels.length;
  const n = pixels.length, water = { at: Int32Array.from(pixels), lane: new Uint8Array(n), phase: new Uint8Array(n), shore: new Uint8Array(n), wake: new Uint8Array(n), swell: new Uint8Array(n), rows };
  const isWater = j => kindOf[j] === KIND_WATER && !map.covered[j];
  const shoreFar = shoreline(isWater);
  for (let k = 0; k < n; k++) {
    const i = pixels[k], ix = i % MAP_W, iy = i / MAP_W | 0, { x, y } = unproject(ix + .5, iy + .5), [dx, dy] = chart.flow ? chart.flow(x, y) : [0, 0], fast = Math.hypot(dx, dy);
    water.shore[k] = shoreFar[i];
    if (fast < .01) {
      const bend = noise(ix * .035, iy * .07) * 9;
      water.lane[k] = 64 + (Math.floor(iy + bend) & 63); water.phase[k] = ix + hash(iy, 3) * 6 & 255; water.swell[k] = iy * 2.6 + ix * .5 + noise(ix * .02, iy * .05) * 90 & 255;
      continue;
    }
    const ux = dx / fast, uy = dy / fast, [along, off] = chart.lane ? chart.lane(x, y) : [x * ux + y * uy, y * ux - x * uy];
    const lane = Math.floor(off / .2 + (noise(along * .3, off * .7 + 40) - .5) * 5) & 63;
    water.lane[k] = lane; water.phase[k] = along * S & 255;
    lanePace[lane] = (.72 + hash(lane, 51) * .56) * AMBIENT.run * Math.min(3, fast);
    // foam behind whatever stands in the current
    const sx = (ux - uy) / R2, sy = (ux + uy) / R2 * SIN, long = 1 / Math.max(Math.abs(sx), Math.abs(sy));
    for (let q = 1; q < 13; q++) {
      const j = Math.round(iy - sy * long * q) * MAP_W + Math.round(ix - sx * long * q);
      if (j < 0 || j >= kindOf.length || isWater(j)) continue;
      water.wake[k] = (13 - q) * 15; break;
    }
  }
  const bands = new Uint8Array(map.tufts.list.length);
  map.tufts.list.forEach((t, k) => { bands[k] = t.ix * .55 + t.iy * .45 + noise(t.ix * .012, t.iy * .03) * 120 & 255; });
  scene = { map, open, water, bands, chimneys: findChimneys() };
}
function shoreline(isWater) { // for each pixel, how many pixels of water lie between it and the bank, up to 9; a row counts double because the ground is seen at a slant
  const far = new Uint8Array(MAP_W * MAP_H);
  for (let i = 0; i < far.length; i++) far[i] = isWater(i) ? 9 : 0;
  for (let i = MAP_W; i < far.length; i++) far[i] = Math.min(far[i], far[i - 1] + 1, far[i - MAP_W] + 2);
  for (let i = far.length - MAP_W - 1; i >= 0; i--) far[i] = Math.min(far[i], far[i + 1] + 1, far[i + MAP_W] + 2);
  return far;
}
function findChimneys() { // house() puts one near the upper left end of the roof; look whether it is really there, since a battered house has none
  const out = [];
  for (const t of things) {
    if (!t.hp || t.stage) continue;
    const [x0, y0, x1, y1] = t.rect, x = x0 + .9, y = (y0 + y1) / 2 - .6, z = t.height - 4 + (y1 - y0) * .42 + .8;
    const there = up => { const p = project(x, y, z - up), i = (p.sy | 0) * MAP_W + (p.sx | 0); return map.owner[i] === t.id && Math.abs(map.zb[i] - p.d - .48) < .1; }; // its near corner stands this much closer to the eye
    if (there(.5) && there(.8) && hash(x0, y0) < .7) out.push({ house: t, x, y, z });
  }
  return out;
}
const beatClock = () => STILL ? 0 : Math.floor(clock * AMBIENT.beat) / AMBIENT.beat;

/* ---------- on the ground: water, then the shadows of birds ---------- */
const lapAt = new Float64Array(256); // how far up the bank the small waves reach, for each part of the swell
const firstFrom = (list, from, to, least) => { while (from < to) { const mid = from + to >> 1; if (list[mid] < least) from = mid + 1; else to = mid; } return from; }; // in a sorted list
function drawWaters(left, top) {
  if (scene?.map !== map) readScene();
  if (scene.open) {
    const { at, lane, phase, shore, wake, swell, rows } = scene.water, t = beatClock(), lap = t * 1.5, roll = t * 13 | 0;
    for (let n = 0; n < LANES; n++) laneAt[n] = Math.floor(t * lanePace[n]);
    for (let s = 0; s < 256; s++) lapAt[s] = 2.6 + 2 * Math.sin(lap + s * .0491);
    const pix = view, wide = VW, { covered, shade } = map;
    for (let iy = top; iy < top + VH; iy++) for (let k = firstFrom(at, rows[iy], rows[iy + 1], iy * MAP_W + left), end = rows[iy + 1], past = iy * MAP_W + left + wide, shift = (iy - top) * wide - iy * MAP_W - left; k < end; k++) {
      const i = at[k];
      if (i >= past) break;
      if (covered[i]) continue;
      const n = lane[k], spot = n * 256 + (phase[k] - laneAt[n] & 255), near = shore[k];
      let v = laneMarks[spot];
      if (n < 64) {
        if (laneGrain[spot] < wake[k]) v = 3;
        else if (near < 3 && laneGrain[spot] < 80) v = near < 2 ? 3 : 2;
      } else {
        const crest = SWELL[swell[k] - roll & 255];
        v = v === 4 ? (crest ? 0 : 4) : crest === 2 ? v : crest && v ? 1 : 0;
        if (near < 6) { const reach = lapAt[swell[k]]; if (near <= reach && near > reach - 1.3) v = near < 3 ? 3 : 2; } // small waves lap at the bank
      }
      if (!v) continue;
      if (v === 3 && shade[i]) v = 2;
      const c = pix[i + shift];
      pix[i + shift] = 0xff000000 | GLINT[v * 768 + (c & 255)] | GLINT[v * 768 + 256 + (c >> 8 & 255)] | GLINT[v * 768 + 512 + (c >> 16 & 255)];
    }
  }
}
function drawRings(left, top) { // on the water, after drawWaters()
  if (!scene.open) return;
  if (WET_SKY.includes(battle.sky?.fall)) rainRings(left, top);
  wading(left, top);
}
function drawFlockShade(left, top) {
  flock((x, y, high) => { for (let j = 0; j < 2; j++) for (let i = -3; i < 4 - j; i++) { const sx = Math.round(x + high * .7) + i - left, sy = Math.round(y) + j - top; if (sx >= 0 && sy >= 0 && sx < VW && sy < VH && map.flags[(sy + top) * MAP_W + sx + left]) shadeAt(sy * VW + sx, .62, .6, .76); } });
}
function onWater(x, y, left, top, v) { // one pixel, only where open water shows
  if (x < 0 || y < 0 || x >= VW || y >= VH) return;
  const i = (y + top) * MAP_W + x + left;
  if (map.kinds[i] === KIND_WATER && !map.covered[i]) view[y * VW + x] = glinting(view[y * VW + x], v);
}
const WET_SKY = ['rain', 'storm'], FULL_SKY = ['blizzard', 'sand']; // kinds of weather in weather.js: drops on the water; so much in the air already that nothing is added
function rainRings(left, top) {
  if (STILL) return;
  const { at, rows } = scene.water, from = rows[top], n = rows[top + VH] - from;
  for (let k = 0, drops = Math.min(260, n / 60); k < drops; k++) {
    const q = clock * 1.7 + hash(k, 41), turn = Math.floor(q), age = (q - turn) * 4 | 0, i = at[from + (hash(k, turn % 211) * n | 0)], x = i % MAP_W - left, y = (i / MAP_W | 0) - top;
    if (!age) { onWater(x, y, left, top, 3); continue; }
    if (age > 2) continue;
    const r = age * 2;
    for (const [a, b] of [[r, 0], [-r, 0], [r - 1, age], [1 - r, age], [r - 1, -age], [1 - r, -age], [0, age], [0, -age]]) onWater(x + a, y + b, left, top, 2);
  }
}
function wading(left, top) { // rings round whoever stands in a ford
  const beat = STILL ? 0 : Math.floor(clock * 6);
  for (const m of men) {
    if (m.ship || m.squad.inside || m.squad.riding || !shown(m.squad) || kindAt(m.x, m.y) !== KIND_WATER) continue;
    const p = project(m.x, m.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top, r = (m.vehicle ? 11 : 3) + (beat + (m.x * 9 | 0) & 1);
    for (let a = 0; a < 6.283; a += m.vehicle ? .13 : .5) if (hash(a * 9 | 0, beat) > .3) onWater(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * .5), left, top, 3);
  }
}

/* ---------- wind over grass and wheat: drawBlades() asks for each tuft ---------- */
const gustNow = () => STILL ? 0 : Math.floor(beatClock() * AMBIENT.gust * .55 * breeze());
const gustOn = (n, now) => scene ? GUSTS[scene.bands[n] - now & 255] : 0; // 0 calm, 1 the edge of a gust, 2 in it

/* ---------- in the air, before the fog is laid over everything ---------- */
const LEAF_FALL = [[176, 164, 74], [140, 152, 70], [206, 160, 76]], SAND_AIR = [rgb(250, 232, 188), rgb(190, 156, 110)], SNOW_AIR = [rgb(255, 255, 255), rgb(214, 226, 240)];
const airOf = () => skyCoat || chart.white && !chart.air ? 'snow' : chart.air || 'few';
function drawBreeze(left, top) {
  if (STILL || chart.indoor) return;
  for (const c of scene.chimneys) if (!c.house.stage) chimney(c, left, top);
  const kind = airOf();
  if (kind === 'few' || kind === 'leaves') fallingLeaves(kind === 'leaves' ? AMBIENT.leaves.many : AMBIENT.leaves.few, left, top);
  else if (!FULL_SKY.includes(battle.sky?.fall)) ribbons(kind, left, top);
  if (kind === 'sand' && !battle.sky?.night) whirl(left, top);
  if (kind === 'snow') powder(left, top);
}
function chimney({ x, y, z }, left, top) { // a thin pale thread, unlike the dark smoke of a wreck
  const g = project(x, y, z);
  if (g.sx - left < -40 || g.sx - left > VW + 20 || g.sy - top < -10 || g.sy - top > VH + 40) return;
  for (let k = 0; k < 22; k++) { // puffs that widen, lean with the wind and thin out
    const t = (clock * .13 + k / 22) % 1, px = g.sx - left + (Math.sin(t * 6 - clock * .8 + g.sx) * 2.5 + 20 * breeze() * t) * t + (hash(k, 81) - .5) * t * 9, py = g.sy - top - 3 - t * 34, size = t < .12 ? 1 : t < .4 ? 2 : t < .8 ? 3 : 2, d = g.d + t * 1.8;
    if (hash(k, 83) < t * 1.3 - .45) continue;
    for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) if (size < 2 || i % size || j % size) dot(px + i, py - j, d, SMOKE[i === size || !j ? 1 : 0]); // round corners
  }
}
function fallingLeaves(n, left, top) { // most come off a tree, sail with the wind and lie on the ground for a moment
  const tones = (chart.leafTones || LEAF_FALL).map(c => rampOf(c));
  for (let k = 0; k < n; k++) {
    const q = clock * (.1 + hash(k, 91) * .06) + hash(k, 92), turn = Math.floor(q), t = q - turn, seed = turn % 97 + k * 3, tree = TREES.length && hash(seed, 93) < .8 ? TREES[hash(seed, 94) * TREES.length | 0] : null;
    if (tree && tree.down) continue;
    const high = tree ? 2.4 + hash(seed, 95) * 2.6 : .5 + hash(seed, 95) * 1.2, fall = Math.min(1, t / .8), glide = fall * (3 + hash(seed, 96) * 5) * breeze(), swing = Math.sin(fall * 15 + k) * .35 * (1 - fall);
    const x = (tree ? tree.x + hash(seed, 97) * 2 - 1 : (hash(seed, 97) - .5) * 64) + glide * .7 + swing, y = (tree ? tree.y + hash(seed, 98) * 2 - 1 : (hash(seed, 98) - .5) * 64) - glide * .7 + swing;
    if (edgeOf(x, y) > .97) continue;
    const p = project(x, y, high * (1 - fall) + .05), sx = p.sx - left, sy = p.sy - top, ramp = tones[k % tones.length], lie = fall === 1, flip = (clock * 7 + k | 0) % 3;
    dot(sx, sy, p.d + .1, ramp[lie ? 3 : 4]); if (lie || flip !== 1) dot(sx + 1, sy, p.d + .1, ramp[lie ? 2 : 3]);
    if (!lie) { dot(sx + (flip === 2 ? 1 : 0), sy - 1, p.d + .1, ramp[4]); dot(sx, sy + 1, p.d + .1, ramp[0]); } // a dark lower edge, or it is lost among the grass
  }
}
function ribbons(kind, left, top) { // snow or sand creeping over the ground in wisps: loose dashes, so they never look like the dotted borders
  const tones = kind === 'sand' ? SAND_AIR : SNOW_AIR, wind = breeze();
  for (let k = 0; k < AMBIENT.ribbons[kind] * Math.min(2, wind); k++) {
    const q = clock * (.2 + hash(k, 101) * .1) + hash(k, 102), turn = Math.floor(q), t = q - turn, seed = turn % 89 + k * 5, x0 = hash(seed, 103) * (MAP_W + 200) - 200 + t * 210 * wind - left, y0 = hash(seed, 104) * MAP_H - top, long = 34 + hash(seed, 105) * 40, thick = Math.sin(t * 3.1416) * 255, chance = seed * 71 & 0x7fff; // chance: where in laneGrain this wisp takes its random numbers
    if (x0 > VW || x0 + long < 0 || y0 < -8 || y0 > VH + 8) continue;
    for (let j = 0; j < long; j++) {
      const bit = chance + (j >> 2) * 3 & 0x7fff;
      if (laneGrain[bit] > thick * (.2 + .6 * Math.sin(j / long * 3.1416))) continue;
      const rise = Math.sin((j + x0 + left) * .07 + k) * 3 + Math.sin(j * .19 - clock * 3 + k) * 1.2 + (laneGrain[bit ^ 0x155] / 255 - .5) * 9, x = x0 + j | 0, y = y0 + rise | 0;
      if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
      const i = (y + top) * MAP_W + x + left;
      if (!map.kinds[i] || vz[y * VW + x] > groundZ[i] + .6) continue; // along the ground, round whatever stands on it
      view[y * VW + x] = tones[j % 4 ? 0 : 1];
      if (y + 1 < VH && laneGrain[bit ^ 0x2aa] < 115) view[(y + 1) * VW + x] = tones[1];
    }
  }
}
function powder(left, top) { // snow slides off a tree and blows away as a small cloud, and ice glitters
  for (let k = 0; k < AMBIENT.powder && TREES.length; k++) {
    const q = clock * .19 + hash(k, 141), turn = Math.floor(q), t = (q - turn) * 2.6, tree = TREES[hash(k, turn % 83) * TREES.length | 0];
    if (t > 1 || tree.down) continue;
    const p = project(tree.x + t * 1.6 * breeze(), tree.y - t * 1.6 * breeze(), 4.4 - t * 3.6);
    if (p.sx - left < -30 || p.sx - left > VW + 30 || p.sy - top < -30 || p.sy - top > VH + 30) continue;
    for (let j = 0; j < 46; j++) if (hash(j, k + 7) > t * 1.1 - .15) { const a = hash(j, k + 8) * 6.283, r = Math.sqrt(hash(j, k + 9)) * (3 + t * 13), x = p.sx - left + Math.cos(a) * r, y = p.sy - top + Math.sin(a) * r * .6 + hash(j, k + 10) * t * 9; dot(x, y, p.d + 1.6, SNOW_AIR[j % 4 ? 0 : 1]); if (j % 3 === 0) dot(x + 1, y, p.d + 1.6, SNOW_AIR[0]); }
  }
  if (!scene.open) for (let k = 0; k < AMBIENT.glitter; k++) {
    const q = clock * .8 + hash(k, 151), turn = Math.floor(q), t = q - turn, x = (hash(k, turn % 101) * MAP_W | 0) - left, y = (hash(k + 400, turn % 103) * MAP_H | 0) - top, i = (y + top) * MAP_W + x + left;
    if (t > .5 || x < 2 || y < 2 || x >= VW - 2 || y >= VH - 2 || map.kinds[i] !== KIND_WATER || !map.flags[i] || vz[y * VW + x] !== map.zb[i]) continue;
    view[y * VW + x] = SNOW_AIR[0];
    if (t > .15 && t < .35) for (const j of [1, -1, VW, -VW]) view[y * VW + x + j] = SNOW_AIR[1];
  }
}
function whirl(left, top) { // now and then a small dust devil wanders by
  const q = clock / 21, turn = Math.floor(q), t = (q - turn) * 1.6, x = (hash(turn, 111) - .5) * 44 + t * 9 + Math.sin(t * 9) * 1.5, y = (hash(turn, 112) - .5) * 44 - t * 9 + Math.cos(t * 7) * 1.5;
  if (t > 1 || edgeOf(x, y) > .9 || navAt(x, y)) return;
  const thick = Math.min(1, t * 6, (1 - t) * 6);
  for (let k = 0; k < 80 * thick; k++) {
    const up = (hash(k, 113) + clock * .35) % 1, a = k * 2.4 + clock * (9 - up * 4), r = .16 + up * .75, p = project(x + Math.cos(a) * r + up * .4, y + Math.sin(a) * r - up * .4, up * 3.6);
    dot(p.sx - left, p.sy - top, p.d + .1, SAND_AIR[Math.sin(a - .8) > 0 ? 1 : 0]);
  }
}

/* ---------- over the fog ---------- */
function flock(put) { // calls put(ground x, ground y, height, wing) for each bird of the flock on its way, if there is one
  const sky = battle.sky;
  if (STILL || chart.indoor || sky && (sky.night || sky.fall !== 'clear')) return;
  const turn = Math.floor(clock / AMBIENT.flock), t = clock - turn * AMBIENT.flock, way = hash(turn, 121) > .5 ? 1 : -1, n = 4 + hash(turn, 122) * 5 | 0;
  const x = way > 0 ? -60 + t * 62 : MAP_W + 60 - t * 62, y = (.2 + hash(turn, 123) * .6) * MAP_H + Math.sin(t * .35 + turn) * 40;
  if (x < -140 || x > MAP_W + 140) return;
  for (let k = 0; k < n; k++) {
    const arm = k + 1 >> 1, bx = x - way * arm * 13 + Math.sin(t * .9 + k * 2) * 2, by = y + (k % 2 ? 1 : -1) * arm * 8 + Math.sin(t * 1.3 + k) * 2, beat = t * (1.6 + hash(k, turn) * .3) + hash(k, 124) * 3;
    put(bx, by, 64, beat % 3 < 1.9 ? (beat * 4 | 0) % 4 : 1); // a few beats, then a glide
  }
}
const WING = [ // four beats of the wings; b: body, w: wing, t: wing tip
  ['t.......t', '.w.....w.', '.ww...ww.', '..wwbww..', '...bbb...', '....b....'],
  ['.........', '.........', 'tww...wwt', '..wwbww..', '...bbb...', '....b....'],
  ['.........', '.........', '..w...w..', '.wwwbwww.', '.w.bbb.w.', 't...b...t'],
  ['.........', '.........', '.w.....w.', 'twwwbwwwt', '...bbb...', '....b....'],
].map(rows => rows.flatMap((row, j) => [...row].flatMap((c, i) => c === '.' ? [] : [[i - 4, j - 3, 'bwt'.indexOf(c)]])));
const GULL = [rgb(255, 255, 250), rgb(222, 226, 230), rgb(70, 68, 80)], CROW = [rgb(30, 27, 36), rgb(48, 44, 58), rgb(84, 80, 98)], FLY = [rgb(236, 255, 150), rgb(150, 196, 84)];
function drawBirds(left, top) {
  const tones = chart.white || skyCoat ? CROW : GULL, put = (x, y, c) => { if (x >= 0 && y >= 0 && x < VW && y < VH) view[y * VW + x] = c; };
  flock((x, y, high, beat) => {
    const sx = Math.round(x) - left, sy = Math.round(y) - high - top;
    for (const [i, j, c] of WING[beat]) put(sx + i, sy + j, tones[c]);
  });
  fireflies(left, top);
}
function fireflies(left, top) { // on a clear night, around trees and hedges
  const sky = battle.sky;
  if (STILL || !sky || !sky.night || sky.fall !== 'clear' || chart.white || chart.air === 'sand' || !TREES.length) return;
  for (let k = 0; k < AMBIENT.flies; k++) {
    const tree = TREES[k * 7 % TREES.length], glow = Math.sin(clock * (.9 + hash(k, 131) * .8) + k * 2.4);
    if (tree.down || glow < .1) continue;
    const x = tree.x + (hash(k, 132) - .5) * 8 + Math.sin(clock * .43 + k) * 1.3, y = tree.y + (hash(k, 133) - .5) * 8 + Math.cos(clock * .37 + k * 2) * 1.3, p = project(x, y, .6 + hash(k, 134) * 1.6 + Math.sin(clock * .8 + k) * .3), sx = p.sx - left | 0, sy = p.sy - top | 0;
    dot(sx, sy, p.d + .1, FLY[glow > .45 ? 0 : 1]);
    if (glow > .75) { dot(sx + 1, sy, p.d + .1, FLY[1]); dot(sx - 1, sy, p.d + .1, FLY[1]); dot(sx, sy - 1, p.d + .1, FLY[1]); dot(sx, sy + 1, p.d + .1, FLY[1]); }
  }
}
