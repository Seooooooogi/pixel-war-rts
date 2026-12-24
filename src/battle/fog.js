// Fog of war: what each side can see, what the computer remembers, and how the unseen ground is drawn.
// Both sides live by the same rules. Works from the nav grid alone, so it fits any map.
'use strict';
const SIGHT = { man: 20, tank: 16, inside: 24, flag: 6, base: 13, noise: 27, every: .24, keep: .8, memory: 40 };
const seen = [new Uint8Array(NAV * NAV), new Uint8Array(NAV * NAV)];
const memory = [new Map(), new Map()]; // squad -> where and how it was last seen
let fogClock = 0, fogTurn = 0;
const spotted = (s, team) => s.team === team || battle.time - (s.seenAt ?? -99) < SIGHT.keep;
const allSeen = () => !!(battle.over || battle.watch || battle.draft);      // the fog is lifted after a match, and for a spectator
const shown = s => allSeen() || spotted(s, me);               // may the player see this squad?
const shownAt = (x, y) => allSeen() || seen[me][cellAt(x, y)] > 0;
const betray = s => { s.loud = battle.time; };             // firing gives a squad away

const rayFans = new Map(); // the directions of the rays for each reach
// What stops the eye in each cell, gathered once before a side looks around: 1 a wall or a closed door, 2 smoke.
// Whoever stands where he stood keeps what he saw, until something of this changes.
const blinds = new Uint8Array(NAV * NAV), lastSeen = new WeakMap(); // lastSeen: man or flag -> { x, y, range, age, cells }
let sightAge = 0, sightHills = null;
addEventListener('mapchange', () => { sightAge++; });
function readSight() {
  const walls = nav, doors = shut, smoke = veil, to = blinds;
  let changed = sightHills !== tall; sightHills = tall;
  for (let c = 0; c < NAV * NAV; c++) {
    const v = (walls[c] === 2 || doors[c] ? 1 : 0) | (smoke[c] ? 2 : 0);
    if (to[c] !== v) { to[c] = v; changed = true; }
  }
  if (changed) sightAge++;
}
function lookBy(who, grid, x, y, range) {
  const last = lastSeen.get(who);
  if (!last || last.x !== x || last.y !== y || last.range !== range || last.age !== sightAge) {
    lastSeen.set(who, { x, y, range, age: sightAge, cells: null }); // he may be on his way, so nothing is kept yet
    return lookFrom(grid, x, y, range);
  }
  if (!last.cells) {
    const own = lookGrid.fill(0), list = [];
    lookFrom(own, x, y, range);
    for (let c = 0; c < NAV * NAV; c++) if (own[c]) list.push(c);
    last.cells = Uint16Array.from(list);
  }
  const cells = last.cells;
  for (let k = 0; k < cells.length; k++) grid[cells[k]] = 1;
}
const lookGrid = new Uint8Array(NAV * NAV);
function lookFrom(grid, x, y, range) { // rays outward until something tall stands in the way; after readSight()
  const rays = Math.ceil(range * 13), steps = Math.ceil(range / CELL);
  let fan = rayFans.get(rays);
  if (!fan) {
    if (rayFans.size > 60) rayFans.clear();
    rayFans.set(rays, fan = new Float64Array(rays * 2));
    for (let k = 0; k < rays; k++) { const a = k / rays * 6.28319; fan[k * 2] = Math.cos(a) * CELL; fan[k * 2 + 1] = Math.sin(a) * CELL; }
  }
  grid[cellAt(x, y)] = 1;
  const stops = blinds, hills = tall, eye = hills === null ? 0 : hills[cellAt(x, y)], over = FRONT.high.eye * 10; // nobody sees what lies behind a hill higher than both, terrain-more.js
  for (let k = 0; k < rays; k++) {
    const dx = fan[k * 2], dy = fan[k * 2 + 1];
    let px = x, py = y, thick = 0, top = 0;
    for (let n = 0; n < steps; n++) {
      px += dx; py += dy;
      if (px > -NAV0 || px < NAV0 || py > -NAV0 || py < NAV0) break;
      const c = Math.min(NAV - 1, (py - NAV0) / CELL | 0) * NAV + Math.min(NAV - 1, (px - NAV0) / CELL | 0), stop = stops[c];
      if (hills === null) grid[c] = 1;
      else { const h = hills[c]; if (h > top) top = h; if (top <= eye + over || top <= h + over) grid[c] = 1; }
      if (stop !== 0 && ((n && stop & 1) || (stop & 2 && ++thick > 3))) break; // walls, and a few steps into smoke
    }
  }
}
function wholeWalls(grid) { // a building with one visible wall is visible as a whole, roof and all
  if (chart.indoor) return wallEdges(grid); // indoor.js
  const next = wallQueue, walls = nav;
  let left = 0;
  for (let c = 0; c < NAV * NAV; c++) if (grid[c] && walls[c] === 2) next[left++] = c;
  while (left) {
    const c = next[--left];
    if (walls[c - 1] === 2 && !grid[c - 1]) { grid[c - 1] = 1; next[left++] = c - 1; }
    if (walls[c + 1] === 2 && !grid[c + 1]) { grid[c + 1] = 1; next[left++] = c + 1; }
    if (walls[c - NAV] === 2 && !grid[c - NAV]) { grid[c - NAV] = 1; next[left++] = c - NAV; }
    if (walls[c + NAV] === 2 && !grid[c + NAV]) { grid[c + NAV] = 1; next[left++] = c + NAV; }
  }
}
const wallQueue = new Int32Array(NAV * NAV);
function lookAround(t) {
  const grid = seen[t].fill(0), foes = squads.filter(s => s.team !== t && s.men.length && !s.riding);
  readSight();
  lookFromAbove(t, grid);
  for (const s of squads) {
    if (s.team !== t || !s.men.length || s.riding) continue;
    const who = s.inside ? s.men : s.men.length > 1 ? [s.men[0], s.men[s.men.length - 1]] : s.men;
    for (const m of who) lookBy(m, grid, m.x, m.y, (s.type === 'sniper' ? (s.inside ? SIGHT.perch : SIGHT.sniper) : s.inside ? SIGHT.inside : m.vehicle ? SIGHT[s.type] : SIGHT.man) * skyReach() * highSight(m) * galeReach() * (chart.sight || 1));
  }
  for (const p of POINTS) if (p.owner === t) lookBy(p, grid, p.x, p.y, p.kind === 'base' ? SIGHT.base : SIGHT.flag);
  wholeWalls(grid);
  for (const s of foes) {
    if (lurksFrom(s, t) || diveHides(s, t) || cloakHides(s, t)) continue; // terrain.js, sea.js, sovietboss.js
    const heard = battle.time - (s.loud ?? -99) < 1.5 && men.some(m => m.team === t && Math.hypot(m.x - s.x, m.y - s.y) < SIGHT.noise * skyNoise);
    if (!heard && !s.men.some(m => grid[cellAt(m.x, m.y)]) && !bunkerHeard(s, t)) continue;
    s.seenAt = battle.time;
    if (t === me && s.type === 'tank' && !s.met) { s.met = true; hear('alarm'); tell('적 전차가 나타났습니다. 대전차포나 로켓조를 준비하세요'); }
    if (t === me && s.type === 'heavy' && !s.met) { s.met = true; hear('alarm'); tell(`적 ${nameOf(1 - me, 'heavy')}입니다. ${lobs(s) ? '멀리서 쏘니 흩어지고, 옆으로 돌아 바짝 붙으세요' : '앞은 거의 뚫리지 않습니다. 옆과 뒤를 노리세요'}`); }
    if (t === me && s.type in CARS && !s.met) { s.met = true; if (!battle.metCars) { battle.metCars = true; tell(`적 ${nameOf(s.team, s.type)}입니다. 로켓조나 대전차포가 잘 통하고, 모여 쏘면 총알도 듣습니다`); } }
    if (s.state === 'retreat') memory[t].delete(s);
    else memory[t].set(s, { ghost: true, convoy: s.convoy, team: s.team, type: s.type, size: s.size, rank: s.rank, state: 'hold', fear: 0, x: s.x, y: s.y, inside: s.inside, men: s.men.map(m => ({ x: m.x, y: m.y, hp: m.hp })), at: battle.time });
  }
}
function knownFoes(t) { // what a side may act on: squads in sight, and ghosts of those that slipped away
  const out = [];
  for (const [s, g] of memory[t]) {
    if (!s.men.length) { memory[t].delete(s); continue; }
    if (spotted(s, t)) { if (s.state !== 'retreat') out.push(s); }
    else if (battle.time - g.at > SIGHT.memory || (battle.time - g.at > 1.5 && seen[t][cellAt(g.x, g.y)])) memory[t].delete(s);
    else out.push(g);
  }
  return out;
}
function stepFog(dt) { // the two sides take turns, so no single frame does all the work
  if ((fogClock -= dt) > 0) return;
  fogClock = SIGHT.every / 2; fogTurn = 1 - fogTurn;
  lookAround(fogTurn);
  if (fogTurn === me) soften();
}
function resetFog() {
  for (const m of memory) m.clear();
  fogClock = fogTurn = 0; // not left over from the last match
  lookAround(0); lookAround(1); soften(); light.set(lightGoal);
}
addEventListener('mapchange', () => { // another map: forget the old ground (newBattle looks around afresh)
  for (const m of memory) m.clear();
  for (const g of seen) g.fill(0);
  for (const t of things) t.posts = null;
});

/* ---------- drawing ---------- */
const lightGoal = new Float32Array(NAV * NAV).fill(4), light = new Float32Array(NAV * NAV).fill(4); // 0 dark to 4 clear
const softRow = new Uint8Array(NAV * NAV);
function soften() {
  const g = seen[me], row = softRow, to = lightGoal; // each spot four times, its neighbours twice, the corners once
  for (let c = 1; c < NAV * NAV - 1; c++) row[c] = g[c - 1] + g[c] * 2 + g[c + 1];
  row[0] = g[0] * 2 + g[1]; row[NAV * NAV - 1] = g[NAV * NAV - 2] + g[NAV * NAV - 1] * 2;
  for (let c = NAV + 1; c < NAV * NAV - NAV - 1; c++) to[c] = (row[c - NAV] + row[c] * 2 + row[c + NAV]) / 4;
}
const SHADES = [[.5, .53, .72], [.62, .65, .79], [.75, .77, .86], [.88, .89, .93]]; // red, green and blue kept at each level
const DIM = new Uint32Array(7 * 768), step16 = new Uint8Array(NAV * NAV), BAYER16 = Uint8Array.from(BAYER, b => b * 16); // ready-made colour parts; light in sixteenths
const shadeTable = shades => shades.forEach((m, n) => m.forEach((k, ch) => { for (let v = 0; v < 256; v++) DIM[n * 768 + ch * 256 + v] = (v * k | 0) << ch * 8; }));
shadeTable(SHADES);
const dimmed = (c, n) => (0xff000000 | DIM[n * 768 + (c & 255)] | DIM[n * 768 + 256 + (c >> 8 & 255)] | DIM[n * 768 + 512 + (c >> 16 & 255)]) >>> 0;
let fogDrawn = 0;
function drawFog(left, top) { // each pixel is dimmed by the spot it really stands on, so roofs go with their walls
  const k = Math.min(1, Math.max(0, clock - fogDrawn) * 7); fogDrawn = clock;
  const open = allSeen();
  for (let c = 0; c < NAV * NAV; c++) { light[c] += ((open ? 4 : lightGoal[c]) - light[c]) * k; step16[c] = light[c] * 16 + .5; }
  skyLight();
  const full = skyGraded ? 255 : 64, most = skyGraded ? 4608 : 2304; // at night and in rain even ground in sight is shaded, and in most other weather
  const near = COS / R2 / CELL, wide = 1 / S / R2 / CELL, r = DIM, pix = view, deep = vz, cols = VW, high = VH, lights = step16; // at hand, as this goes over every pixel
  for (let iy = 0; iy < high; iy++) {
    // the screen position and depth of a pixel give back its spot on the ground, in cells; two neighbours share one answer
    const a = (iy + top + .5 - MAP_OY) / S * SIN / R2 / CELL - NAV0 / CELL, row = ((iy + top) & 3) * 4, end = iy * cols + cols;
    const b0 = BAYER16[row + (left & 3)], b1 = BAYER16[row + (left + 1 & 3)], b2 = BAYER16[row + (left + 2 & 3)], b3 = BAYER16[row + (left + 3 & 3)];
    let u = (left + 1 - MAP_OX) * wide, odd = false;
    for (let i = iy * cols; i < end; i += 2, u += 2 * wide, odd = !odd) {
      let d = deep[i];
      if (d < -1e8 && (i + 1 >= end || (d = deep[i + 1]) < -1e8)) continue; // the paper around the map
      const v = a + d * near, cx = v + u | 0, cy = v - u | 0;
      if (cx < 0 || cy < 0 || cx >= NAV || cy >= NAV) continue;
      const lit = lights[cy * NAV + cx];
      if (lit >= full) continue;
      let n = (lit + (odd ? b2 : b0) >> 4) * 768;
      if (n <= most && deep[i] >= -1e8) { const c = pix[i]; pix[i] = 0xff000000 | r[n + (c & 255)] | r[n + 256 + (c >> 8 & 255)] | r[n + 512 + (c >> 16 & 255)]; }
      n = (lit + (odd ? b3 : b1) >> 4) * 768;
      if (i + 1 < end && n <= most && deep[i + 1] >= -1e8) { const c = pix[i + 1]; pix[i + 1] = 0xff000000 | r[n + (c & 255)] | r[n + 256 + (c >> 8 & 255)] | r[n + 512 + (c >> 16 & 255)]; }
    }
  }
}
let miniCells = null, miniFog;
function fogMini() { // the small map with the same shade over it
  if (!miniCells) {
    miniCells = new Uint16Array(mini.width * mini.height); miniFog = mctx.createImageData(mini.width, mini.height);
    for (let y = 0; y < mini.height; y++) for (let x = 0; x < mini.width; x++) { const w = unprojectMap((x + .5) * MINI, (y + .5) * MINI); miniCells[y * mini.width + x] = cellAt(w.x, w.y); }
  }
  const from = new Uint32Array(miniTint.data.buffer), to = new Uint32Array(miniFog.data.buffer);
  for (let i = 0; i < from.length; i++) { const c = from[i]; to[i] = !c || light[miniCells[i]] > 2 ? (c && skyGraded ? dimmed(c, 4) : c) : dimmed(c, 1); }
  return miniFog;
}
