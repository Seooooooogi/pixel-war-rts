// The graveyard: a battlefield made for the zombie defence only, so it is not in MAPS and no other mode offers it.
//   the post       a square of sandbags in the middle with a radio bunker, eight weapon pits and a gate on each side
//   killing ground bare mud all round it, out to about 22: nothing there stops a bullet or hides the dead
//   the graveyard  graves, dead trees and wrecks along the rim, where the dead climb out and gather
// The same from all four sides: what stands in one quarter stands in the others, turned (but for the chapel and the wrecks, which only dress the rim).
'use strict';
const GRAVEYARD = (() => {
  const { offMap, hole, still, soft, points, distanceTo } = mapKit;
  const MUD = [[70, 58, 54], [92, 76, 66], [114, 95, 78], [136, 115, 92]], TRODDEN = [[112, 96, 78], [134, 115, 92], [154, 134, 106], [172, 152, 122]], SLIME = [[54, 62, 58], [68, 80, 70], [88, 98, 82], [122, 130, 110]];
  const DEAD = [[56, 62, 48], [80, 84, 56], [104, 104, 66], [128, 124, 80], [152, 144, 98]], PLANK = [126, 98, 70], BOARD = [152, 122, 88], CHARRED = [66, 56, 54], MOSSY = [[168, 170, 158], [150, 158, 142], [186, 182, 166]], CONCRETE = [176, 172, 160], RUST = [122, 76, 56];
  const POST = 9.4, GATE = 2.1;                      // half the side of the post, half the width of a gate
  const four = list => list.flatMap(([x, y, ...rest]) => [[x, y, ...rest], [-y, x, ...rest], [-x, -y, ...rest], [y, -x, ...rest]]);
  const PADS = [...four([[7, 7]]), ...four([[7.2, -3.9]])].map(([x, y]) => ({ x, y, face: Math.atan2(y, x) }));   // where weapons go: corners first
  const GRAVES = four([[27, 9], [13, 27]]).map(([x, y]) => ({ x, y }));                                             // where the dead climb out
  const WAYS = [[-34, 0, -9, 0], [9, 0, 34, 0], [0, -34, 0, -9], [0, 9, 0, 34], [-27, -27, -9, -9], [9, 9, 27, 27], [-27, 27, -9, 9], [9, -9, 27, -27]];
  const holes = four([[14.4, 5.4, 1.6], [18.6, -6.4, 2.1], [13.2, 12.4, 1.4], [20.4, 13.6, 1.8], [24.4, 2.6, 1.3], [11.8, -13.8, 1.2]]);
  const plots = (() => { // the graves, in crooked rows round the whole rim
    const out = [];
    for (const [x, y, k] of four(Array.from({ length: 44 }, (_, k) => [23.4 + (k % 4) * 2.7, -20 + (k >> 2) * 4, k]))) {
      const a = x + (hash(k, x) - .5) * .9, b = y + (hash(k, y + 3) - .5) * .9;
      if (edgeOf(a, b) > .92 || edgeOf(a + 1.4, b + 1) > .94 || distanceTo(WAYS, a, b) < 2.1 || holes.some(([p, q, r]) => Math.hypot(p - a, q - b) < r + 1.2) || inChapel(a, b) || out.some(([p, q]) => Math.hypot(p - a, q - b) < 2.2) || hash(k, a) < .16) continue;
      out.push([a, b, hash(a, b) < .34]); // the last: the grave is open
    }
    return out;
  })();
  function inChapel(x, y) { return x > -31 && x < -15.8 && y > -27.6 && y < -18.6; }
  function graveyardGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), square = Math.max(Math.abs(x), Math.abs(y));
    kinds[i] = KIND_ROAD;
    if (square < POST - .5) {
      for (const p of PADS) { // a round floor of boards for each weapon, dug in a little
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < 1.62) return d > 1.44 ? rampOf(PLANK)[0] : rampOf(BOARD)[Math.abs(((x - y) * 1.5) % 1) < .16 ? 0 : fine > .9 ? 1 : 3];
        if (d < 2) return toneOf(MUD, .1 + fine * .2, ix, iy);
      }
      const walk = Math.min(Math.abs(x), Math.abs(y));
      if (walk < .8 && square > 2.6) { const a = Math.abs(x) < Math.abs(y) ? y : x; return rampOf(PLANK)[Math.abs(a * 1.7 % 1) < .2 ? 0 : fine > .88 ? 2 : 3]; } // duckboards from the bunker to the gates
      return toneOf(TRODDEN, .3 + noise(x * 1.3, y * 1.3) * .5 + (fine - .5) * .25, ix, iy);
    }
    for (const [a, b, open] of plots) { // a mound, or the hole somebody has climbed out of. The stone stands at its far end
      const u = Math.abs(x - a - 1.05) / 1, v = Math.abs(y - b) / .52;
      if (u > 1.5 || v > 1.9) continue;
      const edge = Math.max(u, v) + (noise(x * 3, y * 3) - .5) * .3;
      if (open && edge < 1) { const deep = (x - a) + (y - b) * .8; return deep < .5 ? rampOf(PLANK)[1] : rgb(30, 26, 34); }
      if (edge < (open ? 1.5 : 1.05)) return toneOf(SOIL_TONES, open ? .5 + noise(x * 4, y * 4) * .5 : .75 - (y - b) * .4 + (fine - .5) * .3, ix, iy);
    }
    const pit = hole(holes, x, y, ix, iy);
    if (pit) return pit;
    const way = distanceTo(WAYS.slice(0, 4), x, y) + (noise(x * 1.2, y * 1.2) - .5) * 1.1, trail = distanceTo(WAYS.slice(4), x, y) + (noise(x * 1.4, y * 1.4) - .5) * 1.2;
    if (way < 1.5 || trail < .8) return toneOf(TRODDEN, .34 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .75) < .18 ? .3 : 0), ix, iy);
    const bare = 23.5 - Math.hypot(x, y) + (noise(x * .35, y * .35) - .5) * 9; // the ground is churned to mud wherever the guns reach
    if (bare > 0) {
      const wet = noise(x * .4 + 11, y * .4);
      if (wet > .74) return toneOf(SLIME, .15 + noise(x * 1.1, y * 2.2) * .55, ix, iy);
      return toneOf(MUD, .12 + noise(x * 1.5, y * 1.5) * .5 + noise(x * .2, y * .2 + 6) * .4 + (fine - .5) * .25, ix, iy);
    }
    kinds[i] = KIND_GRASS;
    return rgb(...DEAD[clamp(Math.floor((noise(x * .9, y * .9) * .8 + noise(x * .2, y * .2 + 3) * .3 + (fine - .5) * .5) * 4.2), 0, 3)]);
  }
  function headstone(x, y, seed) { // light cover for nobody: bullets go past it, and it never stops the dead
    still([x - .7, y - .7, x + .7, y + .7], 1.7, () => {
      const c = MOSSY[seed % 3], lean = (hash(seed, 1) - .5) * .3, kind = seed % 5, high = .8 + hash(seed, 2) * .4;
      if (kind === 4) { capsule([x, y, 0], [x + lean, y, 1.45], .09, .08, () => PLANK, 'solid'); capsule([x + lean * .7, y - .42, 1.02], [x + lean * .7, y + .42, 1.02], .075, .07, () => PLANK, 'solid'); }
      else if (kind === 3) { box(x - .12, y - .13, 0, x + .12, y + .13, 1.5, c, seed); box(x - .12, y - .46, .9, x + .12, y + .46, 1.16, c, seed + 1); }
      else { box(x - .13, y - .4, 0, x + .13, y + .4, high, c, seed); for (let a = -.36; a <= .36; a += .09) sphere(x, y + a, high + Math.sqrt(.15 - a * a) * .4 - .02, .14, c, 'solid'); }
      for (let z = .1; z < high + .3; z += .2) for (const b of [-.25, .05, .3]) castShadow(x, y + b, z, .18);
    });
  }
  function deadTree(x, y, high, seed) {
    still([x - 3.2, y - 3.2, x + 3.2, y + 3.2], high + 2.6, () => {
      const bark = () => seed % 3 ? BARK : CHARRED, lx = (hash(seed, 1) - .5) * 1.1, ly = (hash(seed, 2) - .5) * 1.1, at = t => [x + lx * t, y + ly * t, high * t];
      capsule(at(0), at(.55), .32, .22, bark, 'rough'); capsule(at(.55), at(1), .22, .1, bark, 'rough');
      for (let k = 0; k < 9; k++) {
        const t = .38 + k * .068, a = k * 2.3 + seed, l = 1.2 + hash(k, seed + 6) * 1.5, [px, py, pz] = at(t), ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l, ez = pz + .7 + hash(k, seed + 7) * 1;
        capsule([px, py, pz], [ex, ey, ez], .13, .055, bark);
        for (const s of [-1, 1]) capsule([lerp(px, ex, .6), lerp(py, ey, .6), lerp(pz, ez, .6)], [ex + Math.cos(a + s) * .7, ey + Math.sin(a + s) * .7, ez + .35 * (s + .4)], .06, .035, bark);
        castShadow((px + ex) / 2, (py + ey) / 2, (pz + ez) / 2, .3);
      }
      for (let k = 0; k < 5; k++) { const a = k * 1.3 + seed; capsule([x, y, .25], [x + Math.cos(a) * .7, y + Math.sin(a) * .7, .02], .16, .05, bark); }
      for (let t = 0; t <= 1; t += .07) castShadow(...at(t), .3);
      block(x - .2, y - .2, x + .2, y + .2, 1);
    });
  }
  function radioBunker() { // what has to be held: low, so that nothing behind it is hidden, with a mast that is seen from everywhere
    building([-2.2, -2.2, 2.2, 2.2], 8.4, 2400, stage => {
      if (stage > 1) return ruin(-1.9, -1.9, 1.9, 1.9, CONCRETE, 23, .5, 70);
      box(-1.9, -1.9, 0, 1.9, 1.9, 1.5, CONCRETE, 3); box(-2.1, -2.1, 1.5, 2.1, 2.1, 1.82, [196, 190, 174], 8);
      for (const f of ['x', 'y']) opening(f, 0, 1.9, .75, 1.2, 1.15);
      for (const [a, b] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7], [0, -1.8], [-1.8, 0]]) capsule([a - .16, b, 1.98], [a + .16, b, 1.98], .22, .22, () => SAND, 'solid');
      box(-.1, -1.5, 1.82, .9, -.7, 2.4, [104, 112, 78], 5); // the set
      const foot = [[-.95, -.55], [-.2, .25], [-1.1, .4]], top = [-.75, .02, 7.6];
      for (const [a, b] of foot) capsule([a, b, 1.8], top, .075, .05, () => stage ? RUST : [92, 94, 104], 'solid');
      for (let z = 2.6; z < 7; z += .85) { const t = (z - 1.8) / 5.8, p = foot.map(([a, b]) => [lerp(a, top[0], t), lerp(b, top[1], t), z]); for (const k of [0, 1, 2]) capsule(p[k], p[(k + 1) % 3], .045, .045, () => [122, 120, 124], 'solid'); }
      sphere(...top, .17, [222, 74, 58], 'solid'); capsule([-1.5, .02, 6.9], [0, .02, 6.9], .045, .045, () => [150, 148, 150], 'solid');
      shadowBox(-1.9, -1.9, 1.9, 1.9, 1.8); for (let z = 2; z < 7.6; z += .3) castShadow(-.75, .02, z, .22);
      block(-1.9, -1.9, 1.9, 1.9, 2);
    }, '무전 벙커');
  }
  function barrier(x, y, along, seed) { // the boards across a gate: the dead tear them down piece by piece
    for (let k = -1; k <= 1; k++) {
      const a = k * 1.35, px = along ? x + a : x, py = along ? y : y + a, P = (u, v, z) => along ? [px + u, py + v, z] : [px + v, py + u, z];
      soft('barrier', [px - 1.2, py - 1.2, px + 1.2, py + 1.2], 1.7, stage => {
        if (stage > 1) return gateWorks(stage, px, py, along, seed + k); // zombiewalls.js
        if (stage) return flattened(px - .5, py - .5, px + .5, py + .5, seed + k, WOOD, PLANK);
        for (const s of [-1, 1]) capsule(P(s * .5 - .1, -.5 * s, .02), P(s * .5 + .1, .5 * s, 1.35), .1, .09, () => PLANK, 'solid');
        for (const [z, t] of [[.5, .1], [.92, -.08]]) capsule(P(-.68, .06, z - t), P(.68, .06, z + t), .11, .11, () => k % 2 ? WOOD : BOARD, 'solid');
        for (let u = -.6; u <= .6; u += .2) { castShadow(...P(u, 0, .5), .2); castShadow(...P(u, 0, .95), .2); }
      });
      things.at(-1).crush = false; // only the dead bring it down, see hurtGate()
    }
  }
  function wreck(x, y, seed) {
    still([x - 2.8, y - 2, x + 2.8, y + 2], 3, () => {
      for (const s of [-1, 1]) box(x - 2.2, y + s * 1.05 - .32, 0, x + 2.2, y + s * 1.05 + .32, .95, [84, 66, 58], seed + s);
      box(x - 1.9, y - .8, .4, x + 1.8, y + .8, 1.35, RUST, seed + 4); box(x - .9, y - .62, 1.35, x + .7, y + .62, 2.05, [134, 86, 62], seed + 7);
      capsule([x + .7, y, 1.7], [x + 2.4, y + .1, 1.25], .12, .1, () => CHARRED, 'solid');
      shadowBox(x - 2.1, y - 1.3, x + 2.1, y + 1.3, 1.4); block(x - 2, y - 1.1, x + 2, y + 1.1, 1, 2);
    });
  }
  function placeGraveyard() {
    radioBunker();
    for (const [s, x, y, along] of [[-1, 0, -POST, true], [1, 0, POST, true], [-1, -POST, 0, false], [1, POST, 0, false]]) {
      for (const k of [-1, 1]) { const off = k * (GATE + 3.5); coverBags(along ? off : x, along ? y : off, along, 7, 0); } // straight rows, and the corners closed below
      barrier(x, y, along, 7 + s + (along ? 3 : 0));
    }
    for (const [x, y] of four([[8.9, 8.9]])) coverBags(x, y, true, 2, 0);
    for (const [x, y, s] of [[-4.6, -6.6, 1], [-5.8, -6.2, .8], [3.6, 3.4, .9], [-4.4, 3.4, 1], [3.2, -4.6, .8]]) soft('crate', [x - .8, y - .8, x + s + .8, y + s + .8], 1.4, stage => stage ? flattened(x, y, x + s, y + s, x, WOOD, WOOD) : crate(x, y, s, x + 40));
    for (const [k, [x, y]] of plots.entries()) headstone(x - .1, y, k * 7 + (x > 0 ? 1 : 0));
    building([-26, -25.4, -17.4, -20.6], 9, 1200, k => k < 2 ? house(-26, -25.4, -17.4, -20.6, 4.4, SLATE, STONE, true) : ruin(-26, -25.4, -17.4, -20.6, STONE, 91, .6, 110), '예배당');
    still([-30, -25.2, -26, -21], 6, () => ruin(-29.6, -24.8, -26.6, -21.4, STONE, 44));
    wreck(17, -25.4, 3); wreck(-25.4, 16.4, 12);
    const spots = [];
    for (let k = 0; k < 700 && spots.length < 34; k++) {
      const x = (hash(k, 511) - .5) * 68, y = (hash(k, 512) - .5) * 68, low = x + y > 26; // few of them low on the screen, where they would stand in front of the dead
      if (edgeOf(x, y) > .92 || Math.hypot(x, y) < 25 || distanceTo(WAYS, x, y) < 2.4 || inChapel(x, y) || (low && hash(k, 513) < .7) || plots.some(([a, b]) => Math.hypot(a + .6 - x, b - y) < 1.7) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 4)) continue;
      spots.push([x, y]);
    }
    for (const [k, [x, y]] of spots.entries()) deadTree(x, y, 3 + hash(k, 5) * 2, k * 7 + 1);
  }
  Object.assign(mapKit, { headstone, deadTree, barrier }); // for the other maps of this mode, zombiemaps.js
  const rim = [['', 'base', 0, 3.4], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => ['', [4, 5, 6].includes(k) ? 'victory' : 'manpower', -30.5 + (k % 2) * 1.4, (k - 5) * 5.4]), ['', 'base', 31, -6]]; // the rules need eleven; this mode shows none of them
  return { wet: () => false, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], name: '망자의 묘지', about: '사방이 트인 네모난 진지. 묘지 어디서나 좀비가 일어납니다', only: 'zombie', key: 'zombie', song: 24, heart: '무전 벙커', ground: graveyardGround, place: placeGraveyard, craters: holes, trees: [0, 1, 2], turf: .1, grass: DEAD, leafTones: [[96, 90, 88], [130, 124, 118], [70, 64, 66]],
    bases: [[0, 3.4], [31, -6]], front: [Math.PI / 2, Math.PI], out: [3, 3], post: [POST, POST], gate: GATE, gates: [[0, -POST], [POST, 0], [0, POST], [-POST, 0]], bosses: ['tiger', 'giant', 'general'], prepare: () => bakeDead(), points: points(rim), pads: PADS, graves: GRAVES, plots };
})();

// Two more battlefields for the zombie defence. What a chart of this mode has to have is listed at the top of zombie.js; the rules that belong to one map only are in zombieboss.js.
//   the ghost station  a long post between two tracks. A train nobody drives stops beside one long wall and sets dozens of them down at once
//   the marsh light    a lighthouse in a bog. They come in dense files along three crooked dams, and drowned ones climb out right below the walls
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
    { ...none, key: 'zombie-station', song: 25, name: '유령 열차역', about: '빈 열차가 긴 벽 옆에 멈춰 좀비를 한꺼번에 쏟아 냅니다', story: '선로 사이의 신호소를 지키세요. 기적이 울리면 어느 쪽 선로인지 보고, 그쪽 긴 벽에 화력을 모으세요.', heart: '신호소', own: 'train', first: [6.4, .4], second: [-8.6, 0], stand: 7.6, rate: .76, grow: 1.4, late: 1, ground: stationGround, place: placeStation, craters: railHoles, trees: [3, 4, 5], turf: 0, grass: SNOW, leafTones: [[226, 232, 238], [198, 210, 226], [96, 90, 88]],
      bases: [[-3.4, .6], [31, -6]], front: [Math.PI / 2, Math.PI], post: [HX, HY], gate: GATE, gates: railGates, pads: railPads, graves: railGraves, track: TRACK, train: TRACK, bosses: ['armor', 'tiger', 'general'], points: rim(-3.4, .6) },
    { ...none, key: 'zombie-marsh', song: 26, name: '늪의 등대', about: '좁은 둑길 세 줄기로 빽빽하게 몰려오고, 벽 바로 밑 물에서도 기어 나옵니다', story: '늪 한가운데의 등대를 지키세요. 둑길은 셋뿐이라 꿰뚫는 무기와 포가 잘 통하지만, 익사체가 벽 바로 밑에서 올라옵니다.', heart: '등대', own: 'marsh', rate: 1.25, pay: .75, grow: 1.35, late: 2, ground: bogGround, place: placeMarshLight, craters: [], trees: [0, 1, 2], turf: .06, grass: MOSS, leafTones: [[120, 128, 62], [96, 112, 58], [150, 146, 76]],
      wet: bogWet, bases: [[0, 3.4], [31, 4]], front: [Math.PI / 2, Math.PI], post: [POST, POST], gate: GATE, gates: bogGates, pads: bogPads, graves: bogGraves, shores, bosses: ['giant', 'general', 'tiger'], points: rim(0, 3.4) }];
})();
const graveMapOf = key => GRAVE_MAPS.find(g => g.key === key);

// The avenue of the dead: a map of the zombie defence where all of them come from one side, down a wide street through a ruined city, and several times as many as elsewhere.
//   the street     about 27 wide, closed by houses on both sides. It runs from the triumphal arch (upper left on the screen, x -28) to the river behind the shelter (x 30)
//   two lines      sandbags right across it: the outer one with three gates, the inner one with two. When the outer one falls the fight goes on at the inner one
//   the shelter    what has to be held stands at the far end, not in the middle of the map: see chart.core in zombie.js
// Houses on the far side of the street may be tall. On the near side everything is low, or it would stand in front of the dead.
// Its own rule, the great surges, is in zombiesurge.js.
GRAVE_MAPS.push((() => {
  const { offMap, hole, still, soft, barrier, padFloor, wallRow, rim } = mapKit;
  const HALFWAY = 13.4, KERB = 10.3, OUTER = -3, INNER = 9.5, GATE = 2.1, ARCH = -28, QUAY = 30.2, CORE = [21, 0];
  const ASPHALT = [[50, 52, 62], [62, 64, 74], [74, 76, 86], [88, 90, 98]], SETTS = [[70, 66, 72], [86, 81, 84], [102, 96, 96], [120, 113, 110]], SLABS = [[104, 102, 106], [122, 119, 120], [138, 134, 132], [154, 150, 145]], DUST = [[92, 84, 80], [112, 102, 94], [134, 122, 110], [158, 146, 130]];
  const RIVER = [[34, 52, 70], [44, 66, 84], [58, 82, 100], [84, 110, 124]], PAINT = [206, 202, 190], IRON = [96, 104, 112], CONCRETE = [168, 166, 160], STEEL_DOOR = [92, 108, 112], SOOT = [58, 52, 56], LIT = [255, 176, 74], GLASS = [70, 84, 100];
  const PLASTER = [[176, 142, 112], [150, 152, 160], [186, 164, 128], [160, 112, 96], [138, 146, 136], [178, 156, 150]];
  const place = (x, y, turn = 0) => ({ x, y, face: Math.PI + turn });
  const pads = [place(-.4, -4.1), place(-.4, -11.6, -.25), place(-.4, 4.1), place(-.4, 11.6, .25), place(12.1, -2.3), place(12.1, 2.3), place(19.6, -6.6), place(19.6, 6.6)]; // the turns point a little across the street
  const gates = [[OUTER, -8.2], [OUTER, 0], [OUTER, 8.2], [INNER, -6.5], [INNER, 6.5]];
  const graves = [-10, -5, 0, 5, 10].map((y, k) => ({ x: -31, y, start: [-31, [-8.7, -7.6, 0, 7.6, 8.7][k]], way: [[-8, [-8.2, -8.2, 0, 8.2, 8.2][k]], [2.5, [-8.2, -8.2, 0, 8.2, 8.2][k]], [7, k < 2 ? -6.5 : 6.5], [12.6, k < 2 ? -6.5 : 6.5], [16, k < 2 ? -2 : 2]] })); // what a big one on tracks drives along, between the piers of the arch
  const craters = [[-9.4, -5.2, 1.7], [-14.6, 3.4, 2], [-20.6, -7, 1.6], [-23.4, 7.6, 1.8], [-10.8, 10.2, 1.4], [-17.4, 11.4, 1.3], [-18.4, -1.4, 1.3], [4.2, .4, 1.2], [14.8, 6.8, 1.1], [-25.6, -1.8, 1.4]];

  /* ---------- the ground ---------- */
  function avenueGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), side = Math.abs(y);
    kinds[i] = KIND_ROAD;
    if (x > QUAY) {
      if (x < QUAY + .35) return rampOf(CONCRETE)[fine > .8 ? 2 : 3];
      if (x < QUAY + .9) return rampOf(CONCRETE)[(y + 40) * .6 % 1 < .08 ? 0 : 1]; // the wall down to the water
      kinds[i] = KIND_WATER; return toneOf(RIVER, .12 + noise(x * .5, y * .9) * .6 + (fine - .5) * .1 - (x < QUAY + 1.8 ? .2 : 0), ix, iy);
    }
    const pad = padFloor(pads, x, y, ix, iy); if (pad) return pad;
    const pit = hole(craters, x, y, ix, iy); if (pit) return pit;
    const worn = noise(x * .35 + 7, y * .35), dirt = noise(x * 1.1, y * 1.1 + 5);
    if (side > HALFWAY + .2) return toneOf(DUST, .08 + dirt * .55 + worn * .2 + (fine - .5) * .25, ix, iy); // yards and rubble behind the fronts
    if (x < ARCH - 2.2 + (dirt - .5) * 3) return toneOf(DUST, .1 + dirt * .7 + (fine - .5) * .3, ix, iy); // what they climb over
    if (side > KERB) { // the pavements
      if (side < KERB + .22) return rampOf(CONCRETE)[y > 0 ? 1 : 4];
      const joint = Math.min((x + 40) / 1.3 % 1, (y + 40) / 1.3 % 1) < .07;
      return worn > .7 && dirt > .4 ? toneOf(DUST, .3 + dirt * .4, ix, iy) : toneOf(SLABS, .5 + (hash(Math.floor((x + 40) / 1.3), Math.floor((y + 40) / 1.3)) - .5) * .5 - (joint ? .45 : 0) - (fine > .97 ? .3 : 0), ix, iy);
    }
    if (x > INNER + 1 && Math.hypot(x - CORE[0], y) < 5.4) { const r = Math.hypot(x - CORE[0], y), joint = Math.min(r / .9 % 1, (Math.atan2(y, x - CORE[0]) * 5 + 40) % 1) < .1; return toneOf(SLABS, .42 + (dirt - .5) * .4 - (joint ? .4 : 0), ix, iy); } // a round place about the shelter
    const rail = Math.min(Math.abs(Math.abs(side - 2) - .58)); // two tracks of the tram, with stones between the rails
    if (side < 3.2 && side > .8) {
      if (rail < .09 && dirt < .8) return rampOf(IRON)[fine > .5 ? 4 : 3];
      const joint = Math.min((x + 40 + (Math.floor((y + 40) / .5) % 2) * .35) / .7 % 1, (y + 40) / .5 % 1) < .14;
      return toneOf(SETTS, .3 + dirt * .5 - (joint ? .35 : 0) + (fine - .5) * .15, ix, iy);
    }
    if (dirt < .72) {
      if (Math.abs(side - 6.6) < .11 && (x + 41) / 2.6 % 1 < .55 && fine < .82) return rampOf(PAINT)[2]; // lanes
      if (x > -16.6 && x < -13.6 && (y + 40) / 1.5 % 1 < .5 && fine < .74) return rampOf(PAINT)[2]; // a crossing
      if (Math.abs(x + 12.7) < .14 && y > .2 && fine < .8) return rampOf(PAINT)[2];
    }
    const crack = Math.abs(noise(x * .8 + 20, y * .8) - .5) < .012 || Math.abs(noise(x * .5, y * .5 + 31) - .5) < .008;
    return toneOf(ASPHALT, .3 + noise(x * 1.7, y * 1.7) * .3 + worn * .3 + (fine - .5) * .22 - (crack ? .4 : 0), ix, iy);
  }

  /* ---------- the houses ---------- */
  function front(x0, x1, y1, high, seed, tone, state) { // a house with shops below, seen from the street. state: 0 standing, 1 burning, 2 torn open
    const y0 = y1 - 6, c = PLASTER[tone], n = Math.max(2, Math.round((x1 - x0) / 1.7)), wide = (x1 - x0) / n, torn = state === 2;
    const top = a => torn ? Math.max(2.4, high - Math.max(0, noise(a * .55 + seed, seed) - .34) * high * 1.5) : high;
    const wallAt = (a, z, from, count, step, base) => { // the colour of the front at a, z
      const k = Math.floor((a - from) / step), u = (a - from) / step - k, storey = z < 2.7 ? 0 : 1 + Math.floor((z - 2.7) / 2.1), v = storey ? (z - 2.7) / 2.1 % 1 : z / 2.7, odd = hash(k + seed, storey * 7 + seed), stain = noise(a * .9 + seed, z * .6) > .66 ? 1 : 0;
      if (!storey) {
        if (v > .86) return rampOf(c)[clamp(base + (v > .95 ? 1 : 0), 0, 4)];
        if (u > .1 && u < .9 && v < .74) return odd < .3 ? rampOf(WOOD)[(z * 5 | 0) % 2 ? 1 : 2] : rampOf(odd < .55 && state === 1 && noise(a * 3, z * 3) > .5 ? LIT : DARK)[u < .16 || u > .84 || v > .68 ? 2 : 1]; // shop windows, some boarded up
        return rampOf(c)[clamp(base - 1 - stain, 0, 4)];
      }
      if (v < .09) return rampOf(CONCRETE)[clamp(base + 1, 0, 4)];
      if (u > .26 && u < .74 && v > .3 && v < .84) {
        if (u < .32 || u > .68 || v > .78) return rampOf(CONCRETE)[clamp(base, 0, 4)];
        if (state === 1 && odd > .45) return rampOf(LIT)[noise(a * 4, z * 4) > .45 ? 4 : 2];
        return Math.abs(u - .5) < .03 || Math.abs(v - .58) < .03 ? rampOf(CONCRETE)[1] : rampOf(odd > .3 ? DARK : GLASS)[odd > .8 ? 2 : 1];
      }
      const soot = state === 1 && u > .2 && u < .8 && v > .84 && odd > .45;
      return soot ? rampOf(SOOT)[1] : rampOf(c)[clamp(base - stain + (hash(a * 9 | 0, z * 9 | 0) > .93 ? 1 : 0), 0, 4)];
    };
    for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = top(a); z <= h; z += STEP) plot(a, y1, z, z > h - .16 && torn ? rampOf(RUBBLE)[3] : wallAt(a, z, x0, n, wide, 3));
    for (let b = y0; b <= y1; b += STEP) for (let z = 0, h = top(x1 + (y1 - b)); z <= h; z += STEP) plot(x1, b, z, z > h - .16 && torn ? rampOf(RUBBLE)[2] : hash(Math.floor((b - y0) / 3), seed) > .5 && z > 2.7 ? wallAt(b, z, y0, 3, 2, 1) : masonry(b, z, 1, c));
    if (torn) { // the floors inside, and what has come down in front
      for (let z = 2.7; z < high; z += 2.1) for (let a = x0; a <= x1; a += STEP) for (let b = y1 - 3.4; b <= y1 - .2; b += STEP) if (z < top(a) + 1.4 && noise(a * .7 + z, b * .7) > .3) plot(a, b, z, rampOf(DUST[1])[2]);
      for (let a = x0; a <= x1; a += STEP) for (let z = 0; z <= high - .6; z += STEP) plot(a, y1 - 3.4, z, wallAt(a, z, x0, n, wide, 1));
      for (let k = 0; k < 40; k++) { const x = lerp(x0, x1, hash(k, seed)), y = y1 + hash(k, seed + 1) * 1.1, r = .1 + hash(k, seed + 2) * .24; sphere(x, y, r * .5, r, k % 3 ? RUBBLE : c, 'rough'); castShadow(x, y, r * .5, r); }
    } else { // a steep roof with dormers
      for (let h = 0; h <= 1.5; h += STEP) { const back = h * .55; for (let a = x0 - .15; a <= x1 + .15 - back; a += STEP) plot(a, y1 + .15 - back, high + h, rampOf(SLATE)[h < .12 ? 4 : (h * 5 | 0) % 2 ? 2 : 3]); for (let b = y0 + back; b <= y1 + .15 - back; b += STEP) plot(x1 + .15 - back, b, high + h, rampOf(SLATE)[(h * 5 | 0) % 2 ? 1 : 2]); }
      for (let a = x0; a <= x1 - .7; a += STEP) for (let b = y0; b <= y1 - .7; b += STEP) plot(a, b, high + 1.5, rampOf(SLATE)[noise(a, b) > .5 ? 1 : 2]);
      for (let k = 0; k < n; k++) if (k % 2 === seed % 2) { const a = x0 + (k + .5) * wide; box(a - .4, y1 - .6, high + .1, a + .4, y1 - .05, high + 1.05, c, k); opening('y', a, y1 - .08, high + .25, high + .9, .24); }
      box(x0 + .7, y1 - 3, high + 1.5, x0 + 1.4, y1 - 2.2, high + 2.5, [142, 88, 76], seed);
    }
    shadowBox(x0, y0, x1, y1, Math.min(high, 5)); block(x0 - .2, y0, x1 + .2, y1 + .1, 2);
  }
  function lowRuin(x0, y0, x1, y1, c, seed) { ruin(x0, y0, x1, y1, c, seed, .5, 90); block(x0, y0, x1, y1, 1, 2); }
  function arch() { // four piers across the street and what is left of the top. The near end is down
    const stone = [190, 180, 160], pale = [208, 198, 176], D = 1.25, piers = [[-13.4, -11.2, 6.6], [-5.6, -3.4, 6.6], [3.4, 5.6, 6.6], [11.2, 13.2, 2.2]];
    for (const [k, [y0, y1, z]] of piers.entries()) still([ARCH - D - 1, y0 - 1, ARCH + D + 1, y1 + 1], z + 1.5, () => {
      const broken = a => k === 3 ? z + (noise(a * 1.4, 5) - .5) * 2.4 : z;
      for (let a = ARCH - D; a <= ARCH + D; a += STEP) for (let h = 0; h <= broken(a); h += STEP) plot(a, y1, h, Math.abs(h - .5) < .1 || Math.abs(h - 4.6) < .12 ? rampOf(pale)[4] : masonry(a, h * .6, 3, stone));
      for (let b = y0; b <= y1; b += STEP) for (let h = 0; h <= broken(b + ARCH); h += STEP) plot(ARCH + D, b, h, Math.abs(h - .5) < .1 || Math.abs(h - 4.6) < .12 ? rampOf(pale)[3] : h > 1.4 && h < 4 && Math.abs(b - (y0 + y1) / 2) < .55 ? rampOf(stone)[noise(b * 5, h * 3) > .5 ? 1 : 0] : masonry(b, h * .6, 2, stone)); // a niche
      if (k === 3) for (let a = ARCH - D; a <= ARCH + D; a += STEP) for (let b = y0; b <= y1; b += STEP) plot(a, b, Math.min(broken(a), broken(b + ARCH)), rampOf(RUBBLE)[noise(a * 2, b * 2) > .5 ? 3 : 2]);
      shadowBox(ARCH - D, y0, ARCH + D, y1, Math.min(z, 5)); block(ARCH - D, y0, ARCH + D, y1, 2);
    });
    still([ARCH - D - 1, -14.6, ARCH + D + 1, 7.4], 10.6, () => {
      const end = 6.2, ragged = b => b > end - 1.6 ? (b - end + 1.6) * 1.1 + (noise(b * 3, 3) - .3) : 0; // broken off above the third pier
      const under = b => { for (const [a, c] of [[-11.2, -5.6], [-3.4, 3.4]]) if (b > a && b < c) { const u = (b - (a + c) / 2) / ((c - a) / 2); return 6.6 + Math.sqrt(Math.max(0, 1 - u * u)) * 1.1; } return 6.6; };
      for (let b = -13.4; b <= end; b += STEP) { const low = under(b), up = 9.4 - ragged(b); for (let h = low; h <= up; h += STEP) plot(ARCH + D, b, h, h < low + .25 || Math.abs(h - 8.1) < .12 || h > 9.2 ? rampOf(pale)[3] : h > 8.3 && (b + 40) / 1.1 % 1 < .5 ? rampOf(stone)[1] : masonry(b, h * .6, 2, stone)); for (let a = ARCH - D; a <= ARCH + D; a += STEP) for (let h = b > end - 1.7 ? up - .3 : up; h <= up; h += STEP) plot(a, b, h, rampOf(pale)[noise(a * 2, b * 2) > .6 ? 2 : 4]); }
      for (let a = ARCH - D; a <= ARCH + D; a += STEP) for (let h = 6.6; h <= 9.4 - ragged(end); h += STEP) plot(a, end, h, masonry(a, h * .6, 3, noise(a * 2, h * 2) > .55 ? RUBBLE : stone));
      for (let b = -13; b < end; b += .5) for (const h of [7, 9]) castShadow(ARCH, b, h, 1);
    });
    still([ARCH - 4, 6, ARCH + 4, 13.6], 2, () => { for (let k = 0; k < 90; k++) { const x = ARCH + (hash(k, 71) - .5) * 5.4, y = 6.4 + hash(k, 72) * 6.4, r = .14 + hash(k, 73) * .4; sphere(x, y, r * .4, r, k % 3 ? stone : RUBBLE, 'rough'); castShadow(x, y, r * .4, r); } }); // no wall: they climb over it
  }

  /* ---------- what stands in the street ---------- */
  function shelter() {
    const [cx, cy] = CORE;
    building([cx - 2.3, cy - 2.3, cx + 2.3, cy + 2.6], 6.4, 2400, stage => {
      if (stage > 1) return ruin(cx - 1.9, cy - 1.9, cx + 1.9, cy + 1.9, CONCRETE, 23, .5, 90);
      box(cx - 1.9, cy - 1.9, 0, cx + 1.9, cy + 1.9, 2.3, CONCRETE, 3); box(cx - 2.15, cy - 2.15, 2.3, cx + 2.15, cy + 2.15, 2.85, [186, 184, 176], 8);
      for (let a = -2.15; a <= 2.15; a += .04) for (let z = 2.36; z < 2.62; z += .05) { const c = rampOf((a + z + 9) * 1.6 % 1 < .5 ? [238, 190, 62] : SOOT); plot(cx + a, cy + 2.2, z, c[3]); plot(cx + 2.2, cy + a, z, c[2]); } // yellow and black round the edge
      opening('y', cx, cy + 1.9, 0, 1.85, .85); for (let a = -.68; a <= .68; a += .04) for (let z = 0; z < 1.68; z += .04) plot(cx + a, cy + 2.02, z, rampOf(STEEL_DOOR)[Math.abs(a) < .05 ? 0 : Math.abs(z - .85) < .07 ? 4 : 3]);
      sphere(cx, cy + 2.2, 2.08, .17, LIT, 'solid');
      for (const a of [-1.1, 0, 1.1]) for (let b = -.4; b <= .4; b += .04) for (let z = 1.25; z < 1.55; z += .04) plot(cx + 1.98, cy + a + b, z, rampOf(DARK)[0]); // slits
      if (stage) for (let k = 0; k < 40; k++) { const a = (hash(k, 5) - .5) * 4.4, r = .1 + hash(k, 6) * .22; sphere(cx + (k % 2 ? a : 2.2 + hash(k, 7) * .6), cy + (k % 2 ? 2.3 + hash(k, 7) * .5 : a), r * .5, r, RUBBLE, 'rough'); }
      box(cx - 1.5, cy - 1.5, 2.85, cx + .1, cy + .1, 3.9, CONCRETE, 12); capsule([cx - .7, cy - .7, 3.9], [cx - .7, cy - .7, 5.6], .09, .07, () => stage ? SOOT : IRON, 'solid'); // the siren
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) capsule([cx - .7, cy - .7, 5.5], [cx - .7 + dx * .62, cy - .7 + dy * .62, 5.62], .1, .24, () => [198, 84, 66], 'solid');
      for (const a of [.7, 1.4]) { capsule([cx + a, cy - 1.2, 2.85], [cx + a, cy - 1.2, 3.5], .16, .16, () => IRON, 'solid'); sphere(cx + a, cy - 1.2, 3.58, .26, IRON, 'solid'); }
      for (let k = 0; k < 7; k++) { const a = k < 4 ? -1.7 + k * .5 : -1.4 + (k - 4) * .5; capsule([cx + a - .12 - 1, cy + 2.35, k < 4 ? .16 : .44], [cx + a + .14 - 1, cy + 2.35, k < 4 ? .16 : .44], .2, .2, () => SAND, 'solid'); }
      shadowBox(cx - 1.9, cy - 1.9, cx + 1.9, cy + 1.9, 2.8); block(cx - 1.9, cy - 1.9, cx + 1.9, cy + 1.9, 2);
    }, '대피소');
  }
  function tram(x, y) { // off its rails and burnt out
    still([x - 4.4, y - 1.6, x + 4.4, y + 1.8], 4, () => {
      box(x - 3.9, y - .95, .3, x + 3.9, y + .95, 1.25, [150, 62, 54], 3); box(x - 3.9, y - .95, 1.25, x + 3.9, y + .95, 2.35, [214, 200, 164], 5); box(x - 4, y - 1.05, 2.35, x + 4, y + 1.05, 2.6, [112, 104, 100], 9);
      for (let a = -3.7; a <= 3.7; a += .04) for (let z = 1.32; z < 2.2; z += .04) { const u = (a + 3.7) / .925 % 1; if (u > .1 && u < .9) plot(x + a, y + 1, z, rampOf(hash((a + 3.7) / .925 | 0, 3) > .3 ? DARK : GLASS)[u < .5 ? 1 : 2]); }
      for (let b = -.75; b <= .75; b += .04) for (let z = 1.32; z < 2.2; z += .04) plot(x + 3.95, y + b, z, rampOf(DARK)[Math.abs(b) < .05 ? 2 : 1]);
      for (let k = 0; k < 160; k++) { const a = (hash(k, 11) - .5) * 7.6, z = 1.5 + hash(k, 12) * 1.1; if (noise(a * 1.1, 4) > .5) for (let j = 0; j < 9; j++) plot(x + a + hash(j, k) * .3, y + 1.06, z + hash(j, k + 1) * .3, rampOf(SOOT)[1]); }
      capsule([x - .6, y, 2.6], [x + .5, y, 3.5], .05, .05, () => IRON, 'solid'); capsule([x + .5, y - .6, 3.5], [x + .5, y + .6, 3.5], .05, .05, () => IRON, 'solid');
      shadowBox(x - 3.9, y - .95, x + 3.9, y + .95, 2.5); block(x - 3.8, y - .9, x + 3.8, y + .9, 2);
    });
  }
  function car(x, y, c, seed, burnt) {
    still([x - 2, y - 1.3, x + 2, y + 1.3], 2, () => {
      const paint = burnt ? SOOT : c;
      for (const a of [-1, 1]) for (const b of [-.66, .66]) capsule([x + a, y + b, .3], [x + a, y + b * 1.1, .3], .3, .3, () => DARK, 'solid');
      box(x - 1.6, y - .66, .3, x + 1.6, y + .66, .8, paint, seed); box(x - .95, y - .58, .8, x + .65, y + .58, 1.3, paint, seed + 2);
      for (let a = -.85; a < .56; a += .04) for (let z = .86; z < 1.2; z += .04) if (Math.abs(a + .15) > .05) plot(x + a, y + .62, z, rampOf(burnt ? DARK : GLASS)[1]);
      for (let b = -.48; b < .5; b += .04) for (let z = .86; z < 1.2; z += .04) plot(x + .7, y + b, z, rampOf(burnt ? DARK : GLASS)[2]);
      shadowBox(x - 1.6, y - .66, x + 1.6, y + .66, 1); block(x - 1.5, y - .6, x + 1.5, y + .6, 1);
    });
  }
  function lamp(x, y, bent) {
    still([x - 1.4, y - 1.4, x + 1.4, y + 1.4], 5.2, () => {
      const lean = bent ? 1 : 0; capsule([x, y, 0], [x, y, 2.4], .1, .08, () => IRON, 'solid'); capsule([x, y, 2.4], [x + lean, y, lean ? 3.7 : 4.4], .08, .06, () => IRON, 'solid');
      if (!bent) for (const s of [-1, 1]) { capsule([x, y, 4.3], [x, y + s * .75, 4.5], .05, .05, () => IRON, 'solid'); sphere(x, y + s * .8, 4.35, .19, s > 0 ? LIT : [92, 92, 96], 'solid'); }
      for (let z = .3; z < 4.4; z += .3) castShadow(x + (z > 2.4 ? lean * (z - 2.4) * .6 : 0), y, z, .16);
    });
  }
  const hedgehog = (x, y, turn) => still([x - 1, y - 1, x + 1, y + 1], 1.6, () => { const c = Math.cos(turn) * .75, s = Math.sin(turn) * .75; for (const [a, b] of [[[-c, -s, .06], [c, s, 1.15]], [[s, -c, .06], [-s, c, 1.15]], [[-c * .3 + s, -s * .3 - c, 1.05], [c * .3 - s * .6, s * .3 + c * .6, .06]]]) capsule([x + a[0], y + a[1], a[2]], [x + b[0], y + b[1], b[2]], .11, .11, () => [128, 92, 78], 'solid'); castShadow(x, y, .4, .6); }); // no obstacle to men on foot
  function bridge() { // blown: a stump on this bank and a pier in the river
    still([QUAY - 1, -5, 36, 5], 2.4, () => {
      for (let a = QUAY - .4; a <= QUAY + 2.6; a += STEP) for (let b = -3.6; b <= 3.6; b += STEP) if (a < QUAY + 1.6 + noise(b * 1.3, 3) * 1.4) { plot(a, b, .12, toneOf(ASPHALT, .3 + noise(a * 2, b * 2) * .4, a * 9 | 0, b * 9 | 0)); if (Math.abs(b) > 3.3) for (let z = .1; z < .8; z += STEP) plot(a, b, z, rampOf(CONCRETE)[b > 0 ? 3 : 2]); }
      for (let b = -3.6; b <= 3.6; b += STEP) for (let z = -.75; z < .12; z += STEP) plot(QUAY + 1.6 + noise(b * 1.3, 3) * 1.4, b, z, rampOf(z > -.15 ? CONCRETE : SOOT)[noise(b * 4, z * 4) > .5 ? 2 : 1]);
      for (let a = QUAY + .4; a <= QUAY + 2.2; a += STEP) for (let z = -.75; z < .12; z += STEP) plot(a, 3.62, z, rampOf(CONCRETE)[z > -.15 ? 3 : 1]);
      for (const y of [-2.2, 1.9]) capsule([QUAY + 2, y, .1], [QUAY + 3.5, y + .3, -.3], .06, .05, () => IRON, 'solid');
      box(34.2, -1.6, -.5, 35, 1.6, .25, CONCRETE, 4);
    });
  }
  function placeAvenue() {
    shelter(); arch();
    // the far side: tall fronts, one after another, and dark roofs behind them
    for (const [k, [x0, x1, high, state]] of [[-33.6, -28.6, 7, 2], [-28.2, -22, 9, 1], [-21.6, -16.2, 6.9, 0], [-15.6, -9, 9, 2], [-8.4, -2.8, 7, 1], [-2.2, 4.6, 9, 0], [5.2, 10.8, 6.9, 2], [11.4, 18, 9, 0], [18.6, 24, 7, 1], [24.6, 29.4, 4.8, 2]].entries()) still([x0 - .4, -20.4, x1 + .6, -12.6], high + 3.4, () => front(x0, x1, -14, high, k * 7 + 3, k % 6, state));
    for (const [k, [x0, y0, x1, y1]] of [[-25, -27.4, -18, -22.6], [-14, -28.4, -6, -23], [-2, -27.4, 6, -22.6], [10, -28, 17, -22.8], [-10, -33.8, -2, -30], [3, -33.8, 12, -30], [20.4, -27, 26.6, -22.6]].entries()) still([x0 - .6, y0 - .6, x1 + 1, y1 + 1], 8, () => k % 3 === 1 ? ruin(x0, y0, x1, y1, PLASTER[k % 6], k * 5 + 60) : house(x0, y0, x1, y1, 4.4, SLATE, PLASTER[(k + 3) % 6], k % 2 === 0));
    // the near side: nothing left but low walls
    for (const [k, [x0, y0, x1, y1]] of [[-32, 15, -26, 20], [-24.6, 14.6, -18, 20], [-16.4, 14.8, -9.6, 20.4], [-8, 14.6, -1.2, 20], [.4, 14.8, 6.6, 20.4], [8.2, 14.6, 15, 20], [16.6, 14.8, 22.8, 20], [24.2, 14.8, 29.2, 19.6], [-25, 23.4, -17, 28.4], [-13.4, 23.6, -5.6, 29], [-1.6, 23.4, 6.4, 28.6], [10.4, 23.4, 18, 28.4], [-9, 31.2, -1, 34], [3.6, 31.2, 11, 34], [21.4, 23, 27, 27.4]].entries()) still([x0 - 1, y0 - 1, x1 + 1.4, y1 + 1.4], 4, () => lowRuin(x0, y0, x1, y1, PLASTER[(k * 5 + 1) % 6], k * 11 + 7));
    // the two lines
    for (const [x, ends] of [[OUTER, [-HALFWAY, -8.2 - GATE, -8.2 + GATE, -GATE, GATE, 8.2 - GATE, 8.2 + GATE, HALFWAY]], [INNER, [-HALFWAY, -6.5 - GATE, -6.5 + GATE, 6.5 - GATE, 6.5 + GATE, HALFWAY]]]) for (let k = 0; k < ends.length; k += 2) wallRow(x, ends[k], x, ends[k + 1]);
    gates.forEach(([x, y], k) => barrier(x, y, false, 5 + k * 3));
    for (const [x, y, t] of [[-6.4, -12.2, .3], [-6, -4.6, 1.1], [-6.4, 4, .6], [-6, 12, 1.4]]) hedgehog(x, y, t);
    tram(-19.4, -11.4);
    for (const [k, [x, y, c, burnt]] of [[-11.6, -11.9, [84, 112, 132]], [-24, 12, [146, 84, 70], true], [-13.4, 12, [128, 134, 96]], [4.6, 12, [150, 142, 128]], [5.2, -12, [92, 86, 100], true], [25.6, -9.6, [96, 118, 92]]].entries()) car(x, y, c, k * 7 + 2, burnt);
    for (const [x, y, bent] of [[-23.6, -10.9], [-14.6, -10.9, true], [-6, -10.9], [3, -10.9], [15.4, -10.9], [24.6, -10.9], [-20, 10.9, true], [-8.6, 10.9], [3.4, 10.9], [13.4, 10.9], [28, 10.9]]) lamp(x, y, bent);
    for (const [x, y, s] of [[2.6, -7, 1], [3.6, -6.2, .8], [2.2, 6.4, .9], [15.6, -3.4, 1], [15.2, 3.4, .9], [25, 3, 1], [26, 3.8, .8]]) soft('crate', [x - .8, y - .8, x + s + .8, y + s + .8], 1.4, stage => stage ? flattened(x, y, x + s, y + s, x, WOOD, WOOD) : crate(x, y, s, x + 40));
    bridge();
  }

  return { bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], out: [3, 3], only: 'zombie', prepare: () => bakeDead(),
    key: 'zombie-avenue', song: 33, name: '죽음의 대로', about: '한쪽에서만 옵니다. 대신 다른 전장보다 몇 배 많은 좀비가 대로를 가득 메웁니다', story: '좀비는 무너진 개선문 쪽에서만 옵니다. 사이렌이 울리면 좀비 대군이 대로를 가득 메웁니다. 바깥 벽이 뚫리면 안쪽 벽에서 버티세요.',
    swap: [['가운데 <b>대피소</b>', '대로 끝의 <b>대피소</b>'], ['문의 <b>바리케이드</b>', '벽은 <b>바깥과 안쪽 두 겹</b>입니다. 문의 <b>바리케이드</b>'], ['가운데 건물', '대피소']], // in the list of what to do
    tips: { runner: '질주형 좀비가 섞였습니다. 벽까지 순식간에 달려오니 문 앞을 비우지 마세요' },
    heart: '대피소', own: 'avenue', core: CORE, view: [-5, 0], lines: [OUTER, INNER], words: ['바깥 벽 오른쪽', '바깥 벽 가운데', '바깥 벽 왼쪽', '안쪽 벽 오른쪽', '안쪽 벽 왼쪽'],
    crowd: 600, stream: 380, bodies: 320, pierce: .6, burn: 2, eases: [3, 1, 1, 1], press: [2.4, .016, .00001], ebbs: { rise: 90, ebb: 0, low: 1, high: 1, calm: 1 }, frail: .75, mix: .5, toll: 2.5, pay: .13, prize: 1, grow: [4.8, 5.1, 6.2, 5.1], late: [1.5, 2.5, 1.5, .5], deal: .4,
    first: [2.8, 2], second: [2.8, -2.2], ground: avenueGround, place: placeAvenue, craters, trees: [0, 1, 2], turf: 0, grass: DUST, leafTones: [[96, 90, 88], [130, 124, 118], [70, 64, 66]],
    wet: x => x > QUAY + .6, shut: (x, y) => Math.abs(y) > HALFWAY || x > QUAY - .4, bases: [[17.4, 3.6], [-31, 0]], front: [Math.PI, 0], post: [HALFWAY, HALFWAY], gate: GATE, gates, pads, graves, bosses: ['giant', 'tiger', 'general'], points: rim(17.4, 3.6),
    march(o) { // in lanes, so that they fill the whole street: only near the wall does each make for a gate
      if (o.x > OUTER - 9 || navAt(o.x + .8, o.y) || navAt(o.x + 1.6, o.y) || navAt(o.x + 2.6, o.y)) return null;
      return [1, 0];
    } };
})());
