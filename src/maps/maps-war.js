// Two battlefields that change how the fight goes, not only how it looks. Same helpers as the other maps (mapKit), same mirroring through the middle.
//   the trenches   men in a trench are in heavy cover from every side until somebody jumps in with them; the mud between the lines hides nobody but in a crater,
//                  slows men down and is strung with wire. Fuel is short, so it is a war of infantry, mortars and grenades.
//   the open plain nothing to hide behind at all. Everyone sees further, sandbags go up faster, and vehicles are cheap and well supplied.
// What a map may say beyond the usual, all of it optional and read by the rules:
//   dug(x, y)    1 in a trench, 2 in deep mud, 0 elsewhere; kept in `dug` by openGround()
//   deep(x, y)   how far below the ground a man stands there. sunk(): the depth of what the last ground() call showed, for the depth buffer
//   sight, fuel, spade, wheels   times how far men see, what fuel points pay, how fast field works go up, and the manpower a vehicle costs
'use strict';
{
  const { offMap, hole, twice, turned, still, soft, points } = mapKit;
  const dry = { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0] };

  /* ---------- the trenches ---------- */
  const MUD = [[62, 50, 46], [82, 66, 56], [102, 84, 68], [124, 104, 82]], CLAY = [[92, 74, 58], [114, 93, 71], [136, 112, 84], [158, 133, 100]], SLIME = [[52, 60, 56], [66, 76, 66], [84, 94, 78], [120, 128, 108]];
  const DEAD = [[58, 54, 40], [84, 76, 50], [108, 96, 60], [132, 118, 74], [154, 138, 92]], PLANK = [122, 94, 66], BOARD = [146, 116, 82], CHARRED = [70, 58, 54], RUST = [122, 76, 56], CLOTH = [150, 132, 96], RUSTED = [[104, 88, 84], [150, 128, 114], [66, 56, 58]];
  const DEEP = 1.3, WIDE = .95; // depth, and half the width
  const line = (x, long, step, from, to) => { // a fire trench in short bays, so nobody can shoot along it
    const out = [];
    for (let y = from, k = 0; y < to; y += long, k++) { const at = x + (k % 2 ? step : 0), next = x + (k % 2 ? 0 : step), end = Math.min(to, y + long - 1.4); out.push([at, y, at, end]); if (y + long < to) out.push([at, end, next, y + long]); }
    return out;
  };
  const path = (...spots) => spots.slice(1).map((p, k) => [...spots[k], ...p]);
  const HALF_LINES = [
    ...line(-10.6, 7.4, 1.7, -30, 30),                                              // the front line
    ...line(-20.4, 7.2, 1.6, -21.4, 21.4),                                          // the support line
    ...path([-9.4, -15.8], [-12.6, -17.4], [-15.4, -16.2], [-19.4, -17.6]), ...path([-9.4, -1], [-12.4, -2.6], [-16, -2.2], [-19.4, -3.4]), ...path([-9.6, 15], [-12.6, 16.8], [-15.4, 15.8], [-19.4, 17.4]), // the ways up
    ...path([-20, 2.4], [-22.6, 3.8], [-25.4, 2.8]),                               // from the headquarters
    ...path([-9.6, -13.6], [-7, -15.2], [-5, -14.6]), ...path([-5, -17], [-5, -12.6]), ...path([-9.6, 13.6], [-7, 14.6], [-5, 14]), ...path([-5, 11.8], [-5, 16.4]), // saps towards the stars
  ];
  const LINES = [...HALF_LINES, ...HALF_LINES.map(([a, b, c, d]) => [-a, -b, -c, -d])];
  const BINS = Array.from({ length: 81 }, (_, k) => LINES.filter(([a, , c]) => Math.min(a, c) - 3 < k - 40 + 1 && Math.max(a, c) + 3 > k - 40)); // by x, because every pixel asks
  function toTrench(x, y) { // squared distances are enough until the end
    let best = 9;
    for (const [a, b, c, d] of BINS[clamp(Math.floor(x) + 40, 0, 80)]) { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v), 0, 1), p = x - a - u * t, q = y - b - v * t; best = Math.min(best, p * p + q * q); }
    return Math.sqrt(best);
  }
  const rim = (x, y) => WIDE + (noise(x * 1.7, y * 1.7) - .5) * .22;
  const trenchFlags = [['아군 본부', 'base', -30, 1.6], ['무너진 포대', 'fuel', -15, -21.4], ['보급 참호', 'manpower', -14.6, 3.2], ['야전 병원', 'fuel', -15, 21], ['까마귀 언덕', 'victory', 0, -19], ['큰 폭파 구덩이', 'victory', 0, 0], ['불탄 숲', 'victory', 0, 19], ['적 탄약고', 'fuel', 15, -21], ['적 보급 참호', 'manpower', 14.6, -3.2], ['적 포대', 'fuel', 15, 21.4], ['적 본부', 'base', 30, -1.6]];
  const craterList = (() => { // thick between the lines, thinner behind them; never across a trench or under a resource flag
    const out = [[0, 0, 4.3]];
    for (let k = 0; k < 900 && out.length < 73; k++) {
      const far = k < 520, x = -hash(k, 401) * (far ? 8.4 : 33), y = (hash(k, 402) - .5) * 64, r = 1 + hash(k, 403) ** 2 * 1.1;
      if (edgeOf(x, y) > .93 || toTrench(x, y) < Math.min(2.9, WIDE + r + .5) || trenchFlags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 6 : kind === 'victory' ? r : r + 1.6)) || Math.hypot(2 * x, 2 * y) < r * 2 + .4) continue;
      if (out.some(([a, b, c]) => Math.hypot(a - x, b - y) < c + r + .15 || Math.hypot(a + x, b + y) < c + r + .15)) continue;
      out.push([x, y, r], [-x, -y, r]);
    }
    return out;
  })();
  let depth = 0;
  function trenchGround(x, y, ix, iy, i) {
    depth = 0;
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), off = toTrench(x, y), mid = Math.abs(x) + (noise(y * .3 + 5, 2) - .5) * 3;
    kinds[i] = KIND_BANK;
    if (off < rim(x, y)) { // look down along the line of sight until it meets the far wall or the floor
      for (let h = 0; h <= DEEP; h += .05) {
        const px = x - h * 1.2247, py = y - h * 1.2247, out = toTrench(px, py);
        if (out < rim(px, py)) continue;
        depth = h;
        const a = (px - py) * .7071, lit = toTrench(px + .3, py) < toTrench(px, py + .3) ? 3 : 2; // the wall is held up by stakes and boards
        if (h < .09) return rgb(...CLAY[3]);
        const low = h / DEEP * 1.7 + (bayerAt(ix, iy) - .5) * .5; // darker towards the bottom
        if ((a * .8 + 50) % 1 < .11) return rampOf(PLANK)[clamp(Math.round(lit - low + .6), 0, 4)];
        return rampOf(PLANK)[clamp(Math.round(lit - low - .3 - (h * 4.4 % 1 < .22 ? 1 : 0) - (noise(a * 2, h * 6) > .66 ? 1 : 0)), 0, 4)];
      }
      depth = DEEP;
      const fx = x - DEEP * 1.2247, fy = y - DEEP * 1.2247, in0 = toTrench(fx, fy);
      if (in0 < .5) return rampOf(BOARD)[(fx + fy) * 2.6 % 1 < 0 || Math.abs((fx + fy) * 2.6 % 1) < .24 ? 0 : fine > .85 ? 1 : 2]; // duckboards
      return toneOf(noise(fx * .8, fy * .8 + 4) > .6 ? SLIME : MUD, .1 + noise(fx * 2, fy * 2) * .4, ix, iy);
    }
    if (off < 1.8 + (noise(x * 1.3, y * 1.3) - .5) * .7) return toneOf(CLAY, .34 + (noise(x * 2.1, y * 2.1) - .5) * .7 + (1.6 - off) * .35, ix, iy); // what was dug out
    const pit = hole(craterList, x, y, ix, iy);
    if (pit) {
      kinds[i] = KIND_ROAD;
      for (const [cx, cy, r] of craterList) if (r > 1.25) { const t = Math.hypot(x - cx - .1, (y - cy - .1)) / r + (noise(x * 1.8, y * 1.8) - .5) * .4; if (t < .46) return toneOf(SLIME, t > .4 ? .05 : .2 + noise(x * .8, y * 2) * .5 + (fine > .985 ? .5 : 0), ix, iy); } // rain has stood in it for weeks
      return pit;
    }
    if (mid < 9.4) { // churned mud, without a blade of grass
      kinds[i] = KIND_ROAD;
      const wet = noise(x * .42 + 11, y * .42);
      if (wet > .7) return toneOf(SLIME, .12 + noise(x * 1.1, y * 2.2) * .55, ix, iy);
      return toneOf(MUD, .1 + noise(x * 1.5, y * 1.5) * .55 + noise(x * .2, y * .2 + 6) * .4 + (fine - .5) * .3, ix, iy);
    }
    if (noise(x * .33 + 2, y * .33) + (noise(x * 1.6, y * 1.6) - .5) * .3 - Math.max(0, 15 - mid) * .035 > .43) { kinds[i] = KIND_GRASS; return rgb(...DEAD[clamp(Math.floor((noise(x * .9, y * .9) * .9 + (fine - .5) * .5) * 4.2), 0, 3)]); }
    return toneOf(CLAY, .02 + noise(x * 1.4, y * 1.4) * .55 + (fine - .5) * .2, ix, iy);
  }
  const boxOf = (x0, y0, x1, y1, pad = 1) => [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad];
  function parapet([x0, y0, x1, y1], side, seed) { // low sacks along the edge that faces the enemy: only a picture, the trench itself is the cover
    const long = Math.hypot(x1 - x0, y1 - y0), nx = side, n = Math.floor(long / .62);
    still(boxOf(x0 + nx * 1.4, y0, x1 + nx * 1.4, y1, .6), .8, () => {
      for (let k = 0; k <= n; k++) {
        if (hash(k, seed) < .16) continue; // some have been shot away
        const t = (k + .5) / (n + 1), x = lerp(x0, x1, t) + nx * (WIDE + .32 + hash(k, seed + 1) * .1), y = lerp(y0, y1, t), c = [CLOTH, [132, 114, 82], [166, 148, 110]][k % 3];
        capsule([x, y - .17, .17], [x, y + .17, .17], .22, .2, () => c, 'solid'); castShadow(x, y, .15, .3);
        if (hash(k, seed + 2) > .62) capsule([x + .03, y + .14, .43], [x + .03, y + .42, .43], .2, .2, () => CLOTH, 'solid');
      }
    });
  }
  function belt(x, y, face) { // wire nobody owns, laid before the battle: slow to cross, crushed by tanks and cut by shells
    for (let k = 0; k < FORT.pieces; k++) {
      const w = { kind: 'wire', x, y, face }, [a, b] = pieceOf(w, k), seed = Math.round(Math.abs(x * 7 + y * 13)) + k * 5;
      soft('wire', boxOf(...a, ...b), 1.7, stage => stage ? flattened(...a, ...b, seed, WOOD, WIRE) : wireRow(w, k, seed, RUSTED));
      Object.assign(things[things.length - 1], { tough: 55, strand: [...a, ...b] });
    }
  }
  function stump(x, y, high, seed) { // what the shells left of a tree: light cover
    soft('log', [x - 1.2, y - 1.2, x + 1.2, y + 1.2], high + .8, stage => {
      if (stage) return flattened(x - .5, y - .3, x + .5, y + .3, seed, BARK, CHARRED);
      const lx = (hash(seed, 1) - .5) * .7, ly = (hash(seed, 2) - .5) * .7, at = t => [x + lx * t, y + ly * t, high * t], bark = () => CHARRED;
      capsule(at(0), at(.8), .34, .22, bark, 'rough');
      for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed, r = .12; capsule([x + lx * .78 + Math.cos(a) * r, y + ly * .78 + Math.sin(a) * r, high * .76], [x + lx + Math.cos(a) * r * 1.5, y + ly + Math.sin(a) * r * 1.5, high * (.86 + hash(k, seed) * .2)], .09, .03, () => k % 2 ? WOOD : CHARRED); }
      for (let k = 0; k < 3; k++) if (high > 2) { const a = hash(k, seed + 5) * 6.28, t = .4 + hash(k, seed + 6) * .35, [px, py, pz] = at(t), l = .4 + hash(k, seed + 7) * .8; capsule([px, py, pz], [px + Math.cos(a) * l, py + Math.sin(a) * l, pz + .35], .1, .04, bark); }
      for (let k = 0; k < 4; k++) { const a = k * 1.6 + seed; capsule([x, y, .2], [x + Math.cos(a) * .6, y + Math.sin(a) * .6, .02], .15, .05, bark); }
      for (let t = 0; t <= 1; t += .1) castShadow(...at(t), .3);
      block(x - .2, y - .2, x + .2, y + .2, 1);
    });
  }
  function cross(x, y, seed) {
    still([x - .6, y - .6, x + .6, y + .6], 1.6, () => {
      const wood = () => seed % 2 ? WOOD : PLANK, tip = (hash(seed, 3) - .5) * .25;
      for (let a = -.7; a < .7; a += .08) sphere(x + .1, y + a + .5, .02, .26 * Math.sqrt(1 - a * a * 1.8 > 0 ? 1 - a * a * 1.8 : 0) + .05, CLAY[1], 'rough');
      capsule([x, y, 0], [x + tip, y, 1.25], .075, .07, wood, 'solid'); capsule([x - .36 + tip * .7, y + .02, .86], [x + .36 + tip * .7, y + .02, .9], .065, .06, wood, 'solid');
      if (seed % 3 === 0) sphere(x + tip, y, 1.28, .2, [104, 108, 88], 'solid'); // his helmet
      for (let z = .1; z < 1.2; z += .2) castShadow(x, y, z, .12);
    });
  }
  function hulk(x, y, seed) { // an old tank that never got across: heavy cover
    still([x - 2.6, y - 1.8, x + 2.6, y + 1.8], 3, () => {
      for (const s of [-1, 1]) box(x - 2.2, y + s * 1.05 - .32, 0, x + 2.2, y + s * 1.05 + .32, .95, [84, 66, 58], seed + s);
      box(x - 1.9, y - .8, .4, x + 1.8, y + .8, 1.35, RUST, seed + 4); box(x - .9, y - .62, 1.35, x + .7, y + .62, 2.05, [134, 86, 62], seed + 7);
      capsule([x + .7, y, 1.7], [x + 2.3, y + .1, 1.25], .12, .1, () => CHARRED, 'solid');
      for (let k = 0; k < 14; k++) { const a = hash(k, seed) * 6.28, r = 1.5 + hash(k, seed + 1) * 1; sphere(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * .8, .05, .1 + hash(k, seed + 2) * .12, k % 2 ? RUST : CHARRED, 'rough'); }
      shadowBox(x - 2.1, y - 1.3, x + 2.1, y + 1.3, 1.4);
      block(x - 2, y - 1.1, x + 2, y + 1.1, 1, 2);
    });
  }
  function placeTrenches() {
    for (const [n, seg] of HALF_LINES.entries()) if (Math.abs(seg[0] - seg[2]) < .1 && seg[0] < -8) for (const s of [1, -1]) parapet(seg.map(v => v * s), s, n * 11 + (s < 0 ? 5 : 0));
    for (const [x, y] of [[-7.3, -26.4], [-7.3, -9], [-7.4, -4.9], [-7.3, 6.8], [-7.3, 20.6], [-7.3, 26.8], [-3.6, -23.4], [-4, 8], [-4.4, -8.6], [-3.4, 24.4]]) for (const s of [1, -1]) belt(x * s, y * s, (s > 0 ? 0 : Math.PI) + (hash(x * 9, y) - .5) * .35);
    const spots = [];
    for (let k = 0; k < 400 && spots.length < 21; k++) { // most of them where a wood once stood
      const wood = k < 200, x = wood ? 1 + (hash(k, 411) - .5) * 15 : -9 - hash(k, 411) * 23, y = wood ? 24 + (hash(k, 412) - .5) * 17 : (hash(k, 412) - .5) * 62;
      if (edgeOf(x, y) > .93 || toTrench(x, y) < 2.4 || craterList.some(([a, b, r]) => Math.hypot(a - x, b - y) < r) || trenchFlags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 7 : 2.4) || (kind !== 'base' && x - a > 0 && y - b > 0 && x - a < 4 && y - b < 4)) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 2 || Math.hypot(a + x, b + y) < 2)) continue;
      spots.push([x, y]);
    }
    for (const [k, [x, y]] of twice(spots).entries()) stump(x, y, (k >> 1) % 3 ? 2 + hash(k, 5) * 2.2 : 1.1, k * 7);
    for (const [k, [x, y]] of twice([[-26.6, 9.4], [-26.6, 11.4], [-26.6, 13.4], [-28.4, 9.4], [-28.4, 11.4], [-28.4, 13.4], [-30.2, 10.4], [-30.2, 12.4]]).entries()) cross(x, y, k);
    for (const [k, [x, y]] of twice([[-3.4, 5.6]]).entries()) hulk(x, y, k * 9 + 3);
    mapKit.ruins([[[3.2, -27.4, 7, -24.2], STONE, 33]]);
    mapKit.tents([[-32.6, -7.4, -29.6, -4.4], [-28.4, -9.8, -25.4, -6.8]]);
    mapKit.crates([[-17.4, -8, .9], [-16.2, -8.4, .7], [-23.4, 7.4, 1], [-13.2, 24, .9]]);
  }

  /* ---------- the open plain ---------- */
  const STRAW = [[104, 104, 52], [130, 128, 60], [154, 148, 72], [176, 168, 88], [194, 184, 106]], MEADOW = [[74, 94, 50], [96, 118, 56], [120, 138, 64], [144, 156, 76], [168, 176, 94]], DUSTY = [[158, 138, 100], [176, 154, 112], [192, 170, 126], [206, 186, 144]];
  const TRAILS = [[-22, -22, 22, 22], [-22, 19, 22, -19]];
  const plainFlags = [['아군 본부', 'base', 22, 22], ['남쪽 우물터', 'fuel', 26, 0], ['마른 샘', 'manpower', 10, 10], ['서쪽 우물터', 'fuel', 0, 26], ['동쪽 들판', 'victory', 20, -17], ['한가운데', 'victory', 0, 0], ['서쪽 들판', 'victory', -20, 17], ['북쪽 우물터', 'fuel', 0, -26], ['갈림길', 'manpower', -10, -10], ['먼 들판', 'fuel', -26, 0], ['적 본부', 'base', -22, -22]];
  function plainGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), way = mapKit.distanceTo(TRAILS, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .8 + Math.sin((x - y) * .12) * .6;
    if (Math.abs(way - .85) < .28 && noise(x * .7, y * .7 + 3) > .24) { kinds[i] = KIND_BANK; return toneOf(DUSTY, .25 + noise(x * 1.8, y * 1.8) * .55, ix, iy); } // two ruts in the grass
    kinds[i] = KIND_GRASS;
    const swell = Math.sin(x * .16 + y * .3 + noise(x * .07, y * .07 + 4) * 7) * .5 + .5, sun = noise(x * .1 + 8, y * .1) + (noise(x * .6, y * .6) - .5) * .22; // long low swells, and whole stretches gone to straw
    const v = noise(x * .8, y * .8) * .5 + swell * .4 + (fine - .5) * .45 + .06, tones = sun + (bayerAt(ix, iy) - .5) * .09 > .52 ? STRAW : MEADOW;
    return rgb(...tones[clamp(Math.floor(v * 4.6), 0, 4)]);
  }

  MAPS.push(
    { ...dry, name: '진흙 참호선', about: '참호에서 버티고 포탄 구덩이를 딛고 나아가는 소모전', ground: trenchGround, sunk: () => depth, place: placeTrenches, craters: craterList, trees: [0, 1, 2], turf: .06, grass: DEAD, leafTones: [[96, 90, 88], [130, 124, 118], [70, 64, 66]],
      dug: (x, y) => toTrench(x, y) < WIDE - .08 ? 1 : Math.abs(x) < 9.4 ? 2 : 0, deep: (x, y) => clamp((WIDE + .1 - toTrench(x, y)) / .25, 0, 1) * DEEP, fuel: .75, bases: [[-30, 1.6], [30, -1.6]], front: [0, Math.PI], out: [3, 3], points: points(trenchFlags) },
    { ...dry, name: '끝없는 벌판', about: '숨을 곳이 전혀 없는 개활지. 멀리서부터 보이고 전차가 자주 나온다', ground: plainGround, place: () => {}, craters: [], trees: [0, 1, 2], turf: .2, grass: [[78, 96, 50], [106, 122, 58], [134, 142, 68], [162, 160, 84], [188, 182, 106]], leafTones: [[232, 222, 180], [214, 200, 140], [246, 240, 214]],
      sight: 1.3, fuel: 1.6, wheels: .62, spade: 1.8, bases: [[22, 22], [-22, -22]], front: [-Math.PI * .75, Math.PI * .25], out: [3, 3], points: points(plainFlags) },
  );
  Object.assign(mapKit, { stump, belt }); // for maps-high.js
}
