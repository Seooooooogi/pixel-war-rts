// The northern cape: a second shore to land on (see beachmap.js and landing.js), for a chapter of the second story alone, so it is in HOUSES and not among the seas to choose from.
//   the shore      cliffs, and three narrow coves with pebbles between them. Nobody climbs the cliffs, so boats are sent to the nearest cove (shoreFor below)
//   the headlands  two batteries on the rocks between the coves
//   the cape       heath, a fishing village behind the middle cove with a small chapel, the wireless station behind that
// u runs from the sea to the land, v along the shore; on the screen that is to the right and down. The two sides are not alike, as on every beach.
'use strict';
{
  const { offMap, hole, still, soft, distanceTo } = mapKit, { lighthouse, emplacement, rig, harbour, buoy } = seaKit;
  const P = (u, v) => [(v + u) / R2, (v - u) / R2], uOf = (x, y) => (x - y) / R2, vOf = (x, y) => (x + y) / R2;
  const DEEP = [[22, 48, 74], [28, 62, 88], [38, 78, 102], [52, 96, 118]], SHELF = [[50, 98, 112], [72, 122, 128], [100, 146, 146], [140, 176, 170]], WET = [[78, 80, 88], [96, 98, 104], [116, 116, 118], [136, 134, 132]];
  const PEBBLE = [[118, 116, 118], [142, 138, 136], [166, 160, 154], [190, 184, 174]], HEATH = [[84, 74, 82], [108, 88, 100], [134, 102, 118], [160, 124, 138]], TURF = [[60, 80, 58], [78, 100, 62], [102, 122, 72], [130, 146, 88], [158, 168, 110]];
  const ROCK = [122, 120, 126], ROCK_DARK = [92, 90, 100], LICHEN = [150, 150, 120], IRON = [92, 96, 104], RUST = [136, 84, 60], RED = [176, 72, 60], WHITE = [226, 222, 212], BLUE = [92, 122, 150];
  const COVES = [-24, 0, 24], WIDE = 4.6;                                              // the middle of each cove along the shore, and half its width
  const toCove = v => Math.min(...COVES.map(c => Math.abs(v - c)));
  const shoreU = v => { const k = clamp((toCove(v) - WIDE) / 3.4, 0, 1); return 6.4 - k * k * (3 - 2 * k) * 5.4 + (noise(v * .24 + 11, 4) - .5) * 2.2; }; // the coves cut into the land, the cliffs stand out
  const ISLE = P(-17, -26), shoreOf = (x, y) => { // below 0: land; up to 4.6: shallow
    const isle = (Math.hypot(x - ISLE[0], y - ISLE[1]) - 2.6 + (noise(x * .7, y * .7 + 5) - .5) * 1.4) * 1.6;
    return Math.min(shoreU(vOf(x, y)) - uOf(x, y), isle, 44.2 + uOf(x, y));
  };
  const dry = (x, y) => shoreOf(x, y) < 0, shoal = (x, y) => shoreOf(x, y) < 4.2, rocky = v => toCove(v) > WIDE - .4;
  const line = (...list) => list.slice(1).map((p, k) => [...P(...list[k]), ...P(...p)]);
  const ROADS = [...line([37, 0], [27, 0], [17, 0], [7.6, 0]), ...line([17, 0], [15.4, -11], [13, -22], [7.6, -24]), ...line([17, 0], [15.4, 11], [13, 22], [7.6, 24]), ...line([27, 0], [25, -13], [15.4, -11]), ...line([27, 0], [25, 13], [15.4, 11])];
  const holes = [[9, -21.4, 1.4], [10.4, -27, 1.4], [9.4, 20.8, 1.4], [10.6, 27, 1.5], [11.4, -2.6, 1.3], [12, 3.4, 1.4], [20, -8, 1.5], [21, 9, 1.5], [18.6, -20, 1.4], [18.6, 20, 1.4], [29, 6.6, 1.4]].map(([u, v, r]) => [...P(u, v), r]);
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = vOf(x, y), u = uOf(x, y), out = shoreOf(x, y), fine = hash(ix, iy);
    if (out > 0) {
      kinds[i] = KIND_WATER;
      if (out < (rocky(v) ? .9 : .45) && u > -6 && noise(x * 1.7, y * 1.7) > .45) return rgb(222, 232, 232); // surf, most of it under the cliffs
      if (out < 4.4) return toneOf(SHELF, clamp(.9 - out * .18 + (noise(x * 1.2, y * 1.2) - .5) * .5, 0, .99), ix, iy);
      return toneOf(DEEP, clamp(.72 - (out - 4.4) * .03 + (noise(x * .22 + 9, y * .22) - .5) * .7 + (noise(x * .9, y * .5) - .5) * .3, 0, .99), ix, iy);
    }
    if (u < 0) { kinds[i] = out < -1 ? KIND_GRASS : KIND_BANK; return out < -1 ? rgb(...TURF[clamp(Math.floor(noise(x, y) * 4.4), 0, 4)]) : toneOf(PEBBLE, .2 + noise(x * 2, y * 2) * .5, ix, iy); }
    const pit = hole(holes, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const rough = (noise(x * .8, y * .8) - .5) * 2, way = distanceTo(ROADS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9;
    kinds[i] = KIND_BANK;
    if (!rocky(v)) {
      if (-out < 1) return toneOf(WET, .3 - out * .4 + (fine - .5) * .4, ix, iy);
      if (-out + rough < 3.6) return toneOf(PEBBLE, clamp(.12 + hash(Math.floor(x * 5), Math.floor(y * 5)) * .6 + noise(x * 1.2, y * 1.2) * .3, 0, .99), ix, iy); // stone by stone
    } else if (-out + rough < 4.8) return toneOf([ROCK_DARK, ROCK, [146, 142, 142], [170, 166, 160]], clamp(.1 + noise(x * 1.5, y * 1.5) * .8 + (fine - .5) * .2, 0, .99), ix, iy);
    if (way < 1.25) { kinds[i] = KIND_ROAD; return toneOf(ROAD_TONES, .3 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .22 : 0), ix, iy); }
    kinds[i] = KIND_GRASS;
    const moor = noise(x * .34 + 12, y * .34) + (noise(x * 1.6, y * 1.6) - .5) * .4;
    if (moor > .56) return toneOf(HEATH, clamp((moor - .56) * 2.4 + (fine - .5) * .5 + .15, 0, .99), ix, iy);
    return rgb(...TURF[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .35 + (fine - .5) * .5 - .06) * 4.2), 0, 4)]);
  }
  const rectAt = (u, v, w, h) => { const [x, y] = P(u, v); return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; };
  function home(u, v, w, h, tall, roofs, wall) { const r = rectAt(u, v, w, h); building(r, tall + 4, 650, stage => stage < 2 ? house(...r, tall, roofs, wall, stage === 1) : ruin(...r, wall, r[0] + 50, .5, 90), '건물'); }
  function pillbox(u, v) { // as on the other beach
    const r = rectAt(u, v, 3.4, 3.4), [x0, y0, x1, y1] = r;
    building(r, 4, 1000, stage => {
      if (stage === 2) return ruin(...r, STONE, r[0] + 20, .35, 60);
      box(x0, y0, 0, x1, y1, 1.75, [156, 154, 146], 7); box(x0 - .22, y0 - .22, 1.75, x1 + .22, y1 + .22, 2.2, stage ? [126, 122, 116] : [108, 118, 92], 9); // turf on the roof
      for (let a = x0 + .5; a < x1 - .5; a += STEP) for (let z = .95; z < 1.35; z += STEP) plot(a, y1 + .02, z, rgb(...DARK));
      for (let a = y0 + .5; a < y1 - .5; a += STEP) for (let z = .95; z < 1.35; z += STEP) plot(x1 + .02, a, z, rgb(...DARK));
      if (stage) for (let k = 0; k < 12; k++) sphere(lerp(x0, x1, hash(k, 3)), lerp(y0, y1, hash(k, 4)), 2.2, .22 + hash(k, 5) * .2, RUBBLE, 'rough');
      shadowBox(x0, y0, x1, y1, 2.2); block(x0, y0, x1, y1, 2);
    }, '토치카');
  }
  function cliff(v, seed) { // a piece of the wall of rock along the shore: nobody gets over it
    const u = shoreU(v) + 2.2, [x, y] = P(u, v);
    still([x - 3, y - 3, x + 3, y + 3], 4.6, () => {
      for (let k = 0; k < 46; k++) {
        const a = k * 2.399 + seed, q = Math.sqrt((k + .5) / 46), du = Math.cos(a) * q * 2, dv = Math.sin(a) * q * 1.5, [px, py] = P(u + du, v + dv), high = (1 - q * q * .6) * (1.7 + noise(v * .5 + seed, k * .2) * 1.5), size = .4 + hash(k, seed) * .5;
        for (let z = 0; z < high; z += size) sphere(px, py, z, size, hash(k, seed + 1) > .62 ? ROCK_DARK : ROCK, 'rough');
        if (hash(k, seed + 2) > .72) sphere(px, py, high + size * .3, size * .7, LICHEN, 'rough');
        castShadow(px, py, high, size);
      }
      for (let du = -1.9; du <= 2.4; du += .3) for (let dv = -1.1; dv <= 1.1; dv += .3) { const [px, py] = P(u + du, v + dv); block(px, py, px, py, 2); }
    });
  }
  function boat(u, v, along, c) { // pulled up on the pebbles: cover, and a tank rolls over it
    const [x, y] = P(u, v);
    soft('log', [x - 2, y - 2, x + 2, y + 2], 1.4, stage => {
      const a = along ? [1, 0] : [0, 1];
      if (stage) return flattened(x - a[0], y - a[1], x + a[0], y + a[1], u, WOOD, c);
      capsule([x - a[0] * 1.3, y - a[1] * 1.3, .4], [x + a[0] * 1.3, y + a[1] * 1.3, .4], .5, .34, z => z > .55 ? WHITE : z > .34 ? c : BARK, 'solid');
      capsule([x - a[0] * .9, y - a[1] * .9, .78], [x + a[0] * .9, y + a[1] * .9, .78], .22, .16, () => [94, 72, 58], 'solid');
      for (let t = -1.4; t <= 1.4; t += .3) { castShadow(x + a[0] * t, y + a[1] * t, .4, .5); block(x + a[0] * t, y + a[1] * t, x + a[0] * t, y + a[1] * t, 1); }
    });
  }
  function mast(u, v) { // the aerial of the wireless station
    const [x, y] = P(u, v);
    still([x - 1.4, y - 1.4, x + 1.4, y + 1.4], 9.4, () => {
      const foot = [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]];
      for (const [a, b] of foot) capsule([x + a, y + b, 0], [x + a * .12, y + b * .12, 8.4], .08, .05, z => Math.floor(z / 1.4) % 2 ? RED : WHITE, 'solid');
      for (let z = .6; z < 8; z += .9) { const q = 1 - z / 8.4 * .88; for (const [i, j] of [[0, 1], [0, 2], [1, 3], [2, 3]]) capsule([x + foot[i][0] * q, y + foot[i][1] * q, z], [x + foot[j][0] * q, y + foot[j][1] * q, z], .04, .04, () => IRON, 'solid'); }
      capsule([x, y, 8.4], [x, y, 9.3], .04, .03, () => IRON, 'solid');
      for (let z = 0; z < 8.4; z += .4) castShadow(x, y, z, .5 * (1.2 - z / 9));
      block(x - .7, y - .7, x + .7, y + .7, 1);
    });
  }
  const flags = [['아군 함대', 'base', -37.6, 0], ['등대섬', 'manpower', -14, -21], ['북쪽 벼랑 포대', 'manpower', 13.6, -11.6], ['바다 유전', 'fuel', -15.6, 20], ['북쪽 자갈밭', 'victory', 11.4, -24], ['고기잡이 마을', 'victory', 17.6, 0], ['남쪽 자갈밭', 'victory', 11.4, 24],
    ['통신소', 'fuel', 26, -13], ['남쪽 벼랑 포대', 'manpower', 13.6, 11.6], ['감자밭', 'fuel', 26, 13], ['적 본부', 'base', 37.6, 0]];
  const LINKS = [[1, 2, 3, 4, 6, 8], [0, 4], [0, 4, 5, 7], [0, 6], [0, 1, 2, 5, 7], [2, 4, 6, 7, 8, 9], [0, 3, 5, 8, 9], [2, 4, 5, 10], [0, 5, 6, 9], [5, 6, 8, 10], [7, 9]];
  const POSTS = flags.map(([name, kind, u, v], k) => ({ name, kind, x: Math.round(P(u, v)[0] * 10) / 10, y: Math.round(P(u, v)[1] * 10) / 10, links: LINKS[k] }));
  const spot = (u, v, point) => ({ x: P(u, v)[0], y: P(u, v)[1], point }), RIGS = [spot(-19.6, 23.4, 3)], LAMPS = [{ x: ISLE[0], y: ISLE[1], point: 1 }], GUNS_ASHORE = [spot(8.4, -12, 2), spot(8.4, 12, 8)];
  function place() {
    RIGS.forEach(p => rig(p.x, p.y, 40)); LAMPS.forEach(p => lighthouse(p.x, p.y)); GUNS_ASHORE.forEach(p => emplacement(p.x, p.y)); harbour(0);
    for (const k of [1, 3]) buoy(POSTS[k].x, POSTS[k].y);
    for (let v = -39; v <= 39; v += 2.1) if (toCove(v) > WIDE + .5) cliff(v, Math.round(v * 3) + 200);
    for (const [u, v] of [[14.4, -19.2], [14.6, -28.6], [14.4, 19.2], [14.6, 28.6]]) pillbox(u, v);
    home(21.4, -5.4, 4.2, 4, 3.4, RED, WHITE); home(22.4, 5.6, 4, 4.4, 3.6, SLATE, WHITE); home(13, -5.4, 3.8, 3.6, 3.3, SLATE, [196, 160, 84]); home(13.2, 6, 3.6, 3.8, 3.3, RED, BLUE); home(30, -10.6, 4.8, 3.8, 3.4, SLATE, STONE); home(20.4, -24.6, 3.8, 3.8, 3.3, RED, WHITE); home(20.4, 24.6, 3.8, 3.8, 3.3, SLATE, [196, 160, 84]);
    mast(29.6, -15.6);
    for (const [u, v, along, c] of [[8.4, -26.6, true, BLUE], [8.8, -22.4, false, RED], [8.6, -2.8, false, WHITE], [8.4, 2.6, true, BLUE], [8.6, 22, true, RED], [8.4, 26.8, false, BLUE]]) boat(u, v, along, c);
    for (const [u, v, along, n] of [[12.6, -21.6, false, 3], [12.6, -26.8, true, 3], [12.6, 21.4, true, 3], [12.6, 26.6, false, 3], [11.6, -1.4, false, 3], [11.6, 2.4, true, 3], [16.6, -14.4, true, 3], [16.6, 14.4, false, 3], [24, -1.8, false, 3], [24, 2.2, true, 3]]) { const [x, y] = P(u, v); coverBags(x, y, along, n, along ? 1 : -1); }
    for (const [u, v, long] of [[19, -12.6, true], [19, 12, false], [23.4, 17.6, true], [28, 17, false], [17.4, -17, false], [17.6, 17.4, true]]) { const [x, y] = P(u, v); coverWall(x - (long ? 1.8 : .22), y - (long ? .22 : 1.8), x + (long ? 1.8 : .22), y + (long ? .22 : 1.8)); } // dry stone walls against the wind
    for (const [u, v] of [[18.6, 3.2], [15.8, -2.8], [24.6, -15.4], [28.6, 10.4]]) { const [x, y] = P(u, v); soft('crate', [x - .8, y - .8, x + 1.8, y + 1.8], 1.4, stage => stage ? flattened(x, y, x + 1, y + 1, x, WOOD, WOOD) : crate(x, y, 1, x + 40)); }
    for (const [u, v] of [[41.6, -5], [42, 4.6]]) { const r = rectAt(u, v, 3, 3); still(r, 3, () => camp(...r, TENT[1])); }
    plant([[23, -20], [26, -22], [22.4, 21], [25.6, 23], [32, -6], [33, 6.4], [31, 14], [34, -12]].map(([u, v]) => P(u, v))); // few trees stand the wind
  }
  HOUSES.cove = { naval: true, beach: true, mode: 'cove', name: '북쪽 곶', about: '절벽 사이의 좁은 자갈밭 세 곳으로 올라가는 상륙작전', ground, place, wet: (x, y) => !dry(x, y), dry, shoal, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], craters: holes, trees: [0, 1, 2], turf: .5, grass: TURF.concat(HEATH),
    bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 4], ring: 5, sight: 1.1, fuel: 1.7, income: 1.15, drain: .75, song: 22, points: POSTS, rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    sides: [['wing', 'guns', 'air', 'smoke', 'scout'], ['air', 'guns', 'smoke', 'scout']], held: [2, 4, 5, 6, 7, 8, 9], sites: COVES.map(v => P(8.6, v)), clear: true,
    mines: [[-7, -20], [-9, 20], [-6, -8], [-6.6, 8]].map(([u, v]) => P(u, v)),
    gate(x, y) { const v = vOf(x, y), c = COVES.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a), w = clamp(v, c - 2.6, c + 2.6); return P(shoreU(w) - 1, w); } }; // the water in front of the cove from which this spot is reached
}
