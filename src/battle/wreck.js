// What is seen when a building gives way: its own pixels break into blocks and fall, bricks fly out and bounce,
// dust rolls away from the walls, the view shakes, and the place smokes for a while. Only a picture: hit points,
// walking and cover change at once in batter(), and nothing here feeds back into the fighting.
'use strict';
const WRECK = { gravity: 15, bricks: 90, lie: 7, smoke: [30, 24], shake: .55 }; // smoke: seconds, for a damaged house and for rubble
let slides = [], bricks = [], clouds = [], embers = [], jolt = 0, wreckOf = null;

function snapHouse(house) { // the building as it looks now, taken just before its picture changes
  const [x0, y0, x1, y1] = house.box, i = [], c = [], d = [];
  for (let y = y0; y < y1; y++) for (let n = y * MAP_W + x0; n < y * MAP_W + x1; n++) if (map.owner[n] === house.id) { i.push(n); c.push(map.pix[n]); d.push(map.zb[n]); }
  return { i, c, d };
}
function breakHouse(house, old, spot) { // after the change: whatever is no longer part of the picture comes down
  sameBattle();
  const whole = house.stage > 1, mid = middle(house), [x0, y0, x1, y1] = house.rect, from = spot || mid, seed = Math.random() * 99 | 0;
  const px = [], color = [], tones = [], wide = Math.hypot(x1 - x0, y1 - y0);
  old.i.forEach((n, k) => {
    if (map.zb[n] > old.d[k] - .12) return; // still standing
    // screen position and depth together give back the point in the world
    const a = ((n / MAP_W | 0) + .5 - MAP_OY) / S, u = (n % MAP_W + .5 - MAP_OX) / S, v = a * SIN + old.d[k] * COS, z = old.d[k] * SIN - a * COS, x = (u + v) / R2, y = (v - u) / R2;
    // blocks of about a metre keep together; the wall that was struck goes first and the rest follows
    const bx = Math.floor(x * 1.15), by = Math.floor(y * 1.15), bz = Math.floor(z * 1.3), h1 = hash(bx + bz * 7, by + seed), h2 = hash(by + bz * 5, bx + seed + 9);
    const late = Math.min(.55, Math.hypot(x - from.x, y - from.y) / wide * .5) + hash(bx, by + seed) * .14 + h1 * .05, out = (.5 + z * .16) * (whole ? 1 : .6);
    px.push(x, y, z, late, clamp((x - mid.x) * .5, -1, 1) * out + (h1 - .5) * .5, clamp((y - mid.y) * .5, -1, 1) * out + (h2 - .5) * .5);
    color.push(old.c[k]);
    if (k % 37 === 0) tones.push(old.c[k]);
  });
  slides.push({ p: Float32Array.from(px), c: Uint32Array.from(color), age: 0 });
  const tall = house.height * .5, n = whole ? WRECK.bricks : 30;
  for (let k = 0; k < n; k++) {
    const side = Math.random() < .5, x = side ? x1 : lerp(x0, x1, Math.random()), y = side ? lerp(y0, y1, Math.random()) : y1, back = Math.random() < .25;
    throwBrick(back ? lerp(x0, x1, Math.random()) : x, back ? y0 : y, Math.random() * tall, tones, whole ? 1 : .7, Math.random() * (whole ? .7 : .2), mid);
  }
  for (let k = 0; k < (whole ? 70 : 16); k++) { // low dust rolling outwards
    const a = Math.random() * 6.283, c = Math.cos(a), s = Math.sin(a), v = (whole ? 2.4 : 1.3) + Math.random() * 2.6;
    clouds.push({ x: mid.x + c * (x1 - x0) * .45, y: mid.y + s * (y1 - y0) * .45, z: .3 + Math.random(), vx: c * v, vy: s * v, vz: .25 + Math.random() * .5, r: 4 + Math.random() * 5, age: -Math.random() * (whole ? .8 : .2), long: 1.8 + Math.random() * 1.8, low: true });
  }
  if (whole) for (let k = 0; k < 26; k++) clouds.push({ x: lerp(x0, x1, Math.random()), y: lerp(y0, y1, Math.random()), z: Math.random() * tall, vx: Math.random() - .3, vy: Math.random() - .6, vz: 1.6 + Math.random() * 2.2, r: 4 + Math.random() * 5, age: -.15 - Math.random() * .9, long: 2.4 + Math.random() * 2.2 }); // and a column above
  embers = embers.filter(e => e.house !== house); embers.push({ house, x: mid.x, y: mid.y, z: whole ? .8 : house.height - 4, at: battle.time + (whole ? .9 : 0), long: WRECK.smoke[whole ? 1 : 0] });
  shakeFrom(mid.x, mid.y, whole ? 1 : .4);
  hear('stone', mid.x, mid.y, { late: .45 }); if (whole) { hear('blast', mid.x, mid.y, { loud: .5, late: .3 }); hear('stone', mid.x, mid.y, { late: .95 }); }
}
function chipHouse(house, spot) { // a hit that changes nothing yet still knocks something off
  sameBattle();
  if (!spot || !shownAt(spot.x, spot.y)) return;
  const [x0, y0, x1, y1] = house.rect, x = clamp(spot.x, x0, x1), y = clamp(spot.y, y0, y1), at = project(x, y, 1.2), i = clamp(at.sy | 0, 0, MAP_H - 1) * MAP_W + clamp(at.sx | 0, 0, MAP_W - 1);
  const tones = [map.owner[i] === house.id ? map.pix[i] : rgb(...RUBBLE), rgb(...RUBBLE)];
  for (let k = 0; k < 14; k++) throwBrick(x, y, .8 + Math.random() * 1.6, tones, .75, 0, middle(house));
  for (let k = 0; k < 5; k++) clouds.push({ x, y, z: 1 + Math.random(), vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1, vz: .5 + Math.random(), r: 2 + Math.random() * 2.5, age: -Math.random() * .1, long: .9 + Math.random() * .7 });
  shakeFrom(x, y, .15);
}
function throwBrick(x, y, z, tones, force, late, mid) {
  const a = Math.atan2(y - mid.y, x - mid.x) + (Math.random() - .5) * 1.5, v = (1.5 + Math.random() * 5) * force;
  bricks.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (2 + Math.random() * 6) * force, age: -late, size: Math.random() < .3 ? 3 : 2, c: tones[Math.random() * tones.length | 0] || rgb(...RUBBLE), long: WRECK.lie * (.5 + Math.random() * .5) });
}
function shakeFrom(x, y, force) { // only what happens in or near the view moves it
  const p = project(x, y, 0), out = Math.max(Math.abs(p.sx - cam.x) / VW, Math.abs(p.sy - cam.y) / VH);
  if (!STILL && out < .75) jolt = Math.max(jolt, force);
}
function shaking() { return jolt > .02 ? [Math.round(Math.sin(clock * 71) * jolt * 3), Math.round(Math.sin(clock * 93 + 1) * jolt * 2.4)] : [0, 0]; }

function sameBattle() { if (wreckOf !== battle) { wreckOf = battle; slides = []; bricks = []; clouds = []; embers = []; jolt = 0; } }
function stepWreck(dt) {
  sameBattle();
  jolt = Math.max(0, jolt - dt / WRECK.shake);
  for (const s of slides) s.age += dt;
  for (const b of bricks) {
    if ((b.age += dt) < 0 || b.still) continue;
    b.vz -= WRECK.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.z > 0) continue;
    b.z = 0; b.vx *= .45; b.vy *= .45; b.vz *= -.32;
    if (b.vz < .9) b.still = true;
  }
  for (const c of clouds) { if ((c.age += dt) < 0) continue; const slow = Math.exp(-dt * 1.5); c.vx *= slow; c.vy *= slow; c.x += (c.vx + .35) * dt; c.y += (c.vy - .35) * dt; c.z += c.vz * dt; }
  if (slides.length) slides = slides.filter(s => s.age < 2.2);
  if (bricks.length) bricks = bricks.filter(b => b.age < b.long);
  if (clouds.length) clouds = clouds.filter(c => c.age < c.long);
  if (embers.length) embers = embers.filter(e => battle.time - e.at < e.long);
}

function drawFalling(left, top) { // before the men, with real depth, so they stand in front of it or behind it
  if (wreckOf !== battle) return;
  for (const s of slides) {
    const p = s.p, c = s.c;
    for (let k = 0, n = 0; k < c.length; k++, n += 6) {
      const t = Math.max(0, s.age - p[n + 3]), z = p[n + 2] - .5 * WRECK.gravity * t * t;
      if (z < 0 && t) continue;
      const x = p[n] + p[n + 4] * t, y = p[n + 1] + p[n + 5] * t, v = (x + y) / R2;
      const ix = Math.floor(MAP_OX + (x - y) / R2 * S) - left, iy = Math.floor(MAP_OY + (v * SIN - z * COS) * S) - top;
      if (ix < 0 || iy < 0 || ix >= VW || iy >= VH) continue;
      const i = iy * VW + ix, d = v * COS + z * SIN;
      if (d > vz[i]) { vz[i] = d; view[i] = c[k]; }
      if (t && ix + 1 < VW && d - .05 > vz[i + 1]) { vz[i + 1] = d - .05; view[i + 1] = c[k]; } // closes the gaps as a block comes apart
    }
  }
  for (const b of bricks) {
    if (b.age < 0) continue;
    const q = project(b.x, b.y, b.z), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top, size = b.age > b.long - .8 ? 1 : b.size;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) dot(x + i, y - j, q.d + .1, b.c);
    for (let i = 0; i < size; i++) dot(x + i, y + 1, q.d + .1, INK); // a dark underside, or it is lost on the ground
  }
}
function drawDust(left, top) {
  if (wreckOf !== battle) return;
  for (const e of embers) {
    const age = battle.time - e.at, g = project(e.x, e.y, e.z), fire = age < e.long * .5;
    if (age < 0) continue;
    for (let n = 0; n < 30; n++) {
      const t = (battle.time * .32 + hash(n, 71)) % 1, w = 5 + t * 10;
      if (hash(n, 73) < age / e.long * 1.2 - .2) continue;
      const x = g.sx - left + (hash(n, 72) - .5) * w + t * 10, y = g.sy - top - t * 34, c = fire && t < .12 ? FLASH[1 + n % 2] : SMOKE[clamp(3 - Math.floor(t * 2.6), 1, 3)];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dot(x + i, y + j, g.d + 4, c);
    }
  }
  for (const c of clouds) {
    if (c.age < 0) continue;
    const life = c.age / c.long, q = project(c.x, c.y, c.z), cx = Math.round(q.sx) - left, cy = Math.round(q.sy) - top, r = c.r * (.6 + life * 1.3), thick = 1.15 - life * 1.15, end = Math.ceil(r);
    if (cx < -end || cy < -end || cx > VW + end || cy > VH + end) continue;
    for (let j = -end; j <= end; j++) for (let i = -end; i <= end; i++) {
      const far = (i * i + j * j * 1.5) / (r * r);
      if (far > 1 || thick * (1.25 - far * .8) < bayerAt(cx + i + left & 3, cy + j + top & 3)) continue;
      dot(cx + i, cy + j, q.d + (c.low ? 3 : 1.2), (c.low ? DUST : SMOKE)[(i + j * 1.6) / r > .55 ? 2 : (i + j * 1.6) / r > -.35 ? 1 : 0]);
    }
  }
}
