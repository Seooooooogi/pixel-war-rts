// The same sums on every machine. Chrome, Safari and Firefox may disagree about the last digit of Math.sin and its relatives, and in a match
// between two browsers that is enough for the two battlefields to drift apart. These use only + - * / and Math.sqrt, which are exact everywhere.
// Has to be the first script: some places on the maps are worked out while the files load. Right to within the last digit or two; about as fast.
'use strict';
const ROUGH = { sin: Math.sin, exp: Math.exp }; // the browser's own, several times as fast: for sounds only, never for the battle
{
  const HALF_PI = 1.5707963267948966, PI_A = 1.57079632673412561417, PI_B = 6.07710050650619224932e-11, LN2_A = 6.93147180369123816490e-01, LN2_B = 1.90821492927058770002e-10;
  const sinOf = (x, y) => { const z = x * x, v = z * x, r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))); return x - ((z * (.5 * y - v * r) - y) + v * 1.66666666666666324348e-01); };
  const cosOf = (x, y) => { const z = x * x, r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))), h = .5 * z, w = 1 - h; return w + (((1 - w) - h) + (z * r - x * y)); };
  const wave = (x, shift) => { // the quarter turn nearest to x, and what is left in two parts
    const n = Math.round(x / HALF_PI), a = x - n * PI_A, b = n * PI_B, y = a - b, rest = (a - y) - b, q = n > -1e9 && n < 1e9 ? n + shift & 3 : ((n + shift) % 4 + 4) % 4; // the remainder of a fraction is slow
    return q === 0 ? sinOf(y, rest) : q === 1 ? cosOf(y, rest) : q === 2 ? -sinOf(y, rest) : -cosOf(y, rest);
  };
  const HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00], LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  const atan = v => {
    let x = Math.abs(v), k = -1;
    if (!(x < 1e17)) return x === x ? v > 0 ? HALF_PI : -HALF_PI : NaN;
    if (x >= .4375) { if (x < .6875) { k = 0; x = (2 * x - 1) / (2 + x); } else if (x < 1.1875) { k = 1; x = (x - 1) / (x + 1); } else if (x < 2.4375) { k = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { k = 3; x = -1 / x; } }
    const z = x * x, w = z * z;
    const s = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02)))));
    const t = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
    const r = k < 0 ? x - x * (s + t) : HI[k] - ((x * (s + t) - LO[k]) - x);
    return v < 0 ? -r : r;
  };
  const TWOS = new Float64Array(2047); // 2 to the power of -1023 to 1023
  for (let n = 0, v = 1; n < 1024; n++, v *= 2) { TWOS[1023 + n] = v; TWOS[1023 - n] = 1 / v; }
  const exp = x => {
    if (x !== x) return NaN;
    if (x > 709.7) return Infinity;
    if (x < -708) return 0;
    const n = Math.round(x / Math.LN2), r = (x - n * LN2_A) - n * LN2_B;
    let sum = 1 + r / 14; // written out, as a loop over these is much slower
    sum = 1 + sum * r / 13; sum = 1 + sum * r / 12; sum = 1 + sum * r / 11; sum = 1 + sum * r / 10; sum = 1 + sum * r / 9; sum = 1 + sum * r / 8; sum = 1 + sum * r / 7;
    sum = 1 + sum * r / 6; sum = 1 + sum * r / 5; sum = 1 + sum * r / 4; sum = 1 + sum * r / 3; sum = 1 + sum * r / 2; sum = 1 + sum * r;
    return n > 1023 ? Infinity : sum * TWOS[n + 1023]; // powers of two are exact
  };
  const log = x => {
    if (!(x > 0)) return x === 0 ? -Infinity : NaN;
    if (x === Infinity) return x;
    let n = 0;
    while (x > 1.4142135623730951) { x /= 2; n++; }
    while (x < .7071067811865476) { x *= 2; n--; }
    const s = (x - 1) / (x + 1), z = s * s;
    let sum = 0;
    for (let k = 21; k > 0; k -= 2) sum = sum * z + 1 / k;
    return n * LN2_A + (2 * s * sum + n * LN2_B);
  };
  const pow = (x, y) => {
    if (y === Math.floor(y) && Math.abs(y) <= 64) { let out = 1, base = x; for (let n = Math.abs(y); n; n = Math.floor(n / 2), base *= base) if (n % 2) out *= base; return y < 0 ? 1 / out : out; }
    return x === 0 ? y > 0 ? 0 : Infinity : exp(y * log(x));
  };
  Math.sin = x => wave(+x, 0);
  Math.cos = x => wave(+x, 1);
  Math.atan = atan;
  Math.atan2 = (y, x) => {
    if (x !== x || y !== y) return NaN;
    if (y === 0) return x > 0 || Object.is(x, 0) ? y : Object.is(y, -0) ? -Math.PI : Math.PI;
    if (x === 0) return y > 0 ? HALF_PI : -HALF_PI;
    const a = atan(Math.abs(y / x)), r = x > 0 ? a : Math.PI - (a - 1.2246467991473532e-16);
    return y < 0 ? -r : r;
  };
  Math.hypot = (x = 0, y = 0, z = 0) => Math.sqrt(x * x + y * y + z * z);
  Math.exp = exp; Math.log = log; Math.pow = pow;
  Math.cbrt = x => x === 0 ? x : x < 0 ? -exp(log(-x) / 3) : exp(log(x) / 3);
}
