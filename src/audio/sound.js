// Every sound is worked out from noise and sine waves when the page opens; there are no audio files.
// hear(name, x, y) plays at a spot on the map: quieter and duller the further it is outside the view.
// hear(name) without a spot is for the interface.
'use strict';
const RATE = 44100, VOICES = 30;
const LOUD = { // volume, and the shortest gap between two of the same kind
  rifle: [.34, .025], mg: [.3, .03], smg: [.26, .03], coax: [.27, .03], cannon: [.85, .03], at: [.75, .03], mortar: [.42, .03], toss: [.16, .05],
  whistle: [.13, .2], blast: [.8, .04], grenade: [.55, .04], clang: [.5, .05], crack: [.09, .07], stone: [.4, .1], collapse: [.95, .3], snap: [.3, .1], fall: [.16, .06],
  tick: [.12, .03], ack: [.16, .06], no: [.2, .1], retreat: [.24, .3], ready: [.24, .2], taken: [.3, .2], losing: [.3, .2], alarm: [.32, 1], won: [.45, 1], lost: [.45, 1], bird: [.05, .3],
};
const bank = {}, heard = {};
let audio = null, master, mixer, wind, voices = 0, lastShot = -9, nextBird = 3;
let volume = .7, muted = false;
try { const v = JSON.parse(localStorage.getItem('pixelwar-sound')); if (v) { volume = v.volume; muted = v.muted; } } catch { /* private window: start from the default */ }

/* ---------- making the waves ---------- */
const hiss = () => Math.random() * 2 - 1;
const slope = (from, to, t, time) => to + (from - to) * ROUGH.exp(-t / time);
function filter() { // a state variable filter: .low, .band and .high after each push
  const f = { low: 0, band: 0, high: 0, push(v, hz, q = .7) { const g = 2 * ROUGH.sin(Math.PI * Math.min(hz, RATE / 6.5) / RATE); for (let k = 0; k < 2; k++) { f.low += g * f.band * .5; f.high = v - f.low - f.band / q; f.band += g * f.high * .5; } return f; } };
  return f;
}
function wave(seconds, make, peak = .95) { // only the order for a sound: cook() works it out a little at a time with some(), and done() hands it over
  const n = Math.floor(seconds * RATE), out = new Float32Array(n);
  let top = 1e-6, slow = 0, at = 0;
  return {
    some(count) { // true once there is nothing left to do
      const end = Math.min(n, at + count);
      for (let i = at; i < end; i++) { const v = make(i / RATE, i); slow += (v - slow) * .002; out[i] = v - slow; top = Math.max(top, Math.abs(out[i])); }
      at = end; return at === n;
    },
    done() {
      const fade = Math.min(n, RATE * .02);
      for (let i = 0; i < n; i++) out[i] *= peak / top * Math.min(1, (n - i) / fade);
      return out;
    },
  };
}
function turning() { let p = 0; return hz => ROUGH.sin(p += 6.2832 * hz / RATE); } // a sine whose pitch may slide
function gun({ time, sharp, body, from, to, thump, tail }) {
  const a = filter(), b = filter(), low = turning(), pitch = .92 + Math.random() * .16;
  return wave(time, t => {
    const n = hiss(), crack = n * ROUGH.exp(-t / sharp) * 1.3, mid = a.push(n, slope(from, to, t, .03) * pitch).low * ROUGH.exp(-t / body) * 3;
    const far = b.push(n, 620 * pitch).low * (ROUGH.exp(-t / tail) * .3 + (t > .09 ? ROUGH.exp(-(t - .09) / tail) * .22 : 0)); // the shot coming back off the houses
    return Math.tanh((crack + mid + low(slope(thump, 45, t, .03)) * ROUGH.exp(-t / .045) * .4 + far) * 1.7);
  });
}
function boom({ time, body, from, low, sub, debris }) {
  const a = filter(), b = filter(), c = filter(), s = turning(); let bit = 0, hz = 900;
  return wave(time, t => {
    const n = hiss();
    if (t > .12 && Math.random() < debris * ROUGH.exp(-t / (time * .3)) / RATE) { bit = 1; hz = 400 + Math.random() * 1900; }
    bit *= .9965;
    return Math.tanh((n * ROUGH.exp(-t / .008) + a.push(n, slope(from, low, t, .09)).low * ROUGH.exp(-t / body) * 2.6 + s(slope(sub, 27, t, .11)) * ROUGH.exp(-t / (body * .9)) * 1.5 + b.push(n, 240).low * ROUGH.exp(-t / (time * .3)) * .5) * 1.6) + c.push(n * bit, hz, 3).band * .55;
  });
}
function rubble(time, rate, deep) { // stones knocking against each other over a rumble
  const grains = Array.from({ length: 5 }, () => ({ f: filter(), on: 0, hz: 500, fade: .99 })), under = filter();
  return wave(time, t => {
    const shape = Math.min(1, t * 9) * ROUGH.exp(-t / (time * .33)); let v = 0;
    for (const g of grains) {
      if (Math.random() < rate * shape / RATE) { g.on = .4 + Math.random(); g.hz = 180 + Math.random() ** 2 * 1700; g.fade = 1 - 1 / (RATE * (.006 + Math.random() * .03)); }
      g.on *= g.fade; v += g.f.push(hiss() * g.on, g.hz, 2.5).band;
    }
    return Math.tanh(v * 1.4 + under.push(hiss(), 150).low * shape * deep * 4);
  });
}
function notes(list, { hold = .16, edge = 1.6, breath = 0 } = {}) { // [start, pitch, length]; edge adds a brassy rasp
  const end = Math.max(...list.map(n => n[0] + (n[2] || hold))) + .35, f = filter(), voices = list.map(() => [turning(), turning()]);
  return wave(end, t => {
    let v = 0;
    list.forEach(([at, hz, len = hold], k) => { const a = t - at; if (a < 0) return; const e = Math.min(1, a / .014) * (a > len ? ROUGH.exp(-(a - len) / .07) : 1); v += ROUGH.sin(voices[k][0](hz) * edge + voices[k][1](hz * 2.003) * edge * .3) * e; });
    return f.push(v + hiss() * breath * Math.min(1, Math.abs(v)), 2600).low;
  });
}
function clangs() {
  const parts = [430, 1130, 1790, 2710, 3950].map(hz => [turning(), hz * (.9 + Math.random() * .2)]), n = filter();
  return wave(.9, t => Math.tanh(parts.reduce((v, [s, hz], k) => v + s(hz) * ROUGH.exp(-t / (.26 / (1 + k * .7))) / (1 + k * .5), 0) * .8 + n.push(hiss(), 2400).low * ROUGH.exp(-t / .012) * 2.4));
}
function looped(seconds, make) { // the end is blended into the start so that it can repeat
  const over = .15, order = wave(seconds + over, make, .8), n = Math.floor(seconds * RATE), m = Math.floor(over * RATE);
  return { some: order.some, done() {
    const long = order.done(), out = long.slice(0, n);
    for (let i = 0; i < m; i++) { const k = i / m; out[i] = long[i] * Math.sqrt(k) + long[n + i] * Math.sqrt(1 - k); }
    return out;
  } };
}
const RECIPES = {
  rifle: [4, () => gun({ time: .75, sharp: .005, body: .045, from: 5200, to: 700, thump: 190, tail: .16 })],
  mg: [4, () => gun({ time: .34, sharp: .004, body: .032, from: 3600, to: 520, thump: 150, tail: .07 })],
  smg: [4, () => gun({ time: .28, sharp: .003, body: .024, from: 4600, to: 1000, thump: 230, tail: .05 })],
  coax: [3, () => gun({ time: .34, sharp: .003, body: .03, from: 3000, to: 420, thump: 125, tail: .08 })],
  cannon: [3, () => boom({ time: 1.7, body: .2, from: 4200, low: 260, sub: 120, debris: 0 })],
  at: [3, () => boom({ time: 1.3, body: .12, from: 6500, low: 420, sub: 150, debris: 0 })],
  mortar: [2, () => { const f = filter(), s = turning(); return wave(.6, t => Math.tanh(s(slope(260, 95, t, .04)) * ROUGH.exp(-t / .09) * 1.7 + f.push(hiss(), 900, 3).band * ROUGH.exp(-t / .05))); }],
  toss: [2, () => { const f = filter(); return wave(.3, t => f.push(hiss(), slope(500, 1500, t, .1), 2).band * ROUGH.sin(Math.min(1, t / .3) * 3.1416)); }],
  whistle: [2, () => { const s = turning(), f = filter(); return wave(.95, t => (s(slope(1750, 620, t, .7)) * .7 + f.push(hiss(), slope(2000, 800, t, .7), 5).band) * (t / .95) ** 1.6); }],
  blast: [4, () => boom({ time: 2.3, body: .34, from: 2600, low: 130, sub: 85, debris: 60 })],
  grenade: [3, () => boom({ time: 1.3, body: .15, from: 3800, low: 240, sub: 110, debris: 45 })],
  clang: [3, clangs],
  crack: [4, () => { const f = filter(); return wave(.14, t => f.push(hiss(), 1100 + Math.random() * 300, 1.4).band * ROUGH.exp(-t / .02)); }],
  stone: [3, () => rubble(.9, 130, .5)],
  collapse: [2, () => rubble(3.6, 110, 2.4)],
  snap: [3, () => rubble(.6, 60, .1)],
  fall: [3, () => { const f = filter(); return wave(.3, t => f.push(hiss(), slope(700, 160, t, .04)).low * (ROUGH.exp(-t / .05) + (t > .09 ? .6 * ROUGH.exp(-(t - .09) / .04) : 0))); }],
  tick: [1, () => notes([[0, 880, .015]], { edge: .8 })],
  ack: [1, () => notes([[0, 620, .03], [.07, 820, .03]], { edge: 1 })],
  no: [1, () => notes([[0, 210, .06], [.11, 175, .09]])],
  retreat: [1, () => { const s = turning(); return wave(.75, t => (s(2150 + ROUGH.sin(t * 190) * 130) + hiss() * .15) * Math.min(1, t / .02) * (t > .55 ? ROUGH.exp(-(t - .55) / .05) : 1) * (t > .16 && t < .22 ? .1 : 1)); }],
  ready: [1, () => notes([[0, 392, .07], [.12, 523, .16]])],
  taken: [1, () => notes([[0, 392, .09], [.13, 494, .09], [.26, 587, .3]])],
  losing: [1, () => notes([[0, 440, .12], [.17, 349, .3]])],
  alarm: [1, () => notes([[0, 330, .12], [.2, 330, .12], [.4, 262, .4]], { edge: 2.2 })],
  won: [1, () => notes([[0, 392, .16], [.2, 392, .08], [.32, 523, .2], [.56, 659, .2], [.8, 784, 1.1], [.8, 523, 1.1], [.8, 659, 1.1]])],
  lost: [1, () => notes([[0, 392, .3], [.38, 349, .3], [.76, 311, .3], [1.14, 262, 1.2], [1.14, 196, 1.2]], { edge: 1.2 })],
  bird: [3, () => { const s = turning(), base = 2600 + Math.random() * 1200, beats = 3 + Math.random() * 3 | 0; return wave(beats * .13 + .05, t => { const k = t % .13 / .13; return t > beats * .13 ? 0 : s(base + ROUGH.sin(k * 6.28) * 500 - k * 400) * ROUGH.sin(k * 3.1416) ** 2; }); }],
  engine: [1, () => { const f = filter(), a = turning(), b = turning(); return looped(2, t => { const fire = (t * 23) % 1; return Math.tanh(f.push(hiss() * ROUGH.exp(-fire * 5) * 1.5, 300).low * 1.6 + a(23) * .5 + b(46) * .4); }); }],
  tracks: [1, () => { const f = filter(), g = filter(); return looped(2, t => { const k = (t * 9) % 1; return f.push(hiss() * ROUGH.exp(-k * 14), 1500, 4).band + g.push(hiss(), 420).low * .35; }); }],
  wind: [1, () => { const f = filter(), g = filter(); return looped(8, t => f.push(hiss(), 330 + ROUGH.sin(t * 6.2832 / 8) * 140).low * (1 + .4 * ROUGH.sin(t * 6.2832 / 4)) + g.push(hiss(), 3800, .8).band * .05); }],
};
const todo = Object.keys(RECIPES);
const SLICE = 5, SPARE = 10, UNSEEN = 40; // milliseconds of work at a time: between two pictures, at most when the browser has nothing else to do, and in a page nobody is looking at
let oven = null; // the kind of sound being made; it stays in `todo` until all of it is ready
function cook(rest) { // a few milliseconds at a time, so that the picture never waits
  const until = performance.now() + (document.hidden ? UNSEEN : Math.max(SLICE, Math.min(SPARE, rest ? rest.timeRemaining() - 1 : 0)));
  while (todo.length) {
    oven ??= { name: todo[0], made: [], order: null };
    const [n, make] = RECIPES[oven.name];
    oven.order ??= make();
    while (!oven.order.some(256)) if (performance.now() >= until) { if (typeof requestIdleCallback === 'function' && !document.hidden) requestIdleCallback(cook, { timeout: 8 }); else setTimeout(cook, 8); return; } // Safari has no such call
    const data = oven.order.done(), b = new AudioBuffer({ length: data.length, sampleRate: RATE, numberOfChannels: 1 });
    b.copyToChannel(data, 0); oven.made.push(b); oven.order = null;
    if (oven.made.length === n) { bank[oven.name] = oven.made; todo.splice(todo.indexOf(oven.name), 1); oven = null; }
  }
}
function sooner(name) { const k = todo.indexOf(name); if (k > 0) { todo.splice(k, 1); todo.unshift(name); } } // somebody is waiting for this one

/* ---------- playing them ---------- */
function wake() { // browsers allow sound only after a click or a key
  if (typeof AudioContext === 'undefined') return;
  if (!audio) {
    audio = new AudioContext(); master = audio.createGain(); mixer = audio.createGain();
    const press = audio.createDynamicsCompressor();
    press.threshold.value = -16; press.ratio.value = 6; press.attack.value = .003; press.release.value = .22;
    mixer.connect(press); press.connect(master); master.connect(audio.destination); setVolume();
  }
  if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
}
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume().catch(() => {}); });
function setVolume() {
  if (audio) master.gain.setTargetAtTime(muted ? 0 : volume * volume * 1.5, audio.currentTime, .02);
  try { localStorage.setItem('pixelwar-sound', JSON.stringify({ volume, muted })); } catch { /* not kept */ }
}
function placed(x, y) {
  const p = project(x, y, 0), dx = (p.sx - cam.x) / VW, dy = (p.sy - cam.y) / VH, out = Math.hypot(Math.max(0, Math.abs(dx) - .5), Math.max(0, Math.abs(dy) - .5));
  return { gain: (1 - Math.min(.35, Math.hypot(dx, dy) * .35)) / (1 + out * 4) ** 1.4, pan: clamp(dx * 1.3, -.85, .85), hz: 17000 / (1 + out * 9) };
}
function hear(name, x, y, { loud = 1, late = 0 } = {}) {
  if (!audio || audio.state !== 'running') return;
  if (!bank[name]) return sooner(name);
  const now = audio.currentTime, [level, gap] = LOUD[name], spot = x === undefined ? null : placed(x, y);
  if (now + late - (heard[name] ?? -9) < gap || voices >= VOICES + (spot ? 0 : 6) || (spot && spot.gain < .04)) return;
  heard[name] = now + late; if (spot && name !== 'bird') lastShot = now;
  const from = audio.createBufferSource(), g = audio.createGain();
  from.buffer = bank[name][Math.random() * bank[name].length | 0];
  g.gain.value = level * loud * (spot ? spot.gain : 1); from.connect(g);
  if (spot) {
    from.playbackRate.value = .94 + Math.random() * .12;
    const f = audio.createBiquadFilter(), pan = audio.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = spot.hz; pan.pan.value = spot.pan;
    g.connect(f); f.connect(pan); pan.connect(mixer);
  } else g.connect(mixer);
  voices++; from.onended = () => { voices--; g.disconnect(); };
  from.start(now + late);
}
function drone(name) {
  const from = audio.createBufferSource(), g = audio.createGain(), pan = audio.createStereoPanner(), f = audio.createBiquadFilter();
  from.buffer = bank[name][0]; from.loop = true; g.gain.value = 0; f.type = 'lowpass';
  from.connect(g); g.connect(f); f.connect(pan); pan.connect(mixer); from.start(0, Math.random());
  return { from, g, pan, f, set(gain, spot, rate) { const t = audio.currentTime; g.gain.setTargetAtTime(gain, t, .15); if (spot) { pan.pan.setTargetAtTime(spot.pan, t, .1); f.frequency.setTargetAtTime(spot.hz, t, .1); } if (rate) from.playbackRate.setTargetAtTime(rate, t, .25); } };
}
const motors = [];
function hum(live) { // tank engines, wind and birds; called a few times a second
  if (!audio || audio.state !== 'running' || !bank.wind) return;
  if (!wind) { wind = drone('wind'); for (let k = 0; k < 3; k++) motors.push({ engine: drone('engine'), tracks: drone('tracks'), tank: null }); }
  wind.set(live ? .1 : .05, null);
  const near = live ? men.filter(m => m.vehicle).map(m => ({ m, spot: placed(m.x, m.y) })).sort((a, b) => b.spot.gain - a.spot.gain).slice(0, motors.length) : [];
  for (const o of motors) if (!near.some(n => n.m === o.tank)) { o.tank = null; o.engine.set(0); o.tracks.set(0); }
  for (const n of near) {
    const o = motors.find(o => o.tank === n.m) || motors.find(o => !o.tank); if (!o) continue;
    o.tank = n.m; o.engine.set((n.m.moving ? .2 : .09) * n.spot.gain, n.spot, (n.m.moving ? 1.35 : .85) * (CARS[n.m.squad.type]?.hum ?? 1)); o.tracks.set((n.m.moving ? .13 : 0) * (CARS[n.m.squad.type]?.tracks ?? 1) * n.spot.gain, n.spot);
  }
  if (live && audio.currentTime - lastShot > 4 && audio.currentTime > nextBird) { nextBird = audio.currentTime + 2 + Math.random() * 6; const w = unprojectMap(cam.x + (Math.random() - .5) * VW, cam.y + (Math.random() - .5) * VH); hear('bird', w.x, w.y); }
}
