// The song of the avenue of the dead (zombieavenue.js), with the two arrangements that are its alone. How it all works is in tunes.js.
'use strict';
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
