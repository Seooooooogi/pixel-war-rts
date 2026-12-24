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

/* ---------- going down ---------- */
const halves = new WeakMap(), halfOf = (k, n) => { let h = halves.get(k); if (!h) halves.set(k, h = [{}, {}]); return h[n]; }; // what the pictures of a sinking ship are kept under
function drawSinking(k, left, top) {
  const h = SHIPS[k.type], age = battle.time - k.at, q = Math.min(1.15, age / k.long), stays = wreckStays(k), high = bodyOf(k.type).high, e = v => ease(clamp(v, 0, 1)), flag = k.flag, ends = [];
  const floor = v => stays ? Math.max(v, -high * .42) : v, start = k.dive ? -1.1 : -.15;
  if (k.how === 'break' || k.how === 'boom') { // the two halves tilt towards the break
    const a = h.long / 2, sharp = (k.how === 'boom' ? .95 : .75) * (stays ? .4 : 1), tip = sharp * e(q * 1.7), up = floor(start - e(q * 1.1 - .1) * h.long * .3 - q * .3);
    for (const [from, to, way] of [[k.cut, a, -1], [-a, k.cut, 1]]) { const mid = (from + to) / 2, half = (to - from) / 2; ends.push({ from, to, mid, trim: way * tip, roll: k.side * q * .25, up: up + Math.sin(tip) * half * .35, off: mid * (1 + e(q * 2) * .1) }); }
  } else {
    const roll = k.how === 'roll' ? k.roll + (k.side * 2.95 - k.roll) * e(q * 1.35) : k.roll + k.side * q * .2, way = k.how === 'bow' ? 1 : k.how === 'stern' ? -1 : 0;
    const trim = k.trim + way * e(q * 1.25) * (stays ? .2 : h.long > 9 ? .8 : 1), up = floor(k.how === 'settle' ? start - e(q) * (high + .6) : k.how === 'roll' ? start - Math.max(0, q - .45) * 4.4 : start + Math.sin(Math.abs(trim)) * h.long * .16 - e(q * 1.15 - .15) * (h.long * .5 + 1.4));
    ends.push({ from: -99, to: 99, mid: 0, trim, roll, up, off: 0, whole: true });
  }
  for (const [n, d] of ends.entries()) {
    const o = halfOf(k, n), x = k.x + Math.cos(k.yaw) * d.off, y = k.y + Math.sin(k.yaw) * d.off, p = project(x, y, 0);
    const f = tornView(o, () => tornBody(k.type, k.holes, d.from, d.to, d.mid), 'gone', k.type, flag, k.yaw, d.roll, d.trim, d.up);
    drawBody(f, Math.round(p.sx) - left, Math.round(p.sy) - top, p.d);
    h.guns.forEach((g, i) => { // the turrets go down with her, and fall off when she turns over
      if (g[0] < d.from || g[0] >= d.to || Math.abs(d.roll) > 1.2) return;
      const [gx, gy, z] = onDeck({ x, y, yaw: k.yaw }, g[0] - d.mid, g[4] || 0, SEATS[k.type][i], d.roll, d.trim, d.up), t = project(gx, gy, z);
      if (z > -.1) drawBody(seaView(g[3], 2, k.yaw + k.guns[i]), Math.round(t.sx) - left, Math.round(t.sy) - top, t.d + .03);
    });
    if (q < .8 && !k.dive) plume(x, y, Math.max(.3, 1 + d.up), 1 - q * .8, true, n * 31 + 7, left, top);
  }
  if (q < 1.1) for (let n = 0; n < 26 + h.long * 7; n++) { // water boiling over her
    const a = hash(n, 5) * 6.283, r = Math.sqrt(hash(n, 6)), t = STILL ? .5 : (battle.time * .8 + hash(n, 7)) % 1, f = (hash(n, 8) - .5) * h.long * (1 - q * .3), g = project(k.x + Math.cos(k.yaw) * f + Math.cos(a) * r * (.6 + h.wide * .6), k.y + Math.sin(k.yaw) * f + Math.sin(a) * r * (.6 + h.wide * .6), 0);
    if (t < .25 + q * .6) foam(g.sx - left, g.sy - top, t < .3 ? 7 : 4);
  }
}

/* ---------- on the water ---------- */
function foam(x, y, v) { onWater(x | 0, y | 0, left0, top0, v > 5 ? 3 : v > 4 ? 2 : 1); } // v: 4 faint to 7 white; the tables are in ambient.js
let left0 = 0, top0 = 0;
const FOAM = [rgb(236, 246, 240), rgb(188, 220, 220), rgb(136, 186, 194)], OIL = [.42, .4, .5];
const wakeTrails = new WeakMap();
function drawWake(m, left, top) {
  const h = SHIPS[m.squad.type], under = diving(m), v = Math.abs(m.sea.v);
  let t = wakeTrails.get(m); if (!t) wakeTrails.set(m, t = { list: [], next: 0 });
  if (t.next <= battle.time || t.next > battle.time + 1) { t.next = battle.time + .16; if (v > .3) t.list.push([m.x - Math.cos(m.yaw) * h.long * .42, m.y - Math.sin(m.yaw) * h.long * .42, battle.time, m.yaw, v / h.speed]); }
  while (t.list.length && battle.time - t.list[0][2] > 5.5) t.list.shift();
  const strong = under ? .25 : 1;
  for (const [n, [x, y, at, yaw, k]] of t.list.entries()) {
    const age = (battle.time - at) / 5.5, w = h.wide * .3 + age * h.long * .28 * k;
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      if (hash(n * 3 + j + (at * 7 | 0), s + 9) > (1 - age) * strong * (.5 + k * .5)) continue;
      const r = w * (s * (1 - j * .1)), p = project(x - Math.sin(yaw) * r + (hash(at * 9 | 0, j) - .5) * .4, y + Math.cos(yaw) * r + (hash(at * 9 | 0, j + 4) - .5) * .4, 0);
      foam(p.sx - left, p.sy - top, age < .3 ? 6 : 4); if (age < .5) foam(p.sx - left + 1, p.sy - top, 4);
    }
    if (age < .35 && !under) for (let j = 0; j < 5; j++) { const r = (hash(at * 5 | 0, j) - .5) * h.wide * .8, p = project(x - Math.sin(yaw) * r, y + Math.cos(yaw) * r, 0); if (hash(j, at * 11 | 0) > age * 2) foam(p.sx - left, p.sy - top, 6); }
  }
  if (v > .4 && !under) for (let n = 0; n < 16 * h.wide; n++) { // the bow wave
    const a = hash(n, 2), s = n % 2 ? 1 : -1, back = a * h.long * .42, w = h.wide * (.12 + Math.min(.5, a * 1.1)) + a * .25, f = h.long * .5 - back, p = project(m.x + Math.cos(m.yaw) * f - Math.sin(m.yaw) * w * s, m.y + Math.sin(m.yaw) * f + Math.cos(m.yaw) * w * s, 0);
    if (hash(n, STILL ? 1 : battle.time * 9 | 0) < v / h.speed * (1 - a * .6)) { foam(p.sx - left, p.sy - top, 7); foam(p.sx - left + 1, p.sy - top, 5); }
  }
}
function drawSea(left, top) { // before the ships
  if (!atSea()) return;
  const w = sea(); left0 = left; top0 = top;
  for (const g of w.slicks) {
    const age = battle.time - g.at, r = g.r * Math.min(1, .35 + age * .25), p = project(g.x, g.y, 0), fade = Math.min(1, (g.lasts - age) / 6);
    for (let y = -Math.ceil(r * 5); y <= r * 5; y++) for (let x = -Math.ceil(r * 10); x <= r * 10; x++) {
      const X = Math.round(p.sx) + x - left, Y = Math.round(p.sy) + y - top; if (X < 0 || Y < 0 || X >= VW || Y >= VH) continue;
      const i = (Y + top) * MAP_W + X + left; if (map.kinds[i] !== KIND_WATER || map.covered[i]) continue;
      const d = Math.hypot(x / 10, y / 5) / r + (noise((X + left) * .16, (Y + top) * .3) - .5) * .7; if (d > fade) continue;
      shadeAt(Y * VW + X, d > .8 ? .8 : OIL[0], d > .8 ? .84 : OIL[1], d > .8 ? .9 : OIL[2]);
    }
  }
  for (const m of men) if (m.ship && shown(m.squad)) drawWake(m, left, top);
  for (const t of w.torpedoes) if (t.team === me || allSeen() || shownAt(t.x, t.y)) {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), gone = (NAVY.torpedo.range / NAVY.torpedo.speed - t.left) * NAVY.torpedo.speed;
    for (let k = 0; k < 44; k++) { const r = k * .12; if (r > gone) break; if (hash(k, (t.x + t.y) * 6 | 0) < k / 50) continue; const p = project(t.x - c * r + (hash(k, 3) - .5) * .02 * k, t.y - s * r + (hash(k, 4) - .5) * .02 * k, 0), X = p.sx - left | 0, Y = p.sy - top | 0; flatWater(X, Y, FOAM[k < 12 ? 0 : k < 28 ? 1 : 2]); if (k < 20) flatWater(X + 1, Y, FOAM[1]); }
    for (let k = 0; k < 7; k++) { const p = project(t.x + c * k * .08, t.y + s * k * .08, 0); dot(p.sx - left, p.sy - top, p.d + .4, k > 5 ? RED : INK); dot(p.sx - left, p.sy - top - 1, p.d + .4, INK); }
  }
  for (const n of w.mines) {
    if (!allSeen() && !shownAt(n.x, n.y)) continue;
    const p = project(n.x, n.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top + (STILL ? 0 : Math.round(Math.sin(battle.time * 2 + n.k) * .8)), put = (i, j, c) => dot(x + i, y + j, p.d + .7, c);
    for (let j = -6; j <= 0; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, (j + 2.6) * 1.05) < 3.9) put(i, j, i + j < -5 ? SMOKE[2] : i + j < -1 ? SMOKE[3] : INK);
    for (const [i, j] of [[-4, -6], [0, -8], [4, -6], [-5, -3], [5, -3]]) { put(i, j, RED); }
    for (let a = 0; a < 6.283; a += .4) foam(x + Math.cos(a) * 6, y + 1 + Math.sin(a) * 2.4, 4);
  }
  for (const b of w.boats) {
    if (battle.time < b.at || !allSeen() && b.team !== me && !shownAt(b.x, b.y)) continue;
    const p = project(b.x, b.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top + (STILL ? 0 : Math.round(Math.sin(battle.time * 2.2 + b.yaw))), put = (i, j, c) => dot(x + i, y + j, p.d + .6, c), late = NAVY.boats.lasts - (battle.time - b.at) < 10 && (battle.time * 3 | 0) % 2;
    for (let i = -7; i <= 7; i++) { const e = Math.abs(i) > 5; if (!e) put(i, 1, INK); for (let j = e ? -2 : -1; j < 1; j++) put(i, j, i === -7 || i === 7 ? INK : j < 0 ? WHITE : AMBER); }
    for (const i of [-3, 0, 3]) { put(i, -3, FLAG[b.team]); put(i + 1, -3, FLAG[b.team]); put(i, -2, FLAG[b.team]); put(i + 1, -2, INK); put(i, -4, WHITE); put(i + 1, -4, WHITE); }
    if (!late) for (let a = 0; a < 6.283; a += .3) foam(x + Math.cos(a) * 11, y + Math.sin(a) * 5, 5);
  }
  for (const k of w.sinking) if (allSeen() || k.team === me || shownAt(k.x, k.y)) drawSinking(k, left, top);
  for (const f of w.forts) {
    const p = project(f.x - Math.cos(f.yaw) * (f.kick > 0 ? .15 : 0), f.y - Math.sin(f.yaw) * (f.kick > 0 ? .15 : 0), .35), own = POINTS[f.point].owner;
    drawBody(seaView('shore', f.hp <= 0 ? 2 : own === NONE ? 0 : flagOf(own), f.yaw), Math.round(p.sx) - left, Math.round(p.sy) - top, p.d + .1);
  }
}
function flatWater(x, y, c) { if (x < 0 || y < 0 || x >= VW || y >= VH) return; const i = (y + top0) * MAP_W + x + left0; if (map.kinds[i] === KIND_WATER && !map.covered[i] && !underTree(i)) view[y * VW + x] = c; }
function plume(x, y, z, thick, flame, seed, left, top) { // smoke from a fire or a funnel
  const g = project(x, y, z), n = Math.round((flame ? 42 : 14) * thick), high = flame ? 40 : 20;
  for (let k = 0; k < n; k++) {
    const t = ((STILL ? 3 : battle.time) * (flame ? .42 : .5) + hash(k, seed)) % 1, w = (flame ? 3 : 1) + t * (flame ? 10 : 6), X = g.sx - left + (hash(k, seed + 1) - .5) * w + t * (flame ? 10 : 8), Y = g.sy - top - t * high;
    const c = flame && t < .16 ? FLASH[t < .06 ? 0 : 1 + k % 2] : SMOKE[flame ? clamp(3 - Math.floor(t * 2.7), 1, 3) : k % 2 ? 2 : 1], big = flame || t > .4 ? 2 : 1;
    for (let j = 0; j < big; j++) for (let i = 0; i < big; i++) dot(X + i, Y + j, g.d + 3, c);
  }
}
function drawSeaFire(left, top) { // after the ships: smoke, burning oil, shells and the water they throw up
  if (!atSea()) return;
  const w = sea(); left0 = left; top0 = top;
  for (const m of men) {
    if (!m.ship || !shown(m.squad) || diving(m)) continue;
    const q = m.sea, [roll, trim, up] = poseOf(m), share = m.hp / m.max, h = SHIPS[m.squad.type], fire = q.fire > 0, n = fire ? Math.min(3, 1 + (q.fire * 2.5 | 0)) : share < .35 ? 1 : 0;
    for (let k = 0; k < n; k++) { const at = q.holes[q.holes.length - 1 - k * 2] || [(k - 1) * h.long * .2, 0], [x, y, z] = onDeck(m, at[0], at[1] * .6, .8, roll, trim, up); plume(x, y, z, fire ? .45 + q.fire * .6 : .5, fire, k * 17 + m.squad.id, left, top); }
    if (Math.abs(q.v) > .3 && h.long > 5) { const [x, y, z] = onDeck(m, h.long > 12 ? -.45 : -.2, 0, bodyOf(m.squad.type).high * .62, roll, trim, up); plume(x, y, z, .8, false, m.squad.id, left, top); }
  }
  for (const g of w.slicks) if (g.fire && (allSeen() || shownAt(g.x, g.y))) {
    const age = battle.time - g.at, r = g.r * Math.min(1, .3 + age * .3) * .8, fade = Math.min(1, (g.lasts - age) / 7), n = g.r * g.r * 7 * fade;
    for (let k = 0; k < n; k++) { // tongues of flame, each with a bright foot
      const a = hash(k, 71) * 6.283, d = Math.sqrt(hash(k, 72)) * r, p = project(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, 0), t = ((STILL ? 1 : battle.time * .9) + hash(k, 73)) % 1, h = Math.round((3 + 6 * hash(k, 74)) * Math.sin(t * 3.1416) * (1.25 - d / r * .6)), X = p.sx - left | 0, Y = p.sy - top | 0;
      for (let j = 0; j <= h; j++) { const w = j < h * .5 ? 1 : 0, sway = j > h * .6 ? 1 : 0, c = FLASH[j < h * .3 ? 0 : j < h * .7 ? 1 : 2]; for (let i = -w; i <= w; i++) dot(X + i + sway, Y - j, p.d + .5 + j * .01, i && c === FLASH[0] ? FLASH[1] : c); }
    }
    for (let k = 0; k < Math.ceil(g.r / 1.6); k++) { const a = k * 2.4; plume(g.x + Math.cos(a) * r * .5, g.y + Math.sin(a) * r * .5, .4, fade * .8, true, k * 13 + 3, left, top); }
  }
  for (const r of w.rigs) if (r.hp <= 0) plume(r.x - .4, r.y - .4, 2, r.back > NAVY.rig.back - NAVY.rig.burn ? 1.4 : .5, r.back > NAVY.rig.back - NAVY.rig.burn, 5, left, top);
    else if (r.hp < NAVY.rig.hp * .7) plume(r.x + .6, r.y, 2.4, .6, true, 5, left, top);
  for (const f of w.forts) if (f.hp <= 0) plume(f.x, f.y, .6, .7, f.down > NAVY.fort.down - 15, 9, left, top);
  for (const b of w.shells) {
    if (b.age < 0) continue;
    const q = b.age / b.flight, x = lerp(b.x0, b.x, q), y = lerp(b.y0, b.y, q); if (b.team !== me && !allSeen() && !shownAt(x, y)) continue;
    const z = k => lerp(b.z0, 0, k) + Math.sin(k * 3.1416) * b.high, p = project(x, y, z(q)), o = project(lerp(b.x0, b.x, q - .035), lerp(b.y0, b.y, q - .035), z(Math.max(0, q - .035))), wide = b.size + 1;
    for (let k = 0; k < 5; k++) flat(Math.round(lerp(p.sx, o.sx, k / 4)) - left, Math.round(lerp(p.sy, o.sy, k / 4)) - top, wide, k ? 1 : 2, k < 2 ? INK : FLASH[k < 4 ? 1 : 2]);
    if (b.age < .09) { const g = project(b.x0, b.y0, b.z0), a = Math.atan2(b.y - b.y0, b.x - b.x0), e = project(b.x0 + Math.cos(a), b.y0 + Math.sin(a), b.z0), dx = (e.sx - g.sx) / 10, dy = (e.sy - g.sy) / 10, n = [26, 44, 90][b.size], l = [8, 12, 22][b.size]; for (let k = 0; k < n; k++) { const r = hash(k, 3) * l, s = (hash(k, 5) - .5) * r * .7; dot(g.sx - left + dx * r - dy * s, g.sy - top + dy * r + dx * s, g.d + 3, FLASH[r > l * .65 ? 2 : r > l * .3 ? 1 : 0]); } }
  }
  for (const p of w.splashes) {
    if (p.age < 0 || !allSeen() && !shownAt(p.x, p.y)) continue;
    const g = project(p.x, p.y, 0), t = p.age / 1.5, high = p.size * 21, n = p.size * 46;
    for (let k = 0; k < n; k++) { // a column that rises, hangs and falls apart
      const u = hash(k, p.seed), r = (hash(k, p.seed + 1) - .5) * (3 + t * 9) * p.size * (.5 + u * .7), late = p.age * (1.7 + u), z = high * u * 4 * Math.max(0, late / 2.4 * (1 - late / 2.4)) * 1.1; if (late > 2.4) continue;
      const X = g.sx - left + r, Y = g.sy - top - z; dot(X, Y, g.d + 1.5, FOAM[k % 3 ? 0 : 1]); dot(X, Y + 1, g.d + 1.5, FOAM[k % 2]); dot(X + 1, Y, g.d + 1.5, FOAM[1]);
    }
    for (let a = 0; a < 6.283; a += .16) if (hash(a * 20 | 0, p.seed) > t * .8) foam(g.sx - left + Math.cos(a) * (4 + t * 16) * p.size, g.sy - top + Math.sin(a) * (2 + t * 8) * p.size, 6);
  }
}
const BANKS = []; // one thick cloud drawn beforehand: how white each pixel becomes, 0 to 4
function bankPicture(k) {
  if (BANKS[k]) return BANKS[k];
  const w = 128, h = 76, a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) + (noise(x * .09 + k * 20, y * .16 + k * 9) - .5) * .7 + (noise(x * .25, y * .4 + k * 5) - .5) * .25;
    a[y * w + x] = clamp(Math.floor((1 - d) * 5.5 + (bayerAt(x, y) - .5) * .9), 0, 4);
  }
  return BANKS[k] = { w, h, a };
}
const bankMix = [null, null]; // by day, by night: for each thickness and colour, how it looks through the fog
function mixOf(night) {
  const pale = night ? [104, 112, 142] : [214, 222, 222], t = new Uint8Array(5 * 768);
  for (let v = 0; v < 5; v++) for (let c = 0; c < 3; c++) for (let q = 0; q < 256; q++) t[v * 768 + c * 256 + q] = lerp(q, pale[c], v * .15);
  return bankMix[night] = t;
}
function drawFogBank(c, left, top) { // from drawSmoke() in support.js; the sea and the ships still show faintly through it
  const { w, h, a } = bankPicture(c.k), p = project(c.x, c.y, .6), k = c.r / 5.2, x0 = Math.round(p.sx - w / 2 * k) - left, y0 = Math.round(p.sy - h / 2 * k) - top, W1 = Math.round(w * k), H1 = Math.round(h * k), night = battle.sky?.night ? 1 : 0, mix = bankMix[night] || mixOf(night);
  const cols = Int32Array.from({ length: Math.max(0, W1) }, (_, x) => x / k | 0);
  for (let y = Math.max(0, -y0); y < H1 && y + y0 < VH; y++) for (let x = Math.max(0, -x0), row = (y / k | 0) * w; x < W1 && x + x0 < VW; x++) {
    const v = a[row + cols[x]]; if (!v) continue;
    const i = (y + y0) * VW + x + x0; if (vz[i] < -1e8) continue;
    const q = view[i], n = v * 768; view[i] = 0xff000000 | mix[n + (q & 255)] | mix[n + 256 + (q >> 8 & 255)] << 8 | mix[n + 512 + (q >> 16 & 255)] << 16;
  }
}

/* ---------- signs ---------- */
function drawShipSigns(s, left, top) { // the outline of a chosen ship, how far she shoots, and where she is going
  const m = s.men[0], h = SHIPS[s.type], c = Math.cos(m.yaw), n = Math.sin(m.yaw), a0 = h.long / 2 + .5, b0 = h.wide / 2 + .5;
  for (let a = 0; a < 6.283; a += .5 / (h.long + 4)) { const f = Math.cos(a) * a0, b = Math.sin(a) * b0; groundDot(m.x + c * f - n * b, m.y + n * f + c * b, WHITE, left, top); }
  if (picked.size === 1) for (let a = 0, r = s.type === 'flattop' ? WINGS.reach : h.guns.length ? armsOf(s).range : NAVY.torpedo.range; a < 6.283; a += .04) { const x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (edgeOf(x, y) < .97) groundDot(x, y, YELLOW, left, top); }
  if (m.moving && m.goal) marker(m.goal[0], m.goal[1], WHITE, left, top);
}
const HULL_BADGE = { boat: [3, 7, [[5, 2]]], sub: [2, 9, [[6, 2]]], destroyer: [2, 9, [[4, 1], [8, 1]]], cruiser: [1, 11, [[3, 2], [6, 3], [9, 2]]], battleship: [1, 11, [[3, 3], [5, 5], [6, 5], [9, 3]]], flattop: [0, 13, [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 4], [8, 4], [9, 1], [10, 1], [11, 1], [12, 1]]], lander: [3, 7, [[3, 3], [9, 2]]] };
function drawShipBadge(s, x, y) {
  const [at, wide, towers] = HULL_BADGE[s.type];
  flat(x + at, y + 5, wide, 1, INK); flat(x + at + 1, y + 6, wide - 2, 1, INK);
  for (const [i, h] of towers) flat(x + i, y + 5 - Math.min(4, h), 1, Math.min(4, h), INK);
  if (s.type === 'sub') for (let i = 1; i < 12; i += 2) flat(x + i, y + 7, 1, 1, INK);
  if (waterIn(s.men[0]) > .08) flat(x - 1, y + 16, 15, 3, INK), flat(x, y + 17, Math.round(13 * clamp(waterIn(s.men[0]) / NAVY.drown, 0, 1)), 1, rgb(104, 190, 226)); // how full of water she is
}
