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
