// The abbey hill: one round hill in terraces with an abbey on top, for a chapter of the second story alone, so it is in HOUSES and not among the maps to choose from.
// What height does to a fight is in terrain-more.js. The church stands on one side of the yard only; everything else is turned through the middle: (x, y) also stands at (-x, -y).
'use strict';
{
  const { offMap, hole, homes, walls, bags, rows, crates, tents, twice, still, points, distanceTo, rock } = mapKit;
  const even = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k)) / 2; // rough, and the same after half a turn
  const GREEN = [[72, 92, 50], [92, 114, 56], [116, 136, 64], [144, 158, 80], [172, 180, 102]], VINE = [[58, 74, 42], [74, 98, 46], [98, 124, 54], [128, 150, 66]], LOAM = [[110, 82, 60], [136, 104, 74], [160, 126, 90], [182, 150, 110]];
  const PAVING = [[126, 118, 110], [148, 140, 128], [170, 162, 146], [190, 182, 164]], SANDY = [[150, 126, 92], [174, 150, 112], [194, 172, 132], [212, 192, 152]], LIME = [198, 188, 166];
  const TOP = 3.6, STEPS = [[10.6, 12.6], [14.8, 16.8], [18.6, 20.8]]; // three rises, a level terrace between each two; the height falls by a third at each
  const farOut = (x, y) => Math.hypot(x, y) + (even(x, y, .26, 13) - .5) * 1.5;
  const lift = (x, y) => { const d = farOut(x, y); return TOP * (1 - STEPS.reduce((sum, [a, b]) => { const t = clamp((d - a) / (b - a), 0, 1); return sum + t * t * (3 - 2 * t); }, 0) / 3); };
  const WAYS = twice([[-24, 24, -14, 13], [-14, 13, -9, 9.6], [-9, 9.6, -5, 5], [-24, 24, -23, 4], [-23, 4, -17.5, -17.5], [-24, 24, -4, 22.6], [-4, 22.6, 17.5, 17.5], [17.5, 17.5, 9, 9], [9, 9, 5, 5]]);
  const pits = twice([[-15.4, 6, 1.4], [-6.6, 15.6, 1.4], [-20.6, 12.4, 1.5], [-9.6, 25, 1.5], [-24.6, -8, 1.4], [-13.6, -21, 1.3], [-5, 9.8, 1.2]]);
  const flags = [['아군 본부', 'base', -24, 24], ['서쪽 포도밭', 'fuel', -20.5, 1.5], ['오르막길', 'manpower', -11, 11], ['양조장', 'fuel', -1.5, 20.5], ['샘터', 'victory', -17.5, -17.5], ['수도원 마당', 'victory', 0, 0], ['아랫마을', 'victory', 17.5, 17.5], ['곡식 창고', 'fuel', 1.5, -20.5], ['적 오르막길', 'manpower', 11, -11], ['동쪽 포도밭', 'fuel', 20.5, -1.5], ['적 본부', 'base', 24, -24]];
  let up = 0;
  function tone(x, y, h, ix, iy, i) {
    const fine = hash(ix, iy), d = farOut(x, y), pit = hole(pits, x, y, ix, iy), way = distanceTo(WAYS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9;
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    if (Math.max(Math.abs(x), Math.abs(y)) < 5.6 + (noise(x * 2, y * 2) - .5) * .5) { // the yard is laid with slabs
      kinds[i] = KIND_ROAD;
      const row = Math.floor(y * .9 + 40), joint = Math.min((y * .9 + 40) % 1, (x * .7 + row * .5 + 40) % 1);
      return noise(x * .9 + 8, y * .9) > .72 ? toneOf(GREEN, .2 + fine * .4, ix, iy) : joint < .09 ? rgb(...PAVING[0]) : toneOf(PAVING, .3 + hash(row, Math.floor(x * .7 + row * .5 + 40)) * .5 + (fine - .5) * .16, ix, iy);
    }
    if (way < 1.15) { kinds[i] = KIND_ROAD; return toneOf(SANDY, .3 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .22 : 0), ix, iy); }
    const rise = STEPS.findIndex(([a, b]) => d > a - .15 && d < b + .15);
    kinds[i] = KIND_GRASS;
    if (rise >= 0) { // the bank between two terraces: dry stones in the grass
      const n = noise(x * 1.9, y * 1.9);
      if (n > .6) { kinds[i] = KIND_BANK; return toneOf(PAVING, .1 + (n - .5) * 2 + (fine - .5) * .3, ix, iy); }
      return rgb(...GREEN[clamp(Math.floor(n * 4 + fine * .8), 0, 4)]);
    }
    if (d > 12.4 && d < 19 && noise(x * .16 + 3, y * .16) > .36) { // vines in rows that follow the hill
      kinds[i] = KIND_BANK;
      const line = d * 1.45 % 1;
      return line < .42 ? toneOf(VINE, .15 + noise(x * 2.4, y * 2.4) * .7 + (fine - .5) * .3 + line * .3, ix, iy) : toneOf(LOAM, .15 + noise(x * 1.7, y * 1.7) * .5 + (line > .86 ? -.12 : .1), ix, iy);
    }
    return rgb(...GREEN[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .35 + (fine - .5) * .5 - .04 + h / TOP * .06) * 4.2), 0, 4)]);
  }
  function ground(x0, y0, ix, iy, i) {
    const t = heightsOf(abbey), [x, y, h] = hitGround(t, TOP + .05, x0, y0);
    up = h;
    if (offMap(x, y, ix, iy)) return 0;
    const c = tone(x, y, h, ix, iy, i), a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5);
    const k = clamp(1 + (a - b) * (a > b ? .4 : .75) + (a + b) * .3 + (h / TOP - .4) * .1, .55, 1.25), n = (Math.floor(k * 12 + bayerAt(ix, iy) * .8) + .1) / 12; // light from the left, in steps like every colour here
    return rgb(Math.min(255, (c & 255) * n), Math.min(255, (c >> 8 & 255) * n), Math.min(255, (c >> 16 & 255) * (n < 1 ? 1 - (1 - n) * .7 : n)));
  }
  function well(x, y) {
    still([x - 1, y - 1, x + 1, y + 1], 2.4, () => {
      for (let a = 0; a < 6.283; a += .04) for (let z = 0; z < .8; z += STEP) plot(x + Math.cos(a) * .7, y + Math.sin(a) * .7, z, masonry(a, z, Math.cos(a - .8) > 0 ? 3 : 1, LIME));
      for (const s of [-.7, .7]) capsule([x + s, y, .7], [x + s, y, 1.9], .08, .08, () => WOOD, 'solid');
      capsule([x - .8, y, 1.9], [x + .8, y, 1.9], .09, .09, () => WOOD, 'solid'); castShadow(x, y, .6, .8); block(x - .6, y - .6, x + .6, y + .6, 1);
    });
  }
  function place() {
    still([-7, -10, 5, -4], 14, () => church(-6.4, -9.6, false)); // nobody shoots at it: it is no building that can be taken or brought down
    homes([[[12.4, 21.6, 16.6, 25.2], [3.4, 3.4], [TILE, SLATE], [PLASTER, STONE]], [[21.4, 13.4, 25, 17.2], [3.4, 3.4], [SLATE, TILE], [STONE, PLASTER]], [[-6.8, 23.4, -2.2, 27.2], [3.4, 3.4], [TILE], [STONE, PLASTER]], [[-27.6, -1.8, -23.6, 2], [3.4, 3.4], [TILE], [PLASTER]]]);
    still([-9.8, -5.6, -6.2, -2.4], 5, () => ruin(-9.6, -5.4, -6.6, -2.6, LIME, 77));
    walls([[-5.4, 6, -1.6, 6.45], [1.6, 6, 5, 6.45], [-6.45, -2.6, -6, 1.2], // round the yard
      [-13.6, -4, -13.15, 0], [-13.6, 2.4, -13.15, 6], [-6, 13.2, -2, 13.65], [.6, 13.2, 4.6, 13.65], [8.6, 10.4, 12, 10.85], [-11.2, 7.6, -8.4, 8.05], // the terraces
      [-17.8, -7.4, -17.35, -3], [-17.8, 6.4, -17.35, 10], [-9.4, 17.4, -5, 17.85], [5, 17.4, 9.4, 17.85]]);
    bags([[-13.4, 15.6, true, 4, 1], [-20.6, 7.2, false, 4, 1], [-14.4, -15.6, false, 4, 1], [-19.4, -14.2, true, 4, 1], [-5, 21.6, false, 3, 1], [14.2, 14.4, true, 4, 1]]);
    rows('hedge', [[-26, 12, -26, 17.6], [-17.6, 26.6, -12, 26.6], [6.4, 25.4, 10.6, 25.4]], 2.8);
    crates([[-18.8, 17.4, 1], [-17.4, 18.6, .9], [-21.6, -1.6, .9], [2.4, 21.6, 1]]);
    tents([[-30.4, 24.6, -27.4, 27.6], [-26.4, 28.4, -23.4, 31.4]]);
    well(1.8, 1.8);
    for (const [x, y, r] of twice([[-15.6, -12, .8], [-21.4, -20.4, .8], [-9.6, 14.6, .7], [-12, 20.6, .8]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0), false);
    plant(twice([[-31, 14], [-29.6, 8], [-31.6, -4], [-30, -11], [-27, -16], [-26.6, -23], [-20.6, -26], [-14, -29], [-8, -28], [-15.6, 29.8], [-9.4, 30.6], [1.6, 30.4], [8, 29.4], [-22, -11.4], [-11.4, -23]]));
  }
  const abbey = { mode: 'abbey', name: '수도원 언덕', about: '계단처럼 깎은 포도밭 위에 수도원이 선 언덕', hint: '높은 곳에 선 쪽이 더 멀리 보고, 더 멀리 쏘고, 더 잘 맞힙니다',
    wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], trees: [0, 1, 2], out: [3, 3], ground, place, high: true, lift, most: TOP + .05, sunk: () => -up, craters: pits, turf: .1, grass: GREEN, song: 23,
    bases: [[-24, 24], [24, -24]], front: [-Math.PI / 4, Math.PI * .75], points: points(flags) };
  HOUSES.abbey = abbey;
}
