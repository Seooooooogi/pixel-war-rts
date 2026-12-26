// The background music: the instruments, and how each kind of piece is arranged for them. How it all works is in tunes.js.
'use strict';
const tuning = {}; // what these parts share: players.js, tunes.js, music.js
{
  Object.assign(tuning, { marchCalm, marchTense, townCalm, townTense, winterCalm, winterTense, desertCalm, autumnCalm, harbourCalm, trenchCalm, plainCalm, railCalm, forgeCalm, band, write, learn });
  /* ---------- the instruments ---------- */
  const breath = ms => new Promise(go => setTimeout(go, ms));
  let echo, noise; // the hall and the hiss, shared by every piece
  function tuneUp() {
    echo = new AudioBuffer({ length: tuning.HZ * 2, sampleRate: tuning.HZ, numberOfChannels: 2 }); noise = new AudioBuffer({ length: tuning.HZ * 4, sampleRate: tuning.HZ, numberOfChannels: 1 });
    for (const c of [0, 1]) { const d = echo.getChannelData(c); let soft = 0; for (let i = 0; i < d.length; i++) { soft += (Math.random() * 2 - 1 - soft) * .45; d[i] = soft * Math.exp(-i / tuning.HZ / .5); } }
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function band(seconds) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * tuning.HZ), tuning.HZ), out = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain();
    room.buffer = echo; wet.gain.value = .5; out.connect(ctx.destination); out.connect(room); room.connect(wet); wet.connect(ctx.destination);
    const seats = {}; // where the players sit, left to right
    const pitch = n => 440 * 2 ** ((n - 69) / 12);
    function shaped(at, long, loud, rise, fall, pan) { // a gain that swells, holds and dies away
      const g = ctx.createGain(), top = at + Math.min(rise, long);
      g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, top); g.gain.setValueAtTime(loud, Math.max(top, at + long)); g.gain.linearRampToValueAtTime(0, Math.max(top, at + long) + fall);
      if (!seats[pan]) { seats[pan] = ctx.createStereoPanner(); seats[pan].pan.value = pan; seats[pan].connect(out); }
      g.connect(seats[pan]); return g;
    }
    function tone(type, hz, at, end, to, bend = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.detune.value = bend; o.connect(to); o.start(at); o.stop(end); return o; }
    function low(hz, to, q = .5) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; f.Q.value = q; f.connect(to); return f; }
    function hit(at, loud, hz, kind, time, pan) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = shaped(at, .002, loud, .002, time, pan);
      s.buffer = noise; f.type = kind; f.frequency.value = hz; f.Q.value = .7; s.connect(f); f.connect(g); s.start(at, Math.random() * .7, time + .01);
    }
    const players = {
      strings(at, n, long, loud, pan = 0) { const f = low(500 + pitch(n) * 2.2, shaped(at, long, loud, .35, .7, pan)); for (const d of [-7, 6]) tone('sawtooth', pitch(n), at, at + long + .75, f, d); },
      bass(at, n, long, loud) { const g = shaped(at, long, loud, .06, .3, 0); tone('triangle', pitch(n), at, at + long + .35, g); tone('sawtooth', pitch(n), at, at + long + .35, low(420, g)); },
      horn(at, n, long, loud, bright = 3, pan = -.15) { // opens as it is blown, with a late, slight waver
        const end = at + long + .3, g = shaped(at, long - .06, loud, .07, .25, pan), f = low(pitch(n), g), o = [tone('sawtooth', pitch(n), at, end, f, -3), tone('triangle', pitch(n), at, end, f, 3)];
        f.frequency.setValueAtTime(pitch(n), at); f.frequency.linearRampToValueAtTime(pitch(n) * bright, at + .14); f.frequency.linearRampToValueAtTime(pitch(n) * bright * .7, at + Math.max(.2, long));
        if (long > 1) { const w = ctx.createGain(); w.gain.setValueAtTime(0, at + .4); w.gain.linearRampToValueAtTime(9, at + 1); tone('sine', 5, at, end, w); for (const v of o) w.connect(v.detune); }
      },
      harp(at, n, loud, pan) { const g = shaped(at, .004, loud, .004, 1.1, pan); tone('triangle', pitch(n), at, at + 1.1, g); },
      bow(at, n, loud, pan) { const f = low(1300, shaped(at, .05, loud, .008, .12, pan), 1); for (const d of [-6, 6]) tone('sawtooth', pitch(n), at, at + .18, f, d); },
      drum(at, n, loud) { const o = tone('sine', pitch(n) * 1.25, at, at + .8, shaped(at, .01, loud, .004, .75, .1)); o.frequency.setTargetAtTime(pitch(n), at, .03); hit(at, loud * .35, 500, 'lowpass', .07, .1); },
      bell(at, n, loud, pan) { for (const [k, v, t] of [[1, 1, 2.6], [3, .22, 1.3], [5.4, .1, .5]]) tone('sine', pitch(n) * k, at, at + t + .02, shaped(at, .005, loud * v, .005, t, pan)); },
      brush(at, loud) { hit(at, loud, 7500, 'highpass', .04, -.3); },
      snare(at, loud) { hit(at, loud, 2600, 'bandpass', .11, .2); tone('triangle', 190, at, at + .06, shaped(at, .002, loud * .5, .002, .05, .2)); },
    };
    if (tuning.extras) Object.assign(players, tuning.extras({ ctx, noise, pitch, shaped, tone, low, hit })); // more instruments, see players-more.js
    // the notes are only noted down at first and set up a few at a time, so the game's own drawing is never held up
    const sheet = [], b = {};
    for (const k in players) b[k] = (...note) => { sheet.push([k, note]); };
    b.done = async () => {
      for (let t = performance.now(); sheet.length;) { const [k, note] = sheet.pop(); players[k](...note); if (performance.now() - t > 4) { await breath(8); t = performance.now(); } }
      return ctx.startRendering();
    };
    return b;
  }

  /* ---------- the arrangements ---------- */
  function theme({ beat, chords, tune }) {
    const b = band(chords.length * 4 * beat + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * beat, late = bar >= 8, run = [held[0], held[1], held[2], held[0] + 12, held[2], held[1], held[2], held[1]];
      held.forEach((n, k) => b.strings(at, n, 4 * beat, late ? .05 : .036, (k - 1) * .5));
      b.bass(at, root, 3.8 * beat, .13);
      run.forEach((n, k) => b.harp(at + k * beat / 2, n + 12, k ? .05 : .07, k % 2 ? .4 : -.4));
      if (late) { b.drum(at, root + 12, .16); for (const [t, v] of [[0, .05], [1, .03], [1.5, .025], [2, .045], [3, .03], [3.25, .02], [3.5, .03], [3.75, .02]]) b.snare(at + t * beat, v); }
    }
    for (const [t, n, l] of tune) { b.horn(t * beat, n, l * beat, .13); if (t >= 40) b.horn(t * beat, n - 12, l * beat, .06, 3, .25); }
    return b.done();
  }
  function marchCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .05, (k - 1) * .5));
      b.bass(at, root, 3.7 * BEAT, .14);
      if (bar % 2 === 0) b.drum(at, root + 12, .12);
      if (bar % 4 === 3) for (const [t, v] of [[2, .03], [2.5, .02], [3, .035], [3.25, .02], [3.5, .03], [3.75, .02]]) b.snare(at + t * BEAT, v);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT, .11, 2.4);
    return b.done();
  }
  function marchTense({ chords }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL), HITS = [[0, 1], [.75, .4], [1, .7], [1.5, .45], [2, .9], [2.75, .4], [3, .7], [3.25, .35], [3.5, .5], [3.75, .4]];
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      const walk = [deep, deep, deep, x, deep, deep, deep, y, deep, x]; // low strings, always leaning on the root
      [0, .5, .75, 1, 1.5, 2, 2.5, 2.75, 3, 3.5].forEach((t, k) => { b.bow(at + t * BEAT, walk[k], t % 1 ? .11 : .17, -.25); b.bow(at + t * BEAT, walk[k] + 12, t % 1 ? .05 : .08, .25); });
      for (const [t, v] of HITS) b.snare(at + t * BEAT, v * .1);
      for (const t of bar % 2 ? [0, 1.5, 2, 3, 3.5] : [0, 2]) b.drum(at + t * BEAT, deep, t ? .2 : .3);
      for (const t of bar % 4 === 3 ? [0, 1.5, 3] : [0]) for (const n of [deep, x, z]) b.horn(at + t * BEAT, n, (t || bar % 4 === 3 ? .8 : 1.6) * BEAT, .06, 4, .2);
    }
    return b.done();
  }
  function townCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, next = tuning.CHORDS[chords[(bar + 1) % 8]][0], to = next < 36 ? next + 12 : next;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .022, (k - 1) * .5));
      for (const [t, n, v] of [[0, deep, .2], [1, deep + 7, .14], [2, deep, .17], [3, to + (to > deep ? -1 : 1), .14]]) b.bass(at + t * BEAT, n, .5 * BEAT, v); // steps towards the next chord
      for (const t of bar % 2 ? [.5, 1.5, 2.5, 3, 3.5] : [.5, 1.5, 2.5, 3.5]) held.forEach((n, k) => b.harp(at + t * BEAT, n, .055, (k - 1) * .4));
      for (let t = 0; t < 4; t += .5) b.brush(at + t * BEAT, t % 1 ? .05 : .025);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .85, .12, 5);
    return b.done();
  }
  function townTense({ chords }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, last = bar % 4 === 3;
      for (let k = 0; k < 16; k++) { const strong = [0, 3, 6, 8, 11, 14].includes(k), t = at + k * BEAT / 4; if (k % 2 && !strong) continue; b.bow(t, strong ? deep : deep + 12, strong ? .17 : .08, -.25); b.bow(t, [x, y, z][k % 3], strong ? .07 : .04, .3); }
      for (const [t, v] of [[0, .3], [.75, .2], [1.5, .24], [2, .26], [2.75, .18], [3.5, .22]]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .1], [1.75, .03], [2.25, .03], [3, .1], ...(last ? [[3.25, .05], [3.5, .07], [3.75, .09]] : [])]) b.snare(at + t * BEAT, v);
      for (let t = 0; t < 4; t += .5) b.brush(at + t * BEAT, .05);
      for (const t of last ? [0, .75, 1.5, 2, 2.75] : [0, .75]) for (const n of [deep + 12, y, z]) b.horn(at + t * BEAT, n, .45 * BEAT, .055, 5, .2);
    }
    return b.done();
  }
  function winterCalm({ chords, tune, horn }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT;
      held.forEach((n, k) => b.strings(at, n + (k ? 12 : 0), 4 * BEAT, k ? .032 : .05, (k - 1) * .6));
      b.bass(at, root, 3.8 * BEAT, .13); b.strings(at, root + 12, 4 * BEAT, .05);
      if (bar % 2 === 0) b.drum(at, root, .14);
      if (horn) held.forEach((n, k) => b.bell(at + (1 + k) * BEAT, n + 12, .05, (k - 1) * .5));
    }
    for (const [k, [t, n, l]] of tune.entries()) if (horn) b.horn(t * BEAT, n, l * BEAT, .13, 2.4); else b.bell(t * BEAT, n, .15, k % 2 ? .35 : -.35);
    return b.done();
  }
  function winterTense({ chords }, BEAT) { // a heartbeat under trembling strings
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      for (let k = 0; k < 24; k++) { const swell = .6 + .4 * Math.sin((k % 12) / 12 * Math.PI); b.bow(at + k * BEAT / 6, k % 2 ? x : y, .075 * swell, -.35); b.bow(at + k * BEAT / 6, k % 2 ? z : y, .06 * swell, .35); }
      for (const [t, v] of [[0, .34], [.33, .22], [2, .3], [2.33, .2], ...(bar % 4 === 3 ? [[3, .2], [3.33, .22], [3.67, .26]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (let t = 0; t < 4; t++) b.bow(at + t * BEAT, deep, t % 2 ? .13 : .18, 0);
      if (bar % 2) for (const n of [deep, x, y]) b.horn(at + 2 * BEAT, n, 1.8 * BEAT, .065, 4, .2);
      b.snare(at + 3 * BEAT, .035); b.snare(at + 3.67 * BEAT, .05);
    }
    return b.done();
  }
  function desertCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT;
      b.strings(at, 38, 4 * BEAT, .095, -.3); b.strings(at, 45, 4 * BEAT, .055, .3); // the drone never moves
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .026, (k - 1) * .5));
      for (const [t, k, v] of [[0, 0, .06], [.75, 1, .04], [1.5, 2, .05], [2, 0, .045], [2.75, 2, .04], [3.5, 1, .04]]) b.harp(at + t * BEAT, held[k] + 12, v, k % 2 ? .4 : -.4);
      b.drum(at, root < 40 ? root + 12 : root, .16); b.drum(at + 2.5 * BEAT, 45, .1);
      for (const [t, v] of [[1, .04], [1.75, .022], [3, .04], [3.25, .02], [3.75, .025]]) b.brush(at + t * BEAT, v);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .95, .13, 4.4, .1);
    return b.done();
  }
  function autumnCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, run = [held[0], held[1], held[2], held[0] + 12, held[2], held[1], held[2], held[1]];
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .032, (k - 1) * .5));
      b.bass(at, root, 1.9 * BEAT, .13); b.bass(at + 2 * BEAT, root + (root < 36 ? 12 : 0), 1.8 * BEAT, .08);
      run.forEach((n, k) => b.harp(at + k * BEAT / 2, n + 12, k ? .045 : .065, k % 2 ? .4 : -.4));
      if (bar % 4 === 0) b.drum(at, root < 36 ? root + 12 : root, .1);
    }
    for (const [t, n, l] of tune) { b.horn(t * BEAT, n, l * BEAT, .1, 2.2); if (l >= 2) b.strings(t * BEAT, n - 12, l * BEAT, .03, .3); }
    return b.done();
  }
  function harbourCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, next = tuning.CHORDS[chords[(bar + 1) % 8]][0], to = next < 36 ? next + 12 : next;
      [[0, deep], [1, held[1] - 12], [2, deep + 7], [3, to + (to > deep ? -1 : 1)]].forEach(([t, n], k) => b.bass(at + t * BEAT, n, .8 * BEAT, k ? .14 : .18));
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .02, (k - 1) * .5); b.harp(at + BEAT, n, .05, (k - 1) * .4); b.harp(at + 2.67 * BEAT, n, .04, (k - 1) * .4); });
      for (const [t, v] of [[0, .03], [1, .05], [1.67, .025], [2, .03], [3, .05], [3.67, .025]]) b.brush(at + t * BEAT, v);
      if (bar % 4 === 0) b.bell(at, held[2] + 12, .06, .5); // a buoy, far out
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .9, .11, 3.6);
    return b.done();
  }
  function trenchCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n - (k ? 0 : 12), 4 * BEAT, .05, (k - 1) * .6));
      b.strings(at, deep, 4 * BEAT, .07); b.bass(at, root, 3.8 * BEAT, .12);
      for (const [t, v] of bar % 2 ? [[1.33, .1], [1.6, .07], [2.9, .12]] : [[.4, .08], [2.2, .13], [2.45, .08], [3.5, .06]]) b.drum(at + t * BEAT, 31 + (bar + t * 7 | 0) % 4, v); // guns beyond the horizon, never quite in time
      if (bar % 4 === 0) b.bell(at, deep + 24, .09, .4);
      if (bar % 4 === 3) for (const [t, v] of [[2, .02], [2.33, .02], [2.67, .02], [3, .03]]) b.snare(at + t * BEAT, v);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .96, .115, 2);
    return b.done();
  }
  function plainCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .032, (k - 1) * .6));
      b.bass(at, deep, 1.4 * BEAT, .13); b.bass(at + 2 * BEAT, deep + 7, 1.4 * BEAT, .1);
      for (let t = 0; t < 4; t++) [[0, 0, .05], [.5, 1, .026], [.75, 2, .034]].forEach(([u, k, v]) => b.harp(at + (t + u) * BEAT, held[k] + 12, v, k % 2 ? .4 : -.4)); // hoofbeats
      for (const [t, v] of [[0, .035], [.5, .015], [.75, .02], [1, .03], [2, .035], [2.5, .015], [2.75, .02], [3, .03]]) b.brush(at + t * BEAT, v);
      if (bar % 2 === 0) b.drum(at, deep, .1);
    }
    for (const [t, n, l] of tune) { b.horn(t * BEAT, n, l * BEAT * .95, .11, 3); if (l >= 2) b.strings(t * BEAT, n + 12, l * BEAT, .014, .4); }
    return b.done();
  }
  function railCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .034, (k - 1) * .5));
      b.bass(at, deep, 1.8 * BEAT, .13); b.bass(at + 2 * BEAT, deep, 1.8 * BEAT, .1);
      for (let t = 0; t < 4; t += 2) for (const [u, v] of [[0, .05], [.25, .035], [1, .03], [1.25, .02]]) { b.brush(at + (t + u) * BEAT, v); b.bow(at + (t + u) * BEAT, u < 1 ? deep : held[0], v * 1.2, u < 1 ? -.3 : .3); } // two axles, then the next two
      if (bar % 2 === 0) b.drum(at, deep, .1);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .95, .115, 3);
    return b.done();
  }
  function forgeCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + tuning.TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = tuning.CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .036, (k - 1) * .5));
      for (const [t, n, v] of [[0, deep, .18], [1.5, deep, .1], [2, deep + 7, .13], [3.5, deep, .1]]) b.bass(at + t * BEAT, n, .45 * BEAT, v);
      b.drum(at, deep, .2); b.drum(at + 2 * BEAT, deep, .14);
      for (const [t, v] of bar % 2 ? [[1, .05], [3, .05], [3.5, .03]] : [[1, .05], [3, .05]]) { b.bell(at + t * BEAT, held[2] + 24, v * .55, .4); b.brush(at + t * BEAT, v); } // a small hammer on the anvil
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .85, .115, 4);
    return b.done();
  }
  const pieces = {}; tuning.pieces = pieces;
  tuning.song = null; let writing = 0; let ready = false;
  // The start screen's pieces take turns (THEMES), and every visit begins with the one after the last that was heard. Only one is kept at a time.
  let composing = false; tuning.compose = async () => {
    if (composing) return; composing = true; // stays so if it fails: then no more music on the start screen
    const up = tuning.THEMES[tuning.turn % tuning.THEMES.length], made = up.play ? await inParts(up) : await theme(up);
    pieces.theme = made; tuning.theme = up; composing = false;
  };
  async function inParts({ beat, meter = 4, loud = 1, chords, tune, play }) { // eight bars at a time, which takes far less time than a long piece at once
    const bar = meter * beat, whole = new AudioBuffer({ length: Math.ceil((chords.length * bar + tuning.TAIL) * tuning.HZ), sampleRate: tuning.HZ, numberOfChannels: 2 });
    for (let from = 0; from < chords.length; from += 8) {
      const part = await play({ beat, meter, from, chords: chords.slice(from, from + 8), tune: tune.filter(([t]) => t >= from * meter && t < (from + 8) * meter).map(([t, n, l]) => [t - from * meter, n, l]) }), start = Math.round(from * bar * tuning.HZ);
      for (const c of [0, 1]) { const to = whole.getChannelData(c), d = part.getChannelData(c), end = Math.min(d.length, to.length - start); for (let i = 0; i < end; i++) to[start + i] += d[i] * loud; }
      await breath(8);
    }
    return whole;
  }
  async function write() { // one piece after another; the browser works them out away from the game's own thread
    if (typeof OfflineAudioContext === 'undefined') return;
    tuneUp(); await tuning.compose();
    while (todo.length) await breath(100); // the sounds of battle come first
    ready = true; learn();
  }
  // only the music of the battlefield being played is kept, to spare a phone's memory
  const songNow = () => typeof chart === 'undefined' ? tuning.SONGS[0] : tuning.SONGS[(chart.song ?? Math.max(0, MAPS.indexOf(chart))) % tuning.SONGS.length];
  async function learn() {
    if (!ready || tuning.song === songNow()) return;
    tuning.song = songNow(); const mine = tuning.song, turn = ++writing;
    for (const k in pieces) if (k !== 'theme') delete pieces[k];
    for (const k of new Set(mine.order.map(o => o[0]))) for (const layer of ['calm', 'tense']) {
      const made = await mine[layer](mine.sections[k], mine.beat);
      if (turn !== writing) return; // another map was picked meanwhile
      pieces[k + layer] = made;
    }
  }
}
