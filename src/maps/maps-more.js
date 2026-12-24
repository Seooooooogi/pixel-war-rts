// Three more battlefields: a desert oasis, autumn hedgerows and a harbour with two canals. Same rules as maps.js, whose helpers they use (mapKit).
// Each half of the lists below is mirrored through the middle (x, y becomes -x, -y).
// air: what drifts over the field. lane(x, y): how far down the canal, and how far off its middle.
// flow(x, y): which way the open water runs there, in world units a second; [0, 0] for a pond. chart.wet() tells where there is open water at all.
'use strict';
{
  const { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, turned, still, soft, points, distanceTo, bakeSet } = mapKit;
  const dry = { bridge: () => false, streaks: () => ({ list: [] }) };
  const pale = (c, k) => c.map(v => v * k);

  /* ---------- the oasis: open sand, two ponds with palms, flat mud houses ---------- */
  const DUNE = [[172, 136, 96], [196, 160, 112], [212, 180, 130], [226, 198, 150]], BEATEN = [[166, 138, 106], [186, 158, 122], [202, 176, 140], [216, 194, 158]];
  const MUD = [206, 168, 122], CLAY = [220, 190, 148], SANDSTONE = [196, 160, 118];
  const pond = (x, y) => Math.min(Math.hypot((x + 4.6) / 6, (y + 9.4) / 3.7), Math.hypot((x - 4.6) / 6, (y - 9.4) / 3.7)) + (noise(Math.abs(x) * .7 + 3, Math.abs(y) * .7) - .5) * .3;
  const CARAVAN = twice([[-26, 4, -13, 5.4], [-13, 5.4, 0, 0], [-26, 4, -16, -10], [-16, -10, -3, -21], [-26, 4, -16, 20.4], [-16, 20.4, 3, 21]]).map(mirrorEnds);
  const desertHoles = twice([[-9, 1.4, 1.4], [-20, -3.4, 1.4], [-10.4, -15.4, 1.6], [-8, 16.4, 1.6], [-22, 13, 1.4], [-3.6, 26.6, 1.5], [-27, -14, 1.5], [-12, -27, 1.5]]);
  function mirrorEnds([a, b, c, d], k) { return k % 2 ? [a, b, -c, -d] : [a, b, c, d]; } // twice() turns only the first end of a line
  function desertGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), p = pond(x, y);
    if (p < 1) { kinds[i] = KIND_WATER; return toneOf(WATER_TONES, .1 + p * p * .6 + (noise(x * .6, y * .6) - .5) * .3, ix, iy); }
    if (p < 1.13) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, .1 + noise(x * 3, y * 3) * .5, ix, iy); }
    const pit = hole(desertHoles, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const track = distanceTo(CARAVAN, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (track < 1.2) { kinds[i] = KIND_ROAD; return toneOf(BEATEN, .45 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(track - .6) < .16 ? .28 : 0) + (fine > .95 ? .25 : 0), ix, iy); }
    if (p + (noise(x * .9, y * .9) - .5) * .5 < 1.55) { // green only where the water reaches
      kinds[i] = KIND_GRASS;
      return rgb(...GRASS[clamp(Math.floor((noise(x * .9, y * .9) * .9 + (fine - .5) * .5 + (p - 1.1) * .6) * 4.2), 0, 4)]);
    }
    kinds[i] = KIND_BANK;
    const ripple = Math.sin(x * 2.1 + y * 3.4 + noise(x * .35, y * .35) * 9);
    return toneOf(DUNE, .42 + noise(x * .17 + 6, y * .17) * .55 - .12 + ripple * .1 + (fine - .5) * .14, ix, iy);
  }
  function mudHouse(x0, y0, x1, y1, z1, c, hurt) { // flat roof behind a low parapet; the openings sit where garrison.js expects windows
    const wall = (a, z, base) => rampOf(c)[clamp(base + (noise(a * .8 + x0, z * .9) > .7 ? -1 : 0) + (z < .3 ? -1 : 0) - (hurt && noise(a * .9 + 5, z * .9 + x0) > .6 ? 1 : 0), 0, 4)], high = z1 + .45;
    const top = a => hurt ? high - Math.max(0, noise(a * .7 + x0, 7) - .45) * z1 * 1.2 : high, gone = (x, y) => hurt && noise(x * .75 + 3, y * .75 + 11) > .56;
    for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = top(a); z <= h; z += STEP) plot(a, y1, z, wall(a, z, 3));
    for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = top(a + 40); z <= h; z += STEP) plot(x1, a, z, wall(a, z, 2));
    if (hurt) for (let a = 0; a <= 1; a += .01) for (let z = 0; z <= z1; z += STEP) { plot(lerp(x0, x1, a), y1 - .3, z, rampOf(DARK)[1]); plot(x1 - .3, lerp(y0, y1, a), z, rampOf(DARK)[1]); }
    for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .04) {
      const rim = Math.min(x - x0, x1 - x, y - y0, y1 - y) < .3;
      if (rim && !hurt) plot(x, y, high, rampOf(c)[4]);
      plot(x, y, z1, gone(x, y) ? rampOf(DARK)[noise(x, y) > .5 ? 1 : 0] : rampOf(c)[noise(x * 1.7, y * 1.7) > .62 ? 2 : 3]);
    }
    if (!hurt) { for (let a = x0; a <= x1; a += STEP) for (let z = z1; z <= high; z += STEP) plot(a, y0 + .3, z, rampOf(c)[2]); for (let a = y0; a <= y1; a += STEP) for (let z = z1; z <= high; z += STEP) plot(x0 + .3, a, z, rampOf(c)[1]); }
    const n = Math.max(2, Math.floor((x1 - x0) / 1.7)), yc = (y0 + y1) / 2;
    for (let k = 0; k < n; k++) {
      const cx = lerp(x0, x1, (k + .5) / n);
      if (k === (n >> 1)) opening('y', cx, y1, 0, 2.3, .48); else opening('y', cx, y1, 1.3, 2.2, .3);
      if (z1 > 4) opening('y', cx, y1, 3.6, 4.5, .3);
      for (let r = 0; r < .5 && !hurt; r += STEP) for (const h of [0, .08]) plot(lerp(x0, x1, (k + .15) / n), y1 + r, z1 - .35 + h, rampOf(WOOD)[2]); // beam ends
    }
    opening('x', yc, x1, 1.3, 2.2, .3); if (z1 > 4) opening('x', yc, x1, 3.6, 4.5, .3);
    if (hurt) for (let k = 0; k < 26; k++) { const front = k % 2, x = front ? lerp(x0, x1, hash(k, x0)) : x1 + .2 + hash(k, 3) * .9, y = front ? y1 + .2 + hash(k, 4) * .9 : lerp(y0, y1, hash(k, y0)), r = .1 + hash(k, 5) * .24; sphere(x, y, r * .5, r, c, 'rough'); castShadow(x, y, r * .5, r); }
    shadowBox(x0, y0, x1, y1, high);
    block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function mudHouses(list) {
    for (const [rect, tall] of list) [rect, turned(rect)].forEach((r, k) => {
      const c = hash(r[0], r[1]) > .5 ? MUD : CLAY;
      building(r, tall[k] + 2, 650, stage => stage < 2 ? mudHouse(...r, tall[k], c, stage === 1) : ruin(...r, c, r[0] + 50, .5, 90), '건물');
    });
  }
  function boulder(x, y, r, seed, c) { // heavy cover that stays
    still([x - r - .4, y - r - .4, x + r + .4, y + r + .4], 2, () => {
      for (let k = 0; k < 5; k++) { const a = k * 1.3 + seed, d = k ? r * .55 : 0, s = k ? r * .62 : r * .9, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; sphere(px, py, s * .5, s, k % 2 ? c : pale(c, .9), 'rough'); castShadow(px, py, s * .5, s); }
      block(x - r * .7, y - r * .7, x + r * .7, y + r * .7, 1, 2);
    });
  }
  function placeDesert() {
    mudHouses([
      [[-21.6, 7.6, -17, 11.4], [3, 4.8]], [[-19.4, -2, -14.6, 1.8], [3, 3]], [[-13.8, 9.8, -9.8, 13.2], [3, 3]], [[-22.6, -15.6, -18, -11.8], [4.8, 3]], [[-11.4, -20.8, -7, -17], [4.8, 3]],
      [[-11.6, 22.8, -6.8, 26.4], [3, 4.8]], [[3.4, -28.4, 8, -24.8], [4.8, 3]],
    ]);
    ruins([[[-22.4, 21.6, -18.2, 25.4], MUD, 37]]);
    walls([[-13.4, -12.6, -12.95, -7.6], [-7.4, 19, -2, 19.45], [-23.4, -6, -18.6, -5.55], [-11, 15.4, -6.6, 15.85], [-6.8, -26.2, -6.35, -21.8]]);
    bags([[-3.6, 2.8, false, 5, 1], [-9.8, 6.4, false, 5, 1], [-6.6, -19, false, 4, 1], [-1, 18, true, 4, 1], [7.6, 23, false, 4, 1], [-12, -5.6, true, 4, 1], [-13, 18.6, false, 4, 1], [-1.8, -17.6, true, 4, 1]]);
    crates([[-16.4, 12.4, 1], [-14.4, 2.6, .9], [-23.4, 1.2, 1], [-5.6, 27, 1], [-17, -14.6, .9], [-12.6, 4, .8]]);
    tents([[-33, 5.6, -30, 8.6], [-32.8, -1.6, -29.8, 1.4]]);
    for (const [x, y, r] of twice([[-2.4, -4.2, .8], [-8.8, -3.6, .9], [2.6, -13, .8], [1.4, 25, .9], [-14.4, 14.4, .8], [-25.4, -9, 1], [-15.4, -24.6, 1.1], [-27.4, 15, 1], [-20.6, 16, .8], [12.2, -17, .9], [-1, 29.4, 1]])) boulder(x, y, r, Math.abs(x) + (x < 0 ? 2 : 0), SANDSTONE);
    plant(twice([[-11.4, -10.6], [-9.8, -14], [-3.4, -14.6], [1.4, -11.6], [2.6, -8.4], [-10.8, -7.2], [-24.4, 9.6], [-15.6, 14.8], [-13.4, -16.8], [-24.6, 18.4], [-30, 12.4], [-15, 28.4], [-2.6, -29.6], [-28.6, -8.6], [-22.4, -22.4], [-17.8, 4.4]]));
  }
  function palm(x, y, scale, count, seed) { // a leaning trunk and a crown of drooping fronds
    const lean = hash(seed, 1) - .3, at = t => [x + lean * t * t * 1.3 * scale, y - lean * t * t * .5 * scale, t * 5.2 * scale];
    for (let k = 0; k < 6; k++) capsule(at(k / 6), at((k + 1) / 6), (.27 - k * .02) * scale, (.24 - k * .02) * scale, () => k % 2 ? [132, 106, 78] : [112, 88, 64], 'rough');
    const [tx, ty, tz] = at(1), fronds = 11, per = Math.round(count / fronds);
    for (let f = 0; f < fronds; f++) for (let n = 0; n < per; n++) {
      const k = f * per + n + seed, t = (n + .5) / per, a = f / fronds * 6.283 + hash(f, seed) * .4, long = 2.5 * scale * (.85 + hash(f, seed + 1) * .3), side = (n % 3 - 1) * .24 * Math.sin(t * 3.1) * scale;
      const lx = tx - x + Math.cos(a) * long * t - Math.sin(a) * side, ly = ty - y + Math.sin(a) * long * t + Math.cos(a) * side, lz = tz + (Math.sin(t * 2.6) * .95 - t * t * 1.9) * scale;
      capture = [];
      sphere(x + lx, y + ly, lz, (.2 - t * .08) * scale, [[62, 90, 54], [98, 126, 62], [142, 158, 84]][(hash(k, 10) * 1.6 + (1 - t) * .9 + Math.max(0, n % 3 - 1) * .4) | 0] || [142, 158, 84], 'rough');
      leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .3 * scale, pixels: capture });
      capture = null;
    }
  }

  /* ---------- the hedgerows: small autumn fields between hedges nobody can see over ---------- */
  const FALL = [[78, 72, 42], [112, 100, 48], [144, 126, 58], [172, 148, 70], [202, 174, 90]], RUST = [[118, 62, 40], [170, 92, 46], [208, 134, 58]], GOLD = [[128, 98, 40], [186, 146, 56], [222, 188, 88]], OLIVE = [[78, 78, 44], [122, 116, 58], [168, 152, 80]];
  const STUBBLE = twice([[11, -14, 15.4, 3], [-26, -17, -17, -10], [-6, 11, 5.6, 17.6]]).map(boxed), PLOUGH = twice([[18.6, 5, 30, 14], [13.6, -29, 25, -23], [-18, 1, -10, 8]]).map(boxed);
  const FARMWAYS = twice([[22, 24, 12, 13], [12, 13, 0, 0], [22, 24, 24, 5], [24, 5, 20, -18], [22, 24, 3, 25], [3, 25, -20, 18]]).map(mirrorEnds);
  const fallHoles = twice([[6, -4.6, 1.4], [16, 9, 1.4], [23, -11, 1.5], [-13, 21.6, 1.5], [9, 21.4, 1.3], [-4.6, 15, 1.4], [27, 17, 1.3]]);
  function boxed([a, b, c, d], k) { return k % 2 ? [-c, -d, a, b] : [a, b, c, d]; }
  const within = (list, x, y) => list.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  function fallGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(fallHoles, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const way = distanceTo(FARMWAYS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.2) { kinds[i] = KIND_ROAD; return toneOf(ROAD_TONES, .22 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .22 : 0) + (fine > .96 ? .3 : 0), ix, iy); }
    if (fine > .972) { kinds[i] = KIND_GRASS; return rgb(...(hash(iy, ix) > .5 ? RUST : GOLD)[1 + (hash(ix, iy * 3) > .5)]); } // fallen leaves
    if (within(STUBBLE, x, y)) { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((y + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
    if (within(PLOUGH, x, y)) { kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .5 + (noise(x * .8, y * .8) - .5) * .4 + Math.sin(x * 5.2) * .26, ix, iy); }
    kinds[i] = KIND_GRASS;
    return rgb(...FALL[clamp(Math.floor((noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * .4 + (fine - .5) * .5 - .06) * 4.2), 0, 4)]);
  }
  function tallHedge(x0, y0, x1, y1, seed) { // on a bank of earth, higher than a man: no sight and no shot through it
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len * 9);
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t), z = hash(k, seed + 3) * 2.5, wide = .95 - z * .16, px = x + (hash(k, seed) - .5) * wide, py = y + (hash(k, seed + 1) - .5) * wide;
      const tone = hash(k, seed + 4) + z * .16, tint = noise(x * .5 + 30, y * .5) > .55 ? RUST : noise(x * .4, y * .4 + 9) > .52 ? GOLD : OLIVE;
      if (k % 3 === 0) sphere(px, py, .1, .34, [112, 90, 66], 'rough');
      sphere(px, py, z + .2, .3 + hash(k, seed + 2) * .26, tint[tone > 1.02 ? 2 : tone > .5 ? 1 : 0], 'rough');
      castShadow(px, py, z + .2, .45);
    }
    for (let k = 0, m = Math.ceil(len * 5); k <= m; k++) { const x = lerp(x0, x1, k / m), y = lerp(y0, y1, k / m); block(x - .2, y - .2, x + .2, y + .2, 2, 1); }
  }
  function bocage(list) { // in short pieces: a tank or a shell opens a way, and a view
    list.forEach(([x0, y0, x1, y1], n) => {
      const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (const s of [1, -1]) for (let k = 0; k < count; k++) {
        const a = s * lerp(x0, x1, k / count), b = s * lerp(y0, y1, k / count), c = s * lerp(x0, x1, (k + 1) / count), d = s * lerp(y0, y1, (k + 1) / count), seed = n * 37 + k * 7 + (s < 0 ? 500 : 0);
        soft('hedge', [Math.min(a, c) - 1, Math.min(b, d) - 1, Math.max(a, c) + 1, Math.max(b, d) + 1], 3.2, stage => stage ? flattened(a, b, c, d, seed, OLIVE[0], RUST[1]) : tallHedge(a, b, c, d, seed));
      }
    });
  }
  function placeFall() {
    homes([
      [[11, -7.4, 15.4, -3.8], [3.4, 5.4], [TILE, SLATE], [STONE, PLASTER]], [[7.8, 18.4, 12.2, 22], [3.4, 5.4], [TILE], [PLASTER, STONE]], [[24.4, -21, 28.8, -17.2], [5.2, 3.4], [SLATE, TILE], [STONE]],
      [[-2.6, 20.4, 1.8, 24], [3.4, 5.4], [TILE, SLATE], [STONE, PLASTER]], [[26.6, .6, 31, 4.4], [3.6, 3.6], [TILE], [PLASTER, STONE]],
    ]);
    ruins([[[11, -21.4, 14.8, -17.8], STONE, 71]]);
    bocage([[-7, 9.4, 1, 9.4], [5.6, 9.6, 9, 9.6], [9.4, -7.4, 9.4, 1.4], [16.6, -14, 16.6, -4], [16.6, .4, 16.6, 11], [18, -13.6, 27, -13.6], [6.6, 11, 6.6, 18.6], [-12, 10.4, -12, 17], [-24, 11.6, -15.4, 11.6], [-14.6, 23.8, -5, 23.8], [27, -9, 27, -2], [19.4, 9.8, 27.6, 9.8], [9, 28.4, 9, 32], [-26.6, 19, -26.6, 25]]);
    walls([[2.6, 14.4, 5, 14.85], [21.6, .6, 22.05, 4.4], [-18.4, 14, -14.8, 14.45]]);
    bags([[2.6, 3.6, true, 4, 1], [3.6, -2.4, false, 4, 1], [22.8, -15.4, true, 4, 1], [-16.6, 18.4, false, 4, 1], [13.8, 9.4, true, 4, 1], [20.8, 7.6, true, 4, 1], [-1.4, 27, false, 4, 1]]);
    rows('fence', [[18, -26, 24, -26], [-27, 15, -23, 15]], 3);
    crates([[11, 6, 1], [21, 15.4, .9], [23.2, -20.6, .9], [-3.8, 21.4, 1], [25.4, 1.6, .9]]);
    for (const [x, y] of twice([[12.6, -10], [14, -1.4], [-2, 13.4], [2.6, 12.4], [-21.4, -13.6], [-19.4, -11.8]])) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
    tents([[22.4, 28.4, 25.4, 31.2], [27.4, 23.6, 30.4, 26.4]]);
    plant(twice([[8.6, -10.4], [13.4, 5.6], [18.8, -8.6], [28.6, -7], [31, 10], [30.4, 15.6], [15.4, 21.6], [15.6, 29.6], [5.4, 30.4], [-7, 27.6], [-13.6, 29], [-17, 25.4], [-22.6, 27], [-23.4, 9], [-14, 5], [-9.6, 12.6], [29.4, -23.6], [21.4, -30], [8.2, -23.4], [11.4, -30.4], [-31, 13]]));
  }
  function autumnTree(x, y, scale, count, seed) { // the usual tree with its leaves turned
    growTree(x, y, scale, count, seed);
    const tint = [RUST, GOLD, RUST][Math.floor(seed / 700) % 3], change = new Map([LEAF_DEEP, LEAF_MID, LEAF_SILVER].flatMap((c, n) => rampOf(c).map((v, k) => [v, rampOf(tint[n])[k]])));
    for (const leaf of leaves) for (let n = 3; n < leaf.pixels.length; n += 4) leaf.pixels[n] = change.get(leaf.pixels[n]) ?? leaf.pixels[n];
  }

  /* ---------- the harbour: two canals with three bridges each, warehouses, and all the flags on the strip between ---------- */
  const QUAY = [[116, 108, 108], [138, 130, 126], [158, 148, 140], [176, 166, 154]], SETT = [[92, 88, 96], [112, 107, 111], [131, 125, 124], [149, 142, 137]], CANAL = [[30, 76, 92], [38, 94, 106], [54, 116, 124], [84, 144, 146]];
  const BRICK = [176, 100, 78], OLDBRICK = [150, 92, 80], RUSTY = [142, 84, 62], HULLS = [[62, 84, 104], [126, 62, 52]];
  const eastX = y => 9.8 + Math.sin(y * .1) * 1.1, canalOff = (x, y) => x > 0 ? x - eastX(y) : -x - eastX(-y); // how far from the middle of the nearer canal, outwards positive
  const CROSSINGS = [-15, 2, 19], WIDE = 2.3, SPAN = 2.4; // on the west canal; mirrored on the east
  const crossing = (x, y) => Math.abs(canalOff(x, y)) < WIDE + 1.4 && CROSSINGS.some(b => Math.abs((x > 0 ? -y : y) - b) < SPAN);
  const portHoles = twice([[-3.4, 4.4, 1.3], [-14, -6, 1.4], [-21, 5, 1.5], [3.6, -17, 1.3], [-24.6, -21, 1.6], [-16.4, 17.4, 1.3], [-4, 25.6, 1.4], [-26, 17, 1.4]]);
  function portGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), off = Math.abs(canalOff(x, y));
    kinds[i] = KIND_ROAD;
    if (crossing(x, y)) return rampOf(STONE)[Math.floor((x + 40) * 1.5) % 2 ? 3 : fine > .9 ? 2 : 4];
    if (off < WIDE) { kinds[i] = KIND_WATER; return toneOf(CANAL, .12 + (off / WIDE) ** 2 * .35 + (noise(x * .6, y * .3) - .5) * .4, ix, iy); }
    if (off < WIDE + .55) return rampOf(STONE)[off < WIDE + .12 ? 1 : Math.floor(y * 1.1) !== Math.floor((y + .08) * 1.1) ? 2 : 4]; // the kerb of the quay
    const pit = hole(portHoles, x, y, ix, iy);
    if (pit) return pit;
    const rail = Math.abs(Math.abs(x) - 22.4); // a goods line along each shore
    if (rail < 1.15 && Math.abs(y) < 33) {
      if (Math.abs(rail - .6) < .07) return rampOf(SLATE)[4];
      if ((y + 40) * 1.4 % 1 < .42) return rampOf(WOOD)[1 + (fine > .6)];
      return toneOf(SOIL_TONES, .5 + noise(x * 3, y * 3) * .4, ix, iy);
    }
    if (off < 4.4) { // big slabs by the water
      const joint = Math.min(x * .7 - Math.floor(x * .7), y * .7 - Math.floor(y * .7)) < .08;
      return toneOf(QUAY, .5 + (hash(Math.floor(x * .7), Math.floor(y * .7)) - .5) * .45 - (joint ? .3 : 0), ix, iy);
    }
    const worn = noise(x * .24 + 3, y * .24 + 8) + (noise(x * 1.5, y * 1.5) - .5) * .25;
    if (worn > .62) { kinds[i] = KIND_GRASS; return rgb(...GRASS[clamp(Math.floor((noise(x * .9, y * .9) * .9 + (fine - .5) * .5) * 4.2), 0, 3)]); }
    if (worn > .42 || Math.abs(x) > 25) { kinds[i] = KIND_BANK; return toneOf(ROAD_TONES, .15 + noise(x * 1.6, y * 1.6) * .55, ix, iy); }
    const row = Math.floor(x * 1.9), stone = Math.floor(y * 1.9 + row % 2 * .5);
    return toneOf(SETT, .48 + (hash(stone, row) - .5) * .55 - (x * 1.9 - row < .16 ? .2 : 0), ix, iy);
  }
  function crane(x, y, side) { // a dockside crane; its foot is heavy cover
    still([x - 5, y - 2, x + 5, y + 2], 9.5, () => {
      const iron = () => RUSTY, beam = (a, b, r = .1) => { capsule(a, b, r, r, iron); for (let t = 0; t <= 1; t += .1) castShadow(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), .16); };
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam([x + i * .9, y + j * .9, 0], [x + i * .45, y + j * .45, 5.4], .13);
      for (let z = 1; z < 5; z += 1.4) for (const j of [-1, 1]) { const w = .9 - z * .083, v = .9 - (z + 1.3) * .083; beam([x - w, y + j * w, z], [x + v, y + j * v, z + 1.3], .06); beam([x + w * j, y - w, z], [x + v * j, y + v, z + 1.3], .06); }
      box(x - .9, y - .9, 5.3, x + .9, y + .9, 6.9, RUSTY, x);
      beam([x, y, 6.6], [x + side * 4.4, y, 8.9], .12); beam([x, y, 5.8], [x + side * 4.4, y, 8.7], .08);
      for (let z = 4.2; z < 8.7; z += .06) plot(x + side * 4.4, y, z, rampOf(DARK)[1]);
      box(x + side * 4.4 - .4, y - .4, 3.4, x + side * 4.4 + .4, y + .4, 4.2, WOOD, 3);
      block(x - 1, y - 1, x + 1, y + 1, 1, 2);
    });
  }
  function barge(y, k) { // moored in the west canal at y, and its twin in the east
    for (const s of [1, -1]) {
      const cx = -eastX(-y) * s, cy = y * s, c = HULLS[(k + (s < 0)) % 2];
      still([cx - 1.4, cy - 3.6, cx + 1.4, cy + 3.6], 2.6, () => {
        for (let a = -3.2; a <= 3.2; a += .04) { const w = 1.05 * Math.min(1, (3.4 - Math.abs(a)) * 1.1); for (let z = 0; z <= .7; z += .05) { plot(cx + w, cy + a, z, rampOf(c)[z > .55 ? 4 : z < .15 ? 0 : 2]); } for (let u = -w; u <= w; u += .04) { plot(cx + u, cy + a, .62, rampOf(WOOD)[Math.abs(u) > w - .12 ? 4 : Math.floor((a + 9) * 2.4) % 2 ? 2 : 1]); if (a > 3 || Math.abs(a) > 2.4) plot(cx + u, cy + a, .3, rampOf(c)[3]); } }
        box(cx - .7, cy + 1.2, .6, cx + .7, cy + 2.5, 1.9, PLASTER, k); box(cx - .7, cy - 2, .6, cx + .1, cy - 1.1, 1.3, WOOD, k + 4); box(cx - .3, cy - .8, .6, cx + .6, cy + .1, 1.4, WOOD, k + 8);
        shadowBox(cx - .9, cy - 2.8, cx + .9, cy + 2.8, .8);
      });
    }
  }
  function placePort() {
    homes([
      [[-20.4, -14.4, -14.8, -9.8], [4.8, 3.4], [SLATE, TILE], [BRICK, OLDBRICK]], [[-20.4, 9, -14.8, 13.4], [3.4, 4.8], [SLATE], [OLDBRICK, BRICK]], [[-29.4, -15.4, -24.8, -11.4], [4.8, 3.4], [TILE], [PLASTER, BRICK]],
      [[-29, 9.6, -24.6, 13.4], [3.4, 4.8], [SLATE, TILE], [BRICK, PLASTER]], [[-19, -29.4, -14, -25.4], [5.4, 3.2], [SLATE], [BRICK]], [[-29, 21, -24.6, 24.8], [3.4, 4.8], [TILE, SLATE], [BRICK, OLDBRICK]],
      [[-4.4, -13, .4, -9.2], [4.8, 3], [SLATE], [BRICK, OLDBRICK]],
    ]);
    ruins([[[-4.8, 11.4, -1, 15], BRICK, 71]]);
    for (const b of CROSSINGS) for (const side of [-1, 1]) for (const s of [1, -1]) { const y = b + side * SPAN - (side > 0 ? 0 : .45), cx = -eastX(-b), r = [cx - WIDE - 1, y, cx + WIDE + 1, y + .45]; coverWall(...(s > 0 ? r : turned(r))); }
    walls([[-25.4, -6.6, -24.95, -3]]);
    bags([[-3.8, -2.6, false, 4, 1], [-2.4, 3.8, true, 4, 1], [-14.6, -2.6, false, 4, 1], [-14.4, -20.2, false, 4, 1], [-4, -18.4, false, 4, 1], [3.4, -23, false, 4, 1], [-14.4, 24, false, 4, 1], [-18.6, -5.8, true, 4, 1], [1.8, -16.4, true, 3, 1]]);
    crates([[-13.6, 6.4, 1.2], [-13.4, 8, 1], [-18.6, -18.4, 1], [-17.4, -8, 1.2], [-3, -7.6, 1.2], [-1.4, -8.2, 1], [-5.4, -23.6, 1.1], [-5.6, 20.6, 1], [-20.4, 16.4, 1.2], [-21, 24, 1], [-13.4, 14.8, 1.1], [3.4, -6.4, 1]]);
    for (const [x, y] of [[-14.6, -7.2], [-5, 7.4]]) for (const s of [1, -1]) crane(x * s, y * s, (canalOff(x, y) > 0 ? 1 : -1) * s);
    barge(-7, 0); barge(9.6, 1); barge(-24.6, 1); barge(27.4, 0);
    tents([[-33.8, -8.4, -30.8, -5.4], [-33.8, 3.6, -30.8, 6.6]]);
    plant(twice([[-31, -19], [-29.6, 17.4], [-22.6, -30.4], [-20.4, 30.4], [-12.8, 31], [-1.4, -31], [-32.4, 12.4], [-25.6, -25.8], [-24.6, 28.4], [4.6, -29]]));
  }

  Object.assign(mapKit, { tallHedge, mudHouse, boulder }); // for mapforge.js
  MAPS.push(
    { ...dry, name: '사막 오아시스', about: '탁 트인 모래벌판과 연못 사이의 좁은 길목', ground: desertGround, place: placeDesert, prepare: () => bakeSet(6, [[1.05, 330, 4100], [.92, 300, 4900], [1.16, 360, 5300]], palm), craters: desertHoles, trees: [6, 7, 8], turf: .16, dim: 1.06, roof: '#d8b182',
      wet: (x, y) => pond(x, y) < 1.05, flow: () => [0, 0], air: 'sand', bases: [[-26, 4], [26, -4]], front: [-.15, Math.PI - .15], out: [3, 3],
      points: points([['아군 본부', 'base', -26, 4], ['말라붙은 우물', 'fuel', -16, -10], ['서쪽 장터', 'manpower', -13, 5.4], ['무너진 여관', 'fuel', -16, 20.4], ['북쪽 바위 언덕', 'victory', -3, -21], ['오아시스', 'victory', 0, 0], ['남쪽 바위 언덕', 'victory', 3, 21], ['동쪽 폐가', 'fuel', 16, -20.4], ['동쪽 장터', 'manpower', 13, -5.4], ['대추야자 숲', 'fuel', 16, 10], ['적 본부', 'base', 26, -4]]) },
    { ...dry, name: '가을 산울타리', about: '키 큰 산울타리가 시야를 막는 미로 같은 밭', ground: fallGround, place: placeFall, prepare: () => bakeSet(9, [[.95, 330, 500], [.8, 280, 900], [1.12, 400, 1400]], autumnTree), craters: fallHoles, trees: [9, 10, 11], turf: .13, grass: FALL,
      wet: () => false, flow: () => [0, 0], air: 'leaves', leafTones: [...RUST, ...GOLD], bases: [[22, 24], [-22, -24]], front: [-Math.PI * .74, Math.PI * .26], out: [3, 3],
      points: points([['아군 본부', 'base', 22, 24], ['갈아 둔 밭', 'fuel', 24, 5.6], ['방앗간 길', 'manpower', 12, 12.6], ['남쪽 농가', 'fuel', 3.6, 25.4], ['동쪽 갈림길', 'victory', 20, -18], ['가운데 농장', 'victory', 0, 0], ['서쪽 갈림길', 'victory', -20, 18], ['북쪽 농가', 'fuel', -3.6, -25.4], ['돌담 길', 'manpower', -12, -12.6], ['건너편 밭', 'fuel', -24, -5.6], ['적 본부', 'base', -22, -24]]) },
    { ...dry, name: '운하 항구', about: '두 운하 사이의 부두를 다리 여섯 개로 건너는 항구', ground: portGround, place: placePort, craters: portHoles, trees: [0, 1, 2], turf: .13, roof: '#7a5a56',
      wet: (x, y) => Math.abs(canalOff(x, y)) < WIDE + .3 && !crossing(x, y), bridge: crossing, flow: (x, y) => { const down = x < 0 ? 1 : -1, bend = Math.cos(y * .1) * .11; return [bend * down * .7, down * .7]; }, lane: (x, y) => [x < 0 ? y : -y, canalOff(x, y)], bases: [[-28, -1.6], [28, 1.6]], front: [0, Math.PI], out: [3, 3],
      points: points([['아군 본부', 'base', -28, -1.6], ['서쪽 하역장', 'fuel', -18.4, -21], ['서쪽 부두', 'manpower', -16.4, 3.4], ['석탄 창고', 'fuel', -18.4, 20.6], ['북쪽 선착장', 'victory', 0, -20.4], ['중앙 부두', 'victory', 0, 0], ['남쪽 선착장', 'victory', 0, 20.4], ['연료 창고', 'fuel', 18.4, -20.6], ['동쪽 부두', 'manpower', 16.4, -3.4], ['동쪽 하역장', 'fuel', 18.4, 21], ['적 본부', 'base', 28, 1.6]]) },
  );
}
