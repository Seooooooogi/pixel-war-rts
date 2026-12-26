// How the sea battle looks. A ship is a solid body of small cubes, so it can be drawn at any heading, list and trim, holes are really cut out of it and it can break in two.
// Each view is drawn once into a frame like those of the soldiers and kept; a ship that has been hit has a body and frames of her own.
// Nothing here changes the battle. The rules are in sea.js.
'use strict';
const CUBE = .1; // one pixel
const NAVY_PAINT = [ // Allies, Axis, and burnt out
  { hull: [178, 172, 134], deck: [172, 134, 88], house: [204, 198, 160], band: [236, 190, 66], dark: [96, 90, 78] },
  { hull: [126, 140, 156], deck: [118, 112, 112], house: [156, 170, 184], band: [84, 132, 208], dark: [62, 68, 82] },
  { hull: [88, 78, 76], deck: [78, 66, 62], house: [96, 86, 82], band: [104, 74, 60], dark: [54, 46, 50] },
];
NAVY_PAINT[4] = { hull: [142, 158, 138], deck: [150, 122, 88], house: [172, 186, 164], band: [196, 74, 56], dark: [70, 78, 70] }; // the Soviets, see flagOf()
NAVY_PAINT[5] = { hull: [112, 122, 134], deck: [178, 140, 92], house: [140, 150, 158], band: [222, 176, 84], dark: [58, 62, 74] }; // the Japanese
const BOTTOM = [132, 58, 50], CHARRED = [52, 42, 44], EMBER = [226, 110, 44], LAMPS_ON = [255, 236, 168];
const MATS = ['', 'hull', 'deck', 'house', 'band', 'dark', BOTTOM, CHARRED, EMBER, LAMPS_ON];
const inkOf = (mat, flag) => rampOf(typeof MATS[mat] === 'string' ? NAVY_PAINT[flag][MATS[mat]] : MATS[mat]);
const SEATS = { boat: [.42], sub: [], destroyer: [.82, .55, .55], cruiser: [.78, 1.12, .7, 1.12], battleship: [.95, 1.42, .85, 1.34, 1.34], flattop: [1.22, 1.22], lander: [] }; // how high each turret stands

/* ---------- bodies ---------- */
function newBody(long, wide, low, high) {
  const nx = Math.ceil(long / CUBE) + 4, ny = Math.ceil(wide / CUBE) + 4, nz = Math.ceil((high + low) / CUBE) + 3, n = nx * ny * nz;
  return { nx, ny, nz, x0: -nx / 2 * CUBE, y0: -ny / 2 * CUBE, z0: -low - CUBE, mat: new Uint8Array(n), norm: new Int8Array(n * 3), skin: new Uint8Array(n), list: null, high };
}
function fillBody(b, x0, x1, y0, y1, z0, z1, put) { // put(x, y, z): the material there, 0 for none, or undefined to leave it
  const lo = (v, o) => Math.max(1, Math.round((v - o) / CUBE)), hi = (v, o, n) => Math.min(n - 1, Math.round((v - o) / CUBE));
  for (let k = lo(z0, b.z0); k < hi(z1, b.z0, b.nz); k++) for (let j = lo(y0, b.y0); j < hi(y1, b.y0, b.ny); j++) for (let i = lo(x0, b.x0); i < hi(x1, b.x0, b.nx); i++) {
    const m = put(b.x0 + (i + .5) * CUBE, b.y0 + (j + .5) * CUBE, b.z0 + (k + .5) * CUBE);
    if (m !== undefined) b.mat[(k * b.ny + j) * b.nx + i] = m;
  }
}
function skinBody(b, i0 = 1, i1 = b.nx - 1, j0 = 1, j1 = b.ny - 1, k0 = 1, k1 = b.nz - 1) { // which cubes can be seen, and which way the surface faces there
  const { nx, ny, nz, mat, norm, skin } = b;
  for (let k = Math.max(1, k0); k < Math.min(nz - 1, k1); k++) for (let j = Math.max(1, j0); j < Math.min(ny - 1, j1); j++) for (let i = Math.max(1, i0); i < Math.min(nx - 1, i1); i++) {
    const c = (k * ny + j) * nx + i; skin[c] = 0;
    if (!mat[c] || (mat[c - 1] && mat[c + 1] && mat[c - nx] && mat[c + nx] && mat[c + nx * ny] && mat[c - nx * ny])) continue;
    let x = 0, y = 0, z = 0;
    for (let w = -1; w <= 1; w++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (!mat[c + (w * ny + v) * nx + u]) { x += u; y += v; z += w; }
    const r = Math.hypot(x, y, z) || 1;
    skin[c] = 1; norm[c * 3] = x / r * 127; norm[c * 3 + 1] = y / r * 127; norm[c * 3 + 2] = z / r * 127;
  }
  b.list = null;
}
function skinList(b) {
  if (b.list) return b.list;
  let n = 0; for (let c = 0; c < b.skin.length; c++) n += b.skin[c];
  const out = b.list = { n, p: new Float32Array(n * 3), q: new Float32Array(n * 3), m: new Uint8Array(n) };
  n = 0;
  for (let c = 0; c < b.skin.length; c++) if (b.skin[c]) {
    out.p[n * 3] = b.x0 + (c % b.nx + .5) * CUBE; out.p[n * 3 + 1] = b.y0 + ((c / b.nx | 0) % b.ny + .5) * CUBE; out.p[n * 3 + 2] = b.z0 + ((c / b.nx / b.ny | 0) + .5) * CUBE;
    for (let k = 0; k < 3; k++) out.q[n * 3 + k] = b.norm[c * 3 + k] / 127;
    out.m[n++] = b.mat[c];
  }
  return out;
}
function hullShape(b, long, wide, tall, low, { castle = 9, more = 0, fine = 1.8 } = {}) { // castle: the raised foredeck begins here, higher by `more`
  const end = long / 2;
  fillBody(b, -end, end, -wide / 2 - .1, wide / 2 + .1, -low, tall + more + .3, (x, y, z) => {
    const t = x / end, top = tall + (x > castle ? more : 0) + (t > .55 ? (t - .55) * .5 * tall : 0);
    if (z > top) return;
    const plan = t > .2 ? 1 - ((t - .2) / .8) ** fine : t < -.6 ? 1 - ((-t - .6) / .4) ** 2 * .5 : 1, flare = .7 + .3 * clamp((z + low) / (low + tall * .5), 0, 1);
    if (Math.abs(y) > wide / 2 * plan * flare) return;
    if (z < .02) return 6;
    return z > top - CUBE ? Math.abs(y) > wide / 2 * plan - .08 ? 1 : 2 : z < .12 ? 5 : 1;
  });
}
const block3 = (b, x0, x1, w, z0, z1, m, roof = m, windows = false) => fillBody(b, x0, x1, -w, w, z0, z1, (x, y, z) => z > z1 - CUBE ? roof : windows && z < z1 - .1 && z > z1 - .22 && (Math.abs(y) > w - .1 || x > x1 - .1) && Math.floor(x * 5 + y * 5) % 2 ? 5 : m);
const pillar = (b, x, y, r, z0, z1, m, cap = m, band = 0) => fillBody(b, x - r - .1, x + r + .1, y - r - .1, y + r + .1, z0, z1, (u, v, z) => Math.hypot(u - x, v - y) > r ? undefined : z > z1 - .15 ? cap : band && z > z1 - .5 && z < z1 - .2 ? band : m);
const mast = (b, x, z0, z1, arm = 0) => { fillBody(b, x - .05, x + .05, -.05, .05, z0, z1, () => 5); if (arm) fillBody(b, x - .05, x + .05, -arm, arm, z1 - .35, z1 - .25, () => 5); };
const BODIES = {
  boat() {
    const b = newBody(3.7, 1, .3, 1.7); hullShape(b, 3.7, 1, .36, .3, { fine: 2.2 });
    block3(b, -.35, .5, .27, .3, .8, 3, 4, true); mast(b, -.25, .8, 1.5, .2);
    for (const y of [-.36, .36]) fillBody(b, -1.3, .75, y - .1, y + .1, .36, .56, (x, v) => x > .55 ? 4 : 5); // torpedo tubes
    return b;
  },
  sub() {
    const b = newBody(5.2, .9, .4, 1.8);
    fillBody(b, -2.6, 2.6, -.5, .5, -.4, .4, (x, y, z) => { const t = Math.abs(x / 2.6), r = .44 * Math.sqrt(Math.max(0, 1 - t ** 2.6)); return Math.hypot(y, z * 1.25) < r ? z < 0 ? 6 : z > .2 ? 5 : 1 : undefined; });
    fillBody(b, -.55, .55, -.24, .24, .2, 1, (x, y, z) => (x * x / .3 + y * y / .05 < 1 ? z > .9 ? 5 : z > .7 && z < .86 ? 4 : 1 : undefined));
    mast(b, .05, .9, 1.6); fillBody(b, -.35, -.25, -.05, .05, .9, 1.3, () => 5);
    block3(b, 1, 1.25, .1, .2, .46, 3); fillBody(b, 1.2, 1.7, -.05, .05, .36, .46, () => 5);
    return b;
  },
  destroyer() {
    const b = newBody(6.8, 1.2, .4, 2.6); hullShape(b, 6.8, 1.2, .5, .4, { castle: 1.05, more: .26 });
    block3(b, .55, 1.15, .4, .5, 1.25, 3, 4, true); block3(b, .65, 1, .28, 1.25, 1.6, 3, 5, true); mast(b, .5, 1.1, 2.5, .3);
    for (const x of [.15, -.5]) pillar(b, x, 0, .2, .5, 1.45, 3, 5, 4);
    block3(b, -.75, .4, .3, .5, .7, 3); fillBody(b, -1.85, -1.45, -.24, .24, .5, .72, (x, y) => (Math.abs(y) % .16 < .1 ? 5 : 3)); // tubes between the after guns
    for (const y of [-.4, .4]) fillBody(b, -.7, -.1, y - .1, y + .1, .7, .85, () => 3); // boats
    fillBody(b, -3.1, -2.8, -.3, .3, .5, .68, (x, y) => (Math.abs(y) > .15 ? 5 : undefined)); // depth charges
    return b;
  },
  cruiser() {
    const b = newBody(9.4, 1.6, .5, 3.3); hullShape(b, 9.4, 1.6, .7, .5);
    pillar(b, 1.85, 0, .38, .7, 1.12, 3); pillar(b, -1.65, 0, .3, .7, 1.12, 3);
    block3(b, -1.4, 1.3, .52, .7, 1.05, 3, 2); block3(b, .55, 1.3, .5, 1.05, 1.7, 3, 4, true); block3(b, .65, 1.15, .36, 1.7, 2.2, 3, 5, true); mast(b, .6, 1.8, 3.2, .4);
    for (const x of [-.05, -.85]) pillar(b, x, 0, .27, 1, 2, 3, 5, 4);
    for (const y of [-.56, .56]) for (const x of [-.7, .15]) fillBody(b, x - .32, x + .32, y - .1, y + .1, 1, 1.2, () => 3);
    mast(b, -1.25, 1, 2.6, .25);
    return b;
  },
  battleship() {
    const b = newBody(13, 2.3, .6, 4.4); hullShape(b, 13, 2.3, .84, .6, { fine: 2 });
    pillar(b, 2.75, 0, .62, .84, 1.42, 3); block3(b, -2.6, 2, .8, .84, 1.34, 3, 2, true);
    block3(b, .85, 1.95, .62, 1.34, 1.9, 3, 5, true); block3(b, .95, 1.75, .46, 1.9, 2.5, 3, 4, true); block3(b, 1.05, 1.6, .34, 2.5, 3.05, 3, 5, true); fillBody(b, 1.15, 1.45, -.5, .5, 3.05, 3.2, () => 5); mast(b, 1.1, 3, 4.3, .4);
    pillar(b, -.45, 0, .44, 1.3, 2.7, 3, 5, 4); block3(b, -1.45, -.95, .4, 1.3, 1.85, 3, 5, true); mast(b, -1.2, 1.8, 3.6, .35);
    for (const y of [-.92, .92]) for (const x of [-1.9, -1.1, -.3, .5]) { block3(b, x - .15, x + .15, 0, 0, 0, 0); fillBody(b, x - .17, x + .17, y - .14, y + .14, .84, 1.08, () => 3); fillBody(b, x + .1, x + .4, y - .05, y + .05, .94, 1.04, () => 5); } // guns along the sides, for show
    for (const y of [-.62, .62]) for (const x of [-.9, .1]) fillBody(b, x - .35, x + .35, y - .1, y + .1, 1.34, 1.52, () => 3);
    return b;
  },
  light() { const b = newBody(1.8, .6, .1, .6); block3(b, -.2, .22, .18, 0, .3, 3, 1); fillBody(b, .2, .75, -.05, .05, .15, .25, () => 5); return b; },
  medium() { const b = newBody(2.6, .9, .1, .7); block3(b, -.42, .38, .34, 0, .38, 3, 1); for (const y of [-.15, .15]) fillBody(b, .35, 1.1, y - .05, y + .05, .18, .28, () => 5); return b; },
  heavy() { const b = newBody(4.4, 1.5, .1, .9); fillBody(b, -.8, .7, -.62, .62, 0, .52, (x, y, z) => (x > .35 && z > .52 - (x - .35) ? undefined : z > .42 ? 1 : 3)); for (const y of [-.35, 0, .35]) fillBody(b, .55, 1.95, y - .1, y + .05, .2, .35, x => (x > 1.8 ? 5 : 1)); return b; },
  shore() { const b = newBody(4, 1.4, .1, .9); fillBody(b, -.5, .5, -.42, .42, 0, .5, (x, y, z) => (x > .2 && z > .55 - (x - .2) ? undefined : z > .4 ? 1 : 3)); fillBody(b, .4, 1.9, -.1, .1, .22, .4, x => (x > 1.7 ? 5 : 1)); return b; },
};
const bodies = {};
const bodyOf = kind => { let b = bodies[kind]; if (!b) { b = bodies[kind] = BODIES[kind](); skinBody(b); } return b; };
function tornBody(kind, holes, from = -99, to = 99, mid = 0) { // a copy with holes in it; from, to: only this stretch of the hull, seen from its own middle
  const whole = bodyOf(kind), b = { ...whole, mat: whole.mat.slice(), norm: whole.norm.slice(), skin: whole.skin.slice(), list: null }, { nx, ny, nz } = b;
  const at = (v, o) => (v - o) / CUBE;
  holes.forEach(([hx, hy, hz, r], n) => {
    let top = hz; if (hz > .1) { const i = clamp(at(hx, b.x0) | 0, 1, nx - 2), j = clamp(at(hy, b.y0) | 0, 1, ny - 2); for (let k = nz - 2; k > 0; k--) if (b.mat[(k * ny + j) * nx + i]) { top = b.z0 + k * CUBE; break; } } // from above it strikes whatever stands there
    const i0 = at(hx - r - .3, b.x0) | 0, i1 = at(hx + r + .3, b.x0) | 0, j0 = at(hy - r - .3, b.y0) | 0, j1 = at(hy + r + .3, b.y0) | 0, k0 = at(top - r - .3, b.z0) | 0, k1 = at(top + r + .3, b.z0) | 0;
    for (let k = Math.max(1, k0); k < Math.min(nz - 1, k1); k++) for (let j = Math.max(1, j0); j < Math.min(ny - 1, j1); j++) for (let i = Math.max(1, i0); i < Math.min(nx - 1, i1); i++) {
      const c = (k * ny + j) * nx + i; if (!b.mat[c]) continue;
      const d = Math.hypot(b.x0 + (i + .5) * CUBE - hx, b.y0 + (j + .5) * CUBE - hy, (b.z0 + (k + .5) * CUBE - top) * 1.2) / r + (hash(i * 3 + n, j * 5 + k) - .5) * .4;
      if (d < .72) b.mat[c] = 0; else if (d < 1.12) b.mat[c] = hash(i + n, j * 7 + k) > .93 ? 8 : 7;
    }
    skinBody(b, i0 - 1, i1 + 1, j0 - 1, j1 + 1, k0 - 1, k1 + 1);
  });
  if (from > -99 || to < 99) {
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const x = b.x0 + (i + .5) * CUBE, rag = (hash(j, k) - .5) * .7, c = (k * ny + j) * nx + i; if (!b.mat[c]) continue; if (x < from + rag || x > to + rag) b.mat[c] = 0; else if (x < from + rag + .3 || x > to + rag - .3) b.mat[c] = 7; }
    skinBody(b); b.x0 -= mid;
  }
  return b;
}

/* ---------- a view of a body ---------- */
const PAD_W = 200, PAD_H = 220, PAD_X = 100, PAD_Y = 130, padZ = new Float32Array(PAD_W * PAD_H).fill(-1e9), padC = new Uint32Array(PAD_W * PAD_H), padS = new Uint8Array(PAD_W * PAD_H), WATER_TINT = [30, 74, 102];
function viewBody(b, flag, yaw, roll = 0, trim = 0, up = 0, shade = true) { // up: how high her waterline is above the sea
  const L = skinList(b), { p, q, m } = L, cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), ct = Math.cos(trim), st = Math.sin(trim), inks = MATS.map((_, k) => k ? inkOf(k, flag) : null);
  let x0 = PAD_W, x1 = 0, y0 = PAD_H, y1 = 0, s0 = PAD_W, s1 = 0, t0 = PAD_H, t1 = 0;
  for (let n = 0; n < L.n * 3; n += 3) {
    let a = q[n], c = q[n + 1], z = q[n + 2], t = c * cr + z * sr; z = z * cr - c * sr; c = t; t = a * ct + z * st; z = z * ct - a * st; a = t; // the normal, turned with her
    const nu = (a * (cy - sy) - c * (sy + cy)) / R2, nv = (a * (cy + sy) + c * (cy - sy)) / R2, seenSide = nv * COS + z * SIN > -.12, lit = -.55 * nu + .2 * nv + .81 * z;
    a = p[n]; c = p[n + 1]; z = p[n + 2]; t = c * cr + z * sr; z = z * cr - c * sr; c = t; t = a * ct + z * st; z = z * ct - a * st; a = t; z += up;
    if (z < -1.4) continue;
    const wx = a * cy - c * sy, wy = a * sy + c * cy;
    if (shade && z > .1) { const X = wx + SHADOW_X * z, Y = wy + SHADOW_Y * z, i = Math.floor((X - Y) / R2 * S) + PAD_X, j = Math.floor((X + Y) / R2 * SIN * S) + PAD_Y; if (i > 0 && j > 0 && i < PAD_W && j < PAD_H) { padS[j * PAD_W + i] = 1; if (i < s0) s0 = i; if (i > s1) s1 = i; if (j < t0) t0 = j; if (j > t1) t1 = j; } }
    if (!seenSide) continue;
    const u = (wx - wy) / R2, v = (wx + wy) / R2, i = Math.floor(u * S) + PAD_X, f = v * SIN * S;
    for (let k = 0; k < 2; k++) { // twice, half a cube apart, or upright walls would show gaps
      const h = z - k * CUBE * .5, j = Math.floor(f - h * COS * S) + PAD_Y;
      if (i < 1 || j < 1 || i >= PAD_W - 1 || j >= PAD_H - 1) continue;
      const o = j * PAD_W + i, deep = h < 0, d = deep ? (j - PAD_Y + .5) / (S * SIN) * COS + .04 + h * .001 : v * COS + h * SIN;
      if (d <= padZ[o]) continue;
      padZ[o] = d; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
      const tone = inks[m[n / 3]][m[n / 3] === 8 ? 4 : clamp(Math.floor(clamp(lit, 0, 1) * 4.4 + .2 + (bayerAt(i, j) - .5) * .35), 0, 4)];
      if (!deep) { padC[o] = tone; continue; }
      const w = Math.min(.94, .5 - h * .42); padC[o] = rgb(lerp(tone & 255, WATER_TINT[0], w), lerp(tone >> 8 & 255, WATER_TINT[1], w), lerp(tone >> 16 & 255, WATER_TINT[2], w));
    }
  }
  const dark = (c, k) => rgb((c & 255) * k, (c >> 8 & 255) * k, (c >> 16 & 255) * (k + .07));
  let n = 0, sn = 0; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (padZ[j * PAD_W + i] > -1e8) n++;
  for (let j = t0; j <= t1; j++) for (let i = s0; i <= s1; i++) sn += padS[j * PAD_W + i];
  const F = { n, x: new Int16Array(n), y: new Int16Array(n), c: new Uint32Array(n), d: new Float32Array(n), sn, sx: new Int16Array(sn), sy: new Int16Array(sn), s: new Uint8Array(sn).fill(1) };
  n = 0;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const o = j * PAD_W + i, d = padZ[o]; if (d < -1e8) continue;
    const a = padZ[o - PAD_W], e = padZ[o + 1], w = padZ[o - 1], g = padZ[o + PAD_W]; let c = padC[o];
    if (a < -1e8 || e < -1e8 || w < -1e8 || g < -1e8) c = dark(c, .68); else if (e - d > EDGE || g - GRADIENT_Y * .1 - d > EDGE + .1) c = dark(c, .74); // outlines like those of the men and tanks
    F.x[n] = i - PAD_X; F.y[n] = j - PAD_Y; F.c[n] = c; F.d[n++] = d;
  }
  n = 0;
  for (let j = t0; j <= t1; j++) for (let i = s0; i <= s1; i++) if (padS[j * PAD_W + i]) { padS[j * PAD_W + i] = 0; F.sx[n] = i - PAD_X; F.sy[n++] = j - PAD_Y; }
  for (let j = y0; j <= y1; j++) padZ.fill(-1e9, j * PAD_W + x0, j * PAD_W + x1 + 1);
  return F;
}
const views = new Map(); // of whole ships and turrets, shared by all of a kind
const dirsOf = kind => ({ battleship: 128, flattop: 128, cruiser: 128, destroyer: 96, sub: 80 })[kind] || 64;
const turnStep = (yaw, n) => ((Math.round(yaw / 6.2832 * n) % n) + n) % n;
function seaView(kind, flag, yaw, roll = 0, trim = 0, up = 0) {
  const n = dirsOf(kind), d = turnStep(yaw, n), r = Math.round(roll / .05), t = Math.round(trim / .03), u = Math.round(up / .1), key = `${kind}${flag}|${d}|${r}|${t}|${u}`;
  let f = views.get(key);
  if (!f) { if (views.size > 900) for (const k of views.keys()) { views.delete(k); if (views.size < 600) break; } views.set(key, f = viewBody(bodyOf(kind), flag, d / n * 6.2832, r * .05, t * .03, u * .1)); }
  return f;
}
const ownBodies = new WeakMap(); // a ship with holes -> her body and the last view of it
function tornView(who, make, mark, kind, flag, yaw, roll, trim, up) {
  let o = ownBodies.get(who);
  if (!o || o.mark !== mark && clock > o.next) ownBodies.set(who, o = { mark, body: make(), next: clock + .3, key: '', view: null }); // not a new body for every shell of a salvo
  const n = dirsOf(kind), d = turnStep(yaw, n), r = Math.round(roll / .05), t = Math.round(trim / .04), u = Math.round(up / .1), key = `${flag}|${d}|${r}|${t}|${u}`;
  if (o.key !== key) { o.key = key; o.view = viewBody(o.body, flag, d / n * 6.2832, r * .05, t * .04, u * .1); }
  return o.view;
}
function onDeck(o, a, b, z, roll, trim, up) { // a place on the ship in the world, turned with her
  const c = b * Math.cos(roll) + z * Math.sin(roll), h = z * Math.cos(roll) - b * Math.sin(roll), f = a * Math.cos(trim) + h * Math.sin(trim), w = h * Math.cos(trim) - a * Math.sin(trim) + up;
  return [o.x + Math.cos(o.yaw) * f - Math.sin(o.yaw) * c, o.y + Math.sin(o.yaw) * f + Math.cos(o.yaw) * c, w];
}
const depths = new WeakMap();
function poseOf(m) { // list, trim and how high she swims
  if (m.squad.type === 'sub') { // she goes under and comes up slowly
    const want = diving(m) ? -1.12 : 0; let d = depths.get(m); if (!d) depths.set(m, d = { up: want, at: clock });
    d.up += clamp(want - d.up, -.6 * (clock - d.at), .6 * (clock - d.at)); d.at = clock;
    return [listOf(m), trimOf(m), d.up];
  }
  return [listOf(m), trimOf(m), -waterIn(m) * .55];
}
function drawShip(m, left, top) {
  const s = m.squad, p = project(m.x, m.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, h = SHIPS[s.type], far = h.long * 5 + 30;
  if (sx < -far || sy < -far || sx > VW + far || sy > VH + far) return;
  const flag = flagOf(m.team), q = m.sea, [roll, trim, up] = poseOf(m), f = q.holes.length ? tornView(m, () => tornBody(s.type, q.holes), q.holes.join(), s.type, flag, m.yaw, roll, trim, up) : seaView(s.type, flag, m.yaw, roll, trim, up);
  if (up > -.8) drawShadow(f, sx, sy, left, top);
  drawBody(f, sx, sy, p.d);
  if (s.type === 'flattop') drawParked(m, flag, roll, trim, up, left, top); // flattoplook.js
  h.guns.forEach((g, k) => {
    const a = q.guns[k], yaw = m.yaw + a.yaw, back = a.kick > 0 ? -.16 : 0, [x, y, z] = onDeck(m, g[0] + Math.cos(a.yaw) * back, g[4] || 0, SEATS[s.type][k], roll, trim, up), t = project(x, y, z);
    drawBody(seaView(g[3], a.out > 0 ? 2 : flag, yaw), Math.round(t.sx) - left, Math.round(t.sy) - top, t.d + .03);
  });
}
function shipPortrait(type, flag) { // for cards and the report: hull and turrets in one frame
  const yaw = .28, hull = seaView(type, flag, yaw), out = [hull];
  SHIPS[type].guns.forEach((g, k) => { const f = seaView(g[3], flag, yaw + (g[1] ? Math.PI : 0)), [x, y, z] = onDeck({ x: 0, y: 0, yaw }, g[0], g[4] || 0, SEATS[type][k], 0, 0, 0), dx = Math.round((x - y) / R2 * S), dy = Math.round(((x + y) / R2 * SIN - z * COS) * S); out.push({ n: f.n, c: f.c, x: f.x.map(v => v + dx), y: f.y.map(v => v + dy) }); });
  return out;
}
