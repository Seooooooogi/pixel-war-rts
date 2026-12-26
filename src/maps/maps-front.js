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
const frontKit = {}; // what these parts share: maps-front.js, maps-pass.js, maps-under.js
{
  Object.assign(frontKit, { pipes, railAt, waterTower, chimney, bridgeGround, placeBridge, worksGround, placeWorks });
  const { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, turned, still, soft, points, distanceTo, rock } = mapKit;
  const none = { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], trees: [0, 1, 2], out: [3, 3] }; frontKit.none = none;
  const even = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k)) / 2; frontKit.even = even; // rough, and the same after half a turn
  const lines = list => list.flatMap(([a, b, c, d]) => [[a, b, c, d], [-a, -b, -c, -d]]); frontKit.lines = lines;
  const BRICK = [160, 92, 76], OLDBRICK = [136, 84, 76], IRON = [96, 104, 112], RUSTY = [142, 88, 64], SOOT = [86, 78, 82], CONCRETE = [164, 160, 152]; frontKit.BRICK = BRICK; frontKit.OLDBRICK = OLDBRICK; frontKit.IRON = IRON; frontKit.RUSTY = RUSTY; frontKit.SOOT = SOOT;
  const GRAVEL = [[92, 86, 88], [114, 106, 104], [134, 126, 120], [156, 148, 138]], ASH = [[70, 66, 70], [90, 84, 84], [110, 102, 98], [130, 122, 112]]; frontKit.ASH = ASH; frontKit.GRAVEL = GRAVEL;
  const grassAt = (tones, x, y, fine) => rgb(...tones[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .35 + (fine - .5) * .5 - .06) * 4.2), 0, 4)]); frontKit.grassAt = grassAt;
  const plank = (x, y, along, ix, iy) => { const a = (along ? x : y) * 1.7, row = Math.floor(a); return a - row < .16 ? rampOf(WOOD)[0] : rampOf(WOOD)[clamp(2 + (hash(row, 7) > .6 ? 1 : 0) - (hash(ix, iy) > .92 ? 1 : 0), 0, 4)]; }; frontKit.plank = plank;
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
  const TRACK = 2.2, riverX = y => Math.sin(y * .13) * 1.3, riverHalf = y => 5.4 + (even(y, y * .4, .4, 11) - .5) * 1.6; frontKit.TRACK = TRACK; frontKit.riverX = riverX; frontKit.riverHalf = riverHalf;
  const islet = (x, y) => Math.hypot(x, Math.abs(y) - 21) / 4.7 + (even(x, y, .7, 23) - .5) * .35, over = (x, y) => Math.abs(x) < 9 && Math.abs(y) < 4.7, plankWay = (x, y) => Math.abs(x) < 9 && Math.abs(Math.abs(y) - 21) < 1.9; frontKit.islet = islet; frontKit.over = over; frontKit.plankWay = plankWay;
  const STREAM = [[36, 78, 98], [46, 96, 112], [62, 118, 126], [92, 146, 144]], HEATH = [[66, 76, 48], [92, 104, 54], [122, 130, 62], [152, 152, 76], [182, 172, 96]]; frontKit.HEATH = HEATH;
  const DIRT = lines([[-27, 9, -15, 7], [-15, 7, -13, -8], [-13, -8, -17, -20], [-17, -20, -8, -21], [-27, 9, -17, 21], [-17, 21, -8, 21]]);
  const bridgeHoles = twice([[-11, 13, 1.5], [-21, -10, 1.6], [-12, -14.6, 1.4], [-25, 17, 1.5], [-10, 27, 1.4], [-26, -24, 1.6], [-31, -6.6, 1.3]]); frontKit.bridgeHoles = bridgeHoles;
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
  const worksHoles = twice([[-15.4, 5.4, 1.5], [-5, -12.6, 1.5], [-14, -11, 1.6], [-28, -10, 1.5], [6, 13, 1.4], [-29, 12, 1.4], [-10, 20.6, 1.4]]); frontKit.worksHoles = worksHoles;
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
}
