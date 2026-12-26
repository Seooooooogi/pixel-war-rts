// The 21 battlefields made for the stories, by army, and the storm sea at the end. One file, because the page may only have so many. The rules they live by are entries in LANDLAW, see terrain-story.js.
'use strict';
// The maps ask very often how far a spot is from the nearest of many roads. This gives the same numbers as mapKit.distanceTo(), but looks only at the roads that can be the nearest within that square of the ground.
const storyKit = { ...mapKit, distanceTo: (() => {
  const known = new WeakMap(), all = mapKit.distanceTo; // list of roads -> how often it was asked for, and for each square the roads that count there
  return (lines, x, y) => {
    if (lines.length < 4) return all(lines, x, y);
    let k = known.get(lines); if (!k) known.set(lines, k = { asked: 0, long: lines.length, squares: [] });
    if (k.long !== lines.length) { k.long = lines.length; k.squares = []; }
    const i = Math.floor(x) + 64, j = Math.floor(y) + 64;
    if (++k.asked < 50 || i < 0 || j < 0 || i > 127 || j > 127) return all(lines, x, y);
    const at = j * 128 + i; let near = k.squares[at];
    if (!near) { const far = lines.map(l => all([l], i - 63.5, j - 63.5)), edge = Math.min(...far) + 1.42; near = k.squares[at] = lines.filter((_, n) => far[n] <= edge); }
    return all(near, x, y);
  };
})() };
// Battlefields made for the story of the Allies, first half: the autumn orchard, the wheat between the trenches, the field of the refugees. The second half is maps-allies2.js.
//   the orchard   straight rows of apple trees. One sees far along the lanes between them and hardly at all across them, and whoever crosses a lane is seen from its end (`orchard`)
//   the wheat     men in standing wheat are hidden while they do not fire. Shells and flames burn it off, and the fire runs on a little with the wind (`wheat`); two lines of trenches run through it
//   the field     hardly any cover, and now and then two belts of shells creep over it, one towards each headquarters. Behind one's own belt one gains ground (`barrage`)
// Everything is turned through the middle: (x, y) also stands at (-x, -y). The rules are entries of LANDLAW, see terrain-story.js.
const alliesKit = {}; // what both files share
Object.assign(COVER_TONES, { cart: [WOOD, [168, 132, 92], DARK], basket: [WOOD, [206, 62, 48]], hut: [WOOD, [122, 128, 128], DARK] });
Object.assign(COVER.tough, { cart: 65, basket: 25, hut: 130 });
{
  const { still, soft } = storyKit, { IRON } = frontKit;
  const both = f => { f(1); f(-1); }, slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)];
  const wood = () => WOOD, iron = () => IRON, APPLE = [206, 62, 48], GOLDEN = [226, 176, 72], CLOTHS = [[178, 92, 74], [92, 118, 140], [206, 186, 142], [122, 132, 92], [156, 124, 148]];
  const bar = (a, b, r, c = wood) => { capsule(a, b, r, r, c, 'solid'); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .5); for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), r + .06); };
  const boxOf = (x, y, r) => [x - r, y - r, x + r, y + r];
  const waysOf = (...list) => list.flatMap(spots => spots.slice(1).flatMap((p, k) => [[...spots[k], ...p], [-spots[k][0], -spots[k][1], -p[0], -p[1]]])); // roads through these spots, and their twins
  function gridOfCells(f) { const g = new Uint8Array(NAV * NAV); for (let c = 0; c < g.length; c++) g[c] = f(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) ? 1 : 0; return g; }
  // An edge that lies just on the line between two cells would count for one cell more on one side of the map than on the other, so such edges are moved a little
  const off5 = (v, ...pads) => { while (pads.some(p => Math.abs((v + p) * 2 - Math.round((v + p) * 2)) < .04)) v += .05; return v; };
  const fairRect = ([a, b, c, d], pad) => [off5(a, -pad), off5(b, -pad), off5(c, pad), off5(d, pad)], fairSpot = ([x, y, ...more], ...pads) => [off5(x, ...pads), off5(y, ...pads), ...more];
  const solid = (x0, y0, x1, y1, ...how) => block(Math.min(x0, x1) + .013, Math.min(y0, y1) + .013, Math.max(x0, x1) - .013, Math.max(y0, y1) - .013, ...how); // block() for the things made here
  const fairHomes = list => mapKit.homes(list.map(([r, ...more]) => [fairRect(r, .3), ...more])), fairPlant = spots => plant(mapKit.twice(spots.map(p => fairSpot(p, .3, -.3))));
  const onFoot = s => !armored(s) && !s.inside && !s.riding && s.state !== 'retreat'; // who can hide at all
  const quietFor = (s, sec) => battle.time - (s.loud ?? -99) >= sec;

  /* ---------- small things for both files ---------- */
  function wheel(x, y, r, along) { // seen from the side that is turned to the viewer
    for (let a = 0; a < 6.283; a += .05) for (const q of [r, r - .06]) along ? plot(x + Math.cos(a) * q, y, r + Math.sin(a) * q, rampOf(DARK)[q === r ? 2 : 1]) : plot(x, y + Math.cos(a) * q, r + Math.sin(a) * q, rampOf(DARK)[q === r ? 2 : 1]);
    for (let a = .3; a < 6.283; a += 1.047) for (let q = 0; q < r; q += .05) along ? plot(x + Math.cos(a) * q, y, r + Math.sin(a) * q, rampOf(WOOD)[2]) : plot(x, y + Math.cos(a) * q, r + Math.sin(a) * q, rampOf(WOOD)[1]);
  }
  function cart(x, y, along, load, k = 0) { // two wheels and shafts, left where the horse was taken out. load: 'apples', 'bundles', 'hay' or nothing
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z], slab = (a0, b0, z0, a1, b1, z1, c) => { const p = P(a0, b0), q = P(a1, b1); box(Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0, Math.max(p[0], q[0]), Math.max(p[1], q[1]), z1, c, k); };
    soft('cart', boxOf(x, y, 2.6), 2.4, stage => {
      if (stage) return flattened(x - 1, y - .5, x + 1, y + .5, k, WOOD, load === 'apples' ? APPLE : HAY);
      slab(-1.2, -.6, .55, 1.2, .6, .68, WOOD);
      for (const b of [-.6, .52]) slab(-1.2, b, .68, 1.2, b + .08, 1.02, [152, 116, 78]); slab(-1.2, -.6, .68, -1.12, .6, 1.02, WOOD);
      for (const b of [-.3, .3]) bar(P(1.2, b, .62), P(2.4, b, .16), .06);
      const w = P(-.1, .72), v = P(-.1, -.72); wheel(v[0], v[1], .52, along); wheel(w[0], w[1], .52, along);
      if (load === 'apples') for (let q = 0; q < 60; q++) { const [u, w] = P((hash(q, k) - .5) * 2.1, (hash(q, k + 1) - .5) * .95); sphere(u, w, .95 + hash(q, k + 2) * .34, .13, q % 4 ? APPLE : GOLDEN, 'solid'); }
      if (load === 'hay') for (let q = 0; q < 70; q++) { const a = (hash(q, k) - .5) * 2.3, b = (hash(q, k + 1) - .5) * 1.2, [u, w] = P(a, b); sphere(u, w, .8 + (1.1 - Math.abs(a) * .5) * hash(q, k + 2), .24, HAY, 'rough'); }
      if (load === 'bundles') { for (let q = 0; q < 7; q++) { const [u, w] = P(-.85 + (q % 4) * .55, (q > 3 ? .02 : q % 2 ? .22 : -.22)), c = CLOTHS[(q * 2 + k) % 5]; capsule([u - .12, w, .95 + (q > 3 ? .4 : 0)], [u + .12, w, .95 + (q > 3 ? .4 : 0)], .27, .24, () => c, 'solid'); } const [u, w] = P(.7, .2); box(u - .25, w - .2, .7, u + .25, w + .2, 1.5, [150, 108, 74], k); } // bedding, and somebody's chest
      shadowBox(...P(-1.1, -.5).slice(0, 2), ...P(1.1, .5).slice(0, 2), 1); const a = P(-1.1, -.55), b = P(1.1, .55); solid(a[0], a[1], b[0], b[1], 1);
    });
  }
  function barrels(x, y, k = 0) {
    soft('crate', boxOf(x, y, 1.6), 1.5, stage => {
      if (stage) return flattened(x - .5, y - .3, x + .5, y + .3, k, WOOD, BARK);
      for (const [q, [u, v]] of [[-.5, -.35], [.35, -.45], [0, .4]].entries()) { capsule([x + u, y + v, .38], [x + u, y + v, .72], .38, .38, z => z > .5 && z < .6 ? DARK : [[156, 116, 78], [138, 104, 72], [172, 132, 90]][(q + k) % 3], 'solid'); castShadow(x + u, y + v, .5, .4); }
      solid(x - .6, y - .6, x + .6, y + .6, 1);
    });
  }
  function basket(x, y, k = 0, c = APPLE) {
    soft('basket', boxOf(x, y, 1), .9, stage => {
      if (stage) { for (let q = 0; q < 14; q++) sphere(x + (hash(q, k) - .5) * 1.4, y + (hash(q, k + 1) - .5) * 1.4, .08, .1, q % 3 ? c : WOOD, 'solid'); return; }
      capsule([x, y, .14], [x, y, .34], .3, .36, z => (z * 9 | 0) % 2 ? WOOD : [168, 128, 84], 'solid'); for (let q = 0; q < 9; q++) { const a = q * 2.4, r = q < 6 ? .2 : .06; sphere(x + Math.cos(a) * r, y + Math.sin(a) * r, .56 + (q < 6 ? 0 : .1), .12, q % 4 ? c : GOLDEN, 'solid'); } castShadow(x, y, .3, .4);
    });
  }
  function well(x, y, k = 0) { // a ring of stone under a small roof, with its bucket
    still(boxOf(x, y, 1.9), 3.4, () => {
      for (let a = 0; a < 6.283; a += .02) for (let z = 0; z <= .85; z += STEP) { if (Math.cos(a - .785) > -.3) plot(x + Math.cos(a) * .95, y + Math.sin(a) * .95, z, masonry(a * .95, z * 1.5, a > .6 && a < 2.6 ? 3 : 2, STONE)); if (z > .8) for (const r of [.75, .85]) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(STONE)[4]); }
      for (let u = -.7; u <= .7; u += .05) for (let v = -.7; v <= .7; v += .05) if (Math.hypot(u, v) < .72) plot(x + u, y + v, .6, rampOf([54, 84, 100])[u + v > 0 ? 1 : 2]);
      for (const s of [-1, 1]) bar([x + s * .95, y, .5], [x + s * .95, y, 2.3], .09); bar([x - 1, y, 1.75], [x + 1, y, 1.75], .08); bar([x + .2, y, 1.7], [x + .2, y, 1.15], .03, iron); capsule([x + .2, y, .95], [x + .2, y, 1.1], .17, .19, () => k % 2 ? IRON : WOOD, 'solid');
      roof(x - 1.35, y - .9, x + 1.35, y + .9, 2.2, .8, k % 2 ? TILE : [146, 116, 84]);
      shadowBox(x - .8, y - .8, x + .8, y + .8, .8); shadowBox(x - 1.2, y - .7, x + 1.2, y + .7, 2.3); solid(x - .8, y - .8, x + .8, y + .8, 1, 2);
    });
  }
  function rails(list) { // a fence in short pieces, the same on both sides of the map
    for (const [n, [x0, y0, x1, y1]] of list.entries()) for (let k = 0, m = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.7)); k < m; k++) both(s => {
      const at = t => [s * lerp(x0, x1, t), s * lerp(y0, y1, t)], [a, b] = at(k / m), [c, d] = at((k + 1) / m), [mx, my] = at((k + .5) / m);
      soft('fence', [Math.min(a, c) - 1, Math.min(b, d) - 1, Math.max(a, c) + 1, Math.max(b, d) + 1], 1.5, stage => {
        if (stage) return flattened(a, b, c, d, n * 9 + k, WOOD, WOOD);
        for (const [x, y] of [[a, b], [mx, my], [c, d]]) bar([x, y, 0], [x, y, 1.12], .09); for (const z of [.48, .92]) bar([a, b, z], [c, d, z + (hash(k + n, z) - .5) * .14], .055);
        solid(a, b, c, d, 1);
      });
    });
  }
  function cabbages([x0, y0, x1, y1], k = 0) { // a kitchen garden: nothing to hide behind, and one walks through it
    still([x0, y0, x1, y1], .8, () => { for (let y = y0 + .5, r = 0; y < y1; y += .95, r++) for (let x = x0 + .4, n = 0; x < x1; x += .62, n++) { const q = r * 31 + n + k; if (hash(q, 3) < .14) continue; const c = r % 3 === 2 ? [[176, 92, 58], [96, 122, 60]] : [[92, 134, 74], [132, 160, 92]]; for (let a = 0; a < 5; a++) sphere(x + Math.cos(a * 1.26) * .13, y + Math.sin(a * 1.26) * .13, .1, .13, c[0], 'rough'); sphere(x, y, .2, .14, c[1], 'solid'); castShadow(x, y, .1, .2); } });
  }
  Object.assign(alliesKit, { rails, cabbages, off5, fairRect, fairSpot, solid, fairHomes, fairPlant, both, slant, bar, boxOf, waysOf, gridOfCells, onFoot, quietFor, wheel, cart, barrels, basket, well, CLOTHS });
}

/* ---------- the orchard: the rule ---------- */
LANDLAW.orchard = {
  rule: { near: 7.5, quiet: 2.5, leaves: 1.8, crown: 1.2, look: 26, lane: 8.5 }, // near: how close one sees through the leaves; quiet: seconds after a shot before they hide again; leaves: so much crown (in units of ground) between two men hides them, which is two rows, or one row at a slant; crown: how far one reaches; lane: how far from its flag a machine gun of the computer looks for a lane
  crowns: new Uint8Array(NAV * NAV),
  grow() { // the crowns that still stand: a felled tree opens the view
    const g = this.crowns.fill(0), r = this.rule.crown;
    for (const t of TREES) if (!t.down) for (let v = -r; v <= r; v += CELL / 2) for (let u = -r; u <= r; u += CELL / 2) if (u * u + v * v <= r * r) g[cellAt(t.x + u, t.y + v)] = 1;
  },
  reset() { this.grow(); },
  broke(t) { if (t.tree) this.grow(); },
  veiled(ax, ay, bx, by) { // do the leaves hide one spot from the other? It works both ways
    const d = Math.hypot(bx - ax, by - ay), rule = this.rule;
    if (d < rule.near) return false;
    const n = Math.ceil(d / .4), most = rule.leaves / d * n, g = this.crowns;
    let thick = 0;
    for (let k = 1; k < n; k++) if (g[cellAt(ax + (bx - ax) * k / n, ay + (by - ay) * k / n)] && ++thick > most) return true;
    return false;
  },
  hides(s, team) {
    const { rule } = this;
    if (!alliesKit.onFoot(s) || !alliesKit.quietFor(s, rule.quiet) || !s.men.length) return false;
    const a = s.men[0], b = s.men[s.men.length - 1];
    for (const o of squads) {
      if (o.team !== team || !o.men.length || o.riding) continue;
      for (const m of o.men.length > 1 ? [o.men[0], o.men[o.men.length - 1]] : o.men) for (const q of a === b ? [a] : [a, b]) if (Math.hypot(m.x - q.x, m.y - q.y) < rule.look && !this.veiled(m.x, m.y, q.x, q.y)) return false;
    }
    return !POINTS.some(p => p.owner === team && Math.hypot(p.x - s.x, p.y - s.y) < (p.kind === 'base' ? SIGHT.base : SIGHT.flag));
  },
  open(x, y, face) { // how far one looks from there, over a small arc towards the enemy: the best of five directions
    let best = [0, face];
    for (let k = -2; k <= 2; k++) {
      const a = face + k * .35;
      let d = 0, thick = 0;
      for (; d < 20 && thick < 5; d += .5) { const c = cellAt(x + Math.cos(a) * d, y + Math.sin(a) * d); if (nav[c] === 2) break; if (this.crowns[c]) thick++; }
      if (d > best[0]) best = [d, a];
    }
    return best;
  },
  robot(s) { // a machine gun or a sniper that guards a flag looks down the longest lane near it
    const p = s.plan, n = p ? POINTS.indexOf(p) : -1;
    if (s.type !== 'mg' && s.type !== 'sniper' || s.state !== 'hold' || s.target || s.inside || !p || p.kind === 'base' || p.owner !== s.team || !nearPoint(s, p, 12) || s.lane === n) return false;
    s.lane = n;
    const face = chart.front[s.team];
    let top = this.open(s.x, s.y, face)[0] + 3, to = null;
    for (let v = -this.rule.lane; v <= this.rule.lane; v += 1.7) for (let u = -this.rule.lane; u <= this.rule.lane; u += 1.7) {
      const x = p.x + u, y = p.y + v; if (nav[cellAt(x, y)] || Math.hypot(u, v) > this.rule.lane) continue;
      const [d, a] = this.open(x, y, face), worth = d - Math.hypot(u, v) * .5; if (worth > top) { top = worth; to = [x, y, a]; }
    }
    if (!to) return false;
    sendTo(s, ...to); return true;
  },
};
{
  const { offMap, hole, walls, bags, tents, twice, still, soft, points, distanceTo, bakeSet } = storyKit, { none, grassAt } = frontKit;
  const { both, slant, bar, boxOf, waysOf, cart, barrels, basket, well, cabbages, rails, fairSpot, solid, fairHomes, fairPlant } = alliesKit;

  /* ---------- the orchard: the ground ---------- */
  const flags = [['아군 본부', 'base', 27, 10], ['사과 창고', 'fuel', 24, -10], ['과수원 길', 'manpower', 14, 6], ['착즙장', 'fuel', 12, 25], ['동쪽 갈림길', 'victory', 9, -24.6], ['가운데 농장', 'victory', 0, 0], ['서쪽 갈림길', 'victory', -9, 24.6], ['양봉장', 'fuel', -12, -25], ['돌담길', 'manpower', -14, -6], ['마구간', 'fuel', -24, 10], ['적 본부', 'base', -27, -10]];
  const LANES = waysOf([[27, 10], [14, 6], [0, 0]], [[27, 10], [24, -10], [9, -24.6], [2.4, -11.6], [0, 0]], [[27, 10], [22, 17], [12, 25], [-9, 24.6]]);
  const PLOTS = [[4.6, -20.6, 21, -4.4, true], [-6.2, 8.8, 10.6, 21.6, false], [15.4, 17.6, 31.4, 31, true], [15.8, -31.4, 31.4, -18, false]].flatMap(([a, b, c, d, along]) => [[a, b, c, d, along], [-c, -d, -a, -b, along]]); // along: the rows run along x
  const ROW = 5.5, STEM = 2.75; // from row to row, and from tree to tree
  const HOMES = [[-10.4, 1.4, -5.6, 5.4], [26.2, -16.6, 30.8, -12.8], [4.4, 27.6, 9.2, 31.2], [17.4, -2.6, 21.6, .8]];
  const APPLE_HOLES = twice([[6.4, 6.8, 1.4], [19, -13, 1.4], [-3, 17.4, 1.3], [20.6, 21, 1.4], [5.6, -16.6, 1.3], [29.4, -4, 1.3]]);
  const apart = ([a, b, c, d], x, y) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d));
  const [BEDS, CUT] = [[[17.2, 11.6, 21.4, 15.4], [-21.4, 13.4, -17.2, 17]], [[-15.6, 28, 2.4, 34], [27.8, -9.6, 34, 1.6]]].map(list => list.flatMap(([a, b, c, d]) => [[a, b, c, d], [-c, -d, -a, -b]])); // kitchen gardens, and fields already cut
  const HOUSES_ALL = HOMES.flatMap(r => [r, [-r[2], -r[3], -r[0], -r[1]]]);
  const free = (x, y) => edgeOf(x, y) < .93 && !BEDS.some(r => apart(r, x, y) < 1) && distanceTo(LANES, x, y) > 2.3 && !HOUSES_ALL.some(r => apart(r, x, y) < 1.9) && !APPLE_HOLES.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + .4) && !flags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 6.6 : 4) || kind !== 'base' && x + y > a + b && x + y < a + b + 9 && Math.abs(x - y - a + b) < 3.4);
  const plotAt = (x, y) => PLOTS.find(([a, b, c, d]) => x > a - 1.8 && x < c + 1.8 && y > b - 1.8 && y < d + 1.8);
  const rowsIn = (a, c) => { const n = Math.floor((c - a) / ROW), pad = (c - a - n * ROW) / 2; return Array.from({ length: n + 1 }, (_, k) => a + pad + k * ROW); };
  const STEMS = PLOTS.filter((_, k) => !(k % 2)).flatMap(([a, b, c, d, along]) => rowsIn(along ? b : a, along ? d : c).flatMap((r, n) => { const out = []; for (let q = (along ? a : b) + (n % 2 ? .5 : 1.3); q <= (along ? c : d); q += STEM) { const x = along ? q : r, y = along ? r : q; if (free(x, y)) out.push([x, y]); } return out; }));
  const TURF = [[70, 82, 42], [96, 108, 50], [124, 132, 60], [154, 152, 74], [186, 172, 92]], LITTER = [[92, 74, 46], [124, 94, 52], [156, 114, 58], [184, 142, 72]], RUTS = [[120, 98, 70], [144, 120, 86], [166, 142, 102], [188, 166, 122]];
  function orchardGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(APPLE_HOLES, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const rough = (noise(x * 1.2, y * 1.2) - .5) * 1.1, way = distanceTo(LANES, x, y) + rough, yard = Math.hypot(x, y) + rough * 1.6;
    if (way < 1.35 || yard < 5) return toneOf(RUTS, .34 + noise(x * 1.6, y * 1.6) * .5 - (yard > 5 && Math.abs(way - .7) < .16 ? .26 : 0) + (fine > .96 ? .3 : 0) - (noise(x * .5 + 7, y * .5) > .7 ? .2 : 0), ix, iy);
    kinds[i] = KIND_GRASS;
    const inside = list => list.some(([a, b, c, d]) => x > a + rough * .4 && x < c + rough * .4 && y > b + rough * .4 && y < d + rough * .4);
    if (inside(BEDS)) { kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .5 + Math.sin(y * 6.6) * .3 + (noise(x * 1.4, y * 1.4) - .5) * .3, ix, iy); }
    if (inside(CUT)) { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .44 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((x + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
    const plot = plotAt(x, y);
    if (plot) {
      const [a, b, c, d, along] = plot, v = along ? y - rowsIn(b, d)[0] : x - rowsIn(a, c)[0], off = Math.abs(v - Math.round(v / ROW) * ROW), u = along ? x : y; // off: across, from the nearest row
      if (off < 1.25 + (noise(x * 1.4, y * 1.4) - .5) * .9) { // under the crowns: old leaves, bare earth, and what has fallen
        if (fine > .968) return rgb(...(hash(iy, ix) > .3 ? [198, 58, 46] : [232, 184, 78]));
        kinds[i] = KIND_BANK; return toneOf(LITTER, .16 + noise(x * 1.8, y * 1.8) * .6 + (fine - .5) * .4, ix, iy);
      }
      const rut = Math.abs(off - 2.02) < .17 && noise(u * .5, v + 5) > .3; // the wheels of the carts
      if (rut) return toneOf(RUTS, .2 + noise(x * 2, y * 2) * .4, ix, iy);
      return rgb(...TURF[clamp(Math.floor((noise(x * .9, y * .9) * .6 + .28 + (Math.floor(u / 1.6) % 2 ? .07 : -.05) + (fine - .5) * .5) * 4.2), 0, 4)]);
    }
    if (fine > .984) return rgb(...LITTER[2 + (hash(ix, iy * 3) > .5)]);
    return grassAt(TURF, x, y, fine);
  }

  /* ---------- the orchard: what stands on it ---------- */
  function appleTree(x, y, scale, count, seed) { // a short trunk that forks, a round low crown, and the fruit on the outside of it
    capsule([x, y, 0], [x, y, 1.25 * scale], .27 * scale, .2 * scale, () => BARK, 'rough');
    for (const a of [.4, 2.5, 4.6]) capsule([x, y, 1.1 * scale], [x + Math.cos(a) * .8 * scale, y + Math.sin(a) * .8 * scale, 2.1 * scale], .15 * scale, .08 * scale, () => BARK, 'rough');
    for (let n = 0; n < count; n++) {
      const k = n + seed, a = hash(k, 7) * 6.283, b = Math.acos(1 - 2 * hash(k, 8)), r = Math.cbrt(.3 + .7 * hash(k, 9)), fruit = n % 9 === 0 && r > .8;
      const lx = Math.sin(b) * Math.cos(a) * 1.62 * r * scale, ly = Math.sin(b) * Math.sin(a) * 1.62 * r * scale, lz = (2.45 + Math.cos(b) * 1.16 * r) * scale, tone = hash(k, 10) + (lz / scale - 2.4) * .28 - lx * .1;
      const c = fruit ? hash(k, 13) > .2 ? [214, 60, 46] : [236, 178, 70] : hash(k, 12) > .9 ? [198, 128, 56] : tone > .86 ? [158, 164, 76] : tone > .42 ? [104, 126, 56] : [66, 92, 50];
      capture = [];
      sphere(x + lx * (fruit ? 1.06 : 1), y + ly * (fruit ? 1.06 : 1), lz, fruit ? .15 : (.17 + hash(k, 11) * .17) * scale, c, fruit ? 'solid' : 'rough');
      leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .34 * scale, pixels: capture });
      capture = null;
    }
  }
  function ladder(x, y, s) { // leans against a tree
    still(boxOf(x, y, 1.6), 3, () => { const at = (b, t) => [x + b * .28 * (1 - t * .5), y + s * .1 - t * .9, t * 2.7]; for (const b of [-1, 1]) bar(at(b, 0), at(b, 1), .06, () => [176, 140, 94]); for (let t = .1; t < 1; t += .13) bar(at(-1, t), at(1, t), .045, () => [156, 120, 80]); });
  }
  function hives(x, y, k) { // on legs, in a row
    for (let n = 0; n < 4; n++) both(s => {
      const px = (x + n * 1.5) * s, py = (y + (n % 2) * .3) * s, c = [[226, 214, 186], [126, 154, 172], [218, 178, 92], [168, 180, 132]][(n + (s < 0 ? 2 : 0)) % 4];
      soft('crate', boxOf(px, py, 1.4), 1.7, stage => { if (stage) return flattened(px - .4, py - .3, px + .4, py + .3, k + n, c, WOOD); box(px - .3, py - .3, 0, px + .3, py + .3, .3, WOOD, n); box(px - .42, py - .42, .3, px + .42, py + .42, 1.05, c, n); box(px - .5, py - .5, 1.05, px + .5, py + .5, 1.2, [148, 138, 126], n + 3); for (let a = -.16; a <= .16; a += .05) plot(px + a, py + .46, .45, rampOf(DARK)[1]); shadowBox(px - .4, py - .4, px + .4, py + .4, 1.1); solid(px - .4, py - .4, px + .4, py + .4, 1); });
    });
  }
  function press(x, y, k) { // a screw in a frame over a tub: cider
    still(boxOf(x, y, 1.7), 3.2, () => {
      box(x - 1, y - .7, 0, x + 1, y + .7, .3, [150, 144, 136], k); capsule([x, y, .55], [x, y, 1.05], .62, .62, z => (z * 5 | 0) % 2 ? WOOD : [158, 116, 76], 'solid');
      for (const s of [-1, 1]) bar([x + s * .95, y, .2], [x + s * .95, y, 2.5], .12); bar([x - 1.05, y, 2.5], [x + 1.05, y, 2.5], .15); bar([x, y, 1.4], [x, y, 2.8], .09, () => [96, 104, 112]); bar([x - .7, y + .25, 2.85], [x + .7, y - .25, 2.85], .06); box(x - .5, y - .5, 1.45, x + .5, y + .5, 1.62, WOOD, k + 2);
      solid(x - .9, y - .6, x + .9, y + .6, 1, 2);
    });
  }
  function fruitCrates(list) { for (const [k, [x, y, s, c]] of list.map(q => fairSpot(q, 0, q[2])).entries()) for (const [px, py] of [[x, y], [-x - s, -y - s]]) soft('crate', [px - .8, py - .8, px + s + .8, py + s + .8], 1.5, stage => { if (stage) return flattened(px, py, px + s, py + s, k, WOOD, c ? [226, 176, 72] : [206, 62, 48]); crate(px, py, s, k); for (let q = 0; q < 16 * s; q++) sphere(px + .14 + hash(q, k) * (s - .28), py + .14 + hash(q, k + 1) * (s - .28), s * .9 + .03 + hash(q, k + 2) * .12, .13, (q + (c ? 1 : 0)) % (c ? 2 : 5) ? [212, 62, 48] : [232, 182, 76], 'solid'); }); }
  function placeOrchard() {
    fairHomes([[HOMES[0], [3.4, 5.2], [TILE, SLATE], [PLASTER, STONE]], [HOMES[1], [4.8, 3.4], [SLATE, HAY], [WOOD]], [HOMES[2], [3.4, 4.8], [TILE, SLATE], [STONE, PLASTER]], [HOMES[3], [3.4, 3.4], [HAY], [WOOD]]]);
    walls([[-22.4, -9.4, -16.4, -8.95], [-19.4, -2.2, -13.4, -1.75], [-11.6, -8.6, -7.6, -8.15], [3.4, 5.4, 3.85, 9.6], [-4.4, -21.6, -3.95, -17.4], [27.4, -9.4, 31.4, -8.95], [-20.4, 27.4, -14.6, 27.85]]);
    bags([[2.6, -3.2, true, 4, 1], [11.6, 2.6, false, 3, 1], [6.6, -22.4, false, 4, 1], [21.2, -8, false, 4, 1], [8.4, 23.6, true, 3, 1], [-6, 22.4, true, 4, -1], [22.4, 13.6, true, 4, 1]]);
    both(s => {
      cart(6.4 * s, 9.8 * s, true, 'apples', 3 + s); cart(20.6 * s, 4.4 * s, false, 'apples', 9 + s); cart(12.4 * s, -22.8 * s, true, 'hay', 14 + s); cart(-14.6 * s, 22.4 * s, false, 'bundles', 17 + s);
      well(-3.6 * s, 5.4 * s, s > 0 ? 0 : 1); press(15.6 * s, 26.4 * s, s > 0 ? 3 : 5); barrels(17.4 * s, 25.6 * s, 2); barrels(9.6 * s, 21.8 * s, 4); barrels(26.4 * s, -7.6 * s, 7);
      const row = STEMS.filter((_, k) => k % 6 === 2); for (const [x, y] of row) ladder(x * s + .5, y * s + 1.5, s);
      for (const [k, [x, y]] of STEMS.filter((_, k) => k % 5 === 1).entries()) basket((x + 1.3) * s, (y + (k % 2 ? 1.2 : -1.3)) * s, k + (s > 0 ? 0 : 40));
    });
    for (const [k, r] of BEDS.entries()) cabbages(r, k * 7);
    rails([[16.6, 16.2, 22, 16.2], [-15.4, 27.4, -6, 27.4], [27.4, -2, 27.4, 1.6]], 2.7);
    hives(-17.6, -23.2, 5); hives(-17.2, -20.6, 9);
    fruitCrates([[21.4, -11.8, 1], [22.6, -11.4, .8, 1], [25.4, -6, .9], [11, 28, 1, 1], [12.4, 27.8, .9], [-4, -4.4, 1], [-5.2, -4.2, .8, 1], [16.4, 9.4, .9], [5, -8.4, .9], [-1.4, 13.4, 1, 1], [19.4, -24.6, .9], [24.6, 23.6, 1]]);
    for (const [x, y] of twice([[-12.6, 29.6], [-7.4, 30.4], [-1.4, 29.8], [13.4, 13.4], [30.4, -5.4]])) soft('hay', boxOf(x, y, 1.3), 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
    tents([[29.6, 12.8, 32.6, 15.8], [29.8, 4.4, 32.8, 7.4]]);
    fairPlant(STEMS);
  }
  MAPS.push({ ...none, name: '사과 과수원', about: '줄지어 선 사과나무 사이로 길게 트인 골과 골을 건너며 싸우는 가을 과수원', hint: '나무 줄을 따라서는 멀리 보이지만 줄 너머의 보병은 가까이 가야 보입니다. 골 끝을 먼저 잡고, 골을 건널 때 조심하세요', ground: orchardGround, place: placeOrchard, prepare: () => bakeSet(40, [[.84, 290, 700], [.78, 260, 1500], [.9, 310, 2300]], appleTree), craters: APPLE_HOLES, trees: [40, 41, 42], turf: .13, grass: TURF, leafTones: [[196, 120, 52], [214, 168, 70], [150, 140, 66]], orchard: true, song: 4, roof: '#a85c40',
    bases: [[27, 10], [-27, -10]], front: slant(27, 10), points: points(flags) });
}

/* ---------- standing wheat: the rule ---------- */
LANDLAW.wheat = {
  rule: { quiet: 4, found: 6, heat: [2, 4], catch: .16, burns: 4.6, every: .5, hurt: 5, fear: 7, scar: .62, flee: 1.6 }, // quiet: seconds since the last shot, found: how near an enemy sees them; heat: how many cells a fire can still run on; catch: the chance for a neighbour to catch fire, each time; burns: seconds; hurt, fear: each time, to men in the flames; scar: the share of a blast in which the stalks catch fire; flee: how near to the flames the computer does not stay
  wide: 76, state: new Uint8Array(76 * 76), crop: new Uint8Array(76 * 76), painted: false, // cells of one step: 0 no wheat, 1 it stands, 2 it burns, 3 burnt
  cell(x, y) { return clamp(Math.floor(y + 38), 0, 75) * 76 + clamp(Math.floor(x + 38), 0, 75); },
  spot: c => [c % 76 - 37.5, (c / 76 | 0) - 37.5],
  stands(x, y) { return this.state[this.cell(x, y)] === 1; },
  now() { return battle.wheat ||= { fires: [], burnt: [], wind: Math.random() * 6.283, tick: 0 }; }, // fires: [cell, since when, heat]
  lay() { for (let c = 0; c < this.crop.length; c++) this.crop[c] = chart.wheat(...this.spot(c)) ? 1 : 0; this.painted = false; },
  reset() {
    this.state.set(this.crop);
    if (this.painted) { map.floor.set(cleanFloor); map.bare.fill(0); for (const [x, y] of freshCraters.splice(0)) scorch(x, y); compose(); this.painted = false; } // the field grows back
    this.raise();
    const w = battle.wheat; if (!w) return;
    for (const c of w.burnt) this.state[c] = 3; for (const [c] of w.fires) this.state[c] = 2;
    this.char([...w.burnt, ...w.fires.map(f => f[0])]);
  },
  raise() { // ripe wheat stands higher than the stubble of the other maps: up to a man's waist
    if (map.tufts.high) return;
    const EARS = [[118, 92, 46], [160, 126, 58], [192, 160, 78], [218, 188, 100], [242, 218, 138]].map(c => rgb(...c)), SHADY = [[66, 48, 34], [88, 66, 42], [108, 84, 56], [122, 98, 72], [138, 114, 88]].map(c => rgb(...c));
    const list = map.tufts.list.map(t => map.kinds[t.iy * MAP_W + t.ix] !== KIND_WHEAT ? t : (n => ({ ...t, colors: EARS.slice(5 - n).concat(EARS[4]).slice(0, n + 1), shaded: SHADY.slice(5 - n).concat(SHADY[4]).slice(0, n + 1) }))(3 + (hash(t.ix, t.iy * 3) * 3 | 0)));
    map.tufts = { list, rows: map.tufts.rows, high: true }; if (typeof scene !== 'undefined') scene = null; // ambient.js reads the blades again
  },
  hides(s, team) {
    const { rule } = this;
    if (!alliesKit.onFoot(s) || !alliesKit.quietFor(s, rule.quiet)) return false;
    return s.men.filter(m => this.stands(m.x, m.y) && !inTrench(m.x, m.y)).length * 3 >= s.men.length * 2 && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < rule.found);
  },
  light(x, y, r, heat) { // everything that stands within r begins to burn
    const w = this.now(), fresh = [];
    for (let v = -Math.ceil(r); v <= r + 1; v++) for (let u = -Math.ceil(r); u <= r + 1; u++) {
      const c = this.cell(x + u, y + v), [a, b] = this.spot(c);
      if (this.state[c] !== 1 || Math.hypot(a - x, b - y) > r) continue;
      this.state[c] = 2; w.fires.push([c, battle.time, heat]); fresh.push(c);
    }
    if (fresh.length) this.char(fresh);
    return fresh.length;
  },
  burst(b) {
    const { heat, scar } = this.rule;
    if (b.w.size >= .6 && this.light(b.x, b.y, Math.max(.8, b.w.blast * scar), heat[0] + Math.floor(Math.random() * (heat[1] - heat[0] + 1))) && !battle.wheat.told) { battle.wheat.told = true; tell('밀밭에 불이 붙었습니다. 타 버린 자리에는 숨을 수 없습니다'); }
  },
  step(dt) {
    const w = this.now(), { rule } = this;
    if ((w.tick -= dt) > 0) return;
    w.tick = rule.every;
    for (const f of battle.fires || []) if (f.age < rule.every * 1.5) this.light(f.x, f.y, 1.1, rule.heat[0]); // from a flamethrower
    if (!w.fires.length) return;
    const going = w.fires.slice(), caught = [];
    w.fires = [];
    for (const f of going) {
      const [c, at, heat] = f, age = battle.time - at;
      if (age > rule.burns) { this.state[c] = 3; w.burnt.push(c); continue; }
      w.fires.push(f);
      if (!heat || age < 1) continue;
      for (const [n, a] of [[c + 1, 0], [c + 76, 1.571], [c - 1, 3.1416], [c - 76, 4.712]]) if (this.state[n] === 1 && Math.random() < rule.catch * (1 + .95 * Math.cos(a - w.wind))) { this.state[n] = 2; w.fires.push([n, battle.time, heat - 1]); caught.push(n); }
    }
    if (caught.length) this.char(caught);
    for (const m of men.slice()) if (!m.vehicle && m.hp > 0 && !m.squad.inside && !m.squad.riding && !inTrench(m.x, m.y) && this.state[this.cell(m.x, m.y)] === 2) { m.squad.hitAgo = 0; if (m.squad.state !== 'retreat') frighten(m.squad, rule.fear, null); scald(m, rule.hurt, null); }
  },
  near(x, y) { return (battle.wheat?.fires || []).some(([c]) => { const [a, b] = this.spot(c); return Math.hypot(a - x, b - y) < this.rule.flee; }); },
  robot(s) { // nobody stays in the flames
    if (armored(s) || s.inside || !battle.wheat?.fires.length || battle.time - (s.fled ?? -9) < 3 || !s.men.some(m => this.near(m.x, m.y))) return false;
    const home = chart.front[s.team] + Math.PI;
    for (const r of [3.5, 5, 7]) for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4]) {
      const x = s.x + Math.cos(home + a) * r, y = s.y + Math.sin(home + a) * r;
      if (nav[cellAt(x, y)] || this.near(x, y) || this.near(x + 1.4, y) || this.near(x - 1.4, y)) continue;
      s.fled = battle.time; sendTo(s, x, y, s.face); return true;
    }
    return false;
  },
  char(cells) { // burnt ground on the picture, with ragged edges; the blades are gone (map.bare)
    if (!cells.length) return;
    this.painted = true;
    const groups = new Map(); // fires far apart are not put together again as one large piece of the picture
    for (const c of cells) { const k = (c % 76 >> 3) + (c / 608 | 0) * 16, [x, y] = this.spot(c), p = project(x, y, 0), b = groups.get(k) || [1e9, 1e9, 0, 0]; groups.set(k, [Math.min(b[0], p.sx - 13), Math.min(b[1], p.sy - 9), Math.max(b[2], p.sx + 13), Math.max(b[3], p.sy + 9)]); }
    for (const b of groups.values()) {
      const [x0, y0, x1, y1] = [Math.max(0, b[0] | 0), Math.max(0, b[1] | 0), Math.min(MAP_W, b[2] | 0), Math.min(MAP_H, b[3] | 0)];
      for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) {
        const k = iy * MAP_W + ix; if (map.kinds[k] !== KIND_WHEAT || map.bare[k]) continue;
        const { x, y } = unproject(ix + .5, iy + .5); if (this.state[this.cell(x + (noise(x * 1.9, y * 1.9) - .5) * 1.3, y + (noise(x * 1.9 + 40, y * 1.9) - .5) * 1.3)] < 2) continue;
        map.floor[k] = hash(ix, iy) > .965 ? rgb(142, 116, 70) : toneOf(this.SOOT, .1 + noise(x * 1.7, y * 1.7) * .62 + (hash(ix, iy) - .5) * .3, ix, iy); map.bare[k] = 1;
      }
      compose(x0, y0, x1, y1);
    }
  },
  SOOT: [[38, 33, 37], [54, 46, 46], [74, 62, 56], [98, 82, 66]],
  late(left, top) {
    for (const [c, at] of battle.wheat?.fires || []) {
      const [x, y] = this.spot(c); if (!shownAt(x, y)) continue;
      const p = project(x, y, 0), sx = p.sx - left, sy = p.sy - top; if (sx < -20 || sy < -30 || sx > VW + 20 || sy > VH + 20) continue;
      const life = clamp((battle.time - at) / this.rule.burns, 0, 1), high = 16 * Math.sin(Math.min(1, life * 1.4 + .12) * 3.1);
      for (let k = 0; k < 22; k++) {
        const t = (battle.time * (1.1 + hash(k, c) * .7) + hash(k, c + 1)) % 1, a = hash(k, c + 2) * 6.283, r = Math.sqrt(hash(k, c + 3)) * 9 * (1 - t * .5), color = HEAT[clamp(Math.floor(t * 3.4 + hash(k, c + 4) * 1.3), 0, 4)], px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r * .5 - t * Math.max(3, high);
        for (let j = 0; j < 2; j++) for (let i = 0; i < (t < .6 ? 3 : 2); i++) dot(px + i, py + j, p.d + 2, color);
      }
      if (c % 3 === 0) for (let k = 0; k < 7; k++) { const t = (battle.time * .35 + hash(k, c + 6)) % 1, px = sx + t * 16 + (hash(k, c + 7) - .5) * (3 + t * 10), py = sy - 12 - t * 34; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if ((i + j) % 2 || t < .5) dot(px + i, py + j, p.d + 4, SMOKE[clamp(3 - Math.floor(t * 3), 1, 3)]); }
    }
    for (const m of men) { // whoever stands in the wheat stands in it to the waist
      if (m.vehicle || m.squad.inside || m.squad.riding || !shown(m.squad) || !this.stands(m.x, m.y)) continue;
      const p = project(m.x, m.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; if (sx < -9 || sy < -9 || sx > VW + 9 || sy > VH + 9) continue;
      for (let k = 0; k < 15; k++) { const a = Math.floor(m.x * 2) * 7 + Math.floor(m.y * 2) * 13 + k, x = sx - 7 + k, foot = sy + 1 + (hash(a, 5) * 3 | 0), tall = 5 + (hash(a, 6) * 4 | 0); for (let j = 0; j < tall; j++) dot(x + (j > 4 ? Math.round(Math.sin(clock * 1.6 + x * .3)) : 0), foot - j, p.d + 1.4, this.STALK[j > tall - 3 ? 2 : j > 2 ? 1 : 0]); }
    }
  },
  STALK: [rgb(160, 126, 58), rgb(192, 160, 78), rgb(236, 210, 128)],
};
{
  const { offMap, hole, ruins, bags, crates, tents, twice, still, soft, points, distanceTo, belt } = storyKit, { none, grassAt } = frontKit, { trenches } = propKit;
  const { both, slant, bar, boxOf, waysOf, cart, barrels, well, rails, fairRect, solid, fairHomes, fairPlant } = alliesKit;

  /* ---------- the wheat: the ground. The lines lie level on the picture, so it is laid out along it: u to the right, v towards the viewer ---------- */
  const T = (u, v) => [(u + v) * .70711, (v - u) * .70711], sap = (...spots) => spots.slice(1).map((p, k) => [...T(...spots[k]), ...T(...p)]);
  const flags = [['아군 본부', 'base', ...T(0, 31.4)], ['방앗간', 'fuel', ...T(22, 17.4)], ['보급 참호', 'manpower', ...T(-1, 13.4)], ['무너진 헛간', 'fuel', ...T(-21, 18)], ['동쪽 밀밭', 'victory', ...T(25, -2.6)], ['큰 폭파 구덩이', 'victory', 0, 0], ['서쪽 밀밭', 'victory', ...T(-25, 2.6)], ['적 곳간', 'fuel', ...T(21, -18)], ['적 보급 참호', 'manpower', ...T(1, -13.4)], ['건너편 방앗간', 'fuel', ...T(-22, -17.4)], ['적 본부', 'base', ...T(0, -31.4)]];
  const front = []; for (let u = -31, k = 0; u < 30; u += 6.2, k++) front.push([u, k % 2 ? 9.7 : 8], [Math.min(31, u + 4.8), k % 2 ? 9.7 : 8]); // in bays, so that nobody can shoot along it
  const ditch = trenches([...sap(...front), ...sap([-15, 17.6], [-7, 17.6], [-5.6, 18.9], [3.6, 18.9], [5, 17.6], [14, 17.6]), ...sap([-9, 9.7], [-10.4, 13], [-9, 17.6]), ...sap([8.6, 9.7], [10, 13], [8.4, 17.6]), ...sap([0, 18.9], [1.6, 22], [.2, 25]), ...sap([1.4, 8], [2.6, 5.6]), ...sap([-17.4, 8], [-18.6, 4.4], [-20.4, 3.4]), ...sap([20.4, 9.7], [21.4, 12.8])]);
  const TRACKS = waysOf([T(0, 31.4), T(13, 23), T(22, 17.4), T(29, 5), T(25, -2.6)], [T(0, 31.4), T(-12, 24.6), T(-21, 18), T(-28, 9), T(-25, 2.6)]), TRODDEN = waysOf([T(25, -2.6), T(14, 1.6), [0, 0]], [T(8.4, 17.6), T(15, 19.6), T(22, 17.4)]);
  const PITS = [[0, 0, 4.2], ...twice([[...T(8.6, 3.4), 1.6], [...T(-7.4, 4.4), 1.5], [...T(16.6, -4.2), 1.7], [...T(-13.6, 2.2), 1.3], [...T(5.4, 13), 1.3], [...T(-15.4, 13.4), 1.5], [...T(27.6, 11.6), 1.4], [...T(-6, 25), 1.4], [...T(-28.6, 13.6), 1.3], [...T(12.4, 5.2), 1.2], [...T(20.4, 2.6), 1.4]])];
  const SCARS = twice([[...T(6.4, 5.4), 2.6], [...T(-11, 5.6), 2.3], [...T(17.6, 14.4), 2.4], [...T(-26.4, 12), 2]]), YARDS = twice([[24.6, -4.6, 5.6], [...T(-23.4, 19.6), 4.6]]);
  const far = (list, x, y) => Math.min(...list.map(([a, b, r]) => Math.hypot(x - a, y - b) - r));
  const parcel = (x, y) => { let u = (x - y) * .7071, v = (x + y) * .7071; if (v < 0) { u = -u; v = -v; } const i = Math.floor((u + 70 + Math.sin(v * .3) * .6) / 12.4), j = Math.floor(v / 10.6), a = (u + 70 + Math.sin(v * .3) * .6) % 12.4, b = v % 10.6; return { id: hash(i, j + 3), edge: Math.min(a, 12.4 - a, v < 10 ? 9 : b, 10.6 - b), i, j }; }; // whose field it is, and how far the balk
  function wheatAt(x, y) { // where wheat stands before the battle
    if (edgeOf(x, y) > .955 || ditch.off(x, y) < 1.7 || distanceTo(TRACKS, x, y) < 1.9 || distanceTo(TRODDEN, x, y) < 1.1 || far(PITS, x, y) < .4 || far(SCARS, x, y) < .2 || far(YARDS, x, y) < 0 || flags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 7 : 2.4))) return false;
    const p = parcel(x, y); return p.id < .8 && p.edge > .5;
  }
  const RIPE = [[158, 124, 56], [186, 152, 70], [206, 174, 86], [222, 194, 106]], LUSH = [[70, 90, 48], [96, 118, 54], [126, 144, 64], [158, 166, 80], [190, 184, 100]], CHALK = [[140, 122, 96], [164, 146, 116], [186, 168, 138], [206, 192, 164]], SOOT = LANDLAW.wheat.SOOT;
  function wheatGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const cut = ditch.floor(x, y, ix, iy), fine = hash(ix, iy);
    kinds[i] = KIND_BANK;
    if (cut) return cut;
    const pit = hole(PITS, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; const r = Math.hypot(x, y) + (noise(x * 1.4, y * 1.4) - .5) * 1.1; return r < 4.4 && r > 3 ? toneOf(CHALK, .2 + noise(x * 2, y * 2) * .6, ix, iy) : r < 1.5 ? toneOf([[62, 74, 80], [78, 92, 94], [100, 114, 110], [140, 150, 140]], .15 + noise(x, y * 2) * .55, ix, iy) : pit; }
    const rough = (noise(x * 1.2, y * 1.2) - .5) * 1.1, way = distanceTo(TRACKS, x, y) + rough, foot = distanceTo(TRODDEN, x, y) + rough * .8;
    if (way < 1.35 || far(YARDS, x, y) + rough < -1.4) { kinds[i] = KIND_ROAD; return toneOf(ROAD_TONES, .24 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .7) < .16 ? .24 : 0) + (fine > .96 ? .3 : 0), ix, iy); }
    if (foot < .7) return toneOf(RIPE, .05 + noise(x * 2.4, y * 1.2) * .6, ix, iy); // trodden down on the way to the crater
    if (far(SCARS, x, y) + rough * 1.4 < 0) return fine > .97 ? rgb(142, 116, 70) : toneOf(SOOT, .1 + noise(x * 1.7, y * 1.7) * .62 + (fine - .5) * .3, ix, iy);
    const p = parcel(x + rough * .5, y - rough * .5), u = (x - y) * .7071, v = (x + y) * .7071;
    if (p.id >= .8 && p.edge > .4 && ditch.off(x, y) > 1.8) { kinds[i] = KIND_GRASS; return fine > .975 ? rgb(...(fine > .99 ? [206, 60, 46] : [216, 190, 214])) : toneOf([[64, 92, 52], [84, 114, 58], [108, 136, 66], [138, 158, 82]], .35 + (Math.floor((p.i % 2 ? u : v) * 1.4) % 2 ? .12 : -.12) + (noise(x * .8, y * .8) - .5) * .7, ix, iy); } // clover
    if (wheatAt(x, y) || p.id < .8 && p.edge > .3 && ditch.off(x, y) > 1.9 && flags.every(([, kind, a, b]) => Math.hypot(a - x, b - y) > (kind === 'base' ? 6.4 : 2)) && far(YARDS, x, y) > .3 && edgeOf(x, y) < 1.02) {
      kinds[i] = KIND_WHEAT;
      return toneOf(RIPE, .24 + p.id * .3 + (noise(x * .5, y * .5) - .5) * .7 + (Math.floor((p.i % 2 ? u : v + 60) * 1.9) % 2 ? .1 : -.1), ix, iy);
    }
    kinds[i] = KIND_GRASS;
    if (fine > .955 && noise(x * .5, y * .5 + 20) > .42) return rgb(...(hash(iy, ix) > .22 ? [212, 56, 44] : [92, 112, 178])); // poppies and cornflowers
    return grassAt(LUSH, x, y, fine);
  }

  /* ---------- the wheat: what stands on it ---------- */
  function millShape([x0, y0, x1, y1], high, c, cap, hurt) { // a round tower that grows narrower, under a cap of shingles
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = (x1 - x0) / 2, wide = z => r * lerp(1, .66, z / high);
    for (let a = -1.1; a < 2.7; a += .018) for (let z = 0, w; z <= high; z += STEP) { w = wide(z); if (hurt && noise(a * 1.6 + 3, z * .8) > .62) { if (z > 1) plot(x + Math.cos(a) * w * .8, y + Math.sin(a) * w * .8, z, rampOf(DARK)[1]); continue; } plot(x + Math.cos(a) * w, y + Math.sin(a) * w, z, masonry(a * r, z, a > 1.1 ? 3 : a > .4 ? 3 : 2, c)); }
    const top = high - .1, w = wide(high) + .22;
    for (let a = 0; a < 6.283; a += .02) for (let q = 0; q <= 1; q += .03) if (!hurt || noise(a * 2, q * 3) < .55) plot(x + Math.cos(a) * w * q, y + Math.sin(a) * w * q, top + 1.5 * Math.sqrt(1 - q * q), rampOf(cap)[clamp((Math.cos(a - 1.9) > .2 ? 3 : 1) + (q * 9 | 0) % 2, 0, 4)]);
    opening('y', x, y1 - .12, 0, 2.1, .48); opening('y', x - .1, y + wide(3.6) - .04, 3, 3.9, .32); opening('x', y, x + wide(1.6), 1.2, 2.1, .34); opening('x', y, x + wide(4.4), 3.9, 4.7, .3);
    for (let z = .2; z < high + 1; z += .4) castShadow(x, y, z, wide(Math.min(z, high))); solid(x0 - .2, y0 - .2, x1 + .2, y1 + .2, 2);
  }
  const MILLS = [];
  function mill(rect, high, c, cap) { building(rect, high + 6, 800, stage => stage < 2 ? millShape(rect, high, c, cap, stage === 1) : ruin(...rect, c, rect[0] + 50, .6, 90), '방앗간'); MILLS.push([things[things.length - 1], (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, high]); }
  LANDLAW.sails = { // the sails turn with the wind until the mill is hit
    lay() { MILLS.length = 0; },
    late(left, top) {
      for (const [t, x, y, high] of MILLS) {
        if (t.stage > 1) continue;
        const o = project(x + .5, y + 1.6, high - .2); if (o.sx - left < -60 || o.sx - left > VW + 60 || o.sy - top < -60 || o.sy - top > VH + 60) continue;
        const seen1 = shownAt(x, y), tones = seen1 ? this.TONES : this.DIM, turn = t.stage || !seen1 ? .5 : STILL ? .3 : clock * .55; // as it was last seen
        for (let n = 0; n < (t.stage ? 3 : 4); n++) { const a = turn + n * 1.5708, c = Math.cos(a), s = Math.sin(a); for (let q = 3; q < 36; q += .5) for (let w = -1; w <= 7; w++) { if (w > 1 && (q < 9 || t.stage && hash(q | 0, w + n) > .5)) continue; const cloth = w > 1; if (cloth && ((q | 0) % 5 === 0 || w === 7)) { dot(o.sx - left + c * q - s * w, o.sy - top + s * q + c * w, o.d + 1, tones[0]); continue; } dot(o.sx - left + c * q - s * w, o.sy - top + s * q + c * w, o.d + 1, tones[cloth ? s * .6 + c * .4 > 0 ? 3 : 2 : 1]); } }
        for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (i * i + j * j < 7) dot(o.sx - left + i, o.sy - top + j, o.d + 1.2, tones[1]);
      }
    },
    TONES: [rgb(92, 70, 58), rgb(122, 90, 66), rgb(196, 180, 152), rgb(230, 218, 190)], DIM: [rgb(52, 42, 48), rgb(66, 54, 56), rgb(104, 98, 104), rgb(122, 118, 124)],
  };
  function stook(x, y, k) { // sheaves leaning against each other
    soft('hay', boxOf(x, y, 1.3), 1.8, stage => { if (stage) return flattened(x - .6, y - .4, x + .6, y + .4, k, HAY, HAY); for (let n = 0; n < 7; n++) { const a = n * .9 + k; for (let q = 0; q < 1; q += .08) sphere(x + Math.cos(a) * .55 * (1 - q), y + Math.sin(a) * .55 * (1 - q), .15 + q * 1.05, .16 + Math.abs(q - .5) * .12, q > .8 ? [236, 206, 124] : HAY, 'rough'); } castShadow(x, y, .5, .7); solid(x - .5, y - .5, x + .5, y + .5, 1); });
  }
  function scarecrow(x, y, k) { still(boxOf(x, y, 1.2), 2.8, () => { bar([x, y, 0], [x, y, 2.2], .07); bar([x - .75, y + .05, 1.55], [x + .75, y - .05, 1.55], .06); capsule([x, y, 1], [x, y, 1.65], .3, .22, () => k ? [112, 96, 120] : [122, 78, 62], 'rough'); capsule([x - .6, y, 1.5], [x + .6, y, 1.5], .13, .13, () => k ? [112, 96, 120] : [122, 78, 62], 'rough'); sphere(x, y, 2.02, .21, HAY, 'rough'); capsule([x, y, 2.18], [x, y, 2.42], .27, .1, () => [92, 74, 60], 'solid'); }); }
  function lip(u0, v, u1, seed) { // sacks along the edge that faces the enemy: only a picture, the trench is the cover
    both(s => { const [a, b] = T(u0 * s, v * s), [c, d] = T(u1 * s, v * s); still([Math.min(a, c) - .5, Math.min(b, d) - .5, Math.max(a, c) + .5, Math.max(b, d) + .5], .9, () => { for (let k = 0, n = Math.floor((u1 - u0) / .62); k <= n; k++) { if (hash(k, seed) < .13) continue; const x = lerp(a, c, k / n), y = lerp(b, d, k / n), t = k % 3 ? SAND : [196, 170, 120]; capsule([x - .11, y + .11, .17], [x + .11, y - .11, .17], .2, .2, () => t, 'solid'); castShadow(x, y, .15, .28); if (hash(k, seed + 2) > .6) capsule([x - .05, y + .1, .42], [x + .15, y - .1, .42], .19, .18, () => [240, 222, 178], 'solid'); } }); });
  }
  function placeWheat() {
    both(s => { const r = fairRect([27.6, -11.6, 31.2, -8], .2); mill(s > 0 ? r : mapKit.turned(r), 5.4, s > 0 ? PLASTER : STONE, s > 0 ? TILE : SLATE); });
    fairHomes([[[20.6, -2.4, 24.6, 1], [3.4, 3.4], [TILE, SLATE], [STONE, PLASTER]], [[-9.6, 24.8, -5.6, 28.2], [3.4, 3.4], [HAY, TILE], [WOOD]], [[8.4, 24.2, 12.6, 27.6], [3.4, 4.8], [SLATE, TILE], [PLASTER, STONE]]]);
    ruins([[[29.2, 9.2, 32.8, 12.8], STONE, 53]]);
    for (let k = 0, n = front.length; k < n; k += 2) { const [u, v] = front[k], [w] = front[k + 1]; lip(u + .4, v - 1.42, w - .3, k * 7); }
    lip(-13.4, 16.2, -7.6, 91); lip(6, 16.2, 13, 97);
    for (const [u, v] of [[-22.6, 5.4], [-7.4, 5.8], [8.4, 5.4], [15.6, 5.6], [28.4, 4.6]]) both(s => belt(...T(u * s, v * s), (s > 0 ? -2.356 : .785) + (hash(u, v) - .5) * .3));
    bags([[2.6, -4.2, true, 4, 1], [-6.4, 1.4, false, 4, 1], [19.4, -17.4, false, 4, 1], [13.6, -16.6, false, 3, 1], [25.6, .6, false, 4, 1], [1.6, 26.2, false, 4, 1], [-12.6, 16.4, true, 4, 1]]);
    both(s => { cart(24.6 * s, -14.4 * s, true, 'hay', 3 + s); cart(4.4 * s, 23.4 * s, false, 'hay', 7 + s); well(26.4 * s, -.9 * s, s > 0 ? 0 : 1); barrels(12.8 * s, 9.6 * s, 3); barrels(24.9 * s, -6.7 * s, 5); scarecrow(9.4 * s, -13.6 * s, s > 0 ? 0 : 1); scarecrow(-14.6 * s, 29.4 * s, s > 0 ? 1 : 0); });
    crates([[5.6, 13.2, 1], [6.8, 13.6, .8], [21.4, 3.2, 1], [-4.2, 21.4, .9], [15.3, 18.2, 1]]);
    for (const [k, [x, y]] of twice([[17.4, 9.2], [19.2, 11.4], [30.6, -16.4], [31.2, -19.6], [28.4, -18.6], [3.2, 31.2], [6.2, 30.2], [-1.4, 31.4], [-20.6, 28.4], [-23.2, 26.6]]).entries()) stook(x, y, k);
    rails([[17.4, 4.2, 23.6, 4.2], [3.4, 17.6, 3.4, 22.4], [-11.4, 21.6, -11.4, 27.4]]);
    tents([[25.6, 25.4, 28.6, 28.4], [26.8, 18.4, 29.8, 21.4]]);
    fairPlant([[23.4, 5.6], [21.2, 6.6], [15.4, 30.4], [11.6, 31.6], [-19.6, 31.4], [-16.4, 31], [32.2, -24.4], [25.6, -30.6], [-28.4, 31.4], [18.6, 31.2], [32.4, -14.4], [31.6, 15.4], [-10.6, 31.4]]);
  }
  MAPS.push({ ...none, name: '밀밭 참호', about: '한 해를 끈 참호선 사이로 다 익은 밀이 서 있는 들판', hint: '밀밭에 들어가 쏘지 않는 보병은 가까이 가야 보입니다. 포탄과 화염은 밀을 태우고, 타 버린 자리에는 숨을 수 없습니다', ground: wheatGround, place: placeWheat, craters: PITS, turf: .2, grass: LUSH, wheat: wheatAt, sails: true, dug: ditch.dug, deep: ditch.deep, sunk: ditch.sunk, leafTones: [[226, 196, 110], [206, 170, 84], [240, 218, 150]], song: 6, roof: '#b06a4a',
    bases: [T(0, 31.4), T(0, -31.4)], front: slant(...T(0, 31.4)), points: points(flags) });
}

/* ---------- the creeping belts of shells: the rule ---------- */
WEAPONS.creep = { flight: .8, high: 9, blast: 2.4, soft: 58, pierce: 60, wreck: 34, fear: 34, size: 1.1 }; // leaves a hole that covers a man
WEAPONS.creeplet = { flight: .8, high: 9, blast: 2.1, soft: 50, pierce: 45, wreck: 24, fear: 30, size: .6 };
LANDLAW.barrage = { // chart.barrage: the way from the middle to the headquarters of side 0, as [x, y] of length 1
  rule: { first: [70, 90], every: [92, 112], warn: 13, pace: 3.4, steps: 7, deep: 4.2, from: -8, lanes: [[18.5, 9], [7, 9]], shells: 7, holes: .3, most: 80, ahead: 9, clear: 2.8, close: 5, pull: .7, shun: 2.2 }, // lanes: how far to the side the middle of a belt lies, and half its width; steps, deep: how many strips one after the other, and how deep each one is; from: where the first one begins; holes: how many of the shells leave a hole, and `most` holes at the same time; ahead: seconds the computer looks ahead; clear: how far beside the lane it is safe; close: how near behind the belt it follows
  now() { const [a, b] = this.rule.first; return battle.barrage ||= { next: a + Math.random() * (b - a), wave: null }; }, // wave: { at: the first shell, side: 1 or -1, lane, step }
  spot(a, b, n) { const [x, y] = chart.barrage, s = n ? -1 : 1; return [(x * a - y * b) * s, (y * a + x * b) * s]; }, // a: forward in the direction of this belt, b: to the side of it. Belt 1 is belt 0 turned through the middle
  along(x, y, n) { const [p, q] = chart.barrage, s = n ? -1 : 1; return [(x * p + y * q) * s, (y * p - x * q) * s]; },
  step(dt) {
    const g = this.now(), r = this.rule;
    if (!g.wave) {
      if (battle.time < g.next - r.warn) return;
      g.wave = { at: battle.time + r.warn, side: Math.random() < .5 ? 1 : -1, lane: Math.random() < .6 ? 0 : 1, step: 0 };
      hear('salvo'); tell(g.wave.lane ? '포격의 띠가 들판 한가운데를 지나갑니다. 표시된 곳에서 벗어나세요' : '포격의 띠가 들판 양쪽 옆을 지나갑니다. 표시된 곳에서 벗어나세요');
    }
    const w = g.wave, [c, half] = r.lanes[w.lane];
    if (battle.time < w.at + w.step * r.pace) return;
    if (w.step >= r.steps) { g.wave = null; g.next = w.at + r.every[0] + Math.random() * (r.every[1] - r.every[0]); return; }
    for (const n of [0, 1]) for (let k = 0; k < r.shells; k++) { // spread evenly over the strip, so that nobody can count on a gap
      const a = r.from + (w.step + Math.random()) * r.deep, b = c * w.side + half * ((k + Math.random()) / r.shells * 2 - 1), [x, y] = this.spot(a, b, n), [x0, y0] = this.spot(a - 7, b, n);
      if (edgeOf(x, y) > .97) continue;
      const age = -Math.random() * (r.pace - .7);
      shells.push({ x0, y0, x, y, age, team: NONE, by: null, w: Math.random() < r.holes && freshCraters.length < r.most ? WEAPONS.creep : WEAPONS.creeplet }); if (k % 3 === 0) hear('whistle', x, y, { late: Math.max(0, -age - .2) });
    }
    w.step++;
  },
  when(x, y, wide = 0) { // [from, to]: in how many seconds shells begin and cease to fall there, or null
    const w = battle.barrage?.wave, r = this.rule; if (!w) return null;
    const [c, half] = r.lanes[w.lane]; let best = null;
    for (const n of [0, 1]) {
      const [a, b] = this.along(x, y, n), k = (a - r.from) / r.deep; if (Math.abs(b - c * w.side) > half + wide || k < -.5 || k > r.steps + .5) continue;
      const t = w.at + (Math.floor(clamp(k, 0, r.steps - .01)) - .4) * r.pace - battle.time, span = [t, t + r.pace * 1.8 + .8]; if (span[1] > 0 && (!best || t < best[0])) best = span;
    }
    return best;
  },
  risky(x, y, wide) { const t = this.when(x, y, wide); return !!t && t[0] < this.rule.ahead; },
  way(x, y, tx, ty) { const d = Math.hypot(tx - x, ty - y), n = Math.ceil(d / 2.5); for (let k = 1; k <= n && k < 7; k++) if (this.risky(lerp(x, tx, k / n), lerp(y, ty, k / n), .6)) return true; return false; }, // does the next stretch of it lead into the shells?
  robot(s) {
    const w = battle.barrage?.wave, r = this.rule; if (!w || s.inside) return false;
    if (s.state === 'move' && battle.time - (s.fled ?? -99) < 4) return true;
    if (!this.risky(s.x, s.y, 1.6)) { // wait beside it, or behind it, until it has moved on
      const to = s.state === 'move' ? s.path?.length ? s.path[s.path.length - 1] : null : null, p = to || (s.plan && !nearPoint(s, s.plan, 7) ? s.plan : null);
      if (!p || !this.way(s.x, s.y, p.x ?? p[0], p.y ?? p[1])) return false;
      if (s.state === 'move') sendTo(s, s.x, s.y, s.face);
      return !s.target;
    }
    const [c, half] = r.lanes[w.lane], [, b0] = this.along(s.x, s.y, 0), n = Math.abs(b0 - c * w.side) < half + 2 ? 0 : 1, [a, b] = this.along(s.x, s.y, n), grid = gridOf(s.type), mid = c * w.side; // out of it to the side that is nearer, or back through the strip it has just left
    const spots = [[a, mid + half + r.clear], [a, mid - half - r.clear], [a + 3, mid + half + r.clear], [a + 3, mid - half - r.clear], [a - 3, mid + half + r.clear], [a - 3, mid - half - r.clear], [r.from + (w.step - 1.6) * r.deep, b], [r.from - 3, b]];
    let to = null, top = 1e9;
    for (const [u, v] of spots) { const [x, y] = this.spot(u, v, n), d = Math.hypot(x - s.x, y - s.y); if (d < top && edgeOf(x, y) < .95 && !grid[cellAt(x, y)] && !this.risky(x, y, 1)) { top = d; to = [x, y]; } }
    if (!to) return false;
    s.fled = battle.time; sendTo(s, ...to, s.face); return true;
  },
  pull(t, p) { // behind the belt that creeps towards the enemy there is ground to be won
    const w = battle.barrage?.wave, r = this.rule; if (!w) return 0;
    const at = this.when(p.x, p.y, 1); if (at && at[0] < 14) return -r.shun;
    const n = t ? 0 : 1, [a, b] = this.along(p.x, p.y, n), [c, half] = r.lanes[w.lane];
    return battle.time > w.at && Math.abs(b - c * w.side) < half + 2 && a > r.from - 2 && a < r.from + w.step * r.deep + 4 ? r.pull : 0;
  },
  draw(left, top) {
    const w = battle.barrage?.wave, r = this.rule; if (!w) return;
    const [c, half] = r.lanes[w.lane], mid = c * w.side, on = STILL || (clock * 3 | 0) % 2, wait = battle.time < w.at;
    const spot = (a, b, n, color, big) => { const [x, y] = this.spot(a, b, n); if (edgeOf(x, y) > .98) return; const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; flat(sx - 1, sy, big ? 3 : 2, big ? 2 : 1, color); };
    for (const n of [0, 1]) {
      const from = Math.max(0, w.step - 1), next = Math.min(w.step, r.steps - 1), a0 = r.from + next * r.deep, a1 = a0 + r.deep, end = r.from + r.steps * r.deep;
      for (const e of [-1, 1]) for (let a = r.from + from * r.deep; a < end; a += .9) spot(a, mid + e * half, n, AMBER, false); // the edges of the lane
      if (w.step < r.steps) { // the strip that is hit next
        for (let b = -half; b <= half; b += .5) for (const a of [a0, a1]) spot(a, mid + b, n, on ? RED : AMBER, true);
        for (let a = a0; a <= a1; a += .5) for (const e of [-1, 1]) spot(a, mid + e * half, n, on ? RED : AMBER, true);
        for (let a = a0 + .5; a < a1; a += 1.2) for (let b = -half + .8 + (Math.round((a - a0) / 1.2) % 2) * .9; b < half; b += 1.8) spot(a, mid + b, n, RED, false);
      }
      for (let k = next + 1; k < r.steps; k++) { // arrowheads in the direction it goes, which light up one after the other
        const lit = STILL || (Math.floor(clock * 4) - k) % 4 === 0 ? RED : AMBER, a = r.from + (k + .75) * r.deep;
        for (const b of wait || w.step ? [-half * .5, half * .5] : []) for (let q = 0; q < 1.5; q += .18) for (const e of [-1, 1]) spot(a - q, mid + b + e * q * .9, n, lit, true);
      }
    }
  },
};
{
  const { offMap, hole, bags, crates, twice, still, soft, points, distanceTo } = storyKit, { none, grassAt } = frontKit;
  const { both, slant, bar, boxOf, waysOf, cart, barrels, basket, well, cabbages, rails, solid, fairHomes, fairPlant, CLOTHS } = alliesKit;

  /* ---------- the field of the refugees: the ground ---------- */
  const flags = [['아군 본부', 'base', -9, 27], ['북쪽 우물터', 'fuel', -24, 9], ['갈림길', 'manpower', -4.5, 13], ['움막 마을', 'fuel', 13, 25.4], ['북쪽 초지', 'victory', -23, -11], ['한가운데', 'victory', 0, 0], ['남쪽 초지', 'victory', 23, 11], ['천막 마을', 'fuel', -13, -25.4], ['건너편 갈림길', 'manpower', 4.5, -13], ['남쪽 우물터', 'fuel', 24, -9], ['적 본부', 'base', 9, -27]];
  const WAYS = waysOf([[-9, 27], [-4.5, 13], [0, 0]], [[-4.5, 13], [-15, 12.6], [-24, 9], [-26, -1], [-23, -11], [-13, -25.4]], [[-9, 27], [2, 27.6], [13, 25.4], [23, 11]]), PATHS = waysOf([[-4.5, 13], [4, 17.4], [13, 25.4]], [[0, 0], [-11, -3.4], [-23, -11]]);
  const CAMPS = twice([[-25, 8, 5.4], [14, 25, 5.8], [-3.4, 13.6, 3.6]]), PITS = twice([[8.6, 7.4, 1.4], [-13, 3.4, 1.4], [16, 14.8, 1.3], [-17.4, 20.6, 1.4], [5.4, 21.6, 1.2], [28.4, 19, 1.3]]);
  const FARMS = [[-30.6, 13.6, -26.4, 17.2], [24.4, 25.6, 28.8, 29]];
  const far = (list, x, y) => Math.min(...list.map(([a, b, r]) => Math.hypot(x - a, y - b) - r));
  const strip = (x, y) => { // whose field it is: long strips, a little askew
    let u = x * .96 + y * .28, v = y * .96 - x * .28; if (v < 0) { u = -u; v = -v; }
    const j = Math.floor(v / 13.5), w = [9.5, 12, 8.4][j % 3], i = Math.floor((u + 60) / w), a = u + 60 - i * w, b = v - j * 13.5; return { kind: Math.floor(hash(i + 3, j * 7 + 2) * 5.99), edge: Math.min(a, w - a, v < 7 ? 9 : b, 13.5 - b), u, v, id: hash(j, i) };
  };
  const MEADOW = [[62, 88, 48], [84, 112, 54], [108, 134, 62], [136, 154, 74], [168, 178, 94]], PLOUGH = [[92, 68, 54], [116, 86, 64], [140, 106, 76], [164, 130, 94]], STUBBLE = [[158, 134, 78], [184, 160, 94], [206, 182, 112], [224, 204, 136]], BARLEY = [[120, 128, 66], [146, 152, 78], [170, 174, 94], [192, 192, 114]], ROOTS = [[70, 60, 44], [58, 90, 50], [82, 118, 58], [112, 144, 72]], FLAX = [[74, 104, 72], [92, 122, 82], [104, 128, 148], [132, 150, 190]], DUST = [[126, 106, 80], [148, 126, 96], [170, 148, 112], [190, 170, 132]];
  function fieldGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(PITS, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const rough = (noise(x * 1.2, y * 1.2) - .5) * 1.1, way = distanceTo(WAYS, x, y) + rough * .7, camp = far(CAMPS, x, y) + rough * 2.6;
    if (way < 1.25) return toneOf(DUST, .34 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .62) < .15 ? .24 : 0) + (fine > .96 ? .3 : 0), ix, iy);
    if (camp < 0) { // grass trodden to dust, with some straw
      if (fine > .97) return rgb(...STUBBLE[2]);
      if (camp > -1.6 && noise(x * 1.1, y * 1.1) > .5) { kinds[i] = KIND_GRASS; return grassAt(MEADOW, x, y, fine); }
      return toneOf(DUST, .2 + noise(x * 1.3, y * 1.3) * .62, ix, iy);
    }
    if (distanceTo(PATHS, x, y) + rough * .6 < .5) { kinds[i] = KIND_BANK; return toneOf(DUST, .2 + noise(x * 2, y * 2) * .5, ix, iy); }
    kinds[i] = KIND_GRASS;
    const p = strip(x + rough * .3, y - rough * .3), free = way > 2 && camp > .8 && p.edge > .55 && edgeOf(x, y) < .97 && far(PITS, x, y) > .5;
    if (!free || p.kind === 0) {
      if (fine > .962 && noise(x * .4 + 9, y * .4) > .5) return rgb(...(p.id > .5 ? [236, 226, 190] : hash(iy, ix) > .4 ? [226, 192, 74] : [206, 76, 58])); // daisies, buttercups, poppies
      return grassAt(MEADOW, x, y, fine);
    }
    const row = Math.floor(p.u * 1.5) % 2 ? .13 : -.13, patchy = (noise(x * .55, y * .55) - .5) * .55;
    if (p.kind === 1) { const band = Math.abs((p.u * .5 % 1 + 1) % 1 - .5); kinds[i] = KIND_WHEAT; return band < .13 + rough * .05 ? toneOf(STUBBLE, .72 + patchy * .5, ix, iy) : toneOf(STUBBLE, .3 + row + patchy, ix, iy); } // mown, the hay raked into rows
    if (p.kind === 2) { kinds[i] = KIND_BANK; return toneOf(PLOUGH, .46 + Math.sin(p.u * 7.4) * .3 + patchy * .5, ix, iy); }
    if (p.kind === 3) { const band = Math.abs((p.u * .9 % 1 + 1) % 1 - .5); kinds[i] = KIND_BANK; return band > .34 ? toneOf(ROOTS, .08, ix, iy) : toneOf(ROOTS, .56 + patchy * .7 + (fine - .5) * .3, ix, iy); }
    if (p.kind === 4) { kinds[i] = KIND_WHEAT; return toneOf(BARLEY, .46 + row + patchy, ix, iy); }
    return toneOf(FLAX, .42 + patchy * 1.1 + (fine - .5) * .7, ix, iy);
  }

  /* ---------- the field of the refugees: what stands on it ---------- */
  const LAMPS = []; // [x, y, z] of what glows
  const SMOKES = [];
  function shanty(x, y, k) { // put together from boards, doors and a sheet of iron, with a stovepipe
    const w = 1.5, d = 1.2;
    soft('hut', [x - 2, y - 1.8, x + 2, y + 1.8], 3.4, stage => {
      if (stage) return flattened(x - w, y - d, x + w, y + d, k, WOOD, [146, 116, 84]);
      const board = (a, n) => [[142, 112, 80], [120, 94, 72], [160, 130, 92], [108, 118, 116], [150, 104, 76]][Math.floor(hash(Math.floor(a * 3.2), n + k) * 4.99)];
      for (let z = 0; z <= 1.75; z += STEP) { for (let a = -w; a <= w; a += .045) plot(x + a, y + d, z, rampOf(board(a, 1))[(a * 3.2 % 1 + 1) % 1 < .14 ? 1 : 3]); for (let b = -d; b <= d; b += .045) plot(x + w, y + b, z, rampOf(board(b, 5))[(b * 3.2 % 1 + 1) % 1 < .14 ? 0 : 2]); }
      for (let a = -w - .25; a <= w + .25; a += .045) for (let b = -d - .25; b <= d + .3; b += .045) { const z = 2.25 - (b + d) * .2, patch = hash(Math.floor((a + 9) * 1.1), Math.floor((b + 9) * 1.3) + k), c = patch > .7 ? [156, 98, 72] : patch > .35 ? [122, 128, 128] : [112, 96, 80]; plot(x + a, y + b, z, rampOf(c)[(a * 4 % 1 + 1) % 1 < .3 ? 2 : 3]); }
      opening('y', x - .5, y + d + .02, 0, 1.35, .36); opening('x', y + .1, x + w + .02, .8, 1.3, .26);
      bar([x + .9, y - .7, 2], [x + .9, y - .7, 3], .11, () => [92, 92, 98]); shadowBox(x - w, y - d, x + w, y + d, 2.1); solid(x - w, y - d, x + w, y + d, 2);
    });
  }
  function shelter(x, y, along, k) { // a sheet over a rope, sewn from whatever there was
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z], long = 1.6, wide = 1.25, high = 1.7;
    soft('tent', boxOf(x, y, 2.4), 2.4, stage => {
      if (stage) return flattened(x - 1.4, y - 1, x + 1.4, y + 1, k, CLOTHS[k % 5], CLOTHS[(k + 2) % 5]);
      for (let a = -long; a <= long; a += .04) for (let q = -1; q <= 1; q += .025) { const sag = Math.abs(a) / long * .16, z = (high - .16 + sag) * (1 - Math.abs(q)), c = hash(Math.floor((a + 5) * 1.25), Math.floor((q + 5) * 2.2) + k) > .56 ? CLOTHS[(k + Math.floor((a + 5) * 1.25) + Math.floor((q + 5) * 2.2)) % 5] : k % 2 ? [186, 174, 146] : [150, 150, 122], seam = ((a + 5) * 1.25 % 1) < .06; plot(...P(a, q * wide, z), rampOf(c)[clamp((q > 0 ? 3 : 1) - (seam ? 1 : 0) + (along ? 0 : q > 0 ? -1 : 1), 0, 4)]); }
      for (let q = -.8; q <= .8; q += .03) for (let z = 0; z < high * (1 - Math.abs(q) * 1.1) - .1; z += STEP) plot(...P(long - .06, q * wide * .9, z), rampOf(DARK)[Math.abs(q) < .3 ? 0 : 1]);
      for (const e of [-1, 1]) bar(P(e * long, 0, 0), P(e * long, 0, high + .16), .06); for (const e of [-1, 1]) for (const b of [-1, 1]) bar(P(e * long, 0, high), P(e * (long + .5), b * wide * 1.1, 0), .02, () => [196, 184, 150]);
      const a = P(-long, -wide), b = P(long, wide); shadowBox(...a.slice(0, 2), ...b.slice(0, 2), .9); solid(a[0] + (along ? 0 : .4), a[1] + (along ? .4 : 0), b[0] - (along ? 0 : .4), b[1] - (along ? .4 : 0), 1);
    });
  }
  function washing(x, y, along, k) { // a line between two poles
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z];
    still(along ? [x - 2.6, y - .5, x + 2.6, y + .5] : [x - .5, y - 2.6, x + .5, y + 2.6], 2.4, () => {
      for (const e of [-2.2, 2.2]) bar(P(e, 0, 0), P(e, 0, 2.1), .07); const sag = a => 1.95 - (1 - (a / 2.2) ** 2) * .22; for (let a = -2.2; a < 2.2; a += .04) plot(...P(a, 0, sag(a)), rampOf(DARK)[2]);
      for (let n = 0; n < 5; n++) { const a0 = -1.8 + n * .78, c = [[226, 218, 198], [178, 92, 74], [120, 142, 164], [236, 230, 214], [206, 186, 142]][(n + k) % 5], long = .6 + hash(n, k) * .5, wide = .3 + hash(n, k + 1) * .26; for (let a = a0; a < a0 + wide; a += .035) for (let z = 0; z < long; z += .04) { plot(...P(a, Math.sin(z * 4 + n) * .06, sag(a) - z), rampOf(c)[(a - a0 > wide * .6 ? 2 : 3) + (z < .06 ? 1 : 0)]); castShadow(...P(a, 0, sag(a) - z), .04); } }
    });
  }
  function lamp(x, y) { still(boxOf(x, y, .8), 2.6, () => { bar([x, y, 0], [x, y, 2.3], .07); bar([x, y, 2.25], [x + .5, y + .1, 2.25], .05); box(x + .36, y, 1.72, x + .6, y + .22, 2.1, [238, 190, 92], 0); box(x + .32, y - .04, 2.1, x + .64, y + .26, 2.2, DARK, 0); }); LAMPS.push([x + .48, y + .11, 1.9]); }
  function kettle(x, y, k) { // a cooking place
    still(boxOf(x, y, 1.2), 1.8, () => { for (let n = 0; n < 9; n++) { const a = n * .7; sphere(x + Math.cos(a) * .55, y + Math.sin(a) * .55, .1, .16, STONE, 'rough'); } for (let n = 0; n < 5; n++) capsule([x, y, .16], [x + Math.cos(n * 1.3 + k) * .42, y + Math.sin(n * 1.3 + k) * .42, .08], .07, .07, () => DARK, 'rough'); for (const a of [.5, 2.6, 4.7]) bar([x + Math.cos(a) * .6, y + Math.sin(a) * .6, 0], [x, y, 1.45], .04); capsule([x, y, .55], [x, y, .8], .22, .26, () => [72, 74, 82], 'solid'); });
    LAMPS.push([x, y, .2]); SMOKES.push([x, y]);
  }
  function luggage(x, y, k) { // chests, bedding and a chair, set down beside the road
    soft('crate', boxOf(x, y, 1.6), 1.7, stage => {
      if (stage) return flattened(x - .7, y - .5, x + .7, y + .5, k, CLOTHS[k % 5], WOOD);
      box(x - .75, y - .5, 0, x + .1, y + .1, .62, [136, 92, 64], k); box(x - .6, y - .4, .62, x, y, .95, CLOTHS[(k + 1) % 5], k); box(x + .15, y - .4, 0, x + .7, y + .25, .45, [112, 98, 84], k + 1);
      capsule([x - .5, y + .42, .22], [x + .3, y + .42, .22], .24, .24, () => CLOTHS[k % 5], 'solid'); capsule([x + .25, y - .1, .62], [x + .65, y, .62], .19, .19, () => CLOTHS[(k + 3) % 5], 'solid'); shadowBox(x - .7, y - .5, x + .7, y + .5, .8); solid(x - .7, y - .5, x + .7, y + .5, 1);
    });
  }
  LANDLAW.lamps = { // the light of the lamps and of the cooking fires, and the smoke above these: only a picture
    lay() { LAMPS.length = SMOKES.length = 0; },
    late(left, top) {
      const night = !!battle.sky?.night;
      for (const [n, [x, y, z]] of LAMPS.entries()) {
        const p = project(x, y, z), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; if (!shownAt(x, y) || sx < -14 || sy < -14 || sx > VW + 14 || sy > VH + 14) continue;
        const flick = STILL ? 0 : hash(Math.floor(clock * 7), n) > .7 ? 1 : 0, r = (night ? 9 : 4) + flick;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i, j) / r; if (q < .3 || q < 1 && (i + j + 40) % 2 === 0 && hash(i + n, j) > q - (night ? .1 : -.2)) dot(sx + i, sy + j, p.d + 1.5, this.GLOW[q < .3 ? 2 : q < .6 ? 1 : 0]); }
      }
      for (const [n, [x, y]] of SMOKES.entries()) { if (!shownAt(x, y)) continue; const p = project(x, y, 1.2); for (let k = 0; k < 9; k++) { const t = (clock * .16 + k / 9) % 1, px = Math.round(p.sx + Math.sin(t * 5 + n) * 3 + t * 9) - left, py = Math.round(p.sy - t * 34) - top; for (let j = 0; j < 2 + (t > .4); j++) for (let i = 0; i < 2 + (t > .4); i++) if ((i + j) % 2 || t < .4) dot(px + i, py + j, p.d + 3, SMOKE[t > .55 ? 3 : 2]); } }
    },
    GLOW: [rgb(214, 142, 70), rgb(246, 196, 104), rgb(255, 236, 178)],
  };
  function placeField() {
    fairHomes([[FARMS[0], [3.4, 4.8], [TILE, HAY], [PLASTER, STONE]], [FARMS[1], [3.4, 4.6], [HAY, SLATE], [WOOD, PLASTER]]]);
    both(s => {
      const k = s > 0 ? 0 : 1, at = (x, y) => [x * s, y * s];
      well(...at(-26.8, 12), k); well(...at(16.4, 23), 1 - k);
      shanty(...at(10.3, 28.6), 3 + k); shanty(...at(17.4, 19.6), 9 + k); shanty(...at(-29.2, 1.8), 14 + k); shanty(...at(6.6, 25.4), 21 + k);
      shelter(...at(9.4, 21.6), true, 2 + k); shelter(...at(20.6, 24.6), false, 5 + k); shelter(...at(-20.3, 13.4), true, 7 + k); shelter(...at(-29.4, 9.4), false, 8 + k); shelter(...at(-7.7, 9.4), false, 11 + k); shelter(...at(.6, 15.6), true, 14 + k); shelter(...at(26.6, 14.6), false, 3 + k);
      cart(...at(-1.6, 9.6), true, 'bundles', 2 + k); cart(...at(-11.4, 14.8), true, 'bundles', 5 + k); cart(...at(19.6, 14.4), false, 'bundles', 8 + k); cart(...at(-24.6, -5.4), false, 'hay', 11 + k); cart(...at(-5.4, 20.4), false, '', 13 + k); cart(...at(3.4, 5.2), false, 'bundles', 16 + k);
      washing(...at(13.4, 30.4), true, k * 2); washing(...at(-20.6, 6), false, 1 + k * 2); washing(...at(23.4, 21.4), false, 3 + k); washing(...at(-2, 17.6), true, 2 + k);
      for (const [x, y] of [[11.4, 22.8], [-22.3, 11.7], [-6.6, 14.7], [2.4, 2.2], [20.4, 9.4], [-29.4, 5.7], [15.4, 28.2]]) lamp(...at(x, y));
      kettle(...at(11, 25.3), k); kettle(...at(-27, 7.2), 2 + k); kettle(...at(-1.4, 13.4), 4 + k);
      for (const [n, [x, y]] of [[14.4, 21.4], [-21.4, 10.3], [-7.1, 12], [-4.6, 3.6], [22.4, 7.4], [-14.6, 10.6], [18.7, 27], [6.4, 13.3]].entries()) luggage(...at(x, y), n * 3 + k);
      barrels(...at(-23.4, 5.6), k); barrels(...at(15.4, 27.2), 2 + k); basket(...at(8.4, 23.4), k, [150, 122, 84]); basket(...at(-24.6, 12), 2 + k, [126, 142, 76]);
      cabbages(s > 0 ? [17.4, 28.2, 22.4, 31.4] : [-22.4, -31.4, -17.4, -28.2], 5);
    });
    bags([[-2.8, 2.4, true, 4, 1], [-21.2, -9.2, false, 4, -1], [20.4, 12.6, false, 3, 1], [-12, 23.4, true, 4, 1], [-5.4, 24, false, 3, 1]]);
    crates([[-22.6, 6.2, .9], [16.4, 25.4, .8], [-12.4, 24.6, 1]]);
    mapKit.tents([[-15.6, 28.6, -12.6, 31.6], [-19.4, 25.4, -16.4, 28.4]]);
    rails([[-29.4, 19.6, -20.6, 22.6], [-15.4, 4.4, -14, 9.4], [5.4, 9.4, 14.4, 12], [27.4, 1.4, 28.6, 7.4], [25.4, 17.4, 25.4, 25.4]]);
    for (const [n, [x, y]] of twice([[-15.4, 17.4], [-17.4, 15.6], [29.6, 10.4], [8.6, 16.4], [-28.4, -16.6], [-9.4, 5.4], [14.6, 4.6]]).entries()) soft('hay', boxOf(x, y, 1.3), 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, n, HAY, HAY) : hayBale(x, y));
    fairPlant([[-31.4, 11.4], [-24.4, 19.4], [25.6, 31.6], [31, 23.6], [-31, -14.4], [-20.4, 29.6], [31.4, 5.6], [6.4, 31.4], [-3.4, 31.6]]);
  }
  MAPS.push({ ...none, name: '피란민 들판', about: '피란민의 움막과 우물 말고는 엄폐할 곳이 드문 넓은 여름 들판', hint: '가끔 포격의 띠 둘이 표시된 길을 따라 들판을 쓸고 지나갑니다. 적 쪽으로 가는 띠를 바짝 뒤따르면 앞으로 나아가기 쉽습니다', ground: fieldGround, place: placeField, craters: PITS, turf: .3, grass: MEADOW, barrage: [-9 / Math.hypot(9, 27), 27 / Math.hypot(9, 27)], lamps: true, song: 7, sight: 1.1, roof: '#a86a48',
    bases: [[-9, 27], [9, -27]], front: slant(-9, 27), points: points(flags) });
}
// Battlefields made for the story of the Allies, second half: the ridge of the watchtowers and the broken railway bridge. The first half, and alliesKit, is maps-allies.js.
//   the ridge     a long snowy back with three heads, and a knoll before it on either side. On each knoll stands a watchtower: whoever holds the flag at it sees everything far round it, until it is shot down (`towers`)
//   the bridge    the middle of a railway bridge lies in the river. Men climb over it, vehicles need the two pontoon bridges, and shells break those for a minute (`pontoon`)
// Everything is turned through the middle: (x, y) also stands at (-x, -y). The rules are entries of LANDLAW, see terrain-story.js.

/* ---------- the watchtowers: the rule ---------- */
LANDLAW.towers = { // chart.towers: the flags they belong to. The towers themselves are put up by place(), in the same order, with raise()
  rule: { far: 21, hp: 540, pull: .35, shoot: .6, near: 13 }, // far: how far round it a side sees that holds its flag, over hills and houses and at night; shoot: how often a gun of the computer that has nothing else to do takes an enemy's tower for its target; near: with an enemy so near it has something else to do
  list: [], // { t: the thing, x, y, cells }
  lay() { this.list.length = 0; },
  raise(t, x, y) { // from place()
    const cells = [], r = this.rule.far;
    for (let c = 0; c < NAV * NAV; c++) { const u = NAV0 + (c % NAV + .5) * CELL, v = NAV0 + ((c / NAV | 0) + .5) * CELL; if (Math.hypot(u - x, v - y) < r) cells.push(c); }
    this.list.push({ t, x, y, cells });
  },
  now() { return battle.towers ||= { down: this.list.map(() => false), told: [false, false] }; }, // down: once it has fallen it stays down, even if somebody mends the ruins
  holder(k) { // whose tower it is now
    const o = this.list[k], p = POINTS[chart.towers[k]]; return !o || o.t.stage > 1 || this.now().down[k] || p.owner === NONE || p.fight ? NONE : p.owner;
  },
  step() {
    const g = this.now();
    for (const [k, o] of this.list.entries()) if (o.t.stage > 1) g.down[k] = true;
    for (const t of [0, 1]) if (!g.told[t] && this.list.some((_, k) => this.holder(k) === t)) { g.told[t] = true; if (t === me) tell('망루를 차지했습니다. 거점을 지키는 동안 주변이 멀리 보입니다'); }
  },
  eyes(t) { const grid = seen[t]; for (const [k, o] of this.list.entries()) if (this.holder(k) === t) for (const c of o.cells) grid[c] = 1; }, // from up there one looks over everything, so it is not asked what stands in between
  pull(t, p) { const k = chart.towers.indexOf(POINTS.indexOf(p)); return k < 0 || this.now().down[k] ? 0 : this.rule.pull; },
  robot(s, foes) { // guns bring down a tower from which the enemy looks on
    if (!canSiege(s) || s.state !== 'hold' || s.target || atBase(s) || foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < this.rule.near)) return false;
    for (const [k, o] of this.list.entries()) {
      if (this.holder(k) !== 1 - s.team) continue;
      if (s.siege === o.t) return true;
      if (Math.hypot(o.x - s.x, o.y - s.y) < armsOf(s).range && Math.random() < this.rule.shoot && orderSiege(s, o.t)) return true;
    }
    return false;
  },
  late(left, top) { // a lamp on the platform in the colour of its side
    for (const [k, o] of this.list.entries()) {
      const t = this.holder(k); if (o.t.stage > 1 || !(t === me || shownAt(o.x, o.y))) continue;
      const p = project(o.x + .95, o.y + .95, 6.1), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, blink = STILL || Math.sin(clock * 2 + k) > -.6;
      if (t !== NONE && blink) { const c = t === me ? YELLOW : RED; flat(sx - 1, sy - 1, 3, 3, c); for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) flat(sx + a, sy + b, 1, 1, c); }
    }
  },
};
{
  const { offMap, hole, bags, crates, tents, twice, soft, points, distanceTo, rock } = storyKit, { none, even } = frontKit, { snowbank } = propKit;
  const { both, slant, bar, boxOf, waysOf, cart, barrels, rails, solid, fairSpot, fairHomes, fairPlant } = alliesKit;
  const SNOWY = [222, 230, 240], TIMBER = [150, 116, 84], DARKWOOD = [112, 88, 72], PALE = [196, 160, 112];

  /* ---------- the ridge: the ground ---------- */
  const slope = (d, top, foot) => { const t = clamp((d - top) / (foot - top), 0, 1); return t < .2 ? 1 - t * t * 3.125 : t > .8 ? (1 - t) * (1 - t) * 3.125 : 1.125 - t * 1.25; }; // 1 on top, 0 at the foot, an even slope between
  const lean = (t, x, y) => { const a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5); return [a - b, a + b]; }; // how steeply it climbs to the right on the picture, and towards the eye
  const flags = [['아군 본부', 'base', 28, 0], ['장작 창고', 'fuel', 20, 19], ['전초 고지', 'manpower', 15, 3], ['썰매 창고', 'fuel', 18, -19], ['남쪽 능선', 'victory', 4, 20], ['눈마루', 'victory', 0, 0], ['북쪽 능선', 'victory', -4, -20], ['나무꾼 오두막', 'fuel', -18, 19], ['적 전초 고지', 'manpower', -15, -3], ['얼음 창고', 'fuel', -20, -19], ['적 본부', 'base', -28, 0]];
  const CREST = 3.6, HEADS = 3, KNOLL = 2.4, BACK = [[4, 20, 0, 0], [0, 0, -4, -20], [4, 20, 5, 34], [-4, -20, -5, -34]];
  function ridgeLift(x, y) {
    const rough = (even(x, y, .3, 23) - .5) * 1.8, head = Math.min(Math.hypot(x - 4, y - 20), Math.hypot(x + 4, y + 20)), knoll = Math.min(Math.hypot(x - 15.6, y - 2), Math.hypot(x + 15.6, y + 2));
    return Math.max(CREST * slope(Math.hypot(x, y * .82) + rough, 3.6, 12.4), HEADS * slope(head + rough, 3.4, 11), 1.7 * slope(distanceTo(BACK, x, y) + rough, 1.4, 8), KNOLL * slope(knoll + rough * .7, 4.2, 9.6));
  }
  const TRAILS = waysOf([[28, 0], [22.4, 1.4], [15, 3], [8.4, 4.4], [0, 0]], [[28, 0], [24.6, 8], [20, 19], [11, 22.4], [4, 20]], [[28, 0], [24.6, -9], [18, -19], [7, -23], [-4, -20]], [[20, 19], [15.4, 11], [15, 3]]), STEPS = waysOf([[0, 0], [3.4, 9.6], [4, 20]]);
  const HOLES = twice([[9.6, -3.4, 1.4], [6.6, 10.6, 1.4], [11.4, 15.6, 1.4], [22.4, -7, 1.5], [10.6, -16.6, 1.4], [2.4, 6.4, 1.2], [25, 13.4, 1.3], [1.4, -10.6, 1.4], [12.4, 25.6, 1.3]]), PONDS = twice([[14.6, -10.6, 2.9], [25.6, 23.4, 2.4]]);
  const HOMES = [[23, 14.4, 27, 17.8], [20.6, -24.6, 24.8, -21], [13.4, 27.4, 17.4, 30.8]], YARDS = twice([[20.4, 18.6, 4.4], [18.6, -19.4, 4.4], [27.4, 0, 5.4]]);
  const far = (list, x, y) => Math.min(...list.map(([a, b, r]) => Math.hypot(x - a, y - b) - r));
  const SNOW = [[164, 178, 206], [186, 199, 222], [206, 217, 233], [222, 230, 240], [236, 241, 247]], SLUSH = [[122, 112, 112], [148, 138, 134], [172, 164, 160], [196, 192, 192]], CRAG = [[72, 70, 84], [96, 94, 106], [124, 122, 130], [156, 154, 158]], ICE = [[92, 128, 158], [112, 150, 176], [136, 172, 192], [170, 200, 212]], STRAW = [[128, 108, 78], [154, 132, 94], [178, 156, 114]];
  const most = CREST + .1;
  let up = 0, tone = 0; // tone: 0 as it is painted, 1 lit by the slope
  function ridgeTone(x, y, h, t, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(HOLES, x, y, ix, iy), rough = (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const pond = far(PONDS, x, y) + rough * 1.2;
    if (pond < 0) { kinds[i] = KIND_BANK; const crack = Math.abs(noise(x * .7, y * .7) - .5); return pond > -.35 ? toneOf(SNOW, .6, ix, iy) : crack < .012 ? rgb(214, 230, 238) : toneOf(ICE, .3 + noise(x * .4, y * .9) * .5 + (fine - .5) * .1, ix, iy); }
    const way = distanceTo(TRAILS, x, y) + rough, yard = far(YARDS, x, y) + rough * 1.8;
    if (way < 1.2 || yard < 0) return toneOf(SLUSH, .4 + noise(x * 1.6, y * 1.6) * .5 - (yard > 0 && Math.abs(way - .62) < .16 ? .26 : 0) + (fine > .94 ? .3 : 0) - (yard < 0 && noise(x * .8, y * .8) > .62 ? .2 : 0), ix, iy);
    if (distanceTo(STEPS, x, y) + rough * .5 < .5) return toneOf(SLUSH, .5 + noise(x * 3, y * 3) * .5, ix, iy); // trodden from one head to the next
    kinds[i] = KIND_GRASS;
    const [side, near] = lean(t, x, y), steep = Math.hypot(side, near), stone = noise(x * .75 + 30, y * .75) + steep * .22;
    if (stone > .86) return toneOf(CRAG, .3 + noise(x * 2.4, y * 2.4) * .5 + side * .3, ix, iy); // the wind has laid the rock bare
    if (h > .5 && stone > .8) return toneOf(SNOW, .05, ix, iy);
    if (fine > .988 && noise(x * .5 + 11, y * .5) > .66) return rgb(...STRAW[hash(iy, ix) * 3 | 0]); // dry stalks
    const drift = Math.sin((x + y) * 1.1 + noise(x * .35, y * .35) * 9) * .07; // ripples across the wind
    return rgb(...SNOW[clamp(Math.floor((.3 + noise(x * .4 + 3, y * .4) * .42 + drift + (fine - .5) * .16 + h / most * .16) * 5), 0, 4)]);
  }
  function ridgeGround(x0, y0, ix, iy, i) {
    const t = heightsOf(ridge), [x, y, h] = hitGround(t, most, x0, y0); up = h;
    const c = ridgeTone(x, y, h, t, ix, iy, i); if (!c) return 0;
    const [side, near] = lean(t, x, y), k = clamp(1 + side * (side > 0 ? .26 : .62) + near * .2 + (h / most - .3) * .06, .58, 1.12), n = (Math.floor(k * 14 + bayerAt(ix, iy) * .8) + .1) / 14; // the slope that looks away from the light is blue
    return rgb(Math.min(255, (c & 255) * n), Math.min(255, (c >> 8 & 255) * (n < 1 ? 1 - (1 - n) * .86 : n)), Math.min(255, (c >> 16 & 255) * (n < 1 ? 1 - (1 - n) * .5 : n)));
  }

  /* ---------- the ridge: what stands on it ---------- */
  const wood = () => TIMBER, dark = () => DARKWOOD;
  function towerShape(x, y, k, hurt) { // a crib of logs with four long legs, and a cabin on top that one climbs up to by a ladder
    for (let z = .22, n = 0; z < 1.3; z += .34, n++) for (const s of [-1, 1]) n % 2 ? capsule([x + s * 1.35, y - 1.6, z], [x + s * 1.35, y + 1.6, z], .19, .19, () => TIMBER, 'rough') : capsule([x - 1.6, y + s * 1.35, z], [x + 1.6, y + s * 1.35, z], .19, .19, () => TIMBER, 'rough');
    for (let u = -1.3; u <= 1.3; u += .05) for (let v = -1.3; v <= 1.3; v += .05) plot(x + u, y + v, 1.36, rampOf(SNOWY)[noise((x + u) * 3, (y + v) * 3) > .5 ? 4 : 3]);
    const leg = (a, b, z) => [x + a * lerp(1.25, .95, z / 5), y + b * lerp(1.25, .95, z / 5), z];
    for (const [n, [a, b]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) bar(leg(a, b, .2), leg(a, b, hurt && n === 1 ? 3.6 : 5), .17, wood);
    for (const [z0, z1] of [[1.4, 3.1], [3.1, 4.9]]) { bar(leg(-1, 1, z0), leg(1, 1, z1), .08, dark); if (!hurt) bar(leg(1, 1, z0), leg(-1, 1, z1), .08, dark); bar(leg(1, -1, z0), leg(1, 1, z1), .08, dark); bar(leg(1, 1, z0), leg(1, -1, z1), .08, dark); for (const p of [[-1, 1, 1, 1], [1, -1, 1, 1]]) bar(leg(p[0], p[1], z1), leg(p[2], p[3], z1), .09, wood); }
    for (const b of [-.22, .22]) bar([x - 1.9, y + 1.5 + b, .1], [x - .7, y + .9 + b, 5.1], .05, () => PALE); for (let t = .06; t < 1; t += .07) bar([lerp(x - 1.9, x - .7, t), lerp(y + 1.28, y + .68, t), lerp(.1, 5.1, t)], [lerp(x - 1.9, x - .7, t), lerp(y + 1.72, y + 1.12, t), lerp(.1, 5.1, t)], .035, () => PALE);
    box(x - 1.45, y - 1.45, 5, x + 1.45, y + 1.45, 5.16, DARKWOOD, k);
    for (const [ax, u0, u1] of [['y', -1.3, 1.3], ['x', -1.3, 1.3]]) for (let a = u0; a <= u1; a += .04) for (let z = 5.16; z <= 7.1; z += STEP) { // walls of upright boards with a long opening
      const n = Math.floor((a + 3) * 4), open = z > 6 && z < 6.72 && Math.abs(a) < 1.02, seam = (a + 3) * 4 % 1 < .14; if (hurt && (noise(a * 1.7 + k, z * 1.6) > .6 || ax === 'x' && a < -.5)) continue;
      const c = open ? rampOf(DARK)[0] : rampOf(hash(n, k + 3) > .5 ? TIMBER : [138, 106, 78])[clamp((ax === 'y' ? 3 : 1) - (seam ? 1 : 0) + (z > 5.95 && z < 6 || z > 6.72 && z < 6.78 ? 1 : 0), 0, 4)]; ax === 'y' ? plot(x + a, y + 1.3, z, c) : plot(x + 1.3, y + a, z, c);
    }
    for (let u = -1.75; u <= 1.75; u += .035) for (let v = -1.75; v <= 1.75; v += .035) { const q = Math.max(Math.abs(u), Math.abs(v)) / 1.75; if (hurt && noise(u * 1.4 + 5, v * 1.4 + k) > .58) continue; plot(x + u, y + v, 7.05 + 1.05 * (1 - q), q > .95 ? rampOf(DARKWOOD)[2] : rampOf(SNOWY)[Math.abs(v) > Math.abs(u) ? v > 0 ? 3 : 4 : u > 0 ? 2 : 4]); }
    for (let a = -1.6; a < 1.7; a += .27) { capsule([x + a, y + 1.76, 7], [x + a, y + 1.76, 6.94 - hash(a * 9 | 0, k) * .3], .05, .02, () => [206, 224, 240], 'solid'); capsule([x + 1.76, y + a, 7], [x + 1.76, y + a, 6.94 - hash(a * 9 | 0, k + 1) * .3], .05, .02, () => [186, 206, 230], 'solid'); }
    shadowBox(x - 1.5, y - 1.5, x + 1.5, y + 1.5, 1.4); for (let z = 1.5; z < 7; z += .35) castShadow(x, y, z, z > 5 ? 1.5 : .8); solid(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 2);
  }
  function towerDown(x, y, k) { // its logs, one across the other
    for (let n = 0; n < 16; n++) { const a = hash(n, k) * 3.14, r = .7 + hash(n, k + 1) * 1.1, u = x + (hash(n, k + 2) - .5) * 1.8, v = y + (hash(n, k + 3) - .5) * 1.8, z = .2 + n * .055; capsule([u - Math.cos(a) * r, v - Math.sin(a) * r, z], [u + Math.cos(a) * r, v + Math.sin(a) * r, z + (hash(n, k + 4) - .4) * .9], .15, .13, n % 3 ? wood : dark, 'rough'); castShadow(u, v, .4, .5); }
    for (let n = 0; n < 40; n++) sphere(x + (hash(n, k + 5) - .5) * 3.2, y + (hash(n, k + 6) - .5) * 3.2, .1 + hash(n, k + 7) * .5, .12 + hash(n, k + 8) * .12, n % 3 ? SNOWY : DARKWOOD, 'rough');
    solid(x - 1.3, y - 1.3, x + 1.3, y + 1.3, 1, 2);
  }
  function tower(x, y, k) { building([x - 1.7, y - 1.7, x + 1.7, y + 1.7], 9, LANDLAW.towers.rule.hp, stage => stage < 2 ? towerShape(x, y, k, stage === 1) : towerDown(x, y, k), '망루'); LANDLAW.towers.raise(things[things.length - 1], x, y); }
  function trunks(x, y, along, k) { // felled firs with snow on them
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z];
    soft('log', boxOf(x, y, 2.3), 1.9, stage => {
      if (stage) return flattened(x - 1, y - .5, x + 1, y + .5, k, BARK, WOOD);
      for (const [n, [b, z]] of [[-.56, .3], [0, .3], [.56, .3], [-.28, .78], [.28, .78]].entries()) { const o = (hash(n, k) - .5) * .4; capsule(P(-1.5 + o, b, z), P(1.4 + o, b, z), .29, .27, () => BARK, 'rough'); sphere(...P(1.56 + o, b, z), .2, PALE, 'solid'); if (n > 2) capsule(P(-1.4 + o, b, z + .2), P(1.2 + o, b, z + .2), .19, .17, () => SNOWY, 'rough'); }
      const a = P(-1.4, -.7), b = P(1.4, .7); shadowBox(...a.slice(0, 2), ...b.slice(0, 2), .9); solid(a[0], a[1], b[0], b[1], 1);
    });
  }
  function sledge(x, y, along, k, load) { // runners turned up in front, sacks or firewood on it
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z];
    soft('cart', boxOf(x, y, 2.2), 1.7, stage => {
      if (stage) return flattened(x - .9, y - .4, x + .9, y + .4, k, WOOD, SNOWY);
      for (const b of [-.42, .42]) { bar(P(-1.1, b, .1), P(1, b, .1), .06, dark); bar(P(1, b, .1), P(1.45, b, .5), .06, dark); for (const a of [-.8, .1, .9]) bar(P(a, b, .1), P(a, b, .42), .045, dark); } for (let a = -1.1; a < 1.1; a += .24) bar(P(a, -.5, .46), P(a, .5, .46), .07, () => TIMBER);
      if (load) for (let n = 0; n < 5; n++) { const p = P(-.75 + (n % 3) * .6, n > 2 ? .1 : n % 2 ? .2 : -.18, .74 + (n > 2 ? .34 : 0)); sphere(...p, .33, n % 2 ? [176, 156, 120] : [196, 176, 138], 'rough'); } else for (let n = 0; n < 9; n++) capsule(P(-.8 + (n % 2) * .1, -.36 + (n % 5) * .18, .62 + (n / 5 | 0) * .18), P(.5 + (n % 2) * .1, -.36 + (n % 5) * .18, .62 + (n / 5 | 0) * .18), .1, .1, () => n % 2 ? BARK : PALE, 'rough');
      const a = P(-1.1, -.45), b = P(1.1, .45); shadowBox(...a.slice(0, 2), ...b.slice(0, 2), .8); solid(a[0], a[1], b[0], b[1], 1);
    });
  }
  function placeRidge() {
    both(s => tower(18.1 * s, -.4 * s, s > 0 ? 3 : 8));
    fairHomes([[HOMES[0], [3.4, 3.4], [SNOWY], [TIMBER, STONE]], [HOMES[1], [3.4, 3.4], [SNOWY], [STONE, TIMBER]], [HOMES[2], [3.4, 3.4], [SNOWY], [TIMBER]]]);
    both(s => {
      const k = s > 0 ? 0 : 1, at = (x, y) => [x * s, y * s], bank = (a, b, c, d) => snowbank(...at(a, b), ...at(c, d));
      bank(3.55, -4.05, 3.55, -.85); bank(-2.55, 4.55, .65, 4.55); bank(7.55, 17.45, 7.55, 21.45); bank(1.05, 15.55, 4.25, 15.55); bank(12.05, -1.45, 12.05, 1.75); bank(-7.95, -15.45, -4.75, -15.45);
      trunks(...at(22.6, 21.4), true, k); trunks(...at(17.4, 15.4), false, 3 + k); trunks(...at(14.6, -21.4), true, 5 + k); trunks(...at(9.4, 9.4), true, 8 + k); trunks(...at(20.4, 7.4), false, 11 + k); trunks(...at(8.6, -8.6), false, 14 + k);
      sledge(...at(17.6, 21.6), false, 2 + k, false); sledge(...at(21.4, -17.4), true, 5 + k, true); sledge(...at(24.4, -3.6), true, 9 + k, true); sledge(...at(11.6, 5.8), false, 12 + k, false); sledge(...at(5.4, -21.6), true, 15 + k, true);
      barrels(...at(15.4, -17.6), 2 + k); barrels(...at(22.7, 12.8), 5 + k);
    });
    bags([[11.4, 4.6, false, 3, -1], [7.4, 1.4, false, 4, -1], [6.4, 23.4, true, 4, 1], [-1.4, 21.4, false, 4, 1], [15.4, -14.8, true, 4, 1], [18.4, 6.2, true, 3, 1], [24.4, 4.4, false, 4, 1], [13.6, 18.6, false, 4, 1]]);
    crates([[18.4, 23.6, 1], [15.4, -23.6, .9], [16.4, -23.2, .8], [22.6, -2.7, .9]].map(q => fairSpot(q, 0, q[2])));
    for (const [x, y, r] of twice([[5.6, -5.4, .9], [2.4, 11.6, .9], [9.4, 13.4, .8], [6.4, -15.4, .9], [12.6, -6, .8], [24.4, -13.4, .9], [-1.4, 25.4, .9], [16.4, 9.6, .8], [28.4, 11.4, .9]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    rails([[23.4, 10.4, 29.4, 10.4], [13.4, -25.4, 18.8, -25.4]]);
    tents([[29.6, -6.8, 32.6, -3.8], [29.8, 3.4, 32.8, 6.4]]);
    const spots = []; // firs on the lower slopes, thinner towards the top
    for (let k = 0; k < 900 && spots.length < 44; k++) {
      const x = 1 + hash(k, 611) * 31, y = (hash(k, 612) - .5) * 64, h = ridgeLift(x, y);
      if (edgeOf(x, y) > .94 || h > 1.5 && hash(k, 613) > .16 || distanceTo(TRAILS, x, y) < 2.6 || distanceTo(STEPS, x, y) < 1.8 || far(HOLES, x, y) < .5 || far(PONDS, x, y) < .8 || far(YARDS, x, y) < 1.2 || edgeOf(x, y) < .72 && noise(x * .22 + 8, y * .22) < .47) continue;
      if ([1, -1].some(s => flags.some(([, , a, b]) => Math.hypot(a - x * s, b - y * s) < 5 || (x + y) * s > a + b && (x + y) * s < a + b + 14 && Math.abs((x - y) * s - a + b) < 5.4))) continue; // nothing tall in front of a flag
      if ([1, -1].some(s => HOMES.some(([a, b, c, d]) => (x + y) * s > a + b && (x + y) * s < c + d + 8 && Math.abs((x - y) * s - (a + c - b - d) / 2) < 5))) continue; // nor of a house
      if (spots.some(([a, b]) => Math.hypot(a - x, b - y) < 2.7 || Math.hypot(a + x, b + y) < 2.7) || things.some(t => x > t.rect[0] - 1 && x < t.rect[2] + 1 && y > t.rect[1] - 1 && y < t.rect[3] + 1)) continue;
      spots.push([x, y]);
    }
    fairPlant(spots);
  }
  const ridge = { ...none, white: true, name: '망루 능선', about: '한겨울 눈 덮인 능선, 양쪽 언덕에 통나무 망루가 하나씩 선 고지전', hint: '망루 옆 거점을 지키면 밤에도 주변이 멀리 보입니다. 적의 망루는 전차나 포로 무너뜨릴 수 있고, 무너지면 다시 서지 않습니다', ground: ridgeGround, place: placeRidge, prepare: MAPS[2].prepare, trees: [3, 4, 5], high: true, lift: ridgeLift, most, sunk: () => -up, craters: HOLES, turf: .008, grass: [[112, 96, 74], [138, 118, 86], [164, 142, 100], [188, 168, 122], [208, 190, 146]], towers: [2, 8], song: 2, roof: '#dfe7f0',
    bases: [[28, 0], [-28, 0]], front: slant(28, 0), points: points(flags) };
  MAPS.push(ridge);
}

/* ---------- the pontoon bridges: the rule ---------- */
Object.assign(COVER_TONES, { pontoon: [WOOD, [150, 116, 84], DARK] });
COVER.tough.pontoon = 135;
LANDLAW.pontoon = { // the bridges are things of the kind `pontoon`: whole they lie in nobody's way, broken they stop vehicles. chart.pontoon(x, y): over the wreck, where one climbs
  rule: { back: 60, wade: .5, climb: .55 }, // back: seconds until a span is mended; wade: how fast men get through the water where it was; climb: how fast they get over the fallen spans
  spans: [], where: new Uint8Array(NAV * NAV), // where: 1 + the number of the span, 9 on the wreck
  lay() { this.spans.length = 0; for (let c = 0; c < NAV * NAV; c++) this.where[c] = chart.pontoon(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) ? 9 : 0; },
  span(t, x, y, cells) { this.spans.push({ t, x, y }); for (const c of cells) this.where[c] = this.spans.length; }, // from place()
  now() { return battle.pontoon ||= { back: this.spans.map(() => 0) }; }, // when each one will lie there again; 0: it does
  broke(t) {
    const k = this.spans.findIndex(o => o.t === t); if (k < 0 || !t.stage) return;
    const o = this.spans[k]; this.now().back[k] = battle.time + this.rule.back;
    relayGround(o.x, o.y); tell('부교 하나가 끊어졌습니다. 1분쯤 뒤에 다시 놓입니다');
  },
  step() {
    for (const [k, at] of this.now().back.entries()) {
      if (!at || battle.time < at) continue;
      const { t, x, y } = this.spans[k];
      battle.pontoon.back[k] = 0; t.worn = 0; setStage(t, 0); relayGround(x, y); hear('crate', x, y); tell('끊어진 부교가 다시 놓였습니다');
    }
  },
  pace(m) { const w = this.where[cellAt(m.x, m.y)]; return !w || m.vehicle ? 1 : w === 9 ? this.rule.climb : this.spans[w - 1].t.stage ? this.rule.wade : 1; },
  pull(t, p) { const k = POINTS.indexOf(p); return this.spans.length && (k === 4 || k === 6) && this.now().back.filter(v => v).length > 2 ? -.4 : 0; },
};
{
  const { offMap, hole, twice, still, soft, points, distanceTo, bags } = storyKit, { none, even, IRON, RUSTY, BRICK, OLDBRICK, GRAVEL } = frontKit;
  const { both, slant, bar, boxOf, waysOf, cart, barrels, solid, fairHomes, fairPlant } = alliesKit;

  /* ---------- the broken bridge: the ground. The river runs down the picture and the railway across it, so it is laid out along both: u to the right, v towards the viewer ---------- */
  const T = (u, v) => [(u + v) * .70711, (v - u) * .70711], T3 = (u, v, z) => [...T(u, v), z], toU = (x, y) => (x - y) * .70711, toV = (x, y) => (x + y) * .70711;
  const flags = [['아군 본부', 'base', 33, 5], ['침목 야적장', 'fuel', 20, -15], ['동쪽 둑길', 'manpower', 15, -5.4], ['벽돌 가마', 'fuel', 17, 20], ['북쪽 모래섬', 'victory', 0, -23], ['철교', 'victory', 0, 0], ['남쪽 모래섬', 'victory', 0, 23], ['급수탑', 'fuel', -17, -20], ['서쪽 둑길', 'manpower', -15, 5.4], ['신호소', 'fuel', -20, 15], ['적 본부', 'base', -33, -5]].map(([name, kind, u, v]) => [name, kind, ...T(u, v)]);
  const ISLE = 23, DECK = 2.3, WRECK = 3; // where the sandbanks lie; half the width of the pontoon bridges and of the wreck
  const mid = v => Math.sin(v * .14) * .9, wide = v => 6.3 + 4.6 * Math.exp(-(((Math.abs(v) - ISLE) / 6.4) ** 2)) + (even(v, v * .4, .45, 13) - .5) * 1.2;
  const shore = (u, v) => Math.abs(u - mid(v)) - wide(v); // below 0: the river
  const isle = (u, v) => Math.hypot(u / 5.1, (Math.abs(v) - ISLE) / 6.2) - 1 + (even(u, v, .55, 29) - .5) * .3; // below 0: a sandbank
  const deck = (u, v) => Math.abs(Math.abs(v) - ISLE) < DECK && Math.abs(u) < 12.4 && shore(u, v) < .8 && isle(u, v) > -.16, wreckAt = (u, v) => Math.abs(v) < WRECK && Math.abs(u) < 8.4;
  const river = (x, y) => { const u = toU(x, y), v = toV(x, y); return shore(u, v) < 0 && isle(u, v) > 0 && !deck(u, v) && !wreckAt(u, v); };
  const UV = (...list) => list.map(spots => spots.map(([u, v]) => T(u, v)));
  const ROADS = waysOf(...UV([[33, 5], [24, 9], [15, -5.4]], [[33, 5], [28, -6], [20, -15], [12.4, -23], [9, -23]], [[24, 9], [17, 20], [12.4, 23], [9, 23]], [[15, -5.4], [20, -15]])), PATHS = waysOf(...UV([[15, -5.4], [11, -1.6], [7, 0]], [[15, -5.4], [13.6, 8], [17, 20]], [[5, 23], [0, 23], [-5, 23]]));
  const PITS = twice([[...T(11.4, -11.6), 1.5], [...T(20.4, 5), 1.5], [...T(11.6, 11.6), 1.4], [...T(26, -13), 1.4], [...T(14.6, 26), 1.4], [...T(29.4, 11.4), 1.3], [...T(1.6, 27.4), 1.1]]), YARDS = twice([[...T(20.6, -15.6), 5.2], [...T(17.6, 20.4), 5.2], [...T(33.4, 5), 5.4], [...T(15.4, -5.6), 3.2]]);
  const far = (list, x, y) => Math.min(...list.map(([a, b, r]) => Math.hypot(x - a, y - b) - r));
  const BROWN = [[70, 60, 50], [92, 78, 60], [118, 100, 74], [150, 130, 98]], MUD = [[72, 60, 52], [96, 80, 64], [122, 102, 78], [150, 128, 98]], SANDY = [[132, 114, 86], [160, 140, 106], [186, 166, 126], [208, 190, 150]], WETGRASS = [[52, 66, 44], [72, 90, 50], [96, 116, 58], [124, 140, 70], [150, 158, 84]], PUDDLE = [[84, 98, 106], [108, 124, 130], [142, 158, 160], [178, 192, 190]], DIRTY = [[88, 74, 62], [112, 94, 76], [138, 116, 92], [164, 142, 114]];
  function rail(u, v, ix, iy) { const off = Math.abs(v); return Math.abs(off - .8) < .14 ? rampOf(IRON)[4] : off < 1.4 && ((u + 90) * 1.05 % 1) < .42 ? rampOf(WOOD)[hash(Math.floor((u + 90) * 1.05), 7) > .5 ? 1 : 2] : 0; }
  function bridgeGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const u = toU(x, y), v = toV(x, y), fine = hash(ix, iy), off = shore(u, v), sand = isle(u, v), rough = (noise(x * 1.2, y * 1.2) - .5) * 1.1;
    if (off < 0) {
      if (sand < 0) { // a bank of sand with wet edges and some reeds on its back
        kinds[i] = KIND_BANK; const pit = hole(PITS, x, y, ix, iy); if (pit) return pit;
        if (distanceTo(PATHS, x, y) > 1.6 && sand < -.3 && noise(x * .7, y * .7) > .54) { kinds[i] = KIND_GRASS; return grassOf(x, y, fine); }
        return toneOf(SANDY, (sand > -.12 ? .02 : .34) + noise(x * 1.7, y * 1.7) * .5 + (Math.sin(v * 3 + noise(x, y) * 4) > .8 ? -.16 : 0), ix, iy);
      }
      kinds[i] = KIND_WATER;
      const pier = Math.hypot(Math.max(0, Math.abs(v) - 3), Math.abs(Math.abs(u) - 3.6)) < .9, silt = noise(u * .55 + 4, v * .16), foam = Math.abs(v) < 5.4 && noise(u * 1.4, v * .7) > .66;
      return foam ? toneOf(BROWN, .72 + fine * .25, ix, iy) : toneOf(BROWN, .1 + Math.max(0, 1 + off / 2.6) * .4 + Math.max(0, .35 - sand) * .9 + (silt - .5) * .6 + (pier ? .3 : 0), ix, iy);
    }
    const bank = Math.abs(v), low = off < 1.1 + noise(x * 1.5, y * 1.5) * .9;
    if (bank < 3.9 && off > .2) { // the embankment: ballast on top, a dark slope towards the viewer and a pale one behind
      kinds[i] = KIND_ROAD;
      if (bank < 2.5 + rough * .2) return rail(u, v, ix, iy) || toneOf(GRAVEL, .42 + (fine - .5) * .62 + (noise(x, y) - .5) * .4, ix, iy);
      kinds[i] = KIND_BANK; return v > 0 ? toneOf(MUD, .06 + noise(u * 2.4, v * .8) * .4, ix, iy) : toneOf(WETGRASS, .55 + noise(u * 2, v) * .4, ix, iy);
    }
    const pit = hole(PITS, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; const d = far(PITS, x, y); return d < -.75 ? toneOf(PUDDLE, .3 + noise(x * 2, y * 2) * .4, ix, iy) : pit; } // full of rain
    if (low) { kinds[i] = KIND_BANK; return toneOf(MUD, .1 + noise(x * 2.6, y * 2.6) * .55, ix, iy); }
    const way = distanceTo(ROADS, x, y) + rough, yard = far(YARDS, x, y) + rough * 1.8;
    if (way < 1.4 || yard < 0) {
      kinds[i] = KIND_ROAD;
      if (noise(x * .8 + 20, y * .8) > .69) return toneOf(PUDDLE, .2 + noise(x * 2.2, y * 1.1) * .7, ix, iy);
      return toneOf(DIRTY, .28 + noise(x * 1.6, y * 1.6) * .5 - (yard > 0 && Math.abs(way - .7) < .2 ? .28 : 0) + (fine > .96 ? .25 : 0), ix, iy);
    }
    if (distanceTo(PATHS, x, y) + rough * .6 < .55) { kinds[i] = KIND_BANK; return toneOf(DIRTY, .2 + noise(x * 2, y * 2) * .4, ix, iy); }
    if (noise(x * .33 + 7, y * .33) > .67) { kinds[i] = KIND_BANK; return toneOf(MUD, .2 + noise(x * 1.8, y * 1.8) * .6, ix, iy); }
    kinds[i] = KIND_GRASS; return fine > .985 ? rgb(...(hash(iy, ix) > .5 ? [206, 198, 170] : [176, 150, 92])) : grassOf(x, y, fine);
  }
  const grassOf = (x, y, fine) => frontKit.grassAt(WETGRASS, x, y, fine);

  /* ---------- the broken bridge: what stands on it ---------- */
  const iron = () => IRON, rust = () => RUSTY, wood = () => WOOD, SLEEPER = [104, 82, 68], PIER = [138, 132, 126], wet1 = (u, z) => z < .22 + noise(u * 3, 5) * .2 ? rampOf([88, 84, 74])[1] : masonry(u, z * 1.2, 2, PIER); // stone, dark where the water reaches
  const around = (u0, v0, u1, v1, pad = 0) => { const q = [T(u0, v0), T(u1, v0), T(u0, v1), T(u1, v1)]; return [Math.min(...q.map(p => p[0])) - pad, Math.min(...q.map(p => p[1])) - pad, Math.max(...q.map(p => p[0])) + pad, Math.max(...q.map(p => p[1])) + pad]; };
  function lie(u0, v0, u1, v1, value, strength, also) { // block() for what stands askew: every cell whose middle lies in it
    const [x0, y0, x1, y1] = around(u0, v0, u1, v1, .5), out = [], a = Math.min(u0, u1), b = Math.max(u0, u1), c = Math.min(v0, v1), d = Math.max(v0, v1);
    for (let j = cellOf(y0); j <= cellOf(y1); j++) for (let i = cellOf(x0); i <= cellOf(x1); i++) { const x = NAV0 + (i + .5) * CELL, y = NAV0 + (j + .5) * CELL, u = toU(x, y), v = toV(x, y); if (u < a || u > b || v < c || v > d || also && !also(u, v)) continue; out.push(j * NAV + i); if (value !== null) block(x, y, x, y, value, strength); }
    return out;
  }
  function plate(u0, u1, v0, v1, z0, z1, c, paint) { // a box that faces the viewer: one side and its top. paint(u, z) may give the side other colours
    for (let u = u0; u <= u1; u += .045) { for (let z = z0; z <= z1; z += STEP) plot(...T3(u, v1, z), paint?.(u, z) || rampOf(c)[2]); for (let v = v0; v <= v1; v += .045) plot(...T3(u, v, z1), rampOf(c)[v > v1 - .08 ? 4 : 3]); }
  }
  const shade = (u0, u1, v, z, r) => { for (let u = u0; u <= u1; u += .4) castShadow(...T3(u, v, z), r); };
  function truss(u0, u1, v, z0, z1, high0, high1, k, c = RUSTY) { // a girder of bars from u0 to u1; z: its lower edge, high: how high it is at either end
    const at = (t, up) => T3(lerp(u0, u1, t), v, lerp(z0, z1, t) + up * lerp(high0, high1, t)), n = Math.max(2, Math.round(Math.abs(u1 - u0) / 1.5)), tone = q => () => hash(q, k) > .7 ? [120, 92, 80] : c;
    bar(at(0, 0), at(1, 0), .13, tone(1)); bar(at(0, 1), at(1, 1), .13, tone(2));
    for (let q = 0; q <= n; q++) { bar(at(q / n, 0), at(q / n, 1), .085, tone(q + 3)); if (q < n) bar(at(q / n, q % 2), at((q + 1) / n, 1 - q % 2), .07, tone(q + 9)); }
  }
  function placeWreck() {
    both(s => { // what still stands at either end: an abutment of stone and the first span, torn off over the water
      const b = (u0, v0, u1, v1) => [Math.min(u0 * s, u1 * s), v0, Math.max(u0 * s, u1 * s), v1];
      still(around(6.4 * s, -3.6, 9.4 * s, 3.8, .6), 2, () => { const [u0, , u1] = b(6.6, 0, 9, 0); for (const [v0, v1] of [[-3.7, -3], [3, 3.7]]) { plate(u0, u1, v0, v1, 0, 1.15, PIER, wet1); lie(u0, v0, u1, v1, 1, 2); shade(u0, u1, (v0 + v1) / 2, .8, .5); } });
      for (const v of [-2.75, 2.75]) still(around(5 * s, v - .4, 13.4 * s, v + .4, .5), 5.4, () => { truss(13.2 * s, 7.6 * s, v, .5, .5, 3.4, 3.4, 5 + s); truss(7.6 * s, 5 * s, v, .5, -.5, 3.4, 1.3 + (v > 0 ? 0 : .8), 9 + s); bar(T3(7.6 * s, v, 3.9), T3(6.2 * s, v + .3, 4.5 - (v > 0 ? 1.2 : 0)), .11, rust); bar(T3(7 * s, v, 1.6), T3(5.6 * s, v - .5, 2.7), .07, iron); lie(5 * s, v - .3, 13.2 * s, v + .3, 1, 2); });
      still(around(7 * s, -3.4, 14 * s, 3.4, .5), 6.6, () => { for (const u of [13.2, 10.4]) { bar(T3(u * s, -2.75, 3.9), T3(u * s, 2.75, 3.9), .1, rust); bar(T3(u * s, -2.75, 3.9), T3((u - 2.6) * s, 2.75, 3.9), .06, rust); } });
    });
    for (const s of [-1, 1]) still(around(3.6 * s - 1.1, -4, 3.6 * s + 1.1, 4.4, .4), 2.4, () => { // the two piers it fell from
      for (const [v0, v1] of [[-4, -2.9], [2.9, 4]]) { plate(3.6 * s - .85, 3.6 * s + .85, v0, v1, 0, .7 + (v0 < 0 ? .5 : 0), PIER, wet1); lie(3.6 * s - .8, v0, 3.6 * s + .8, v1, 1, 2); shade(3.6 * s - .7, 3.6 * s + .7, (v0 + v1) / 2, .6, .6); }
      for (let n = 0; n < 9; n++) { const u = 3.6 * s + (hash(n, 5) - .5) * 2.6, v = (n % 2 ? 1 : -1) * (3.4 + hash(n, 7) * 1.1); sphere(...T3(u, v, .1), .22 + hash(n, 8) * .2, STONE, 'rough'); }
    });
    still(around(-7.4, -3.2, 7.4, 3.2, .4), 3.4, () => { // the fallen spans: plates and sleepers a hand above the water, and the bent girders beside them
      const PARTS = [[-7.6, -3.3, .1, -.09, 1.15, 0], [-2.5, 2.6, 0, .16, .3, .12], [3.4, 7.6, -.15, .1, 0, 1.15]]; // from, to, how far askew it begins and turns, and how high it lies at either end
      for (const [u0, u1, off, turn, z0, z1] of PARTS) for (let u = u0; u <= u1; u += .045) for (let w = -2.35; w <= 2.35; w += .045) {
        const t = (u - u0) / (u1 - u0), torn = Math.min(u - u0, u1 - u) + (noise(w * 1.7 + u0, 3) - .7) * 1.3 < 0 && Math.abs(u) < 7; if (torn || noise(u * .9 + 3, w * 1.2 + 5) > .7) continue;
        const z = lerp(z0, z1, t) + .06, v = w + off + turn * (u - (u0 + u1) / 2), sleeper = ((u + 40) * 1.05 % 1) < .46, c = Math.abs(Math.abs(w) - .8) < .13 ? rampOf(IRON)[4] : Math.abs(w) > 2.1 ? rampOf(RUSTY)[3] : sleeper ? rampOf(SLEEPER)[1 + (hash(Math.floor((u + 40) * 1.05), 3) > .5)] : noise(u * 1.3, w * 1.3) > .52 ? rampOf(RUSTY)[1] : rampOf(IRON)[1];
        plot(...T3(u, v, z), c); if (w > 2.3) for (let q = .06; q < Math.min(z, .5); q += STEP) plot(...T3(u, v, z - q), rampOf(RUSTY)[1]);
      }
      truss(-7.2, -3.4, -2.8, .6, -.2, 2, 1.5, 21); truss(3.3, 7.2, -2.7, -.3, .6, 1.4, 2.1, 23); truss(-3.4, 1.8, -3.3, -1, .9, 1.5, 2.1, 25); // the far side stands higher than the near one, which must not hide the men
      truss(-7, -3.6, 2.9, .2, -.7, .8, 1, 27); truss(3.5, 7, 2.8, -.8, .2, 1, .8, 29); truss(-1.8, 2.4, 3.1, -.9, -.4, 1, 1.1, 31);
      for (const [u, v, a, l] of [[-5.4, -1.2, .4, 1.4], [4.6, 1.4, 2.7, 1.3], [-2.4, 1.6, .2, 1.1], [2.2, -1.7, 2.9, 1.2], [5.8, -.9, .9, 1]]) bar(T3(u - Math.cos(a) * l, v - Math.sin(a) * l * .5, .15), T3(u + Math.cos(a) * l, v + Math.sin(a) * l * .5, .9), .1, rust);
      lie(-7.6, -3, 7.6, 3, 0, 1); lie(-7.4, -3.1, 7.4, -2.6, 0, 2); lie(-7.4, 2.6, 7.4, 3.1, 0, 2); for (const s of [-1, 1]) { lie(5 * s - .6, -.9 * s - .6, 5 * s + .6, -.9 * s + .6, 0, 2); lie(2.3 * s - .5, 1.6 * s - .5, 2.3 * s + .5, 1.6 * s + .5, 0, 2); }
    });
  }
  function pontoon(sv, su) { // from one bank to the sandbank: boats with a road of planks across them
    const v = ISLE * sv, u0 = 3.9 * su, u1 = 12 * su, a = Math.min(u0, u1), b = Math.max(u0, u1), k = sv + su * 3 + 7;
    thing('pontoon', around(u0, v - 3.4, u1, v + 3.6, .3), 1.6, stage => {
      const over = u => deck(u, v) || deck(u - .5, v) || deck(u + .5, v), spots = []; for (let u = a; u <= b; u += .05) if (over(u)) spots.push(u); if (!spots.length) return;
      const lo = spots[0], hi = spots[spots.length - 1], broken = u => stage && Math.abs(u - (lo + hi) / 2) < (hi - lo) * .3;
      for (let u = lo + 1; u < hi - .4; u += 1.7) { // the boats, bow and stern
        const lost = broken(u), turn = lost ? (hash(u * 3 | 0, k) - .5) * 1.6 : 0; if (lost && hash(u * 5 | 0, k) > .62) continue;
        for (let q = -3; q <= 3.1; q += .05) { const w = .55 * Math.sqrt(Math.max(0, 1 - (q / 3.1) ** 2)) + .05; for (let e = -w; e <= w; e += .05) { const rim = Math.abs(e) > w - .12; plot(...T3(u + e + turn * q * .3, v + q, lost ? .02 : rim ? .14 : .06), rampOf(rim ? [128, 106, 82] : [92, 78, 68])[rim ? 3 : 1]); } }
      }
      for (const u of spots) for (let w = -DECK + .1; w <= DECK - .1; w += .045) {
        if (broken(u) && (noise(u * 1.4 + k, w * 1.1) < .66 || Math.abs(u - (lo + hi) / 2) < .9)) continue;
        const n = Math.floor((u + 40) * 2.7), seam = (u + 40) * 2.7 % 1 < .16, kerb = Math.abs(w) > DECK - .34; plot(...T3(u, v + w, kerb ? .22 : .12), kerb ? rampOf(WOOD)[4] : rampOf(hash(n, k) > .5 ? [150, 122, 90] : [136, 110, 82])[seam ? 1 : hash(n, k + 1) > .7 ? 4 : 3]);
      }
      for (const e of [lo - .2, hi + .2]) for (const w of [-DECK, DECK]) { bar(T3(e, v + w, 0), T3(e, v + w, .95), .09, wood); } if (!stage) for (const w of [-DECK, DECK]) for (let u = lo; u < hi; u += .05) plot(...T3(u, v + w, .8 - Math.sin((u - lo) / (hi - lo) * 3.14) * .3), rampOf(SLEEPER)[1]);
      if (stage) for (let n = 0; n < 9; n++) { const u = lerp(lo, hi, .2 + hash(n, k) * .6), w = v + (hash(n, k + 1) - .5) * 6, t = hash(n, k + 2) * 3; bar(T3(u - Math.cos(t) * .6, w - Math.sin(t) * .6, .04), T3(u + Math.cos(t) * .6, w + Math.sin(t) * .6, .04), .07, () => [150, 122, 90]); }
      if (stage) lie(a, v - DECK - .3, b, v + DECK + .3, 0, 0, (u, w) => shore(u, w) < .3 && isle(u, w) > -.05);
    }, { core: around((u0 + u1) / 2 - 1.6, v - 1, (u0 + u1) / 2 + 1.6, v + 1) });
    LANDLAW.pontoon.span(things[things.length - 1], ...T((u0 + u1) / 2, v), lie(a, v - DECK - .3, b, v + DECK + .3, null, 0, (u, w) => shore(u, w) < .3 && isle(u, w) > -.05));
  }
  function sleepers(u, v, k, n = 4) { // a stack of them, crosswise
    soft('log', around(u - 1.6, v - 1, u + 1.6, v + 1, .4), 1.9, stage => {
      if (stage) { const [x, y] = T(u, v); return flattened(x - 1, y - .5, x + 1, y + .5, k, SLEEPER, WOOD); }
      for (let z = 0; z < n; z++) if (z % 2) plate(u - 1.35, u + 1.35, v - .7, v + .7, z * .3 + .02, z * .3 + .28, SLEEPER, () => 0); else for (let q = 0; q < 5; q++) { const a = u - 1.25 + q * .56; plate(a, a + .34, v - .8, v + .8, z * .3 + .02, z * .3 + .3, hash(q, z + k) > .5 ? SLEEPER : [122, 98, 78]); }
      shade(u - 1.2, u + 1.2, v, .7, .8); lie(u - 1.35, v - .75, u + 1.35, v + .75, 1, 1);
    });
  }
  function railPile(u, v, k) { soft('log', around(u - 2.4, v - .8, u + 2.4, v + .8, .3), 1, stage => { for (let n = 0; n < (stage ? 3 : 7); n++) bar(T3(u - 2.2, v - .5 + (n % 4) * .3 + (n > 3 ? .12 : 0), .24 + (n > 3 ? .24 : 0)), T3(u + 2.2, v - .5 + (n % 4) * .3 + (n > 3 ? .12 : 0) + (stage ? hash(n, k) : 0), .24 + (n > 3 ? .24 : 0)), .09, n % 3 ? iron : rust); if (!stage) lie(u - 2.1, v - .5, u + 2.1, v + .5, 1, 1); }); }
  function goods(u, v, k, coal) { // a wagon left on the line
    still(around(u - 3.2, v - 1.3, u + 3.2, v + 1.4, .3), coal ? 2.8 : 3.8, () => {
      const c = [[142, 84, 66], [96, 108, 100], [118, 96, 72]][k % 3];
      for (const a of [-2.3, -1.4, 1.4, 2.3]) for (let r = 0; r < 6.283; r += .05) for (let q = .05; q < .42; q += .06) plot(...T3(u + a + Math.cos(r) * q, v + .95, .42 + Math.sin(r) * q), rampOf(DARK)[q > .32 ? 3 : 1]);
      plate(u - 3, u + 3, v - .9, v + 1, .62, .9, IRON); plate(u - 2.85, u + 2.85, v - 1, v + 1.05, .9, coal ? 1.7 : 2.9, c, (a, z) => { const w = a - u; return !coal && Math.abs(w) < .75 && z < 2.7 ? rampOf(c)[Math.abs(w) > .66 || z > 2.62 ? 0 : 1] : Math.abs(((w + 9) * 1.6) % 1) < .1 ? rampOf(c)[1] : z > (coal ? 1.6 : 2.78) ? rampOf(c)[4] : 0; });
      if (coal) for (let q = 0; q < 90; q++) sphere(...T3(u + (hash(q, k) - .5) * 5.2, v + (hash(q, k + 1) - .5) * 1.6, 1.7 + hash(q, k + 2) * .3), .2, [54, 50, 58], 'rough'); else for (let a = -2.95; a <= 2.95; a += .045) for (let w = -1.05; w <= 1.1; w += .045) plot(...T3(u + a, v + w, 2.9 + .3 * (1 - w * w / 1.2)), rampOf([118, 116, 118])[w > .3 ? 2 : 3]);
      for (const e of [-3.1, 3.1]) bar(T3(u + e, v + .4, .8), T3(u + e * 1.05, v + .4, .8), .12, iron); shade(u - 2.8, u + 2.8, v, 1.4, 1); lie(u - 3, v - .95, u + 3, v + .95, 2, 2);
    });
  }
  function kiln(x, y) { // a round brick oven, its mouth black with soot
    still(boxOf(x, y, 2.7), 4.4, () => {
      for (let a = -.9; a < 2.5; a += .02) for (let z = 0; z <= 1.6; z += STEP) plot(x + Math.cos(a) * 2, y + Math.sin(a) * 2, z, masonry(a * 2, z, a > 1 ? 3 : 2, BRICK));
      for (let b = 0; b < 1.571; b += .03) for (let a = -1.4; a < 3; a += .03 / Math.max(.2, Math.cos(b))) plot(x + Math.cos(a) * 2 * Math.cos(b), y + Math.sin(a) * 2 * Math.cos(b), 1.6 + Math.sin(b) * 1.7, masonry(a * 2, b * 2, a > .9 ? 3 : 2, OLDBRICK)); capsule([x, y, 3.2], [x, y, 3.9], .34, .28, () => BRICK, 'rough');
      for (const z of [.5, 1.4]) for (let a = -.9; a < 2.5; a += .02) plot(x + Math.cos(a) * 2.04, y + Math.sin(a) * 2.04, z, rampOf(IRON)[2]);
      for (let e = -.55; e <= .55; e += .04) for (let z = 0; z < 1.1 * Math.sqrt(1 - (e / .6) ** 2); z += STEP) { const a = .785 + e / 2; plot(x + Math.cos(a) * 2.07, y + Math.sin(a) * 2.07, z, rampOf(DARK)[z < .3 && Math.abs(e) < .4 ? 1 : 0]); }
      for (let z = .3; z < 3; z += .4) castShadow(x, y, z, 1.9 * (z > 1.6 ? .7 : 1)); solid(x - 1.7, y - 1.7, x + 1.7, y + 1.7, 2);
    });
  }
  function cistern(x, y) { // the water tower of the engines: a tank of iron on a round base of brick, with its spout
    still(boxOf(x, y, 2.7), 8.6, () => {
      for (let a = -.9; a < 2.5; a += .02) for (let z = 0; z <= 4.4; z += STEP) plot(x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, z, masonry(a * 1.7, z, a > 1 ? 3 : 2, BRICK));
      opening('y', x, y + 1.66, 0, 1.6, .42); opening('y', x - .1, y + 1.66, 2.6, 3.4, .28); opening('x', y, x + 1.66, 2.4, 3.2, .28);
      capsule([x, y, 4.6], [x, y, 6.4], 2.05, 2.05, z => z * 1.7 % 1 < .14 ? RUSTY : [112, 122, 118], 'rough'); for (let q = 0; q <= 1; q += .02) for (let a = 0; a < 6.283; a += .02) plot(x + Math.cos(a) * 2.2 * q, y + Math.sin(a) * 2.2 * q, 6.8 + 1.1 * (1 - q), rampOf(SLATE)[Math.cos(a - 1.9) > .2 ? 3 : 1]);
      bar([x + 1.4, y + 1.4, 4.1], [x + 2.3, y + 2.3, 3.7], .13, iron); bar([x + 2.3, y + 2.3, 3.7], [x + 2.3, y + 2.3, 2.6], .1, rust); for (let z = .4; z < 7; z += .4) castShadow(x, y, z, z > 4.4 ? 2 : 1.6); solid(x - 1.7, y - 1.7, x + 1.7, y + 1.7, 2);
    });
  }
  function signal(u, v, red) { still(around(u - .9, v - .5, u + .9, v + .5, .2), 5.6, () => { bar(T3(u, v, 0), T3(u, v, 4.9), .1, () => [206, 202, 190]); plate(u - .02, u + 1.15, v, v + .08, red ? 4.3 : 3.9, red ? 4.62 : 4.2, [204, 66, 50], a => a > u + .72 && a < u + .9 ? rampOf([232, 226, 210])[3] : 0); bar(T3(u - .3, v, 4.2), T3(u - .3, v, 4.5), .12, () => red ? [240, 90, 60] : [120, 200, 120]); lie(u - .3, v - .3, u + .3, v + .3, 1, 1); }); }
  function brickPile(u, v, k) { soft('crate', around(u - .8, v - .6, u + .8, v + .6, .5), 1.6, stage => { const [x, y] = T(u, v); if (stage) return flattened(x - .5, y - .4, x + .5, y + .4, k, BRICK, OLDBRICK); plate(u - .75, u + .75, v - .5, v + .5, 0, 1.05, k % 2 ? BRICK : OLDBRICK, (a, z) => rampOf(k % 2 ? BRICK : OLDBRICK)[(z * 6 % 1 < .2 || (a * 3 + Math.floor(z * 6) * .5 + 90) % 1 < .12) ? 1 : 3]); shade(u - .6, u + .6, v, .7, .5); lie(u - .8, v - .55, u + .8, v + .55, 1, 1); }); }
  function reeds(u, v, k) { still(around(u - 1.4, v - .8, u + 1.4, v + .8, .3), 1.9, () => { for (let n = 0; n < 60; n++) { const a = u + (hash(n, k) - .5) * 2.6, b = v + (hash(n, k + 1) - .5) * 1.4, high = .7 + hash(n, k + 2) * .9, lean = (hash(n, k + 3) - .4) * .5; for (let z = 0; z < high; z += .07) plot(...T3(a + lean * z * z * .4, b, z), rampOf([[118, 124, 62], [146, 138, 78], [92, 108, 58]][n % 3])[z > high * .6 ? 4 : z > high * .25 ? 2 : 1]); if (n % 7 === 0) bar(T3(a + lean * high * high * .4, b, high), T3(a + lean * high * high * .4, b, high + .22), .07, () => [116, 80, 56]); } }); }
  function rowboat(u, v, k) { still(around(u - 1.6, v - .8, u + 1.6, v + .8, .3), 1, () => { for (let q = -1.4; q <= 1.4; q += .035) { const w = .52 * (1 - Math.abs(q / 1.45) ** 2.4); for (let e = -w; e <= w; e += .035) plot(...T3(u + q, v + e, .08), rampOf([116, 92, 72])[1]); for (const e of [-w, w]) for (let z = .08; z < .42; z += .04) plot(...T3(u + q, v + e, z), rampOf(k % 2 ? [92, 118, 122] : [156, 92, 70])[e > 0 ? z > .36 ? 4 : 2 : 1]); } for (const q of [-.6, .3]) plate(u + q - .1, u + q + .12, v - .42, v + .42, .26, .32, WOOD); }); }
  const lot = (u, v, a, b) => { const [x, y] = T(u, v); return [x - a, y - b, x + a, y + b]; }; // a plot for a house
  function placeBridge() {
    placeWreck();
    for (const sv of [-1, 1]) for (const su of [-1, 1]) pontoon(sv, su);
    kiln(...T(14.4, 17)); cistern(...T(-14.4, -17));
    fairHomes([[lot(25.4, -14.2, 2.1, 1.9), [3.4, 5.2], [SLATE, TILE], [WOOD, BRICK]], [lot(22.4, 22.6, 2.2, 1.9), [3.4, 3.4], [TILE, SLATE], [BRICK, STONE]], [lot(25, 13.8, 1.8, 1.8), [3.4, 3.4], [HAY, TILE], [PLASTER, WOOD]]]);
    both(s => {
      const k = s > 0 ? 0 : 1, S = (f, u, v, ...more) => f(u * s, v * s, ...more), P = (f, u, v, ...more) => f(...T(u * s, v * s), ...more);
      S(goods, 26.2, 0, k + 1, s > 0); S(goods, 33.4, 0, k, s < 0); S(signal, 17.4, 3.4, s > 0); S(signal, 22, -3.4, s < 0);
      S(sleepers, 16.6, -18.4, 3 + k); S(sleepers, 20.6, -19.2, 5 + k, 5); S(sleepers, 23.4, -11.4, 7 + k, 3); S(sleepers, 18.4, -10.4, 9 + k); S(sleepers, 11.4, 5.6, 11 + k, 3); S(sleepers, 21.4, 10.6, 13 + k);
      S(railPile, 17.6, -12.8, 3 + k); S(railPile, 24.6, 4.6, 5 + k);
      S(brickPile, 13.2, 21, 1 + k); S(brickPile, 20.6, 19.4, 2 + k); S(brickPile, 19.6, 24, 4 + k); S(brickPile, 11.6, 14.6, 5 + k); S(brickPile, 3.6, 20, 7 + k); S(brickPile, -2.6, 26.2, 8 + k);
      for (const [u, v] of [[7.4, 6.4], [-6.6, 8.6], [8, -13.4], [-7, 13.6], [7.4, 11.4], [4.4, 28.4], [-3.6, 30.4], [-4.4, 18.4], [9.8, 30]]) S(reeds, u, v, Math.round(u * 7 + v * 3) + k); S(rowboat, 5.4, 9.4, k); S(rowboat, -4.4, 32.6, 1 + k);
      P(cart, 27.6, 9.4, true, 'bundles', 4 + k); P(barrels, 22.6, -16.8, k); P(barrels, 12.6, -7.4, 3 + k); P(barrels, 29.6, 1.8, 5 + k);
    });
    bags([[...T(12.6, -3.6), false, 4, 1], [...T(11.4, 3.4), true, 4, -1], [...T(4.4, 25.4), false, 3, 1], [...T(-3.4, 21), false, 3, -1], [...T(13.4, 26), true, 4, 1], [...T(14.4, -21), false, 4, 1], [...T(19.6, -7), false, 4, 1], [...T(15.6, 11.8), true, 4, 1]]);
    mapKit.tents([lot(37.4, 1.6, 1.5, 1.5)]);
    fairPlant([[30.6, -9.4], [12.2, -11.4], [27.4, 17.4], [12.4, 9], [24.4, -19.4], [16.4, -26.4], [11.4, -31.4], [31.6, -12.8], [9.6, 33.6], [28.6, -3.8]].map(([u, v]) => T(u, v)));
  }
  MAPS.push({ ...none, name: '끊어진 철교', about: '가운데가 내려앉은 철교와 두 곳의 부교로 흙탕물을 건너는 강변', hint: '보병은 무너진 철교를 천천히 넘을 수 있고, 차량은 부교로만 건넙니다. 부교는 포탄에 끊어지고 1분쯤 뒤에 다시 놓입니다', ground: bridgeGround, place: placeBridge, craters: PITS, turf: .14, grass: WETGRASS, wet: river, bridge: (x, y) => { const u = toU(x, y), v = toV(x, y); return deck(u, v) || wreckAt(u, v) && shore(u, v) < 0; }, flow: (x, y) => river(x, y) ? [.8, .8] : [0, 0], pontoon: (x, y) => { const u = toU(x, y), v = toV(x, y); return Math.abs(v) < WRECK + .4 && Math.abs(u) < 7.4; }, song: 8, roof: '#8a5a48',
    bases: [T(33, 5), T(-33, -5)], front: slant(...T(33, 5)), points: points(flags) });
}
// Battlefields of the German story, first half: men who win and still fall back through what they have broken. The second half is in maps-german2.js.
//   the street in ruins     a bombed town. Vehicles have a few cleared streets; men climb over the brick, slowly, and are hard to see in it, and every house that comes down leaves more of it (`rubble`)
//   the concrete wall       dragon's teeth, a ditch and casemates right through a village of hedges. Vehicles pass at the gates, or where shells have blown a gap (`teeth`)
// The rule of each stands before its map, as an entry of LANDLAW (terrain-story.js). Everything is turned through the middle: (x, y) also stands at (-x, -y).
const germanKit = {}; // what both files share
{
  const { still, soft, turned, twice, distanceTo } = storyKit, { IRON, SOOT, RUSTY } = frontKit;
  const both = f => { f(1); f(-1); };
  const twin = (x, y, k, o) => (noise(x * k + o, y * k + o) + noise(o - x * k, o - y * k)) / 2; // rough, and the same after half a turn
  const sharp = (x, y, k, o) => clamp((twin(x, y, k, o) - .5) * 1.7 + .5, 0, 1); // the same with its full range again
  const path = (...spots) => spots.slice(1).map((p, k) => [...spots[k], ...p]);
  const ways = (...list) => { const half = list.flatMap(spots => path(...spots)); return [...half, ...half.map(l => l.map(v => -v))]; };
  const bar = (a, b, r, c, end = r) => { capsule(a, b, r, end, c, 'solid'); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .5); for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), r + .06); };
  function cellsIn([x0, y0, x1, y1], put) { // put(x, y) for the middle of every cell: the same cells for a thing and its twin
    for (let j = cellOf(y0); j <= cellOf(y1); j++) for (let i = cellOf(x0); i <= cellOf(x1); i++) put(NAV0 + (i + .5) * CELL, NAV0 + (j + .5) * CELL);
  }
  const nudge = (list, n = 2) => list.map(v => v.map((q, k) => typeof q === 'number' && k < n ? q + .04 : q)); // off the edges of the cells, so that a thing and its twin cover the same ones
  const cell = (x, y, value, strength) => block(x, y, x, y, value, strength);
  const onScreen = (p, left, top, rim = 30) => p.sx > left - rim && p.sy > top - rim && p.sx < left + VW + rim && p.sy < top + VH + rim;
  const spared = t => { // a thing with oil: true can be shot at on order, like a tank of oil. These are not oil, so nothing blows up: called from broke()
    if (!battle.oil) return;
    const c = middle(t); battle.oil = battle.oil.filter(q => q.done || q.x !== c.x || q.y !== c.y);
  };
  function lined(kind, list, size) { // hedges and fences in short pieces like rows() in maps.js, but a piece and its twin cover the same cells
    for (const [n, [x0, y0, x1, y1]] of list.entries()) {
      const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / size));
      for (let k = 0; k < count; k++) both(s => {
        const a = lerp(x0, x1, k / count) + .04, b = lerp(y0, y1, k / count) + .04, c = lerp(x0, x1, (k + 1) / count) + .04, d = lerp(y0, y1, (k + 1) / count) + .04, seed = n * 31 + k * 7;
        soft(kind, [Math.min(a * s, c * s) - 1, Math.min(b * s, d * s) - 1, Math.max(a * s, c * s) + 1, Math.max(b * s, d * s) + 1], 2.4, stage => {
          if (stage) return flattened(a * s, b * s, c * s, d * s, seed, kind === 'hedge' ? LEAF_DEEP : WOOD, kind === 'hedge' ? LEAF_MID : WOOD);
          if (kind === 'hedge') for (let q = 0, all = Math.ceil(size * 5); q <= all; q++) {
            const x = (lerp(a, c, q / all) + (hash(q, seed) - .5) * .9) * s, y = (lerp(b, d, q / all) + (hash(q, seed + 1) - .5) * .9) * s, high = .25 + hash(q, seed + 3) * 1.15, r = .28 + hash(q, seed + 2) * .3, tone = hash(q, seed + 4) + high * .3;
            sphere(x, y, high, r, tone > 1 ? LEAF_SILVER : tone > .55 ? LEAF_MID : LEAF_DEEP, 'rough'); castShadow(x, y, high, r * 1.1); cell(x, y, 1, 1);
          } else for (let q = 0; q <= 2; q++) {
            const x = lerp(a, c, q / 2) * s, y = lerp(b, d, q / 2) * s, u = lerp(a, c, (q + 1) / 2) * s, v = lerp(b, d, (q + 1) / 2) * s; bar([x, y, 0], [x, y, 1.1 + hash(q, seed) * .15], .1, () => WOOD); if (q === 2) break;
            for (const z of [.5, .95]) if (hash(q, seed + z * 9) < .88) bar([x, y, z], [u, v, z + (hash(q, z + seed) - .5) * .14], .06, () => WOOD);
            for (let t = 0; t <= 1; t += .1) cell(lerp(x, u, t), lerp(y, v, t), 1, 1);
          }
        });
      });
    }
  }
  const planted = list => plant(twice(nudge(list))); // trees and their twins
  Object.assign(germanKit, { lined, planted, both, twin, sharp, path, ways, bar, cellsIn, cell, nudge, onScreen, spared });
  Object.assign(COVER_TONES, { heap: [[160, 92, 76], RUBBLE], teeth: [[166, 162, 152], [128, 124, 120], DARK] });

  /* ---------- the rule of the ruined streets ---------- */
  let brick = null; // 1: rubble that can be climbed
  LANDLAW.rubble = {
    rule: { pace: .7, near: 7, quiet: 3 }, // on top of the pace in mud, which the walking map also reckons with; how near an enemy finds men in it, and for how long they show after a shot
    lay() { brick = new Uint8Array(NAV * NAV); },
    cells() { // what lies there from the first, and what has come down since
      brick.fill(0);
      for (const t of things) if (t.kind === 'heap' || t.hp !== undefined && t.stage === 2) { const c = pictureOf(t).cells; for (let k = 0; k < c.length; k += 3) if (!c[k + 1] && !nav[c[k]]) brick[c[k]] = 1; }
      for (let c = 0; c < brick.length; c++) dug[c] = brick[c] * 2;
    },
    broke() {},
    pace: m => !m.vehicle && brick[cellAt(m.x, m.y)] ? LANDLAW.rubble.rule.pace : 1,
    hides(s, team) {
      const rule = LANDLAW.rubble.rule;
      if (armored(s) || s.inside || s.riding || s.state === 'retreat' || battle.time - (s.loud ?? -99) < rule.quiet) return false;
      return s.men.filter(m => brick[cellAt(m.x, m.y)]).length * 3 >= s.men.length * 2 && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < rule.near);
    },
    draw(left, top) { // water runs from the burst mains, and it still smokes here and there
      for (const [n, [x, y]] of (chart.mains || []).entries()) {
        const p = project(x, y, 0); if (!onScreen(p, left, top)) continue;
        for (let k = 0; k < 46; k++) { const t = STILL ? hash(k, n) : (clock * (1.1 + hash(k, 3) * .5) + hash(k, 4)) % 1, a = hash(k, 5) * 6.283, r = t * (3 + hash(k, 6) * 9), up = 13 * 4 * t * (1 - t) * (.5 + hash(k, 7) * .5) + 2 * (1 - t); dot(p.sx - left + Math.cos(a) * r, p.sy - top + Math.sin(a) * r * .5 - up, p.d + .6, SPRAY[k % 3]); }
      }
    },
    late(left, top) { if (!STILL) for (const [x, y] of chart.embers || []) if (shownAt(x, y) && onScreen(project(x, y, 0), left, top, 60)) thinSmoke(x, y, left, top); },
  };
  const SPRAY = [rgb(214, 232, 236), rgb(160, 196, 208), rgb(120, 162, 182)];
  function thinSmoke(x, y, left, top) {
    const g = project(x, y, .6);
    for (let n = 0; n < 26; n++) {
      const t = (battle.time * .22 + hash(n, 61 + x)) % 1; if (hash(n, 63) < t * .8) continue;
      const a = g.sx - left + (hash(n, 62) - .5) * (2 + t * 10) + t * 12, b = g.sy - top - t * 44, c = SMOKE[clamp(3 - Math.floor(t * 2.4), 1, 3)];
      dot(a, b, g.d + 4, c); dot(a + 1, b, g.d + 4, c); if (t > .2) { dot(a, b + 1, g.d + 4, c); dot(a + 1, b + 1, g.d + 4, c); }
    }
  }

  /* ---------- heaps of brick ---------- */
  const BRICK = [168, 96, 78], OLD = [138, 86, 78], LIME = [206, 190, 166], ASHEN = [112, 104, 106], CHAR = [70, 60, 62], PAPERS = [[126, 146, 138], [172, 140, 104], [150, 118, 124], [146, 150, 120]];
  const inShade = new Map(), dim = (c, k) => { const key = c.join() + k; if (!inShade.has(key)) inShade.set(key, c.map(v => v * k)); return inShade.get(key); };
  const speck = (k, seed) => { const v = hash(k, seed); return v > .86 ? LIME : v > .62 ? OLD : v > .55 ? CHAR : v > .42 ? RUBBLE : BRICK; };
  function heapPicture(high, [x0, y0, x1, y1], seed, n) { // high(x, y): how high the brick lies. A surface of small pieces, then loose ones, beams and bent iron
    for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) {
      const h = high(x, y); if (h <= .02) continue;
      const lit = clamp((high(x + .3, y - .1) - high(x - .3, y + .1)) * 1.7, -1.4, 1.4), piece = hash(Math.floor(x * 4.2 + y * .7), Math.floor(y * 4.6 - x * .5) + seed), c = piece > .9 ? LIME : piece > .78 ? RUBBLE : piece > .36 ? BRICK : piece > .1 ? OLD : ASHEN;
      plot(x, y, h, rampOf(c)[clamp(Math.floor(2.1 + lit + (hash(x * 11 | 0, y * 11 | 0) - .5) * 1.8), 0, 4)]);
    }
    for (let k = 0; k < n; k++) {
      const x = lerp(x0, x1, hash(k, seed)), y = lerp(y0, y1, hash(k, seed + 1)), h = high(x, y); if (h <= .04) continue;
      const r = .09 + hash(k, seed + 2) ** 2 * .3, lit = (high(x + .5, y - .2) - high(x - .5, y + .2)) + (high(x + .3, y + .3) - high(x - .3, y - .3)) * -.4; sphere(x, y, h + r * .3, r, dim(speck(k, seed + 3), lit > .5 ? 1.08 : lit > -.2 ? .92 : lit > -.8 ? .74 : .58), 'rough'); if (h < .5) castShadow(x, y, h + .1, r);
    }
    for (let k = 0; k < n / 16; k++) { // beams and rails stick out of it
      const x = lerp(x0, x1, .15 + hash(k, seed + 7) * .7), y = lerp(y0, y1, .15 + hash(k, seed + 8) * .7), h = high(x, y); if (h < .3) continue;
      const a = hash(k, seed + 9) * 6.28, l = .8 + hash(k, seed + 10) * 1.1, c = k % 3 === 2 ? RUSTY : k % 2 ? CHAR : WOOD;
      capsule([x - Math.cos(a) * l * .5, y - Math.sin(a) * l * .5, h * .8], [x + Math.cos(a) * l * .6, y + Math.sin(a) * l * .6, h + .25 + hash(k, seed + 11) * .7], .085, .07, () => c, 'solid');
    }
    for (let x = x0; x <= x1; x += .45) for (let y = y0; y <= y1; y += .45) { const h = high(x, y); if (h > .3) castShadow(x, y, h, .4); }
  }
  const moundAt = (cx, cy, rx, ry, peak, s, seed) => (x, y) => { // the heap round (cx, cy); its twin (s = -1) has the same outline
    const u = x * s, v = y * s, d = Math.hypot((u - cx) / rx, (v - cy) / ry) + (noise(u * .8 + seed, v * .8) - .5) * .7;
    return d >= 1 ? 0 : peak * Math.min(1, (1 - d) * 1.9) * (.65 + noise(u * 1.3, v * 1.3 + seed) * .7);
  };
  function heap(cx, cy, rx, ry, peak, seed, free) { // free(x, y): where nothing may lie
    both(s => {
      const at = moundAt(cx, cy, rx, ry, peak, s, seed), high = free ? (x, y) => free(x * s, y * s) ? 0 : at(x, y) : at, rect = [cx * s - rx * 1.4, cy * s - ry * 1.4, cx * s + rx * 1.4, cy * s + ry * 1.4];
      thing('heap', rect, peak * 1.6 + 1.4, () => {
        heapPicture(high, rect, seed + (s < 0 ? 40 : 0), Math.round(rx * ry * 34));
        cellsIn(rect, (x, y) => { const h = high(x, y); if (h > .1) cell(x, y, h > 1.45 ? 1 : 0, h > 1.1 ? 2 : 1); });
      });
    });
  }
  function downfall(rect, seed, wall, clear, s) { // what a house leaves: a mound where it stood that runs out into the street
    const [x0, y0, x1, y1] = rect, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 2.3, ry = (y1 - y0) / 2 + 2.3;
    const at = moundAt(cx * s, cy * s, rx, ry, 1.35, s, seed), high = (x, y) => clear(x * s, y * s) ? 0 : at(x, y), wide = [cx - rx * 1.3, cy - ry * 1.3, cx + rx * 1.3, cy + ry * 1.3];
    heapPicture(high, wide, seed, 240);
    for (const [a0, b0, a1, b1, z] of [[x0, y0 + .2, x0 + 1.9, y0 + .2, 2.7], [x0 + .2, y0, x0 + .2, y0 + 1.6, 2.3], [x1 - .8, y0 + .2, x1, y0 + .2, 1.5], [x1, y1 - 1, x1, y1, 1.1]]) // corners that are still upright
      for (let t = 0; t <= 1; t += .02) for (let z0 = 0, h = z * (.7 + noise(t * 4, seed) * .6); z0 <= h; z0 += STEP) plot(lerp(a0, a1, t), lerp(b0, b1, t), z0, masonry(a0 + b0 + t * 2, z0, b0 === b1 ? 3 : 2, z0 > h - .25 ? RUBBLE : wall));
    cellsIn(wide, (x, y) => { const h = high(x, y); if (h > .1) cell(x, y, 0, h > .8 ? 2 : 1); });
  }

  /* ---------- houses without roofs ---------- */
  function shellPicture([x0, y0, x1, y1], high, wall, seed, hurt) { // four storeys of front with the sky behind the windows. The far walls show their inside: wallpaper, floors torn off, a stove pipe
    const storey = 2.5, n = Math.max(2, Math.floor((x1 - x0) / 1.7)), m = Math.max(1, Math.floor((y1 - y0) / 2.2));
    const pane = (a, z, from, to, count) => { const t = (a - from) / (to - from) * count % 1, f = z % storey; return Math.abs(t - .5) * (to - from) / count < .4 && f > 1 && f < 2.1; };
    const jag = (a, k, most, least) => { const v = noise(a * .5 + seed, k + seed) * .6 + hash(Math.floor(a * 1.5), k + seed) * .4; return lerp(least, most, clamp(v * 1.5 - .25, 0, 1)) * (hurt ? .62 : 1); };
    const front = (a, z, h, base, from, to, count, c, put) => {
      if (pane(a, z, from, to, count)) return;
      const under = pane(a, z - .5, from, to, count) && noise(a * 2, z) > .35 ? 1 : 0, edge = z > h - .16; // soot over each window
      put(a, z, edge ? rampOf(c)[4] : z % storey > 2.42 && z % storey < 2.5 ? rampOf(c)[base + 1] : masonry(a, z, base - under, noise(a * .8 + seed, z * .8) > .62 ? BRICK : c));
    };
    for (let a = x0; a <= x1; a += STEP) { // the wall behind, seen from the room
      const h = jag(a, 1, high, high * .45), room = Math.floor((a - x0) / (x1 - x0) * Math.max(2, n / 2));
      for (let z = 0; z <= h; z += STEP) { if (pane(a, z, x0, x1, n)) continue; const f = Math.floor(z / storey); plot(a, y0 + .3, z, z > h - .14 || z % storey < .16 ? rampOf(LIME)[z % storey < .16 ? 1 : 4] : noise(a * 1.1, z * 1.1 + seed) > .6 ? masonry(a, z, 2, BRICK) : rampOf(PAPERS[(room * 3 + f + seed | 0) % 4])[(a * 3 % 1 + 1) % 1 < .3 ? 2 : 3]); }
    }
    for (let a = y0; a <= y1; a += STEP) { const h = jag(a, 2, high * .95, high * .35); for (let z = 0; z <= h; z += STEP) { if (pane(a, z, y0, y1, m)) continue; const f = Math.floor(z / storey); plot(x0 + .3, a, z, z > h - .14 || z % storey < .16 ? rampOf(LIME)[z % storey < .16 ? 1 : 3] : noise(a * 1.1 + 9, z * 1.1 + seed) > .6 ? masonry(a, z, 1, BRICK) : rampOf(PAPERS[(f * 2 + seed | 0) % 4])[2]); } }
    for (let f = 1; f * storey < high * .9; f++) for (let x = x0 + .3; x <= x1; x += .045) for (let y = y0 + .3; y <= y1; y += .045) { // what is left of the floors hangs from the back corner
      const d = (x - x0) / (x1 - x0) * .9 + (y - y0) / (y1 - y0) + (noise(x * 1.6, y * 1.6 + f) - .5) * .45; if (d < (hurt ? .35 : .62) - f * .05) plot(x, y, f * storey, rampOf(d > .55 - f * .05 ? CHAR : WOOD)[(y * 3 % 1 + 1) % 1 < .16 ? 1 : 3]);
    }
    for (let a = x0; a <= x1; a += STEP) { const mid = (a - x0) / (x1 - x0), h = jag(a, 3, high * (mid < .3 ? .72 : .42), 1.1); for (let z = 0; z <= h; z += STEP) front(a, z, h, 3, x0, x1, n, wall, (a, z, c) => { plot(a, y1, z, c); }); }
    for (let a = y0; a <= y1; a += STEP) { const mid = (a - y0) / (y1 - y0), h = jag(a, 4, high * (mid < .35 ? .8 : .45), 1.2); for (let z = 0; z <= h; z += STEP) front(a, z, h, 2, y0, y1, m, wall, (a, z, c) => { plot(x1, a, z, c); }); }
    const mound = (x, y) => { const e = Math.min(x - x0, x1 - x, y - y0, y1 - y); return e < .1 ? 0 : Math.min(1.2, e) * (.3 + noise(x * .9 + seed, y * .9) * 1.1); };
    heapPicture(mound, [x0 + .3, y0 + .3, x1 - .2, y1 - .2], seed + 5, 70);
    for (let k = 0; k < 34; k++) { const side = k % 2, x = side ? lerp(x0 - .3, x1 + .5, hash(k, seed)) : x1 + .15 + hash(k, 3) * 1.1, y = side ? y1 + .15 + hash(k, 4) * 1.1 : lerp(y0, y1 + .5, hash(k, seed)), r = .08 + hash(k, 5) * .24; sphere(x, y, r * .5, r, speck(k, seed), 'rough'); castShadow(x, y, r * .5, r); }
    for (const t of [.25, .6]) capsule([lerp(x0, x1, t), y0 + .5, high * .5], [lerp(x0, x1, t + .25), y1 - .4, .6], .12, .1, () => CHAR, 'solid');
    for (let x = x0; x <= x1; x += .4) for (const y of [y0, y1]) for (let z = .2; z < (y === y0 ? high * .7 : 2.4); z += .5) castShadow(x, y, z, .45);
    for (let y = y0; y <= y1; y += .4) for (const x of [x0, x1]) for (let z = .2; z < (x === x0 ? high * .6 : 2.6); z += .5) castShadow(x, y, z, .45);
    block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function putHouse(r, tall, name, hp, clear, s, wall, draw) { // draw(hurt) while it stands, then a mound; its picture needs more room than its walls
    building(r, tall + 4, hp, stage => stage < 2 ? draw(stage === 1) : downfall(r, Math.round(Math.abs((r[0] + r[2]) * 7 + (r[1] + r[3]) * 3)) % 60, wall, clear, s), name);
    const t = things[things.length - 1]; t.box = screenBox([r[0] - 3.4, r[1] - 3.4, r[2] + 3.4, r[3] + 3.4], tall + 4);
  }
  Object.assign(germanKit, { heap, heapPicture, moundAt, shellPicture, putHouse, BRICK, OLD, LIME, ASHEN, CHAR });
}
{
  const { offMap, hole, walls, bags, crates, tents, twice, still, soft, turned, points, distanceTo, rows, rock } = storyKit, { none, railAt, IRON, RUSTY, SOOT } = frontKit;
  const { both, twin, sharp, path, ways, bar, cellsIn, cell, nudge, heap, shellPicture, putHouse, BRICK, OLD, LIME, ASHEN, CHAR } = germanKit;
  const slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)]; // which way both sides look

  /* ---------- the street in ruins ---------- */
  const STREETS = ways([[25, -19], [13.4, -7.4], [0, 0]], [[25, -19], [22.6, -7], [20.6, 3], [15.5, 18.6], [4, 19.8], [-4, 21.6], [-14.6, 21.4], [-25, 19]], [[15.5, 18.6], [9.4, 15.4], [6.4, 9.4], [0, 0]]), LINE = ways([[36, -29], [25, -19], [13.4, -7.4], [0, 0]]);
  const townFlags = [['아군 본부', 'base', 26, -20], ['동쪽 거리', 'fuel', 20.8, 3], ['공원', 'manpower', 9.6, -12.4], ['전차 종점', 'fuel', 4, -21.8], ['시청 앞 네거리', 'victory', 15.4, 18.4], ['중앙 광장', 'victory', 0, 0], ['성당 앞 네거리', 'victory', -15.4, -18.4], ['벽돌 공장', 'fuel', -4, 21.8], ['작은 정원', 'manpower', -9.6, 12.4], ['서쪽 거리', 'fuel', -20.8, -3], ['적 본부', 'base', -26, 20]];
  const toStreet = (x, y) => distanceTo(STREETS, x, y), inPark = (x, y) => Math.min(Math.hypot((x - 9.4) / 5.6, (y + 13.2) / 4.6), Math.hypot((x + 9.4) / 5.6, (y - 13.2) / 4.6)) + (twin(x, y, .7, 13) - .5) * .4;
  const free = (x, y) => toStreet(x, y) < 2.75 || Math.hypot(x, y) < 7 || inPark(x, y) < 1 || townFlags.some(([, kind, a, b]) => Math.hypot(x - a, y - b) < (kind === 'base' ? 7 : 4.4)); // where no brick lies
  const mains = [[17.6, -8.6], [-17.6, 8.6]], townHoles = twice([[20.4, -13.6, 1.4], [3.6, 5.6, 1.4], [17.8, 11.2, 1.5], [9.6, 20.6, 1.3], [-9, 20.4, 1.5], [29.6, -10, 1.6], [10.4, -16.4, 1.3], [29, 9.6, 1.7]]);
  const COBBLE = [[92, 88, 98], [112, 106, 112], [132, 125, 126], [152, 144, 140]], FLAGS = [[126, 116, 112], [146, 136, 126], [166, 154, 140], [184, 172, 154]], DUST = [[112, 82, 76], [136, 102, 90], [160, 124, 106], [182, 148, 124]], CINDER = [[56, 50, 56], [74, 66, 70], [96, 86, 86], [120, 108, 102]], WET = [[62, 80, 96], [78, 98, 112], [102, 124, 134], [142, 164, 168]], LAWN = [[62, 70, 46], [84, 94, 52], [110, 116, 62], [138, 138, 78], [162, 156, 98]];
  const RAIL = rgb(190, 196, 204);
  const FLOORS = [[8.4, 3.4, 13, 7.6], [25.4, -1, 30, 4], [1.6, 25.4, 7, 30], [15.8, -28, 20.4, -23.6], [-1, 12.6, 3.4, 16.6]].flatMap(r => [r, turned(r)]);
  function streetGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(townHoles, x, y, ix, iy), way = toStreet(x, y) + (noise(x * 1.4, y * 1.4) - .5) * .3, ring = Math.hypot(x, y);
    kinds[i] = KIND_ROAD;
    const pool = Math.min(...mains.map(([a, b]) => Math.hypot((x - a) / 1.5, y - b))) + (noise(x * .8, y * .8) - .5) * 2.4;
    if (pool < 2.6) return pool < .5 ? toneOf(CINDER, .1 + noise(x * 3, y * 3) * .3, ix, iy) : toneOf(WET, .15 + noise(x * .7, y * 1.6) * .6 + (pool > 2.35 ? .35 : 0) + (fine > .985 ? .5 : 0), ix, iy); // from the burst main
    if (pit) return pit;
    const dust = noise(x * .42 + 7, y * .42) + (noise(x * 1.7, y * 1.7) - .5) * .4 + clamp((way - 1.2) * .22, 0, .4); // brick dust has blown over everything
    if (ring < 6.6) { // the square
      const joint = Math.min((x * .9 + 40) % 1, (y * .9 + 40) % 1) < .1, band = Math.abs(ring - 4.7) < .26 || Math.abs(ring - 2.6) < .16;
      if (way < 1.05) { const l = LINE.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1], on = distanceTo(LINE, x, y); if (l && Math.abs(on - .62) < .2) return Math.abs(on - .62) < .11 ? RAIL : rampOf(IRON)[1]; }
      return dust > .74 ? toneOf(DUST, .3 + noise(x * 2, y * 2) * .5, ix, iy) : toneOf(FLAGS, .5 + (hash(Math.floor(x * .9 + 40), Math.floor(y * .9 + 40)) - .5) * .55 - (joint ? .3 : 0) - (band ? .34 : 0), ix, iy);
    }
    if (way < 2.3) {
      const on = distanceTo(LINE, x, y);
      if (Math.abs(on - .62) < .2 && noise(x * .5, y * .5 + 3) > .2) return Math.abs(on - .62) < .11 ? RAIL : rampOf(IRON)[1]; // the tramline
      if (dust > .66) return toneOf(DUST, .25 + noise(x * 2, y * 2) * .55 + (fine > .95 ? .3 : 0), ix, iy);
      const u = (x + y) * 1.35, v = (x - y) * 1.35, row = Math.floor(u), stone = Math.floor(v + row % 2 * .5);
      return toneOf(COBBLE, .46 + (hash(stone, row) - .5) * .6 - (u - row < .17 ? .22 : 0) - (Math.abs(on) < .5 ? .08 : 0), ix, iy);
    }
    if (way < 3 && dust < .8) return toneOf(FLAGS, .62 + (noise(x * 2, y * 2) - .5) * .45 - (way < 2.44 ? .6 : 0) - ((x - y) * .9 % 1 > -.06 && (x - y) * .9 % 1 < .06 ? .25 : 0), ix, iy); // the pavement
    const park = inPark(x, y);
    if (park < 1) {
      const walk = Math.abs(Math.hypot((x - 9.4 * Math.sign(x)) / 1.2, y + 13.2 * Math.sign(x)) - 2.3) < .5;
      if (walk) return toneOf(BANK_TONES, .1 + noise(x * 2, y * 2) * .5, ix, iy);
      if (noise(x * .6 + 3, y * .6) > .34) { kinds[i] = KIND_GRASS; return frontKit.grassAt(LAWN, x, y, fine); }
      kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .3 + noise(x * 1.7, y * 1.7) * .5, ix, iy);
    }
    for (const [n, [x0, y0, x1, y1]] of FLOORS.entries()) if (x > x0 && x < x1 && y > y0 && y < y1 && noise(x * .9 + n, y * .9) < .66) { // floors of houses that have been carted away
      const e = Math.min(x - x0, x1 - x, y - y0, y1 - y), part = Math.abs(x - lerp(x0, x1, .45)) < .13;
      if (e < .3 || part) return toneOf(FLAGS, .7 + (fine - .5) * .4, ix, iy);
      return x < lerp(x0, x1, .45) ? (Math.floor(x * 2.2) + Math.floor(y * 2.2)) & 1 ? toneOf(FLAGS, .55 + fine * .2, ix, iy) : toneOf(CINDER, .5, ix, iy) : rampOf(WOOD)[(y * 2.4 % 1 + 1) % 1 < .14 ? 0 : hash(Math.floor(y * 2.4), 3) > .5 ? 2 : 1];
    }
    kinds[i] = KIND_BANK;
    const burnt = noise(x * .24 + 9, y * .24 + 4) + (noise(x * 1.5, y * 1.5) - .5) * .3;
    if (burnt > .6) return toneOf(CINDER, .15 + noise(x * 1.8, y * 1.8) * .6 + (fine > .94 ? .4 : 0), ix, iy);
    if (burnt < .3) { kinds[i] = KIND_GRASS; return frontKit.grassAt(LAWN, x, y, fine); } // weeds come up first
    return hash(Math.floor(x * 5), Math.floor(y * 5)) > .8 ? toneOf([[118, 70, 64], [144, 88, 74], [168, 108, 86], [190, 136, 108]], .3 + fine * .6, ix, iy) : toneOf(DUST, .06 + noise(x * 1.5, y * 1.5) * .6 + (fine - .5) * .3, ix, iy);
  }
  function tram(x, y, s) { // it lies on its side across the street: the windows look at the sky, the axles at you
    const RED = [178, 62, 48], CREAM = [232, 214, 172], half = 4.3;
    still([x - 5, y - 1.9, x + 5, y + 2.2], 3.4, () => {
      const round = a => Math.max(0, Math.abs(a) - 3.6) ** 2 * .9; // the rounded platforms at both ends
      for (let a = -half; a <= half; a += .035) for (let b = -1.25 + round(a) * .4; b <= 1 - round(a); b += .035) { // the side that is now on top: roof edge, windows, a cream band, a red one
        const w = ((a + 3.3) / 1.1 % 1 + 1) % 1, glass = b < -.1 && b > -.92 && w > .13 && w < .87 && Math.abs(a) < 3.3, door = Math.abs(a) > 3.42 && b > -1 && b < .7;
        plot(x + a, y + b, 1.75, glass ? rampOf(noise(a * 1.7, b * 2 + s) > .52 ? DARK : [134, 172, 184])[(a * 2 + b * 3 + 40) % 1 < .3 ? 3 : 1] : door ? rampOf(DARK)[Math.abs(a) < 3.5 ? 3 : 2] : b < -1.08 ? rampOf(SLATE)[3] : b < .16 ? rampOf(CREAM)[w < .06 ? 2 : 4] : b < .26 ? rampOf([206, 170, 88])[3] : rampOf(RED)[noise(a * 1.4, b * 2) > .7 ? 2 : b > .82 ? 2 : 3]);
      }
      for (let a = -half; a <= half; a += STEP) for (let z = .05; z <= 1.75; z += STEP) plot(x + a, y + 1 - round(a), z, rampOf(Math.abs(z - .55) < .1 || Math.abs(z - 1.25) < .1 ? RUSTY : [78, 74, 82])[Math.abs(z - .9) < .06 ? 3 : (a * .9 % 1 + 1) % 1 < .08 ? 3 : 1]); // its floor, with two beams from end to end
      for (let v = -1.2; v <= .9; v += STEP) for (let z = 0; z <= 1.75; z += STEP) plot(x + half - round(half) * .1, y + v, z, rampOf(z > .8 && z < 1.4 && v < .4 ? DARK : RED)[1]);
      for (const a of [-1.7, 1.7]) { // two axles: each stands upright now, a wheel at both ends
        bar([x + a, y + 1.45, .2], [x + a, y + 1.45, 1.6], .09, () => IRON); box(x + a - .95, y + 1.02, .5, x + a + .95, y + 1.3, 1.3, [92, 86, 92], 3);
        for (const z of [.22, 1.55]) for (let q = 0; q < 6.283; q += .04) for (let r = 0; r <= .52; r += .04) { plot(x + a + Math.cos(q) * r, y + 1.5 + Math.sin(q) * r, z + .05, rampOf(IRON)[r > .42 ? 4 : r > .36 ? 1 : 3]); if (r > .46) plot(x + a + Math.cos(q) * r, y + 1.5 + Math.sin(q) * r, z - .06, rampOf(IRON)[1]); }
      }
      bar([x - .4, y - 1.4, .9], [x + 1.9, y - 1.8, .1], .05, () => IRON);
      for (let k = 0; k < 40; k++) { const a = (hash(k, 5) - .5) * 9.4, b = 1.1 + hash(k, 6) * 1.2; sphere(x + a, y + b, .04, .06 + hash(k, 7) * .1, k % 3 ? [170, 200, 206] : k % 2 ? RED : CREAM, 'rough'); }
      shadowBox(x - 4, y - 1, x + 4, y + .9, 1.7); block(x - 4.1, y - 1.1, x + 4.1, y + 1.1, 1, 2);
    });
  }
  function lantern(x, y, k) { // bent, and out
    still([x - 1.4, y - 1.4, x + 1.4, y + 1.4], 4, () => { const a = k * 2.1, u = Math.cos(a) * .7, v = Math.sin(a) * .7; bar([x, y, 0], [x + u * .2, y + v * .2, 1.9], .09, () => IRON); bar([x + u * .2, y + v * .2, 1.9], [x + u * 1.2, y + v * 1.2, 2.9], .07, () => IRON); sphere(x + u * 1.3, y + v * 1.3, 2.75, .2, [150, 166, 160], 'solid'); sphere(x, y, .1, .2, SOOT, 'solid'); cell(x, y, 1, 1); });
  }
  function bench(x, y, k) { soft('crate', [x - 1.4, y - 1, x + 1.4, y + 1], 1.2, stage => { if (stage) return flattened(x - .7, y, x + .7, y, k, WOOD, IRON); for (const b of [-.2, .02, .24]) bar([x - .8, y + b, .45], [x + .8, y + b, .45], .06, () => WOOD); for (const z of [.7, .92]) bar([x - .8, y - .32, z], [x + .8, y - .32, z], .06, () => WOOD); for (const a of [-.65, .65]) bar([x + a, y, 0], [x + a, y, .45], .06, () => IRON); block(x - .7, y - .2, x + .7, y + .2, 1); }); }
  function hall(r, hurt) { // the town hall: a gable with a dial that has lost its hands, over an arcade
    const [x0, y0, x1, y1] = r, mid = lerp(x0, x1, .5);
    shellPicture(r, 7, [206, 184, 150], 21, hurt);
    if (hurt) return;
    for (let a = -1.5; a <= 1.5; a += STEP) for (let z = 0, h = 8.4 - Math.abs(a) * 1.1 - (hash(Math.floor(a * 3), 4) > .6 ? .4 : 0); z <= h; z += STEP) {
      const arch = z < 2.1 - Math.abs(Math.abs(a) - .75) * .8 && Math.abs(Math.abs(a) - .75) < .5, d = Math.hypot(a, z - 6.2);
      plot(mid + a, y1 + .35, z, arch ? rampOf(DARK)[z < .5 ? 2 : 1] : d < .82 ? rampOf(d > .68 ? [92, 84, 80] : [230, 222, 200])[d > .68 ? 2 : (Math.floor(Math.atan2(z - 6.2, a) * 1.91 + 9) & 1) && d > .52 ? 1 : 3] : Math.abs(a) < .36 && z > 3.4 && z < 4.7 ? rampOf(DARK)[1] : masonry(a + 9, z, 3, z > h - .3 ? RUBBLE : [214, 194, 160]));
    }
    for (let z = 0; z < 7; z += STEP) for (let w = 0; w < .35; w += STEP) plot(mid + 1.5, y1 + w, z, masonry(w, z, 2, [214, 194, 160]));
    for (let z = .3; z < 8; z += .5) castShadow(mid, y1, z, 1.2);
  }
  function minster(r, hurt) { // the church: pointed windows, half a tower
    const [x0, y0, x1, y1] = r, GREY = [170, 164, 156], high = hurt ? 3 : 6;
    for (let a = x0; a <= x1; a += STEP) { const t = (a - x0) / (x1 - x0) * 4 % 1, h = high * (.55 + noise(a * .7, 3) * .7); for (let z = 0; z <= h; z += STEP) { const w = Math.abs(t - .5) * (x1 - x0) / 4, open = z > 1 && w < .42 && z < 4 - w * 1.6; if (!open) plot(a, y0 + .3, z, masonry(a, z, z > h - .3 ? 4 : 2, GREY)); } }
    for (let a = x0 + 2.9; a <= x1; a += STEP) { const t = (a - x0) / (x1 - x0) * 4 % 1, h = high * (.3 + noise(a * .8, 9) * .7), rib = Math.abs(t - .02) < .08; for (let z = 0; z <= h; z += STEP) { const w = Math.abs(t - .5) * (x1 - x0) / 4, open = z > 1 && w < .42 && z < 4 - w * 1.6; if (!open) plot(a, y1 + (rib ? .25 : 0), z, masonry(a, z, rib ? 4 : 3, z > h - .3 ? RUBBLE : GREY)); } }
    for (let a = y0; a <= y1; a += STEP) { const h = high * (.4 + (1 - Math.abs(a - (y0 + y1) / 2) / 2.7) * .6) * (.7 + noise(a, 5) * .5), d = Math.abs(a - (y0 + y1) / 2); for (let z = 0; z <= h; z += STEP) if (!(d < .8 && z < 4.6 - d * 1.6 && z > 1.4)) plot(x1, a, z, masonry(a, z, z > h - .3 ? 3 : 2, GREY)); }
    const tx = x0 + 2.9, ty = y1 + .3, top = a => (hurt ? 4 : 9.4) - Math.max(0, noise(a * .9 + 2, 6) - .3) * 5;
    for (let a = x0 - .2; a <= tx; a += STEP) for (let z = 0, h = top(a); z <= h; z += STEP) { const w = Math.abs(a - x0 - 1.35); plot(a, ty, z, z < 2.6 - w && w < .8 ? rampOf(DARK)[1] : z > 5.4 && z < 7.6 - w && w < .5 ? rampOf(DARK)[1] : masonry(a, z, z > h - .3 ? 4 : 3, GREY)); }
    for (let a = ty - 2.8; a <= ty; a += STEP) for (let z = 0, h = top(a + 7); z <= h; z += STEP) { const w = Math.abs(a - ty + 1.4); plot(tx, a, z, z > 5.4 && z < 7.6 - w && w < .5 ? rampOf(DARK)[0] : masonry(a, z, z > h - .3 ? 3 : 2, GREY)); }
    germanKit.heapPicture((x, y) => { const e = Math.min(x - x0, x1 - x, y - y0, y1 - y); return e < .1 ? 0 : Math.min(1.2, e) * (.4 + noise(x * .9, y * .9) * 1.1); }, [x0 + .3, y0 + .3, x1 - .2, y1 - .2], 33, 90);
    for (let k = 0; k < 40; k++) { const x = lerp(x0 - .4, x1 + .8, hash(k, 71)), y = y1 + .5 + hash(k, 72) * 1.1, z = .08 + hash(k, 73) * .26; sphere(x, y, z * .5, z, k % 3 ? GREY : RUBBLE, 'rough'); castShadow(x, y, z * .5, z); }
    shadowBox(x0, y0, tx, y1, hurt ? 3 : 7); shadowBox(x0, y0, x1, y0 + .5, high * .7); shadowBox(x0, y1 - .5, x1, y1, high * .5); block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function placeStreet() {
    const near = (x, y) => toStreet(x, y) < 2.3 || townFlags.some(([, , a, b]) => Math.hypot(x - a, y - b) < 3); // what falls down never closes the last street
    for (const [n, [r, tall, wall, kind]] of [ // [rect, [height, height of its twin], wall, 1: it still has a roof]
      [[14, -3.8, 18, 0], [4.4, 3.6], BRICK], [[8.2, 21.8, 14, 26.4], [7, 7], LIME, 2], [[4.2, -11, 8, -7.4], [6.6, 4.2], [204, 178, 140]], [[-2.6, 7.2, 1.8, 11], [3.6, 7], OLD], [[25.6, 5, 30, 9], [3.6, 5], BRICK, 1],
      [[14.8, -18.4, 19.2, -14.8], [6.8, 4], [186, 168, 150]], [[11.6, 8.4, 15, 12], [3.6, 6.4], LIME], [[-13.4, 24.4, -8.6, 28.2], [3.6, 5.4], BRICK, 1], [[20.4, 21.6, 25.4, 25.6], [3.4, 6], OLD], [[28, -6.4, 32, -2.4], [3.4, 5.2], LIME, 1], [[-2.8, -29.4, 2, -25.4], [6.6, 3.6], BRICK]].entries()) both(s => {
      const at = r.map(v => v + .04), q = s > 0 ? at : turned(at), z = tall[s > 0 ? 0 : 1];
      putHouse(q, kind === 2 ? 9 : z, kind === 2 ? s > 0 ? '시청' : '성당' : '건물', kind === 2 ? 900 : 480, near, s, wall, kind === 2 ? s > 0 ? h => hall(q, h) : h => minster(q, h) : kind === 1 ? h => house(...q, z, s > 0 ? SLATE : TILE, wall, true) : h => shellPicture(q, z, wall, n * 5 + (s < 0 ? 2 : 0), h));
    });
    const spots = [[9.6, .4, 2.6, 1.9, 1.5], [18.2, -11.4, 1.8, 1.7, 1.3], [13.6, 6.4, 1.8, 1.5, 1.1], [25, .4, 2.2, 2.6, 1.7], [4.4, 14.6, 2.8, 2.4, 1.9], [8.6, 16.2, 2, 1.6, 1.1], [-3.4, 15.4, 2.2, 1.9, 1.3], [19.4, 14.6, 1.8, 2.2, 1.2], [24.6, 13, 2.8, 2.6, 1.8], [29.6, -14.6, 1.7, 2.2, 1.1], [13.4, -24, 2.6, 2.2, 1.6], [4.6, 26.6, 2.6, 2, 1.4], [-3, 27.2, 2.2, 2, 1.2], [20.6, 29.6, 2.6, 1.6, 1.3], [21.4, -27.6, 2.2, 1.7, 1.2], [30.4, 14.6, 1.8, 2.4, 1.3], [16.6, 2.4, 1.7, 1.9, 1.2]];
    for (const [n, [x, y, a, b, h]] of spots.entries()) heap(x, y, a * 1.25, b * 1.25, h, n * 3 + 1, free);
    both(s => { tram(8.97 * s, 3.57 * s, s); lantern(3.13 * s, -6.13 * s, 1 + s); lantern(18.63 * s, 6.43 * s, 2 + s); lantern(19.13 * s, 15.63 * s, s); lantern(-9.37 * s, 23.93 * s, 3 + s); bench(8.03 * s, -15.97 * s, 3); bench(12.63 * s, -13.77 * s, 5); });
    walls(nudge([[4.2, -17.6, 4.65, -13], [25.6, -9.4, 26.05, -5.4], [17.4, 22.6, 17.85, 27.4], [-18.4, 24.6, -14.8, 25.05]], 4));
    bags(nudge([[2.6, -5.8, true, 4, -1], [-1.4, 5.6, true, 3, -1], [27, -13.2, false, 4, -1], [12.6, -11.6, false, 4, 1], [19.4, 18.6, false, 4, -1], [12.2, 21.4, true, 3, -1], [23.6, 6.4, true, 3, -1], [9.6, 11.4, false, 3, 1], [.4, 24, true, 4, 1], [7.4, -23.6, false, 4, 1], [19.4, -4.6, false, 3, -1]]));
    crates(nudge([[23.8, 3.6, 1], [24.8, 4, .8], [2, -24.6, 1], [20.6, -22.6, .9]]));
    tents([[28.4, -26.6, 31.4, -23.6], [28.8, -20.4, 31.8, -17.4]]);
    for (const [k, [x, y]] of twice(nudge([[6.4, -13.6], [7.6, -17.4], [12.8, -17], [13.4, -12.2], [10, -9.4], [28, 12], [2.8, 31], [27.6, 18.4], [9.4, 29.6], [31.4, 3]])).entries()) mapKit.stump(x, y, 1.6 + hash(k >> 1, 5) * 2.4, k * 7);
  }
  MAPS.push({ ...none, name: '폐허가 된 거리', about: '무너진 벽돌 더미 사이로 치워 놓은 길 몇 개만 남은 도시', hint: '벽돌 더미는 차량이 넘지 못하지만 그 속의 보병은 가까이서만 보입니다. 무너진 건물도 새 더미가 됩니다', ground: streetGround, place: placeStreet, craters: townHoles, turf: .07, grass: LAWN, rubble: true, mains, embers: [[14.6, 13.4], [-16, 2.4], [22.8, 23.6], [-7.2, 6]], sight: .9, air: 'few', roof: '#8a7468', song: 1, leafTones: [[96, 90, 88], [150, 132, 118], [70, 64, 66]],
    bases: [[26, -20], [-26, 20]], front: slant(26, -20), points: points(townFlags) });
}
{
  const { offMap, hole, homes, ruins, walls, bags, crates, tents, twice, still, soft, turned, points, distanceTo } = storyKit, { none, IRON, RUSTY, SOOT, grassAt } = frontKit, { trenches } = propKit;
  const { both, ways, bar, cellsIn, cell, nudge, spared, lined, planted } = germanKit, R = .7071;
  const slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)];

  /* ---------- the rule of the concrete wall ---------- */
  LANDLAW.teeth = {
    rule: { tough: 640, open: 3, reach: 16, calm: 15 }, // what a piece of two times three teeth takes: at half of it the way is open. The computer blows no more than `open` gaps, from so far, with no enemy so near
    cells() { for (let c = 0; c < dug.length; c++) if (dug[c] === 1) hard[c] = 1; }, // the ditch stops vehicles, and shells do not fill it
    broke(t, stage) { if (t.kind !== 'teeth') return; spared(t); if (stage === 1) tell('방벽에 틈이 생겼습니다. 이제 차량이 지나갑니다'); },
    robot(s, foes) { // guns with nothing better to do open a way. Who has begun goes on with it
      const rule = LANDLAW.teeth.rule;
      if (!canSiege(s) || s.inside || s.riding || s.state === 'retreat' || mood(s)) return false;
      if (s.siege?.kind === 'teeth') { if (!s.siege.stage && !foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < rule.calm)) return true; s.siege = null; return false; }
      if (s.state !== 'hold' || s.target || Math.random() > .16 || foes.some(o => Math.hypot(o.x - s.x, o.y - s.y) < rule.calm)) return false;
      let best = null, near = rule.reach, open = 0;
      for (const t of things) if (t.kind === 'teeth') { if (t.stage) { open++; continue; } const c = middle(t), d = Math.hypot(c.x - s.x, c.y - s.y); if (d < near && d > (s.type === 'mortar' ? 8 : 4)) { near = d; best = t; } }
      return !!best && open < rule.open && orderSiege(s, best);
    },
  };

  /* ---------- the concrete wall ---------- */
  const CONCRETE = [178, 174, 162], AGED = [150, 148, 138], PITCH = 1.55, GATE = 18; // GATE: how far from the middle the two outer gates are, along the wall
  const eased = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); }, bend = u => -4.3 * Math.sign(u) * eased(Math.abs(u) / 17); // the wall runs from left to right on the screen, below flag 4 and above flag 6, so each side has one of them on its own side
  const at = (u, v) => [(v + u) * R, (v - u) * R], uOf = (x, y) => (x - y) * R, vOf = (x, y) => (x + y) * R;
  const ditch = trenches([[-21.4, 10.6], [-24.2, 9.4], [-26.6, 10.9], [-29.4, 9.6], [-32.4, 10.8], [-36, 10]].map(q => at(...q)).flatMap((q, k, all) => k ? [[...all[k - 1], ...q]] : []));
  const lineFlags = [['아군 본부', 'base', 22, 23], ['과수원 창고', 'fuel', 25, 3], ['돌담 길', 'manpower', 11.4, 10], ['헐린 농가', 'fuel', 4, 25], ['서쪽 갈림길', 'victory', -17.8, 16.6], ['방벽 문', 'victory', 0, 0], ['동쪽 갈림길', 'victory', 17.8, -16.6], ['자갈 야적장', 'fuel', -4, -25], ['방앗간 길', 'manpower', -11.4, -10], ['공병 막사', 'fuel', -25, -3], ['적 본부', 'base', -22, -23]];
  const LANES = ways([[22, 23], [11.4, 10], [0, 0]], [[22, 23], [26, 13], [25, 3], [22, -8], [17.8, -16.6], at(GATE, -4.3), [2, -22.4], [-4, -25], [-22, -23]]), lineHoles = twice([[3.4, 5.6, 1.4], [-4.6, 9.8, 1.6], [13, -9.4, 1.5], [6.4, 20.4, 1.4], [-13.4, 22.6, 1.5], [29, -8.6, 1.6], [16.4, 15.4, 1.3], [-8.4, 28.4, 1.5], [12.6, -22, 1.4]]);
  const HERB = [[58, 74, 50], [80, 98, 56], [104, 120, 62], [130, 140, 74], [156, 158, 92]], SLAB = [[122, 120, 114], [144, 141, 132], [164, 160, 149], [184, 180, 167]], SPOIL = [[104, 84, 66], [128, 104, 78], [152, 126, 92], [176, 150, 112]], LANE = [[108, 92, 74], [132, 114, 90], [154, 134, 106], [174, 154, 122]];
  const PLOTS = [[13.4, 13.4, 20, 18.6, 0], [16, -6.6, 21.4, 1.6, 1], [-3.4, 19.4, 1.6, 24, 2], [27.6, 8, 34, 17, 0], [7.4, 27, 16.4, 34, 1], [21.4, -31, 32, -22.6, 2], [29, -20, 34, -6, 0], [12.4, -3.8, 15.4, 2.6, 2]].flatMap(([a, b, c, d, k]) => [[a, b, c, d, k], [-c, -d, -a, -b, (k + 1) % 3]]); // stubble, cabbages, ploughed land
  const RAZED = [[-1.6, 11.6, 3, 15.6], [11.6, -9.4, 15.6, -5.6], [1.4, 27, 6, 30.4]].flatMap(r => [r, turned(r)]); // houses that stood in the way
  const toLane = (x, y) => distanceTo(LANES, x, y);
  function lineGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), cut = ditch.floor(x, y, ix, iy);
    kinds[i] = KIND_BANK;
    if (cut) return cut;
    const pit = hole(lineHoles, x, y, ix, iy); kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const u = uOf(x, y), v = vOf(x, y), off = Math.abs(v - bend(u)), lane = toLane(x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9, worn = noise(x * .6 + 3, y * .6);
    if (off < 2.15 + (worn - .5) * .3) { // the slab the teeth stand on
      const joint = Math.min((u + 80) / 3.1 % 1 * 3.1, Math.abs(off - .7)) < .07;
      if (lane < 1.5 && noise(x * 1.7, y * 1.7) > .4) return toneOf(LANE, .4 + noise(x * 1.6, y * 1.6) * .5, ix, iy); // earth carried in by tracks
      if (joint && noise(x * 2, y * 2) > .52) { kinds[i] = KIND_GRASS; return grassAt(HERB, x, y, fine); }
      return toneOf(SLAB, .52 + (noise(x * .8, y * .8) - .5) * .7 - (joint ? .35 : 0) - (off > 1.95 ? .3 : 0) - (noise(x * .5 + 20, y * 1.5) > .7 ? .18 : 0) + (fine > .97 ? .25 : 0), ix, iy);
    }
    const yard = Math.min(...lineFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 5 : kind === 'victory' ? 3.4 : 2.6)));
    if (lane < 1.5 || yard + (noise(x * 1.1, y * 1.1) - .5) * 1.6 < 0) return toneOf(LANE, .34 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(lane - .7) < .17 ? .28 : 0) + (fine > .95 ? .25 : 0), ix, iy);
    if (off < 4.2 + (worn - .5) * 2.4) return hash(Math.floor(x * 3), Math.floor(y * 3)) > .93 ? toneOf(SLAB, .3 + fine * .5, ix, iy) : toneOf(SPOIL, .2 + noise(x * 1.5, y * 1.5) * .6 + (fine - .5) * .2, ix, iy); // dug over when it was built
    for (const [n, [x0, y0, x1, y1]] of RAZED.entries()) if (x > x0 && x < x1 && y > y0 && y < y1) { // floors that are left
      const e = Math.min(x - x0, x1 - x, y - y0, y1 - y), part = Math.abs(x - lerp(x0, x1, .55)) < .14;
      if (noise(x * .8 + n * 3, y * .8) > .7) break;
      if (e < .3 || part) return toneOf(SLAB, .75 + (fine - .5) * .4, ix, iy);
      return x < lerp(x0, x1, .55) ? toneOf([[122, 70, 58], [146, 86, 68], [168, 106, 82], [188, 130, 102]], (Math.floor(x * 2.4) + Math.floor(y * 2.4)) & 1 ? .7 : .3, ix, iy) : rampOf(WOOD)[(y * 2.4 % 1 + 1) % 1 < .14 ? 0 : hash(Math.floor(y * 2.4), 3) > .5 ? 2 : 1];
    }
    kinds[i] = KIND_GRASS;
    for (const [a, b, c, d, k] of PLOTS) if (x > a && x < c && y > b && y < d) {
      const e = Math.min(x - a, c - x, y - b, d - y); if (e < .25 + noise(x * 2, y * 2) * .3) break;
      if (k === 0) return toneOf([[142, 122, 72], [168, 146, 86], [190, 168, 102], [210, 190, 122]], .45 + (noise(x * .7, y * .7) - .5) * .6 + ((y * 1.9 + 60) % 1 < .3 ? -.3 : .08) + (fine - .5) * .2, ix, iy);
      if (k === 1) { const p = Math.hypot((x * 1.15 + 60) % 1 - .5, (y * 1.15 + 60) % 1 - .5) + (hash(Math.floor(x * 1.15 + 60), Math.floor(y * 1.15 + 60)) - .5) * .2; return p < .34 ? toneOf([[62, 92, 62], [90, 124, 74], [122, 154, 92], [158, 184, 120]], .9 - p * 2 + (fine - .5) * .2, ix, iy) : toneOf(SPOIL, .15 + fine * .3, ix, iy); }
      return toneOf(SPOIL, .24 + Math.sin((x + noise(x * .4, y * .4) * .5) * 9) * .22 + (noise(x, y) - .5) * .3, ix, iy);
    }
    return grassAt(HERB, x, y, fine);
  }
  function tooth(x, y, k, high = 1.2) { // a blunt pyramid
    const c = hash(k, 3) > .7 ? AGED : CONCRETE;
    for (let z = 0; z <= high; z += STEP) {
      const w = lerp(.52, .2, z / 1.2), band = z < .16 ? -1 : 0;
      for (let a = -w; a <= w; a += STEP) { const n = noise((x + a) * 2, z * 2 + k); plot(x + a, y + w, z, rampOf(c)[clamp(3 + band - (n > .68 ? 1 : 0), 0, 4)]); plot(x + w, y + a, z, rampOf(c)[clamp(2 + band - (n > .7 ? 1 : 0), 0, 4)]); }
    }
    const w = lerp(.52, .2, high / 1.2); for (let a = -w; a <= w; a += STEP) for (let b = -w; b <= w; b += STEP) plot(x + a, y + b, high, rampOf(c)[high < 1 ? (hash(a * 9 | 0, b * 9 | 0) > .5 ? 2 : 3) : 4]);
    for (let z = .1; z < high; z += .25) castShadow(x, y, z, lerp(.5, .2, z / 1.2));
  }
  function teethPiece(spots, seed) { // two times three of them; half worn down, a tank gets through
    const xs = spots.map(q => q[0]), ys = spots.map(q => q[1]), rect = [Math.min(...xs) - .9, Math.min(...ys) - .9, Math.max(...xs) + .9, Math.max(...ys) + .9], cx = (rect[0] + rect[2]) / 2, cy = (rect[1] + rect[3]) / 2;
    thing('teeth', rect, 1.6, stage => {
      for (const [k, [x, y]] of spots.entries()) {
        const id = seed + k * 3;
        if (!stage) { tooth(x, y, id); cellsIn([x - .5, y - .5, x + .5, y + .5], (a, b) => { if (Math.hypot(a - x, b - y) < .46) cell(a, b, 1, 2); }); continue; }
        if (stage === 1 && k % 3 !== 1) { tooth(x, y, id, .3 + hash(id, 6) * .25); cell(x, y, 0, 1); }
        for (let q = 0; q < (stage === 1 ? 9 : 5); q++) { const a = x + (hash(q, id) - .5) * 1.7, b = y + (hash(q, id + 1) - .5) * 1.7, r = .07 + hash(q, id + 2) ** 2 * .26; sphere(a, b, r * .4, r, q % 3 ? CONCRETE : AGED, 'rough'); castShadow(a, b, r * .5, r); }
        if (stage === 1 && k % 2) for (let q = 0; q < 3; q++) capsule([x, y, .2], [x + (hash(q, id + 5) - .5) * 1.1, y + (hash(q, id + 6) - .5) * 1.1, .7 + hash(q, id + 7) * .5], .04, .03, () => RUSTY); // the iron in it
      }
    }, { frail: true, tough: LANDLAW.teeth.rule.tough, core: [cx - 1.1, cy - 1.1, cx + 1.1, cy + 1.1], oil: true }); // oil: so that guns can be sent against it, see spared()
  }
  function gatePost(x, y) { // with the slots for the beams that shut it
    still([x - 1, y - 1, x + 1, y + 1], 2.6, () => {
      box(x - .55, y - .55, 0, x + .55, y + .55, 1.9, CONCRETE, 5); box(x - .65, y - .65, 1.9, x + .65, y + .65, 2.1, AGED, 6);
      for (let z = .3; z < 1.7; z += STEP) for (let a = -.12; a <= .12; a += STEP) { plot(x + a, y + .56, z, rampOf(DARK)[1]); plot(x + .56, y + a, z, rampOf(DARK)[0]); }
      shadowBox(x - .55, y - .55, x + .55, y + .55, 2); cellsIn([x - .5, y - .5, x + .5, y + .5], (a, b) => { if (Math.hypot(a - x, b - y) < .6) cell(a, b, 1, 2); });
    });
  }
  function beams(x, y, s) { still([x - 2, y - 1, x + 2, y + 1], 1, () => { for (const [b, z] of [[-.35, .16], [.05, .16], [.4, .16], [-.12, .46], [.24, .46]]) bar([x - 1.5, y + b * s, z], [x + 1.4, y + b * s + .1, z], .15, () => z > .3 ? RUSTY : IRON); block(x - 1.4, y - .3, x + 1.4, y + .3, 1, 1); }); }
  function casemate(x, y, face, hp = 900) { // a bunker of the existing kind in its own clothes: smooth concrete with a deep slit. It belongs to whoever is inside
    const rect = bunkerRect(x, y, face), f = FORT.bunker;
    thing('bunker', rect, 5, stage => stage > 1 ? casemateRubble(rect) : casematePicture(rect, face, stage === 1), { hp, full: hp, name: '콘크리트 포대', front: face });
    things[things.length - 1].box = screenBox([rect[0] - .6, rect[1] - .6, rect[2] + .6, rect[3] + .6], 5);
  }
  function casematePicture(rect, face, hurt) {
    const [x0, y0, x1, y1] = [rect[0] + .15, rect[1] + .15, rect[2] - .15, rect[3] - .15], top = 2.05, seed = Math.abs(Math.round(x0 * 7 + y0 * 13)) % 50;
    bunkerWalls([x0, y0, x1, y1], face, (n, from, to, edge, role, P) => {
      const mid = (from + to) / 2, len = to - from;
      for (let a = from; a <= to; a += STEP) for (let z = 0; z <= top; z += STEP) {
        const d = Math.abs(a - mid), wide = role === 'front' ? len / 2 - .45 : .62, slit = role === 'back' ? d < .5 && z < 1.55 : z > .95 && z < 1.4 && d < wide, brow = role !== 'back' && !slit && z > .72 && z < 1.62 && d < wide + .25;
        if (hurt && noise(a * 1.1 + seed, z * 1.2 + n * 9) > .7 && z > .6) { plot(...P(a, -.2, z), rampOf(DARK)[1]); continue; }
        const board = z % .34 < .05, rain = noise(a * 2.6 + seed, z * .25) > .66 && z > .3; // the marks of the boards it was cast in, and streaks of rain under the roof
        plot(...P(a, slit || brow ? -.12 : 0, z), slit ? rampOf(DARK)[z > 1.3 ? 0 : 1] : rampOf(CONCRETE)[clamp((n ? 2 : 3) - (board ? 1 : 0) - (rain ? 1 : 0) - (brow ? z > 1.4 ? 1 : 0 : 0) + (brow && z < .95 ? 1 : 0), 0, 4)]);
      }
      for (let k = 0; k < 9; k++) if (role !== 'back') { const a = lerp(from, to, hash(k, seed)), p = P(a, .2 + hash(k, seed + 1) * .3, .1); sphere(p[0], p[1], .06, .12 + hash(k, seed + 2) * .14, k % 3 ? SAND : AGED, 'rough'); } // earth thrown against its foot
    });
    for (let x = x0 - .3; x <= x1 + .3; x += .04) for (let y = y0 - .3; y <= y1 + .3; y += .04) { // a thick roof with grass on its middle
      const e = Math.min(x - x0 + .3, x1 + .3 - x, y - y0 + .3, y1 + .3 - y); if (hurt && noise(x * .9 + seed, y * .9) > .63) { plot(x, y, top - .1, rampOf(DARK)[1]); continue; }
      const turf = e > .8 + noise(x * 1.7, y * 1.7) * .7;
      plot(x, y, top + .32 + (turf ? .1 : 0), turf ? rgb(...HERB[clamp(Math.floor(noise(x * 2.1, y * 2.1) * 5), 0, 4)]) : rampOf(CONCRETE)[e < .1 ? 4 : noise(x * 1.4, y * 1.4) > .66 ? 2 : 3]);
    }
    for (let z = top; z <= top + .32; z += STEP) { for (let x = x0 - .3; x <= x1 + .3; x += STEP) plot(x, y1 + .3, z, rampOf(CONCRETE)[3]); for (let y = y0 - .3; y <= y1 + .3; y += STEP) plot(x1 + .3, y, z, rampOf(CONCRETE)[2]); }
    const c = [(x0 + x1) / 2, (y0 + y1) / 2]; bar([...c, top + .4], [...c, top + .95], .16, () => IRON); sphere(...c, top + 1, .24, IRON, 'solid'); // an air pipe
    shadowBox(x0, y0, x1, y1, top + .3); block(rect[0] + .05, rect[1] + .05, rect[2] - .05, rect[3] - .05, 2);
  }
  function casemateRubble([x0, y0, x1, y1]) {
    const seed = Math.abs(Math.round(x0 * 7 + y0 * 13)) % 50;
    for (let k = 0; k < 12; k++) { // slabs that lean on each other
      const x = lerp(x0 + .5, x1 - .5, hash(k, seed)), y = lerp(y0 + .5, y1 - .5, hash(k, seed + 1)), w = .3 + hash(k, seed + 2) * .5, d = .3 + hash(k, seed + 3) * .4, tilt = (hash(k, seed + 4) - .5) * .8, base = .15 + hash(k, seed + 5) * .4;
      for (let a = -w; a <= w; a += STEP) for (let b = -d; b <= d; b += STEP) for (let z = 0; z < .24; z += .06) plot(x + a, y + b, base + a * tilt + z, rampOf(CONCRETE)[z > .17 ? 4 : b > d - .06 ? 3 : 2]);
      castShadow(x, y, base, w); if (k % 3 === 0) capsule([x, y, base], [x + tilt, y + .4, base + .9], .04, .03, () => RUSTY);
    }
    for (let k = 0; k < 50; k++) { const x = lerp(x0 - .4, x1 + .5, hash(k, seed + 7)), y = lerp(y0 - .4, y1 + .5, hash(k, seed + 8)), r = .07 + hash(k, seed + 9) ** 2 * .3; sphere(x, y, r * .4, r, k % 3 ? CONCRETE : AGED, 'rough'); castShadow(x, y, r * .5, r); }
    block(x0 + .3, y0 + .3, x1 - .3, y1 - .3, 0, 1);
  }
  function mill(r, hurt) { // a round tower of brick with a cap of boards and four sails
    const [x0, y0, x1, y1] = r, x = (x0 + x1) / 2, y = (y0 + y1) / 2, high = hurt ? 4.4 : 6.2, wide = z => lerp(1.95, 1.2, z / 6.2);
    for (let z = 0; z <= high; z += STEP) for (let a = -1; a < 2.6; a += .025) { const w = wide(z); if (hurt && z > 2.6 + noise(a * 1.6, 4) * 2) continue; const open = Math.abs(a - .3) < .16 && (z > 2.6 && z < 3.4 || z > 4.4 && z < 5) || Math.abs(a - 1.2) < .2 && z < 1.7 || Math.abs(a - 1.9) < .14 && z > 2.8 && z < 3.6; plot(x + Math.cos(a) * w, y + Math.sin(a) * w, z, open ? rampOf(DARK)[1] : masonry(a * 1.9, z, a > 1 ? 3 : 2, noise(a * 2, z * .8) > .6 ? [170, 104, 84] : [206, 190, 164])); }
    if (hurt) { for (let k = 0; k < 20; k++) sphere(x + (hash(k, 3) - .5) * 5, y + (hash(k, 4) - .5) * 5, .1, .1 + hash(k, 5) * .2, k % 2 ? RUBBLE : [170, 104, 84], 'rough'); } else {
      capsule([x, y, 6.2], [x, y, 7.3], 1.3, .25, z => z * 4 % 1 < .3 ? BARK : [128, 104, 84], 'rough');
      const hx = x + .95, hy = y + .95; for (let k = 0; k < 4; k++) { // the sails turn their face to the viewer
        const a = .5 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), P = (l, w) => { const u = ca * l - sa * w, z = sa * l + ca * w; return [hx + u * R, hy - u * R, 6.3 + z]; };
        bar(P(0, 0), P(3.7, 0), .07, () => WOOD); for (let l = .9; l <= 3.6; l += .06) for (let w = .08; w <= .8; w += .06) if (!(k === 2 && l > 2.2) && (l * 2.2 % 1 < .22 || w > .72 || w * 2.4 % 1 < .16)) plot(...P(l, w), rampOf(WOOD)[3]); else if (k % 2 === 0 && l < 2.1) plot(...P(l, w), rampOf([214, 200, 172])[3]);
      }
      sphere(hx, hy, 6.3, .24, WOOD, 'solid');
    }
    shadowBox(x - 1.4, y - 1.4, x + 1.4, y + 1.4, high); block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function placeLine() {
    const pieces = (from, n, shift) => { for (let k = 0; k < n; k++) both(s => { const spots = []; for (let q = 0; q < 2; q++) for (let r = -1; r <= 1; r++) { const u = from + (k * 2 + q + (r ? 0 : .5)) * PITCH; spots.push(at(u, bend(u) + r * 1.35).map(v => (v + .02) * s)); } teethPiece(spots, k * 40 + shift + (s < 0 ? 500 : 0)); }); };
    pieces(5.3, 3, 1); pieces(21.6, 7, 200);
    for (const u of [4.1, 15.2, 20.6]) both(s => { const [x, y] = at(u, bend(u)); gatePost(x * s, y * s); });
    both(s => { beams(4.85 * s, -2.75 * s, s); beams(-11.2 * s, 11.6 * s, s); casemate(9.33 * s, -2.03 * s, s > 0 ? Math.PI : 0); casemate(-2.33 * s, 15.73 * s, s > 0 ? Math.PI : 0); });
    building([14.6, 3.4, 18.6, 7.1], 7.4, 650, k => k < 2 ? house(14.6, 3.4, 18.6, 7.1, 3.6, TILE, STONE, k === 1) : ruin(14.6, 3.4, 18.6, 7.1, STONE, 64, .5, 90), '건물');
    building([-18.6, -7.1, -14.6, -3.4], 11, 650, k => k < 2 ? mill([-18.6, -7.1, -14.6, -3.4], k === 1) : ruin(-18.6, -7.1, -14.6, -3.4, STONE, 32, .5, 90), '방앗간');
    homes([[[5.4, 14.6, 9.4, 18], [3.4, 3.4], [SLATE, TILE], [STONE, PLASTER]], [[21.6, -22.4, 25.6, -18.8], [3.4, 5], [TILE, SLATE], [PLASTER, STONE]], [[27.4, -2.2, 31.4, 1.6], [3.4, 3.4], [HAY, SLATE], [STONE]], [[-3.4, 27.6, .4, 31], [3.4, 3.4], [SLATE], [STONE, PLASTER]], [[14.4, 21.4, 18, 25], [3.2, 3.2], [HAY, TILE], [STONE]]].map(([r, ...q]) => [r.map(v => v + .04), ...q]));
    ruins([[[-1.86, 11.64, 1.3, 12.8], STONE, 53], [[13.14, -9.36, 15.8, -8.2], STONE, 71]]);
    walls(nudge([[5.4, 9.2, 9.6, 9.65], [13.6, 7.4, 14.05, 11.4], [15.4, 11.6, 20.4, 12.05], [8.4, 11.6, 8.85, 14.4], [22.4, -6.4, 22.85, -2.4], [6.8, 22.6, 11.4, 23.05], [20.4, -13.4, 24.6, -12.95], [-8.4, 20.4, -7.95, 24.4]], 4));
    bags(nudge([[4.4, 3, true, 3, 1], [1.8, 5.6, false, 3, 1], [11.6, -11.8, true, 3, 1], [18.6, -10.6, true, 4, 1], [1.4, 17.2, false, 3, 1], [-6.4, 14.4, false, 4, 1], [22.4, 1.2, false, 4, 1], [3.4, 21, true, 4, 1], [27.6, 5.6, true, 3, 1], [18.4, 17.6, false, 4, 1]]));
    lined('hedge', [[13.2, 13.2, 13.2, 18.8], [21.6, 14, 21.6, 18.4], [23.6, 8, 23.6, 13.4], [27.4, 17.4, 32.4, 17.4], [7.2, 26.6, 12.6, 26.6], [16.2, -8.4, 21, -8.4], [27.6, -11, 27.6, -5], [27.8, -22, 33, -22], [-4, 18.8, 1.4, 18.8]], 2);
    lined('fence', [[17, 27, 17, 33], [28, 6, 33, 6], [10.4, 19.6, 13, 19.6]], 3);
    crates(nudge([[23.6, 5.2, 1], [22.6, 5.8, .8], [6.4, 26, 1], [20.6, -13.6, .9], [9.4, -6.6, .9]]));
    for (const [x, y] of twice(nudge([[29.6, 10], [31, 13.4], [15.4, 16], [18, 14.8]]))) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
    tents(nudge([[27.4, 20.4, 30.4, 23.4], [21, 28, 24, 31]], 4));
    planted([[9, 5.4], [18.4, 9.6], [31.4, 3.8], [12, 30], [-6, 31], [30.6, -14], [26, -26], [18.6, -27.6], [10.4, -18.4], [28.4, 26.4], [19.6, -3.4], [3.6, 17.8], [25.4, 9.6]]);
  }
  MAPS.push({ ...none, name: '콘크리트 방벽', about: '생울타리와 돌담 마을 한복판을 가르는 콘크리트 장애물과 빈 포대', hint: '차량은 방벽의 문으로만 지나가지만 포로 용치를 부수면 틈이 생깁니다. 빈 포대는 먼저 온 보병이 차지합니다', ground: lineGround, place: placeLine, craters: lineHoles, turf: .14, grass: HERB, teeth: true, dug: ditch.dug, deep: ditch.deep, sunk: ditch.sunk, roof: '#8a8a80', song: 6,
    bases: [[22, 23], [-22, -23]], front: slant(22, 23), points: points(lineFlags) });
}
// Battlefields of the German story, second half. The first half, and most helpers, are in maps-german.js (germanKit).
//   the logging wood      deep winter, two ridges along a valley. Stacks of trunks lie above the ways: a shell or a grenade sends one rolling down on whoever is below (`logs`)
//   the mountain road     green mountains, a road in hairpin bends over a pass. Shells bring the loose stones above it down, and it is shut to vehicles for a minute (`slides`)
//   the drowned field     shell holes full of water, vehicles keep to the dykes, and a bank of mist drifts over it, there and back (`mist`)
// The rule of each stands before its map, as an entry of LANDLAW (terrain-story.js). Everything is turned through the middle: (x, y) also stands at (-x, -y).
{ // what the two maps with hills share
  const lean = (t, x, y) => { const a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5); return [a - b, a + b]; }; // as in maps-high.js: how steeply it climbs to the right on the picture, and towards the eye
  function lightOn(c, t, x, y, h, most, ix, iy, brightest) {
    const [side, near] = lean(t, x, y), k = clamp(1 + side * (side > 0 ? .42 : .8) + near * .32 + (h / most - .35) * .16, .5, brightest), n = (Math.floor(k * 12 + bayerAt(ix, iy) * .8) + .1) / 12;
    return rgb(Math.min(255, (c & 255) * n), Math.min(255, (c >> 8 & 255) * n), Math.min(255, (c >> 16 & 255) * (n < 1 ? 1 - (1 - n) * .7 : n)));
  }
  function hilly(m, tone, brightest = 1.3) { // tone(x, y, height, ix, iy, i): the ground of a map with hills, lit by its slopes. Reads the map's own table, so the picture on the start screen works before the map is loaded
    let up = 0;
    return Object.assign(m, { high: true, sunk: () => -up, ground(x0, y0, ix, iy, i) {
      const t = heightsOf(m), [x, y, h] = hitGround(t, m.most, x0, y0), c = tone(x, y, h, ix, iy, i, t);
      up = h;
      return c && lightOn(c, t, x, y, h, m.most, ix, iy, brightest);
    } });
  }
  const slope = (d, top, foot) => { const t = clamp((d - top) / (foot - top), 0, 1); return t < .2 ? 1 - t * t * 3.125 : t > .8 ? (1 - t) * (1 - t) * 3.125 : 1.125 - t * 1.25; }; // 1 on top, 0 at the foot
  const R = .7071, at = (u, v) => [(v + u) * R, (v - u) * R], uOf = (x, y) => (x - y) * R, vOf = (x, y) => (x + y) * R; // u: to the right on the picture, v: towards the viewer
  Object.assign(germanKit, { hilly, slope, at, uOf, vOf });
}
{
  const { offMap, hole, homes, crates, tents, twice, still, soft, turned, points, distanceTo } = storyKit, { none, IRON, RUSTY } = frontKit;
  const { both, twin, ways, bar, cellsIn, cell, nudge, onScreen, spared, lined, planted, hilly, slope, at, uOf, vOf } = germanKit;

  /* ---------- the rule of the logging wood ---------- */
  Object.assign(COVER_TONES, { logstack: [WOOD, BARK, [196, 160, 112]] });
  const pathOf = (n, x, y) => { const [a, b, u, v] = chart.stacks[n]; return [(x - a) * u + (y - b) * v, (x - a) * v - (y - b) * u]; }; // how far down the way of stack n, and how far beside it
  const farDown = t => t <= 0 ? 0 : t < 1 ? 4 * t * t : 4 + (t - 1) * 8; // it starts slowly
  LANDLAW.logs = {
    rule: { tough: 24, creak: .9, wide: 2.4, hurt: 85, dent: 60, fear: 45, lie: 14, stuck: .1, climb: .7, toss: 4.6, calm: 8 }, // seconds until it moves, half the width of its way, what it does to a man and to a vehicle in front of it, seconds the trunks lie there, how slow they make vehicles and men; from how near a squad throws a grenade under it
    broke(t, stage) { if (t.kind !== 'logstack' || !stage) return; spared(t); (battle.logs ||= []).push({ n: t.stack, at: battle.time, far: 0 }); const c = middle(t); hear('snap', c.x, c.y, { loud: 1.4 }); tell('통나무 더미가 굴러 내려갑니다. 아래에서 비켜서세요'); },
    step() {
      const rule = LANDLAW.logs.rule, all = battle.logs;
      if (Math.floor(battle.time * 2) !== Math.floor((battle.time - 1 / 30) * 2)) for (const s of squads) this.push(s);
      if (!all) return;
      for (const q of all) {
        const spot = chart.stacks[q.n], long = spot[4], was = q.far; if (was >= long) continue;
        q.far = Math.min(long, farDown(battle.time - q.at - rule.creak)); if (q.far <= was) continue;
        if (Math.floor(q.far / 3) !== Math.floor(was / 3) || !was) hear('crate', spot[0] + spot[2] * q.far, spot[1] + spot[3] * q.far, { loud: 1.2 });
        const struck = new Set();
        for (const m of men.slice()) {
          if (m.squad.inside || m.squad.riding || m.ship) continue;
          const [a, b] = pathOf(q.n, m.x, m.y); if (a < was + .5 || a > q.far + .6 || Math.abs(b) > rule.wide) continue;
          if (!m.vehicle) struck.add(m.squad); wound(m, m.vehicle ? rule.dent : rule.hurt * (.75 + Math.random() * .5), null); m.squad.hitAgo = 0; if (m.hp <= 0) kill(m);
        }
        for (const s of struck) frighten(s, rule.fear, null);
      }
      if (all.length && battle.time - all[0].at > rule.lie + 4) all.shift();
    },
    push(s) { // men who stand beside a stack let it go by themselves when an enemy is under it
      const rule = LANDLAW.logs.rule;
      if (s.state !== 'hold' || !s.men.length || !throws(s.type) || armored(s) || s.inside || s.riding || mood(s) === 2 || s.toss > .5) return;
      for (const t of things) {
        if (t.kind !== 'logstack' || t.stage || Math.hypot(middle(t).x - s.x, middle(t).y - s.y) > rule.toss + 2 || !this.worth(s.team, t)) continue;
        const c = middle(t), m = s.men.find(m => Math.hypot(m.x - c.x, m.y - c.y) < rule.toss); if (!m) continue;
        shells.push({ x0: m.x, y0: m.y, x: c.x, y: c.y, from: [m.x, m.y], age: 0, team: s.team, by: s, w: WEAPONS.grenade }); hear('toss', m.x, m.y); s.toss = WEAPONS.grenade.wait; return;
      }
    },
    worth(team, t) { // three men or a vehicle of the enemy are under it, and none of one's own
      let n = 0;
      for (const m of men) { if (m.squad.inside || m.squad.riding) continue; const [a, b] = pathOf(t.stack, m.x, m.y); if (a < 1.5 || a > chart.stacks[t.stack][4] || Math.abs(b) > LANDLAW.logs.rule.wide) continue; if (m.team === team) return false; if (spotted(m.squad, team)) n += m.vehicle ? 3 : 1; }
      return n >= 3;
    },
    robot(s) { // guns bring it down from afar
      if (!canSiege(s) || s.inside || s.riding || s.state === 'retreat' || mood(s)) return false;
      if (s.siege?.kind === 'logstack') { if (!s.siege.stage && this.worth(s.team, s.siege)) return true; s.siege = null; return false; }
      const w = armsOf(s), t = things.find(t => { if (t.kind !== 'logstack' || t.stage) return false; const c = middle(t), d = Math.hypot(c.x - s.x, c.y - s.y); return d < w.range + 2 && d > (w.least || 3) && this.worth(s.team, t); });
      return !!t && orderSiege(s, t);
    },
    pace(m) {
      const rule = LANDLAW.logs.rule;
      for (const q of battle.logs || []) { if (q.far < chart.stacks[q.n][4] || battle.time - q.at > rule.lie) continue; const [a, b] = pathOf(q.n, m.x, m.y); if (a > q.far - 4.4 && a < q.far + .8 && Math.abs(b) < rule.wide) return m.vehicle ? rule.stuck : rule.climb; }
      return 1;
    },
    draw(left, top) {
      for (const q of battle.logs || []) {
        const [x, y, u, v, long] = chart.stacks[q.n], age = battle.time - q.at, rule = LANDLAW.logs.rule;
        if (!shownAt(x + u * q.far, y + v * q.far) && !shownAt(x, y)) continue;
        for (let k = 0; k < TRUNKS; k++) {
          if (age > rule.lie + hash(k, q.n) * 3) continue; // one after the other is dragged away
          const ends = long - .4 - k * .56 + (hash(k, 3) - .5) * .5, a = Math.min(ends, Math.max(0, farDown(age - rule.creak - k * .07)) - .9 + (k % 3) * .55), jump = a > .4 && a < ends - .05 ? Math.abs(Math.sin(a * 1.4 + k)) * .55 : 0, turn = (hash(k, 7) - .5) * (a / long) * .7;
          trunk(x + u * a, y + v * a, .28 + jump + (a < .4 ? (k % 3) * .42 : 0), -v + u * turn, u + v * turn, 1.9 - hash(k, 9) * .35, a * 3, k, left, top);
        }
        if (q.far > 0 && q.far < long) for (let k = 0; k < 40; k++) { const t = hash(k, 11 + Math.floor(clock * 14)), b = (hash(k, 12) - .5) * 4.6, a = q.far - 1 - t * 4, p = project(x + u * a - v * b, y + v * a + u * b, .1 + (1 - t) * hash(k, 13) * .9); dot(p.sx - left, p.sy - top, p.d + .3, k % 3 ? POWDER[0] : POWDER[1]); } // the snow it throws up
      }
    },
  };
  const TRUNKS = 9, POWDER = [rgb(236, 242, 248), rgb(196, 208, 226)], BARKS = [[58, 44, 44], [84, 62, 54], [112, 84, 66], [146, 112, 84]].map(c => rgb(...c)), CUT = [rgb(212, 176, 124), rgb(168, 128, 88)];
  function trunk(x, y, z, du, dv, half, roll, k, left, top) { // one trunk, turning as it goes. (du, dv): the way it lies
    const n = Math.ceil(half * 10);
    for (let j = -n; j <= n; j++) {
      const t = j / n * half, p = project(x + du * t, y + dv * t, z), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; if (sx < 0 || sx >= VW) continue;
      for (let h = -3; h <= 2; h++) { const rind = Math.floor(h * .8 + roll * 2.2) * 7 + (j * .28 | 0); dot(sx, sy + h, p.d + .25 - h * .02, Math.abs(j) > n - 2 ? CUT[h > 0 ? 1 : 0] : BARKS[clamp((h < -1 ? 3 : h < 1 ? 2 : h < 2 ? 1 : 0) - (hash(rind, k) > .72 ? 1 : 0), 0, 3)]); }
    }
  }

  /* ---------- the logging wood ---------- */
  const RIDGE = [[...at(-11, -11.2), ...at(11, -11.2)]], RIDGES = [...RIDGE, ...RIDGE.map(l => l.map(v => -v))], RISE = 2.9;
  const woodLift = (x, y) => RISE * slope(distanceTo(RIDGES, x, y) + (twin(x, y, .3, 21) - .5) * 2.2, 2.4, 8.4);
  const down = (u, v, a, b, long) => { const d = Math.hypot(a, b), [x, y] = at(u, v), [p, q] = at(a / d, b / d); return [x, y, p, q, long]; }; // a stack at (u, v) that rolls towards (a, b)
  const STACKS = [down(4.6, -7.9, 0, 1, 11.6), down(-11.6, -7.6, -.45, 1, 11), down(-1.6, -14.6, 0, -1, 10.4)].flatMap(([x, y, u, v, l]) => [[x, y, u, v, l], [-x, -y, -u, -v, l]]);
  const woodFlags = [['아군 본부', 'base', -24, 22], ['벌목장', 'fuel', ...at(-21, -14.6)], ['썰매 길', 'manpower', ...at(-18.4, .4)], ['무너진 헛간', 'fuel', ...at(-18.6, 15.4)], ['불탄 오두막', 'victory', ...at(1.6, -23.4)], ['목재 집하장', 'victory', 0, 0], ['톱질 구덩이', 'victory', ...at(-1.6, 23.4)], ['제재소', 'fuel', ...at(18.6, -15.4)], ['얼어붙은 개울목', 'manpower', ...at(18.4, -.4)], ['동쪽 벌목장', 'fuel', ...at(21, 14.6)], ['적 본부', 'base', 24, -22]];
  const SLEDS = ways([[-24, 22], at(-18.4, .4), [0, 0]], [[-24, 22], at(-29, -8), at(-21, -14.6), at(-10, -21.6), at(1.6, -23.4), at(11, -21.4), at(18.6, -15.4), at(29, -9), [24, -22]]), toSled = (x, y) => distanceTo(SLEDS, x, y);
  const underStack = (x, y, rim = 0) => STACKS.some(([a, b, u, v, l]) => { const s = (x - a) * u + (y - b) * v, o = Math.abs((x - a) * v - (y - b) * u); return s > -1.8 - rim && s < l + rim && o < 2.5 + rim; });
  const LAMPS = twice([[...at(-3.4, -3.2)], [...at(-29.4, 3.4)], [...at(-15.4, -17.4)], [...at(-15.6, 12.2)], [...at(4.4, -20.4)]]), woodHoles = twice([[...at(-8, .8), 1.4], [...at(-24.6, 9), 1.4], [...at(-6.4, -20), 1.3], [...at(12, -24.6), 1.4]]);
  const DUSK = [[118, 134, 172], [146, 162, 194], [174, 188, 212], [202, 212, 228]], HARD = [[104, 104, 126], [128, 126, 144], [152, 148, 162], [182, 180, 190]], CHIPS = [[150, 118, 82], [178, 144, 100], [202, 168, 120], [222, 194, 148]], GLOW = [[196, 158, 128], [222, 184, 140], [242, 208, 158], [252, 230, 184]], ICY = [[88, 116, 150], [108, 138, 168], [134, 164, 188], [170, 196, 212]];
  const brook = (x, y) => Math.abs(uOf(x, y) - Math.sign(vOf(x, y) || 1) * 25.6 + Math.sin(vOf(x, y) * .3) * 1.4); // a frozen trickle beside the second and the eighth flag
  function woodTone(x, y, h, ix, iy, i, t) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), pit = hole(woodHoles, x, y, ix, iy);
    kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const lamp = Math.min(...LAMPS.map(([a, b]) => Math.hypot(x - a, y - b))) + (noise(x * 1.2, y * 1.2) - .5) * .8;
    const sled = toSled(x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9, yard = Math.min(...woodFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 5 : kind === 'victory' ? 3.6 : 2.6))) + (noise(x * 1.1, y * 1.1) - .5) * 1.8;
    if (sled < 1.45 || yard < 0) {
      if (noise(x * .7 + 4, y * .7) > .6 && yard < .4) return toneOf(CHIPS, .2 + noise(x * 2.4, y * 2.4) * .6 + (fine - .5) * .3, ix, iy); // chips and sawdust
      return toneOf(lamp < 2.4 ? GLOW : HARD, .36 + noise(x * 1.6, y * 1.6) * .45 - (Math.abs(sled - .62) < .14 ? .34 : 0) + (fine > .95 ? .25 : 0), ix, iy);
    }
    if (brook(x, y) < .8 && h < .1) { kinds[i] = KIND_BANK; return noise(x * 1.1, y * 1.1) > .62 ? toneOf(DUSK, .7, ix, iy) : toneOf(ICY, .4 + noise(x * .8, y * 1.4) * .5, ix, iy); }
    for (const [a, b, u, v, l] of STACKS) { const s = (x - a) * u + (y - b) * v, o = (x - a) * v - (y - b) * u; if (s > 1 && s < l - 1.5 && Math.abs(o) < 2.1 + (noise(x * 1.4, y * 1.4) - .5) * .7) return toneOf(HARD, .3 + noise(o * 2.4 + 9, s * .3) * .55 + (fine - .5) * .2, ix, iy); } // the furrows where trunks go down
    kinds[i] = KIND_GRASS;
    if (lamp < 2.9) return toneOf(GLOW, .95 - lamp * .22 + (fine - .5) * .2, ix, iy);
    const ledge = h > .3 && h < RISE - .15 ? (h + (noise(x * .5, y * .5) - .5) * .16) / .5 % 1 : .5;
    if (h > .4 && noise(x * 1.1 + 8, y * 1.1) > .77) return toneOf([[96, 84, 84], [118, 102, 96], [140, 122, 112], [166, 148, 136]], .3 + fine * .5, ix, iy); // bare earth where trunks were dragged
    return toneOf(DUSK, .16 + noise(x * .5 + 3, y * .5) * .5 + noise(x * .13, y * .13 + 9) * .34 + (fine - .5) * .14 + (ledge < .14 ? -.22 : ledge > .86 ? .14 : 0), ix, iy);
  }
  const SNOWCAP = [226, 234, 244], TIMBER = [150, 116, 84], RESIN = [196, 160, 112], COAL = [58, 50, 54], bark = () => BARK;
  function logs(x, y, du, dv, half, rowsOf, r = .3, snow = true) { // trunks piled on each other; (du, dv): the way they lie
    rowsOf.forEach((n, row) => { for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * r * 2.05, z = r + row * r * 1.72, ex = half - hash(k, row) * .3, a = [x + du * ex - dv * off, y + dv * ex + du * off, z], b = [x - du * ex - dv * off, y - dv * ex + du * off, z];
      capsule(b, a, r, r, (row * 3 + k) % 4 ? bark : () => [104, 80, 62], 'rough'); for (const [q, w] of [[a, 1], [b, -1]]) sphere(q[0] + du * r * .75 * w, q[1] + dv * r * .75 * w, z, r * .72, RESIN, 'solid');
      for (let t = 0; t <= 1; t += .12) castShadow(lerp(a[0], b[0], t), lerp(a[1], b[1], t), z, r * 1.1);
      if (snow && (row === rowsOf.length - 1 || k === 0 || k === n - 1)) for (let t = .06; t < .95; t += .05) if (noise(t * 7 + k, row + x) > .34) sphere(lerp(b[0], a[0], t), lerp(b[1], a[1], t), z + r * .62, r * .62, SNOWCAP, 'rough');
    } });
  }
  function stack([x, y, u, v], n) { // held by two stakes, above the way
    const du = -v, dv = u;
    thing('logstack', [x - 2.6, y - 2.6, x + 2.6, y + 2.6], 3.4, stage => {
      if (stage) { for (const s of [-1.3, 1.3]) capsule([x + du * s + u, y + dv * s + v, 0], [x + du * s + u * 1.5, y + dv * s + v * 1.5, .5], .1, .07, bark, 'rough'); for (let k = 0; k < 26; k++) sphere(x + (hash(k, n) - .5) * 3.4, y + (hash(k, n + 1) - .5) * 3.4, .04, .06 + hash(k, n + 2) * .12, k % 3 ? BARK : RESIN, 'rough'); return; }
      logs(x, y, du, dv, 1.95, [4, 3, 2], .34);
      for (const s of [-1.3, 1.3]) { bar([x + du * s + u * 1.55, y + dv * s + v * 1.55, 0], [x + du * s + u * 1.35, y + dv * s + v * 1.35, 1.7], .11, () => RESIN); bar([x + du * s + u * 1.35, y + dv * s + v * 1.35, 1.5], [x + du * s - u * .2, y + dv * s - v * .2, 1.9], .04, () => IRON); }
      cellsIn([x - 2.6, y - 2.6, x + 2.6, y + 2.6], (a, b) => { const s = (a - x) * u + (b - y) * v, o = (a - x) * v - (b - y) * u; if (Math.abs(s) < 1.3 && Math.abs(o) < 2.1) cell(a, b, 1, 2); });
    }, { stack: n, tough: LANDLAW.logs.rule.tough, core: [x - 1, y - 1, x + 1, y + 1], oil: true }); // oil: so that guns can be sent against it, see spared()
  }
  function pile(x, y, along, rowsOf = [4, 3]) { still([x - (along ? 2.8 : 1.6), y - (along ? 1.6 : 2.8), x + (along ? 2.8 : 1.6), y + (along ? 1.6 : 2.8)], 2.4, () => { logs(x, y, along ? 1 : 0, along ? 0 : 1, 2, rowsOf); along ? block(x - 2.1, y - 1.1, x + 2.1, y + 1.1, 1, 2) : block(x - 1.1, y - 2.1, x + 1.1, y + 2.1, 1, 2); }); }
  function sawPit(x, y, along) { // a trunk lies on two beams over a hole, the long saw still in it
    const P = (a, b, z) => along ? [x + a, y + b, z] : [x + b, y + a, z];
    still(along ? [x - 3, y - 1.6, x + 3, y + 1.6] : [x - 1.6, y - 3, x + 1.6, y + 3], 2.6, () => {
      for (let a = -2.3; a <= 2.3; a += .04) for (let b = -.85; b <= .85; b += .04) { const e = Math.min(2.3 - Math.abs(a), .85 - Math.abs(b)); plot(...P(a, b, .04), e < .14 ? rampOf(TIMBER)[3] : rampOf(DARK)[b * (along ? 1 : 1) < -.4 ? 2 : 1]); }
      for (const a of [-1.6, 1.6]) bar(P(a, -1.2, .14), P(a, 1.2, .14), .14, () => TIMBER);
      bar(P(-2.6, 0, .56), P(2.5, 0, .56), .34, () => RESIN); for (let t = -2.4; t < .3; t += .04) plot(...P(t, 0, .92), rampOf(DARK)[1]);
      bar(P(.35, 0, .5), P(.35, 0, 2.1), .05, () => IRON); bar(P(.05, 0, 2.1), P(.65, 0, 2.1), .06, () => TIMBER);
      along ? block(x - 2.3, y - .8, x + 2.3, y + .8, 1, 2) : block(x - .8, y - 2.3, x + .8, y + 2.3, 1, 2);
    });
  }
  function sledge(x, y, s, loaded) { soft('crate', [x - 2, y - 1.4, x + 2, y + 1.4], 1.6, stage => { if (stage) return flattened(x - 1, y - .3, x + 1, y + .3, 7, WOOD, BARK); for (const b of [-.55, .55]) { bar([x - 1.3, y + b, .1], [x + 1.2, y + b, .1], .09, () => TIMBER); bar([x + 1.2 * s, y + b, .1], [x + 1.6 * s, y + b, .5], .08, () => TIMBER); } for (const a of [-.8, 0, .8]) bar([x + a, y - .6, .32], [x + a, y + .6, .32], .08, () => WOOD); if (loaded) for (const [b, z] of [[-.3, .6], [.3, .6], [0, 1.05]]) { bar([x - 1.2, y + b, z], [x + 1.1, y + b, z], .26, bark); sphere(x + 1.35, y + b, z, .18, RESIN, 'solid'); } block(x - 1.2, y - .55, x + 1.2, y + .55, 1); }); }
  function stubs(cx, cy, r, n, seed) { // stumps of felled trees, too low to hide behind
    both(s => still([cx * s - r, cy * s - r, cx * s + r, cy * s + r], 1.4, () => { for (let k = 0; k < n; k++) { const a = hash(k, seed) * 6.28, d = Math.sqrt(hash(k, seed + 1)) * (r - .5), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (toSled(x, y) < 1.6 || underStack(x, y)) continue; const w = .2 + hash(k, seed + 2) * .16, z = .22 + hash(k, seed + 3) * .3; capsule([x * s, y * s, 0], [x * s, y * s, z], w * 1.15, w, bark, 'rough'); for (let q = 0; q < 6.28; q += .2) for (let e = 0; e <= w; e += .05) plot(x * s + Math.cos(q) * e, y * s + Math.sin(q) * e, z + w * .9, k % 3 ? rampOf(RESIN)[e > w * .8 ? 1 : 3] : rampOf(SNOWCAP)[4]); castShadow(x * s, y * s, z, w); } }));
  }
  function lampPost(x, y) { still([x - 1, y - 1, x + 1, y + 1], 4, () => { bar([x, y, 0], [x, y, 2.9], .09, () => TIMBER); bar([x, y, 2.75], [x + .5, y + .5, 2.75], .06, () => TIMBER); sphere(x + .5, y + .5, 2.35, .22, [255, 214, 120], 'solid'); bar([x + .5, y + .5, 2.75], [x + .5, y + .5, 2.5], .03, () => IRON); cell(x, y, 1, 1); }); }
  function boom(x, y, s) { // two masts leaning together with a rope and a hook: it lifted the trunks on to the sledges
    still([x - 2.4, y - 2.4, x + 2.4, y + 2.4], 7.4, () => { const topAt = [x + .7 * s, y - .7 * s, 5.8]; for (const [a, b] of [[-1.3, -1.3], [1.3, 1.3]]) bar([x + a, y + b, 0], topAt, .16, () => TIMBER); bar([x - 1.6 * s, y + 1.6 * s, 0], topAt, .05, () => IRON); bar(topAt, [topAt[0], topAt[1], 2.3], .04, () => IRON); sphere(topAt[0], topAt[1], 2.1, .18, RUSTY, 'solid'); bar([topAt[0] - .9, topAt[1] + .9, 1.6], [topAt[0] + .9, topAt[1] - .9, 1.8], .26, bark); for (const [a, b] of [[-1.3, -1.3], [1.3, 1.3]]) cell(x + a, y + b, 1, 1); });
  }
  function fallenBarn(r) { // the roof lies on what was in it
    const [x0, y0, x1, y1] = r; still([x0 - .6, y0 - .6, x1 + .6, y1 + .6], 4, () => {
      const yc = (y0 + y1) / 2, high = (x, y) => (1.9 - Math.abs(y - yc) / (y1 - y0) * 3) * (.55 + .45 * (x - x0) / (x1 - x0)) + (noise(x * .7, y * .7) - .5) * .5;
      for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .04) { const gone = noise(x * .8 + 5, y * .8) > .68, h = high(x, y); if (h > 0) plot(x, y, gone ? h * .4 : h, gone ? rampOf(DARK)[1] : noise(x * 1.1, y * 1.1 + 7) > .46 ? rampOf(SNOWCAP)[y < yc ? 4 : 3] : rampOf(TIMBER)[(x * 2.6 % 1 + 1) % 1 < .14 ? 1 : y < yc ? 3 : 2]); }
      for (const [a, z] of [[.04, 3.4], [.3, 2.6], [.62, 3.1]]) bar([lerp(x0, x1, a), y0 + .1, 0], [lerp(x0, x1, a) + .2, y0 + .1, z], .13, () => TIMBER); bar([x0 + .2, y0 + .1, 3.2], [lerp(x0, x1, .36), y0 + .1, 2.4], .1, () => TIMBER);
      for (let k = 0; k < 9; k++) { const x = lerp(x0, x1 + .4, hash(k, 21)), y = y1 + (hash(k, 22) - .3) * .8; capsule([x, y, .1], [x + (hash(k, 23) - .5) * 1.8, y - .4, .3 + hash(k, 24) * .8], .08, .07, () => k % 2 ? TIMBER : BARK, 'solid'); }
      shadowBox(x0, y0 + .4, x1, y1 - .4, 1.3); block(x0, y0, x1, y1, 1, 2);
    });
  }
  function burntHut(r) { // four black walls, no higher than a man, and the chimney
    const [x0, y0, x1, y1] = r; still([x0 - .8, y0 - .8, x1 + .8, y1 + .8], 5.4, () => {
      const wall = (a0, b0, a1, b1, base) => { const n = Math.ceil(Math.hypot(a1 - a0, b1 - b0) / STEP); for (let k = 0; k <= n; k++) { const t = k / n; if (Math.abs(t - .5) < .16) continue; const h = .5 + noise(t * 5 + a0, b0) * 1.7; for (let z = 0; z <= h; z += STEP) plot(lerp(a0, a1, t), lerp(b0, b1, t), z, z > h - .1 ? rampOf(SNOWCAP)[3] : rampOf(COAL)[clamp(base - (z % .36 < .07 ? 1 : 0) + (noise(t * 9, z * 3) > .74 ? 1 : 0), 0, 4)]); castShadow(lerp(a0, a1, t), lerp(b0, b1, t), h * .6, .3); } };
      for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .04) plot(x, y, .05, noise(x * 1.4, y * 1.4) > .56 ? rampOf(SNOWCAP)[2] : rampOf(COAL)[noise(x * 3, y * 3) > .5 ? 2 : 1]);
      wall(x0, y0, x1, y0, 2); wall(x0, y0, x0, y1, 1); wall(x1, y0, x1, y1, 2); wall(x0, y1, x1, y1, 3);
      box(x0 + .5, y0 + .5, 0, x0 + 1.5, y0 + 1.5, 1.4, STONE, 4); box(x0 + .7, y0 + .7, 1.4, x0 + 1.3, y0 + 1.3, 4.2, STONE, 5); for (let z = 0; z < 4; z += .4) castShadow(x0 + 1, y0 + 1, z, .45);
      for (let k = 0; k < 5; k++) capsule([lerp(x0, x1, hash(k, 31)), lerp(y0, y1, hash(k, 32)), .1], [lerp(x0, x1, hash(k, 33)), lerp(y0, y1, hash(k, 34)), .5 + hash(k, 35) * 1.1], .1, .08, () => COAL, 'solid');
      cellsIn(r, (a, b) => { const e = Math.min(a - x0, x1 - a, b - y0, y1 - b), door = Math.abs(a - (x0 + x1) / 2) < .8 || Math.abs(b - (y0 + y1) / 2) < .8; if (e < .5 && !door) cell(a, b, 1, 2); else cell(a, b, 0, 1); });
    });
  }
  function placeLogs() {
    for (const [n, s] of STACKS.entries()) stack(s, n);
    homes([[...at(-26.4, -13), 0], [...at(-10.6, -26.6), 1], [...at(-25, 15.6), 2], [...at(8.6, -26.4), 3]].map(([x, y, k]) => [[x - 2.2, y - 1.9, x + 2.2, y + 1.9].map(v => Math.round(v * 2) / 2 + .16), k === 1 ? [3.4, 4.6] : [3.4, 3.4], [SNOWCAP], [TIMBER, [134, 104, 82]]]));
    both(s => {
      const turn = r => s > 0 ? r : turned(r), box4 = (u, v, a, b) => { const [x, y] = at(u, v); return turn([x - a, y - b, x + a, y + b].map(q => Math.round(q * 2) / 2 + .1)); };
      fallenBarn(box4(-13.6, 18.6, 3, 2)); burntHut(box4(5.4, -25.2, 2, 2));
      for (const [u, v, along] of [[-24.8, -18.4, 1], [2.8, 19.6, 0], [-6.6, 25.8, 1], [-15, -13.6, 0]]) { const [x, y] = at(u, v); sawPit(x * s + .04 * s, y * s + .04 * s, !!along); }
      for (const [u, v, along, list] of [[-9.6, 3.8, 1], [.2, -5.2, 1, [3, 2]], [-23.6, -4.4, 0], [-24, 4.8, 0, [3, 2]], [-17, -17.8, 1], [-13.6, 12.8, 0, [3, 2]], [-9.4, -19.4, 1, [3, 2]], [6.4, 22, 0], [-20.6, 19.2, 1, [3, 2]]]) { const [x, y] = at(u, v); pile(x * s + .04 * s, y * s + .04 * s, !!along, list); }
      for (const [u, v, full] of [[-9, -3.2, 1], [-26, .8, 0], [-17.4, -11, 1], [-3.2, -19.6, 0], [-9.4, 21, 1]]) { const [x, y] = at(u, v); sledge(x * s + .04 * s, y * s + .04 * s, s, full); }
      boom(...at(9.6 * s, 3.2 * s).map(v => v + .04 * s), s);
    });
    for (const [x, y] of nudge(LAMPS.filter((_, k) => k % 2 === 0))) both(s => lampPost(x * s, y * s));
    stubs(...at(-4, -9), 4.6, 26, 3); stubs(...at(11, -9.4), 4.4, 24, 13); stubs(...at(6, -14.6), 4, 20, 23); stubs(...at(-24.6, -9.6), 3.6, 14, 33); stubs(...at(-9.4, -13), 3.6, 18, 43); stubs(...at(-29, -13.6), 3, 10, 53);
    crates(nudge([[...at(-20.4, -11.4), 1], [...at(-16, 15.6), .9], [...at(-28, 5.6), 1], [...at(4, -21), .9]])); tents([[-31.4, 21.6, -28.4, 24.6], [-26.4, 27, -23.4, 30]].map(r => r.map(v => v + .04)));
    const shows = [...woodFlags.map(([, , a, b]) => [a, b, 11]), ...things.filter(t => t.hp || t.kind === 'logstack' || t.height > 5).map(t => [middle(t).x, middle(t).y, 8])], hides = (x, y) => shows.some(([a, b, far]) => Math.abs(a - b - x + y) < 3.6 && x + y > a + b && x + y < a + b + far); // no crown in front of what has to be seen
    const spots = []; // the wood itself: thick round the rim and on the shoulders of the ridges, open where they have worked
    for (let k = 0; k < 3000 && spots.length < 60; k++) {
      const x = (hash(k, 511) - .5) * 64, y = (hash(k, 512) - .5) * 64; if (vOf(x, y) > 0 || edgeOf(x, y) > .9) continue;
      const rim = edgeOf(x, y) > .72, crest = distanceTo(RIDGES, x, y) < 3.6 && hash(k, 513) > .55, dense = twin(x, y, .16, 77) > (rim ? .3 : .52);
      if (!rim && !crest && !dense || toSled(x, y) < 2.5 || brook(x, y) < 1.2 || underStack(x, y, .9) || woodFlags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 6.5 : kind === 'victory' ? 5 : 3.8)) || hides(x, y) || hides(-x, -y)) continue;
      if (spots.some(([a, b]) => Math.hypot(a - x, b - y) < (rim ? 2.1 : 2.6) || Math.hypot(a + x, b + y) < 2.4) || things.some(t => x > t.rect[0] - .6 && x < t.rect[2] + .6 && y > t.rect[1] - .6 && y < t.rect[3] + .6)) continue;
      spots.push([x, y]);
    }
    planted(spots);
  }
  MAPS.push(hilly({ ...none, white: true, name: '벌목장 숲', about: '통나무 더미가 비탈마다 쌓인 한겨울 숲속 골짜기', hint: '비탈 위 통나무 더미는 포에 맞으면 굴러 내려가 아래를 덮칩니다. 더미 옆에 선 보병은 적이 지나갈 때 스스로 굴립니다', lift: woodLift, most: RISE + .1, place: placeLogs, prepare: MAPS[2].prepare, craters: woodHoles, trees: [3, 4, 5], turf: .02, grass: [[104, 92, 84], [128, 112, 94], [152, 134, 108], [176, 160, 130], [198, 184, 154]], dim: .78, logs: true, stacks: STACKS, roof: '#dfe7f0', song: 28,
    bases: [[-24, 22], [24, -22]], front: [Math.atan2(-22, 24), Math.atan2(22, -24)], points: points(woodFlags) }, woodTone, 1.15));
}
{
  const { offMap, hole, homes, crates, tents, twice, still, soft, turned, points, distanceTo, bakeSet, rock } = storyKit, { none, IRON, grassAt } = frontKit;
  const { both, twin, sharp, path, ways, bar, cellsIn, cell, nudge, onScreen, lined, planted, hilly, slope, at, uOf, vOf } = germanKit;

  /* ---------- the rule of the mountain road ---------- */
  let rough = null; // 1: too steep and stony for wheels and tracks
  COVER_TONES.scree = [STONE, RUBBLE, [150, 146, 140]];
  LANDLAW.slides = {
    rule: { wreck: 60, near: 2.6, fall: 1.6, wide: 2.7, hurt: 70, dent: 110, fear: 40, shut: 60 }, // the lightest shell that does it, how near the loose stones; seconds until it reaches the road; how far round that spot, what it does to a man and to a vehicle; seconds until the road is clear again
    lay() { rough = new Uint8Array(NAV * NAV); for (let c = 0; c < rough.length; c++) rough[c] = chart.tooSteep(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) ? 1 : 0; },
    cells() { for (let c = 0; c < rough.length; c++) if (rough[c]) hard[c] = 1; },
    burst(b) {
      const rule = LANDLAW.slides.rule; if (!(b.w.wreck >= rule.wreck)) return;
      for (const [n, [x, y]] of chart.screes.entries()) if (Math.hypot(b.x - x, b.y - y) < rule.near && !(battle.slides || []).some(q => q.n === n)) { (battle.slides ||= []).push({ n, at: battle.time, down: false }); hear('collapse', x, y, { loud: .7 }); tell('돌 비탈이 무너져 내립니다. 길에서 비켜서세요'); }
    },
    step() {
      const rule = LANDLAW.slides.rule, all = battle.slides; if (!all || !all.length) return;
      for (const q of all.slice()) {
        const [, , x, y] = chart.screes[q.n], t = things.find(t => t.scree === q.n), age = battle.time - q.at;
        if (!q.down && age > rule.fall) {
          q.down = true; hear('stone', x, y, { loud: 1.5 });
          for (const m of men.slice()) {
            const d = Math.hypot(m.x - x, m.y - y); if (d > rule.wide || m.squad.inside || m.squad.riding) continue;
            wound(m, (m.vehicle ? rule.dent : rule.hurt) * (1.2 - d / rule.wide * .5) * (.8 + Math.random() * .4), null); m.squad.hitAgo = 0; if (m.hp <= 0) kill(m); else if (!m.vehicle) frighten(m.squad, rule.fear / m.squad.size, null);
          }
          setStage(t, 1); relayGround(x, y);
        } else if (q.down && age > rule.fall + rule.shut) { all.splice(all.indexOf(q), 1); setStage(t, 0); relayGround(x, y); tell('무너진 산길이 다시 열렸습니다'); }
      }
    },
    pace: m => { for (const q of battle.slides || []) if (q.down && !m.vehicle) { const [, , x, y] = chart.screes[q.n]; if (Math.hypot(m.x - x, m.y - y) < LANDLAW.slides.rule.wide) return .6; } return 1; }, // climbing over the rocks
    robot(s) {
      if (!canSiege(s) || s.inside || s.riding || s.state === 'retreat' || mood(s)) return false;
      const worth = n => { const [, , x, y] = chart.screes[n]; let k = 0; for (const m of men) { const d = Math.hypot(m.x - x, m.y - y); if (d > 3.4 || m.squad.inside) continue; if (m.team === s.team) return false; if (spotted(m.squad, s.team)) k += m.vehicle ? 3 : 1; } return k >= 3; };
      if (s.siege?.kind === 'scree') { if (!s.siege.stage && !(battle.slides || []).some(q => q.n === s.siege.scree) && worth(s.siege.scree)) return true; s.siege = null; return false; }
      const w = armsOf(s), t = things.find(t => { if (t.kind !== 'scree' || t.stage) return false; const c = middle(t), d = Math.hypot(c.x - s.x, c.y - s.y); return d < w.range + 2 && d > (w.least || 4) && worth(t.scree); });
      return !!t && orderSiege(s, t);
    },
    draw(left, top) { // stones on their way down
      for (const q of battle.slides || []) {
        const age = battle.time - q.at, rule = LANDLAW.slides.rule, [x, y, a, b] = chart.screes[q.n]; if (q.down || !shownAt(a, b) && !shownAt(x, y)) continue;
        for (let k = 0; k < 70; k++) {
          const t = clamp((age * (1.1 + hash(k, 4) * .5) - hash(k, 5) * .5) / rule.fall, 0, 1); if (!t) continue;
          const w = (hash(k, 6) - .5) * 4.4, z = Math.abs(Math.sin(t * 9 + k)) * .7 * (1 - t * .5) + .15, px = lerp(x, a, t * t) + w * .7, py = lerp(y, b, t * t) - w * .7, p = project(px, py, z), r = 1 + hash(k, 7) * 2.6 | 0;
          for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1) dot(p.sx - left + i, p.sy - top + j, p.d + .3, GREYS[clamp(2 - Math.sign(i + j) + (k % 2), 0, 3)]);
        }
        for (let k = 0; k < 90; k++) { const t = clamp(age / rule.fall - hash(k, 14) * .4, 0, 1), p = project(lerp(x, a, t) + (hash(k, 15) - .5) * 5, lerp(y, b, t) + (hash(k, 16) - .5) * 5, hash(k, 17 + Math.floor(clock * 9)) * 1.6); dot(p.sx - left, p.sy - top, p.d + 1, POWDER[k % 2]); }
      }
    },
  };
  const GREYS = [rgb(84, 82, 90), rgb(116, 112, 116), rgb(150, 146, 144), rgb(186, 182, 174)], POWDER = [rgb(206, 198, 180), rgb(168, 160, 148)];

  /* ---------- the mountain road ---------- */
  const PASS = 3.7, PEAK = 6; // heights of the pass and of the two peaks beside it
  const HAIRPINS = [[24, 3], [18, .6], [14.6, -5.6], [12.4, -7.4], [10.8, -5.6], [10.3, 2.6], [8.9, 6], [6.4, 5.6], [4.8, 1.8], [0, 0]].map(q => at(...q)), CLIMB = path(...HAIRPINS), longs = CLIMB.map(([a, b, c, d]) => Math.hypot(c - a, d - b)), LONG = longs.reduce((a, b) => a + b, 0) - longs[0];
  const RING = [[31.4, 2.6], [27.4, -7], [22, -14.6], [12, -20.8], [.8, -22], [-9.6, -21.4], [-20, -16.4], [-28, -8.4], [-31.4, -2.6]].map(q => at(...q)), LOWER = ways([at(31.4, 2.6), at(24, 3)], RING), ROADS = [...CLIMB, ...CLIMB.map(l => l.map(v => -v)), ...LOWER];
  const roadFlags = [['아군 본부', 'base', ...at(31.4, 2.6)], ['산양 목장', 'fuel', ...at(22, -14.6)], ['동쪽 산길', 'manpower', ...at(18, .6)], ['물레방앗간', 'fuel', ...at(20, 16.4)], ['예배당 언덕', 'victory', ...at(.8, -22)], ['고갯마루', 'victory', 0, 0], ['샘터 언덕', 'victory', ...at(-.8, 22)], ['벌통 마당', 'fuel', ...at(-20, -16.4)], ['서쪽 산길', 'manpower', ...at(-18, -.6)], ['돌 캐는 터', 'fuel', ...at(-22, 14.6)], ['적 본부', 'base', ...at(-31.4, -2.6)]];
  function bench(x, y) { // [distance from the road over the pass, its height there]
    if (uOf(x, y) < 0) { x = -x; y = -y; }
    let best = [99, 0], gone = -longs[0];
    CLIMB.forEach(([a, b, c, d], k) => { const p = c - a, q = d - b, t = clamp(((x - a) * p + (y - b) * q) / (p * p + q * q), 0, 1), off = Math.hypot(x - a - p * t, y - b - q * t); if (off < best[0]) best = [off, clamp((gone + t * longs[k]) / LONG, 0, 1) * PASS]; gone += longs[k]; });
    return best;
  }
  const bump = t => Math.exp(-t * t), crestAt = v => { const a = Math.abs(v); return a < 9 ? lerp(PASS, PEAK, bump((a - 9.4) / 4.4)) : lerp(2, PEAK, bump((a - 9.4) / 6)); };
  const bareLift = (x, y) => { const v = vOf(x, y), u = Math.abs(uOf(x, y)) + (twin(x, y, .32, 21) - .5) * 2.6; return crestAt(v) * slope(u, 2.4, lerp(18, 13, clamp((Math.abs(v) - 10) / 8, 0, 1))); };
  const roadLift = (x, y) => { const [off, h] = bench(x, y), wild = bareLift(x, y); return lerp(h, wild, clamp((off - 2) / 1.7, 0, 1)); };
  const steepness = (x, y, f) => { const d = .4; return Math.hypot(f(x + d, y) - f(x - d, y), f(x, y + d) - f(x, y - d)) / d / 2; };
  const toRoad = (x, y) => distanceTo(ROADS, x, y), nearFlag = (x, y, r) => roadFlags.some(([, , a, b]) => Math.hypot(x - a, y - b) < r);
  const SCREES = [[...at(5.6, -8.8), ...at(11.9, -6.9)], [...at(4.6, 10), ...at(8.6, 6)]].flatMap(q => [q, q.map(v => -v)]); // where the loose stones lie, and where on the road they end
  const screeOff = (x, y) => Math.min(...SCREES.map(([a, b, c, d]) => { const p = c - a, q = d - b, t = clamp(((x - a) * p + (y - b) * q) / (p * p + q * q), -.35, .62); return Math.hypot(x - a - p * t, y - b - q * t) / (1.3 + (t + .35) * 1.5); })) + (noise(x * 1.1, y * 1.1) - .5) * .5;
  const passHoles = twice([[...at(20.6, 5.4), 1.4], [...at(26, -2.4), 1.4], [...at(15.4, 11), 1.3], [...at(6, -19), 1.3], [...at(24, 11.4), 1.4]]);
  const MEADOW = [[62, 92, 48], [84, 118, 54], [110, 144, 62], [140, 168, 76], [172, 192, 98]], ALPINE = [[86, 98, 56], [112, 122, 64], [138, 146, 76], [162, 166, 92], [186, 186, 116]], GREY = [[92, 90, 98], [120, 116, 120], [148, 144, 142], [178, 172, 164]], GRAVEL = [[128, 114, 98], [152, 136, 114], [176, 160, 134], [198, 184, 156]], SNOW = [[176, 192, 214], [196, 208, 224], [214, 222, 234], [230, 236, 242]], FLOWERS = [rgb(244, 236, 214), rgb(236, 200, 88), rgb(214, 126, 150), rgb(150, 140, 206)];
  function roadTone(x, y, h, ix, iy, i, t) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), real = heightIn(t, x, y), steep = Math.hypot(heightIn(t, x + .3, y) - heightIn(t, x - .3, y), heightIn(t, x, y + .3) - heightIn(t, x, y - .3)) / .6;
    const way = toRoad(x, y) + (noise(x * 1.2, y * 1.2) - .5) * .5, loose = screeOff(x, y);
    kinds[i] = KIND_BANK;
    if (way > 1.7 && (steep > .8 || real - h > .3)) return toneOf(GREY, .18 + noise((x - y) * 1.3, h * 3 + 3) * .7 - (noise((x - y) * 3.4 + 7, h * 1.4) > .68 ? .3 : 0) + (noise(x * 2, y * 2) > .7 ? .2 : 0), ix, iy); // bare rock where it is too steep for grass
    const pit = hole(passHoles, x, y, ix, iy); kinds[i] = KIND_ROAD;
    if (pit) return pit;
    if (way < 1.7) return way > 1.5 ? toneOf(GREY, .5 + fine * .4, ix, iy) : toneOf(GRAVEL, .42 + noise(x * 1.6, y * 1.6) * .42 - (Math.abs(way - .72) < .16 ? .26 : 0) + (way < .3 ? -.08 : 0) + (fine > .94 ? .25 : 0) - (loose < 1.2 ? .2 : 0), ix, iy);
    kinds[i] = KIND_BANK;
    if (loose < 1) { const stone = hash(Math.floor(x * 3.2 + noise(y * 2, 1)), Math.floor(y * 3.2)); return toneOf(GREY, .1 + stone * .72 + (fine - .5) * .25 - (loose > .85 ? .12 : 0), ix, iy); }
    const yard = Math.min(...roadFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 5 : kind === 'victory' ? 3 : 2.4))) + (noise(x * 1.1, y * 1.1) - .5) * 2;
    if (yard < 0) return toneOf(GRAVEL, .1 + noise(x * 1.7, y * 1.7) * .55, ix, iy);
    if (h > 4.6 && noise(x * .55 + 3, y * 1.5) + (noise(x * 2.1, y * 2.1) - .5) * .5 > .7) return toneOf(SNOW, .3 + noise(x * 2, y * 2) * .5 + fine * .2, ix, iy); // the last snow, out of the sun
    if (h > 3.4 && noise(x * .8, y * .8 + 9) + (h - 3.4) * .14 > .6 || h > .4 && noise(x * .9 + 30, y * .9) > .82) return toneOf(GREY, .3 + noise(x * 2.6, y * 2.6) * .5, ix, iy);
    kinds[i] = KIND_GRASS;
    if (fine > .982 && noise(x * .5 + 11, y * .5) > .52 && h < 4) return FLOWERS[Math.floor(noise(x * .35, y * .35 + 20) * 6) % 4];
    const tread = h > .5 && h < 5 ? (h + (noise(x * .6, y * .6) - .5) * .2) / .62 % 1 : .5, tones = h + (noise(x * .7, y * .7) - .5) * 1.6 > 2.2 ? ALPINE : MEADOW; // paths of goats along the slope
    return tread < .12 ? toneOf(SOIL_TONES, .5 + fine * .4, ix, iy) : grassAt(tones, x, y, fine + (h > 1 ? .12 : 0));
  }
  function larch(x, y, scale, count, seed) { // light green, with thin twigs that hang from level branches
    capsule([x, y, 0], [x, y, 6 * scale], .24 * scale, .07 * scale, () => [116, 88, 70], 'rough');
    for (let n = 0; n < count; n++) {
      const k = n + seed, h = 1 - Math.sqrt(hash(k, 9)), tier = h * 6 - Math.floor(h * 6), wide = (1.75 * (1 - h) + .14) * (1.1 - tier * .62), a = Math.floor(hash(k, 7) * 9) / 9 * 6.283 + Math.floor(h * 6) * .5 + hash(k, 6) * .3, d = Math.sqrt(.06 + .94 * hash(k, 8)) * wide, tone = hash(k, 10) + (tier - .4) * .4;
      const lx = Math.cos(a) * d * scale, ly = Math.sin(a) * d * scale, lz = (.9 + h * 6 - d * .18) * scale;
      capture = []; sphere(x + lx, y + ly, lz, (.13 + hash(k, 11) * .15) * scale, tone > .8 ? [188, 206, 104] : tone > .34 ? [136, 172, 84] : [92, 134, 74], 'rough'); leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .32 * scale, pixels: capture }); capture = null;
    }
  }
  function scree(q, n) { // stage 0: loose stones above the road; stage 1: they lie on it
    const [x, y, a, b] = q, wide = Math.max(Math.abs(a - x), Math.abs(b - y)) + 3, rect = [x - wide, y - wide, x + wide, y + wide], s = n % 2 ? -1 : 1;
    thing('scree', rect, 2.6, stage => {
      for (let k = 0; k < (stage ? 14 : 46); k++) { const t = hash(k, n >> 1) * .9 - .25, w = (hash(k, 3) - .5) * (2 + t * 3), px = lerp(x, a, t * .7) + w * .7, py = lerp(y, b, t * .7) - w * .7, r = .12 + hash(k, 5 + (n >> 1)) ** 2 * (stage ? .25 : .5); sphere(px, py, r * .5, r, k % 3 ? STONE : RUBBLE, 'rough'); castShadow(px, py, r * .6, r); }
      if (!stage) return;
      for (let k = 0; k < 44; k++) { const w = hash(k, 21 + (n >> 1)) * 6.283, d = Math.sqrt(hash(k, 22)) * 2.6, px = a + Math.cos(w) * d * s, py = b + Math.sin(w) * d * s, r = .22 + hash(k, 23) ** 2 * .62 * (1.2 - d / 4); sphere(px, py, r * .6, r, k % 4 ? STONE : RUBBLE, 'rough'); if (r > .5) sphere(px - .1, py - .1, r * 1.1, r * .7, [168, 164, 158], 'rough'); castShadow(px, py, r * .7, r); }
      cellsIn([a - 2.7, b - 2.7, a + 2.7, b + 2.7], (px, py) => { const d = Math.hypot(px - a, py - b); if (d < 2.7) cell(px, py, 0, d < 2 ? 2 : 1); });
    }, { scree: n, oil: true, core: [x - 1, y - 1, x + 1, y + 1] }); // the middle of rect is what guns aim at. oil: so that guns can be sent against it. It has no limit of its own, so nothing ever wears it down, and it does not burn
  }
  function parapet(list) { // stones along the open side of the road, in pieces like coverWall()
    for (const [n, [a, b]] of list.entries()) { const [x0, y0] = at(...a), [x1, y1] = at(...b), count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.6)); for (let k = 0; k < count; k++) both(s => {
      const ax = lerp(x0, x1, k / count) * s, ay = lerp(y0, y1, k / count) * s, bx = lerp(x0, x1, (k + 1) / count) * s, by = lerp(y0, y1, (k + 1) / count) * s, seed = n * 17 + k * 5;
      coverHeavy('wall', [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)], 1.7, stage => {
        const many = stage === 0 ? 26 : stage === 1 ? 14 : 8; for (let q = 0; q < many; q++) { const t = hash(q, seed), row = stage ? 0 : q % 3, w = (hash(q, seed + 1) - .5) * (stage ? 1 : .24), r = .2 + hash(q, seed + 2) * .1 - row * .02; sphere(lerp(ax, bx, t) + w, lerp(ay, by, t) + w, .16 + row * .3, r * (stage ? .8 : 1), q % 4 ? STONE : RUBBLE, 'rough'); castShadow(lerp(ax, bx, t) + w, lerp(ay, by, t) + w, .2 + row * .3, r); }
        if (stage === 0) for (let t = 0; t <= 1; t += .012) for (const w of [-.16, -.05, .06, .17]) plot(lerp(ax, bx, t) + w, lerp(ay, by, t) + w, .96 + (hash(Math.floor(t * 4), seed) - .5) * .14, rampOf(STONE)[hash(Math.floor(t * 4), seed + 1) > .5 ? 4 : 3]);
        if (stage < 2) for (let t = 0; t <= 1; t += .08) cell(lerp(ax, bx, t), lerp(ay, by, t), 1, 2); if (stage === 1) coverWeaken();
      });
    }); }
  }
  function chapel(r, hurt) { // white walls, a steep roof of shingles, a little open tower for the bell
    const [x0, y0, x1, y1] = r, WHITE = [226, 218, 200]; house(x0, y0, x1, y1, 3.2, [120, 92, 78], WHITE, hurt); if (hurt) return;
    const cx = x0 + 1, cy = (y0 + y1) / 2; for (const [a, b] of [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]]) bar([cx + a, cy + b, 4.2], [cx + a, cy + b, 6.6], .13, () => WHITE); box(cx - .7, cy - .7, 4, cx + .7, cy + .7, 5, WHITE, 5); sphere(cx, cy, 5.7, .3, [196, 152, 76], 'solid');
    for (let a = -.95; a <= .95; a += .035) for (let b = -.95; b <= .95; b += .035) { const q = Math.max(Math.abs(a), Math.abs(b)) / .95; plot(cx + a, cy + b, 6.5 + 1.9 * (1 - q), rampOf([120, 92, 78])[clamp((Math.abs(b) > Math.abs(a) ? b > 0 ? 3 : 1 : a > 0 ? 2 : 3) + Math.floor(q * 8) % 2, 0, 4)]); }
  }
  function shrine(x, y) { still([x - 1, y - 1, x + 1, y + 1], 3.4, () => { box(x - .4, y - .4, 0, x + .4, y + .4, .5, STONE, 4); box(x - .28, y - .28, .5, x + .28, y + .28, 1.9, [222, 214, 196], 4); for (let z = 1.1; z < 1.65; z += STEP) for (let a = -.16; a <= .16; a += STEP) { plot(x + a, y + .29, z, rampOf(DARK)[1]); plot(x + .29, y + a, z, rampOf(DARK)[1]); } sphere(x + .1, y + .34, 1.2, .1, [236, 200, 88], 'solid'); for (let a = -.5; a <= .5; a += .035) for (let b = -.5; b <= .5; b += .035) plot(x + a, y + b, 1.9 + .7 * (1 - Math.max(Math.abs(a), Math.abs(b)) / .5), rampOf([120, 92, 78])[Math.abs(b) > Math.abs(a) && b > 0 ? 3 : 2]); castShadow(x, y, 1, .4); castShadow(x, y, 2, .4); cell(x, y, 1, 2); }); }
  function trough(x, y) { still([x - 1.8, y - 1.2, x + 1.8, y + 1.2], 2, () => { bar([x - 1.1, y, .4], [x + 1.1, y, .4], .34, () => [128, 98, 72]); for (let a = -1; a <= 1; a += .04) for (let b = -.22; b <= .22; b += .04) plot(x + a, y + b, .76, rampOf([112, 158, 178])[noise(a * 4, b * 4) > .5 ? 4 : 3]); bar([x - 1.2, y - .3, 0], [x - 1.2, y - .3, 1.4], .1, () => BARK); bar([x - 1.2, y - .3, 1.2], [x - .7, y - .1, 1.1], .06, () => IRON); block(x - 1.2, y - .3, x + 1.2, y + .3, 1, 1); }); }
  function hives(x, y) { soft('crate', [x - 1.8, y - 1, x + 1.8, y + 1], 1.6, stage => { if (stage) return flattened(x - 1, y, x + 1, y, 5, HAY, WOOD); for (const [k, a] of [-.95, 0, .95].entries()) { box(x + a - .36, y - .32, .25, x + a + .36, y + .32, 1, [[204, 172, 104], [150, 176, 168], [206, 142, 100]][k], k); box(x + a - .42, y - .38, 1, x + a + .42, y + .38, 1.1, [150, 140, 128], k); for (const b of [-.2, .2]) bar([x + a + b, y + .2, 0], [x + a + b, y + .2, .3], .05, () => WOOD); } block(x - 1.2, y - .3, x + 1.2, y + .3, 1); }); }
  function placeRoad() {
    for (const [n, q] of SCREES.entries()) scree(q, n);
    parapet([[[13.4, -4.4], [12.9, 3]], [[12, 5.4], [10.4, 8.4]], [[7.7, 2.6], [7.1, -2]], [[15, -8.6], [12.6, -9.9]], [[2.4, 2.9], [-1.6, 3.2]], [[16, 3.2], [19.6, 3.4]]]);
    const sit = (u, v, a, b) => { const [x, y] = at(u, v); return [x - a, y - b, x + a, y + b].map(q => Math.round(q * 2) / 2 + .16); };
    const ch = sit(-6, -26.8, 2.6, 1.9); building(ch, 9, 650, k => k < 2 ? chapel(ch, k === 1) : ruin(...ch, PLASTER, 33, .5, 90), '예배당'); { const r = turned(ch); building(r, 8, 650, k => k < 2 ? house(...r, 3.4, [128, 100, 80], [150, 112, 82], k === 1) : ruin(...r, STONE, 34, .5, 90), '산장'); }
    const SHINGLE = [128, 100, 80], LOGS = [156, 118, 84];
    homes([[sit(26.6, -14.6, 2.3, 1.9), [3.2, 3.2], [SHINGLE], [LOGS, STONE]], [sit(17.4, -18.6, 1.9, 1.7), [3, 3], [SHINGLE, SLATE], [STONE, LOGS]], [sit(24.8, 18.4, 2.3, 1.9), [3.4, 4.4], [SLATE, SHINGLE], [STONE]], [sit(13.6, 20.2, 1.9, 1.8), [3, 3], [SHINGLE], [LOGS]], [sit(21.4, 7.4, 1.9, 1.8), [3, 3], [SHINGLE], [LOGS, STONE]]]);
    both(s => { const P = (u, v) => at(u, v).map(q => (q + .04) * s); shrine(...P(3.6, -3.6)); shrine(...P(20.6, -2)); trough(...P(4.4, 19.6)); trough(...P(17.8, -11.4)); hives(...P(23, 13.2)); hives(...P(17.6, 13.4)); });
    mapKit.bags(nudge([[...at(3.4, 3.4), true, 3, 1], [...at(-3.4, 4), false, 3, 1], [...at(15.4, -1.6), false, 4, 1], [...at(19.6, 5.2), true, 4, 1], [...at(6.4, -21), false, 4, 1], [...at(-5.4, -23), false, 4, -1], [...at(20.6, -10.6), true, 4, 1], [...at(16.6, 16.6), false, 4, 1], [...at(8.4, 19.6), true, 3, 1], [...at(26.4, 6.4), false, 4, 1], [...at(6.6, -2.4), true, 3, 1]]));
    lined('fence', [[-26, 12], [-25, 6.6], [27, 15.6], [14, 25]].map(([a, b], k) => k < 2 ? [...at(-a, -b), ...at(-a - 4, -b - 3)] : [...at(a, b), ...at(a - 3, b + 3)]), 3);
    crates(nudge([[...at(23.6, -12.6), 1], [...at(22.4, 18.4), .9], [...at(27.6, -1.6), 1], [...at(16.6, 2.8), .8]])); tents([[...at(35, -1.4), 1], [...at(35.4, 5.4), 1]].map(([x, y]) => [x - 1.5, y - 1.5, x + 1.5, y + 1.5].map(v => Math.round(v * 2) / 2 + .1)));
    for (const [u, v, r] of [[3.6, -6, .9], [-2, -6.8, .8], [6.8, -6.4, .7], [2.2, 7, .9], [15.8, 6.4, .9], [13.8, -12.4, .9], [9.6, -15, .8], [7.4, 14.6, .9], [12.8, 14.2, .7], [17.6, -5.6, .8], [28.6, 9.8, .9], [10.6, -24.8, .8], [3.2, 24.8, .7], [3.4, -14, .9], [1.6, 14.6, 1]]) both(s => { const [x, y] = at(u, v); rock((x + .04) * s, (y + .04) * s, r, Math.round(u * 3 + v), false); });
    for (const [x, y] of twice(nudge([[...at(25, -18.4)], [...at(16.4, -14)], [...at(28.4, 13.6)]]))) soft('hay', [x - 1.3, y - 1.3, x + 1.3, y + 1.3], 1.6, stage => stage ? flattened(x - .6, y - .4, x + .6, y + .4, x, HAY, HAY) : hayBale(x, y));
    const shows = [...roadFlags.map(([, , a, b]) => [a, b, 11]), ...SCREES.flatMap(q => [[q[0], q[1], 9], [q[2], q[3], 9]]), ...things.filter(t => t.hp).map(t => [middle(t).x, middle(t).y, 7])], hides = (x, y) => shows.some(([a, b, far]) => Math.abs(a - b - x + y) < 3.6 && x + y > a + b && x + y < a + b + far), spots = [];
    for (let k = 0; k < 3000 && spots.length < 46; k++) {
      const x = (hash(k, 611) - .5) * 64, y = (hash(k, 612) - .5) * 64, h = bareLift(x, y); if (uOf(x, y) < 0 || edgeOf(x, y) > .9 || h > 3.6) continue;
      const rim = edgeOf(x, y) > .74; if (twin(x, y, .17, 88) < (rim ? .4 : .53) || toRoad(x, y) < 2.7 || screeOff(x, y) < 1.3 || nearFlag(x, y, 5) || hides(x, y) || hides(-x, -y)) continue;
      if (spots.some(([a, b]) => Math.hypot(a - x, b - y) < 2.2 || Math.hypot(a + x, b + y) < 2.4) || things.some(t => t.kind !== 'scree' && x > t.rect[0] - .6 && x < t.rect[2] + .6 && y > t.rect[1] - .6 && y < t.rect[3] + .6)) continue;
      spots.push([x, y]);
    }
    planted(spots);
  }
  MAPS.push(hilly({ ...none, name: '초여름 산길', about: '굽이진 산길이 푸른 산등성이를 넘어가는 초여름의 고개', hint: '굽이 위 돌 비탈을 포로 쏘면 바위가 쏟아져 1분쯤 차량 길을 막습니다. 그동안 차량은 양옆 언덕길로 돌아갑니다', lift: roadLift, most: PEAK + .1, place: placeRoad, shut: (x, y) => toRoad(x, y) > 2.2 && steepness(x, y, roadLift) > 1.25, tooSteep: (x, y) => Math.abs(vOf(x, y)) < 17 && bareLift(x, y) > .9 && toRoad(x, y) > 2.6 && !nearFlag(x, y, 4), screes: SCREES, slides: true,
    prepare: () => bakeSet(43, [[1.05, 560, 6100], [.86, 460, 6900], [1.22, 640, 7700]], larch), trees: [43, 44, 45], craters: passHoles, turf: .15, grass: MEADOW, roof: '#8a6a50', song: 10,
    bases: [at(31.4, 2.6), at(-31.4, -2.6)], front: [Math.atan2(-at(31.4, 2.6)[1], -at(31.4, 2.6)[0]), Math.atan2(at(31.4, 2.6)[1], at(31.4, 2.6)[0])], points: points(roadFlags) }, roadTone, 1.25));
}
{
  const { offMap, twice, still, soft, turned, points, distanceTo, stump } = storyKit, { none, IRON, RUSTY, SOOT } = frontKit;
  const { both, twin, ways, bar, cellsIn, cell, nudge, lined, at, uOf, vOf } = germanKit;

  /* ---------- the rule of the drowned field ---------- */
  let misty = null, soggy = null, ruled = -9; // the cells that lie in the mist; 1: no way for vehicles, 2: the rim of a hole besides; when the mist was last reckoned
  const LONG = 240, bankWave = (v, t) => (noise(v * .11 + 31, t * .018) - .5) * 7 + (noise(v * .35 + 7, t * .04) - .5) * 2; // the edge of a bank is uneven and moves
  const bankAt = t => { const k = t / LONG % 1; return 40 * (4 * Math.abs(k - .5) - 1); }; // from rim to rim and back at an even pace, in units to the right on the picture. Its twin comes from the other rim, so that neither side has more of it
  const HALF_BANK = 6.4;
  function layMist(t) {
    ruled = t; misty.fill(0);
    const c = bankAt(t), edge = Array.from({ length: 200 }, (_, k) => bankWave((k - 100) * .5, t));
    for (let q = 0; q < NAV * NAV; q++) { const x = NAV0 + (q % NAV + .5) * CELL, y = NAV0 + ((q / NAV | 0) + .5) * CELL, u = uOf(x, y), v = vOf(x, y); if (Math.abs(u - c - edge[clamp(Math.round(v * 2) + 100, 0, 199)]) < HALF_BANK || Math.abs(-u - c - edge[clamp(Math.round(-v * 2) + 100, 0, 199)]) < HALF_BANK) misty[q] = 1; }
  }
  const inMist = o => misty[cellAt(o.x, o.y)] === 1;
  LANDLAW.mist = {
    rule: { long: LONG, wide: HALF_BANK * 2, sight: .28, near: 5.5, flash: 11, mud: .78, pull: .5, every: .5 }, // seconds for there and back, how wide a bank is, how far one sees in it, from how near somebody in it is found, from how near his fire shows him; the pace in the mud, on top of what mud always does; how much more the computer wants a flag that it can reach unseen
    lay() { misty = new Uint8Array(NAV * NAV); ruled = -9; soggy = new Uint8Array(NAV * NAV); for (let c = 0; c < soggy.length; c++) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; soggy[c] = chart.firm(x, y) ? 0 : chart.rims(x, y) ? 2 : 1; } },
    reset() { layMist(battle.time || 0); },
    cells() { for (let c = 0; c < soggy.length; c++) { if (soggy[c]) hard[c] = 1; if (soggy[c] === 2 && !cover[c]) cover[c] = 1; } }, // vehicles keep to the dykes, and the rims of the holes are something to lie behind
    step() {
      if (Math.abs(battle.time - ruled) >= LANDLAW.mist.rule.every) layMist(battle.time);
      const q = battle.mist ||= { turn: 0 }, n = Math.floor((battle.time + LONG / 2 - 4) / (LONG / 2)); // each time the banks have set out from the rims
      if (n > q.turn) { q.turn = n; tell('안개 띠가 양쪽 가장자리에서 들판으로 흘러듭니다'); }
    },
    sight: m => inMist(m) ? LANDLAW.mist.rule.sight : 1,
    hides(s, team) {
      const rule = LANDLAW.mist.rule, veiled = s.men.filter(inMist).length * 2 > s.men.length, loud = battle.time - (s.loud ?? -99) < 1.5;
      for (const m of men) {
        if (m.team !== team || m.squad.riding) continue;
        const d = Math.hypot(m.x - s.x, m.y - s.y); if (d < rule.near + (s.men[0].vehicle ? 2 : 0) || loud && d < rule.flash) return false;
        if (veiled || d > 34) continue;
        let clear = true; for (let k = 1; k < 8 && clear; k++) if (misty[cellAt(lerp(m.x, s.x, k / 8), lerp(m.y, s.y, k / 8))]) clear = false; // nobody looks through a bank either
        if (clear) return false;
      }
      return true;
    },
    pace: m => !m.vehicle && dug[cellAt(m.x, m.y)] === 2 ? LANDLAW.mist.rule.mud : 1,
    pull: (t, p) => p.owner !== t && inMist(p) ? LANDLAW.mist.rule.pull : 0,
    late(left, top) { // a veil that moves: two layers of cloud slide over each other, thick in the middle of a bank and ragged at its edge
      const t = battle.time, c = bankAt(t), night = battle.sky?.night ? 1 : 0, mix = mixes[night] || mixOf(night), cloud = clouds || cloudTile(), run = STILL ? 0 : clock, s1 = Math.floor(run * 3.2), s2 = Math.floor(run * -2), lift = 9;
      for (let y = 0; y < VH; y++) {
        const v = (y + top + lift + .5 - MAP_OY) / (S * SIN), wave = [c + bankWave(v, t), -c - bankWave(-v, t)], r1 = ((y + top) & 127) * 256, r2 = ((y + top) * 2 + 37 & 127) * 256, row = y * VW, even = (y + top & 3) * 4;
        const [a, b] = wave[0] < wave[1] ? wave : [wave[1], wave[0]], reach = HALF_BANK * 1.28, spans = b - a < reach * 2 ? [[a - reach, b + reach]] : [[a - reach, a + reach], [b - reach, b + reach]];
        for (const [from, to] of spans) for (let x = Math.max(0, Math.floor(from * S + MAP_OX - left)), end = Math.min(VW, Math.ceil(to * S + MAP_OX - left)); x < end; x++) {
          const i = row + x; if (vz[i] < -1e8) continue;
          const mx = x + left, u = (mx - MAP_OX) / S, off = Math.min(Math.abs(u - a), Math.abs(u - b)) / HALF_BANK, k = (1.16 - off) * 7.5 + (cloud[r1 + (mx + s1 & 255)] + cloud[r2 + (mx * 2 + s2 & 255)] * .5) / 40 - 3.7 + BAYER16[even + (mx & 3)] / 256;
          if (k < 1) continue;
          const n = Math.min(5, k | 0) * 768, q = view[i]; view[i] = 0xff000000 | mix[n + (q & 255)] | mix[n + 256 + (q >> 8 & 255)] << 8 | mix[n + 512 + (q >> 16 & 255)] << 16;
        }
      }
    },
  };
  let clouds = null; const mixes = [null, null];
  function cloudTile() { // 256 by 128 pixels that fit together at the edges, 0 to 255
    clouds = new Uint8Array(256 * 128);
    const soft = (x, y, a, b, o) => { const wrap = (x, y) => noise(x * a + o, y * b + o), p = x / 256, q = y / 128; return lerp(lerp(wrap(x, y), wrap(x - 256, y), p), lerp(wrap(x, y - 128), wrap(x - 256, y - 128), p), q); };
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) clouds[y * 256 + x] = clamp((soft(x, y, .028, .06, 40) * .6 + soft(x, y, .08, .17, 90) * .3 + soft(x, y, .2, .4, 140) * .1 - .5) * 2.1 + .5, 0, 1) * 255;
    return clouds;
  }
  function mixOf(night) { const pale = night ? [212, 206, 192] : [204, 212, 210], t = new Uint8Array(6 * 768); for (let v = 0; v < 6; v++) for (let c = 0; c < 3; c++) for (let q = 0; q < 256; q++) t[v * 768 + c * 256 + q] = lerp(q, pale[c], [0, .14, .28, .42, .55, .66][v]); return mixes[night] = t; }

  /* ---------- the drowned field ---------- */
  const swampFlags = [['아군 본부', 'base', ...at(-14, 26.4)], ['야전 포대', 'fuel', ...at(15.6, 20.4)], ['남쪽 둑길', 'manpower', ...at(-5, 13)], ['잠긴 양수장', 'fuel', ...at(-26, 13.6)], ['쓰러진 풍차', 'victory', ...at(24.4, -2.6)], ['널빤지 갈림길', 'victory', 0, 0], ['물에 잠긴 농장', 'victory', ...at(-24.4, 2.6)], ['무너진 수문', 'fuel', ...at(26, -13.6)], ['북쪽 둑길', 'manpower', ...at(5, -13)], ['뱃사공 집', 'fuel', ...at(-15.6, -20.4)], ['적 본부', 'base', ...at(14, -26.4)]];
  const line = (...spots) => spots.map(q => at(...q)), DYKES = ways(line([-14, 26.4], [-10.6, 19], [-5, 13], [-4.6, 7], [0, 0]), line([-14, 26.4], [-21, 21], [-26, 13.6], [-27.4, 8], [-24.4, 2.6], [-25, -6], [-19, -13], [-15.6, -20.4], [-4, -25.4], [14, -26.4]));
  const BOARDS = ways(line([0, 0], [8, 2.6], [15, -1.4], [24.4, -2.6]), line([-5, 13], [3, 15.4], [8, 19], [15.6, 20.4]), line([-5, 13], [-12, 9.6], [-18, 8.4], [-24.4, 2.6]), line([15.6, 20.4], [18.4, 11], [24.4, -2.6]), line([8, 2.6], [9.6, 9], [8, 19]));
  const toDyke = (x, y) => distanceTo(DYKES, x, y), toBoard = (x, y) => distanceTo(BOARDS, x, y), isleOff = (x, y) => Math.min(...swampFlags.map(([, kind, a, b]) => Math.hypot(x - a, y - b) - (kind === 'base' ? 7.4 : kind === 'victory' ? 5 : 4.4))) + (twin(x, y, .6, 41) - .5) * 2;
  const firm = (x, y) => toDyke(x, y) < 2.85 || isleOff(x, y) < 0;
  const SHELLED = (() => { // the holes: each is water in the middle, with a rim that gives some cover
    const out = []; for (let k = 0; k < 2400 && out.length < 150; k++) { const x = (hash(k, 701) - .5) * 66, y = (hash(k, 702) - .5) * 66, r = .9 + hash(k, 703) ** 1.7 * 1.9; if (edgeOf(x, y) > .92 || toDyke(x, y) < 2.9 + r || toBoard(x, y) < .9 + r || isleOff(x, y) < r * .6 || Math.hypot(x, y) < r + 1 || out.some(([a, b, s]) => Math.hypot(a - x, b - y) < (s + r) * .82 || Math.hypot(a + x, b + y) < (s + r) * .82)) continue; out.push([x, y, r], [-x, -y, r]); } return out;
  })();
  const ROWS = Array.from({ length: 81 }, (_, k) => SHELLED.filter(([a, , r]) => a - r - 1.4 < k - 39 && a + r + 1.4 > k - 40)); // by x, because every pixel asks
  function holeAt(x, y) { let best = 9; for (const [a, b, r] of ROWS[clamp(Math.floor(x) + 40, 0, 80)]) best = Math.min(best, Math.hypot(x - a, y - b) / r); return best + (twin(x, y, 1.5, 17) - .5) * .4; } // 1 at the rim
  const pool = (x, y) => holeAt(x, y) < .62, sheet = (x, y) => twin(x, y, .17, 59) + (twin(x, y, .7, 23) - .5) * .2; // where the whole ground stands under water
  const MUDS = [[66, 58, 54], [88, 76, 66], [110, 95, 78], [136, 120, 98]], PUDDLE = [[70, 84, 88], [88, 104, 106], [110, 126, 126], [146, 160, 156]], DEEP = [[42, 54, 60], [54, 68, 74], [70, 86, 90], [96, 112, 112]], TOP = [[112, 98, 78], [140, 123, 96], [164, 147, 114], [188, 170, 134]], SEDGE = [[64, 70, 50], [84, 90, 56], [108, 112, 66], [134, 134, 80], [158, 152, 98]];
  function swampGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), dyke = toDyke(x, y) + (noise(x * 1.3, y * 1.3) - .5) * .5, isle = isleOff(x, y) + (noise(x * 1.6, y * 1.6) - .5) * .5, board = toBoard(x, y);
    kinds[i] = KIND_ROAD;
    if (dyke < 2) { // the crown of the dyke: beaten earth, ruts full of rain, a kerb of stakes here and there
      const rut = Math.abs(dyke - .8) < .2; if (rut && noise(x * .7, y * .7) > .56) return toneOf(PUDDLE, .4 + noise(x * 2, y * 2) * .5, ix, iy);
      return toneOf(TOP, .4 + (noise(x * 1.5, y * 1.5) - .5) * .7 - (rut ? .24 : 0) + (dyke > 1.75 ? .2 : 0) + (fine > .95 ? .2 : 0), ix, iy);
    }
    if (dyke < 2.9 && isle > 0) { kinds[i] = KIND_GRASS; const l = DYKES.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1], over = (x - l[0]) * (l[3] - l[1]) - (y - l[1]) * (l[2] - l[0]), away = Math.sign(over) * ((l[3] - l[1]) - (l[2] - l[0])); return dyke > 2.72 ? toneOf(DEEP, .3, ix, iy) : rgb(...SEDGE[clamp(Math.floor(noise(x * 1.4, y * 1.4) * 2.6 + (away * .02 < 0 ? .4 : 1.6) + (fine - .5) * .9), 0, 4)]); } // its sides, one lit and one in shade
    if (board < .72 && isle > -1.4) { const l = BOARDS.reduce((a, q) => { const d = distanceTo([q], x, y); return d < a[0] ? [d, q] : a; }, [9])[1], len = Math.hypot(l[2] - l[0], l[3] - l[1]), along = ((x - l[0]) * (l[2] - l[0]) + (y - l[1]) * (l[3] - l[1])) / len * 2.1, slat = Math.floor(along); if (along - slat < .2 || hash(slat, l[0] * 3 | 0) > .94) return board < .12 ? rampOf(BARK)[1] : toneOf(DEEP, .2, ix, iy); return rampOf([146, 128, 104])[clamp((board > .6 ? 1 : 2) + (hash(slat, 9) > .55 ? 1 : 0) - (fine > .9 ? 1 : 0), 0, 4)]; }
    const pit = holeAt(x, y);
    if (isle < 0) {
      if (pit < 1) return toneOf(MUDS, .1 + pit * .4, ix, iy);
      if (isle > -.6 || noise(x * .7, y * .7) > .5) { kinds[i] = KIND_BANK; return toneOf(TOP, .1 + noise(x * 1.8, y * 1.8) * .6 + (fine - .5) * .2, ix, iy); }
      kinds[i] = KIND_GRASS; return frontKit.grassAt(SEDGE, x, y, fine);
    }
    kinds[i] = KIND_WATER;
    if (pit < .66) return pit < .56 ? toneOf(DEEP, .12 + noise(x * .9, y * 1.6) * .5 + (.5 - pit) * .3 + ((x - y) % 1.7 > 1.5 && fine > .5 ? .3 : 0), ix, iy) : toneOf(PUDDLE, .75, ix, iy);
    kinds[i] = KIND_BANK;
    if (pit < 1.1) { const [a, b] = [x, y]; const lit = holeAt(a - .25, b - .1) > holeAt(a + .25, b + .1) ? .26 : -.12; return toneOf(MUDS, .34 + lit + (noise(x * 2.2, y * 2.2) - .5) * .5 + (pit > .95 ? .2 : 0), ix, iy); } // the thrown-up rim
    const wet = sheet(x, y);
    if (wet > .56) return wet > .575 ? toneOf(PUDDLE, .2 + noise(x * .8, y * 1.7) * .6 + (fine > .985 ? .5 : 0), ix, iy) : toneOf(MUDS, .05, ix, iy);
    if (wet < .43 && noise(x * 1.1, y * 1.1) > .42) { kinds[i] = KIND_GRASS; return frontKit.grassAt(SEDGE, x, y, fine - .2); }
    return toneOf(MUDS, .14 + noise(x * 1.5, y * 1.5) * .6 + (fine - .5) * .2 + (wet > .53 ? -.15 : 0), ix, iy);
  }
  const GREYWOOD = [130, 118, 108];
  function drowned(x, y, high, seed) { // a dead tree with its boughs
    soft('log', [x - 2, y - 2, x + 2, y + 2], high + 1.4, stage => {
      if (stage) return flattened(x - .7, y - .3, x + .7, y + .3, seed, BARK, GREYWOOD);
      const lx = (hash(seed, 1) - .5) * 1.1, ly = (hash(seed, 2) - .5) * 1.1, P = t => [x + lx * t * t, y + ly * t * t, high * t], wood = () => hash(seed, 3) > .5 ? GREYWOOD : [104, 90, 84];
      capsule(P(0), P(.5), .26, .18, wood, 'rough'); capsule(P(.5), P(1), .18, .06, wood, 'rough');
      for (let k = 0; k < 7; k++) { const t = .36 + k * .09, a = k * 2.4 + seed, l = (1.5 - t) * (.7 + hash(k, seed) * .7), [px, py, pz] = P(t), q = [px + Math.cos(a) * l, py + Math.sin(a) * l, pz + l * .55]; capsule([px, py, pz], q, .09, .04, wood); capsule([lerp(px, q[0], .6), lerp(py, q[1], .6), lerp(pz, q[2], .6)], [q[0] + Math.cos(a + 1) * .4, q[1] + Math.sin(a + 1) * .4, q[2] + .1], .04, .03, wood); castShadow(q[0], q[1], q[2], .12); }
      for (let k = 0; k < 4; k++) { const a = k * 1.6 + seed; capsule([x, y, .2], [x + Math.cos(a) * .7, y + Math.sin(a) * .7, 0], .13, .05, wood); } for (let t = 0; t <= 1; t += .08) castShadow(...P(t), .18); cell(x, y, 1, 1);
    });
  }
  function ferryHouse(r, hurt) { // on posts above the water, with a landing and a lamp
    const [x0, y0, x1, y1] = r; house(x0, y0, x1, y1, 3.3, [116, 104, 92], [148, 126, 102], hurt); for (let x = x0; x <= x1 + .8; x += .04) for (let y = y1; y <= y1 + 1.1; y += .04) plot(x, y, .34, rampOf(WOOD)[(x * 2.2 % 1 + 1) % 1 < .14 ? 0 : 2]); for (const a of [.05, .5, .95]) bar([lerp(x0, x1, a), y1 + 1, 0], [lerp(x0, x1, a), y1 + 1, 1.3], .09, () => BARK); if (!hurt) { bar([x1 + .5, y1 + .3, .3], [x1 + .5, y1 + .3, 3], .07, () => BARK); sphere(x1 + .5, y1 + .3, 2.8, .2, [255, 206, 112], 'solid'); }
  }
  function boat(x, y, s, up) { // up: keel to the sky
    still([x - 2.6, y - 1.5, x + 2.6, y + 1.5], 1.8, () => { const wide = a => .85 * Math.sqrt(Math.max(0, 1 - (a / 2.2) ** 2)); for (let a = -2.15; a <= 2.15; a += .035) { const w = wide(a); for (let b = -w; b <= w; b += .035) { const d = Math.abs(b) / (w || 1); plot(x + a, y + b, up ? .85 * Math.sqrt(1 - d * d) + .05 : d > .86 ? .72 : .3, up ? rampOf([112, 92, 78])[Math.abs(b) < .07 ? 4 : (b * 4 % 1 + 1) % 1 < .16 ? 1 : b > 0 ? 2 : 3] : d > .86 ? rampOf([150, 128, 100])[4] : Math.abs((a + 3) % 1.1 - .5) < .14 ? rampOf(WOOD)[3] : rampOf([96, 80, 70])[1]); } for (let z = 0; !up && z <= .72; z += .04) { plot(x + a, y + w, z, rampOf([132, 108, 84])[z > .5 ? 3 : 2]); } } if (!up) bar([x - 1, y - .3, .8], [x + 1.6, y + .7, .6], .05, () => WOOD); castShadow(x, y, .4, .9); castShadow(x - 1, y, .4, .6); castShadow(x + 1, y, .4, .6); block(x - 1.7, y - .6, x + 1.7, y + .6, 1, 2); });
  }
  function fieldGun(x, y, face) { // left behind by its crew: only something to lie behind
    still([x - 2.6, y - 1.5, x + 2.6, y + 1.5], 2.6, () => { const PAINT = [104, 110, 92], f = face; for (const s of [-.62, .62]) { for (let q = 0; q < 6.283; q += .05) for (let r = 0; r <= .62; r += .05) if (r > .48 || r < .14 || Math.abs(Math.sin(q * 3)) < .16) for (const w of [0, .1]) plot(x + Math.cos(q) * r, y + s + w, .62 + Math.sin(q) * r, rampOf(r > .54 ? SOOT : WOOD)[r > .54 ? 1 : 3]); castShadow(x, y + s, .5, .5); } bar([x - 2.1 * f, y - .35, .12], [x, y - .1, .72], .1, () => PAINT); bar([x - 2.1 * f, y + .35, .12], [x, y + .1, .72], .1, () => PAINT); for (let b = -.85; b <= .85; b += STEP) for (let z = .4; z <= 1.5; z += STEP) plot(x + .3 * f, y + b, z, rampOf(PAINT)[z > 1.4 ? 4 : 3]); bar([x - .5 * f, y, 1], [x + 2.2 * f, y, 1.45], .13, () => PAINT); block(x - 1.7, y - .6, x + 1.7, y + .6, 1, 2); });
  }
  function cart(x, y, seed) { soft('crate', [x - 1.8, y - 1.4, x + 1.8, y + 1.4], 2, stage => { if (stage) return flattened(x - 1, y, x + 1, y, seed, WOOD, BARK); const tilt = (a, b, z) => [x + a, y + b, z + a * .28 + .3]; for (let a = -1.1; a <= 1.1; a += .04) for (let b = -.55; b <= .55; b += .04) plot(...tilt(a, b, .3), rampOf(WOOD)[(b * 5 % 1 + 1) % 1 < .2 ? 1 : 3]); for (const b of [-.55, .55]) bar(tilt(-1.1, b, .6), tilt(1.1, b, .6), .06, () => WOOD); for (const b of [-.75, .75]) for (let q = 0; q < 6.283; q += .06) for (const r of [.5, .55]) plot(x + .5 + Math.cos(q) * r, y + b, .62 + Math.sin(q) * r, rampOf(BARK)[3]); bar(tilt(-1.1, 0, .2), [x - 2, y + .3, .05], .06, () => WOOD); castShadow(x, y, .5, .8); block(x - 1, y - .45, x + 1, y + .45, 1); }); }
  function pickets(x0, y0, x1, y1, seed) { still([Math.min(x0, x1) - .5, Math.min(y0, y1) - .5, Math.max(x0, x1) + .5, Math.max(y0, y1) + .5], 1.6, () => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.3); let last = null; for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n), a = (hash(k, seed) - .5) * .5, top = [x + a, y + a * .4, .8 + hash(k, seed + 1) * .4]; bar([x, y, 0], top, .06, () => k % 3 ? BARK : RUSTY); if (last && hash(k, seed + 2) > .24) for (const z of [.95, .5]) for (let t = 0; t <= 1; t += .02) plot(lerp(last[0], top[0], t), lerp(last[1], top[1], t), lerp(last[2], top[2], t) * z - Math.sin(t * 3.14) * .22, rampOf(IRON)[t * 40 % 5 < 1 ? 3 : 1]); last = top; } }); } // old wire, rusted through: it holds nobody up
  function fallenSails(x, y) { still([x - 3.4, y - 3.4, x + 3.4, y + 3.4], 2.4, () => { for (let k = 0; k < 4; k++) { const a = .5 + k * 1.571, c = Math.cos(a), s = Math.sin(a); bar([x, y, .5], [x + c * 3, y + s * 3, .15 + (k % 2) * .5], .1, () => WOOD); for (let l = .8; l < 3; l += .06) for (let w = .1; w < .8; w += .07) if (hash(k, 3) < .8 && (l * 2.4 % 1 < .24 || w > .7)) plot(x + c * l - s * w, y + s * l + c * w, .5 - l * .1 + (k % 2) * l * .16, rampOf(WOOD)[3]); } sphere(x, y, .6, .32, IRON, 'solid'); castShadow(x, y, .3, 1.4); cellsIn([x - .8, y - .8, x + .8, y + .8], (a, b) => { if (Math.hypot(a - x, b - y) < .8) cell(a, b, 1, 2); }); }); }
  function placeSwamp() {
    const sit = (u, v, a, b) => { const [x, y] = at(u, v); return [x - a, y - b, x + a, y + b].map(q => Math.round(q * 2) / 2 + .16); }, S1 = [116, 104, 92], S2 = [142, 124, 96];
    const pair = (r, name, own, foe, tall) => { building(r, tall + 3, 650, k => k < 2 ? own(r, k === 1) : ruin(...r, WOOD, 33, .5, 90), name[0]); const q = turned(r); building(q, tall + 3, 650, k => k < 2 ? foe(q, k === 1) : ruin(...q, WOOD, 47, .5, 90), name[1]); };
    const hut = (z, c, w) => (r, k) => house(...r, z, c, w, k);
    pair(sit(21, 18.6, 2.2, 1.8), ['포병 막사', '뱃사공 집'], hut(3.2, SLATE, [134, 118, 98]), ferryHouse, 4);
    pair(sit(-31.4, 9.4, 1.9, 1.8), ['양수장', '수문지기 집'], hut(4.4, SLATE, [156, 104, 86]), hut(3.4, TILE, STONE), 5);
    pair(sit(-30, -1.6, 2.2, 1.9), ['잠긴 농가', '방앗간 창고'], hut(3.4, S2, STONE), hut(3.4, S1, WOOD), 4);
    pair(sit(-7.6, 29.8, 2, 1.7), ['건물', '건물'], hut(3, S1, [128, 112, 96]), hut(3, S2, [128, 112, 96]), 4);
    pair(sit(-11, 13.6, 1.9, 1.7), ['둑지기 집', '둑지기 집'], hut(3.2, S2, STONE), hut(3.2, S1, STONE), 4);
    both(s => {
      const P = (u, v) => at(u, v).map(q => (q + .04) * s);
      if (s > 0) { fieldGun(...P(13.6, 24.9), -1); fieldGun(...P(18.4, 24.2), -1); fieldGun(...P(11.6, 17.6), -1); boat(...P(3.4, 9.6), 1, false); boat(...P(-20.2, 16.3), 1, true); } else { boat(...P(13.6, 24.9), 1, true); boat(...P(18.4, 24.2), 1, false); boat(...P(11.6, 17.6), 1, true); boat(...P(3.4, 9.6), 1, true); boat(...P(-20.2, 16.3), 1, false); }
      cart(...P(-8, 7.5), 3); cart(...P(-20.3, 25.7), 9); cart(...P(11.1, 25.9), 14); fallenSails(...P(-20.6, -.4));
      for (const [k, [a, b, c, d]] of [[6, 6.4, 12, 7.4], [-13, 4.6, -18.6, 3.6], [-2, 18.6, 4, 20.6], [12.6, 13.4, 16.4, 12], [-16.6, -4, -20.6, -7], [20, 6.4, 25.4, 8], [2.6, -5.4, 8.6, -6.6]].entries()) pickets(...P(a, b), ...P(c, d), k * 9);
    });
    mapKit.bags(nudge([[...at(0.5, 5.5), true, 3, 1], [...at(3.6, 1.2), false, 4, 1], [...at(-5.1, 1.5), false, 3, 1], [...at(13.8, 16.2), true, 5, -1], [...at(11.1, 18.6), false, 4, -1], [...at(-1.5, 11), false, 4, 1], [...at(-23.1, 7.3), true, 4, 1], [...at(-21, 4), false, 4, 1], [...at(-28, 0.4), false, 3, 1], [...at(-27.2, 18), true, 4, 1], [...at(-10.7, 14.1), true, 3, 1], [...at(8.4, 5.4), true, 4, 1], [...at(20.4, 1.4), false, 3, 1], [...at(3.6, 14.4), false, 3, 1], [...at(8, 13), true, 3, 1], [...at(-14, 6.4), true, 3, 1], [...at(16.6, 8.4), false, 3, 1]]));
    mapKit.crates(nudge([[...at(24.8, 15), 1], [...at(8, 18), .8], [...at(-28.7, 14.5), 1], [...at(-23.7, 10.9), .9], [...at(-9.5, 23.3), 1]])); mapKit.tents([[...at(-18.4, 28.6), 1], [...at(-14, 32), 1]].map(([x, y]) => [x - 1.5, y - 1.5, x + 1.5, y + 1.5].map(v => Math.round(v * 2) / 2 + .1)));
    const spots = [], inFront = (x, y) => swampFlags.some(([, , a, b]) => Math.abs(uOf(x - a, y - b)) < 2.2 && Math.abs(vOf(x - a, y - b) - 5) < 5.5), free = (x, y, r) => toDyke(x, y) > 2.9 && !inFront(x, y) && !inFront(-x, -y) && // none before a flag
      toBoard(x, y) > 1.5 && holeAt(x, y) > 1.05 && !swampFlags.some(([, kind, a, b]) => Math.hypot(a - x, b - y) < (kind === 'base' ? 7 : 4.6)) && !spots.some(([a, b]) => Math.hypot(a - x, b - y) < r || Math.hypot(a + x, b + y) < r) && !things.some(t => x > t.rect[0] - 1 && x < t.rect[2] + (t.hp ? 2 : 1) && y > t.rect[1] - 1 && y < t.rect[3] + (t.hp ? 2 : 1));
    for (let k = 0; k < 2400 && spots.length < 44; k++) { const x = (hash(k, 811) - .5) * 64, y = (hash(k, 812) - .5) * 64; if (vOf(x, y) < 0 || edgeOf(x, y) > .92 || !free(x, y, 2.6)) continue; spots.push([Math.round(x * 2) / 2 + .25, Math.round(y * 2) / 2 + .25]); }
    for (const [k, [x, y]] of spots.entries()) both(s => k % 5 < 2 ? drowned(x * s, y * s, 3.6 + hash(k, 5) * 2.6, k * 7 + 1) : stump(x * s, y * s, 1.1 + hash(k, 6) * 2.6, k * 7));
  }
  const rim = (x, y) => { const h = holeAt(x, y); return h > .62 && h < 1.05; };
  MAPS.push({ ...none, name: '포탄 구덩이 늪', about: '둑과 널빤지 길만 남기고 물에 잠긴, 포탄 구덩이투성이 들판', hint: '안개 띠가 들판을 천천히 오갑니다. 그 안에서는 몇 걸음 앞만 보이고 밖에서도 보이지 않으니, 안개와 함께 움직이세요', ground: swampGround, place: placeSwamp, craters: [], turf: .05, grass: SEDGE, mist: true, firm, dug: (x, y) => firm(x, y) || toBoard(x, y) < .95 || pool(x, y) ? 0 : 2, shut: (x, y) => !firm(x, y) && toBoard(x, y) > .9 && pool(x, y), rims: rim, roof: '#7a7268', song: 13, leafTones: [[110, 100, 84], [88, 82, 70], [134, 122, 98]],
    bases: [at(-14, 26.4), at(14, -26.4)], front: [Math.atan2(-at(-14, 26.4)[1], -at(-14, 26.4)[0]), Math.atan2(at(-14, 26.4)[1], at(-14, 26.4)[0])], points: points(swampFlags) });
}
// Battlefields for the Soviet story, first half; the second is maps-soviet2.js. Everything is turned through the middle: (x, y) also stands at (-x, -y).
//   the log village        one long street of log houses under thatch between two bends of a river. A thatched house that is hit catches fire, and with it perhaps its neighbour (`thatch`)
//   the station square     a small town round a square with a tram; goods trains stop by turns at two sidings on the rim and leave crates on the platform (`supply`)
// First what both files build with (sovietKit), then the two rules, then the two maps.
const sovietKit = {};
{
  const { still, soft, turned, bakeSet, distanceTo } = storyKit, { IRON, RUSTY, SOOT } = frontKit;
  const LOG = [[142, 106, 74], [128, 94, 66], [152, 118, 84]], GREYLOG = [[128, 114, 100], [114, 102, 92], [140, 126, 110]], STRAW = [[196, 164, 96], [172, 140, 80], [150, 124, 78]], ASHES = [[58, 52, 56], [80, 72, 72], [104, 94, 90], [134, 124, 116]], SNOWY = [222, 230, 240];
  const out = v => v + Math.sign(v) * 1e-5, seal = (x0, y0, x1, y1, value, strength = value) => block(out(x0), out(y0), out(x1), out(y1), value, strength); // a number on the border between two squares falls to the outer one on both halves
  const iron = () => IRON, wood = () => WOOD, both = f => { f(1); f(-1); }, slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)];
  const bar = (a, b, r, c = wood, mode = 'solid') => { capsule(a, b, r, r, c, mode); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .5); for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), r + .06); };
  const boxed = (x0, y0, x1, y1, pad = 1) => [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad];
  const within = (list, x, y) => list.find(([a, b, c, d]) => x > a && x < c && y > b && y < d);

  /* ---------- log houses ---------- */
  function logSide(face, from, to, wall, z1, set, burnt = () => false) { // one wall of round logs; face: 'y' looks to the lower left, 'x' to the lower right
    for (let a = from; a <= to; a += STEP) for (let z = 0; z <= z1; z += STEP) {
      const course = Math.floor(z / .42), f = z / .42 - course, base = face === 'y' ? 3 : 2, c = burnt(a, z) ? SOOT : set[Math.floor(hash(course, Math.round(wall * 7)) * 3)];
      const color = rampOf(c)[clamp(base + (f > .62 ? 0 : f > .2 ? 0 : -1) + (f > .8 ? 1 : 0) - (f < .08 ? 1 : 0) - (hash(Math.floor(a * 1.3 + course * 5), course) > .86 ? 1 : 0), 0, 4)];
      if (face === 'y') plot(a, wall, z, color); else plot(wall, a, z, color);
    }
  }
  function thatchRoof(x0, y0, x1, y1, z, rise, seed, hurt, snowed) { // thick straw with a ragged edge
    const yc = (y0 + y1) / 2, half = (y1 - y0) / 2, tone = STRAW[seed % 2];
    for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .035) {
      const q = Math.abs(y - yc) / half, ragged = noise(x * 5, seed) * .1; if (q > 1 - ragged || hurt && holed(x, y)) continue;
      const layer = q * half * 1.9 + noise(x * 2.4, seed + 3) * .22, step = layer % 1, streak = noise(x * 7, Math.floor(layer) * 3 + (y > yc ? 9 : 0)), moss = noise(x * .8 + seed, y * .8) > .7;
      const white = snowed && noise(x * 1.1, y * 1.1 + seed) > .2 + q * .1;
      plot(x, y, z + rise * (1 - q * q * .25 - q * .75) + (1 - step) * .07, rampOf(white ? SNOWY : hurt && noise(x * 1.4, y * 1.4) > .4 ? SOOT : moss ? [132, 128, 74] : tone)[clamp((y > yc ? 3 : 1) + (streak > .66 ? 1 : streak < .3 ? -1 : 0) - (step > .86 ? 1 : 0), 0, 4)]);
    }
    if (hurt) return;
    for (let x = x0; x <= x1; x += .04) for (let h = 0; h < .34 + noise(x * 6, seed) * .12; h += STEP) plot(x, y1 - .06, z + h - .16, rampOf(tone)[noise(x * 8, 2) > .5 ? 2 : 1]); // the cut edge of the straw
    for (let y = y0; y <= y1; y += .035) for (let h = 0; h < .3; h += STEP) { const q = Math.abs(y - yc) / half; plot(x1, y, z + rise * (1 - q * q * .25 - q * .75) - h, rampOf(tone)[h < .1 ? 2 : 1]); }
    capsule([x0 + .1, yc, z + rise], [x1 - .1, yc, z + rise], .17, .17, () => snowed ? SNOWY : STRAW[2], 'rough');
    for (let x = x0 + .5; x < x1 - .2; x += .75) for (const s of [-1, 1]) capsule([x, yc - s * .12, z + rise + .28], [x + .1, yc + s * .5, z + rise - .16], .05, .05, () => BARK, 'solid'); // crossed sticks hold the ridge down
  }
  function izba([x0, y0, x1, y1], z1, seed, stage, { set = LOG, snowed = false } = {}) {
    const rise = (y1 - y0) * .52, yc = (y0 + y1) / 2, half = (y1 - y0) / 2, n = Math.max(2, Math.floor((x1 - x0) / 1.7)), PAINT = [[104, 146, 164], [206, 204, 192], [122, 148, 112]][seed % 3];
    if (stage > 1) return embers([x0, y0, x1, y1], seed);
    const hurt = stage === 1, burnt = (a, z) => hurt && z > z1 * .45 + noise(a * 1.3, seed) * 1.2;
    logSide('y', x0, x1, y1, z1, set, burnt); logSide('x', y0, y1, x1, z1, set, burnt);
    if (hurt) for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, z1 - .2, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]);
    for (let z = .2, k = 0; z < z1; z += .42, k++) { capsule([x1, y1, z], [x1 + .22, y1, z], .19, .19, () => hurt && z > 1.4 ? SOOT : set[k % 3], 'solid'); capsule([x1, y1, z + .2], [x1, y1 + .22, z + .2], .18, .18, () => hurt && z > 1.2 ? SOOT : set[(k + 1) % 3], 'solid'); capsule([x0, y1, z + .2], [x0, y1 + .22, z + .2], .18, .18, () => set[(k + 1) % 3], 'solid'); capsule([x1, y0, z], [x1 + .22, y0, z], .18, .18, () => set[k % 3], 'solid'); } // the logs cross at the corners
    for (let y = y0; y <= y1; y += STEP) for (let h = 0; h <= rise * (1 - Math.abs(y - yc) / half) - .1; h += STEP) if (!hurt || !holed(x1, y)) plot(x1, y, z1 + h, rampOf(hurt ? SOOT : set[1])[(y * 3.2 % 1 + 1) % 1 < .14 ? 1 : 2]); // boards in the gable
    for (let k = 0; k < n; k++) {
      const cx = lerp(x0, x1, (k + .5) / n), door = k === n >> 1;
      opening('y', cx, y1, door ? 0 : 1.05, door ? 2.1 : 1.95, door ? .46 : .34);
      if (!door && !hurt) for (const s of [-1, 1]) for (let a = .38; a < .66; a += STEP) for (let z = 1.02; z < 2; z += STEP) plot(cx + s * a, y1 + .1, z, rampOf(PAINT)[a > .6 || z > 1.92 ? 2 : 3]);
    }
    opening('x', yc, x1, 1.05, 1.95, .34);
    if (!hurt) for (const s of [-1, 1]) for (let a = .38; a < .66; a += STEP) for (let z = 1.02; z < 2; z += STEP) plot(x1 + .1, yc + s * a, z, rampOf(PAINT)[a > .6 || z > 1.92 ? 1 : 2]);
    if (hurt) for (let x = x0 + .4; x < x1; x += .9) for (const s of [-1, 1]) capsule([x, yc, z1 + rise * .9], [x, s < 0 ? y0 : y1, z1], .08, .08, () => SOOT, 'rough');
    thatchRoof(x0 - .5, y0 - .6, x1 + .55, y1 + .6, z1 - .15, rise + .35, seed, hurt, snowed);
    if (!hurt) { box(x0 + .8, yc - .75, z1 + .5, x0 + 1.35, yc - .2, z1 + rise + .55, [178, 166, 150], x0); }
    shadowBox(x0 - .2, y0 - .2, x1 + .2, y1 + .3, z1 + rise * .5); shadowBox(x0, yc - .4, x1, yc + .4, z1 + rise);
    seal(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function embers([x0, y0, x1, y1], seed) { // what the fire leaves: the stove with its chimney, and black stumps of the walls
    const xc = lerp(x0, x1, .42), yc = (y0 + y1) / 2, coal = () => SOOT;
    for (let x = x0 - .5; x <= x1 + .5; x += STEP) for (let y = y0 - .5; y <= y1 + .5; y += STEP) { const rim = Math.min(x - x0, x1 - x, y - y0, y1 - y); if (rim + noise(x * 1.7, y * 1.7) * .9 > .35) plot(x, y, .03 + Math.max(0, noise(x * 1.1 + seed, y * 1.1) - .45) * .5, rampOf(noise(x * 2.2, y * 2.2) > .6 ? ASHES[2] : SOOT)[clamp(Math.floor(noise(x * 4, y * 4) * 4), 0, 3)]); }
    const row = (ax, ay, bx, by, q) => { const long = Math.hypot(bx - ax, by - ay); for (let z = .2, k = 0; z < 1.3; z += .4, k++) { let a = hash(k, seed + q) * .8; while (a < long - .5) { const b = Math.min(long, a + .8 + hash(Math.floor(a * 3), seed + q + k) * 1.6); if (hash(Math.floor(a * 5), q + k * 3) > k * .3) capsule([lerp(ax, bx, a / long), lerp(ay, by, a / long), z], [lerp(ax, bx, b / long), lerp(ay, by, b / long), z], .2, .17, zz => k > 1 ? DARK : SOOT, 'rough'); a = b + .2; } } for (let a = 0; a < long; a += .4) castShadow(lerp(ax, bx, a / long), lerp(ay, by, a / long), .5, .4); };
    row(x0, y0, x1, y0, 1); row(x0, y0, x0, y1, 2); row(x0, y1, x1, y1, 3); row(x1, y0, x1, y1, 4);
    box(xc - .8, yc - .6, 0, xc + .7, yc + .6, 1.25, [206, 196, 180], seed); box(xc - .7, yc - .35, 1.25, xc - .1, yc + .25, 3.5, [186, 172, 156], seed + 2); for (let a = -.25; a < .3; a += STEP) for (let z = .2; z < .75; z += STEP) plot(xc + a, yc + .64, z, rampOf(DARK)[1]); shadowBox(xc - .7, yc - .4, xc + .6, yc + .4, 1.2); shadowBox(xc - .6, yc - .2, xc - .2, yc + .1, 3.4);
    for (let k = 0; k < 4; k++) { const a = hash(k, seed + 7) * 6.283; capsule([lerp(x0, x1, .25 + hash(k, seed + 8) * .5), yc, .25], [lerp(x0, x1, hash(k, seed + 9)), yc + Math.sin(a) * 1.6, .7 * hash(k, seed + 4) + .1], .13, .1, coal, 'rough'); }
    for (let a = x0; a < x1; a += .5) for (const y of [y0, y1]) if (Math.abs(a - (x0 + x1) / 2) > .9) seal(a, y, a, y, 1, 2);
    for (let a = y0; a < y1; a += .5) for (const x of [x0, x1]) if (Math.abs(a - yc) > .9) seal(x, a, x, a, 1, 2);
    seal(xc - .7, yc - .5, xc + .6, yc + .5, 2);
  }
  function izbas(list, more) { // [rect, height]: each and its twin; they burn, see LANDLAW.thatch
    for (const [n, [rect, z = 2.5]] of list.entries()) [rect, turned(rect)].forEach((r, k) => { building(r, z + 4, 520, stage => izba(r, z, n * 2 + k + 1, stage, more), '초가집'); things[things.length - 1].thatch = true; });
  }

  /* ---------- the yard ---------- */
  function pieces(kind, list, size, high, a0, b0, paint) { // a long fence or hedge in short pieces, so that a tank opens a gap; the same squares are shut on both halves
    list.forEach(([x0, y0, x1, y1], n) => { const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / size)); both(s => { for (let k = 0; k < count; k++) {
      const a = s * lerp(x0, x1, k / count), b = s * lerp(y0, y1, k / count), c = s * lerp(x0, x1, (k + 1) / count), d = s * lerp(y0, y1, (k + 1) / count), seed = n * 17 + k * 5 + (s < 0 ? 300 : 0), long = Math.hypot(c - a, d - b);
      soft(kind, boxed(a, b, c, d), high, stage => { if (stage) return flattened(a, b, c, d, seed, a0, b0); paint(t => [lerp(a, c, t), lerp(b, d, t)], long, seed); for (let t = 0; t <= 1; t += .1) seal(lerp(a, c, t), lerp(b, d, t), lerp(a, c, t), lerp(b, d, t), 1); });
    } }); });
  }
  const wattles = list => pieces('fence', list, 2, 1.6, WOOD, BARK, (at, long, seed) => { // woven from twigs
    for (let t = 0; t <= 1; t += .025 / long) { const [x, y] = at(t), u = t * long * 5.5; for (let z = .08; z < .92; z += STEP) { const twig = Math.floor(z * 8), over = Math.sin(u * 1.14 + twig * 3.1416) > 0; plot(x + (over ? .05 : -.02), y + (over ? .05 : -.02), z, rampOf(hash(twig, seed) > .5 ? [146, 116, 82] : [122, 96, 72])[clamp((over ? 3 : 1) + (z * 8 % 1 < .25 ? -1 : 0), 0, 4)]); } }
    for (let t = 0; t <= 1.01; t += .5 / long) { const [x, y] = at(t); capsule([x, y, 0], [x, y, 1.05 + hash(Math.round(t * 9), seed) * .3], .06, .05, () => BARK, 'solid'); castShadow(x, y, .5, .3); castShadow(x, y, .85, .2); }
  });
  const railings = list => pieces('fence', list, 2.4, 1.6, IRON, SOOT, (at, long) => { // iron railings on a low kerb
    for (let t = 0; t <= 1; t += .03 / long) { const [x, y] = at(t); for (let z = 0; z < .22; z += STEP) plot(x, y + .06, z, rampOf(STONE)[2]); plot(x, y, .24, rampOf(STONE)[4]); for (const z of [.5, 1.05]) plot(x, y, z, rampOf(IRON)[1]); }
    for (let t = 0; t <= 1.001; t += .3 / long) { const [x, y] = at(t); capsule([x, y, .2], [x, y, 1.3], .035, .02, () => [70, 78, 88], 'solid'); castShadow(x, y, .6, .12); }
  });
  const clipped = (list, tones = [LEAF_DEEP, LEAF_MID], cap) => pieces('hedge', list, 2.4, 2, tones[0], tones[1], (at, long, seed) => { // a hedge cut square; cap: snow on it
    for (let n = 0; n < long * 90; n++) { const [x, y] = at(hash(n, seed)), z = hash(n, seed + 1) * 1.15, w = (hash(n, seed + 2) - .5) * .7, top = z > .9; sphere(x + w, y + w * .6 + (hash(n, seed + 3) - .5) * .5, z + .08, .17, top && cap ? cap : tones[top || hash(n, seed + 4) > .62 ? 1 : 0], 'rough'); }
    for (let t = 0; t <= 1; t += .3 / long) { const [x, y] = at(t); castShadow(x, y, .4, .45); castShadow(x, y, 1, .35); }
  });
  function garden([x0, y0, x1, y1], k) { // cabbages, pumpkins and beets in rows; nobody hides behind them
    still([x0, y0, x1, y1], 1, () => {
      for (let y = y0 + .4, row = 0; y < y1 - .1; y += .72, row++) for (let x = x0 + .3; x < x1 - .1; x += .5) {
        const what = (row + k) % 5, h = hash(Math.round(x * 9), Math.round(y * 9)), px = x + h * .12, py = y + h * .1; if (h > .88) continue;
        if (what < 2) { sphere(px, py, .12, .22, [98, 128, 78], 'rough'); sphere(px, py, .24, .13, what ? [150, 104, 130] : [164, 186, 122], 'solid'); }
        else if (what === 2) { if (h > .45) sphere(px, py, .14, .2, [212, 128, 58], 'solid'); else sphere(px, py, .05, .16, [86, 110, 60], 'rough'); }
        else for (let q = 0; q < 3; q++) capsule([px, py, 0], [px + (hash(q, h * 99) - .5) * .4, py + (hash(q + 3, h * 99) - .5) * .3, .34], .05, .04, () => what === 3 ? [110, 140, 66] : [136, 82, 78], 'solid');
        castShadow(px, py, .1, .2);
      }
    });
  }
  function sunflowers(x0, y0, x1, y1) { both(s => { const a = x0 * s, b = y0 * s, c = x1 * s, d = y1 * s, n = Math.round(Math.hypot(c - a, d - b) / .55); soft('fence', boxed(a, b, c, d), 2.6, stage => { if (stage) return flattened(a, b, c, d, 9, [110, 130, 60], [226, 180, 64]); for (let k = 0; k <= n; k++) { const x = lerp(a, c, k / n) + s * (hash(k, x0) - .5) * .3, y = lerp(b, d, k / n) + s * (hash(k, y0) - .5) * .3, z = 1.3 + hash(k, 5) * .7; capsule([x, y, 0], [x, y, z], .05, .04, () => [104, 126, 60], 'solid'); sphere(x - .1, y + .1, z * .5, .15, [98, 126, 62], 'rough'); sphere(x + .12, y, z * .7, .14, [122, 146, 70], 'rough'); sphere(x, y, z, .26, [228, 178, 58], 'solid'); sphere(x + .07, y + .07, z + .02, .15, [96, 64, 46], 'solid'); castShadow(x, y, z * .7, .2); seal(x, y, x, y, 1); } }); }); }
  function haycock(x, y, k = 0) { both(s => soft('hay', [x * s - 1.7, y * s - 1.7, x * s + 1.7, y * s + 1.7], 3.2, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - 1, b - .6, a + 1, b + .6, k, HAY, STRAW[1]); for (let z = 0; z < 2.35; z += .09) { const r = 1.15 * Math.sqrt(1 - (z / 2.5) ** 2) * (z < .4 ? .82 + z * .45 : 1); for (let n = 0; n < 34; n++) { const q = hash(n, Math.round(z * 30) + k) * 6.283; sphere(a + Math.cos(q) * r, b + Math.sin(q) * r, z, .13, hash(n, z * 9) > .75 ? [226, 196, 116] : HAY, 'rough'); } } capsule([a, b, 2.2], [a + .08, b, 3], .06, .05, () => BARK, 'solid'); for (let z = .2; z < 2.2; z += .4) castShadow(a, b, z, 1.15 - z * .3); seal(a - .8, b - .8, a + .8, b + .8, 1); })); }
  function sweepWell(x, y, k = 0) { // a frame of logs, and the long beam that lifts the bucket
    still([x - 3, y - 2.4, x + 2.6, y + 2.4], 6, () => {
      box(x - .7, y - .7, 0, x + .7, y + .7, .9, LOG[k % 3], k); for (let a = -.5; a <= .5; a += STEP) for (let b = -.5; b <= .5; b += STEP) plot(x + a, y + b, .93, rampOf([54, 84, 98])[a + b < -.3 ? 0 : 2]);
      for (let z = .1; z < .9; z += .27) for (const [a, b, c, d] of [[-.85, .72, .85, .72], [.72, -.85, .72, .85]]) capsule([x + a, y + b, z], [x + c, y + d, z], .12, .12, () => LOG[(z * 9 | 0) % 3], 'solid');
      bar([x - 1.7, y - .1, 0], [x - 1.6, y - .1, 3.1], .13); bar([x - 2.8, y - .1, 1.5], [x + .1, y, 5], .08); capsule([x - 2.8, y - .1, 1.35], [x - 2.5, y - .1, 1.7], .22, .16, () => BARK, 'rough'); capsule([x + .1, y, 5], [x + .1, y, 1.5], .03, .03, iron, 'solid'); capsule([x + .1, y, 1.2], [x + .1, y, 1.5], .15, .18, () => RUSTY, 'solid');
      shadowBox(x - .6, y - .6, x + .6, y + .6, .8); seal(x - .6, y - .6, x + .6, y + .6, 1, 2);
    });
  }
  function cart(x, y, load = 0) { // a farm cart with its shafts on the ground
    soft('crate', [x - 2.2, y - 1.3, x + 2.4, y + 1.3], 2.2, stage => {
      if (stage) return flattened(x - 1, y - .5, x + 1, y + .5, x, WOOD, BARK);
      for (const a of [-.8, .75]) for (const b of [-.72, .72]) { for (let q = 0; q < 6.283; q += .1) sphere(x + a + Math.cos(q) * .42, y + b, .45 + Math.sin(q) * .42, .07, BARK, 'solid'); for (let q = 0; q < 3.1; q += .8) capsule([x + a - Math.cos(q) * .4, y + b, .45 - Math.sin(q) * .4], [x + a + Math.cos(q) * .4, y + b, .45 + Math.sin(q) * .4], .04, .04, wood, 'solid'); }
      box(x - 1.3, y - .55, .62, x + 1.2, y + .55, .74, WOOD, 3); for (const b of [-.6, .6]) for (const z of [.86, 1.08]) capsule([x - 1.35, y + b, z], [x + 1.25, y + b, z + .06], .06, .06, wood, 'solid'); for (const b of [-.4, .4]) capsule([x + 1.2, y + b, .7], [x + 2.3, y + b, .1], .06, .05, wood, 'solid');
      if (load) for (let n = 0; n < 60; n++) sphere(x + (hash(n, 3) - .5) * 2.2, y + (hash(n, 4) - .5) * .9, .85 + hash(n, 5) * .55, .2, load > 1 ? [[212, 128, 58], [164, 186, 122]][n % 2] : HAY, 'rough');
      for (let a = -1.2; a < 1.2; a += .3) castShadow(x + a, y, .8, .5); seal(x - 1.2, y - .5, x + 1.2, y + .5, 1);
    });
  }
  function woodpile(x, y, along) { both(s => { const a = x * s, b = y * s, L = 1.3; still([a - 1.8, b - 1.8, a + 1.8, b + 1.8], 1.6, () => { for (let row = 0; row < 4; row++) for (let k = 0; k < 8 - (row > 2 ? 2 : 0); k++) { const t = -L + (k + (row % 2) * .5) * .34, z = .17 + row * .29, c = LOG[(k * 3 + row) % 3]; if (along) { capsule([a + t, b - .4, z], [a + t, b + .4, z], .16, .16, () => c, 'solid'); sphere(a + t, b + .46, z, .13, [214, 180, 130], 'solid'); } else { capsule([a - .4, b + t, z], [a + .4, b + t, z], .16, .16, () => c, 'solid'); sphere(a + .46, b + t, z, .13, [196, 162, 116], 'solid'); } } const u = along ? L : .45, v = along ? .45 : L; shadowBox(a - u, b - v, a + u, b + v, 1.1); seal(a - u, b - v, a + u, b + v, 1, 2); }); }); }

  /* ---------- trees ---------- */
  const BIRCHBARK = [226, 222, 210];
  function birch(tones) { return (x, y, scale, count, seed) => { // a thin white trunk and hanging twigs
    const lean = (hash(seed, 1) - .5) * .8, at = t => [x + lean * t * scale, y - lean * .5 * t * scale, t * 6 * scale];
    capsule(at(0), at(.9), .2 * scale, .08 * scale, z => hash(Math.floor(z * 5), seed) > .7 ? DARK : BIRCHBARK, 'solid');
    for (let n = 0; n < count; n++) {
      const k = n + seed, h = .3 + .72 * Math.sqrt(hash(k, 9)), wide = 1.35 * Math.sin(Math.min(1, (1.08 - h) * 1.55) * 1.571) * (h < .42 ? .72 : 1), a = hash(k, 7) * 6.283, d = Math.sqrt(hash(k, 8)) * wide * scale, [tx, ty, tz] = at(h);
      const lx = tx - x + Math.cos(a) * d, ly = ty - y + Math.sin(a) * d, lz = tz - d * .5, tone = hash(k, 10) * .8 + h * .35 - d * .1;
      capture = [];
      sphere(x + lx, y + ly, lz, (.16 + hash(k, 11) * .14) * scale, tones[tone > .72 ? 2 : tone > .34 ? 1 : 0], 'rough');
      leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .32 * scale, pixels: capture });
      capture = null;
    }
  }; }
  const BIRCHES = () => { MAPS.find(m => m.name === '가을 산울타리').prepare(); bakeSet(60, [[1.02, 300, 6100], [.86, 250, 6700], [1.14, 330, 7300]], birch([[134, 110, 48], [196, 158, 62], [232, 200, 98]])); }; // 60 to 62: golden birches beside the autumn trees of the hedgerows
  function trees(spots, kinds) { const n = TREES.length; plant(spots.map(([x, y]) => [x + Math.sign(x) * .03, y + Math.sign(y) * .03])); for (let k = n; k < TREES.length; k++) TREES[k].kind = kinds[(k - n) % kinds.length]; } // plant() with kinds of its own

  /* ---------- fire and smoke, and colours laid on the ground ---------- */
  function blob(x, y, d, size, c) { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) dot(x + i, y + j, d, c); }
  function blaze([x0, y0, x1, y1], z, seed, hot, left, top) { // tongues over the whole roof; hot: 0 to 1
    const n = 620 * hot;
    for (let k = 0; k < n; k++) {
      const t = (battle.time * (.8 + hash(k, seed) * .8) + hash(k, seed + 1)) % 1, x = lerp(x0, x1, hash(k, seed + 2)), y = lerp(y0, y1, hash(k, seed + 3)), p = project(x, y, z * hash(k, seed + 4) ** .5), reach = 12 + hash(k, seed + 5) * 16 * hot, sway = Math.sin(battle.time * 5 + k) * t * 3;
      blob(p.sx - left + sway, p.sy - top - t * reach, p.d + 3, t < .7 ? 2 : 1, t > .85 && k % 3 === 0 ? SMOKE[3] : HEAT[clamp(Math.floor(t * 3.6 + hash(k, seed + 6) * 1.2), 0, 4)]);
    }
  }
  function plume(x, y, z, thick, seed, left, top, pale) { // smoke that leans with the wind
    const g = project(x, y, z);
    for (let n = 0; n < 260 * thick; n++) {
      const t = (battle.time * .28 + hash(n, seed)) % 1, w = 5 + t * 20 * (.5 + thick * .5); if (hash(n, seed + 1) < t * .75) continue;
      blob(g.sx - left + (hash(n, seed + 2) - .5) * w + t * t * 34, g.sy - top - t * 62 * (.55 + thick * .45), g.d + 6, t < .25 ? 2 : 3, SMOKE[clamp((pale ? 0 : 3) + (pale ? 1 : -1) * Math.floor(t * 1.8 + hash(n, seed + 3) * .8), 0, 3)]);
    }
  }
  function onFloor(k, color, left, top) { // one pixel of the map, only where the open ground shows
    const x = k % MAP_W - left, y = (k / MAP_W | 0) - top;
    if (x < 0 || y < 0 || x >= VW || y >= VH || map.zb[k] !== groundZ[k] || groundShown.deep[k] !== map.zb[k]) return;
    view[y * VW + x] = color;
  }
  Object.assign(sovietKit, { seal, LOG, GREYLOG, STRAW, ASHES, SNOWY, both, slant, bar, boxed, within, logSide, thatchRoof, izba, izbas, pieces, wattles, railings, clipped, garden, sunflowers, haycock, sweepWell, cart, woodpile, birch, BIRCHES, trees, blob, blaze, plume, onFloor });
}

/* ---------- the rule of the thatch ---------- */
{
  const { blaze, plume } = sovietKit;
  const rule = { smoulder: 6, burn: 30, falls: .45, near: 4.6, spread: .5, after: 9, least: .6 }; // seconds of smoke before the flames and until the house is down; falls: share of the fire after which the roof is gone; how near a neighbour is, the chance that he catches, and when; least: a shell of this size sets fire
  const roofs = () => things.filter(t => t.thatch); // the houses are known by their number in this list, which never changes
  const state = () => battle.thatch ||= { list: [], look: 0 }; // list: { n, at: when it began, lit, fallen, done, passed }
  function light(t, late = 0) {
    const n = roofs().indexOf(t), q = state();
    if (n < 0 || t.stage > 1 || q.list.some(f => f.n === n)) return;
    q.list.push({ n, at: battle.time + late, lit: false, fallen: false, done: false, passed: false });
    const s = guestOf(t); if (s && s.team === me) tell(`${s.name}: 지붕에 연기가 납니다. 곧 나와야 합니다`);
  }
  const hurt = (t, share) => { if (t.hp > t.full * share) batter(t, (t.hp - t.full * share) * 1.2); }; // batter() rolls dice around the number
  LANDLAW.thatch = {
    rule,
    burst(b) { if (b.w.size >= rule.least) for (const t of roofs()) if (gapTo(t, b.x, b.y) < 1.4) light(t); },
    step(dt) {
      const q = state(); let all = null;
      if ((q.look -= dt) < 0) { // flames that lick at the walls
        q.look = .5; all = roofs();
        for (const f of battle.fires || []) for (const t of all) if (gapTo(t, f.x, f.y) < 1.2) light(t);
        for (const j of battle.jets || []) if (j.hit) for (const t of all) if (gapTo(t, j.x + Math.cos(j.yaw) * j.far, j.y + Math.sin(j.yaw) * j.far) < 1.2) light(t);
      }
      for (const f of q.list) {
        const age = battle.time - f.at - rule.smoulder; if (f.done || age < 0) continue;
        const t = (all ||= roofs())[f.n];
        if (t.stage > 1) { f.done = true; continue; } // shot to pieces meanwhile
        if (!f.lit) { f.lit = true; hear('flame', middle(t).x, middle(t).y); hurt(t, .6); if (t.stage > 1) { f.done = true; continue; } }
        const s = guestOf(t);
        if (s) { leaveHouse(s); s.dest = [s.x, s.y]; s.plan = null; s.think = Math.min(s.think, .3); if (s.team === me) tell(`${s.name}: 불타는 집에서 나왔습니다`); }
        for (const o of squads) if (o.enter === t) { o.enter = null; if (o.team === me) tell('불타는 집에는 들어갈 수 없습니다'); }
        if (!f.passed && age > rule.after) { f.passed = true; const [x0, y0, x1, y1] = t.rect; for (const o of all) { const [a, b, c, d] = o.rect; if (o !== t && Math.hypot(Math.max(a - x1, 0, x0 - c), Math.max(b - y1, 0, y0 - d)) < rule.near && Math.random() < rule.spread) light(o); } }
        if (!f.fallen && age > rule.burn * rule.falls) { f.fallen = true; hurt(t, .3); }
        if (age > rule.burn) { f.done = true; f.end = battle.time; if (t.stage < 2) batter(t, 9999); }
      }
    },
    late(left, top) {
      const q = battle.thatch; if (!q?.list.length) return; const all = roofs();
      for (const f of q.list) {
        const t = all[f.n], age = battle.time - f.at, c = middle(t), [x0, y0, x1, y1] = t.rect, over = f.done ? battle.time - (f.end ?? f.at) : 0;
        if (!shownAt(c.x, y1 + 1) && !shownAt(c.x, y0 - 1) || over > 25) continue;
        if (age < rule.smoulder) { plume(c.x, c.y, 4.2, .3 + age / rule.smoulder * .5, f.n, left, top, true); continue; }
        if (f.done) { plume(c.x, c.y, .8, .6 * (1 - over / 25), f.n, left, top); continue; }
        const hot = clamp((age - rule.smoulder) / 5, .15, 1) * clamp((rule.burn + rule.smoulder + 4 - age) / 8, .35, 1);
        blaze([x0 + .2, y0, x1, y1 + .2], f.fallen ? 3 : 4.4, f.n * 7, hot, left, top); plume(c.x, c.y, 5, .5 + hot * .5, f.n, left, top);
      }
    },
  };
}

/* ---------- the rule of the goods train ---------- */
{
  const TRACK = 30.2, STAND = -2.4, SPOTS = [[2.6, -25.4], [-.9, -25.4]]; // the crates of the upper halt; the lower one is its twin
  const rule = { first: 42, every: 78, warn: 12, speed: 9, stop: 16, load: 6, pull: .55, linger: 22, crates: [['manpower', 'fuel'], ['fuel', 'aid'], ['manpower', 'manpower']] }; // seconds; load: how long after it has stopped the crates stand on the platform
  const state = () => battle.supply ||= { next: rule.first, n: 0, told: false, run: null, last: -99 }; // n: how many have come, the halts take turns; run: { side: -1 upper halt, 1 lower, x, stood, out }
  const flagOfHalt = side => POINTS[side < 0 ? 4 : 6];
  sovietKit.haltTrack = TRACK;
  LANDLAW.supply = {
    rule,
    step(dt) {
      const q = state();
      if (battle.lesson) return;
      airdrop().next = Math.max(airdrop().next, battle.time + 30); // the railway brings the crates here, no plane does
      if (!q.run) {
        const side = q.n % 2 ? 1 : -1;
        if (!q.told && battle.time > q.next - rule.warn) { q.told = true; hear('horn', side * 24, side * TRACK); tell(`기적이 울립니다. 곧 ${flagOfHalt(side).name}에 보급 열차가 섭니다`); }
        if (battle.time > q.next) { q.run = { side, x: side * 40, stood: 0, out: false }; q.n++; }
        return;
      }
      const r = q.run, was = Math.floor(r.x / 5), at = STAND * r.side + 10 * -r.side; // it comes from the right on the upper track and from the left on the lower one; x: where its head is
      if (r.stood < rule.stop && (r.x - at) * r.side <= 0) {
        r.stood += dt;
        if (!r.out && r.stood > rule.load) {
          r.out = true; q.last = battle.time;
          rule.crates[(q.n - 1 >> 1) % rule.crates.length].forEach((kind, k) => airdrop().list.push({ x: SPOTS[k][0] * -r.side, y: SPOTS[k][1] * -r.side, kind, yaw: 0, left: 0, sent: [null, null] }));
          hear('crate', 0, r.side * 25); tell(`${flagOfHalt(r.side).name}에 보급 상자가 놓였습니다`);
        }
        return;
      }
      const slow = r.stood ? clamp(.25 + (at - r.x) * r.side * .12, .25, 1) : clamp((r.x - at) * r.side * .11, .12, 1);
      r.x -= r.side * rule.speed * slow * dt;
      if (Math.floor(r.x / 5) !== was) hear('train', clamp(r.x, -34, 34), r.side * TRACK);
      if (r.x * r.side < -74) { q.run = null; q.told = false; q.next = battle.time + rule.every - 26; }
    },
    pull(t, p) { // a train that is due, or crates that still stand there, make that halt worth a little more
      const q = battle.supply; if (!q) return 0;
      const side = q.run ? q.run.side : q.told ? (q.n % 2 ? 1 : -1) : battle.time - q.last < rule.linger ? (q.n % 2 ? -1 : 1) : 0;
      return side && p === flagOfHalt(side) ? rule.pull : 0;
    },
    draw(left, top) {
      const q = battle.supply; if (!q) return;
      const lamps = q.told && !q.run ? (q.n % 2 ? 1 : -1) : 0;
      if (lamps && (STILL || Math.floor(clock * 3) % 2)) for (let x = -9; x <= 9; x += 3) { const p = project(x, lamps * 28.3, .3), a = Math.round(p.sx) - left, b = Math.round(p.sy) - top; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) dot(a + i, b + j, p.d + .3, FLASH[2]); }
      const r = q.run; if (!r) return;
      const made = wagons || bakeWagons(), dir = -r.side, y = r.side * TRACK;
      for (const [kind, back] of [[0, 3.5], [1, 8.9], [3, 13.9], [2, 20.1], [2, 26.3]]) {
        const x = r.x - dir * back; if (Math.abs(x) > 33.4) continue;
        const p = project(x, y, 0), f = made[dir][kind], sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
        drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
      }
      for (let n = 0; n < 60; n++) { const t = (battle.time * .4 + hash(n, 71)) % 1, x = r.x - dir * (1.2 + t * (r.stood && r.stood < rule.stop ? 2 : 8)), p = project(x, y, 3.1 + t * 3); if (Math.abs(x) > 33 || hash(n, 74) > 1.1 - t) continue; const a = p.sx - left + (hash(n, 72) - .5) * (3 + t * 14), b = p.sy - top + (hash(n, 73) - .5) * (2 + t * 7); sovietKit.blob(a, b, p.d + 3, 3, SMOKE[clamp((n & 1) + (t > .5 ? 0 : 1), 0, 2)]); }
    },
  };
}

/* ---------- the log village ---------- */
{
  const { offMap, hole, walls, bags, crates, homes, twice, turned, still, points, distanceTo } = storyKit, { none, lines, grassAt, plank, even } = frontKit;
  const { seal, both, slant, within, LOG, izbas, wattles, garden, sunflowers, haycock, sweepWell, cart, woodpile, BIRCHES, trees } = sovietKit;
  const LANES = lines([[27, -23, 16, -15], [16, -15, 6.4, -2.6], [6.4, -2.6, 0, 0], [20, 23, 11, 11], [11, 11, 0, 0], [20, 23, 26.5, 9], [26.5, 9, 26, -4], [26, -4, 16, -15], [20, 23, 2, 25], [2, 25, -16, 15], [11, 11, 18, -1], [18, -1, 26, -4], [11, 11, 2, 25]]);
  const riverOff = (x, y) => { const s = x > y ? 1 : -1; return Math.abs(Math.hypot(x * s - 38, y * s + 38) - 17.6 - (even(x, y, .2, 7) - .5) * 1.6) - 4; }; // below 0 in the water: a bend round both corners of the rim
  const JETTY = [26, -19.8, 30.2, -17.8], onJetty = (x, y) => within([JETTY, turned(JETTY)], x, y);
  const BEDS = [[6.4, 3.4, 11.4, 6.4], [17.6, 12.6, 22.6, 15.4], [-9.4, 26.4, -4, 29.2], [8.4, -13.6, 12.2, -10.2], [21.4, -11.6, 25, -8.4], [27.2, 18.6, 30.2, 23]], ALLBEDS = BEDS.flatMap(r => [r, turned(r)]);
  const STUBBLE = [[-13.6, 18.6, -7.6, 28.4], [19, -29, 28, -25], [28, -3.4, 32, 6]].flatMap(r => [r, turned(r)]);
  const holes = twice([[9.6, -.4, 1.2], [15.4, 1.9, 1.3], [4.4, 11.4, 1.2], [21.8, 18.6, 1.3], [-11.8, 11.6, 1.3], [14, -9.6, 1.2], [-1.6, 20.6, 1.3], [28.6, 27.6, 1.5]]);
  const TURF = [[74, 80, 44], [104, 108, 52], [136, 132, 62], [166, 154, 76], [196, 178, 98]], MUD = [[92, 72, 56], [120, 96, 72], [146, 120, 88], [172, 146, 108]], RIVER = [[44, 74, 92], [56, 92, 106], [76, 114, 122], [116, 152, 150]], PUDDLE = [[84, 82, 80], [104, 106, 104], [130, 136, 134], [166, 174, 172]], SAND = [[126, 106, 78], [156, 134, 98], [184, 162, 118], [206, 188, 142]], LEAF = [[196, 146, 52], [222, 180, 76], [170, 96, 48]];
  function villageGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), off = riverOff(x, y);
    if (off < 0) { kinds[i] = KIND_WATER; return toneOf(RIVER, .12 + Math.max(0, 1 + off / 1.6) * .5 + (noise(x * .5, y * .5) - .5) * .35, ix, iy); }
    if (off < 1.3 + (noise(x * 1.1, y * 1.1) - .5) * 1.2) { kinds[i] = KIND_BANK; return toneOf(SAND, .2 + off * .4 + noise(x * 2.2, y * 2.2) * .4, ix, iy); }
    const pit = hole(holes, x, y, ix, iy); kinds[i] = KIND_ROAD;
    if (pit) return pit;
    const way = distanceTo(LANES, x, y) + (noise(x * 1.1, y * 1.1) - .5) * 1.1, yard = Math.hypot(x, y) + (noise(x * .8, y * .8) - .5) * 2.6;
    if (way < 1.45 || yard < 4.4) {
      const puddle = noise(x * .7 + 40, y * .7); if (puddle > .8 && way < 1) return toneOf(PUDDLE, .3 + (puddle - .8) * 5, ix, iy);
      return toneOf(MUD, .4 + noise(x * 1.6, y * 1.6) * .5 - (Math.abs(way - .62) < .17 && yard > 3.4 ? .3 : 0) + (fine > .95 ? .25 : 0), ix, iy);
    }
    const bed = within(ALLBEDS, x, y);
    if (bed) { kinds[i] = KIND_BANK; return toneOf(SOIL_TONES, .5 + (noise(x * .9, y * .9) - .5) * .35 + Math.sin((y - bed[1]) * 8.7) * .26, ix, iy); }
    if (within(STUBBLE, x + (noise(y * .7, 3) - .5), y + (noise(x * .7, 5) - .5))) { kinds[i] = KIND_WHEAT; return toneOf(WHEAT_TONES, .42 + (noise(x * .7, y * .7) - .5) * .6 + (Math.floor((x + 40) * 1.6) % 2 ? .16 : -.12), ix, iy); }
    kinds[i] = KIND_GRASS;
    if (fine > .962 && noise(x * .3 + 9, y * .3) > .42) return rgb(...LEAF[hash(iy, ix) * 3 | 0]); // fallen leaves
    if (way < 2.2 && fine > .5) return toneOf(MUD, .5 + noise(x * 1.6, y * 1.6) * .4, ix, iy);
    return grassAt(TURF, x, y, fine);
  }
  function jetty([x0, y0, x1, y1], s) { still([x0 - .4, y0 - .4, x1 + .4, y1 + .4], 1.6, () => {
    for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) { const row = Math.floor(x * 2.6); plot(x, y, .3, rampOf(x * 2.6 - row < .14 ? BARK : WOOD)[x * 2.6 - row < .14 ? 1 : 2 + (hash(row, 3) > .5)]); }
    for (let x = x0; x <= x1; x += STEP) for (let z = 0; z < .3; z += STEP) plot(x, y1, z, rampOf(BARK)[1]); for (let y = y0; y <= y1; y += STEP) for (let z = 0; z < .3; z += STEP) plot(x1, y, z, rampOf(BARK)[1]);
    for (let x = x0 + .2; x <= x1; x += 1.3) for (const y of [y0 + .1, y1 - .1]) capsule([x, y, 0], [x, y, .95], .11, .1, () => BARK, 'solid');
  }); }
  function ferry(x, y) { still([x - 2.6, y - 1.9, x + 2.6, y + 1.9], 2.6, () => { // a raft with rails, tied up at the landing
    box(x - 2, y - 1.3, 0, x + 2, y + 1.3, .34, LOG[1], 4); for (const b of [-1.25, 1.25]) { capsule([x - 2, y + b, 1], [x + 2, y + b, 1], .07, .07, () => WOOD, 'solid'); for (let a = -2; a <= 2; a += .8) capsule([x + a, y + b, .3], [x + a, y + b, 1.05], .07, .07, () => BARK, 'solid'); }
    for (const [a, b] of [[-1, -.5], [-.3, .4], [.7, -.3]]) box(x + a, y + b, .34, x + a + .7, y + b + .55, .9, WOOD, a * 9); capsule([x + 1.6, y - 1.2, .4], [x - 1.4, y - 1.5, 1.6], .05, .05, () => WOOD, 'solid');
  }); }
  function hives(list) { for (const [x, y] of list) both(s => still([x * s - 1, y * s - 1, x * s + 1, y * s + 1], 1.8, () => { const a = x * s, b = y * s; box(a - .3, b - .3, .25, a + .3, b + .3, 1, [[204, 176, 96], [120, 152, 160], [196, 128, 92]][Math.abs(x * 7 | 0) % 3], 1); box(a - .38, b - .38, 1, a + .38, b + .38, 1.14, WOOD, 1); for (const [c, d] of [[-.25, .25], [.25, .25], [.25, -.25]]) capsule([a + c, b + d, 0], [a + c, b + d, .3], .05, .05, () => BARK, 'solid'); shadowBox(a - .3, b - .3, a + .3, b + .3, 1.1); })); }
  function placeVillage() {
    both(s => { jetty(s > 0 ? JETTY : turned(JETTY), s); ferry(s > 0 ? 28.4 : -28.4, -22.4 * s); });
    izbas([[[3.6, -10.4, 8.8, -6.6]], [[10.4, -6.6, 15.2, -3]], [[10.4, -22.8, 15.4, -19.2]], [[20.6, -18.2, 25.2, -14.6], 2.3], [[15.8, 5.4, 20.6, 9]], [[4.4, 16.4, 9.4, 20]], [[-7.6, 21.2, -2.8, 24.8]], [[22.2, 2.2, 27, 5.8]], [[10.6, 24.2, 15.6, 27.8]], [[24.6, 12.4, 29.4, 16]]]);
    homes([[[-1.6, -17.6, 2.8, -13.6], [3.2, 2.4], [SLATE], [[150, 118, 86]]]]);
    sweepWell(8.2, 12.2, 1); sweepWell(-8.2, -12.2, 2);
    walls([[12.8, 7.6, 13.3, 9.6], [6.4, 7.6, 9.6, 8.1], [12.6, 14.2, 15.4, 14.7], [18.8, -5.6, 19.3, -2.8], [-19.3, 13.1, -18.8, 15.4]]);
    BEDS.forEach((r, k) => { garden(r, k); garden(turned(r), k + 2); });
    wattles([[6.2, 6.8, 11.6, 6.8], [11.8, 3.2, 11.8, 5.8], [17.4, 15.8, 22.8, 15.8], [17.2, 12.4, 17.2, 15.4], [-9.6, 26, -3.8, 26], [8.2, -13.8, 12.4, -13.8], [12.6, -13.4, 12.6, -10], [21.2, -8, 25.2, -8], [27, 18.2, 30.2, 18.2], [3.2, 4.4, 3.2, 7.6]]);
    sunflowers(6.2, 3, 11, 3); sunflowers(25.4, -11.6, 25.4, -8.6); sunflowers(17.8, 12.2, 21.4, 12.2);
    haycock(24.2, -1.6, 1); haycock(28.6, -7.6, 2); haycock(28, -.6, 3); haycock(-10.4, 20.6, 4); haycock(12.6, 18.4, 5); haycock(-12.2, 25.4, 6);
    cart(4, 3.4, 1); cart(-4, -3.4, 2); cart(22.4, 26.6, 2); cart(-22.4, -26.6, 1); cart(17.4, -11.4, 0); cart(-17.4, 11.4, 1);
    woodpile(9.9, -7.6, false); woodpile(15.2, 3.4, true); woodpile(1.8, 16.6, false); woodpile(17.4, 26.8, true); woodpile(-13.6, 12.4, true); woodpile(21.6, 11.2, true);
    hives([[-2.6, 27.8], [-1.4, 28.4], [-.2, 27.8], [22.6, -21], [21.4, -21.8]]);
    bags([[3.4, -3.8, false, 3, 1], [-13.4, 17.6, true, 3, -1], [19.3, -13.3, false, 3, 1], [6.6, 23.6, true, 3, 1], [14.6, 11.6, false, 3, -1], [21.6, -3.6, false, 3, -1]]); crates([[23.8, -19.6, .9], [24.6, -20.8, .7], [17.7, 21.2, .9]]);
    const fruit = twice([[-1.4, 14.4], [-4.8, 17], [1.8, 20.8], [-7.6, 14.8], [6.4, 27.4], [-14.6, 21.4], [28.8, 8.6]]), birches = twice([[17, 17.6], [29.4, -12.4], [18.2, -23.4], [6.8, -16.2], [14.8, -26.8], [2.6, -21.8], [21.4, 8.6], [26.2, 26], [30.4, 1.4], [16.4, 30], [-15.6, 27.4], [6.6, -27.6]]);
    trees(fruit, [9, 10]); trees(birches, [60, 61, 62]);
  }
  MAPS.push({ ...none, name: '통나무 마을', about: '초가지붕을 인 통나무집들이 강굽이 사이에 모여 있는 초가을 마을', hint: '초가집은 포탄이나 화염에 맞으면 불이 붙고 옆집으로 번지기도 합니다. 지붕에서 연기가 나면 바로 나오세요', ground: villageGround, place: placeVillage, prepare: BIRCHES, craters: holes, trees: [9, 60, 10, 61, 62], turf: .13, grass: TURF, dim: 1.02, air: 'leaves', thatch: true, roof: '#c4a260', leafTones: LEAF, song: 4,
    wet: (x, y) => riverOff(x, y) < 0 && !onJetty(x, y), shut: (x, y) => riverOff(x, y) < .2 && !onJetty(x, y) || Math.hypot(Math.abs(x) - 38, Math.abs(y) - 38) < 15 && x * y < 0, flow: (x, y) => { const s = x > y ? 1 : -1, r = Math.hypot(x * s - 38, y * s + 38); return [-(y * s + 38) / r * .7 * s, (x * s - 38) / r * .7 * s]; },
    bases: [[20, 23], [-20, -23]], front: slant(20, 23),
    points: points([['아군 본부', 'base', 20, 23], ['동쪽 건초장', 'fuel', 26, -4], ['우물길', 'manpower', 11, 11], ['남쪽 과수원', 'fuel', 2, 25], ['동쪽 갈림길', 'victory', 16, -15], ['가운데 농장', 'victory', 0, 0], ['서쪽 갈림길', 'victory', -16, 15], ['북쪽 과수원', 'fuel', -2, -25], ['돌담길', 'manpower', -11, -11], ['서쪽 건초장', 'fuel', -26, 4], ['적 본부', 'base', -20, -23]]) });
}

/* ---------- the station square ---------- */
{
  const { offMap, hole, walls, bags, crates, twice, turned, still, soft, points, distanceTo } = storyKit, { none, lines, grassAt, railAt, plank, IRON, RUSTY, GRAVEL } = frontKit;
  const { seal, both, slant, within, bar, trees, BIRCHES, haltTrack, wattles, railings, clipped } = sovietKit, iron = () => IRON;
  const OCHRE = [226, 184, 112], PINK = [212, 152, 132], MINT = [164, 188, 160], CREAM = [228, 214, 184], TRIM = [240, 234, 218], TIN = [104, 134, 122], REDTIN = [156, 88, 68], GREYTIN = [128, 134, 142];
  const SETT = [[96, 88, 90], [120, 111, 108], [143, 133, 126], [166, 155, 144]], FLAGS = [[122, 114, 110], [146, 138, 130], [168, 160, 148], [190, 180, 166]], PATH = [[150, 124, 92], [174, 148, 110], [196, 170, 128], [214, 190, 148]], LAWN = [[52, 78, 46], [78, 108, 54], [108, 138, 64], [138, 162, 78], [170, 180, 98]], YARD = [[96, 82, 70], [120, 104, 88], [142, 126, 106], [162, 146, 124]];
  const PLATFORM = 24.6, EDGE = 28.3; // from here to there is platform on both rims, beyond it the track
  const TRAM = 2.1, AVENUES = lines([[-31, 0, 0, 0], [0, 0, 0, 25], [13.2, -25, 22.6, -5.4], [-19, 19, -13, 0], [-19, 19, -19, 25], [19, 19, 26, 0]]), WALKS = lines([[-19, -6, -7.4, 6], [-19, 6, -7.4, -6], [-13.2, -6.4, -13.2, 6.4]]);
  const PARK = [-19.6, -6.4, -7, 6.4], PARKS = [PARK, turned(PARK)];
  const holes = twice([[6.4, 4.6, 1.3], [-3.6, 8.6, 1.2], [15.4, -5.8, 1.2], [-21.6, 3.4, 1.3], [4.6, -16.6, 1.2], [21, 14.4, 1.4], [-6.6, 18.4, 1.2], [-29, 22, 1.5]]);
  const setts = (x, y, along, ix, iy, dark = 0) => { const a = (along ? y : x) * 2, b = (along ? x : y) * 2, row = Math.floor(a), stone = Math.floor(b + (row & 1) * .5); return toneOf(SETT, .5 + (hash(stone, row) - .5) * .6 - (a - row < .17 ? .24 : 0) - (noise(x * .5 + 7, y * .5) > .66 ? .2 : 0) - dark, ix, iy); };
  function stationGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), far = Math.abs(y), ring = Math.hypot(x, y); kinds[i] = KIND_ROAD;
    if (far > EDGE) return railAt(x, far - haltTrack, ix, iy) || toneOf(GRAVEL, .42 + (fine - .5) * .5 + (noise(x * .6, y * .6) - .5) * .4 - (Math.abs(far - haltTrack) < .5 ? .15 : 0), ix, iy);
    if (far > PLATFORM) { // slabs of the platform, its edge painted white
      if (far > EDGE - .24) return rampOf(DARK)[2]; if (far > EDGE - .62) return rampOf(TRIM)[x * 1.4 % 1 < 0 ^ Math.abs(x * 1.4 % 1) < .5 ? 3 : 2];
      const a = x * .62, b = y * .62; return toneOf(FLAGS, .5 + (hash(Math.floor(a), Math.floor(b)) - .5) * .5 - (Math.min(a - Math.floor(a), b - Math.floor(b)) < .06 ? .34 : 0) + (noise(x * .7, y * .7) - .5) * .3, ix, iy);
    }
    const pit = hole(holes, x, y, ix, iy); if (pit) return pit;
    if (far < 24 && Math.abs(Math.abs(x) - TRAM) < .9) { const o = Math.abs(Math.abs(Math.abs(x) - TRAM) - .56); if (o < .07) return rampOf(IRON)[4]; if (o < .16) return rampOf(DARK)[1]; }
    if (ring < 8.6) { // the square: setts in rings round a star of pale stone
      const turn = Math.atan2(y, x), ray = Math.abs(((turn / 6.2832 * 8 + 8.5) % 1) - .5) * 6.2832 / 8 * ring;
      if (ring < 3.2 || Math.abs(ring - 7.9) < .3) return toneOf(FLAGS, .55 + (hash(Math.floor(x * 1.2), Math.floor(y * 1.2)) - .5) * .5 - (Math.min(x * 1.2 - Math.floor(x * 1.2), y * 1.2 - Math.floor(y * 1.2)) < .1 ? .3 : 0), ix, iy);
      if (ray < .24) return toneOf(FLAGS, .75 + (fine - .5) * .4, ix, iy);
      const row = Math.floor(ring * 2), stone = Math.floor(turn * ring * 2); return toneOf(SETT, .52 + (hash(stone, row) - .5) * .6 - (ring * 2 - row < .17 ? .24 : 0), ix, iy);
    }
    const park = within(PARKS, x, y);
    if (park) {
      const way = Math.min(distanceTo(WALKS, x, y), Math.abs(Math.hypot(Math.abs(x) - 13.2, y) - 2.4)) + (noise(x * 1.4, y * 1.4) - .5) * .5;
      if (Math.abs(y) > 1.9 && way > .8 && (Math.abs(x) > 8 || way > .8)) { kinds[i] = KIND_GRASS; if (way < 1.05) return toneOf(FLAGS, .7 + (fine - .5) * .4, ix, iy); return fine > .975 ? rgb(...[[214, 160, 62], [190, 104, 56]][hash(iy, ix) * 2 | 0]) : grassAt(LAWN, x, y, fine); }
      return toneOf(PATH, .45 + noise(x * 1.8, y * 1.8) * .5 + (fine - .5) * .3, ix, iy);
    }
    const lane = distanceTo(AVENUES, x, y), wide = Math.abs(x) < 4 ? 3.9 : 2.5;
    if (Math.abs(x) < 3.9 || lane < 2.5) return setts(x, y, Math.abs(x) < 3.9 || Math.abs(y) > 2.5, ix, iy);
    if (Math.min(lane - 2.5, Math.abs(x) - 3.9) < .95) return toneOf(FLAGS, .66 + (noise(x * 2, y * 2) - .5) * .4 - (Math.min(lane - 2.5, Math.abs(x) - 3.9) < .13 ? .6 : 0) - (Math.floor(x * 1.1) !== Math.floor(x * 1.1 - .07) || Math.floor(y * 1.1) !== Math.floor(y * 1.1 - .07) ? .2 : 0), ix, iy);
    if (noise(x * .26 + 3, y * .26 + 8) + (noise(x * 1.5, y * 1.5) - .5) * .25 > .5) { kinds[i] = KIND_GRASS; return grassAt(LAWN, x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(YARD, .3 + noise(x * 1.6, y * 1.6) * .6 + (fine > .97 ? .3 : 0), ix, iy);
  }

  /* houses with stucco walls, white frames round the windows and roofs of painted tin */
  function hipped(x0, y0, x1, y1, z, rise, c, hurt) {
    const xc = (x0 + x1) / 2, yc = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, m = Math.min(hx, hy);
    for (let x = x0; x <= x1; x += .035) for (let y = y0; y <= y1; y += .035) {
      if (hurt && holed(x, y)) continue; const ax = hx - Math.abs(x - xc), ay = hy - Math.abs(y - yc), d = Math.min(ax, ay), side = ay < ax, seam = ((side ? x : y) * 1.35 % 1 + 1) % 1 < .1;
      plot(x, y, z + d / m * rise, rampOf(c)[clamp((side ? (y > yc ? 3 : 1) : x > xc ? 2 : 4) + (seam ? 1 : 0) - (noise(x * 1.1, y * 1.1 + 5) > .7 ? 1 : 0) - (Math.abs(ax - ay) < .06 ? -1 : 0), 0, 4)]);
    }
  }
  function stucco(face, from, to, wall, h, c, hurt, seed) { for (let a = from; a <= to; a += STEP) { const top = hurt ? h - Math.max(0, noise(a * .7 + seed, 7) - .5) * h * .8 : h; for (let z = 0; z <= top; z += STEP) { const chip = noise(a * .9 + seed, z * .9) > .7, tone = (face === 'y' ? 3 : 2) - (noise(a * 1.7, z * 1.4 + seed) > .68 ? 1 : 0), col = z < .4 ? rampOf(STONE)[face === 'y' ? 2 : 1] : !hurt && z > h - .26 ? rampOf(TRIM)[face === 'y' ? 4 : 2] : chip ? rampOf(BRICKY)[(z * 3 % 1 < .3 ? 1 : 2)] : rampOf(c)[tone]; if (face === 'y') plot(a, wall, z, col); else plot(wall, a, z, col); } } }
  const BRICKY = [172, 104, 82];
  function framed(face, at, wall, z0, z1, half) { opening(face, at, wall, z0, z1, half); for (let a = -half - .15; a <= half + .15; a += STEP) for (let z = z0 - .14; z <= z1 + .2; z += STEP) if (Math.abs(a) > half || z < z0 || z > z1) { if (face === 'y') plot(at + a, wall + .09, z, rampOf(TRIM)[z > z1 ? 4 : 3]); else plot(wall + .09, at + a, z, rampOf(TRIM)[z > z1 ? 3 : 2]); } }
  function townhouse([x0, y0, x1, y1], z, roof, wall, hurt, { shop, floors = z > 4.4 ? 2 : 1 } = {}) {
    const n = Math.max(2, Math.floor((x1 - x0) / 1.7)), yc = (y0 + y1) / 2;
    if (hurt) for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, z * .5, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]);
    stucco('y', x0, x1, y1, z, wall, hurt, x0); stucco('x', y0, y1, x1, z, wall, hurt, y0);
    for (let k = 0; k < n; k++) { const cx = lerp(x0, x1, (k + .5) / n); if (k === n >> 1) framed('y', cx, y1, 0, 2.15, .44); else framed('y', cx, y1, .95, 2.05, .36); if (floors > 1) framed('y', cx, y1, 3.2, 4.2, .34); }
    framed('x', yc, x1, .95, 2.05, .36); if (y1 - y0 > 4.4) framed('x', yc - 1.5, x1, .95, 2.05, .3); if (floors > 1) framed('x', yc, x1, 3.2, 4.2, .34);
    if (shop && !hurt) for (let x = x0 + .3; x <= x1 - .3; x += .035) for (let q = 0; q <= 1; q += .035) plot(x, y1 + .1 + q * .95, 2.75 - q * .5, rampOf(Math.floor((x + 40) * 1.7) % 2 ? shop : TRIM)[q > .9 ? 2 : 4]); // an awning
    hipped(x0 - .3, y0 - .3, x1 + .35, y1 + .35, z, 1.5, roof, hurt);
    if (!hurt) box(x0 + .9, yc - .9, z + .5, x0 + 1.5, yc - .4, z + 2.1, BRICKY, x0);
    shadowBox(x0, y0, x1, y1, z + .6); seal(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function town(list) { for (const [rect, tall, roofs, wallsOf, more, name = '건물'] of list) [rect, turned(rect)].forEach((r, k) => building(r, tall[k] + 3.4, 650, stage => { stage < 2 ? townhouse(r, tall[k], roofs[k % roofs.length], wallsOf[k % wallsOf.length], stage === 1, more) : ruin(...r, wallsOf[k % wallsOf.length], r[0] + 50, .5, 90); if (more?.boot && !stage) bootSign(r[2], r[3]); }, name)); }
  function bootSign(x, y) { // a boot of tin on an iron arm: the cobbler needs no writing
    capsule([x + .1, y - .5, 3.1], [x + 1.5, y - .5, 3.1], .05, .05, iron, 'solid'); capsule([x + 1.1, y - .5, 3.1], [x + 1.1, y - .5, 2.85], .03, .03, iron, 'solid');
    capsule([x + 1.1, y - .5, 2.8], [x + 1.1, y - .5, 2], .24, .19, () => [126, 74, 52], 'solid'); capsule([x + 1.1, y - .5, 1.92], [x + 1.62, y - .5, 1.84], .2, .15, () => [126, 74, 52], 'solid'); capsule([x + .92, y - .5, 1.7], [x + 1.66, y - .5, 1.68], .07, .06, () => DARK, 'solid');
  }
  function dial(face, at, wall, z, r) { // a clock without digits, twelve marks and two hands
    for (let a = -r; a <= r; a += .035) for (let b = -r; b <= r; b += .035) { const d = Math.hypot(a, b); if (d > r) continue; const t = Math.atan2(b, a), mark = d > r * .68 && d < r * .86 && Math.abs(((t / 6.2832 * 12 + 12.5) % 1) - .5) < .13, c = d > r * .88 ? rampOf(DARK)[2] : mark ? rampOf(DARK)[1] : rampOf(TRIM)[face === 'y' ? 4 : 3]; if (face === 'y') plot(at + a, wall + .1, z + b, c); else plot(wall + .1, at - a, z + b, c); }
    for (const [da, db] of [[.05, .66], [.48, .2]]) for (let q = 0; q <= 1; q += .03) { const a = da * r * q, b = db * r * q; for (const w of [0, .05]) if (face === 'y') plot(at + a + w, wall + .14, z + b, rampOf(DARK)[0]); else plot(wall + .14, at - a - w, z + b, rampOf(DARK)[0]); }
  }
  function station([x0, y0, x1, y1], stage, k) {
    const wall = k ? MINT : OCHRE, tin = k ? REDTIN : TIN, z = 3.6, hurt = stage === 1, xc = (x0 + x1) / 2, yc = (y0 + y1) / 2, n = Math.max(2, Math.floor((x1 - x0) / 1.7)), w = 1.35, top = hurt ? 5.4 : 7.6;
    if (stage > 1) { ruin(x0, y0, x1, y1, wall, x0 + 50, .55, 150); return; }
    stucco('y', x0, x1, y1, z, wall, hurt, x0); stucco('x', y0, y1, x1, z, wall, hurt, y0); if (hurt) for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, 1.6, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]);
    for (let q = 0; q < n; q++) { const cx = lerp(x0, x1, (q + .5) / n); framed('y', cx, y1, q === n >> 1 ? 0 : .9, 2.5, q === n >> 1 ? .55 : .42); } framed('x', yc, x1, .9, 2.4, .42);
    hipped(x0 - .4, y0 - .4, x1 + .45, y1 + .5, z, 1.6, tin, hurt);
    stucco('y', xc - w, xc + w, yc + w, top, wall, hurt, 3); stucco('x', yc - w, yc + w, xc + w, top, wall, hurt, 5); // the tower
    if (!hurt) { dial('y', xc, yc + w, 6.4, .82); dial('x', yc, xc + w, 6.4, .82); hipped(xc - w - .3, yc - w - .3, xc + w + .35, yc + w + .35, top, 2.2, tin, false); capsule([xc, yc, top + 2.1], [xc, yc, top + 3.2], .06, .04, iron, 'solid'); } else for (let x = xc - w; x <= xc + w; x += STEP) for (let y = yc - w; y <= yc + w; y += STEP) plot(x, y, top - 1.6, rampOf(DARK)[1]);
    for (let x = x0 - .2; x <= x1 + .2; x += .035) for (let q = 0; q <= 1; q += .035) if (!hurt || !holed(x, y1 + q)) plot(x, y1 + .1 + q * 1.1, 3.05 - q * .35, rampOf(tin)[(x * 1.35 % 1 + 1) % 1 < .1 ? 2 : q > .92 ? 1 : 3]); // a roof over the doors, on iron posts
    for (let x = x0; x <= x1 + .1; x += (x1 - x0) / 5) capsule([x, y1 + 1.1, 0], [x, y1 + 1.1, 2.7], .07, .06, iron, 'solid');
    shadowBox(x0, y0, x1, y1, z + .8); shadowBox(xc - w, yc - w, xc + w, yc + w, top + 1); seal(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }

  /* what stands in the streets */
  function lamp(x, y) { still([x - .8, y - .8, x + 1.2, y + .8], 5, () => { box(x - .16, y - .16, 0, x + .16, y + .16, .5, IRON, 1); bar([x, y, 0], [x, y, 3.7], .07, iron); capsule([x, y, 3.7], [x + .5, y, 4], .05, .05, iron, 'solid'); sphere(x + .55, y, 3.8, .2, [250, 222, 150], 'solid'); capsule([x + .4, y, 4.02], [x + .7, y, 4.02], .14, .14, iron, 'solid'); }); }
  function tram(x, y, c) { // standing where the current failed, along y; hard cover
    still([x - 1.6, y - 4, x + 1.6, y + 4], 5.4, () => {
      const L = 3.5, w = 1.05; box(x - w + .15, y - L + .4, .15, x + w - .15, y + L - .4, .5, DARK, 1); box(x - w, y - L, .45, x + w, y + L, 1.5, c, 2); box(x - w, y - L, 1.5, x + w, y + L, 2.55, CREAM, 3); box(x - w - .08, y - L - .1, 2.55, x + w + .08, y + L + .1, 2.8, GREYTIN, 4); box(x - .6, y - L + .4, 2.8, x + .6, y + L - .4, 3.05, GREYTIN, 5);
      for (let q = 0; q < 6; q++) for (let a = -.38; a <= .38; a += STEP) for (let z = 1.55; z < 2.4; z += STEP) { const gone = hash(q, Math.round(x)) > .72; plot(x + w + .05, y - L + .6 + q * 1.16 + a, z, gone ? rampOf(DARK)[1] : rampOf([126, 160, 172])[(a + z) * 1.1 % 1 < .25 ? 4 : 2]); }
      for (let a = -.8; a <= .8; a += STEP) for (let z = 1.55; z < 2.4; z += STEP) plot(x + a, y + L + .05, z, Math.abs(a) < .05 ? rampOf(CREAM)[2] : rampOf([126, 160, 172])[(a + z) * 1.1 % 1 < .25 ? 4 : 3]); sphere(x, y + L + .05, 1.05, .2, [250, 230, 170], 'solid');
      for (let a = -L; a <= L; a += STEP) plot(x + w + .06, y + a, 1.42, rampOf(TRIM)[2]); capsule([x, y - 1, 3.05], [x, y + 1.6, 4.6], .05, .04, iron, 'solid'); capsule([x - .6, y + 1.6, 4.6], [x + .6, y + 1.6, 4.6], .06, .06, iron, 'solid');
      shadowBox(x - w, y - L, x + w, y + L, 2.8); seal(x - w, y - L, x + w, y + L, 2);
    });
  }
  function shelter(x, y) { // the tram stop
    still([x - 2.6, y - 1.4, x + 2.6, y + 1.6], 3.4, () => { for (let a = -2; a <= 2; a += STEP) for (let z = 0; z < 1.1; z += STEP) plot(x + a, y - .1, z, rampOf(MINT)[(a * 2.4 % 1 + 1) % 1 < .12 ? 1 : 3]); box(x - 1.7, y + .1, .4, x + 1.7, y + .5, .52, WOOD, 2); for (const a of [-2, 2]) for (const b of [-.8, .9]) bar([x + a, y + b, 0], [x + a, y + b, 2.5], .07, iron); for (let a = -2.4; a <= 2.4; a += .035) for (let b = -1.1; b <= 1.25; b += .035) plot(x + a, y + b, 2.55 + (1 - Math.abs(b) / 1.2) * .35, rampOf(TIN)[clamp((b > 0 ? 3 : 2) + ((a * 1.4 % 1 + 1) % 1 < .1 ? 1 : 0) - (Math.abs(b) > 1.05 ? 2 : 0), 0, 4)]); shadowBox(x - 2.2, y - 1, x + 2.2, y + 1.1, 2.5); seal(x - 2, y - .1, x + 2, y + .1, 1, 2); });
  }
  function kiosk(x, y, c) { still([x - 1.5, y - 1.5, x + 1.5, y + 1.5], 4.2, () => { for (let a = 0; a < 6.2832; a += .02) for (let z = 0; z < 2.5; z += STEP) { const px = x + Math.cos(a) * .85, py = y + Math.sin(a) * .85, bill = z > .7 && z < 2.1 && hash(Math.floor(a * 1.9), Math.floor(z * 1.4 + a)) > .35; plot(px, py, z, rampOf(bill ? [[226, 212, 176], [196, 116, 84], [132, 160, 170]][Math.floor(hash(Math.floor(a * 1.9), 4) * 3)] : c)[clamp(Math.round(2.2 + Math.sin(a - .4) * 1.4), 0, 4)]); } for (let r = 1.05; r > 0; r -= .03) for (let a = 0; a < 6.2832; a += .03) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.5 + (1.05 - r) * .8, rampOf(TIN)[a > .4 && a < 2.4 ? 3 : 2]); sphere(x, y, 3.45, .14, IRON, 'solid'); for (let z = 0; z < 2.8; z += .4) castShadow(x, y, z, .9); seal(x - .7, y - .7, x + .7, y + .7, 2); }); } // a pillar for bills, all of them too far to read
  function bench(x, y, along) { still([x - 1.4, y - 1.4, x + 1.4, y + 1.4], 1.4, () => { const u = along ? 1 : .24, v = along ? .24 : 1; for (const z of [.42]) box(x - u, y - v, z, x + u, y + v, z + .1, WOOD, 2); if (along) box(x - u, y - v - .08, .6, x + u, y - v + .02, 1, WOOD, 4); else box(x - u - .08, y - v, .6, x - u + .02, y + v, 1, WOOD, 4); for (const s of [-.8, .8]) bar([x + (along ? s : 0), y + (along ? 0 : s), 0], [x + (along ? s : 0), y + (along ? 0 : s), .42], .07, iron); shadowBox(x - u, y - v, x + u, y + v, .7); }); }
  function fountain(x, y) { still([x - 2.4, y - 2.4, x + 2.4, y + 2.4], 3, () => { for (let a = 0; a < 6.2832; a += .012) for (let r = 1.5; r < 1.85; r += .04) for (let z = 0; z < .62; z += STEP) if (r > 1.78 || r < 1.54 || z > .55) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(STONE)[clamp(Math.round((z > .55 ? 3.4 : 2) + Math.cos(a - 2.2) * -.8), 0, 4)]); for (let a = -1.5; a <= 1.5; a += STEP) for (let b = -1.5; b <= 1.5; b += STEP) if (Math.hypot(a, b) < 1.52) plot(x + a, y + b, .34, rampOf([88, 132, 142])[noise(x + a * 2, y + b * 2) > .55 ? 3 : 2]); for (let z = 0; z < 1.5; z += .04) for (let a = 0; a < 6.2832; a += .06) { const r = z < 1.2 ? .2 : .2 + (z - 1.2) * 2; plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(STONE)[a < 2.4 ? 3 : 2]); } sphere(x, y, 1.75, .22, STONE, 'solid'); for (let z = 0; z < .7; z += .3) castShadow(x, y, z, 1.8); castShadow(x, y, 1.3, .7); seal(x - 1.3, y - 1.3, x + 1.3, y + 1.3, 1, 2); }); }
  function flowers(x, y, c) { still([x - 1.6, y - 1.2, x + 1.6, y + 1.2], .8, () => { for (let k = 0; k < 90; k++) { const a = hash(k, 3) * 6.28, r = Math.sqrt(hash(k, 4)); sphere(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * .9, .1 + hash(k, 5) * .22, .1 + hash(k, 6) * .05, k % 3 ? c[k % c.length] : [92, 122, 62], 'rough'); } }); }
  function luggage(x, y) { soft('crate', [x - 1.9, y - 1.2, x + 1.9, y + 1.2], 1.8, stage => { if (stage) return flattened(x - 1, y - .5, x + 1, y + .5, x, WOOD, RUSTY); for (const a of [-.8, .8]) for (const b of [-.5, .5]) sphere(x + a, y + b, .2, .2, DARK, 'solid'); box(x - 1.2, y - .55, .36, x + 1.2, y + .55, .46, WOOD, 2); bar([x + 1.2, y, .5], [x + 1.6, y, 1.2], .05, iron); [[-1, -.4, .8, .5, [138, 84, 58]], [-.1, -.45, .9, .62, [104, 118, 92]], [-.6, .05, .9, .4, [176, 142, 92]], [.4, .1, .6, .55, [120, 74, 74]]].forEach(([a, b, l, h, c], k) => box(x + a, y + b, .46, x + a + l, y + b + .38, .46 + h, c, k)); shadowBox(x - 1.1, y - .5, x + 1.1, y + .5, .9); seal(x - 1.1, y - .5, x + 1.1, y + .5, 1); }); }
  function bikes(x, y) { still([x - 1.6, y - .8, x + 1.6, y + .8], 1.4, () => { for (const k of [0, 1]) { const u = x - .7 + k * 1.1, v = y + k * .1; for (const a of [-.42, .42]) for (let q = 0; q < 6.283; q += .12) sphere(u + a, v + Math.cos(q) * .05, .36 + Math.sin(q) * .33, .035, DARK, 'solid'); for (const [a, b, c, d] of [[-.42, .36, -.1, .75], [-.1, .75, .32, .78], [.42, .36, .3, .95], [-.05, .36, .32, .78], [-.42, .36, -.05, .36]]) capsule([u + a, v, b], [u + c, v, d], .035, .035, () => k ? RUSTY : [92, 120, 128], 'solid'); } bar([x - 1.2, y - .3, .7], [x + 1.2, y - .3, .7], .05, iron); }); }

  function placeStation() {
    [[5, -25.4, 14.2, -21.6], turned([5, -25.4, 14.2, -21.6])].forEach((r, k) => building(r, 11, 900, stage => station(r, stage, k), k ? '화물역' : '역사'));
    town([[[8.2, -11.8, 13.2, -7.8], [3.4, 4.8], [REDTIN, TIN], [CREAM, OCHRE], { shop: [172, 78, 64], boot: true }, '구둣방'], [[15.6, -12.2, 20.6, -8], [4.8, 3.2], [TIN, GREYTIN], [PINK, CREAM]], [[24.8, -12.4, 29.4, -8.4], [3.2, 5], [GREYTIN, REDTIN], [MINT, PINK]], [[22.8, -24, 28.4, -20.4], [4.8, 3.2], [REDTIN], [OCHRE, CREAM]],
      [[5.4, 8.6, 10.4, 12.6], [3, 4.8], [GREYTIN, REDTIN], [PINK, MINT], { shop: [92, 124, 116] }], [[13, 6.8, 17.2, 10.6], [3.2, 4.6], [TIN, REDTIN], [OCHRE, PINK]], [[9.4, 16.4, 14.2, 20.2], [3.2, 5], [REDTIN, GREYTIN], [CREAM, OCHRE]], [[20.2, 7.4, 25, 11.4], [3.2, 4.8], [GREYTIN, TIN], [CREAM, MINT]], [[24.2, 14.4, 29, 18.2], [3, 4.8], [TIN, REDTIN], [PINK, CREAM]], [[-21.6, -14.6, -16.6, -10.8], [3.2, 4.6], [REDTIN, TIN], [CREAM, MINT]]]);
    tram(-TRAM, -12.2, [170, 74, 58]); tram(TRAM, 12.2, [84, 122, 108]);
    both(s => {
      shelter(5.6 * s, -15.2 * s); kiosk(5.4 * s, -5 * s, s > 0 ? MINT : CREAM); fountain(-9.6 * s, 3.8 * s);
      for (const [x, y, along] of [[-16.6, 1.9, true], [-10.6, -2, true], [-15.8, -4, false], [-2.4, 23.6, true], [3.6, 23.6, true], [6.4, -1.8, true]]) bench(x * s, y * s, along);
      for (const [x, y] of [[-6.4, -2.9], [-20.3, 2.9], [4.4, 7.2], [4.4, 15.4], [-4.4, 18.8], [16.6, -3.1], [23.6, 3.1], [-10, 25], [10.8, 25], [21, 25], [-20, 25], [17.4, 13.6]]) lamp(x * s, y * s);
      flowers(-16.8 * s, -3.6 * s, [[214, 96, 82], [240, 200, 96]]); flowers(-10.2 * s, -4.6 * s, [[222, 214, 226], [170, 120, 170]]); flowers(-16.4 * s, 4.4 * s, [[240, 200, 96], [226, 140, 70]]);
      luggage(-6.6 * s, 26.3 * s); luggage(16.4 * s, 26.2 * s); luggage(3.4 * s, 20.2 * s); bikes(11.6 * s, 13.6 * s); bikes(-5.4 * s, 5.6 * s);
    });
    bags([[4.6, 2.9, true, 3, 1], [7.7, -1.4, false, 3, 1], [-3.3, 17.9, true, 4, -1], [3.4, 26.4, false, 3, 1], [-17.3, 17.3, false, 3, 1], [-21.3, -.4, false, 3, 1], [-23.3, 19.3, false, 3, -1], [19.4, 3.7, true, 3, 1]]);
    walls([[-14.8, 14.1, -11.6, 14.6], [16.7, 21.1, 20.2, 21.6], [21.4, 3.6, 21.9, 5.8], [-9.6, 15.1, -9.1, 18.2]]);
    railings([[-19.3, -6.6, -14.4, -6.6], [-12.1, -6.6, -7.2, -6.6], [-19.3, 6.6, -14.4, 6.6]]); wattles([[14.4, 12.2, 19.4, 12.2]]); clipped([[-7.2, -6.2, -7.2, -3.6], [-7.2, 3.6, -7.2, 6.2], [29.7, 8.6, 29.7, 13.6]]);
    crates([[-8.7, 25.7, .9], [-7.8, 21.2, .7], [8.2, 21.2, .9], [9.2, 21.7, .7], [18.2, 23.2, .9], [28.2, 20.2, .9], [28.7, 21.7, .7]]);
    trees(twice([[-18.8, -2.9], [-17.8, 5.2], [-12, -5.2], [-8.4, -2.6], [-14.6, 4.8], [-11.6, 5.4], [-23.6, 8], [28.6, 22.6], [11.8, 14.4], [21.8, 14.6], [-24.4, 13.2], [14.8, -18.4], [21.2, -15.6], [27.2, 26.4]]), [60, 9, 61, 0, 62, 10]);
  }
  MAPS.push({ ...none, name: '역 앞 거리', about: '노면전차가 멈춰 선 광장과 양쪽 끝 승강장을 낀 작은 도시', hint: '기적이 울리면 두 승강장 중 한 곳에 열차가 서고 보급 상자를 내려놓습니다. 먼저 달려가 상자를 챙기세요', ground: stationGround, place: placeStation, prepare: BIRCHES, craters: holes, trees: [60, 9, 61, 0, 62, 10], turf: .1, grass: LAWN, income: .88, air: 'leaves', supply: true, roof: '#8a5a4a', leafTones: [[214, 160, 62], [190, 104, 56], [150, 150, 74]], song: 8,
    shut: (x, y) => Math.abs(y) > EDGE - .4,
    bases: [[-26, 0], [26, 0]], front: slant(-26, 0),
    points: points([['아군 본부', 'base', -26, 0], ['우체국', 'fuel', -19, -19], ['공원', 'manpower', -13, 0], ['차고', 'fuel', -19, 19], ['동역 앞', 'victory', 0, -21], ['중앙 광장', 'victory', 0, 0], ['화물 승강장', 'victory', 0, 21], ['시장', 'fuel', 19, -19], ['작은 정원', 'manpower', 13, 0], ['창고', 'fuel', 19, 19], ['적 본부', 'base', 26, 0]]) });
}
// Battlefields for the Soviet story, second half; what they are built with is in maps-soviet.js (sovietKit). Everything is turned through the middle: (x, y) also stands at (-x, -y).
//   the pole ridge        a bare ridge under deep snow with a telegraph line across it. Whoever walks treads a path, and on a path everybody is quicker (`drifts`)
//   sluice and dyke       a river held up by a weir between two islands of reed. By turns the water stands high or runs off, and with it the fords (`sluice`)
//   the frozen quays      a harbour at night in hard frost. The basins carry men, but crack under vehicles that stand on them (`thin`)
// First the three rules, then the three maps.

/* ---------- the rule of the deep snow ---------- */
{
  const SIDE = 66, HALF_SIDE = SIDE / 2; // squares of one unit
  const rule = { deep: .74, heavy: .86, trod: 1.12, rolled: 1.06, man: 17, track: 34, look: .4, fade: 4, falling: 3, least: 8, full: 52 }; // speed in deep snow for men and vehicles, and on a path; how much a man and a vehicle tread down each look (of 100); seconds until everything loses 1, and how much more while it snows; from least to full the snow turns into a path
  const spot = (x, y) => clamp(Math.floor(y + HALF_SIDE), 0, SIDE - 1) * SIDE + clamp(Math.floor(x + HALF_SIDE), 0, SIDE - 1);
  function fresh() { // round both headquarters and at the flags people have walked before
    const worn = new Array(SIDE * SIDE).fill(0);
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const x = i + .5 - HALF_SIDE, y = j + .5 - HALF_SIDE; for (const p of POINTS) { const d = Math.hypot(p.x - x, p.y - y), r = p.kind === 'base' ? 5.4 : 2.6; if (d < r) worn[j * SIDE + i] = Math.max(worn[j * SIDE + i], Math.round((p.kind === 'base' ? 100 : 70) * Math.min(1, (r - d) / 1.6))); } }
    return worn;
  }
  const state = () => battle.drifts ||= { worn: fresh(), look: 0, fade: rule.fade }; // worn: 0 untouched to 100 a hard path, row by row
  const pathAt = (x, y) => battle.drifts ? clamp((battle.drifts.worn[spot(x, y)] - rule.least) / (rule.full - rule.least), 0, 1) : 0;
  let start = null, picks = null, over = null, laidFor = null; // for the picture: the pixels of each square, and how much must be trodden before each of them shows
  function sortPixels() {
    const t = chart.lift && heightsOf(chart), count = new Int32Array(SIDE * SIDE + 1), home = new Int32Array(MAP_W * MAP_H).fill(-1); laidFor = chart;
    for (let iy = 0; iy < MAP_H; iy++) for (let ix = 0; ix < MAP_W; ix++) {
      const k = iy * MAP_W + ix; if (!map.flags[k] && !map.kinds[k] || map.kinds[k] === KIND_ROAD) continue;
      const g = unproject(ix + .5, iy + .5), [x, y] = t ? hitGround(t, chart.most, g.x, g.y) : [g.x, g.y]; if (edgeOf(x, y) > .96) continue;
      home[k] = spot(x + (hash(ix, iy) - .5) * .9, y + (hash(iy, ix) - .5) * .9); count[home[k] + 1]++;
    }
    for (let c = 0; c < SIDE * SIDE; c++) count[c + 1] += count[c];
    start = count.slice(); picks = new Int32Array(start[SIDE * SIDE]); over = new Uint8Array(picks.length);
    for (let k = 0; k < home.length; k++) if (home[k] >= 0) { const x = k % MAP_W, y = k / MAP_W | 0, at = count[home[k]]++; picks[at] = k; over[at] = 5 + hash(x >> 1, y) * 26 + noise(x * .21, y * .37) * 26; }
  }
  LANDLAW.drifts = {
    rule, pathAt,
    reset() { state(); },
    step(dt) {
      const q = state();
      if ((q.look -= dt) < 0) {
        q.look = rule.look;
        for (const m of men) if (m.moving && !m.squad.inside && !m.squad.riding) {
          
          for (const [a, b] of [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]]) { const c = spot(m.x + a, m.y + b); q.worn[c] = Math.min(100, q.worn[c] + Math.round((m.vehicle ? rule.track : rule.man) * (!a && !b ? 1 : m.vehicle ? .6 : .3))); }
        }
      }
      if ((q.fade -= dt) < 0) { q.fade += rule.fade; const lost = battle.sky?.fall === 'snow' || battle.sky?.fall === 'blizzard' ? rule.falling : 1; for (let c = 0; c < q.worn.length; c++) if (q.worn[c]) q.worn[c] = Math.max(0, q.worn[c] - lost); }
    },
    burst(b) { if (b.w.size >= .6) { const q = state(); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y < 5) { const c = spot(b.x + x, b.y + y); q.worn[c] = Math.min(100, q.worn[c] + 40); } } }, // a shell blows the snow away
    pace(m) { const w = pathAt(m.x, m.y); return m.vehicle ? lerp(rule.heavy, rule.rolled, w) : lerp(rule.deep, rule.trod, w); },
    draw(left, top) { // no fog hides a trail: both sides read it
      const q = battle.drifts; if (!q) return; if (laidFor !== chart) sortPixels();
      const g = unproject(left + VW / 2, top + VH / 2);
      for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
        const c = j * SIDE + i, w = q.worn[c]; if (w < 5) continue;
        const p = project(i + .5 - HALF_SIDE, j + .5 - HALF_SIDE, 0); if (p.sx < left - 24 || p.sx > left + VW + 24 || p.sy < top - 20 || p.sy > top + VH + 20) continue;
        for (let n = start[c]; n < start[c + 1]; n++) {
          const k = picks[n]; if (over[n] > w || map.zb[k] !== groundZ[k]) continue;
          const x = k % MAP_W - left, y = (k / MAP_W | 0) - top; if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
          const v = map.pix[k], print = w - over[n] < 22 ? .3 : hash(k % MAP_W >> 1, k / MAP_W >> 1) > .8 ? .82 : .54; view[y * VW + x] = rgb(lerp(v & 255, 84, print), lerp(v >> 8 & 255, 92, print), lerp(v >> 16 & 255, 132, print));
        }
      }
    },
  };
}

/* ---------- the rule of the sluice ---------- */
{
  const rule = { high: 80, low: 45, held: 1.8, warn: 9, first: 55, run: 5, bed: .92, bare: .46 }; // seconds of high and of low water; how much quicker it is let off while somebody holds the weir; the warning before each change, the first high water, how long the water takes to go; walking on the bed; how deep the river bed is laid bare (0 bank, 1 middle)
  const MUD = [[74, 68, 62], [98, 88, 76], [122, 110, 92], [146, 134, 114]], SHINE = [[104, 118, 130], [140, 152, 160]];
  let cells = [], bed = null, laidFor = null; // the squares of the fords; the pixels of the river, sorted by how deep they lie
  const state = () => battle.sluice ||= { low: false, left: rule.first, told: false, at: -99 }; // left: seconds until the water changes, at: when it last did
  function flood() { const low = !!battle.sluice?.low; for (const c of cells) { dug[c] = low ? 0 : 3; hard[c] = low ? 0 : 1; } }
  function sound() { // the river on the picture, its bed painted once
    laidFor = chart; const at = [], deep = [], tone = [];
    for (let iy = 0; iy < MAP_H; iy++) for (let ix = 0; ix < MAP_W; ix++) {
      const k = iy * MAP_W + ix; if (map.kinds[k] !== KIND_WATER) continue;
      const { x, y } = unproject(ix + .5, iy + .5), d = chart.depth(x, y) + (noise(x * 1.3, y * 1.3) - .5) * .16; if (d > rule.bare + .1) continue;
      const wet = noise(x * .9 + 31, y * 1.4); at.push(k); deep.push(d); tone.push(wet > .68 ? rgb(...SHINE[wet > .74 ? 1 : 0]) : hash(ix >> 1, iy) > .985 ? rgb(176, 168, 154) : toneOf(MUD, .3 + noise(x * 2.1, y * 2.1) * .55 - d * .4 + (Math.abs((x + y) * 1.1 + noise(x, y) * 2) % 1 < .14 ? -.2 : 0), ix, iy));
    }
    bed = { at, deep, tone };
  }
  LANDLAW.sluice = {
    rule,
    lay() { cells = []; for (let c = 0; c < NAV * NAV; c++) if (chart.ford(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL)) cells.push(c); },
    reset() { state(); flood(); mapCells(); prepareNav(); },
    cells: flood,
    step(dt) {
      const q = state(), owner = POINTS[5].owner; if (battle.lesson) return;
      q.left -= dt * (!q.low && !q.told && owner !== NONE ? rule.held : 1);
      if (!q.told && q.left < rule.warn) { q.told = true; hear('horn', 0, 0); tell(q.low ? '수문이 닫힙니다. 곧 여울에 물이 차오릅니다' : '수문이 열립니다. 곧 물이 빠져 여울이 드러납니다'); }
      if (q.left > 0) return;
      q.low = !q.low; q.told = false; q.at = battle.time; q.left = q.low ? rule.low : rule.high;
      relayGround(...POINTS[5].at ?? [0, 0]); for (const x of [17, 8.5]) for (const s of [1, -1]) reroute({ x: x * s, y: -x * s }, -1);
      tell(q.low ? '물이 빠졌습니다. 차량도 여울로 건널 수 있습니다' : '물이 차올랐습니다. 차량은 가운데 둑으로만 건넙니다');
    },
    pace(m) { return battle.sluice?.low && chart.ford(m.x, m.y) ? rule.bed : 1; },
    draw(left, top) {
      const q = battle.sluice; if (!q) return; if (laidFor !== chart) sound(); const t = clamp((battle.time - q.at) / rule.run, 0, 1), level = (q.low ? t : 1 - t) * rule.bare; if (level <= 0) return;
      const { at, deep, tone } = bed;
      for (let n = firstFrom(at, 0, at.length, top * MAP_W), end = (top + VH) * MAP_W; n < at.length; n++) {
        const k = at[n]; if (k >= end) break; const x = k % MAP_W - left; if (x < 0 || x >= VW || deep[n] > level || map.covered[k] && map.zb[k] !== groundZ[k]) continue;
        const v = (k / MAP_W | 0) - top; view[v * VW + x] = level - deep[n] < .035 ? 0xffb8c0be : tone[n];
      }
    },
  };
}

/* ---------- the rule of the thin ice ---------- */
{
  const rule = { look: .5, near: 1.9, still: 7, rolling: 14, heavy: 1.35, heal: 32, crack: .22, warn: .5, hurt: .42, leave: .3 }; // how near two loads count as one; seconds until the ice breaks under a vehicle that stands, or that keeps rolling about one place; a tank against a light vehicle; seconds until a full crack has frozen over; from here on cracks show, and a warning is given; share of its strength a vehicle loses in the hole; from here on the computer drives off
  const CRACKS = [0xff301c10, 0xfffff6ea, 0xffd8b898]; // dark water in them, and white edges
  const state = () => battle.thin ||= { spots: [], look: 0 }; // spots: { x, y, w, told }: w is how far the ice has given way, 0 to 1
  const onIce = m => chart.pool(m.x, m.y);
  const spotAt = (x, y) => { let best = null, least = rule.near; for (const o of battle.thin?.spots || []) { const d = Math.hypot(o.x - x, o.y - y); if (d < least) { least = d; best = o; } } return best; };
  function giveWay(o) {
    const had = battle.ice?.length || 0, last = battle.ice?.[had - 1]; breakIce({ x: o.x, y: o.y, team: NONE, by: null, w: { size: 1 } });
    if (battle.ice?.at(-1) === last) { o.w = .85; return; } // it would cut the field in two, so it holds
    o.w = 0; let hit = false;
    for (const m of men.slice()) if (m.vehicle && Math.hypot(m.x - o.x, m.y - o.y) < 2.2) { m.hp -= m.max * rule.hurt; hit = true; if (m.hp <= 0) { kill(m); continue; } [m.x, m.y] = freeNear(m.x, m.y, gridOf(m.squad.type)); }
    reroute(o, -1); if (hit) hear('collapse', o.x, o.y);
    tell('얼음이 깨져 차량이 빠질 뻔했습니다. 구멍은 1분쯤 지나면 다시 업니다');
  }
  LANDLAW.thin = {
    rule,
    step(dt) {
      const q = state(); if ((q.look -= dt) > 0) return; q.look = rule.look;
      const loaded = new Set();
      for (const m of men) {
        if (!m.vehicle || m.squad.riding || !onIce(m)) continue;
        let o = spotAt(m.x, m.y); if (!o) q.spots.push(o = { x: m.x, y: m.y, w: 0, told: false });
        loaded.add(o); o.w += rule.look / (m.moving ? rule.rolling : rule.still) * (isTank(m.squad) ? rule.heavy : 1);
        if (o.w > rule.crack && !o.told) { o.told = true; hear('snap', o.x, o.y); }
        if (o.w > rule.warn && o.told !== 2) { o.told = 2; hear('stone', o.x, o.y); if (m.squad.team === me) tell(`${m.squad.name}: 얼음에 금이 갑니다. 부두로 나와야 합니다`); }
      }
      for (const o of q.spots.slice()) { if (o.w >= 1) giveWay(o); else if (!loaded.has(o)) { o.w -= rule.look / rule.heal; if (o.w < rule.crack) o.told = false; } }
      q.spots = q.spots.filter(o => o.w > 0);
    },
    robot(s) { // a vehicle does not wait on the ice
      const m = s.men[0]; if (!m?.vehicle || s.state !== 'hold' || !onIce(m)) return false;
      const o = spotAt(m.x, m.y); if (!o || o.w < rule.leave) return false;
      let best = null, least = 1e9; for (let r = 1; r < 9; r += 1) for (let a = 0; a < 6.28; a += .5) { const x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r, c = cellAt(x, y); if (r < least && !chart.pool(x, y) && !gridOf(s.type)[c]) { least = r; best = [x + Math.cos(a), y + Math.sin(a)]; } }
      if (!best) return false; sendTo(s, ...freeNear(...best, gridOf(s.type)), s.face, false); return true;
    },
    draw(left, top) {
      for (const o of battle.thin?.spots || []) {
        const w = clamp((o.w - rule.crack * .6) / (1 - rule.crack * .6), 0, 1); if (!w || !shownAt(o.x, o.y)) continue;
        const seed = Math.round(o.x * 7 + o.y * 13), n = 5 + Math.round(w * 6);
        const put = (x, y, c) => { const p = project(x, y, 0), a = Math.round(p.sx), b = Math.round(p.sy), k = b * MAP_W + a; if (a < 0 || b < 0 || a >= MAP_W || b >= MAP_H || map.kinds[k] !== KIND_WATER || map.zb[k] !== groundZ[k]) return; const u = a - left, v = b - top; if (u >= 0 && v >= 0 && u < VW && v < VH) view[v * VW + u] = c; };
        for (let k = 0; k < n; k++) { let a = k / n * 6.283 + hash(k, seed) * .7, x = o.x, y = o.y; const long = (.8 + hash(k, seed + 1) * .6) * (1.4 + w * 4);
          for (let d = 0; d < long; d += .05) { if (Math.floor(d * 2.4) !== Math.floor((d - .05) * 2.4)) a += (hash(Math.floor(d * 2.4), seed + k) - .5) * 1.3; x += Math.cos(a) * .05; y += Math.sin(a) * .05; put(x, y, CRACKS[0]); put(x - .09, y - .09, CRACKS[1]); if (d < long * w) put(x + .09, y + .09, CRACKS[0]); } }
        for (const r of w > .4 ? w > .7 ? [1.5, 2.5] : [1.7] : []) for (let a = 0; a < 6.283; a += .04) if (hash(Math.floor(a * 3), seed + r * 9) > .25) { const q = r + (noise(a * 2 + seed, r * 5) - .5) * .5; put(o.x + Math.cos(a) * q, o.y + Math.sin(a) * q, CRACKS[0]); put(o.x + Math.cos(a) * (q + .07), o.y + Math.sin(a) * (q + .07), CRACKS[2]); }
      }
    },
  };
}

/* ---------- the pole ridge ---------- */
{
  const { offMap, hole, bags, crates, tents, twice, turned, still, soft, points, distanceTo, rock, stump, bakeSet, belt } = storyKit, { none, even, IRON, RUSTY, drums, SOOT } = frontKit, { snowbank } = propKit;
  const { seal, both, slant, bar, izba, GREYLOG, SNOWY, pieces, woodpile, trees } = sovietKit;
  const PEAK = 3.8, KNOLL = 2.7, SPINE = [[0, 0, 14, 17], [0, 0, -14, -17]];
  const slope = (d, top, foot) => { const t = clamp((d - top) / (foot - top), 0, 1); return t < .2 ? 1 - t * t * 3.125 : t > .8 ? (1 - t) * (1 - t) * 3.125 : 1.125 - t * 1.25; }; // 1 on top, 0 at the foot
  function ridgeLift(x, y) {
    const rough = (even(x, y, .3, 13) - .5) * 2.2, ends = Math.min(Math.hypot(x - 14, y - 17), Math.hypot(x + 14, y + 17)), side = Math.min(Math.hypot(x + 11, y - 7), Math.hypot(x - 11, y + 7));
    return Math.max(PEAK * slope(Math.hypot(x, y) + rough, 4.2, 12.5), KNOLL * slope(ends + rough, 3.8, 11), 2.1 * slope(distanceTo(SPINE, x, y) + rough, 1.8, 9.5), 1.1 * slope(side + rough, 2.4, 6.5));
  }
  const SNOW_BLUE = [[158, 176, 204], [184, 200, 222], [208, 220, 236], [230, 238, 246], [246, 249, 252]], FROST = [[96, 92, 90], [124, 118, 112], [152, 146, 138], [182, 178, 172]], STRAWS = [[150, 132, 100], [176, 156, 120], [128, 112, 92]];
  const holes = twice([[-5.6, 3.4, 1.5], [3.2, 6.8, 1.3], [-2.8, -6.6, 1.4], [6.6, 9.8, 1.6], [-8.6, -9.4, 1.4], [-10, 2, 1.3], [10.4, 17.6, 1.4], [18.4, 14, 1.5], [-14.6, 5.4, 1.5], [-17.6, 13.4, 1.6], [-8.6, 14, 1.4], [-19.6, -3.8, 1.5], [-3.6, 19, 1.4], [6.4, 21.8, 1.3], [-27, 5, 1.4], [-13, 24, 1.6], [-20.8, -15, 1.4]]);
  let up = 0;
  function ridgeGround(x0, y0, ix, iy, i) {
    const t = heightsOf(ridge), [x, y, h] = hitGround(t, PEAK + .1, x0, y0); up = h;
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5), light = clamp((a - b) * .85, -.62, .3) + (a + b) * .22, pit = hole(holes, x, y, ix, iy);
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    kinds[i] = KIND_BANK;
    for (const [cx, cy, r] of holes) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 2.5 && noise(x * 2.4 + cx, y * 2.4) * (2.7 - d) > .62) return toneOf(FROST, .22 + noise(x * 3, y * 3) * .5 + (d - 1.1) * .22, ix, iy); } // earth thrown over the snow
    const steep = Math.hypot(a, b), bare = noise(x * .42 + 11, y * .42) + (noise(x * 1.7, y * 1.7) - .5) * .4 + steep * .16 + (h > 3 ? .1 : 0); // where the wind has swept it: frozen grass and stones
    if (bare > .87) return fine > .7 ? rgb(...STRAWS[hash(iy, ix) * 3 | 0]) : toneOf(FROST, .5 + light + (noise(x * 2, y * 2) - .5) * .5, ix, iy);
    const wind = x * .62 + y * .22 + noise(x * .22, y * .22 + 4) * 7, wave = Math.abs((wind * .8 % 1 + 1) % 1 - .5), ripple = noise(x * .3 + 21, y * .3) > .42 && wave < .11 ? -.16 : wave < .2 ? .06 : 0; // ripples across the wind
    const v = .56 + light + ripple + (noise(x * .45 + 3, y * .45) - .5) * .42 + (noise(x * .13, y * .13 + 9) - .5) * .4 + (fine - .5) * .1 + h / PEAK * .08;
    if (bare > .81 && fine > .82) return rgb(...STRAWS[hash(iy, ix) * 3 | 0]); // stalks that stick out
    return toneOf(SNOW_BLUE, v, ix, iy);
  }

  /* the telegraph line */
  const POLES = [[-29.4, 12.2], [-22.4, 11.6], [-15.8, 8.8], [-9.4, 5.2], [-3.2, 1.8]], HIGH = 6.6;
  function pole(x, y, k) {
    still([x - 1.4, y - 1.4, x + 1.4, y + 1.4], HIGH + .8, () => {
      bar([x, y, 0], [x, y, HIGH], .13); for (const z of [HIGH - .5, HIGH - 1.15]) { capsule([x - .35, y - .8, z], [x + .35, y + .8, z], .08, .08, () => WOOD, 'solid'); for (const s of [-.8, -.35, .35, .8]) sphere(x + s * .44, y + s, z + .16, .1, [226, 234, 232], 'solid'); }
      if (k % 2) capsule([x + .9, y + .5, 0], [x, y, 3.6], .09, .08, () => WOOD, 'solid');
      for (let n = 0; n < 7; n++) sphere(x + (hash(n, k) - .5) * .8, y + (hash(n, k + 3) - .5) * .8, .05, .24, SNOWY, 'rough'); seal(x - .1, y - .1, x + .1, y + .1, 1);
    });
  }
  function wires([ax, ay], [bx, by], torn) { // they hang from pole to pole; torn ones lie in the snow
    still([Math.min(ax, bx) - 1, Math.min(ay, by) - 1, Math.max(ax, bx) + 1, Math.max(ay, by) + 1], HIGH + 1, () => {
      const za = ridgeLift(ax, ay), zb0 = ridgeLift(bx, by), long = Math.hypot(bx - ax, by - ay);
      for (const [s, down] of [[-.8, .34], [.8, .34], [-.35, .99], [.35, .99]]) for (let t = 0; t <= 1; t += .012 / long * 4) {
        const x = lerp(ax, bx, t) + s * .44, y = lerp(ay, by, t) + s, ground0 = ridgeLift(x, y); let z = lerp(za, zb0, t) + HIGH - down - Math.sin(t * Math.PI) * .75 - ground0;
        if (torn && s > 0) { const q = Math.min(t, 1 - t) * long; z = q < 1.3 ? HIGH - down - q * 5.2 : .05; if (Math.abs(t - .5) < .13) continue; z = Math.max(.05, z); }
        plot(x, y, z, rampOf([70, 78, 96])[1]); if (Math.round(t * 200) % 3 === 0) castShadow(x, y, z, .05);
      }
    });
  }

  /* what little stands on it */
  const slats = list => pieces('fence', list, 2.4, 1.7, WOOD, BARK, (at, long, seed) => { // fences that catch the drifting snow
    for (let t = 0; t <= 1; t += .02 / long) { const [x, y] = at(t), u = t * long * 4; if (u % 1 < .45) for (let z = .1; z < 1.2 + hash(Math.floor(u), seed) * .15; z += STEP) plot(x, y, z, rampOf([150, 128, 104])[u % 1 < .12 ? 1 : 3]); for (const z of [.4, .95]) plot(x + .04, y + .04, z, rampOf(BARK)[2]); }
    for (let n = 0; n < long * 9; n++) { const [x, y] = at(hash(n, seed)), w = hash(n, seed + 1); sphere(x + .3 + w * .5, y + .3 + w * .4, .02, .2 + (1 - w) * .22, SNOWY, 'rough'); } for (let t = 0; t <= 1; t += .2 / long) { const [x, y] = at(t); castShadow(x, y, .6, .14); }
  });
  function gun(x, y, yaw, k) { // a field gun that nobody serves any more: heavy cover
    still([x - 2.6, y - 2.6, x + 2.6, y + 2.6], 2.6, () => {
      const c = Math.cos(yaw), s = Math.sin(yaw), P = (f, w, z) => [x + c * f - s * w, y + s * f + c * w, z], PAINT = [112, 122, 100];
      for (const w of [-.75, .75]) { for (let q = 0; q < 6.283; q += .09) sphere(...P(Math.cos(q) * .55, w, .56 + Math.sin(q) * .55), .1, DARK, 'solid'); for (let q = 0; q < 3.1; q += .52) capsule(P(Math.cos(q) * .5, w, .56 + Math.sin(q) * .5), P(-Math.cos(q) * .5, w, .56 - Math.sin(q) * .5), .05, .05, () => WOOD, 'solid'); capsule(P(-.3, w * .5, .6), P(-2.3, w * 1.2, .1), .11, .1, () => PAINT, 'solid'); }
      for (let w = -.85; w <= .85; w += .05) for (let z = .4; z < 1.6 - Math.abs(w) * .3; z += .05) { const [a, b] = P(.35, w, z); sphere(a, b, z, .06, PAINT, 'solid'); }
      capsule(P(-.6, 0, .95), P(.5, 0, 1.1), .2, .17, () => PAINT, 'solid'); capsule(P(.5, 0, 1.1), P(2.2, 0, 1.36), .12, .1, () => PAINT, 'solid'); sphere(...P(2.2, 0, 1.36), .15, IRON, 'solid');
      for (let n = 0; n < 16; n++) sphere(...P((hash(n, k) - .6) * 2, (hash(n, k + 1) - .5) * 1.8, n % 3 ? .06 : 1.2 * hash(n, 4)), .16, SNOWY, 'rough');
      for (let f = -1.6; f < 2.2; f += .4) castShadow(...P(f, 0, f > .4 ? 1.1 : .5), f > .4 ? .16 : .5); seal(x - .6, y - .6, x + .6, y + .6, 1, 2);
    });
  }
  function sledge(x, y, k) { soft('crate', [x - 2, y - 1.2, x + 2, y + 1.2], 1.8, stage => { if (stage) return flattened(x - 1, y - .4, x + 1, y + .4, k, WOOD, SNOWY); for (const b of [-.4, .4]) { capsule([x - 1.2, y + b, .1], [x + 1.1, y + b, .1], .07, .07, () => WOOD, 'solid'); capsule([x + 1.1, y + b, .1], [x + 1.5, y + b, .5], .07, .06, () => WOOD, 'solid'); for (const a of [-.8, 0, .7]) capsule([x + a, y + b, .1], [x + a, y + b, .4], .05, .05, () => WOOD, 'solid'); } box(x - 1.2, y - .48, .38, x + 1, y + .48, .48, WOOD, k); [[-1, -.35, .6, .5], [-.3, -.38, .7, .7], [.45, -.3, .45, .4]].forEach(([a, b, l, h], n) => box(x + a, y + b, .48, x + a + l, y + b + .66, .48 + h, [[136, 126, 92], [150, 112, 78], [112, 122, 108]][(n + k) % 3], n)); shadowBox(x - 1.1, y - .4, x + 1, y + .4, .8); seal(x - 1, y - .4, x + 1, y + .4, 1); }); }
  function thorn(x, y, k) { both(s => soft('hedge', [x * s - 1.2, y * s - 1.2, x * s + 1.2, y * s + 1.2], 1.7, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - .5, b - .3, a + .5, b + .3, k, BARK, SNOWY); for (let n = 0; n < 26; n++) { const q = hash(n, k) * 6.283, l = .5 + hash(n, k + 1) * .5, z = .5 + hash(n, k + 2) * .8; capsule([a, b, 0], [a + Math.cos(q) * l, b + Math.sin(q) * l, z], .05, .03, () => n % 3 ? [112, 88, 76] : BARK, 'solid'); if (n % 2) sphere(a + Math.cos(q) * l, b + Math.sin(q) * l, z, .1 + hash(n, k + 3) * .09, SNOWY, 'rough'); } castShadow(a, b, .5, .7); castShadow(a, b, .9, .5); seal(a - .3, b - .3, a + .3, b + .3, 1); })); }
  function bareBirch(x, y, scale, count, seed) { // white trunk, thin twigs with hoar frost
    capsule([x, y, 0], [x + .2, y - .1, 5.4 * scale], .17 * scale, .06 * scale, z => hash(Math.floor(z * 5), seed) > .7 ? DARK : [214, 208, 204], 'solid');
    for (let n = 0; n < 13; n++) { const z = (1.7 + n * .28) * scale, q = n * 2.4 + seed, l = (1.5 - n * .075) * scale; capsule([x + .1, y, z], [x + Math.cos(q) * l, y + Math.sin(q) * l, z + l * .75], .07, .03, () => [122, 104, 100], 'solid'); }
    for (let n = 0; n < count; n++) { const k = n + seed, b = hash(k, 7) * 13 | 0, z = (1.7 + b * .28) * scale, q = b * 2.4 + seed, l = (1.5 - b * .075) * scale * (.45 + hash(k, 8) * .65), lx = Math.cos(q) * l + (hash(k, 9) - .5) * .5, ly = Math.sin(q) * l + (hash(k, 10) - .5) * .5, lz = z + l * .75 + (hash(k, 11) - .5) * .4; capture = []; sphere(x + lx, y + ly, lz, .06 + hash(k, 12) * .07, hash(k, 13) > .42 ? [216, 224, 236] : [150, 136, 138], 'solid'); leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .1, pixels: capture }); capture = null; }
  }
  const FROSTED = () => bakeSet(63, [[1, 150, 8100], [.84, 120, 8500], [1.12, 170, 8900]], bareBirch); sovietKit.FROSTED = FROSTED;
  function hut(list, name = '오두막', snowed = true) { for (const [n, [rect, z = 2.3]] of list.entries()) [rect, turned(rect)].forEach((r, k) => building(r, z + 4, 560, stage => izba(r, z, n * 2 + k + 3, stage, { set: GREYLOG, snowed }), name)); }
  sovietKit.hut = hut; sovietKit.sledge = sledge; sovietKit.thorn = thorn; sovietKit.gun = gun;
  function placeRidge() {
    hut([[[-26.4, -12.8, -21.8, -9.4]], [[-6.6, 25.8, -2, 29.2]], [[-30.2, 24.4, -26, 27.6]]]);
    both(s => { POLES.forEach(([x, y], k) => pole(x * s, y * s, k)); for (let k = 0; k < 4; k++) wires(POLES[k].map(v => v * s), POLES[k + 1].map(v => v * s), k === 2); });
    wires(POLES[4], POLES[4].map(v => -v), false);
    both(s => { const t = s > 0 ? 0 : Math.PI; gun(7.6 * s, 24.4 * s, t + .1, 3); gun(.4 * s, 23.4 * s, t - .5, 5); gun(-9.2 * s, 9.8 * s, t - .6, 7); sledge(-20.6 * s, 21.6 * s, 1); sledge(-21.4 * s, -1.2 * s, 2); sledge(-14.6 * s, 14.8 * s, 0); sledge(6.6 * s, 28.4 * s, 1); });
    bags([[-12.7, 9.7, true, 4, 1], [-8.4, 5.7, false, 3, -1], [-3.7, -2.3, false, 4, -1], [-2.4, 3.6, true, 4, 1], [10.6, 14.7, true, 3, -1], [12.3, 20.4, true, 4, 1], [2.7, 28.3, false, 3, -1], [-27.4, -1.3, false, 4, 1], [-22.3, -6.7, true, 3, 1], [-20.3, 17.3, false, 4, 1], [-16.4, -9.4, false, 3, -1], [-28.4, 14.4, true, 4, 1]]);
    slats([[-16.6, -2, -13, .6], [-4.4, 12.2, .2, 14.6], [-21.8, 5.6, -18.4, 8], [-10.6, 18.2, -7.2, 20.4]]);
    for (const [x0, y0, x1, y1] of [[-18.3, 22.3, -15.2, 22.3], [-26.7, 16.3, -26.7, 19.3], [2.2, 17.2, 5.2, 17.2]]) both(s => snowbank(x0 * s, y0 * s, x1 * s, y1 * s));
    for (const [x, y, r] of twice([[-6.2, -1.4, .9], [4.4, 11.6, .8], [8.8, 13.4, .7], [-11.4, -3.2, .9], [17.6, 20.8, .8], [-15.4, 2.8, .8], [-18.4, -9.2, .8], [-1.4, 9.4, .7], [-24.2, 3.4, .8], [11.8, 27.2, .8]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    thorn(-13.4, -6.4, 3); thorn(-7.2, 16.4, 5); thorn(-23, 8.4, 7); thorn(-15.2, 19.2, 9); thorn(-28.6, -7.4, 11); thorn(9.4, 21.4, 13); thorn(-10.4, 23.2, 17);
    for (const [x, y] of [[-6.4, 6.4], [9.6, 11.2]]) for (const s of [1, -1]) belt(x * s, y * s, (s > 0 ? 2.4 : 2.4 + Math.PI));
    crates([[8.2, 27.2, .9], [1.7, 25.7, .9], [5.2, 22.7, .7], [-24.2, -2.2, .9], [-28.3, -5.3, .7], [-22.7, 23.2, .9], [-26.3, 21.7, .7], [-12.7, 5.2, .9]]);
    trees(twice([[-28.6, -16.4], [-18.6, -13.6], [-30, 1.6], [-11.6, 28.4], [-17.4, 26.4], [-1.6, 21.6], [14.4, 27.8], [-20.4, 27.6]]), [63, 64, 65]);
  }
  const ridge = { ...none, name: '전신주 등성이', about: '눈 덮인 민둥 등성이를 전신주만 줄지어 넘어가는 벌판', hint: '깊은 눈에서는 걸음이 느리지만, 누군가 밟고 간 길은 빠릅니다. 발자국은 적에게도 보입니다', ground: ridgeGround, place: placeRidge, prepare: FROSTED, craters: holes, trees: [63, 64, 65],
    high: true, lift: ridgeLift, most: PEAK + .1, sunk: () => -up, drifts: true, turf: 0, grass: SNOW_BLUE, white: true, dim: .94, air: 'snow', roof: '#8a7a72', leafTones: [[222, 230, 240], [200, 212, 228], [240, 244, 250]], song: 16,
    bases: [[-24, 20], [24, -20]], front: slant(-24, 20),
    points: points([['아군 본부', 'base', -24, 20], ['포병 진지', 'fuel', 4, 26], ['전초 고지', 'manpower', -11, 7], ['보급소', 'fuel', -25, -4], ['남쪽 능선', 'victory', 14, 17], ['등성이 고지', 'victory', 0, 0], ['북쪽 능선', 'victory', -14, -17], ['적 보급소', 'fuel', 25, 4], ['적 전초 고지', 'manpower', 11, -7], ['적 포병 진지', 'fuel', -4, -26], ['적 본부', 'base', 24, -20]]) };
  MAPS.push(ridge);
}

/* ---------- sluice and dyke ---------- */
{
  const { offMap, hole, bags, crates, tents, twice, turned, still, soft, points, distanceTo, stump } = storyKit, { none, even, lines, grassAt, plank, chimney, IRON, RUSTY, BRICK, OLDBRICK, drums } = frontKit;
  const { seal, both, slant, bar, hut, trees, FROSTED, pieces, sledge, SNOWY, wattles, woodpile, haycock, GREYLOG } = sovietKit, iron = () => IRON;
  const bend = u => Math.sin(u * .09) * 1.3, half = u => 9.4 + 4.4 * Math.exp(-(((Math.abs(u) - 33) / 8.5) ** 2));
  const offBank = (x, y) => half(x - y) - Math.abs(x + y - bend(x - y)) + (even(x, y, .45, 5) - .5) * 1.5; // above 0 in the river, along v
  const isle = (x, y) => 5.5 - Math.min(Math.hypot((x - 17) * .95 + (y + 16) * .1, y + 16), Math.hypot((x + 17) * .95 + (y - 16) * .1, y - 16)) + (even(x, y, .5, 9) - .5) * 1.6; // above 0 on an island
  const dam = (x, y) => Math.min(3.5 - Math.abs(x - y) * .7071, 12 - Math.abs(x + y)), round = (x, y) => 4.7 - Math.hypot(x, y), onDam = (x, y) => dam(x, y) > 0 || round(x, y) > 0;
  const PONDS = twice([[18.8, 9.4, 2.3], [28.6, 7.8, 2.2], [4, 13.8, 2.1], [-13.4, 28.6, 2.2]]), pond = (x, y) => Math.max(...PONDS.map(([a, b, r]) => r - Math.hypot(x - a, y - b) + (even(x, y, .6, 3) - .5)));
  const river = (x, y) => offBank(x, y) > 0 && isle(x, y) < 0 && !onDam(x, y);
  const strip = (x, y) => { const u = Math.abs(x - y), wild = (even(x, y, .55, 23) - .5) * 1.7; return Math.min(Math.abs(u - 17.4) - 4.3, Math.abs(u - 33) - 4) + wild; }; // below 0 where the bed is firm
  const ford = (x, y) => strip(x, y) < 0 && river(x, y);
  const depth = (x, y) => { const d = clamp(Math.min(offBank(x, y) * .55, -isle(x, y) * .8) / 3.4, 0, 1); return Math.min(d, lerp(.2, 1, clamp(strip(x, y) / 1.8, 0, 1)) + d * .12); };
  const DYKES = lines([[22, 24, 11, 12], [11, 12, 0, 0], [11, 12, 20.4, -.6], [20.4, -.6, 26, -3], [20.4, -.6, 22.4, -10.4], [22, 24, 26, -3], [11, 12, 12.8, -4.6], [6.6, 7.2, -4.4, 12.8], [11, 12, -1, 27], [-1, 27, -10.6, 22.4], [22, 24, -1, 27]]);
  const holes = twice([[8.6, 3.2, 1.3], [16.4, 14.4, 1.3], [3.8, 21.4, 1.4], [24.6, 14, 1.3], [-6.8, 18.6, 1.3], [18.2, -14.2, 1.2], [15, 26, 1.4], [28.6, -12, 1.3]]);
  const reedsAt = (x, y) => {
    if (river(x, y) && (offBank(x, y) > 1.8 && isle(x, y) < -1.3 || strip(x, y) < .5) || pond(x, y) > .7 || onDam(x, y)) return false;
    const near = Math.min(Math.abs(offBank(x, y)) * .7, 9), shore = isle(x, y) > -1.3 ? Math.abs(isle(x, y) - 1.2) * 1.15 : 9, wet = Math.min(near, shore, Math.abs(pond(x, y)) * 1.1);
    return even(x, y, .3, 17) - wet * .066 > .34 && distanceTo(DYKES, x, y) > 1.9 && !flags.some(([, k, a, b]) => Math.hypot(a - x, b - y) < (k === 'base' ? 6 : 2.7)) && Math.abs(Math.abs(x - y) - 33) > 3.6;
  };
  const WATER = [[52, 72, 94], [66, 90, 110], [88, 114, 130], [132, 156, 166]], RIFFLE = [[78, 100, 114], [98, 122, 132], [122, 146, 152], [164, 184, 186]], RIME = [[104, 98, 78], [138, 130, 98], [168, 158, 120], [196, 188, 154], [222, 220, 200]], CLAY = [[104, 90, 76], [130, 114, 94], [154, 138, 114], [180, 166, 142]], WETS = [[86, 82, 70], [108, 102, 84], [130, 122, 100]], CONCRETE = [[118, 118, 120], [140, 140, 138], [162, 160, 154], [184, 182, 174]];
  function weirGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy); kinds[i] = KIND_ROAD;
    if (onDam(x, y)) { // slabs, with an iron grating over each gate
      const along = (x + y) * .7071, across = (x - y) * .7071, edge = Math.max(dam(x, y), round(x, y)); if (edge < .28) return rampOf(STONE)[across > 0 ? 1 : 4];
      if (round(x, y) < .5 && [-6.7, 6.7].some(g => Math.abs(along - g) < .8)) return (across * 3 % 1 + 1) % 1 < .3 ? rampOf(DARK)[1] : rampOf(IRON)[2 + (fine > .8)];
      return toneOf(CONCRETE, .5 + (noise(x * 1.1, y * 1.1) - .5) * .5 - ((along * .55 % 1 + 1) % 1 < .05 ? .36 : 0) + (fine > .97 ? .25 : 0) - (Math.abs(Math.abs(across) - 1) < .18 ? .12 : 0), ix, iy);
    }
    if (river(x, y)) {
      kinds[i] = KIND_WATER; const d = depth(x, y), foam = Math.max(0, 7.6 - Math.abs(x - y) * .7071), v = Math.abs(x + y);
      if (x > y && foam > .3 && v < 11 && noise(x * 2.1, y * 2.1) + foam * .09 > .66 + (Math.abs(v - 9.4) < 1.6 ? -.12 : .06)) return rgb(...(fine > .5 ? [214, 226, 228] : [178, 200, 208])); // white water under the gates
      if (strip(x, y) < .4) return toneOf(RIFFLE, .3 + (noise((x + y) * .7, (x - y) * 1.5) - .5) * .7 + (1 - d) * .1, ix, iy);
      return toneOf(WATER, .62 - d * .5 + (noise(x * .5, y * .5) - .5) * .35, ix, iy);
    }
    const p = pond(x, y); if (p > 0) { kinds[i] = KIND_WATER; return toneOf(WATER, .7 - p * .24 + (noise(x * .7, y * .7) - .5) * .3, ix, iy); }
    const pit = hole(holes, x, y, ix, iy); if (pit) return pit;
    const way = distanceTo(DYKES, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .5, bank = Math.min(Math.abs(offBank(x, y)) * .7, isle(x, y) > -1 ? Math.abs(isle(x, y)) : 9);
    if (way < 1.35) return toneOf(CLAY, .5 + noise(x * 1.6, y * 1.6) * .42 - (Math.abs(way - .62) < .16 ? .26 : 0) + (fine > .96 ? .25 : 0), ix, iy);
    if (way < 2.5) { kinds[i] = KIND_GRASS; const left = distanceTo(DYKES, x + .4, y - .4) < distanceTo(DYKES, x - .4, y + .4), down = distanceTo(DYKES, x - .3, y - .3) < distanceTo(DYKES, x + .3, y + .3); return rgb(...RIME[clamp((left ? 3 : 2) - (down ? 1 : 0) + (fine > .7 ? 1 : 0) + (noise(x * 1.4, y * 1.4) > .6 ? 0 : -1) + 1, 0, 4)]); } // the slopes of the dyke
    if (bank < .8 + noise(x * 1.4, y * 1.4) * .5) { kinds[i] = KIND_BANK; return toneOf(CLAY, bank * .25 + noise(x * 2.4, y * 2.4) * .4, ix, iy); }
    kinds[i] = KIND_GRASS;
    if (reedsAt(x, y)) return rgb(...WETS[(noise(x * 2, y * 2) * 2 + fine * .9) | 0]);
    if (noise(x * .5 + 8, y * .5 + 2) > .66 && fine > .35) return rgb(...RIME[4]); // rime that the sun has not reached
    return grassAt(RIME, x, y, fine);
  }

  function reedBed(x0, y0, n) { // stalks as high as a man, straw coloured, their tips white with rime
    const spots = []; for (let k = 0; k < 190; k++) { const x = x0 + hash(k, n) * 6, y = y0 + hash(k, n + 1) * 6; if (reedsAt(x, y)) spots.push([x, y, k]); }
    const thick = []; for (let y = y0 + .25; y < y0 + 6; y += .5) for (let x = x0 + .25; x < x0 + 6; x += .5) if (reedsAt(x, y)) thick.push([x, y]);
    if (thick.length < 3) return;
    still([x0, y0, x0 + 6, y0 + 6], 2.6, () => {
      for (const [x, y, k] of spots) {
        const high = 1.15 + hash(k, n + 2) * 1, lean = (hash(k, n + 3) - .35) * .6, tone = [[196, 176, 122], [214, 196, 146], [166, 146, 100]][k % 3];
        for (let z = 0; z <= high; z += .08) plot(x + lean * z * z * .3, y, z, rampOf(tone)[z > high * .7 ? 4 : z > high * .3 ? 3 : 1]);
        if (k % 3 === 0) capsule([x + lean * high * high * .3, y, high], [x + lean * high * high * .3 + .1, y, high + .3], .1, .06, () => k % 2 ? [232, 226, 210] : [150, 112, 84], 'solid');
        if (k % 3 === 0) castShadow(x, y, high * .5, .2);
      }
      for (const [x, y] of thick) block(x, y, x, y, 0, 1); // light cover, and no hindrance
    });
  }
  function gate(along, side) { // a pier of the weir with its wheel, on the edge of the road; along: down the picture
    const c = along * .7071, x = c + side * 2.62, y = c - side * 2.62; // side 1: to the right on the picture
    still([x - 1.2, y - 1.2, x + 1.2, y + 1.2], 4.4, () => {
      box(x - .5, y - .5, 0, x + .5, y + .5, 1.15, [172, 170, 164], along); for (const s of [-.38, .38]) bar([x + s, y + s, 1.1], [x + s, y + s, 3.3], .09, () => WOOD); bar([x - .55, y - .55, 3.3], [x + .55, y + .55, 3.3], .13, () => WOOD);
      for (let a = -.42; a <= .42; a += STEP * .7) for (let z = 1.2; z < 3; z += STEP) plot(x + a, y + a, z, rampOf((z * 2.6 % 1) < .16 ? IRON : [92, 104, 98])[(z * 2.6 % 1) < .16 ? 4 : 2 + (hash(Math.floor(a * 6), 3) > .5)]); capsule([x, y, 2.8], [x, y, 4], .06, .06, () => RUSTY, 'solid'); for (let q = 0; q < 6.283; q += .14) sphere(x + Math.cos(q) * .4, y + Math.sin(q) * .4, 2.2, .06, IRON, 'solid'); for (const q of [0, 1.571]) capsule([x - Math.cos(q) * .4, y - Math.sin(q) * .4, 2.2], [x + Math.cos(q) * .4, y + Math.sin(q) * .4, 2.2], .04, .04, iron, 'solid');
      shadowBox(x - .5, y - .5, x + .5, y + .5, 1.2); seal(x - .4, y - .4, x + .4, y + .4, 1, 2);
    });
  }
  function pumphouse(list) { for (const rect of list) [rect, turned(rect)].forEach((r, k) => { const [x0, y0, x1, y1] = r; // brick, tall windows, a pipe as thick as a man that runs to the river
    building(r, 8, 760, stage => { if (stage > 1) return ruin(...r, BRICK, x0 + 50, .55, 100); house(...r, 3.8, SLATE, BRICK, stage === 1); capsule([x1, y0 + .9, .7], [x1 + 1.5, y0 + .9, .7], .42, .42, () => IRON, 'solid'); capsule([x1 + 1.5, y0 + .9, .7], [x1 + 1.5, y0 + .9, 0], .42, .42, () => IRON, 'solid'); }, '양수장'); }); }
  function punt(x, y, k) { still([x - 2.4, y - 1.5, x + 2.4, y + 1.5], 1.4, () => { const at = (a, b, z) => [x + a, y + b * Math.max(.12, Math.sqrt(Math.max(0, 1 - (a / 2.1) ** 4))), z]; for (let a = -2; a <= 2; a += .04) { for (const b of [-.6, .6]) for (let z = 0; z < .55; z += STEP) { const [u, v, w] = at(a, b * (.75 + z * .45), z); plot(u, v, w, rampOf([104, 86, 72])[z > .46 ? 4 : b > 0 ? 2 : 1]); } for (let b = -.5; b < .5; b += .05) { const [u, v, w] = at(a, b, .14); plot(u, v, w, rampOf([88, 74, 66])[(b * 4 % 1 + 1) % 1 < .2 ? 0 : 1]); } } for (const a of [-.9, .8]) box(x + a - .13, y - .55, .36, x + a + .13, y + .55, .44, WOOD, k); capsule([x - 1.6, y - .2, .5], [x + 2.2, y + .5, .6], .05, .05, () => WOOD, 'solid'); for (let a = -1.6; a < 1.7; a += .3) castShadow(x + a, y, .3, .45); seal(x - 1.5, y - .3, x + 1.5, y + .3, 1); }); }
  function sheaves(x, y, k) { both(s => soft('hay', [x * s - 1.4, y * s - 1.4, x * s + 1.4, y * s + 1.4], 2.8, stage => { const a = x * s, b = y * s; if (stage) return flattened(a - .8, b - .4, a + .8, b + .4, k, [196, 176, 122], [166, 146, 100]); for (let n = 0; n < 60; n++) { const q = hash(n, k) * 6.283, z = 1.9 + hash(n, k + 1) * .5; capsule([a + Math.cos(q) * .85, b + Math.sin(q) * .85, 0], [a + Math.cos(q) * .18, b + Math.sin(q) * .18, z * .8], .06, .04, () => [[196, 176, 122], [214, 196, 146], [166, 146, 100]][n % 3], 'solid'); capsule([a + Math.cos(q) * .18, b + Math.sin(q) * .18, z * .8], [a + Math.cos(q) * .5, b + Math.sin(q) * .5, z + .2], .05, .04, () => n % 3 ? [214, 196, 146] : [236, 232, 218], 'solid'); } for (let q = 0; q < 6.283; q += .2) sphere(a + Math.cos(q) * .26, b + Math.sin(q) * .26, 1.45, .07, BARK, 'solid'); for (let z = .2; z < 2; z += .4) castShadow(a, b, z, .8 - z * .3); seal(a - .6, b - .6, a + .6, b + .6, 1); })); }
  function stakes() { // rods show where the bed is firm
    for (const u of [13.6, 21.2, 29.3, 36.7]) for (const s of [1, -1]) for (let v = -13; v <= 13; v += 1.3) { const x = (u + v) / 2 * s, y = (v - u) / 2 * s; if (river(x, y) && !reedsAt(x, y) && hash(v * 10, u) > .25) still([x - .5, y - .5, x + .5, y + .5], 1.8, () => { const l = (hash(u, v * 10) - .5) * .4, z = 1 + hash(u, v * 10 + 1) * .4; capsule([x, y, 0], [x + l, y, z], .06, .05, () => BARK, 'solid'); sphere(x + l, y, z, .09, [226, 214, 196], 'solid'); }); }
  }
  function nets(x, y) { still([x - 1.8, y - .8, x + 1.8, y + .8], 2.4, () => { for (const a of [-1.5, 0, 1.5]) bar([x + a, y, 0], [x + a, y, 1.9], .06, () => WOOD); bar([x - 1.6, y, 1.85], [x + 1.6, y, 1.85], .05, () => WOOD); for (let a = -1.45; a < 1.5; a += STEP) for (let z = .5 + Math.abs(Math.sin(a * 2.1)) * .35; z < 1.85; z += STEP) if (((a + z) * 4 % 1 + 1) % 1 < .22 || ((a - z) * 4 % 1 + 1) % 1 < .22) plot(x + a, y + .05, z, rampOf([112, 122, 120])[2]); }); }

  const flags = [['아군 본부', 'base', 22, 24], ['양수장', 'fuel', 26, -3], ['남쪽 둑길', 'manpower', 11, 12], ['갈대 창고', 'fuel', -1, 27], ['동쪽 갈대섬', 'victory', 17, -16], ['수문', 'victory', 0, 0], ['서쪽 갈대섬', 'victory', -17, 16], ['이탄 창고', 'fuel', 1, -27], ['북쪽 둑길', 'manpower', -11, -12], ['건너편 양수장', 'fuel', -26, 3], ['적 본부', 'base', -22, -24]];
  function placeWeir() {
    for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) reedBed(i * 6, j * 6, 100 + (i + 6) * 13 + (j + 6) * 171);
    for (const a of [-7.9, -5.6, 5.6, 7.9]) for (const s of [1, -1]) gate(a, s);
    pumphouse([[27.9, -10.1, 32.1, -6.4]]); both(s => { chimney(26 * s, -11.3 * s, 9.5); stakes(); });
    hut([[[-8, 26, -3.6, 29.6]], [[13.4, 1.4, 17.8, 5]], [[25.8, 17.2, 30.2, 20.8]]], '갈대집', false);
    both(s => { punt(9.2 * s, -13.6 * s, 1); punt(-23.6 * s, 11.6 * s, 2); punt(2.4 * s, 9.2 * s, 3); punt(20.6 * s, 9.6 * s, 4); nets(14.6 * s, -2.4 * s); nets(-12.4 * s, 19.6 * s); sledge(4.4 * s, 25 * s, 1); sledge(25.4 * s, 1.4 * s, 2); });
    sheaves(1.8, 23.4, 1); sheaves(3.4, 29.4, 3); sheaves(-3.2, 23.2, 5); sheaves(24.8, -6.6, 7); sheaves(15.2, 18.4, 9); sheaves(8.2, 17.2, 11); sheaves(22.8, 6.4, 13);
    bags([[3.3, -1.3, false, 3, 1], [9.3, 6.7, false, 3, 1], [13.7, 10.3, false, 4, 1], [8.7, 14.4, true, 4, 1], [15.7, -12.7, true, 3, 1], [12.7, -16.3, false, 3, -1], [20.7, -17.3, false, 3, 1], [22.7, -2.3, false, 3, -1], [2.3, 28.7, false, 3, 1], [17.6, 21.7, false, 4, -1], [20.4, 19.7, true, 3, -1], [12.3, -2.3, true, 3, -1]]);
    crates([[23.7, -4.8, .9], [28.7, -2.8, .9], [-2.8, 28.7, .9], [.7, 24.2, .7], [24.2, 26.7, .9], [25.7, 25.2, .7], [15.2, -14.8, .7]]); tents([[17.4, 27.4, 20.4, 30.4]]);
    wattles([[17.4, 5.4, 21.4, 5.4], [5.4, 18.6, 5.4, 22.4], [24.4, 10.4, 24.4, 13.8]]); woodpile(8.7, 23.3, true); woodpile(25.3, 16.2, true);
    for (const [k, [x, y]] of twice([[14.4, 22.6], [27.4, 12.4], [17.4, 2.6]]).entries()) stump(x, y, 1.4 + hash(k >> 1, 5) * 1.2, k * 7);
    trees(twice([[30, -14.6], [29.6, 1.8], [30.4, 14.6], [12.4, 27.8], [-15.6, 25], [8.2, 29.4], [20.6, 14.4], [0, 17.6], [28.4, 27.6]]), [63, 64, 65]);
  }
  MAPS.push({ ...none, name: '수문과 둑', about: '수문이 막아 둔 강을 둑길과 여울로 건너는 늦가을 갈대 습지', hint: '물이 높으면 여울은 느리고 차량은 못 건넙니다. 수문을 차지하면 물이 더 자주 빠져 새 길이 열립니다', ground: weirGround, place: placeWeir, prepare: FROSTED, craters: holes, trees: [63, 64, 65], sluice: true, ford, depth, wade: .48, reeds: reedsAt, sight: .92, turf: .16, grass: RIME, dim: .98, leafTones: [[196, 176, 122], [226, 222, 204], [166, 146, 100]], roof: '#b09a6a', song: 13,
    wet: (x, y) => river(x, y) && !ford(x, y) || pond(x, y) > .3, bridge: onDam, flow: (x, y) => [.55, -.55], lane: (x, y) => [x - y, x + y],
    bases: [[22, 24], [-22, -24]], front: slant(22, 24), points: points(flags) });
}

/* ---------- the frozen quays ---------- */
{
  const { offMap, hole, homes, bags, crates, walls, twice, turned, still, points, distanceTo } = storyKit, { none, even, lines, railAt, drums, IRON, RUSTY, OLDBRICK, BRICK, SOOT } = frontKit, { heap, snowbank, lookout } = propKit;
  const { seal, both, slant, bar, within, SNOWY, sledge, pieces, trees, FROSTED } = sovietKit, iron = () => IRON;
  const BASINS = [[-21, -4.5, -10, 5], [-4.5, 10, 9, 21]].flatMap(r => [r, turned(r)]);
  const inside = (x, y) => { let best = -99; for (const [a, b, c, d] of BASINS) best = Math.max(best, Math.min(x - a, c - x, y - b, d - y)); return best; }; // above 0 on the ice
  const pool = (x, y) => inside(x, y) > 0;
  const LAMPS = twice([[-8.6, 8.6], [-22.6, -6.6], [-22.8, 6.8], [-6.2, 22.8], [10.6, 22.8], [10.6, 8.4], [-15.4, 7.2], [2.4, 8.4], [-9.4, -6.8], [22.8, 9.6], [-15.4, 20.6], [-3.2, 3.4]]);
  const lamplight = (x, y) => { let l = 0; for (const [a, b] of LAMPS) { const d = Math.hypot(x - a - .5, y - b); if (d < 5.4) l = Math.max(l, 1 - d / 5.4); } return l; };
  const WAYS = lines([[-20, 22, -7.4, 7.6], [-7.4, 7.6, 0, 0], [-20, 22, 0, 26], [0, 26, 12, 23], [12, 23, 17, 14], [-20, 22, -23.6, 7], [-23.6, 7, -27, 0], [-27, 0, -23.4, -8], [-23.4, -8, -17, -14], [-7.4, 7.6, -23.6, 7], [-7.4, 7.6, 11.4, 7.4], [11.4, 7.4, 17, 14]]);
  const holes = twice([[-12.6, 9.8, 1.3], [-25.2, 13.4, 1.4], [5.4, 24.2, 1.2], [14.8, 18.8, 1.3], [-23.4, -11.6, 1.3], [6.6, 6.2, 1.2], [-28.4, 22.6, 1.5], [20.6, 24.4, 1.4]]);
  const NIGHT_SNOW = [[70, 84, 122], [98, 114, 154], [130, 148, 186], [166, 184, 214], [200, 214, 234]], PACKED = [[70, 74, 100], [92, 98, 126], [116, 124, 152], [142, 150, 176]], ICE = [[44, 70, 100], [62, 94, 126], [88, 124, 154], [126, 162, 186]], WALL = [[42, 44, 62], [58, 62, 82], [78, 82, 102], [104, 108, 126]], WARM = [255, 206, 132];
  const lit = (c, l) => { if (l <= .04) return c; const n = Math.round(l * 7) / 7, k = 1 + n * .55; return rgb(Math.min(255, lerp((c & 255) * k, WARM[0], n * .52)), Math.min(255, lerp((c >> 8 & 255) * k, WARM[1], n * .42)), Math.min(255, lerp((c >> 16 & 255) * k, WARM[2], n * .5))); };
  function quayGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), in0 = inside(x, y), l = clamp(lamplight(x, y) + (bayerAt(ix, iy) - .5) * .1, 0, 1); kinds[i] = KIND_ROAD;
    if (in0 > 0) {
      const [a, b] = BASINS.find(([a, b, c, d]) => x > a && x < c && y > b && y < d), far = Math.min(x - a, y - b);
      if (far < 1.15) { const along = x - a < y - b ? y : x, row = Math.floor(far * 2.6); return lit(far < .1 ? rampOf(DARK)[1] : toneOf(WALL, .72 - far * .42 + (hash(Math.floor(along * 1.2 + row * .5), row) - .5) * .4 - (far * 2.6 % 1 < .16 || ((along * 1.2 + row * .5) % 1 + 1) % 1 < .09 ? .28 : 0) + (far > .95 ? .3 : 0), ix, iy), l * .7); } // the wall of the quay, seen from the front
      kinds[i] = KIND_WATER;
      const crack = Math.abs(noise(x * .55 + 20, y * .55) - .5) < .011 || Math.abs(noise(x * .4, y * .4 + 30) - .47) < .008, floe = noise(Math.floor(x * .8 + noise(x, y) * .8) * 3.1, Math.floor(y * .8 + noise(y, x) * .8) * 2.7);
      if (crack) return lit(rgb(176, 202, 222), l * .5); if (far < 1.4 || in0 < .3) return lit(toneOf(NIGHT_SNOW.slice(1), .3 + noise(x * 3, y * 3) * .5, ix, iy), l);
      if (noise(x * .45 + 2, y * .8) + (fine - .5) * .16 > .69) return lit(toneOf(NIGHT_SNOW.slice(0, 4), .55 + fine * .3, ix, iy), l);
      return lit(toneOf(ICE, .44 + (noise(x * .5, y * .9 + 3) - .5) * .7 + (floe - .5) * .16, ix, iy), l * .8);
    }
    if (in0 > -.72) return lit(in0 > -.12 ? rampOf(DARK)[2] : toneOf(WALL, .9 + (noise(x * 2, y * 2) - .5) * .5 - (((x + y) * .7 % 1 + 1) % 1 < .06 ? .5 : 0), ix, iy), l); // the coping
    const pit = hole(holes, x, y, ix, iy); if (pit) return lit(rgb((pit & 255) * .74, (pit >> 8 & 255) * .78, (pit >> 16 & 255) * .98), l * .6);
    const rail = x * Math.sign(y) < 11.6 && Math.abs(Math.abs(y) - 7.4) < 1.1 ? railAt(x, Math.abs(y) - 7.4, ix, iy) : 0, drift = noise(x * .5 + 3, y * .5 + 1);
    if (rail && drift < .72) return lit(rgb((rail & 255) * .7, (rail >> 8 & 255) * .76, (rail >> 16 & 255) * .95), l);
    const way = distanceTo(WAYS, x, y) + (noise(x * 1.1, y * 1.1) - .5) * 1.4;
    if (way < 1.7) { const row = Math.floor(y * 1.9), stone = Math.floor(x * 1.9 + (row & 1) * .5); return lit(toneOf(PACKED, .52 + (hash(stone, row) - .5) * .5 + (noise(x * 1.2, y * 1.2) - .5) * .5 - (Math.abs(way - .7) < .2 ? .2 : 0), ix, iy), l); }
    kinds[i] = KIND_BANK;
    return lit(toneOf(NIGHT_SNOW, .3 + (drift - .5) * .5 + (noise(x * .14, y * .14 + 9) - .4) * .5 + (fine - .5) * .12 + (way < 2.4 ? -.12 : 0), ix, iy), l);
  }

  function coach(rect, stage) { // a railway carriage set down on the quay without its wheels; the sick lie behind its curtains
    const [x0, y0, x1, y1] = rect, z = 2.7, GREEN = [84, 112, 104], BAND = [206, 200, 182], hurt = stage === 1, xc = (x0 + x1) / 2, r = (x1 - x0) / 2, n = Math.max(3, Math.round((y1 - y0) / 1.25));
    for (let y = y0 + .3; y < y1; y += 1.5) for (const x of [x0 - .1, x1 - .5]) box(x, y, 0, x + .6, y + .5, .4, WOOD, y);
    if (stage > 1) { for (let y = y0; y <= y1; y += STEP) for (let q = .4; q < z * (.25 + noise(y * .9, 3) * .55); q += STEP) { plot(x1, y, q, rampOf(noise(y, q) > .5 ? SOOT : GREEN)[1]); if (y * 1.7 % 1 > .3) plot(x0, y, q, rampOf(SOOT)[2]); } for (let k = 0; k < 90; k++) sphere(lerp(x0, x1, hash(k, 3)), lerp(y0, y1, hash(k, 4)), .3 + hash(k, 5) * .4, .12 + hash(k, 6) * .2, k % 3 ? SOOT : GREEN, 'rough'); for (let k = 0; k < 6; k++) capsule([x0, lerp(y0, y1, k / 5), .5], [xc, lerp(y0, y1, k / 5) + .4, 1.6 + hash(k, 7)], .06, .05, iron, 'solid'); for (let y = y0; y < y1; y += .5) { castShadow(xc, y, .8, 1); if (Math.abs(y - (y0 + y1) / 2) > .8) seal(xc, y, xc, y, 1, 2); } return; }
    const skin = (a, q) => { const w = hurt && noise(a * 1.1, q * 1.1 + 5) > .62; return w ? rampOf(SOOT)[1] : q > 2.3 || q < .52 ? rampOf(IRON)[1] : Math.abs(q - 1.02) < .06 ? rampOf(BAND)[3] : rampOf(GREEN)[(a * 2.2 % 1 + 1) % 1 < .09 ? 1 : 2]; };
    for (let y = y0; y <= y1; y += STEP) for (let q = .4; q <= z; q += STEP) plot(x1, y, q, skin(y, q)); for (let x = x0; x <= x1; x += STEP) for (let q = .4; q <= z; q += STEP) plot(x, y1, q, skin(x + 9, q) === rampOf(GREEN)[2] ? rampOf(GREEN)[3] : skin(x + 9, q));
    for (let k = 0; k < n; k++) { const cy = lerp(y0, y1, (k + .5) / n); opening('x', cy, x1, 1.3, 2.15, .36); if (!hurt) for (let a = -.27; a <= .27; a += STEP) for (let q = 1.4; q < 2.06; q += STEP) plot(x1 + .1, cy + a, q, rampOf([250, 206, 128])[Math.abs(a) > .17 ? 2 : (q > 1.9 ? 3 : 4)]); } // light behind the curtains
    for (const k of [0, 1]) { const cx = lerp(x0, x1, (k + .5) / 2); opening('y', cx, y1, k ? .5 : 1.3, 2.15, .36); } box(xc + .1, y1 + .05, 0, x1 - .1, y1 + .6, .32, WOOD, 3);
    for (let y = y0 - .15; y <= y1 + .2; y += .035) for (let a = -1.02; a <= 1.02; a += .025) { if (hurt && holed(xc + a, y)) continue; const white = noise(a * 2 + 5, y * 1.1) > .2 + Math.abs(a) * .3; plot(xc + a * r, y, z + Math.sqrt(Math.max(0, 1.05 - a * a)) * .62, rampOf(white ? [214, 224, 238] : IRON)[clamp(Math.round(3 - a * 1.2), 0, 4)]); }
    if (!hurt) for (const y of [y0 + 1.4, y1 - 1.6]) { capsule([xc, y, z + .5], [xc, y, z + 1.15], .13, .13, iron, 'solid'); sphere(xc, y, z + 1.2, .2, IRON, 'solid'); }
    shadowBox(x0, y0, x1, y1, z + .5); seal(x0 - .1, y0 - .1, x1 + .1, y1 + .1, 2);
  }
  function crane(x, y, yaw, k) { // a portal crane: one walks between its feet
    still([x - 6, y - 6, x + 6, y + 6], 11.6, () => {
      const c = () => k % 2 ? [104, 122, 134] : RUSTY, P = (f, s, z) => [x + Math.cos(yaw) * f - Math.sin(yaw) * s, y + Math.sin(yaw) * f + Math.cos(yaw) * s, z];
      for (const a of [-1.35, 1.35]) for (const b of [-1.35, 1.35]) { bar([x + a, y + b, 0], [x + a * .6, y + b * .6, 4.6], .14, c); box(x + a - .28, y + b - .28, 0, x + a + .28, y + b + .28, .4, IRON, 1); seal(x + a - .2, y + b - .2, x + a + .2, y + b + .2, 1, 2); }
      for (const s of [-1, 1]) { bar([x + 1.2 * s, y - 1.2, 1.4], [x + .9 * s, y + .95, 3.8], .07, c); bar([x - 1.2, y + 1.2 * s, 1.4], [x + .95, y + .9 * s, 3.8], .07, c); }
      box(x - 1.05, y - 1.05, 4.5, x + 1.05, y + 1.05, 4.75, IRON, 2); box(x - .85, y - .85, 4.75, x + .85, y + .85, 6.6, c(), 3); for (let a = -.5; a < .55; a += STEP) for (let z = 5.5; z < 6.2; z += STEP) { plot(x + a, y + .92, z, rampOf([250, 206, 128])[3]); plot(x + .92, y + a, z, rampOf([250, 206, 128])[2]); }
      for (let a = -1; a <= 1; a += .04) for (let b = -1; b <= 1; b += .04) plot(x + a, y + b, 6.75, rampOf(SNOWY)[3]);
      for (const s of [-.32, .32]) { bar(P(.5, s, 5.4), P(5.2, s * .4, 10.4), .09, c); } bar(P(-.4, 0, 6.7), P(-.7, 0, 9), .08, c); bar(P(-.7, 0, 9), P(5.1, 0, 10.4), .03, iron);
      for (let t = .1; t < 1; t += .11) { const a = P(lerp(.5, 5.2, t), .32 * (1 - t * .6), lerp(5.4, 10.4, t)), b = P(lerp(.5, 5.2, t + .08), -.32 * (1 - t * .6), lerp(5.4, 10.4, t + .08)); capsule(a, b, .05, .05, c, 'solid'); sphere(...P(lerp(.5, 5.2, t), 0, lerp(5.5, 10.5, t) + .08), .1, SNOWY, 'solid'); }
      const [hx, hy] = P(5.2, 0, 0); capsule([hx, hy, 10.3], [hx, hy, 5.2], .03, .03, iron, 'solid'); capsule([hx, hy, 5.1], [hx + .15, hy, 4.7], .1, .08, iron, 'solid'); shadowBox(x - 1, y - 1, x + 1, y + 1, 6.4);
    });
  }
  function icebound(x, y, k) { // a boat that the frost has caught, with ice heaped against its sides
    still([x - 4.6, y - 2.4, x + 4.6, y + 2.4], 4.6, () => {
      const HULL = [[150, 72, 58], [62, 84, 104]][k % 2], wide = a => 1.35 * Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(a) - 1.6) / 2.1) ** 2)) * (a < -2.8 ? .9 : 1);
      for (let a = -3.4; a <= 3.7; a += .035) { const w = wide(a), top = 1.25 + Math.max(0, a - 1) * .16; for (let z = 0; z < top; z += STEP) plot(x + a, y + w * (.82 + z * .14), z, rampOf(z < .4 ? [116, 60, 52] : z > top - .16 ? SNOWY : HULL)[z > top - .16 ? 3 : 2 + (hash(Math.floor(a * 3), Math.floor(z * 4)) > .8 ? 1 : 0)]); for (let b = -w; b <= w; b += .04) plot(x + a, y + b, top - .22, rampOf(noise(a * 1.4, b * 2) > .34 ? [206, 216, 232] : WOOD)[Math.abs(b) > w - .1 ? 4 : 3]); }
      box(x - 2.3, y - .8, 1, x - .2, y + .8, 2.35, [206, 204, 196], k); for (const a of [-1.8, -1.1, -.6]) for (let q = -.2; q < .2; q += STEP) for (let z = 1.6; z < 2.05; z += STEP) plot(x + a + q, y + .86, z, rampOf(DARK)[1]); for (let a = -2.45; a <= -.05; a += .04) for (let b = -.95; b <= .95; b += .04) plot(x + a, y + b, 2.42, rampOf(SNOWY)[3]);
      capsule([x - 1.5, y, 2.4], [x - 1.5, y, 3.8], .3, .28, z => z > 3.4 ? DARK : HULL, 'solid'); bar([x + 1.6, y, 1], [x + 1.6, y, 4.2], .07, () => WOOD); bar([x + 1.6, y, 2], [x + 3.2, y, 3.2], .05, () => WOOD); capsule([x + 1.6, y, 4.1], [x + 3.6, y, 1.8], .02, .02, iron, 'solid');
      for (let n = 0; n < 46; n++) { const a = (hash(n, k) - .5) * 7.6, w = wide(a) + .1 + hash(n, k + 1) * .5; sphere(x + a, y + (n % 3 ? 1 : -1) * w, .06, .16 + hash(n, k + 2) * .2, n % 2 ? [176, 200, 220] : SNOWY, 'rough'); }
      shadowBox(x - 3, y - 1, x + 3, y + 1, 1.2); seal(x - 3, y - 1, x + 3, y + 1, 1, 2);
    });
  }
  function lampPost(x, y) { still([x - .8, y - .8, x + 1.4, y + .8], 5.4, () => { box(x - .16, y - .16, 0, x + .16, y + .16, .5, IRON, 1); bar([x, y, 0], [x, y, 4.2], .07, iron); capsule([x, y, 4.2], [x + .6, y, 4.5], .05, .05, iron, 'solid'); capsule([x + .4, y, 4.46], [x + .85, y, 4.46], .16, .16, iron, 'solid'); sphere(x + .62, y, 4.22, .22, [255, 232, 160], 'solid'); sphere(x + .62, y, 4.62, .16, SNOWY, 'solid'); }); }
  function bollards(list) { for (const [x, y] of list) both(s => still([x * s - .6, y * s - .6, x * s + .6, y * s + .6], 1, () => { const a = x * s, b = y * s; capsule([a, b, 0], [a, b, .5], .17, .15, iron, 'solid'); sphere(a, b, .56, .24, IRON, 'solid'); sphere(a - .04, b - .04, .7, .15, SNOWY, 'solid'); castShadow(a, b, .3, .3); })); }
  function rope(x, y, k) { still([x - 1, y - 1, x + 1, y + 1], .9, () => { for (let z = .08; z < .5; z += .15) for (let a = 0; a < 6.283; a += .1) sphere(x + Math.cos(a) * .55, y + Math.sin(a) * .55, z + noise(a * 3, z * 9 + k) * .06, .1, [168, 142, 104], 'solid'); castShadow(x, y, .2, .6); }); }
  function anchor(x, y) { still([x - 1.6, y - 1.2, x + 1.6, y + 1.2], 1.8, () => { capsule([x - 1, y, .2], [x + .9, y + .1, .5], .12, .12, () => RUSTY, 'solid'); capsule([x + .75, y - .5, .8], [x + .75, y + .6, .2], .09, .09, () => RUSTY, 'solid'); for (let q = -1.1; q <= 1.1; q += .06) sphere(x - 1 + Math.cos(q) * .4 - .2, y + Math.sin(q) * .95, .2 + Math.abs(q) * .25, .12, RUSTY, 'solid'); castShadow(x, y, .3, .7); }); }

  function placeQuays() {
    [[4.7, -5.3, 7.4, 2.9]].forEach(rect => [rect, turned(rect)].forEach(r => building(r, 4.6, 620, stage => coach(r, stage), '객차')));
    homes([[[-31.3, -9.4, -26.6, -5.4], [3.6, 3.6], [SNOWY], [OLDBRICK, BRICK]], [[-30.8, 5.1, -26.4, 9.1], [3.4, 4.8], [SNOWY], [BRICK, PLASTER]], [[-8.6, 26.9, -3.6, 30.4], [3.2, 4.6], [SNOWY], [OLDBRICK, WOOD]], [[10.4, 24.6, 15.4, 28.4], [3.2, 4.4], [SNOWY], [BRICK, OLDBRICK]], [[22.9, 11.1, 27.4, 15.1], [3.4, 5.2], [SNOWY], [OLDBRICK, BRICK]], [[-15.6, 12.4, -11.2, 16.1], [3.2, 3.4], [SNOWY], [WOOD, BRICK]]]);
    both(s => { const t = s > 0 ? 0 : Math.PI; crane(-7.2 * s, 12.8 * s, t + .15, 0); crane(-23.2 * s, 2.6 * s, t + .1, 1); crane(4.6 * s, 23.2 * s, t - 1.35, 1); icebound(-15 * s, -2.2 * s, s > 0 ? 0 : 1); icebound(1.4 * s, 12.6 * s, s > 0 ? 1 : 0); });
    both(s => { heap(-9.6 * s, 25 * s, 1.5, [62, 60, 74], 3); heap(-12.8 * s, 23.2 * s, 1.2, [62, 60, 74], 5); heap(7.8 * s, 28.6 * s, 1.5, [62, 60, 74], 7); heap(-12.4 * s, 27.8 * s, 1.3, [62, 60, 74], 9); lookout(-30.2 * s, 14.7 * s, 4.6, s > 0 ? 1 : 2); });
    for (const [x, y] of LAMPS) lampPost(x, y);
    bollards([[-21.8, -2.6], [-21.8, 3.4], [-9.2, -2.4], [-9.2, 3], [-18, 5.8], [-13, 5.8], [-13, -5.3], [-5.3, 12.4], [-5.3, 18.6], [-1.6, 9.2], [5.6, 9.2], [9.8, 13], [9.8, 18.4], [-1.4, 21.8], [6.2, 21.8]]);
    both(s => { rope(-20.6 * s, 6.8 * s, 1); rope(-5.8 * s, 10.4 * s, 2); rope(10.8 * s, 11.2 * s, 3); rope(1.4 * s, 22.8 * s, 4); anchor(-24.8 * s, 10.8 * s); anchor(13 * s, 10.2 * s); sledge(-18.4 * s, 9.6 * s, 1); sledge(19.6 * s, 20.6 * s, 2); sledge(-24.6 * s, -4.2 * s, 0); sledge(3.4 * s, 5.8 * s, 2); });
    bags([[-3.3, 1.7, true, 4, -1], [-2.7, -3.3, false, 3, -1], [-8.7, 6.2, true, 3, -1], [-11.7, 8.3, true, 3, 1], [-24.3, -1.3, false, 4, 1], [-28.7, 2.7, true, 3, 1], [14.3, 12.2, true, 4, -1], [19.7, 14.7, false, 4, 1], [2.7, 27.7, true, 3, 1], [-2.7, 23.7, false, 3, -1], [-17.3, 19.3, true, 4, -1], [-23.3, 18.7, false, 3, 1]]);
    crates([[-19.8, 8.2, .9], [-13.7, 19.2, .9], [-12.8, 20.2, .7], [11.2, 16.2, .9], [15.7, 21.2, .9], [16.7, 21.7, .7], [-28.8, -3.2, .9], [-26.3, 3.7, .7], [1.2, 28.7, .9], [23.2, 22.2, .9], [-8.8, 16.7, .7], [8.2, 5.2, .9]]);
    for (const [x0, y0, x1, y1] of [[-27.3, 16.7, -24.1, 16.7], [-9.3, 19.3, -9.3, 22.5], [17.2, 25.3, 20.4, 25.3], [20.3, 6.7, 23.5, 6.7]]) both(s => snowbank(x0 * s, y0 * s, x1 * s, y1 * s));
    drums(-25.3, 12.8); drums(12.8, 14.3); drums(-10.3, 10.7); drums(18.3, 10.2); drums(-29.3, 19.2);
    trees(twice([[-29.4, 25.6], [27.6, 21.4], [-20.6, 28.8]]), [63, 64, 65]);
  }
  MAPS.push({ ...none, name: '얼어붙은 부두', about: '바닷물까지 얼어붙은 겨울밤, 기중기와 언 배 사이로 길이 이어지는 항구', hint: '얼음 위로 질러갈 수 있지만, 차량이 멈춰 서면 금이 가고 깨집니다. 포탄도 얼음을 깹니다', ground: quayGround, place: placeQuays, prepare: FROSTED, craters: holes, trees: [63, 64, 65], thin: true, pool, ice: true, white: true, turf: 0, grass: NIGHT_SNOW, dim: .9, air: 'snow', leafTones: [[222, 230, 240], [200, 212, 228], [240, 244, 250]], roof: '#c8d2e0', song: 15,
    bases: [[-20, 22], [20, -22]], front: slant(-20, 22),
    points: points([['아군 본부', 'base', -20, 22], ['서쪽 하역장', 'fuel', -27, 0], ['기중기 길', 'manpower', -10, 7.6], ['석탄 창고', 'fuel', 0, 26], ['북쪽 선착장', 'victory', -17, -14], ['중앙 부두', 'victory', 0, 0], ['남쪽 선착장', 'victory', 17, 14], ['밧줄 창고', 'fuel', 0, -26], ['뱃머리 길', 'manpower', 10, -7.6], ['동쪽 하역장', 'fuel', 27, 0], ['적 본부', 'base', 20, -22]]) });
}
// Battlefields for the story of the army that is shipped from island to island, first half; the second is maps-island2.js.
//   the ferry on the flats   the sea comes and goes over the mud: at low water everybody crosses it, at high water vehicles keep to the dykes and men wade (`tide`)
//   the terraced fields      a hillside cut into steps: vehicles climb only by the ramps of the road, men jump down anywhere and climb the walls slowly (`steps`)
//   the shipyard             a ship on the slip: under her hull men are hidden and shells do not come through; cranes at the loading yards mend vehicles (`dock`)
// The three rules are here too, as entries of LANDLAW (terrain-story.js). islandKit is what both files build with.
// Everything is turned through the middle: (x, y) also stands at (-x, -y).
const islandKit = { block: (x0, y0, x1, y1, value, strength) => { const off = v => v + Math.sign(v) * 1e-4; block(off(x0), off(y0), off(x1), off(y1), value, strength); } }; // a spot on the very line between two cells falls into the same one as its twin
{
  const { block } = islandKit;
  /* ---------- what both files build with ---------- */
  const { still, soft, turned } = storyKit, { IRON, RUSTY, SOOT } = frontKit;
  const both = f => { f(1); f(-1); }, slant = (x, y) => [Math.atan2(-y, -x), Math.atan2(y, x)];
  const wood = () => WOOD, THATCH = [166, 144, 92], BOARDS = [126, 98, 74], LIMEWASH = [218, 210, 190], TILED = [98, 104, 118], ROPE = [186, 164, 120];
  const bar = (a, b, r, c) => { capsule(a, b, r, r, c, 'solid'); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .5); for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), r + .06); };
  const around = (x0, y0, x1, y1, pad = 1) => [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad];
  const evenly = (x, y, k, o) => Math.round(frontKit.even(x, y, k, o) * 4096) / 4096; // even(), without the last digits, in which a spot and its twin may differ
  function nearest(lines, x, y) { // how far the nearest of these lines is, on which side of it one stands (over 0: nearer to the eye), and which one it is
    let best = 1e9, side = 0, pick = null;
    for (const l of lines) { const [a, b, c, d] = l, u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v), 0, 1), p = x - a - u * t, q = y - b - v * t, far = p * p + q * q; if (far < best) { best = far; side = p + q; pick = l; } }
    return [Math.sqrt(best), side, pick];
  }
  function cottage(x0, y0, x1, y1, z1, c, hurt) { // a village house of the islands: boards below, lime above, and a roof that slopes to all four sides. Its openings are those of house(), where garrison.js looks for them
    const cut = a => hurt ? z1 - Math.max(0, noise(a * .7 + x0, 7) - .5) * z1 * 1.3 : z1, soot = (a, z) => hurt && noise(a * .9 + 5, z * .9 + x0) > .6 ? 1 : 0;
    const wall = (a, z, base) => { const post = ((a - x0) * .62 % 1 + 1) % 1 < .1; return z > z1 * .52 && !post && z < z1 - .16 ? rampOf(LIMEWASH)[clamp(base + (noise(a * 1.6, z * 2) > .7 ? -1 : 0) - soot(a, z), 0, 4)] : rampOf(post || z > z1 - .2 ? WOOD : BOARDS)[clamp(base - ((a * 3.1 % 1 + 1) % 1 < .16 ? 1 : 0) - (z < .22 ? 1 : 0) - soot(a, z), 0, 4)]; };
    for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = cut(a); z <= h; z += STEP) plot(a, y1, z, wall(a, z, 3));
    for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = cut(a + 40); z <= h; z += STEP) plot(x1, a, z, wall(a + x0, z, 2));
    if (hurt) {
      for (let a = 0; a <= 1; a += .008) for (let z = 0; z <= z1; z += STEP) { plot(lerp(x0, x1, a), y1 - .3, z, rampOf(DARK)[1]); plot(x1 - .3, lerp(y0, y1, a), z, rampOf(DARK)[1]); }
      for (let x = x0; x <= x1; x += STEP) for (let y = y0; y <= y1; y += STEP) plot(x, y, z1 - .1, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]);
      for (let k = 0; k < 24; k++) { const front = k % 2, x = front ? lerp(x0, x1, hash(k, x0)) : x1 + .2 + hash(k, 3) * .9, y = front ? y1 + .2 + hash(k, 4) * .9 : lerp(y0, y1, hash(k, y0)), r = .08 + hash(k, 5) * .16; sphere(x, y, r * .5, r, k % 3 ? c : BOARDS, 'rough'); castShadow(x, y, r * .5, r); }
    }
    const n = Math.max(2, Math.floor((x1 - x0) / 1.7)), yc = (y0 + y1) / 2;
    for (let k = 0; k < n; k++) { const cx = lerp(x0, x1, (k + .5) / n); if (k === n >> 1) opening('y', cx, y1, 0, 2.3, .55); else opening('y', cx, y1, 1.2, 2.3, .38); if (z1 > 4) opening('y', cx, y1, 3.6, 4.5, .36); }
    opening('x', yc, x1, 1.2, 2.3, .38); if (z1 > 4) opening('x', yc, x1, 3.6, 4.5, .36);
    const e = .62, a0 = x0 - e, b0 = y0 - e, a1 = x1 + e, b1 = y1 + e, half = Math.min(a1 - a0, b1 - b0) / 2, up = half * .86, eaves = z1 - .34, tiles = c === TILED;
    for (let x = a0; x <= a1; x += .036) for (let y = b0; y <= b1; y += .036) {
      if (hurt && holed(x, y)) continue;
      const l = x - a0, r = a1 - x, f = y - b0, g = b1 - y, m = Math.min(l, r, f, g), q = m / half, face = m === g ? 3 : m === r ? 2 : m === l ? 3 : 2, along = m === g || m === f ? x : y;
      const rib = tiles ? ((along * 2.6 % 1 + 1) % 1 < .22 ? 1 : 0) + (Math.floor(m * 3.4) % 2 ? 0 : 0) : Math.floor(m * 2.9) % 2, ragged = hash(x * 5 | 0, y * 5 | 0) > .82 ? 1 : 0, ridge = q > .93;
      plot(x, y, eaves + up * (tiles ? q * (.82 + q * .18) : 1 - (1 - q) ** 1.25), rampOf(ridge ? tiles ? [142, 146, 154] : [122, 104, 74] : c)[clamp(face - (m < .1 ? 1 : 0) - (tiles ? rib : ragged) + (tiles ? 0 : rib ? 0 : 1) - (ridge && face < 3 ? 1 : 0), 0, 4)]);
    }
    shadowBox(x0, y0, x1, y1, z1 + up * .45); block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function cottages(list) { // [rect, [height, height of its twin], [roof, roof of its twin]]
    for (const [at, tall, roofs] of list) [at.map(v => v + .0137), turned(at.map(v => v + .0137))].forEach((r, k) => building(r, tall[k] + 4, 620, stage => stage < 2 ? cottage(...r, tall[k], roofs[k % roofs.length], stage === 1) : ruin(...r, BOARDS, r[0] + 50, .5, 90), '집'));
  }
  function hullShell(x, y, yaw, o) { // the skin of a boat: long, wide, high, how far she leans, her colours. Used for boats of every size
    const cos = Math.cos(yaw), sin = Math.sin(yaw), lc = Math.cos(o.lean), ls = Math.sin(o.lean), up = Math.abs(ls) * o.wide * .55, da = .03, dq = .04 / Math.max(.5, o.high);
    const P = (a, b, z) => { const s = b * lc - z * ls, h = b * ls + z * lc + up; return [x + cos * a - sin * s, y + sin * a + cos * s, Math.max(0, h)]; };
    const wide = t => o.wide * Math.max(0, 1 - Math.abs(t) ** (t > 0 ? 2.1 : 3.4)) ** .72, keel = t => o.high * .42 * Math.max(0, Math.abs(t) - .55) ** 1.3 * 2, top = t => o.high + o.high * .5 * t * t * (t > 0 ? 1 : .5);
    for (let a = -o.long; a <= o.long; a += da) {
      const t = a / o.long, w = wide(t), k = keel(t), h = top(t);
      for (const s of [-1, 1]) for (let q = 0; q <= 1; q += dq) {
        const b = s * w * Math.sin(q * 1.5708) ** .7, z = lerp(k, h, 1 - Math.cos(q * 1.5708)), nx = -sin * s * lc, ny = cos * s * lc, lit = clamp(Math.round(2 + ny * .9 - nx * .1 + (z / h - .5) * .8 - (Math.floor(z * 4.2) % 2 ? .45 : 0)), 0, 4);
        plot(...P(a, b, z), rampOf(z > h - .16 ? o.rim : z > h * .55 ? o.c : o.low)[lit]);
        if (q > .3) plot(...P(a, b * .9, z), rampOf(BOARDS)[clamp(2 - Math.round(ny * .8) - (z < h * .5 ? 1 : 0), 0, 4)]); // the inside
      }
      if (o.deck) for (let b = -w * .92; b <= w * .92; b += .035) plot(...P(a, b, h - o.deck), rampOf(WOOD)[(a * 2.6 % 1 + 1) % 1 < .14 ? 1 : 3]); else for (let b = -w * .8; b <= w * .8; b += .035) plot(...P(a, b, k + .16), rampOf(BOARDS)[1]);
    }
    return { P, top, wide };
  }
  const BOATS = [[[92, 122, 134], [122, 74, 60]], [[176, 160, 128], [84, 84, 92]], [[116, 86, 66], [98, 70, 60]], [[134, 152, 128], [120, 70, 58]]];
  function boat(x, y, yaw, k = 0, lean = .55) { // a fishing boat the sea has left lying on her side: cover, and a tank goes over her
    const long = 2.3, dx = Math.cos(yaw), dy = Math.sin(yaw);
    soft('log', around(x - dx * long, y - dy * long, x + dx * long, y + dy * long, 1.1), 3.6, stage => {
      const [c, low] = BOATS[k % BOATS.length];
      if (stage) { flattened(x - dx * 1.6, y - dy * 1.6, x + dx * 1.6, y + dy * 1.6, k + x, WOOD, c); flattened(x - dx, y - dy, x + dx, y + dy, k + y, BOARDS, low); return; }
      const { P, top } = hullShell(x, y, yaw, { long, wide: .85, high: .95, lean, c, low, rim: LIMEWASH });
      for (const t of [-.45, .05, .5]) capsule(P(t * long, -.7 * (1 - t * t * .5), top(t) - .2), P(t * long, .7 * (1 - t * t * .5), top(t) - .2), .1, .1, wood, 'solid'); // thwarts
      if (k % 3 === 0) { bar(P(.3, 0, .2), P(-.2, 0, 3.4), .07, wood); bar(P(-1.6, -.1, 1.2), P(.9, .1, 1.9), .05, wood); } // a stump of a mast with its yard
      else capsule(P(-1.9, .3, 1.15), P(1.5, -.35, 1.2), .05, .05, wood, 'solid'); // the sculling oar
      for (let a = -long; a <= long; a += .3) { castShadow(x + dx * a, y + dy * a, .4, .6); if (Math.abs(a) < long - .2) block(x + dx * a - .15, y + dy * a - .15, x + dx * a + .15, y + dy * a + .15, 1); }
    });
  }
  function nets(x0, y0, x1, y1, k = 0) { // hung over poles to dry: one sees through them, but not well
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.4));
    for (let p = 0; p < n; p++) {
      const a = lerp(x0, x1, p / n), b = lerp(y0, y1, p / n), c = lerp(x0, x1, (p + 1) / n), d = lerp(y0, y1, (p + 1) / n), seed = k * 9 + p;
      soft('fence', around(a, b, c, d), 2.6, stage => {
        if (stage) return flattened(a, b, c, d, seed, ROPE, WOOD);
        for (const [u, v] of [[a, b], [c, d]]) { bar([u - .3, v + .3, 0], [u, v, 2], .07, wood); bar([u + .3, v - .3, 0], [u, v, 2], .07, wood); }
        bar([a, b, 1.95], [c, d, 1.95], .06, wood);
        const tone = [[92, 108, 104], [142, 104, 82], [112, 110, 84]][seed % 3];
        for (let t = .04; t <= .96; t += .012) { const sag = .45 + Math.sin(t * 9 + seed) * .22 + hash(seed, 4) * .3; for (let z = 1.9; z > sag; z -= .05) { const i = Math.floor(t * 40), j = Math.floor(z * 9); if ((i + j) % 3 === 0 && z < 1.7) continue; plot(lerp(a, c, t) + (1.9 - z) * .12, lerp(b, d, t) + (1.9 - z) * .12, z, rampOf(tone)[(i + j) % 2 ? 2 : 3]); } if (Math.floor(t * 40) % 5 === 0) sphere(lerp(a, c, t), lerp(b, d, t), sag, .09, [206, 176, 122], 'solid'); }
        for (let t = 0; t <= 1; t += .1) { castShadow(lerp(a, c, t), lerp(b, d, t), 1.2, .3); block(lerp(a, c, t), lerp(b, d, t), lerp(a, c, t), lerp(b, d, t), 1); }
      });
    }
  }
  function basket(x, y, k = 0) { // what the catch is carried in
    for (let q = 0; q < 3; q++) { const u = x + (q - 1) * .55, v = y + (q % 2) * .5; capsule([u, v, .1], [u, v, .42], .3, .34, z => z * 8 % 1 < .4 ? ROPE : [150, 124, 84], 'solid'); sphere(u, v, .5, .22, [[168, 178, 184], [98, 116, 122], [196, 170, 110]][(q + k) % 3], 'rough'); castShadow(u, v, .3, .4); }
  }
  const baskets = list => list.forEach(([x, y], k) => both(s => soft('crate', [x * s - 1.4, y * s - 1.2, x * s + 1.4, y * s + 1.4], 1.2, stage => { if (stage) return flattened(x * s - .5, y * s, x * s + .5, y * s, k, ROPE, WOOD); basket(x * s, y * s, k); block(x * s - .6, y * s - .3, x * s + .6, y * s + .3, 1); })));
  function reedBeds(at, seed) { // stalks taller than a man on his knees, wherever at(x, y) is true
    for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) {
      const x0 = i * 6, y0 = j * 6, n = seed + (i + 6) * 13 + (j + 6) * 171, spots = [];
      let any = false;
      for (let y = y0 + .25; y < y0 + 6 && !any; y += .5) for (let x = x0 + .25; x < x0 + 6; x += .5) if (at(x, y)) { any = true; break; }
      if (!any) continue;
      for (let k = 0; k < 190; k++) { const x = x0 + hash(k, n) * 6, y = y0 + hash(k, n + 1) * 6; if (at(x, y)) spots.push([x, y, k]); }
      still([x0, y0, x0 + 6, y0 + 6], 2.4, () => {
        for (const [x, y, k] of spots) {
          const high = 1 + hash(k, n + 2) * .9, lean = (hash(k, n + 3) - .5) * .5, tone = [[124, 136, 84], [156, 154, 98], [104, 122, 80]][k % 3];
          for (let z = 0; z <= high; z += .08) plot(x + lean * z * z * .3, y, z, rampOf(tone)[z > high * .7 ? 4 : z > high * .3 ? 3 : 1]);
          if (k % 5 === 0) capsule([x + lean * high * high * .3, y, high], [x + lean * high * high * .3 + .12, y, high + .22], .08, .05, () => [206, 190, 150], 'solid');
          if (k % 3 === 0) castShadow(x, y, high * .5, .2);
        }
        for (let y = y0 + .25; y < y0 + 6; y += .5) for (let x = x0 + .25; x < x0 + 6; x += .5) if (at(x, y)) block(x, y, x, y, 0, 1); // light cover, and no hindrance
      });
    }
  }
  const pine = () => mapKit.bakeSet(90, [[1, 330, 7100], [.84, 280, 7700], [1.14, 380, 8300]], (x, y, scale, count, seed) => { // a shore pine: a bent trunk and flat cushions of needles, one above the other
    const lean = (hash(seed, 1) - .35) * 1.6, at = t => [x + lean * Math.sin(t * 2.2) * scale, y - lean * .5 * Math.sin(t * 2.6) * scale, t * 4.4 * scale], bark = () => [112, 84, 66];
    for (let k = 0; k < 8; k++) capsule(at(k / 8), at((k + 1) / 8), (.3 - k * .022) * scale, (.28 - k * .022) * scale, bark, 'rough');
    const pads = [[1, 0, 0, 1.25], [.8, 1.1, -.5, 1.05], [.72, -1.2, .4, 1.1], [.56, .7, 1, .85], [.92, -.5, -.6, .95]];
    for (const [t, dx, dy] of pads) capsule(at(t * .9), [at(t)[0] + dx * scale, at(t)[1] + dy * scale, at(t)[2]], .11 * scale, .07 * scale, bark, 'rough');
    for (let n = 0; n < count; n++) {
      const k = n + seed, [t, dx, dy, wide] = pads[n % pads.length], a = hash(k, 7) * 6.283, d = Math.sqrt(hash(k, 9)) * wide * scale, [px, py, pz] = at(t), lx = px - x + dx * scale + Math.cos(a) * d, ly = py - y + dy * scale + Math.sin(a) * d, lz = pz + (.42 * (1 - (d / wide / scale) ** 2) + hash(k, 8) * .2) * scale, tone = hash(k, 10) + (lz - pz) * .5;
      capture = []; sphere(x + lx, y + ly, lz, (.17 + hash(k, 11) * .17) * scale, tone > .95 ? [132, 148, 96] : tone > .45 ? [82, 108, 76] : [50, 76, 66], 'rough');
      leaves.push({ x: x + lx, y: y + ly, z: lz, k, r: .36 * scale, pixels: capture }); capture = null;
    }
  });
  const off = v => typeof v === 'number' ? v + .0137 : v, crates = list => mapKit.crates(list.map(([x, y, size]) => [off(x), off(y), size])), bags = list => mapKit.bags(list.map(([x, y, ...rest]) => [off(x), off(y), ...rest])), tents = list => mapKit.tents(list.map(r => r.map(off))); // off the lines between the cells, for the same reason as block() above
  Object.assign(islandKit, { crates, bags, tents, both, slant, bar, around, evenly, nearest, cottage, cottages, hullShell, boat, nets, basket, baskets, reedBeds, pine, PINES: [90, 91, 92], THATCH, TILED, BOARDS, LIMEWASH, ROPE });
}
{
  const { offMap, hole, twice, still, soft, points, distanceTo } = storyKit, { none, lines, grassAt, plank } = frontKit, { heap } = propKit;
  const { block, crates, bags, tents, both, slant, bar, around, evenly, nearest, cottages, boat, nets, baskets, reedBeds, pine, PINES, THATCH, TILED, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the ferry on the flats: where the land is and how high the mud lies ---------- */
  const tideFlags = [['아군 본부', 'base', 21, 25], ['소금 창고', 'fuel', 25.4, 4.4], ['남쪽 둑길', 'manpower', 11.6, 12.4], ['마을 선착장', 'fuel', 3.4, 25.6], ['동쪽 갈대섬', 'victory', 19.4, -17], ['널빤지 갈림길', 'victory', 0, 0], ['서쪽 갈대섬', 'victory', -19.4, 17], ['건너편 선착장', 'fuel', -3.4, -25.6], ['북쪽 둑길', 'manpower', -11.6, -12.4], ['건너편 소금 창고', 'fuel', -25.4, -4.4], ['적 본부', 'base', -21, -25]];
  const DYKES = lines([[21, 25, 15.4, 19.4], [15.4, 19.4, 11.6, 12.4], [11.6, 12.4, 5.4, 7.6], [5.4, 7.6, 0, 0], [21, 25, 25.8, 15], [25.8, 15, 25.4, 4.4], [25.4, 4.4, 23.4, -6.4], [23.4, -6.4, 19.4, -17], [21, 25, 11, 27.4], [11, 27.4, 3.4, 25.6], [3.4, 25.6, -8.4, 23.6], [-8.4, 23.6, -19.4, 17]]), WALKS = lines([[1.6, -1, 8.4, -8.6], [8.4, -8.6, 17.4, -14.6]]);
  const RIVULETS = lines([[33, -11, 26, -7], [26, -7, 20.4, -8.6], [20.4, -8.6, 13.4, -6.8], [13.4, -6.8, 7.4, -4.4], [20, -32, 13.4, -24], [13.4, -24, 9, -16.4], [9, -16.4, 3.4, -11.6], [3.4, -11.6, -3.4, -8.4], [9, -16.4, 1.4, -19], [1.4, -19, -4.4, -17.4], [3.4, -11.6, 3, -6.4], [20.4, -8.6, 18.4, -3.4]]);
  const HALF_DYKE = 2.3, PANS = [9.4, -3.4, 19.4, 6.6], PAN = 3.33; // the salt pans, and how large one is
  const dykeOff = (x, y) => distanceTo(DYKES, x, y), rillOff = (x, y) => distanceTo(RIVULETS, x, y) + (evenly(x, y, .8, 17) - .5) * 1.5;
  const holmOff = (x, y) => Math.min(...tideFlags.map(([, kind, a, b], k) => Math.hypot(x - a, y - b) - (kind === 'base' ? 8.6 : kind === 'manpower' ? 4 : k === 5 ? 4.6 : 5.6))) + (evenly(x, y, .5, 41) - .5) * 2.6; // the islands
  const landOff = (x, y) => Math.min(dykeOff(x, y) - HALF_DYKE, holmOff(x, y)); // below 0: dry at any time
  const walkOn = (x, y) => distanceTo(WALKS, x, y) < .85;
  const deepSea = (x, y) => landOff(x, y) > 1.2 && edgeOf(x, y) - Math.max(0, 25 - Math.abs(x - y)) * .016 + (evenly(x, y, .35, 63) - .5) * .14 > .855;
  const onBank = (x, y) => landOff(x, y) < 0 || walkOn(x, y);
  const twin = (x, y, [a, b, c, d]) => x > a && x < c && y > b && y < d || -x > a && -x < c && -y > b && -y < d, inPans = (x, y) => twin(x, y, PANS) && landOff(x, y) > .4;
  const mudHigh = (x, y) => clamp(.1 + Math.max(0, rillOff(x, y) - .5) * .085 + (evenly(x, y, .24, 29) - .5) * .5 + Math.max(0, 1.6 - landOff(x, y)) * .12, .06, .95); // the water comes to the lowest mud first
  const reedy1 = (x, y) => { const l = landOff(x, y), i = holmOff(x, y); return edgeOf(x, y) < .94 && !deepSea(x, y) && !inPans(x, y) && !walkOn(x, y) && dykeOff(x, y) > 2.1 && i > -1.4 && l < 3.6 && rillOff(x, y) > 1 && evenly(x, y, .3, 71) > .57; };
  const MUDDY = [[88, 84, 88], [110, 104, 100], [132, 124, 114], [156, 146, 130]], SHEEN = [[96, 106, 116], [116, 126, 132], [138, 146, 148], [166, 172, 170]], RILL = [[70, 92, 102], [84, 108, 116], [104, 128, 130], [134, 156, 152]], SALTY = [[150, 160, 166], [176, 184, 186], [202, 206, 202], [226, 226, 218]], OPEN_SEA = [[44, 78, 94], [54, 92, 106], [68, 108, 118], [92, 130, 134]];
  const DUNE_GRASS = [[74, 88, 58], [98, 112, 66], [124, 134, 78], [150, 154, 94], [178, 176, 116]], PATHWAY = [[142, 126, 104], [160, 144, 118], [178, 162, 134], [196, 182, 152]], WALL = [146, 142, 138];
  const tideHoles = twice([[12.6, 23.4, 1.3], [5, -21.4, 1.4], [-8.4, 13, 1.5], [15.6, -10.4, 1.3]]);
  function tideGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const fine = hash(ix, iy), rill = rillOff(x, y), [dyke, side] = nearest(DYKES, x, y), isle = holmOff(x, y) + (noise(x * 1.7, y * 1.7) - .5) * .5;
    if (walkOn(x, y) && isle > -.6 && dyke > 1.9) { // boards on stakes
      kinds[i] = KIND_ROAD;
      const [off, near, l] = nearest(WALKS, x, y), a = (x * (l[2] - l[0]) + y * (l[3] - l[1])) / Math.hypot(l[2] - l[0], l[3] - l[1]);
      return off > .7 ? rampOf(WOOD)[near > 0 ? 0 : 4] : a * 1.9 % 1 + (a < 0 ? 1 : 0) < .16 ? rampOf(WOOD)[0] : rampOf([150, 124, 94])[clamp(2 + (hash(Math.floor(a * 1.9), 7) > .55 ? 1 : 0) - (fine > .92 ? 1 : 0), 0, 4)];
    }
    if (dyke < HALF_DYKE && isle > -.9) {
      if (rill < .5) { kinds[i] = KIND_ROAD; return dyke > 2 ? rampOf(WOOD)[side > 0 ? 1 : 4] : plank(x - y, 0, true, ix, iy); } // a sluice under planks
      if (dyke > 1.5 && side > 0) { kinds[i] = KIND_BANK; const a = (x - y) * .9, row = dyke > 1.9 ? 1 : 0, stone = Math.floor(a + row * .5); return a + row * .5 - stone < .12 || Math.abs(dyke - 1.9) < .06 ? rampOf(WALL)[0] : rampOf(WALL)[clamp((hash(stone, row) > .6 ? 2 : 1) + (row ? 0 : 1), 0, 4)]; } // the side that one sees is faced with stone
      if (dyke > 2.05) { kinds[i] = KIND_BANK; return rampOf(WALL)[3 + (fine > .5)]; }
      if (dyke > 1.35 || noise(x * 1.4 + 3, y * 1.4) > .72) { kinds[i] = KIND_GRASS; return grassAt(DUNE_GRASS, x, y, fine); }
      kinds[i] = KIND_ROAD; return toneOf(PATHWAY, .42 + (noise(x * 1.7, y * 1.7) - .5) * .5 - (Math.abs(dyke - .62) < .17 ? .28 : 0) + (fine > .95 ? .25 : 0), ix, iy);
    }
    const pit = hole(tideHoles, x, y, ix, iy);
    if (isle < 0) {
      if (pit) { kinds[i] = KIND_ROAD; return pit; }
      const way = dyke + (noise(x * 1.2, y * 1.2) - .5) * .9;
      if (way < 1.35) { kinds[i] = KIND_ROAD; return toneOf(PATHWAY, .42 + (noise(x * 1.7, y * 1.7) - .5) * .5 - (Math.abs(way - .62) < .17 ? .25 : 0), ix, iy); }
      if (isle > -1 + (noise(x * .9, y * .9) - .5) || noise(x * .5 + 8, y * .5) > .66) { kinds[i] = KIND_BANK; return fine > .975 ? rgb(236, 230, 212) : toneOf(BANK_TONES, .15 + noise(x * 2, y * 2) * .55, ix, iy); }
      kinds[i] = KIND_GRASS; return grassAt(DUNE_GRASS, x, y, fine);
    }
    if (deepSea(x, y)) { kinds[i] = KIND_WATER; return toneOf(OPEN_SEA, clamp(.62 - (edgeOf(x, y) - .85) * 4 + (noise(x * .5, y * .5) - .5) * .4, 0, .95), ix, iy); }
    if (inPans(x, y)) { // little fields of brine between ridges of clay; some have dried to a white crust
      const s = Math.sign(x - y) || 1, a = (x * s - PANS[0]) / PAN, b = (y * s - PANS[1]) / PAN, n = Math.floor(a), m = Math.floor(b), rim = Math.min(a - n, 1 - a + n, b - m, 1 - b + m) * PAN, dry = hash(n + 3, m * 7 + 2);
      kinds[i] = KIND_BANK;
      if (rim < .26) return rampOf([158, 142, 118])[rim < .1 ? 4 : a - n > .5 && 1 - a + n < .08 || 1 - b + m < .08 ? 1 : 3];
      if (dry > .62) return fine > .95 ? rgb(248, 248, 244) : toneOf(SALTY, .55 + (noise(x * 1.6, y * 1.6) - .5) * .7 + (rim < .5 ? .2 : 0), ix, iy);
      if (dry > .3) return toneOf(SHEEN, .5 + (noise(x * .8 - y * .8, y * 2) - .5) * .5 + (rim < .42 ? -.25 : 0), ix, iy);
      return toneOf([[112, 104, 100], [136, 126, 116], [160, 150, 136], [186, 178, 164]], .4 + (noise(x * 2, y * 2) - .5) * .7, ix, iy);
    }
    if (rill < .75) { kinds[i] = KIND_WATER; return toneOf(RILL, .1 + Math.max(0, rill + .4) * .5 + (noise(x * 1.3, y * 1.3) - .5) * .35, ix, iy); }
    kinds[i] = KIND_BANK;
    if (pit) return pit;
    const h = mudHigh(x, y), wrinkle = Math.sin(x * 4.6 - y * 2.2 + noise(x * .5, y * .5) * 7);
    if (rill < 1.5) return toneOf(SHEEN, .2 + (rill - .75) * .5 + wrinkle * .12 + (fine > .97 ? .4 : 0), ix, iy); // wet to its edge
    if (h < .34 && noise(x * .9, y * 1.7 + 6) > .56) return toneOf(SHEEN, .45 + wrinkle * .2, ix, iy); // what the last tide left standing
    if (noise(x * .55 + 40, y * .55) > .7) { return toneOf([[62, 78, 62], [80, 98, 70], [102, 120, 80], [128, 142, 98]], .2 + noise(x * 2.4, y * 2.4) * .7, ix, iy); } // weed
    return fine > .986 ? rgb(226, 220, 206) : toneOf(MUDDY, .14 + h * .55 + wrinkle * .13 + (noise(x * 1.5, y * 1.5) - .5) * .35 + (fine < .03 ? -.3 : 0), ix, iy); // shells, and the casts of worms
  }

  /* ---------- the ferry on the flats: what stands there ---------- */
  function stakes(x0, y0, x1, y1, seed) { // a row of posts that holds the mud, or a fish trap: light cover, and a tank goes over it
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.2));
    for (let p = 0; p < n; p++) {
      const a = lerp(x0, x1, p / n), b = lerp(y0, y1, p / n), c = lerp(x0, x1, (p + 1) / n), d = lerp(y0, y1, (p + 1) / n);
      soft('fence', around(a, b, c, d), 1.9, stage => {
        if (stage) return flattened(a, b, c, d, seed + p, WOOD, BOARDS);
        for (let t = 0; t <= 1; t += .17) { const x = lerp(a, c, t), y = lerp(b, d, t), h = .8 + hash(t * 9, seed + p) * .75; capsule([x, y, 0], [x + (hash(t * 7, seed) - .5) * .2, y, h], .1, .08, z => z < .45 ? [84, 82, 74] : WOOD, 'solid'); castShadow(x, y, h * .6, .16); }
        for (const z of [.42, .74]) capsule([a, b, z], [c, d, z], .05, .05, () => [150, 126, 90], 'solid');
        for (let t = 0; t <= 1; t += .12) block(lerp(a, c, t), lerp(b, d, t), lerp(a, c, t), lerp(b, d, t), 1);
      });
    }
  }
  function weir(spots, seed) { // stones piled up into a low wall, which keeps the fish when the water goes
    for (const s of [1, -1]) spots.slice(1).forEach(([x1, y1], k) => {
      const [x0, y0] = spots[k], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5));
      for (let p = 0; p < n; p++) {
        const a = s * lerp(x0, x1, p / n), b = s * lerp(y0, y1, p / n), c = s * lerp(x0, x1, (p + 1) / n), d = s * lerp(y0, y1, (p + 1) / n), q = seed + k * 9 + p + (s < 0 ? 50 : 0);
        coverHeavy('wall', [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)], 1.4, stage => {
          for (let j = 0; j < (stage ? 9 : 17); j++) { const t = hash(j, q), w = (hash(j, q + 1) - .5) * (stage ? 1.5 : .8), r = .16 + hash(j, q + 2) * .2, z = stage ? r * .4 : hash(j, q + 3) * .55 * (1 - Math.abs(w)); sphere(lerp(a, c, t) + w * .7, lerp(b, d, t) + w * .7, z, r, [[128, 126, 128], [152, 148, 144], [104, 108, 108]][j % 3], 'rough'); castShadow(lerp(a, c, t), lerp(b, d, t), z, r); }
          if (stage < 2) { for (let t = 0; t <= 1; t += .2) block(lerp(a, c, t), lerp(b, d, t), lerp(a, c, t), lerp(b, d, t), 1, 2); if (stage) coverWeaken(); }
        });
      }
    });
  }
  const pebble = (x, y, k) => still([x - .7, y - .7, x + .7, y + .7], 1.4, () => { sphere(x, y, .2, .34, [120, 118, 122], 'rough'); sphere(x - .03, y - .03, .46, .3, [240, 240, 234], 'rough'); if (k % 3 === 0) { bar([x, y, .5], [x, y, 1.2], .05, () => WOOD); sphere(x, y, 1.24, .12, [206, 96, 66], 'solid'); } castShadow(x, y, .3, .4); }); // whitewashed stones along the channel
  function gauge(x, y) { // a post with rings of paint, by which one reads the water
    still([x - .6, y - .6, x + .6, y + .6], 3.6, () => { capsule([x, y, 0], [x, y, 3.1], .17, .15, z => z < 1 ? [86, 90, 84] : Math.floor(z * 2.4) % 2 ? [226, 222, 210] : [186, 78, 60], 'solid'); box(x - .34, y - .1, 2.6, x + .34, y + .1, 3, LIMEWASH, 3); for (let z = 0; z < 3; z += .3) castShadow(x, y, z, .18); block(x, y, x, y, 1); });
  }
  function boiler(x, y) { // the shed where brine is boiled down: an open roof over a hearth, white baskets beside it
    both(s => still([x * s - 2, y * s - 1.6, x * s + 2, y * s + 1.6], 4, () => {
      const u = x * s, v = y * s;
      for (const [a, b] of [[-1.5, -1.1], [1.5, -1.1], [1.5, 1.1], [-1.5, 1.1]]) bar([u + a, v + b, 0], [u + a, v + b, 1.9], .1, () => WOOD);
      box(u - .9, v - .5, 0, u + .9, v + .5, .7, [142, 112, 96], 4); box(u - .75, v - .4, .7, u + .75, v + .4, .78, [230, 230, 226], 6);
      for (let a = -2; a <= 2; a += .04) for (let b = -1.6; b <= 1.6; b += .04) plot(u + a, v + b, 1.95 + 1.3 * (1 - Math.abs(b) / 1.6), rampOf(THATCH)[clamp((b > 0 ? 3 : 1) + Math.floor((1.6 - Math.abs(b)) * 3) % 2 - (hash(a * 4 | 0, b * 5 | 0) > .82 ? 1 : 0), 0, 4)]);
      shadowBox(u - 1.7, v - 1.2, u + 1.7, v + 1.2, 2.2); block(u - 1, v - .6, u + 1, v + .6, 1, 2);
    }));
  }
  function placeTide() {
    reedBeds(reedy1, 700);
    cottages([[[26.6, -.6, 30.8, 3], [3.2, 3.2], [THATCH, TILED]], [[4.6, 19.7, 8.4, 22.7], [3.2, 3.2], [TILED, THATCH]], [[-3, 27.4, 1, 30.8], [3.2, 3.2], [THATCH]], [[21.8, -21.4, 25.6, -18], [3.3, 3.2], [THATCH, THATCH]], [[17.2, 28.4, 21.1, 31.3], [3.1, 3.1], [THATCH, TILED]]]);
    both(s => {
      for (const [k, [x, y, yaw]] of [[-5.6, 13.4, .5], [-10.4, 9.4, 2.2], [3.6, 15.6, -.5], [-14, 21, 1.9], [15.4, -11.8, .9], [21.4, -26.4, 2.4], [29.4, -10, 1.3], [13.4, 1.6, 0]].entries()) if (k < 7) boat(x * s, y * s, yaw + (s < 0 ? Math.PI : 0), k + (s < 0 ? 1 : 0), k % 2 ? .6 : -.55);
      nets(-3.4 * s, 20.6 * s, 1.4 * s, 21.4 * s, 1 + s); nets(29.4 * s, 5.4 * s, 28.6 * s, 10 * s, 4 + s); nets(16.6 * s, -20.4 * s, 13.6 * s, -18.6 * s, 7 + s);
      stakes(-3.4 * s, 9.4 * s, -8.6 * s, 6.4 * s, 11 + s); stakes(2 * s, 19.4 * s, -4.4 * s, 18.4 * s, 21 + s); stakes(20.4 * s, -1.4 * s, 20.6 * s, 4.6 * s, 31 + s); stakes(-15.4 * s, 9.6 * s, -13.4 * s, 13.6 * s, 41 + s);
      for (const [k, [x, y]] of [[11.6, -9.4], [15.6, -5.6], [18.4, -10.8], [6, -7], [11, -22], [13.8, -19.4], [6.8, -15.8], [5.4, -10.8], [-1.6, -11.2], [24.4, -9.6], [28.4, -6.2]].entries()) pebble(x * s, y * s, k);
      heap(23 * s, 7.6 * s, 1.1, [232, 230, 222], 3); heap(28.4 * s, 13.6 * s, .9, [232, 230, 222], 8);
    });
    gauge(1.4, -2.6); gauge(-1.4, 2.6); boiler(22.2, .4);
    weir([[-10.4, 16.6], [-7.6, 18], [-4.8, 16.4]], 300); weir([[8.6, 9], [9.4, 7], [12, 7.6]], 340); weir([[13.4, -15.8], [10.8, -14.6], [10.4, -12]], 380);
    bags([[3.6, 2.4, true, 3, 1], [-3.4, 1.4, false, 3, 1], [14.6, 12.6, false, 4, 1], [9.4, 14.6, true, 3, 1], [16.4, -15.4, false, 4, 1], [20.6, -13.8, true, 3, -1], [22.6, 5.4, false, 4, 1], [5.4, 23, true, 4, 1], [23.4, 9.8, true, 3, 1]]);
    crates([[27.6, 5.4, 1], [6.6, 24, 1], [7.8, 24.6, .8], [19.6, -21, .9], [23, 27.4, 1]]);
    baskets([[1.6, 28.2], [22.6, -15.6], [8.4, 11.6]]);
    tents([[23.6, 27, 26.6, 30], [27.2, 21, 30.2, 24]]);
    plant(twice([[29.6, -2.6], [30.4, 17.6], [14.4, 30.2], [10.4, 31], [-4.6, 29.4], [14.6, 26.2], [23.4, -23.4], [22.2, -20.4], [31, 27.4], [13.6, 10.2], [31.2, 8]].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the sea ---------- */
  const TIDE = { first: 95, low: 82, high: 54, turns: 15, warn: 16, wade: .5, push: 1.5, slow: .3 }; // seconds: until the first flood, of low and of high water, of rising and of falling; how early it is told; walking speed in it; how fast it carries vehicles out, and how fast they still go
  const waterAt = t => { // 0 low, 1 high
    const r = TIDE, all = r.low + r.high + r.turns * 2, q = t < r.first ? -1 : (t - r.first) % all;
    return q < 0 ? 0 : q < r.turns ? ease(q / r.turns) : q < r.turns + r.high ? 1 : q < r.turns * 2 + r.high ? 1 - ease((q - r.turns - r.high) / r.turns) : 0;
  };
  const highAt = t => waterAt(t) > .5, water = () => plainMission() || !battle.time ? 0 : waterAt(battle.time);
  let flat1 = null, high1 = null, wet1 = false; // which cells the sea covers, how high the mud is at each pixel (0: the sea never comes there), and whether the walking map has the sea in it
  function layFlat() {
    flat1 = new Uint8Array(NAV * NAV); high1 = new Uint8Array(MAP_W * MAP_H); wet1 = false;
    for (let c = 0; c < flat1.length; c++) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; flat1[c] = onBank(x, y) || deepSea(x, y) || edgeOf(x, y) > .95 ? 0 : rillOff(x, y) < .7 ? 2 : 1; }
    for (let iy = 0; iy < MAP_H; iy++) for (let ix = 0; ix < MAP_W; ix++) {
      const g = unproject(ix + .5, iy + .5); if (edgeOf(g.x, g.y) > 1.02 || onBank(g.x, g.y) || holmOff(g.x, g.y) + (noise(g.x * 1.7, g.y * 1.7) - .5) * .5 < 0) continue;
      high1[iy * MAP_W + ix] = deepSea(g.x, g.y) ? 1 : clamp(Math.round(mudHigh(g.x, g.y) * 235 + (hash(ix, iy) - .5) * 9), 2, 250);
    }
  }
  const ashore = (x, y) => { const g = Math.atan2(y, x); for (let r = 0; r < 20; r += .5) for (let a = g; a < g + 6.28; a += .35) { const u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (landOff(u, v) < -1.35 && !tankNav[cellAt(u, v)]) return [u, v]; } return null; }; // it looks round from the middle of the field outward, so that both halves find the same place
  const caught = m => flat1[cellAt(m.x, m.y)] > 0 && !onBank(m.x, m.y);
  LANDLAW.tide = {
    rule: TIDE,
    lay: layFlat,
    reset() { battle.tide ||= { high: false, told: false }; if (wet1 !== battle.tide.high) { mapCells(); prepareNav(); } },
    cells() {
      wet1 = !!battle.tide?.high;
      for (let c = 0; c < flat1.length; c++) if (flat1[c]) { dug[c] = wet1 || flat1[c] === 2 ? 3 : 0; if (wet1) hard[c] = 1; }
    },
    step(dt) {
      const q = battle.tide ||= { high: false, told: false }, r = TIDE, now = highAt(battle.time);
      if (!q.told && !now && waterAt(battle.time + r.warn) > 0 && waterAt(battle.time) === 0) { q.told = true; tell('밀물이 들어옵니다. 차량은 둑길로 올라가세요'); }
      if (now !== q.high) {
        q.high = now; mapCells(); prepareNav();
        if (!now) { q.told = false; tell('썰물입니다. 이제 차량도 개펄을 건널 수 있습니다'); }
        for (const m of men) if (m.vehicle && m.moving && m.goal && !m.squad.riding) { if (tankNav[cellAt(...m.goal)]) m.goal = ashore(...m.goal) || m.goal; m.field = distanceField(m.goal[0], m.goal[1], cellAt(m.x, m.y), 1e9, gridOf(m.squad.type)); }
      }
      if (!q.high) return;
      for (const m of men) { // vehicles that were caught float and grind their way to the nearest dyke
        if (!m.vehicle || m.hp <= 0 || m.ship || !tankNav[cellAt(m.x, m.y)] || !caught(m) && landOff(m.x, m.y) < -1.35) continue; // until they stand well on it, not with one track in the water
        const to = ashore(m.x, m.y); if (!to) continue;
        const d = Math.hypot(to[0] - m.x, to[1] - m.y) || 1;
        m.x += (to[0] - m.x) / d * Math.min(d, r.push * dt); m.y += (to[1] - m.y) / d * Math.min(d, r.push * dt); m.stuck = 0;
      }
    },
    pace: m => battle.tide?.high && m.vehicle && flat1[cellAt(m.x, m.y)] ? TIDE.slow : 1,
    robot(s) { // the computer's vehicles leave the mud in time, and do not set out over it when the water is about to come
      if (!armored(s) || s.state === 'retreat' || waterAt(battle.time + 13) < .3 || waterAt(battle.time) > .98) return false;
      const m = s.men[0]; if (!caught(m)) return false;
      const to = ashore(m.x, m.y); if (!to || Math.hypot(s.dest[0] - to[0], s.dest[1] - to[1]) < 2 && s.state === 'move') return !!to;
      sendTo(s, ...to, s.face); s.plan = null; return true;
    },
    draw(left, top) { // the water itself: it fills the rills first and creeps up from there
      const lev = water(); if (lev <= 0) return;
      const swell = STILL ? 0 : Math.sin(clock * 1.3) * 2.2, rim = lev * 252 + swell * (lev < 1 ? 1 : 0), beat = STILL ? 0 : clock * 5 | 0, { shade } = map;
      for (let y = 0; y < VH; y++) {
        const row = (y + top) * MAP_W + left, wave = (y + top) * 3 - beat;
        for (let x = 0, i = row, s = y * VW; x < VW; x++, i++, s++) {
          const h = high1[i]; if (!h || h > rim || vz[s] !== groundZ[i]) continue;
          const deep = rim - h, q = laneGrain[((y + top >> 1) * 256 + (x + left + (wave >> 2) >> 1)) & 0x7fff], lit = (x + left + wave * 2 + (q >> 5)) & 31;
          view[s] = SEA[(deep < 9 ? 5 : deep < 20 && q > 120 ? 4 : (lit < 3 && q > 90 ? 4 : lit < 9 && q > 150 ? 3 : deep > 150 ? 0 : deep > 70 ? 1 : 2)) + (shade[i] ? 6 : 0)];
        }
      }
      for (const m of men) if (!m.squad.inside && !m.squad.riding && shown(m.squad) && flat1[cellAt(m.x, m.y)] && lev > .4) { // rings round whoever stands in it
        const p = project(m.x, m.y, 0), a = Math.round(p.sx) - left, b = Math.round(p.sy) - top, r = (m.vehicle ? 12 : 4) + (beat + m.x * 3 & 1);
        for (let k = 0; k < 6.283; k += m.vehicle ? .14 : .4) { const u = Math.round(a + Math.cos(k) * r), v = Math.round(b + Math.sin(k) * r * .5); if (u >= 0 && v >= 0 && u < VW && v < VH && hash(k * 9 | 0, beat) > .3 && vz[v * VW + u] === groundZ[(v + top) * MAP_W + u + left]) view[v * VW + u] = SEA[5]; }
      }
    },
    late(left, top) { // under the middle flag: the water as it stands, and how it goes on
      const t = battle.time, r = TIDE, all = r.low + r.high + r.turns * 2; if (plainMission() || !t) return;
      const p = project(0, 0, 0), x = Math.round(p.sx) - left - 15, y = Math.round(p.sy) - top + 8, lev = water();
      const q = t < r.first ? t - r.first + r.low : (t - r.first + r.low) % all, part = q < r.low ? q / r.low : q < r.low + r.turns * 2 + r.high && lev > 0 ? 1 - (q - r.low) / (r.turns * 2 + r.high) : 0; // fills while it is dry, runs out while it is wet
      flat(x - 1, y - 1, 32, 5, INK); flat(x, y, Math.ceil(30 * clamp(part, 0, 1)), 3, lev > 0 ? SEA[3] : SEA[1]);
    },
  };
  const SEA = [[58, 88, 100], [72, 104, 112], [92, 122, 124], [122, 148, 146], [160, 182, 176], [214, 224, 216]].map(c => rgb(...c)); SEA.push(...[[36, 54, 74], [46, 64, 82], [58, 76, 90], [76, 92, 106], [98, 112, 126], [130, 138, 156]].map(c => rgb(...c)));
  const wadeDeep = (x, y) => { if (!flat1) return 0; const f = flat1[cellAt(x, y)]; return !f ? 0 : f === 2 ? .2 + water() * .35 : water() > .5 ? .45 : 0; };

  MAPS.push(
    { ...none, name: '갯벌 나루', about: '밀물과 썰물이 번갈아 드는 섬마을 개펄. 물이 들면 차량은 둑길로만 다닌다', hint: '물이 빠지면 모두 개펄을 건널 수 있습니다. 물이 차면 보병은 느려지고 차량은 둑길로만 다닙니다', ground: tideGround, place: placeTide, prepare: pine, trees: PINES, craters: tideHoles, turf: .13, grass: DUNE_GRASS, tide: true, reeds: reedy1, wade: TIDE.wade, deep: wadeDeep, wet: deepSea, leafTones: [[156, 154, 98], [186, 176, 124], [226, 226, 218]], roof: '#8e8468', song: 13,
      bases: [[21, 25], [-21, -25]], front: slant(21, 25), points: points(tideFlags) });
}
{
  const { offMap, hole, walls, twice, turned, still, soft, points, distanceTo, rock } = storyKit, { none, lines, grassAt, even } = frontKit;
  const { block, crates, bags, tents, both, slant, bar, around, evenly, cottages, basket, baskets, pine, PINES, THATCH, TILED, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the terraced fields: two hillsides cut into steps, and a saddle between them ---------- */
  const STEP_UP = 1.15, TOP_UP = STEP_UP * 3, HILL_AT = 18.4, RINGS = [17.6, 12.6, 7.4], SADDLE = 6.6, R2_ = Math.SQRT1_2; // the height of one wall; where the hills stand (and across from there); how far out each wall runs; half the width of the saddle
  const onHill = (r, deg, s = 1) => { const a = deg / 180 * Math.PI, u = 26.02 - Math.cos(a) * r, v = Math.sin(a) * r; return [s * (v + u) * R2_, s * (v - u) * R2_]; }; // a spot on the right hill: how far from its middle, and in which direction (0: towards the farm, over 0: nearer to the eye)
  const farOf = (x, y) => { const s = x > y ? 1 : -1, u = (x - y) * R2_ * s - 26.02, v = (x + y) * R2_ * s; return [Math.hypot(u > 0 ? u * .5 : u, v), Math.atan2(v, -u)]; };
  const wave = (x, y) => (evenly(x, y, .2, 19) - .5) * 3.4;
  const climbs = (list, long, half) => list.flatMap(([ring, deg, low]) => [1, -1].map(s => { const r = ring - wave(...onHill(ring - wave(...onHill(ring, deg)), deg)), [x, y] = onHill(r, deg, s), [a, b] = onHill(r + 1, deg, s); return { x, y, u: a - x, v: b - y, low, long, half }; }));
  const across = (list, long, half) => list.flatMap(u => [1, -1].map(s => ({ x: s * (SADDLE * R2_ + u * R2_), y: s * (SADDLE * R2_ - u * R2_), u: s * R2_, v: s * R2_, low: 0, long, half })));
  const ROADS_UP = [...climbs([[RINGS[0], 66, 0], [RINGS[0], -66, 0], [RINGS[1], 28, 1], [RINGS[1], -28, 1], [RINGS[2], 74, 2], [RINGS[2], -74, 2]], 5.4, 2.9), ...across([0], 5.4, 3)], STAIRS = [...climbs([[RINGS[0], 38, 0], [RINGS[0], -38, 0], [RINGS[1], 0, 1], [RINGS[1], 80, 1], [RINGS[1], -80, 1], [RINGS[2], 0, 2], [RINGS[2], 36, 2], [RINGS[2], -36, 2]], 2.1, .85), ...across([-10, 10], 2.1, .85)];
  const along = (c, x, y) => (x - c.x) * c.u + (y - c.y) * c.v, aside = (c, x, y) => Math.abs((x - c.x) * c.v - (y - c.y) * c.u);
  const onWay = (list, x, y, more = 0) => list.find(c => aside(c, x, y) < c.half + more && Math.abs(along(c, x, y)) < c.long / 2 + more);
  function terrace(x, y) { // which step this is, 0 to 3, and how far it is to the wall below
    const [d0] = farOf(x, y), d = d0 + wave(x, y), v = Math.abs(x + y) * R2_ + wave(x, y) * .4, n = d < RINGS[2] ? 3 : d < RINGS[1] ? 2 : d < RINGS[0] || v < SADDLE ? 1 : 0;
    return [n, n ? n === 1 ? Math.max(RINGS[0] - d, SADDLE - v) : RINGS[n - 1] - d : 9, n === 3 ? 9 : n === 0 ? Math.min(d - RINGS[0], v - SADDLE) : d - RINGS[n]]; // and to the wall above
  }
  function stepsLift(x, y) {
    const [n, down] = terrace(x, y); let h = n;
    if (down < .3) h = n - 1 + down / .3;
    for (const list of [ROADS_UP, STAIRS]) for (const c of list) {
      const e = along(c, x, y), off = aside(c, x, y); if (off > c.half + .25 || Math.abs(e) > c.long / 2 + (list === STAIRS ? 1.6 : .6)) continue;
      const q = clamp(.5 - e / c.long, 0, 1), t = c.low + (list === STAIRS ? Math.ceil(q * 5) / 5 : q);
      h = lerp(h, t, clamp((c.half + .25 - off) * 4, 0, 1));
    }
    return h * STEP_UP;
  }
  const tilt = (x, y) => { const d = .35; return Math.hypot(stepsLift(x + d, y) - stepsLift(x - d, y), stepsLift(x, y + d) - stepsLift(x, y - d)); };
  const wallAt = (x, y) => tilt(x, y) > .5 && !onWay(STAIRS, x, y, .1);

  /* ---------- the terraced fields: what grows on them ---------- */
  const P = (r, deg) => onHill(r, deg), link = (...spots) => spots.slice(1).map((p, k) => [...spots[k], ...p]);
  const CARTWAY = lines([...link([21.6, 21.6], [15.6, 14.6], [10.6, 10.6], [4.6, 4.6], [0, 0], [8, -8]), ...link([8, -8], P(15, 26), P(12.6, 28), P(10, 32), P(10, 60), P(9.4, 74), P(4, 74), P(0, 0)), ...link([8, -8], P(15, -26), P(12.6, -28), P(10, -32), P(10, -60), P(9.4, -74), P(4, -74), P(0, 0)),
    ...link([21.6, 21.6], [24.6, 13], [25.2, 3.4], P(20.4, 66), P(15, 64), P(15, 26)), ...link([21.6, 21.6], [13, 24.6], [3.4, 25.2]), ...link([-3.4, -25.2], P(20.4, -66), P(15, -64), P(15, -26))]);
  const wayOff = (x, y) => distanceTo(CARTWAY, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .7;
  const PADDY = [[86, 112, 122], [108, 136, 140], [138, 164, 160], [180, 198, 184]], EARTHY = [[92, 74, 58], [118, 94, 70], [144, 118, 86], [168, 142, 106]], RICE = [[92, 116, 48], [122, 148, 60], [154, 176, 76], [186, 200, 100]], STRAW = [[150, 126, 70], [176, 150, 84], [200, 176, 104], [222, 202, 136]], TEA = [[38, 66, 44], [56, 90, 50], [82, 118, 60], [118, 150, 78]], VERGE = [[62, 82, 48], [84, 106, 54], [110, 130, 64], [138, 152, 80], [166, 176, 104]], CARTS = [[128, 106, 80], [150, 126, 94], [170, 146, 110], [190, 168, 130]], MASON = [138, 136, 134];
  const stepHoles = twice([[6.2, 13.4, 1.3], [17.6, 15.4, 1.4], [-6.6, 27, 1.4], [27.6, 9, 1.3]]);
  function plot2(x, y) { // [what grows here, how far it is to the edge of the plot, along the rows, across them]
    const [n, down, up2] = terrace(x, y), [, turn] = farOf(x, y), s = x > y ? 1 : -1;
    if (n === 0) { const a = x + noise(y * .1, 3) * 2, b = y + noise(x * .1, 8) * 2, i = Math.floor(a / 7.4), j = Math.floor(b / 6.2), p = a - i * 7.4, q = b - j * 6.2; return [hash(i + 40, j + 71), Math.min(p, 7.4 - p, q, 6.2 - q, down, up2 - .35), i % 2 ? a : b, i % 2 ? b : a]; }
    const hill = n > 1 || farOf(x, y)[0] + wave(x, y) < RINGS[0], a = hill ? turn * [0, 14.4, 9.7, 5][n] : (x - y) * R2_ * s, wide = [0, 6.6, 7.4, 5.2][n], i = Math.floor(a / wide + 20.5), p = a / wide + 20.5 - i;
    return [hash(i * 3 + n * 17, s * 5 + 31 + (hill ? 0 : 9)), Math.min(p * wide, (1 - p) * wide, down - .25, up2 - .35), a, n === 3 ? down : Math.min(down, 9)];
  }
  function fieldTone(x, y, ix, iy, fine) {
    const [seed, rim, a, b] = plot2(x, y), n = noise(x * 1.4, y * 1.4);
    if (rim < .55 + (noise(x * 2, y * 2) - .5) * .2) return rim > .4 ? rampOf([128, 108, 78])[1] : grassAt(VERGE, x, y, fine); // the banks between the plots
    if (seed < .36) { // flooded, with young rice in rows
      const r = b * 1.7, c = a * 2.1, tuft = Math.hypot(r - Math.round(r), (c - Math.round(c)) * .8);
      if (seed > .1 && tuft < .3) return rampOf(RICE[2])[fine > .5 ? 3 : 1 + (r > Math.round(r) ? 1 : 0)];
      return toneOf(PADDY, .28 + (noise(x * .35 + 9, y * .35) - .5) * 1.3 + (rim < .8 ? -.2 : 0) + (fine > .985 ? .5 : 0), ix, iy);
    }
    if (seed < .5) { const r = b * 2.6; return toneOf(RICE, .25 + n * .5 + Math.sin(r * 3.14) * .22 + (fine - .5) * .3, ix, iy); } // rice as high as a man's belt
    if (seed < .7) { // beds of vegetables
      const r = b * 1.05, k = Math.floor(r), f = r - k, c = a * 1.35 + k * .5, g = c - Math.floor(c), blob = Math.hypot((f - .5) * 1.1, g - .5), kind = Math.floor(hash(k, 61 + Math.floor(seed * 90)) * 3);
      return blob < .3 + hash(Math.floor(c), k) * .12 ? rampOf([[116, 152, 84], [96, 128, 62], [142, 156, 96]][kind])[clamp(Math.round(3.4 - blob * 6 + (fine - .5)), 0, 4)] : toneOf(EARTHY, .5 - Math.abs(f - .5) * .9 + n * .2, ix, iy);
    }
    if (seed < .84) { const r = b * .82, f = r - Math.floor(r); return f < .24 ? toneOf(EARTHY, .1 + n * .3, ix, iy) : toneOf(TEA, .95 - f * .95 + (noise(x * 3.4, y * 3.4) - .5) * .5, ix, iy); } // rounded rows of tea
    const c = a * 1.9, r = b * 1.9; return fine > .72 && Math.abs(r - Math.round(r)) < .3 ? rampOf(STRAW[2])[fine > .9 ? 4 : 1] : toneOf(STRAW, .2 + n * .45 + Math.sin(c + r) * .08, ix, iy); // stubble
  }
  let up = 0;
  function stepsGround(x0, y0, ix, iy, i) {
    const t = heightsOf(stepsMap), [x, y, h] = hitGround(t, TOP_UP + .05, x0, y0), top = heightIn(t, x, y), fine = hash(ix, iy); up = h;
    if (offMap(x, y, ix, iy)) return 0;
    const stair = onWay(STAIRS, x, y, .3), a = (x - y) * .72;
    if (top - h > .14) { // the face of a wall: rough stones without mortar, moss in the joints
      kinds[i] = KIND_BANK;
      const face = heightIn(t, x + .5, y) < heightIn(t, x, y + .5) ? 0 : 1, below = h % STEP_UP;
      if (stair && aside(stair, x, y) < stair.half) return rampOf([170, 164, 154])[1 + face];
      const row = Math.floor(h * 4.4 + noise(a * .6, h) * .5), shift = hash(row, 5) * 3, c = a * (1.35 + hash(row, 9) * .5) + shift, stone = Math.floor(c), joint = c - stone < .13 || (h * 4.4 + noise(a * .6, h) * .5) % 1 < .16;
      if (joint) return noise(x * 1.6, y * 1.6) > .56 ? rgb(62, 78, 50) : rampOf(MASON)[0];
      return rampOf(hash(stone, row) > .74 ? [150, 138, 120] : hash(stone, row) < .16 ? [112, 122, 104] : MASON)[clamp(1 + face + (hash(stone, row + 40) > .55 ? 1 : 0) - (below < .16 ? 1 : 0), 0, 4)];
    }
    const lip = top > .3 && Math.max(heightIn(t, x + .3, y), heightIn(t, x, y + .3), heightIn(t, x + .3, y + .3)) - 0 >= 0 && Math.min(heightIn(t, x + .34, y), heightIn(t, x, y + .34), heightIn(t, x - .34, y), heightIn(t, x, y - .34)) < top - .45;
    const ramp = onWay(ROADS_UP, x, y, 0), foot = Math.max(heightIn(t, x - .5, y), heightIn(t, x, y - .5)) > top + .45;
    if (stair && Math.abs(along(stair, x, y)) < 1.15 && aside(stair, x, y) < stair.half + .2) { kinds[i] = KIND_ROAD; const f = (along(stair, x, y) / stair.long + .5) * 5; return aside(stair, x, y) > stair.half - .05 ? rampOf(MASON)[2] : rampOf([170, 164, 154])[f - Math.floor(f) > .74 ? 1 : fine > .85 ? 2 : 3]; }
    if (lip && !ramp) { kinds[i] = KIND_BANK; const c = a * 1.5; return c - Math.floor(c) < .12 ? rampOf(MASON)[1] : rampOf(MASON)[hash(Math.floor(c), 3) > .5 ? 4 : 3]; }
    if (foot && !ramp) { kinds[i] = KIND_BANK; return fine > .7 ? rgb(70, 88, 54) : toneOf(EARTHY, .02 + noise(x * 2, y * 2) * .2, ix, iy); }
    const pit = hole(stepHoles, x, y, ix, iy); if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const way = wayOff(x, y), base = Math.min(Math.hypot(x - 21.6, y - 21.6), Math.hypot(x + 21.6, y + 21.6)) + (noise(x * .5, y * .5) - .5) * 5, yard = Math.min(Math.hypot(x, y) - 1.6, ...stepFlags.map(([, kind, p, q]) => Math.hypot(x - p, y - q) + (kind === 'victory' ? 0 : .8))) + (noise(x * .6 + 4, y * .6) - .5) * 2;
    if (ramp && aside(ramp, x, y) > ramp.half - .5) { kinds[i] = KIND_BANK; const c = along(ramp, x, y) * 1.6; return rampOf(MASON)[c - Math.floor(c) < .14 ? 0 : hash(Math.floor(c), 3) > .5 ? 3 : 2]; }
    if (way < 1.12 || yard < 1.7 || ramp) { kinds[i] = KIND_ROAD; return toneOf(CARTS, .42 + (noise(x * 1.7, y * 1.7) - .5) * .6 - (way < 1.12 && Math.abs(way - .56) < .17 ? .28 : 0) + (fine > .95 ? .25 : 0), ix, iy); }
    if (way < 1.5 || yard < 2.2 || base < 6) { kinds[i] = KIND_GRASS; return base < 6 && noise(x * .8, y * .8) > .5 ? toneOf(CARTS, .2 + noise(x * 2, y * 2) * .5, ix, iy) : grassAt(VERGE, x, y, fine); }
    kinds[i] = KIND_GRASS; const [seed, rim] = plot2(x, y); if (seed < .36 && rim > .55) kinds[i] = KIND_BANK;
    if (edgeOf(x, y) > .9 + (noise(x * .4, y * .4) - .5) * .1) return grassAt(VERGE, x, y, fine);
    return fieldTone(x, y, ix, iy, fine);
  }

  /* ---------- the terraced fields: what stands there ---------- */
  function sheaf(x, y, k) { // rice straw tied round a pole
    both(s => soft('crate', [x * s - 1, y * s - 1, x * s + 1, y * s + 1], 2.4, stage => {
      const u = x * s, v = y * s; if (stage) return flattened(u - .6, v - .3, u + .6, v + .3, k, THATCH, STRAW[1]);
      for (let z = 0; z < 1.9; z += .05) { const r = z < 1.3 ? .62 - z * .16 : (1.9 - z) * .72; for (let a = 0; a < 6.28; a += .08) plot(u + Math.cos(a) * r, v + Math.sin(a) * r, z, rampOf(STRAW[1])[clamp(2 + Math.round(Math.sin(a + .4) * 1.2) - (hash(a * 9 | 0, z * 5 | 0) > .7 ? 1 : 0) - (z > 1.25 && z < 1.36 ? 2 : 0), 0, 4)]); }
      bar([u, v, 1.8], [u, v, 2.3], .05, () => WOOD); for (const z of [.2, .8, 1.4]) castShadow(u, v, z, .55); block(u - .4, v - .4, u + .4, v + .4, 1);
    }));
  }
  function hedgerows(list) { // clipped bushes in pieces of two paces; the same leaves on both sides, so that nobody's hedge is the better one
    list.forEach(([x0, y0, x1, y1], n) => { const count = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2)); for (const s of [1, -1]) for (let k = 0; k < count; k++) {
      const a = s * lerp(x0, x1, k / count), b = s * lerp(y0, y1, k / count), c = s * lerp(x0, x1, (k + 1) / count), d = s * lerp(y0, y1, (k + 1) / count), seed = n * 31 + k * 7;
      soft('hedge', around(a, b, c, d), 2.2, stage => {
        if (stage) return flattened(a, b, c, d, seed, LEAF_DEEP, LEAF_MID);
        const m = Math.ceil(Math.hypot(c - a, d - b) * 9);
        for (let q = 0; q <= m; q++) { const x = lerp(a, c, q / m) + s * (hash(q, seed) - .5) * .75, y = lerp(b, d, q / m) + s * (hash(q, seed + 1) - .5) * .75, z = .2 + hash(q, seed + 2) * .95, tone = hash(q, seed + 3) + z * .35; sphere(x, y, z, .22 + hash(q, seed + 4) * .24, tone > 1.12 ? [140, 158, 92] : tone > .6 ? [84, 116, 62] : [52, 82, 54], 'rough'); if (q % 2) castShadow(x, y, z, .4); if (q % 13 === 5) sphere(x + .1, y + .1, z + .3, .08, [226, 186, 196], 'solid'); }
        for (let q = 0; q <= 1; q += .1) block(lerp(a, c, q), lerp(b, d, q), lerp(a, c, q), lerp(b, d, q), 1);
      });
    } });
  }
  function scarecrow(x, y, k) { still([x - 1, y - 1, x + 1, y + 1], 2.6, () => { bar([x, y, 0], [x, y, 1.9], .06, () => WOOD); capsule([x - .55, y + .55, 1.35], [x + .55, y - .55, 1.35], .13, .13, () => [[120, 96, 84], [86, 104, 122]][k % 2], 'rough'); capsule([x, y, .8], [x, y, 1.4], .3, .2, () => [[132, 104, 86], [92, 112, 130]][k % 2], 'rough'); sphere(x, y, 1.75, .2, [214, 192, 150], 'rough'); for (let r = .52; r > 0; r -= .05) for (let a = 0; a < 6.28; a += .12) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.2 - r * .55, rampOf(THATCH)[a > 4 || a < 1 ? 3 : 2]); castShadow(x, y, 1.2, .4); }); }
  function bamboo(x, y, r, seed) { // a grove of tall stems: one hides in it, bullets do not
    both(s => still([x * s - r - .6, y * s - r - .6, x * s + r + .6, y * s + r + .6], 6.4, () => {
      const n = Math.round(r * r * 9);
      for (let k = 0; k < n; k++) {
        const a = hash(k, seed) * 6.283, d = Math.sqrt(hash(k, seed + 1)) * r, u = x * s + Math.cos(a) * d, v = y * s + Math.sin(a) * d, high = 3.6 + hash(k, seed + 2) * 2, lx = (hash(k, seed + 3) - .5) * 1.3, ly = (hash(k, seed + 4) - .5) * 1.3, c = [[126, 144, 74], [148, 160, 88], [104, 128, 70]][k % 3];
        for (let z = 0; z < high; z += .06) { const b = (z / high) ** 2; plot(u + lx * b, v + ly * b, z, rampOf(c)[z % .55 < .07 ? 0 : 3]); }
        for (let q = 0; q < 26; q++) { const z = high * (.38 + hash(q, k + seed) * .62), b = (z / high) ** 2, e = .3 + hash(q, k + 3) * .55, g = hash(q, k + 7) * 6.283; capsule([u + lx * b, v + ly * b, z], [u + lx * b + Math.cos(g) * e, v + ly * b + Math.sin(g) * e, z - .22], .05, .03, () => [[92, 122, 56], [124, 150, 68], [70, 100, 52]][q % 3], 'solid'); }
        if (k % 2) { castShadow(u, v, 1.6, .6); castShadow(u, v, 3.2, .7); }
      }
      for (let v = -r; v <= r; v += .5) for (let u = -r; u <= r; u += .5) if (Math.hypot(u, v) < r) block((x + u) * s, (y + v) * s, (x + u) * s, (y + v) * s, 0, 1);
    }));
  }
  function millwheel(x, y) { // beside the mill, in its own little channel
    both(s => still([x * s - 2, y * s - 1, x * s + 2, y * s + 1], 3.4, () => {
      const u = x * s, v = y * s;
      for (let a = 0; a < 6.283; a += .025) for (const [r, c] of [[1.5, 3], [1.42, 2], [1.1, 1]]) for (const w of [-.3, .3]) plot(u + Math.cos(a) * r, v + w, 1.5 + Math.sin(a) * r, rampOf(BOARDS)[c + (w > 0 ? 1 : 0)]);
      for (let k = 0; k < 12; k++) { const a = k * .5236 + .2; for (let w = -.3; w <= .3; w += .04) for (let r = 1.12; r < 1.6; r += .05) plot(u + Math.cos(a) * r, v + w, 1.5 + Math.sin(a) * r, rampOf(WOOD)[a < 3.1 ? 3 : 1]); if (k % 2) bar([u, v + .3, 1.5], [u + Math.cos(a) * 1.4, v + .3, 1.5 + Math.sin(a) * 1.4], .05, () => WOOD); }
      capsule([u, v - .7, 1.5], [u, v + .5, 1.5], .16, .16, () => BOARDS, 'solid'); shadowBox(u - 1.4, v - .4, u + 1.4, v + .4, 2.4); block(u - 1.2, v - .3, u + 1.2, v + .3, 2);
    }));
  }
  const arc = (r, from, to) => link(...Array.from({ length: Math.ceil(Math.abs(to - from) / 12) + 1 }, (_, k, n = Math.ceil(Math.abs(to - from) / 12)) => { const g = lerp(from, to, k / n), [x, y] = onHill(r, g), w = wave(x, y); return onHill(r - w, g); })); // along the edge of a terrace, wherever that runs
  function placeSteps() {
    cottages([[[-.2, -9.2, 3.5, -6.1], [3.3, 3.3], [THATCH, THATCH]], [[12.4, 2.6, 16.2, 5.9], [3.4, 3.4], [TILED, THATCH]], [[2, 18.4, 5.6, 21.4], [3.2, 3.2], [TILED]], [[-1.2, 27.6, 2.4, 30.7], [3.2, 3.2], [THATCH, TILED]], [[13.6, 26.4, 17.4, 29.8], [3.1, 3.1], [THATCH]]]);
    millwheel(14.3, 6.8);
    hedgerows([...arc(16.4, 44, 58), ...arc(16.4, -44, -58), ...arc(11.5, 64, 84), ...arc(11.5, -64, -84), ...arc(11.5, 8, 18), ...arc(11.5, -8, -18), ...arc(6.3, 44, 60), ...arc(6.3, -44, -60), [9.6, 1.4, 6.8, 4.2], [17.4, 11.4, 14, 13.4], [11.6, 20, 9, 22.4], [28.4, -3.2, 30.4, -5.6]]);
    walls([[3.1, -4.4, 3.55, -1.4], [-1.7, 3.6, 1.7, 4.05], [16.4, 17.7, 16.85, 21.2], [21.2, 9.4, 21.65, 12.6], [9.4, 26.4, 9.85, 29.6]].map(l => l.map(v => v + .0137)));
    bags([[8.2, 13.1, true, 4, 1], [13.4, 8.6, false, 3, 1], [22.8, 5.8, false, 4, 1], [5.8, 23, true, 4, 1], ...[[4.4, 20], [4.4, -20], [15.4, 8], [15.4, -40]].map(([r, d], k) => [...onHill(r, d), k % 2 === 0, 3, 1])]);
    crates([[18, 26.7, 1], [6.6, 26.6, 1], [27.4, 5, .9], [11.2, -2.4, .9], [23.4, 24.6, 1]]);
    baskets([[8.4, 7], [3.2, 22.6], [5.2, -7.4]]);
    for (const [k, [x, y]] of [[11.6, 22.4], [13, 21], [19.4, 14.6], [21, 13.8], [30, 13.6], [-9.4, 22.6]].entries()) sheaf(x, y, k * 9);
    for (const [k, [x, y]] of [[8.8, 18.4], [28.6, 14.4], onHill(15.2, -48), onHill(10.4, 6), onHill(10.6, 88)].entries()) both(s => scarecrow(x * s, y * s, k + (s > 0 ? 0 : 1)));
    tents([[23.4, 27.2, 26.4, 30.2], [27.2, 22.8, 30.2, 25.8]]);
    for (const [k, [x, y, r]] of [[19.6, 30.4, 1.5], [30.2, 18.8, 1.5], [-12.4, 28.6, 1.6], [30.6, .4, 1.1], [18.2, -.6, 1.1], onHill(15.4, 82).concat(1.1)].entries()) bamboo(x, y, r, 40 + k * 7);
    for (const [x, y, r] of twice([[12.6, 17.6, .7], [24, 16.6, .7], [-1.8, 22, .7], [6, -1.6, .6]])) rock(x, y, r, Math.abs(x) + (x < 0 ? 3 : 0));
    plant(twice([[8.6, 30.4], [30.6, 9.6], [26.4, 19.4], [-8, 30.6], [18.4, 23.6], onHill(5.2, 186), onHill(6, 172), onHill(4.6, -128), onHill(12.6, 118), onHill(12.6, -112), [23, 10.6], [-13.4, 30.4], onHill(5.4, 142), onHill(10, 112)].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the rule: walls are climbed slowly, and not at all by vehicles ---------- */
  const CLIMBS = { wall: .24, stair: 1.8 }; // times the speed that the slope leaves already (terrain-more.js): up a wall, and up a flight of steps
  LANDLAW.steps = {
    rule: CLIMBS,
    lay() { wall2 = new Uint8Array(NAV * NAV); for (let c = 0; c < wall2.length; c++) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; wall2[c] = onWay(STAIRS, x, y, .1) ? 2 : wallAt(x, y) ? 1 : 0; } },
    cells() { for (let c = 0; c < wall2.length; c++) if (wall2[c]) { hard[c] = 1; if (wall2[c] === 1) cover[c] = Math.max(cover[c], 1); } }, // the stones at the edge are some cover, from above and from below
    pace(m, ux, uy) {
      const w = m.vehicle ? 0 : Math.max(wall2[cellAt(m.x, m.y)], wall2[cellAt(m.x + ux * .5, m.y + uy * .5)]); if (!w) return 1;
      const rise = lifted(m.x + ux * .6, m.y + uy * .6) - lifted(m.x, m.y);
      return rise < .12 ? 1 : w === 2 ? CLIMBS.stair : rise > .3 ? CLIMBS.wall : 1;
    },
  };
  let wall2 = null;
  const stepFlags = [['아군 본부', 'base', 21.6, 21.6], ['아랫마을', 'fuel', 25.2, 3.4], ['방앗간 길', 'manpower', 10.6, 10.6], ['마을 창고', 'fuel', 3.4, 25.2], ['동쪽 다락밭', 'victory', HILL_AT, -HILL_AT], ['가운데 농장', 'victory', 0, 0], ['서쪽 다락밭', 'victory', -HILL_AT, HILL_AT], ['윗마을 창고', 'fuel', -3.4, -25.2], ['돌담 길', 'manpower', -10.6, -10.6], ['윗마을', 'fuel', -25.2, -3.4], ['적 본부', 'base', -21.6, -21.6]];
  const stepsMap = { ...none, name: '계단밭', about: '돌담을 쌓아 층층이 만든 밭과 논을 오르내리며 싸우는 산비탈 마을', hint: '차량은 비탈길로만 오르내립니다. 보병은 돌담을 천천히 넘을 수 있고, 산울타리 옆에 가만히 숨을 수 있습니다', ground: stepsGround, place: placeSteps, prepare: pine, trees: PINES, craters: stepHoles, turf: .12, grass: VERGE, steps: true, ambush: true, high: true, lift: stepsLift, most: TOP_UP, sunk: () => -up, roof: '#93855c', song: 4,
    bases: [[21.6, 21.6], [-21.6, -21.6]], front: slant(1, 1), points: points(stepFlags) };
  MAPS.push(stepsMap);
}
{
  const { offMap, hole, homes, twice, still, soft, points, rock } = storyKit, { none, lines, grassAt, railAt, plank, BRICK, OLDBRICK, IRON, RUSTY, SOOT } = frontKit, { heap } = propKit;
  const { block, crates, bags, both, slant, bar, around, evenly, boat, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the shipyard: two slips across the field, a hall in the middle, water at the two ends. (u, v): to the right and down on the picture ---------- */
  const F = Math.SQRT1_2, at = (u, v) => [(v + u) * F, (v - u) * F], uOf = (x, y) => (x - y) * F, vOf = (x, y) => (x + y) * F;
  const SHIP = { v: 17, half: 2.55, gap: 3, stern: 11.4, bow: 12.6, keel: 3.1, deck: 5.7 }; // where the two ships lie, half their width, the open middle, how far each end reaches, and the heights of bottom and deck
  const QUAY = 25.4, YARD = 13.4, HALL = [8.6, 5.6];
  const dockFlags = [['아군 본부', 'base', -28, 0], ['서쪽 포대', 'fuel', -19.4, -13.4], ['서쪽 하역장', 'manpower', -YARD, 0], ['강재 야적장', 'fuel', -19.4, 13.4], ['북쪽 선대', 'victory', 0, -SHIP.v], ['조립 공장', 'victory', 0, 0], ['남쪽 선대', 'victory', 0, SHIP.v], ['적 강재 야적장', 'fuel', 19.4, -13.4], ['동쪽 하역장', 'manpower', YARD, 0], ['동쪽 포대', 'fuel', 19.4, 13.4], ['적 본부', 'base', 28, 0]].map(([n, k, u, v]) => [n, k, ...at(u, v).map(q => Math.round(q * 100) / 100)]);
  const shipOff = (x, y) => { const s = vOf(x, y) < 0 ? 1 : -1; return [uOf(x, y) * s, (vOf(x, y) * s + SHIP.v)]; }; // along the ship from its middle (over 0: towards the bow), and across
  const halfAt = a => a > 0 ? SHIP.half * Math.max(0, 1 - Math.max(0, (a - 6.5) / (SHIP.bow - 6.5)) ** 2.2) : SHIP.half * (1 - .35 * Math.max(0, (-a - 8) / (SHIP.stern - 8)) ** 2);
  const underHull = (x, y) => { const [a, b] = shipOff(x, y); return Math.abs(b) < 6 && a > -SHIP.stern + .2 && a < SHIP.bow - 1.6 && Math.abs(a) > SHIP.gap && Math.abs(b) < halfAt(a) - .05; };
  const harbour = (x, y) => Math.abs(vOf(x, y)) > QUAY;
  const RAILS = [[-30, 0, 30, 0]], TRACKS = [[-YARD, -13.4, -YARD, 13.4], [YARD, -13.4, YARD, 13.4]]; // in (u, v)
  const LANES = [[-28, 0, -YARD, 0], [-28, 0, -19.4, -13.4], [-28, 0, -19.4, 13.4], [-19.4, -13.4, 0, -SHIP.v + 4.8], [-19.4, 13.4, 0, SHIP.v - 4.8], [-YARD, 0, 0, 0], [0, -SHIP.v + 4.8, 0, 0]].flatMap(l => [l, l.map(q => -q)]);
  const dockHoles = twice([[...at(-9.4, -6.2), 1.4], [...at(-20.4, 6.6), 1.4], [...at(-7.6, 11.2), 1.3], [...at(-25, -7), 1.2]]);
  const SLAB = [[98, 100, 106], [118, 119, 122], [138, 137, 136], [158, 155, 150]], CINDER = [[66, 60, 62], [84, 76, 74], [104, 94, 88], [128, 116, 104]], CONCRETE = [168, 164, 156], TARRED = [[58, 50, 50], [78, 66, 60], [100, 84, 72], [126, 106, 88]], BASIN = [[40, 62, 76], [50, 76, 90], [64, 94, 104], [90, 120, 126]], WEEDS = [[62, 72, 52], [84, 96, 58], [110, 118, 66], [138, 140, 84], [164, 160, 106]], PUDDLES = [[70, 84, 98], [86, 102, 114], [108, 124, 132], [146, 160, 160]];
  function dockGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const u = uOf(x, y), v = vOf(x, y), fine = hash(ix, iy), out = Math.abs(v), [a, b] = shipOff(x, y), rust = noise(x * .45 + 7, y * .45), grain = noise(x * 1.6, y * 1.6);
    if (harbour(x, y)) { kinds[i] = KIND_WATER; return toneOf(BASIN, clamp(.5 - (out - QUAY) * .05 + (noise(x * .5, y * .5) - .5) * .6 + (out < QUAY + .5 ? -.35 : 0), 0, .95), ix, iy); }
    const pit = hole(dockHoles, x, y, ix, iy);
    if (out > QUAY - 1) { kinds[i] = KIND_ROAD; const c = u * .8 + 60, joint = c - Math.floor(c) < .06; return out > QUAY - .16 ? rampOf([150, 146, 140])[v > 0 ? 4 : 1] : joint ? rampOf([150, 146, 140])[1] : rampOf([150, 146, 140])[clamp(2 + (hash(Math.floor(c), v > 0 ? 3 : 9) > .6 ? 1 : 0) - (fine > .93 ? 1 : 0), 0, 4)]; } // the edge of the quay in long blocks
    if (Math.abs(b) < 5.2 && Math.abs(a) < 14.4 || b < -5 && b > SHIP.v - QUAY - .2 && Math.abs(a) < 10) { // the slip: tarred timbers, and greased ways down to the water
      kinds[i] = KIND_ROAD; if (pit) return pit;
      const way = Math.min(Math.abs(Math.abs(a) - 5), Math.abs(Math.abs(a) - 9.2)); if (b < -2.4 && way < .3) return rampOf([118, 108, 96])[way > .2 ? 1 : fine > .8 ? 4 : 3];
      const r = (a + 40) * 1.25, row = Math.floor(r), end = (b + 40 + hash(row, 8) * 4) / 3.4 % 1 < .03; if (Math.abs(b) > 4.95 && Math.abs(a) < 14) return rampOf(WOOD)[1];
      return r - row < .13 || end ? rampOf([70, 58, 54])[0] : toneOf(TARRED, .22 + hash(row, 4) * .34 + (grain - .5) * .4 + (underHull(x, y) ? -.18 : 0) + (rust > .62 ? .2 : 0) + (fine > .97 ? .4 : 0), ix, iy);
    }
    const inHall = Math.abs(x) < HALL[0] && Math.abs(y) < HALL[1];
    for (const [k, [u0, v0, u1]] of RAILS.entries()) if (Math.abs(v) < 1.05 && Math.abs(u) < 30) { const c = railAt(u, v, ix, iy); if (c && !pit) { kinds[i] = KIND_ROAD; return c; } }
    for (const [u0, v0] of TRACKS) for (const w of [-4, 4]) if (Math.abs(u - u0 - w) < .16 && out < 6.6) { kinds[i] = KIND_ROAD; return rampOf(IRON)[Math.abs(u - u0 - w) < .06 ? 4 : 1]; } // the rails the cranes run on
    if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const gun = Math.min(Math.hypot(u + 19.4, v + 13.4), Math.hypot(u - 19.4, v - 13.4));
    if (gun < 3.3) { kinds[i] = KIND_ROAD; const g = Math.atan2(v < 0 ? v + 13.4 : v - 13.4, v < 0 ? u + 19.4 : u - 19.4), bolt = Math.abs(gun - 1.5) < .13 && (g * 2.546 + 9) % 1 < .3; return bolt ? rampOf(RUSTY)[1] : Math.abs(gun - 1.8) < .06 || Math.abs(gun - 1.2) < .06 ? rampOf(IRON)[1] : toneOf(SLAB, .5 + (grain - .5) * .5 - (rust > .6 ? .2 : 0), ix, iy); } // the bed of a gun that has been taken away
    if (inHall) { kinds[i] = KIND_ROAD; const j = Math.min((x + 40) / 1.7 % 1, (y + 40) / 1.7 % 1) < .04, oil = noise(x * .6 + 31, y * .6); return toneOf(SLAB, .44 + (grain - .5) * .4 - (j ? .3 : 0) - (oil > .64 ? .34 : 0) + (fine > .97 ? .25 : 0), ix, iy); }
    const lane = Math.min(...LANES.map(([p, q, c, d]) => storyKit.distanceTo([[p, q, c, d]], u, v))) + (noise(x * 1.1, y * 1.1) - .5) * .8, yard = Math.max(Math.abs(Math.abs(u) - YARD) - 4.4, out - 6.6);
    if (lane < 1.9 || yard < 0) { kinds[i] = KIND_ROAD; const j = Math.min((x + 40) / 2.6 % 1, (y + 40) / 2.6 % 1) < .03; return toneOf(SLAB, .5 + (grain - .5) * .45 + (noise(x * .3, y * .3) - .5) * .5 - (j ? .28 : 0) - (rust > .68 ? .25 : 0) + (yard < 0 && Math.abs(yard + .3) < .1 ? .4 : 0), ix, iy); }
    const wet = noise(x * .38 + 11, y * .38);
    if (wet > .75) { kinds[i] = KIND_BANK; return toneOf(PUDDLES, .3 + (noise(x * .7, y * 1.6) - .5) * .9, ix, iy); }
    if (noise(x * .24 + 3, y * .24 + 8) > .6 || edgeOf(x, y) > .91) { kinds[i] = KIND_GRASS; return grassAt(WEEDS, x, y, fine); }
    kinds[i] = KIND_BANK; return rust > .7 ? toneOf([[92, 62, 52], [118, 78, 60], [144, 98, 72], [168, 122, 90]], .15 + grain * .6, ix, iy) : toneOf(CINDER, .2 + grain * .6 + (fine - .5) * .3, ix, iy);
  }

  /* ---------- the shipyard: the ships ---------- */
  const LEAD = [160, 78, 62], HULL_GREY = [116, 128, 138], FRESH = [188, 104, 74];
  function ship(s) { // s 1: a tramp that is being mended; -1: her sister, still half in ribs. Under both of them men can lie among the props
    const n = s > 0 ? 0 : 60, W3 = (a, b) => at(a * s, (b - SHIP.v) * s), put = (a, b, z, c) => { const [x, y] = W3(a, b); plot(x, y, z, c); }, dot3 = (a, b, z) => [...W3(a, b), z], face = b => b * s > 0; // face: this side is turned to the eye
    for (const [from, to] of [[-SHIP.stern, -SHIP.gap], [SHIP.gap, SHIP.bow]]) {
      const c0 = at(from * s, (-SHIP.v - 4) * s), c1 = at(to * s, (-SHIP.v + 4) * s), c2 = at(from * s, (-SHIP.v + 4) * s), c3 = at(to * s, (-SHIP.v - 4) * s), xs = [c0, c1, c2, c3].map(p => p[0]), ys = [c0, c1, c2, c3].map(p => p[1]);
      still([Math.min(...xs) - .5, Math.min(...ys) - .5, Math.max(...xs) + .5, Math.max(...ys) + .5], 9, () => {
        const topOf = a => SHIP.deck + (a > 8 ? (a - 8) ** 1.6 * .09 : 0) + (a < -9 ? .25 : 0), low = a => SHIP.keel + (a > 9.4 ? (a - 9.4) ** 2 * .16 : 0);
        for (let a = from; a <= to; a += .04) {
          const w = halfAt(a), z0 = low(a), z1 = topOf(a), frame = ((a * 1.15) % 1 + 1) % 1;
          for (const q of [-1, 1]) for (let z = z0; z <= z1; z += .045) {
            const h = (z - z0) / (z1 - z0), b = q * w * Math.min(1, .72 + h * 1.6), row = Math.floor(z * 1.55), plate = Math.floor(a * .55 + row * .5 + 40), gone = s < 0 ? hash(plate, row + 5) > (a > 0 ? .34 : .62) : Math.hypot(a + 6.4, (z - 4.1) * 1.8) < 1.3 + noise(a * 2, z * 2) * .5 || hash(plate, row + 5) > .95;
            if (gone) { if (frame < .2) put(a, b, z, rampOf(s < 0 ? LEAD : RUSTY)[face(q) ? 3 : 1]); else if (face(q)) put(a, b * .8, z, rampOf([62, 56, 62])[noise(a, z * 2) > .5 ? 1 : 0]); continue; }
            const seam = (a * .55 + row * .5 + 40) % 1 < .03 || z * 1.55 % 1 < .07, streak = noise(a * 2.2 + n, z * .5) > .68, fresh = hash(plate, row + 9) > .88, c = s < 0 ? hash(plate, row) > .6 ? FRESH : LEAD : fresh ? FRESH : z < 4.15 ? LEAD : HULL_GREY;
            put(a, b, z, rampOf(streak && s > 0 ? RUSTY : c)[clamp((face(q) ? 2 : 1) + (h > .85 ? 1 : 0) + (hash(plate, row + 2) > .7 ? 1 : 0) - (seam ? 1 : 0) - (z < z0 + .16 ? 1 : 0), 0, 4)]);
          }
          for (let b = -w; b <= w; b += .05) { const holed = s < 0 ? hash(Math.floor(a * .9), Math.floor(b * .9 + 9)) > .5 : Math.abs(b) < .9 && Math.abs(a - 6) < 1.1; put(a, b, z1, holed ? frame < .22 || Math.abs(b) < .06 ? rampOf(LEAD)[3] : rampOf(DARK)[1] : rampOf(s < 0 ? RUSTY : [150, 126, 96])[(b * 3 % 1 + 1) % 1 < .16 ? 1 : Math.abs(b) > w - .12 ? 4 : noise(a * 2, b * 6) > .7 ? 2 : 3]); if (b * s > 0) put(a, b * .72, z0, rampOf(LEAD)[0]); }
        }
        for (const end of [from, to].filter(e => Math.abs(e) === SHIP.gap)) for (let b = -SHIP.half; b <= SHIP.half; b += .045) for (let z = SHIP.keel; z <= SHIP.deck; z += .045) { const rib = Math.abs(b) > SHIP.half - .2 || z > SHIP.deck - .2 || z < SHIP.keel + .2 || Math.abs(z - 4.4) < .09 || Math.abs(b) < .1; put(end, b, z, rampOf(rib ? LEAD : [70, 62, 66])[rib ? 3 : noise(b * 2, z * 2) > .5 ? 1 : 0]); }
        const rail = (a0, a1) => { for (let a = a0; a < a1; a += .9) for (const q of [-1, 1]) bar(dot3(a, q * halfAt(a) * .97, topOf(a)), dot3(a, q * halfAt(a) * .97, topOf(a) + .55), .035, () => IRON); };
        if (s > 0) {
          if (from < 0) { // her deckhouse with the bridge, and a short funnel
            const slabOf = (a0, a1, b1, z0, z1, c) => { for (let z = z0; z <= z1; z += .045) for (let a = a0; a <= a1; a += .04) put(a, b1, z, rampOf(z > z1 - .12 ? RUSTY : ((a * 1.4) % 1 + 1) % 1 < .42 && z > z0 + .5 && z < z0 + .95 ? DARK : c)[z > z0 + .5 && z < z0 + .95 && ((a * 1.4) % 1 + 1) % 1 < .42 ? 1 : 3]); for (let a = a0; a <= a1; a += .045) for (let b = -b1; b <= b1; b += .045) put(a, b, z1, rampOf(c)[Math.abs(b) > b1 - .1 ? 2 : 4]); for (let b = -b1; b <= b1; b += .045) for (let z = z0; z <= z1; z += .045) put(a1, b, z, rampOf(c)[1]); };
            slabOf(-10.2, -6.6, 1.7, 5.7, 6.9, LIMEWASH); slabOf(-8.6, -6.9, 1.4, 6.9, 7.8, LIMEWASH);
            capsule(dot3(-9.4, 0, 6.9), dot3(-9.6, 0, 8.7), .5, .46, z => z > 8.1 && z < 8.4 ? [196, 160, 80] : z > 8.4 ? DARK : [120, 92, 80], 'solid');
          } else { bar(dot3(4, 0, 5.7), dot3(4, 0, 9.6), .12, () => [170, 140, 100]); bar(dot3(4, 0, 6.4), dot3(8, .2, 8.6), .08, () => [170, 140, 100]); bar(dot3(4, 0, 9.4), dot3(11.6, 0, 6.2), .025, () => DARK); for (let q = 0; q < 6; q++) capsule(dot3(9.4 + q * .1, -.6 + q * .24, 6.1), dot3(9.7 + q * .1, -.5 + q * .24, 6.1), .11, .11, () => IRON, 'solid'); }
          rail(from + .4, to - .5);
        } else for (let a = from + .3; a < to - 1.4; a += 1.74) for (const q of [-1, 1]) { const w = halfAt(a); bar(dot3(a, q * w, 5.4), dot3(a, q * w * 1.02, 6.7 + (Math.round(a) % 3 ? 0 : .5)), .09, () => LEAD); } // ribs that wait for their plates
        // what holds her up: blocks under the keel, and slanting shores against her sides
        for (const k of [4.3, 6.7, 9.1]) { const a = from < 0 ? -k : k; if (a > SHIP.bow - 2.4) continue; const [x, y] = W3(a, 0); for (let z = 0; z < SHIP.keel - .05; z += .52) { const cross = Math.round(z / .52) % 2; box(x - (cross ? .55 : .3), y - (cross ? .3 : .55), z, x + (cross ? .55 : .3), y + (cross ? .3 : .55), z + .46, cross ? WOOD : BOARDS, k + z); } block(x - .3, y - .3, x + .3, y + .3, 2); castShadow(x, y, .4, .7); }
        for (let a = from + 1.1; a < to - (from > 0 ? 2.6 : .6); a += 1.9) for (const q of [-1, 1]) { const w = halfAt(a); bar(dot3(a, q * (w + 1.5), 0), dot3(a, q * w * .96, 3.9), .1, () => WOOD); box(...W3(a, q * (w + 1.5)).map(p => p - .16), 0, ...W3(a, q * (w + 1.5)).map(p => p + .16), .16, BOARDS, a); }
        for (let a = from; a < to; a += .45) for (let b = -2; b <= 2; b += .8) { const [x, y] = W3(a, b * halfAt(a) / 2.5); castShadow(x - 1.2, y + .2, .1, .85); castShadow(x, y, 0, .7); }
      });
    }
  }
  function stage3(s) { // a scaffold in the open middle, against one half of the ship
    const D = (a, b, z) => [...at(a * s, (b - SHIP.v) * s), z];
    still(around(...at(-3.4 * s, (-SHIP.v - 3) * s), ...at(-.4 * s, (-SHIP.v - 1.6) * s), .6), 7, () => {
      for (const a of [-2.7, -1.2]) for (const b of [-2.9, -2]) bar(D(a, b, 0), D(a, b, 6.2), .07, () => WOOD);
      for (const z of [2.2, 4.4]) { for (const b of [-2.9, -2]) bar(D(-2.9, b, z), D(-1, b, z), .06, () => WOOD); for (let a = -2.9; a <= -1; a += .04) for (let b = -2.9; b <= -2; b += .05) plot(...D(a, b, z + .06), rampOf(BOARDS)[Math.floor(b * 5) % 2 ? 3 : 2]); }
      bar(D(-2.7, -2, 0), D(-1.2, -2, 2.2), .05, () => WOOD); bar(D(-1.2, -2, 2.2), D(-2.7, -2, 4.4), .05, () => WOOD);
    });
  }

  /* ---------- the shipyard: cranes, iron and the rest ---------- */
  const PAINT = [202, 158, 70];
  function gantry(s) { // it stands astride the loading yard; what it lifts is drawn with the rule below
    const D = (a, b, z) => [...at((-YARD + a) * s, b * s), z], iron = () => PAINT;
    still(around(...at((-YARD - 4.8) * s, 0), ...at((-YARD + 4.8) * s, 0), 2.6), 10, () => {
      for (const a of [-4, 4]) {
        for (const b of [-1.9, 1.9]) { bar(D(a, b, .3), D(a, b * .35, 5.7), .13, iron); const [x, y] = D(a, b, 0); box(x - .32, y - .32, 0, x + .32, y + .32, .5, IRON, 4); block(x - .2, y - .2, x + .2, y + .2, 1, 2); }
        for (const [z0, z1, q] of [[.6, 2.8, 1], [2.8, 5, -1]]) bar(D(a, 1.8 * q * (1 - z0 * .09), z0), D(a, -1.8 * q * (1 - z1 * .09), z1), .06, iron);
        bar(D(a, -1.7, .6), D(a, 1.7, .6), .08, iron); bar(D(a, -1.25, 2.8), D(a, 1.25, 2.8), .06, iron);
      }
      for (const b of [-.62, .62]) for (const z of [5.7, 6.5]) bar(D(-5, b, z), D(5, b, z), .09, iron);
      for (let a = -5; a < 5; a += 1) for (const b of [-.62, .62]) bar(D(a, b, a % 2 ? 5.7 : 6.5), D(a + 1, b, a % 2 ? 6.5 : 5.7), .045, iron);
      const [cx, cy] = D(4, 0, 0); box(cx - .55, cy - .55, 4.3, cx + .55, cy + .55, 5.5, [126, 108, 84], 7); // the cabin
    });
  }
  function plates(u, v, turn, k) { // steel in stacks: low, and nothing goes through it
    both(s => { const [x, y] = at(u * s, v * s), a = turn ? .9 : 1.7, b = turn ? 1.7 : .9; still([x - 2.4, y - 2.4, x + 2.4, y + 2.4], 1.6, () => { for (let q = 0; q < 6; q++) box(x - a + hash(q, k) * .3, y - b + hash(q, k + 1) * .2, q * .17, x + a - hash(q, k + 2) * .3, y + b - hash(q, k + 3) * .2, q * .17 + .11, [RUSTY, [122, 118, 122], LEAD][(q + k) % 3], q); shadowBox(x - a, y - b, x + a, y + b, 1); block(x - a + .15, y - b + .15, x + a - .15, y + b - .15, 1, 2); }); });
  }
  function chain(u, v, k) { // an anchor on its chain, the links as thick as an arm
    both(s => { const [x, y] = at(u * s, v * s); soft('log', [x - 1.6, y - 1.6, x + 1.6, y + 1.6], 1.4, stage => { if (stage) return flattened(x - .8, y - .4, x + .8, y + .4, k, IRON, RUSTY); for (let q = 0; q < 34; q++) { const g = q * .72, r = .25 + q * .024, h = .5 - q * .013; capsule([x + Math.cos(g) * r, y + Math.sin(g) * r, h], [x + Math.cos(g + .5) * r, y + Math.sin(g + .5) * r, h], .13, .13, () => q % 2 ? RUSTY : IRON, 'solid'); } bar([x + .9, y - .9, .2], [x + .2, y + 1, .9], .12, () => IRON); bar([x + .5, y + 1.2, .5], [x - .4, y + .7, 1.2], .12, () => IRON); castShadow(x, y, .3, 1); block(x - .6, y - .6, x + .6, y + .6, 1); }); });
  }
  function screw(x, y) { // a ship's propeller laid on trestles
    both(s => still([x * s - 2, y * s - 2, x * s + 2, y * s + 2], 1.8, () => { const a = x * s, b = y * s; for (const q of [-.8, .8]) box(a + q - .15, b - 1, 0, a + q + .15, b + 1, .55, WOOD, q); capsule([a, b, .6], [a, b, 1.25], .4, .26, () => [196, 150, 78], 'solid'); for (let k = 0; k < 4; k++) for (let r = .3; r < 1.75; r += .04) for (let w = -.5; w < .5; w += .05) if (Math.abs(w) < .5 * Math.sin((r - .1) * 1.75)) { const g = k * 1.571 + .4, c = Math.cos(g), d = Math.sin(g); plot(a + c * r - d * w, b + d * r + c * w, .8 + w * .55, rampOf([196, 150, 78])[clamp(2 + Math.round(w * 2.4 + (hash(r * 9 | 0, k) - .5)), 1, 4)]); } shadowBox(a - 1, b - 1, a + 1, b + 1, .9); block(a - .8, b - .8, a + .8, b + .8, 1, 2); }));
  }
  function workshop() { // the assembly hall: the frame still stands, the roof is gone, the walls are breast-high
    const [w, d] = HALL, steel = () => [112, 104, 108];
    for (const x of [-w, -w / 3, w / 3, w]) still([x - .8, -d - .8, x + .8, d + .8], 8.6, () => {
      for (const y of [-d, d]) { bar([x, y, 0], [x, y, 4.5], .15, steel); box(x - .28, y - .28, 0, x + .28, y + .28, .3, CONCRETE, 1); block(x - .12, y - .12, x + .12, y + .12, 1, 2); }
      bar([x, -d, 4.5], [x, d, 4.5], .07, steel); bar([x, -d, 4.5], [x, 0, 6], .1, steel); bar([x, d, 4.5], [x, 0, 6], .1, steel);
      for (const [y, z] of [[-d / 2, 5.25], [0, 6], [d / 2, 5.25]]) { bar([x, y, 4.5], [x, y, z], .05, steel); if (y) bar([x, y, z], [x, 0, 4.5], .045, steel); }
    });
    for (const [x0, x1] of [[-w, -w / 3], [-w / 3, w / 3], [w / 3, w]]) still([x0, -d - .4, x1, d + .4], 8.6, () => { for (const [y, z] of [[-d, 4.5], [d, 4.5], [0, 6]]) bar([x0, y, z], [x1, y, z], .07, steel); });
    const half = [[-w, d, -4.4, d], [-1.4, d, 3, d], [6, d, w, d], [-w, 1.8, -w, d], [w, -3.2, w, -2.6]];
    for (const s of [1, -1]) half.forEach(([x0, y0, x1, y1], k) => { // brick, as high as a man's chest
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5));
      for (let p = 0; p < n; p++) {
        const a = [lerp(x0, x1, p / n) * s, lerp(y0, y1, p / n) * s], b = [lerp(x0, x1, (p + 1) / n) * s, lerp(y0, y1, (p + 1) / n) * s], core = [Math.min(a[0], b[0]) - .18, Math.min(a[1], b[1]) - .18, Math.max(a[0], b[0]) + .18, Math.max(a[1], b[1]) + .18];
        coverHeavy('wall', core, 1.5, stage => { const [p0, q0, p1, q1] = core; if (stage < 2) { box(p0, q0, 0, p1, q1, stage ? .5 : 1.05 + hash(p, k) * .35, OLDBRICK, p + k * 5); block(p0 + .1, q0 + .1, p1 - .1, q1 - .1, 1, 2); shadowBox(p0, q0, p1, q1, stage ? .4 : 1.1); if (stage) coverWeaken(); } for (let q = 0; q < (stage ? 14 : 3); q++) sphere(lerp(p0, p1, hash(q, p)) + (hash(q, p + 2) - .5) * 1.4, lerp(q0, q1, hash(q, p + 1)) + (hash(q, p + 3) - .5) * 1.4, .06, .09 + hash(q, p + 4) * .1, q % 2 ? OLDBRICK : BRICK, 'rough'); });
      }
    });
  }
  function battery(u, v) { // the breastwork round the bed of the gun: concrete, open to the rear
    both(s => { const [cx, cy] = at(u * s, v * s); for (let k = 0; k < 9; k++) {
      const mid = s * v > 0 ? 1 : -1, a0 = Math.PI * (s > 0 ? 1.25 : .25) + (k - 4.5) * .47 + .05, a1 = a0 + .42, r = 3.9, P2 = a => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], [x0, y0] = P2(a0), [x1, y1] = P2(a1), core = [Math.min(x0, x1) - .2, Math.min(y0, y1) - .2, Math.max(x0, x1) + .2, Math.max(y0, y1) + .2];
      coverHeavy('wall', core, 1.6, stage => {
        const high = stage === 2 ? .12 : stage ? .5 : 1.15;
        if (stage < 2) for (let a = a0; a <= a1; a += .012) { const c = Math.cos(a), d = Math.sin(a), h = high - (stage ? noise(a * 9, k) * .4 : 0); for (const e of [-.34, .34]) for (let z = 0; z < h; z += .045) plot(cx + c * (r + e), cy + d * (r + e), z, rampOf(CONCRETE)[clamp((d * (e > 0 ? 1 : -1) > .2 ? 3 : 2) - (noise(a * 6, z * 3) > .68 ? 1 : 0) - (z % .5 < .06 ? 1 : 0), 0, 4)]); for (let e = -.34; e <= .34; e += .05) plot(cx + c * (r + e), cy + d * (r + e), h, rampOf(CONCRETE)[hash(a * 30 | 0, e * 9 | 0) > .8 ? 3 : 4]); if (Math.round(a * 83) % 9 === 0) castShadow(cx + c * r, cy + d * r, h * .7, .4); }
        if (stage) for (let q = 0; q < 12; q++) sphere(lerp(x0, x1, hash(q, k)) + (hash(q, k + 2) - .5) * 1.3, lerp(y0, y1, hash(q, k + 1)) + (hash(q, k + 3) - .5) * 1.3, .08, .1 + hash(q, k + 4) * .13, CONCRETE, 'rough');
        if (stage < 2) { for (let a = a0; a <= a1; a += .08) block(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 2); if (stage) coverWeaken(); }
      });
    } });
  }
  function bollard(u, v) { both(s => { const [x, y] = at(u * s, v * s); still([x - .6, y - .6, x + .6, y + .6], 1.2, () => { capsule([x, y, 0], [x, y, .5], .2, .18, () => IRON, 'solid'); capsule([x - .22, y + .22, .56], [x + .22, y - .22, .56], .13, .13, () => IRON, 'solid'); castShadow(x, y, .3, .3); }); }); }
  function floating(s, k) { // a lighter with a hut, moored in the basin
    const [x, y] = at((k ? 6.4 : -5.6) * s, -28.2 * s), D = (a, b, z) => [...at(((k ? 6.4 : -5.6) + a) * s, (-28.2 + b) * s), z];
    still(around(...at(((k ? 6.4 : -5.6) - 4) * s, -28.2 * s), ...at(((k ? 6.4 : -5.6) + 4) * s, -28.2 * s), 1.6), 4, () => {
      for (let a = -3.6; a <= 3.6; a += .04) { const w = 1.25 * (1 - Math.max(0, Math.abs(a) - 2.6) * .6); for (let z = 0; z < .9; z += .045) plot(...D(a, w * s, z), rampOf(z > .7 ? LIMEWASH : k ? LEAD : [82, 96, 104])[z < .15 ? 0 : 2]); for (let b = -w; b <= w; b += .045) plot(...D(a, b, .9), rampOf(BOARDS)[(a * 2 % 1 + 1) % 1 < .12 ? 1 : 3]); }
      const [hx, hy] = D(1.6, 0, 0); box(hx - .7, hy - .7, .9, hx + .7, hy + .7, 2.1, LIMEWASH, 3); box(hx - .85, hy - .85, 2.1, hx + .85, hy + .85, 2.25, RUSTY, 3);
      if (k) { const [px, py] = D(-1.4, 0, 0); box(px - .7, py - .7, .9, px + .7, py + .7, 1.5, WOOD, 3); } else bar(D(-1.6, 0, .9), D(-1.4, 0, 3.6), .08, () => WOOD); shadowBox(x - 1.4, y - 1.4, x + 1.4, y + 1.4, .3);
    });
  }
  function placeDock() {
    ship(1); ship(-1); stage3(1); stage3(-1); gantry(1); gantry(-1); workshop(); battery(-19.4, -13.4); floating(1, 0); floating(-1, 0); floating(1, 1); floating(-1, 1);
    const H = (u, v, w, d) => { const [x, y] = at(u, v); return [x - w / 2 + .0137, y - d / 2 + .0137, x + w / 2 + .0137, y + d / 2 + .0137]; };
    homes([[H(-24.6, 8.4, 4, 3.4), [4.6, 3.4], [SLATE, frontKit.RUSTY], [BRICK, OLDBRICK]], [H(-24.2, -9.6, 3.4, 3.2), [3.4, 3.2], [SLATE], [OLDBRICK, BRICK]], [H(-16.2, 21.2, 4, 3.4), [3.4, 4.6], [frontKit.RUSTY, SLATE], [BRICK]], [H(-12.8, -21, 3.8, 3.4), [3.4, 3.4], [SLATE], [OLDBRICK]]]);
    for (const [k, [u, v, t]] of [[-9.8, -9.2, true], [6.4, -9.4, true], [-21.6, 17.2, true], [-17, 16.8, false], [-22.6, 10.8, false], [-9.8, 6.4, true], [-18.2, 9.6, true]].entries()) plates(u, v, t, k * 7);
    chain(-16.6, -7.6, 3); chain(-8.4, -22.6, 5); chain(11.8, -10.4, 8); screw(4.4, -2.9); screw(...at(-13, 11.4));
    for (const u of [-13, -4.4, 4.4, 13]) bollard(u, -QUAY + .6);
    for (const [u, v] of [[-10.6, -3], [-22.4, -4.8], [-16.4, 5.4], [-4.8, 22.4], [9.4, -7.4]]) frontKit.drums(...at(u, v));
    both(s => { frontKit.pipes(...at(-24 * s, 14.6 * s), ...at(-22.4 * s, 12.8 * s).map((q, k) => k ? at(-24 * s, 14.6 * s)[1] : q)); heap(...at(-21.4 * s, -18.4 * s), 1.2, [74, 70, 78], 3); heap(...at(-17.4 * s, -20 * s), 1, [146, 112, 84], 5); });
    bags([[...at(-6.6, -12.8), true, 3, 1], [...at(4.6, -12.2), false, 4, 1], [...at(-YARD, -4.4), false, 4, -1], [...at(-YARD - 3, 4.6), true, 4, 1], [...at(-8.6, 13.2), true, 4, 1], [...at(-22.4, -1.6 - 3), false, 3, 1], [...at(-11, 2.4), false, 3, 1], [...at(2.6, 21.4), false, 4, 1]]);
    crates([[...at(-11.4, -4.6), 1.1], [...at(-17.8, 2.6), 1], [...at(-24.2, 4.8), .9], [...at(-20.8, -9), 1], [5.6, 2.4, 1.1], [-6.6, -1.6, .9], [...at(-15.6, 14.6), 1]]);
    plant(twice([at(-30, 6.4), at(-31, -6.4), at(-27.6, 12.6), at(-24, -16.4), at(-10, 22.8)].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the rule: under the hull, and under the crane ---------- */
  const DOCK = { quiet: 3, found: 6.5, heavy: 2, near: 7.5, mend: .022, calm: 2, hurt: .6, call: 34 }; // hidden: seconds since the last shot, how near an enemy finds them, how large a blast has to be to go off on the deck; the crane: how far it reaches, its share of the whole a second, seconds since the last hit; the computer: how badly hurt, and from how far, a vehicle comes
  let hull3 = null; const mended = [null, null]; // cells under the ships; what each crane works on, for the picture
  const craneOf = t => [2, 8].map(k => POINTS[k]).filter(p => p.owner === t && p.hold >= 1);
  LANDLAW.dock = {
    rule: DOCK,
    lay() { hull3 = new Uint8Array(NAV * NAV); for (let c = 0; c < hull3.length; c++) hull3[c] = underHull(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL) ? 1 : 0; },
    cells() { for (let c = 0; c < hull3.length; c++) if (hull3[c]) { dug[c] = 1; hard[c] = 1; } }, // as good as a trench for men, and too low for a vehicle
    reset() { mended[0] = mended[1] = null; },
    hides: (s, team) => !armored(s) && !s.inside && !s.riding && s.state !== 'retreat' && battle.time - (s.loud ?? -99) > DOCK.quiet && s.men.filter(m => hull3[cellAt(m.x, m.y)]).length * 3 >= s.men.length * 2 && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < DOCK.found),
    burst(b) { // what falls from above goes off on the deck
      if (b.struck || b.from || b.w.blast < DOCK.heavy || b.w === WEAPONS.oil || !hull3[cellAt(b.x, b.y)]) return;
      const last = blasts[blasts.length - 1]; if (last) last.high = SHIP.deck;
      b.x = b.y = 1e3;
    },
    step(dt) {
      for (const [n, k] of [2, 8].entries()) {
        const p = POINTS[k]; mended[n] = null; if (p.owner === NONE || p.hold < 1 || p.fight) continue;
        const s = squads.filter(s => s.team === p.owner && armored(s) && s.men.length && !(s.type in SHIPS) && healthOf(s) < 1 && s.hitAgo > DOCK.calm && Math.hypot(s.x - p.x, s.y - p.y) < DOCK.near).sort((a, b) => healthOf(a) - healthOf(b))[0]; // one at a time, the worst first
        if (!s) continue;
        const m = s.men[0]; m.hp = Math.min(m.max, m.hp + m.max * DOCK.mend * dt); mended[n] = [m.x, m.y];
      }
    },
    robot(s, foes) { // the computer: a damaged vehicle goes to its crane, and stays until it is whole
      if (!armored(s) || s.convoy || !s.men.length || s.state === 'retreat') return false;
      const here = healthOf(s), near = craneOf(s.team).filter(p => !foes.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 13)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (!near) return false;
      const far = Math.hypot(near.x - s.x, near.y - s.y);
      if (far < DOCK.near - 1.5) return here < .92 && s.state !== 'move' && !foes.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 16);
      if (here > DOCK.hurt || far > DOCK.call) return false;
      if (Math.hypot(s.dest[0] - near.x, s.dest[1] - near.y) > 5) { sendTo(s, near.x + (s.id % 2 ? 2 : -2), near.y + (s.id % 2 ? 2 : -2), chart.front[s.team]); s.plan = null; }
      return true;
    },
    late(left, top) { // the hook of the crane, and the sparks where it is at work
      for (const [n, s] of [[0, 1], [1, -1]]) {
        const job = mended[n], a = job ? clamp((uOf(...job) * s + YARD), -3.4, 3.4) : -2.6, low = job ? 1.9 : 4.4, [x, y] = at((-YARD + a) * s, 0), p = project(x, y, 5.8), q = project(x, y, low); if (Math.abs(p.sx - left - VW / 2) > VW / 2 + 60 || Math.abs(p.sy - top - VH / 2) > VH / 2 + 90) continue;
        flat(Math.round(p.sx) - left - 3, Math.round(p.sy) - top - 2, 7, 4, rampOf(IRON)[1]); for (let k = Math.round(p.sy); k < q.sy; k += 1) dot(Math.round(p.sx) - left, k - top, p.d + 3, INK); flat(Math.round(q.sx) - left - 1, Math.round(q.sy) - top, 3, 3, rampOf(IRON)[3]);
        if (!job || !shownAt(...job)) continue;
        const o = project(...job, 1.1), beat = clock * 11 | 0; if (hash(beat >> 2, n) > .3) for (let k = 0; k < 9; k++) { const g = hash(beat, k) * 6.283, r = 1 + hash(beat, k + 20) * 6; dot(Math.round(o.sx + Math.cos(g) * r) - left, Math.round(o.sy + Math.sin(g) * r * .7 + r * .3) - top, 1e4, k % 3 ? rgb(255, 214, 120) : rgb(255, 250, 226)); }
      }
    },
  };
  MAPS.push({ ...none, name: '조선소', about: '선대에 올려 둔 배 두 척 밑에서 싸우는 바닷가 조선소', hint: '배 밑에 들어간 보병은 가까이 오기 전에는 보이지 않고 포탄도 피합니다. 하역장을 차지하면 기중기가 가까이 있는 차량을 고칩니다', ground: dockGround, place: placeDock, craters: dockHoles, turf: .06, grass: WEEDS, dock: true, wet: harbour, roof: '#6f757c', song: 9,
    bases: [at(-28, 0), at(28, 0)], front: slant(...at(-28, 0)), points: points(dockFlags) });
}
// Battlefields for the story of the army that is shipped from island to island, second half; the first, and islandKit, are in maps-island.js.
//   the fish market          a wet square full of stalls: men who keep quiet under the awnings are not seen, but shells and vehicles flatten a stall for good (`stalls`)
//   the caves in the cliff   mouths in the rock that belong together two by two: who goes in at one comes out at the other, until a shell shuts them (`caves`)
//   the wireless cape        two masts: whoever holds one hears now and then where the enemy stands around it (`radio`)
// The three rules are here too, as entries of LANDLAW (terrain-story.js).
// Everything is turned through the middle: (x, y) also stands at (-x, -y).
{
  const { offMap, hole, homes, twice, turned, still, soft, points, distanceTo } = storyKit, { none, lines, grassAt, BRICK, OLDBRICK, IRON, RUSTY, SOOT } = frontKit;
  const { block, crates, bags, both, slant, bar, around, cottages, hullShell, nets, baskets, THATCH, TILED, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the fish market: streets, the square, the quay ---------- */
  const marketFlags = [['아군 본부', 'base', 27, 3], ['얼음 창고', 'fuel', 17, -18], ['그물 골목', 'manpower', 14.6, 3], ['생선 가게 거리', 'fuel', 17, 18.6], ['성당 앞 네거리', 'victory', 4, -20.6], ['중앙 광장', 'victory', 0, 0], ['부두 창고 거리', 'victory', -4, 20.6], ['젓갈 창고', 'fuel', -17, -18.6], ['우물 골목', 'manpower', -14.6, -3], ['훈제장', 'fuel', -17, 18], ['적 본부', 'base', -27, -3]];
  const STREET = lines([[27, 3, 14.6, 3], [14.6, 3, 6, 0], [17, -18, 16.4, 3], [16.4, 3, 17, 18.6], [27, 3, 25, 14], [25, 14, 17, 18.6], [27, 3, 26.4, -9], [26.4, -9, 17, -18], [17, -18, 4, -20.6], [4, -20.6, -17, -18.6], [4, -20.6, 3, -7], [17, 18.6, 6, 18.4], [6, 18.4, -4, 20.6]]);
  const SQUARE = [11.4, 9], BASIN = 25.2, wetSide = (x, y) => { const s = y > 0 ? 1 : -1; return y * s > BASIN && x * s > -5.4; };
  const LAMPS = [[8.8, 6.9], [2.4, -9.8], [9.4, -11.2], [12.6, 12.4], [22, 5.4], [-8.8, 18.2], [19.8, 21.4], [21, -17.2]];
  const marketHoles = twice([[12.4, -1.6, 1.3], [20.6, 15.6, 1.3], [-9.6, 20.4, 1.2], [9.4, -20.6, 1.2]]);
  const SETTS = [[58, 62, 76], [76, 80, 92], [96, 98, 106], [120, 120, 124]], FLAGS4 = [[78, 80, 90], [98, 99, 106], [118, 117, 120], [142, 138, 136]], LANE = [[74, 66, 66], [92, 82, 78], [112, 100, 90], [134, 120, 104]], GLASSY = [[56, 74, 96], [76, 96, 118], [106, 126, 146], [156, 172, 184]], SEAWATER = [[34, 58, 74], [44, 72, 88], [58, 90, 104], [86, 118, 128]], WETGRASS = [[48, 66, 48], [68, 88, 54], [92, 110, 62], [118, 132, 78], [144, 152, 98]], KERB = [142, 142, 144];
  const LIT = LAMPS.flatMap(([a, b]) => [[a, b], [-a, -b]]);
  function warm(c, x, y, ix, iy) { // the light of a lamp on wet stones
    const d = Math.min(...LIT.map(([a, b]) => Math.hypot(x - a, y - b))); if (d > 4.4) return c;
    const k = Math.floor((1 - d / 4.4) * 4 + bayerAt(ix, iy) * .9) / 4 * .42; return rgb(Math.min(255, (c & 255) * (1 + k * .9) + 26 * k), Math.min(255, (c >> 8 & 255) * (1 + k * .55) + 12 * k), (c >> 16 & 255) * (1 - k * .22));
  }
  function marketTone(x, y, ix, iy, i) {
    const fine = hash(ix, iy), grain = noise(x * 1.7, y * 1.7), pool = noise(x * .42 + 21, y * .42) + (noise(x * 1.6, y * 1.6) - .5) * .14, s = y > 0 ? 1 : -1;
    if (wetSide(x, y)) { kinds[i] = KIND_WATER; return toneOf(SEAWATER, clamp(.5 - (y * s - BASIN) * .06 + (noise(x * .5, y * .5) - .5) * .6 + (y * s < BASIN + .5 ? -.3 : 0), 0, .95), ix, iy); }
    if (y * s > BASIN - 1.1 && x * s > -6.4) { kinds[i] = KIND_ROAD; const c = x * .75 + 60, k = Math.floor(c); return y * s > BASIN - .16 ? rampOf(KERB)[s > 0 ? 4 : 1] : c - k < .07 ? rampOf(KERB)[0] : rampOf(KERB)[clamp(1 + (hash(k, s + 3) > .5 ? 1 : 0) + (fine > .9 ? 1 : 0), 0, 4)]; }
    const pit = hole(marketHoles, x, y, ix, iy); if (pit) { kinds[i] = KIND_ROAD; return pit; }
    const square = Math.max(Math.abs(x) - SQUARE[0], Math.abs(y) - SQUARE[1]), way = distanceTo(STREET, x, y) + (noise(x, y) - .5) * .3;
    if (square < 0 || way < 2) {
      kinds[i] = KIND_ROAD;
      if (pool > .69) return toneOf(GLASSY, .16 + (noise(x * .9 - y * .9, (x + y) * .5) - .5) * 1.1 + (pool < .705 ? .3 : 0), ix, iy); // rain that stands between the stones
      if (square < 0) { // big flags in the square, with a gutter along its edge
        if (square > -.5 && square < -.22) return rampOf(SETTS[1])[fine > .8 ? 1 : 0];
        const row = Math.floor(y * .95 + 40), stone = Math.floor(x * .8 + row % 2 * .5 + 40), a = x * .8 + row % 2 * .5 + 40 - stone, b = y * .95 + 40 - row;
        if (noise(x * 1.2 + 50, y * 1.2) > .72 && fine > .86) return rgb(188, 204, 212); // scales
        return a < .05 || b < .06 ? rampOf(SETTS[1])[0] : toneOf(FLAGS4, .34 + (hash(stone, row) - .5) * .55 + (grain - .5) * .3 + (a > .9 ? .12 : 0), ix, iy);
      }
      const row = Math.floor(x * 1.9), stone = Math.floor(y * 1.9 + row % 2 * .5); if (way > 1.72) return rampOf(KERB)[hash(Math.floor((x + y) * 1.1), 5) > .5 ? 2 : 1];
      return toneOf(SETTS, .44 + (hash(stone, row) - .5) * .55 + (grain - .5) * .2 - (x * 1.9 - row < .16 || y * 1.9 + row % 2 * .5 - stone < .14 ? .24 : 0), ix, iy);
    }
    if (pool > .7) { kinds[i] = KIND_BANK; return toneOf(GLASSY, .1 + (noise(x * .7, y * 1.4) - .5) * .9, ix, iy); }
    if (noise(x * .26 + 5, y * .26 + 2) > .56 || edgeOf(x, y) > .9) { kinds[i] = KIND_GRASS; return grassAt(WETGRASS, x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(LANE, .22 + (grain - .2) * .6 + (fine - .5) * .25, ix, iy);
  }
  function marketGround(x, y, ix, iy, i) { return offMap(x, y, ix, iy) ? 0 : warm(marketTone(x, y, ix, iy, i), x, y, ix, iy); }

  /* ---------- the fish market: stalls and what lies on them ---------- */
  const CLOTH = [[[188, 82, 70], [224, 214, 192]], [[84, 116, 140], [220, 214, 198]], [[204, 160, 86], [226, 212, 178]], [[96, 132, 108], [216, 214, 190]], [[150, 112, 96], [206, 190, 160]]], FISH = [[176, 190, 200], [112, 134, 146], [206, 172, 150], [150, 162, 150]];
  const STANDS = [[-.2, 4.9], [-4.4, 4.9], [-8.7, 4.9], [8.9, 3.6], [-6.5, 8.3], [-2.2, 9.9], [2.2, 9.9], [6.6, 9.9], [11.4, 15.2], [21.4, 17.2], [12.6, 21.6]].map(([x, y]) => [x + .013, y + .017]); // half of them; the rest are their twins
  function stall(x, y, k) { // a counter in front, four poles, and a cloth that slopes to the front
    const w = 1.75, d = 1.05, [c, pale] = CLOTH[k % CLOTH.length];
    soft('stall', [x - w - .6, y - d - .6, x + w + .6, y + d + .6], 3.4, stage => {
      if (stage) { // poles, boards and cloth on the ground
        for (let q = 0; q < 7; q++) { const a = x + (hash(q, k) - .5) * 3.2, b = y + (hash(q, k + 1) - .5) * 1.8, g = hash(q, k + 2) * 3.1; capsule([a, b, .08], [a + Math.cos(g) * 1, b + Math.sin(g) * 1, .1], .06, .06, () => q % 2 ? WOOD : BOARDS, 'solid'); }
        for (let a = -1.5; a < 1.1; a += .045) for (let b = -.7; b < .7; b += .045) { if (noise(a * 1.5 + k, b * 1.5) > .56) continue; plot(x + a, y + b + a * .2, .07 + noise(a * 2, b * 3 + k) * .28, rampOf(Math.floor((a + 4) * 1.9) % 2 ? c : pale)[noise(a * 4, b * 4 + k) > .5 ? 2 : 1]); }
        for (let q = 0; q < 12; q++) sphere(x + (hash(q, k + 5) - .5) * 3.6, y + (hash(q, k + 6) - .5) * 2.4, .05, .09, FISH[q % 4], 'rough');
        return;
      }
      for (const [a, b, h] of [[-w, -d, 2.95], [w, -d, 2.95], [-w, d, 2.35], [w, d, 2.35]]) bar([x + a, y + b, 0], [x + a, y + b, h], .06, () => WOOD);
      box(x - w + .15, y + d - .62, 0, x + w - .15, y + d - .1, .82, BOARDS, k); // the counter
      for (let q = 0; q < 4; q++) { const a = x - w + .3 + q * .8, f = FISH[(q + k) % 4]; box(a, y + d - .58, .82, a + .7, y + d - .14, .94, WOOD, q + k); for (let n = 0; n < 7; n++) sphere(a + .1 + hash(n, q + k) * .5, y + d - .5 + hash(n, q + k + 3) * .3, .98, .09, f, 'rough'); }
      for (let a = -w - .25; a <= w + .25; a += .036) for (let t = 0; t <= 1; t += .02) { const b = lerp(-d - .25, d + .5, t), z = 3 - t * .62 - Math.sin(t * 3.14) * .1 - Math.sin(((a + w) / w * 1.5 + 4) * 3.14) ** 2 * .05, band = Math.floor((a + 4) * 2.2) % 2; plot(x + a, y + b, z, rampOf(band ? c : pale)[t < .05 ? 4 : noise(a * 2 + k, t * 5) > .62 ? 2 : 3]); }
      for (let a = -w - .25; a <= w + .25; a += .036) for (let z = 0; z < .3; z += .04) if (z < .2 + Math.abs(Math.sin((a + 4) * 6.9)) * .1) plot(x + a, y + d + .5, 2.38 - z, rampOf(Math.floor((a + 4) * 2.2) % 2 ? c : pale)[2]); // its fringe
      for (let b = -d - .25; b <= d + .5; b += .036) { const t = (b + d + .25) / (2 * d + .75); for (let z = 0; z < .24; z += .04) plot(x + w + .25, y + b, 3 - t * .62 - z, rampOf(Math.floor((w + 4.25) * 2.2) % 2 ? c : pale)[1]); }
      shadowBox(x - w, y - d, x + w, y + d, 2.4);
      for (let a = -w + .3; a <= w - .3 + .01; a += .29) block(x + a, y + (d - .36) * Math.sign(y), x + a, y + (d - .36) * Math.sign(y), 1); // boards and boxes are light cover, on the side away from the middle for both armies
    });
  }
  COVER_TONES.stall = [BOARDS, CLOTH[0][0], CLOTH[1][1]]; COVER.tough.stall = 38;
  function fishbox(x, y, k) { both(s => soft('crate', [x * s - 1.3, y * s - 1.1, x * s + 1.3, y * s + 1.1], 1.5, stage => {
    const u = x * s, v = y * s; if (stage) return flattened(u - .6, v, u + .6, v, k, WOOD, FISH[0]);
    for (const [a, b, z] of [[-.75, -.4, 0], [.1, -.4, 0], [-.75, .25, 0], [.1, .25, 0], [-.35, -.1, .36]]) { box(u + a, v + b, z, u + a + .72, v + b + .52, z + .3, k % 2 ? WOOD : BOARDS, a * 9 + k); for (let q = 0; q < 6; q++) sphere(u + a + .12 + hash(q, k + b * 9) * .48, v + b + .12 + hash(q, k + a * 9) * .28, z + .32, .09, FISH[(q + k) % 4], 'rough'); }
    shadowBox(u - .7, v - .4, u + .8, v + .7, .5); block(u - .55, v - .3, u + .55, v + .3, 1);
  })); }
  function lamp(x, y) { still([x - .7, y - .7, x + .7, y + .7], 4.2, () => { bar([x, y, 0], [x, y, 3.3], .07, () => IRON); capsule([x, y, 0], [x, y, .5], .16, .1, () => IRON, 'solid'); box(x - .17, y - .17, 3.3, x + .17, y + .17, 3.75, [255, 222, 150], 2); box(x - .24, y - .24, 3.75, x + .24, y + .24, 3.86, IRON, 2); }); }
  function smack(x, y, yaw, k) { // a fishing boat at the quay, decked, with a wheelhouse and one mast
    both(s => { const a = x * s, b = y * s, g = yaw + (s < 0 ? Math.PI : 0); still([a - 4.6, b - 2.6, a + 4.6, b + 2.6], 6.6, () => {
      const [c, low] = [[[78, 110, 124], [132, 66, 56]], [[196, 184, 156], [70, 84, 98]], [[126, 72, 60], [58, 66, 78]]][(k + (s < 0 ? 1 : 0)) % 3], { P, top } = hullShell(a, b, g, { long: 3.7, wide: 1.35, high: 1.35, lean: 0, c, low, rim: LIMEWASH, deck: .35 }), H = P(-1.7, 0, .9);
      box(H[0] - .75, H[1] - .6, .9, H[0] + .75, H[1] + .6, 2.3, LIMEWASH, k); box(H[0] - .9, H[1] - .72, 2.3, H[0] + .9, H[1] + .72, 2.42, TILED, k); for (const q of [-.35, .3]) box(H[0] + q - .16, H[1] + .5, 1.6, H[0] + q + .16, H[1] + .63, 2, [92, 116, 132], k);
      bar(P(.5, 0, .9), P(.5, 0, 5.4), .08, () => WOOD); bar(P(.5, 0, 2), P(2.9, .2, 3.6), .055, () => WOOD); for (const e of [-3.5, 3.4]) bar(P(.5, 0, 5.2), P(e, 0, top(e / 3.7) - .1), .02, () => DARK);
      for (let q = 0; q < 5; q++) { const [u, v] = P(1 + q * .34, (q % 2 - .5) * .7, 1.1); sphere(u, v, 1.15, .24, q % 2 ? [150, 120, 84] : [108, 126, 122], 'rough'); } for (const e of [-2, 0, 2]) { const [u, v] = P(e, 0, 0); castShadow(u, v, .3, 1.1); }
    }); });
  }
  function chapel(x0, y0, x1, y1, stage) { // white, with a steep roof and a square tower in front
    house(x0 + .3, y0 + .2, x1 - .3, y1 - 1.6, 4.4, TILED, LIMEWASH, stage === 1);
    const cx = (x0 + x1) / 2 - .2, w = 1.05, a0 = cx - w, a1 = cx + w, b0 = y1 - 2, b1 = y1, tall = stage ? 6 : 8.2;
    for (let z = 0; z <= tall; z += STEP) { for (let a = a0; a <= a1; a += STEP) { const win = z > tall - 1.7 && z < tall - .5 && Math.abs(a - cx) < .42, door = z < 2.1 - Math.max(0, Math.abs(a - cx) - .25) * 1.5 && Math.abs(a - cx) < .5; plot(a, b1, z, win || door ? rampOf(DARK)[door ? 1 : 0] : z > tall - .18 || Math.abs(z - tall * .52) < .08 ? rampOf(STONE)[2] : masonry(a, z, 3, LIMEWASH)); } for (let b = b0; b <= b1; b += STEP) plot(a1, b, z, z > tall - 1.7 && z < tall - .5 && Math.abs(b - (b0 + b1) / 2) < .42 ? rampOf(DARK)[0] : masonry(b, z, 2, LIMEWASH)); }
    if (!stage) for (let a = a0 - .15; a <= a1 + .15; a += .035) for (let b = b0 - .15; b <= b1 + .15; b += .035) { const m = Math.max(Math.abs(a - cx), Math.abs(b - (b0 + b1) / 2)); plot(a, b, tall + (w + .15 - m) * 1.9, rampOf(TILED)[Math.abs(b - (b0 + b1) / 2) > Math.abs(a - cx) ? 3 : 2]); }
    shadowBox(a0, b0, a1, b1, tall); block(a0, b0, a1, b1, 2); block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function placeMarket() {
    STANDS.forEach(([x, y], k) => { stall(x, y, k); stall(-x, -y, k + 2); });
    const hall = [6.63, -29.43, 11.66, -23.74], shed = turned(hall);
    building(hall, 11, 900, stage => stage < 2 ? chapel(...hall, stage) : ruin(...hall, LIMEWASH, 91, .7, 110), '성당'); building(shed, 9, 900, stage => stage < 2 ? house(...shed, 4.6, TILED, BRICK, stage === 1) : ruin(...shed, OLDBRICK, 47, .6, 110), '창고');
    const RENDER = [196, 178, 150], BLUEWASH = [150, 168, 178], o = v => v + .0137, town = list => homes(list.map(([r, ...rest]) => [r.map(o), ...rest]));
    town([[[18.8, -10, 22.6, -6.2], [4.8, 3.4], [TILE, SLATE], [RENDER, BLUEWASH]], [[19.2, 8.6, 23, 12], [3.2, 4.8], [SLATE, TILE], [LIMEWASH, RENDER]], [[10.4, -13.7, 14, -10.5], [3.4, 3.4], [TILE], [BLUEWASH, LIMEWASH]], [[25.4, 18, 29.2, 21.4], [3.3, 4.6], [TILED, SLATE], [RENDER]], [[-3.8, 13, .2, 16.4], [3.4, 4.6], [SLATE, TILE], [LIMEWASH, BLUEWASH]], [[22.4, -25, 26.2, -21.4], [4.6, 3.2], [SLATE], [RENDER, LIMEWASH]], [[27.4, 9, 30.6, 12.4], [3.2, 4.4], [TILE], [BLUEWASH]]]);
    cottages([[[22.4, -16.2, 25.6, -13.2], [2.9, 2.9], [BOARDS, BOARDS]], [[-21, 21.6, -17.4, 24.8], [2.8, 2.9], [BOARDS]], [[27.6, -5.6, 30.6, -2.4], [2.9, 3], [TILED]]]); // the smokehouses, and one more
    smack(1.8, 27.4, .04, 0); smack(11.8, 27.6, -.05, 1); smack(20.6, 27.3, .03, 2);
    both(s => { nets(18.8 * s, -1.4 * s, 23.6 * s, -1.6 * s, 2 + s); nets(12.8 * s, 7.4 * s, 13 * s, 11 * s, 5 + s); nets(-13.4 * s, 22.4 * s, -8.8 * s, 22.4 * s, 8 + s); nets(9.4 * s, 22.6 * s, 9.6 * s, 19.6 * s, 11 + s); });
    for (const [k, [x, y]] of [[5.6, 23.4], [15.4, 23.3], [-1, 23.2], [6.4, 5.4], [14.4, -4.4], [13.6, 16.8], [20.8, -19.6], [-6.4, 12.2], [22.8, 22.6]].entries()) fishbox(x, y, k);
    LIT.forEach(([x, y]) => lamp(x, y));
    bags([[3.4, 2.4, true, 3, 1], [14.4, 6.6, false, 3, 1], [7.2, -18.6, true, 4, 1], [1, -18.4, false, 3, 1], [17.2, -14.8, false, 4, 1], [13.6, 18.4, true, 4, 1], [24.2, 1, true, 4, 1], [13.4, -20.4, true, 4, -1]]);
    crates([[10.2, -1.8, 1.1], [19.6, 5.8, 1], [24, -11.8, .9], [-10.6, 14.6, 1], [28.6, 6.2, 1], [4.6, 13.4, .9]]);
    baskets([[8.4, 13.2], [-13.8, 20], [23.8, 7]]); frontKit.drums(20.67, -12.23); frontKit.drums(27.47, -11.23); frontKit.drums(-13.47, 23.93);
    plant(twice([[29.6, 25.6], [30.2, -9.6], [15.4, -28.4], [30.2, 15.4], [29, -19.6], [-9.6, 17]].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the rule: nobody looks under the awnings ---------- */
  const STALLS = { quiet: 3.5, found: 5, edge: .45, near: 8, stay: .9 }; // seconds since the last shot, how near an enemy finds them, how far beside a stall still counts as under it; the computer: how far from a flag it looks for one, and how surely it stays
  let stands = [];
  const underCloth = m => stands.some(t => !t.stage && m.x > t.rect[0] + .6 - STALLS.edge && m.x < t.rect[2] - .6 + STALLS.edge && m.y > t.rect[1] + .6 - STALLS.edge && m.y < t.rect[3] - .6 + STALLS.edge);
  const veiled = s => !armored(s) && !s.inside && !s.riding && s.state !== 'retreat' && battle.time - (s.loud ?? -99) > STALLS.quiet && s.men.filter(underCloth).length * 5 >= s.men.length * 3;
  LANDLAW.stalls = {
    rule: STALLS,
    reset() { stands = things.filter(t => t.kind === 'stall'); },
    hides: (s, team) => veiled(s) && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < STALLS.found),
    robot(s, foes) { // the computer: a squad that keeps a flag does it from under a cloth, if there is one
      const p = s.plan; if (!p || p.kind === 'base' || p.owner !== s.team || p.hold < 1 || armored(s) || s.inside || s.type === 'mortar' || s.state !== 'hold' || !nearPoint(s, p, 12)) return false;
      if (s.men.filter(underCloth).length * 2 >= s.men.length) return Math.random() < STALLS.stay && (p.kind === 'victory' || Math.random() < .8);
      if (s.target || Math.random() < .5 || foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 15)) return false;
      const free = stands.filter(t => !t.stage).map(middle).filter(c => Math.hypot(c.x - p.x, c.y - p.y) < STALLS.near && !squads.some(o => o !== s && o.team === s.team && o.men.length && Math.hypot((o.dest?.[0] ?? o.x) - c.x, (o.dest?.[1] ?? o.y) - c.y) < 2.5)); if (!free.length) return false;
      const face = chart.front[s.team], c = free.sort((a, b) => (b.x - a.x) * Math.cos(face) + (b.y - a.y) * Math.sin(face))[Math.floor(Math.random() * Math.min(3, free.length))];
      sendTo(s, c.x, c.y, face); s.plan = p; return true;
    },
    late(left, top) { // a cloth over the badge of one's own squad while it is hidden
      for (const s of squads) if (s.team === me && s.men.length && s.state === 'hold' && veiled(s)) { const p = project(s.x, s.y, 0), x = Math.round(p.sx) - left - 6, y = Math.round(p.sy) - top + 5; if (x < 0 || y < 0 || x > VW - 14 || y > VH - 8) continue; flat(x - 1, y - 1, 14, 6, INK); for (let k = 0; k < 12; k++) flat(x + k, y, 1, 3 + (k % 4 < 2 ? 1 : 0), rampOf(CLOTH[0][k >> 1 & 1])[3]); }
    },
  };
  MAPS.push({ ...none, name: '어시장', about: '비에 젖은 항구 마을의 어시장. 천막 밑에 숨어 광장을 두고 싸운다', hint: '천막 밑에 가만히 있는 보병은 적이 바로 앞에 오기 전에는 보이지 않습니다. 천막은 포탄이나 차량에 쉽게 무너집니다', ground: marketGround, place: placeMarket, craters: marketHoles, turf: .05, grass: WETGRASS, stalls: true, rooms: true, wet: wetSide, roof: '#5f6b7a', song: 5,
    bases: [[27, 3], [-27, -3]], front: slant(27, 3), points: points(marketFlags) });
}
{
  const { offMap, hole, twice, still, soft, points, distanceTo, belt } = storyKit, { none, lines, grassAt, IRON, RUSTY, SOOT } = frontKit, { heap, lookout } = propKit;
  const { block, crates, bags, tents, both, slant, bar, around, evenly, nearest, cottages, boat, nets, baskets, pine, PINES, THATCH, TILED, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the caves in the cliff: a height between two ridges, on a shelf above two beaches ---------- */
  const caveFlags = [['아군 본부', 'base', 23, 3], ['물막이 창고', 'fuel', 20.4, -15.6], ['선착장 길', 'manpower', 12, 5.2], ['고기잡이 오두막', 'fuel', 19.4, 18], ['북쪽 능선', 'victory', 1.4, -20], ['절벽 고지', 'victory', 0, 0], ['남쪽 능선', 'victory', -1.4, 20], ['건너편 오두막', 'fuel', -19.4, -18], ['건너편 선착장 길', 'manpower', -12, -5.2], ['건너편 창고', 'fuel', -20.4, 15.6], ['적 본부', 'base', -23, -3]];
  const SHELF = 2.2, PEAK5 = 4.5, RIDGE5 = 4.2, SURF = 28.2; // heights of the shelf, of the middle and of the ridges; where the sea begins
  const rag = (x, y) => (evenly(x, y, .42, 37) - .5) * 2.2, sill = (d, soft = .55) => clamp(-d / soft + .5, 0, 1);
  const shelfOff = (x, y) => Math.abs(x) - 15.8 + rag(x, y) * .8, peakOff = (x, y) => (Math.hypot(x / 7.4, y / 6.6) - 1) * 7 + rag(x, y) * .7, ridgeOff = (x, y) => { const s = y < 0 ? 1 : -1; return (Math.hypot((x * s - 1.4) / 8.2, (y * s + 20.4) / 5.6) - 1) * 6.6 + rag(x, y) * .7; };
  const SLOPES = [ // x, y of the middle, which way down, heights above and below, length, half the width
    [15.8, 4.4, 1, .1, SHELF, 0, 5.4, 2.9], [15.6, -13.6, 1, 0, SHELF, 0, 5, 2.7], [15.6, 14.6, 1, 0, SHELF, 0, 5, 2.7],
    [7.6, 2.4, 1, .32, PEAK5, SHELF, 6.4, 2.8], [2.6, -6.8, .3, -1, PEAK5, SHELF, 6.4, 2.7],
    [9.4, -20.4, 1, .1, RIDGE5, SHELF, 5.6, 2.7], [-6.6, -20.2, -1, .1, RIDGE5, SHELF, 5.6, 2.7], [.6, -14.6, -.1, 1, RIDGE5, SHELF, 5.6, 2.7],
  ].flatMap(([x, y, u, v, ...rest]) => { const d = Math.hypot(u, v); return [[x, y, u / d, v / d, ...rest], [-x, -y, -u / d, -v / d, ...rest]]; });
  function cliffLift(x, y) {
    let h = sill(shelfOff(x, y)) * SHELF; h = Math.max(h, sill(ridgeOff(x, y)) * RIDGE5, sill(peakOff(x, y)) * PEAK5);
    for (const [a, b, u, v, high, low, long, half] of SLOPES) { const on = (x - a) * u + (y - b) * v, off = Math.abs((x - a) * v - (y - b) * u); if (off < half + .3 && Math.abs(on) < long / 2 + .5) h = lerp(h, lerp(high, low, clamp(on / long + .5, 0, 1)), clamp((half + .3 - off) * 3.4, 0, 1)); }
    return h;
  }
  const sheer = (x, y) => { const d = .35; return Math.hypot(cliffLift(x + d, y) - cliffLift(x - d, y), cliffLift(x, y + d) - cliffLift(x, y - d)) > .56; };
  const saps = (...list) => list.flatMap(spots => spots.slice(1).map((p, k) => [...spots[k], ...p]));
  const ways5 = propKit.trenches(saps([[4.6, -3.2], [5.2, -.6], [3.6, 2.6]], [[-3.4, -17.8], [-.4, -17.1], [2.6, -17.5], [5, -18.8]], [[5.4, -21.8], [2, -23.2], [-1.4, -23]], [[11.4, -.8], [13.4, .2], [13.2, 2]]));
  const surfAt = (x, y) => Math.abs(x) - SURF + (evenly(x, y, .3, 51) - .5) * 3 + Math.max(0, Math.abs(y) - 19) * .14, jetty = (x, y) => { const s = x > 0 ? 1 : -1; return Math.abs(y * s - 8.6) < .95 && x * s > 24 && x * s < 31.4; };
  const outAtSea = (x, y) => surfAt(x, y) > .6 && !jetty(x, y);
  const PATHS5 = lines([[23, 3, 15.8, 4.6], [15.8, 4.6, 12, 5.2], [12, 5.2, 7.6, 2.4], [7.6, 2.4, 0, 0], [23, 3, 22.4, -8], [22.4, -8, 20.4, -15.6], [20.4, -15.6, 15.6, -13.6], [15.6, -13.6, 12, -18.6], [12, -18.6, 9.4, -20.4], [9.4, -20.4, 1.4, -20], [23, 3, 22.6, 11], [22.6, 11, 19.4, 18], [19.4, 18, 15.6, 14.6], [15.6, 14.6, 10.4, 15.6], [10.4, 15.6, 6.6, 20.2], [12, 5.2, 10.4, 15.6], [0, 0, 2.6, -6.8], [2.6, -6.8, 1.4, -11], [1.4, -11, .6, -14.6], [.6, -14.6, 1.4, -20], [1.4, -11, 12, -12.6], [12, -12.6, 15.6, -13.6]]);
  const MOUTHS = [[19.5, 9.7], [5.6, 12.4], [-19.5, -9.7], [-5.6, -12.4], [11.6, -5.4], [-11.6, 5.4]], PAIR = [1, 0, 3, 2, 5, 4]; // the mouths, and which belongs to which
  const caveHoles = twice([[13.4, -8.8, 1.4], [6.4, -10.8, 1.3], [21.4, 7, 1.4], [8.4, 9.6, 1.4], [-3.6, -26, 1.3], [24.4, -11, 1.3]]);
  const MISTY = [[72, 90, 76], [94, 112, 86], [118, 134, 98], [146, 158, 118], [172, 180, 144]], SCREE = [[92, 94, 104], [114, 114, 122], [138, 136, 140], [164, 162, 160]], CLIFFS = [[52, 54, 70], [82, 82, 96], [122, 118, 124], [166, 160, 156]], STRAND = [[150, 142, 124], [172, 162, 140], [192, 182, 158], [210, 202, 180]], TRACK5 = [[116, 104, 92], [138, 124, 106], [160, 146, 124], [180, 168, 146]], COLD = [[48, 78, 92], [60, 92, 104], [78, 110, 118], [112, 140, 142]];
  let up5 = 0;
  const shown5 = { lift: (x, y) => Math.max(0, cliffLift(x, y) - ways5.deep(x, y) * .85) };
  const hazy = (c, k) => k <= 0 ? c : rgb(lerp(c & 255, 176, k), lerp(c >> 8 & 255, 188, k), lerp(c >> 16 & 255, 194, k));
  function cavesTone(x0, y0, ix, iy, i) {
    const t = heightsOf(shown5), bare = heightsOf(cavesMap), [x, y, h] = hitGround(t, PEAK5 + .05, x0, y0), fine = hash(ix, iy); up5 = h;
    if (offMap(x, y, ix, iy)) return 0;
    const top = heightIn(bare, x, y), real = heightIn(t, x, y), off = ways5.off(x, y), a = (x - y) * .7071, grain = noise(x * 1.6, y * 1.6);
    if (off < 1 && top - h > .1) { kinds[i] = KIND_BANK; const low = top - h; return low < .74 ? rampOf([122, 100, 78])[clamp(Math.round(((a * .8 + 50) % 1 < .11 ? 3.4 : 2.6) - low * 1.8 - (low * 4.4 % 1 < .22 ? 1 : 0)), 0, 4)] : off < .5 ? rampOf([140, 116, 88])[Math.abs((x + y) * 2.6 % 1) < .24 ? 0 : fine > .85 ? 1 : 2] : toneOf(SCREE, .05 + grain * .3, ix, iy); }
    if (real - h > .16 || h > .05 && sheer(x, y) && off > 1.2) { // bare rock in layers, dark and wet at the foot, with grass hanging over its edge
      kinds[i] = KIND_BANK; const lit = heightIn(t, x + .5, y) < heightIn(t, x, y + .5) ? 0 : 1, f = a * .62 + noise(a * .5, h * .4 + 2) * 1.5, pillar = Math.floor(f), edge = f - pillar, block5 = Math.floor(h * .8 + hash(pillar, 8) * 3), low = h - (real > SHELF + .3 ? SHELF : 0); // broken into pillars, and each of them across
      if (h > .5 && Math.max(heightIn(t, x - .5, y - .5), heightIn(t, x - .9, y - .9)) - h < .22) return rgb(...MISTY[noise(a * 2.6, 5) > .5 ? 3 : 2]);
      return toneOf(CLIFFS, (lit ? .5 : .2) + (hash(pillar, block5) - .5) * .5 + (edge < .1 ? -.4 : edge > .8 ? .16 : 0) + (noise(a * 2.4, h * 1.8) - .5) * .5 + clamp(low * .1 - .08, -.1, .16) - (low < .3 ? .16 : 0), ix, iy);
    }
    const surf = surfAt(x, y);
    if (jetty(x, y) && surf > -2) { kinds[i] = KIND_ROAD; const c = x * 1.8, q = c - Math.floor(c); return Math.abs(Math.abs(y) - 8.6) > .8 ? rampOf(WOOD)[1] : q < .14 ? rampOf(WOOD)[0] : rampOf([146, 122, 96])[clamp(2 + (hash(Math.floor(c), 7) > .55 ? 1 : 0) - (fine > .93 ? 1 : 0), 0, 4)]; }
    if (surf > 0) { kinds[i] = KIND_WATER; return surf < .3 + noise(y * 1.2, 4) * .4 ? rgb(196, 208, 206) : toneOf(COLD, clamp(.72 - surf * .12 + (noise(x * .6, y * .6) - .5) * .5, 0, .95), ix, iy); }
    const pit = hole(caveHoles, x, y, ix, iy); if (pit) { kinds[i] = KIND_ROAD; return pit; }
    if (off < 1.8 + (noise(x * 1.3, y * 1.3) - .5) * .7) { kinds[i] = KIND_BANK; return toneOf(TRACK5, .3 + (grain - .5) * .8, ix, iy); }
    const mouth = Math.min(...MOUTHS.map(([p, q]) => Math.hypot(x - p, y - q))) + (noise(x * 1.1, y * 1.1) - .5) * 1.6, ramp = SLOPES.some(([p, q, u, v, , , long, half]) => Math.abs((x - p) * u + (y - q) * v) < long / 2 && Math.abs((x - p) * v - (y - q) * u) < half - .3);
    const way = distanceTo(PATHS5, x, y) + (noise(x * 1.2, y * 1.2) - .5) * .9, foot = Math.max(heightIn(t, x - .7, y), heightIn(t, x, y - .7), heightIn(t, x - .6, y - .6)) > real + .7;
    if (way < 1.15 || ramp && way < 2.3) { kinds[i] = KIND_ROAD; return toneOf(TRACK5, .4 + (noise(x * 1.7, y * 1.7) - .5) * .6 - (Math.abs(way - .55) < .17 ? .26 : 0) + (fine > .95 ? .28 : 0), ix, iy); }
    if (mouth < 2.9 || foot || noise(x * .45 + 60, y * .45) > .72) { kinds[i] = KIND_BANK; return toneOf(SCREE, .12 + grain * .6 + (fine > .95 ? .3 : 0) - (foot ? .2 : 0), ix, iy); } // rubble that was carried out, or fell
    const sand = Math.abs(x) - 21 + (noise(x * .4, y * .4) - .5) * 5 + Math.max(0, Math.abs(y) - 16) * .2;
    if (sand > 0) { kinds[i] = KIND_BANK; const wet = surf > -1.3 - noise(y * .8, 9); return sand < 1.6 && noise(x * 1.3, y * 1.3) > .5 ? grassAt(MISTY, x, y, fine) : fine > .985 ? rgb(232, 228, 214) : toneOf(STRAND, (wet ? .06 : .42) + (grain - .5) * .5 + Math.sin(x * 3.1 + noise(x * .4, y * .4) * 9) * .1, ix, iy); }
    kinds[i] = KIND_GRASS; return grassAt(MISTY, x, y, fine - .1 + top / PEAK5 * .34);
  }
  function cavesGround(x0, y0, ix, iy, i) {
    const c = cavesTone(x0, y0, ix, iy, i); if (!c) return 0;
    const x = x0 + up5 * 1.2247, y = y0 + up5 * 1.2247, low = 1 - up5 / PEAK5, k = clamp((noise(x * .14 + 4, y * .14) + noise(x * .34, y * .34 + 8) * .4 - .74) * 1.7, 0, 1) * low * .42 + Math.max(0, Math.abs(x) - 26) * .035;
    return hazy(c, Math.floor(k * 9 + bayerAt(ix, iy) * .9) / 9); // mist lies in the hollows and over the sea
  }

  /* ---------- the caves in the cliff: mouths, landing places, camp ---------- */
  const SIGNS = [[232, 190, 88], [112, 164, 196], [206, 98, 84]]; // the lantern at both ends of one tunnel has the same colour
  function mouthOf(x, y, k) { // a frame of heavy timber in a hump of rock. It is the same from both sides, for its twin is seen from behind
    const at = (u, v) => [x + (u + v) * Math.SQRT1_2, y + (v - u) * Math.SQRT1_2], put = (u, v, z, c) => plot(...at(u, v), z, c), stone = [118, 116, 124];
    still([x - 2.9, y - 2.9, x + 2.9, y + 2.9], 4, () => {
      for (let q = 0; q < 34; q++) { const s = q % 2 ? 1 : -1, u = s * (1.15 + hash(q, k) * 1.05), v = (hash(q, k + 1) - .5) * 1.9, z = hash(q, k + 2) * (2.1 - Math.abs(u) * .55), r = .34 + hash(q, k + 3) * .3; sphere(...at(u, v), z, r, q % 5 === 0 ? [104, 118, 92] : q % 3 ? stone : [142, 138, 142], 'rough'); if (z < 1) castShadow(...at(u, v), z, r); }
      for (let q = 0; q < 20; q++) { const u = (hash(q, k + 5) - .5) * 2.6, v = -.75 - hash(q, k + 6) * .55, z = 1.5 + hash(q, k + 7) * .7 - Math.abs(u) * .2; sphere(...at(u, v), z, .36 + hash(q, k + 8) * .22, q % 4 ? stone : [104, 120, 90], 'rough'); } // the roof of rock behind the frame
      for (let u = -.82; u <= .82; u += .04) { for (let z = 0; z <= 1.62; z += .04) put(u, -.62, z, rampOf(DARK)[z > 1.2 || Math.abs(u) > .6 ? 1 : 0]); for (let v = -.6; v <= .55; v += .045) put(u, v, .02, rampOf(v < -.05 ? DARK : [96, 88, 86])[v < -.3 ? 0 : v < .1 ? 1 : 2]); }
      for (const v of [.12, -.4]) { for (const s of [-1, 1]) bar([...at(s * .9, v), 0], [...at(s * .8, v), 1.72], .15, () => v > 0 ? WOOD : BOARDS); bar([...at(-1.15, v), 1.76], [...at(1.15, v), 1.76], .15, () => WOOD); }
      for (let u = -.8; u < .8; u += .27) bar([...at(u, -.5), 1.92], [...at(u, .3), 1.92], .1, () => BOARDS);
      const c = SIGNS[k], [a, b] = at(.62, .36); bar([a, b, 1.7], [a, b, 1.4], .025, () => IRON); sphere(a, b, 1.28, .15, c, 'solid'); sphere(a, b, 1.3, .07, [255, 246, 214], 'solid'); const [d, e] = at(-.4, .3); for (let u = 0; u < .5; u += .04) for (let z = 0; z < .32; z += .04) if (z > Math.abs(u - .25) * .5) plot(d + u * .7, e - u * .7, 1.36 + z, rampOf(c)[z > .2 ? 3 : 2]); // and a rag of that colour on the beam
      for (const u of [-1.6, -1.1, 1.1, 1.6]) for (const v of [-.6, 0, .6]) { const [p, q] = at(u, v); block(p, q, p, q, 2); } for (const u of [-.6, 0, .6]) { const [p, q] = at(u, 0); block(p, q, p, q, 2); }
    });
  }
  function pier(s) { // stakes and a rail along the jetty; the boards are part of the ground
    still(around(24 * s, 8 * s, 31.6 * s, 9.6 * s, .8), 2.4, () => { for (let k = 24.6; k < 31.6; k += 1.7) for (const w of [-.92, .92]) { bar([k * s, (8.6 + w) * s, 0], [k * s, (8.6 + w) * s, .5 + hash(k * 9, w) * .6], .12, () => [104, 92, 80]); } bar([31.2 * s, 7.7 * s, .7], [31.2 * s, 9.5 * s, .7], .06, () => ROPE); });
  }
  function launch(x, y, yaw, k) { // the grey boat that brought the stores, moored at the jetty
    both(s => { const a = x * s, b = y * s, g = yaw + (s < 0 ? Math.PI : 0); still([a - 4, b - 4, a + 4, b + 4], 3.4, () => { const { P } = islandKit.hullShell(a, b, g, { long: 3.2, wide: 1.2, high: 1.05, lean: 0, c: [116, 126, 130], low: [82, 88, 94], rim: [142, 148, 148], deck: .4 }), H = P(-1.5, 0, .6); box(H[0] - .6, H[1] - .6, .6, H[0] + .6, H[1] + .6, 1.8, [134, 140, 140], k); box(H[0] - .7, H[1] - .7, 1.8, H[0] + .7, H[1] + .7, 1.9, [92, 96, 102], k); for (const e of [.2, 1.1, 1.9]) { const [u, v] = P(e, 0, 0); box(u - .35, v - .35, .65, u + .35, v + .35, 1.15, k ? BOARDS : WOOD, e); } for (const e of [-2, 0, 2]) castShadow(...P(e, 0, 0).slice(0, 2), .2, 1); }); });
  }
  function boulder5(x, y, r, k) { both(s => { const a = x * s, b = y * s; still([a - r - .5, b - r - .5, a + r + .5, b + r + .5], 2.6, () => { for (let q = 0; q < 8; q++) { const g = q * 2.4 + k, d = q ? r * .55 : 0, w = q ? r * (.4 + hash(q, k) * .3) : r * .85; sphere(a + Math.cos(g) * d, b + Math.sin(g) * d, w * .6, w, [[118, 116, 124], [142, 138, 142], [98, 100, 108], [104, 120, 92]][q % 4], 'rough'); castShadow(a + Math.cos(g) * d, b + Math.sin(g) * d, w * .5, w); } for (let u = -r * .7; u <= r * .7 + .01; u += r * .35) for (let v = -r * .7; v <= r * .7 + .01; v += r * .35) block(a + u * s, b + v * s, a + u * s, b + v * s, 1, 2); }); }); }
  function placeCaves() {
    MOUTHS.forEach(([x, y], k) => mouthOf(x, y, k >> 1)); pier(1); pier(-1); launch(29.6, 11, 0, 0);
    cottages([[[19.4, -21.4, 23, -18.2], [3, 3], [THATCH, TILED]], [[18.5, 24.5, 21.9, 27.6], [3, 3], [TILED, THATCH]], [[24.8, -5.6, 28, -2.6], [2.9, 2.9], [BOARDS, BOARDS]]]);
    both(s => { boat(27 * s, 18 * s, 1.3 + (s < 0 ? Math.PI : 0), 1 + (s < 0 ? 1 : 0), .5); boat(26.6 * s, -13.6 * s, 1 + (s < 0 ? Math.PI : 0), 2 + (s < 0 ? 1 : 0), -.55); boat(25.4 * s, 22.4 * s, 2.3 + (s < 0 ? Math.PI : 0), 0, .5); nets(25.2 * s, -9.4 * s, 25 * s, -7 * s, 3 + s); nets(23.4 * s, 13 * s, 22.6 * s, 15.3 * s, 6 + s); heap(23.17 * s, 20.37 * s, .8, [150, 142, 122], 4); lookout(12.7 * s, -16.4 * s, 3.4, s); });
    for (const [k, [x, y, r]] of [[12.2, 9.4, .9], [9.7, -9.4, .9], [18.6, -5.6, 1], [18.8, 14, .9], [3.6, 9, .8], [-3.8, 14.6, .9], [22.6, -19.4, .8], [5.7, -26.6, .9], [-8.6, -25.4, 1], [27.4, 24.6, 1], [27, -22.4, 1.1], [18.4, -9.6, .8], [6.8, 5.2, .7], [-9.4, 11.6, .8]].entries()) boulder5(x, y, r, k * 5);
    bags([[2.2, 2.9, true, 3, 1], [14.2, 8.2, false, 4, 1], [10.4, 2.2, false, 3, 1], [18.2, -13.4, false, 4, 1], [20.13, 21.63, true, 4, 1], [20.6, .4, false, 4, 1], [8, -15.2, true, 4, 1], [-2.6, -21.4, false, 3, 1], [3.8, -14.2, true, 3, 1], [12.8, 13, true, 4, 1]]);
    crates([[21.8, -17.2, 1], [22.8, 8.6, 1], [23.8, 9.6, .8], [10.2, 6.9, .9], [17.2, 16.6, .9], [3.6, -18.7, .8], [25.7, 5.6, 1.1]]); baskets([[19.4, 13.4], [23.8, -16.7]]); frontKit.drums(22.47, -12.63); frontKit.drums(9.27, 13.33);
    tents([[24.4, -.6, 27.2, 2.2], [22.2, -5.4, 24.4, -3]]);
    for (const [x, y] of [[14, -10.8], [8.2, 11], [14.2, 16.8]]) both(s => belt(x * s, y * s, (s > 0 ? 0 : Math.PI)));
    plant(twice([[6.2, -23.4], [-5.8, -23.2], [-1.2, -29.4], [12.4, -24.6], [13.6, -28], [6.6, -29.6], [-12.4, -28.4], [-13.8, -22.6], [-9.6, -29.8], [16.6, 29.4], [9.2, 29], [13.8, 21], [5.6, -4.4], [16.6, -26], [7.4, -7.6], [22.4, 27.4], [2.2, 28.6]].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the rule: in at one mouth, out at the other ---------- */
  const CAVES = { reach: 2.7, close: 3.6, under: 5, again: 6, shutBy: 80, near: 2.4, shut: 50, ahead: 4.4, gain: 11, look: 13, dare: .5 }; // how near a mouth an order has to end, and all of them have to stand; seconds under the ground, and until a squad may go in again; what wrecks this much this near shuts a mouth, for so many seconds; where they line up outside; the computer: by how much the way has to become shorter, from how far it goes there, how often it does
  const caves = () => battle.caves ||= { under: [], shut: [0, 0, 0, 0, 0, 0], since: {}, goal: {} };
  const openMouth = k => caves().shut[k] <= battle.time, mouthNear = (x, y, r) => MOUTHS.findIndex(([a, b]) => Math.hypot(a - x, b - y) < r);
  const diggers = s => !armored(s) && !s.convoy && !s.horde && s.men.length > 0 && s.state !== 'retreat';
  function goUnder(s, k) { // its men leave the field, as on board of a half-track (cars.js): s.riding stands for the dark
    const [x, y] = MOUTHS[k];
    s.board = null; s.enter = null; s.target = null; s.state = 'hold'; s.setup = 0; s.riding = { cave: true, id: -1, type: 'cave', team: s.team, state: 'retreat', x, y, men: [{ x, y, yaw: 0, hp: 1 }] };
    for (const m of s.men) { m.moving = false; m.field = null; m.goal = null; m.target = null; m.burst = 0; m.rival = null; const i = men.indexOf(m); if (i >= 0) men.splice(i, 1); }
    caves().under.push({ id: s.id, from: k, to: PAIR[k], at: battle.time + CAVES.under }); hear('dirt', x, y);
    if (s.team === me) tell(`${s.name}: 굴로 들어갔습니다`);
  }
  const before5 = (k, s) => { const [x, y] = MOUTHS[k], f = chart.front[s.team], way = [f, f + .8, f - .8, f + 1.6, f - 1.6, f + 2.4, f - 2.4, f + 3.14].map(a => [x + Math.cos(a) * CAVES.ahead, y + Math.sin(a) * CAVES.ahead]).find(([p, q]) => !nav[cellAt(p, q)] && Math.abs(lifted(p, q) - lifted(x, y)) < .5 && clearShot({ x: p, y: q }, { x: x + (p - x) * .6, y: y + (q - y) * .6 })); return way || freeNear(x, y); };
  function comeUp(s, k) {
    const c = caves(), [x, y] = MOUTHS[k], [p, q] = before5(k, s), goal = c.goal[s.id], face = Math.atan2(q - y, p - x), plan = s.plan;
    s.riding = null; s.men.forEach((m, n) => { const a = face + (n % 2 ? 1 : -1) * (.25 + (n >> 1) * .35); [m.x, m.y] = freeNear(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2); m.yaw = face; if (!men.includes(m)) men.push(m); });
    s.x = x + Math.cos(face) * 2.2; s.y = y + Math.sin(face) * 2.2; s.fear = Math.min(s.fear, 40); c.since[s.id] = battle.time; delete c.goal[s.id];
    sendTo(s, ...(goal || [p, q]), goal ? chart.front[s.team] : face, false); s.plan = plan;
    for (let n = 0; n < 4; n++) puffs.push({ x: x + (n % 2 ? .6 : -.6), y: y + (n > 1 ? .6 : -.6), age: -n * .08, seed: n * 17, hit: false }); hear('dirt', x, y);
  }
  let words5 = false;
  LANDLAW.caves = {
    rule: CAVES,
    reset() {
      const c = caves(); if (typeof describe === 'function' && !words5) { words5 = true; const was = describe; describe = s => s.riding?.cave && s.men.length ? ['굴 지나는 중', 'good'] : was(s); } // the word on its card, panels.js
      for (const u of c.under.slice()) if (!squads.some(s => s.id === u.id && s.riding?.cave)) c.under.splice(c.under.indexOf(u), 1);
    },
    step() {
      const c = caves();
      for (const u of c.under.slice()) {
        const s = squads.find(s => s.id === u.id); if (!s || !s.men.length || !s.riding?.cave) { c.under.splice(c.under.indexOf(u), 1); continue; } // it was sent elsewhere and has come out where it went in
        const near = u.at - battle.time < CAVES.under / 2 ? u.to : u.from, [x, y] = MOUTHS[near]; s.riding.x = s.riding.men[0].x = x; s.riding.y = s.riding.men[0].y = y;
        if (battle.time < u.at) continue;
        const out = openMouth(u.to) ? u.to : openMouth(u.from) ? u.from : -1; if (out < 0) continue; // both ends are shut: they dig
        c.under.splice(c.under.indexOf(u), 1); comeUp(s, out); if (s.team === me) tell(out === u.to ? `${s.name}: 굴 반대편으로 나왔습니다` : `${s.name}: 굴이 막혀 돌아 나왔습니다`);
      }
      if ((battle.caveLook = (battle.caveLook ?? 0) - 1) > 0) return; battle.caveLook = 7;
      for (const s of squads) {
        if (!diggers(s) || s.inside || s.riding || s.enter || s.board || s.target && s.state !== 'move' && s.hitAgo < 2 || battle.time - (c.since[s.id] ?? -99) < CAVES.again) continue;
        const k = mouthNear(s.dest[0], s.dest[1], CAVES.reach); if (k < 0 || !openMouth(k) || !openMouth(PAIR[k])) continue;
        if (s.men.every(m => Math.hypot(m.x - MOUTHS[k][0], m.y - MOUTHS[k][1]) < CAVES.close)) goUnder(s, k);
      }
    },
    burst(b) {
      if ((b.w.wreck || 0) < CAVES.shutBy) return; const k = mouthNear(b.x, b.y, CAVES.near); if (k < 0) return;
      const c = caves(), was = openMouth(k); c.shut[k] = battle.time + CAVES.shut; if (was && (shownAt(...MOUTHS[k]))) { tell('포탄에 굴 입구가 무너졌습니다'); hear('stone', ...MOUTHS[k]); }
    },
    robot(s, foes) { // the computer takes the short way under the hill now and then
      const c = caves(), goal = c.goal[s.id];
      if (goal) { if (s.state === 'move' && battle.time - goal[2] < 26 && mouthNear(s.dest[0], s.dest[1], CAVES.reach) >= 0) return true; delete c.goal[s.id]; }
      if (!diggers(s) || s.state !== 'move' || s.riding || s.inside || s.enter || s.target || battle.time - (c.since[s.id] ?? -99) < 30) return false;
      const [x, y] = s.dest, far = Math.hypot(x - s.x, y - s.y); if (far < CAVES.gain) return false;
      for (let k = 0; k < 6; k++) {
        const [a, b] = MOUTHS[k], [p, q] = MOUTHS[PAIR[k]], to = Math.hypot(a - s.x, b - s.y); if (to > CAVES.look || !openMouth(k) || !openMouth(PAIR[k])) continue;
        if (to + CAVES.under * 1.2 + Math.hypot(x - p, y - q) + CAVES.gain * .5 > far * 1.25 || foes.some(o => Math.hypot(o.x - p, o.y - q) < 7 || Math.hypot(o.x - a, o.y - b) < 8)) continue;
        c.since[s.id] = battle.time; if (Math.random() > CAVES.dare) return false; // not again for a while, whatever it decides
        const plan = s.plan; sendTo(s, a, b, chart.front[s.team], false); s.plan = plan; c.since[s.id] = -99; c.goal[s.id] = [x, y, battle.time]; return true;
      }
      return false;
    },
    draw(left, top) { // which mouths are shut
      for (let k = 0; k < 6; k++) {
        if (openMouth(k)) continue; const [x, y] = MOUTHS[k], p = project(x, y, 0), a = Math.round(p.sx) - left, b = Math.round(p.sy) - top; if (a < -20 || b < -30 || a > VW + 20 || b > VH + 20) continue;
        for (let n = 0; n < 26; n++) { const u = Math.round((hash(n, k) - .5) * 19), h = Math.round(hash(n, k + 3) * 13 * (1 - Math.abs(u) / 14)), r = 1 + Math.round(hash(n, k + 6) * 2), c = rampOf([124, 120, 126])[1 + n % 3]; for (let j = -r; j <= r; j++) dotRow(a + u - r, b + 3 - h + j, r * 2 + 1 - (Math.abs(j) === r ? 1 : 0), p.d + 2.4, j < 0 ? c : rampOf([124, 120, 126])[1]); }
      }
    },
    late(left, top) {
      const c = caves();
      for (const u of c.under) { const s = squads.find(s => s.id === u.id); if (!s || s.team !== me) continue; const [x, y] = MOUTHS[u.to], p = project(x, y, 2.6), a = Math.round(p.sx) - left - 8, b = Math.round(p.sy) - top, part = clamp(1 - (u.at - battle.time) / CAVES.under, 0, 1); flat(a - 1, b - 1, 18, 4, INK); flat(a, b, Math.round(16 * part), 2, YELLOW); }
      for (let k = 0; k < 6; k++) if (!openMouth(k)) { const [x, y] = MOUTHS[k]; if (!shownAt(x, y)) continue; const p = project(x, y, 2.2), a = Math.round(p.sx) - left - 6, b = Math.round(p.sy) - top; flat(a - 1, b - 1, 14, 4, INK); flat(a, b, Math.max(1, Math.round(12 * (c.shut[k] - battle.time) / CAVES.shut)), 2, RED); }
    },
  };
  const cavesMap = { ...none, name: '절벽 동굴길', about: '안개 낀 바닷가 절벽. 땅굴이 능선 아래를 지나 반대편으로 이어진다', hint: '보병을 굴 입구로 보내면 등불 색이 같은 반대편 입구로 나옵니다. 전차나 포에 맞은 입구는 한동안 막힙니다', ground: cavesGround, place: placeCaves, prepare: pine, trees: PINES, craters: caveHoles, turf: .1, grass: MISTY, caves: true, high: true, lift: cliffLift, most: PEAK5 + .05, sunk: () => -up5, shut: sheer, dug: ways5.dug, deep: ways5.deep, wet: outAtSea, roof: '#7d8580', song: 16,
    bases: [[23, 3], [-23, -3]], front: slant(23, 3), points: points(caveFlags) };
  MAPS.push(cavesMap);
}
{
  const { offMap, hole, homes, twice, turned, still, soft, points, distanceTo } = storyKit, { none, lines, grassAt, BRICK, OLDBRICK, IRON, RUSTY, SOOT, GRAVEL } = frontKit, { heap } = propKit;
  const { block, crates, bags, tents, both, slant, bar, around, evenly, hullShell, pine, PINES, TILED, BOARDS, LIMEWASH, ROPE } = islandKit;

  /* ---------- the wireless cape: a headland with an oil works between two masts ---------- */
  const capeFlags = [['아군 본부', 'base', -21, 21], ['유조차 차고', 'fuel', -24.4, 2], ['남쪽 배관길', 'manpower', -10.6, 10.6], ['펌프장', 'fuel', -1.4, 24], ['북쪽 송신탑', 'victory', -14.6, -14.6], ['중앙 밸브실', 'victory', 0, 0], ['남쪽 송신탑', 'victory', 14.6, 14.6], ['건너편 펌프장', 'fuel', 1.4, -24], ['북쪽 배관길', 'manpower', 10.6, -10.6], ['정유탑', 'fuel', 24.4, -2], ['적 본부', 'base', 21, -21]];
  const WORKS = lines([[-21, 21, -10.6, 10.6], [-10.6, 10.6, 0, 0], [-21, 21, -24.4, 2], [-24.4, 2, -20, -8], [-20, -8, -14.6, -14.6], [-14.6, -14.6, -6, -22], [-6, -22, 1.4, -24], [-14.6, -14.6, -5, -5], [-5, -5, 0, 0], [-21, 21, -9, 25], [-9, 25, -1.4, 24], [-1.4, 24, 6, 21.6], [6, 21.6, 13, 20.6], [13, 20.6, 14.6, 14.6], [-24.4, 2, -12, 2.6], [-12, 2.6, -10.6, 10.6], [-1.4, 24, -2.6, 12], [-2.6, 12, -10.6, 10.6]]);
  const cape = (x, y) => (Math.abs(x + y) * Math.SQRT1_2) - 29.4 + (evenly(x, y, .22, 33) - .5) * 5 + Math.abs(x - y) * .1; // over 0: the sea, at the two ends of the cape
  const PIERS = [[6.4, 20.4, 6.4, 31.6], [20.4, 6.4, 31.6, 6.4]], onPier = (x, y) => { const s = x + y > 0 ? 1 : -1; return distanceTo(PIERS, x * s, y * s) < 1.05; };
  const brine = (x, y) => cape(x, y) > .5 && !onPier(x, y);
  const capeHoles = twice([[-6.4, 6.8, 1.4], [-17, -3.4, 1.4], [-15.8, 24.4, 1.3], [-6.8, -12.4, 1.4], [4.4, 17.6, 1.3], [-27.4, -9, 1.3]]);
  const HEATHER = [[74, 66, 72], [98, 84, 88], [122, 100, 100], [148, 124, 116], [172, 152, 134]], TURF6 = [[72, 84, 70], [94, 106, 80], [118, 128, 92], [144, 150, 112], [170, 172, 138]], PAVED = [[104, 104, 108], [124, 122, 124], [146, 142, 138], [166, 160, 152]], OILY = [[42, 40, 52], [58, 54, 64], [82, 76, 82], [108, 100, 100]], SHINGLE = [[112, 110, 112], [136, 132, 130], [160, 154, 148], [184, 178, 168]], GREYSEA = [[50, 74, 88], [62, 88, 100], [80, 106, 116], [114, 136, 142]];
  const FEET = [[-6.4, -6.2], [-6, 14.6], [-15.4, -8], [-26, -5.4], [-3.4, 17.4], [-18.4, 5.6], [-22.6, -13.4]]; // half of the oil tanks
  const spillOff = (x, y) => Math.min(...FEET.map(([a, b]) => Math.min(Math.hypot(x - a, y - b), Math.hypot(x + a, y + b)))) + (noise(x * 1.1, y * 1.1) - .5) * 1.8;
  function capeTone(x, y, ix, iy, i) {
    const fine = hash(ix, iy), sea = cape(x, y), grain = noise(x * 1.6, y * 1.6);
    if (onPier(x, y) && sea > -2) { kinds[i] = KIND_ROAD; const s = x + y > 0 ? 1 : -1, first = distanceTo([PIERS[0]], x * s, y * s) < 1.05, c = (first ? y : x) * 1.8, q = c - Math.floor(c), off = first ? Math.abs(x * s - 6.4) : Math.abs(y * s - 6.4); return off > .92 ? rampOf(WOOD)[1] : q < .14 ? rampOf(WOOD)[0] : rampOf([140, 124, 108])[clamp(2 + (hash(Math.floor(c), 7) > .55 ? 1 : 0) - (fine > .93 ? 1 : 0), 0, 4)]; }
    if (sea > 0) { kinds[i] = KIND_WATER; return sea < .28 + noise((x - y) * .8, 4) * .5 ? rgb(192, 202, 202) : toneOf(GREYSEA, clamp(.7 - sea * .1 + (noise(x * .6, y * .6) - .5) * .5, 0, .95), ix, iy); }
    const pit = hole(capeHoles, x, y, ix, iy), spill = spillOff(x, y), core = Math.max(Math.abs(x), Math.abs(y)); kinds[i] = KIND_ROAD; if (pit) return pit;
    if (spill < 2.6) return toneOf(OILY, .12 + noise(x * 1.4, y * 1.4) * .5 + (spill > 2.2 ? .3 : 0), ix, iy);
    const hub = Math.hypot(x, y); if (hub < 3.5) return hub > 3.1 ? toneOf([[104, 84, 54], [142, 114, 62], [176, 142, 74], [204, 170, 92]], .4 + grain * .5, ix, iy) : toneOf([[92, 94, 102], [112, 114, 122], [134, 136, 140], [158, 158, 156]], .42 + (grain - .5) * .5 + ((Math.floor(x * 2.5) + Math.floor(y * 2.5)) & 1 ? .12 : 0) - (Math.min(Math.abs(x), Math.abs(y)) < .07 ? .4 : 0), ix, iy); // the steel floor over the valves in the middle
    const way = distanceTo(WORKS, x, y) + (noise(x * 1.1, y * 1.1) - .5) * .6, mast = Math.min(Math.hypot(x - 14.6, y - 14.6), Math.hypot(x + 14.6, y + 14.6));
    if (way < 1.6 || core < 5.6 || mast < 4.2 && mast > 3.7) { const j = Math.min((x + 40) / 2.3 % 1, (y + 40) / 2.3 % 1) < .04, dark = noise(x * .5 + 9, y * .5) > .66; return toneOf(PAVED, .5 + (grain - .5) * .4 + (noise(x * .3, y * .3) - .5) * .4 - (j ? .3 : 0) - (dark ? .24 : 0) + (fine > .97 ? .2 : 0), ix, iy); }
    if (sea > -1.8 + (noise(x, y) - .5)) { kinds[i] = KIND_BANK; return toneOf(SHINGLE, .3 + (grain - .5) * .7 + (hash(Math.floor(x * 5), Math.floor(y * 5)) - .5) * .4 - (sea > -.5 ? .25 : 0), ix, iy); }
    const moor = noise(x * .3 + 7, y * .3) + (noise(x * 1.2, y * 1.2) - .5) * .3;
    if (moor > .56) { kinds[i] = KIND_GRASS; return fine > .985 ? rgb(196, 148, 178) : grassAt(HEATHER, x, y, fine); }
    if (moor > .36) { kinds[i] = KIND_GRASS; return grassAt(TURF6, x, y, fine); }
    kinds[i] = KIND_BANK; return toneOf(SHINGLE, .08 + grain * .5 + (fine - .5) * .25, ix, iy);
  }
  function capeGround(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const c = capeTone(x, y, ix, iy, i), k = Math.floor(clamp((noise(x * .12 + 4, y * .12) + noise(x * .3, y * .3 + 8) * .4 - .7) * 1.6, 0, .4) * 9 + Math.max(0, cape(x, y) + 1) * .45 + bayerAt(ix, iy) * .9) / 9;
    return rgb(lerp(c & 255, 182, Math.min(.5, k)), lerp(c >> 8 & 255, 188, Math.min(.5, k)), lerp(c >> 16 & 255, 194, Math.min(.5, k)));
  }

  /* ---------- the wireless cape: masts, tower, pipes ---------- */
  const TALL = 12;
  COVER_TONES.aerial = [IRON, RUSTY, [206, 96, 74]]; COVER.tough.aerial = 430;
  function aerial(x, y, k) { // the mast. When it falls it lies across its own foot
    const red = [196, 84, 64], white = [224, 220, 210];
    thing('aerial', [x - 3.4, y - 3.4, x + 3.4, y + 3.4], TALL + 1, stage => {
      box(x - .95, y - .95, 0, x + .95, y + .95, .35, CONCRETE6, 3); block(x - .8, y - .8, x + .8, y + .8, 1, 2);
      if (stage) {
        const P = t => [x - 2.6 + t * 5.4, y + 2.4 - t * 5, .3 + Math.sin(t * 5) * .16];
        for (let t = 0; t < 1; t += .1) { const a = P(t), b = P(t + .1), c = Math.floor(t * 5) % 2 ? red : white; for (const w of [-.3, .3]) capsule([a[0] + w, a[1] + w, a[2]], [b[0] + w, b[1] + w, b[2]], .08, .08, () => c, 'solid'); capsule([a[0] - .3, a[1] - .3, a[2]], [b[0] + .3, b[1] + .3, b[2]], .05, .05, () => c, 'solid'); castShadow(a[0], a[1], .2, .5); }
        for (let q = 0; q < 16; q++) sphere(x + (hash(q, k) - .5) * 3, y + (hash(q, k + 1) - .5) * 3, .06, .08 + hash(q, k + 2) * .12, q % 2 ? IRON : CONCRETE6, 'rough'); return;
      }
      const c = z => Math.floor(z / 1.7) % 2 ? white : red, at = (q, z) => { const r = lerp(.85, .16, z / TALL), a = q * 1.571 + .785; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; };
      for (let q = 0; q < 4; q++) { bar(at(q, .3), at(q, TALL), .075, c); for (let z = .4, n = 0; z < TALL - 1; z += 1.15, n++) capsule(at(q + n % 2, z), at(q + 1 - n % 2, z + 1.15), .035, .035, c, 'solid'); }
      for (const [z, w] of [[TALL * .72, 1.5], [TALL * .9, 1]]) { bar([x - w, y + w, z], [x + w, y - w, z], .055, () => IRON); for (const e of [-w, w]) bar([x + e, y - e, z - .3], [x + e, y - e, z + .3], .05, () => LIMEWASH); }
      for (const [a, b] of [[-3, 1.4], [3, -1.4], [1.4, 3], [-1.4, -3]]) { for (let t = 0; t <= 1; t += .006) plot(x + a * t, y + b * t, TALL * .7 * (1 - t), rampOf(IRON)[2]); box(x + a - .16, y + b - .16, 0, x + a + .16, y + b + .16, .3, CONCRETE6, 1); }
    }, { core: [x - .8, y - .8, x + .8, y + .8] });
  }
  const CONCRETE6 = [168, 166, 160];
  function still6(x, y, k) { // the refinery's column with its rings and pipes; its twin over the garages is a tank on legs
    still([x - 2.2, y - 2.2, x + 2.2, y + 2.2], 11.5, () => {
      const drumOf = (r, z0, z1, c) => { for (let a = -.9; a < 2.5; a += .02) for (let z = z0; z <= z1; z += STEP) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(noise(a * 3, z * .6 + k) > .68 ? RUSTY : c)[clamp(Math.round(2 + Math.cos(a - 1.75) * 1.5 - (z * .9 % 1 < .07 ? 1 : 0)), 0, 4)]); for (let u = -r; u <= r; u += .05) for (let v = -r; v <= r; v += .05) if (u * u + v * v <= r * r) plot(x + u, y + v, z1, rampOf(c)[4]); };
      if (k) {
        drumOf(.95, 0, 8.6, [172, 170, 168]); drumOf(.5, 8.6, 9.8, [150, 146, 146]); box(x - 1.3, y - 1.3, 0, x + 1.3, y + 1.3, .5, CONCRETE6, 2);
        for (const z of [2.6, 5, 7.4]) { for (let a = 0; a < 6.283; a += .02) for (let r = .95; r < 1.5; r += .05) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, z, rampOf(IRON)[r > 1.42 ? 1 : 3]); for (let a = -.8; a < 2.4; a += .16) bar([x + Math.cos(a) * 1.46, y + Math.sin(a) * 1.46, z], [x + Math.cos(a) * 1.46, y + Math.sin(a) * 1.46, z + .5], .02, () => IRON); }
        for (let z = 0; z < 8.4; z += .24) capsule([x + .5, y + .98, z], [x + .8, y + .8, z], .03, .03, () => IRON, 'solid'); bar([x - .3, y + 1.15, .4], [x - .3, y + 1.15, 8.8], .1, () => RUSTY); bar([x + 1.2, y - .2, .4], [x + 1.2, y - .2, 6.4], .1, () => [186, 160, 100]); bar([x - .3, y + 1.15, 8.8], [x, y, 9.4], .1, () => RUSTY);
      } else { for (const [a, b] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) { bar([x + a, y + b, 0], [x + a * .8, y + b * .8, 4], .12, () => IRON); } for (const z of [.6, 2.3]) { bar([x - 1.05, y + 1.05, z], [x + .95, y + .95, z + 1.6], .05, () => IRON); bar([x + 1.05, y - 1.05, z], [x + .95, y + .95, z + 1.6], .05, () => IRON); } drumOf(1.35, 4, 6.2, [150, 158, 158]); for (let r = 1.45; r > 0; r -= .04) for (let a = 0; a < 6.283; a += .04) plot(x + Math.cos(a) * r, y + Math.sin(a) * r, 6.2 + (1.45 - r) * .5, rampOf(RUSTY)[a > .8 && a < 2.6 ? 4 : 2]); bar([x, y, 0], [x, y, 4], .14, () => RUSTY); }
      shadowBox(x - 1, y - 1, x + 1, y + 1, k ? 8 : 6); block(x - 1.2, y - 1.2, x + 1.2, y + 1.2, 1, 2);
    });
  }
  function valve(x, y, k) { both(s => still([x * s - 1.3, y * s - 1.3, x * s + 1.3, y * s + 1.3], 2.4, () => { const a = x * s, b = y * s; capsule([a, b, 0], [a, b, 1.1], .42, .34, () => [120, 128, 128], 'solid'); capsule([a, b, .5], [a, b, .62], .52, .52, () => IRON, 'solid'); bar([a, b, 1], [a, b, 1.6], .06, () => IRON); for (let g = 0; g < 6.283; g += .05) { const u = Math.cos(g) * .55, v = Math.sin(g) * .55; capsule([a + u, b + v, 1.6], [a + u, b + v, 1.6], .07, .07, () => k % 2 ? [196, 74, 58] : [206, 166, 74], 'solid'); } for (const g of [.4, 2.5, 4.6]) bar([a, b, 1.6], [a + Math.cos(g) * .5, b + Math.sin(g) * .5, 1.6], .04, () => IRON); castShadow(a, b, .7, .5); block(a - .35, b - .35, a + .35, b + .35, 1, 2); })); }
  function lorry(x, y, turn, k) { both(s => { const a = x * s, b = y * s, L = (u, v) => turn ? [a + v, b + u] : [a + u, b + v], bx = (u0, v0, z0, u1, v1, z1, c) => { const [p, q] = L(u0, v0), [r, t] = L(u1, v1); box(Math.min(p, r), Math.min(q, t), z0, Math.max(p, r), Math.max(q, t), z1, c, k); }; // a tank lorry
    still([a - 3.2, b - 3.2, a + 3.2, b + 3.2], 2.8, () => { bx(-2.1, -.7, .45, 2.1, .7, .65, SOOT); for (const u of [-1.5, -.7, 1.5]) for (const v of [-.72, .72]) sphere(...L(u, v), .38, .36, [54, 52, 58], 'solid'); bx(1.15, -.75, .6, 2.2, .75, 1.65, [104, 116, 92]); bx(1.3, -.6, 1.65, 1.9, .6, 2.05, [104, 116, 92]); capsule([...L(-1.6, 0), 1.25], [...L(.7, 0), 1.25], .66, .66, () => s > 0 ? [150, 152, 140] : [168, 122, 92], 'solid'); for (const u of [-1.2, .3]) bar([...L(u, -.68), 1.3], [...L(u, .68), 1.3], .05, () => IRON); shadowBox(...(turn ? [a - .7, b - 2, a + .7, b + 2] : [a - 2, b - .7, a + 2, b + .7]), 1.6); block(...(turn ? [a - .55, b - 1.8, a + .55, b + 1.8] : [a - 1.8, b - .55, a + 1.8, b + .55]), 1, 2); }); }); }
  function tanker(x, y, k) { // a small coaster at the end of the pier, low in the water
    both(s => { const a = x * s, b = y * s, g = k ? Math.PI / 2 : 0, yaw = g + (s < 0 ? Math.PI : 0); still([a - 5.6, b - 5.6, a + 5.6, b + 5.6], 6, () => { const { P } = hullShell(a, b, yaw, { long: 4.4, wide: 1.5, high: 1.3, lean: 0, c: [92, 82, 84], low: [146, 74, 60], rim: [170, 160, 150], deck: .25 }), H = P(-2.9, 0, 0); box(H[0] - .8, H[1] - .8, 1, H[0] + .8, H[1] + .8, 2.5, LIMEWASH, k); box(H[0] - .95, H[1] - .95, 2.5, H[0] + .95, H[1] + .95, 2.65, RUSTY, k); capsule([...P(-3.4, 0, 0).slice(0, 2), 2.6], [...P(-3.5, 0, 0).slice(0, 2), 3.6], .3, .28, z => z > 3.2 ? DARK : [170, 130, 70], 'solid'); for (const e of [-1, .4, 1.8]) { const [u, v] = P(e, 0, 0); capsule([u, v, 1.1], [u, v, 1.35], .55, .5, () => [120, 116, 116], 'solid'); } const A = P(-1.8, 0, 1.25), B = P(3, 0, 1.25); bar([A[0], A[1], 1.45], [B[0], B[1], 1.45], .07, () => IRON); bar(P(.9, 0, 1), P(.9, 0, 4.2), .06, () => WOOD); for (const e of [-3, -1, 1, 3]) castShadow(...P(e, 0, 0).slice(0, 2), .3, 1.2); }); });
  }
  function pileRow(x0, y0, x1, y1) { still(around(x0, y0, x1, y1, .6), 1.6, () => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.9); for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n); bar([x, y, 0], [x, y, .5 + hash(k, x0) * .5], .13, () => [96, 88, 82]); } }); }
  function placeCape() {
    aerial(17.9, 12.6, 3); aerial(-17.9, -12.6, 9);
    FEET.forEach(([x, y], k) => { frontKit.oilTank(x + .013, y + .017, k); frontKit.oilTank(-x - .013, -y - .017, k + 1); });
    still6(27.4, -3.6, 1); still6(-27.4, 3.6, 0);
    homes([[[-23.2, -3, -19.4, .4], [3.4, 4.6], [frontKit.RUSTY, SLATE], [OLDBRICK, BRICK]], [[-7.4, 26.2, -3.6, 29.6], [3.3, 4.6], [SLATE], [BRICK, PLASTER]], [[-14.6, 15.6, -10.8, 19], [3.4, 3.4], [SLATE, frontKit.RUSTY], [PLASTER]], [[8, 16.2, 11.2, 19.3], [3.2, 3.2], [TILED], [LIMEWASH]], [[-28.2, 9.2, -25, 12.3], [3.4, 4.6], [frontKit.RUSTY], [OLDBRICK]]].map(([r, ...rest]) => [r.map(v => v + .0137), ...rest]));
    both(s => { for (const [a, b, c, d] of [[-1.9, 3.9, -7.6, 3.9], [3.9, 1.9, 3.9, 7.8], [-13.6, 4.8, -13.6, 0], [-2, 9, 3.4, 9], [-17.6, -1.6, -13.4, -1.6], [-19.4, -20.2, -15.4, -20.2], [9.4, 11.4, 9.4, 14.8], [-20.4, 8.4, -15.6, 8.4]]) frontKit.pipes((a + .03) * s, (b + .03) * s, (c + .03) * s, (d + .03) * s);
      pileRow(5.5 * s, 21.6 * s, 5.5 * s, 31.4 * s); pileRow(7.3 * s, 21.6 * s, 7.3 * s, 31.4 * s); pileRow(21.6 * s, 5.5 * s, 31.4 * s, 5.5 * s); pileRow(21.6 * s, 7.3 * s, 31.4 * s, 7.3 * s);
      heap(-17.33 * s, 27.37 * s, 1.1, [76, 72, 80], 3); heap(-9.37 * s, -19.43 * s, .9, [150, 146, 140], 6); });
    valve(-8.9, 3.93, 0); valve(-3.93, -9.1, 1); valve(-9.3, 5.6, 0); valve(-12.4, -10.6, 1);
    lorry(-29.4, .4, true, 1); lorry(-21.4, 5.3, false, 4); tanker(10.4, 29, 1); // two lorries before the garages
    for (const [x, y] of [[-3.7, 14.2], [-13.3, -5.6], [-24.3, -8.3], [-17.2, 13.3], [2.7, 21.3], [-9.3, 21.7]]) frontKit.drums(x + .03, y + .03);
    bags([[-7.6, 1.2, false, 3, 1], [12.4, 12.4, true, 4, 1], [16.8, 17.6, false, 4, 1], [11.4, 16.4 - 1, false, 3, 1], [-8.4, 12.6, true, 4, 1], [-13.4, 8.4, false, 4, 1], [-22, -.2 + 4, true, 3, 1], [-3.6, 21.8, true, 4, 1], [-18.6, -8.4, true, 4, 1], [1.2, 13, true, 4, 1]]);
    crates([[-26.6, -1.6, 1], [-1.2, 27.2, 1.1], [.3, 26.4, .9], [-18.4, 17.6, 1], [15.2, 11.4, .9], [-10.6, -2.4, 1], [7.7, 13.9, .9]]);
    tents([[-27.4, 21.6, -24.4, 24.6], [-22.6, 25.4, -19.6, 28.4]]);
    plant(twice([[-30, 4], [-30.4, 17.6], [-29, 27.6], [-13, 28.8], [-30, -10.6], [-22.4, -18], [-12.4, -22.4], [23.6, 14.8], [-15.6, 2.4], [-6.6, 18.8], [3.4, -29.4]].map(([x, y]) => [x + .07, y + .07])));
  }

  /* ---------- the rule: whoever holds a mast listens in ---------- */
  const RADIO = { every: 40, first: 20, show: 6, reach: 14, pull: .3 }; // seconds between two messages, until the first one after the flag was taken, how long the enemy is seen, how far round the mast; what a standing mast adds to its flag for the computer
  const radio = () => battle.radio ||= { left: [RADIO.first, RADIO.first], owner: [NONE, NONE], until: [0, 0] }; // by mast: seconds to the next message, who holds it, until when its message lasts
  let masts = [];
  const mastOf = n => { const p = POINTS[chart.radio[n]]; return masts.find(t => Math.hypot(middle(t).x - p.x, middle(t).y - p.y) < 8); }, listening = n => { const t = mastOf(n); return !!t && !t.stage; };
  LANDLAW.radio = {
    rule: RADIO,
    reset() { masts = things.filter(t => t.kind === 'aerial'); radio(); },
    step(dt) {
      const r = radio();
      for (const n of [0, 1]) {
        const p = POINTS[chart.radio[n]], t = p.owner !== NONE && p.hold >= 1 && listening(n) ? p.owner : NONE;
        if (t !== r.owner[n]) { r.owner[n] = t; r.left[n] = RADIO.first; r.until[n] = 0; }
        if (t === NONE || (r.left[n] -= dt) > 0) continue;
        r.left[n] = RADIO.every; r.until[n] = battle.time + RADIO.show;
        if (squads.some(s => s.team !== t && s.men.length && !s.riding && Math.hypot(s.x - p.x, s.y - p.y) < RADIO.reach)) { if (t === me) { tell(`${p.name}: 적 무전을 잡았습니다. 근처의 적이 잠시 보입니다`); hear('ready'); } }
      }
    },
    broke(t, stage) { if (t.kind === 'aerial' && stage) { hear('collapse', middle(t).x, middle(t).y); tell('송신탑이 무너졌습니다. 이제 이곳에서는 무전을 들을 수 없습니다'); } },
    eyes(t, look) { const r = radio(); for (const n of [0, 1]) if (r.owner[n] === t && r.until[n] > battle.time) { const p = POINTS[chart.radio[n]]; for (const s of squads) if (s.team !== t && s.men.length && !s.riding && Math.hypot(s.x - p.x, s.y - p.y) < RADIO.reach) look(s.x, s.y, 2); } },
    pull: (t, p) => { const n = chart.radio.indexOf(POINTS.indexOf(p)); return n >= 0 && listening(n) ? RADIO.pull : 0; },
    late(left, top) {
      const r = radio();
      for (const n of [0, 1]) {
        if (!listening(n)) continue; const { x, y } = middle(mastOf(n)), p = project(x, y, TALL + .3), a = Math.round(p.sx) - left, b = Math.round(p.sy) - top; if (a < -60 || b < -60 || a > VW + 60 || b > VH + 160) continue;
        const own = r.owner[n] === me, on = own && r.until[n] > battle.time, c = own ? YELLOW : RED; if (STILL || Math.floor(clock * 1.4 + n) % 2) flat(a - 1, b - 1, 3, 3, r.owner[n] === NONE ? RED : c);
        if (on) for (let k = 0; k < 3; k++) { const w = ((STILL ? 0 : clock * .9) + k / 3) % 1 * 34 + 4; for (let g = -.9; g < .9; g += 2.2 / w) for (const s of [0, Math.PI]) { const u = Math.round(a + Math.cos(g + s) * w), v = Math.round(b + Math.sin(g + s) * w); if (w < 30 || (u + v) % 2) dot(u, v, 1e4, c); } } // waves run out to both sides while a message comes in
        if (own) { const q = project(POINTS[chart.radio[n]].x, POINTS[chart.radio[n]].y, 0), u = Math.round(q.sx) - left - 10, v = Math.round(q.sy) - top + 8; flat(u - 1, v - 1, 22, 4, INK); flat(u, v, Math.round(20 * (on ? (r.until[n] - battle.time) / RADIO.show : clamp(1 - r.left[n] / RADIO.every, 0, 1))), 2, on ? YELLOW : rampOf(IRON)[3]); }
      }
    },
  };
  MAPS.push({ ...none, name: '송신소 곶', about: '안개 낀 곶의 정유소. 양쪽 송신탑을 차지하면 적의 무전을 엿듣는다', hint: '송신탑을 차지하고 있으면 40초마다 근처의 적이 잠시 보입니다. 포탄으로 탑을 무너뜨릴 수 있고, 기름 탱크 옆은 위험합니다', ground: capeGround, place: placeCape, prepare: pine, trees: PINES, craters: capeHoles, turf: .08, grass: TURF6, radio: [4, 6], oil: true, wet: brine, roof: '#7a7a82', song: 14,
    bases: [[-21, 21], [21, -21]], front: slant(-21, 21), points: points(capeFlags) });
}
// Whose story each of the 21 is made for; the cards stand under a heading for each army (mapselect.js).
for (const [army, names] of Object.entries({ allies: ['사과 과수원', '밀밭 참호', '피란민 들판', '망루 능선', '끊어진 철교'], axis: ['폐허가 된 거리', '콘크리트 방벽', '벌목장 숲', '초여름 산길', '포탄 구덩이 늪'], soviet: ['통나무 마을', '역 앞 거리', '전신주 등성이', '수문과 둑', '얼어붙은 부두'], japan: ['갯벌 나루', '계단밭', '조선소', '어시장', '절벽 동굴길', '송신소 곶'] })) for (const name of names) MAPS.find(m => m.name === name).army = army;
// The storm strait: the third battlefield for ships (the others are in seamap.js and icesea.js), and the one rule that is only met there.
//   the race       a fast current runs round the middle, always the same way (`whirl`). With it a ship is much faster, against it slower, so each side is soon at one of the outer straits and late at the other
//   crescents      two long bent rocks between the middle and the race: high enough to hide a cruiser, and gaps on the sides of the harbours
//   adrift         a ship whose engine has failed is carried along by the race
// Turned by half a circle it is the same again, the current too.
{
  const { offMap, still, points } = storyKit, { both, twin, bay, lighthouse, emplacement, rig, harbour, buoy } = seaKit;
  const RACE = 18.6, WIDE = 7.4; // how far from the middle it runs fastest, and how broad it is
  const strength = r => Math.exp(-(((r - RACE) / WIDE) ** 2)), whirl = (x, y) => { const r = Math.hypot(x, y) || 1, k = strength(r); return [-y / r * k, x / r * k]; };
  LANDLAW.whirl = {
    rule: { ride: .5, drift: 1.5 }, // how much faster with it and slower against it at its fastest; units a second that it carries a ship without an engine
    pace: (m, ux, uy) => { const [a, b] = whirl(m.x, m.y); return 1 + (a * ux + b * uy) * LANDLAW.whirl.rule.ride; }, // from stepShip()
    step(dt) {
      for (const m of men) {
        if (!m.ship || !(m.sea.engine > 0)) continue;
        const grid = seaGrid(m.squad.type), [a, b] = whirl(m.x, m.y), k = LANDLAW.whirl.rule.drift * dt;
        if (!grid[cellAt(m.x + a * k, m.y)]) m.x += a * k;
        if (!grid[cellAt(m.x, m.y + b * k)]) m.y += b * k;
      }
    },
  };
  const DEEP = [[22, 44, 58], [28, 56, 70], [36, 70, 82], [50, 88, 98]], SHELF = [[52, 100, 104], [68, 120, 118], [94, 144, 138], [136, 174, 164]], FOAM = [[92, 128, 134], [128, 158, 160], [170, 190, 188], [212, 222, 216]];
  const GRAVEL = [[92, 92, 92], [116, 114, 108], [142, 138, 128], [172, 166, 152]], MOSS = [[54, 66, 52], [70, 84, 58], [92, 102, 68], [120, 124, 84]], STONE = [82, 82, 90], STONE_DARK = [60, 62, 72], HULL = [96, 62, 54], HULL_DARK = [62, 50, 54], DECK = [128, 108, 88];
  const bent = [[-3.3, -13.2, 2.1], [-6.8, -11.6, 2.5], [-9.9, -9.2, 2.7], [-12.2, -6, 2.4], [-13.4, -2.6, 1.9]]; // one crescent, as a row of rounds
  const PEAKS = both(bent), FLATS = both([[-25.6, 8.4, 2.5], [9.8, 28.8, 2.6]]), ISLES = [...PEAKS, ...FLATS], REEFS = both([[-25.4, -16.4, 2.1], [-9.6, -26, 1.9], [-4.6, 17.4, 2]]);
  const RIGS = both([[-29.6, -7.4]]).map(([x, y], k) => ({ x, y, point: k ? 9 : 1 })), LAMPS = [{ x: 9.8, y: 28.8, point: 3 }, { x: -9.8, y: -28.8, point: 7 }], GUNS_ASHORE = [{ x: -25.6, y: 8.4, point: 2 }, { x: 25.6, y: -8.4, point: 8 }];
  const shoreOf = (x, y) => { // below 1: land; up to about 1.7: shallow water
    let near = 9; const rough = twin(x, y, .6, 83) * .5;
    for (const [a, b, r] of ISLES) near = Math.min(near, Math.hypot(x - a, y - b) / r + rough);
    for (const [a, b, r] of REEFS) near = Math.min(near, 1.05 + Math.hypot(x - a, y - b) / r * .8 + rough * .8);
    return Math.min(near, 1 + (44.2 - bay(x, y)) * .32);
  };
  const dry = (x, y) => shoreOf(x, y) < 1, shoal = (x, y) => shoreOf(x, y) < 1.65;
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y), fine = hash(ix, iy);
    if (v < 1) {
      const quay = bay(x, y) > 43; kinds[i] = v < .7 && !quay ? KIND_GRASS : KIND_BANK;
      return v < .7 && !quay ? toneOf(MOSS, .15 + noise(x * 1.2, y * 1.2) * .65 + (fine - .5) * .3, ix, iy) : toneOf(GRAVEL, clamp(.2 + (1 - v) * 1.3 + noise(x * 2.4, y * 2.4) * .4 + (fine - .5) * .25, 0, .99), ix, iy);
    }
    kinds[i] = KIND_WATER;
    const r = Math.hypot(x, y), turn = Math.atan2(y, x), race = strength(r), wave = noise(Math.cos(turn + r * .05) * 9 + 60, Math.sin(turn + r * .05) * 9 + r * 1.5 + 60), surf = v < 1.7 ? (1.7 - v) * .55 : 0; // long threads of foam that follow the race, and surf round every rock
    if (race * .62 + wave * .72 + surf * .3 + (fine - .5) * .1 > 1.04) return toneOf(FOAM, clamp((race * .62 + wave * .72 + surf * .3 - 1.02) * 3.2, 0, .99), ix, iy);
    if (v < 1.14 + (noise(x * 2.6, y * 2.6) - .5) * .3) return toneOf(FOAM, .45 + fine * .5, ix, iy);
    if (v < 1.65) return toneOf(SHELF, clamp(.95 - (v - 1) * 1.25 + (noise(x * 1.5, y * 1.5) - .5) * .5, 0, .99), ix, iy);
    return toneOf(DEEP, clamp(.34 + race * .3 + (wave - .5) * .8 + (noise(x * .8 + y * .5, y * .4 - x * .3) - .5) * .45, 0, .99), ix, iy);
  }
  function ridge(x0, y0, r, seed) { // black needles of rock, sheer towards the race
    still([x0 - r - .5, y0 - r - .5, x0 + r + .5, y0 + r + .5], 8, () => {
      for (let k = 0; k < 46; k++) {
        const a = k * 2.399 + seed, q = Math.sqrt((k + .5) / 46), x = x0 + Math.cos(a) * q * r * .95, y = y0 + Math.sin(a) * q * r * .95, high = (1.1 - q * q * .8) * (2.4 + r * .8) * (.55 + hash(k, seed) * .75), foot = .42 + hash(k, seed + 2) * .4, lean = (hash(k, seed + 3) - .5) * .5;
        capsule([x, y, 0], [x + lean, y + lean * .6, high], foot, foot * .32, z => z > high * .84 ? [138, 140, 142] : z < .5 ? [70, 84, 84] : hash(k, seed + 1) > .6 ? STONE_DARK : STONE, 'rough');
        castShadow(x, y, high, foot);
      }
      for (let a = 0; a < 6.283; a += .16) for (let d = 0; d < r * .8; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  function stranded(x, y, s) { // a freighter that the race has thrown on the reef and broken in two. Ships pass beside her
    still([x - 3.6, y - 2.4, x + 3.6, y + 2.4], 3.4, () => {
      const part = (a0, a1, tilt, lift) => { for (let a = a0; a <= a1; a += .06) { const wide = .82 * Math.sqrt(Math.max(0, 1 - (Math.abs(a) / 3.3) ** 3)); for (let w = -wide; w <= wide; w += .06) { const top = lift + .75 + (a - a0) * tilt + w * .32, X = x + a * s, Y = y + (w + a * .35) * s; for (let z = Math.max(0, top - .9); z <= top; z += .07) plot(X, Y, z, rampOf(z > top - .08 ? DECK : z < .35 ? HULL_DARK : HULL)[clamp(2 + Math.round(w * s * 1.6 + (hash(a * 9 | 0, z * 9 | 0) - .5)), 0, 4)]); } } };
      part(-3.2, -.35, .16, 0); part(.35, 3.2, -.12, .34);
      capsule([x - 1.7 * s, y - .6 * s, 1], [x - 1.5 * s, y - .2 * s, 2.7], .09, .06, () => [104, 96, 92], 'solid'); capsule([x + 1.6 * s, y + .5 * s, 1], [x + 1.9 * s, y + .9 * s, 1.9], .32, .3, z => z > 1.6 ? [74, 66, 68] : [146, 78, 58], 'solid');
      for (let a = -3; a <= 3; a += .4) castShadow(x + a * s, y + a * .35 * s, .8, .6);
    });
  }
  const flags = [['아군 항구', 'base', -26.6, 26.6], ['서쪽 시추탑', 'fuel', -25.8, .8], ['서쪽 해안 포대', 'manpower', -19.6, 8.6], ['남쪽 등대', 'manpower', 4.4, 25.4], ['북쪽 해협', 'victory', -19.4, -19.4], ['가운데 해협', 'victory', 0, 0], ['남쪽 해협', 'victory', 19.4, 19.4],
    ['북쪽 등대', 'manpower', -4.4, -25.4], ['동쪽 해안 포대', 'manpower', 19.6, -8.6], ['동쪽 시추탑', 'fuel', 25.8, -.8], ['적 항구', 'base', 26.6, -26.6]];
  function place() {
    PEAKS.forEach(([x, y, r], k) => ridge(x, y, r, 5 + (k >> 1) * 7));
    for (const p of LAMPS) lighthouse(p.x, p.y);
    for (const p of GUNS_ASHORE) emplacement(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
    stranded(-25.4, -16.4, 1); stranded(25.4, 16.4, -1);
  }
  SEAS.stormsea = { naval: true, mode: 'stormsea', name: '비바람 해협', about: '빠른 물살이 가운데를 감고 도는 거친 바다', hint: '물살을 타면 배가 훨씬 빨라지고, 거스르면 느려집니다. 기관이 멈춘 배는 떠내려갑니다', story: '빠른 물살이 가운데 바다를 한 방향으로 돕니다. 물살을 타면 배가 훨씬 빨라지고, 거스르면 느려집니다. 기관이 멈춘 배는 물살에 떠내려갑니다.',
    ground, place, whirl, flow: (x, y) => dry(x, y) ? [0, 0] : whirl(x, y).map(v => v * 1.6), lane: (x, y) => { const r = Math.hypot(x, y); return [Math.atan2(y, x) * RACE, r]; }, wet: (x, y) => !dry(x, y), dry, shoal, bridge: () => false, streaks: () => ({ list: [] }), craters: [], trees: [0, 1, 2], turf: .03, grass: MOSS.concat([[136, 138, 96]]),
    bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 5], ring: 5.6, sight: 1.15, fuel: 2.4, income: 1.25, drain: .7, calls: ['torpedo', 'wing', 'air', 'smoke', 'scout'], song: 20, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    mines: both([[-3.6, 6.2], [-9.4, 3.2], [1.8, -9], [-15.8, -14.8], [-21.6, -11.8], [-13, 22.4]]) };
}

/* ---------- the atoll: a sea with a tide ---------- */
//   the ring       a round reef with a lagoon inside. Low islets stand on it, coral lies between them, and two deep gates lead in, neither of them towards a harbour
//   the tide       at high water every ship crosses the coral. At low water it falls dry in places: cruisers, battleships and carriers then have to use the gates, and one that is caught on it crawls and scrapes her bottom
// The state of the tide follows from battle.time alone, so there is nothing to save. The overlay of dry coral is only painted, see draw().
const isletKit = (() => { // what this sea and the next two are built with
  const { offMap } = storyKit, { both, twin, bay } = seaKit;
  const FLAGS = names => { const at = [[-26.6, 26.6], [-26.4, .6], [-11.4, 12.6], [-1.6, 26.4], [-19.4, -19.4], [0, 0]]; return (spots = at) => names.map(([name, kind], k) => { const [x, y] = k < 6 ? spots[k] : spots[10 - k].map(v => -v); return [name, kind, x + 0, y + 0]; }); };
  const shoreWith = (isles, reefs, rate, seed) => { // below 1: land; up to about 1.7: shallow water
    const list = [...isles.map(q => [...q, 1]), ...reefs.map(q => [...q, 0])];
    return (x, y) => {
      let near = 9; const rough = twin(x, y, rate, seed) * .5;
      for (const [a, b, r, land] of list) { const d = Math.hypot(x - a, y - b) / r; near = Math.min(near, land ? d + rough : 1.05 + d * .8 + rough * .8); }
      return Math.min(near, 1 + (44.2 - bay(x, y)) * .32);
    };
  };
  const deepTone = (tones, x, y, ix, iy, v = 3) => toneOf(tones, clamp(.68 - Math.min(3, v - 1.7) * .1 + (noise(x * .22 + 9, y * .22) - .5) * .7 + (noise(x * .9, y * .5) - .5) * .25, 0, .99), ix, iy);
  const common = { naval: true, bridge: () => false, streaks: () => ({ list: [] }), flow: () => [0, 0], craters: [], trees: [0, 1, 2], bases: [[-26.6, 26.6], [26.6, -26.6]], front: [-Math.PI / 4, Math.PI * .75], out: [5, 5], ring: 5.6, sight: 1.15, fuel: 2.4, income: 1.25, drain: .7, calls: ['torpedo', 'wing', 'air', 'smoke', 'scout'] };
  return { offMap, both, twin, bay, FLAGS, shoreWith, deepTone, common };
})();
{
  const { still, points } = storyKit, { lighthouse, emplacement, rig, harbour, buoy } = seaKit, { offMap, both, twin, bay, FLAGS, shoreWith, deepTone, common } = isletKit;
  const TIDE = { first: 70, low: 60, high: 60, turns: 10, warn: 14, slow: .42, scrape: 7 }; // seconds until the first ebb, of low and of high water, and of the water going out or coming in; how early it is told; speed of a big ship caught on the coral, and what it costs her a second
  const ALL = TIDE.low + TIDE.high + TIDE.turns * 2;
  const tideAt = t => { const r = TIDE, q = t < r.first ? -1 : (t - r.first) % ALL; return q < 0 ? 1 : q < r.turns ? 1 - q / r.turns : q < r.turns + r.low ? 0 : q < r.turns * 2 + r.low ? (q - r.turns - r.low) / r.turns : 1; }; // 1 high, 0 low
  const tideNow = t => { // is the coral dry, how many seconds until that changes, and how long it lasts in all
    const r = TIDE, turn = r.first + r.turns / 2, dry = r.low + r.turns, q = (t - turn) % ALL;
    return t < turn ? [false, turn - t, turn] : q < dry ? [true, dry - q, dry] : [false, ALL - q, ALL - dry];
  };
  const ebbAt = t => tideNow(t)[0];
  const LAGOON = [[34, 116, 146], [44, 138, 160], [60, 160, 172], [88, 184, 184]], DEEP = [[18, 66, 112], [22, 80, 128], [30, 98, 144], [42, 118, 156]], SHELF = [[70, 178, 172], [98, 200, 184], [138, 218, 194], [180, 230, 204]];
  const SHORE = [[206, 186, 144], [226, 208, 168], [240, 226, 190], [250, 240, 212]], GREEN = [[56, 104, 62], [78, 130, 66], [108, 154, 78], [142, 178, 94]];
  const RING = 14.2, spot = (deg, r = RING) => { const a = deg / 180 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const ISLETS = both([[...spot(103), 2.1], [...spot(135), 2.7], [...spot(167), 2.1]]), FLATS = both([[-26.8, 7.4, 2.3], [7.4, 29.2, 2.4]]);
  const CORAL = both([[...spot(64), 2.2], [...spot(76), 2.4], [...spot(89), 2.4], [...spot(119), 2.4], [...spot(151), 2.4], [...spot(181), 2.4], [...spot(194), 2.4], [...spot(206), 2.2], [-23.6, -11.6, 2], [-11.6, -23.6, 2]]);
  const RIGS = both([[-28.8, -6.2]]).map(([x, y], k) => ({ x, y, point: k ? 9 : 1 })), LAMPS = [{ x: 7.4, y: 29.2, point: 3 }, { x: -7.4, y: -29.2, point: 7 }], GUNS_ASHORE = [{ x: -26.8, y: 7.4, point: 2 }, { x: 26.8, y: -7.4, point: 8 }];
  const shoreOf = shoreWith([...ISLETS, ...FLATS], CORAL, .6, 57), dry = (x, y) => shoreOf(x, y) < 1, shoal = (x, y) => shoreOf(x, y) < 1.7;
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y), fine = hash(ix, iy);
    if (v < 1) {
      const quay = bay(x, y) > 43; kinds[i] = v < .62 && !quay ? KIND_GRASS : KIND_BANK;
      return v < .62 && !quay ? toneOf(GREEN, .2 + noise(x * 1.2, y * 1.2) * .6 + (fine - .5) * .3, ix, iy) : toneOf(SHORE, clamp(.3 + (1 - v) * 1.1 + noise(x * 2.4, y * 2.4) * .3 + (fine - .5) * .25, 0, .99), ix, iy);
    }
    kinds[i] = KIND_WATER;
    if (v < 1.7) return toneOf(SHELF, clamp(1 - (v - 1) * 1.15 + (noise(x * 1.6, y * 1.6) - .5) * .6, 0, .99), ix, iy);
    return Math.hypot(x, y) + twin(x, y, .3, 12) < RING ? deepTone(LAGOON, x, y, ix, iy, v) : deepTone(DEEP, x, y, ix, iy, v);
  }
  function palms(x0, y0, r, seed) {
    still([x0 - r - 1.4, y0 - r - 1.4, x0 + r + 1.4, y0 + r + 1.4], 6, () => {
      for (let k = 0; k < Math.round(r * 2.6); k++) {
        const a = k * 2.399 + seed, d = Math.sqrt((k + .4) / (r * 2.6)) * r * .62, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d, high = 2.5 + hash(k, seed) * 1.5, bx = x + (hash(k, seed + 1) - .5) * 1.3, by = y + (hash(k, seed + 2) - .5) * 1.3;
        capsule([x, y, 0], [(x + bx) / 2, (y + by) / 2, high * .55], .15, .12, () => WOOD, 'solid'); capsule([(x + bx) / 2, (y + by) / 2, high * .55], [bx, by, high], .12, .1, () => WOOD, 'solid');
        for (let n = 0; n < 7; n++) { const g = n * .9 + k, u = Math.cos(g), w = Math.sin(g); capsule([bx, by, high], [bx + u * .7, by + w * .7, high + .28], .13, .16, () => n % 2 ? LEAF_MID : [112, 160, 74], 'solid'); capsule([bx + u * .7, by + w * .7, high + .28], [bx + u * 1.25, by + w * 1.25, high - .25], .15, .05, () => n % 2 ? LEAF_DEEP : LEAF_MID, 'solid'); }
        castShadow(bx, by, high, 1, .8); castShadow(x, y, high * .5, .2);
      }
      for (let a = 0; a < 6.283; a += .16) for (let d = 0; d < r * .8; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  const flags = FLAGS([['아군 항구', 'base'], ['서쪽 유전', 'fuel'], ['서쪽 해안 포대', 'manpower'], ['남쪽 등대', 'manpower'], ['북쪽 물목', 'victory'], ['석호', 'victory'], ['남쪽 물목', 'victory'], ['북쪽 등대', 'manpower'], ['동쪽 해안 포대', 'manpower'], ['동쪽 유전', 'fuel'], ['적 항구', 'base']])([[-26.6, 26.6], [-25.4, -1.4], [-21, 9.4], [2, 25.6], [-18.6, -18.6], [0, 0]]);
  function place() {
    ISLETS.forEach(([x, y, r], k) => palms(x, y, r, 5 + (k >> 1) * 7));
    for (const p of LAMPS) lighthouse(p.x, p.y);
    for (const p of GUNS_ASHORE) emplacement(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
  }

  let above = null, wide = null, ebb = null, high1 = null, sand1 = null; // the ways of big ships at low and at high water, which of the two is in force; for the picture: how high the coral stands at each pixel (0: never dry), and its colour
  const onCoral = (m, there) => m.ship && m.hp > 0 && SHIPS[m.squad.type].deep && (!there || shoal(m.x, m.y)); // there: 0 any big ship, 1 only one that is on it
  const setWays = low => { ebb = low; if (above) deepSea.set(low ? above : wide); };
  LANDLAW.atoll = {
    rule: TIDE,
    lay() { above = wide = high1 = sand1 = null; },
    ways(reef, grow) { above = deepSea.slice(); wide ||= new Uint8Array(NAV * NAV); grow(reef, wide, 3); setWays(battle ? ebbAt(battle.time) : false); }, // from prepareNav() in sea.js, which has just laid the ways of low water
    reset() { setWays(ebbAt(battle.time || 0)); },
    step(dt) {
      const [low, left] = tideNow(battle.time);
      if (!low && left <= TIDE.warn && left + dt > TIDE.warn) tell('곧 썰물입니다. 큰 배는 산호초에서 나오세요');
      if (low !== ebb) {
        setWays(low); tell(low ? '썰물입니다. 큰 배는 산호초를 넘지 못합니다' : '밀물입니다. 모든 배가 산호초를 넘을 수 있습니다');
        for (const m of men) if (onCoral(m, 0)) { m.field = null; if (m.moving && m.goal && deepSea[cellAt(...m.goal)]) m.goal = freeNear(...m.goal, deepSea); }
      }
      if (!low) return;
      for (const m of men) if (onCoral(m, 1)) {
        if (Math.abs(m.sea.v) > .15) { wound(m, TIDE.scrape * dt, null); m.squad.hitAgo = Math.min(m.squad.hitAgo, 1); if (m.hp <= 0) { m.sea.last = 'under'; kill(m); } }
        else if (robots[m.team] && !m.moving) sendTo(m.squad, ...freeNear(m.x, m.y, deepSea), m.squad.face);
      }
    },
    pace: m => ebb && onCoral(m, 1) ? TIDE.slow : 1,
    draw(left, top) { // the coral that has fallen dry
      const lev = tideAt(battle.time); if (lev >= 1) return;
      if (!high1) paintCoral();
      const rim = 12 + lev * 243, { shade } = map;
      for (let y = 0; y < VH; y++) for (let x = 0, i = (y + top) * MAP_W + left, s = y * VW; x < VW; x++, i++, s++) { const h = high1[i]; if (h && h > rim && vz[s] === groundZ[i]) view[s] = h - rim < 9 ? FOAM_RIM : shade[i] ? DARK_SAND[sand1[i]] : SAND_TONE[sand1[i]]; }
    },
    late(left, top) { // under the middle flag: how long the water stays as it is
      if (!battle.time) return;
      const [dryNow, rest, whole] = tideNow(battle.time), p = project(0, 0, 0), x = Math.round(p.sx) - left - 15, y = Math.round(p.sy) - top + 9;
      flat(x - 1, y - 1, 32, 5, INK); flat(x, y, Math.ceil(30 * rest / whole), 3, dryNow ? SAND_TONE[2] : SEA_TONE);
    },
  };
  const SAND_TONE = [[164, 140, 112], [196, 170, 132], [222, 196, 152], [206, 128, 118]].map(c => rgb(...c)), DARK_SAND = [[104, 92, 88], [124, 110, 98], [142, 128, 110], [130, 86, 88]].map(c => rgb(...c)), FOAM_RIM = rgb(222, 240, 226), SEA_TONE = rgb(98, 200, 196);
  function paintCoral() {
    high1 = new Uint8Array(MAP_W * MAP_H); sand1 = new Uint8Array(MAP_W * MAP_H);
    for (const [a, b, r] of [...ISLETS, ...CORAL]) { // only round the reefs
      const g = project(a, b, 0), w = Math.ceil(r * 2.4 * S * 1.05), h = Math.ceil(r * 2.4 * S * SIN * 1.05), cx = Math.round(g.sx), cy = Math.round(g.sy);
      for (let iy = Math.max(0, cy - h); iy < Math.min(MAP_H, cy + h); iy++) for (let ix = Math.max(0, cx - w); ix < Math.min(MAP_W, cx + w); ix++) {
        const i = iy * MAP_W + ix; if (high1[i] || map.kinds[i] !== KIND_WATER) continue;
        const p = unproject(ix + .5, iy + .5), v = shoreOf(p.x, p.y), rough = noise(p.x * 1.5, p.y * 1.5); if (v > 1.62) continue;
        const up = (1.62 - v) / .62 * .62 + (noise(p.x * 1.1 + 7, p.y * 1.1) - .5) * 1.5 + (rough - .5) * .5; if (up <= .1) continue; // in patches, with runs of shallow water between them that small ships still use
        high1[i] = clamp(Math.round(up * 250), 14, 250); sand1[i] = hash(ix >> 1, iy) > .93 ? 3 : clamp(Math.floor(up * 3 + (hash(ix, iy) - .5) * .8), 0, 2);
      }
    }
  }
  SEAS.atoll = { ...common, mode: 'atoll', name: '산호 환초', about: '썰물이 되면 산호초가 드러나 큰 배의 길이 막히는 바다', hint: '밀물에는 모든 배가 산호초를 넘고, 썰물에는 큰 배가 북쪽과 남쪽 물목으로만 드나듭니다', story: '산호초가 석호를 둥글게 에워싼 바다입니다. 밀물에는 모든 배가 산호초를 넘지만, 썰물이 되면 순양함과 전함, 항공모함은 북쪽과 남쪽 물목으로만 드나듭니다. 가운데 막대를 보고 물때를 맞추세요.',
    ground, place, atoll: true, wet: (x, y) => !dry(x, y), dry, shoal, turf: .1, grass: GREEN.concat([[176, 190, 112]]), song: 34, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    mines: both([[-21.6, -14.4], [-14.4, -21.6], [-24.6, -21.8], [-17.8, 16.8], [-20.6, 2.6]]) };
}

/* ---------- the fire islands: two volcanoes in a maze of rocks ---------- */
//   narrow water   small islands everywhere: nobody sees far, big ships have few ways, and whoever waits behind a rock with torpedoes has the first shot
//   eruptions      the two mountains break out in turn. Glowing rocks fall into the sea round the one that does and hit either side; where they will fall is marked before
// battle.volcano is what belongs to the match: when the next one is due, which mountain, what is still to be thrown.
{
  const { still, points } = storyKit, { lighthouse, emplacement, rig, harbour, buoy } = seaKit, { offMap, both, bay, FLAGS, shoreWith, deepTone, common } = isletKit;
  const FIRE = { first: 55, every: [46, 60], warn: 5, rocks: 11, gap: .42, near: 5.6, far: 13.5, fall: 3.4, damage: 88 }; // seconds; how many rocks, and how long between two; how far from the crater they fall; seconds in the air; damage of a heavy shell
  const DEEP = [[24, 48, 78], [30, 60, 92], [40, 76, 108], [54, 94, 122]], SHELF = [[56, 104, 116], [74, 126, 130], [102, 150, 144], [138, 176, 160]], ASH = [[58, 52, 58], [76, 68, 70], [96, 86, 84], [120, 108, 100]], SCRUB = [[66, 80, 54], [86, 102, 60], [112, 124, 72], [140, 148, 90]];
  const BASALT = [78, 70, 76], BASALT_DARK = [56, 50, 60], LAVA = [240, 122, 44], LAVA_HOT = [255, 204, 92];
  const PEAKS = both([[-9.6, -9.6, 5]]), ROCKS = both([[-17.2, -.6, 2.3], [-.6, -17.2, 2.3], [-5.2, 8.4, 2.1], [-25.4, -13.2, 2.1], [-13.2, -25.4, 2.1]]), FLATS = both([[-27.6, 9.4, 2.4], [9.4, 29.4, 2.4]]);
  const REEFS = both([[-12.6, 4.6, 1.8], [-22.2, -5.4, 1.7], [-5.4, -22.2, 1.7], [-1.8, 13.6, 1.7]]);
  const RIGS = both([[-29.4, -3.6]]).map(([x, y], k) => ({ x, y, point: k ? 9 : 1 })), LAMPS = [{ x: 9.4, y: 29.4, point: 3 }, { x: -9.4, y: -29.4, point: 7 }], GUNS_ASHORE = [{ x: -27.6, y: 9.4, point: 2 }, { x: 27.6, y: -9.4, point: 8 }];
  const shoreOf = shoreWith([...PEAKS, ...ROCKS, ...FLATS], REEFS, .6, 91), dry = (x, y) => shoreOf(x, y) < 1, shoal = (x, y) => shoreOf(x, y) < 1.6;
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y), fine = hash(ix, iy);
    if (v < 1) {
      const quay = bay(x, y) > 43, green = v < .72 && !quay && !PEAKS.some(([a, b, r]) => Math.hypot(x - a, y - b) < r * 1.3); kinds[i] = green ? KIND_GRASS : KIND_BANK;
      return green ? toneOf(SCRUB, .15 + noise(x * 1.2, y * 1.2) * .65 + (fine - .5) * .3, ix, iy) : toneOf(ASH, clamp(.2 + (1 - v) * .8 + noise(x * 2.4, y * 2.4) * .5 + (fine - .5) * .25, 0, .99), ix, iy);
    }
    kinds[i] = KIND_WATER;
    return v < 1.6 ? toneOf(SHELF, clamp(.95 - (v - 1) * 1.3 + (noise(x * 1.4, y * 1.4) - .5) * .5, 0, .99), ix, iy) : deepTone(DEEP, x, y, ix, iy, v);
  }
  const slope = (d, r) => d < r * .2 ? 5.4 - (r * .2 - d) * 1.6 : 5.4 * (1 - (d - r * .2) / (r * .82)) ** 1.25; // a cone with a hollow at the top
  function volcano(x0, y0, r, seed) {
    const streams = [1.9, 3.6, 5.4].map(a => a + hash(seed, 3) * .4), tones = [BASALT_DARK, BASALT, [100, 90, 90], [122, 110, 104]].map(c => rampOf(c));
    still([x0 - r - .6, y0 - r - .6, x0 + r + .6, y0 + r + .6], 8, () => {
      for (let y = -r; y <= r; y += .05) for (let x = -r; x <= r; x += .05) {
        const d = Math.hypot(x, y), X = x0 + x, Y = y0 + y; if (d > r || shoreOf(X, Y) > 1.02) continue;
        const a = Math.atan2(y, x), rib = (noise(Math.cos(a) * 4 + 30, Math.sin(a) * 4 + d * .25 + 30) - .5) * 1.1, high = Math.max(0, slope(d, r) + rib * Math.min(1, (r - d) * .6)); if (high < .06) continue;
        const run = streams.some(q => Math.abs(turnBy(q + Math.sin(d * 1.7 + q) * .13, a)) < .07 + .1 / (d + .4)) && d > r * .17 && d < r * .86, pit = d < r * .16, lit = clamp(Math.round(2 + Math.cos(a - 3.9) * 1.3 + rib * 1.5 + (hash(X * 9 | 0, Y * 9 | 0) - .5) * .7), 0, 4);
        for (let z = Math.max(0, high - .5); z <= high; z += .08) plot(X, Y, z, pit ? rgb(...(hash(X * 7 | 0, Y * 7 | 0) > .5 ? LAVA_HOT : LAVA)) : run && z > high - .1 ? rgb(...(hash(X * 6 | 0, Y * 6 | 0) > .72 ? LAVA_HOT : LAVA)) : tones[clamp(Math.floor(noise(X * .9, Y * .9) * 4), 0, 3)][lit]);
      }
      for (let y = -r; y <= r; y += .4) for (let x = -r; x <= r; x += .4) { const z = slope(Math.hypot(x, y), r); if (z > .3) castShadow(x0 + x, y0 + y, z, .4); }
      for (let a = 0; a < 6.283; a += .1) for (let d = 0; d < r * .85; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  function stack(x0, y0, r, seed) { // columns of basalt
    still([x0 - r - .6, y0 - r - .6, x0 + r + .6, y0 + r + .6], 7, () => {
      for (let k = 0; k < 40; k++) {
        const a = k * 2.399 + seed, q = Math.sqrt((k + .5) / 40), x = x0 + Math.cos(a) * q * r * .9, y = y0 + Math.sin(a) * q * r * .9, high = (1.15 - q * q * .8) * 3.4 * (.6 + hash(k, seed) * .6);
        capsule([x, y, 0], [x, y, high], .42, .4, z => z > high - .12 ? [134, 124, 116] : hash(k, seed + 1) > .5 ? BASALT_DARK : BASALT, 'solid'); castShadow(x, y, high, .45);
        if (high > 2.2 && hash(k, seed + 2) > .5) sphere(x, y, high + .2, .5, hash(k, 4) > .5 ? LEAF_MID : LEAF_DEEP, 'rough');
      }
      for (let a = 0; a < 6.283; a += .16) for (let d = 0; d < r * .8; d += .4) block(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2);
    });
  }
  const flags = FLAGS([['아군 항구', 'base'], ['서쪽 유전', 'fuel'], ['서쪽 해안 포대', 'manpower'], ['남쪽 등대', 'manpower'], ['북쪽 뱃길', 'victory'], ['두 화산 사이', 'victory'], ['남쪽 뱃길', 'victory'], ['북쪽 등대', 'manpower'], ['동쪽 해안 포대', 'manpower'], ['동쪽 유전', 'fuel'], ['적 항구', 'base']])([[-26.6, 26.6], [-25.2, .8], [-21.4, 10.6], [3.4, 25.8], [-19.6, -19.6], [0, 0]]);
  function place() {
    PEAKS.forEach(([x, y, r], k) => volcano(x, y, r, 5 + k));
    ROCKS.forEach(([x, y, r], k) => stack(x, y, r, 5 + (k >> 1) * 7));
    for (const p of LAMPS) lighthouse(p.x, p.y);
    for (const p of GUNS_ASHORE) emplacement(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
  }
  const fires = () => battle.volcano ||= { next: FIRE.first, who: Math.random() < .5 ? 0 : 1, left: 0, told: false };
  const NOBODY = 2; // whose the rocks are: they hit both sides
  LANDLAW.volcano = {
    rule: FIRE,
    step(dt) {
      const q = fires(), [cx, cy] = PEAKS[q.who];
      q.next -= dt;
      if (!q.told && q.next < FIRE.warn) { q.told = true; hear('collapse', cx, cy, { loud: 1.2 }); shakeFrom(cx, cy, .6); tell(`${q.who ? '남쪽' : '북쪽'} 화산이 터집니다. 주변에서 물러나세요`); }
      if (q.next > 0) return;
      if (!q.left) { q.left = FIRE.rocks; blasts.push({ x: cx, y: cy, age: 0, seed: 9, size: 2.4, high: 5.6 }); hear('blast', cx, cy, { loud: 1.5 }); shakeFrom(cx, cy, 1); }
      const a = Math.random() * 6.283, r = FIRE.near + Math.sqrt(Math.random()) * (FIRE.far - FIRE.near), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (edgeOf(x, y) < .95) {
        sea().shells.push({ x0: cx, y0: cy, z0: 5.4, x, y, age: 0, flight: FIRE.fall, high: 7, size: 2, damage: FIRE.damage, team: NOBODY, by: null });
        for (const m of ships()) { // whoever sails by the computer tries to get out from under it
          if (m.hp <= 0 || !robots[m.team] && !battle.watch || diving(m) || gapToHull(m, x, y) > 1.6 || Math.random() > .6) continue;
          m.sea.evade = { yaw: m.yaw + clamp(turnBy(m.yaw, Math.atan2(m.y - y, m.x - x)), -1.2, 1.2), until: battle.time + FIRE.fall * .8 };
        }
      }
      if (--q.left > 0) q.next = FIRE.gap;
      else { q.next = FIRE.every[0] + Math.random() * (FIRE.every[1] - FIRE.every[0]); q.who = 1 - q.who; q.told = false; }
    },
    draw(left, top) { // where a rock will fall: a ring that closes
      for (const b of sea().shells) if (b.team === NOBODY && b.age >= 0) { const r = .5 + 1.5 * (1 - b.age / b.flight); for (let k = 0; k < 6.283; k += .24 / r) groundDot(b.x + Math.cos(k) * r, b.y + Math.sin(k) * r, RED, left, top); }
    },
    late(left, top) {
      const q = battle.volcano; PEAKS.forEach(([x, y], k) => { const now = q && q.who === k && (q.left > 0 || q.next < FIRE.warn); plume(x, y, 5.2, now ? 2.6 : 1.1, true, 21 + k * 6, left, top); });
    },
  };
  SEAS.fireisles = { ...common, mode: 'fireisles', name: '화산 군도', about: '두 화산이 번갈아 터지는 좁고 복잡한 바다', hint: '화산이 터지면 주변 바다에 불덩이가 떨어집니다. 빨간 원에서 벗어나세요', story: '바위섬이 빽빽해 멀리 보이지 않고 길이 좁습니다. 섬 뒤에 숨어 어뢰를 쏘기 좋습니다. 두 화산이 번갈아 터지면 주변 바다에 불덩이가 떨어지니 빨간 원에서 벗어나세요.',
    ground, place, volcano: true, wet: (x, y) => !dry(x, y), dry, shoal, turf: .05, grass: SCRUB.concat([[156, 158, 104]]), song: 35, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: GUNS_ASHORE,
    mines: both([[-22.4, -22.8], [-16.6, -17.6], [-9.2, 13.2], [-21.8, 4.4]]) };
}

/* ---------- the oil field in the fog: open water ---------- */
//   nothing to hide behind but the banks of fog, four of them, that drift across: long guns and planes rule while the air is clear
//   four oil rigs  twice the fuel of the other seas, so the big ships come early, and a rig that blows up costs more
{
  const { still, points } = storyKit, { lighthouse, rig, harbour, buoy } = seaKit, { offMap, both, bay, FLAGS, shoreWith, deepTone, common } = isletKit;
  const DEEP = [[34, 58, 68], [42, 70, 80], [54, 86, 94], [70, 104, 110]], SHELF = [[74, 112, 114], [92, 130, 128], [118, 152, 144], [148, 176, 162]], SLATE = [[84, 86, 90], [106, 108, 108], [132, 132, 128], [160, 158, 150]], HEATH = [[74, 84, 62], [94, 104, 72], [118, 126, 84], [146, 150, 102]];
  const FLATS = both([[8.6, 29.8, 2.3]]), RIGS = [...both([[-28.4, -4.4]]).map(([x, y], k) => ({ x, y, point: k ? 9 : 1 })), ...both([[-15.6, 13.2]]).map(([x, y], k) => ({ x, y, point: k ? 8 : 2 }))], LAMPS = [{ x: 8.6, y: 29.8, point: 3 }, { x: -8.6, y: -29.8, point: 7 }];
  const shoreOf = shoreWith(FLATS, [], .6, 23), dry = (x, y) => shoreOf(x, y) < 1;
  function ground(x, y, ix, iy, i) {
    if (offMap(x, y, ix, iy)) return 0;
    const v = shoreOf(x, y), fine = hash(ix, iy);
    if (v < 1) { const quay = bay(x, y) > 43, green = v < .7 && !quay; kinds[i] = green ? KIND_GRASS : KIND_BANK; return green ? toneOf(HEATH, .15 + noise(x * 1.2, y * 1.2) * .65 + (fine - .5) * .3, ix, iy) : toneOf(SLATE, clamp(.2 + (1 - v) * 1.2 + noise(x * 2.4, y * 2.4) * .4 + (fine - .5) * .25, 0, .99), ix, iy); }
    kinds[i] = KIND_WATER;
    if (v < 1.5) return toneOf(SHELF, clamp(.9 - (v - 1) * 1.6 + (noise(x * 1.4, y * 1.4) - .5) * .5, 0, .99), ix, iy);
    const u = (x + y) * .7071, w = (y - x) * .7071, swell = Math.sin(w * .85 + noise(u * .09 + 20, w * .07 + 20) * 5) * .5 + .5; // long swells that roll from one harbour to the other
    return toneOf(DEEP, clamp(.22 + swell * swell * .3 + (noise(x * .2 + 9, y * .2) - .5) * .5 + (noise(x * 1.2, y * .7) - .5) * .25, 0, .99), ix, iy);
  }
  const flags = FLAGS([['아군 항구', 'base'], ['서쪽 시추탑', 'fuel'], ['남서쪽 시추탑', 'fuel'], ['남쪽 등대', 'manpower'], ['북쪽 바다', 'victory'], ['가운데 바다', 'victory'], ['남쪽 바다', 'victory'], ['북쪽 등대', 'manpower'], ['북동쪽 시추탑', 'fuel'], ['동쪽 시추탑', 'fuel'], ['적 항구', 'base']])([[-26.6, 26.6], [-24.4, 1.6], [-9.8, 14.6], [2.8, 26.4], [-18.6, -18.6], [0, 0]]);
  function place() {
    for (const p of LAMPS) lighthouse(p.x, p.y);
    RIGS.forEach((p, k) => rig(p.x, p.y, 40 + k * 7));
    harbour(0); harbour(1);
    for (const [, kind, x, y] of flags) if (kind !== 'base') buoy(x, y);
  }
  SEAS.oilsea = { ...common, mode: 'oilsea', name: '안개 유전', about: '숨을 섬이 없고 안개만 떠다니는 넓은 유전 바다', hint: '시추탑이 넷이라 연료가 빨리 모입니다. 숨을 곳은 떠다니는 안개뿐입니다', story: '섬 하나 없이 트인 바다입니다. 시추탑이 넷이라 연료가 빨리 모이고 큰 배가 일찍 나옵니다. 숨을 곳은 떠다니는 안개뿐이니, 안개가 걷히기 전에 자리를 잡으세요.',
    ground, place, wet: (x, y) => !dry(x, y), dry, shoal: () => false, turf: .05, grass: HEATH.concat([[160, 160, 116]]), song: 36, points: points(flags), rigs: RIGS, lamps: LAMPS, forts: [], banks: [[-15, -5, 1], [15, 5, -1], [-3, -20, 1], [3, 20, -1]],
    mines: both([[-13.4, -19.8], [-21.6, -13.2], [-6.2, 5.4]]) };
}
