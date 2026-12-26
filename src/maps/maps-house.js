// A house of four storeys for the mission that climbs it (missions-indoor.js). It belongs to that mission alone, so it is in HOUSES and not in MAPS.
// The storeys are four floor plans for indoorMap() (maps-indoor.js), laid side by side on one sheet of paper: whoever climbs the stairs is put down on the next plan.
// Each plan is written in its own numbers, from 0 to 27 both ways. The first storey lies at the bottom of the picture, the roof at the top.
//   at, face   where the squads arrive and which way they look      up   the foot of the stairs to the next storey
//   rooms      the points to take, numbers in POINTS                guards   [type, x, y, looks, from which level on, 'rove' for those who go after a noise]
'use strict';
const HOUSES = {};
const HOUSE_AT = [[3, 3], [-30, 3], [3, -30], [-30, -30]]; // the corner of each storey
const storeyAt = (x, y) => (x < 0 ? 1 : 0) + (y < 0 ? 2 : 0);
{
  const { FITTINGS, points, indoorMap } = mapKit;
  const STONE = [176, 170, 162], IRON = [84, 90, 102], RED_LAMP = [222, 74, 58], CANVAS = [150, 138, 104];
  Object.assign(FITTINGS, {
    stairs: { tall: true, high: 3.6, draw([x0, y0, x1, y1], seed) { // steps rising along the wall, away from whoever looks at them
      const along = x1 - x0 > y1 - y0, n = 9;
      for (let k = 0; k < n; k++) { const p = k / n, q = (k + 1) / n, z = .3 + k * .36; if (along) box(lerp(x1, x0, q), y0, 0, lerp(x1, x0, p), y1, z, STONE, seed + k); else box(x0, lerp(y1, y0, q), 0, x1, lerp(y1, y0, p), z, STONE, seed + k); }
    } },
    mast: { tall: true, high: 9, draw([x0, y0, x1, y1], seed) { // the radio mast on the roof
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      box(x0, y0, 0, x1, y1, .5, STONE, seed);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) capsule([x + a * .8, y + b * .8, .5], [x + a * .12, y + b * .12, 7.6], .09, .07, () => IRON, 'solid');
      for (let k = 1; k < 7; k++) { const w = .8 - k * .1, z = .5 + k; for (const [a, b, c, d] of [[-1, 1, 1, 1], [1, -1, 1, 1]]) capsule([x + a * w, y + b * w, z], [x + c * w, y + d * w, z + .6], .06, .06, () => IRON, 'solid'); }
      capsule([x, y, 7.6], [x, y, 8.6], .07, .05, () => IRON, 'solid'); sphere(x, y, 8.7, .2, RED_LAMP, 'solid');
    } },
    duct: { heavy: true, tough: 160, high: 1.5, draw(r, seed) { box(r[0], r[1], 0, r[2], r[3], 1.15, [150, 156, 156], seed); for (let a = r[0] + .2; a < r[2] - .1; a += .3) box(a, r[3] - .02, .25, a + .1, r[3] + .04, .95, IRON, seed); } },
    sandbags: { heavy: true, tough: 150, high: 1.3, draw([x0, y0, x1, y1], seed) {
      const along = x1 - x0 > y1 - y0, long = along ? x1 - x0 : y1 - y0;
      for (let row = 0; row < 3; row++) for (let a = (row % 2) * .3 + .3; a < long; a += .62) { const x = along ? x0 + a : (x0 + x1) / 2, y = along ? (y0 + y1) / 2 : y0 + a, z = .2 + row * .33; capsule(along ? [x - .16, y, z] : [x, y - .16, z], along ? [x + .16, y, z] : [x, y + .16, z], .24, .24, () => CANVAS, 'rough'); }
    } },
  });
  const STOREYS = [
    { name: '1층', at: [23.5, 23.5], face: -Math.PI * 3 / 4, up: [5, 3.5], rooms: [1, 2, 3],
      guards: [['rifle', 11, 12.5, .7, 0], ['rifle', 22.5, 4, 1.6, 0], ['assault', 4.5, 22.5, -.3, 1], ['rifle', 5, 5, .8, 0, 'rove']],
      walls: [[0, 9, 9, 9], [9, 0, 9, 9], [18, 0, 18, 10], [18, 10, 27, 10], [0, 17, 10, 17], [10, 17, 10, 27]],
      doors: [[9, 5, 2], [5, 9, 2], [18, 6, 2], [23, 10, 2], [10, 22, 2], [5, 17, 2]],
      floor: 'marble', floors: [[0, 0, 9, 9, 'tiles'], [18, 0, 27, 10, 'parquet'], [0, 17, 10, 27, 'tiles'], [12, 11, 17, 26, 'red']],
      things: [['stairs', 1, .5, 5, 2.5], ['column', 12, 9, 13, 10], ['column', 17, 14, 18, 15], ['column', 12, 19, 13, 20], ['column', 21, 14, 22, 15], ['counter', 13, 4.5, 16, 5.5], ['barricade', 14, 17.5, 16.5, 18.5], ['barricade', 20, 18, 21, 20.5], ['sofa', 1, 11, 2, 13.5], ['plant', .5, 15, 1.5, 16], ['cabinet', 10.5, .5, 13, 1.5], ['plant', 16, .5, 17, 1.5], ['bench', 24.5, 12, 26.5, 13], ['barricade', 6, 13, 8.5, 14],
        ['desk', 20, 2, 22, 3], ['cabinet', 25.5, 1, 26.5, 4], ['desk', 24, 7, 26, 8], ['table', 1.5, 19, 4, 20], ['table', 6, 24.5, 8.5, 25.5], ['shelf', .5, 22, 1.5, 25], ['crate', 6, 1, 7, 2], ['counter', 12, 24, 13, 26.5]] },
    { name: '2층', at: [4, 5], face: Math.PI / 4, up: [22, 4], rooms: [4, 5, 6],
      guards: [['rifle', 13.5, 4, 1.6, 0], ['mg', 6, 23.5, -1.6, 1], ['assault', 20, 22.5, -1.6, 0], ['rifle', 24, 13, 3.1, 0, 'rove'], ['rifle', 23, 7, 1.6, 2, 'rove']],
      walls: [[0, 11, 27, 11], [9, 0, 9, 11], [18, 0, 18, 11], [0, 15.5, 27, 15.5], [13, 15.5, 13, 27]],
      doors: [[5, 11, 2], [11.5, 11, 2], [22, 11, 2], [18, 7, 2], [3, 15.5, 2], [10, 15.5, 2], [17, 15.5, 2], [24, 15.5, 2], [13, 24, 2]],
      floor: 'parquet', floors: [[0, 11.5, 27, 15, 'red'], [0, 0, 9, 11, 'tiles'], [18, 0, 27, 11, 'tiles'], [15.5, 18, 24.5, 25, 'green']],
      things: [['stairs', 1, .5, 5, 2.5], ['stairs', 22, .5, 26, 2.5], ['shelf', 10, .5, 13, 1.5], ['shelf', 16.5, 2, 17.5, 5], ['cabinet', 10, 6.5, 11, 9], ['desk', 14.5, 7, 16.5, 8], ['barricade', 7, 13, 8, 15], ['barricade', 19, 11.5, 20, 13.5], ['plant', .5, 12.5, 1.5, 13.5], ['bench', 6, 5, 7, 7.5],
        ['desk', 2, 18, 4, 19], ['desk', 8, 18, 10, 19], ['desk', 2, 21, 4, 22], ['desk', 9, 21, 11, 22], ['cabinet', .5, 24, 1.5, 26.5], ['counter', 5, 21.5, 7.5, 22.5], ['table', 17, 19, 19.5, 20], ['table', 21, 23.5, 23.5, 24.5], ['counter', 18.5, 21, 21, 22], ['shelf', 14, 26, 17, 27], ['sofa', 25.5, 20, 26.5, 22.5], ['cabinet', 25, 5, 26, 7.5]] },
    { name: '3층', at: [22.5, 5], face: Math.PI * 3 / 4, up: [4, 23.5], rooms: [7, 8],
      guards: [['mg', 3, 7.5, 0, 1], ['rifle', 13, 5, .4, 0, 'rove'], ['rifle', 17, 23.5, -1.6, 0], ['assault', 24, 18, -1.6, 0], ['assault', 10, 21, -1.6, 2, 'rove']],
      walls: [[18, 0, 18, 9], [18, 9, 27, 9], [8, 0, 8, 27], [0, 17, 8, 17], [12.5, 13, 27, 13], [12.5, 13, 12.5, 27]],
      doors: [[18, 5, 2], [23, 9, 2], [8, 3, 2], [8, 13, 2], [8, 22, 2], [12.5, 16, 2], [12.5, 24, 2], [16, 13, 2], [24, 13, 2]],
      floor: 'marble', floors: [[0, 0, 8, 17, 'parquet'], [0, 17, 8, 27, 'tiles'], [18, 0, 27, 9, 'tiles'], [12.5, 13, 27, 27, 'parquet'], [15, 15.5, 24.5, 24.5, 'red'], [8.5, 9.5, 26.5, 12.5, 'red']],
      things: [['stairs', 22, .5, 26, 2.5], ['stairs', .5, 18.5, 2.5, 22.5], ['counter', 1, 4, 2, 6.5], ['counter', 4.5, 9.5, 5.5, 12], ['cabinet', .5, .5, 3, 1.5], ['desk', 1, 13, 3, 14], ['column', 11, 6, 12, 7], ['column', 15, 6, 16, 7], ['sofa', 12, .5, 14.5, 1.5], ['barricade', 9, 8.5, 11, 9.5], ['barricade', 18.5, 10, 19.5, 12], ['plant', 16, .5, 17, 1.5],
        ['table', 18, 18.5, 21.5, 20], ['counter', 15, 21.5, 17.5, 22.5], ['counter', 22, 16, 24, 17], ['shelf', 26, 18, 27, 21], ['desk', 22, 24.5, 24, 25.5], ['cabinet', 14, 14, 15, 16], ['crate', 6, 25.5, 7, 26.5], ['barricade', 9, 18, 11, 19]] },
    { name: '옥상', at: [4, 24], face: -Math.PI / 4, rooms: [9], low: true,
      guards: [['mg', 17.5, 9.5, 2.4, 0], ['rifle', 22, 10.5, 2.4, 0], ['assault', 13, 16, 2.4, 1], ['rifle', 8, 7, 1.6, 0, 'rove'], ['sniper', 24.5, 4, 2.4, 2]],
      walls: [[0, 18, 8, 18], [8, 18, 8, 27]], doors: [[4, 18, 2], [8, 22, 2]],
      floor: 'concrete', floors: [[0, 18, 8, 27, 'tiles'], [16, 3, 25, 12, 'edge'], [16.5, 3.5, 24.5, 11.5, 'concrete']],
      things: [['stairs', .5, 19, 2.5, 23], ['mast', 19, 4, 21.5, 6.5], ['sandbags', 15.5, 10, 16.5, 13], ['sandbags', 17.5, 12.5, 20.5, 13.5], ['sandbags', 23, 12.5, 26, 13.5], ['duct', 11, 12, 13, 14], ['duct', 4, 9, 7, 10.5], ['duct', 12, 21, 14, 23], ['duct', 19, 18, 21, 20], ['crate', 24, 21, 25, 22], ['crate', 25, 22, 26, 23], ['crate', 9.5, 16, 10.5, 17], ['duct', 9, 3, 11, 5], ['sandbags', 2, 14, 5, 15], ['crate', 15, 25, 16, 26], ['duct', 23, 25, 26, 26.5]] },
  ];
  const storeys = STOREYS.map((s, k) => { // from its own numbers to its place on the sheet
    const [X, Y] = HOUSE_AT[k], move = ([x0, y0, x1, y1, ...rest]) => [x0 + X, y0 + Y, x1 + X, y1 + Y, ...rest], spot = p => p && [p[0] + X, p[1] + Y];
    return { name: s.name, rooms: s.rooms, face: s.face, at: spot(s.at), up: spot(s.up), box: move([0, 0, 27, 27]), guards: s.guards.map(([type, x, y, ...rest]) => [type, x + X, y + Y, ...rest]),
      chart: indoorMap({ points: [], plan: { turns: 'one', shell: move([0, 0, 27, 27]), paper: true, low: s.low, floor: s.floor, walls: s.walls.map(move), doors: s.doors.map(([x, y, ...rest]) => [x + X, y + Y, ...rest]), floors: s.floors.map(move), things: s.things.map(([kind, ...r]) => [kind, ...move(r)]) } }) };
  });
  const flags = [['경비실', 0, 22.5, 6], ['로비', 0, 14.5, 14.5], ['식당', 0, 5.5, 22.5], ['문서실', 1, 13.5, 5], ['타자실', 1, 6.5, 20], ['회의실', 1, 20, 21], ['통신실', 2, 4, 8], ['작전실', 2, 19.5, 21.5], ['무전탑', 3, 20, 9.5]];
  HOUSES.sweep = Object.assign(indoorMap({
    name: '청사 별관', about: '세 층과 옥상으로 된 건물. 한 층씩 소탕하며 올라간다', mode: 'sweep', song: 19,
    bases: [storeys[0].at, [0, 0]], front: [storeys[0].face, 0], out: [1.5, 1.5],
    points: [['계단', 'base', ...storeys[0].at], ...flags.map(([name, k, x, y]) => [name, 'manpower', x + HOUSE_AT[k][0], y + HOUSE_AT[k][1]]), ['', 'base', 0, 0]],
    plan: { turns: 'one', shell: [3, 3, 30, 30], paper: true, walls: [], doors: [], floors: [], things: [] },
  }), {
    storeys, doors: storeys.flatMap(s => s.chart.doors),
    ground: (x, y, ix, iy, i) => storeys[storeyAt(x, y)].chart.ground(x, y, ix, iy, i),
    wet: (x, y) => storeys[storeyAt(x, y)].chart.wet(x, y),
    place: () => { for (const s of storeys) s.chart.place(); },
  });
}
