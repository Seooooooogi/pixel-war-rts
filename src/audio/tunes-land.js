// The songs of the battlefields in maps-campaign.js and maps-oilfields.js, with the arrangements that are theirs alone. How it all works is in tunes.js.
'use strict';
{
  const stage = BEAT => tuning.band(32 * BEAT + tuning.TAIL), side = k => (k - 1) * .5;
  const bars = (chords, BEAT, play) => chords.forEach((name, bar) => { const [root, ...held] = tuning.CHORDS[name]; play(bar * 4 * BEAT, { bar, held, deep: root < 36 ? root + 12 : root }); });
  const sing = (b, voice, tune, BEAT, loud, ...more) => { for (const [t, n, l] of tune) b[voice](t * BEAT, n, l * BEAT * .95, loud, ...more); return b.done(); };

  /* ---------- the arrangements ---------- */
  function airCalm({ chords, tune }, BEAT) { // engines warming up far off, and a horn that would like to be up there
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .036, side(k)); if (bar % 4 === 3) b.strings(at + 2 * BEAT, n + 12, 2 * BEAT, .012, -side(k)); });
      for (let k = 0; k < 16; k++) b.bow(at + k * BEAT / 4, deep, .03 + .016 * Math.sin((bar * 16 + k) / 32 * Math.PI) ** 2, k % 2 ? -.35 : .35); // the propellers swell and sink over two bars
      b.bass(at, deep, 1.8 * BEAT, .13); b.bass(at + 2.5 * BEAT, deep, 1.2 * BEAT, .09);
      for (const [t, v] of [[0, .034], [1, .02], [1.5, .016], [2, .03], [3, .022], [3.5, .016]]) b.brush(at + t * BEAT, v);
      if (bar % 2 === 0) { b.drum(at, deep, .12); b.wash(at, 7 * BEAT, .03, 420, bar % 4 ? .5 : -.5); }
    });
    return sing(b, 'horn', tune, BEAT, .115, 3.2);
  }
  function drillCalm({ chords, tune }, BEAT) { // left, right: a side drum and a whistle on the square
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .022, side(k)); for (const t of [1, 3]) b.bow(at + t * BEAT, n, .035, side(k)); });
      for (const t of [0, 2]) { b.bass(at + t * BEAT, t ? deep + 7 : deep, .7 * BEAT, .14); b.drum(at + t * BEAT, deep, t ? .09 : .14); }
      for (const [t, v] of bar % 4 === 3 ? [[0, .05], [1, .05], [1.5, .03], [2, .05], [2.25, .025], [2.5, .03], [2.75, .035], [3, .06], [3.5, .04]] : [[0, .045], [1, .05], [1.5, .025], [1.75, .025], [2, .045], [3, .05]]) b.snare(at + t * BEAT, v);
    });
    return sing(b, 'whistle', tune, BEAT, .12);
  }
  function pumpCalm({ chords, tune }, BEAT) { // the beams of the pumps nod, two and two, and creak as they come up
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .032, side(k)));
      for (const t of [0, 2]) { b.bass(at + t * BEAT, deep, .9 * BEAT, .16); b.bass(at + (t + 1.5) * BEAT, deep + (t ? 7 : 0), .4 * BEAT, .1); b.drum(at + t * BEAT, deep, .16); b.clank(at + (t + 1) * BEAT, .016, t ? .5 : -.5); }
      for (const [t, k, v] of [[.5, 0, .05], [1, 2, .036], [2.5, 1, .046], [3, 2, .036], [3.5, 0, .03]]) b.harp(at + t * BEAT, held[k], v, k % 2 ? .4 : -.4);
      if (bar % 4 === 0) b.wash(at, 9 * BEAT, .035, 900, bar % 8 ? .6 : -.6); // sand on the wind
    });
    return sing(b, 'horn', tune, BEAT, .12, 4.2, .1);
  }
  function riverCalm({ chords, tune }, BEAT) { // water under the bridges, and a pipe on the far bank
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .07, -.3); b.strings(at, deep + 7, 4 * BEAT, .035, .3); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .02, side(k)));
      for (let k = 0; k < 16; k++) b.harp(at + k * BEAT / 4, held[[0, 1, 2, 1][k % 4]] + (k % 8 > 3 ? 12 : 0), k % 4 ? .024 : .042, Math.sin(k / 8 * Math.PI) * .5);
      b.bass(at, deep, 2.6 * BEAT, .13); b.drum(at + 2.5 * BEAT, 45, .09); b.drum(at + 3.25 * BEAT, 45, .06);
      if (bar % 2) b.wash(at, 6 * BEAT, .03, 1300, bar % 4 > 1 ? .5 : -.5);
    });
    return sing(b, 'whistle', tune, BEAT, .12, -.1);
  }
  function yardCalm({ chords, tune }, BEAT) { // wagons are shunted: a push, the buffers one after another, and a whistle
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .034, side(k)));
      for (const t of [0, 1, 2, 3]) b.chuff(at + t * BEAT, t % 2 ? .035 : .06);
      b.bass(at, deep, 1.4 * BEAT, .14); b.bass(at + 1.5 * BEAT, deep, .4 * BEAT, .09); b.bass(at + 2 * BEAT, deep + 7, 1.6 * BEAT, .11); b.drum(at, deep, .13);
      if (bar % 2) for (let k = 0; k < 4; k++) b.clank(at + (2 + k * .25) * BEAT, .02 - k * .004, -.6 + k * .4); // the buffers
      for (const [t, k] of [[.5, 0], [1.5, 1], [2.5, 2], [3.5, 1]]) b.bow(at + t * BEAT, held[k], .05, k % 2 ? .3 : -.3);
      if (bar === 7) b.steam(at + 2 * BEAT, held.map(n => n + 12), 1.2 * BEAT, .018, .5);
    });
    return sing(b, 'horn', tune, BEAT, .115, 3.4);
  }

  /* ---------- the notes ---------- */
  const AIRFIELD = { // D major, broad: up and away
    beat: 60 / 120, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: airCalm, tense: tuning.surgeTense,
    sections: {
      a: { chords: 'D A Bm G D G EmL A'.split(' '), tune: [[0, 66, 1.5], [1.5, 69, .5], [2, 74, 2], [4, 73, 1.5], [5.5, 71, .5], [6, 69, 2], [8, 71, 1], [9, 74, 1], [10, 78, 2], [12, 79, 3], [15, 76, 1], [16, 78, 1.5], [17.5, 76, .5], [18, 74, 2], [20, 71, 1], [21, 74, 1], [22, 79, 2], [24, 76, 1], [25, 79, 1], [26, 71, 2], [28, 73, 3.5]] },
      b: { chords: 'G D EmL Bm G D EmL A'.split(' '), tune: [[0, 74, 3], [3, 71, 1], [4, 69, 2], [6, 74, 2], [8, 76, 1.5], [9.5, 74, .5], [10, 71, 2], [12, 74, 1], [13, 73, 1], [14, 66, 2], [16, 79, 3], [19, 81, 1], [20, 78, 2], [22, 74, 2], [24, 76, 1], [25, 78, 1], [26, 79, 2], [28, 76, 2], [30, 73, 1.5]] },
      c: { chords: 'Bm Fsm G D Bm Fsm G A'.split(' '), tune: [[2, 66, 1], [3, 71, 1], [4, 73, 3], [7, 71, 1], [8, 71, 1.5], [9.5, 69, .5], [10, 67, 2], [12, 66, 3.5], [18, 71, 1], [19, 74, 1], [20, 73, 2], [22, 69, 2], [24, 71, 2], [26, 79, 2], [28, 76, 3.5]] },
    },
  };
  const SNOWSTRIP = { // F sharp minor, nearly standing still: bells over the snow, once a horn from the wood
    beat: 60 / 72, order: ['a', 'b', 'c', 'a-', 'b', 'c', 'a', 'b-'], calm: tuning.winterCalm, tense: tuning.surgeTense,
    sections: {
      a: { chords: 'Fsm Fsm D D Bm Fsm Csm Csm'.split(' '), tune: [[0, 81, 3], [4, 78, 2], [6, 73, 2], [8, 78, 2], [10, 81, 2], [12, 74, 4], [16, 74, 2], [18, 78, 2], [20, 81, 4], [24, 80, 2], [26, 76, 2], [28, 73, 4]] },
      b: { chords: 'D E Fsm Csm D E Csm Fsm'.split(' '), tune: [[0, 78, 3], [3, 74, 1], [4, 76, 4], [8, 81, 3], [11, 78, 1], [12, 80, 4], [16, 74, 2], [18, 81, 2], [20, 83, 4], [24, 80, 2], [26, 76, 2], [28, 78, 4]] },
      c: { chords: 'Fsm Bm Fsm Csm D Bm Csm Fsm'.split(' '), horn: true, tune: [[0, 66, 3], [3, 64, 1], [4, 62, 4], [8, 69, 3], [11, 68, 1], [12, 64, 4], [16, 66, 4], [20, 62, 2], [22, 66, 2], [24, 68, 2], [26, 61, 2], [28, 66, 4]] },
    },
  };
  const DRILLGROUND = { // C major, a march for recruits who do not know yet
    beat: 60 / 112, order: ['a', 'b', 'c', 'a', 'b', 'c-', 'a', 'b-'], calm: drillCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'C C F G C Am Dm G'.split(' '), tune: [[0, 79, .75], [.75, 79, .25], [1, 76, 1], [2, 72, 1], [3, 76, 1], [4, 79, 1.5], [5.5, 81, .5], [6, 79, 2], [8, 81, .75], [8.75, 81, .25], [9, 77, 1], [10, 72, 1], [11, 77, 1], [12, 74, 3], [16, 76, .75], [16.75, 77, .25], [17, 79, 1], [18, 84, 2], [20, 81, 1.5], [21.5, 79, .5], [22, 76, 2], [24, 77, 1], [25, 76, 1], [26, 74, 1], [27, 77, 1], [28, 74, 1], [29, 71, 1], [30, 67, 1.5]] },
      b: { chords: 'Am Em F C Dm Am G G'.split(' '), tune: [[0, 72, 1.5], [1.5, 74, .5], [2, 76, 2], [4, 71, 2], [6, 76, 1.5], [8, 77, 1], [9, 76, 1], [10, 72, 2], [12, 76, 3], [16, 74, .75], [16.75, 76, .25], [17, 77, 1], [18, 81, 2], [20, 76, 2], [22, 72, 1.5], [24, 74, 1], [25, 76, 1], [26, 79, 2], [28, 83, 1], [29, 81, 1], [30, 79, 1.5]] },
      c: { chords: 'C G Am Em F C Dm G'.split(' '), tune: [[4, 71, .75], [4.75, 72, .25], [5, 74, 1], [6, 67, 1.5], [12, 71, .75], [12.75, 74, .25], [13, 79, 1], [14, 76, 1.5], [20, 72, .75], [20.75, 74, .25], [21, 76, 1], [22, 79, 1.5], [24, 77, 1], [25, 74, 1], [26, 81, 2], [28, 79, 1], [29, 77, 1], [30, 74, 1.5]] },
    },
  };
  const WELLS = { // D minor in short breaths, over beams that never stop
    beat: 60 / 92, order: ['a', 'c', 'b', 'a', 'b', 'c-', 'a', 'b-'], calm: pumpCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Dm Dm Gm Dm Bb F Gm A'.split(' '), tune: [[0, 62, .5], [.5, 65, .5], [1, 69, 1.5], [4, 69, .5], [4.5, 67, .5], [5, 65, 1], [6, 62, 1.5], [8, 62, .5], [8.5, 67, .5], [9, 70, 1.5], [12, 69, 1], [13, 65, 2], [16, 70, .5], [16.5, 69, .5], [17, 65, 1], [18, 62, 1.5], [20, 72, .5], [20.5, 70, .5], [21, 69, 2], [24, 70, 1], [25, 67, 1], [26, 62, 1.5], [28, 64, 1], [29, 61, 2]] },
      b: { chords: 'Bb C Dm Dm Bb C A A'.split(' '), tune: [[0, 74, 2], [2, 70, 1.5], [4, 76, 1], [5, 74, .5], [5.5, 72, .5], [6, 67, 1.5], [8, 69, 1], [9, 74, 2.5], [12, 77, 1], [13, 76, .5], [13.5, 74, .5], [14, 69, 1.5], [16, 74, 2], [18, 77, 1.5], [20, 76, 1], [21, 79, 1], [22, 72, 1.5], [24, 73, 2], [26, 76, 1.5], [28, 69, 3]] },
      c: { chords: 'Dm Gm Dm A Bb Gm A Dm'.split(' '), tune: [[2, 57, .5], [2.5, 62, .5], [3, 65, .75], [4, 67, 2.5], [10, 62, .5], [10.5, 65, .5], [11, 69, .75], [12, 73, 2.5], [18, 65, .5], [18.5, 70, .5], [19, 74, .75], [20, 70, 2.5], [24, 69, 1], [25, 73, 1], [26, 76, 1.5], [28, 74, 3]] },
    },
  };
  const RIVERBANK = { // on G with a flat second: long notes over moving water
    beat: 60 / 72, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: riverCalm, tense: tuning.graveTense,
    sections: {
      a: { chords: 'G G Ab G Fm Cm Ab G'.split(' '), tune: [[0, 71, 3], [3, 72, .5], [3.5, 74, .5], [4, 74, 2.5], [6.5, 72, .5], [7, 71, 1], [8, 72, 2], [10, 75, 1.5], [11.5, 74, .5], [12, 71, 3.5], [16, 77, 2], [18, 72, 2], [20, 75, 2], [22, 72, 2], [24, 80, 1.5], [25.5, 79, .5], [26, 75, 2], [28, 74, 3.5]] },
      b: { chords: 'Cm Fm G Ab Cm Fm Ab G'.split(' '), tune: [[0, 79, 2], [2, 75, 2], [4, 77, 3], [7, 75, 1], [8, 74, 2], [10, 71, 2], [12, 72, 3.5], [16, 79, 1.5], [17.5, 80, .5], [18, 84, 2], [20, 80, 2], [22, 77, 2], [24, 75, 1.5], [25.5, 74, .5], [26, 72, 2], [28, 71, 3.5]] },
      c: { chords: 'G Fm G Ab Fm Cm Ab G'.split(' '), tune: [[2, 67, 1], [3, 71, 1], [4, 72, 3.5], [10, 74, 1], [11, 71, 1], [12, 75, 3.5], [16, 72, 1], [17, 75, 1], [18, 77, 2], [20, 79, 3.5], [24, 72, 2], [26, 68, 2], [28, 71, 3.5]] },
    },
  };
  const SHUNTING = { // C minor, a push and a stop
    beat: 60 / 108, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: yardCalm, tense: tuning.ghostTense,
    sections: {
      a: { chords: 'Cm Cm Ab Bb Cm Gm Fm G'.split(' '), tune: [[0, 72, 1], [1, 67, .5], [1.5, 63, .5], [2, 60, 1.5], [4, 63, .5], [4.5, 65, .5], [5, 67, 2.5], [8, 68, 1], [9, 63, 1], [10, 72, 1.5], [12, 74, 1], [13, 70, 2.5], [16, 72, 1.5], [17.5, 70, .5], [18, 67, 1.5], [20, 70, 1], [21, 67, 1], [22, 62, 1.5], [24, 65, .5], [24.5, 68, .5], [25, 72, 1], [26, 68, 1.5], [28, 67, 1], [29, 71, 2]] },
      b: { chords: 'Eb Bb Cm Gm Ab Eb Fm G'.split(' '), tune: [[0, 75, 1.5], [1.5, 74, .5], [2, 70, 1.5], [4, 74, 1], [5, 77, 1], [6, 70, 1.5], [8, 72, 1.5], [9.5, 70, .5], [10, 67, 1.5], [12, 70, 3], [16, 72, .5], [16.5, 75, .5], [17, 80, 1], [18, 75, 1.5], [20, 79, 1], [21, 75, 1], [22, 70, 1.5], [24, 72, 1], [25, 68, 1], [26, 65, 1.5], [28, 71, 1], [29, 74, 2]] },
      c: { chords: 'Cm Fm Cm G Ab Fm G G'.split(' '), tune: [[2, 67, .5], [2.5, 65, .5], [3, 63, .75], [4, 65, 2.5], [10, 67, .5], [10.5, 65, .5], [11, 63, .75], [12, 62, 2.5], [18, 72, .5], [18.5, 75, .5], [19, 72, .75], [20, 68, 2.5], [24, 67, .5], [24.5, 71, .5], [25, 74, 1], [26, 79, 1.5], [28, 74, 1], [29, 71, 2]] },
    },
  };
  tuning.SONGS.push(AIRFIELD, SNOWSTRIP, DRILLGROUND, WELLS, RIVERBANK, SHUNTING); // 27 to 32
}

// The song of the avenue of the dead (zombieavenue.js), with the two arrangements that are its alone. How it all works is in tunes.js.
{
  const stage = BEAT => tuning.band(32 * BEAT + tuning.TAIL), side = k => (k - 1) * .5;
  const bars = (chords, BEAT, play) => chords.forEach((name, bar) => { const [root, ...held] = tuning.CHORDS[name]; play(bar * 4 * BEAT, { bar, held, deep: root < 36 ? root + 12 : root }); });
  function streetCalm({ chords, tune }, BEAT) { // an empty street, and the tread of very many feet a long way off
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .1, -.25); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .036, side(k)));
      for (const t of [0, 1, 2, 3]) { b.drum(at + t * BEAT, 40, t % 2 ? .09 : .15); b.brush(at + (t + .5) * BEAT, .016); } // left, right, dragging
      b.bass(at, deep, 1.7 * BEAT, .165); b.bass(at + 2 * BEAT, deep, 1.7 * BEAT, .115);
      for (const [t, k] of [[1, 0], [2.5, 2], [3, 1]]) b.harp(at + t * BEAT, held[k] + 12, .034, k % 2 ? .5 : -.5);
      if (bar % 4 === 3) b.knell(at + 2 * BEAT, held[0], .035, .5); // a tower that still stands
      if (bar % 4 === 0) b.wash(at, 9 * BEAT, .035, 520, bar ? .5 : -.5);
    });
    let from = tune[0][1];
    for (const [t, n, l] of tune) { b.reed(t * BEAT, n, l * BEAT * .95, .15, -.15); if (l > 1.9) b.ghost(t * BEAT, n + 12, l * BEAT * .9, .022, from + 12, .45); from = n; } // the reed sings, and a siren leans on its long notes
    return b.done();
  }
  function streetTense({ chords }, BEAT) { // all of them at once: one stamp to a beat, and brass that climbs by half steps over it
    const b = stage(BEAT), LOW = [[0, 0], [.75, 0], [1.5, 1], [2, 0], [2.75, 0], [3, 3], [3.5, 1]];
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      const last = bar % 4 === 3;
      for (const t of [0, 1, 2, 3]) { b.drum(at + t * BEAT, deep, t % 2 ? .24 : .34); b.chuff(at + t * BEAT, .05); }
      for (const [t, up] of LOW) { b.grind(at + t * BEAT, deep + up, .4 * BEAT, t % 1 ? .065 : .09, -.2); b.bow(at + t * BEAT, deep + 12 + up, .09, .3); }
      for (let k = 0; k < 8; k++) b.bow(at + k * BEAT / 2, held[[0, 1, 2, 1][k % 4]] + 12, k % 4 ? .045 : .065, k % 2 ? .5 : -.5);
      for (const [t, v] of last ? [[1, .15], [2, .07], [2.5, .09], [2.75, .1], [3, .13], [3.25, .12], [3.5, .14], [3.75, .16]] : [[1, .15], [2.75, .05], [3, .15], [3.75, .06]]) b.snare(at + t * BEAT, v);
      if (bar % 2) held.forEach((n, k) => b.choir(at, n + 12, 3.5 * BEAT, .06, side(k)));
      else for (const [t, k] of [[0, 0], [1.5, 1], [2.5, 2]]) { b.horn(at + t * BEAT, held[k], (t ? .9 : 1.3) * BEAT, .075, 5, .2); b.horn(at + t * BEAT, held[k] - 12, (t ? .9 : 1.3) * BEAT, .05, 4, -.3); }
    });
    return b.done();
  }
  const AVENUE = { // E minor with F and A sharp at its elbows: a slow march that is not ours
    beat: 60 / 88, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: streetCalm, tense: streetTense,
    sections: {
      a: { chords: 'Em Em C B Em Am F B'.split(' '), tune: [[0, 64, 1.5], [1.5, 66, .5], [2, 67, 2], [4, 71, 2], [6, 67, 1.5], [8, 72, 1.5], [9.5, 71, .5], [10, 67, 2], [12, 66, 3.5], [16, 71, 1.5], [17.5, 69, .5], [18, 67, 2], [20, 72, 1.5], [21.5, 71, .5], [22, 69, 1.5], [24, 69, 1], [25, 65, 1], [26, 60, 1.5], [28, 63, 1], [29, 66, 2.5]] },
      b: { chords: 'C D Em Bm Am Em F B'.split(' '), tune: [[0, 76, 2], [2, 72, 1.5], [4, 74, 1.5], [5.5, 72, .5], [6, 69, 1.5], [8, 71, 1], [9, 76, 2.5], [12, 78, 1], [13, 74, 1], [14, 71, 1.5], [16, 72, 1.5], [17.5, 74, .5], [18, 76, 1.5], [20, 71, 3], [24, 77, 1.5], [25.5, 76, .5], [26, 72, 1.5], [28, 75, 1], [29, 71, 2.5]] },
      c: { chords: 'Em F Em F Am C B B'.split(' '), tune: [[2, 59, .5], [2.5, 64, .5], [3, 67, .75], [4, 65, 3], [10, 59, .5], [10.5, 64, .5], [11, 71, .75], [12, 69, 3], [18, 64, .5], [18.5, 69, .5], [19, 72, .75], [20, 76, 2.5], [24, 75, 1], [25, 71, 1], [26, 66, 1.5], [28, 71, 3]] },
    },
  };
  tuning.SONGS.push(AVENUE); // 33
}

// The songs of the atoll, the fire islands and the oil field in the fog (maps-story.js), each with a calm arrangement of its own. How it all works is in tunes.js.
{
  const stage = BEAT => tuning.band(32 * BEAT + tuning.TAIL), side = k => (k - 1) * .5;
  const bars = (chords, BEAT, play) => chords.forEach((name, bar) => { const [root, ...held] = tuning.CHORDS[name]; play(bar * 4 * BEAT, { bar, held, deep: root < 36 ? root + 12 : root }); });
  function atollCalm({ chords, tune }, BEAT) { // wooden bars over a slow swell, and the surf on the ring now left, now right
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .026, side(k)));
      for (const [t, k, v] of [[0, 0, .07], [.75, 1, .045], [1.5, 2, .055], [2, 0, .04], [2.75, 2, .05], [3.5, 1, .04]]) b.wood(at + t * BEAT, held[k] + 12, v, k % 2 ? .4 : -.4);
      b.bass(at, deep, 1.4 * BEAT, .14); b.bass(at + 1.5 * BEAT, deep + 7, .9 * BEAT, .08); b.bass(at + 2.5 * BEAT, deep, 1.2 * BEAT, .1);
      for (const t of [.5, 1.5, 2.5, 3.5]) b.brush(at + t * BEAT, .016);
      if (bar % 2 === 0) b.wash(at, 8 * BEAT, .05, 1100, bar % 4 ? .6 : -.6);
    });
    for (const [t, n, l] of tune) b.whistle(t * BEAT, n, l * BEAT * .95, .11, .1);
    return b.done();
  }
  function fireCalm({ chords, tune }, BEAT) { // the mountain breathes: a low drone, a drum under the ground, and a reed that keeps close to the notes of the chord
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      b.strings(at, deep, 4 * BEAT, .09, -.2); b.strings(at, deep + 7, 4 * BEAT, .04, .25); held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .022, side(k)));
      b.drum(at, 38, .2); b.drum(at + .66 * BEAT, 38, .1); b.drum(at + 2.33 * BEAT, 41, .13); if (bar % 4 === 3) for (let k = 0; k < 4; k++) b.drum(at + (3 + k / 4) * BEAT, 38 + k, .08 + k * .02);
      b.bass(at, deep, 2.2 * BEAT, .15); b.bass(at + 2.66 * BEAT, deep, .9 * BEAT, .1);
      for (const [t, k] of [[1, 2], [1.66, 1], [3, 0]]) b.bow(at + t * BEAT, held[k], .05, k % 2 ? .4 : -.4);
      if (bar % 4 === 2) b.wash(at, 7 * BEAT, .055, 240, .2, 'lowpass');
    });
    for (const [t, n, l] of tune) b.reed(t * BEAT, n, l * BEAT * .95, .13, -.15);
    return b.done();
  }
  function fogCalm({ chords, tune }, BEAT) { // a buoy bell, a horn that asks and one that answers from far off
    const b = stage(BEAT);
    bars(chords, BEAT, (at, { bar, held, deep }) => {
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .038, side(k)); b.strings(at + 2 * BEAT, n + 12, 2 * BEAT, .01, -side(k)); });
      b.bass(at, deep, 3.4 * BEAT, .13); if (bar % 2) b.clank(at + 1.5 * BEAT, .014, .5);
      if (bar % 4 === 0) b.foghorn(at, 41, 1.8 * BEAT, .05, -.5); if (bar % 4 === 1) b.foghorn(at + BEAT, 36, 1.6 * BEAT, .025, .6);
      b.box(at + (bar % 2 ? 2.5 : 1) * BEAT, held[bar % 3] + 12, .03, bar % 2 ? .5 : -.5); b.brush(at + 2 * BEAT, .014);
      if (bar % 4 === 2) b.wash(at, 9 * BEAT, .045, 700, .4);
    });
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .95, .105, 2.8);
    return b.done();
  }
  const ATOLL = { // G major, light on its feet
    beat: 60 / 96, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'b-'], calm: atollCalm, tense: tuning.seaTense,
    sections: {
      a: { chords: 'G D Em Bm C G Am D'.split(' '), tune: [[0, 74, 1.5], [1.5, 71, .5], [2, 67, 1.5], [4, 69, 1], [5, 74, 1], [6, 78, 1.5], [8, 79, 1.5], [9.5, 78, .5], [10, 76, 1.5], [12, 74, 3], [16, 76, 1], [17, 72, 1], [18, 67, 1.5], [20, 71, 1.5], [21.5, 72, .5], [22, 74, 1.5], [24, 72, 1], [25, 69, 1], [26, 64, 1.5], [28, 66, 3]] },
      b: { chords: 'C D Bm Em C G A D'.split(' '), tune: [[0, 79, 2], [2, 76, 1.5], [4, 78, 1.5], [5.5, 76, .5], [6, 74, 1.5], [8, 78, 2], [10, 74, 1.5], [12, 71, 3], [16, 72, 1], [17, 76, 1], [18, 79, 1.5], [20, 74, 2.5], [24, 73, 1], [25, 76, 1], [26, 81, 1.5], [28, 78, 1.5], [29.5, 76, .5], [30, 74, 1.5]] },
      c: { chords: 'Em C G D Am Em C D'.split(' '), tune: [[1, 71, 1], [2, 76, 1.5], [4, 72, 3], [9, 67, 1], [10, 74, 1.5], [12, 69, 3], [17, 72, 1], [18, 76, 1.5], [20, 71, 3], [24, 67, 1], [25, 72, 1], [26, 76, 1.5], [28, 74, 3]] },
    },
  };
  const FIREMOUNTS = { // C minor, heavy, with D flat's shadow left to the reed
    beat: 60 / 78, order: ['a', 'b', 'c', 'a', 'c-', 'b', 'a', 'b-'], calm: fireCalm, tense: tuning.surgeTense,
    sections: {
      a: { chords: 'Cm Cm Fm Cm Ab Fm Gs G'.split(' '), tune: [[0, 60, 1], [1, 63, 1], [2, 67, 2], [4, 68, .67], [4.67, 67, .67], [5.33, 63, .67], [6, 60, 1.5], [8, 65, 1.5], [9.5, 68, .5], [10, 72, 1.5], [12, 67, 3], [16, 68, 1], [17, 72, 1], [18, 75, 1.5], [20, 73, .67], [20.67, 72, .67], [21.33, 68, .67], [22, 65, 1.5], [24, 67, 2], [26, 60, 1.5], [28, 59, 3]] },
      b: { chords: 'Ab Eb Fm Cm Ab Bb Gm G'.split(' '), tune: [[0, 75, 1.5], [1.5, 72, .5], [2, 68, 1.5], [4, 70, 2], [6, 75, 1.5], [8, 77, 1.5], [9.5, 75, .5], [10, 72, 1.5], [12, 67, 3], [16, 72, 1], [17, 75, 1], [18, 80, 1.5], [20, 77, 1.5], [21.5, 74, .5], [22, 70, 1.5], [24, 74, 2], [26, 70, 1.5], [28, 71, 1.5], [30, 74, 1.5]] },
      c: { chords: 'Cm Fm Cm G Fm Ab Fm G'.split(' '), tune: [[2, 60, .67], [2.67, 63, .67], [3.33, 60, .5], [4, 56, 2.5], [10, 63, .67], [10.67, 67, .67], [11.33, 63, .5], [12, 62, 2.5], [17, 68, 1], [18, 72, 1.5], [20, 75, 2.5], [24, 73, 1], [25, 68, 1], [26, 65, 1.5], [28, 67, 3]] },
    },
  };
  const OILFOG = { // D minor, wide and slow
    beat: 60 / 66, order: ['a', 'b', 'c', 'a-', 'b', 'c', 'a', 'b-'], calm: fogCalm, tense: tuning.seaTense,
    sections: {
      a: { chords: 'Dm Bb F C Dm Am Bb A'.split(' '), tune: [[0, 69, 2], [2, 65, 1.5], [4, 70, 2.5], [8, 69, 1], [9, 72, 1], [10, 77, 1.5], [12, 76, 3], [16, 74, 1.5], [17.5, 72, .5], [18, 69, 1.5], [20, 64, 2.5], [24, 65, 1], [25, 70, 1], [26, 74, 1.5], [28, 73, 3]] },
      b: { chords: 'F C Gm Dm Bb F Gm A'.split(' '), tune: [[0, 77, 2], [2, 72, 1.5], [4, 76, 1.5], [5.5, 74, .5], [6, 72, 1.5], [8, 74, 2], [10, 70, 1.5], [12, 69, 3], [16, 70, 1], [17, 74, 1], [18, 77, 1.5], [20, 81, 2.5], [24, 79, 1], [25, 74, 1], [26, 70, 1.5], [28, 69, 1.5], [30, 64, 1.5]] },
      c: { chords: 'Dm Dm Gm Bb F Am Bb A'.split(' '), tune: [[2, 62, 1], [3, 65, .75], [4, 69, 2.5], [10, 67, 1], [11, 70, .75], [12, 74, 2.5], [17, 72, 1], [18, 69, 1.5], [20, 76, 2.5], [24, 74, 1], [25, 70, 1], [26, 65, 1.5], [28, 64, 3]] },
    },
  };
  tuning.SONGS.push(ATOLL, FIREMOUNTS, OILFOG); // 34 to 36
}
