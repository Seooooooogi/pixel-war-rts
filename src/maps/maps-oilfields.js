// Battlefields made to look and fight like the regions of the conquest campaign, second half; the first is maps-campaign.js, what stands on them is in maps-props.js.
//   the oil field in the desert   derricks that go up in flames one after another, pipelines to creep along, and the sandstorm
//   the depot on the desert river tanks of oil at both bridgeheads: the shell that opens the way over the river may close it as well
//   the marshalling yard          rows of wagons make streets through the yard, and trains run across the way to the middle
// Then what two older battlefields lacked beside the campaign's map: the wireless masts of the pass and the lookouts of the nameless hill.
// Everything is turned through the middle: (x, y) also stands at (-x, -y).
'use strict';
{
  const { offMap, hole, homes, ruins, walls, bags, rows, crates, tents, twice, turned, still, points, distanceTo, boulder, mudHouse } = mapKit, { none, even, lines, grassAt, plank, pipes, railAt, waterTower, chimney, oilTank, drums, GRAVEL, ASH, BRICK, OLDBRICK, SOOT } = frontKit, { derrick, pump, wagon, heap, lookout, mast } = propKit;
  const DUNE = [[172, 136, 96], [196, 160, 112], [212, 180, 130], [226, 198, 150]], BEATEN = [[150, 124, 96], [172, 146, 112], [192, 166, 130], [208, 186, 150]], TAR = [[42, 38, 46], [58, 50, 54], [82, 70, 66], [116, 98, 84]], CLAYS = [[206, 168, 122], [220, 190, 148]], SANDSTONE = [196, 160, 118];
  const both = f => { f(1); f(-1); }, slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)];
  const sandAt = (x, y, ix, iy) => toneOf(DUNE, .3 + noise(x * .17 + 6, y * .17) * .55 + Math.sin(x * 2.1 + y * 3.4 + noise(x * .35, y * .35) * 9) * .1 + (hash(ix, iy) - .5) * .14, ix, iy);
  const tarAt = (list, x, y, wide) => Math.min(...list.map(([a, b]) => Math.min(Math.hypot(x - a, y - b), Math.hypot(x + a, y + b)))) + (noise(x * 1.1, y * 1.1) - .5) * 1.8 - wide;
  function mudHouses(list) { for (const [rect, tall] of list) [rect, turned(rect)].forEach((r, k) => { const c = CLAYS[hash(r[0], r[1]) > .5 ? 1 : 0]; building(r, tall[k] + 2, 650, stage => stage < 2 ? mudHouse(...r, tall[k], c, stage === 1) : ruin(...r, c, r[0] + 50, .5, 90), '건물'); }); }

  /* ---------- the oil field in the desert ---------- */
  const WELLS = [[-8.8, -4.2], [-8.4, 9.6], [-15.6, -10.6], [1.6, -13.4], [-16.6, 13.8], [-11.6, 26.4], [-25, -21], [9.4, -24.6]], HAULS = lines([[-26, 8, -14, 1], [-14, 1, 0, 0], [-26, 8, -23, -6], [-23, -6, -17, -18], [-17, -18, -3, -21], [-26, 8, -20, 21], [-20, 21, 3, 21], [-14, 1, -3, -21]]);
  const wellHoles = twice([[-4.4, 5.6, 1.5], [-12.4, -4.4, 1.4], [-20, -13, 1.5], [-13, 16.4, 1.4], [-5, -26.4, 1.5], [-28, 17.6, 1.4], [-29, -12, 1.5]]);
  function wellGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(wellHoles, x, y, ix, iy), tar = tarAt(WELLS, x, y, 2.5);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (tar < 0) return toneOf(TAR, .1 + noise(x * 1.4, y * 1.4) * .6 + (tar > -.4 ? .3 : 0) + (fine > .985 ? .5 : 0), ix, iy);
    const way = distanceTo(HAULS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (way < 1.3) return toneOf(BEATEN, .45 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .65) < .16 ? .3 : 0) + (fine > .95 ? .25 : 0), ix, iy);
    kinds[i] = KIND_BANK; return sandAt(x, y, ix, iy);
  }
  function placeWells() {
    for (const [k, [x, y]] of WELLS.entries()) both(s => derrick(x * s, y * s, k));
    both(s => {
      for (const [k, [x, y]] of [[-10.8, 15.8], [-3.2, -9.6], [-20.2, -5.4], [4.6, -17.6], [-26, 25]].entries()) pump(x * s, y * s, k + (s < 0 ? 1 : 0));
      pipes(-4.6 * s, 2.4 * s, -4.6 * s, 6.6 * s); pipes(-11.6 * s, -1.6 * s, -11.6 * s, -7.8 * s); pipes(-5.6 * s, 13.4 * s, 1.4 * s, 13.4 * s); pipes(-12.4 * s, -13.6 * s, -5.6 * s, -13.6 * s); pipes(-24.6 * s, 17 * s, -24.6 * s, 22.4 * s); pipes(-19 * s, 9.6 * s, -14 * s, 9.6 * s);
      oilTank(-22.8 * s, -14.8 * s, 1); oilTank(-14 * s, 22.4 * s, 2);
    });
    mudHouses([[[-20.4, 3, -16.4, 6.6], [3, 3]], [[-14.6, -26.6, -10.2, -23], [4.8, 3]], [[-3, 25.4, 1.6, 29], [3, 4.8]], [[-29.6, -4.6, -25.8, -1], [3, 3]]]);
    walls([[-22.6, -20.4, -18.6, -19.95], [-9.4, 17.4, -8.95, 21.6]]);
    bags([[-3.4, -2.2, false, 4, 1], [-7.4, 1.4, true, 4, 1], [-6.4, -19.4, false, 4, 1], [-1, -17.6, true, 4, 1], [-1.6, 17.8, true, 4, 1], [5.4, 18.6, false, 3, 1], [-16.8, -15.4, true, 4, 1], [-15.4, 18.8, false, 4, 1], [-18.4, -1.6, false, 4, 1]]);
    drums(-10.4, 4.4); drums(-20, -21.4); drums(-17.4, 25.4); drums(-1.2, -24.4);
    crates([[-15.4, 4.2, 1], [-14.2, 4.6, .8], [-24.4, 2, 1], [-9.8, -27, 1], [2.6, 26.4, .9], [-13.4, -17.4, 1]]);
    for (const [x, y, r] of twice([[-1.6, 9.4, .9], [-18.4, 15.6, .8], [-24.4, 10.6, .9], [-9.4, -10.4, .8], [-29.6, -17.4, 1], [6.4, -29, 1], [-28.6, 21.6, 1]])) boulder(x, y, r, Math.abs(x) + (x < 0 ? 2 : 0), SANDSTONE);
    tents([[-33, 9.6, -30, 12.6], [-33, 2.6, -30, 5.6]]);
    plant(twice([[-15, -29.6], [-6, 28.6], [4, 29.6], [-31.4, -5.4], [-17, 30], [-30.4, 15.6], [-22.4, 8.4], [-9, -21.4]]));
  }

  /* ---------- the depot on the desert river ---------- */
  const flowY = x => Math.sin(x * .13) * 1.5, flowHalf = x => 4.3 + (even(x, x * .4, .4, 11) - .5) * 1.4, SPANS = [-13.4, 0, 13.4]; // the river runs from the upper left to the lower right, as on the map of the campaign
  const onSpan = (x, y) => Math.abs(y - flowY(x)) < 7 && SPANS.some(s => Math.abs(x - s) < (s ? 2.7 : 3)), NILE = [[34, 92, 104], [44, 112, 116], [62, 138, 130], [94, 166, 148]];
  const FARMS = [[14.4, 13.2], [24.6, 13.2], [15.2, 18.4], [22.4, 6.8], [-8.4, 9.8], [5.6, 10.6], [-19.6, 19.4], [-26.6, 7.2]], ROADSIDE = lines([[-7, 26, -4, 15], [-4, 15, 0, 6], [0, 6, 0, 0], [-7, 26, -21, 14], [-21, 14, -13.4, 7], [-13.4, 7, -13.4, 0], [-7, 26, 11, 26], [11, 26, 18.6, 11.4], [18.6, 11.4, 13.4, 6], [13.4, 6, 13.4, 0]]);
  const depotHoles = twice([[-6, 19, 1.5], [9.6, 14.6, 1.4], [-17.4, 9.4, 1.3], [-14, 25, 1.5], [3.4, 20.6, 1.4], [27, 18.6, 1.4]]);
  function depotGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), off = Math.abs(y - flowY(x)) - flowHalf(x);
    if (off < 1.5 && onSpan(x, y)) { kinds[i] = KIND_ROAD; return SPANS.some(s => Math.abs(Math.abs(x - s) - (s ? 2.7 : 3)) < .22) ? rampOf(WOOD)[1] : plank(y, x, true, ix, iy); }
    if (off < 0) { kinds[i] = KIND_WATER; return toneOf(NILE, .08 + Math.max(0, 1 + off / 2.6) * .5 + (noise(x * .3, y * .6) - .5) * .35, ix, iy); }
    if (off < .6 + noise(x * 1.5, y * 1.5)) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, noise(x * 3, y * 3) * .6, ix, iy); }
    const pit = hole(depotHoles, x, y, ix, iy), tar = tarAt(FARMS, x, y, 2.3);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (tar < 0) return toneOf(TAR, .1 + noise(x * 1.4, y * 1.4) * .6 + (tar > -.4 ? .3 : 0), ix, iy);
    const way = distanceTo(ROADSIDE, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9;
    if (way < 1.5) return toneOf(BEATEN, .5 + noise(x * 1.6, y * 1.6) * .45 - (Math.abs(way - .7) < .16 ? .28 : 0), ix, iy);
    if (off + (noise(x * .6, y * .6) - .5) * 3 < 2.6) { kinds[i] = KIND_GRASS; return grassAt([[52, 80, 46], [78, 108, 52], [112, 134, 62], [146, 156, 78], [180, 174, 100]], x, y, fine); } // green only where the water reaches
    kinds[i] = KIND_BANK; return sandAt(x, y, ix, iy);
  }
  function placeDepot() {
    for (const [k, [x, y]] of FARMS.entries()) both(s => oilTank(x * s, y * s, k + (s < 0 ? 1 : 0)));
    homes([[[-28.4, 13.4, -24, 17], [3.4, 4.6], [SLATE, TILE], [BRICK, PLASTER]], [[23.6, 20.6, 28, 24.2], [3.4, 4.6], [TILE, SLATE], [PLASTER, BRICK]]]);
    mudHouses([[[-12.6, 15, -8.2, 18.6], [3, 4.8]], [[7.4, 18.4, 11.6, 21.8], [3, 3]], [[14.6, 26.6, 19, 30.2], [3, 4.8]]]);
    walls([[-24, 10.4, -19.6, 10.85], [27.6, 9.4, 28.05, 13.6], [12.6, 22.4, 17, 22.85]]);
    both(s => { pipes(-3.8 * s, 9.4 * s, -3.8 * s, 12 * s); pipes(8.4 * s, 7.6 * s, 8.4 * s, 12 * s); pipes(18.6 * s, 15.4 * s, 18.6 * s, 20.4 * s); pipes(-22.6 * s, 21.6 * s, -16.6 * s, 22.6 * s - s); });
    bags([[-3.6, 8.2, true, 3, -1], [3.6, 8, true, 3, -1], [-17.4, 7, true, 4, -1], [-9.4, 7, true, 3, -1], [18, 7.2, true, 4, -1], [-2.4, 18, true, 4, -1], [-22.8, 17.4, false, 4, 1], [20.4, 10.4, false, 3, 1], [9.4, 24.4, true, 4, -1], [-3.8, .4, false, 0, 1]].filter(b => b[3]));
    drums(-24.6, 20.6); drums(12.4, 30.6); drums(26.8, 16);
    crates([[-3.4, 21.4, 1], [-2.2, 21.8, .8], [-19, 13.4, 1], [13.4, 24.4, 1], [28.4, 26, .9]]);
    for (const [x, y, r] of twice([[-20.4, 5.4, .9], [7.4, 5.4, .8], [-6.4, 5.4, .8], [25.4, 3.4, .9], [-28.6, 22.4, 1], [2.4, 29.6, .9]])) boulder(x, y, r, Math.abs(x) + (x < 0 ? 2 : 0), SANDSTONE);
    tents([[-13.6, 27.6, -10.6, 30.6], [-3.4, 28.6, -.4, 31.6]]);
    plant(twice([[-31, 4.6], [-22.4, 5], [9.6, 6], [30, 6.4], [-10.4, 5.4], [21, 4.4], [-31.4, 12], [-20.6, 27], [31, 18.6], [22, 28], [-31, 26], [-16.4, 12.4]]));
  }

  /* ---------- the marshalling yard ---------- */
  const RAILS = [-13.2, -8.6, -4.4, 0, 4.4, 8.6, 13.2], MAIN = 8.6, TABLE = 4.7, YARDWAYS = lines([[-6, 27, -27.6, 20], [-6, 27, -4, 18], [-4, 18, -4, 3], [-6, 27, 17, 24], [-27.6, 20, -22, 0], [17, 24, 22, 0]]);
  const yardHoles = twice([[-18, 10.8, 1.3], [9, 10.8, 1.3], [-9.6, 1.8, 1.3], [-12, 26.6, 1.4], [10.6, 27.6, 1.4], [26.6, 11, 1.4]]);
  function yardGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), r = Math.hypot(x, y);
    kinds[i] = KIND_ROAD;
    if (r < TABLE) { // the turntable, its bridge in line with the middle track
      if (r > TABLE - .3) return rampOf([150, 144, 136])[r > TABLE - .12 ? 1 : 3];
      if (Math.abs(y) < 1.3) return railAt(x, y, ix, iy) || plank(y, x, true, ix, iy);
      return Math.abs(r - TABLE + .9) < .08 ? rampOf([96, 104, 112])[4] : toneOf(ASH, .12 + (noise(x * 1.4, y * 1.4) - .5) * .5, ix, iy);
    }
    const pit = hole(yardHoles, x, y, ix, iy), wide = 15.4 + (noise(x * .7, 3) - .5) * 1.2, way = distanceTo(YARDWAYS, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .8;
    if (pit) return pit;
    if (Math.abs(y) < wide) {
      const near = RAILS.reduce((a, t) => Math.abs(y - t) < Math.abs(a) ? y - t : a, 9), rail = railAt(x, near, ix, iy);
      if (rail) return way < 1.5 && Math.abs(Math.abs(near) - .62) > .07 ? plank(y, x, true, ix, iy) : rail; // boards where a road crosses
      return toneOf(GRAVEL, .42 + (fine - .5) * .5 + (noise(x * .6, y * .6) - .5) * .4 - (noise(x * .4 + 9, y * .9) > .66 ? .3 : 0), ix, iy);
    }
    if (way < 1.6) return toneOf(ASH, .45 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .7) < .16 ? .25 : 0), ix, iy);
    if (Math.abs(y) > 25.4 + (noise(x * .3, 7) - .5) * 5 && Math.abs(x - Math.sign(y) * -6) > 8) { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((x + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
    if (noise(x * .26 + 3, y * .26 + 8) > .5) { kinds[i] = KIND_GRASS; return grassAt([[72, 78, 46], [98, 104, 54], [128, 128, 66], [156, 148, 82], [180, 168, 100]], x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(ASH, .4 + noise(x * 1.5, y * 1.5) * .55 + (fine - .5) * .25, ix, iy);
  }
  function placeYard() {
    both(s => {
      for (const [k, [x, y, kind]] of [[-26, 4.4, 'closed'], [-12.6, 4.4, 'coal'], [9.4, 4.4, 'closed'], [-29, 13.2, 'coal'], [-15.6, 13.2, 'closed'], [-9, 13.2, 'tank'], [4, 13.2, 'closed'], [10.6, 13.2, 'sand'], [25, 13.2, 'closed']].entries()) wagon(x * s, y * s, kind, k);
      waterTower(24.4 * s, 18.6 * s); chimney(-24.2 * s, 21 * s, s > 0 ? 6 : 9); chimney(15.4 * s, 17.4 * s, s > 0 ? 6 : 8);
      heap(19.6 * s, 20 * s, 1.7, [54, 50, 58], 3); heap(22.4 * s, 23.6 * s, 1.5, [54, 50, 58], 5); heap(-30 * s, 23.4 * s, 1.4, [150, 122, 86], 7);
      lookout(-22.4 * s, 11 * s, 3.6, s);
    });
    homes([[[-22.2, 18.4, -15.4, 23], [3.4, 5], [SLATE], [BRICK, OLDBRICK]], [[2.8, 18.2, 9.6, 22.8], [3.4, 5], [SLATE], [OLDBRICK, BRICK]], [[27, 20.4, 31, 24], [3.4, 4.8], [TILE, SLATE], [BRICK, PLASTER]]]);
    walls([[-31, 17.6, -27.4, 18.05], [12.6, 26.4, 13.05, 30]]);
    bags([[-5.6, -2.4, false, 4, 1], [-2.4, 5.8, true, 3, 1], [-18.6, 1.4, false, 3, 1], [-19.6, -2.4, false, 4, 1], [-25, 1.6, true, 4, 1], [-8, 16.4, true, 4, -1], [-.6, 16.2, true, 4, -1], [-23.6, 24, true, 4, -1], [14.6, 22.4, false, 4, 1], [19.6, 16.6, true, 4, -1]]);
    crates([[-13.4, 17, 1], [-3, 21.4, 1], [-1.8, 21.8, .8], [12, 23.4, 1], [-16, .8, 1.1], [16.4, 2, 1], [-24.4, -2.6, .9]]);
    tents([[-14.6, 28, -11.6, 31], [-1.6, 28.6, 1.4, 31.6]]);
    rows('fence', [[-31, 26, -25, 26], [15, 29.4, 24, 29.4]], 3);
    plant(twice([[-31.6, 28], [-24.6, 29.6], [-17.6, 27.4], [8.6, 31.4], [20.4, 27.4], [27, 28], [31.4, 17], [-26, 15.8]]));
  }

  MAPS.push(
    { ...none, name: '사막 유전', about: '시추탑이 줄지어 불타오르고 송유관이 길을 막는 모래벌판', hint: '시추탑과 기름 탱크는 포탄에 맞으면 터지고 옆으로 불이 번집니다. 연료는 넉넉합니다', ground: wellGround, place: placeWells, prepare: MAPS[3].prepare, craters: wellHoles, trees: [6, 7, 8], turf: .16, dim: 1.06, air: 'sand', oil: true, gale: true, fuel: 1.35, roof: '#d8b182', leafTones: MAPS[3].leafTones, song: 30,
      bases: [[-26, 8], [26, -8]], front: slant(-26, 8),
      points: points([['아군 본부', 'base', -26, 8], ['서쪽 채유장', 'fuel', -19, -17.6], ['송유관 갈림길', 'manpower', -14.6, .8], ['인부 숙소', 'fuel', -20.6, 22.4], ['북쪽 유정', 'victory', -3, -21], ['첫 유정', 'victory', 0, 0], ['남쪽 유정', 'victory', 3, 21], ['정유 천막', 'fuel', 20.6, -22.4], ['동쪽 송유관', 'manpower', 14.6, -.8], ['동쪽 채유장', 'fuel', 19, 17.6], ['적 본부', 'base', 26, -8]]) },
    { ...none, name: '사막 저유소', about: '사막을 흐르는 강의 다리 세 개와 다리목마다 늘어선 기름 탱크', hint: '다리목의 기름 탱크를 터뜨리면 한동안 불길이 길을 막습니다. 건너기 전에 터뜨릴지, 건넌 뒤에 터뜨릴지 고르세요', ground: depotGround, place: placeDepot, prepare: MAPS[3].prepare, craters: depotHoles, trees: [6, 7, 8], turf: .16, dim: 1.04, air: 'sand', oil: true, roof: '#c89a70', leafTones: MAPS[3].leafTones, song: 31,
      wet: (x, y) => Math.abs(y - flowY(x)) < flowHalf(x) && !onSpan(x, y), bridge: onSpan, flow: (x, y) => [.8, (flowY(x + .5) - flowY(x - .5)) * .8], lane: (x, y) => [x, y - flowY(x)],
      bases: [[-7, 26], [7, -26]], front: slant(-7, 26),
      points: points([['아군 본부', 'base', -7, 26], ['펌프장', 'fuel', -22, 14.4], ['남쪽 다리목', 'manpower', -1.4, 13.6], ['유조차 차고', 'fuel', 9.2, 27], ['북쪽 탱크 단지', 'victory', -18.6, -11], ['가운데 다리', 'victory', 0, 0], ['남쪽 탱크 단지', 'victory', 18.6, 11], ['드럼통 야적장', 'fuel', -9.2, -27], ['북쪽 다리목', 'manpower', 1.4, -13.6], ['적 펌프장', 'fuel', 22, -14.4], ['적 본부', 'base', 7, -26]]) },
    { ...none, name: '조차장', about: '늘어선 화차 사이로 숨어들고 지나가는 열차를 피해 건너는 철도 기지', hint: '화차 너머는 보이지 않습니다. 기적이 울리면 본선 두 줄에서 비켜서세요', ground: yardGround, place: placeYard, craters: yardHoles, turf: .12, train: MAIN, roof: '#6e6864', song: 32,
      bases: [[-6, 27], [6, -27]], front: slant(-6, 27),
      points: points([['아군 본부', 'base', -6, 27], ['모래 하치장', 'fuel', -28, 20], ['남쪽 건널목', 'manpower', -4, 17.6], ['석탄 하치장', 'fuel', 16.6, 24], ['서쪽 신호소', 'victory', -22, 0], ['전차대', 'victory', 0, 0], ['동쪽 신호소', 'victory', 22, 0], ['북쪽 석탄 하치장', 'fuel', -16.6, -24], ['북쪽 건널목', 'manpower', 4, -17.6], ['북쪽 모래 하치장', 'fuel', 28, -20], ['적 본부', 'base', 6, -27]]) });

  /* ---------- what two older battlefields lacked ---------- */
  const more = (name, add) => { const m = MAPS.find(q => q.name === name), was = m.place; m.place = () => { was(); add(); }; };
  more('구름 고개', () => both(s => mast(-12.4 * s, -10.4 * s, 9)));
  more('무명 고지', () => both(s => lookout(-6 * s, 4.4 * s, 3.4, s)));
}
