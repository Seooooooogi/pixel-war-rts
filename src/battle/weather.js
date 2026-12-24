// Night and weather: rain, thunderstorm, snow, blizzard, mist and sandstorm. They shorten what men can see, by the same rule for both sides, and change how the ground is drawn.
// The sky of a match is battle.sky, taken from skyPick by newBattle(). Everything else is worked out from it, so a saved match only has
// to put battle.sky back and call applySky(battle.sky).
'use strict';
// Every kind is a different fight, by day and by night, and the rules are the same for both sides. All numbers are times the ordinary value; what is left out is 1.
// sight: how far men and vehicles see by day, dark: the same at night (snow on the ground makes a night lighter). noise: how far gunfire gives a squad away.
// foot, wheels: the speed of men and of vehicles. aim: the chance to hit, and how close shells land. Bases and flags light their own ground and see as far as ever.
const SKY = {
  clear: { sight: 1, dark: .6 },
  rain: { sight: .85, dark: .55, noise: .6, wheels: .85 },          // steals the sound, and the tracks sink in
  snow: { sight: .8, dark: .68, noise: .85, foot: .85 },            // men wade
  mist: { sight: .55, dark: .47 },                                  // nobody sees, everybody hears
  storm: { sight: .75, dark: .52, noise: .4, wheels: .85 },         // loudest of all, and lightning
  blizzard: { sight: .65, dark: .53, noise: .7, foot: .75, wheels: .85 },
  sand: { sight: .75, dark: .56, noise: .8, aim: .8 },              // the wind carries the shots away
};
const SKY_WIND = { rain: 1, storm: 1.7, blizzard: 2, sand: 2, mist: .4 };
const BOLT = { every: 17, first: 4, spread: 9, lasts: 1.2 }; // lightning: for this many seconds both sides see as far as on a clear day, at night too
let skyPick = { night: false, fall: 'clear' }; // for the next match; fall: any name in SKY
let skySight = 1, skyNoise = 1, skyFoot = 1, skyWheels = 1, skyAim = 1, skyCoat = 0, skyGraded = false, skyRows, skyWind = 1; // skyWind: how hard it blows, for what moves in the wind; skyCoat: 1 when snow lies on ground that is green otherwise, 2 when it lies deep

function applySky(sky) { // also in the middle of a match
  if (chart.indoor) sky = { night: false, fall: 'clear' }; // under a roof
  battle.sky = { night: !!sky.night, fall: SKY[sky.fall] ? sky.fall : 'clear' };
  if (battle.sky.fall === 'storm') battle.sky.seed = sky.seed ?? Math.random() * 1000 | 0; // when the lightning comes
  const { night, fall } = battle.sky, coat = chart.white ? 0 : fall === 'snow' ? 1 : fall === 'blizzard' ? 2 : 0;
  const rule = SKY[fall];
  skySight = night ? rule.dark : rule.sight; skyNoise = rule.noise || 1; skyFoot = rule.foot || 1; skyWheels = rule.wheels || 1; skyAim = rule.aim || 1;
  skyWind = SKY_WIND[fall] || 1;
  skyGraded = night || (fall !== 'clear' && fall !== 'snow');
  skyRows = skyShades(night, fall); skyTable(skyRows); boltLit = 0;
  if (coat !== skyCoat) { skyCoat = coat; compose(); makeMini(); miniOwners = ''; }
}

/* ---------- light ---------- */
// red, green and blue kept: four steps out of the dark as in SHADES, then ground in sight, then two steps of lamplight
const SKY_SHADES = {
  rain: [[.42, .47, .64], [.52, .57, .7], [.63, .68, .77], [.74, .78, .85], [.84, .88, .94]],
  night: [[.22, .25, .43], [.28, .32, .52], [.35, .4, .61], [.42, .48, .7], [.5, .57, .8], [.76, .74, .8], [1, .92, .76]],
  wetNight: [[.2, .24, .4], [.25, .3, .48], [.31, .37, .56], [.38, .44, .64], [.45, .52, .73], [.7, .7, .75], [.94, .88, .74]],
};
// what hangs in the air also adds its own colour: added red, green and blue in the last three numbers
SKY_SHADES.storm = [[.34, .39, .55], [.43, .48, .62], [.53, .58, .69], [.63, .67, .77], [.72, .76, .85]];
SKY_SHADES.mist = [[.34, .37, .42, 82, 88, 98], [.43, .46, .5, 76, 82, 90], [.53, .56, .59, 68, 73, 80], [.65, .67, .69, 54, 58, 64], [.78, .8, .81, 36, 39, 43]];
SKY_SHADES.blizzard = [[.4, .45, .55, 62, 70, 86], [.49, .54, .62, 60, 66, 80], [.59, .63, .7, 54, 60, 70], [.7, .73, .78, 42, 46, 54], [.82, .85, .88, 26, 29, 34]];
SKY_SHADES.sand = [[.42, .36, .3, 70, 50, 26], [.52, .45, .37, 66, 47, 24], [.63, .55, .45, 58, 41, 20], [.75, .67, .55, 46, 32, 14], [.87, .8, .66, 30, 20, 8]];
const NIGHT_AIR = { mist: [20, 25, 38], blizzard: [16, 20, 32], sand: [24, 17, 10] };
function skyShades(night, fall) {
  if (!night) return SKY_SHADES[fall] || SHADES;
  const wet = fall === 'rain' || fall === 'storm', air = NIGHT_AIR[fall];
  return air ? SKY_SHADES.night.map((m, n) => [...m, ...air.map(v => v * (n < 5 ? 1.3 - n * .15 : .6))]) : wet ? SKY_SHADES.wetNight : SKY_SHADES.night;
}
function skyTable(rows, lit = 0) { // lit: 0 to 1, how much of a flash of lightning is left
  rows.forEach((m, n) => { for (let ch = 0; ch < 3; ch++) {
    const k = lerp(m[ch], Math.min(1, m[ch] * 1.6), lit), add = (m[ch + 3] || 0) + lit * (16 + ch * 5);
    for (let v = 0; v < 256; v++) DIM[n * 768 + ch * 256 + v] = Math.min(255, v * k + add | 0) << ch * 8;
  } });
}

/* ---------- lightning ---------- */
let boltLit = 0, boltHeard = -1;
function boltAge() { // seconds since the lightning struck, or -1. Worked out from the time of the match, so it needs no state of its own
  if (battle.sky?.fall !== 'storm') return -1;
  const turn = Math.floor(battle.time / BOLT.every), age = battle.time - turn * BOLT.every - BOLT.first - hash(turn, battle.sky.seed) * BOLT.spread;
  return age >= 0 && age < BOLT.lasts ? age : -1;
}
const skyReach = () => boltAge() < 0 ? skySight : 1; // times how far men see at this moment
LOUD.thunder = [.55, 3];
RECIPES.thunder = [2, () => { // a crack, then a long uneven roll
  const f = filter(), g = filter();
  return wave(4.2, t => {
    const n = Math.random() * 2 - 1, roll = Math.min(1, t / .12) * Math.exp(-t * .95) * (.6 + .4 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1));
    f.push(n, 130 + 260 * Math.exp(-t * 1.6), .7); g.push(n, 1800 * Math.exp(-t * 5) + 200, .7);
    return f.low * roll * 2.4 + g.low * Math.exp(-t * 7) * .7;
  });
}];
todo.push('thunder');

/* ---------- drifting air ---------- */
const AIR_N = 128; // both tiles repeat after this many cells
function airTile(alongU, alongV) { // soft noise on a grid of so many bumps each way
  const out = new Float32Array(AIR_N * AIR_N);
  for (const [part, m, seed] of [[.68, 1, 3], [.32, 2, 50]]) for (let v = 0; v < AIR_N; v++) for (let u = 0; u < AIR_N; u++) {
    const nu = alongU * m, nv = alongV * m, a = u / AIR_N * nu, b = v / AIR_N * nv, i = Math.floor(a), j = Math.floor(b), p = ease(a - i), q = ease(b - j), at = (x, y) => hash(x % nu + seed, y % nv + seed);
    out[v * AIR_N + u] += part * lerp(lerp(at(i, j), at(i + 1, j), p), lerp(at(i, j + 1), at(i + 1, j + 1), p), q);
  }
  return out;
}
// tile: how many bumps along and across the wind, speed: cells a second, deep: how far it dims or clears a spot, in sixteenths of a step
const AIRS = { mist: { tile: [6, 10], speed: 1.6, deep: 34 }, blizzard: { tile: [4, 14], speed: 26, deep: 26 }, sand: { tile: [3, 13], speed: 34, deep: 34 } };
function driftAir(a) { // banks of mist, or gusts of snow and sand, moving over the ground from left to right on the screen
  const t = a.made || (a.made = airTile(...a.tile)), go = STILL ? 0 : clock * a.speed, whole = Math.floor(go), f = go - whole, top = battle.sky.night ? 72 : 64;
  for (let j = 0; j < NAV; j++) for (let i = 0; i < NAV; i++) {
    const row = (i + j & AIR_N - 1) * AIR_N, u = i - j - whole, w = t[row + (u & AIR_N - 1)] * (1 - f) + t[row + (u - 1 & AIR_N - 1)] * f, c = j * NAV + i;
    const v = step16[c] + (w - .62) * a.deep;
    step16[c] = v < 0 ? 0 : v > top ? top : v;
  }
}
function skyLight() { // called by drawFog() once the light of every spot is known
  const a = AIRS[battle.sky?.fall];
  if (a) driftAir(a);
  if (battle.sky?.night) lampLight();
  const age = boltAge();
  if (age >= 0) { const turn = Math.floor(battle.time / BOLT.every); if (boltHeard !== turn) { boltHeard = turn; if (running) hear('thunder', undefined, undefined, { late: .5 }); } } else boltHeard = -1;
  const lit = STILL || age < 0 ? 0 : Math.ceil(Math.max(0, 1 - age / .8) * 6) / 6; // one soft flash, never a flicker
  if (lit !== boltLit) { boltLit = lit; skyTable(skyRows, lit); }
}

/* ---------- lamps ---------- */
const skyGlow = new Float32Array(NAV * NAV); // 0 to 2 steps of lamplight on each spot
function glowAt(x, y, r, power) {
  const i0 = Math.max(0, cellOf(x - r)), i1 = Math.min(NAV - 1, cellOf(x + r)), j0 = Math.max(0, cellOf(y - r)), j1 = Math.min(NAV - 1, cellOf(y + r));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = NAV0 + (i + .5) * CELL - x, dy = NAV0 + (j + .5) * CELL - y, q = 1 - (dx * dx + dy * dy) / (r * r), c = j * NAV + i;
    if (q > 0 && q * power > skyGlow[c]) skyGlow[c] = q * power;
  }
}
function lampLight() { // once a frame at night: headquarters, burning wrecks, explosions and muzzles. It never shows ground that is out of sight
  skyGlow.fill(0);
  const flicker = STILL ? 1 : .92 + .08 * Math.sin(clock * 9) * Math.sin(clock * 5.3);
  for (const [x, y] of BASES) glowAt(x, y, 8, 1.7);
  for (const p of POINTS) if (p.owner !== NONE && p.kind !== 'base') glowAt(p.x, p.y, 3.4, 1.3);
  for (const s of squads) if (s.team === me && !s.inside && s.men.length) glowAt(s.x, s.y, 3.6, .75); // so the player finds the own men; the enemy sees nothing of it
  for (const k of wrecks) glowAt(k.x, k.y, 6.5, 2 * flicker * clamp((45 - battle.time + k.at) / 15, 0, 1));
  for (const b of blasts) if (b.age >= 0 && b.age < .45 && !b.dust) glowAt(b.x, b.y, 7 * Math.max(.7, b.size || 1), 2 * (1 - b.age / .45));
  for (const s of shots) if (s.age < .07) { const w = unprojectMap(s.x0, s.y0 + 12); glowAt(w.x, w.y, s.big ? 6 : 2.6, s.big ? 2 : 1.4); }
  for (let c = 0; c < NAV * NAV; c++) if (skyGlow[c]) step16[c] = Math.min(96, step16[c] + skyGlow[c] * light[c] * 4);
}

/* ---------- lying snow ---------- */
const SKY_SNOW = [[150, 164, 194], [186, 198, 218], [212, 220, 233], [232, 237, 243]].map(c => rgb(...c));
function coatSnow(x0, y0, x1, y1) { // on whatever faces up, which the depth buffer tells: there each lower pixel is nearer to the eye
  for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) {
    const i = iy * W + ix, d = zb[i];
    if (d < -1e8 || map.bare[i] || kinds[i] === KIND_WATER && d === groundZ[i]) continue;
    const c = pix[i], bright = ((c & 255) * 3 + (c >> 8 & 255) * 5 + (c >> 16 & 255)) / 9, open = ground[i] && d === groundZ[i];
    if (open) {
      const deep = noise(ix * .021, iy * .042) * .7 + noise(ix * .09 + 40, iy * .18) * .3 - (kinds[i] === KIND_ROAD ? .2 : 0);
      if (deep + (bayerAt(ix, iy) - .5) * .16 < (skyCoat > 1 ? .16 : .3)) continue; // blown bare
      if (deep > .4) map.covered[i] = 1; // grass sticks out only where it lies thin
      pix[i] = SKY_SNOW[clamp(Math.floor(bright / 62 + .9 + (bayerAt(ix, iy) - .5) * .8 - (map.shade[i] ? .9 : 0)), 0, 3)];
    } else {
      const under = iy + 1 < H ? zb[i + W] - d : -1, over = iy ? d - zb[i - W] : -1;
      if (Math.min(under, over) < -.02 || Math.max(under, over) > .4 || noise(ix * .16, iy * .3) + (bayerAt(ix, iy) - .5) * .2 < .2) continue; // a few patches have slid off
      pix[i] = SKY_SNOW[clamp(Math.floor(bright / 60 + .8 + (bayerAt(ix, iy) - .5) * .7), 0, 3)];
    }
  }
}

/* ---------- what falls ---------- */
const DROP = [rgb(196, 214, 236), rgb(150, 172, 204)], FLAKE = [rgb(255, 255, 255), rgb(166, 180, 208)], GRAIN = [rgb(236, 206, 150), rgb(176, 134, 84), rgb(150, 132, 112), rgb(104, 88, 80)]; // GRAIN: two by day, two by night
function skyDot(x, y, color) { // not on the paper around the map
  if (x < 0 || y < 0 || x >= VW || y >= VH) return;
  const i = y * VW + x;
  if (vz[i] > -1e8) view[i] = color;
}
function drawSky(left, top) { // few enough to cost little on a phone; they stay with the ground when the view moves
  const fall = battle.sky && battle.sky.fall;
  if (STILL || !fall || fall === 'clear') return;
  const dark = battle.sky.night ? 1 : 0, storm = fall === 'storm', wrap = (v, n) => ((v % n) + n) % n;
  if (fall === 'rain' || storm) for (let k = 0, n = Math.min(storm ? 700 : 420, VW * VH / (storm ? 240 : 420)); k < n; k++) {
    const t = clock * 1.9 + hash(k, 21), turn = Math.floor(t), q = t - turn; // each drop falls to its own spot, splashes, and starts again elsewhere
    const x = wrap(hash(k, turn % 97) * VW - left, VW) | 0, y = wrap(hash(k + 500, turn % 89) * VH - top, VH) | 0;
    if (q < .75) { const up = (.75 - q) * 150 | 0; for (let j = 0; j < (storm ? 10 : 7); j++) skyDot(x + ((up + j) >> (storm ? 1 : 2)), y - up - j, DROP[dark | (j > 3 ? 1 : 0)]); }
    else { const r = q < .87 ? 1 : 2; skyDot(x - r, y, DROP[dark]); skyDot(x + r, y, DROP[dark]); if (r < 2) skyDot(x, y - 1, DROP[dark]); }
  }
  else if (fall === 'blizzard') for (let k = 0, n = Math.min(800, VW * VH / 200); k < n; k++) {
    const near = k % 3 === 0, x = wrap(hash(k, 31) * VW - left + clock * (near ? 190 : 120 + k % 9 * 5) + Math.sin(clock * 2 + k) * 6, VW) | 0, y = wrap(hash(k, 32) * VH - top + clock * (near ? 62 : 40 + k % 7), VH) | 0;
    for (let j = 0, long = near ? 4 : 2; j < long; j++) skyDot(x - j, y - (j >> 1), FLAKE[0]);
    if (near) { skyDot(x, y + 1, FLAKE[1]); skyDot(x - 1, y + 1, FLAKE[1]); }
  }
  else if (fall === 'sand') for (let k = 0, n = Math.min(520, VW * VH / 300); k < n; k++) {
    const x = wrap(hash(k, 31) * VW - left + clock * (170 + k % 11 * 12), VW) | 0, y = wrap(hash(k, 32) * VH - top + clock * 14 + Math.sin(clock * 3 + k) * 3, VH) | 0;
    for (let j = 0, long = 3 + k % 5; j < long; j++) skyDot(x - j, y, GRAIN[dark * 2 + (k & 1)]);
  }
  else if (fall === 'snow') for (let k = 0, n = Math.min(520, VW * VH / 330); k < n; k++) {
    const near = k % 3 === 0, speed = near ? 34 : 20 + k % 7;
    const x = wrap(hash(k, 31) * VW - left + clock * 7 + Math.sin(clock * 1.3 + k) * 5, VW) | 0, y = wrap(hash(k, 32) * VH - top + clock * speed, VH) | 0;
    skyDot(x, y, FLAKE[0]);
    if (near) { skyDot(x + 1, y, FLAKE[0]); skyDot(x, y + 1, FLAKE[1]); skyDot(x + 1, y + 1, FLAKE[1]); }
  }
}
savePart('sky', () => 0, () => { if (battle.sky) applySky(battle.sky); }); // savestate.js
