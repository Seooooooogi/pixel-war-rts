// The landing beach: the third battlefield with ships, half sea and half land, so the two sides are not alike. The rules that belong to it are in landing.js.
//   the sea, left        belongs to side 0: the anchorage in the corner, an oil rig and a lighthouse that nobody else can reach
//   the shore, middle    two long beaches with ★, rocks between them, and on the rocks two batteries that fire at ships
//   the land, right      side 1: a town with the third ★ on the way up, a railway halt, a fuel store and the headquarters
// u runs from the sea to the land, v along the shore; on the screen that is to the right and down.
'use strict';
const BEACHHEAD = (() => {
  const { offMap, hole, still, soft, distanceTo } = mapKit, { lighthouse, emplacement, rig, harbour, buoy } = seaKit;
  const P = (u, v) => [(v + u) / R2, (v - u) / R2], uOf = (x, y) => (x - y) / R2, vOf = (x, y) => (x + y) / R2;
  const DEEP = [[26, 62, 96], [32, 76, 108], [42, 92, 122], [54, 108, 134]], SHELF = [[50, 122, 138], [72, 148, 152], [102, 174, 166], [146, 200, 184]], WETSAND = [[150, 132, 102], [168, 148, 114], [184, 164, 126], [200, 180, 142]];
  const BEACH = [[194, 174, 130], [212, 192, 148], [226, 208, 166], [238, 222, 186]], DUNE = [[104, 112, 66], [134, 136, 78], [168, 160, 98], [196, 184, 122]], TURF = [[70, 88, 52], [94, 112, 58], [122, 136, 68], [150, 156, 84], [176, 176, 106]];
  const CLIFF = [146, 138, 128], CLIFF_DARK = [112, 106, 108], RUST = [136, 84, 60], IRON = [92, 96, 104];
  const shoreU = v => 3.2 + (noise(v * .11 + 7, 3) - .5) * 5 + (noise(v * .4 + 2, 9) - .5) * 1.4 - 1.6 * Math.max(0, 1 - Math.abs(Math.abs(v) - 12.5) / 5); // the rocks with the batteries stand out a little
  const ISLE = P(-16, 25), shoreOf = (x, y) => { // below 0: land; up to 5.5: shallow
    const isle = (Math.hypot(x - ISLE[0], y - ISLE[1]) - 2.5 + (noise(x * .7, y * .7 + 5) - .5) * 1.4) * 1.6, quay = 44.2 + uOf(x, y);
    return Math.min(shoreU(vOf(x, y)) - uOf(x, y), isle, quay);
  };
  const dry = (x, y) => shoreOf(x, y) < 0, shoal = (x, y) => shoreOf(x, y) < 4.6, rocky = v => Math.abs(Math.abs(v) - 12.5) < 4;
  const line = (...list) => list.slice(1).map((p, k) => [...P(...list[k]), ...P(...p)]);
  const ROADS = [...line([37, 0], [28, 0], [15, 0], [8, 0]), ...line([15, 0], [14, -12], [12, -25], [10, -36]), ...line([15, 0], [14, 12], [12, 25], [10, 36]), ...line([28, 0], [24, -12], [14, -12]), ...line([28, 0], [24, 12], [14, 12])];
  const holes = [[7, -20, 1.5], [8, -29, 1.7], [7.4, 19, 1.6], [8.4, 30, 1.5], [10.6, -3, 1.4], [11, 5, 1.5], [18, -8, 1.6], [19, 8, 1.5], [17, -22, 1.5], [17, 21, 1.6], [28, -7, 1.4], [28, 8, 1.4], [6.6, -24.6, 1.3], [6.8, 25.4, 1.3]].map(([u, v, r]) => [...P(u, v), r]);
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = vOf(x, y), u = uOf(x, y), out = shoreOf(x, y), fine = hash(ix, iy);
    if (out > 0) {
      kinds[i] = KIND_WATER;
      if (out < .5 && u > -6 && noise(x * 1.6, y * 1.6) > .42) return rgb(226, 238, 230); // surf
      if (out < 5) return toneOf(SHELF, clamp(.95 - out * .16 + (noise(x * 1.2, y * 1.2) - .5) * .5, 0, .99), ix, iy);
      return toneOf(DEEP, clamp(.74 - (out - 5) * .03 + (noise(x * .22 + 9, y * .22) - .5) * .7 + (noise(x * .9, y * .5) - .5) * .25, 0, .99), ix, iy);
    }
    if (u < 0) { kinds[i] = out < -1 ? KIND_GRASS : KIND_BANK; return out < -1 ? rgb(...TURF[clamp(Math.floor(noise(x, y) * 4.4), 0, 4)]) : toneOf(BEACH, .3 + noise(x * 2, y * 2) * .5, ix, iy); }
    const pit = hole(holes, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const rough = (noise(x * .8, y * .8) - .5) * 2.2, way = distanceTo(ROADS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9;
    if (way < 1.35 && -out > 3) { kinds[i] = KIND_ROAD; return toneOf(ROAD_TONES, .3 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .65) < .16 ? .22 : 0), ix, iy); }
    kinds[i] = KIND_BANK;
    if (-out < 1.1) return toneOf(WETSAND, .2 - out * .5 + (fine - .5) * .3, ix, iy);
    if (-out + rough < (rocky(v) ? 2.6 : 7.4)) return toneOf(BEACH, clamp(.2 + noise(x * 1.1, y * 2.2) * .6 + (fine - .5) * .25 - (noise(x * .5 + 4, y * .5) > .68 ? .25 : 0), 0, .99), ix, iy);
    kinds[i] = KIND_GRASS;
    if (-out + rough < 9.4) return toneOf(DUNE, clamp(noise(x * 1.4, y * 1.4) * .9 + (fine - .5) * .4, 0, .99), ix, iy);
    return rgb(...TURF[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .35 + (fine - .5) * .5 - .06) * 4.2), 0, 4)]);
  }
  const rectAt = (u, v, w, h) => { const [x, y] = P(u, v); return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; };
  function home(u, v, w, h, tall, roofs, wall) { const r = rectAt(u, v, w, h); building(r, tall + 4, 650, stage => stage < 2 ? house(...r, tall, roofs, wall, stage === 1) : ruin(...r, wall, r[0] + 50, .5, 90), '건물'); }
  function pillbox(u, v) { // concrete: lower and stronger than a house, squads go in as into any building
    const r = rectAt(u, v, 3.4, 3.4), [x0, y0, x1, y1] = r;
    building(r, 4, 1000, stage => {
      if (stage === 2) return ruin(...r, STONE, r[0] + 20, .35, 60);
      box(x0, y0, 0, x1, y1, 1.75, [170, 166, 152], 7); box(x0 - .22, y0 - .22, 1.75, x1 + .22, y1 + .22, 2.2, stage ? [132, 126, 118] : [186, 182, 166], 9);
      for (let a = x0 + .5; a < x1 - .5; a += STEP) for (let z = .95; z < 1.35; z += STEP) plot(a, y1 + .02, z, rgb(...DARK));
      for (let a = y0 + .5; a < y1 - .5; a += STEP) for (let z = .95; z < 1.35; z += STEP) plot(x1 + .02, a, z, rgb(...DARK));
      if (stage) for (let k = 0; k < 12; k++) sphere(lerp(x0, x1, hash(k, 3)), lerp(y0, y1, hash(k, 4)), 2.2, .22 + hash(k, 5) * .2, RUBBLE, 'rough');
      shadowBox(x0, y0, x1, y1, 2.2); block(x0, y0, x1, y1, 2);
    }, '토치카');
  }
  function hedgehog(u, v, seed) { // three crossed beams: light cover, a tank rolls over it
    const [x, y] = P(u, v);
    soft('crate', [x - .9, y - .9, x + .9, y + .9], 1.5, stage => {
      if (stage) return flattened(x - .5, y - .3, x + .5, y + .3, seed, RUST, IRON);
      for (const [a, b] of [[.7, .15], [-.35, .62], [-.35, -.66]]) capsule([x + a, y + b, 0], [x - a, y - b, 1.15], .1, .1, z => z > .7 ? IRON : RUST, 'solid');
      castShadow(x, y, .5, .7); block(x - .4, y - .4, x + .4, y + .4, 1);
    });
  }
  function stone(u, v, r, seed) {
    const [x, y] = P(u, v);
    still([x - r - .5, y - r - .5, x + r + .5, y + r + .5], 3, () => {
      for (let k = 0; k < 7; k++) { const a = k * 1.1 + seed, d = k ? r * .55 : 0, s = k ? r * (.45 + hash(k, seed) * .3) : r * .9; sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, s * .5, s, hash(k, seed + 1) > .6 ? CLIFF_DARK : CLIFF, 'rough'); castShadow(x + Math.cos(a) * d, y + Math.sin(a) * d, s * .6, s); }
      block(x - r * .7, y - r * .7, x + r * .7, y + r * .7, r > 1.2 ? 2 : 1, 2);
    });
  }
  function tank(u, v, k) { const [x, y] = P(u, v); still([x - 1.7, y - 1.7, x + 1.7, y + 1.7], 3.4, () => { capsule([x, y, .1], [x, y, 2.1], 1.35, 1.35, z => z > 1.7 ? RUST : [176, 170, 148], 'solid'); capsule([x, y, 2.1], [x, y, 2.4], 1.35, .3, () => [150, 146, 128], 'solid'); for (let z = .3; z < 2.4; z += .4) castShadow(x, y, z, 1.2); block(x - 1.1, y - 1.1, x + 1.1, y + 1.1, 2); }); }
  const flags = [['아군 함대', 'base', -37.6, 0], ['바다 유전', 'fuel', -15.6, -19.6], ['북쪽 포대', 'manpower', 13, -12.5], ['등대섬', 'manpower', -13, 20], ['북쪽 해변', 'victory', 10, -26], ['해안 마을', 'victory', 16.5, 0], ['남쪽 해변', 'victory', 10, 26],
    ['간이역', 'fuel', 25, -13], ['남쪽 포대', 'manpower', 13, 12.5], ['연료 저장소', 'fuel', 25, 13], ['적 본부', 'base', 37.6, 0]];
  const LINKS = [[1, 2, 3, 4, 6, 8], [0, 4], [0, 4, 5, 7], [0, 6], [0, 1, 2, 5, 7], [2, 4, 6, 7, 8, 9], [0, 3, 5, 8, 9], [2, 4, 5, 10], [0, 5, 6, 9], [5, 6, 8, 10], [7, 9]];
  const POSTS = flags.map(([name, kind, u, v], k) => ({ name, kind, x: Math.round(P(u, v)[0] * 10) / 10, y: Math.round(P(u, v)[1] * 10) / 10, links: LINKS[k] }));
  const spot = (u, v, point) => ({ x: P(u, v)[0], y: P(u, v)[1], point }), RIGS = [spot(-19.6, -23, 1)], LAMPS = [{ x: ISLE[0], y: ISLE[1], point: 3 }], GUNS_ASHORE = [spot(7.6, -12.5, 2), spot(7.6, 12.5, 8)];
  function place() {
    RIGS.forEach(p => rig(p.x, p.y, 40)); LAMPS.forEach(p => lighthouse(p.x, p.y)); GUNS_ASHORE.forEach(p => emplacement(p.x, p.y)); harbour(0);
    for (const k of [1, 3]) buoy(POSTS[k].x, POSTS[k].y);
    for (const [u, v] of [[12.4, -20.4], [13, -31.6], [12.4, 20.4], [13, 31.6]]) pillbox(u, v);
    home(20.4, -5, 4.4, 4, 3.6, TILE, PLASTER); home(21.4, 5.4, 4, 4.6, 5, SLATE, STONE); home(12.6, -5.6, 4, 3.8, 3.4, TILE, STONE); home(12.4, 6, 3.8, 4, 3.4, SLATE, PLASTER); home(29.4, -11, 5, 3.8, 3.4, TILE, PLASTER); home(19, -24, 4, 4, 3.4, TILE, STONE); home(19, 24, 4, 4, 3.4, SLATE, PLASTER);
    for (const [k, [u, v]] of [[28.6, 15.6], [30.4, 11.6], [27.6, 9.4]].entries()) tank(u, v, k);
    for (const v of [-34, -30, -26, -22, 22, 26, 30, 34]) { hedgehog(6 + hash(v + 50, 1) * 1.4, v + 1.2, v + 40); hedgehog(4.9 + hash(v + 50, 2), v - .8, v + 90); }
    for (const [n, v] of [-16.4, -9, 8.6, 16].entries()) { stone(3.8, v, 1.5, n); stone(5, v + 1.9, 1, n + 9); stone(6.8, v - 1.6, 1.2, n + 17); }
    for (const v of [-13.6, -11, 11, 13.8]) stone(3.2, v, 1.4, v + 30);
    for (const [u, v, along, n] of [[11, -23.6, false, 4], [11, -28.6, true, 4], [11, 23.4, true, 4], [11, 28.6, false, 4], [9.8, -1.8, false, 4], [9.8, 2.2, true, 4], [15.4, -15.4, true, 3], [15.4, 15.4, false, 3], [23, -1.6, false, 3], [23, 2, true, 3], [16, -20, false, 3], [16, 19.6, true, 3]]) { const [x, y] = P(u, v); coverBags(x, y, along, n, along ? 1 : -1); }
    for (const [u, v] of [[24, -17], [22.6, -15], [23.4, 16.6], [17.6, 3.4], [14.6, -3]]) { const [x, y] = P(u, v); soft('crate', [x - .8, y - .8, x + 1.8, y + 1.8], 1.4, stage => stage ? flattened(x, y, x + 1, y + 1, x, WOOD, WOOD) : crate(x, y, 1, x + 40)); }
    for (const [u, v] of [[41.6, -5], [42, 4.6]]) { const r = rectAt(u, v, 3, 3); still(r, 3, () => camp(...r, TENT[1])); }
    plant([[17, -30], [20, -33], [22, -27], [24, -22], [17, 30], [20, 32], [22.6, 27], [25, 22], [17.6, -10], [18, 10.6], [31, -7], [32, 7], [29, -17], [33, 3.6], [15.6, 35], [15.4, -35]].map(([u, v]) => P(u, v)));
  }
  return { naval: true, beach: true, mode: 'landing', name: '상륙 해안', about: '바다에서 해변으로 부대를 올려 보내는 상륙작전',
    story: '적이 지키는 해안에 상륙하세요. 부대는 상륙정을 타고 옵니다. 상륙정을 골라 땅을 누르면 그곳에 내립니다. 함포와 함재기로 토치카와 포대를 먼저 치고, 해변의 ★과 마을을 차지하세요.',
    ground, place, wet: (x, y) => !dry(x, y), dry, shoal, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], craters: holes, trees: [0, 1, 2], turf: .5, grass: TURF,
    bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 4], ring: 5, sight: 1.1, fuel: 1.7, income: 1.15, drain: .75, song: 21, points: POSTS, rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    sides: [['wing', 'guns', 'air', 'smoke', 'scout'], ['air', 'guns', 'smoke', 'scout']], held: [2, 4, 5, 6, 7, 8, 9], sites: [[5.4, -26], [5.4, 0], [5.4, 26]].map(([u, v]) => P(u, v)), clear: true, // sites: where boats are run ashore, and where the landed squads fall back to
    mines: [[-7, -20], [-9, -29], [-6.4, 19], [-8.4, 30], [-6, -5], [-6.6, 6]].map(([u, v]) => P(u, v)) };
})();
SEAS.landing = BEACHHEAD;
