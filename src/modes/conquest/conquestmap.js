// The picture of the land of the conquest campaign: every region under its own ground, small trees, hills and houses on it, the roads between them, and whose it is. The regions are in conquest.js.
// The ground is worked out once; only the colours of the owners are laid over it afresh.
'use strict';
const WAR_PIC = [480, 280];
let paintWar; // paintWar(canvas, s, marks): s is the campaign; marks: { pick: a region, open: regions that can be attacked, siege: a region under attack }
{
  const [WIDE, HIGH] = WAR_PIC, TONES = [[244, 196, 74], [88, 132, 196], [206, 88, 72], [150, 100, 188]], WET = [[44, 78, 104], [58, 98, 124], [76, 120, 144], [112, 156, 172]];
  const GROUND = { // four tones, dark to light
    grass: [[74, 108, 58], [92, 126, 62], [112, 142, 68], [136, 160, 80]], wheat: [[142, 128, 62], [168, 148, 72], [192, 170, 86], [212, 192, 106]], autumn: [[108, 92, 50], [136, 110, 56], [160, 128, 62], [182, 148, 74]],
    marsh: [[62, 86, 66], [78, 104, 72], [96, 120, 78], [118, 138, 88]], mud: [[92, 74, 58], [114, 92, 68], [136, 110, 80], [156, 130, 94]], desert: [[176, 142, 92], [198, 164, 108], [216, 184, 126], [230, 202, 146]], snow: [[172, 188, 198], [196, 208, 212], [216, 224, 224], [236, 240, 236]],
  };
  const INKY = [28, 27, 25], put = (o, x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < WIDE && y < HIGH) o.color[y * WIDE + x] = rgb(...c); }, box = (o, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(o, x + i, y + j, c); };
  let land = null, built = ''; // built: headquarters besides the two of every campaign, standing in the picture

  /* ---------- small things on the ground ---------- */
  function tree(o, x, y, kind) {
    box(o, x - 1, y + 1, 5, 1, [60, 66, 48]);
    if (kind === 'fir') { [[1, 1], [1, 1], [0, 3], [0, 3], [-1, 5], [-1, 5]].forEach(([dx, w], k) => box(o, x + dx, y - 6 + k, w, 1, k % 2 ? [52, 84, 74] : [72, 108, 90])); put(o, x + 1, y, [84, 62, 46]); put(o, x + 1, y - 6, [240, 244, 240]); return; }
    const [dark, mid, lit] = kind === 'gold' ? [[142, 74, 38], [186, 104, 42], [218, 148, 60]] : [[40, 72, 48], [60, 98, 54], [92, 130, 62]];
    box(o, x, y - 5, 3, 1, lit); box(o, x - 1, y - 4, 5, 2, mid); put(o, x, y - 4, lit); box(o, x - 1, y - 2, 5, 1, dark); put(o, x + 1, y - 1, [84, 62, 46]); put(o, x + 1, y, [84, 62, 46]);
  }
  function peak(o, x, y, h) { for (let j = 0; j < h; j++) for (let i = -j; i <= j; i++) { const rim = Math.abs(i) === j, cap = j < h * .45 + hash(i + x, 3) * 2; put(o, x + i, y - h + j, rim ? [74, 82, 96] : i < 0 ? cap ? [244, 246, 242] : [150, 158, 164] : cap ? [198, 210, 218] : [106, 114, 126]); } }
  function house(o, x, y, roof, w = 6) { box(o, x - 1, y - 6, w + 2, 7, INKY); box(o, x, y - 5, w, 3, roof); box(o, x, y - 5, w, 1, roof.map(v => Math.min(255, v * 1.25))); box(o, x, y - 2, w, 2, [214, 200, 170]); put(o, x + 2, y - 1, [70, 58, 52]); }
  const ROOFS = [[168, 96, 63], [126, 84, 72], [148, 112, 78]];
  const SIGNS = { // what stands in the middle of a region, by what it is good for
    farm(o, x, y) { house(o, x - 8, y, ROOFS[0]); house(o, x + 3, y + 2, ROOFS[2]); },
    city(o, x, y) { [[-18, -4, 0], [-8, -7, 1], [4, -6, 2], [14, -3, 0], [-14, 4, 2], [-3, 3, 1], [8, 5, 0]].forEach(([dx, dy, k]) => house(o, x + dx, y + dy, ROOFS[k], 7)); },
    base(o, x, y) { box(o, x - 11, y - 12, 23, 14, INKY); box(o, x - 10, y - 11, 21, 4, [122, 126, 116]); box(o, x - 10, y - 7, 21, 8, [196, 188, 164]); for (let k = 0; k < 5; k++) box(o, x - 9 + k * 4, y - 5, 2, 3, [70, 70, 74]); box(o, x - 1, y - 2, 3, 3, [84, 62, 46]); },
    oil(o, x, y) { for (const d of [-9, 6]) { box(o, x + d, y - 12, 1, 13, INKY); box(o, x + d + 4, y - 12, 1, 13, INKY); for (let k = 0; k < 4; k++) box(o, x + d, y - 11 + k * 3, 5, 1, [92, 76, 60]); box(o, x + d - 1, y - 13, 7, 2, INKY); } box(o, x - 3, y - 5, 8, 6, INKY); box(o, x - 2, y - 4, 6, 4, [188, 96, 58]); },
    works(o, x, y) { box(o, x - 12, y - 8, 25, 10, INKY); box(o, x - 11, y - 7, 23, 3, [118, 104, 96]); box(o, x - 11, y - 4, 23, 5, [176, 138, 104]); for (const d of [-8, -1]) { box(o, x + d, y - 16, 4, 9, INKY); box(o, x + d + 1, y - 15, 2, 8, [158, 90, 66]); for (let k = 0; k < 6; k++) box(o, x + d + 2 + k * 2, y - 18 - k, 4, 2, [206, 200, 188]); } },
    air(o, x, y) { box(o, x - 17, y - 4, 35, 7, [96, 98, 94]); for (let k = 0; k < 6; k++) box(o, x - 14 + k * 6, y - 1, 3, 1, [232, 228, 208]); box(o, x + 3, y - 11, 12, 6, INKY); box(o, x + 4, y - 10, 10, 4, [134, 146, 132]); box(o, x - 9, y - 9, 1, 8, INKY); box(o, x - 12, y - 6, 7, 2, INKY); },
    camp(o, x, y) { for (const [dx, dy] of [[-14, 0], [-3, -3], [8, 0]]) for (let j = 0; j < 7; j++) box(o, x + dx + 3 - j / 2, y + dy - 6 + j, 2 + j, 1, j === 6 ? INKY : j < 2 ? [186, 180, 136] : [138, 140, 92]); },
    radio(o, x, y) { box(o, x, y - 18, 1, 19, INKY); for (let k = 0; k < 5; k++) { put(o, x - 1 - (k >> 1), y - 14 + k * 3, INKY); put(o, x + 1 + (k >> 1), y - 14 + k * 3, INKY); } box(o, x - 4, y - 18, 9, 1, [200, 70, 54]); house(o, x + 6, y + 1, ROOFS[1]); },
    post(o, x, y) { box(o, x - 14, y - 2, 29, 5, [118, 92, 66]); box(o, x - 9, y - 5, 19, 4, [146, 116, 82]); for (const d of [-4, 3]) box(o, x + d, y - 14, 1, 10, INKY); box(o, x - 6, y - 17, 12, 5, INKY); box(o, x - 5, y - 16, 10, 2, [188, 152, 100]); box(o, x + 6, y - 21, 1, 9, INKY); box(o, x + 7, y - 21, 5, 3, [200, 70, 54]); for (let k = 0; k < 4; k++) box(o, x + 5 + k * 3, y - 3, 3, 2, k % 2 ? [186, 164, 116] : [160, 136, 92]); },
    port(o, x, y) { box(o, x - 14, y - 1, 24, 3, INKY); box(o, x - 13, y - 1, 22, 2, [150, 114, 78]); box(o, x + 2, y - 14, 1, 13, INKY); box(o, x - 6, y - 14, 15, 2, INKY); box(o, x - 5, y - 12, 1, 5, INKY); box(o, x - 13, y - 6, 7, 5, [168, 80, 58]); },
  };
  Object.assign(SIGNS, { // regions with a sign of their own
    tanks(o, x, y) { for (const [d, e, c] of [[-13, 0, [196, 196, 188]], [-3, -4, [186, 110, 74]], [6, 1, [196, 196, 188]]]) { box(o, x + d, y + e - 9, 9, 10, INKY); box(o, x + d + 1, y + e - 8, 7, 8, c); box(o, x + d + 1, y + e - 8, 2, 8, c.map(v => Math.min(255, v * 1.18))); box(o, x + d + 1, y + e - 3, 7, 1, [186, 66, 50]); } },
    yard(o, x, y) { for (const [k, e] of [-5, 0, 5].entries()) { for (let i = -19; i < 20; i++) { put(o, x + i, y + e + 2, INKY); if (i % 3 === 0) put(o, x + i, y + e + 3, [92, 72, 56]); } for (const [d, c] of [[[-16, [148, 84, 62]], [6, [98, 112, 104]]], [[-7, [72, 68, 72]], [11, [148, 84, 62]]], [[-14, [98, 112, 104]], [-4, [186, 110, 74]]]][k]) { box(o, x + d, y + e - 3, 9, 5, INKY); box(o, x + d + 1, y + e - 2, 7, 3, c); } } box(o, x + 16, y - 16, 4, 10, INKY); box(o, x + 17, y - 15, 2, 9, [158, 90, 66]); for (let k = 0; k < 5; k++) box(o, x + 18 + k * 2, y - 18 - k, 4, 2, [206, 200, 188]); },
    library(o, x, y) { box(o, x - 14, y - 8, 27, 10, INKY); box(o, x - 13, y - 7, 25, 2, [150, 142, 128]); for (let k = 0; k < 6; k++) box(o, x - 12 + k * 4, y - 5, 2, 6, [222, 212, 186]); for (let j = 0; j < 5; j++) box(o, x - 2 - j * 2, y - 13 + j, 4 + j * 4, 1, j ? [196, 184, 156] : INKY); box(o, x + 17, y - 18, 1, 20, INKY); for (let k = 0; k < 5; k++) { put(o, x + 16 - (k >> 1), y - 14 + k * 3, INKY); put(o, x + 18 + (k >> 1), y - 14 + k * 3, INKY); } box(o, x + 13, y - 18, 9, 1, [200, 70, 54]); },
    metro(o, x, y) { SIGNS.camp(o, x + 7, y); box(o, x - 17, y - 6, 12, 8, INKY); for (let k = 0; k < 5; k++) box(o, x - 16 + k * 2, y - 4 + k, 10 - k * 2, 1, [[176, 170, 158], [150, 144, 134], [120, 114, 108], [90, 86, 84], [62, 60, 62]][k]); box(o, x - 12, y - 14, 1, 8, INKY); box(o, x - 15, y - 17, 7, 5, INKY); box(o, x - 14, y - 16, 5, 3, [200, 70, 54]); put(o, x - 12, y - 15, [244, 240, 224]); },
  });
  const RAILWAY = [[[112, 131], [150, 129], [188, 125], [212, 127], [246, 140], [270, 158], [292, 160]], [[292, 160], [304, 136], [306, 112], [300, 90]], [[292, 160], [326, 152], [348, 138], [366, 128]]]; // over the bridge of the bridge village to the yard, and on to the works and the city
  const STREAM = [[64, 62], [68, 84], [64, 104], [72, 122], [66, 140], [70, 158], [52, 170], [36, 176], [6, 184]], CANALS = [[[270, 226], [318, 226]], [[284, 226], [284, 279]], [[310, 226], [310, 279]]]; // the stream of the first village, the canals of the port
  const DRESS = { // what is scattered over the ground, for a spot chosen by chance (q: 0 to 1)
    grass: (o, x, y, q) => q < .55 ? tree(o, x, y) : q < .62 && house(o, x, y, ROOFS[q * 100 % 3 | 0], 5), wheat: (o, x, y, q) => { if (q < .16) tree(o, x, y); else if (q < .7) for (let k = 0; k < 3; k++) box(o, x, y + k * 2, 11, 1, [150, 126, 58]); },
    autumn: (o, x, y, q) => q < .7 && tree(o, x, y, 'gold'), marsh: (o, x, y, q) => { if (q < .45) { box(o, x, y, 9, 2, WET[1]); box(o, x + 2, y - 1, 5, 1, WET[2]); } else if (q < .8) for (let k = 0; k < 3; k++) box(o, x + k * 2, y - 3 - k % 2, 1, 4, [146, 138, 72]); },
    mud: (o, x, y, q) => { if (q < .5) for (let k = 0; k < 14; k++) { put(o, x + k, y + (k >> 2 & 1) * 2, [62, 48, 42]); put(o, x + k, y + 1 + (k >> 2 & 1) * 2, [170, 146, 108]); } else if (q < .75) { box(o, x, y, 4, 2, [74, 58, 50]); put(o, x, y, [156, 130, 94]); } },
    desert: (o, x, y, q) => { if (q < .6) for (let k = 0; k < 12; k++) put(o, x + k, y - Math.round(Math.sin(k / 11 * 3.14) * 2), [180, 144, 94]); else if (q < .72) { box(o, x, y - 5, 2, 6, [82, 110, 66]); box(o, x - 2, y - 4, 1, 2, [82, 110, 66]); box(o, x + 3, y - 3, 1, 2, [82, 110, 66]); } },
    snow: (o, x, y, q) => q < .52 ? tree(o, x, y, 'fir') : q < .66 && peak(o, x, y, 9), sea() {},
  };

  function survey(more) { // which region every spot belongs to, and the ground
    const N = WIDE * HIGH, o = land = { of: new Uint8Array(N).fill(255), color: new Uint32Array(N), wet: new Uint8Array(N), kept: new Uint8Array(N) };
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const i = y * WIDE + x, u = x + (noise(x * .045, y * .045) - .5) * 26 + (noise(x * .16 + 40, y * .16) - .5) * 9, v = y + (noise(x * .045 + 90, y * .045 + 30) - .5) * 26 + (noise(x * .16, y * .16 + 70) - .5) * 9;
      let best = 0, d = 1e9; WAR_LAND.forEach((r, k) => { const q = Math.hypot(u - r.at[0], (v - r.at[1]) * 1.08); if (q < d) { d = q; best = k; } });
      const r = WAR_LAND[best], shore = Math.min(x, WIDE - x, y * 1.1, (HIGH - y) * 1.1) + (noise(x * .06 + 7, y * .06 + 5) - .5) * 14 + (noise(x * .2, y * .2 + 9) - .5) * 5;
      const wet = r.land === 'sea' || shore < 7;
      o.wet[i] = wet; o.of[i] = r.land === 'sea' ? d < 66 ? best : 255 : wet ? 255 : best;
      const n = noise(x * .07 + 11, y * .1 + 3) * .7 + noise(x * .3, y * .3) * .3;
      o.color[i] = rgb(...(wet ? WET : GROUND[r.land])[clamp(Math.floor(n * 3.4 + (bayerAt(x, y) - .5) * .9), 0, 3)]);
    }
    for (let y = 1; y < HIGH - 1; y++) for (let x = 1; x < WIDE - 1; x++) { // the shore: foam on the water, a dark edge under the land
      const i = y * WIDE + x;
      if (o.wet[i] && (!o.wet[i - WIDE] || !o.wet[i - 1] || !o.wet[i + 1])) o.color[i] = o.wet[i - WIDE] ? rgb(170, 200, 202) : rgb(70, 62, 58);
    }
    const river = [[190, 0], [186, 40], [196, 84], [204, 128], [196, 168], [200, 210], [262, 270], [264, 280]]; // under the great bridge
    for (let k = 1; k < river.length; k++) for (let t = 0; t < 1; t += .01) {
      const x = lerp(river[k - 1][0], river[k][0], t) + (noise(k + t, 3) - .5) * 9, y = lerp(river[k - 1][1], river[k][1], t);
      for (let w = -2; w <= 2; w++) { const i = (y | 0) * WIDE + (x + w | 0); if (o.wet[i] === 0) put(o, x + w, y, Math.abs(w) === 2 ? [78, 84, 66] : WET[2 + (w === 0)]); }
    }
    const line = (spots, f, wild = 0) => { for (let k = 1; k < spots.length; k++) { const [a, b] = spots[k - 1], [c, d] = spots[k], long = Math.ceil(Math.hypot(c - a, d - b)); for (let n = 0; n < long; n++) f(lerp(a, c, n / long) + (wild ? (noise((k + n / long) * 1.3, 7) - .5) * wild : 0) | 0, lerp(b, d, n / long) | 0, n + k * 100, Math.abs(c - a) > Math.abs(d - b)); } };
    const keep = (x, y) => { for (let j = -2; j < 8; j++) for (let i = -7; i < 4; i++) { const q = (y + j) * WIDE + x + i; if (q >= 0 && q < N) o.kept[q] = 1; } };
    line(STREAM, (x, y) => { if (o.wet[y * WIDE + x]) return; keep(x, y); for (let w = -1; w <= 1; w++) put(o, x + w, y, w ? [78, 98, 62] : WET[2]); put(o, x, y + 1, WET[2]); }, 10);
    for (const c of CANALS) line(c, (x, y, n, flat) => { if (o.wet[y * WIDE + x]) return; keep(x, y); for (let w = -3; w <= 3; w++) put(o, x + (flat ? 0 : w), y + (flat ? w : 0), Math.abs(w) === 3 ? [146, 140, 126] : WET[w === -2 ? 1 : 2]); });
    for (const r of WAR_LAND) for (const k of r.links) if (r.id < k) { // a road, or a line of buoys at sea
      const [ax, ay] = r.at, [bx, by] = WAR_AT[k].at, long = Math.hypot(bx - ax, by - ay);
      for (let n = 0; n < long; n++) { const t = n / long, x = lerp(ax, bx, t) + Math.sin(t * 3.14) * (hash(ax, by) - .5) * 14, y = lerp(ay, by, t) + Math.sin(t * 3.14) * (hash(ay, bx) - .5) * 14, i = (y | 0) * WIDE + (x | 0); if (o.wet[i]) { if (n % 8 < 3) box(o, x, y, 2, 1, [224, 232, 224]); } else { box(o, x, y + 1, 3, 1, [104, 84, 62]); box(o, x, y - 1, 3, 2, [206, 182, 134]); } }
    }
    for (const c of RAILWAY) line(c, (x, y, n, flat) => { // rails on sleepers; over the river on a bridge
      keep(x, y); const over = Math.abs(x - 197) < 7 && y < 140 && c === RAILWAY[0];
      if (over) { box(o, x, y - 5, 1, 8, (x & 3) ? [0, 1].includes(x & 1) && (x & 3) === 1 ? [118, 126, 132] : [92, 98, 106] : INKY); box(o, x, y - 5, 1, 1, [176, 182, 184]); }
      put(o, x, y, INKY); if (flat) { put(o, x, y + 2, INKY); if (n % 3 === 0) box(o, x, y - 1, 1, 5, [96, 74, 58]); } else { put(o, x + 2, y, INKY); if (n % 3 === 0) box(o, x - 1, y, 5, 1, [96, 74, 58]); }
    });
    for (let y = 12; y < HIGH - 4; y += 9) for (let x = 6; x < WIDE - 8; x += 11) { // from the back to the front
      const px = x + hash(x, y) * 8 | 0, py = y + hash(y, x) * 6 | 0, i = py * WIDE + px, k = o.of[i];
      if (k === 255 || o.wet[i] || o.of[i + 6] !== k || o.wet[i + 6]) { if (o.wet[i] && hash(px, py) < .4) box(o, px, py, 5, 1, WET[3]); continue; }
      const r = WAR_LAND[k], near = Math.hypot(px - r.at[0], (py - r.at[1] - 4) * 1.4);
      if (near > 25 && !o.kept[i] && o.color[i] !== rgb(206, 182, 134)) DRESS[r.land](o, px, py, hash(px + 3, py + 1));
    }
    for (let k = 0; k < 26; k++) { const x = 266 + hash(k, 81) * 72 | 0, y = 6 + hash(k, 82) * 44 | 0, w = 4 + hash(k, 83) * 7 | 0; if (o.wet[y * WIDE + x] && o.wet[y * WIDE + x + w]) { box(o, x, y, w, 3, [226, 238, 240]); box(o, x, y + 3, w, 1, [140, 176, 190]); } } // ice
    for (let k = 0; k < 12; k++) { const x = 344 + hash(k, 91) * 70 | 0, y = 234 + hash(k, 92) * 38 | 0; if (o.wet[y * WIDE + x] && Math.hypot(x - 378, y - 254) > 16) { box(o, x, y, 5, 3, [92, 88, 88]); box(o, x + 1, y - 1, 3, 2, [136, 130, 122]); } } // rocks
    for (const k of more) SIGNS.base(o, WAR_AT[k].at[0], WAR_AT[k].at[1] - 21);
    for (const r of WAR_LAND) SIGNS[r.sign || r.kind](o, r.at[0], r.at[1] - 6);
  }

  paintWar = (canvas, s, { pick = null, open = [], siege = null } = {}) => {
    const more = warCamps(s).map(c => c.home).filter(k => !WAR_HOME.includes(k));
    if (!land || built !== more.join()) { built = more.join(); survey(more); }
    if (canvas.width !== WIDE) { canvas.width = WIDE; canvas.height = HIGH; }
    const g = canvas.getContext('2d'), img = g.createImageData(WIDE, HIGH), out = new Uint32Array(img.data.buffer), { of, color, wet } = land;
    const owner = WAR_LAND.map(r => s.owner[r.id]), linked = warCamps(s).map((c, t) => warLinked(s, t)), fed = WAR_LAND.map((r, k) => linked[owner[k]].has(r.id)), chosen = WAR_LAND.findIndex(r => r.id === pick), aim = WAR_LAND.map(r => open.includes(r.id)), hit = WAR_LAND.findIndex(r => r.id === siege);
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const i = y * WIDE + x, k = of[i]; let c = color[i];
      if (k !== 255) {
        const m = TONES[owner[k]], next = [x + 1 < WIDE ? of[i + 1] : k, y + 1 < HIGH ? of[i + WIDE] : k, x ? of[i - 1] : k, y ? of[i - WIDE] : k];
        let q = wet[i] ? .14 : fed[k] ? .2 : .06;
        if (next.some(n => n !== k)) { // the border: thick where the front is
          const front = next.some(n => n !== 255 && n !== k && owner[n] !== owner[k]);
          if (front) { out[i] = rgb(...INKY); continue; }
          q = wet[i] && !next.some(n => n !== 255 && n !== k) ? .3 : .75;
        } else for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const n = of[(y + dy) * WIDE + x + dx]; if (n !== undefined && n !== 255 && n !== k && owner[n] !== owner[k]) q = .8; }
        c = rgb(lerp(c & 255, m[0], q), lerp(c >> 8 & 255, m[1], q), lerp(c >> 16 & 255, m[2], q));
        if (k === chosen) c = rgb((c & 255) * 1.16 + 18, (c >> 8 & 255) * 1.16 + 18, (c >> 16 & 255) * 1.12 + 14);
        else if (k === hit && (x + y & 7) < 3) c = rgb(214, 74, 56);
        else if (owner[k] && !aim[k]) c = rgb((c & 255) * .74, (c >> 8 & 255) * .76, (c >> 16 & 255) * .82); // out of reach for now
      }
      out[i] = c;
    }
    g.putImageData(img, 0, 0);
  };
}
