// Two more battlefields for the zombie defence. What a chart of this mode has to have is listed at the top of zombie.js; the rules that belong to one map only are in zombieboss.js.
//   the ghost station  a long post between two tracks. A train nobody drives stops beside one long wall and sets dozens of them down at once
//   the marsh light    a lighthouse in a bog. They come in dense files along three crooked dams, and drowned ones climb out right below the walls
'use strict';
const GRAVE_MAPS = (() => {
  const { offMap, hole, homes, ruins, crates, still, soft, points, distanceTo, headstone, deadTree, barrier, rock } = mapKit;
  const none = { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], out: [3, 3], only: 'zombie', prepare: () => bakeDead() };
  const PLANK = [126, 98, 70], BOARD = [152, 122, 88], IRON = [96, 104, 112], RUST = [122, 76, 56], BRICK = [152, 88, 74], STONES = [176, 172, 160], GATE = 2.1;
  const MUD = [[70, 58, 54], [92, 76, 66], [114, 95, 78], [136, 115, 92]], TRODDEN = [[112, 96, 78], [134, 115, 92], [154, 134, 106], [172, 152, 122]];
  const face = (x, y, yaw) => ({ x, y, face: yaw });
  const N = -Math.PI / 2, S = Math.PI / 2;
  // the rules need eleven points; this mode shows none of them
  const rim = (bx, by) => points([['', 'base', bx, by], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => ['', [4, 5, 6].includes(k) ? 'victory' : 'manpower', -30.5 + (k % 2) * 1.4, (k - 5) * 5.4]), ['', 'base', 31, -6]]);
  function padFloor(pads, x, y, ix, iy) { // a round floor of boards for each weapon
    for (const p of pads) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < 1.62) return d > 1.44 ? rampOf(PLANK)[0] : rampOf(BOARD)[Math.abs(((x - y) * 1.5) % 1) < .16 ? 0 : hash(ix, iy) > .9 ? 1 : 3];
      if (d < 2) return toneOf(MUD, .1 + hash(ix, iy) * .2, ix, iy);
    }
    return 0;
  }
  const board = (a, fine) => rampOf(PLANK)[Math.abs(a * 1.7 % 1) < .2 ? 0 : fine > .88 ? 2 : 3];
  function railAt(x, off, ix, iy) { // off: across the track, from its middle
    const a = Math.abs(off);
    return Math.abs(a - .62) < .08 ? rampOf(IRON)[4] : a < 1.05 && (x + 80) * 1.3 % 1 < .42 ? rampOf(WOOD)[1 + (hash(ix, iy) > .6)] : 0;
  }
  function wallRow(x0, y0, x1, y1) { // sandbags from here to there, without gaps
    const along = x1 !== x0, long = Math.abs(along ? x1 - x0 : y1 - y0), n = Math.max(1, Math.round(long / 6.4));
    for (let k = 0; k < n; k++) { const t = (k + .5) / n; coverBags(lerp(x0, x1, t), lerp(y0, y1, t), along, Math.ceil(long / n / .92), 0); }
  }

  /* ---------- the ghost station ---------- */
  const TRACK = 12, HX = 13.4, HY = 7;
  const SNOW = [[168, 182, 206], [192, 204, 222], [210, 219, 232], [226, 232, 238]], SLUSH = [[124, 112, 110], [148, 136, 130], [174, 164, 158], [198, 192, 190]], GRAVEL = [[92, 86, 88], [114, 106, 104], [134, 126, 120], [156, 148, 138]], FLAGS = [[150, 146, 146], [168, 164, 160], [184, 180, 174], [198, 196, 192]];
  const SNOWY = [222, 230, 240];
  const railPads = [face(-.8, -4.7, N), face(11, -4.6, -.6), face(.8, 4.7, S), face(-11, 4.6, Math.PI - .6), face(5.4, -4.7, N), face(11, 4.6, .6), face(-5.4, 4.7, S), face(-11, -4.6, Math.PI + .6)];
  const railGates = [[-5.8, -HY], [HX, 0], [5.8, HY], [-HX, 0]];
  const railGraves = [[28, 4], [27, -20], [11, -27], [-12, -27], [-28, -4], [-27, 20], [-11, 27], [12, 27]].map(([x, y]) => ({ x, y }));
  const PATHS = [[-34, 0, -13, 0], [13, 0, 34, 0], [-12, -30, -5.8, -7], [12, 30, 5.8, 7], [11, -28, 13, -14], [-11, 28, -13, 14]];
  const railHoles = [[19.6, 6.4, 1.7], [-19.6, -6.4, 1.8], [22, -7.4, 1.4], [-22, 7.4, 1.5], [-15.6, -17.4, 1.7], [15.6, 17.4, 1.6], [2.4, -18.6, 1.9], [-2.4, 18.6, 1.8], [19.4, -21, 1.5], [-19.4, 21, 1.5]];
  function stationGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), ax = Math.abs(x), ay = Math.abs(y);
    kinds[i] = KIND_ROAD;
    if (ax < HX - .5 && ay < HY - .5) { // the platform between the tracks
      const pad = padFloor(railPads, x, y, ix, iy);
      if (pad) return pad;
      const joint = Math.min(((x + 40) / 1.6) % 1, ((y + 40 + (Math.floor((x + 40) / 1.6) % 2) * .8) / 1.6) % 1) < .06, drift = noise(x * .5 + 4, y * .5);
      return drift > .66 ? toneOf(SLUSH, .5 + fine * .4, ix, iy) : toneOf(FLAGS, .45 + (noise(x, y) - .5) * .6 - (joint ? .4 : 0) - (fine > .96 ? .3 : 0), ix, iy);
    }
    const off = ay - TRACK;
    if (Math.abs(off) < 2) return railAt(x, off, ix, iy) || toneOf(noise(x * .7, y * 1.4) > .7 && Math.abs(off) > 1 ? SNOW : GRAVEL, .5 + (fine - .5) * .5 - Math.max(0, Math.abs(off) - 1.5) * .5, ix, iy);
    const pit = hole(railHoles, x, y, ix, iy);
    if (pit) return pit;
    const way = distanceTo(PATHS, x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.4, worn = Math.max(ax - HX, ay - HY) + (noise(x * .8, y * .8) - .5) * 2;
    if (way < 1.7 || worn < 2) return toneOf(SLUSH, .2 + noise(x * 1.6, y * 1.6) * .6 - (Math.abs(way - .8) < .18 ? .3 : 0), ix, iy);
    kinds[i] = KIND_BANK;
    return toneOf(SNOW, .12 + noise(x * .5 + 3, y * .5) * .55 + noise(x * .13, y * .13 + 9) * .35 + (fine - .5) * .16, ix, iy);
  }
  function signalBox() { // what has to be held here
    building([-2.2, -2.2, 2.2, 2.2], 6.6, 2400, stage => {
      if (stage > 1) return ruin(-1.9, -1.9, 1.9, 1.9, BRICK, 23, .5, 70);
      box(-1.9, -1.9, 0, 1.9, 1.9, 1.7, BRICK, 3); box(-2.05, -2.05, 1.7, 2.05, 2.05, 1.9, STONES, 8); box(-1.7, -1.7, 1.9, 1.7, 1.7, 3.1, WOOD, 5);
      for (const f of ['x', 'y']) { opening(f, 0, 1.9, .5, 1.3, .8); for (const a of [-1, 0, 1]) opening(f, a, 1.7, 2.1, 2.8, .7); }
      for (let k = 0; k <= 10; k++) { const r = 2.1 * (1 - k / 13); box(-r, -r, 3.1 + k * .08, r, r, 3.2 + k * .08, k < 7 ? SNOWY : SLATE, k); }
      capsule([-1.1, -.3, 3.6], [-1.1, -.3, 6.2], .09, .07, () => stage ? RUST : IRON, 'solid'); // a signal on its roof
      for (const [z, up] of [[5.9, .5], [5.1, -.25]]) { capsule([-1.1, -.3, z], [.25, -.3, z + up], .11, .13, t => (t * 4 | 0) % 2 ? [240, 236, 224] : [214, 66, 54], 'solid'); sphere(-1.35, -.3, z, .15, [250, 206, 92], 'solid'); }
      shadowBox(-1.9, -1.9, 1.9, 1.9, 3.2); block(-1.9, -1.9, 1.9, 1.9, 2);
    }, '신호소');
  }
  function lampPost(x, y) { still([x - .8, y - .8, x + .8, y + .8], 4, () => { capsule([x, y, 0], [x, y, 3.1], .09, .07, () => IRON, 'solid'); capsule([x, y, 3.1], [x + .45, y, 3.3], .06, .05, () => IRON, 'solid'); sphere(x + .5, y, 3.1, .19, [255, 224, 138], 'solid'); for (let z = .3; z < 3.3; z += .25) castShadow(x, y, z, .16); }); }
  function oldWagon(x, y, seed, high = 2.5) { // left on a siding: nobody sees through it
    still([x - 3.2, y - 1.4, x + 3.2, y + 1.4], high + .8, () => {
      for (let a = -2.4; a <= 2.4; a += 1.6) capsule([x + a, y + .8, .34], [x + a, y + .86, .34], .32, .32, () => IRON, 'solid');
      box(x - 2.9, y - .95, .6, x + 2.9, y + .95, high, seed % 2 ? RUST : [118, 92, 78], seed); box(x - 3, y - 1.05, high, x + 3, y + 1.05, high + .14, SNOWY, seed + 3);
      for (let a = -2.8; a < 2.8; a += .04) for (let z = .75; z < high - .05; z += .05) if (Math.abs(Math.abs(a) - .66) < .05 || Math.abs((a * 2.2 % 1 + 1) % 1) < .06) plot(x + a, y + .97, z, rampOf(seed % 2 ? RUST : [118, 92, 78])[1]);
      shadowBox(x - 2.9, y - .95, x + 2.9, y + .95, high); block(x - 2.8, y - .8, x + 2.8, y + .8, 2);
    });
  }
  function placeStation() {
    signalBox();
    for (const s of [1, -1]) { // the walls: a gate in each, the ones in the long walls away from the middle
      wallRow(-HX, HY * s, (s > 0 ? 5.8 : -5.8) - GATE, HY * s); wallRow((s > 0 ? 5.8 : -5.8) + GATE, HY * s, HX, HY * s);
      wallRow(HX * s, -HY, HX * s, -GATE); wallRow(HX * s, GATE, HX * s, HY);
    }
    railGates.forEach(([x, y], k) => barrier(x, y, k % 2 === 0, 5 + k * 3));
    for (const [x, y] of [[-8.4, 0], [8.4, 0]]) lampPost(x, y);
    for (const [x, y, s] of [[-7.6, -3.4, 1], [7, 2.4, 1], [3, -2, .8], [-9.4, 1.5, .8]]) soft('crate', [x - .8, y - .8, x + s + .8, y + s + .8], 1.4, stage => stage ? flattened(x, y, x + s, y + s, x, WOOD, WOOD) : crate(x, y, s, x + 40));
    for (const [k, [x, y]] of [[-22, -23.4], [-20, -30], [22, 23.4], [21, 30], [4, -30.4], [-4, 30.6]].entries()) oldWagon(x, y, k + 3);
    homes([[[16.4, -31, 21.4, -27.2], [4, 3.4], [SNOWY], [BRICK, STONE]]]); ruins([[[-31, 8.4, -27.4, 12], BRICK, 71], [[27.6, -11.6, 31, -8.2], BRICK, 44]]);
    const spots = [];
    for (let k = 0; k < 500 && spots.length < 24; k++) {
      const x = (hash(k, 611) - .5) * 68, y = (hash(k, 612) - .5) * 68;
      if (edgeOf(x, y) > .92 || Math.abs(y) < 21 && Math.abs(x) < 25 || Math.abs(Math.abs(y) - TRACK) < 4 || distanceTo(PATHS, x, y) < 2.6 || things.some(t => x > t.rect[0] - 1.5 && x < t.rect[2] + 1.5 && y > t.rect[1] - 1.5 && y < t.rect[3] + 1.5) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 4.4) || railGraves.some(g => Math.hypot(g.x - x, g.y - y) < 3)) continue;
      spots.push([x, y]);
    }
    for (const [k, [x, y]] of spots.entries()) k % 3 === 2 ? headstone(x, y, k * 7) : deadTree(x, y, 3 + hash(k, 5) * 2, k * 7 + 1);
  }

  /* ---------- the marsh light ---------- */
  const POST = 9.4, SHORE = 3.3, WIDE = 1.95;
  const lanes = [[[0, -9], [0, -15.4], [8.4, -20.6], [4, -28]], [[9, 0], [15.4, 0], [20.6, 8.4], [28, 4]], [[0, 9], [0, 15.4], [-8.4, 20.6], [-4, 28]]]; // from the gate outwards
  const legs = lanes.flatMap(l => l.slice(1).map((q, k) => [...l[k], ...q])), ends = lanes.map(l => l[3]);
  const bogPads = [face(6.9, -6.9, -Math.PI / 4), face(7.1, 3.9, 0), face(-6.9, 6.9, Math.PI * 3 / 4), face(6.9, 6.9, Math.PI / 4), face(-3.9, -7.1, N), face(-7.1, 0, Math.PI)]; // only six: along three dams each of them does more than elsewhere
  const bogGates = [[0, -POST], [POST, 0], [0, POST]];
  const wayOf = k => [lanes[k][2], lanes[k][1], bogGates[k].map(v => v / POST * 5)];
  const bogGraves = ends.flatMap(([x, y], k) => [-1, 1].map(s => ({ x: x + (k === 1 ? 0 : s * 2.6), y: y + (k === 1 ? s * 2.6 : 0), way: wayOf(k) })));
  const REEDY = [[-24, -8], [-20, 10], [-15, -20], [16, -12], [15, 18], [-26, 24], [27, -20], [22, 24], [-28, -24], [-14, 2], [13, -28], [28, 16]];
  const rough = (x, y, k, o) => (noise(x * k + o, y * k + o) - .5) * 2;
  const isleOff = (x, y) => { const ax = Math.abs(x), ay = Math.abs(y), r = Math.hypot(Math.max(0, ax - POST + 1), Math.max(0, ay - POST + 1)); return Math.min(r - 1 - SHORE + rough(x, y, .55, 7) * .5, ...ends.map(([a, b]) => Math.hypot(x - a, y - b) - 6.2 + rough(x, y, .5, 19) * .9)); }; // below 0 on firm ground
  const damOff = (x, y) => distanceTo(legs, x, y);
  const bogWet = (x, y) => isleOff(x, y) > 0 && damOff(x, y) > WIDE;
  const POND = [[38, 58, 62], [48, 74, 72], [62, 90, 80], [84, 112, 92]], MOSS = [[54, 72, 46], [76, 96, 52], [104, 120, 60], [134, 144, 76]], PEAT = [[70, 62, 50], [92, 82, 60], [114, 104, 72], [136, 126, 90]];
  function bogGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), isle = isleOff(x, y), dam = damOff(x, y), square = Math.max(Math.abs(x), Math.abs(y));
    kinds[i] = KIND_ROAD;
    if (square < POST - .5) {
      const pad = padFloor(bogPads, x, y, ix, iy);
      if (pad) return pad;
      if (square > 2.6 && Math.abs(Math.abs(x) < Math.abs(y) ? x : y) < .8 && !(x < 0 && Math.abs(x) > Math.abs(y))) return board(Math.abs(x) < Math.abs(y) ? y : x, fine);
      return toneOf(PEAT, .3 + noise(x * 1.3, y * 1.3) * .55 + (fine - .5) * .25, ix, iy);
    }
    if (dam < WIDE && isle > -1.2) { // planks on piles
      const l = legs.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1], t = (x * (l[2] - l[0]) + y * (l[3] - l[1])) / Math.hypot(l[2] - l[0], l[3] - l[1]);
      return dam > WIDE - .22 ? rampOf(WOOD)[1] : hash(Math.floor(t * 1.7), 9) > .93 ? toneOf(POND, .2, ix, iy) : board(t, fine);
    }
    if (isle < 0) {
      if (isle > -.6) { kinds[i] = KIND_BANK; return toneOf(PEAT, .1 + noise(x * 2, y * 2) * .4, ix, iy); }
      if (square < POST + 1.4 || noise(x * .7, y * .7) > .5) { kinds[i] = KIND_BANK; return toneOf(MUD, .3 + noise(x * 1.6, y * 1.6) * .55, ix, iy); }
      kinds[i] = KIND_GRASS; return toneOf(MOSS, .2 + noise(x * .9, y * .9) * .7 + (fine - .5) * .3, ix, iy);
    }
    kinds[i] = KIND_WATER;
    const reeds = Math.min(...REEDY.map(([a, b]) => Math.hypot(x - a, y - b))) - 4 + rough(x, y, .6, 31) * 1.6;
    if (reeds < 0 && noise(x * 1.2, y * 1.2) > .5) { kinds[i] = KIND_BANK; return toneOf(MOSS, .05 + noise(x * 2, y * 2) * .5, ix, iy); }
    return toneOf(POND, .1 + Math.max(0, 1.2 - isle) * .3 + noise(x * .5, y * .9) * .5 + (fine - .5) * .1, ix, iy);
  }
  function lighthouse() {
    building([-2.2, -2.2, 2.2, 2.2], 9.6, 2400, stage => {
      if (stage > 1) return ruin(-1.9, -1.9, 1.9, 1.9, STONES, 23, .6, 80);
      box(-1.9, -1.9, 0, 1.9, 1.9, 1.2, STONES, 3); opening('y', 0, 1.9, 0, .95, .8);
      const RED = [206, 74, 60], WHITE = [236, 230, 214], round = (z, r, c) => { for (let a = -.9; a < 2.5; a += .035) { const lit = Math.cos(a - 1.75); plot(Math.cos(a) * r, Math.sin(a) * r, z, rampOf(c)[clamp(Math.round(2.2 + lit * 1.5 - (noise(a * 4, z * 3) > .74 ? 1 : 0)), 0, 4)]); } };
      for (let z = 1.2; z < 6.6; z += .05) round(z, lerp(1.35, .92, (z - 1.2) / 5.4), stage && noise(z * 2, 3) > .6 ? STONES : (z - 1.2) / 1.35 % 2 < 1 ? WHITE : RED);
      for (let r = 0; r < 1.4; r += .05) for (let a = 0; a < 6.28; a += .04 / Math.max(.05, r)) plot(Math.cos(a) * r, Math.sin(a) * r, 6.6, rampOf(IRON)[r > 1.25 ? 1 : 3]);
      for (let z = 6.65; z < 7.6; z += .05) round(z, .66, stage ? [120, 124, 120] : z > 6.8 && z < 7.45 ? [255, 232, 140] : IRON);
      for (let k = 0; k < 8; k++) { const a = k * .785, x = Math.cos(a) * 1.3, y = Math.sin(a) * 1.3; capsule([x, y, 6.6], [x, y, 7.1], .05, .05, () => IRON, 'solid'); }
      for (let k = 0; k <= 9; k++) round(7.6 + k * .09, .85 * (1 - k / 10), RED);
      sphere(0, 0, 8.55, .14, IRON, 'solid');
      shadowBox(-1.9, -1.9, 1.9, 1.9, 1.2); for (let z = 1; z < 8.4; z += .3) castShadow(0, 0, z, z > 6.4 ? .8 : 1.1);
      block(-1.9, -1.9, 1.9, 1.9, 2);
    }, '등대');
  }
  function reedClump(x, y, n) {
    still([x - 2.6, y - 2.6, x + 2.6, y + 2.6], 2.4, () => {
      for (let k = 0; k < 60; k++) {
        const a = hash(k, n) * 6.283, r = Math.sqrt(hash(k, n + 1)) * 2.2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, high = 1 + hash(k, n + 2) * .9, lean = (hash(k, n + 3) - .5) * .5, tone = [[112, 118, 66], [138, 134, 78], [88, 102, 58]][k % 3];
        for (let z = 0; z <= high; z += .08) plot(px + lean * z * z * .3, py, z, rampOf(tone)[z > high * .7 ? 4 : z > high * .3 ? 3 : 1]);
        if (k % 4 === 0) capsule([px + lean * high * high * .3, py, high], [px + lean * high * high * .3, py, high + .25], .09, .08, () => [126, 86, 58], 'solid');
        if (k % 3 === 0) castShadow(px, py, high * .5, .2);
      }
    });
  }
  function boat(x, y, turnedOver) { still([x - 2, y - 1.2, x + 2, y + 1.2], 1.4, () => { for (let a = -1.6; a <= 1.6; a += .04) { const w = .72 * Math.sqrt(1 - (a / 1.75) ** 2); for (let b = -w; b <= w; b += .04) { const e = Math.abs(b) / w; plot(x + a, y + b, turnedOver ? .5 * (1 - e * e) : .12 + e * e * .42, rampOf(PLANK)[e > .9 ? 4 : Math.abs(b * 5 % 1) < .16 ? 1 : 2]); } } shadowBox(x - 1.4, y - .5, x + 1.4, y + .5, .4); }); }
  function placeMarshLight() {
    lighthouse();
    for (const s of [1, -1]) {
      for (const k of [1, -1]) { wallRow(k > 0 ? GATE : -POST, s * POST, k > 0 ? POST : -GATE, s * POST); wallRow(POST, k > 0 ? GATE : -POST, POST, k > 0 ? POST : -GATE); }
    }
    wallRow(-POST, -POST, -POST, POST); // no way in from the west
    bogGates.forEach(([x, y], k) => barrier(x, y, k !== 1, 5 + k * 3));
    for (const [x, y, s] of [[-8, -7.6, 1], [3.6, 3.4, .9], [-5, 3.2, 1], [3.2, -4.4, .8]]) soft('crate', [x - .8, y - .8, x + s + .8, y + s + .8], 1.4, stage => stage ? flattened(x, y, x + s, y + s, x, WOOD, WOOD) : crate(x, y, s, x + 40));
    for (const [k, [x, y]] of REEDY.entries()) for (let n = 0; n < 5; n++) { const px = x + (hash(k, n + 81) - .5) * 7, py = y + (hash(k, n + 91) - .5) * 7; if (edgeOf(px, py) < .9 && bogWet(px, py) && isleOff(px, py) > 2.6 && damOff(px, py) > 4) reedClump(px, py, k * 31 + n * 7); }
    boat(-14.6, -9, false); boat(17, 14.6, true); boat(-17, 19.6, false);
    for (const [k, [x, y]] of ends.entries()) for (let n = 0; n < 4; n++) { const a = k * 1.4 + n * 1.571 + .5, px = x + Math.cos(a) * 4.5, py = y + Math.sin(a) * 4.5; if (edgeOf(px, py) < .92 && damOff(px, py) > 2.6) n % 2 ? headstone(px, py, k * 9 + n) : deadTree(px, py, 3 + n * .5, k * 5 + n); }
    for (const [k, [x, y]] of [[-22, 0], [-25, -16], [-20, 27], [19, -26], [30, 27]].entries()) deadTree(x, y, 3.4, k * 11 + 3);
  }
  const shores = [[-11.4, -6], [-11.4, 0], [-11.4, 6], [-6, -11.4], [6.4, -11.4], [11.4, -6.4], [11.4, 6.4], [6, 11.4], [-6, 11.4]]; // where the drowned climb out

  Object.assign(mapKit, { padFloor, wallRow, rim }); // for zombieavenue.js
  return [GRAVEYARD,
    { ...none, key: 'zombie-station', song: 25, name: '유령 열차역', about: '빈 열차가 긴 벽 옆에 멈춰 좀비를 한꺼번에 쏟아 냅니다', story: '선로 사이의 신호소를 지키세요. 기적이 울리면 어느 쪽 선로인지 보고, 그쪽 긴 벽에 화력을 모으세요.', heart: '신호소', own: 'train', first: [6.4, .4], second: [-8.6, 0], stand: 7.6, rate: .76, grow: 1.4, ground: stationGround, place: placeStation, craters: railHoles, trees: [3, 4, 5], turf: 0, grass: SNOW, leafTones: [[226, 232, 238], [198, 210, 226], [96, 90, 88]],
      bases: [[-3.4, .6], [31, -6]], front: [Math.PI / 2, Math.PI], post: [HX, HY], gate: GATE, gates: railGates, pads: railPads, graves: railGraves, track: TRACK, train: TRACK, bosses: ['armor', 'tiger', 'general'], points: rim(-3.4, .6) },
    { ...none, key: 'zombie-marsh', song: 26, name: '늪의 등대', about: '좁은 둑길 세 줄기로 빽빽하게 몰려오고, 벽 바로 밑 물에서도 기어 나옵니다', story: '늪 한가운데의 등대를 지키세요. 둑길은 셋뿐이라 꿰뚫는 무기와 포가 잘 통하지만, 익사체가 벽 바로 밑에서 올라옵니다.', heart: '등대', own: 'marsh', rate: 1.25, pay: .75, grow: 1.35, ground: bogGround, place: placeMarshLight, craters: [], trees: [0, 1, 2], turf: .06, grass: MOSS, leafTones: [[120, 128, 62], [96, 112, 58], [150, 146, 76]],
      wet: bogWet, bases: [[0, 3.4], [31, 4]], front: [Math.PI / 2, Math.PI], post: [POST, POST], gate: GATE, gates: bogGates, pads: bogPads, graves: bogGraves, shores, bosses: ['giant', 'general', 'tiger'], points: rim(0, 3.4) }];
})();
const graveMapOf = key => GRAVE_MAPS.find(g => g.key === key);
