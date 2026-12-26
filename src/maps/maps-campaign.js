// Battlefields made to look and fight like the regions of the conquest campaign (WAR_LAND in conquest.js), first half; the second is maps-oilfields.js. What stands on them is in maps-props.js.
//   the airfield on the plain     a bare runway lies between the two sides, with aeroplanes full of fuel along it. Whoever holds the runway gets his aeroplanes sooner (`runway`)
//   the airfield in the snow      the runway leads from one headquarters to the other through a wood: down the middle it is quick and open, through the trees slow and hidden
//   the training camp             practice trenches, an assault course and a range round a drill ground; whoever holds the drill ground learns there (`drill`)
// The two rules are in terrain-land.js. Everything is turned through the middle: (x, y) also stands at (-x, -y).
'use strict';
{
  const { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, still, soft, points, distanceTo, rock, belt } = mapKit, { none, lines, grassAt } = frontKit, { hangars, towers, plane, snowbank, lookout, mast, hurdle, target, trenches } = propKit;
  const TARMAC = [[88, 86, 92], [106, 104, 106], [124, 121, 120], [142, 138, 134]], PAINT = rgb(226, 222, 206), both = f => { f(1); f(-1); };
  const along = (x, y) => (x - y) * .7071, across = (x, y) => (x + y) * .7071; // the runways lie from left to right on the screen, as on the map of the campaign
  function runwayAt(x, y, ix, iy, tones, half, long) { // its colour, or 0 beside it
    const u = along(x, y), v = across(x, y), a = Math.abs(u), b = Math.abs(v);
    if (b > half || a > long) return 0;
    if (b < .17 && a % 4 < 2.3 && a < long - 6) return PAINT;
    if (a > long - 5 && a < long - 1.6 && b > .5 && b < half - .5 && b % 1 < .5) return PAINT; // the bars at its ends
    if (b > half - .16 && a % 4.5 < .3) return rgb(255, 214, 120);
    const joint = Math.min((u + 60) / 3 % 1 * 3, (v + 60) / 2.4 % 1 * 2.4) < .09, tyre = b > .5 && b < 1 && noise(u * .2, v * 3) > .5 ? -.16 : 0;
    return toneOf(tones, .56 + (noise(x * .8, y * .8) - .5) * .5 - (joint ? .25 : 0) + tyre, ix, iy);
  }
  const spotsOf = (list, k = 0) => list.forEach(([x, y, yaw], n) => { plane(x, y, yaw, n + k); plane(-x, -y, yaw + Math.PI, n + k); });

  /* ---------- the airfield on the plain ---------- */
  const MEADOW = [[78, 90, 48], [104, 116, 56], [134, 140, 68], [162, 160, 84], [188, 182, 106]];
  const TAXI = lines([[-11, 5, -15.4, 9.4], [-11, 5, -3, -10.6], [-3, -10.6, 2.4, -16], [-26, -14, -12, 1.4], [-26, -14, -10, -24]]), CROPS = [[-34, -4, -24, 9], [-20, -34, -11, -27], [9, -34, 20, -26], [-34, 20, -26, 34]].flatMap(([a, b, c, d]) => [[a, b, c, d], [-c, -d, -a, -b]]);
  const fieldHoles = twice([[-7.6, 5.4, 1.6], [4.6, -7.4, 1.4], [-15, -8.4, 1.4], [-20, 15.4, 1.5], [-22.6, 23.6, 1.7], [-6, -24.6, 1.4], [1.4, 2.4, 1.3]]);
  function fieldGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(fieldHoles, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const strip = runwayAt(x, y, ix, iy, TARMAC, 3, 31);
    if (strip) return strip;
    const way = distanceTo(TAXI, x, y);
    if (way < 1.5) return way < .1 ? rgb(214, 176, 84) : toneOf(TARMAC, .4 + (noise(x * .8, y * .8) - .5) * .5 - (way > 1.34 ? .3 : 0), ix, iy);
    if (CROPS.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((y + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
    if (way < 2.4 && noise(x * 1.4, y * 1.4) > .5) { kinds[i] = KIND_BANK; return toneOf(ROAD_TONES, .2 + noise(x * 1.6, y * 1.6) * .5, ix, iy); }
    kinds[i] = KIND_GRASS; return grassAt(MEADOW, x, y, fine);
  }
  function placeField() {
    hangars([[[-20.6, -4.4, -14, 1.2], [3.6, 3.2]], [[-6.6, -20.4, 0, -14.8], [3.6, 3.2]]]);
    towers([[[-11.6, -12.4, -8, -9], [4.6, 3]]]);
    homes([[[-28.4, 11.4, -24.2, 14.8], [3.4, 3.4], [SLATE], [WOOD]], [[-16.4, -26.4, -12, -23], [3.4, 3.4], [TILE, SLATE], [WOOD]]]);
    spotsOf([[-12.4, 4.6, -.8], [-4.4, -8.2, 2.2], [3.4, -13.4, -.9], [-19.4, 9.4, .5], [9.6, -20.4, 2.4], [-23, -20.4, 1]]);
    bags([[-9.4, 4.4, true, 4, 1], [-1.6, -5.8, true, 4, 1], [-17.4, 11.6, true, 4, 1], [10.6, -15.8, false, 4, 1], [-5.4, -3.2, false, 4, 1], [2.6, -2.6, true, 3, 1], [-15.4, 13, false, 3, 1], [-12, -5, false, 4, -1], [-24.4, 5.4, true, 4, 1], [-9.4, -22, false, 4, 1]]);
    crates([[-13.6, -1.6, 1], [-13.2, -.4, .8], [.8, -16.6, 1], [-9.8, -7.6, .9], [-22.4, 14.6, 1], [-6.6, -27.4, .9]]);
    for (const [x, y] of twice([[-28.6, .6], [-26.4, 3.8], [-14.6, -30.4], [13.6, -29.6]])) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
    rows('fence', [[-34, 10.4, -28, 10.4], [-21, -29.4, -21, -34]], 3); rows('hedge', [[-31, -23, -24, -29], [-30, 14.4, -24.6, 17.6]], 2);
    tents([[-32.6, -14.4, -29.6, -11.4], [-29.4, -21, -26.4, -18]]);
    plant(twice([[-31, -7], [-31.4, 17.6], [-28.4, 25.4], [-20.4, 30.6], [-17.6, -30.4], [-5, -31.4], [5.4, -31], [-27.6, -26], [-11, 31.4], [-23.4, 19.8]]));
  }

  /* ---------- the airfield in the snow ---------- */
  const COLD = [[118, 122, 138], [140, 144, 158], [162, 166, 178], [184, 188, 198]], SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], PATH = [[128, 118, 118], [152, 142, 138], [178, 170, 166], [202, 198, 196]];
  const PATHS = lines([[-22, 22, -24, 0], [-24, 0, -16, -17], [-22, 22, 0, 24], [0, 24, 16, 17], [-10, 10, -16.4, -3], [-16.4, -3, -16, -17], [-10, 10, -2, -10.6]]), woodHoles = twice([[-4.6, 7, 1.5], [9.4, -5.6, 1.6], [-19.6, -8, 1.4], [-8, -19.6, 1.4], [-17, 14.4, 1.4], [6.4, 21, 1.4]]);
  function woodGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(woodHoles, x, y, ix, iy), strip = runwayAt(x, y, ix, iy, COLD, 3.3, 25);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (strip) return noise(x * .5 + 2, y * .5) + (fine - .5) * .2 > .74 ? toneOf(SNOW, .4 + fine * .3, ix, iy) : strip; // drifts on the swept concrete
    const way = distanceTo(PATHS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.2) return toneOf(PATH, .4 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .6) < .16 ? .25 : 0), ix, iy);
    kinds[i] = KIND_GRASS;
    return toneOf(SNOW, .12 + noise(x * .5 + 3, y * .5) * .55 + noise(x * .13, y * .13 + 9) * .35 + (fine - .5) * .16, ix, iy);
  }
  function placeWood() {
    hangars([[[-20.4, 3.4, -13.8, 8.4], [3.4, 3.2]], [[-5.4, -18.4, 1.2, -13.2], [3.6, 3.2]]], { snowed: true });
    towers([[[-11.8, -6.6, -8.4, -3.2], [4.6, 3]]], { snowed: true });
    homes([[[-19.4, -25.4, -15, -21.8], [3.4, 3.4], [SNOWED], [[150, 116, 84]]], [[-32.8, -1.6, -28.8, 2], [3.4, 3.4], [SNOWED], [[150, 116, 84]]]]);
    spotsOf([[-9, 3.2, -.9], [3.6, -10.4, 2.3], [-14.4, 13.6, -.6], [-21, 14.6, .8]], 1);
    for (const [a, b] of [[-23, -18.4], [-14.6, -8.6], [-4.6, 1.4], [6, 11.4], [15.6, 21]]) both(s => { const at = u => [(u * .7071 - 3.2) * s, (-u * .7071 - 3.2) * s]; snowbank(...at(a), ...at(b)); }); // along both edges of the runway, with gaps for a tank
    bags([[-2.6, 2.6, false, 3, 1], [-16, -13.4, true, 4, 1], [-19.4, -14.6, false, 4, 1], [-24, 3.6, true, 4, 1], [2.6, 21.4, false, 4, 1], [-12.6, 12.4, false, 3, 1], [12, 18.6, false, 4, 1]]);
    crates([[-13, 1.6, 1], [-12.4, 6.8, .8], [1.8, -14.4, 1], [-26.4, -4.8, .9], [-21, -21.4, 1], [-3.4, 26.4, 1]]);
    for (const [x, y, r] of twice([[-12.6, -14.4, .9], [-20.4, -12.6, .8], [-27.4, 6.4, .8], [-7.4, -25.4, 1], [6.4, 13.4, .8]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    tents([[-30.4, 21.4, -27.4, 24.4], [-24.4, 27.4, -21.4, 30.4]]);
    const wood = [[-12, -19.6], [-9.4, -14.6], [-13.4, -9.6], [-6, -9.4], [-9.6, -10.6], [-20.4, -3.6], [-23.6, -8.4], [-26.4, -11.6], [-22.8, -15.4], [-28.6, -17.6], [-25.8, -24.6], [-23.4, -21], [-11.6, -27.6], [-18.4, -29], [-5.4, -29.4], [-3.6, -22.4], [4, -20.4], [8.4, -23.6], [6, -28.6], [12.4, -26.6], [-30.4, 6.6], [-28.4, 12], [-31.6, 14.4], [-24, 8.4], [-19.4, -17], [-14.6, -7], [-3, -13], [-12.4, -23]];
    plant(twice(wood));
  }
  const SNOWED = [222, 230, 240];

  /* ---------- the training camp ---------- */
  const EARTH = [[108, 88, 68], [128, 106, 80], [148, 124, 94], [168, 144, 112]], MUD = [[70, 56, 50], [90, 72, 60], [110, 90, 72], [132, 110, 86]], WORN = [[74, 74, 46], [98, 94, 54], [124, 116, 66], [148, 138, 82], [170, 160, 104]];
  const path = (...spots) => spots.slice(1).map((p, k) => [...spots[k], ...p]);
  const ditch = trenches([...path([-11.4, -14.6], [-11.4, -9.4], [-9.8, -8], [-9.8, -3.2], [-11.4, -1.6], [-11.4, 3.2], [-9.8, 4.8], [-9.8, 9.6], [-11.4, 11.2], [-11.4, 15]), ...path([-11.4, 1], [-14.6, 2.4], [-17.6, 1.4]), ...path([-11.4, -13], [-14.4, -14.6], [-17, -13.6])]); // one fire trench in bays on each side, and two ways back
  const DRILL = [7.4, 5.6], onDrill = (x, y) => Math.max(Math.abs(x) - DRILL[0], Math.abs(y) - DRILL[1]) + (noise(x * 1.3, y * 1.3) - .5) * .8, CAMPWAYS = lines([[-27, 7, -19, 5], [-27, 7, -21, -16], [-27, 7, -20, 21], [-20, 21, -3, 21], [-21, -16, -3, -20.6], [-19, 5, -7, 0]]);
  const campHoles = twice([[-5, 11, 1.5], [3.6, 9, 1.3], [-6.4, -11.4, 1.4], [-15.6, 8.6, 1.4], [-15.4, -8, 1.3], [-7, 26, 1.4], [-25.4, -8, 1.4]]);
  function campGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), cut = ditch.floor(x, y, ix, iy);
    kinds[i] = KIND_BANK;
    if (cut) return cut;
    const pit = hole(campHoles, x, y, ix, iy); kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (onDrill(x, y) < 0) { // trodden flat, with white lines for the ranks
      if (Math.abs(x) < 6.4 && Math.abs(Math.abs(y) - 2.4) < .09 && x % 1.6 > -.8 && noise(x, y) > .3) return PAINT;
      return toneOf(EARTH, .5 + (noise(x * .9, y * .9) - .5) * .6 + (fine > .95 ? .25 : 0) + (Math.floor(x * 1.3) + Math.floor(y * 1.3) & 1 ? .06 : 0), ix, iy);
    }
    const way = distanceTo(CAMPWAYS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.4) return toneOf(EARTH, .3 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .7) < .16 ? .25 : 0), ix, iy);
    if (noise(x * .42 + 11, y * .42) > .72) return toneOf(MUD, noise(x * 1.1, y * 2.2) * .4, ix, iy); // standing water
    if (noise(x * .3 + 2, y * .3) + (noise(x * 1.6, y * 1.6) - .5) * .3 > .5) { kinds[i] = KIND_GRASS; return grassAt(WORN, x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(MUD, .3 + noise(x * 1.4, y * 1.4) * .6 + (fine - .5) * .2, ix, iy);
  }
  function placeCamp() {
    homes([[[-25.6, -14.4, -19, -11], [3.2, 3.2], [SLATE, TILE], [WOOD]], [[-26.4, -22.4, -20, -19], [3.2, 3.2], [SLATE], [WOOD]], [[-26.6, 15, -22.6, 18.6], [3.4, 3.4], [TILE, SLATE], [WOOD]]]); // the barracks
    both(s => {
      lookout(-16.4 * s, -23.6 * s, 4.4, s); mast(-29 * s, -1.6 * s, 9);
      for (const [k, y] of [-26.4, -23.4, -17.6].entries()) target(7.6 * s, y * s, k);                                        // the range, and the bank behind the targets
      for (const [k, [a, b, c, d]] of [[-9, 18, -9, 23.4], [-6.2, 24.4, -1, 24.4], [2.6, 18.4, 2.6, 23.8], [6.6, 19.6, 6.6, 24.6]].entries()) hurdle(a * s, b * s, c * s, d * s, k); // the assault course
      for (const [x, y] of [[-6.8, 17.4], [-7.6, -5.6], [-7.4, 6.6]]) belt(x * s, y * s, s > 0 ? 0 : Math.PI);
    });
    walls([[-13, 24.8, -8.4, 25.25]]);
    bags([[-3.8, 3.4, true, 4, 1], [-5.6, -1.4, false, 4, 1], [3.4, 5.2, false, 3, 1], [-1.2, -17.4, true, 5, 1], [-5.2, -20, false, 4, 1], [-4.8, 20.4, false, 4, 1], [-1, 15.4, true, 4, 1], [-14.2, 18.8, false, 4, 1], [-17.6, -18, false, 4, 1], [-15.4, 5.6, true, 3, 1]]);
    crates([[-18.4, -9.6, 1], [-17.2, -9.8, .8], [-21, 14, 1], [-22, 24, .9], [-4, -24.8, 1], [-3, -24.4, .8]]);
    for (const [x, y] of twice([[-5, 8.4], [-2.4, -9.4], [3.4, 12.6]])) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y)); // sacks for the bayonet
    tents([[-33, 9.4, -30, 12.4], [-32.4, 14.4, -29.4, 17.4], [-32.4, 2.4, -29.4, 5.4], [-19, 25.4, -16, 28.4], [-24, 26.4, -21, 29.4]]);
    plant(twice([[-31, -9.4], [-31.4, -17], [-30, -25.4], [-22.6, -28.6], [-14, -30.4], [-6.4, -31], [-29.4, 23.4], [-13, 30.6], [-5, 30.8], [-19.4, 9.8]]));
  }

  const slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)]; // which way both sides look
  MAPS.push(
    { ...none, name: '벌판 비행장', about: '두 진영 사이를 가로지르는 활주로와 연료를 채운 비행기들', hint: '활주로 한가운데를 차지하고 있으면 폭격기와 수송기가 두 배 빨리 준비됩니다. 세워 둔 비행기는 맞으면 터집니다', ground: fieldGround, place: placeField, craters: fieldHoles, turf: .16, grass: MEADOW, sight: 1.15, oil: true, runway: 5, roof: '#8c968c', song: 27, leafTones: [[232, 222, 180], [214, 200, 140], [246, 240, 214]],
      bases: [[-26, -14], [26, 14]], front: slant(-26, -14),
      points: points([['아군 본부', 'base', -26, -14], ['격납고 뒤뜰', 'fuel', -10, -25], ['서쪽 유도로', 'manpower', -11.4, -3.8], ['정비창', 'fuel', -25.6, 6], ['활주로 동쪽 끝', 'victory', 17, -17], ['활주로 한가운데', 'victory', 0, 0], ['활주로 서쪽 끝', 'victory', -17, 17], ['탄약고', 'fuel', 25.6, -6], ['동쪽 유도로', 'manpower', 11.4, 3.8], ['급유소', 'fuel', 10, 25], ['적 본부', 'base', 26, 14]]) },
    { ...none, white: true, name: '얼음 숲 비행장', about: '전나무 숲을 가르는 눈 덮인 활주로. 가운데는 빠르고 숲은 숨기 좋다', hint: '활주로를 따라가면 빠르지만 훤히 보입니다. 활주로 한가운데를 차지하면 폭격기와 수송기가 두 배 빨리 준비됩니다', ground: woodGround, place: placeWood, prepare: MAPS[2].prepare, craters: woodHoles, trees: [3, 4, 5], turf: .03, grass: [[112, 96, 74], [138, 118, 86], [164, 142, 100], [188, 168, 122], [208, 190, 146]], dim: .8, oil: true, runway: 5, roof: '#dfe7f0', song: 28,
      bases: [[-22, 22], [22, -22]], front: slant(-22, 22),
      points: points([['아군 본부', 'base', -22, 22], ['벌목꾼 막사', 'fuel', -25, 0], ['서쪽 계류장', 'manpower', -10, 10], ['썰매 길', 'fuel', 0, 25], ['북쪽 숲 막사', 'victory', -16, -17], ['활주로 한가운데', 'victory', 0, 0], ['남쪽 숲 막사', 'victory', 16, 17], ['얼음 창고', 'fuel', 0, -25], ['동쪽 계류장', 'manpower', 10, -10], ['제설차 차고', 'fuel', 25, 0], ['적 본부', 'base', 22, -22]]) },
    { ...none, name: '참호 훈련장', about: '연습 참호와 장애물 코스, 사격장이 연병장을 둘러싼 훈련소', hint: '연병장을 차지하고 그 안에 서 있는 보병은 훈련을 받아 1단계 숙련까지 자동으로 진급합니다', ground: campGround, place: placeCamp, craters: campHoles, turf: .07, grass: WORN, dug: ditch.dug, deep: ditch.deep, sunk: ditch.sunk, drill: 5, roof: '#7c6a58', song: 29,
      bases: [[-27, 7], [27, -7]], front: slant(-27, 7),
      points: points([['아군 본부', 'base', -27, 7], ['막사 거리', 'fuel', -14.2, -18], ['서쪽 연습 참호', 'manpower', -14.4, 4], ['취사장', 'fuel', -16.6, 19.6], ['사격장', 'victory', 1.4, -21], ['연병장', 'victory', 0, 0], ['장애물 코스', 'victory', -1.4, 21], ['동쪽 막사', 'fuel', 16.6, -19.6], ['동쪽 연습 참호', 'manpower', 14.4, -4], ['무기고', 'fuel', 14.2, 18], ['적 본부', 'base', 27, -7]]) });
}
