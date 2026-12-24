// Battlefields where the ground itself decides the fight. What height does to a fight is in terrain-more.js (FRONT.high); here is where the hills lie and how they look.
//   the nameless hill   one bare summit between two lower knolls, on a ridge that parts the field. Everybody climbs; whoever sits in the trenches on top shoots down on both knolls
//   swell()             gives low hills to a battlefield that was flat, as the desert
// Everything is turned through the middle: (x, y) also stands at (-x, -y).
'use strict';
{
  const { offMap, hole, homes, ruins, bags, crates, tents, twice, turned, points, distanceTo, rock, stump, belt } = mapKit;
  const even = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k)) / 2; // rough, and the same after half a turn
  const slope = (d, top, foot) => { const t = clamp((d - top) / (foot - top), 0, 1); return t < .2 ? 1 - t * t * 3.125 : t > .8 ? (1 - t) * (1 - t) * 3.125 : 1.125 - t * 1.25; }; // 1 on top, 0 at the foot, an even slope between
  const lean = (t, x, y) => { const a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5); return [a - b, a + b]; }; // how steeply it climbs to the right on the picture, and towards the eye
  function lightOn(c, t, x, y, h, most, ix, iy, brightest = 1.3) { // light falls from the left: a slope that faces it is bright, the far side lies in shade, and the top is paler than the foot
    const [side, near] = lean(t, x, y), k = clamp(1 + side * (side > 0 ? .42 : .8) + near * .32 + (h / most - .35) * .16, .5, brightest), n = (Math.floor(k * 12 + bayerAt(ix, iy) * .8) + .1) / 12; // in steps, like every colour here
    return rgb(Math.min(255, (c & 255) * n), Math.min(255, (c >> 8 & 255) * n), Math.min(255, (c >> 16 & 255) * (n < 1 ? 1 - (1 - n) * .7 : n)));
  }

  /* ---------- the nameless hill ---------- */
  const EARTH = [[84, 66, 54], [112, 88, 66], [140, 112, 80], [166, 138, 100]], DRY = [[92, 82, 48], [120, 106, 58], [148, 130, 72], [174, 154, 90], [198, 180, 112]], SAND = [[142, 116, 84], [166, 138, 102], [186, 160, 122], [206, 184, 146]], PLANKS = [122, 94, 66], BOARDS = [146, 116, 82];
  const PEAK = 4.2, KNOLL = 2.3, DEEP = 1, WIDE = .9; // heights of the summit and the knolls; depth and half the width of a trench
  const RIDGE = [[0, 0, -2, -20], [0, 0, 2, 20]];
  function hillLift(x, y) {
    const off = Math.hypot((x + y) * .6, (x - y) * .707) + (even(x, y, .3, 21) - .5) * 2.4, a = Math.hypot(x + 2, y + 20), b = Math.hypot(x - 2, y - 20), rough = (even(x, y, .34, 47) - .5) * 1.6;
    return Math.max(PEAK * slope(off, 4.6, 15.4), KNOLL * slope(Math.min(a, b) + rough, 3.4, 11), 1.3 * slope(distanceTo(RIDGE, x, y) + rough, 2, 8.5), .9 * slope(Math.min(Math.hypot(x + 16.5, y - 5), Math.hypot(x - 16.5, y + 5)) + rough, 2.6, 7.4));
  }
  const saps = (...list) => list.flatMap(spots => spots.slice(1).map((p, k) => [...spots[k], ...p]));
  const HALF_DUG = [
    ...saps([[-2.4, -5], [-4.2, -2.8], [-4.6, .2], [-3.8, 2.8], [-1.8, 4.6]],        // the fire trench on the summit, facing one's own side of the field
      [[-4.6, .2], [-7, 1.6], [-8.6, .4], [-11, 2.2]],                             // the way up to it
      [[-5.4, -22.4], [-5.8, -19.8], [-4.6, -17.2]], [[-2.8, 17], [-2.6, 20.2], [-.8, 22.8]]), // on the knolls
  ];
  const DUG = [...HALF_DUG, ...HALF_DUG.map(l => l.map(v => -v))];
  const BINS = Array.from({ length: 81 }, (_, k) => DUG.filter(([a, , c]) => Math.min(a, c) - 3 < k - 39 && Math.max(a, c) + 3 > k - 40)); // by x, because every pixel asks
  const toDug = (x, y) => Math.min(9, distanceTo(BINS[clamp(Math.floor(x) + 40, 0, 80)], x, y));
  const deepAt = (x, y) => clamp((WIDE + .1 - toDug(x, y)) / .25, 0, 1) * DEEP;
  const PATHS = twice([[-28, 4, -20, 4.6], [-20, 4.6, -14, 3], [-28, 4, -19, -9], [-19, -9, -18, -17], [-28, 4, -22, 13], [-22, 13, -17, 20], [-18, -17, -8, -21], [-17, 20, -5, 20.6]]).map(([a, b, c, d], k) => k % 2 ? [a, b, -c, -d] : [a, b, c, d]);
  const hillHoles = () => { // the summit has been shelled for months, the foot of the hill less
    const out = [];
    for (let k = 0; k < 700 && out.length < 46; k++) {
      const high = k < 380, a = hash(k, 501) * 6.283, d = high ? 6.4 + hash(k, 502) * 9 : 15 + hash(k, 502) * 18, x = Math.cos(a) * d, y = Math.sin(a) * d * (high ? 1 : 1.05), r = .95 + hash(k, 503) ** 2 * .9;
      if (edgeOf(x, y) > .93 || toDug(x, y) < WIDE + r + .4 || Math.hypot(2 * x, 2 * y) < r * 2 + .4 || hillFlags.some(([, kind, p, q]) => Math.hypot(p - x, q - y) < (kind === 'base' ? 6 : r + 1.4))) continue;
      if (out.some(([p, q, s]) => Math.hypot(p - x, q - y) < s + r + .3 || Math.hypot(p + x, q + y) < s + r + .3)) continue;
      out.push([x, y, r], [-x, -y, r]);
    }
    return out;
  };
  const hillFlags = [['아군 본부', 'base', 28, -4], ['포병 진지', 'fuel', 18, 17], ['전초 고지', 'manpower', 16.5, -5], ['보급소', 'fuel', 17, -20], ['남쪽 능선', 'victory', 2, 20], ['무명 고지', 'victory', 0, 0], ['북쪽 능선', 'victory', -2, -20], ['적 보급소', 'fuel', -17, 20], ['적 전초 고지', 'manpower', -16.5, 5], ['적 포병 진지', 'fuel', -18, -17], ['적 본부', 'base', -28, 4]];
  const holes = hillHoles(), shown = { lift: (x, y) => Math.max(0, hillLift(x, y) - deepAt(x, y)) }; // shown: with the trenches cut into it
  let up = 0;
  function hillGround(x0, y0, ix, iy, i) {
    const c = hillTone(x0, y0, ix, iy, i), bare = heightsOf(hill), x = x0 + up * 1.2247, y = y0 + up * 1.2247;
    return c && lightOn(c, bare, x, y, up, PEAK, ix, iy);
  }
  function hillTone(x0, y0, ix, iy, i) {
    const t = heightsOf(shown), bare = heightsOf(hill), [x, y, h] = hitGround(t, PEAK + .1, x0, y0);
    up = h;
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), top = heightIn(bare, x, y), low = top - h, off = toDug(x, y);
    kinds[i] = KIND_BANK;
    if (off < WIDE + .1 && low > .12) { // the walls are held up by boards, the floor is laid with them
      const a = (x - y) * .7071;
      if (low < DEEP - .12) return (a * .8 + 50) % 1 < .11 ? rampOf(PLANKS)[clamp(Math.round(3.4 - low * 1.6), 0, 4)] : rampOf(PLANKS)[clamp(Math.round(2.6 - low * 1.5 - (low * 4.4 % 1 < .22 ? 1 : 0)), 0, 4)];
      return off < .5 ? rampOf(BOARDS)[Math.abs((x + y) * 2.6 % 1) < .24 ? 0 : fine > .85 ? 1 : 2] : toneOf(EARTH, .05 + noise(x * 2, y * 2) * .35, ix, iy);
    }
    if (off < 1.7 + (noise(x * 1.3, y * 1.3) - .5) * .7) return toneOf(SAND, .3 + (noise(x * 2.1, y * 2.1) - .5) * .7 + (1.5 - off) * .3, ix, iy); // what was dug out
    const pit = hole(holes, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const way = distanceTo(PATHS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.1) { kinds[i] = KIND_ROAD; return toneOf(SAND, .3 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .55) < .16 ? .25 : 0), ix, iy); }
    const step = (top + (noise(x * .5, y * .5) - .5) * .16) / .55 % 1, ledge = top > .3 && top < PEAK - .12 && step < .16 ? -.3 : top > .3 && step > .84 ? .16 : 0; // the slope is worn into steps, which also shows how high it is
    const worn = noise(x * .3 + 5, y * .3) + (noise(x * 1.5, y * 1.5) - .5) * .3 + top / PEAK * .5;
    if (worn < .74) { kinds[i] = KIND_GRASS; return rgb(...DRY[clamp(Math.floor((noise(x * .9, y * .9) * .75 + noise(x * .16 + 5, y * .16) * .3 + (fine - .5) * .5 + .02 + ledge) * 4.2 + .3), 0, 4)]); }
    return toneOf(EARTH, .16 + noise(x * 1.4, y * 1.4) * .5 + (fine - .5) * .25 + ledge + top / PEAK * .16, ix, iy);
  }
  function placeHill() {
    homes([[[-26.6, 12.4, -22.4, 16], [3.4, 3.4], [SLATE, TILE], [STONE, PLASTER]], [[-25.4, -16.6, -21.2, -13], [3.4, 3.4], [TILE], [PLASTER, STONE]]]);
    ruins([[[-13.4, 24.4, -9.4, 27.8], STONE, 53], [[-14.6, -26.4, -10.8, -23], STONE, 77]]);
    bags([[-9.6, -4.6, true, 4, -1], [-8.8, 6.8, true, 4, -1], [-12.8, 8.4, true, 4, 1], [-12.4, -.8, true, 3, 1], [-19.4, 2, true, 4, 1], [-15, -13.6, false, 4, 1], [-14, 17.2, true, 4, 1], [-8.4, -15.8, true, 4, -1], [-7, 23.6, true, 4, -1], [-21, 8.8, false, 4, 1]]);
    crates([[-19.8, -19.6, 1.1], [-21, -18.4, .9], [-19.4, 22, 1.1], [-20.4, 20.6, .9], [-24.6, 7.6, 1], [-18.4, 7.4, .9]]);
    tents([[29.6, -9.4, 32.6, -6.4], [28.6, .6, 31.6, 3.6]]);
    for (const [x, y, r] of twice([[-1.6, -8.8, .9], [-6.6, -9.4, .8], [-3.4, 9.6, .9], [-10.4, 12, .8], [-13.6, -7.4, .9], [-4.6, -25.6, .8], [-9.6, 17.6, .7]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0), false);
    for (const [x, y] of [[-12.6, 4.8], [-11.8, -4.4], [-9.8, 19.4], [-10.6, -18.2]]) for (const s of [1, -1]) belt(x * s, y * s, (s > 0 ? 0 : Math.PI) + (hash(x * 9, y) - .5) * .3);
    const spots = [];
    for (let k = 0; k < 500 && spots.length < 24; k++) {
      const x = -2 - hash(k, 511) * 29, y = (hash(k, 512) - .5) * 62;
      if (edgeOf(x, y) > .92 || toDug(x, y) < 2.2 || distanceTo(PATHS, x, y) < 2 || holes.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + .3) || hillFlags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 6.5 : 2.6)) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 3.4) || things.some(t => x > t.rect[0] - 1.2 && x < t.rect[2] + 1.2 && y > t.rect[1] - 1.2 && y < t.rect[3] + 1.2)) continue;
      spots.push([x, y]);
    }
    for (const [k, [x, y]] of twice(spots).entries()) stump(x, y, (k >> 1) % 3 ? 1.8 + hash(k >> 1, 5) * 2 : 1, k * 7);
  }
  const hill = {
    wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], trees: [0, 1, 2], out: [3, 3],
    name: '무명 고지', about: '포탄에 벗겨진 산꼭대기 참호를 두고 오르내리며 싸우는 고지전', hint: '높은 곳에 선 쪽이 더 멀리 보고, 더 멀리 쏘고, 더 잘 맞힙니다. 오르막에서는 느려지니 박격포와 연막으로 먼저 길을 여세요',
    ground: hillGround, place: placeHill, high: true, lift: hillLift, most: PEAK + .1, sunk: () => -up, dug: (x, y) => toDug(x, y) < WIDE - .08 ? 1 : 0, deep: deepAt, craters: holes, turf: .07, grass: DRY, leafTones: [[196, 178, 130], [168, 148, 104], [212, 198, 156]], roof: '#8a6a4a', song: 16,
    bases: [[28, -4], [-28, 4]], front: [Math.PI - .14, -.14], points: points(hillFlags),
  };
  MAPS.push(hill);

  /* ---------- low hills for a battlefield that was flat ---------- */
  function swell(m, lift, most, look) { // look(x, y, height) may paint the hill itself; 0: the ground of that map, lit by the slope
    const flat = m.ground;
    let rise = 0;
    Object.assign(m, { high: true, lift, most, sunk: () => -rise, ground(x0, y0, ix, iy, i) {
      const t = heightsOf(m), [x, y, h] = hitGround(t, most, x0, y0);
      rise = h;
      const c = flat(x, y, ix, iy, i);
      return !c || !(h > 0 || Math.max(heightIn(t, x + .5, y), heightIn(t, x - .5, y), heightIn(t, x, y + .5), heightIn(t, x, y - .5)) > 0) ? c : lightOn(look(x, y, h, ix, iy, i) || c, t, x, y, h, most, ix, iy, 1.1);
    } });
  }
  const desert = MAPS.find(m => m.name === '사막 오아시스'), OCHRE = [[158, 120, 84], [180, 140, 98], [200, 160, 116], [218, 182, 136]], [[px, py]] = desert.points.filter(p => p.kind === 'victory' && (p.x || p.y)).map(p => [p.x, p.y]);
  const HOMES = [[7, 17, 11.4, 20.8], [3.4, -28.4, 8, -24.8]].flatMap(r => [r, turned(r)]);
  const dune = (x, y) => 1.7 * slope(Math.min(Math.hypot(x - px, y - py), Math.hypot(x + px, y + py)) + (even(x, y, .4, 31) - .5) * 1.4, 3, 8.4) * Math.min(1, ...HOMES.map(([a, b, c, d]) => Math.max(0, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d)) - .5) / 3.4)); // level ground under the houses beside them
  swell(desert, dune, 1.8, (x, y, h, ix, iy, i) => kinds[i] === KIND_BANK && h > .25 && (noise(x * .7, y * .7) + h * .12 > .62 || (h + (noise(x, y) - .5) * .2) % .6 < .09) ? toneOf(OCHRE, .2 + noise(x * 1.9, y * 1.9) * .6, ix, iy) : 0); // the two rocky hills that its stars are named after
}
