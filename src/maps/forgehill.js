// Hills on a map somebody has drawn. mapforge.js turns them into a battlefield, editor.js raises and lowers them; what height does to a fight is FRONT.high in terrain-more.js.
//   plan.hills   '' on flat ground, else one letter for each cell of the drawing, in the order of plan.cells: 'a' is level ground, every letter further is FORGE.hill.step higher
// No slope is ever steeper than FORGE.hill.side allows, so men and vehicles get up everywhere, and nothing on the far side is hidden from the eye. Water, bridges and the rim of the
// field lie at the bottom. Houses and headquarters stand on level ground: settle() cuts a terrace for them.
'use strict';
FORGE.hill = {
  step: .2, top: 18, side: 3, corner: 4, bend: .45, // height of a letter, the highest letter, how many letters the next cell may differ, and the next one over the corner; how far, in units, edges are bent out of the straight
  rim: .88, pad: 1.6, home: 2.6,            // where the field ends for hills; level ground round a house, and round a headquarters from its middle
  heights: { low: ['낮은 언덕', 6], mid: ['언덕', 12], high: ['높은 고지', 18], flat: ['평지로', 0] },
};
const forgeHill = (() => {
  const N = FORGE.side, WIDTH = FORGE.wide, H = FORGE.hill, FIRST = -N * WIDTH / 2, FAR = 999, A = 97, CLIMB = 1.2247; // CLIMB: how far along x and y a line of sight runs while it sinks by one
  const middle = k => FIRST + (k + .5) * WIDTH;
  const rim = Array.from({ length: N * N }, (_, k) => edgeOf(middle(k % N), middle(k / N | 0)) > H.rim);
  function spread(h) { // the highest ground that is nowhere above h and nowhere too steep
    const out = Int16Array.from(h), take = (k, i, j, n) => { if (i >= 0 && j >= 0 && i < N && j < N) out[k] = Math.min(out[k], out[j * N + i] + n); };
    for (let k = 0; k < N * N; k++) { const i = k % N, j = k / N | 0; take(k, i - 1, j, H.side); take(k, i, j - 1, H.side); take(k, i - 1, j - 1, H.corner); take(k, i + 1, j - 1, H.corner); }
    for (let k = N * N - 1; k >= 0; k--) { const i = k % N, j = k / N | 0; take(k, i + 1, j, H.side); take(k, i, j + 1, H.side); take(k, i + 1, j + 1, H.corner); take(k, i - 1, j + 1, H.corner); }
    return out;
  }
  const read = text => text ? Int16Array.from(text, c => c.charCodeAt(0) - A) : new Int16Array(N * N);
  const write = h => h.some(v => v) ? String.fromCharCode(...Array.from(h, v => v + A)) : '';
  function sunken(h, cells) { // water and the rim at the bottom, and slopes one can walk
    const low = Int16Array.from(h, (v, k) => rim[k] ? 0 : clamp(v, 0, H.top));
    for (let k = 0; k < N * N; k++) if ('~fb'.includes(cells[k])) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = k % N + i, b = (k / N | 0) + j; if (a >= 0 && b >= 0 && a < N && b < N) low[b * N + a] = 0; }
    return spread(low);
  }
  function force(h, want) { // want: the letter some cells must have, FAR for the rest. Whatever lies around follows only as far as it has to
    const most = spread(want), least = spread(want.map(v => v === FAR ? FAR : -v));
    return h.map((v, k) => { const up = most[k], down = -least[k]; return down > up ? (up + down) >> 1 : clamp(v, down, up); });
  }
  const under = ([a, b, c, d]) => { const out = []; for (let k = 0; k < N * N; k++) { const x = middle(k % N), y = middle(k / N | 0); if (x > a && x < c && y > b && y < d) out.push(k); } return out; };
  function settled(h, plan) {
    const pads = [];
    for (const it of plan.items) if (FORGE.things[it[0]].solid) { const [a, b, c, d] = forge.rectOf(it); pads.push(under([a - H.pad, b - H.pad, c + H.pad, d + H.pad])); }
    for (const k of [0, 10]) { const [x, y] = plan.points[k]; pads.push(under([x - H.home, y - H.home, x + H.home, y + H.home])); }
    let now = sunken(h, plan.cells);
    for (let n = 0; n < 10; n++) {
      const want = new Int16Array(N * N).fill(FAR); let uneven = false;
      for (const p of pads) {
        const v = Math.round(p.reduce((a, k) => a + now[k], 0) / (p.length || 1));
        for (const k of p) { if (now[k] !== v) uneven = true; want[k] = want[k] === FAR ? v : Math.min(want[k], v); }
      }
      if (!uneven) break;
      now = sunken(force(now, want), plan.cells);
    }
    return now;
  }
  const settle = plan => plan.hills ? write(settled(read(plan.hills), plan)) : ''; // after houses, headquarters or water have changed
  function raise(plan, cells, height) { // these cells get this height
    const want = new Int16Array(N * N).fill(FAR);
    for (const k of cells) want[k] = height;
    return write(settled(force(read(plan.hills), want), plan));
  }
  function clean(text, cells) { // from storage or from somebody else
    if (text === undefined || text === null || text === '') return '';
    if (typeof text !== 'string' || text.length !== N * N || [...text].some(c => c < 'a' || c.charCodeAt(0) - A > H.top)) throw Error('wrong hills');
    return write(sunken(read(text), cells));
  }

  /* ---------- the battlefield ---------- */
  function shape(text) { // lift(x, y) and the greatest height
    const h = Float64Array.from(read(text), v => v * H.step), at = (i, j) => h[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)], bend = (x, y, o) => (noise(o + x * .27, o + y * .27) - noise(o - x * .27, o - y * .27)) * H.bend;
    const near = new Uint8Array(N * N); // is there any hill within reach?
    for (let k = 0; k < N * N; k++) if (h[k]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) near[clamp((k / N | 0) + j, 0, N - 1) * N + clamp(k % N + i, 0, N - 1)] = 1;
    const lift = (x, y) => { // rounded between the middles of the cells; the bend takes the straight edges away and is the same after half a turn
      if (!near[clamp(Math.floor((y - FIRST) / WIDTH), 0, N - 1) * N + clamp(Math.floor((x - FIRST) / WIDTH), 0, N - 1)]) return 0;
      const u = (x + bend(x, y, 60) - FIRST) / WIDTH - .5, v = (y + bend(x, y, 23) - FIRST) / WIDTH - .5, i = Math.floor(u + .5), j = Math.floor(v + .5), p = u - i, q = v - j;
      const a = (.5 - p) * (.5 - p) / 2, b = .75 - p * p, c = (.5 + p) * (.5 + p) / 2, row = n => a * at(i - 1, n) + b * at(i, n) + c * at(i + 1, n);
      return (.5 - q) * (.5 - q) / 2 * row(j - 1) + (.75 - q * q) * row(j) + (.5 + q) * (.5 + q) / 2 * row(j + 1);
    };
    return { lift, most: h.reduce((a, b) => Math.max(a, b), 0) + .05 };
  }
  function sight(t, most, least, x, y) { // like hitGround(), but the ground may also lie below level: a trench
    for (let h = most; h > least; h -= .05) if (heightIn(t, x + h * CLIMB, y + h * CLIMB) >= h) return h;
    return least;
  }
  const EARTH = { summer: [[96, 78, 56], [120, 98, 68], [142, 118, 82], [164, 140, 100]], autumn: [[88, 66, 48], [112, 86, 60], [136, 108, 74], [158, 130, 92]], winter: [[92, 92, 108], [118, 118, 132], [146, 146, 158], [172, 174, 184]], desert: [[142, 104, 74], [164, 124, 88], [186, 146, 106], [206, 168, 126]] };
  function light(c, t, x, y, most, ix, iy, look, soft) { // from the left, as in maps-high.js. The slope is worn into steps, and where grass or snow has slid off (soft: it may) bare earth shows
    const h = heightIn(t, x, y), a = heightIn(t, x + .5, y) - heightIn(t, x - .5, y), b = heightIn(t, x, y + .5) - heightIn(t, x, y - .5), side = a - b, near = a + b, steep = Math.hypot(a, b);
    if (h < .02 && steep < .02) return c;
    const step = (h + (noise(x * .45, y * .45) - .5) * .26) / .6 % 1, slope = clamp((steep - .1) / .16, 0, 1), edge = slope * (step < .2 ? -.24 : step > .82 ? .12 : 0);
    if (soft && slope > .5 && (step < .3 || noise(x * .7 + 9, y * .7) > .66) && noise(x * 1.1, y * 1.1 + 5) > .3) c = toneOf(EARTH[look], .34 + (noise(x * 2.2, y * 2.2) - .5) * .7, ix, iy);
    const k = clamp(1 + side * (side > 0 ? .7 : 1.05) + near * .3 + h / most * .1 + edge, .42, 1.3), n = (Math.floor(k * 12 + bayerAt(ix, iy) * .8) + .1) / 12;
    return rgb(Math.min(255, (c & 255) * n), Math.min(255, (c >> 8 & 255) * n), Math.min(255, (c >> 16 & 255) * (n < 1 ? 1 - (1 - n) * .7 : n)));
  }
  return { settle, raise, clean, shape, sight, light, read, CLIMB };
})();
