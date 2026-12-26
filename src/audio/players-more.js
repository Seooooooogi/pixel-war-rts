// The background music, second half: more instruments, and how the pieces for the indoor maps, the sea, the landings,
// the abbey and the zombie maps are arranged for them. The notes are in tunes-more.js, how it all works is in tunes.js.
'use strict';
{
  Object.assign(tuning, { officeCalm, stairCalm, roomTense, tunnelCalm, tunnelTense, seaCalm, seaTense, beachCalm, capeCalm, surgeTense, abbeyCalm, abbeyTense, graveCalm, graveTense, ghostCalm, ghostTense, lightCalm, lightTense, letterTheme, marchTheme, dawnTheme, chargeTheme });

  /* ---------- the instruments ---------- */
  // called once for every piece by band() in players.js, which hands over its own tools
  tuning.extras = ({ ctx, noise, pitch, shaped, tone, low, hit }) => {
    const waves = {};
    function voice(parts, hz, at, end, to, bend = 0) { // a tone with overtones of its own
      const name = parts.join(), o = ctx.createOscillator();
      waves[name] ??= ctx.createPeriodicWave(new Float32Array(parts.length + 1), Float32Array.from([0, ...parts]));
      o.setPeriodicWave(waves[name]); o.frequency.value = hz; o.detune.value = bend; o.connect(to); o.start(at); o.stop(end); return o;
    }
    function band(hz, q, to) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; f.connect(to); return f; }
    function waver(o, at, end, rate, wide, wait) { const w = ctx.createGain(); w.gain.value = 0; w.gain.setValueAtTime(0, at + wait); w.gain.linearRampToValueAtTime(wide, at + wait + .5); tone('sine', rate, at, end, w); w.connect(o.detune); }
    function air(at, end, to) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(at, at % .7); s.stop(end); }
    const bent = Float32Array.from({ length: 257 }, (_, k) => Math.tanh((k / 128 - 1) * 3));
    return {
      reed(at, n, long, loud, pan = -.1) { const g = shaped(at, long - .04, loud, .035, .12, pan), o = voice([1, .04, .55, .05, .28, .03, .12], pitch(n), at, at + long + .15, low(pitch(n) * 5, g)); if (long > .9) waver(o, at, at + long + .15, 5, 7, .3); },
      organ(at, n, long, loud, pan = 0) { voice([1, .6, .35, .4, 0, .2, 0, .2], pitch(n), at, at + long + .35, shaped(at, long - .05, loud, .05, .3, pan)); },
      choir(at, n, long, loud, pan = 0) { // two singers through the shape of an open mouth
        const g = shaped(at, long - .1, loud, .25, .55, pan), end = at + long + .6, mouths = [band(620, 3.5, g), band(1080, 6, g), low(pitch(n) * 1.3, g)];
        for (const d of [-9, 8]) { const o = tone('sawtooth', pitch(n), at, end, mouths[0], d); for (const m of mouths.slice(1)) o.connect(m); if (d > 0) waver(o, at, end, 4.6, 14, .3); }
      },
      box(at, n, loud, pan) { for (const [k, v, t] of [[1, 1, 1.5], [2.01, .35, .9], [5.2, .12, .25]]) tone('sine', pitch(n) * k, at, at + t + .02, shaped(at, .003, loud * v, .003, t, pan), n * 37 % 23 - 11); }, // a musical box, a little out of tune
      wood(at, n, loud, pan) { tone('sine', pitch(n), at, at + .5, shaped(at, .002, loud, .002, .42, pan)); tone('sine', pitch(n) * 3.98, at, at + .12, shaped(at, .002, loud * .3, .002, .1, pan)); },
      whistle(at, n, long, loud, pan = .1) { // a tin whistle, with some breath in it
        const g = shaped(at, long - .04, loud, .05, .12, pan), o = voice([1, .18, .06], pitch(n), at, at + long + .15, g), b = ctx.createGain(); b.gain.value = .35; b.connect(g);
        air(at, at + long + .15, band(pitch(n) * 2, 5, b)); if (long > .9) waver(o, at, at + long + .15, 5.4, 16, .35);
      },
      ghost(at, n, long, loud, from, pan = 0) { // slides over from the note before
        const end = at + long + .5, o = voice([1, .22, .07], pitch(from), at, end, shaped(at, long - .1, loud, .18, .5, pan));
        o.frequency.setValueAtTime(pitch(from), at); o.frequency.exponentialRampToValueAtTime(pitch(n), at + .32); waver(o, at, end, 5.6, 24, .2);
      },
      steam(at, notes, long, loud, pan) { // the whistle of an engine: the pitch comes up with the steam and sinks as it is shut off
        const g = shaped(at, long, loud, .12, .4, pan), end = at + long + .45;
        for (const n of notes) { const o = voice([1, .5, .3, .15], pitch(n), at, end, g); o.frequency.setValueAtTime(pitch(n) * .93, at); o.frequency.linearRampToValueAtTime(pitch(n), at + .2); o.frequency.setValueAtTime(pitch(n), at + long); o.frequency.linearRampToValueAtTime(pitch(n) * .95, end); }
        const b = ctx.createGain(); b.gain.value = .5; b.connect(g); air(at, end, band(3200, 1, b));
      },
      wash(at, long, loud, hz, pan, kind = 'bandpass') { // surf, wind, a far train: noise that rises and falls
        const f = ctx.createBiquadFilter(); f.type = kind; f.Q.value = .8; f.frequency.setValueAtTime(hz * .7, at); f.frequency.linearRampToValueAtTime(hz * 1.3, at + long * .45); f.frequency.linearRampToValueAtTime(hz * .7, at + long);
        f.connect(shaped(at, long * .5, loud, long * .45, long * .5, pan)); air(at, at + long, f);
      },
      chuff(at, loud) { hit(at, loud, 430, 'bandpass', .13, -.1); hit(at, loud * .4, 2400, 'bandpass', .07, .1); },
      clank(at, loud, pan) { for (const [hz, v, t] of [[523, 1, .3], [1407, .6, .2], [2190, .4, .12], [3130, .25, .07]]) tone('sine', hz, at, at + t + .01, shaped(at, .002, loud * v, .002, t, pan)); },
      knell(at, n, loud, pan = .15, third = 1.19) { for (const [k, v, t] of [[.5, .5, 2.5], [1, 1, 2.3], [third, .3, 1.8], [1.5, .3, 1.3], [2, .45, 1.2], [2.74, .2, .6]]) tone('sine', pitch(n) * k, at, at + t + .02, shaped(at, .006, loud * v, .006, t, pan)); }, // a church bell
      tick(at, hz, loud, pan = 0) { tone('sine', hz, at, at + .04, shaped(at, .001, loud, .001, .03, pan)); hit(at, loud * .7, hz * 1.7, 'bandpass', .012, pan); },
      grind(at, n, long, loud, pan = 0, fifth = 7) { // two strings, root and fifth, driven until they rasp
        const s = ctx.createWaveShaper(); s.curve = bent; s.connect(low(1250, shaped(at, long, loud, .008, .09, pan)));
        const g = ctx.createGain(); g.gain.value = .5; g.connect(s); tone('sawtooth', pitch(n), at, at + long + .1, g, -4); tone('sawtooth', pitch(n + fifth), at, at + long + .1, g, 4);
      },
      foghorn(at, n, long, loud, pan = .45) { const g = shaped(at, long, loud, .15, .3, pan), f = low(330, g, .9); for (const d of [-6, 7]) { const o = tone('sawtooth', pitch(n), at, at + long + .32, f, d); o.frequency.setValueAtTime(pitch(n), at + long - .1); o.frequency.linearRampToValueAtTime(pitch(n) * .8, at + long + .3); } },
    };
  };

  /* ---------- the arrangements ---------- */
  const stage = BEAT => tuning.band(32 * BEAT + tuning.TAIL);
  // root: the written bass; deep: the same, never too low for a small speaker; fifth: of the chord, 6 where it is diminished; third: the bell's, major over a major chord
  function bars(chords, BEAT, play, meter = 4) {
    for (const [bar, name] of chords.entries()) { const [root, ...held] = tuning.CHORDS[name], has = k => held.some(n => (n - root) % 12 === k); play(bar * meter * BEAT, { bar, root, held, deep: root < 36 ? root + 12 : root, fifth: has(6) && !has(7) ? 6 : 7, third: has(4) ? 1.26 : 1.19 }); }
  }
  const side = k => (k - 1) * .5;

  function officeCalm({ chords, tune }, BEAT) { // a clock on the wall, and somebody listening at the door
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep, fifth }) => {
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .03, side(k)); b.harp(at + BEAT, n, .05, side(k)); b.harp(at + (bar % 2 ? 2 : 2.5) * BEAT, n, .04, side(k)); });
      b.bass(at, deep, .9 * BEAT, .2); b.bass(at + 2 * BEAT, deep + fifth, .4 * BEAT, .12); b.bass(at + 3.5 * BEAT, deep, .4 * BEAT, .13);
      for (let t = 0; t < 4; t++) b.tick(at + t * BEAT, t % 2 ? 1500 : 1900, .05, .5);
      if (bar % 4 === 3) for (const [t, v] of [[2, .03], [2.5, .03], [3, .04], [3.5, .05]]) b.drum(at + t * BEAT, 42, v * 2.4); // steps in the corridor
    });
    for (const [t, n, l] of tune) b.reed(t * BEAT, n, l * BEAT, .15);
    return b.done();
  }
  function stairCalm({ chords, tune }, BEAT) { // up the stairs three steps at a time, then stand still and listen
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .034, side(k)));
      [...held, ...held.map(n => n + 12)].forEach((n, k) => b.harp(at + k * BEAT / 2, n, .06 + k * .006, -.5 + k * .2));
      b.bass(at, deep, .45 * BEAT, .22); b.bass(at + 1.5 * BEAT, deep, .4 * BEAT, .14); b.bass(at + 2.5 * BEAT, deep + 7, .4 * BEAT, .14);
      b.tick(at + 3 * BEAT, 1100, .06, -.4); b.tick(at + 3.5 * BEAT, 900, .045, -.4);
      if (bar % 4 === 0) b.drum(at, deep, .14);
    });
    for (const [t, n, l] of tune) { b.wood(t * BEAT, n, .2, .15); b.reed(t * BEAT, n - 12, l * BEAT * .8, .07, .15); }
    return b.done();
  }
  function roomTense({ chords }, BEAT) { // from door to door: short bows with holes between them
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const last = bar % 4 === 3;
      for (let k = 0; k < 16; k++) { const t = at + k * BEAT / 4; if ([0, 3, 6, 10, 12].includes(k)) { b.bow(t, deep, .2, -.25); b.bow(t, deep + 12, .1, .25); } else if (k % 2 === 0) b.bow(t, held[k % 3], .06, .35); }
      for (const [t, v] of [[0, .32], [1.5, .2], [2.5, .26], ...(last ? [[3, .2], [3.5, .24]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .11], [1.75, .03], [3, .11], [3.25, .035], [3.75, .04]]) b.snare(at + t * BEAT, v);
      for (let t = .5; t < 4; t++) b.tick(at + t * BEAT, 1700, .04, .4);
      if (last) [...held, held[0] + 12].forEach((n, k) => b.horn(at + (2 + k / 2) * BEAT, n, .4 * BEAT, .09, 5, .2)); else for (const t of bar % 2 ? [0, 1.5] : [0]) for (const n of held) b.horn(at + t * BEAT, n, .35 * BEAT, .065, 5, .2);
    });
    return b.done();
  }
  function tunnelCalm({ chords, tune }, BEAT) { // water dripping on the platform, and a train far away in the tunnel
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .085, -.3); b.strings(at, deep + 7, 4 * BEAT, .05, .3); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .026, side(k)));
      b.bass(at, deep, 3.6 * BEAT, .13); b.drum(at, deep, .13); if (bar % 2) b.drum(at + 2.5 * BEAT, deep, .08);
      const [t, k, pan] = [[1.4, 2, .6], [2.8, 0, -.6], [.8, 1, .4], [2.2, 2, -.4]][bar % 4];
      for (const [late, v] of [[0, .06], [.4, .03], [.8, .014]]) b.bell(at + (t + late) * BEAT, held[k] + 24, v, late ? -pan : pan);
      if (bar % 4 === 1) b.wash(at, 9 * BEAT, .75, 130, -.3, 'lowpass');
    });
    for (const [t, n, l] of tune) for (const [late, v, pan] of [[0, .125, -.15], [.75, .04, .5]]) b.horn((t + late) * BEAT, n, l * BEAT * .95, v, 3.4, pan);
    return b.done();
  }
  function tunnelTense({ chords }, BEAT) { // every shot comes back off the tiles
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      for (let k = 0; k < 8; k++) { b.bow(at + k * BEAT / 2, deep, k % 2 ? .13 : .2, -.25); b.bow(at + k * BEAT / 2, deep + 12, k % 2 ? .05 : .09, .25); }
      for (let k = 0; k < 16; k++) b.bow(at + k * BEAT / 4, held[k % 2 ? 2 : 1], .035, k % 2 ? .5 : -.5);
      for (const [t, v] of [[0, .34], [.5, .18], [2, .3], [2.75, .22], ...(bar % 4 === 3 ? [[3.25, .2], [3.5, .24], [3.75, .26]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (const t of [1, 3]) for (const [late, v] of [[0, .13], [.375, .05], [.75, .02]]) b.snare(at + (t + late) * BEAT, v);
      b.clank(at + 1.5 * BEAT, .05, .5); b.clank(at + 3.5 * BEAT, .035, -.5);
      if (bar % 2) for (const n of [deep + 12, held[1], held[2]]) b.horn(at, n, 1.7 * BEAT, .06, 4.5, .2);
    });
    return b.done();
  }
  function seaCalm({ chords, tune }, BEAT) { // each beat rolls in three, like a ship in a long swell
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const [x, y, z] = held;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .036, side(k)));
      [deep + 12, x, y, z, y, x, deep + 12, x, y, z, y, x].forEach((n, k) => b.harp(at + k * BEAT / 3, n, k % 6 ? .05 : .08, Math.sin(k / 6 * Math.PI) * .5));
      b.bass(at, deep, 1.9 * BEAT, .16); b.bass(at + 2 * BEAT, deep + 7, 1.8 * BEAT, .1);
      if (bar % 2 === 0) { b.wash(at, 7 * BEAT, .05, 900, bar % 4 ? .5 : -.5); b.drum(at, deep, .13); }
    });
    for (const [t, n, l] of tune) { b.horn(t * BEAT, n, l * BEAT, .13, 3); if (l >= 2) b.horn(t * BEAT, n - 12, l * BEAT, .06, 3, .25); }
    return b.done();
  }
  function seaTense({ chords }, BEAT) {
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const last = bar % 4 === 3;
      for (let k = 0; k < 12; k++) { b.bow(at + k * BEAT / 3, k % 3 ? held[k % 3] : deep, k % 3 ? .08 : .2, -.25); b.bow(at + k * BEAT / 3, deep + 12, k % 3 ? .04 : .1, .25); }
      for (const [t, v] of last ? [[0, .34], [1, .2], [2, .16], [2.33, .18], [2.67, .2], [3, .23], [3.33, .26], [3.67, .3]] : [[0, .34], [1.67, .18], [2, .27], [3.67, .18]]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .1], [1.67, .035], [3, .1], [3.33, .045], [3.67, .06]]) b.snare(at + t * BEAT, v);
      for (const [t, l] of bar % 2 ? [[0, .6], [.67, .3], [1, 1.6]] : [[0, 1.6]]) [deep + 12, held[1], held[2]].forEach((n, k) => b.horn(at + t * BEAT, n, l * BEAT, .06, 4, -.3 + k * .25));
    });
    return b.done();
  }
  function beachCalm({ chords, tune }, BEAT) { // the engines of the boats, and the surf
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .048, side(k)));
      for (let k = 0; k < 16; k++) b.bow(at + k * BEAT / 4, deep, k % 4 ? .035 : .06, k % 2 ? -.2 : .2);
      b.bass(at, deep, 3.7 * BEAT, .15);
      if (bar % 2 === 0) { b.wash(at + 2 * BEAT, 6 * BEAT, .06, 1100, bar % 4 ? -.5 : .5); b.drum(at, deep, .13); }
      if (bar % 4 === 3) for (let k = 0; k < 8; k++) b.snare(at + (2 + k / 4) * BEAT, .012 + k * .004);
    });
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT, .13, 2.8);
    return b.done();
  }
  function capeCalm({ chords, tune }, BEAT) { // a whistle over a drone, wind on the heath
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .08, -.35); b.strings(at, deep + 7, 4 * BEAT, .06, .35); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .02, side(k)));
      for (const [t, k, v] of [[0, 0, .07], [.75, 1, .045], [1, 2, .055], [2, 0, .06], [2.75, 2, .045], [3, 1, .05]]) b.harp(at + t * BEAT, held[k] + 12, v, k % 2 ? .4 : -.4);
      for (const [t, v] of [[0, .2], [.75, .08], [2, .14], [2.75, .07], [3, .1]]) b.drum(at + t * BEAT, 49, v); // a skin drum, played with the fingers
      b.bass(at, deep, 1.8 * BEAT, .12);
      if (bar % 2 === 0) b.wash(at, 7.5 * BEAT, .045, 620, bar % 4 ? .6 : -.6);
    });
    for (const [t, n, l] of tune) b.whistle(t * BEAT, n, l * BEAT, .13);
    return b.done();
  }
  function surgeTense({ chords }, BEAT) { // swells over four bars like a wave running up the shore
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const step = bar % 4, up = k => .7 + (step + k / 16) * .11;
      for (let k = 0; k < 16; k++) { b.bow(at + k * BEAT / 4, deep, (k % 4 ? .085 : .18) * up(k), -.25); if (k % 2 === 0) b.bow(at + k * BEAT / 4, deep + 12, .07 * up(k), .25); b.snare(at + k * BEAT / 4, (k % 8 === 4 ? .1 : k % 4 ? .022 : .045) * up(k)); }
      for (const [t, v] of step === 3 ? [[0, .32], [1, .24], [2, .26], [2.5, .2], [3, .26], [3.25, .22], [3.5, .26], [3.75, .3]] : [[0, .32], [1.5, .16], [2, .24], [3, .18]]) b.drum(at + t * BEAT, deep, v);
      held.forEach((n, k) => b.horn(at + k * BEAT, n + (step === 3 ? 12 : 0), (3.7 - k) * BEAT, .055 * up(8), 4, side(k) * .6)); // one horn after another
    });
    return b.done();
  }
  function abbeyCalm({ chords, tune, low }, BEAT) { // an organ, a bell, and monks
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep, third }) => {
      held.forEach((n, k) => b.organ(at, n, 4 * BEAT, .045, side(k) * .7)); b.organ(at, deep, 4 * BEAT, .1); b.bass(at, deep, 3.8 * BEAT, .06);
      if (bar % 4 === 0) b.knell(at, deep + 12, .11, .3, third);
    });
    for (const [t, n, l] of tune) { b.choir(t * BEAT, n, l * BEAT, .155, -.15); b.choir(t * BEAT, low ? n + 12 : n - 12, l * BEAT, low ? .07 : .1, .2); }
    return b.done();
  }
  function abbeyTense({ chords }, BEAT) { // storm bells
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep, third }) => {
      b.knell(at, deep + 12, bar % 2 ? .07 : .1, bar % 2 ? -.3 : .3, third); if (bar % 4 === 3) b.knell(at + 2 * BEAT, deep + 19, .07, .3);
      for (let k = 0; k < 16; k++) if (k % 4 !== 1) { b.bow(at + k * BEAT / 4, deep, k % 4 ? .1 : .2, -.25); b.bow(at + k * BEAT / 4, deep + 12, k % 4 ? .05 : .09, .25); }
      for (const t of [0, .5, 1.5, 2, 3, 3.5]) held.forEach((n, k) => b.organ(at + t * BEAT, n, .3 * BEAT, t % 1 ? .035 : .05, side(k) * .7));
      for (const [t, v] of [[0, .34], [1, .16], [2, .28], [2.5, .18], [3, .22], ...(bar % 4 === 3 ? [[3.5, .22], [3.75, .26]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .09], [1.5, .03], [1.75, .04], [3, .09], [3.5, .04], [3.75, .05]]) b.snare(at + t * BEAT, v);
      if (bar % 2) held.forEach((n, k) => b.choir(at, n, 1.8 * BEAT, .1, side(k)));
    });
    return b.done();
  }
  function graveCalm({ chords, tune, sung }, BEAT) { // a musical box that nobody wound up
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep, third }) => {
      b.strings(at, deep, 4 * BEAT, .1, -.3); held.forEach((n, k) => b.choir(at, n, 4 * BEAT, .06, side(k)));
      b.bass(at, deep, 3.6 * BEAT, .11); b.drum(at, deep, .2); b.drum(at + .5 * BEAT, deep, .12); // a heart
      if (bar % 4 === 0) b.knell(at, deep + 12, .07, .4, third);
      if (bar % 4 === 2) b.wash(at, 7 * BEAT, .05, 500, -.5);
    });
    for (const [t, n, l] of tune) if (sung) { b.choir(t * BEAT, n, l * BEAT, .19, -.1); b.choir(t * BEAT, n + 12, l * BEAT, .06, .3); } else { b.box(t * BEAT, n, .145, .1); b.box((t + .75) * BEAT, n, .035, -.5); }
    return b.done();
  }
  function graveTense({ chords }, BEAT) { // guns against the horde: a rasping riff on a heavy beat
    const b = stage(BEAT), RIFF = [[0, 0, .45], [.5, 0, .2], [.75, 0, .2], [1.5, 0, .4], [2, 0, .45], [2.5, 0, .2], [2.75, 0, .2], [3.25, 1, .2], [3.5, 0, .4]];
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const last = bar % 4 === 3;
      for (const [t, up, l] of RIFF) { b.grind(at + t * BEAT, deep + up, l * BEAT, t % 2 ? .075 : .095, -.2); b.bow(at + t * BEAT, deep + 12 + up, .1, .3); }
      for (const [t, v] of [[0, .36], [.75, .2], [1.5, .26], [2, .32], [2.75, .2], ...(last ? [[3.25, .24], [3.5, .28], [3.75, .3]] : [[3.5, .2]])]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .17], [3, .17], ...(last ? [[3.5, .09], [3.75, .11]] : [[2.25, .03]])]) b.snare(at + t * BEAT, v);
      for (let t = 0; t < 4; t += .5) b.brush(at + t * BEAT, t % 1 ? .035 : .06);
      if (bar % 2) held.forEach((n, k) => b.choir(at, n + 12, 3.4 * BEAT, .055, side(k))); else for (const n of [deep + 12, held[1], held[2]]) b.horn(at, n, .8 * BEAT, .06, 5, .2);
    });
    return b.done();
  }
  function ghostCalm({ chords, tune }, BEAT) { // an engine turning over with no one at the regulator
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .04, side(k))); b.strings(at, deep, 4 * BEAT, .08, -.2);
      b.bass(at, deep, 1.7 * BEAT, .16); b.bass(at + 2 * BEAT, deep, 1.7 * BEAT, .11);
      for (let t = 0; t < 4; t++) b.chuff(at + t * BEAT, [.2, .1, .15, .1][t]);
      if (bar % 4 === 2) { b.clank(at + 1.5 * BEAT, .05, -.5); b.clank(at + 2 * BEAT, .03, -.5); }
      if (bar === 1 || bar === 6) b.steam(at + 2 * BEAT, held.map(n => n + 12), 1.4 * BEAT, .022, .6); // far down the line
    });
    let from = tune[0][1] - 5; for (const [t, n, l] of tune) { b.ghost(t * BEAT, n, l * BEAT, .13, from); from = n; }
    return b.done();
  }
  function ghostTense({ chords }, BEAT) { // and now it runs
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const last = bar % 4 === 3;
      for (let k = 0; k < 8; k++) b.chuff(at + k * BEAT / 2, k % 4 ? .12 : .2);
      for (let t = 0; t < 4; t++) for (const [u, v] of [[0, .19], [.5, .1], [.75, .12]]) { b.bow(at + (t + u) * BEAT, deep, v, -.25); b.bow(at + (t + u) * BEAT, u ? held[(t + 1) % 3] : deep + 12, v * .5, .3); }
      for (const t of [0, 2]) b.grind(at + t * BEAT, deep, 1.3 * BEAT, .06, .2);
      for (const [t, v] of [[0, .36], [1, .2], [2, .32], [3, .2], ...(last ? [[2.5, .2], [3.5, .26]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .13], [1.75, .04], [3, .13], [3.5, .05], [3.75, .06]]) b.snare(at + t * BEAT, v);
      b.clank(at + BEAT, .04, .5); b.clank(at + 3 * BEAT, .03, -.5);
      if (last) b.steam(at + BEAT, held.map(n => n + 12), 2.2 * BEAT, .045, .4); else for (const n of held) b.horn(at + (bar % 2 ? 1.5 : 0) * BEAT, n, .7 * BEAT, .055, 5, .2);
    });
    return b.done();
  }
  const horn = held => held.some(n => n % 12 === 5) ? 45 : 40; // the foghorn has two notes: the low E would grind against an F
  function lightCalm({ chords, tune, sung }, BEAT) { // the lamp goes round, the horn answers
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .09, -.3); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .034, side(k))); b.bass(at, deep, 3.6 * BEAT, .11);
      if (bar % 2 === 0) b.foghorn(at + 2 * BEAT, horn(held), 1.9 * BEAT, .11);
      for (let k = 0; k < 8; k++) b.bell(at + k * BEAT / 4, held[k % 3] + 24, .012 + .03 * Math.sin((k + .5) / 8 * Math.PI), -.8 + k * .2); // the beam sweeps past
      const t = [2.9, 3.4, 2.6, 3.1][bar % 4]; b.wood(at + t * BEAT, held[2] + 24, .05, .6); b.wood(at + (t + .3) * BEAT, held[1] + 24, .025, -.3);
      if (bar % 4 === 0) b.drum(at, deep, .15);
    });
    for (const [t, n, l] of tune) if (sung) b.choir(t * BEAT, n, l * BEAT, .2, -.1); else b.reed(t * BEAT, n, l * BEAT, .15);
    return b.done();
  }
  function lightTense({ chords }, BEAT) { // drums out in the bog, never on the same foot twice
    const b = stage(BEAT), TOMS = [[0, 0, .33], [.5, 5, .19], [.75, 3, .17], [1.25, 0, .2], [1.5, 7, .2], [2, 0, .29], [2.5, 5, .19], [3, 3, .2], [3.25, 3, .14], [3.5, 7, .22]];
    bars(chords, BEAT, (at, { bar, held, deep, fifth }) => {
      for (const [t, up, v] of TOMS) b.drum(at + t * BEAT, 38 + up, v); if (bar % 4 === 3) for (const [t, up] of [[1, 7], [1.75, 5], [2.25, 3], [3.75, 0]]) b.drum(at + t * BEAT, 38 + up, .2);
      for (let k = 0; k < 16; k++) { b.bow(at + k * BEAT / 4, held[k % 2 ? 0 : 1], .055, -.4); b.bow(at + k * BEAT / 4, held[2], .04, .4); }
      for (const [t, l] of [[0, 1.1], [2.5, 1.2]]) b.grind(at + t * BEAT, deep, l * BEAT, .09, 0, fifth === 7 ? 7 : 12);
      for (const [t, v] of [[1, .11], [3, .11], [3.75, .04]]) b.snare(at + t * BEAT, v);
      if (bar % 2) held.forEach((n, k) => b.choir(at, n, 3.2 * BEAT, .1, side(k))); else b.foghorn(at, horn(held), 1.4 * BEAT, .07, -.3);
    });
    return b.done();
  }

  /* ---------- the start screen: four more pieces beside the one in players.js ---------- */
  // each is worked out eight bars at a time (compose() in players.js); from: the bar this part begins with
  const title = ({ beat, chords, meter = 4 }) => tuning.band(chords.length * meter * beat + tuning.TAIL);

  function letterTheme(piece) { // a waltz for a clarinet and a musical box: somebody reads a letter from home
    const { beat, chords, tune, from } = piece, b = title(piece);
    bars(chords, beat, (at, { bar, held, root, deep }) => {
      const full = from === 16; // the strings step forward in the middle
      held.forEach((n, k) => b.strings(at, n, 3 * beat, full ? .055 : .03, side(k)));
      b.bass(at, bar % 2 ? deep : root, 1.6 * beat, .15);
      for (const t of [1, 2]) held.forEach((n, k) => b.harp(at + t * beat, n, t < 2 ? .05 : .038, side(k)));
      if (!full) for (const [t, k] of [[0, 2], [1.5, 0], [2.5, 1]]) b.box(at + t * beat, held[k] + 24, .028, .45);
      if (full && bar % 2 === 0) b.drum(at, deep, .08);
    }, 3);
    for (const [t, n, l] of tune) {
      if (from === 16) { b.strings(t * beat, n, l * beat, .07, -.3); b.horn(t * beat, n - 12, l * beat, .09, 2.4, .2); } else b.reed(t * beat, n, l * beat * .97, .14);
      if (from === 8) b.box(t * beat, n + 12, .05, .4);
    }
    return b.done();
  }
  function marchTheme(piece) { // the company marches out: side drum, low strings and brass
    const { beat, chords, tune, from } = piece, b = title(piece);
    bars(chords, beat, (at, { bar, held, deep, fifth }) => {
      const loud = [1, 1.1, 1.25][from / 8], last = bar === 7;
      held.forEach((n, k) => { b.strings(at, n, 4 * beat, .026 * loud, side(k)); for (const t of [1, 3]) b.bow(at + t * beat, n, .05 * loud, side(k)); });
      b.bass(at, deep, .8 * beat, .17); b.bass(at + 2 * beat, deep + fifth - 12, .8 * beat, .15);
      b.drum(at, deep, .16 * loud); b.drum(at + 2 * beat, deep, .1 * loud);
      for (const [t, v] of last ? [[0, .06], [1, .05], [1.5, .03], [2, .05], [2.25, .03], [2.5, .035], [2.75, .04], [3, .05], [3.25, .05], [3.5, .06], [3.75, .065]] : [[0, .055], [.75, .025], [1, .045], [2, .055], [2.5, .025], [2.75, .025], [3, .045], [3.5, .03]]) b.snare(at + t * beat, v * loud);
    });
    for (const [t, n, l] of tune) { b.horn(t * beat, n, l * beat * .92, .1, 3.4, -.2); if (from) b.horn(t * beat, n - 12, l * beat * .92, .07, 3, .25); if (from === 16) b.strings(t * beat, n, l * beat, .03, .35); }
    return b.done();
  }
  function dawnTheme(piece) { // before the attack: a choir far off, a tin whistle, guns beyond the hills
    const { beat, chords, tune, from } = piece, b = title(piece);
    bars(chords, beat, (at, { bar, held, root, deep, third }) => {
      const near = from > 0;
      held.forEach((n, k) => { b.choir(at, n, 4 * beat, near ? .07 : .055, side(k)); if (near) b.strings(at, n, 4 * beat, .026, -side(k)); });
      b.strings(at, deep, 4 * beat, .07); b.bass(at, root, 3.8 * beat, .12);
      if (near) [held[0], held[1], held[2], held[1]].forEach((n, k) => b.harp(at + k * beat, n + 12, .035, k % 2 ? .4 : -.4));
      if (bar % 4 === 0) b.knell(at, deep + 12, .07, .3, third);
      for (const [t, v] of bar % 2 ? [[1.33, .09], [1.6, .06]] : [[2.4, .1]]) b.drum(at + t * beat, deep, v);
    });
    for (const [t, n, l] of tune) { b.whistle(t * beat, n, l * beat * .97, .085); if (from) b.horn(t * beat, n - 12, l * beat, .055, 2, .3); }
    return b.done();
  }
  function chargeTheme(piece) { // running strings, and over them a tune that keeps climbing
    const { beat, chords, tune, from } = piece, b = title(piece);
    bars(chords, beat, (at, { bar, held, deep }) => {
      const part = from / 8, loud = [.8, .95, 1.15, 1][part], run = [held[0], held[1], held[2], held[1], held[0], held[2], held[1], held[2]];
      held.forEach((n, k) => b.strings(at, n, 4 * beat, .03 * loud, side(k)));
      run.forEach((n, k) => { b.bow(at + k * beat / 2, n, (k % 4 ? .055 : .085) * loud, -.35); b.bow(at + k * beat / 2, deep, (k % 2 ? .06 : .1) * loud, .3); });
      b.bass(at, deep, 1.8 * beat, .13); b.bass(at + 2 * beat, deep, 1.7 * beat, .11);
      for (const [t, v] of part ? [[0, .2], [1.5, .11], [2, .14], [3.5, .1]] : [[0, .16], [2, .1]]) b.drum(at + t * beat, deep, v * loud);
      if (part) for (const [t, v] of bar % 4 === 3 ? [[1, .045], [2.5, .03], [3, .05], [3.25, .035], [3.5, .05], [3.75, .055]] : [[1, .045], [3, .045]]) b.snare(at + t * beat, v * loud);
    });
    for (const [t, n, l] of tune) { b.horn(t * beat, n - 12, l * beat * .97, .125, 3, -.15); if (from) b.strings(t * beat, n, l * beat, .05, .3); if (from === 16) b.horn(t * beat, n, l * beat * .97, .045, 2.2, .25); }
    return b.done();
  }
}
