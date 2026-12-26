// The avenue of the dead: a map of the zombie defence where all of them come from one side, down a wide street through a ruined city, and several times as many as elsewhere.
//   the street     about 27 wide, closed by houses on both sides. It runs from the triumphal arch (upper left on the screen, x -28) to the river behind the shelter (x 30)
//   two lines      sandbags right across it: the outer one with three gates, the inner one with two. When the outer one falls the fight goes on at the inner one
//   the shelter    what has to be held stands at the far end, not in the middle of the map: see chart.core in zombie.js
// Houses on the far side of the street may be tall. On the near side everything is low, or it would stand in front of the dead.
// Its own rule, the great surges, is in zombiesurge.js.
'use strict';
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
    crowd: 600, stream: 380, bodies: 320, pierce: .6, burn: 2, eases: [3, 1, 1, 1], press: [2.4, .016, .00001], ebbs: { rise: 90, ebb: 0, low: 1, high: 1, calm: 1 }, frail: .75, mix: .5, toll: 2.5, pay: .13, prize: 1, grow: [4.8, 5.6, 6.8, 5.7],
    first: [2.8, 2], second: [2.8, -2.2], ground: avenueGround, place: placeAvenue, craters, trees: [0, 1, 2], turf: 0, grass: DUST, leafTones: [[96, 90, 88], [130, 124, 118], [70, 64, 66]],
    wet: x => x > QUAY + .6, shut: (x, y) => Math.abs(y) > HALFWAY || x > QUAY - .4, bases: [[17.4, 3.6], [-31, 0]], front: [Math.PI, 0], post: [HALFWAY, HALFWAY], gate: GATE, gates, pads, graves, bosses: ['giant', 'tiger', 'general'], points: rim(17.4, 3.6),
    march(o) { // in lanes, so that they fill the whole street: only near the wall does each make for a gate
      if (o.x > OUTER - 9 || navAt(o.x + .8, o.y) || navAt(o.x + 1.6, o.y) || navAt(o.x + 2.6, o.y)) return null;
      return [1, 0];
    } };
})());
