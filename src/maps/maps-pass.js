// Three more battlefields in the open: the pass, the reed marsh and the oil depot. Helpers are in maps-front.js.
'use strict';
{
  const { offMap, hole, homes, ruins, walls, bags, crates, tents, twice, still, soft, points, distanceTo, rock } = mapKit;
  Object.assign(frontKit, { marshGround, placeMarsh, oilGround, placeOil, oilTank, drums });
  /* ---------- the pass ---------- */
  const SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], SLUSH = [[124, 112, 110], [148, 136, 130], [174, 164, 158], [198, 192, 190]], CRAG = [[72, 70, 84], [96, 94, 106], [124, 122, 130], [156, 154, 158]];
  const HIGH = 2.4, TOPS = [[0, 0, 7.2, 6.2], ...twice([[-12.6, -11, 4.9, 4.6], [-8.6, 14, 4.4, 4]])];
  const RAMPS = twice([[-5.4, 1.4, -1, .1], [-16.4, -10.4, -1, .1], [-11.4, 14, -1, .15]]).map(([x, y, u, v], k) => { const d = Math.hypot(u, v), s = k % 2 ? -1 : 1; return [x, y, s * u / d, s * v / d]; }); // from the rim, which way down
  const rimOf = (x, y) => Math.min(...TOPS.map(([a, b, p, q]) => Math.hypot((x - a) / p, (y - b) / q))) + (frontKit.even(x, y, .45, 37) - .5) * .34;
  function passLift(x, y) {
    let h = clamp((1.03 - rimOf(x, y)) * 9, 0, 1) * HIGH;
    for (const [a, b, u, v] of RAMPS) { const on = (x - a) * u + (y - b) * v, off = Math.abs((x - a) * v - (y - b) * u); if (off < 3 && on > 0 && on < 7) h = lerp(h, HIGH * (1 - on / 7), clamp((3 - off) * 4, 0, 1)); }
    return h;
  }
  const steep = (x, y) => { const d = .35, h = [passLift(x - d, y), passLift(x + d, y), passLift(x, y - d), passLift(x, y + d)]; return Math.hypot(h[1] - h[0], h[3] - h[2]) > .5; };
  const TRAILS = frontKit.lines([[-28, 6, -15, 7], [-15, 7, -6, 1.4], [-28, 6, -20, -17], [-20, -17, -6, -22], [-28, 6, -17, 22], [-17, 22, 6, 22], [-20, -4, -17, -10]]);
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
  }; frontKit.pass = pass;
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
  Object.assign(pass, { ...frontKit.none, name: '구름 고개', about: '비탈로만 오를 수 있는 높은 땅을 두고 싸우는 눈 덮인 고갯길', hint: '높은 땅에서는 더 멀리 보이고 더 잘 맞힙니다. 비탈길로만 오를 수 있습니다', white: true, high: true, lift: passLift, most: HIGH, sunk: () => -up, shut: steep, place: placePass, prepare: MAPS[2].prepare, trees: [3, 4, 5], craters: passHoles, turf: 0, roof: '#dfe7f0', song: 10,
    bases: [[-28, 6], [28, -6]], front: [-.2, Math.PI - .2],
    points: points([['아군 본부', 'base', -28, 6], ['벌목장', 'fuel', -20, -17], ['서쪽 산길', 'manpower', -15, 7], ['제재소', 'fuel', -17, 22], ['북쪽 벼랑길', 'victory', -6, -22], ['고갯마루', 'victory', 0, 0], ['남쪽 벼랑길', 'victory', 6, 22], ['산장', 'fuel', 17, -22], ['동쪽 산길', 'manpower', 15, -7], ['채석장', 'fuel', 20, 17], ['적 본부', 'base', 28, -6]]) });

  /* ---------- the reed marsh ---------- */
  const marshFlags = [['아군 본부', 'base', 22, 24], ['양수장', 'fuel', 24, 4], ['남쪽 둑길', 'manpower', 12, 12], ['고기잡이 오두막', 'fuel', 4, 25], ['동쪽 갈대섬', 'victory', 19, -17], ['널빤지 갈림길', 'victory', 0, 0], ['서쪽 갈대섬', 'victory', -19, 17], ['낡은 방앗간', 'fuel', -4, -25], ['북쪽 둑길', 'manpower', -12, -12], ['뱃사공 집', 'fuel', -24, -4], ['적 본부', 'base', -22, -24]]; frontKit.marshFlags = marshFlags;
  const DAMS = frontKit.lines([[22, 24, 12, 12], [12, 12, 0, 0], [22, 24, 24, 4], [24, 4, 19, -17], [22, 24, 4, 25], [4, 25, -19, 17]]);
  const damOff = (x, y) => distanceTo(DAMS, x, y), isleOff = (x, y) => Math.min(...marshFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 8 : 5.4))) + (frontKit.even(x, y, .6, 41) - .5) * 2.4;
  const firm = (x, y) => damOff(x, y) < 1.95 || isleOff(x, y) < 0; frontKit.firm = firm;
  const poolAt = (x, y) => !firm(x, y) && isleOff(x, y) > 1.4 && damOff(x, y) > 3.2 && frontKit.even(x, y, .2, 53) > .575; frontKit.poolAt = poolAt; // too deep to wade
  const reedsAt = (x, y) => edgeOf(x, y) < .95 && damOff(x, y) > 1.9 && !poolAt(x, y) && isleOff(x, y) > -1.6 && frontKit.even(x, y, .3, 71) > .455; frontKit.reedsAt = reedsAt;
  const BOG = [[52, 74, 70], [66, 92, 78], [84, 110, 86], [112, 134, 100]], MOSS = [[54, 72, 46], [76, 96, 52], [104, 120, 60], [134, 144, 76], [164, 164, 98]]; frontKit.MOSS = MOSS;
  function marshGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), dam = damOff(x, y), isle = isleOff(x, y) + (noise(x * 1.6, y * 1.6) - .5) * .5;
    if (dam < 1.6 && isle > -1) { kinds[i] = KIND_ROAD; const l = DAMS.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1]; return dam > 1.4 ? rampOf(WOOD)[1] : frontKit.plank((x * (l[2] - l[0]) + y * (l[3] - l[1])) / Math.hypot(l[2] - l[0], l[3] - l[1]), 0, true, ix, iy); }
    if (isle < 0) { if (isle > -.7 || noise(x * .7, y * .7) > .62) { kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .45 + noise(x * 2, y * 2) * .5, ix, iy); } kinds[i] = KIND_GRASS; return frontKit.grassAt(MOSS, x, y, fine); }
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
  const DEPOT = frontKit.lines([[-28, -4, -15, 4], [-15, 4, 0, 0], [-28, -4, -19, -19], [-19, -19, 0, -20], [-28, -4, -18, 20], [-18, 20, 0, 20], [-15, 4, -19, -19]]);
  const oilHoles = twice([[-10, 9, 1.4], [-22.4, 10, 1.5], [-8, -13, 1.4], [-27, -14, 1.5], [-11.4, 26, 1.4]]); frontKit.oilHoles = oilHoles;
  const OILS = [[-6.4, -6.2], [-9.6, -8.6], [-5.6, 11.2], [-9.2, 13.6], [-5, -25], [5.2, -24.4], [-13.4, -12.4], [-23, 2.6], [-24.4, 14.4], [-12, 24.2], [-24, -24.6], [-10, -2.6]];
  function oilGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(oilHoles, x, y, ix, iy), spill = Math.min(...OILS.map(([a, b]) => Math.min(Math.hypot(x - a, y - b), Math.hypot(x + a, y + b)))) + (noise(x * 1.1, y * 1.1) - .5) * 1.8;
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (spill < 2.7) return toneOf([[42, 40, 52], [56, 52, 62], [78, 72, 78], [104, 96, 96]], .1 + noise(x * 1.4, y * 1.4) * .5 + (spill > 2.3 ? .3 : 0), ix, iy);
    const way = distanceTo(DEPOT, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .7;
    if (way < 1.9) { const joint = Math.min((x + 40) / 2.2 % 1, (y + 40) / 2.2 % 1) < .04; return toneOf([[112, 108, 110], [132, 127, 124], [150, 144, 136], [168, 161, 150]], .5 + (noise(x, y) - .5) * .5 - (joint ? .3 : 0) - (fine > .96 ? .2 : 0), ix, iy); }
    if (noise(x * .26 + 3, y * .26 + 2) > .56) { kinds[i] = KIND_GRASS; return frontKit.grassAt([[64, 74, 52], [90, 100, 58], [118, 124, 66], [146, 144, 82], [170, 160, 102]], x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(ROAD_TONES, .1 + noise(x * 1.5, y * 1.5) * .55 + (fine - .5) * .25, ix, iy);
  }
  function oilTank(x, y, k) { // tall: nobody sees past it, until it is gone
    const c = [[206, 200, 186], [178, 172, 164], [168, 112, 84]][k % 3], r = 1.6;
    thing('oiltank', [x - 2, y - 2, x + 2, y + 2], 3.8, stage => {
      if (stage) { // a torn ring on black ground
        for (let a = 0; a < 6.283; a += .03) { const h = .1 + Math.max(0, noise(a * 3 + k, k) - .35) * 1.5; for (let z = 0; z < h; z += .06) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(frontKit.SOOT)[z > h - .1 ? 3 : a > .8 && a < 2.4 ? 2 : 1]); }
        for (let n = 0; n < 14; n++) sphere(x + (hash(n, k) - .5) * 3.4, y + (hash(n, k + 1) - .5) * 3.4, .06, .1 + hash(n, k + 2) * .16, n % 2 ? frontKit.SOOT : frontKit.RUSTY, 'rough');
        return;
      }
      for (let a = 0; a < 6.283; a += .02) for (let z = 0; z <= 2.7; z += STEP) { const lit = Math.cos(a - 1.75); if (Math.cos(a - .785) > -.2) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(z > .95 && z < 1.3 ? [176, 62, 50] : c)[clamp(Math.round(1.9 + lit * 1.6 - (z * 1.1 % 1 < .06 || (a * 2.2) % 1 < .04 ? 1 : 0) - (noise(a * 3, z * 2 + k) > .72 ? 1 : 0)), 0, 4)]); }
      for (let u = -r; u <= r; u += .05) for (let v = -r; v <= r; v += .05) { const d = Math.hypot(u, v); if (d <= r) plot(x + u, y + v, 2.7 + (1 - d / r) * .3, rampOf(c)[d > r - .12 ? 2 : u + v > .4 ? 3 : 4]); }
      capsule([x + .3, y - .2, 3], [x + .3, y - .2, 3.3], .16, .16, () => frontKit.IRON, 'solid');
      shadowBox(x - 1.2, y - 1.2, x + 1.2, y + 1.2, 2.8);
      for (let v = -1.5; v <= 1.5; v += .5) for (let u = -1.5; u <= 1.5; u += .5) if (Math.hypot(u, v) < 1.75) block(x + u, y + v, x + u, y + v, 2);
    }, { core: [x - 1.3, y - 1.3, x + 1.3, y + 1.3], tough: 95, oil: true });
  }
  function drums(x, y) { for (const s of [1, -1]) soft('drums', [x * s - 1.4, y * s - 1.4, x * s + 1.4, y * s + 1.4], 1.4, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - .5, b - .3, a + .5, b + .3, x, frontKit.RUSTY, frontKit.SOOT); for (const [k, [u, v]] of [[-.5, -.4], [.1, -.5], [.55, .1], [-.3, .3], [.3, .6]].entries()) { capsule([a + u, b + v, .26], [a + u, b + v, .62], .27, .27, z => z > .4 && z < .5 ? DARK : [[70, 102, 110], frontKit.RUSTY, [176, 142, 66]][k % 3], 'solid'); castShadow(a + u, b + v, .4, .3); } block(a - .6, b - .6, a + .6, b + .6, 1); }); }
  function placeOil() {
    for (const [k, [x, y]] of OILS.entries()) for (const s of [1, -1]) oilTank(x * s, y * s, k + (s < 0 ? 1 : 0));
    homes([[[-31, -23, -26.6, -19.4], [4.8, 3.4], [SLATE, TILE], [frontKit.BRICK, PLASTER]], [[-22, 23.4, -17.6, 27], [3.4, 4.8], [TILE, SLATE], [PLASTER, frontKit.BRICK]], [[-19.6, 6.8, -15.4, 10.2], [3.4, 4.6], [SLATE], [frontKit.BRICK]], [[-20.6, -10.4, -16.4, -7], [4.6, 3.4], [TILE], [frontKit.BRICK, frontKit.OLDBRICK]], [[-14, -28.4, -9.8, -25], [4.6, 3.4], [SLATE], [PLASTER]]]);
    walls([[-31, 6.6, -26, 7.05], [-14.4, 15.6, -13.95, 19.4], [-4.4, -16.4, 0, -15.95]]);
    for (const s of [1, -1]) { frontKit.pipes(-12.6 * s, -6 * s, -12.6 * s, -.4 * s); frontKit.pipes(-4 * s, 5.8 * s, 1.6 * s, 5.8 * s); frontKit.pipes(-15 * s, -16 * s, -9.6 * s, -16 * s); frontKit.pipes(-3.6 * s, 14 * s, 3 * s, 14 * s); }
    bags([[-3.6, -1.4, false, 4, 1], [-3.4, -21.6, false, 4, 1], [-3.6, 21.4, false, 4, 1], [-13, 6.6, true, 4, 1], [-21.6, -16.4, true, 4, 1], [-15, 22.4, false, 4, 1], [-17.6, 1.4, false, 3, 1]]);
    crates([[-13.6, -21.6, 1.1], [-22, 17.4, 1], [-26, -8.6, 1], [-6.6, 17.6, 1]]);
    drums(-16.6, 17.4); drums(-22.4, -20.4); drums(-7.4, 2.6); drums(-6.6, -18); drums(-20.4, 5);
    tents([[-33, -9.6, -30, -6.6], [-33, .6, -30, 3.6]]);
    plant(twice([[-31, 12], [-30, 20], [-27, 27], [-14, 30], [-5, 30.6], [-31, -14], [-19.6, -30], [-9, 20.4], [-26, 21.6]]));
  }

  MAPS.push(
    { ...frontKit.none, name: '철교', about: '철길로 열차가 지나가는 큰 다리를 두고 싸우는 넓은 강', hint: '기적이 울리면 선로에서 비켜서세요. 열차가 지나는 동안에는 시야와 길이 막힙니다', ground: frontKit.bridgeGround, place: frontKit.placeBridge, craters: frontKit.bridgeHoles, turf: .16, grass: frontKit.HEATH, train: frontKit.TRACK, song: 8,
      wet: (x, y) => Math.abs(x - frontKit.riverX(y)) < frontKit.riverHalf(y) && frontKit.islet(x, y) > .97 && !frontKit.over(x, y) && !frontKit.plankWay(x, y), bridge: (x, y) => frontKit.over(x, y) || frontKit.plankWay(x, y), flow: (x, y) => [frontKit.riverX(y + .5) - frontKit.riverX(y - .5), 1].map(v => v * .8), lane: (x, y) => [y, x - frontKit.riverX(y)],
      bases: [[-27, 9], [27, -9]], front: [-.3, Math.PI - .3],
      points: points([['아군 본부', 'base', -27, 9], ['신호소', 'fuel', -17, -20], ['서쪽 둑길', 'manpower', -15, 7], ['벽돌 가마', 'fuel', -17, 21], ['북쪽 모래섬', 'victory', 0, -21], ['철교', 'victory', 0, 0], ['남쪽 모래섬', 'victory', 0, 21], ['급수탑', 'fuel', 17, -21], ['동쪽 둑길', 'manpower', 15, -7], ['침목 야적장', 'fuel', 17, 20], ['적 본부', 'base', 27, -9]]) },
    { ...frontKit.none, name: '전차 공장', about: '조립 공장을 차지하고 있으면 완성된 전차가 나오는 공업 지대', hint: '가운데 조립 공장을 계속 차지하고 있으면 거기서 완성된 전차가 나옵니다', ground: frontKit.worksGround, place: frontKit.placeWorks, craters: frontKit.worksHoles, turf: .1, works: 5, song: 9, roof: '#6e6864',
      bases: [[-24, 22], [24, -22]], front: [-Math.PI / 4, Math.PI * .75],
      points: points([['아군 본부', 'base', -24, 22], ['석탄 야적장', 'fuel', -25, 0], ['서쪽 하역장', 'manpower', -11, 12], ['보일러실', 'fuel', 0, 25], ['주물 공장', 'victory', -20, -20], ['조립 공장', 'victory', 0, 0], ['압연 공장', 'victory', 20, 20], ['변전소', 'fuel', 0, -25], ['동쪽 하역장', 'manpower', 11, -12], ['부품 창고', 'fuel', 25, 0], ['적 본부', 'base', 24, -22]]) });
}
