// Turns a map somebody has drawn (editor.js) into a battlefield like those in MAPS. No screen and no storage here, so it also runs without a browser.
// A drawing ("plan") is plain data:
//   { id, name, look, rules: [..], cells, items: [..], points: [[x, y] x 11], hills }   hills: see forgehill.js
//   cells   SIDE x SIDE letters, one for each CELL_WIDE x CELL_WIDE world units, row by row from the upper corner; the letters are in FORGE.soil
//   items   [kind, x, y, turn] for a thing at a place, [kind, x0, y0, x1, y1] for one drawn as a line (FORGE.things[kind].line)
//   points  in the order and with the roles of FORGE.roles, the same on every map; which of them pass supplies on follows from where they are
// forge.chart(plan) gives the entry for MAPS. The editor changes the same plan and calls chart.refresh(); everybody else gets a finished one.
'use strict';
const FORGE = {
  side: 48, wide: 1.5, most: 260, mostTrenches: 60, title: 16,
  soil: { '.': '기본 땅', r: '흙길', p: '돌바닥', w: '밀밭', m: '진흙', '~': '물', f: '여울', b: '다리' },
  looks: { summer: '여름 들판', autumn: '가을 들판', winter: '눈 덮인 숲', desert: '사막' },
  rules: {
    rooms: ['창가 점령', '깃발 가까운 건물에 들어가면 안에서도 점령할 수 있습니다'],
    ambush: ['매복', '산울타리 옆에 가만히 있는 보병은 보이지 않습니다'],
    gale: ['모래폭풍', '반복해서 불어와 시야를 가립니다'],
    far: ['트인 시야', '양쪽 모두 1.3배 멀리 봅니다'],
    wheels: ['차량 전장', '차량이 싸고 연료가 넉넉합니다'],
  },
  roles: ['base', 'fuel', 'manpower', 'fuel', 'victory', 'victory', 'victory', 'fuel', 'manpower', 'fuel', 'base'],
  points: [[-23, 23], [-18, 0], [-9.5, 9], [0, 18], [-18, -18], [0, 0], [18, 18], [0, -18], [9.5, -9], [18, 0], [23, -23]],
  // line: drawn from end to end; 'axis' only along the map's two directions, 'free' in any. size: ground it covers. solid: a building
  things: {
    house: { name: '집', size: [4.6, 4], solid: true }, manor: { name: '이층집', size: [5.4, 4.6], solid: true }, church: { name: '교회', size: [10, 5.1], solid: true, fixed: true },
    ruin: { name: '폐허', size: [4.4, 3.8], solid: true }, tent: { name: '천막', size: [3, 3], solid: true, fixed: true },
    tree: { name: '나무', size: [1, 1], fixed: true }, rock: { name: '바위', size: [1.8, 1.8], fixed: true, wet: true }, crate: { name: '상자', size: [1, 1], fixed: true }, hay: { name: '건초', size: [1.4, 1], fixed: true },
    wall: { name: '돌담', line: 'axis' }, bags: { name: '모래주머니', line: 'axis' }, hedge: { name: '산울타리', line: 'free' }, fence: { name: '울타리', line: 'axis' },
    wire: { name: '철조망', size: [1, 5], turned: true }, trench: { name: '참호', line: 'free', ground: true }, crater: { name: '포탄 구덩이', size: [2.6, 2.6], fixed: true, ground: true },
  },
};
const forge = (() => {
  const { offMap, hole, still, soft, bakeSet, tallHedge, mudHouse, rock, boulder } = mapKit, N = FORGE.side, WIDTH = FORGE.wide, FIRST = -N * WIDTH / 2;
  const COBBLE = [[104, 98, 104], [124, 117, 118], [144, 136, 132], [164, 155, 146]], MUD = [[62, 50, 46], [82, 66, 56], [102, 84, 68], [124, 104, 82]], SLIME = [[52, 60, 56], [66, 76, 66], [84, 94, 78], [120, 128, 108]];
  const SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], ICE = [[92, 128, 158], [112, 150, 176], [136, 172, 192], [164, 194, 208]], DRY = [[112, 96, 74], [138, 118, 86], [164, 142, 100], [188, 168, 122], [208, 190, 146]];
  const DUNE = [[172, 136, 96], [196, 160, 112], [212, 180, 130], [226, 198, 150]], FALL = [[78, 72, 42], [112, 100, 48], [144, 126, 58], [172, 148, 70], [202, 174, 90]];
  const EARTH = [[92, 74, 58], [114, 93, 71], [136, 112, 84], [158, 133, 100]], PLANK = [122, 94, 66], BOARD = [146, 116, 82], SNOWY = [222, 230, 240], TIMBER = [150, 116, 84], CLAY = [220, 190, 148], ADOBE = [206, 168, 122], SANDSTONE = [196, 160, 118];
  // from: the built-in map whose trees and song it borrows (index in MAPS)
  const LOOKS = {
    summer: { from: 0, road: ROAD_TONES, trees: [0, 1, 2], roofs: [TILE, SLATE], walls: [PLASTER, STONE] },
    autumn: { from: 4, road: ROAD_TONES.map(c => c.map(v => v * .94)), trees: [9, 10, 11], turf: .13, grass: FALL, air: 'leaves', roofs: [TILE, SLATE], walls: [STONE, PLASTER] },
    winter: { from: 2, road: [[124, 112, 110], [148, 136, 130], [174, 164, 158], [198, 192, 190]], trees: [3, 4, 5], turf: .035, grass: DRY, white: true, dim: .8, ice: true, roofs: [SNOWY], walls: [TIMBER, PLASTER] },
    desert: { from: 3, road: [[166, 138, 106], [186, 158, 122], [202, 176, 140], [216, 194, 158]], trees: [6, 7, 8], turf: .16, dim: 1.06, air: 'sand', roof: '#d8b182' },
  };
  const DEEP = 1.3, WIDE = .95; // a trench, as in maps-war.js
  const round = v => Math.round(v * 10) / 10, seedOf = (x, y) => Math.abs(Math.round(x * 13 + y * 7)) % 997;
  const placeOf = (x, y) => [Math.floor((x - FIRST) / WIDTH), Math.floor((y - FIRST) / WIDTH)]; // column and row; may lie outside
  const isLine = it => !!FORGE.things[it[0]].line;
  const twin = it => isLine(it) ? [it[0], ...it.slice(1).map(v => round(-v) + 0)] : [it[0], round(-it[1]) + 0, round(-it[2]) + 0, it[3]];
  function rectOf(it) { // the ground an item covers
    if (isLine(it)) return [Math.min(it[1], it[3]), Math.min(it[2], it[4]), Math.max(it[1], it[3]), Math.max(it[2], it[4])];
    const [w, d] = FORGE.things[it[0]].size, [a, b] = it[3] ? [d, w] : [w, d];
    return [it[1] - a / 2, it[2] - b / 2, it[1] + a / 2, it[2] + b / 2];
  }

  /* ---------- one item becomes things ---------- */
  function put(it, look) {
    const from = things.length;
    build(it, look);
    if (lifted !== null && isLine(it)) for (const t of things.slice(from)) { // it may run over a hilltop, and then its ends do not show how high up the picture it reaches
      const [a, b, c, d] = t.rect, n = Math.ceil(Math.max(c - a, d - b)), parts = Array.from({ length: n }, (_, k) => screenBox([lerp(a, c, k / n), lerp(b, d, k / n), lerp(a, c, (k + 1) / n), lerp(b, d, (k + 1) / n)], t.height));
      const whole = screenBox(t.rect, t.height); t.box = whole.map((v, k) => k < 2 ? Math.min(v, ...parts.map(q => q[k])) : Math.max(v, ...parts.map(q => q[k])));
    }
  }
  function build(it, look) {
    const [kind, x, y] = it, L = LOOKS[look], seed = seedOf(x, y), r = rectOf(it), pick = list => list[seed % list.length];
    if (kind === 'house' || kind === 'manor') {
      const tall = kind === 'manor';
      if (look === 'desert') { const c = pick([ADOBE, CLAY]), z = tall ? 4.8 : 3; return building(r, z + 2, 650, k => k < 2 ? mudHouse(...r, z, c, k === 1) : ruin(...r, c, r[0] + 50, .5, 90), '건물'); }
      const z = tall ? 5.5 : 3.5, roofing = pick(L.roofs), wall = L.walls[(seed >> 1) % L.walls.length];
      building(r, z + 4, 650, k => k < 2 ? house(...r, z, roofing, wall, k === 1) : ruin(...r, wall, r[0] + 50, .5, 90), '건물');
    } else if (kind === 'church') {
      const [x0, y0, x1, y1] = r;
      building(r, 14, 1200, k => k < 2 ? church(x0, y0, k === 1) : (ruin(x0 + 3, y0, x1, y0 + 4.6, STONE, 91, .6, 110), ruin(x0, y0 + .4, x0 + 3.2, y0 + 4.7, STONE, 17, .95, 60)), '교회');
    } else if (kind === 'ruin') { const c = look === 'desert' ? ADOBE : pick([STONE, PLASTER]); still(r, 5, () => ruin(...r, c, seed)); }
    else if (kind === 'tent') { const c = TENT[x - y < 0 ? 0 : 1]; still(r, 3, () => camp(...r, c)); }
    else if (kind === 'tree') { const spots = []; spots[seed % 97] = [x, y]; const now = chart; if (now.trees !== L.trees) chart = { ...now, trees: L.trees }; try { plant(spots); } finally { chart = now; } } // its number decides its shape and when it sways
    else if (kind === 'rock') look === 'desert' ? boulder(x, y, .9, seed, SANDSTONE) : rock(x, y, .85, seed, look === 'winter');
    else if (kind === 'crate') soft('crate', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.4, k => k ? flattened(x - .5, y - .5, x + .5, y + .5, seed, WOOD, WOOD) : crate(x - .5, y - .5, 1, seed));
    else if (kind === 'hay') soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, k => k ? flattened(x - .6, y - .4, x + .6, y + .4, seed, HAY, HAY) : hayBale(x, y));
    else if (kind === 'wall') { const along = r[2] - r[0] >= r[3] - r[1]; coverWall(...(along ? [r[0], y - .22, r[2], y + .23] : [x - .22, r[1], x + .23, r[3]])); }
    else if (kind === 'bags') {
      const along = r[2] - r[0] >= r[3] - r[1], n = clamp(Math.round((along ? r[2] - r[0] : r[3] - r[1]) / .92), 2, 14), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
      coverBags(cx, cy, along, n, along ? (cy > 0 ? -1 : 1) : (cx > 0 ? 1 : -1)); // the ends curl back, away from the middle of the map
    } else if (kind === 'hedge' || kind === 'fence') {
      const [, x0, y0, x1, y1] = it, count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (kind === 'hedge' ? 2 : 3)));
      for (let k = 0; k < count; k++) { // short pieces, so a tank opens a gap
        const a = lerp(x0, x1, k / count), b = lerp(y0, y1, k / count), c = lerp(x0, x1, (k + 1) / count), d = lerp(y0, y1, (k + 1) / count), s = seed + k * 7, high = look === 'autumn';
        const box = [Math.min(a, c) - 1, Math.min(b, d) - 1, Math.max(a, c) + 1, Math.max(b, d) + 1];
        if (kind === 'hedge') soft('hedge', box, high ? 3.2 : 2.4, stage => stage ? flattened(a, b, c, d, s, LEAF_DEEP, high ? [170, 92, 46] : LEAF_MID) : high ? tallHedge(a, b, c, d, s) : hedge(a, b, c, d, s));
        else soft('fence', box, 1.5, stage => stage ? flattened(a, b, c, d, s, WOOD, WOOD) : fence(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)));
      }
    } else if (kind === 'wire') for (let k = 0; k < FORT.pieces; k++) {
      const w = { kind: 'wire', x, y, face: it[3] ? Math.PI / 2 : 0 }, [a, b] = pieceOf(w, k), s = seed + k * 5;
      soft('wire', [Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1], 1.7, stage => stage ? flattened(...a, ...b, s, WOOD, WIRE) : wireRow(w, k, s));
      Object.assign(things[things.length - 1], { tough: 55, strand: [...a, ...b] });
    }
  }

  /* ---------- the battlefield ---------- */
  function linksOf(points) { // neighbours share a border between their sectors; the same measure as prepareSectors()
    const near = new Int8Array(74 * 74).fill(-1), shared = new Map(), links = points.map(() => new Set());
    for (let j = 0; j < 74; j++) for (let i = 0; i < 74; i++) {
      const x = i - 36.5, y = j - 36.5; let best = 1e9;
      if (edgeOf(x, y) > .94) continue;
      points.forEach(([a, b], k) => { const d = Math.hypot(a - x, b - y) + (k % 10 ? 0 : 3); if (d < best) { best = d; near[j * 74 + i] = k; } });
      for (const n of [i ? near[j * 74 + i - 1] : -1, j ? near[(j - 1) * 74 + i] : -1]) { const k = near[j * 74 + i]; if (n >= 0 && n !== k) { const key = Math.min(n, k) * 11 + Math.max(n, k); shared.set(key, (shared.get(key) || 0) + 1); } }
    }
    for (const [key, n] of shared) if (n > 2) { const a = key / 11 | 0, b = key % 11; links[a].add(b); links[b].add(a); }
    return links.map(s => [...s].sort((a, b) => a - b));
  }
  function namesOf(points) { // by where they are, as on the built-in maps: north is up to the right
    const used = {}, KIND = { fuel: '연료 거점', manpower: '보급 거점', victory: '깃발' };
    return points.map(([x, y], k) => {
      if (k % 10 === 0) return k ? '적 본부' : '아군 본부';
      const far = Math.hypot(x, y) > 6, ns = far && Math.abs(y) > Math.abs(x) * .42 ? (y < 0 ? '북' : '남') : '', ew = far && Math.abs(x) > Math.abs(y) * .42 ? (x < 0 ? '서' : '동') : '', side = ns || ew ? (ns && ew ? ew === '동' ? ns + '동' : ns + '서' : ns + ew) + '쪽' : '가운데';
      const name = `${side} ${KIND[FORGE.roles[k]]}`; used[name] = (used[name] || 0) + 1;
      return used[name] > 1 ? `${name} ${used[name]}` : name;
    });
  }
  function make(plan) {
    let look, L, cells, damp, trenches = [], bins = [], depth = 0, hills = '', cutKey = '', cut = null; // cut: the heights with the trenches dug into them
    const craters = [];
    const letter = (i, j) => cells[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
    function smooth(x, y) { // the letter with the most weight among the four nearest cells, which rounds off the corners
      const u = (x - FIRST) / WIDTH - .5, v = (y - FIRST) / WIDTH - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = letter(i, j), q = letter(i + 1, j), r = letter(i, j + 1), s = letter(i + 1, j + 1);
      if (p === q && p === r && p === s) return p;
      const w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], l = [p, q, r, s];
      let best = p, top = -1;
      for (let k = 0; k < 4; k++) { let sum = 0; for (let n = 0; n < 4; n++) if (l[n] === l[k]) sum += w[n]; if (sum > top) { top = sum; best = l[k]; } }
      return best;
    }
    function soil(x, y) { // what the ground is at a spot; the same answer for the eye and for the rules
      const plain = smooth(x, y);
      if (plain === 'b' || plain === 'p') return plain;
      const rough = smooth(x + (noise(x * .8, y * .8) - .5) * 1.5, y + (noise(x * .8 + 40, y * .8) - .5) * 1.5);
      const got = rough === 'b' || rough === 'p' ? plain : rough;
      return got === 'f' && look === 'winter' ? '~' : got; // everything freezes
    }
    const isWet = c => c === '~' || c === 'f';
    function toTrench(x, y) {
      let best = 9;
      for (const [a, b, c, d] of bins[clamp(Math.floor(x) + 40, 0, 80)] || []) { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1), p = x - a - u * t, q = y - b - v * t; best = Math.min(best, p * p + q * q); }
      return Math.sqrt(best);
    }
    const rim = (x, y) => WIDE + (noise(x * 1.7, y * 1.7) - .5) * .22;
    function trenchPixel(x, y, ix, iy, off) { // as in maps-war.js: look down along the line of sight until it meets the far wall or the floor
      if (off < rim(x, y)) {
        for (let h = 0; h <= DEEP; h += .05) {
          const px = x - h * 1.2247, py = y - h * 1.2247;
          if (toTrench(px, py) < rim(px, py)) continue;
          depth = h;
          if (h < .09) return rgb(...EARTH[3]);
          const a = (px - py) * .7071, lit = toTrench(px + .3, py) < toTrench(px, py + .3) ? 3 : 2, low = h / DEEP * 1.7 + (bayerAt(ix, iy) - .5) * .5;
          if ((a * .8 + 50) % 1 < .11) return rampOf(PLANK)[clamp(Math.round(lit - low + .6), 0, 4)];
          return rampOf(PLANK)[clamp(Math.round(lit - low - .3 - (h * 4.4 % 1 < .22 ? 1 : 0) - (noise(a * 2, h * 6) > .66 ? 1 : 0)), 0, 4)];
        }
        depth = DEEP;
        const fx = x - DEEP * 1.2247, fy = y - DEEP * 1.2247;
        if (toTrench(fx, fy) < .5) return rampOf(BOARD)[Math.abs((fx + fy) * 2.6 % 1) < .24 ? 0 : 2];
        return toneOf(MUD, .1 + noise(fx * 2, fy * 2) * .4, ix, iy);
      }
      return off < 1.8 + (noise(x * 1.3, y * 1.3) - .5) * .7 ? toneOf(EARTH, .34 + (noise(x * 2.1, y * 2.1) - .5) * .7 + (1.6 - off) * .35, ix, iy) : 0; // what was dug out
    }
    function hillAt(x0, y0, ix, iy, i) { // the same ground seen on a slope: look for the spot that is met, paint it, light it
      const h = forgeHill.sight(cut, c.most, trenches.length ? -DEEP : 0, x0, y0), x = x0 + h * forgeHill.CLIMB, y = y0 + h * forgeHill.CLIMB, t = heightsOf(c), low = heightIn(t, x, y) - h;
      if (trenches.length && low > .09 && toTrench(x, y) < WIDE + .3 && !offMap(x, y, ix, iy)) {
        depth = -h; kinds[i] = KIND_BANK;
        const a = (x - y) * .7071, wall = low < DEEP - .12;
        if (!wall) return toTrench(x, y) < .5 ? rampOf(BOARD)[Math.abs((x + y) * 2.6 % 1) < .24 ? 0 : 2] : toneOf(MUD, .1 + noise(x * 2, y * 2) * .4, ix, iy);
        const dim = low / DEEP * 1.7 + (bayerAt(ix, iy) - .5) * .5;
        return rampOf(PLANK)[clamp(Math.round((a * .8 + 50) % 1 < .11 ? 3.1 - dim : 2.2 - dim - (low * 4.4 % 1 < .22 ? 1 : 0)), 0, 4)];
      }
      const seen = groundAt(x, y, ix, iy, i, true);
      depth = -h;
      return seen && forgeHill.light(seen, t, x, y, c.most, ix, iy, look, kinds[i] === KIND_GRASS || look === 'desert' && soil(x, y) === '.');
    }
    function meadow(x, y, ix, iy, i, fine) {
      kinds[i] = KIND_GRASS;
      if (look === 'winter') return toneOf(SNOW, .12 + noise(x * .5 + 3, y * .5) * .55 + noise(x * .13, y * .13 + 9) * .35 + (fine - .5) * .16, ix, iy);
      if (look === 'desert') { kinds[i] = KIND_BANK; return toneOf(DUNE, .3 + noise(x * .17 + 6, y * .17) * .55 + Math.sin(x * 2.1 + y * 3.4 + noise(x * .35, y * .35) * 9) * .1 + (fine - .5) * .14, ix, iy); }
      const v = noise(x * .9, y * .9) * .85 + noise(x * .16 + 5, y * .16) * (look === 'autumn' ? .4 : .3) + (fine - .5) * .5 - .06;
      return rgb(...(look === 'autumn' ? FALL[clamp(Math.floor(v * 4.2), 0, 4)] : GRASS[clamp(Math.floor(v * 4.2), 0, 3)]));
    }
    function groundAt(x, y, ix, iy, i, up) { // up: called from hillAt(), which has dealt with the inside of trenches
      depth = 0;
      if ((Math.abs(x) > 28 || Math.abs(y) > 28) && offMap(x, y, ix, iy)) return 0; // further in there is no rim
      const fine = hash(ix, iy);
      if (trenches.length) { const off = up ? Math.max(toTrench(x, y), 1) : toTrench(x, y); if (off < 2.3) { const c = trenchPixel(x, y, ix, iy, off); if (c) { kinds[i] = KIND_BANK; return c; } } }
      const c = soil(x, y);
      if (c === '~') {
        kinds[i] = KIND_WATER;
        let near = 0; // how much of the surroundings is dry: shallower there
        for (const [a, b] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (!isWet(smooth(x + a, y + b))) near += .25;
        if (look === 'winter') return Math.abs(noise(x * .55 + 20, y * .55) - .5) < .012 ? rgb(204, 222, 230) : toneOf(ICE, .42 + (noise(x * .5, y * .9 + 3) - .5) * .8 + near * .3, ix, iy);
        return toneOf(WATER_TONES, .12 + near * .6 + (noise(x * .6, y * .3) - .5) * .35, ix, iy);
      }
      if (c === 'f') { if (noise(x * 1.7, y * 1.7) > .5) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, noise(x * 3, y * 3) * .8, ix, iy); } kinds[i] = KIND_WATER; return toneOf(WATER_TONES, .6 + (noise(x * .6, y * .3) - .5) * .35, ix, iy); }
      if (c === 'b') { kinds[i] = KIND_ROAD; const slab = Math.floor((x + 40) * 1.2) + Math.floor((y + 40) * 1.2); return rampOf(STONE)[((x + 40) * 1.2 % 1 < .1 || (y + 40) * 1.2 % 1 < .1) ? 2 : slab % 2 ? 3 : fine > .9 ? 2 : 4]; }
      const pit = craters.length && hole(craters, x, y, ix, iy);
      if (pit) { kinds[i] = KIND_ROAD; return pit; }
      if (c === 'p') { const a = y * 1.9, row = Math.floor(a), stone = Math.floor(x * 1.9 + row % 2 * .5); kinds[i] = KIND_ROAD; return toneOf(COBBLE, .48 + (hash(stone, row) - .5) * .6 - (a - row < .16 ? .22 : 0) + (noise(x * .5 + 7, y * .5) > .66 ? -.2 : 0), ix, iy); }
      if (look !== 'winter' && damp[clamp(Math.floor((y - FIRST) / WIDTH), 0, N - 1) * N + clamp(Math.floor((x - FIRST) / WIDTH), 0, N - 1)]) { // a strip of bank along open water
        const s = .55 + noise(x * 1.5, y * 1.5) * .5;
        if (isWet(soil(x + s, y)) || isWet(soil(x - s, y)) || isWet(soil(x, y + s)) || isWet(soil(x, y - s))) { kinds[i] = KIND_BANK; return toneOf(BANK_TONES, .2 + noise(x * 3, y * 3) * .6, ix, iy); }
      }
      if (c === 'r') { kinds[i] = KIND_ROAD; return toneOf(L.road, .3 + noise(x * 1.6, y * 1.6) * .5 + (Math.abs(noise(x * .7, y * .7) - .5) < .04 ? -.18 : 0) + (fine > .96 ? .3 : 0), ix, iy); }
      if (c === 'w') { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((y + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
      if (c === 'm') { kinds[i] = KIND_ROAD; return noise(x * .42 + 11, y * .42) > .66 ? toneOf(SLIME, .12 + noise(x * 1.1, y * 2.2) * .55, ix, iy) : toneOf(MUD, .1 + noise(x * 1.5, y * 1.5) * .6 + noise(x * .2, y * .2 + 6) * .35 + (fine - .5) * .3, ix, iy); }
      return meadow(x, y, ix, iy, i, fine);
    }
    const c = {
      plan, custom: true, craters, ground: (...at) => (c.lift ? hillAt : groundAt)(...at), place: () => { for (const it of plan.items) put(it, look); }, streaks: () => ({ list: [] }), flow: () => [0, 0], about: '직접 만든 지도', out: [3, 3],
      soil, bridge: (x, y) => smooth(x, y) === 'b', wet: (x, y) => look !== 'winter' && soil(x, y) === '~',
      refresh() { // after the plan has changed
        look = plan.look; L = LOOKS[look]; cells = plan.cells;
        damp = new Uint8Array(N * N);
        for (let k = 0; k < N * N; k++) if (isWet(cells[k])) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = k % N + i, b = (k / N | 0) + j; if (a >= 0 && b >= 0 && a < N && b < N) damp[b * N + a] = 1; }
        trenches = plan.items.filter(it => it[0] === 'trench').map(it => it.slice(1));
        bins = trenches.length ? Array.from({ length: 81 }, (_, k) => trenches.filter(([a, , c]) => Math.min(a, c) - 3 < k - 39 && Math.max(a, c) + 3 > k - 40)) : [];
        craters.splice(0, craters.length, ...plan.items.filter(it => it[0] === 'crater').map(it => [it[1], it[2], 1.3]));
        const mud = cells.includes('m'), ford = cells.includes('f') && look !== 'winter', on = r => plan.rules.includes(r), names = namesOf(plan.points), links = linksOf(plan.points), [a, b] = [plan.points[0], plan.points[10]], face = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if ((plan.hills || '') !== hills) { hills = plan.hills || ''; Object.assign(c, { heights: null, lift: undefined, most: undefined, high: undefined }, hills && { high: true, ...forgeHill.shape(hills) }); }
        const key = hills && hills + trenches.join(';'); // only while there are hills
        if (key !== cutKey) { cutKey = key; cut = !hills ? null : !trenches.length ? heightsOf(c) : heightsOf({ lift: (x, y) => { const off = toTrench(x, y); return heightIn(heightsOf(c), x, y) - (off < rim(x, y) ? DEEP : 0); } }); }
        const base = MAPS[L.from], hints = plan.rules.map(r => FORGE.rules[r][1]);
        Object.assign(c, { name: plan.name, trees: L.trees, turf: L.turf, grass: L.grass, white: L.white, dim: L.dim, air: L.air, ice: L.ice, roof: L.roof, leafTones: base.leafTones, prepare: base.prepare, song: L.from,
          ford: ford ? (x, y) => soil(x, y) === 'f' : undefined, sunk: trenches.length || hills ? () => depth : undefined, deep: trenches.length ? (x, y) => clamp((WIDE + .1 - toTrench(x, y)) / .25, 0, 1) * DEEP : undefined,
          dug: trenches.length || mud ? (x, y) => { if (toTrench(x, y) < WIDE - .08) return 1; const s = soil(x, y); return s === 'm' ? 2 : s === 'f' && ford ? 3 : 0; } : undefined,
          rooms: on('rooms') || undefined, ambush: on('ambush') || undefined, gale: on('gale') || undefined, sight: on('far') ? 1.3 : undefined, wheels: on('wheels') ? .62 : undefined, fuel: on('wheels') ? 1.6 : undefined, hint: hints[0] || (hills ? '높은 곳에 선 쪽이 더 멀리 보고 더 잘 맞힙니다. 오르막에서는 느려집니다' : undefined),
          bases: [a.slice(), b.slice()], front: [face, face > 0 ? face - Math.PI : face + Math.PI], points: plan.points.map(([x, y], k) => ({ name: names[k], kind: FORGE.roles[k], x, y, links: links[k] })) });
        return c;
      },
    };
    return c.refresh();
  }

  /* ---------- plans as text ---------- */
  const fresh = (name, look = 'summer') => ({ id: Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name, look, rules: [], cells: '.'.repeat(N * N), items: [], points: FORGE.points.map(p => p.slice()), hills: '' });
  const copy = plan => ({ ...plan, rules: plan.rules.slice(), items: plan.items.map(it => it.slice()), points: plan.points.map(p => p.slice()) });
  const tidyName = s => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f\u007f]/g, '').trim().slice(0, FORGE.title) || '이름 없는 지도'; // some places write names as HTML
  function clean(raw) { // a plan from storage or from somebody else: everything is checked, whatever is not understood is left out or refused
    if (!raw || typeof raw !== 'object' || typeof raw.cells !== 'string' || !Array.isArray(raw.items) || !Array.isArray(raw.points)) throw Error('not a map');
    const num = v => { if (typeof v !== 'number' || !Number.isFinite(v)) throw Error('not a number'); return round(clamp(v, -36, 36)) + 0; };
    if (raw.cells.length !== N * N || [...raw.cells].some(c => !Object.hasOwn(FORGE.soil, c)) || raw.points.length !== 11) throw Error('wrong size');
    const seen = new Set(), items = [];
    for (const it of raw.items.slice(0, FORGE.most)) {
      if (!Array.isArray(it) || typeof it[0] !== 'string' || !Object.hasOwn(FORGE.things, it[0])) continue;
      const line = isLine(it), clear = line ? [it[0], num(it[1]), num(it[2]), num(it[3]), num(it[4])] : [it[0], num(it[1]), num(it[2]), it[3] ? 1 : 0], key = clear.join();
      if (seen.has(key) || (line && Math.hypot(clear[1] - clear[3], clear[2] - clear[4]) < .5)) continue;
      seen.add(key); items.push(clear);
    }
    return { id: /^[a-z0-9]{4,20}$/.test(raw.id) ? raw.id : fresh('').id, name: tidyName(raw.name), look: Object.hasOwn(FORGE.looks, raw.look) ? raw.look : 'summer', rules: Object.keys(FORGE.rules).filter(r => Array.isArray(raw.rules) && raw.rules.includes(r)), cells: raw.cells, items, points: raw.points.map(p => { if (!Array.isArray(p)) throw Error('no place'); return [num(p[0]), num(p[1])]; }), hills: forgeHill.clean(raw.hills, raw.cells) };
  }
  const pressed = cells => cells.replace(/(.)\1{2,}/g, (all, c) => `${all.length}${c}`), unpressed = text => { let out = ''; for (const [, n, c] of text.matchAll(/(\d*)(\D)/g)) { out += c.repeat(n ? Math.min(+n, N * N) : 1); if (out.length > N * N) break; } return out; };
  function toCode(plan) { // one line to copy; the id stays behind, so the copy is a map of its own
    const bytes = new TextEncoder().encode(JSON.stringify([plan.name, plan.look, plan.rules, pressed(plan.cells), plan.items, plan.points, ...(plan.hills ? [pressed(plan.hills)] : [])]));
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return 'PXMAP1.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromCode(text) {
    const m = /PXMAP1\.([\w-]+)/.exec(String(text).replace(/\s+/g, ''));
    if (!m || m[1].length > 200000) throw Error('no code');
    const [name, look, rules, cells, items, points, hills] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    return clean({ name, look, rules, cells: unpressed(String(cells)), items, points, hills: hills && unpressed(String(hills)) });
  }

  /* ---------- a first drawing to go on from ---------- */
  function paint(plan, test, c) { const out = [...plan.cells]; for (let k = 0; k < N * N; k++) { const x = FIRST + (k % N + .5) * WIDTH, y = FIRST + ((k / N | 0) + .5) * WIDTH; if (test(x, y)) out[k] = c; } plan.cells = out.join(''); }
  const away = (x, y, [a, b, c, d]) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v), 0, 1); return Math.hypot(x - a - u * t, y - b - v * t); };
  const both = list => list.flatMap(it => [it, twin(it)]);
  const STARTS = {
    empty: { name: '빈 땅', make: () => {} },
    river: { name: '강과 다리', make(p) {
      const winds = (x, y) => (x - y) / R2 - Math.sin((x + y) * .11) * 2.2;
      paint(p, (x, y) => away(x, y, [-23, 23, 0, 0]) < 1.5 || away(x, y, [0, 0, 23, -23]) < 1.5 || away(x, y, [-23, 23, -18, 0]) < 1 || away(x, y, [23, -23, 18, 0]) < 1, 'r');
      paint(p, (x, y) => Math.abs(winds(x, y)) < 2.9, '~');
      paint(p, (x, y) => Math.abs(winds(x, y)) < 2.9 && Math.abs(Math.abs(x + y) / R2 - 24) < 3.6, 'f');
      paint(p, (x, y) => Math.abs((x - y) / R2) < 4.6 && Math.abs(x + y) / R2 < 3.6, 'b');
      paint(p, (x, y) => Math.abs(x + 27) < 4 && Math.abs(y + 9) < 5 || Math.abs(x - 27) < 4 && Math.abs(y - 9) < 5, 'w');
      p.items = both([['house', -3.5, 8.5, 0], ['manor', -15, -4.5, 1], ['house', 5, 17, 1], ['house', -24, 5, 0], ['house', -14, 17, 1], ['tent', -29, 22, 0], ['tent', -23, 29, 0], ['bags', -8, 1, -8, 5], ['bags', -7, 3.5, -3, 3.5], ['wall', -13, -19, -9, -19], ['wall', -23, -14, -23, -10], ['hedge', -31, 9, -27, 15], ['hedge', -10, 25, -3, 25], ['crate', -11, 5, 0], ['crate', -20, 9, 0], ['hay', -26, -7, 0], ['hay', -28, -11, 0], ['tree', -31, 5, 0], ['tree', -29, -17, 0], ['tree', -16, 23, 0], ['tree', -7, 30, 0], ['tree', -24, -21, 0], ['tree', 5, 31, 0], ['tree', -31, -3, 0], ['tree', -12, -25, 0]]);
    } },
    town: { name: '작은 도시', make(p) {
      paint(p, (x, y) => [-18, 0, 18].some(s => Math.abs(x - s) < 2.3 || Math.abs(y - s) < 2.3) || Math.max(Math.abs(x), Math.abs(y)) < 6, 'p');
      p.items = both([['manor', -12.5, -5, 0], ['house', -5, -12.5, 1], ['house', -13, 13.5, 0], ['manor', -25, -12.5, 0], ['house', -25.5, 6, 1], ['house', -12.5, -25, 0], ['manor', 6, -25.5, 0], ['ruin', -25, -5.5, 0], ['tent', -29.5, 21, 0], ['tent', -24, 29, 0], ['wall', -13, 5, -8, 5], ['wall', -13, 22, -8, 22], ['bags', -4, -4, -4, 0], ['bags', 2.5, -4, 6, -4], ['bags', -15, -20, -15, -16], ['bags', -20, -15, -16, -15], ['bags', -21, 3, -17, 3], ['crate', -9, -10, 0], ['crate', -21, 11, 0], ['fence', -31, 12, -22, 12], ['hedge', -5, 9, -5, 14], ['tree', -30, 15, 0], ['tree', -14, 27, 0], ['tree', -30, -18, 0], ['tree', -4, 31, 0], ['tree', -8, 13, 0], ['tree', -20, -30, 0]]);
      p.rules = ['rooms'];
    } },
    hill: { name: '고지', make(p) {
      paint(p, (x, y) => away(x, y, [-23, 23, -20, 8]) < 1 || away(x, y, [23, -23, 20, -8]) < 1 || away(x, y, [-23, 23, -7, 24]) < 1 || away(x, y, [23, -23, 7, -24]) < 1 || away(x, y, [-20, 8, -21, -16]) < 1 || away(x, y, [20, -8, 21, 16]) < 1, 'r');
      paint(p, (x, y) => Math.hypot(x + 28, y + 4) < 4 || Math.hypot(x - 28, y - 4) < 4, 'w');
      p.points = [[-23, 23], [-20, 4], [-10, 12], [2, 22], [-17, -17], [0, 0], [17, 17], [-2, -22], [10, -12], [20, -4], [23, -23]];
      p.items = both([['trench', -4.5, -3, -5, 2], ['trench', -5, 2, -2, 5.5], ['bags', -12, 2, -12, 6], ['bags', -4, 13, 0, 13], ['bags', -13, -14, -13, -10], ['wall', -25, 1, -21, 1], ['wall', -9, 26, -5, 26], ['house', -26, 11, 0], ['house', -12, 28, 1], ['ruin', -26, -10, 0], ['tent', -29, 20, 0], ['tent', -21, 29, 0], ['rock', -8, -4, 0], ['rock', -3, 9, 0], ['rock', -13, 8, 0], ['crater', -9, 0, 0], ['crater', -6, 7, 0], ['crater', -1, -9, 0], ['crate', -17, 13, 0], ['crate', -14, 17, 0], ['hedge', -30, 0, -28, 5], ['tree', -30, -14, 0], ['tree', -15, 25, 0], ['tree', -28, 14, 0], ['tree', -23, -20, 0], ['tree', 3, 29, 0], ['tree', -9, 18, 0], ['tree', -24, -2, 0]]);
      const near = (r, ...spots) => { const out = []; for (let k = 0; k < N * N; k++) { const x = FIRST + (k % N + .5) * WIDTH, y = FIRST + ((k / N | 0) + .5) * WIDTH; if (spots.some(([a, b]) => Math.hypot(x - a, y - b) < r)) out.push(k); } return out; };
      p.hills = forgeHill.raise(p, near(4, [-17, -17], [17, 17]), 9);
      p.hills = forgeHill.raise(p, near(5, [-2, -2], [2, 2]), 18);
    } },
  };
  function begin(name, look, start) { const p = fresh(tidyName(name), look); STARTS[start].make(p); return p; }

  /* ---------- can it be fought on? needs the map to be loaded ---------- */
  // Returns { level: 2 | 1, text, at: [x, y] } for each thing that is wrong. 2: no battle until it is put right; 1: worth knowing
  function check() {
    const out = [], P = chart.points, bad = (text, p, level = 2) => out.push({ level, text, at: [p.x, p.y] }), free = p => !nav[cellAt(p.x, p.y)] && edgeOf(p.x, p.y) < .92;
    for (const p of P) if (!free(p)) bad(`${p.name}: ${edgeOf(p.x, p.y) >= .92 ? '전장 끝에 너무 가깝습니다' : chart.wet(p.x, p.y) ? '물속에 있습니다' : '무언가에 막혀 있습니다'}`, p);
    P.forEach((p, k) => P.forEach((q, n) => { const d = Math.hypot(p.x - q.x, p.y - q.y), need = k % 10 || n % 10 ? k % 10 && n % 10 ? 8 : 9 : 26; if (n > k && d < need) bad(`${p.name}, ${q.name}: 서로 너무 가깝습니다`, q); }));
    if (out.length) return out;
    const foot = [P[0], P[10]].map(p => distanceField(p.x, p.y, -1)), at = (f, p) => f[cellAt(p.x, p.y)], lost = 65535;
    for (const p of P) if (at(foot[0], p) === lost) bad(`${p.name}: 아군 본부에서 걸어갈 길이 없습니다`, p);
    if (out.length) return out;
    P.filter((_, k) => k % 10 === 0).forEach((p, t) => { for (const off of [-2, 2]) { const x = p.x + Math.cos(chart.front[t]) * 3 - Math.sin(chart.front[t]) * off, y = p.y + Math.sin(chart.front[t]) * 3 + Math.cos(chart.front[t]) * off; if (at(foot[0], { x, y }) === lost) { bad(`${p.name}: 앞에 병력이 나올 자리가 없습니다`, p); break; } } });
    if (out.length) return out;
    const [sx, sy] = freeNear(P[0].x, P[0].y, tankNav), wheels = distanceField(sx, sy, -1, 1e9, tankNav), drives = p => { const [x, y] = freeNear(p.x, p.y, tankNav); return Math.hypot(x - p.x, y - p.y) < 5 && wheels[cellAt(x, y)] !== lost; };
    if (!drives(P[10])) bad('전차가 적 본부까지 갈 길이 없습니다. 보병끼리만 싸우게 됩니다', P[10], 1);
    else for (const p of P) if (p.kind === 'victory' && !drives(p)) bad(`${p.name}: 전차가 가까이 갈 수 없습니다`, p, 1);
    for (const kind of ['victory', 'fuel', 'manpower']) { // is one side closer to them?
      const sum = foot.map(f => P.reduce((a, p) => a + (p.kind === kind ? at(f, p) : 0), 0)), near = foot.map(f => Math.min(...P.filter(p => p.kind === kind).map(p => at(f, p))));
      const k = Math.max(sum[0] / sum[1], sum[1] / sum[0]), q = Math.max(near[0] / near[1], near[1] / near[0]);
      if (k > 1.15 || q > 1.3) { const ours = k > 1.15 ? sum[0] < sum[1] : near[0] < near[1]; bad(`${ours ? '아군' : '적'}이 ${{ victory: '★ 깃발', fuel: '연료 거점', manpower: '보급 거점' }[kind]}에 더 가깝습니다. 그만큼 ${ours ? '쉬워집니다' : '어려워집니다'}`, P.find(p => p.kind === kind), 1); }
    }
    if (tall !== null) { // is there more high ground on one side?
      const sum = [0, 0];
      for (let k = 0; k < tall.length; k++) { const a = foot[0][k], b = foot[1][k]; if (a !== lost && b !== lost && a !== b) sum[a < b ? 0 : 1] += tall[k]; }
      const ours = sum[0] > sum[1], more = Math.max(...sum), less = Math.min(...sum);
      if (more > less * 1.3 && more - less > 6000) bad(`${ours ? '아군' : '적'} 쪽에 높은 땅이 더 많습니다. 그만큼 ${ours ? '쉬워집니다' : '어려워집니다'}`, P[ours ? 0 : 10], 1);
    }
    for (const p of P) { const q = project(p.x, p.y, 2.6), i = (q.sy | 0) * MAP_W + (q.sx | 0); if (map.zb[i] > q.d + .6) bad(`${p.name}: 앞의 건물이나 나무에 가려집니다`, p, 1); }
    return out;
  }
  return { chart: make, put, twin, rectOf, isLine, placeOf, clean, copy, fresh, begin, starts: STARTS, tidyName, toCode, fromCode, check, looks: LOOKS };
})();
