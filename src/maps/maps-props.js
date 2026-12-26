// What stands on the battlefields of the conquest campaign (maps-campaign.js, maps-oilfields.js): hangars, aeroplanes, derricks, wagons, masts, huts of a training camp, and the way a trench is dug.
// Aeroplanes and derricks are full of fuel (oil: true), so a shell tears them open like the tanks of the oil depot, see terrain-more.js.
// Everything is drawn once when the battlefield is; a function here puts one thing at (x, y), the maps put its twin at (-x, -y).
'use strict';
const propKit = {}; // what the maps build with, beside mapKit and frontKit
Object.assign(COVER_TONES, { plane: [[132, 142, 128], [92, 98, 92], DARK], derrick: [[92, 76, 60], [62, 58, 62], DARK], snowbank: [[222, 230, 240], [192, 204, 222]] });
Object.assign(COVER.tough, { snowbank: 130 });
{
  const { still, soft, turned } = mapKit, { IRON, RUSTY, SOOT, BRICK } = frontKit;
  const SHEET = [150, 160, 150], TIN = [118, 132, 136], GLASS = [126, 170, 190], BEAM = [104, 84, 64], SNOWY = [222, 230, 240];
  const iron = () => IRON, wood = () => WOOD, soot = () => SOOT;
  const bar = (a, b, r, c) => { capsule(a, b, r, r, c, 'solid'); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .5); for (let k = 0; k <= n; k++) castShadow(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n), r + .06); };

  /* ---------- the airfield ---------- */
  function hangarShape([x0, y0, x1, y1], high, c, hurt, snowed) { // a round roof of sheet iron from side to side, the doors in front
    const cx = (x0 + x1) / 2, half = (x1 - x0) / 2, top = x => high * (.32 + .68 * Math.sqrt(Math.max(0, 1 - ((x - cx) / half) ** 2)));
    for (let x = x0; x <= x1; x += .035) for (let y = y0; y <= y1; y += .04) {
      const t = (x - cx) / half, rib = Math.abs((y - y0) % 1.3) < .07, gone = hurt && holed(x, y);
      if (gone) { plot(x, y, top(x) * .55, rampOf(DARK)[noise(x, y) > .5 ? 1 : 0]); continue; }
      const white = snowed && Math.abs(t) < .72 + (noise(x * 1.2, y * 1.2) - .5) * .5;
      plot(x, y, top(x), rampOf(white ? SNOWY : c)[clamp((t < -.5 ? 2 : t < .25 ? 4 : t < .7 ? 3 : 2) - (rib && !white ? 1 : 0) - (noise(x * 1.1, y * 1.1 + 5) > .72 ? 1 : 0), 0, 4)]);
    }
    for (let y = y0; y <= y1; y += STEP) for (let z = 0; z <= high * .32; z += STEP) plot(x1, y, z, rampOf(c)[clamp((y * 3.1 % 1 + 1) % 1 < .16 ? 1 : 2, 0, 4)]);
    for (let x = x0; x <= x1; x += STEP) for (let z = 0; z <= top(x); z += STEP) { // the front: two sliding doors stand half open
      const t = Math.abs(x - cx) / half, lintel = high * .62, open = t < .5 && z < lintel;
      if (hurt && z > .6 && noise(x * .8 + 7, z * .8) > .62) continue;
      plot(x, y1, z, open ? rampOf(DARK)[z < .3 ? 2 : 1] : rampOf(z < lintel && t < .86 ? TIN : c)[clamp((z > lintel - .12 && z < lintel ? 1 : 3) - ((x * 2.4 % 1 + 1) % 1 < .12 ? 1 : 0), 0, 4)]);
    }
    const n = Math.max(2, Math.floor((x1 - x0) / 1.7)); for (const k of [0, n - 1]) opening('y', lerp(x0, x1, (k + .5) / n), y1, 1.1, 1.9, .34); // where garrison.js puts the men
    opening('x', (y0 + y1) / 2, x1, .8, 1.35, .5);
    for (let u = x0; u <= x1; u += .4) for (let v = y0; v <= y1; v += .4) for (let z = .2; z <= top(u); z += .5) castShadow(u, v, z, .45);
    block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
  }
  function hangars(list, { snowed = false, c = SHEET } = {}) { // [rect, [height, height of its twin]]
    for (const [rect, tall] of list) [rect, turned(rect)].forEach((r, k) => building(r, tall[k] + 1, 900, stage => stage < 2 ? hangarShape(r, tall[k], c, stage === 1, snowed) : ruin(...r, TIN, r[0] + 50, .5, 90), '격납고'));
  }
  function towers(list, { snowed = false } = {}) { // the control tower: a room of glass on a house. [rect, [height, height of its twin]]
    for (const [rect, tall] of list) [rect, turned(rect)].forEach((r, k) => {
      const [x0, y0, x1, y1] = r, z1 = tall[k];
      building(r, z1 + 3, 800, stage => {
        if (stage > 1) return ruin(...r, PLASTER, x0 + 50, .5, 80);
        const hurt = stage === 1, top = a => hurt ? z1 - Math.max(0, noise(a * .7 + x0, 7) - .5) * z1 : z1;
        for (let a = x0; a <= x1; a += STEP) for (let z = 0, h = top(a); z <= h; z += STEP) plot(a, y1, z, masonry(a, z, 3, PLASTER));
        for (let a = y0; a <= y1; a += STEP) for (let z = 0, h = top(a + 40); z <= h; z += STEP) plot(x1, a, z, masonry(a, z, 2, PLASTER));
        for (let x = x0; x <= x1; x += .04) for (let y = y0; y <= y1; y += .04) plot(x, y, z1, rampOf(hurt && holed(x, y) ? DARK : snowed ? SNOWY : [150, 146, 138])[Math.min(x - x0, x1 - x, y - y0, y1 - y) < .2 ? 4 : 3]);
        const n = Math.max(2, Math.floor((x1 - x0) / 1.7)); for (let q = 0; q < n; q++) { const cx = lerp(x0, x1, (q + .5) / n); opening('y', cx, y1, q === n >> 1 ? 0 : 1.2, 2.3, .38); if (z1 > 4) opening('y', cx, y1, 3.4, 4.3, .34); } opening('x', (y0 + y1) / 2, x1, 1.2, 2.3, .38);
        if (!hurt) {
          const a0 = x0 + .6, b0 = y0 + .6, a1 = x1 - .6, b1 = y1 - .6, pane = (a, z) => rampOf(z < z1 + .35 || z > z1 + 1.5 || (a * 1.6 % 1 + 1) % 1 < .14 ? IRON : GLASS);
          for (let z = z1; z <= z1 + 1.7; z += STEP) { for (let a = a0; a <= a1; a += STEP) plot(a, b1, z, pane(a, z)[(a + z) * .8 % 1 < .2 ? 4 : 3]); for (let a = b0; a <= b1; a += STEP) plot(a1, a, z, pane(a, z)[2]); }
          for (let x = a0 - .25; x <= a1 + .25; x += .04) for (let y = b0 - .25; y <= b1 + .25; y += .04) plot(x, y, z1 + 1.75, rampOf(snowed ? SNOWY : SLATE)[3]);
          bar([a0 + .3, b0 + .3, z1 + 1.7], [a0 + .3, b0 + .3, z1 + 3], .05, iron); capsule([a0 + .3, b0 + .4, z1 + 2.8], [a0 + .3, b0 + 1.3, z1 + 2.7], .16, .09, () => [206, 96, 60], 'solid'); // the wind sock
        }
        shadowBox(x0, y0, x1, y1, z1 + (hurt ? 0 : 1.5)); block(x0 - .3, y0 - .3, x1 + .3, y1 + .3, 2);
      }, '관제탑');
    });
  }
  function plane(x, y, yaw, k = 0) { // a fighter with full tanks; yaw: where its nose points
    const c = [[126, 138, 112], [138, 146, 146], [150, 140, 108]][k % 3], cos = Math.cos(yaw), sin = Math.sin(yaw), P = (a, b, z) => [x + cos * a - sin * b, y + sin * a + cos * b, z];
    const sheet = (a0, a1, b0, b1, z, tilt = 0, sweep = 0) => { for (let b = b0; b <= b1; b += .035) { const s = Math.abs(b), from = a0 + s * sweep, to = a1 - s * sweep; for (let a = from; a <= to; a += .035) { const [u, v] = P(a, b); plot(u, v, z + s * tilt, rampOf(c)[a < from + .12 ? 1 : a > to - .14 ? 4 : s > 1.45 && s < 2.05 && a > -.05 && a < .7 ? (Math.hypot(s - 1.75, a - .32) < .15 ? 1 : Math.hypot(s - 1.75, a - .32) < .3 ? 4 : 3) : 3]); } } };
    thing('plane', [x - 3, y - 3, x + 3, y + 3], 2.2, stage => {
      if (stage) { // ribs and a black patch
        for (let q = 0; q < 24; q++) { const [u, v] = P((hash(q, k) - .5) * 4.4, (hash(q, k + 1) - .5) * (q % 3 ? 1.6 : 4.6)); sphere(u, v, .06, .1 + hash(q, k + 2) * .16, q % 2 ? SOOT : c, 'rough'); }
        capsule(P(-1.8, .2, .15), P(.9, 0, .3), .1, .2, soot, 'rough'); for (const b of [-1.6, -.6, .7, 1.7]) capsule(P(-.2, b, .1), P(.7, b + .1, .16), .06, .06, soot, 'rough'); capsule(P(-1.9, 0, .2), P(-2.1, .1, .9), .07, .05, soot, 'rough');
        return;
      }
      for (const b of [-.75, .75]) { bar(P(.5, b, .2), P(.4, b * .8, .75), .06, iron); const [u, v] = P(.52, b); sphere(u, v, .2, .2, [52, 48, 52], 'solid'); }
      sheet(-.35, 1.05, -2.6, 2.6, .78, .09, .14); // wings
      capsule(P(-2.2, 0, .62), P(-.5, 0, .95), .13, .36, () => c, 'solid'); capsule(P(-.5, 0, .95), P(1.5, 0, 1.12), .36, .4, () => c, 'solid'); capsule(P(1.5, 0, 1.12), P(1.95, 0, 1.15), .4, .2, () => [186, 82, 56], 'solid');
      sheet(-2.35, -1.75, -.95, .95, .85, 0, .16);
      for (let a = -2.4; a < -1.75; a += .04) for (let z = .7; z < .7 + (a + 2.55) * -.2 + 1.05; z += .05) { const [u, v] = P(a, 0); plot(u, v, z, rampOf(z > 1.3 ? [186, 82, 56] : c)[3]); }
      { const [u, v] = P(.1, 0); sphere(u, v, 1.3, .3, GLASS, 'solid'); }
      for (let t = -1.1; t <= 1.1; t += .04) { const [u, v] = P(2.05, t * .7); plot(u, v, 1.15 + t * .7, rampOf(BARK)[2]); }
      for (let a = -2.2; a <= 1.8; a += .3) { const [u, v] = P(a, 0); castShadow(u, v, .8, .36); } for (let b = -2.5; b <= 2.5; b += .3) for (const a of [0, .6]) { const [u, v] = P(a, b); castShadow(u, v, .8, .3); }
      for (let a = -1.4; a <= 1.5; a += .4) { const [u, v] = P(a, 0); block(u - .3, v - .3, u + .3, v + .3, 1, 2); } for (const b of [-1.9, -1.1, 1.1, 1.9]) { const [u, v] = P(.35, b); block(u - .25, v - .25, u + .25, v + .25, 1, 1); }
    }, { core: [x - 1.1, y - 1.1, x + 1.1, y + 1.1], tough: 60, oil: true });
  }
  function snowbank(x0, y0, x1, y1) { // what the plough has thrown up beside the runway: heavy cover in short pieces, which shells and tanks open
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.6));
    for (let k = 0; k < n; k++) {
      const a = lerp(x0, x1, k / n), b = lerp(y0, y1, k / n), c = lerp(x0, x1, (k + 1) / n), d = lerp(y0, y1, (k + 1) / n), seed = Math.abs(Math.round(a * 13 + b * 7));
      coverHeavy('snowbank', [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)], 1.6, stage => {
        for (let q = 0; q < (stage > 1 ? 9 : 26); q++) { const t = hash(q, seed), w = (hash(q, seed + 1) - .5) * (stage ? 1.7 : 1.1), high = stage > 1 ? .05 : (stage ? .3 : .85) * (1 - Math.abs(w) * .7) * hash(q, seed + 2), r = .2 + hash(q, seed + 3) * .26; sphere(lerp(a, c, t) + w * .5, lerp(b, d, t) + w * .5, high, r, hash(q, seed + 4) > .8 ? [186, 198, 216] : SNOWY, 'rough'); if (!stage) castShadow(lerp(a, c, t), lerp(b, d, t), high, r); }
        if (stage < 2) { for (let q = 0; q <= 4; q++) { const u = lerp(a, c, q / 4), v = lerp(b, d, q / 4); block(u - .15, v - .15, u + .15, v + .15, 1, 2); } if (stage) coverWeaken(); }
      });
    }
  }

  /* ---------- the oil field ---------- */
  function derrick(x, y, k = 0) { // a lattice tower over the hole; one can look through it, but not walk
    const high = 8.4, at = (q, z) => { const r = lerp(1.25, .34, z / high), [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][q & 3]; return [x + a * r, y + b * r, z]; }, c = () => k % 2 ? [122, 92, 66] : BEAM;
    thing('derrick', [x - 2, y - 2, x + 2, y + 2], high + 1, stage => {
      if (stage) { // four stumps round a black hole
        for (let q = 0; q < 4; q++) { const [a, b] = at(q, 0); capsule([a, b, 0], [lerp(a, x, .2), lerp(b, y, .2), .7 + hash(q, k) * 1.3], .15, .08, soot, 'rough'); }
        for (let n = 0; n < 22; n++) sphere(x + (hash(n, k) - .5) * 4, y + (hash(n, k + 1) - .5) * 4, .06, .1 + hash(n, k + 2) * .18, n % 3 ? SOOT : BEAM, 'rough');
        for (let n = 0; n < 3; n++) { const a = hash(n, k + 5) * 6.28; capsule([x, y, .2], [x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, .15], .09, .07, soot, 'rough'); }
        return;
      }
      for (let q = 0; q < 4; q++) bar(at(q, 0), at(q, high), .1, c);
      for (let n = 0; n < 5; n++) { const lo = n * 1.6, hi = lo + 1.6; for (let q = 0; q < 4; q++) { bar(at(q, hi), at(q + 1, hi), .06, c); if (q !== 0 && q !== 3 || n % 2) bar(at(q, lo), at(q + 1, hi), .045, c); } }
      box(x - .6, y - .6, high, x + .6, y + .6, high + .22, BEAM, k); bar([x, y, .2], [x, y, high], .06, iron); sphere(x, y, high + .5, .28, [186, 82, 56], 'solid');
      box(x - 1.5, y - .5, 0, x - .5, y + .9, .9, RUSTY, k); // the engine
      block(x - 1.1, y - 1.1, x + 1.1, y + 1.1, 1, 2);
    }, { core: [x - 1.2, y - 1.2, x + 1.2, y + 1.2], tough: 90, oil: true });
  }
  function pump(x, y, k = 0) { // the beam that nods all day, and stands still now
    still([x - 2.6, y - 1, x + 2.6, y + 1], 3.6, () => {
      const up = (k % 2 ? 1 : -1) * .5; box(x - 1.9, y - .5, 0, x + 1.4, y + .5, .3, [150, 144, 136], k);
      for (const b of [-.35, .35]) { bar([x - .5, y + b, .3], [x, y + b * .4, 2.5], .09, iron); bar([x + .5, y + b, .3], [x, y + b * .4, 2.5], .09, iron); }
      bar([x - 1.7, y, 2.6 - up], [x + 1.7, y, 2.6 + up], .15, () => [176, 142, 66]); capsule([x + 1.75, y, 2.9 + up], [x + 1.95, y, 2 + up], .22, .14, () => [186, 82, 56], 'solid'); bar([x + 1.95, y, 2 + up], [x + 1.95, y, 0], .03, iron);
      box(x - 1.9, y - .42, .3, x - 1.2, y + .42, 1.15, RUSTY, k + 3); bar([x - 1.6, y, 1.1], [x - 1.6, y, 2.6 - up], .05, iron);
      block(x - 1.7, y - .5, x + 1.7, y + .5, 1, 2);
    });
  }

  /* ---------- the marshalling yard ---------- */
  function wagon(x, y, kind, k = 0) { // a wagon left on the track that runs along x; closed ones hide a squad from the other side of the yard
    still([x - 3.2, y - 1.3, x + 3.2, y + 1.3], kind === 'closed' ? 3.3 : 2.5, () => {
      const c = [[142, 84, 66], [118, 96, 72], [96, 108, 100]][k % 3];
      for (const a of [-2.3, -1.4, 1.4, 2.3]) for (const b of [-.8, .85]) capsule([x + a, y + b, .34], [x + a, y + b + .06, .34], .32, .32, iron, 'solid');
      box(x - 3, y - .85, .5, x + 3, y + .85, .78, IRON, k);
      if (kind === 'closed') {
        box(x - 2.85, y - 1, .78, x + 2.85, y + 1, 2.6, c, k);
        for (let b = -1.05; b <= 1.05; b += .04) for (let a = -2.95; a <= 2.95; a += .04) plot(x + a, y + b, 2.6 + .3 * (1 - b * b / 1.1), rampOf([118, 116, 118])[b > .2 ? 3 : 2]);
        for (let a = -2.8; a < 2.8; a += .04) for (let z = .85; z < 2.55; z += .05) if (Math.abs(a) > .62 && Math.abs(a) < .7 || Math.abs((a * 2.2 % 1 + 1) % 1) < .06) plot(x + a, y + 1.06, z, rampOf(c)[1]);
      } else if (kind === 'tank') {
        capsule([x - 2.1, y, 1.6], [x + 2.1, y, 1.6], .85, .85, () => k % 2 ? [168, 112, 84] : [128, 132, 132], 'solid'); capsule([x, y, 2.3], [x, y, 2.65], .3, .3, iron, 'solid');
      } else {
        box(x - 2.85, y - 1, .78, x + 2.85, y + 1, 1.5, c, k);
        for (let q = 0; q < 60; q++) sphere(x + (hash(q, k) - .5) * 5.2, y + (hash(q, k + 1) - .5) * 1.6, 1.45 + hash(q, k + 2) * .35, .22, kind === 'coal' ? [52, 48, 56] : [150, 122, 86], 'rough');
      }
      shadowBox(x - 2.8, y - .9, x + 2.8, y + .9, kind === 'closed' ? 2.6 : 1.7); block(x - 2.9, y - .95, x + 2.9, y + .95, kind === 'closed' ? 2 : 1, 2);
    });
  }
  function heap(x, y, r, c, k = 0) { // coal, or sand
    still([x - r - .4, y - r - .4, x + r + .4, y + r + .4], r, () => {
      for (let q = 0; q < r * r * 60; q++) { const a = hash(q, k) * 6.283, d = Math.sqrt(hash(q, k + 1)) * r, h = (r - d) * .62 * (.85 + hash(q, k + 2) * .3); sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, h, .2 + hash(q, k + 3) * .14, c, 'rough'); }
      for (let d = 0; d < r; d += .4) castShadow(x, y, (r - d) * .6, d + .3); block(x - r * .75, y - r * .75, x + r * .75, y + r * .75, 1, 2);
    });
  }

  /* ---------- lookouts, masts, the training camp ---------- */
  function lookout(x, y, high = 5, k = 0) { // a hut on four legs with a flag
    still([x - 1.6, y - 1.6, x + 1.6, y + 1.6], high + 3.6, () => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar([x + a * 1.1, y + b * 1.1, 0], [x + a * .85, y + b * .85, high], .11, wood);
      for (let z = .3; z < high - 1; z += 1.7) { bar([x - 1, y + 1, z], [x + 1, y + 1, z + 1.6], .06, wood); bar([x + 1, y - 1, z], [x + 1, y + 1, z + 1.6], .06, wood); }
      box(x - 1.2, y - 1.2, high, x + 1.2, y + 1.2, high + .85, WOOD, k); for (const [a, b] of [[-1.1, 1.1], [1.1, 1.1], [1.1, -1.1]]) bar([x + a, y + b, high + .8], [x + a, y + b, high + 1.8], .07, wood);
      for (let u = -1.5; u <= 1.5; u += .04) for (let v = -1.5; v <= 1.5; v += .04) plot(x + u, y + v, high + 1.8 + .7 * (1 - Math.max(Math.abs(u), Math.abs(v)) / 1.5), rampOf(HAY)[Math.abs(v) > Math.abs(u) ? v > 0 ? 3 : 2 : u > 0 ? 1 : 3]);
      bar([x, y, high + 2.4], [x, y, high + 3.5], .04, iron); block(x - 1, y - 1, x + 1, y + 1, 1, 2);
    });
  }
  function mast(x, y, high = 11) { // the wireless
    still([x - 2.4, y - 2.4, x + 2.4, y + 2.4], high + .6, () => {
      const c = z => z * .5 % 1 < .5 ? [186, 70, 54] : [226, 222, 212], at = (q, z) => { const r = lerp(.8, .12, z / high), a = q * 2.094 + .5; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; };
      for (let q = 0; q < 3; q++) { bar(at(q, 0), at(q, high), .07, c); for (let z = 0, n = 0; z < high - 1; z += 1.1, n++) bar(at(q, z), at(q + 1, z + 1.1), .035, c); }
      bar([x - .9, y + .9, high * .86], [x + .9, y - .9, high * .86], .05, iron); sphere(x, y, high + .2, .2, [240, 90, 60], 'solid');
      for (const [a, b] of [[-2.2, .6], [1.6, 1.6], [.6, -2.2]]) for (let t = 0; t <= 1; t += .008) plot(x + a * t, y + b * t, high * .72 * (1 - t), rampOf(IRON)[1]);
      block(x - .7, y - .7, x + .7, y + .7, 1, 2);
    });
  }
  function hurdle(x0, y0, x1, y1, k = 0) { // logs to climb over
    soft('log', [Math.min(x0, x1) - 1, Math.min(y0, y1) - 1, Math.max(x0, x1) + 1, Math.max(y0, y1) + 1], 1.7, stage => {
      if (stage) return flattened(x0, y0, x1, y1, k, WOOD, BARK);
      for (const t of [0, .5, 1]) bar([lerp(x0, x1, t), lerp(y0, y1, t), 0], [lerp(x0, x1, t), lerp(y0, y1, t), 1.2], .12, wood);
      for (const z of [.35, .75, 1.12]) bar([x0, y0, z], [x1, y1, z], .13, () => k % 2 ? BARK : WOOD);
      for (let t = 0; t <= 1; t += .1) block(lerp(x0, x1, t), lerp(y0, y1, t), lerp(x0, x1, t), lerp(y0, y1, t), 1);
    });
  }
  function target(x, y, k = 0) { // what recruits shoot at: rings of paint on boards before a bank of earth
    soft('crate', [x - 1, y - 1, x + 1, y + 1], 2, stage => {
      if (stage) return flattened(x - .4, y - .4, x + .4, y + .4, k, WOOD, HAY);
      for (const b of [-.55, .55]) bar([x, y + b, 0], [x, y + b, 1.7], .06, wood);
      for (let b = -.75; b <= .75; b += .04) for (let z = .35; z <= 1.75; z += .04) { const r = Math.hypot(b, z - 1.05); plot(x + .1, y + b, z, r < .12 ? rampOf([60, 52, 56])[2] : rampOf(r % .34 < .17 ? [226, 222, 212] : [186, 82, 60])[3]); }
      castShadow(x, y, .8, .5); block(x, y - .5, x, y + .5, 1);
    });
  }

  /* ---------- a trench ---------- */
  const DEEP = 1.3, WIDE = .95, CLAY = [[92, 74, 58], [114, 93, 71], [136, 112, 84], [158, 133, 100]], PLANK = [122, 94, 66], BOARD = [146, 116, 82];
  function trenches(half) { // half: the pieces [x0, y0, x1, y1] on one side; the other side is their twin. dug(), deep() and sunk() are for the map, floor() for its ground
    const lines = [...half, ...half.map(l => l.map(v => -v))], bins = Array.from({ length: 81 }, (_, k) => lines.filter(([a, , c]) => Math.min(a, c) - 3 < k - 39 && Math.max(a, c) + 3 > k - 40)); // by x, because every pixel asks
    const off = (x, y) => Math.min(9, mapKit.distanceTo(bins[clamp(Math.floor(x) + 40, 0, 80)], x, y)), rim = (x, y) => WIDE + (noise(x * 1.7, y * 1.7) - .5) * .22;
    let depth = 0;
    return {
      off, dug: (x, y) => off(x, y) < WIDE - .08 ? 1 : 0, deep: (x, y) => clamp((WIDE + .1 - off(x, y)) / .25, 0, 1) * DEEP, sunk: () => depth,
      floor(x, y, ix, iy) { // its colour, or 0 beside it. Looks down along the line of sight until it meets the far wall or the floor
        depth = 0;
        const far = off(x, y);
        if (far >= rim(x, y)) return far < 1.8 + (noise(x * 1.3, y * 1.3) - .5) * .7 ? toneOf(CLAY, .34 + (noise(x * 2.1, y * 2.1) - .5) * .7 + (1.6 - far) * .35, ix, iy) : 0;
        for (let h = 0; h <= DEEP; h += .05) {
          const px = x - h * 1.2247, py = y - h * 1.2247;
          if (off(px, py) < rim(px, py)) continue;
          depth = h;
          const a = (px - py) * .7071, lit = off(px + .3, py) < off(px, py + .3) ? 3 : 2, low = h / DEEP * 1.7 + (bayerAt(ix, iy) - .5) * .5;
          return h < .09 ? rgb(...CLAY[3]) : rampOf(PLANK)[clamp(Math.round((a * .8 + 50) % 1 < .11 ? lit - low + .6 : lit - low - .3 - (h * 4.4 % 1 < .22 ? 1 : 0)), 0, 4)];
        }
        depth = DEEP;
        const fx = x - DEEP * 1.2247, fy = y - DEEP * 1.2247;
        return off(fx, fy) < .5 ? rampOf(BOARD)[Math.abs((fx + fy) * 2.6 % 1) < .24 ? 0 : hash(ix, iy) > .85 ? 1 : 2] : toneOf(CLAY, noise(fx * 2, fy * 2) * .4, ix, iy);
      },
    };
  }
  Object.assign(propKit, { hangars, towers, plane, snowbank, derrick, pump, wagon, heap, lookout, mast, hurdle, target, trenches, BRICK });
}
