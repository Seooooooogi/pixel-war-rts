// Battlefields inside a building, cut open so that one looks into the rooms from above. How men fight there is in indoor.js.
// Such a map is a floor plan, written as plain lists; indoorMap(plan) below turns it into an entry for MAPS. To add one, write another plan at the end of this file.
//   turns    'four': a quarter is written and repeated for both sides and along both diagonals. 'two': a half is written, and (x, y) also gives (-x, -y)
//   shell    [x0, y0, x1, y1], the outer walls. Nothing breaks them; the two walls at the back are tall, the others are cut low
//   walls    [x0, y0, x1, y1], lines along one axis. 'solid' as a fifth value: no charge opens it
//   doors    [x, y, wide] on a wall: a door that opens by itself. 'arch' as a fourth value: always open
//   floors   [x0, y0, x1, y1, name in FLOORS], the later ones on top
//   things   [name in FITTINGS, x0, y0, x1, y1]
// Lines, doors and fittings keep to multiples of half a unit (a wall is two cells thick), or the two sides would not be the same to the cell.
'use strict';
const WALL = { half: .5, high: 1.7, back: 4.6, piece: 2 }; // half the thickness, the height where it is cut, the height of the back walls, length of a piece that breaks by itself
{
  const { points, still } = mapKit;
  const PLASTERED = [228, 216, 190], PANEL = [120, 134, 116], CUT = [92, 82, 96], BRICKS = [178, 112, 86], OAK = [140, 98, 66], WALNUT = [104, 72, 56], BRASS = [214, 174, 92], LEATHER = [134, 66, 52], CLOTH = [74, 104, 96], PAPER = [236, 230, 210], STEEL_GREY = [138, 146, 146], ENAMEL = [214, 220, 210];
  const GLASS = [[104, 142, 164], [138, 176, 188], [184, 212, 212]], BOOKS = [[150, 62, 52], [70, 96, 116], [176, 142, 78], [82, 110, 78], [112, 78, 96]];
  const part = v => v - Math.floor(v); // what is left after the whole number, also below zero
  const rectOf = ([x0, y0, x1, y1]) => [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];

  /* ---------- floors: how each looks. (x, y) in the world, (ix, iy) the pixel, r the room ---------- */
  const MARBLE = [[150, 146, 148], [176, 170, 166], [198, 192, 182], [216, 210, 198]], PARQUET = [[112, 82, 64], [134, 98, 72], [152, 114, 82], [170, 132, 96]], RED = [[104, 42, 48], [128, 50, 52], [146, 62, 58], [166, 78, 66]], GREEN = [[58, 82, 74], [70, 98, 84], [84, 112, 94], [102, 128, 104]];
  const TILES = [[128, 134, 132], [152, 158, 150], [176, 180, 168], [198, 200, 186]], CONCRETE = [[110, 106, 108], [128, 122, 120], [146, 140, 134], [162, 156, 146]], LAWN = [[52, 88, 52], [72, 108, 56], [98, 128, 62], [120, 146, 70]], PAVING = [[142, 132, 124], [162, 152, 140], [180, 170, 154], [196, 186, 168]];
  const BED = [[70, 64, 70], [92, 84, 84], [114, 104, 98], [136, 126, 114]], YELLOW_LINE = [[176, 136, 52], [204, 160, 62], [224, 182, 78], [236, 200, 100]];
  const slab = (x, y, size) => { const a = x / size, b = y / size, i = Math.floor(a), j = Math.floor(b); return [hash(i, j), Math.min(a - i, b - j) < .07 / size, i + j & 1]; };
  const FLOORS = {
    marble: (x, y, ix, iy) => { const [n, joint, odd] = slab(x, y, 1.5); return toneOf(MARBLE, (odd ? .74 : .44) + (n - .5) * .16 + (noise(x * 1.3 + y, y * 2.6) - .5) * .22 - (joint ? .2 : 0), ix, iy); },
    parquet: (x, y, ix, iy) => { const row = Math.floor(y / .4), a = x / 1.9 + hash(row, 3), n = hash(Math.floor(a), row); return toneOf(PARQUET, .5 + (n - .5) * .5 + (noise(x * 1.2, y * 9) - .5) * .2 - (y / .4 - row < .16 || a - Math.floor(a) < .04 ? .22 : 0), ix, iy); },
    red: (x, y, ix, iy, r) => rug(RED, x, y, ix, iy, r), green: (x, y, ix, iy, r) => rug(GREEN, x, y, ix, iy, r),
    tiles: (x, y, ix, iy) => { const [n, joint, odd] = slab(x, y, 1); return toneOf(TILES, (odd ? .66 : .5) + (n - .5) * .2 - (joint ? .24 : 0), ix, iy); },
    concrete: (x, y, ix, iy) => { const [n, joint] = slab(x, y, 3); return toneOf(CONCRETE, .5 + (n - .5) * .16 + (noise(x * .7, y * .7) - .5) * .5 - (joint ? .22 : 0), ix, iy); },
    rails: (x, y, ix, iy, r) => { // gravel, sleepers and two rails, along y
      const a = Math.abs(x - (r[0] + r[2]) / 2), b = y / 1.1, tie = b - Math.floor(b) < .42 && a < 1.7;
      return Math.abs(a - 1.05) < .1 ? rampOf(STEEL_GREY)[a < 1.05 ? 4 : 2] : tie ? toneOf([[62, 48, 46], [78, 60, 52], [94, 72, 58], [108, 84, 66]], .5 + (hash(Math.floor(b), 4) - .5) * .5, ix, iy) : toneOf(BED, .42 + (hash(ix, iy) - .5) * .7, ix, iy);
    },
    edge: (x, y, ix, iy) => toneOf(YELLOW_LINE, .5 + ((x * 2 | 0) + (y * 2 | 0) & 1 ? .1 : -.05), ix, iy),
  };
  function rug(tones, x, y, ix, iy, [x0, y0, x1, y1]) { // a carpet with a border
    const rim = Math.min(x - x0, x1 - x, y - y0, y1 - y);
    if (rim > .22 && rim < .42) return rampOf(BRASS)[2];
    return toneOf(tones, .46 + (hash(ix >> 1, iy) - .5) * .24 + (rim < .22 ? -.2 : 0) + (part((x + y) * .8) < .16 !== part((x - y) * .8) < .16 ? .12 : 0), ix, iy);
  }

  /* ---------- walls ---------- */
  function paintWall(tones, z, a, high) { // skirting, panelling, rail and plaster, by height; lighter towards the lower left as on houses
    const base = tones.y ? 3 : 2;
    if (z < .22) return rampOf(WALNUT)[base - 1];
    if (tones.tile) return z > 1.05 && z < 1.25 ? rampOf(tones.tile)[base] : rampOf(ENAMEL)[clamp(base - (part(a * 2) < .1 || part(z * 2) < .12 ? 1 : 0), 0, 4)];
    if (z < .85) return rampOf(PANEL)[part(a) < .09 ? base - 2 : base - (z > .75 ? 1 : 0)];
    if (z < .97) return rampOf(BRASS)[base];
    return rampOf(PLASTERED)[base + (high > 3 && z > high - .3 ? -1 : 0)];
  }
  function wallBlock([x0, y0, x1, y1], high, seed, look = {}) { // look: crack: how badly it is worn, tile: a coloured band for tiled walls
    const { crack = 0, tile } = look, worn = a => crack ? high - Math.max(0, noise(a * 1.3, seed) - .4) * 1.7 : high, hurt = (a, z) => crack && noise(a * 1.7 + seed, z * 1.9) > .52;
    const Y = { y: true, tile }, X = { tile };
    for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = worn(a); z <= h; z += STEP) plot(a, y1, z, hurt(a, z) ? masonry(a, z * 1.7, 2, BRICKS) : paintWall(Y, z, a, high));
    for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = worn(a); z <= h; z += STEP) plot(x1, a, z, hurt(a, z) ? masonry(a, z * 1.7, 1, BRICKS) : paintWall(X, z, a, high));
    const along = x1 - x0 > y1 - y0;
    for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) { const h = worn(along ? x : y), rim = along ? Math.min(y - y0, y1 - y) : Math.min(x - x0, x1 - x); plot(x, y, h, crack && h < high - .1 ? masonry(along ? x : y, (along ? y : x) * 2, 2, BRICKS) : rampOf(CUT)[rim < .1 ? 3 : 1]); }
    shadowBox(x0, y0, x1, y1, high);
  }
  function rubbleHeap([x0, y0, x1, y1], seed) { // what is left where a charge went off: a gap one can climb through, with a little cover in it
    const along = x1 - x0 > y1 - y0;
    for (let k = 0; k < 34; k++) {
      const a = hash(k, seed + 1), b = hash(k, seed + 2), x = along ? lerp(x0, x1, a) : lerp(x0 - .7, x1 + .7, b), y = along ? lerp(y0 - .7, y1 + .7, b) : lerp(y0, y1, a), r = .08 + hash(k, seed + 3) * .16;
      sphere(x, y, r * .5, r, [BRICKS, PLASTERED, RUBBLE][k % 3], 'rough'); castShadow(x, y, r * .5, r);
    }
    for (const s of [0, 1]) for (let k = 0; k < 9; k++) { // broken stumps at both ends
      const z = k * .16, d = .1 + hash(k, seed + s) * .16, w = lerp(-.3, .3, hash(k, seed + 7)), [x, y] = along ? [s ? x1 - d : x0 + d, (y0 + y1) / 2 + w] : [(x0 + x1) / 2 + w, s ? y1 - d : y0 + d];
      box(x - .14, y - .14, 0, x + .14, y + .14, z, BRICKS, seed + k);
    }
  }
  const cellsIn = ([x0, y0, x1, y1], value, strength) => block(x0 + .01, y0 + .01, x1 - .01, y1 - .01, value, strength);
  function partition(r, solid, tile) {
    const seed = Math.abs(Math.round(r[0] * 13 + r[1] * 7)) % 97 + 3;
    if (solid) return still(r, WALL.high, () => { wallBlock(r, WALL.high, seed, { tile }); cellsIn(r, 2); });
    thing('partition', r, WALL.high, stage => {
      if (stage < 2) { wallBlock(r, WALL.high, seed, { crack: stage, tile }); cellsIn(r, 2); } else { rubbleHeap(r, seed); cellsIn(r, 0, 1); }
    }, { core: r, frail: true });
  }
  function backWall([x0, y0, x1, y1], along, gaps, tile) { // the tall walls behind the rooms, with windows and pictures between them
    still([x0, y0, x1, y1], WALL.back, () => {
      wallBlock([x0, y0, x1, y1], WALL.back, 3, { tile });
      const from = along ? x0 : y0, to = along ? x1 : y1, n = Math.round((to - from) / 3.4), put = (a, z, c, d) => along ? plot(a, y1 + d, z, c) : plot(x1 + d, a, z, c);
      for (let k = 0; k < n; k++) {
        const at = lerp(from, to, (k + .5) / n), base = along ? 3 : 2;
        if (gaps.some(g => Math.abs(g - at) < 1.2)) continue; // an inner wall meets it here
        if (k % 3 === 2) { // a portrait, or a poster on tiles
          for (let a = at - .5; a <= at + .5; a += STEP) for (let z = 1.9; z <= 3.3; z += STEP) { const rim = Math.min(a - at + .5, at + .5 - a, z - 1.9, 3.3 - z), u = a - at, face = Math.hypot(u / .18, (z - 2.85) / .2) < 1, coat = z < 2.62 && Math.abs(u) < .34; put(a, z, rim < .1 ? rampOf(BRASS)[base] : tile ? rampOf(BOOKS[k % 5])[z > 2.7 ? base : base - 1] : face ? rampOf([226, 178, 142])[base] : coat ? rampOf([62, 62, 84])[base] : rampOf([92, 74, 62])[base - 1], .08); }
          continue;
        }
        if (tile) continue;
        for (let a = at - .85; a <= at + .85; a += STEP) for (let z = 1.35; z <= 3.9; z += STEP) { // a tall window
          const u = Math.abs(a - at), frame = u > .74 || u < .05 || z > 3.78 || z < 1.47 || Math.abs(z - 2.95) < .05, shine = (a - from) * .8 + z;
          put(a, z, frame ? rampOf(PAPER)[base] : rgb(...GLASS[shine % 1.7 < .5 ? 2 : z > 2.6 ? 1 : 0]), .08);
        }
        for (const s of [-1, 1]) for (let w = 0; w < .3; w += STEP) for (let z = 1.1; z <= 4.05; z += STEP) put(at + s * (.88 + w), z, rampOf(LEATHER)[clamp(base - (w * 10 % 2 < 1 ? 1 : 0), 0, 4)], .1); // curtains
      }
      cellsIn([x0, y0, x1, y1], 2);
    });
  }

  /* ---------- what stands in the rooms. r: its ground, seed: a number of its own ---------- */
  const wide = r => r[2] - r[0] > r[3] - r[1];
  const inner = ([x0, y0, x1, y1], d) => [x0 + d, y0 + d, x1 - d, y1 - d];
  const slabOf = (r, z0, z1, c, seed) => box(r[0], r[1], z0, r[2], r[3], z1, c, seed);
  function clutter(r, z, seed, n = 7) { // papers, a lamp, a telephone
    for (let k = 0; k < n; k++) { const x = lerp(r[0] + .2, r[2] - .2, hash(k, seed)), y = lerp(r[1] + .2, r[3] - .2, hash(k, seed + 1)); if (k === 1) { box(x - .08, y - .08, z, x + .08, y + .08, z + .3, BRASS); sphere(x, y, z + .38, .17, CLOTH, 'solid'); } else if (k === 2) box(x - .14, y - .1, z, x + .14, y + .1, z + .14, DARK); else for (let a = -.15; a <= .15; a += .05) for (let b = -.1; b <= .1; b += .05) plot(x + a, y + b, z + .02, rampOf(PAPER)[k & 1 ? 3 : 4]); }
  }
  // heavy: strong cover, tall: nobody sees or shoots over it, tough: how much it takes, high: height of the picture
  const FITTINGS = {
    desk: { tough: 60, high: 1.6, draw(r, seed) { slabOf(inner(r, .1), 0, .72, WALNUT, seed); slabOf(r, .72, .84, OAK, seed); clutter(r, .84, seed); } },
    table: { tough: 70, high: 1.2, draw(r, seed) { slabOf(inner(r, .3), 0, .66, WALNUT, seed); slabOf(r, .66, .8, LEATHER, seed); clutter(r, .8, seed, 9); } },
    counter: { tough: 170, heavy: true, high: 1.5, draw(r, seed) { slabOf(inner(r, .06), 0, 1, OAK, seed); slabOf(r, 1, 1.14, PAPER, seed); clutter(r, 1.14, seed, 4); } },
    barricade: { tough: 130, heavy: true, high: 1.5, draw([x0, y0, x1, y1], seed) { // tables and cupboards thrown over
      const along = x1 - x0 > y1 - y0, n = Math.max(1, Math.round((along ? x1 - x0 : y1 - y0) / .8));
      for (let k = 0; k < n; k++) { const p = k / n, q = (k + 1) / n - .06, h = .85 + hash(k, seed) * .5, off = hash(k, seed + 1) * .2, r = along ? [lerp(x0, x1, p), y0 + off, lerp(x0, x1, q), y1 - .2 + off] : [x0 + off, lerp(y0, y1, p), x1 - .2 + off, lerp(y0, y1, q)]; slabOf(r, 0, h, [OAK, WALNUT, STEEL_GREY][(k + seed) % 3], seed + k); }
    } },
    shelf: { tough: 150, tall: true, high: 2.6, draw(r, seed) { // rows of books on the two sides one sees
      slabOf(r, 0, 2.5, WALNUT, seed);
      const [x0, y0, x1, y1] = r;
      for (let row = 0; row < 4; row++) for (let z = .2 + row * .58; z < .62 + row * .58; z += STEP) {
        for (let a = x0 + .1; a < x1 - .1; a += STEP) plot(a, y1 + .06, z, rampOf(BOOKS[hash(Math.floor(a * 7), row + seed) * 5 | 0])[z > .52 + row * .58 ? 1 : 3]);
        for (let a = y0 + .1; a < y1 - .1; a += STEP) plot(x1 + .06, a, z, rampOf(BOOKS[hash(Math.floor(a * 7), row + seed + 9) * 5 | 0])[z > .52 + row * .58 ? 1 : 2]);
      }
    } },
    cabinet: { tough: 140, heavy: true, high: 1.5, draw(r, seed) { // steel drawers
      slabOf(r, 0, 1.25, STEEL_GREY, seed);
      const [x0, y0, x1, y1] = r;
      for (const z of [.4, .8]) { for (let a = x0; a <= x1; a += STEP) plot(a, y1 + .05, z, rampOf(STEEL_GREY)[1]); for (let a = y0; a <= y1; a += STEP) plot(x1 + .05, a, z, rampOf(STEEL_GREY)[0]); }
      for (const z of [.2, .6, 1]) { for (let a = x0 + .25; a < x1; a += .5) plot(a, y1 + .06, z, rampOf(BRASS)[4]); for (let a = y0 + .25; a < y1; a += .5) plot(x1 + .06, a, z, rampOf(BRASS)[3]); }
    } },
    sofa: { tough: 50, high: 1.1, draw(r, seed) {
      const [x0, y0, x1, y1] = r, along = wide(r);
      slabOf(r, 0, .42, LEATHER, seed); slabOf(along ? [x0, y0, x1, y0 + .3] : [x0, y0, x0 + .3, y1], .42, .95, LEATHER, seed);
      for (const s of [0, 1]) slabOf(along ? [s ? x1 - .25 : x0, y0, s ? x1 : x0 + .25, y1] : [x0, s ? y1 - .25 : y0, x1, s ? y1 : y0 + .25], .42, .68, LEATHER, seed);
    } },
    bench: { tough: 40, high: .9, draw(r, seed) { slabOf(inner(r, .12), 0, .4, WALNUT, seed); slabOf(r, .4, .52, OAK, seed); } },
    plant: { tough: 35, high: 2.4, draw([x0, y0, x1, y1], seed) {
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      capsule([x, y, .1], [x, y, .5], .26, .34, () => BRICKS, 'solid');
      for (let k = 0; k < 26; k++) { const a = hash(k, seed) * 6.283, d = hash(k, seed + 1) * .5; sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, .75 + hash(k, seed + 2) * .95, .17, k % 3 ? LEAF_MID : LEAF_DEEP, 'rough'); }
      castShadow(x, y, .8, .5);
    } },
    column: { tall: true, high: 3.4, draw([x0, y0, x1, y1], seed) { // marble on a square foot, cut off like the walls but higher
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = (x1 - x0) / 2 - .08;
      slabOf([x0, y0, x1, y1], 0, .3, PAPER, seed); capsule([x, y, .4], [x, y, 2.7], r, r, () => PLASTERED, 'solid'); sphere(x, y, 2.75, r * .9, CUT, 'solid');
      for (let z = .3; z < 2.8; z += .4) castShadow(x, y, z, r);
    } },
    pillar: { tall: true, high: 2.6, draw(r, seed) { slabOf(r, 0, 2.3, ENAMEL, seed); slabOf(inner(r, -.03), 1.1, 1.35, [62, 104, 136], seed); shadowBox(...r, 2.2); } },
    crate: { tough: 60, high: 1.2, draw(r, seed) { slabOf(inner(r, .05), 0, .95, WOOD, seed); } },
    kiosk: { tough: 260, tall: true, high: 2.4, draw(r, seed) { // a newspaper stand
      slabOf(r, 0, .95, CLOTH, seed); slabOf(inner(r, .15), .95, 1.7, WALNUT, seed); slabOf(inner(r, -.12), 1.7, 1.95, BRICKS, seed);
      for (let k = 0; k < 7; k++) for (let a = 0; a < .24; a += STEP) for (let z = 1.05; z < 1.5; z += STEP) plot(lerp(r[0] + .3, r[2] - .5, k / 6) + a, r[3] - .08, z, rampOf(k % 2 ? PAPER : BOOKS[k % 5])[z > 1.4 ? 4 : 3]);
    } },
  };
  function fit([kind, x0, y0, x1, y1]) {
    const f = FITTINGS[kind], r = rectOf([x0, y0, x1, y1]), seed = Math.abs(Math.round(r[0] * 11 + r[1] * 17)) % 89 + 2, value = f.tall ? 2 : 1;
    const whole = () => { f.draw(r, seed); if (kind !== 'column' && kind !== 'pillar') shadowBox(...r, f.high * .6); cellsIn(r, value, f.heavy || f.tall ? 2 : 1); };
    if (!f.tough) return still(r, f.high, whole);
    thing(kind, r, f.high, stage => stage ? flattened(...(wide(r) ? [r[0], (r[1] + r[3]) / 2, r[2], (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, r[1], (r[0] + r[2]) / 2, r[3]]), seed, OAK, kind === 'sofa' ? LEATHER : WOOD) : whole(), { crush: true, core: r, tough: f.tough });
  }

  /* ---------- from the plan to an entry in MAPS ---------- */
  const TURNS = { one: [(x, y) => [x, y]], four: [(x, y) => [x, y], (x, y) => [-y, -x], (x, y) => [-x, -y], (x, y) => [y, x]], two: [(x, y) => [x, y], (x, y) => [-x, -y]] };
  function repeated(list, turns, at = 0) { // every entry for all sides; at: where the corners start in it. What falls on itself is kept once
    const seen = new Map();
    for (const q of list) for (const f of turns) {
      const r = rectOf([...f(q[at], q[at + 1]), ...f(q[at + 2], q[at + 3])]), made = [...q.slice(0, at), ...r, ...q.slice(at + 4)], key = made.join();
      if (!seen.has(key)) seen.set(key, made);
    }
    return [...seen.values()];
  }
  function indoorMap({ plan, points: flags, ...entry }) {
    const turns = TURNS[plan.turns], [X0, Y0, X1, Y1] = plan.shell, w = WALL.half, tile = plan.tile;
    const walls = repeated(plan.walls, turns), floors = repeated(plan.floors, turns), things = repeated(plan.things, turns, 1);
    const doors = repeated(plan.doors.map(([x, y, wide, kind]) => [x, y, x, y, wide, kind]), turns).map(([x, y, , , wide, kind]) => {
      const wall = walls.find(([x0, y0, x1, y1]) => x > x0 - .1 && x < x1 + .1 && y > y0 - .1 && y < y1 + .1);
      if (!wall) throw Error(`${entry.name}: no wall for the door at ${x}, ${y}`);
      const along = wall[2] > wall[0], h = wide / 2; // along x
      return { x, y, along, wide, arch: kind === 'arch', rect: along ? [x - h, y - w, x + h, y + w] : [x - w, y - h, x + w, y + h] };
    });
    const inside = (x, y) => x > X0 - w && x < X1 + w && y > Y0 - w && y < Y1 + w;
    function ground(x, y, ix, iy, i) {
      if (mapKit.offMap(x, y, ix, iy)) return 0;
      if (!inside(x, y)) { // a strip of lawn, and a path along the wall
        if (plan.paper) return 0; // the plan lies on blank paper, see maps-house.js
        const gap = Math.max(X0 - w - x, x - X1 - w, Y0 - w - y, y - Y1 - w);
        kinds[i] = plan.under || gap < 1.5 ? KIND_ROAD : KIND_GRASS;
        if (plan.under) return toneOf([[54, 46, 50], [68, 56, 56], [84, 68, 62], [100, 82, 70]], .4 + noise(x * 1.1, y * 1.1) * .5 - gap * .06 + (hash(ix, iy) - .5) * .2, ix, iy); // below the street there is only earth
        return gap < 1.5 ? toneOf(PAVING, .6 + (noise(x * 2, y * 2) - .5) * .5 - (Math.abs(gap - 1.4) < .1 ? .4 : 0), ix, iy) : toneOf(LAWN, .45 + (noise(x * .9, y * .9) - .5) * .8 + (hash(ix, iy) - .5) * .3, ix, iy);
      }
      kinds[i] = KIND_ROAD;
      for (const { rect: [a, b, c, d], arch } of doors) if (!arch && x > a && x < c && y > b && y < d) return rampOf(WALNUT)[part((x + y) * 3) < .2 ? 1 : 2]; // the sill
      for (let k = floors.length - 1; k >= 0; k--) { const r = floors[k]; if (x > r[0] && x < r[2] && y > r[1] && y < r[3]) return FLOORS[r[4]](x, y, ix, iy, r); }
      return FLOORS[plan.floor || 'marble'](x, y, ix, iy, plan.shell);
    }
    const whole = v => Math.sign(v) * Math.round(Math.abs(v) * 2) / 2; // to whole cells, the same way on both sides
    function pieces([x0, y0, x1, y1, solid]) { // the wall between its doors, in pieces
      const along = x1 > x0, at = along ? y0 : x0, cuts = doors.filter(d => d.along === along && Math.abs((along ? d.y : d.x) - at) < .1).map(d => along ? [d.rect[0], d.rect[2]] : [d.rect[1], d.rect[3]]).sort((a, b) => a[0] - b[0]);
      let from = (along ? x0 : y0) - w;
      const end = (along ? x1 : y1) + w, out = [];
      for (const [a, b] of [...cuts, [end, end]]) {
        if (b <= from || a > end) continue;
        const long = a - from, n = solid ? 1 : Math.max(1, Math.round(long / WALL.piece));
        for (let k = 0; k < n && long > .1; k++) { const p = whole(from + long * k / n), q = whole(from + long * (k + 1) / n); out.push(along ? [p, at - w, q, at + w] : [at - w, p, at + w, q]); }
        from = b;
      }
      return out;
    }
    function place() {
      const meets = (along, at) => walls.filter(([x0, y0, x1, y1]) => along ? x0 === x1 && y0 <= at + 1 : y0 === y1 && x0 <= at + 1).map(q => along ? q[0] : q[1]);
      const low = [[X0 - w, Y0 - w, X1 + w, Y0 + w], [X0 - w, Y0 - w, X0 + w, Y1 + w]]; // on a roof there is nothing but a parapet
      if (!plan.low) low.forEach((r, k) => backWall(r, !k, meets(!k, k ? X0 : Y0), tile));
      for (const r of [...(plan.low ? low : []), [X0 - w, Y1 - w, X1 + w, Y1 + w], [X1 - w, Y0 - w, X1 + w, Y1 + w]]) still(r, WALL.high, () => { wallBlock(r, WALL.high, 5, { tile }); cellsIn(r, 2); });
      for (const q of walls) for (const r of pieces(q)) partition(r, q[4] === 'solid', q[4] && q[4] !== 'solid' ? q[4] : tile);
      things.forEach(fit);
    }
    return { trees: [0, 1, 2], craters: [], turf: .13, wheels: 1, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], ...entry,
      indoor: true, doors, ground, place, wet: (x, y) => !inside(x, y), points: points(flags) };
  }
  Object.assign(mapKit, { indoorMap, FLOORS, FITTINGS }); // a plan can come from elsewhere too

  /* ---------- the government building: offices round a great hall, two corridors each way ---------- */
  MAPS.push(indoorMap({
    name: '정부청사', about: '방마다 문을 열고 들어가 싸우는 실내전. 벽을 폭파해 옆으로 칠 수 있다', hint: '닫힌 문은 시야와 총알을 막고, 사람이 다가가면 열립니다. 진지 단추의 폭약으로 벽에 구멍을 낼 수 있습니다',
    song: 17, bases: [[-23, 23], [23, -23]], front: [-Math.PI / 4, Math.PI * 3 / 4], out: [2.5, 2.5],
    points: [['아군 본부', 'base', -23, 23], ['비서실', 'fuel', -23, -4], ['서쪽 접견실', 'manpower', -8.5, 8.5], ['회계과', 'manpower', 4, 23], ['국무회의실', 'victory', -23, -23], ['중앙 홀', 'victory', 0, 0], ['문서보관소', 'victory', 23, 23], ['외무과', 'manpower', -4, -23], ['동쪽 접견실', 'manpower', 8.5, -8.5], ['통신실', 'fuel', 23, 4], ['적 본부', 'base', 23, -23]],
    plan: {
      turns: 'four', shell: [-30, -30, 30, 30],
      walls: [
        [-30, 16.5, -16.5, 16.5], [-30, -16.5, -16.5, -16.5],                                                   // the headquarters and the star rooms in the corners
        [-30, -12, -16.5, -12], [-30, 12, -16.5, 12], [-16.5, -12, -16.5, 12], [-30, 4, -16.5, 4],              // the offices between them
        [-12, -12, -12, 12], [-5, 5, -5, 12],                                                                   // the hall, and a small room in two of its corners
      ],
      doors: [
        [-26, 16.5, 2], [-20, 16.5, 2], [-27, -16.5, 2], [-20, -16.5, 2],
        [-16.5, 8, 2], [-16.5, -1, 2], [-16.5, -9, 2], [-23, -12, 2], [-23, 12, 2], [-27, 4, 2],
        [-12, 0, 4, 'arch'], [-12, -8, 2], [-12, 7, 2], [-5, 10, 2],
      ],
      floors: [
        [-15.5, -29.5, -13, 29.5, 'red'], [-30, 16.5, -16.5, 30, 'concrete'], [-30, -30, -16.5, -16.5, 'parquet'], [-27.5, -27.5, -18.5, -18.5, 'red'],
        [-30, -12, -16.5, 4, 'parquet'], [-26.5, -8, -19.5, 0, 'green'], [-30, 4, -16.5, 12, 'tiles'], [-12, 5, -5, 12, 'parquet'], [-4.5, -4.5, 4.5, 4.5, 'red'],
      ],
      things: [
        ['column', -9, -3.5, -8, -2.5], ['column', -4, -4, -3, -3], ['column', -4, 3, -3, 4], ['column', -9, -9, -8, -8],
        ['counter', -7, -1.5, -6, 1.5], ['sofa', -11, -5.5, -10, -3.5], ['barricade', -3.5, -9, -1, -8], ['plant', -11.5, -11.5, -10.5, -10.5],
        ['barricade', -16, 2, -14.5, 3], ['cabinet', -13.5, -5.5, -12.5, -4], ['barricade', -14, 9, -12.5, 10], ['bench', -16, -5.5, -15, -3], ['plant', -16, 13, -15, 14], ['barricade', -15, -13, -13.5, -12.5], ['cabinet', -13.5, 19, -12.5, 20.5], ['barricade', -16, 23, -14.5, 24], ['bench', -13.5, 26, -12.5, 28.5],
        ['shelf', -29.5, -29, -28.5, -26], ['table', -27, -21, -24.5, -20], ['table', -20.5, -28, -18, -27], ['counter', -26, -26.5, -25, -24], ['desk', -20, -20, -18.5, -19], ['cabinet', -29.5, -22, -28.5, -20], // the star rooms
        ['desk', -28.5, -9.5, -26.5, -8.5], ['desk', -20.5, -10, -19.5, -8], ['cabinet', -29.5, -6, -28.5, -3], ['table', -21, -1.5, -19, -.5], ['shelf', -25, 2.5, -21, 3.5], ['counter', -26, -3, -25, -1], ['sofa', -29.5, 0, -28.5, 2.5], ['desk', -19, -5.5, -18, -3.5], // the large offices
        ['shelf', -29.5, 7, -28.5, 11], ['desk', -26, 8, -24, 9], ['cabinet', -20.5, 5, -18.5, 6], ['desk', -21, 9.5, -19, 10.5], // the small ones
        ['desk', -11, 10.5, -9.5, 11.5], ['table', -7, 6, -6, 7.5],
        ['shelf', -29.5, 18, -28.5, 21], ['crate', -29.5, 28, -28.5, 29], ['crate', -28, 28.5, -27, 29.5], ['desk', -29, 23, -28, 25],
      ],
    },
  }));

  /* ---------- the underground station: long platforms without a door between them, two trains standing in the way, small rooms on either side ---------- */
  const TRAIN = [178, 62, 52], TEAL = [62, 124, 128];
  MAPS.push(indoorMap({
    name: '지하철역', about: '긴 승강장의 사격선을 피해 멈춘 열차 칸과 직원실로 돌아 들어가는 실내전', hint: '승강장은 멀리까지 보여 기관총이 강합니다. 열차 칸을 지나거나 직원실 벽을 폭약으로 뚫어 돌아가세요',
    song: 18, bases: [[-24, 24], [24, -24]], front: [-Math.PI / 4, Math.PI * 3 / 4], out: [2.5, 2.5],
    points: [['아군 본부', 'base', -24, 24], ['기계실', 'fuel', -24, -2], ['서쪽 승강장', 'manpower', -14.5, 7], ['남쪽 매점', 'manpower', 0, 23], ['관제실', 'victory', -24, -21], ['가운데 승강장', 'victory', 0, 0], ['매표소', 'victory', 24, 21], ['북쪽 매점', 'manpower', 0, -23], ['동쪽 승강장', 'manpower', 14.5, -7], ['배전실', 'fuel', 24, 2], ['적 본부', 'base', 24, -24]],
    plan: {
      turns: 'two', shell: [-30, -30, 30, 30], under: true, tile: TEAL, floor: 'tiles',
      walls: [
        [-18, -30, -18, 30], [-30, 17, -18, 17], [-30, 7, -18, 7], [-30, -12, -18, -12],              // the rooms along the platform
        [-10, -22, -10, -2, TRAIN], [-6, -22, -6, -2, TRAIN], [-10, -22, -6, -22, TRAIN], [-10, -2, -6, -2, TRAIN], // the train
      ],
      doors: [
        [-18, 27, 2], [-18, 21, 2], [-24, 17, 2], [-18, 12, 2], [-27, 7, 2], [-18, 3, 2], [-18, -7, 2], [-22, -12, 2], [-18, -16, 2], [-18, -25, 2],
        ...[-19, -14, -10, -5].flatMap(y => [[-10, y, 2, 'arch'], [-6, y, 2, 'arch']]),
      ],
      floors: [
        [-11, -30, -5, 30, 'rails'], [-12, -30, -11, 30, 'edge'], [-5, -30, -4, 30, 'edge'], [-9.5, -21.5, -6.5, -2.5, 'green'],
        [-30, 17, -18, 30, 'concrete'], [-30, 7, -18, 17, 'parquet'], [-30, -12, -18, 7, 'concrete'], [-30, -30, -18, -12, 'parquet'], [-27.5, -24.5, -20.5, -17.5, 'red'],
      ],
      things: [
        ...[-26, -18, -10, 2, 14, 22].map(y => ['pillar', -15.5, y - .5, -14.5, y + .5]), ['pillar', -3, -13.5, -2, -12.5], ['pillar', 2, -13.5, 3, -12.5], ['pillar', -3, -5, -2, -4], ['pillar', 2, -5, 3, -4],
        ['kiosk', -1.5, -18.5, 1.5, -17], ['bench', -.5, -10, .5, -7.5], ['barricade', -2, -3.5, .5, -2.5], ['counter', -3.5, -27.5, -1, -26.5], ['crate', 2, -21, 3, -20], ['plant', 3, -28.5, 4, -27.5],
        ['barricade', -16, -4, -13.5, -3], ['bench', -17.5, -22, -16.5, -19.5], ['barricade', -14, 10, -12, 11], ['bench', -17.5, 5, -16.5, 7.5], ['crate', -13, 5, -12, 6], ['barricade', -16.5, 18, -14, 19], ['bench', -17.5, 23, -16.5, 25], ['crate', -13.5, -14, -12.5, -13], ['kiosk', -14.5, 25, -12.5, 26.5],
        ['barricade', -10, 3, -7.5, 4], ['crate', -8, 13, -7, 14], ['crate', -9.5, 21, -8.5, 22], ['crate', -7, 24, -6, 25],                   // on the rails
        ['desk', -28, -26, -26, -25], ['table', -22.5, -16, -20.5, -15], ['cabinet', -29.5, -22, -28.5, -19], ['counter', -26, -17, -23.5, -16], ['shelf', -26, -29.5, -22, -28.5], ['desk', -20.5, -22, -19.5, -20],
        ['cabinet', -29.5, -9, -28.5, -5], ['barricade', -27, -6.5, -24.5, -5.5], ['cabinet', -22, 1, -20, 2], ['crate', -29.5, 2, -28.5, 3], ['crate', -28, 1, -27, 2], ['shelf', -24, 5.5, -20, 6.5], ['counter', -21, -4, -20, -1.5],
        ['shelf', -29.5, 10, -28.5, 15], ['table', -25, 11, -22.5, 12], ['sofa', -22, 15, -20, 16],
        ['shelf', -29.5, 19, -28.5, 22], ['crate', -29.5, 28, -28.5, 29], ['crate', -28, 28.5, -27, 29.5], ['desk', -21, 28.5, -19.5, 29.5],
      ],
    },
  }));
}
