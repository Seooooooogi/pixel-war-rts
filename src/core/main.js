// Camera and frame drawing. Orders, signs and panels are in controls.js.
'use strict';
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), $ = id => document.getElementById(id);
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
let map, VW = 480, VH = 300, scale = 2, image, view, vz, stamp;
const cam = { x: MAP_OX, y: MAP_OY, vx: 0, vy: 0 };
let clock = 0;

const phone = matchMedia('(max-width:900px),(pointer:coarse) and (max-height:500px)'); // the same condition as in the style sheet
let zoom = 0, zoomEnds = [0, 2], padX = 0, padY = 0; // padX, padY: the paper beside the map, on the page, when all of it fits
function fit() {
  // on a phone the ground lies between the two bars, so nothing important is hidden under them
  const forging = document.body.classList.contains('forging'), bars = forging || phone.matches && !document.body.classList.contains('atmenu'); // the map editor has bars of its own
  const shelf = phone.matches && !bars && $('panel').dataset.page === 'home' && !$('panel').hidden ? $('panel').firstElementChild.getBoundingClientRect() : null, above = shelf && shelf.width >= innerWidth && shelf.top > 60; // the start menu lies at the bottom of an upright phone: the ground fills what is left above it
  const top = bars ? Math.ceil($(forging ? 'forgetop' : 'top').getBoundingClientRect().bottom) : 0, floor = bars ? Math.floor($(forging ? 'forgebox' : 'squads').getBoundingClientRect().top) : above ? Math.ceil(shelf.top) : innerHeight;
  const dpr = window.devicePixelRatio || 1, w = Math.max(200, innerWidth * dpr), h = Math.max(200, (floor - top) * dpr);
  // whole device pixels per game pixel, and about as much ground on any screen
  const least = Math.max(1, Math.ceil(w / MAP_W), Math.ceil(h / MAP_H)), usual = Math.max(least, Math.round(Math.sqrt(w * h / (480 * 300))), phone.matches ? Math.round(dpr * 1.3) : 1); // men stay big enough to grab
  // zoomed out, the map may be narrower or lower than the screen, until its longer side fits
  zoomEnds = [Math.min(least, Math.max(1, Math.ceil(Math.min(w / MAP_W, h / MAP_H)))) - usual, Math.max(2, Math.ceil(usual * .8))];
  zoom = clamp(zoom, ...zoomEnds); scale = usual + zoom;
  const spare = !forging && document.body.classList.contains('atmenu') ? 1 : 0; // one more behind the edge, for the gliding view of demo.js
  VW = Math.min(MAP_W, Math.ceil(w / scale) + spare); VH = Math.min(MAP_H, Math.ceil(h / scale) + spare);
  canvas.width = VW; canvas.height = VH;
  padX = Math.max(0, w - VW * scale) / 2 / dpr; padY = Math.max(0, h - VH * scale) / 2 / dpr; canvas.style.padding = `${padY}px ${padX}px`;
  canvas.style.width = VW * scale / dpr + padX * 2 + 'px'; canvas.style.height = VH * scale / dpr + padY * 2 + 'px'; canvas.style.top = top + 'px';
  document.documentElement.style.setProperty('--ground', top + 'px'); document.documentElement.style.setProperty('--dock', innerHeight - floor + 'px');
  image = ctx.createImageData(VW, VH); view = new Uint32Array(image.data.buffer);
  vz = new Float32Array(VW * VH); stamp = new Uint8Array(VW * VH);
  scale /= dpr; zoomSigns();
}
const camLeft = () => clamp(Math.round(cam.x - VW / 2), 0, MAP_W - VW), camTop = () => clamp(Math.round(cam.y - VH / 2), 0, MAP_H - VH);

function shadeAt(i, r, g, b) { const c = view[i]; view[i] = rgb((c & 255) * r, (c >> 8 & 255) * g, (c >> 16 & 255) * b); }
function drawShadow(f, sx, sy, left, top) {
  for (let k = 0; k < f.sn; k++) {
    const x = sx + f.sx[k], y = sy + f.sy[k];
    if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
    const i = y * VW + x;
    if (stamp[i] || !map.flags[(y + top) * MAP_W + x + left]) continue;
    stamp[i] = 1;
    if (f.s[k] === 1) shadeAt(i, .54, .52, .72); else shadeAt(i, .36, .34, .56);
  }
}
function drawBody(f, sx, sy, depth) {
  for (let k = 0; k < f.n; k++) {
    const x = sx + f.x[k], y = sy + f.y[k];
    if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
    const i = y * VW + x, d = depth + f.d[k];
    if (d <= vz[i]) continue;
    vz[i] = d; view[i] = f.c[k];
  }
}
let blades = null; // the tufts of the map in flat lists, which are much quicker to go through
function packBlades() {
  const list = map.tufts.list, n = list.length, at = new Int32Array(n + 1);
  for (let k = 0; k < n; k++) at[k + 1] = at[k] + list[k].colors.length;
  blades = { of: map.tufts, x: Int16Array.from(list, t => t.ix), y: Int16Array.from(list, t => t.iy), phase: Uint8Array.from(list, t => t.phase), at, lit: new Uint32Array(at[n]), dim: new Uint32Array(at[n]), litGust: new Uint32Array(at[n]), dimGust: new Uint32Array(at[n]) };
  list.forEach((t, k) => { blades.lit.set(t.colors, at[k]); blades.dim.set(t.shaded, at[k]); });
  for (let k = 0; k < at[n]; k++) { blades.litGust[k] = glinting(blades.lit[k], 5); blades.dimGust[k] = glinting(blades.dim[k], 5); }
}
const bladeLean = new Int8Array(3 * 64 * 8); // for each strength of wind and phase, how far the k-th pixel of a blade leans over
function drawBlades(left, top, tick) {
  if (blades?.of !== map.tufts) packBlades();
  const { x: xs, y: ys, phase, at } = blades, { kinds, covered, shade } = map;
  for (let p = 0; p < 64; p++) {
    const q = p / 64 * 6.2832, gust = STILL ? 0 : Math.fround((Math.sin(tick * .8 + q) + .5 * Math.sin(tick * 2.1 + q * 2)) * .95 / 3);
    for (let b = 0; b < 3; b++) for (let k = 1; k < 8; k++) bladeLean[(b * 64 + p) * 8 + k] = Math.round((gust + b * .3) * k);
  }
  const rows = map.tufts.rows, end = rows[Math.min(MAP_H, top + VH + 4)], wind = gustNow(), bands = scene ? scene.bands : null; // ambient.js
  for (let n = rows[top]; n < end; n++) {
    const ix = xs[n], x0 = ix - left;
    if (x0 < 1 || x0 >= VW - 1) continue;
    const iy = ys[n], root = iy * MAP_W + ix;
    if (covered[root]) continue;
    const blown = bands ? GUSTS[bands[n] - wind & 255] : 0, lean = (blown * 64 + phase[n]) * 8, from = at[n], h = at[n + 1] - from;
    const colors = shade[root] ? blown > 1 ? blades.dimGust : blades.dim : blown > 1 ? blades.litGust : blades.lit;
    for (let k = 1; k <= h; k++) {
      const x = x0 + bladeLean[lean + k], y = iy - top - k;
      if (y < 0 || y >= VH || x < 0 || x >= VW) continue;
      const j = (y + top) * MAP_W + x + left, kind = kinds[j];
      if (kind !== KIND_GRASS && kind !== KIND_WHEAT && kind !== KIND_NONE || covered[j]) continue;
      view[y * VW + x] = colors[from + k - 1];
    }
  }
}
const FLASH = [rgb(255, 250, 220), rgb(255, 214, 96), rgb(240, 138, 52)], DUST = [rgb(214, 196, 158), rgb(184, 162, 126), rgb(146, 124, 104)];
function dot(x, y, d, color) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= VW || y >= VH || d <= vz[y * VW + x]) return;
  view[y * VW + x] = color;
}
function drawFire(left, top) {
  for (const s of shots) {
    const x0 = s.x0 - left, y0 = s.y0 - top;
    if (s.age < .07) {
      const dx = s.x1 - s.x0, dy = s.y1 - s.y0, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      if (s.big) for (let k = 0; k < 40; k++) { const r = hash(k, 3) * 11, a = (hash(k, 5) - .5) * (1 - r / 14) * 1.5, c = Math.cos(a), n = Math.sin(a); dot(x0 + (ux * c - uy * n) * r, y0 + (uy * c + ux * n) * r, s.d0 + 2, FLASH[r > 7 ? 2 : r > 3 ? 1 : 0]); }
      for (let k = 0; k < 6; k++) { dot(x0 + ux * k, y0 + uy * k, s.d0 + .6, FLASH[k >> 1]); if (k > 0 && k < 4) { dot(x0 + ux * k - uy, y0 + uy * k + ux, s.d0 + .6, FLASH[1 + (k > 2)]); dot(x0 + ux * k + uy, y0 + uy * k - ux, s.d0 + .6, FLASH[1 + (k > 2)]); } }
    }
    const q = s.age / s.long;
    if (q < 1.1) for (let k = 0; k < 9; k++) {
      const a = q - k * .012;
      if (a > .03 && a < 1) dot(lerp(s.x0, s.x1, a) - left, lerp(s.y0, s.y1, a) - top, lerp(s.d0, s.d1, a), FLASH[k < 3 ? 0 : 1]);
    }
  }
  for (const p of puffs) {
    if (p.age < 0 || !shownAt(p.x, p.y)) continue;
    const q = project(p.x, p.y, 0), life = p.age / .6;
    for (let k = 0; k < 9; k++) {
      if (hash(k, p.seed) < life - .15) continue;
      const a = hash(k, p.seed + 1) * 6.28, r = life * 5 * hash(k, p.seed + 2);
      dot(q.sx - left + Math.cos(a) * r, q.sy - top + Math.sin(a) * r * .5 - life * 7 * hash(k, p.seed + 3), q.d + .4, DUST[k % 3]);
    }
  }
}
// shells in the air, and what they leave behind
const SMOKE = [rgb(236, 226, 206), rgb(196, 184, 170), rgb(140, 128, 126), rgb(92, 82, 88)];
function drawBlasts(left, top) {
  for (const b of shells) {
    if (b.w === WEAPONS.frag) continue; // drawFrags
    if (b.w.salvo) { drawSalvo(b, left, top); continue; } // sovietlook.js
    const q = b.age / b.w.flight;
    if (b.team !== me && !shownAt(lerp(b.x0, b.x, q), lerp(b.y0, b.y, q))) continue;
    const p = project(lerp(b.x0, b.x, q), lerp(b.y0, b.y, q), 1 + Math.sin(q * 3.1416) * b.w.high), g = project(b.x, b.y, 0);
    flat(Math.round(p.sx) - left, Math.round(p.sy) - top, 2, 3, INK);
    if ((b.w.kind === 'mortar' || b.w.kind === 'heavy') && q > .45) for (let a = 0; a < 6.283; a += .5) dot(g.sx - left + Math.cos(a) * 14 * (1.2 - q), g.sy - top + Math.sin(a) * 7 * (1.2 - q), g.d + .5, INK);
  }
  for (const b of blasts) {
    if (b.age < 0 || !shownAt(b.x, b.y)) continue;
    const g = project(b.x, b.y, b.high || 0), life = b.age / 1.4, big = b.size || 1;
    for (let k = 0; k < 70 * big; k++) {
      const a = hash(k, b.seed) * 6.283, r = hash(k, b.seed + 1), up = hash(k, b.seed + 2), t = Math.min(1, b.age * (2.4 + up));
      if (hash(k, b.seed + 3) < life * 1.25 - .2) continue;
      const x = g.sx - left + Math.cos(a) * r * (6 + 12 * t) * big, y = g.sy - top + Math.sin(a) * r * (3 + 6 * t) * big - up * 30 * big * t * (1 - r * .5) + (k % 3 ? 0 : b.age * b.age * 14);
      const color = b.dust ? SMOKE[clamp(k % 3, 0, 2)] : b.age < .16 ? FLASH[k % 3] : b.age < .34 ? FLASH[1 + k % 2] : SMOKE[clamp((k % 3) + (r > .5 ? 1 : 0), 0, 3)], size = b.age < .5 ? 3 : 2;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) dot(x + i, y + j, g.d + 3, color);
    }
  }
}
function smoke(k, left, top) { // a burning wreck
  const g = project(k.x, k.y, 1.8), age = battle.time - k.at;
  for (let n = 0; n < 46; n++) {
    const t = (battle.time * .45 + hash(n, 61)) % 1, w = 2 + t * 9;
    if (hash(n, 63) < (age - 25) / 20) continue;
    const x = g.sx - left + (hash(n, 62) - .5) * w + t * 9, y = g.sy - top - t * 38, c = t < .14 ? FLASH[1 + n % 2] : SMOKE[clamp(3 - Math.floor(t * 2.6), 1, 3)];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dot(x + i, y + j, g.d + 4, c);
  }
}
let cleanFloor = null; // the untouched ground, put back when a match starts
const flatZ = (ix, iy) => (iy + .5 - MAP_OY) / (S * SIN) * COS; // the depth of level ground at a pixel
const dugAt = (ix, iy) => { const g = unproject(ix + .5, iy + .5), [x, y] = hitGround(heightsOf(chart), chart.most, g.x, g.y); return dug[cellAt(x, y)] === 1; }; // the same on a hill, where the floor of a trench may lie above level ground
function scorch(x, y) {
  freshCraters.push([x, y]);
  const g = project(x, y, 0), cx = Math.round(g.sx), cy = Math.round(g.sy);
  for (let j = -9; j <= 9; j++) for (let i = -16; i <= 16; i++) {
    const ix = cx + i, iy = cy + j, k = iy * MAP_W + ix, r = Math.hypot(i / 14, j / 7) + (hash(ix, iy) - .5) * .3;
    if (r > 1 || ix < 0 || iy < 0 || ix >= MAP_W || iy >= MAP_H || !map.kinds[k] || map.kinds[k] === KIND_WATER || (chart.lift ? chart.dug && dugAt(ix, iy) : chart.sunk && groundZ[k] < flatZ(ix, iy) - .02)) continue; // nor down in a trench
    map.floor[k] = rgb(...SOIL_TONES[clamp(Math.floor((r > .78 ? 2.9 : .4 + r * 1.2 + i / 14 * .9) + (bayerAt(ix, iy) - .5)), 0, 3)]);
    map.bare[k] = 1; // no grass here any more
  }
  compose(clamp(cx - 18, 0, MAP_W), clamp(cy - 11, 0, MAP_H), clamp(cx + 19, 0, MAP_W), clamp(cy + 12, 0, MAP_H));
}
function healGround() { // before a match: rebuild the houses and grow everything back
  const dirty = clearForts() || freshCraters.length || things.some(t => t.stage || (t.hp && t.hp < t.full) || coverTouched(t));
  freshCraters.length = 0;
  if (!cleanFloor) { cleanFloor = map.floor.slice(); return; }
  if (!dirty) return;
  map.floor.set(cleanFloor); map.bare.fill(0); coverReset();
  for (const t of things) { t.stage = 0; t.shaken = undefined; if (t.hp !== undefined) t.hp = t.full; if (t.tree) t.tree.down = false; }
  compose(); mapCells(); prepareNav();
}
// The ground with its water and grass moves only a dozen times a second, so while the view stands still the last picture of it serves again.
// It depends on nothing but what is in `now` below; compose() counts groundAge up whenever the map itself is drawn anew.
let groundKept = null, groundKey = [], birdsOver = false;
function drawGround(left, top, tick) {
  if (scene?.map !== map) readScene(); // ambient.js
  birdsOver = false; flock(() => { birdsOver = true; }); // their shadows lie under the grass, so everything is drawn while they pass
  const now = [map, map.tufts, scene, groundAge, left, top, VW, VH, tick, beatClock(), gustNow()], same = n => now.every((v, k) => k >= n || v === groundKey[k]);
  if (!birdsOver && groundKept?.length === view.length && same(now.length)) { view.set(groundKept); drawRings(left, top); return; }
  const still = same(8);
  groundKey = now;
  for (let y = 0; y < VH; y++) { const from = (y + top) * MAP_W + left; view.set(map.pix.subarray(from, from + VW), y * VW); }
  drawWaters(left, top);
  if (birdsOver || !still) { groundKept = null; drawRings(left, top); drawFlockShade(left, top); drawBlades(left, top, tick); return; }
  drawBlades(left, top, tick);
  groundSpare = groundKept = groundSpare?.length === view.length ? groundSpare : new Uint32Array(view.length);
  groundKept.set(view); drawRings(left, top);
}
let groundSpare = null; // the same memory again and again
function draw() {
  const [jx, jy] = shaking(), left = clamp(camLeft() + jx, 0, MAP_W - VW), top = clamp(camTop() + jy, 0, MAP_H - VH);
  for (let y = 0; y < VH; y++) { const from = (y + top) * MAP_W + left; vz.set(map.zb.subarray(from, from + VW), y * VW); }
  stamp.fill(0);
  drawGround(left, top, Math.floor(clock * 8) / 8);
  drawTerrain(left, top);
  drawGroundSigns(left, top);
  drawForts(left, top);
  drawFalling(left, top);
  drawSea(left, top);
  for (const f of fallen) {
    if (!shownAt(f.x, f.y)) continue;
    const p = project(f.x, f.y, -depthAt(f.x, f.y));
    drawBody(soldierFrames[frameOf(f.team, f.dir, POSE_DEAD)], Math.round(p.sx) - left, Math.round(p.sy) - top, p.d - .12);
  }
  for (const k of wrecks) {
    if (!shownAt(k.x, k.y)) continue;
    const p = project(k.x, k.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, [hulls, guns] = tracked(k.type), n = wreckCoat(k) * TANK_DIRS, h = hulls[(n + tankDir(k.hull)) * 2]; // a wreck
    if (k.type in CARS) { const [low, gun] = carWreck(k); drawShadow(low, sx, sy, left, top); drawBody(low, sx, sy, p.d); drawBody(gun, sx, sy, p.d); continue; }
    drawShadow(h, sx, sy, left, top); drawBody(h, sx, sy, p.d); drawBody(guns[n + tankDir(k.turret)], sx, sy, p.d);
  }
  let seen = 0;
  const on = [];
  for (const m of men) {
    if (!shown(m.squad)) continue;
    if (m.ship) { drawShip(m, left, top); continue; } // sealook.js
    const p = project(...feetOf(m), m.vehicle || m.squad.inside ? 0 : -depthAt(m.x, m.y)), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
    if (sx < -40 || sy < -20 || sx > VW + 40 || sy > VH + 40) continue;
    if (m.squad.inside) { drawAtWindow(m, sx, sy, p.d); continue; }
    if (m.squad.horde && drawBig(m, sx, sy, p.d, on, left, top)) continue; // zombieboss.js
    if (m.squad.type in CARS) { const [low, parts] = carParts(m); drawShadow(low, sx, sy, left, top); on.push(low, sx, sy, p.d); for (const part of parts) on.push(part, sx, sy, p.d + .02); continue; }
    if (m.vehicle) {
      const [hulls, guns] = tracked(m.squad.type), coat = m.paint ?? flagOf(m.team), h = hulls[(coat * TANK_DIRS + tankDir(m.yaw)) * 2 + (Math.floor(m.rolled * 5) & 1)], t = guns[coat * TANK_DIRS + tankDir(m.turret)], back = m.recoil > 0 ? 1 : 0;
      drawShadow(h, sx, sy, left, top); drawShadow(t, sx, sy, left, top);
      on.push(h, sx, sy, p.d, t, sx - Math.round(Math.cos(m.turret + .785) * back), sy, p.d + .02); continue;
    }
    const f = soldierFrames[frameOf(m.look, dirOf(m), m.pose)];
    seen++; on.push(f, sx, sy, p.d); if (!depthAt(m.x, m.y)) drawShadow(f, sx, sy, left, top); // a trench is in shade already
  }
  for (let k = 0; k < on.length; k += 4) drawBody(on[k], on[k + 1], on[k + 2], on[k + 3]);
  const beat = STILL ? 0 : Math.floor(clock * 8);
  for (const t of TREES) {
    if (t.down) continue;
    const p = project(t.x, t.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
    if (sx < -50 || sy < 0 || sx > VW + 50 || sy > VH + 90) continue;
    drawBody(treeKinds[t.kind].frames[(beat + t.phase) % TREE_FRAMES], sx, sy, p.d);
  }
  for (const k of wrecks) if (shownAt(k.x, k.y)) smoke(k, left, top);
  drawOilSmoke(left, top);
  drawSeaFire(left, top);
  drawFire(left, top);
  drawFlames(left, top);
  drawBlasts(left, top);
  drawFrags(left, top); drawBlows(left, top);
  drawDust(left, top);
  drawBreeze(left, top);
  drawFog(left, top);
  drawSmoke(left, top);
  if (!chart.only) POINTS.forEach((pt, k) => { // drawn over the fog: who owns a point is always known, and a dimmed white flag would look like the enemy's blue
    if (offStorey(pt)) return; // missions-indoor.js
    const p = project(pt.x, pt.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
    if (sx < -40 || sy < 0 || sx > VW + 40 || sy > VH + 70) return;
    const f = flagFrames[((pt.kind === 'victory' ? 3 : 0) + pt.owner) * FLAG_WAVE + (STILL ? 0 : (Math.floor(clock * 8) + k * 3) % FLAG_WAVE)];
    drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
    for (let k = 0; k < f.n; k++) { // behind a building every other pixel shows, so that the flag can be found and pressed
      const x = sx + f.x[k], y = sy + f.y[k];
      if ((x + y) & 1 && hidden(x, y, left, top) && p.d + f.d[k] < vz[y * VW + x]) view[y * VW + x] = f.c[k];
    }
  });
  drawRockets(left, top);
  drawStrikes(left, top); drawSupport(left, top); drawAirdrops(left, top); drawSky(left, top); drawBirds(left, top);
  drawPlans(left, top);
  drawAid(left, top);
  drawMarkers(left, top);
  drawPlacing(left, top);
  drawWorks(left, top); // terrain-more.js
  drawBadges(left, top);
  drawAim(left, top);
  drawMissionSigns(left, top);
  drawLesson(left, top);
  ctx.putImageData(image, 0, 0);
  return seen;
}

// the star that marks a victory point everywhere: over its flag, on the small map and in the score
const OWNER = [[244, 196, 74], [88, 132, 196]]; // the flag colours, also used on the small map
const STAR = ['.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.###...###.', '.#.......#.'];
function star(put) {
  const on = (i, j) => STAR[j]?.[i] === '#';
  for (let j = -1; j <= 10; j++) for (let i = -1; i <= 11; i++) if (on(i, j)) put(i - 5, j - 5, false); else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) put(i - 5, j - 5, true);
}
/* ---------- small map ---------- */
const mini = $('mini'), mctx = mini.getContext('2d'), MINI = 5;
let miniBase, miniTint, miniOwners = '', miniSector;
function makeMini() {
  mini.width = Math.ceil(MAP_W / MINI); mini.height = Math.ceil(MAP_H / MINI);
  miniBase = mctx.createImageData(mini.width, mini.height);
  const out = new Uint32Array(miniBase.data.buffer);
  for (let y = 0; y < mini.height; y++) for (let x = 0; x < mini.width; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 0; j < MINI; j += 2) for (let i = 0; i < MINI; i += 2) { const c = map.pix[Math.min(MAP_H - 1, y * MINI + j) * MAP_W + Math.min(MAP_W - 1, x * MINI + i)]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; n++; }
    const k = n / (chart.dim || 1), c = rgb(r / k, g / k, b / k); out[y * mini.width + x] = map.kinds[Math.min(MAP_H - 1, y * MINI + 2) * MAP_W + Math.min(MAP_W - 1, x * MINI + 2)] || (r + g + b) / n < 760 ? c : 0;
  }
  miniSector = new Uint8Array(out.length); miniTint = mctx.createImageData(mini.width, mini.height);
  for (let y = 0; y < mini.height; y++) for (let x = 0; x < mini.width; x++) { const w = unprojectMap((x + .5) * MINI, (y + .5) * MINI); miniSector[y * mini.width + x] = sectorOf[cellAt(w.x, w.y)]; }
}
function tintMini() { // the ground in its owner's colour, paler where supply is cut
  const from = new Uint32Array(miniBase.data.buffer), to = new Uint32Array(miniTint.data.buffer);
  for (let i = 0; i < from.length; i++) {
    const p = POINTS[miniSector[i]], c = from[i], m = p.owner < 2 && !chart.only ? OWNER[p.owner] : null, k = p.supplied ? .5 : .22;
    to[i] = !c || !m ? c : rgb(lerp(c & 255, m[0], k), lerp(c >> 8 & 255, m[1], k), lerp(c >> 16 & 255, m[2], k));
  }
}
function drawMini() {
  const now = POINTS.map(p => p.owner + (p.supplied ? 's' : '')).join();
  if (now !== miniOwners) { miniOwners = now; tintMini(); }
  mctx.putImageData(fogMini(), 0, 0);
  if (!chart.only) for (const pt of POINTS) {
    if (offStorey(pt)) continue;
    const p = project(pt.x, pt.y, 0), x = p.sx / MINI | 0, y = p.sy / MINI | 0, r = 3;
    if (pt.kind === 'victory') { star((i, j, edge) => { mctx.fillStyle = edge ? '#1c1b19' : pt.owner < 2 ? `rgb(${OWNER[pt.owner]})` : '#fff'; mctx.fillRect(x + i, y + j, 1, 1); }); continue; }
    if (pt.kind === 'base') { hut((i, j, edge) => { mctx.fillStyle = edge ? '#1c1b19' : flashing(pt) ? '#de4a3a' : `rgb(${OWNER[pt.owner]})`; mctx.fillRect(x + i, y + j, 1, 1); }); continue; }
    mctx.fillStyle = '#1c1b19'; mctx.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
    mctx.fillStyle = pt.owner < 2 ? `rgb(${OWNER[pt.owner]})` : '#f4f0e4'; mctx.fillRect(x - r + 1, y - r + 1, r * 2 - 1, r * 2 - 1);
  }
  for (const m of men) { if (!shown(m.squad)) continue; const p = project(m.x, m.y, 0); mctx.fillStyle = m.team !== me ? '#fff' : isOwn(m.squad) ? '#1c1b19' : '#2f8a3c'; mctx.fillRect(p.sx / MINI | 0, p.sy / MINI | 0, m.vehicle ? 4 : 2, m.vehicle ? 4 : 2); }
  drawMiniStrikes(); drawMiniSupport(); drawMiniAirdrops();
  drawMissionMini();
  mctx.strokeStyle = '#1c1b19'; mctx.strokeRect((camLeft() / MINI | 0) + .5, (camTop() / MINI | 0) + .5, (VW / MINI | 0) - 1, (VH / MINI | 0) - 1);
}

/* ---------- camera ---------- */
const KEYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const down = new Set();
const jump = e => { const r = mini.getBoundingClientRect(); cam.x = (e.clientX - r.left) / r.width * MAP_W; cam.y = (e.clientY - r.top) / r.height * MAP_H; hold(); };
mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jump(e); });
mini.addEventListener('pointermove', e => { if (e.buttons) jump(e); });
function hold() { cam.x = clamp(cam.x, VW / 2, MAP_W - VW / 2); cam.y = clamp(cam.y, VH / 2, MAP_H - VH / 2); }
function moveCamera(dt) {
  let x = 0, y = 0;
  for (const k of down) { x += KEYS[k][0]; y += KEYS[k][1]; }
  cam.vx += (x * 330 - cam.vx) * Math.min(1, dt * 12); cam.vy += (y * 260 - cam.vy) * Math.min(1, dt * 12);
  cam.x += cam.vx * dt; cam.y += cam.vy * dt; hold();
}

/* ---------- loop ---------- */
let last = 0, frames = 0, since = 0, running = false;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  clock += dt; moveCamera(dt); carry(dt); carryStrike(dt); carryPlacing(dt);
  if (battle.online) stepOnline(dt); else if (running && !halted) { if (battle.watch) stepFast(dt); else step(dt); }
  stepDemo(dt);
  if (!screenCovered || $('panel').hidden) draw(); // app.js: a page may hide the whole field
  if (frames % 6 === 0) { refreshPanels(); hum(running && !halted); }
  if (frames % 6 === 3) drawMini(); // not in the same frame as the panels
  stepLesson(dt); stepWatch(dt); stepMenu(dt);
  frames++;
  if (now - since > 1000) { $('fps').textContent = Math.round(frames * 1000 / (now - since)) + ' fps'; frames = 0; since = now; }
  requestAnimationFrame(frame);
}
function start() {
  bakeTrees(); bakeSoldiers(); bakeFlags(); bakeTanks(); bakeBattlefield();
  prepareNav(); prepareSectors(); fit(); makeMini(); newBattle(); makePanels();
  $('loading').remove(); document.body.classList.add('on');
  const p = project(-16, 0, 0); cam.x = p.sx; cam.y = p.sy; hold();
  addEventListener('resize', () => { fit(); hold(); });
  new ResizeObserver(() => { if (phone.matches) { fit(); hold(); } }).observe($('top')); new ResizeObserver(() => { if (phone.matches) { fit(); hold(); } }).observe($('squads'));
  $('go').focus({ preventScroll: true });
  dispatchEvent(new Event('battlefieldready'));
  requestAnimationFrame(t => { last = since = t; frame(t); });
  setTimeout(cook, 60);
}
addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => setTimeout(start, 30))); // not before every script has arrived
