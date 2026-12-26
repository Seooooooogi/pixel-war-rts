// The strait: a battlefield of open water, made for the sea battle only, so it is not in MAPS and no other mode offers it. The rules are in sea.js.
//   the harbours   in the two corners left and right, where ships are built and repaired
//   the big rocks  two high islands beside the middle strait. They hide a ship from sight and stop torpedoes, but shells fly over them
//   shoals         light water round the rocks: torpedo boats, destroyers and submarines pass, cruisers and battleships have to go round
//   oil rigs, coastal guns and lighthouses, one of each on either side
// Turned by half a circle the map is the same again, so both sides have the same way to everything.
'use strict';
let seaKit; // what the other sea map builds with too, see icesea.js
const STRAIT = (() => {
  const { offMap, still, soft, points } = mapKit;
  const DEEP = [[24, 58, 92], [30, 72, 106], [38, 88, 120], [50, 104, 132]], SHELF = [[46, 118, 134], [62, 140, 146], [86, 162, 156], [122, 186, 168]];
  const BEACH = [[176, 156, 118], [198, 178, 136], [216, 198, 156], [232, 218, 182]], TURF = [[58, 84, 58], [78, 106, 62], [104, 130, 72], [134, 154, 86]], ROCKS = [[84, 82, 88], [112, 108, 106], [140, 134, 124], [168, 160, 144]];
  const CLIFF = [146, 138, 128], CLIFF_DARK = [112, 106, 108], CONCRETE = [176, 172, 160], STEEL = [110, 114, 122], RUST = [148, 88, 62], WHITEWASH = [236, 230, 214], SIGNAL = [196, 66, 54], PLANKS = [138, 110, 82];
  const both = list => list.flatMap(([x, y, ...rest]) => [[x, y, ...rest], [-x, -y, ...rest]]);
  const PEAKS = both([[-8.6, -9.4, 3.7]]);                                   // the high islands
  const FLATS = both([[-17, 10.2, 2.7], [4.4, 30.6, 2.5]]);                  // low ones: coastal gun, lighthouse
  const ISLES = [...PEAKS, ...FLATS], REEFS = [...both([[-.6, -18.4, 2.3], [-22, -8.6, 2.2], [-11.6, 1.8, 1.7]])];
  const RIGS = both([[-28.6, -5.4]]).map(([x, y], k) => ({ x, y, point: k ? 9 : 1 })), LAMPS = [{ x: 4.4, y: 30.6, point: 3 }, { x: -4.4, y: -30.6, point: 7 }], GUNS_ASHORE = [{ x: -17, y: 10.2, point: 2 }, { x: 17, y: -10.2, point: 8 }];
  const twin = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k) - 1) * .7; // rough, but the same after half a turn: neither side may have the better shoals
  const bay = (x, y) => Math.abs(y - x) / R2 + twin(x, y, .35, 60) * 3.4;   // how far out towards one of the two harbour corners
  const shoreOf = (x, y) => { // below 1: land; up to about 2: shallow water
    let near = 9;
    const rough = twin(x, y, .55, 31) * .5;
    for (const [a, b, r] of ISLES) near = Math.min(near, Math.hypot(x - a, y - b) / r + rough);
    for (const [a, b, r] of REEFS) near = Math.min(near, 1.05 + Math.hypot(x - a, y - b) / r * .8 + rough * .8);
    return Math.min(near, 1 + (44.2 - bay(x, y)) * .32);
  };
  const dry = (x, y) => shoreOf(x, y) < 1, shoal = (x, y) => shoreOf(x, y) < 1.75;
  function seaGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y), fine = hash(ix, iy);
    if (v < 1) {
      const peak = PEAKS.some(([a, b, r]) => Math.hypot(x - a, y - b) < r * 1.4), quay = v < 1 && bay(x, y) > 43;
      kinds[i] = v < .78 && !quay ? KIND_GRASS : KIND_BANK;
      if (quay) return toneOf(BEACH, .2 + noise(x * 1.4, y * 1.4) * .5 + (fine - .5) * .2, ix, iy);
      if (v < .78) return toneOf(peak ? ROCKS : TURF, .2 + noise(x * 1.1, y * 1.1) * .6 + (fine - .5) * .3, ix, iy);
      return toneOf(BEACH, .25 + (1 - v) * 1.6 + noise(x * 2.4, y * 2.4) * .3 + (fine - .5) * .25, ix, iy);
    }
    kinds[i] = KIND_WATER;
    if (v < 1.75) return toneOf(SHELF, clamp(1.02 - (v - 1) * 1.2 + (noise(x * 1.3, y * 1.3) - .5) * .5, 0, .99), ix, iy);
    return toneOf(DEEP, clamp(.72 - (v - 1.75) * .16 + (noise(x * .22 + 9, y * .22) - .5) * .7 + (noise(x * .9, y * .5) - .5) * .25, 0, .99), ix, iy);
  }
  function crag(x0, y0, r, seed) { // a heap of rock, high enough to hide a cruiser behind it
    still([x0 - r - .6, y0 - r - .6, x0 + r + .6, y0 + r + .6], 7, () => {
      for (let k = 0; k < 150; k++) {
        const a = k * 2.399 + seed, q = Math.sqrt((k + .5) / 150), d = q * r * .98, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d, high = (1 - q * q) * 4.6 * (.72 + noise(x * .7 + seed, y * .7) * .7), size = .45 + hash(k, seed) * .65;
        for (let z = 0; z < high; z += size * .9) sphere(x, y, z, size, hash(k, seed + 1) > .7 ? CLIFF_DARK : CLIFF, 'rough');
        castShadow(x, y, high, size * 1.1);
        if (high > 2 && hash(k, seed + 2) > .45) sphere(x, y, high + size * .4, size * .75, hash(k, 4) > .5 ? LEAF_MID : LEAF_DEEP, 'rough');
      }
      for (let a = 0; a < 6.283; a += .16) for (let d = 0; d < r * .8; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  function lighthouse(x, y) {
    still([x - 1.6, y - 1.6, x + 1.6, y + 1.6], 7.6, () => {
      for (let k = 0; k < 16; k++) sphere(x + Math.cos(k * 2.4) * 1.1, y + Math.sin(k * 2.4) * 1.1, .1, .35 + hash(k, 7) * .25, CLIFF, 'rough');
      box(x + .3, y - 1.1, 0, x + 1.5, y + .1, .95, WHITEWASH, 3); roof(x + .2, y - 1.2, x + 1.6, y + .2, .95, .55, TILE);
      capsule([x, y, .2], [x, y, 5.1], .62, .42, z => Math.floor((z + .4) / 1.15) % 2 ? SIGNAL : WHITEWASH, 'solid');
      capsule([x, y, 5.3], [x, y, 5.35], .62, .62, () => STEEL, 'solid'); capsule([x, y, 5.6], [x, y, 6], .34, .34, () => [255, 232, 150], 'solid'); sphere(x, y, 6.5, .42, SIGNAL, 'solid');
      for (let z = .3; z < 6.5; z += .3) castShadow(x, y, z, .5);
    });
  }
  function emplacement(x, y) { // the round wall; the gun itself turns and is drawn in sealook.js
    still([x - 2, y - 2, x + 2, y + 2], 1.6, () => {
      for (let a = 0; a < 6.283; a += .035) for (const r of [1.35, 1.5, 1.62]) for (let z = 0; z < .75; z += STEP) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(CONCRETE)[clamp(2 + Math.round(Math.cos(a - 1.2) * 1.2) - (z > .65 ? -1 : 0), 0, 4)]);
      for (let a = 0; a < 6.283; a += .035) for (let r = 1.35; r < 1.65; r += STEP) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, .76, rampOf(CONCRETE)[4]);
      for (let k = 0; k < 9; k++) capsule([x + Math.cos(k * .7) * 1.95 - .12, y + Math.sin(k * .7) * 1.95, .2], [x + Math.cos(k * .7) * 1.95 + .12, y + Math.sin(k * .7) * 1.95, .2], .22, .22, () => SAND, 'solid');
      for (let a = 0; a < 6.283; a += .3) castShadow(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, .5, .4);
    });
  }
  function rig(x, y, k) { // stage 1: burnt out, leaning, the tower down
    thing('rig', [x - 2.4, y - 2.4, x + 2.4, y + 2.4], 8.4, stage => {
      const metal = stage ? [74, 62, 62] : STEEL, warm = stage ? [92, 68, 60] : RUST, sag = stage ? .5 : 0;
      for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [0, 1.6], [1.6, 0]]) capsule([x + a, y + b, 0], [x + a, y + b, 1.75 - (a > 0 ? sag : 0)], .15, .15, z => z < .4 ? [66, 84, 84] : warm, 'solid');
      for (const [a, b, c, d] of [[-1.6, 1.6, 1.6, 1.6], [1.6, -1.6, 1.6, 1.6]]) { capsule([x + a, y + b, .2], [x + c, y + d, 1.6], .06, .06, () => metal, 'solid'); capsule([x + a, y + b, 1.6], [x + c, y + d, .2], .06, .06, () => metal, 'solid'); }
      box(x - 2.1, y - 2.1, 1.75 - sag, x + 2.1, y + 2.1, 2.1 - sag, stage ? [84, 72, 68] : PLANKS, 11);
      if (stage) {
        for (let n = 0; n < 34; n++) sphere(x + (hash(n, k) - .5) * 3.6, y + (hash(n, k + 1) - .5) * 3.6, 1.8 + hash(n, k + 2) * .5, .16 + hash(n, k + 3) * .3, n % 3 ? [70, 60, 62] : [104, 74, 60], 'rough');
        capsule([x - .9, y - .9, 1.8], [x + 2.6, y + 1.2, .5], .1, .07, () => metal, 'solid'); capsule([x - .9, y - .3, 1.8], [x + 2.6, y + 1.5, .5], .1, .07, () => metal, 'solid');
      } else {
        box(x + .3, y + .3, 2.1, x + 1.9, y + 1.8, 3.1, WHITEWASH, 4); box(x - 1.9, y + .6, 2.1, x - .7, y + 1.8, 2.75, [196, 150, 72], 6);
        for (const [a, b] of [[1, -1.3], [1.5, -.5]]) capsule([x + a, y + b, 2.1], [x + a, y + b, 3.1], .38, .38, () => [206, 200, 186], 'solid');
        const foot = [[-1.9, -1.9], [-.3, -1.9], [-1.9, -.3], [-.3, -.3]], top = [x - 1.1, y - 1.1];
        for (const [a, b] of foot) capsule([x + a, y + b, 2.1], [top[0] + (a + 1.1) * .15, top[1] + (b + 1.1) * .15, 6.6], .09, .06, () => warm, 'solid');
        for (let z = 2.8; z < 6.4; z += .75) { const q = 1 - (z - 2.1) / 4.5 * .85, p = foot.map(([a, b]) => [top[0] + (a + 1.1) * q, top[1] + (b + 1.1) * q]); for (const [i, j] of [[0, 1], [0, 2], [1, 3], [2, 3]]) capsule([...p[i], z], [...p[j], z], .05, .05, () => warm, 'solid'); }
        capsule([x + 2, y - 2, 2.1], [x + 3, y - 3, 3.6], .07, .06, () => metal, 'solid');
      }
      for (let a = -2; a <= 2; a += .5) for (let b = -2; b <= 2; b += .5) castShadow(x + a, y + b, 1.9, .36);
      if (!stage) for (let z = 2.2; z < 6.6; z += .4) castShadow(x - 1.1, y - 1.1, z, .7 * (1.3 - z / 7));
      block(x - 1.9, y - 1.9, x + 1.9, y + 1.9, 1);
    });
  }
  function harbour(k) { // a pier, a crane and sheds on the shore behind
    const s = k ? -1 : 1, P = (a, b) => [(-a + b) / R2 * s, (a + b) / R2 * s]; // a: out towards the corner, b: along the shore
    for (const b of [-6.4, 6.4]) still([Math.min(P(38.5, b)[0], P(46, b)[0]) - 1, Math.min(P(38.5, b)[1], P(46, b)[1]) - 1, Math.max(P(38.5, b)[0], P(46, b)[0]) + 1, Math.max(P(38.5, b)[1], P(46, b)[1]) + 1], 5, () => {
      for (let a = 39; a < 45.6; a += .05) for (let w = -.6; w <= .6; w += .05) { const [x, y] = P(a, b + w); if (edgeOf(x, y) < 1) plot(x, y, .5, rampOf(PLANKS)[Math.abs(a * 1.6 % 1) < .14 ? 1 : hash(a * 1.6 | 0, 3) > .5 ? 3 : 2]); }
      for (let a = 39; a < 45; a += 1.1) for (const w of [-.6, .6]) { const p = P(a, b + w); if (edgeOf(...p) < 1) { capsule([...p, 0], [...p, .62], .13, .13, () => WOOD, 'solid'); castShadow(...p, .4, .4); } }
      const [cx, cy] = P(41, b);
      for (const w of [-.4, .4]) capsule([...P(41, b + w), .5], [cx, cy, 3.2], .08, .07, () => [186, 128, 58], 'solid');
      capsule([cx, cy, 3.2], [...P(38.8, b * .8), 4.4], .08, .06, () => [186, 128, 58], 'solid');
      for (let a = 39.2; a < 45; a += .3) { const p = P(a, b); if (edgeOf(...p) < 1) block(...p, ...p, 1); }
    });
  }
  function buoy(x, y) { // what the flag of a sea area stands on
    still([x - .8, y - .8, x + .8, y + .8], 1, () => { capsule([x, y, .05], [x, y, .3], .5, .42, z => z > .2 ? WHITEWASH : SIGNAL, 'solid'); castShadow(x, y, .3, .5); });
  }
  const flags = [['아군 항구', 'base', -26.6, 26.6], ['서쪽 유전', 'fuel', -26.4, .6], ['서쪽 해안 포대', 'manpower', -11.4, 12.6], ['남쪽 등대', 'manpower', -1.6, 26.4], ['북쪽 해협', 'victory', -19.4, -19.4], ['가운데 해협', 'victory', 0, 0], ['남쪽 해협', 'victory', 19.4, 19.4],
    ['북쪽 등대', 'manpower', 1.6, -26.4], ['동쪽 해안 포대', 'manpower', 11.4, -12.6], ['동쪽 유전', 'fuel', 26.4, -.6], ['적 항구', 'base', 26.6, -26.6]];
  function placeSea() {
    PEAKS.forEach(([x, y, r], k) => crag(x, y, r, 5 + k * 9));
    for (const p of LAMPS) lighthouse(p.x, p.y);
    for (const p of GUNS_ASHORE) emplacement(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
    REEFS.forEach(([a, b, r], n) => still([a - r, b - r, a + r, b + r], 1, () => { // stones that just break the surface: a warning, no obstacle
      for (let k = 0; k < 7; k++) { const x = a + (hash(k, n) - .5) * r * 1.1, y = b + (hash(k, n + 20) - .5) * r * 1.1; sphere(x, y, -.05, .2 + hash(k, n + 40) * .28, CLIFF_DARK, 'rough'); }
    }));
  }
  seaKit = { both, twin, bay, lighthouse, emplacement, rig, harbour, buoy };
  return { naval: true, mode: 'naval', name: '바위 해협', about: '바위섬과 암초 사이로 함대가 맞붙는 바다', ground: seaGround, place: placeSea, wet: (x, y) => !dry(x, y), dry, shoal, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], craters: [], trees: [0, 1, 2], turf: .06, grass: TURF.concat([[160, 172, 104]]),
    bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 5], ring: 5.6, sight: 1.15, fuel: 2.4, income: 1.25, drain: .7, calls: ['torpedo', 'wing', 'air', 'smoke', 'scout'], song: 20, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    mines: both([[-3.4, -5.6], [-5.4, 3.4], [2.8, -11.2], [-13.6, -13], [-13, -18.4], [-18, -13.4], [-9.4, 21], [-24.6, -14.6]]) };
})();
