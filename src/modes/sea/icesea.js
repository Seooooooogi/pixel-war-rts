// The ice sea: the second battlefield for ships (the first is STRAIT in seamap.js), and the one rule that is only met there. Everything else is in sea.js.
//   pack ice      a belt of thick ice lies across the middle, from one big iceberg to the next, with a hole of open water round the middle star
//   heavy ships   cruisers and battleships break through it slowly. The lane they leave stays open, for the enemy too
//   small ships   torpedo boats and destroyers cannot pass ice: they sail round its ends, or through a lane
//   submarines    dive under it and are much harder to find there
//   heavy shells, bombs, torpedoes and mines that burst on the ice open it as well
// What has been broken is in battle.sea.broken, in the order it happened, so a saved battle finds the same lanes again.
'use strict';
const ICE = { slow: .52, hush: .5 }; // slow: speed of a ship that breaks it. hush: how far a submarine is heard under it
const BERGS = (() => {
  const { offMap, still, points } = mapKit, { both, twin, bay, lighthouse, emplacement, rig, harbour, buoy } = seaKit;
  const DEEP = [[20, 46, 78], [26, 58, 92], [34, 72, 106], [44, 88, 120]], SHELF = [[50, 112, 136], [70, 138, 156], [98, 166, 176], [140, 198, 200]];
  const PACK = [[150, 184, 206], [182, 208, 222], [208, 226, 234], [230, 240, 244]], CRACK = [[62, 108, 140], [78, 126, 156], [92, 140, 168], [110, 158, 182]], SNOW = [[186, 204, 220], [208, 222, 232], [226, 236, 242], [242, 247, 249]];
  const BERG = [206, 226, 238], BERG_DARK = [158, 194, 218], BLUE = [116, 172, 206];
  const PEAKS = both([[-6.8, -14.8, 3.8], [-15.6, -6.2, 2.7]]);              // icebergs high enough to hide a cruiser
  const FLATS = both([[-30.6, -7, 2.6], [5.6, 30.5, 2.6]]), ISLES = [...PEAKS, ...FLATS]; // low ones: weather station, coastal gun
  const RIGS = both([[-17.8, 10.8]]).map(([x, y], k) => ({ x, y, point: k ? 8 : 2 })), LAMPS = [{ x: -30.6, y: -7, point: 1 }, { x: 30.6, y: 7, point: 9 }], GUNS_ASHORE = [{ x: 5.6, y: 30.5, point: 3 }, { x: -5.6, y: -30.5, point: 7 }];
  const shoreOf = (x, y) => { // below 1: land or iceberg, up to 1.6: the pale foot of it under water
    let near = 9;
    const rough = twin(x, y, .6, 47) * .5;
    for (const [a, b, r] of ISLES) near = Math.min(near, Math.hypot(x - a, y - b) / r + rough);
    return Math.min(near, 1 + (44.2 - bay(x, y)) * .32);
  };
  const dry = (x, y) => shoreOf(x, y) < 1;
  const FLOES = both([[-25.4, -13.6, 1.9], [-10.8, -27.2, 1.7], [-6.4, 14.8, 1.8], [-19.6, 2.4, 1.6], [-4.2, 21.6, 1.5]]); // loose ones in the open water
  const floe = (x, y) => { // is there ice at the beginning?
    if (dry(x, y)) return false;
    const u = Math.abs(y - x) / R2, v = Math.abs(x + y) / R2, rough = twin(x, y, .3, 23) * 3.2 + twin(x, y, .9, 71) * .9;
    if (u + rough < 9.4 - Math.max(0, v - 12) * .45 && v + rough < 19 && Math.hypot(x, y) + rough * .4 > 4.1) return true;
    return FLOES.some(([a, b, r]) => Math.hypot(x - a, y - b) + rough * .35 < r);
  };
  function plate(x, y) { // the slabs the pack is made of: how near is the crack between two of them, and which slab is it
    let a = 9, b = 9, id = 0;
    const gx = Math.floor(x / 1.9), gy = Math.floor(y / 1.9);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = (gx + i) * 31 + (gy + j) * 57, d = Math.hypot((gx + i + .15 + hash(n, 3) * .7) * 1.9 - x, (gy + j + .15 + hash(n, 8) * .7) * 1.9 - y); if (d < a) { b = a; a = d; id = n; } else if (d < b) b = d; }
    return [b - a, id];
  }
  const water = (x, y, ix, iy) => { const v = shoreOf(x, y); return v < 1.6 ? toneOf(SHELF, clamp(1.05 - (v - 1) * 1.5 + (noise(x * 1.3, y * 1.3) - .5) * .4, 0, .99), ix, iy) : toneOf(DEEP, clamp(.6 - (v - 1.6) * .1 + (noise(x * .22 + 9, y * .22) - .5) * .7 + (noise(x * .9, y * .5) - .5) * .25, 0, .99), ix, iy); };
  const slab = (x, y, ix, iy) => { const [gap, id] = plate(x, y); return gap < .1 ? toneOf(CRACK, hash(ix, iy), ix, iy) : toneOf(PACK, clamp(.42 + hash(id, 5) * .28 + Math.min(.18, gap * .3) + (noise(x * 2.2, y * 1.1) - .5) * .4, 0, .99), ix, iy); };
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y);
    if (v < 1) { kinds[i] = KIND_BANK; return toneOf(SNOW, clamp(.3 + (1 - v) * .9 + (noise(x * 1.5, y * 1.5) - .5) * .5, 0, .99), ix, iy); }
    if (floe(x, y)) { kinds[i] = KIND_BANK; return slab(x, y, ix, iy); }
    kinds[i] = KIND_WATER;
    return floe(x - .22, y - .22) ? toneOf(SHELF, .1, ix, iy) : water(x, y, ix, iy); // a dark edge below the ice, so that it looks thick
  }
  function berg(x0, y0, r, seed) { // a block of ice with flat faces: under every spot the lowest of a few slanting planes
    const planes = Array.from({ length: 9 }, (_, k) => { const a = k * .698 + hash(k, seed) * .5, steep = k % 3 ? .9 + hash(k, seed + 1) * 1.1 : 2.6; return [Math.cos(a) * steep, Math.sin(a) * steep, r * (1.05 + hash(k, seed + 2) * .5) * (k % 3 ? 1 : 1.9), clamp(1.6 + Math.cos(a - 1.2) * 1.7 + (hash(k, seed + 3) - .5) * .8, 0, 3.4)]; });
    const tones = [BLUE, BERG_DARK, [188, 214, 230], BERG, [240, 247, 250]].map(c => rgb(...c)), top = r * 1.35;
    const face = (x, y) => { let z = top - .12 * (x + y), f = 3.9; for (const [a, b, h, c] of planes) { const v = h - a * x - b * y; if (v < z) { z = v; f = c; } } return [z, f]; };
    still([x0 - r - .6, y0 - r - .6, x0 + r + .6, y0 + r + .6], 8, () => {
      for (let y = -r * 1.1; y <= r * 1.1; y += .05) for (let x = -r * 1.1; x <= r * 1.1; x += .05) {
        const X = x0 + x, Y = y0 + y; if (shoreOf(X, Y) > 1.02) continue;
        const [high, f] = face(x, y); if (high < .1) continue;
        for (let z = Math.max(0, high - 1.6); z <= high; z += .08) { const v = f + (noise(X * 1.7 + z, Y * 1.7) - .5) * .9 - (z < .5 ? 1.4 : 0) + (hash((X * 9 | 0) + (z * 9 | 0), Y * 9 | 0) - .5) * .5; plot(X, Y, z, tones[clamp(Math.round(v), 0, 4)]); }
      }
      for (let y = -r; y <= r; y += .35) for (let x = -r; x <= r; x += .35) { const [z] = face(x, y); if (z > .3 && shoreOf(x0 + x, y0 + y) < 1) castShadow(x0 + x, y0 + y, z, .4); }
      for (let a = 0; a < 6.283; a += .16) for (let d = 0; d < r * .8; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  const flags = [['아군 항구', 'base', -26.6, 26.6], ['서쪽 기상 관측소', 'manpower', -25.6, -1.8], ['서쪽 시추탑', 'fuel', -12.4, 14.2], ['남쪽 해안 포대', 'manpower', -.4, 27], ['북쪽 물길', 'victory', -20, -20], ['얼음 숨구멍', 'victory', 0, 0], ['남쪽 물길', 'victory', 20, 20],
    ['북쪽 해안 포대', 'manpower', .4, -27], ['동쪽 시추탑', 'fuel', 12.4, -14.2], ['동쪽 기상 관측소', 'manpower', 25.6, 1.8], ['적 항구', 'base', 26.6, -26.6]];
  function place() {
    PEAKS.forEach(([x, y, r], k) => berg(x, y, r, 5 + k * 9));
    for (const p of LAMPS) lighthouse(p.x, p.y);
    for (const p of GUNS_ASHORE) emplacement(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
  }
  return { naval: true, white: true, mode: 'icesea', name: '얼음 바다', about: '큰 배만 얼음을 깨고 지나가는 바다', story: '가운데 바다는 두꺼운 얼음에 덮여 있습니다. 순양함과 전함만 얼음을 깨고 지나갈 수 있고, 그 뒤에 열린 물길은 적도 쓸 수 있습니다. 작은 배는 얼음 가장자리로 돌아가세요.',
    ground, place, floe, water, wet: (x, y) => !dry(x, y), dry, shoal: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], craters: [], trees: [0, 1, 2], turf: 0, grass: SNOW.concat([[244, 248, 250]]),
    bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 5], ring: 5.6, sight: 1.15, fuel: 2.4, income: 1.25, drain: .7, calls: ['torpedo', 'wing', 'air', 'smoke', 'scout'], song: 15, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    mines: both([[-14.6, -21.8], [-23.4, -24.6], [-27.6, -19.2], [-9.8, 25.4]]) };
})();
const SEAS = { naval: STRAIT, icesea: BERGS }; // the battlefields of the sea battle, by the name a save and a story chapter use

/* ---------- where it lies now ---------- */
const packIce = new Uint8Array(NAV * NAV), iceLabel = new Uint16Array(NAV * NAV); // 1: ice. label: which open waters are joined for a small ship, 0 for none
let iceOf = null, iceShown = null, iceSplit = true, icePixels = []; // iceOf: the battle.sea these belong to. iceShown: the chart whose picture holds the painted lanes
const iceAt = (x, y) => !!chart.floe && packIce[cellAt(x, y)] === 1;
const small = type => !SHIPS[type].deep && type !== 'sub';
const iceStops = (m, x, y) => small(m.squad.type) && iceAt(x, y) && !iceAt(m.x, m.y);
function layIce() { // from prepareNav() in sea.js: the ice of the beginning, less what has been broken
  packIce.fill(0); iceSplit = true;
  if (!chart.floe) return;
  for (let c = 0; c < NAV * NAV; c++) if (chart.floe(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL)) packIce[c] = 1;
  for (const [x, y, r] of iceOf && battle && battle.sea === iceOf ? iceOf.broken || [] : []) clearIce(x, y, r);
  for (let c = 0; c < NAV * NAV; c++) smallSea[c] = underSea[c] || nearIce(c);
}
const nearIce = c => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (packIce[c + j * NAV + i]) return 1; return 0; };
function clearIce(x, y, r) { // how many cells it was
  let n = 0;
  const k = Math.ceil(r / CELL), c0 = cellAt(x, y);
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const c = c0 + j * NAV + i; if (c < 0 || c >= NAV * NAV || !packIce[c]) continue; const cx = NAV0 + (c % NAV + .5) * CELL, cy = NAV0 + ((c / NAV | 0) + .5) * CELL; if (Math.hypot(cx - x, cy - y) <= r) { packIce[c] = 0; n++; } }
  return n;
}
function crackPack(x, y, r) {
  if (!chart.floe) return;
  freshIce();
  const spot = [x, y, r] = [x, y, r].map(v => Math.round(v * 10) / 10); // as it is saved
  if (!clearIce(x, y, r)) return;
  const k = Math.ceil(r / CELL) + 2, c0 = cellAt(x, y);
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const c = c0 + j * NAV + i; if (c >= NAV && c < NAV * NAV - NAV) smallSea[c] = underSea[c] || nearIce(c); }
  (sea().broken ||= []).push(spot); iceSplit = true; paintLane(...spot);
}
function freshIce() { // another battle has begun, or a saved one is back
  const s = sea();
  if (iceOf === s) return;
  iceOf = s; mendIce();
  layIce(); for (const spot of s.broken || []) paintLane(...spot, true);
  if (s.broken?.length && typeof compose === 'function') compose();
}
const throughIce = m => { // read by stepShip(): a heavy ship opens the water before her bow and along her side
  if (!chart.floe || !SHIPS[m.squad.type].deep) return 1;
  const h = SHIPS[m.squad.type], c = Math.cos(m.yaw), s = Math.sin(m.yaw), r = h.wide * .5 + .8, bow = h.long * .5;
  const held = [bow + .8, bow - .4].some(d => iceAt(m.x + c * d, m.y + s * d));
  for (const d of [bow, 0]) crackPack(m.x + c * d, m.y + s * d, r);
  if (held && (m.sea.crunch = (m.sea.crunch || 0) - 1) < 0) { m.sea.crunch = 70; hear('hull', m.x, m.y, { loud: .45 }); }
  if (held) m.sea.inIce = battle.time;
  return battle.time - (m.sea.inIce ?? -9) < .8 ? ICE.slow : 1;
};

/* ---------- who gets where ---------- */
function joinWaters() {
  iceSplit = false; iceLabel.fill(0);
  let id = 0; const list = [];
  for (let c = 0; c < NAV * NAV; c++) {
    if (smallSea[c] || iceLabel[c]) continue;
    iceLabel[c] = ++id; list.push(c);
    while (list.length) { const a = list.pop(), x = a % NAV; for (const b of [x ? a - 1 : -1, x < NAV - 1 ? a + 1 : -1, a - NAV, a + NAV]) if (b >= 0 && b < NAV * NAV && !smallSea[b] && !iceLabel[b]) { iceLabel[b] = id; list.push(b); } }
  }
}
function canReach(m, x, y) {
  if (!chart.floe || !small(m.squad.type)) return true;
  if (iceSplit) joinWaters();
  const to = iceLabel[cellAt(...freeNear(x, y, smallSea))];
  return to > 0 && to === iceLabel[cellAt(...freeNear(m.x, m.y, smallSea))];
}
function upToIce(s, x, y) { // a small ship sent behind the ice goes as near as she can
  const m = s.men[0];
  if (canReach(m, x, y)) return [x, y];
  const id = iceLabel[cellAt(...freeNear(m.x, m.y, smallSea))];
  let best = [m.x, m.y], top = 1e9;
  for (let c = 0; c < NAV * NAV; c++) if (iceLabel[c] === id) { const a = NAV0 + (c % NAV + .5) * CELL, b = NAV0 + ((c / NAV | 0) + .5) * CELL, d = Math.hypot(a - x, b - y); if (d < top) { top = d; best = [a, b]; } }
  if (s.team === me && !robots[s.team]) tell(`${s.name}: 얼음에 막혔습니다. 순양함이나 전함이 길을 내야 합니다`);
  return best;
}

/* ---------- the lanes in the picture ---------- */
function paintLane(x, y, r, quiet) {
  if (typeof map === 'undefined' || !map.floor || !cleanFloor) return;
  const g = project(x, y, 0), cx = Math.round(g.sx), cy = Math.round(g.sy), w = Math.ceil((r + .4) * S * 1.05), h = Math.ceil((r + .4) * S * SIN * 1.05);
  for (let j = -h; j <= h; j++) for (let i = -w; i <= w; i++) {
    const ix = cx + i, iy = cy + j, k = iy * MAP_W + ix;
    if (ix < 0 || iy < 0 || ix >= MAP_W || iy >= MAP_H || map.kinds[k] !== KIND_BANK) continue;
    const u = (ix - MAP_OX) / S, v = (iy - MAP_OY) / (S * SIN), px = (u + v) / R2, py = (v - u) / R2, d = Math.hypot(px - x, py - y);
    if (d > r + .3 + (noise(px * 2.3, py * 2.3) - .5) * .7 || !chart.floe(px, py)) continue;
    const chip = noise(px * 3.1 + 40, py * 3.1) > .69; // pieces of it go on floating in the lane
    icePixels.push(k); map.kinds[k] = KIND_WATER;
    map.floor[k] = chip ? rgb(...(noise(px * 3.1 + 40, py * 3.1) > .74 ? [214, 230, 238] : [150, 184, 206])) : chart.water(px, py, ix, iy);
  }
  if (!quiet) compose(clamp(cx - w, 0, MAP_W), clamp(cy - h, 0, MAP_H), clamp(cx + w + 1, 0, MAP_W), clamp(cy + h + 1, 0, MAP_H));
}
function mendIce() { // the picture of the beginning
  if (iceShown === chart && icePixels.length) { for (const k of icePixels) { map.kinds[k] = KIND_BANK; map.floor[k] = cleanFloor[k]; } compose(); }
  icePixels = []; iceShown = chart;
}
savePart('packice', () => 0, () => { if (chart.floe) freshIce(); });
{
  const step = stepSea;
  stepSea = dt => { if (chart.floe) freshIce(); step(dt); };
}
addEventListener('mapchange', () => { icePixels = []; iceShown = null; iceOf = null; });
addEventListener('battlefieldready', () => { // the two seas, as cards, on the page where the battle is set up
  const box = $('seas'), KEY = 'pixelwar-sea';
  let kept = ''; try { kept = localStorage.getItem(KEY) || ''; } catch { /* the first one, then */ }
  box.insertAdjacentHTML('beforeend', Object.entries(SEAS).map(([k, m]) => `<label><input type="radio" name="sea" value="${k}"${(SEAS[kept] ? kept : 'naval') === k ? ' checked' : ''}><canvas aria-hidden="true"></canvas><b>${m.name}</b><small>${m.about}</small></label>`).join(''));
  box.querySelectorAll('canvas').forEach((c, k) => mapPreview(Object.values(SEAS)[k], c));
  box.addEventListener('change', e => { try { localStorage.setItem(KEY, e.target.value); } catch { /* not kept */ } $('mode').querySelector('input:checked').dispatchEvent(new Event('change', { bubbles: true })); });
});
const seaPicked = () => SEAS[$('seas')?.querySelector('input:checked')?.value] || STRAIT; // read by stages.js
