// The ground as it is seen: the map with its water, its grass, its trees and the fog of war, ready made in two pictures. One is shown while the next is painted,
// a few rows in every frame, so no single frame has to do all the work. draw() copies it with drawGround(), fog and all, draws whatever stands or moves on it,
// and drawFog() at the end only has to dim the pixels that something was drawn on. Whoever changes the colour of the ground in between reads it with bareAt(). The pictures are as large as the map, but only the part around the view is kept up.
// compose() reports with soilGround() which part of the map has changed. Only a picture: nothing here is saved or feeds back into the fighting.
'use strict';
const GROUND = {
  pace: 10, wild: 20,  // new pictures a second; in driving snow and sand, whose gusts move fast
  rim: 8, lead: 2.5,   // pixels kept ready around the view; and for how many pictures ahead of a moving view
  parts: 5,            // a slow browser paints at most one of so many parts in a frame, so that water and grass get slower and not the game
  far: 96,             // at most so many pixels ahead
  blade: 8,            // a blade of grass is lower and leans less than this
};
const newGround = () => ({ color: new Uint32Array(MAP_W * MAP_H), lit: new Uint32Array(MAP_W * MAP_H), deep: new Float32Array(MAP_W * MAP_H), dim: new Uint8Array(MAP_H << 5), light: new Uint8Array(NAV * NAV), x0: 0, y0: 0, x1: 0, y1: 0, done: 0, turn: -1, time: 0, map: null });
const signed = a => a.signed || (a.signed = new Int32Array(a.buffer, a.byteOffset, a.length)); // the same memory read as whole numbers with a sign, which compare much faster
let groundShown = newGround(), groundNext = newGround(), groundTables = null, soiled = [];
const groundWay = { left: 0, top: 0, clock: 0, vx: 0, vy: 0, frame: 0 }; // how the view moves, in pixels a second
const groundPace = () => battle.sky?.fall === 'blizzard' || battle.sky?.fall === 'sand' ? GROUND.wild : GROUND.pace;
function soilGround(x0, y0, x1, y1) { // this part of the map has been drawn anew
  const b = GROUND.blade; // grass that grew there may have leaned out of it
  soiled.push([Math.max(0, x0 - b), Math.max(0, y0 - b), Math.min(MAP_W, x1 + b), Math.min(MAP_H, y1 + b)]);
}
const stood = []; // the trees as they are in the pictures: the tree, or null once it is down
function treeBox(t) { const p = project(t.x, t.y, 0), x = Math.round(p.sx), y = Math.round(p.sy), [a, b, c, d] = swayOf(treeKinds[t.kind]); return [x + a, y + b, x + c, y + d]; }
function swayOf(kind) { // how far its pictures reach from the foot, whichever way it sways
  if (kind.sway) return kind.sway;
  let a = 0, b = 0, c = 0, d = 0;
  for (const f of kind.frames) for (let k = 0; k < f.n; k++) { a = Math.min(a, f.x[k]); b = Math.min(b, f.y[k]); c = Math.max(c, f.x[k] + 1); d = Math.max(d, f.y[k] + 1); }
  return kind.sway = [a, b, c, d];
}
function watchTrees() { // one that falls, or is set in the map editor, is a change of the ground
  for (let k = 0, n = Math.max(TREES.length, stood.length); k < n; k++) {
    const t = TREES[k], now = t && !t.down ? t : null, was = stood[k] || null;
    if (now === was) continue;
    for (const o of [was, now]) if (o) soilGround(...treeBox(o));
    stood[k] = now;
  }
  stood.length = TREES.length;
}
function paintTrees(g, x0, y0, x1, y1) {
  const beat = Math.floor(g.time * 8), pix = g.color, deep = g.deep;
  for (const t of stood) {
    if (!t) continue;
    const p = project(t.x, t.y, 0), sx = Math.round(p.sx), sy = Math.round(p.sy), kind = treeKinds[t.kind], [a, b, c, d] = swayOf(kind);
    if (sx + c <= x0 || sx + a >= x1 || sy + d <= y0 || sy + b >= y1) continue;
    const f = kind.frames[(beat + t.phase) % TREE_FRAMES], { x: fx, y: fy, c: fc, d: fd, n } = f;
    for (let k = 0; k < n; k++) {
      const x = sx + fx[k], y = sy + fy[k];
      if (y < y0 || y >= y1 || x < x0 || x >= x1) continue;
      const i = y * MAP_W + x, z = p.d + fd[k];
      if (z > deep[i]) { deep[i] = z; pix[i] = fc[k]; }
    }
  }
}
function readTables(g) { // where the lanes of water stand and how far the grass leans at the time of this picture
  if (groundTables === g) return;
  groundTables = g;
  for (let n = 0; n < LANES; n++) laneAt[n] = Math.floor(g.time * lanePace[n]);
  for (let s = 0; s < 256; s++) lapAt[s] = 2.6 + 2 * Math.sin(g.time * 1.5 + s * .0491);
  for (let p = 0; p < 64; p++) {
    const q = p / 64 * 6.2832, gust = STILL ? 0 : Math.fround((Math.sin(g.time * .8 + q) + .5 * Math.sin(g.time * 2.1 + q * 2)) * .95 / 3);
    for (let b = 0; b < 3; b++) for (let k = 1; k < 8; k++) bladeLean[(b * 64 + p) * 8 + k] = Math.round((gust + b * .3) * k);
  }
}
function beginGround(g, turn, left, top) { // nothing is painted yet
  const pace = groundPace(), rim = GROUND.rim, lead = Math.max(GROUND.lead / pace, (GROUND.parts * 2 + 1) * groundWay.frame), ahead = v => clamp(Math.round(v * lead), -GROUND.far, GROUND.far), ax = ahead(groundWay.vx), ay = ahead(groundWay.vy);
  g.x0 = Math.max(0, left - rim + Math.min(0, ax)) & ~1; g.x1 = Math.min(MAP_W, left + VW + rim + Math.max(0, ax) + 1 & ~1);
  g.y0 = Math.max(0, top - rim + Math.min(0, ay)); g.y1 = Math.min(MAP_H, top + VH + rim + Math.max(0, ay));
  g.done = g.y0; g.turn = turn; g.time = STILL ? 0 : turn / pace; g.map = map; g.scene = scene; g.tufts = map.tufts; g.sky = battle.sky;
  if (groundTables === g) groundTables = null;
  stepLight(); g.light.set(step16); // fog.js
}
function paintGround(g, y0, y1, x0 = g.x0, x1 = g.x1) { // rows y0 to y1, whole and finished
  if (y0 >= y1 || x0 >= x1) return;
  readTables(g);
  const pix = g.color;
  if (x0 === g.x0 && x1 === g.x1) g.dim.fill(0, y0 << 5, y1 << 5);
  for (let y = y0; y < y1; y++) { const from = y * MAP_W + x0, to = from + x1 - x0; pix.set(map.pix.subarray(from, to), from); g.deep.set(map.zb.subarray(from, to), from); }
  if (scene.open) paintWater(pix, g.time, x0, y0, x1, y1); // ambient.js
  paintBlades(pix, g.time, x0, y0, x1, y1); // main.js
  paintTrees(g, x0, y0, x1, y1);
  dimGround(g, x0, y0, x1, y1);
}
function dimGround(g, x0, y0, x1, y1) { // each pixel is dimmed by the spot it really stands on, so roofs go with their walls
  const full = skyGraded ? 255 : 64, most = skyGraded ? 4608 : 2304; // at night and in rain even ground in sight is shaded, and in most other weather
  const near = COS / R2 / CELL, wide = 1 / S / R2 / CELL, r = DIM, pix = signed(g.color), out = signed(g.lit), dim = g.dim, lights = g.light, deep = g.deep;
  for (let y = y0; y < y1; y++) {
    // the screen position and depth of a pixel give back its spot on the ground, in cells; two neighbours share one answer
    const a = (y + .5 - MAP_OY) / S * SIN / R2 / CELL - NAV0 / CELL, row = (y & 3) * 4, end = y * MAP_W + x1;
    out.set(pix.subarray(y * MAP_W + x0, end), y * MAP_W + x0);
    let u = ((x0 & ~1) + 1 - MAP_OX) * wide;
    for (let i = y * MAP_W + (x0 & ~1), x = x0 & ~1; i < end; i += 2, x += 2, u += 2 * wide) {
      let d = deep[i];
      if (d < -1e8 && (d = deep[i + 1]) < -1e8) continue; // the paper around the map
      const v = a + d * near, cx = v + u | 0, cy = v - u | 0;
      if (cx < 0 || cy < 0 || cx >= NAV || cy >= NAV) continue;
      const light = lights[cy * NAV + cx];
      if (light >= full) continue;
      dim[y << 5 | x >> 5] = 1; // x is even, so both are in the same 32
      let n = (light + BAYER16[row + (x & 3)] >> 4) * 768;
      if (n <= most && x >= x0 && deep[i] >= -1e8) { const c = pix[i]; out[i] = 0xff000000 | r[n + (c & 255)] | r[n + 256 + (c >> 8 & 255)] | r[n + 512 + (c >> 16 & 255)]; }
      n = (light + BAYER16[row + (x + 1 & 3)] >> 4) * 768;
      if (n <= most && x + 1 < x1 && deep[i + 1] >= -1e8) { const c = pix[i + 1]; out[i + 1] = 0xff000000 | r[n + (c & 255)] | r[n + 256 + (c >> 8 & 255)] | r[n + 512 + (c >> 16 & 255)]; }
    }
  }
}
function relight(g) { // lightning (weather.js) changes the light from frame to frame, and nothing else
  stepLight(); g.light.set(step16); g.dim.fill(0, g.y0 << 5, g.y1 << 5); dimGround(g, g.x0, g.y0, g.x1, g.y1);
}
let flashed = 0, relit = 0; // the time of the last lightning, for pictures that were begun in it; and when the light of one was last done again
const groundFits = (g, left, top) => g.map === map && g.tufts === map.tufts && g.scene === scene && g.sky === battle.sky && left >= g.x0 && top >= g.y0 && left + VW <= g.x1 && top + VH <= g.y1;
function repairGround(g, to) { // the parts that compose() has changed, as far as this picture has been painted
  for (const [x0, y0, x1, y1] of soiled) paintGround(g, Math.max(g.y0, y0), Math.min(to, y1), Math.max(g.x0, x0), Math.min(g.x1, x1));
}
function keepGround(left, top) {
  const flash = boltLit || boltAge() >= 0;
  if (flash) flashed = clock;
  else if (clock < flashed) flashed = 0; // a new battle
  const was = groundShown;
  turnGround(left, top);
  if ((flash && Math.abs(clock - relit) > .03) || (!flash && groundShown.flash) || (was !== groundShown && groundShown.begun <= flashed)) { relight(groundShown); groundShown.flash = flash; relit = clock; }
}
function turnGround(left, top) { // has the picture for this moment ready, and goes on with the next one
  if (scene?.map !== map) readScene(); // ambient.js
  if (blades?.of !== map.tufts) packBlades();
  watchTrees();
  const way = groundWay, gone = clock - way.clock, pace = groundPace(), at = clock * pace, turn = Math.floor(at);
  if (gone > 0) { const k = gone < .5 ? 1 : 0; way.frame = Math.min(gone, .1); way.vx = (left - way.left) / gone * k; way.vy = (top - way.top) / gone * k; way.left = left; way.top = top; way.clock = clock; }
  if (!groundFits(groundShown, left, top) || Math.abs(turn - groundShown.turn) > pace) {
    beginGround(groundShown, turn, left, top); paintGround(groundShown, groundShown.y0, groundShown.y1);
    groundNext.turn = -1; soiled = [];
  }
  if (groundNext.turn >= 0) {
    if (soiled.length) repairGround(groundNext, groundNext.done);
  }
  if (soiled.length) { repairGround(groundShown, groundShown.y1); soiled = []; }
  if (groundNext.turn < 0 || !groundFits(groundNext, left, top)) { if (gone <= 0) return; beginGround(groundNext, Math.max(turn, groundShown.turn) + 1, left, top); groundNext.begun = clock; groundNext.from = at; }
  // as many rows as time has passed, and in a slow browser never more than one part of them in one frame
  const g = groundNext, high = g.y1 - g.y0, share = clamp((at + Math.min(gone * pace, 1) - g.from) / Math.max(.2, g.turn - g.from), 0, 1), to = Math.min(g.y0 + Math.ceil(high * share), g.done + Math.ceil(high / GROUND.parts));
  if (to > g.done) { paintGround(g, g.done, to); g.done = to; }
  if (g.done >= g.y1 && at >= g.turn) { groundNext = groundShown; groundShown = g; groundNext.turn = -1; }
}
let bare = false, bareFrom = 0; // from drawGround() to drawFog(); and the pixel of the map in the corner of the view
function bareAt(i, j = bareFrom + (i / VW | 0) * MAP_W + i % VW) { // the colour of a pixel of the view before the fog; j: the same pixel of the map, for whoever knows it
  const c = view[i];
  return bare && c === groundShown.lit[j] ? groundShown.color[j] : c;
}
const underTree = i => groundShown.deep[i] !== map.zb[i]; // a pixel of the map that a tree stands in front of
function drawGround(left, top) { // and how near every pixel is
  keepGround(left, top);
  const { lit, deep } = groundShown;
  for (let y = 0; y < VH; y++) { const i = (y + top) * MAP_W + left; view.set(lit.subarray(i, i + VW), y * VW); vz.set(deep.subarray(i, i + VW), y * VW); }
  bare = true; bareFrom = top * MAP_W + left;
  drawRings(left, top); drawFlockShade(left, top); // ambient.js
}
const oddAt = new Int32Array(MAP_W), oddWas = new Int32Array(MAP_W);
function drawFog(left, top) { // what was drawn on the ground is dimmed pixel by pixel, the rest is ready
  const full = skyGraded ? 255 : 64, most = skyGraded ? 4608 : 2304, near = COS / R2 / CELL, wide = 1 / S / R2 / CELL, r = DIM;
  const lights = groundShown.light, deep = vz, lit = signed(groundShown.lit), pix = signed(view), dim = groundShown.dim;
  bare = false;
  for (let iy = 0; iy < VH; iy++) {
    const from = iy * VW, end = from + VW, shift = (iy + top) * MAP_W + left - from;
    let odd = 0;
    for (let i = from; i < end;) { // 32 pixels of the map at a time; where the ground is in full light nothing is dimmed
      const x = i - from + left, stop = Math.min(end, i + 32 - (x & 31));
      if (!dim[iy + top << 5 | x >> 5]) { i = stop; continue; }
      for (; i < stop; i++) { const c = pix[i]; if (c !== lit[i + shift]) { oddAt[odd] = i; oddWas[odd++] = c; } }
    }
    if (!odd) continue;
    const a = (iy + top + .5 - MAP_OY) / S * SIN / R2 / CELL - NAV0 / CELL, row = ((iy + top) & 3) * 4;
    for (let k = 0; k < odd; k++) {
      const i = oddAt[k], c = oddWas[k], d = deep[i];
      if (d < -1e8) continue;
      const x = i - from + left, u = ((x & ~1) + 1 - MAP_OX) * wide, v = a + d * near, cx = v + u | 0, cy = v - u | 0;
      if (cx < 0 || cy < 0 || cx >= NAV || cy >= NAV) continue;
      const light = lights[cy * NAV + cx];
      if (light >= full) continue;
      const n = (light + BAYER16[row + (x & 3)] >> 4) * 768;
      if (n <= most) pix[i] = 0xff000000 | r[n + (c & 255)] | r[n + 256 + (c >> 8 & 255)] | r[n + 512 + (c >> 16 & 255)];
    }
  }
}
