// The battlefields to choose from. The village is the original one, drawn by battlefield.js; the others are here.
// Each entry says how its ground looks, what stands on it, where the flags and headquarters are.
// The new maps are point symmetric (x, y becomes -x, -y), so neither side has the better half.
'use strict';
let mapKit; // what maps-more.js builds with
const MAPS = (() => {
  const COBBLE = [[104, 98, 104], [124, 117, 118], [144, 136, 132], [164, 155, 146]], FLAGS = [[142, 130, 120], [162, 150, 136], [180, 168, 150], [198, 186, 166]];
  const SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], ICE = [[92, 128, 158], [112, 150, 176], [136, 172, 192], [164, 194, 208]];
  const TRACK = [[124, 112, 110], [148, 136, 130], [174, 164, 158], [198, 192, 190]], DRY = [[112, 96, 74], [138, 118, 86], [164, 142, 100], [188, 168, 122], [208, 190, 146]];
  const SNOWY = [222, 230, 240], TIMBER = [150, 116, 84];
  const turned = ([x0, y0, x1, y1]) => [-x1, -y1, -x0, -y0];
  const twice = list => list.flatMap(([x, y, ...rest]) => [[x, y, ...rest], [-x, -y, ...rest]]);
  const still = (rect, height, draw) => thing('still', rect, height, draw), soft = (kind, rect, height, draw) => thing(kind, rect, height, draw, { crush: true });

  /* ---------- shared pieces ---------- */
  function offMap(x, y, ix, iy) { // the ragged rim of the ground
    const rough = edgeOf(x, y) + (noise(x * .9, y * .9) - .5) * .06;
    return edgeOf(x, y) > 1.05 || rough > 1.01 || (rough > .965 && hash(ix, iy) < (rough - .965) / .045);
  }
  function hole(list, x, y, ix, iy) { // an old crater, lit from the upper left
    for (const [cx, cy, r] of list) {
      if (Math.abs(x - cx) > r * 1.4 || Math.abs(y - cy) > r * 1.4) continue;
      const t = Math.hypot(x - cx, y - cy) / r + (noise(x * 2.2, y * 2.2) - .5) * .35;
      if (t <= 1.12) return toneOf(SOIL_TONES, t > .82 ? .85 : .2 + t * .25 + ((x - cx) * .8 + (y - cy) * .3) / r * .4, ix, iy);
    }
    return 0;
  }
  function homes(list) { // each house and its twin on the other side. z: both heights; a house low on the screen stays low, so it does not hide the flags behind it
    for (const [rect, tall, roofs, walls] of list) [rect, turned(rect)].forEach((r, k) => {
      const z = tall[k], c = roofs[k % roofs.length], wall = walls[k % walls.length];
      building(r, z + 4, 650, stage => stage < 2 ? house(...r, z, c, wall, stage === 1) : ruin(...r, wall, r[0] + 50, .5, 90), '건물');
    });
  }
  function ruins(list) { for (const [rect, c, seed] of list) for (const r of [rect, turned(rect)]) still(r, 5, () => ruin(...r, c, seed + (r === rect ? 0 : 40))); }
  function walls(list) { for (const rect of list) for (const r of [rect, turned(rect)]) coverWall(...r); }
  function bags(list) { // side: which way the ends curl back
    for (const [x, y, along, n, side] of list) for (const s of [1, -1]) coverBags(x * s, y * s, along, n, side * s);
  }
  function rows(kind, list, size) { // hedges and fences in short pieces, so a tank opens a gap
    list.forEach(([x0, y0, x1, y1], n) => {
      const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / size));
      for (const s of [1, -1]) for (let k = 0; k < count; k++) {
        const a = s * lerp(x0, x1, k / count), b = s * lerp(y0, y1, k / count), c = s * lerp(x0, x1, (k + 1) / count), d = s * lerp(y0, y1, (k + 1) / count), seed = n * 31 + k * 7 + (s < 0 ? 500 : 0);
        soft(kind, [Math.min(a, c) - 1, Math.min(b, d) - 1, Math.max(a, c) + 1, Math.max(b, d) + 1], 2.4, kind === 'hedge'
          ? stage => stage ? flattened(a, b, c, d, seed, LEAF_DEEP, LEAF_MID) : hedge(a, b, c, d, seed)
          : stage => stage ? flattened(a, b, c, d, seed, WOOD, WOOD) : fence(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)));
      }
    });
  }
  function crates(list) { for (const [x, y, size] of list.flatMap(([x, y, size]) => [[x, y, size], [-x - size, -y - size, size]])) soft('crate', [x - .8, y - .8, x + size + .8, y + size + .8], 1.4, stage => stage ? flattened(x, y, x + size, y + size, x, WOOD, WOOD) : crate(x, y, size, x + 40)); }
  function tents(list) { for (const rect of list) [rect, turned(rect)].forEach((r, t) => still(r, 3, () => camp(...r, TENT[t]))); }

  /* ---------- the town: streets on a grid, houses between them, a square in the middle ---------- */
  const STREETS = [-18, 0, 18], toStreet = v => Math.min(...STREETS.map(s => Math.abs(v - s)));
  const townHoles = twice([[-18.8, -8.6, 1.3], [-4.6, 9.6, 1.3], [-9.6, -.7, 1.4], [-26, 14, 1.6], [.9, 27.5, 1.5], [-11.5, 19, 1.2], [-31, -3, 1.4], [9.5, 20.6, 1.3]]);
  function townGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(townHoles, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const square = Math.max(Math.abs(x), Math.abs(y)), way = Math.min(toStreet(x), toStreet(y)), ring = Math.hypot(x, y);
    if (square < 6.3) { // flagstones, with a ring round the flag
      const joint = Math.min(x * .8 - Math.floor(x * .8), y * .8 - Math.floor(y * .8)) < .09, band = Math.abs(ring - 4.9) < .3;
      return toneOf(FLAGS, .55 + (hash(Math.floor(x * .8), Math.floor(y * .8)) - .5) * .5 - (joint ? .3 : 0) - (band ? .35 : 0), ix, iy);
    }
    if (way < 2) {
      const along = toStreet(x) < toStreet(y), a = (along ? y : x) * 1.9, b = (along ? x : y) * 1.9, row = Math.floor(a), stone = Math.floor(b + row % 2 * .5);
      const dirt = noise(x * .5 + 7, y * .5) > .66 ? -.2 : 0;
      return toneOf(COBBLE, .48 + (hash(stone, row) - .5) * .6 - (a - row < .16 ? .22 : 0) + dirt, ix, iy);
    }
    if (way < 2.7) return toneOf(FLAGS, .7 + (noise(x * 2, y * 2) - .5) * .4 - (way < 2.12 ? .6 : 0), ix, iy); // the pavement and its kerb
    if (noise(x * .28 + 3, y * .28 + 8) + (noise(x * 1.5, y * 1.5) - .5) * .25 > .56) { kinds[i] = KIND_BANK; return toneOf(ROAD_TONES, .25 + noise(x * 1.6, y * 1.6) * .6, ix, iy); } // trodden yards
    kinds[i] = KIND_GRASS;
    return rgb(...GRASS[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .3 + (fine - .5) * .5 - .06) * 4.2), 0, 3)]);
  }
  function placeTown() {
    building([-14, -14.5, -4, -9.4], 14, 1200, k => k < 2 ? church(-14, -14.5, k === 1) : (ruin(-11, -14.5, -4, -9.9, STONE, 91, .6, 110), ruin(-14, -14.1, -10.8, -9.8, STONE, 17, .95, 60)), '교회');
    building([5.6, 10.6, 15.4, 15.4], 9, 1200, k => k < 2 ? house(5.6, 10.6, 15.4, 15.4, 4.6, SLATE, PLASTER, k === 1) : ruin(5.6, 10.6, 15.4, 15.4, PLASTER, 64, .6, 150), '시청');
    homes([
      [[-15.3, -7, -10.4, -2.9], [5.6, 3.4], [TILE, SLATE], [PLASTER, STONE]], [[-6.8, 11.4, -2.9, 15.2], [3.4, 3.4], [SLATE, TILE], [STONE, PLASTER]], [[-15.3, 2.9, -11, 6.5], [3.6, 5.4], [TILE], [STONE, PLASTER]],
      [[-27.5, -13.5, -22.5, -9.2], [5.6, 3.6], [SLATE, TILE], [PLASTER]], [[-27.5, 4, -22.5, 8.2], [3.6, 5.4], [TILE], [STONE]], [[-13.5, -27.5, -8.5, -23.2], [5.6, 3.6], [TILE, SLATE], [STONE, PLASTER]],
      [[4, -27.5, 9, -23.4], [5.4, 3.4], [SLATE, TILE], [PLASTER, STONE]], [[-28.4, -27.4, -23.8, -23.8], [5.4, 3], [TILE], [PLASTER, STONE]],
    ]);
    ruins([[[-27, -5.4, -22.6, -1.6], PLASTER, 33], [[-6.8, -27, -2.8, -23], STONE, 71]]);
    walls([[-9.6, 2.8, -4.4, 3.25], [-25.5, 11.2, -20.8, 11.65], [-13.4, 21.4, -8.6, 21.85], [-7.2, -8, -6.75, -3.2], [-22, -17.4, -21.55, -14.6]]);
    bags([
      [-4.3, -2.4, false, 4, -1], [2.4, -4.3, true, 4, 1], [-15, -19, false, 3, 1], [-19, -14.8, true, 3, -1], [-14.6, -14.9, true, 3, -1], [-14.8, .9, false, 3, -1], [-19.6, -3.6, true, 3, 1],
      [1, 14.8, true, 3, 1], [3.6, 19, false, 3, -1], [-6.4, 7.6, false, 4, -1], [-9.8, -18.9, false, 3, 1], [-19.2, 13.6, true, 3, 1], [-12, 17.2, false, 3, -1],
    ]);
    rows('hedge', [[-14.6, 8.4, -14.6, 12.4], [-13.4, 15.2, -8.6, 15.2], [-30.5, 9.6, -21.6, 9.6], [-21.6, -8, -28, -8], [-15.6, -21.4, -15.6, -28]], 2);
    rows('fence', [[-8, 22, -8, 28], [-31, 2.4, -22, 2.4], [-9, -21.8, -3, -21.8]], 3);
    crates([[-9.6, -4.4, 1], [-8.4, -4.2, .8], [-21.6, .8, 1], [-4, 17, .9], [-7.6, 9.8, 1], [-21.2, -11, .9], [-24.6, 17.4, 1]]);
    tents([[-30.6, 20.4, -27.6, 23.4], [-26, 27.2, -23, 30]]);
    plant(twice([[-11.8, 12.6], [-5, 5.4], [-12.4, 9.4], [-29.8, 14.2], [-31, 18], [-19.5, 29.6], [-15, 28.6], [-14.6, 24.6], [-30.6, -18.6], [-30, 6.6], [-31.4, -11], [-19, -30.6], [-6, -30.6], [-10.4, 31], [-4.6, 24.6], [-9, -7.4], [2.8, -30], [12.4, -30.4]]));
  }

  /* ---------- the winter forest: a frozen lake between two farms, an island in the middle ---------- */
  const lakeY = x => Math.sin(x * .13) * 2.6, lakeHalf = x => 2.3 + 7 * Math.exp(-(x * x) / 110) + (noise(Math.abs(x) * .5 + 4, 6) - .5) * 1.4;
  const TRACKS = twice([[-4, 27, -15, 19], [-15, 19, -24, 7], [-24, 7, -21, -4], [-4, 27, 2, 15], [2, 15, 18, 18], [18, 18, 24, 4], [2, 15, 1, 9]]).map(([a, b, c, d], k) => k % 2 ? [a, b, -c, -d] : [a, b, c, d]);
  const winterHoles = twice([[-11, 12, 1.5], [7.5, 19.5, 1.5], [-19.5, 12.6, 1.4], [13, 12, 1.7], [-27, -3.6, 1.4], [-2.4, 20, 1.3], [22, 26, 1.6], [28, 12, 1.5]]);
  function distanceTo(lines, x, y) {
    let best = 1e9;
    for (const [a, b, c, d] of lines) { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v), 0, 1); best = Math.min(best, Math.hypot(x - a - u * t, y - b - v * t)); }
    return best;
  }
  function winterGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), out = Math.abs(y - lakeY(x)) - lakeHalf(x), isle = Math.hypot(x, y) + (noise(x * 1.1, y * 1.1) - .5) * 1.1;
    if (out < 0 && isle > 4.7) { // ice: anyone can cross it, nobody can hide on it
      kinds[i] = KIND_WATER;
      if (isle < 5.2 || out > -.35) return toneOf(SNOW, .1 + noise(x * 3, y * 3) * .4, ix, iy);
      const crack = Math.abs(noise(x * .55 + 20, y * .55) - .5) < .012 || Math.abs(noise(x * .4, y * .4 + 30) - .47) < .009;
      if (crack) return rgb(204, 222, 230);
      if (noise(x * .45 + 2, y * .8) + (fine - .5) * .16 > .7) return toneOf(SNOW, .35 + fine * .3, ix, iy); // blown snow
      return toneOf(ICE, .42 + (noise(x * .5, y * .9 + 3) - .5) * .8 + Math.max(0, out + 1.4) * .22, ix, iy);
    }
    const pit = hole(winterHoles, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const track = distanceTo(TRACKS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (track < 1.15 && isle > 5) { kinds[i] = KIND_ROAD; return toneOf(TRACK, .4 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(track - .6) < .16 ? .25 : 0) + (fine > .94 ? .3 : 0), ix, iy); }
    kinds[i] = KIND_GRASS;
    return toneOf(SNOW, .12 + noise(x * .5 + 3, y * .5) * .55 + noise(x * .13, y * .13 + 9) * .35 + (fine - .5) * .16, ix, iy);
  }
  function rock(x, y, r, seed, snowed = true) { // heavy cover with snow on top
    still([x - r - .4, y - r - .4, x + r + .4, y + r + .4], 2, () => {
      for (let k = 0; k < 5; k++) { const a = k * 1.3 + seed, d = k ? r * .55 : 0, s = k ? r * .62 : r * .85, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; sphere(px, py, s * .45, s, STONE, 'rough'); if (snowed) sphere(px - .05, py - .05, s * .45 + s * .34, s * .74, SNOWY, 'rough'); castShadow(px, py, s * .5, s); }
      block(x - r * .7, y - r * .7, x + r * .7, y + r * .7, 1, 2);
    });
  }
  function fallenTree(x0, y0, x1, y1, seed) {
    soft('log', [Math.min(x0, x1) - 1, Math.min(y0, y1) - 1, Math.max(x0, x1) + 1, Math.max(y0, y1) + 1], 1.6, stage => {
      if (stage) return flattened(x0, y0, x1, y1, seed, BARK, WOOD);
      capsule([x0, y0, .42], [x1, y1, .38], .42, .34, () => BARK, 'rough'); capsule([x0, y0, .68], [x1, y1, .6], .26, .2, () => SNOWY, 'rough');
      for (let t = 0; t <= 1; t += .06) { const x = lerp(x0, x1, t), y = lerp(y0, y1, t); castShadow(x, y, .4, .45); block(x, y, x, y, 1); }
    });
  }
  function placeWinter() {
    homes([
      [[-31.4, 8.6, -27.4, 12.4], [3.6, 3.6], [SNOWY], [TIMBER]], [[5.4, 11.4, 10.4, 15.4], [3.4, 5.4], [SNOWY], [STONE, PLASTER]], [[-7.4, 12.4, -2.8, 16.2], [3.4, 3.5], [SNOWY], [TIMBER]],
      [[11, 22.4, 15.6, 26.2], [3.6, 5.4], [SNOWY], [PLASTER, STONE]], [[-22.4, 20.6, -17.8, 24.4], [3.5, 3.5], [SNOWY], [TIMBER]],
    ]);
    ruins([[[20.8, 19.4, 25.4, 23.2], STONE, 71]]);
    walls([[-1.4, 11, 3.6, 11.45], [14.4, 14.2, 19.6, 14.65], [-20.2, 14.8, -15.4, 15.25], [27.2, 5, 27.65, 10]]);
    bags([[-24.6, 3.4, true, 5, 1], [-20.2, 7.6, false, 4, 1], [-9.4, 9.8, true, 5, 1], [9, 9.4, true, 5, 1], [20.4, 6.6, true, 5, 1], [-14.2, 6, true, 4, 1]]);
    rows('fence', [[-27, 14, -21, 14], [-32, 6, -27.6, 6], [11.6, 19.4, 11.6, 14], [-13, 22.6, -9, 22.6], [18, 27.6, 25, 27.6]], 3);
    crates([[-26, 9.6, 1], [3.6, 17.4, .9], [-13, 20.4, 1], [16.2, 20.8, .9], [-.6, 29, .9]]);
    tents([[-10.4, 27.8, -7.4, 30.6], [1.2, 28.8, 4.2, 31.6]]);
    // the island: rocks on two sides, with gaps wide enough for a tank; more rocks along the lake
    for (const [x, y, r] of twice([[3, 1.4, .8], [1.3, 3.1, .85], [3.4, -.5, .7], [-12.6, 7.4, .9], [3.6, 12.6, .7], [5.4, 9.8, .8], [-5.4, 10.4, .9], [15.4, 6.8, .9], [-17.4, 3.6, .8], [28.6, 4, .9]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    for (const [n, [x0, y0, x1, y1]] of [[-18, 9.6, -15.4, 11.2], [12, 9.2, 14.8, 8.2], [-9.8, 14.6, -9.2, 17.6], [22.6, 11.4, 23.6, 14.4], [-29, 2.4, -26.6, 1.6], [7.4, 22, 9, 24.4]].entries()) for (const s of [1, -1]) fallenTree(x0 * s, y0 * s, x1 * s, y1 * s, n * 9 + s);
    plant(twice([[-31, 16], [-28.6, 18.6], [-26, 16.6], [-30, 23], [-26.4, 22], [-25, 26.4], [-21, 28.4], [-16.6, 26.6], [-14.6, 30.6], [-12, 25], [-11.4, 9.6], [-8, 19.4], [7, 30.6], [9.4, 28], [16.6, 30.6], [19.6, 29], [23.8, 29.6], [28.8, 25.6], [31, 21], [28.4, 17.4], [31.4, 13.4], [25, 15.6], [13.8, 17.4], [15.6, 10.6], [31.6, 7.4], [-33, 3.4], [7, 17.6], [-19.6, 17.4], [-32, -1.4]]));
  }
  function fir(x, y, scale, count, seed) { // same leaves as the other trees, stacked in tiers and dusted with snow
    capsule([x, y, 0], [x, y, 3 * scale], .3 * scale, .18 * scale, () => BARK, 'rough');
    for (let n = 0; n < count; n++) {
      const k = n + seed, h = 1 - Math.sqrt(hash(k, 9)), tier = h * 4.6 - Math.floor(h * 4.6), wide = (1.95 * (1 - h) + .12) * (1.12 - tier * .5), a = hash(k, 7) * 6.283, d = Math.sqrt(.25 + .75 * hash(k, 8)) * wide;
      const lx = Math.cos(a) * d * scale, ly = Math.sin(a) * d * scale, lz = (1.1 + h * 5.8) * scale, tone = hash(k, 10) + (tier - .5) * .5;
      capture = [];
      sphere(x + lx, y + ly, lz, (.18 + hash(k, 11) * .18) * scale, tone > .74 ? SNOWY : tone > .3 ? [62, 94, 80] : [42, 68, 66], 'rough');
      leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .4 * scale, pixels: capture });
      capture = null;
    }
  }
  function bakeSet(slot, sizes, grow) { // every map's trees keep their own numbers in treeKinds, whichever map is opened first
    if (treeKinds[slot]) return;
    const others = treeKinds.splice(0);
    bakeTrees(sizes, grow);
    const made = treeKinds.splice(0);
    others.forEach((t, k) => { treeKinds[k] = t; }); made.forEach((t, k) => { treeKinds[slot + k] = t; });
  }
  const FIRS = () => bakeSet(3, [[1.05, 420, 2100], [.88, 360, 2700], [1.2, 480, 3300]], fir);

  const NOTHING = { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }) }; // no open water
  const points = list => list.map(([name, kind, x, y]) => ({ name, kind, x, y }));
  mapKit = { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, turned, still, soft, points, distanceTo, bakeSet, rock };
  return [
    { name: '강변 마을', about: '개울과 다리를 두고 싸우는 기본 전장', ground: groundColor, place: placeThings, streaks: growStreaks, bridge: onBridge, craters: CRATERS, trees: [0, 1, 2], bases: BASES.slice(), front: [0, Math.PI], out: [6, 2],
      wet: (x, y) => Math.abs(x - streamX(y)) < streamHalf(y) + .3 && !onBridge(x, y) && !onFord(y), points: POINTS.map(({ name, kind, x, y }) => ({ name, kind, x, y })) },
    { ...NOTHING, name: '시가지 교차로', about: '건물이 빽빽해 가까이서 싸우는 도시', ground: townGround, place: placeTown, craters: townHoles, trees: [0, 1, 2], turf: .13, bases: [[-23, 23], [23, -23]], front: [-Math.PI / 4, Math.PI * 3 / 4], out: [3, 3],
      points: points([['아군 본부', 'base', -23, 23], ['서쪽 거리', 'fuel', -18, 0], ['공원', 'manpower', -9.4, 9], ['남쪽 거리', 'fuel', 0, 18], ['성당 앞 네거리', 'victory', -18, -18], ['중앙 광장', 'victory', 0, 0], ['시청 앞 네거리', 'victory', 18, 18], ['북쪽 거리', 'fuel', 0, -18], ['작은 정원', 'manpower', 9.4, -9], ['동쪽 거리', 'fuel', 18, 0], ['적 본부', 'base', 23, -23]]) },
    { ...NOTHING, white: true, name: '얼어붙은 숲', about: '숨을 곳 없는 얼음 호수와 가운데 섬', ground: winterGround, place: placeWinter, prepare: FIRS, craters: winterHoles, trees: [3, 4, 5], turf: .035, grass: DRY, dim: .8, bases: [[-4, 26], [4, -26]], front: [-Math.PI / 2, Math.PI / 2], out: [3, 3],
      points: points([['아군 본부', 'base', -4, 26], ['벌목장', 'fuel', -15, 18.4], ['호숫가 농가', 'manpower', 1.4, 14.6], ['무너진 헛간', 'fuel', 18, 18], ['사냥꾼 오두막', 'victory', -24, 7], ['호수 섬', 'victory', 0, 0], ['나루터', 'victory', 24, -7], ['북쪽 헛간', 'fuel', -18, -18], ['건너편 농가', 'manpower', -1.4, -14.6], ['동쪽 벌목장', 'fuel', 15, -18.4], ['적 본부', 'base', 4, -26]]) },
  ];
})();

/* ---------- switching ---------- */
let chart = MAPS[0]; // the map being played
const usualLinks = POINTS.map(p => p.links);
const fullPrice = {}; // what vehicles cost in manpower on an ordinary map
function layOut(next) { // move the headquarters and flags; BASES and POINTS keep their identity, and every map uses the same supply links
  chart = next; MATCH.radius = next.ring || 4; MATCH.drain = (next.drain || 1) * .33;
  next.bases.forEach((b, t) => { BASES[t] = b; });
  next.points.forEach((p, k) => Object.assign(POINTS[k], { links: usualLinks[k] }, p)); // a drawn map brings its own links (mapforge.js)
  for (const type of ['tank', 'scout', 'carrier', 'heavy']) UNITS[type].manpower = Math.round((fullPrice[type] ??= UNITS[type].manpower) * (next.wheels || 1) / 10) * 10; // tank country: vehicles need fewer men
}
function loadMap(next) { // draw another battlefield; newBattle() has to follow
  if (next === chart) return;
  layOut(next);
  if (next.prepare) next.prepare();
  things.length = 0; TREES.length = 0; freshCraters.length = 0; cleanFloor = null; miniOwners = '';
  battle.fort = null; // wire and mines of the last match lay on other ground
  bakeBattlefield(); prepareNav(); prepareSectors(); makeMini();
  dispatchEvent(new Event('mapchange')); // for anything that keeps its own picture of the ground
}
