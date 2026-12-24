// Seven battlefields that came with the second Axis story: five in the open here, two indoors at the end. The rules that belong to them are in terrain-more.js.
//   the rail bridge   a wide river, one big bridge with two tracks and a train that comes through, two sand islands with low bridges
//   the tank works    halls and chimneys in the rain; whoever holds the assembly hall gets the tanks that come out of it
//   the pass          plateaus with cliffs all round and a few ramps: up there one sees and shoots better. `lift(x, y)` is the height of the ground
//   the reed marsh    vehicles stay on the planks, men wade, and whoever keeps quiet in the reeds is not seen
//   the oil depot     tanks full of oil that blow up, set each other off and leave burning ground
//   the library, the depot under the city   floor plans for indoorMap()
// Everything is turned through the middle: (x, y) also stands at (-x, -y). So is every bit of roughness in the ground that decides where one can walk.
'use strict';
const LIFT_STEP = .2, LIFT_N = Math.ceil(80 / LIFT_STEP);
function heightsOf(m) { // a table of the height of the ground, because everything that is drawn asks for it
  if (m.heights) return m.heights;
  const t = m.heights = new Float32Array(LIFT_N * LIFT_N);
  for (let j = 0; j < LIFT_N; j++) for (let i = 0; i < LIFT_N; i++) t[j * LIFT_N + i] = m.lift((i + .5) * LIFT_STEP - 40, (j + .5) * LIFT_STEP - 40);
  return t;
}
const heightIn = (t, x, y) => t[clamp((y + 40) / LIFT_STEP | 0, 0, LIFT_N - 1) * LIFT_N + clamp((x + 40) / LIFT_STEP | 0, 0, LIFT_N - 1)];
function hitGround(t, most, x, y) { // (x, y): where a line of sight would meet level ground. Where it meets the hill instead: [x, y, height of that spot on the picture]
  for (let h = most; h > 0; h -= .05) if (heightIn(t, x + h * 1.2247, y + h * 1.2247) >= h) return [x + h * 1.2247, y + h * 1.2247, h];
  return [x, y, 0];
}
{
  const { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, turned, still, soft, points, distanceTo, rock } = mapKit;
  const none = { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], trees: [0, 1, 2], out: [3, 3] };
  const even = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k)) / 2; // rough, and the same after half a turn
  const lines = list => list.flatMap(([a, b, c, d]) => [[a, b, c, d], [-a, -b, -c, -d]]);
  const BRICK = [160, 92, 76], OLDBRICK = [136, 84, 76], IRON = [96, 104, 112], RUSTY = [142, 88, 64], SOOT = [86, 78, 82], CONCRETE = [164, 160, 152];
  const GRAVEL = [[92, 86, 88], [114, 106, 104], [134, 126, 120], [156, 148, 138]], ASH = [[70, 66, 70], [90, 84, 84], [110, 102, 98], [130, 122, 112]];
  const grassAt = (tones, x, y, fine) => rgb(...tones[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .35 + (fine - .5) * .5 - .06) * 4.2), 0, 4)]);
  const plank = (x, y, along, ix, iy) => { const a = (along ? x : y) * 1.7, row = Math.floor(a); return a - row < .16 ? rampOf(WOOD)[0] : rampOf(WOOD)[clamp(2 + (hash(row, 7) > .6 ? 1 : 0) - (hash(ix, iy) > .92 ? 1 : 0), 0, 4)]; };
  function railAt(x, off, ix, iy) { // off: across the track, from its middle
    const a = Math.abs(off);
    if (Math.abs(a - .62) < .07) return rampOf(IRON)[4];
    if (a < 1.05 && (x + 80) * 1.3 % 1 < .42) return rampOf(WOOD)[1 + (hash(ix, iy) > .6)];
    return 0;
  }
  function brickWall([x0, y0, x1, y1], high, seed, c = BRICK) { // the wall of a hall without its roof: nobody sees or shoots through it
    still([x0, y0, x1, y1], high + .6, () => {
      const along = x1 - x0 > y1 - y0, top = a => high - Math.max(0, noise(a * .9 + seed, seed) - .55) * high * .9;
      for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = top(along ? a : y1); z <= h; z += STEP) plot(a, y1, z, masonry(a, z, 3, c));
      for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = top(along ? x1 : a); z <= h; z += STEP) plot(x1, a, z, masonry(a, z, 2, c));
      for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, top(along ? x : y), rampOf(c)[4]);
      if (high > 2) for (let a = (along ? x0 : y0) + 1; a < (along ? x1 : y1) - .8; a += 1.7) along ? opening('y', a, y1, 1, 2, .36) : opening('x', a, x1, 1, 2, .36);
      shadowBox(x0, y0, x1, y1, high); block(x0, y0, x1, y1, 2);
    });
  }
  function chimney(x, y, high = 9) {
    still([x - 1.1, y - 1.1, x + 1.1, y + 1.1], high + 1, () => {
      box(x - .9, y - .9, 0, x + .9, y + .9, 1.3, OLDBRICK, 3);
      for (let z = 1.3; z < high; z += .05) { const r = lerp(.68, .42, z / high); for (let a = -.9; a < 2.5; a += .05) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, masonry(a * .9, z, z > high - .5 ? 1 : a > 1 ? 3 : 2, BRICK)); }
      for (let z = 0; z < high; z += .4) castShadow(x, y, z, .6);
      block(x - .9, y - .9, x + .9, y + .9, 2);
    });
  }
  function pipes(x0, y0, x1, y1) { // three fat pipes on low feet: heavy cover, and nothing rolls over them
    still([Math.min(x0, x1) - .7, Math.min(y0, y1) - .7, Math.max(x0, x1) + .7, Math.max(y0, y1) + .7], 1.6, () => {
      const along = Math.abs(x1 - x0) > Math.abs(y1 - y0), n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.6));
      for (const [k, c] of [[-1, IRON], [0, [176, 164, 140]], [1, RUSTY]]) { const u = along ? 0 : k * .4, v = along ? k * .4 : 0; capsule([x0 + u, y0 + v, .55 + (k ? 0 : .3)], [x1 + u, y1 + v, .55 + (k ? 0 : .3)], .22, .22, () => c, 'solid'); }
      for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n); box(x - (along ? .1 : .55), y - (along ? .55 : .1), 0, x + (along ? .1 : .55), y + (along ? .55 : .1), .42, CONCRETE, k); castShadow(x, y, .5, .6); }
      block(Math.min(x0, x1) - (along ? 0 : .4), Math.min(y0, y1) - (along ? .4 : 0), Math.max(x0, x1) + (along ? 0 : .4), Math.max(y0, y1) + (along ? .4 : 0), 1, 2);
    });
  }

  /* ---------- the rail bridge ---------- */
  const TRACK = 2.2, riverX = y => Math.sin(y * .13) * 1.3, riverHalf = y => 5.4 + (even(y, y * .4, .4, 11) - .5) * 1.6;
  const islet = (x, y) => Math.hypot(x, Math.abs(y) - 21) / 4.7 + (even(x, y, .7, 23) - .5) * .35, over = (x, y) => Math.abs(x) < 9 && Math.abs(y) < 4.7, plankWay = (x, y) => Math.abs(x) < 9 && Math.abs(Math.abs(y) - 21) < 1.9;
  const STREAM = [[36, 78, 98], [46, 96, 112], [62, 118, 126], [92, 146, 144]], HEATH = [[66, 76, 48], [92, 104, 54], [122, 130, 62], [152, 152, 76], [182, 172, 96]];
  const DIRT = lines([[-27, 9, -15, 7], [-15, 7, -13, -8], [-13, -8, -17, -20], [-17, -20, -8, -21], [-27, 9, -17, 21], [-17, 21, -8, 21]]);
  const bridgeHoles = twice([[-11, 13, 1.5], [-21, -10, 1.6], [-12, -14.6, 1.4], [-25, 17, 1.5], [-10, 27, 1.4], [-26, -24, 1.6], [-31, -6.6, 1.3]]);
  function bridgeGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), off = Math.abs(x - riverX(y)) - riverHalf(y), track = Math.abs(y) - TRACK;
    if (over(x, y) && off < 1.5) { kinds[i] = KIND_ROAD; return railAt(x, track, ix, iy) || (Math.abs(y) > 4.4 ? rampOf(IRON)[3] : plank(x, y, true, ix, iy)); }
    if (off < 1.2 && plankWay(x, y) && islet(x, y) > .8) { kinds[i] = KIND_ROAD; return plank(x, y, true, ix, iy); }
    if (off < 0) {
      const isle = islet(x, y);
      if (isle < 1) { kinds[i] = KIND_BANK; return isle < .5 && noise(x * .8, y * .8) > .5 ? (kinds[i] = KIND_GRASS, grassAt(HEATH, x, y, fine)) : toneOf(BANK_TONES, .25 + noise(x * 2.4, y * 2.4) * .4 + (1 - isle) * .4, ix, iy); }
      kinds[i] = KIND_WATER;
      return toneOf(STREAM, .08 + Math.max(0, 1 + off / 3) * .5 + Math.max(0, 1.3 - isle) * 1.2 + (noise(x * .6, y * .3) - .5) * .35, ix, iy);
    }
    if (Math.abs(y) < 4.2) { kinds[i] = KIND_ROAD; return railAt(x, track, ix, iy) || toneOf(GRAVEL, .5 + (fine - .5) * .5 - Math.max(0, Math.abs(y) - 3.4) * .5, ix, iy); }
    const pit = hole(bridgeHoles, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    if (off < .7 + noise(x * 1.5, y * 1.5) * 1.1) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, .2 + noise(x * 3, y * 3) * .6, ix, iy); }
    const way = distanceTo(DIRT, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.3) { kinds[i] = KIND_ROAD; return toneOf(ROAD_TONES, .22 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .22 : 0), ix, iy); }
    kinds[i] = KIND_GRASS; return grassAt(HEATH, x, y, fine);
  }
  function girder(y) { // the iron side of the bridge, low enough to look over
    still([-9, y - .4, 9, y + .4], 3.4, () => {
      const iron = () => IRON, top = x => 1 + 1.9 * (1 - (x / 8.6) * (x / 8.6)), beam = (a, b, r = .12) => { capsule(a, b, r, r, iron, 'solid'); for (let t = 0; t <= 1; t += .2) castShadow(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), .14); };
      beam([-8.6, y, .2], [8.6, y, .2], .18);
      for (let k = 0; k < 8; k++) { const a = -8.6 + k * 2.15, b = a + 2.15; beam([a, y, top(a)], [b, y, top(b)], .15); beam([b, y, .2], [b, y, top(b)], .09); beam([a, y, k % 2 ? top(a) : .2], [b, y, k % 2 ? .2 : top(b)], .07); }
      block(-8.6, y - .2, 8.6, y + .2, 1, 2);
    });
  }
  function waterTower(x, y) {
    still([x - 1.6, y - 1.6, x + 1.6, y + 1.6], 7, () => {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) capsule([x + a, y + b, 0], [x + a * .8, y + b * .8, 3.6], .14, .12, () => WOOD, 'solid');
      capsule([x, y, 4], [x, y, 5.2], 1.25, 1.25, z => z * 3 % 1 < .3 ? RUSTY : [150, 122, 92], 'rough'); capsule([x, y, 6], [x, y, 6.5], 1.1, .2, () => SLATE, 'rough');
      for (let z = .4; z < 6; z += .4) castShadow(x, y, z, z > 3.4 ? 1.2 : .4);
      block(x - 1, y - 1, x + 1, y + 1, 1, 2);
    });
  }
  function placeBridge() {
    girder(-4.95); girder(4.95);
    homes([
      [[-24, -26.6, -19.6, -22.8], [5.2, 3.4], [SLATE, TILE], [BRICK, OLDBRICK]], [[-13.2, 9.6, -9.4, 13], [3.4, 3.4], [TILE], [PLASTER, STONE]], [[-24, 23.4, -19.4, 27.2], [3.4, 5], [TILE, SLATE], [BRICK, PLASTER]],
      [[-25.4, -10.6, -20.8, -7], [4.8, 3.4], [SLATE], [STONE, PLASTER]], [[-14.4, -14.4, -10.4, -11], [4.6, 3.4], [TILE], [PLASTER, BRICK]],
    ]);
    ruins([[[-13.4, 25.6, -9.4, 29], BRICK, 71]]);
    for (const s of [1, -1]) { waterTower(20.6 * s, -25.4 * s); }
    walls([[-10.4, 5.9, -9.95, 9], [-10.4, -9.6, -9.95, -5.9], [-22, 12.8, -17.6, 13.25], [-9.6, 15.6, -9.15, 18.4], [-9.6, -18.4, -9.15, -15.6]]);
    bags([[-10, 23.6, false, 4, 1], [-10, -23.8, false, 4, 1], [-2.6, 0, false, 2, 1], [-17.6, 4.8, true, 4, 1], [-17.6, -4.8, true, 4, 1], [-2.7, 24, false, 3, 1], [2.7, 24, false, 3, -1], [-19.4, -17, true, 4, 1], [-14, 18, true, 4, 1]]);
    rows('fence', [[-31, -13, -25, -13], [-30, 15.4, -24, 15.4]], 3);
    crates([[-20, 6, 1], [-18.6, 6.4, .8], [-14.4, -22.8, 1], [-22.4, 18.8, 1], [-12, -7, 1]]);
    crates([[13.6, 18.4, 1.2], [13.6, 20.8, 1.2]]);
    tents([[-32, 11, -29, 14], [-31.4, 5, -28.4, 8]]);
    plant(twice([[-29, -18], [-31, -24], [-26.6, -29], [-14.6, -28.4], [-9.6, -30], [-18, -15.6], [-31, 20], [-29, 26.4], [-16, 30.4], [-26.4, 30], [-19.6, 16.4], [-28.4, -10], [-11, 20.6], [-15, 24]]));
  }

  /* ---------- the tank works ---------- */
  const YARDS = lines([[-24, 22, -11, 12], [-11, 12, 0, 0], [-24, 22, -25, 0], [-25, 0, -20, -20], [-24, 22, 0, 25], [-11, 12, -25, 0], [-20, -20, 0, -25]]);
  const worksHoles = twice([[-15.4, 5.4, 1.5], [-5, -12.6, 1.5], [-14, -11, 1.6], [-28, -10, 1.5], [6, 13, 1.4], [-29, 12, 1.4], [-10, 20.6, 1.4]]);
  const inHall = (x, y) => Math.abs(x) < 8.4 && Math.abs(y) < 6.4, siding = (x, y) => Math.abs(Math.abs(y - x * .0) - 16) ;
  function worksGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(worksHoles, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (inHall(x, y)) { // concrete with the two rails the hulls stand on
      const joint = Math.min((x + 40) / 2.4 % 1, (y + 40) / 2.4 % 1) < .035, a = Math.abs(Math.abs(y) - 3);
      if (Math.abs(a - .7) < .07) return rampOf(IRON)[4];
      return toneOf([[104, 100, 102], [122, 118, 116], [140, 134, 128], [158, 152, 142]], .5 + (noise(x * .7, y * .7) - .5) * .6 - (joint ? .3 : 0) - (noise(x * .5 + 9, y * .5) > .68 ? .3 : 0), ix, iy);
    }
    if (pit) return pit;
    const way = distanceTo(YARDS, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .8;
    if (way < 1.8) { const row = Math.floor(x * 1.8), s = Math.floor(y * 1.8 + row % 2 * .5); return toneOf([[82, 80, 90], [102, 99, 105], [120, 116, 118], [138, 133, 131]], .46 + (hash(s, row) - .5) * .55 - (x * 1.8 - row < .16 ? .2 : 0), ix, iy); }
    const puddle = noise(x * .4 + 11, y * .4);
    if (puddle > .73) return toneOf([[62, 74, 88], [76, 90, 102], [96, 110, 118], [124, 136, 140]], .2 + noise(x * 1.1, y * 2.2) * .5, ix, iy);
    if (noise(x * .26 + 3, y * .26 + 8) > .6) { kinds[i] = KIND_GRASS; return grassAt([[52, 64, 48], [72, 86, 52], [98, 108, 60], [126, 130, 74], [150, 146, 92]], x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(ASH, .2 + noise(x * 1.5, y * 1.5) * .6 + (fine - .5) * .25, ix, iy);
  }
  function hullOnLine(x, y, k) { // a tank that is not finished yet
    still([x - 2.2, y - 1.4, x + 2.2, y + 1.4], 2.6, () => {
      for (const s of [-1, 1]) box(x - 1.9, y + s * .95 - .28, .1, x + 1.9, y + s * .95 + .28, .85, SOOT, k + s);
      box(x - 1.7, y - .75, .4, x + 1.6, y + .75, 1.2, [150, 92, 70], k); if (k % 2) box(x - .8, y - .55, 1.2, x + .5, y + .55, 1.8, [168, 104, 78], k + 5);
      shadowBox(x - 1.9, y - 1.2, x + 1.9, y + 1.2, 1.2); block(x - 1.8, y - 1.1, x + 1.8, y + 1.1, 1, 2);
    });
  }
  function placeWorks() {
    for (const s of [1, -1]) {
      const R = r => s > 0 ? r : turned(r);
      brickWall(R([-8.6, -6.6, -2.6, -6]), s > 0 ? 3.6 : 1.7, 5 + s); brickWall(R([2.6, -6.6, 8.6, -6]), s > 0 ? 3.6 : 1.7, 9 + s); brickWall(R([-8.6, -6, -8, -2.8]), s > 0 ? 3.4 : 1.7, 13 + s); brickWall(R([-8.6, 2.8, -8, 6]), s > 0 ? 3 : 1.7, 17 + s);
      hullOnLine(-4.8 * s, -3 * s, s > 0 ? 3 : 4); hullOnLine(5 * s, -3 * s, s > 0 ? 6 : 7);
      chimney(-14.6 * s, -23.4 * s); chimney(-28.6 * s, -14 * s, 8); chimney(-5.6 * s, 16.4 * s, 7);
    }
    homes([
      [[-20, -12.6, -13.4, -8], [5, 3.4], [SLATE], [BRICK, OLDBRICK]], [[-28.6, -26, -23.4, -21.8], [5, 3.4], [SLATE, TILE], [OLDBRICK, BRICK]], [[-20.4, 2.6, -15.6, 6.6], [3.4, 5], [SLATE], [BRICK]], [[-13, 17.6, -7.6, 21.6], [3.4, 5], [TILE, SLATE], [BRICK, OLDBRICK]],
      [[-9, -20.6, -3.4, -16.6], [5, 3.4], [SLATE], [OLDBRICK]], [[-31.4, 4, -27.4, 8], [3.4, 5], [TILE], [PLASTER, BRICK]], [[5, 27.4, 10, 31], [3.4, 5], [SLATE, TILE], [BRICK]],
    ]);
    ruins([[[-7, 9, -2.8, 12.4], BRICK, 71], [[-14, -30, -9.4, -26.6], OLDBRICK, 33]]);
    walls([[-23.4, -16, -18, -15.55], [-22.6, 9.6, -22.15, 14], [-5.4, 22, -.6, 22.45], [-30.6, -5, -25, -4.55]]);
    for (const s of [1, -1]) { pipes(-13 * s, -5.6 * s, -13 * s, .6 * s); pipes(3 * s, 19.4 * s, 9 * s, 19.4 * s); pipes(-24.6 * s, -8 * s, -24.6 * s, -12 * s); }
    bags([[-10.4, 3.8, false, 4, 1], [-16, -20, false, 4, 1], [-20, -15, true, 4, 1], [-13.6, 9.4, true, 4, 1], [-3.4, 26.4, false, 4, 1], [-22, 2, false, 4, 1], [4.4, 9, true, 4, 1], [4.6, 23.6, true, 4, 1]]);
    crates([[-9.6, 14.4, 1.2], [-8, 14.8, 1], [-26, 3, 1], [-17.4, -23.4, 1.1], [-23, -17.4, 1], [1.4, 15.6, 1.1], [-16.8, 14.6, 1]]);
    tents([[-31.4, 18, -28.4, 21], [-29, 25, -26, 28]]);
    plant(twice([[-31.6, 13.6], [-16, 28], [-20.4, 28.8], [-6, 30], [-31, -18.6], [-19.4, -28.8], [-31.6, -1.6], [-18.4, 17.6]]));
  }

  /* ---------- the pass ---------- */
  const SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], SLUSH = [[124, 112, 110], [148, 136, 130], [174, 164, 158], [198, 192, 190]], CRAG = [[72, 70, 84], [96, 94, 106], [124, 122, 130], [156, 154, 158]];
  const HIGH = 2.4, TOPS = [[0, 0, 7.2, 6.2], ...twice([[-12.6, -11, 4.9, 4.6], [-8.6, 14, 4.4, 4]])];
  const RAMPS = twice([[-5.4, 1.4, -1, .1], [-16.4, -10.4, -1, .1], [-11.4, 14, -1, .15]]).map(([x, y, u, v], k) => { const d = Math.hypot(u, v), s = k % 2 ? -1 : 1; return [x, y, s * u / d, s * v / d]; }); // from the rim, which way down
  const rimOf = (x, y) => Math.min(...TOPS.map(([a, b, p, q]) => Math.hypot((x - a) / p, (y - b) / q))) + (even(x, y, .45, 37) - .5) * .34;
  function passLift(x, y) {
    let h = clamp((1.03 - rimOf(x, y)) * 9, 0, 1) * HIGH;
    for (const [a, b, u, v] of RAMPS) { const on = (x - a) * u + (y - b) * v, off = Math.abs((x - a) * v - (y - b) * u); if (off < 3 && on > 0 && on < 7) h = lerp(h, HIGH * (1 - on / 7), clamp((3 - off) * 4, 0, 1)); }
    return h;
  }
  const steep = (x, y) => { const d = .35, h = [passLift(x - d, y), passLift(x + d, y), passLift(x, y - d), passLift(x, y + d)]; return Math.hypot(h[1] - h[0], h[3] - h[2]) > .5; };
  const TRAILS = lines([[-28, 6, -15, 7], [-15, 7, -6, 1.4], [-28, 6, -20, -17], [-20, -17, -6, -22], [-28, 6, -17, 22], [-17, 22, 6, 22], [-20, -4, -17, -10]]);
  const passHoles = twice([[-20.6, 2, 1.4], [-14, -18.4, 1.5], [-2, -14, 1.5], [-23.4, 14, 1.5], [-10, 26.4, 1.4], [-27.6, -11, 1.4]]);
  let up = 0;
  const pass = { // reads its own table, so the picture on the start screen works before the map is loaded
    ground(x0, y0, ix, iy, i) {
      const t = heightsOf(pass), [x, y, h] = hitGround(t, HIGH, x0, y0);
      up = h;
      if (offMap(x, y, ix, iy)) return 0;
      const fine = hash(ix, iy), real = heightIn(t, x, y);
      if (real - h > .18 || (h > 0 && steep(x, y))) { // the face of the cliff
        kinds[i] = KIND_BANK;
        const lit = heightIn(t, x + .5, y) < heightIn(t, x, y + .5) ? 0 : .3, ledge = noise((x - y) * 1.3, h * 2.6 + 3), crack = noise((x - y) * 3.4 + 7, h * 1.1);
        return h > HIGH - .16 ? rgb(236, 241, 246) : ledge > .74 && h > .5 ? toneOf(SNOW, .1 + fine * .5, ix, iy) : toneOf(CRAG, .1 + lit + ledge * .5 - (crack > .66 ? .3 : 0) - (h < .3 ? .25 : 0), ix, iy);
      }
      const pit = hole(passHoles, x, y, ix, iy), foot = h < .1 && Math.max(heightIn(t, x - 1, y - .2), heightIn(t, x - .5, y - 1)) > HIGH * .5; // the snow at the foot lies in the shade of the cliff
      if (foot && !pit) { kinds[i] = KIND_GRASS; return toneOf([[128, 142, 178], [142, 156, 190], [156, 170, 200], [172, 186, 212]], .3 + noise(x * 2, y * 2) * .5, ix, iy); }
      if (pit) { kinds[i] = KIND_ROAD; return pit; }
      const way = distanceTo(TRAILS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
      if (way < 1.2 && h < HIGH - .1) { kinds[i] = KIND_ROAD; return toneOf(SLUSH, .4 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .25 : 0) + (fine > .94 ? .3 : 0), ix, iy); }
      kinds[i] = KIND_GRASS;
      if (h < .1 && noise(x * .8 + 30, y * .8) > .8) return toneOf(CRAG, .4 + noise(x * 3, y * 3) * .4, ix, iy); // bare rock
      return toneOf(SNOW, .1 + noise(x * .5 + 3, y * .5) * .55 + noise(x * .13, y * .13 + 9) * .35 + (fine - .5) * .16 + (h > .1 ? .28 * h / HIGH : -.06), ix, iy);
    },
  };
  function logPile(x, y) { for (const s of [1, -1]) soft('log', [x * s - 2, y * s - 1.4, x * s + 2, y * s + 1.4], 1.8, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - 1, b - .4, a + 1, b + .4, x, BARK, WOOD); for (const [v, z] of [[-.5, .3], [0, .3], [.5, .3], [-.25, .75], [.25, .75]]) { capsule([a - 1.2, b + v, z], [a + 1.2, b + v, z], .28, .28, () => BARK, 'rough'); sphere(a + 1.4, b + v, z, .2, [196, 160, 112], 'solid'); } shadowBox(a - 1.2, b - .6, a + 1.2, b + .6, .9); block(a - 1.2, b - .6, a + 1.2, b + .6, 1); }); }
  function placePass() {
    const SNOWY = [222, 230, 240], TIMBER = [150, 116, 84];
    homes([
      [[-23.4, 23.8, -18.8, 27.6], [3.4, 3.4], [SNOWY], [TIMBER]], [[-26.4, -22, -22, -18.2], [3.5, 3.4], [SNOWY], [TIMBER, STONE]], [[-22.6, 9.8, -18.4, 13.2], [3.4, 3.4], [SNOWY], [TIMBER, STONE]], [[-12.6, -27.6, -8.4, -24], [3.6, 3.4], [SNOWY], [STONE, TIMBER]], [[-26.6, -5, -22.4, -1.4], [3.6, 3.4], [SNOWY], [TIMBER]],
    ]);
    ruins([[[-1.6, 25.4, 2.4, 28.8], STONE, 71]]);
    walls([[-3, 19, 2, 19.45], [-17, 3.4, -13, 3.85], [-24, -13.6, -19.6, -13.15]]);
    bags([[-3, -2.4, false, 3, 1], [.4, 4, true, 4, 1], [-12, -13.6, true, 4, -1], [-9.4, -10.6, false, 3, -1], [-7, 12.2, true, 3, 1], [-9, -20, false, 4, 1], [3, 23.6, false, 4, 1], [-12.6, 9, true, 4, 1], [-15, 24.4, false, 4, 1], [-22.6, -15.6, true, 4, 1]]);
    crates([[-14.4, 19.6, 1], [-17.6, -14.6, .9], [-24.8, 8.6, .9]]);
    logPile(-20.4, 19.4); logPile(-14.4, 26.4); logPile(-17, -21); logPile(-19, 5.4);
    tents([[-32.6, 7.8, -29.6, 10.8], [-32.6, .4, -29.6, 3.4]]);
    for (const [x, y, r] of twice([[-3.6, 4.2, .7], [-9.6, -13.4, .7], [-8.4, 16.4, .7], [-15.6, 1, .9], [-3.4, -17.6, .9], [-21, -9.4, .9], [-1.6, 16, .9], [-12, 20, .8], [-6.4, -26, .8], [-27.6, 15, 1]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    plant(twice([[-31, 15], [-28.6, 19], [-29.4, 25], [-26, 28.4], [-14, 30], [-9, 30.6], [-3.6, 31], [-31.4, -8], [-30, -14], [-30.6, -21], [-27.4, -26.6], [-20, -26], [-17, -30], [-3.6, -30.6], [2, -27.4], [-16.6, 16.6], [-24, 2.6], [-14.8, -22.4], [-10.6, 7], [-19, -.4], [-26.4, 21]]));
  }
  Object.assign(pass, { ...none, name: '구름 고개', about: '비탈로만 오를 수 있는 높은 땅을 두고 싸우는 눈 덮인 고갯길', hint: '높은 땅에서는 더 멀리 보이고 더 잘 맞힙니다. 비탈길로만 오를 수 있습니다', white: true, high: true, lift: passLift, most: HIGH, sunk: () => -up, shut: steep, place: placePass, prepare: MAPS[2].prepare, trees: [3, 4, 5], craters: passHoles, turf: 0, roof: '#dfe7f0', song: 10,
    bases: [[-28, 6], [28, -6]], front: [-.2, Math.PI - .2],
    points: points([['아군 본부', 'base', -28, 6], ['벌목장', 'fuel', -20, -17], ['서쪽 산길', 'manpower', -15, 7], ['제재소', 'fuel', -17, 22], ['북쪽 벼랑길', 'victory', -6, -22], ['고갯마루', 'victory', 0, 0], ['남쪽 벼랑길', 'victory', 6, 22], ['산장', 'fuel', 17, -22], ['동쪽 산길', 'manpower', 15, -7], ['채석장', 'fuel', 20, 17], ['적 본부', 'base', 28, -6]]) });

  /* ---------- the reed marsh ---------- */
  const marshFlags = [['아군 본부', 'base', 22, 24], ['양수장', 'fuel', 24, 4], ['남쪽 둑길', 'manpower', 12, 12], ['고기잡이 오두막', 'fuel', 4, 25], ['동쪽 갈대섬', 'victory', 19, -17], ['널빤지 갈림길', 'victory', 0, 0], ['서쪽 갈대섬', 'victory', -19, 17], ['낡은 방앗간', 'fuel', -4, -25], ['북쪽 둑길', 'manpower', -12, -12], ['뱃사공 집', 'fuel', -24, -4], ['적 본부', 'base', -22, -24]];
  const DAMS = lines([[22, 24, 12, 12], [12, 12, 0, 0], [22, 24, 24, 4], [24, 4, 19, -17], [22, 24, 4, 25], [4, 25, -19, 17]]);
  const damOff = (x, y) => distanceTo(DAMS, x, y), isleOff = (x, y) => Math.min(...marshFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 8 : 5.4))) + (even(x, y, .6, 41) - .5) * 2.4;
  const firm = (x, y) => damOff(x, y) < 1.95 || isleOff(x, y) < 0;
  const poolAt = (x, y) => !firm(x, y) && isleOff(x, y) > 1.4 && damOff(x, y) > 3.2 && even(x, y, .2, 53) > .575; // too deep to wade
  const reedsAt = (x, y) => edgeOf(x, y) < .95 && damOff(x, y) > 1.9 && !poolAt(x, y) && isleOff(x, y) > -1.6 && even(x, y, .3, 71) > .455;
  const BOG = [[52, 74, 70], [66, 92, 78], [84, 110, 86], [112, 134, 100]], MOSS = [[54, 72, 46], [76, 96, 52], [104, 120, 60], [134, 144, 76], [164, 164, 98]];
  function marshGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), dam = damOff(x, y), isle = isleOff(x, y) + (noise(x * 1.6, y * 1.6) - .5) * .5;
    if (dam < 1.6 && isle > -1) { kinds[i] = KIND_ROAD; const l = DAMS.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1]; return dam > 1.4 ? rampOf(WOOD)[1] : plank((x * (l[2] - l[0]) + y * (l[3] - l[1])) / Math.hypot(l[2] - l[0], l[3] - l[1]), 0, true, ix, iy); }
    if (isle < 0) { if (isle > -.7 || noise(x * .7, y * .7) > .62) { kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .45 + noise(x * 2, y * 2) * .5, ix, iy); } kinds[i] = KIND_GRASS; return grassAt(MOSS, x, y, fine); }
    kinds[i] = KIND_WATER;
    if (poolAt(x, y)) return toneOf(WATER_TONES, .05 + (noise(x * .6, y * .4) - .5) * .4, ix, iy);
    if (reedsAt(x, y) && noise(x * 1.3, y * 1.3) > .56) { kinds[i] = KIND_BANK; return toneOf(BOG, .3 + noise(x * 2.2, y * 2.2) * .5, ix, iy); }
    return toneOf(BOG, .2 + noise(x * .8, y * 1.1) * .55 + (fine - .5) * .15, ix, iy);
  }
  function reedBed(x0, y0, n) { // a square of stalks, taller than a man on his knees
    const spots = [];
    for (let k = 0; k < 170; k++) { const x = x0 + hash(k, n) * 6, y = y0 + hash(k, n + 1) * 6; if (reedsAt(x, y)) spots.push([x, y, k]); }
    if (spots.length < 6) return;
    still([x0, y0, x0 + 6, y0 + 6], 2.4, () => {
      for (const [x, y, k] of spots) {
        const high = 1.1 + hash(k, n + 2) * .95, lean = (hash(k, n + 3) - .5) * .5, tone = [[120, 128, 62], [150, 146, 76], [96, 112, 58]][k % 3];
        for (let z = 0; z <= high; z += .08) plot(x + lean * z * z * .3, y, z, rampOf(tone)[z > high * .7 ? 4 : z > high * .3 ? 3 : 1]);
        if (k % 4 === 0) capsule([x + lean * high * high * .3, y, high], [x + lean * high * high * .3, y, high + .25], .09, .08, () => [126, 86, 58], 'solid');
        if (k % 3 === 0) castShadow(x, y, high * .5, .2);
      }
      for (let y = y0 + .25; y < y0 + 6; y += .5) for (let x = x0 + .25; x < x0 + 6; x += .5) if (reedsAt(x, y)) block(x, y, x, y, 0, 1); // light cover, and no hindrance
    });
  }
  function placeMarsh() {
    for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) reedBed(i * 6, j * 6, 100 + (i + 6) * 13 + (j + 6) * 171);
    homes([[[25.4, -1.6, 29.4, 2], [3.4, 3.4], [HAY, SLATE], [WOOD, PLASTER]], [[5.8, 27, 9.8, 30.4], [3.4, 3.4], [HAY], [WOOD]], [[14, 7.2, 17.4, 10.4], [3.2, 3.2], [HAY, SLATE], [WOOD]], [[20.6, -22, 24.4, -18.6], [3.4, 3.2], [HAY], [WOOD, STONE]]]);
    ruins([[[5.4, 18.4, 8.8, 21.4], WOOD, 71]]);
    bags([[3.5, -2.6, false, 4, 1], [12.4, 8, true, 3, 1], [8.4, 14.6, true, 4, 1], [15.2, -14.8, false, 4, 1], [23.4, -15.2, false, 4, -1], [20.4, 6, false, 4, 1], [27, 5, false, 3, -1], [2.6, 28.6, true, 4, 1]]);
    crates([[21.4, 1.4, 1], [18, -20.8, .9], [.4, 27, 1], [16, 26.8, 1]]);
    tents([[24.4, 27, 27.4, 30], [27, 21.4, 30, 24.4]]);
    plant(twice([[28, 6.6], [26.6, 13], [31, 17], [15.6, 29.6], [-1, 29.4], [22.6, -13], [15, -21], [27.6, -8], [8.6, 10.4], [18.6, 19.4], [30.4, -20], [9.6, 21.4]]));
  }

  /* ---------- the oil depot ---------- */
  const DEPOT = lines([[-28, -4, -15, 4], [-15, 4, 0, 0], [-28, -4, -19, -19], [-19, -19, 0, -20], [-28, -4, -18, 20], [-18, 20, 0, 20], [-15, 4, -19, -19]]);
  const oilHoles = twice([[-10, 9, 1.4], [-22.4, 10, 1.5], [-8, -13, 1.4], [-27, -14, 1.5], [-11.4, 26, 1.4]]);
  const OILS = [[-6.4, -6.2], [-9.6, -8.6], [-5.6, 11.2], [-9.2, 13.6], [-5, -25], [5.2, -24.4], [-13.4, -12.4], [-23, 2.6], [-24.4, 14.4], [-12, 24.2], [-24, -24.6], [-10, -2.6]];
  function oilGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(oilHoles, x, y, ix, iy), spill = Math.min(...OILS.map(([a, b]) => Math.min(Math.hypot(x - a, y - b), Math.hypot(x + a, y + b)))) + (noise(x * 1.1, y * 1.1) - .5) * 1.8;
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (spill < 2.7) return toneOf([[42, 40, 52], [56, 52, 62], [78, 72, 78], [104, 96, 96]], .1 + noise(x * 1.4, y * 1.4) * .5 + (spill > 2.3 ? .3 : 0), ix, iy);
    const way = distanceTo(DEPOT, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .7;
    if (way < 1.9) { const joint = Math.min((x + 40) / 2.2 % 1, (y + 40) / 2.2 % 1) < .04; return toneOf([[112, 108, 110], [132, 127, 124], [150, 144, 136], [168, 161, 150]], .5 + (noise(x, y) - .5) * .5 - (joint ? .3 : 0) - (fine > .96 ? .2 : 0), ix, iy); }
    if (noise(x * .26 + 3, y * .26 + 2) > .56) { kinds[i] = KIND_GRASS; return grassAt([[64, 74, 52], [90, 100, 58], [118, 124, 66], [146, 144, 82], [170, 160, 102]], x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(ROAD_TONES, .1 + noise(x * 1.5, y * 1.5) * .55 + (fine - .5) * .25, ix, iy);
  }
  function oilTank(x, y, k) { // tall: nobody sees past it, until it is gone
    const c = [[206, 200, 186], [178, 172, 164], [168, 112, 84]][k % 3], r = 1.6;
    thing('oiltank', [x - 2, y - 2, x + 2, y + 2], 3.8, stage => {
      if (stage) { // a torn ring on black ground
        for (let a = 0; a < 6.283; a += .03) { const h = .1 + Math.max(0, noise(a * 3 + k, k) - .35) * 1.5; for (let z = 0; z < h; z += .06) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(SOOT)[z > h - .1 ? 3 : a > .8 && a < 2.4 ? 2 : 1]); }
        for (let n = 0; n < 14; n++) sphere(x + (hash(n, k) - .5) * 3.4, y + (hash(n, k + 1) - .5) * 3.4, .06, .1 + hash(n, k + 2) * .16, n % 2 ? SOOT : RUSTY, 'rough');
        return;
      }
      for (let a = 0; a < 6.283; a += .02) for (let z = 0; z <= 2.7; z += STEP) { const lit = Math.cos(a - 1.75); if (Math.cos(a - .785) > -.2) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(z > .95 && z < 1.3 ? [176, 62, 50] : c)[clamp(Math.round(1.9 + lit * 1.6 - (z * 1.1 % 1 < .06 || (a * 2.2) % 1 < .04 ? 1 : 0) - (noise(a * 3, z * 2 + k) > .72 ? 1 : 0)), 0, 4)]); }
      for (let u = -r; u <= r; u += .05) for (let v = -r; v <= r; v += .05) { const d = Math.hypot(u, v); if (d <= r) plot(x + u, y + v, 2.7 + (1 - d / r) * .3, rampOf(c)[d > r - .12 ? 2 : u + v > .4 ? 3 : 4]); }
      capsule([x + .3, y - .2, 3], [x + .3, y - .2, 3.3], .16, .16, () => IRON, 'solid');
      shadowBox(x - 1.2, y - 1.2, x + 1.2, y + 1.2, 2.8);
      for (let v = -1.5; v <= 1.5; v += .5) for (let u = -1.5; u <= 1.5; u += .5) if (Math.hypot(u, v) < 1.75) block(x + u, y + v, x + u, y + v, 2);
    }, { core: [x - 1.3, y - 1.3, x + 1.3, y + 1.3], tough: 95, oil: true });
  }
  function drums(x, y) { for (const s of [1, -1]) soft('drums', [x * s - 1.4, y * s - 1.4, x * s + 1.4, y * s + 1.4], 1.4, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - .5, b - .3, a + .5, b + .3, x, RUSTY, SOOT); for (const [k, [u, v]] of [[-.5, -.4], [.1, -.5], [.55, .1], [-.3, .3], [.3, .6]].entries()) { capsule([a + u, b + v, .26], [a + u, b + v, .62], .27, .27, z => z > .4 && z < .5 ? DARK : [[70, 102, 110], RUSTY, [176, 142, 66]][k % 3], 'solid'); castShadow(a + u, b + v, .4, .3); } block(a - .6, b - .6, a + .6, b + .6, 1); }); }
  function placeOil() {
    for (const [k, [x, y]] of OILS.entries()) for (const s of [1, -1]) oilTank(x * s, y * s, k + (s < 0 ? 1 : 0));
    homes([[[-31, -23, -26.6, -19.4], [4.8, 3.4], [SLATE, TILE], [BRICK, PLASTER]], [[-22, 23.4, -17.6, 27], [3.4, 4.8], [TILE, SLATE], [PLASTER, BRICK]], [[-19.6, 6.8, -15.4, 10.2], [3.4, 4.6], [SLATE], [BRICK]], [[-20.6, -10.4, -16.4, -7], [4.6, 3.4], [TILE], [BRICK, OLDBRICK]], [[-14, -28.4, -9.8, -25], [4.6, 3.4], [SLATE], [PLASTER]]]);
    walls([[-31, 6.6, -26, 7.05], [-14.4, 15.6, -13.95, 19.4], [-4.4, -16.4, 0, -15.95]]);
    for (const s of [1, -1]) { pipes(-12.6 * s, -6 * s, -12.6 * s, -.4 * s); pipes(-4 * s, 5.8 * s, 1.6 * s, 5.8 * s); pipes(-15 * s, -16 * s, -9.6 * s, -16 * s); pipes(-3.6 * s, 14 * s, 3 * s, 14 * s); }
    bags([[-3.6, -1.4, false, 4, 1], [-3.4, -21.6, false, 4, 1], [-3.6, 21.4, false, 4, 1], [-13, 6.6, true, 4, 1], [-21.6, -16.4, true, 4, 1], [-15, 22.4, false, 4, 1], [-17.6, 1.4, false, 3, 1]]);
    crates([[-13.6, -21.6, 1.1], [-22, 17.4, 1], [-26, -8.6, 1], [-6.6, 17.6, 1]]);
    drums(-16.6, 17.4); drums(-22.4, -20.4); drums(-7.4, 2.6); drums(-6.6, -18); drums(-20.4, 5);
    tents([[-33, -9.6, -30, -6.6], [-33, .6, -30, 3.6]]);
    plant(twice([[-31, 12], [-30, 20], [-27, 27], [-14, 30], [-5, 30.6], [-31, -14], [-19.6, -30], [-9, 20.4], [-26, 21.6]]));
  }

  MAPS.push(
    { ...none, name: '철교', about: '철길로 열차가 지나가는 큰 다리를 두고 싸우는 넓은 강', hint: '기적이 울리면 선로에서 비켜서세요. 열차가 지나는 동안에는 시야와 길이 막힙니다', ground: bridgeGround, place: placeBridge, craters: bridgeHoles, turf: .16, grass: HEATH, train: TRACK, song: 8,
      wet: (x, y) => Math.abs(x - riverX(y)) < riverHalf(y) && islet(x, y) > .97 && !over(x, y) && !plankWay(x, y), bridge: (x, y) => over(x, y) || plankWay(x, y), flow: (x, y) => [riverX(y + .5) - riverX(y - .5), 1].map(v => v * .8), lane: (x, y) => [y, x - riverX(y)],
      bases: [[-27, 9], [27, -9]], front: [-.3, Math.PI - .3],
      points: points([['아군 본부', 'base', -27, 9], ['신호소', 'fuel', -17, -20], ['서쪽 둑길', 'manpower', -15, 7], ['벽돌 가마', 'fuel', -17, 21], ['북쪽 모래섬', 'victory', 0, -21], ['철교', 'victory', 0, 0], ['남쪽 모래섬', 'victory', 0, 21], ['급수탑', 'fuel', 17, -21], ['동쪽 둑길', 'manpower', 15, -7], ['침목 야적장', 'fuel', 17, 20], ['적 본부', 'base', 27, -9]]) },
    { ...none, name: '전차 공장', about: '조립 공장을 쥐고 있으면 완성된 전차가 나오는 공업 지대', hint: '가운데 조립 공장을 계속 쥐고 있으면 거기서 전차가 완성되어 나옵니다', ground: worksGround, place: placeWorks, craters: worksHoles, turf: .1, works: 5, song: 9, roof: '#6e6864',
      bases: [[-24, 22], [24, -22]], front: [-Math.PI / 4, Math.PI * .75],
      points: points([['아군 본부', 'base', -24, 22], ['석탄 야적장', 'fuel', -25, 0], ['서쪽 하역장', 'manpower', -11, 12], ['보일러실', 'fuel', 0, 25], ['주물 공장', 'victory', -20, -20], ['조립 공장', 'victory', 0, 0], ['압연 공장', 'victory', 20, 20], ['변전소', 'fuel', 0, -25], ['동쪽 하역장', 'manpower', 11, -12], ['부품 창고', 'fuel', 25, 0], ['적 본부', 'base', 24, -22]]) });

  /* ---------- indoors: the library ---------- */
  const { indoorMap, FLOORS, FITTINGS } = mapKit;
  const maze = []; // the stacks: long shelves with gaps that never face each other
  for (const [k, x] of [-12.5, -9.5, -6.5, -3.5, 3.5, 6.5, 9.5, 12.5].entries()) for (const [a, b] of k % 2 ? [[-25, -22.5], [-20.5, -17], [-15, -11.5]] : [[-23.5, -19], [-17, -13]]) maze.push(['shelf', x - .5, a, x + .5, b]);
  const library = indoorMap({
    name: '도서관', about: '서가가 미로처럼 늘어선 서고와 높은 열람실에서 벌이는 실내전', hint: '서가는 시야와 총알을 막지만 수류탄과 폭약에 무너집니다. 모퉁이마다 돌격 분대가 유리합니다',
    song: 11, bases: [[-25.5, 0], [25.5, 0]], front: [0, Math.PI], out: [2.5, 2.5],
    points: [['아군 본부', 'base', -25.5, 0], ['고문서실', 'fuel', -21, -17.5], ['서쪽 열람석', 'manpower', -13.5, 0], ['제본실', 'fuel', -21, 17.5], ['북쪽 서고', 'victory', 0, -17.5], ['대열람실', 'victory', 0, 0], ['남쪽 서고', 'victory', 0, 17.5], ['지도실', 'fuel', 21, -17.5], ['동쪽 열람석', 'manpower', 13.5, 0], ['신문 보관실', 'fuel', 21, 17.5], ['적 본부', 'base', 25.5, 0]],
    plan: {
      turns: 'two', shell: [-31, -26, 31, 26],
      walls: [[-20, -8.5, -20, 8.5], [-31, -8.5, 31, -8.5], [-15.5, -26, -15.5, -8.5], [15.5, -26, 15.5, -8.5]],
      doors: [[-20, -5, 2], [-20, 5, 2], [-26, -8.5, 2], [26, -8.5, 2], [-17.5, -8.5, 1.5], [17.5, -8.5, 1.5], [-9, -8.5, 2], [0, -8.5, 3, 'arch'], [9, -8.5, 2], [-15.5, -21, 2], [-15.5, -12, 2], [15.5, -21, 2], [15.5, -12, 2]],
      floors: [[-31, -8, -20, 8, 'concrete'], [-15.5, -26, 15.5, -8.5, 'parquet'], [-31, -26, -15.5, -8.5, 'parquet'], [15.5, -26, 31, -8.5, 'tiles'], [-20, -8, 20, 8, 'marble'], [-17, -2, 17, 2, 'green'], [-24.5, -21, -17.5, -14, 'red']],
      things: [
        ...maze.filter(([, x0, y0, x1, y1]) => !(Math.abs((x0 + x1) / 2) < 5 && y0 < -13.5 && y1 > -21)), ['table', -1.5, -23.5, 1.5, -22.5], ['barricade', -2.5, -15.5, -1, -14.5], ['barricade', 1, -20.5, 2.5, -19.5],
        ['table', -10.5, -5.5, -7, -4.5], ['table', -10.5, 4.5, -7, 5.5], ['table', -4.5, -5.5, -2, -4.5], ['table', 2, -5.5, 4.5, -4.5], ['column', -5.5, -3, -4.5, -2], ['column', -5.5, 2, -4.5, 3], ['column', -12, -7.5, -11, -6.5], ['column', -12, 6.5, -11, 7.5],
        ['counter', -7.5, -1.5, -6.5, 1.5], ['sofa', -18.5, -7.5, -16.5, -6.5], ['barricade', -15.5, 2.5, -13.5, 3.5], ['barricade', -15.5, -3.5, -13.5, -2.5], ['plant', -19, 6.5, -18, 7.5],
        ['shelf', -30.5, -25, -29.5, -20], ['shelf', -27.5, -23.5, -26.5, -17], ['desk', -24, -24, -22, -23], ['cabinet', -18, -25, -17, -23], ['counter', -23.5, -14, -21, -13], ['desk', -30, -12, -28, -11], ['cabinet', -30.5, -18, -29.5, -15],
        ['cabinet', 29.5, -25, 30.5, -21], ['table', 18, -24, 21, -23], ['barricade', 23.5, -21, 25, -20], ['counter', 18, -15, 20.5, -14], ['shelf', 26.5, -18, 27.5, -12], ['desk', 21, -11.5, 23, -10.5], ['sofa', 29.5, -16, 30.5, -13.5],
        ['crate', -30.5, -7.5, -29.5, -6.5], ['crate', -29, -7.5, -28, -6.5], ['desk', -30, 4.5, -28, 5.5], ['shelf', -23, 6.5, -21, 7.5],
      ],
    },
  });

  /* ---------- the depot under the city: engines over their pits, a turntable, no light from above ---------- */
  const PITS = lines([[-23.5, -11, -20.5, 7], [-8, -23, -5, -10], [5, -23, 8, -10]]).map(([a, b, c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]).filter((r, k, all) => all.findIndex(q => q.join() === r.join()) === k), PIT = 1;
  const inPit = (x, y) => PITS.some(([a, b, c, d]) => x > a + .5 && x < c - .5 && y > b && y < d), nearRail = (x, y) => PITS.some(([a, b, c, d]) => x > a && x < c && y > b - 3 && y < d + 3);
  FLOORS.table = (x, y, ix, iy) => { const r = Math.hypot(x, y), a = Math.abs(y); return r > 4.3 ? FLOORS.concrete(x, y, ix, iy) : r > 4.05 ? rampOf(IRON)[1] : a < 1.7 ? (Math.abs(a - .62) < .08 ? rampOf(IRON)[4] : plank(x, y, true, ix, iy)) : toneOf(ASH, .3 + noise(x * 2, y * 2) * .4, ix, iy); };
  FITTINGS.engine = { tall: true, high: 3, draw([x0, y0, x1, y1], seed) { // a locomotive without its wheels, on blocks; along y
    const x = (x0 + x1) / 2, green = seed % 2 ? [66, 92, 78] : [92, 66, 62];
    box(x0 + .1, y0, .3, x1 - .1, y1, .8, SOOT, seed); capsule([x, y0 + 1.6, 1.45], [x, y1 - .6, 1.45], .72, .72, () => green, 'solid'); box(x0 + .1, y0, .8, x1 - .1, y0 + 1.7, 2.5, green, seed + 3); box(x0, y0 - .1, 2.5, x1, y0 + 1.8, 2.65, SOOT, seed);
    capsule([x, y1 - 1, 2], [x, y1 - 1, 2.7], .22, .26, () => SOOT, 'solid'); sphere(x, lerp(y0, y1, .55), 2.2, .3, [214, 174, 92], 'solid');
  } };
  FITTINGS.drums = { tough: 40, high: 1.2, draw([x0, y0, x1, y1]) { for (const [k, [u, v]] of [[.3, .3], [.75, .35], [.5, .75]].entries()) capsule([lerp(x0, x1, u), lerp(y0, y1, v), .25], [lerp(x0, x1, u), lerp(y0, y1, v), .75], .24, .24, () => [[70, 102, 110], RUSTY, [176, 142, 66]][k], 'solid'); } };
  const depot = indoorMap({
    name: '차량기지', about: '멈춘 기관차와 정비 구덩이 사이에서 벌이는 땅속 실내전', hint: '정비 구덩이에 들어가면 어느 쪽에서 쏴도 잘 맞지 않습니다. 바짝 다가온 적과 수류탄은 조심하세요',
    song: 12, bases: [[0, 26], [0, -26]], front: [-Math.PI / 2, Math.PI / 2], out: [2.5, 2.5],
    points: [['아군 본부', 'base', 0, 26], ['공구실', 'fuel', -22, 20], ['남쪽 선로', 'manpower', 0, 13], ['휴게실', 'fuel', 22, 20], ['서쪽 정비고', 'victory', -22, -2], ['전차대', 'victory', 0, 0], ['동쪽 정비고', 'victory', 22, 2], ['배터리실', 'fuel', -22, -20], ['북쪽 선로', 'manpower', 0, -13], ['부품실', 'fuel', 22, -20], ['적 본부', 'base', 0, -26]],
    plan: {
      turns: 'two', shell: [-30, -30, 30, 30], under: true, tile: [168, 142, 84], floor: 'concrete',
      walls: [[-14, -30, -14, 30], [-30, 13, -14, 13], [-30, -13, -14, -13], [-14, 21, 14, 21]],
      doors: [[-14, 25, 2], [-14, 17, 2], [-14, 9, 3, 'arch'], [-14, 0, 2], [-14, -8, 3, 'arch'], [-14, -17, 2], [-14, -25, 2], [-25, 13, 2], [-18, 13, 2], [-25, -13, 2], [-18, -13, 2], [-9, 21, 2], [0, 21, 3, 'arch'], [9, 21, 2]],
      floors: [[-9, -21, -4, -5, 'rails'], [4, -21, 9, -5, 'rails'], [-24.5, -13, -19.5, 13, 'rails'], [-5, -5, 5, 5, 'table'], [-30, 13, -14, 30, 'tiles'], [-30, -30, -14, -13, 'concrete'], [-13, 21, 13, 30, 'tiles'], [-13, -4.5, -12, 20, 'edge']],
      things: [
        ['engine', -7.5, -19.5, -5.5, -13.5], ['engine', 5.5, -9.5, 7.5, -4], ['engine', -23, 3.5, -21, 9.5],
        ['pillar', -12, -12.5, -11, -11.5], ['pillar', -12, -4.5, -11, -3.5], ['pillar', -12, 11.5, -11, 12.5], ['pillar', -2.5, -9, -1.5, -8], ['pillar', 1.5, -18, 2.5, -17], ['pillar', -17.5, -7.5, -16.5, -6.5], ['pillar', -28, 4.5, -27, 5.5],
        ['barricade', -2.5, -16, -.5, -15], ['crate', 2, -12, 3, -11], ['crate', 10.5, -14, 11.5, -13], ['cabinet', 11.5, -19.5, 12.5, -17.5], ['barricade', -10.5, -1, -9.5, 1.5], ['drums', -11.5, 5, -10.5, 6], ['barricade', -4.5, 5.5, -2.5, 6.5], ['bench', -12.5, 15, -11.5, 17],
        ['cabinet', -29.5, -9, -28.5, -5], ['barricade', -27.5, -3, -25.5, -2], ['drums', -28, 0, -27, 1], ['barricade', -18.5, -3.5, -17.5, -1], ['crate', -16, 3.5, -15, 4.5], ['crate', -19, 7, -18, 8], ['table', -29, 9.5, -27, 10.5], ['drums', -16.5, -11.5, -15.5, -10.5],
        ['shelf', -29.5, 15, -28.5, 20], ['counter', -25, 17.5, -22, 18.5], ['cabinet', -20, 28.5, -17.5, 29.5], ['table', -26, 24, -23, 25], ['shelf', -18, 18, -17, 22], ['crate', -29.5, 27, -28.5, 28],
        ['cabinet', -29.5, -28, -28.5, -24], ['cabinet', -26, -19, -25, -16.5], ['barricade', -20.5, -24, -18, -23], ['counter', -20, -17.5, -17, -16.5], ['drums', -24, -28.5, -23, -27.5], ['shelf', -29.5, -20, -28.5, -15],
        ['desk', -11.5, 28, -9.5, 29], ['crate', 10.5, 28, 11.5, 29], ['crate', 8.5, 28.5, 9.5, 29.5], ['sofa', -6, 28.5, -4, 29.5],
      ],
    },
  });
  { // the pits are cut into the finished floor, as the trenches are
    const flat = depot.ground, PITWALL = [148, 138, 124];
    let depth = 0;
    Object.assign(depot, {
      dug: (x, y) => inPit(x, y) ? 1 : 0, deep: (x, y) => inPit(x, y) ? PIT : 0, sunk: () => depth,
      ground(x, y, ix, iy, i) {
        depth = 0;
        if (!inPit(x, y)) return flat(x, y, ix, iy, i);
        kinds[i] = KIND_ROAD;
        for (let h = 0; h <= PIT; h += .05) { const px = x - h * 1.2247, py = y - h * 1.2247; if (inPit(px, py)) continue; depth = h; return h < .1 ? rampOf([204, 160, 62])[3] : rampOf(PITWALL)[clamp((inPit(px + .3, py) ? 2 : 3) - (h > .6 ? 1 : 0) - (((px + py) * 1.2 + 90) % 1 < .1 || h * 4 % 1 < .16 ? 1 : 0), 0, 4)]; }
        depth = PIT; return toneOf(ASH, .15 + noise(x * 2, y * 2) * .45, ix, iy);
      },
    });
  }

  MAPS.push(library, pass,
    { ...none, name: '갈대 습지', about: '차량은 널빤지 둑길로만 다니고, 보병은 갈대밭에 숨어 다가가는 늪', hint: '갈대밭에서 총을 쏘지 않는 보병은 가까이 오기 전에는 보이지 않습니다. 차량은 둑길로만 다닙니다', ground: marshGround, place: placeMarsh, craters: [], turf: .2, grass: MOSS, leafTones: [[150, 146, 76], [178, 168, 100], [120, 128, 62]], reeds: reedsAt, wade: .68, sight: .85, song: 13, roof: '#a8905a',
      wet: poolAt, ford: (x, y) => !firm(x, y) && !poolAt(x, y), bases: [[22, 24], [-22, -24]], front: [-Math.PI * .74, Math.PI * .26], points: points(marshFlags) },
    { ...none, name: '저유소', about: '포탄에 맞은 기름 탱크가 잇달아 터지고 땅이 불타는 항구 뒤편', hint: '기름 탱크 곁에 오래 서 있지 마세요. 포탄이나 수류탄에 터지면 둘레가 한동안 불탑니다', ground: oilGround, place: placeOil, craters: oilHoles, turf: .12, oil: true, song: 14, roof: '#77706c',
      bases: [[-28, -4], [28, 4]], front: [.1, Math.PI + .1],
      points: points([['아군 본부', 'base', -28, -4], ['정유탑', 'fuel', -19, -19], ['서쪽 배관로', 'manpower', -15, 4], ['드럼통 야적장', 'fuel', -18, 20], ['북쪽 저유 탱크', 'victory', 0, -20], ['중앙 밸브실', 'victory', 0, 0], ['남쪽 저유 탱크', 'victory', 0, 20], ['펌프장', 'fuel', 18, -20], ['동쪽 배관로', 'manpower', 15, -4], ['유조차 차고', 'fuel', 19, 19], ['적 본부', 'base', 28, 4]]) },
    depot);
}
