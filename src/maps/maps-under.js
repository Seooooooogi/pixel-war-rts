// Two battlefields indoors: the library and the depot under the city. Helpers are in maps-front.js.
'use strict';
{
  const { points } = mapKit;
  /* ---------- indoors: the library ---------- */
  const { indoorMap, FLOORS, FITTINGS } = mapKit;
  const maze = []; // the stacks: long shelves with gaps that never face each other
  for (const [k, x] of [-12.5, -9.5, -6.5, -3.5, 3.5, 6.5, 9.5, 12.5].entries()) for (const [a, b] of k % 2 ? [[-25, -22.5], [-20.5, -17], [-15, -11.5]] : [[-23.5, -19], [-17, -13]]) maze.push(['shelf', x - .5, a, x + .5, b]);
  const library = indoorMap({
    name: '도서관', about: '서가가 미로처럼 늘어선 서고와 높은 열람실에서 벌이는 실내전', hint: '서가는 시야와 총알을 막지만 수류탄과 폭약에 무너집니다. 모퉁이마다 돌격 분대가 유리합니다',
    song: 11, bases: [[-25.5, 0], [25.5, 0]], front: [0, Math.PI], out: [2.5, 2.5],
    points: [['아군 본부', 'base', -25.5, 0], ['고문서실', 'fuel', -21, -17.5], ['서쪽 열람석', 'manpower', -13.5, 0], ['제본실', 'fuel', -21, 17.5], ['북쪽 서고', 'victory', 0, -17.5], ['대열람실', 'victory', 0, 0], ['남쪽 서고', 'victory', 0, 17.5], ['지도실', 'fuel', 21, -17.5], ['동쪽 열람석', 'manpower', 13.5, 0], ['신문 보관실', 'fuel', 21, 17.5], ['적 본부', 'base', 25.5, 0]],
    plan: {
      turns: 'two', shell: [-31, -26, 31, 26],
      walls: [[-20, -8.5, -20, 8.5], [-31, -8.5, 31, -8.5], [-15.5, -26, -15.5, -8.5], [15.5, -26, 15.5, -8.5]],
      doors: [[-20, -5, 2], [-20, 5, 2], [-26, -8.5, 2], [26, -8.5, 2], [-17.5, -8.5, 1.5], [17.5, -8.5, 1.5], [-9, -8.5, 2], [0, -8.5, 3, 'arch'], [9, -8.5, 2], [-15.5, -21, 2], [-15.5, -12, 2], [15.5, -21, 2], [15.5, -12, 2]],
      floors: [[-31, -8, -20, 8, 'concrete'], [-15.5, -26, 15.5, -8.5, 'parquet'], [-31, -26, -15.5, -8.5, 'parquet'], [15.5, -26, 31, -8.5, 'tiles'], [-20, -8, 20, 8, 'marble'], [-17, -2, 17, 2, 'green'], [-24.5, -21, -17.5, -14, 'red']],
      things: [
        ...maze.filter(([, x0, y0, x1, y1]) => !(Math.abs((x0 + x1) / 2) < 5 && y0 < -13.5 && y1 > -21)), ['table', -1.5, -23.5, 1.5, -22.5], ['barricade', -2.5, -15.5, -1, -14.5], ['barricade', 1, -20.5, 2.5, -19.5],
        ['table', -10.5, -5.5, -7, -4.5], ['table', -10.5, 4.5, -7, 5.5], ['table', -4.5, -5.5, -2, -4.5], ['table', 2, -5.5, 4.5, -4.5], ['column', -5.5, -3, -4.5, -2], ['column', -5.5, 2, -4.5, 3], ['column', -12, -7.5, -11, -6.5], ['column', -12, 6.5, -11, 7.5],
        ['counter', -7.5, -1.5, -6.5, 1.5], ['sofa', -18.5, -7.5, -16.5, -6.5], ['barricade', -15.5, 2.5, -13.5, 3.5], ['barricade', -15.5, -3.5, -13.5, -2.5], ['plant', -19, 6.5, -18, 7.5],
        ['shelf', -30.5, -25, -29.5, -20], ['shelf', -27.5, -23.5, -26.5, -17], ['desk', -24, -24, -22, -23], ['cabinet', -18, -25, -17, -23], ['counter', -23.5, -14, -21, -13], ['desk', -30, -12, -28, -11], ['cabinet', -30.5, -18, -29.5, -15],
        ['cabinet', 29.5, -25, 30.5, -21], ['table', 18, -24, 21, -23], ['barricade', 23.5, -21, 25, -20], ['counter', 18, -15, 20.5, -14], ['shelf', 26.5, -18, 27.5, -12], ['desk', 21, -11.5, 23, -10.5], ['sofa', 29.5, -16, 30.5, -13.5],
        ['crate', -30.5, -7.5, -29.5, -6.5], ['crate', -29, -7.5, -28, -6.5], ['desk', -30, 4.5, -28, 5.5], ['shelf', -23, 6.5, -21, 7.5],
      ],
    },
  });

  /* ---------- the depot under the city: engines over their pits, a turntable, no light from above ---------- */
  const PITS = frontKit.lines([[-23.5, -11, -20.5, 7], [-8, -23, -5, -10], [5, -23, 8, -10]]).map(([a, b, c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]).filter((r, k, all) => all.findIndex(q => q.join() === r.join()) === k), PIT = 1;
  const inPit = (x, y) => PITS.some(([a, b, c, d]) => x > a + .5 && x < c - .5 && y > b && y < d), nearRail = (x, y) => PITS.some(([a, b, c, d]) => x > a && x < c && y > b - 3 && y < d + 3);
  FLOORS.table = (x, y, ix, iy) => { const r = Math.hypot(x, y), a = Math.abs(y); return r > 4.3 ? FLOORS.concrete(x, y, ix, iy) : r > 4.05 ? rampOf(frontKit.IRON)[1] : a < 1.7 ? (Math.abs(a - .62) < .08 ? rampOf(frontKit.IRON)[4] : frontKit.plank(x, y, true, ix, iy)) : toneOf(frontKit.ASH, .3 + noise(x * 2, y * 2) * .4, ix, iy); };
  FITTINGS.engine = { tall: true, high: 3, draw([x0, y0, x1, y1], seed) { // a locomotive without its wheels, on blocks; along y
    const x = (x0 + x1) / 2, green = seed % 2 ? [66, 92, 78] : [92, 66, 62];
    box(x0 + .1, y0, .3, x1 - .1, y1, .8, frontKit.SOOT, seed); capsule([x, y0 + 1.6, 1.45], [x, y1 - .6, 1.45], .72, .72, () => green, 'solid'); box(x0 + .1, y0, .8, x1 - .1, y0 + 1.7, 2.5, green, seed + 3); box(x0, y0 - .1, 2.5, x1, y0 + 1.8, 2.65, frontKit.SOOT, seed);
    capsule([x, y1 - 1, 2], [x, y1 - 1, 2.7], .22, .26, () => frontKit.SOOT, 'solid'); sphere(x, lerp(y0, y1, .55), 2.2, .3, [214, 174, 92], 'solid');
  } };
  FITTINGS.drums = { tough: 40, high: 1.2, draw([x0, y0, x1, y1]) { for (const [k, [u, v]] of [[.3, .3], [.75, .35], [.5, .75]].entries()) capsule([lerp(x0, x1, u), lerp(y0, y1, v), .25], [lerp(x0, x1, u), lerp(y0, y1, v), .75], .24, .24, () => [[70, 102, 110], frontKit.RUSTY, [176, 142, 66]][k], 'solid'); } };
  const depot = indoorMap({
    name: '차량기지', about: '멈춘 기관차와 정비 구덩이 사이에서 벌이는 땅속 실내전', hint: '정비 구덩이에 들어가면 어느 쪽에서 쏴도 잘 맞지 않습니다. 바짝 다가온 적과 수류탄은 조심하세요',
    song: 12, bases: [[0, 26], [0, -26]], front: [-Math.PI / 2, Math.PI / 2], out: [2.5, 2.5],
    points: [['아군 본부', 'base', 0, 26], ['공구실', 'fuel', -22, 20], ['남쪽 선로', 'manpower', 0, 13], ['휴게실', 'fuel', 22, 20], ['서쪽 정비고', 'victory', -22, -2], ['전차대', 'victory', 0, 0], ['동쪽 정비고', 'victory', 22, 2], ['배터리실', 'fuel', -22, -20], ['북쪽 선로', 'manpower', 0, -13], ['부품실', 'fuel', 22, -20], ['적 본부', 'base', 0, -26]],
    plan: {
      turns: 'two', shell: [-30, -30, 30, 30], under: true, tile: [168, 142, 84], floor: 'concrete',
      walls: [[-14, -30, -14, 30], [-30, 13, -14, 13], [-30, -13, -14, -13], [-14, 21, 14, 21]],
      doors: [[-14, 25, 2], [-14, 17, 2], [-14, 9, 3, 'arch'], [-14, 0, 2], [-14, -8, 3, 'arch'], [-14, -17, 2], [-14, -25, 2], [-25, 13, 2], [-18, 13, 2], [-25, -13, 2], [-18, -13, 2], [-9, 21, 2], [0, 21, 3, 'arch'], [9, 21, 2]],
      floors: [[-9, -21, -4, -5, 'rails'], [4, -21, 9, -5, 'rails'], [-24.5, -13, -19.5, 13, 'rails'], [-5, -5, 5, 5, 'table'], [-30, 13, -14, 30, 'tiles'], [-30, -30, -14, -13, 'concrete'], [-13, 21, 13, 30, 'tiles'], [-13, -4.5, -12, 20, 'edge']],
      things: [
        ['engine', -7.5, -19.5, -5.5, -13.5], ['engine', 5.5, -9.5, 7.5, -4], ['engine', -23, 3.5, -21, 9.5],
        ['pillar', -12, -12.5, -11, -11.5], ['pillar', -12, -4.5, -11, -3.5], ['pillar', -12, 11.5, -11, 12.5], ['pillar', -2.5, -9, -1.5, -8], ['pillar', 1.5, -18, 2.5, -17], ['pillar', -17.5, -7.5, -16.5, -6.5], ['pillar', -28, 4.5, -27, 5.5],
        ['barricade', -2.5, -16, -.5, -15], ['crate', 2, -12, 3, -11], ['crate', 10.5, -14, 11.5, -13], ['cabinet', 11.5, -19.5, 12.5, -17.5], ['barricade', -10.5, -1, -9.5, 1.5], ['drums', -11.5, 5, -10.5, 6], ['barricade', -4.5, 5.5, -2.5, 6.5], ['bench', -12.5, 15, -11.5, 17],
        ['cabinet', -29.5, -9, -28.5, -5], ['barricade', -27.5, -3, -25.5, -2], ['drums', -28, 0, -27, 1], ['barricade', -18.5, -3.5, -17.5, -1], ['crate', -16, 3.5, -15, 4.5], ['crate', -19, 7, -18, 8], ['table', -29, 9.5, -27, 10.5], ['drums', -16.5, -11.5, -15.5, -10.5],
        ['shelf', -29.5, 15, -28.5, 20], ['counter', -25, 17.5, -22, 18.5], ['cabinet', -20, 28.5, -17.5, 29.5], ['table', -26, 24, -23, 25], ['shelf', -18, 18, -17, 22], ['crate', -29.5, 27, -28.5, 28],
        ['cabinet', -29.5, -28, -28.5, -24], ['cabinet', -26, -19, -25, -16.5], ['barricade', -20.5, -24, -18, -23], ['counter', -20, -17.5, -17, -16.5], ['drums', -24, -28.5, -23, -27.5], ['shelf', -29.5, -20, -28.5, -15],
        ['desk', -11.5, 28, -9.5, 29], ['crate', 10.5, 28, 11.5, 29], ['crate', 8.5, 28.5, 9.5, 29.5], ['sofa', -6, 28.5, -4, 29.5],
      ],
    },
  });
  { // the pits are cut into the finished floor, as the trenches are
    const flat = depot.ground, PITWALL = [148, 138, 124];
    let depth = 0;
    Object.assign(depot, {
      dug: (x, y) => inPit(x, y) ? 1 : 0, deep: (x, y) => inPit(x, y) ? PIT : 0, sunk: () => depth,
      ground(x, y, ix, iy, i) {
        depth = 0;
        if (!inPit(x, y)) return flat(x, y, ix, iy, i);
        kinds[i] = KIND_ROAD;
        for (let h = 0; h <= PIT; h += .05) { const px = x - h * 1.2247, py = y - h * 1.2247; if (inPit(px, py)) continue; depth = h; return h < .1 ? rampOf([204, 160, 62])[3] : rampOf(PITWALL)[clamp((inPit(px + .3, py) ? 2 : 3) - (h > .6 ? 1 : 0) - (((px + py) * 1.2 + 90) % 1 < .1 || h * 4 % 1 < .16 ? 1 : 0), 0, 4)]; }
        depth = PIT; return toneOf(frontKit.ASH, .15 + noise(x * 2, y * 2) * .45, ix, iy);
      },
    });
  }

  MAPS.push(library, frontKit.pass,
    { ...frontKit.none, name: '갈대 습지', about: '차량은 널빤지 둑길로만 다니고, 보병은 갈대밭에 숨어 다가가는 늪', hint: '갈대밭에서 총을 쏘지 않는 보병은 가까이 오기 전에는 보이지 않습니다. 차량은 둑길로만 다닙니다', ground: frontKit.marshGround, place: frontKit.placeMarsh, craters: [], turf: .2, grass: frontKit.MOSS, leafTones: [[150, 146, 76], [178, 168, 100], [120, 128, 62]], reeds: frontKit.reedsAt, wade: .68, sight: .85, song: 13, roof: '#a8905a',
      wet: frontKit.poolAt, ford: (x, y) => !frontKit.firm(x, y) && !frontKit.poolAt(x, y), bases: [[22, 24], [-22, -24]], front: [-Math.PI * .74, Math.PI * .26], points: points(frontKit.marshFlags) },
    { ...frontKit.none, name: '저유소', about: '포탄에 맞은 기름 탱크가 잇달아 터지고 땅이 불타는 항구 뒤편', hint: '기름 탱크 곁에 오래 서 있지 마세요. 포탄이나 수류탄에 터지면 둘레가 한동안 불탑니다', ground: frontKit.oilGround, place: frontKit.placeOil, craters: frontKit.oilHoles, turf: .12, oil: true, song: 14, roof: '#77706c',
      bases: [[-28, -4], [28, 4]], front: [.1, Math.PI + .1],
      points: points([['아군 본부', 'base', -28, -4], ['정유탑', 'fuel', -19, -19], ['서쪽 배관로', 'manpower', -15, 4], ['드럼통 야적장', 'fuel', -18, 20], ['북쪽 저유 탱크', 'victory', 0, -20], ['중앙 밸브실', 'victory', 0, 0], ['남쪽 저유 탱크', 'victory', 0, 20], ['펌프장', 'fuel', 18, -20], ['동쪽 배관로', 'manpower', 15, -4], ['유조차 차고', 'fuel', 19, 19], ['적 본부', 'base', 28, 4]]) },
    depot);
}
