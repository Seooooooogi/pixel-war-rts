// The background music. Like the sounds, it is written out as notes here and played by simple synthesised
// instruments; there are no audio files. Each piece is rendered once in the background when the page opens.
// The start screen has five pieces that take turns (THEMES: one here, four in tunes-more.js), and every battlefield its own music (SONGS: the one its song: names, or else in the order of MAPS).
// In battle, eight-bar sections follow one another, each in two layers that fit on top of each other:
// a calm one, and a tense one that fades in while the player's squads fight.
// Only reads the game's state (running, halted, battle, squads, score, chart); nothing here changes the match.
'use strict';
let tuneDuck;
{
  const HZ = 24000, TAIL = 2.6; tuning.HZ = HZ; tuning.TAIL = TAIL; // the last notes ring on over the start of the next section
  const LEVEL = { theme: .75, calm: .5, tense: .46 }; tuning.LEVEL = LEVEL;
  tuning.volume = .6; tuning.turn = 0; // turn: which of THEMES comes next
  try { const v = JSON.parse(localStorage.getItem('pixelwar-music')); if (v && v.volume >= 0 && v.volume <= 1) tuning.volume = v.volume; if (v && v.turn >= 0) tuning.turn = v.turn | 0; } catch { /* start from the default */ }

  /* ---------- the notes: [beat, pitch, length], pitch 60 is middle C ---------- */
  const CHORDS = { // bass, then the held notes
    Cm: [36, 55, 60, 63], Ab: [32, 56, 60, 63], Eb: [39, 55, 58, 63], EbG: [43, 55, 58, 63], Fm: [41, 56, 60, 65], Bb: [34, 53, 58, 62], BbD: [38, 53, 58, 65],
    Bs: [34, 53, 58, 63], Gm: [43, 55, 58, 62], Gs: [31, 55, 60, 62], G: [31, 55, 59, 62],
    Dm: [38, 57, 62, 65], C: [36, 55, 60, 64], F: [41, 57, 60, 65], As: [33, 57, 62, 64], A: [33, 57, 61, 64],
    Em: [40, 59, 64, 67], Em9: [40, 59, 66, 67], CM: [36, 59, 64, 67], Am: [33, 57, 60, 64], D: [38, 57, 62, 66], Bm: [35, 54, 59, 62],
    Ds: [38, 57, 62, 66], Gd: [43, 58, 62, 67], E: [40, 56, 59, 64],
  }; tuning.CHORDS = CHORDS;
  const THEME = {
    beat: 60 / 72, chords: 'Eb BbD Cm Ab EbG Fm Bs Bb Cm Gm Ab Eb Fm Cm Ab Bb'.split(' '),
    tune: [[0, 70, 2], [2, 75, 2], [4, 74, 3], [7, 72, 1], [8, 67, 4], [12, 68, 2], [14, 72, 2], [16, 70, 3], [19, 67, 1], [20, 68, 2], [22, 65, 2], [24, 63, 2], [26, 65, 2], [28, 62, 3],
      [32, 67, 2], [34, 72, 2], [36, 74, 3], [39, 70, 1], [40, 72, 2], [42, 75, 2], [44, 79, 4], [48, 77, 2], [50, 72, 2], [52, 75, 3], [55, 74, 1], [56, 72, 2], [58, 68, 2], [60, 70, 3.5]],
  }; tuning.THEMES = [THEME];
  // sections of a song end on a chord that leads back, so any of them can come next; in the order, - marks a
  // section where the calm layer nearly stops, to rest the ear
  const VILLAGE = { // C minor: a slow march of strings and a horn
    beat: 60 / 92, order: ['a', 'b', 'c', 'a', 'd', 'c-', 'b', 'a', 'd', 'c', 'b', 'd-'], calm: tuning.marchCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Cm Cm Ab Eb Fm Cm Gs G'.split(' '), tune: [[0, 67, 3], [3, 65, 1], [4, 63, 4], [8, 60, 2], [10, 63, 2], [12, 67, 4], [16, 68, 3], [19, 67, 1], [20, 63, 4], [24, 62, 2], [26, 60, 2], [28, 59, 3.5]] },
      b: { chords: 'Ab Bb Eb Cm Ab Fm Gs G'.split(' '), tune: [[0, 72, 3], [3, 70, 1], [4, 74, 3], [7, 72, 1], [8, 70, 4], [12, 67, 4], [16, 72, 2], [18, 75, 2], [20, 72, 2], [22, 68, 2], [24, 67, 2], [26, 72, 2], [28, 71, 2], [30, 74, 1.5]] },
      c: { chords: 'Cm Bb Ab G Cm Bb Fm G'.split(' '), tune: [[16, 63, 2], [18, 67, 2], [20, 65, 3], [23, 62, 1], [24, 60, 2], [26, 65, 2], [28, 62, 3.5]] },
      d: { chords: 'Fm Cm Fm Cm Ab EbG Fm G'.split(' '), tune: [[0, 60, 1], [1, 65, 1], [2, 68, 2], [4, 67, 4], [8, 60, 1], [9, 65, 1], [10, 68, 2], [12, 72, 4], [16, 75, 3], [19, 72, 1], [20, 70, 4], [24, 68, 2], [26, 65, 2], [28, 67, 3.5]] },
    },
  };
  const TOWN = { // D minor, quicker: a creeping bass, plucked strings and short calls on a muted trumpet
    beat: 60 / 112, order: ['a', 'c', 'b', 'a', 'd', 'c-', 'b', 'd', 'a', 'b', 'c', 'd-'], calm: tuning.townCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Dm Dm Bb A Dm Gm Eb A'.split(' '), tune: [[0, 62, 1], [1, 65, .5], [1.5, 64, .5], [2, 62, 1.5], [4, 69, 2.5], [8, 70, 1], [9, 69, .5], [9.5, 67, .5], [10, 65, 1.5], [12, 64, 2.5], [16, 74, 1], [17, 72, .5], [17.5, 70, .5], [18, 69, 1.5], [20, 67, 1], [21, 70, 1.5], [24, 67, 1.5], [26, 63, 1.5], [28, 64, 1], [29, 61, 2]] },
      b: { chords: 'Gm A Dm Bb Gm Dm As A'.split(' '), tune: [[0, 70, 1.5], [2, 74, 1.5], [4, 73, 2.5], [8, 69, 1], [9, 65, .5], [9.5, 67, .5], [10, 69, 1.5], [12, 65, 2.5], [16, 70, 1], [17, 69, .5], [17.5, 67, .5], [18, 62, 1.5], [20, 65, 2.5], [24, 62, 1.5], [26, 64, 1.5], [28, 61, 2.5]] },
      c: { chords: 'Dm C Bb A Dm C Eb A'.split(' '), tune: [[16, 62, .5], [16.5, 65, .5], [17, 69, 2], [20, 67, 1], [21, 64, 2], [24, 67, .5], [24.5, 70, .5], [25, 75, 2], [28, 73, 2.5]] },
      d: { chords: 'F C Gm Dm Bb Gm As A'.split(' '), tune: [[0, 69, 1.5], [2, 72, 1.5], [4, 67, 2.5], [8, 70, 1.5], [10, 67, 1.5], [12, 69, 2.5], [16, 65, 1], [17, 67, .5], [17.5, 69, .5], [18, 70, 1.5], [20, 74, 2.5], [24, 74, 1.5], [26, 69, 1.5], [28, 73, 2.5]] },
    },
  };
  const WINTER = { // E minor, very slow: thin high strings, glassy bells and once a lone horn
    beat: 60 / 66, order: ['a', 'b', 'c', 'a-', 'b', 'a', 'c', 'b-'], calm: tuning.winterCalm, tense: tuning.winterTense,
    sections: {
      a: { chords: 'Em Em9 CM CM Am Em Bm Bm'.split(' '), tune: [[0, 83, 3], [4, 78, 2], [6, 79, 2], [8, 76, 2], [10, 79, 2], [12, 71, 4], [16, 72, 2], [18, 76, 2], [20, 79, 4], [24, 78, 2], [26, 74, 2], [28, 71, 4]] },
      b: { chords: 'Am Em CM D Am Em CM Bm'.split(' '), tune: [[0, 76, 3], [3, 72, 1], [4, 71, 4], [8, 79, 3], [11, 76, 1], [12, 78, 4], [16, 81, 2], [18, 76, 2], [20, 79, 4], [24, 76, 2], [26, 71, 2], [28, 74, 4]] },
      c: { chords: 'Em Bm Em Bm CM Am Em Bm'.split(' '), horn: true, tune: [[0, 64, 3], [3, 66, 1], [4, 62, 4], [8, 67, 3], [11, 66, 1], [12, 59, 4], [16, 64, 4], [20, 60, 2], [22, 64, 2], [24, 59, 4]] },
    },
  };
  const DESERT = { // on D with a flat second and a sharp third: a drone, a hand drum and a reed that takes its time
    beat: 60 / 84, order: ['a', 'b', 'a', 'c', 'b-', 'c', 'a', 'b', 'c-'], calm: tuning.desertCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Ds Ds Eb Ds Gd Ds Eb Ds'.split(' '), tune: [[0, 62, 1.5], [1.5, 63, .5], [2, 66, 3], [5, 67, .5], [5.5, 66, .5], [6, 63, 2], [8, 67, 2], [10, 70, 1], [11, 67, 1], [12, 66, 4], [16, 70, 1.5], [17.5, 69, .5], [18, 67, 2], [20, 66, 1], [21, 67, .5], [21.5, 66, .5], [22, 63, 2], [24, 63, 1], [25, 66, .5], [25.5, 63, .5], [26, 60, 2], [28, 62, 4]] },
      b: { chords: 'Gd Cm Ds Ds Gd Eb Cm Ds'.split(' '), tune: [[0, 74, 2], [2, 72, 1], [3, 70, 1], [4, 72, 3], [7, 70, 1], [8, 69, 2], [10, 66, 2], [12, 69, 4], [16, 70, 2], [18, 74, 2], [20, 75, 1.5], [21.5, 74, .5], [22, 70, 2], [24, 72, 1], [25, 70, 1], [26, 67, 2], [28, 66, 1], [29, 63, 1], [30, 62, 2]] },
      c: { chords: 'Ds Eb Ds Cm Ds Eb Cm Ds'.split(' '), tune: [[4, 67, 1], [5, 66, 1], [6, 63, 2], [8, 62, 4], [20, 70, 1], [21, 67, 1], [22, 63, 2], [24, 60, 1], [25, 63, 1], [26, 67, 2], [28, 66, 3]] },
    },
  };
  const AUTUMN = { // G minor leaning to B flat: a slow country air over a harp, warm but tired
    beat: 60 / 76, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: tuning.autumnCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Gm Eb Bb F Gm Eb Cm Ds'.split(' '), tune: [[0, 67, 1], [1, 70, 1], [2, 74, 2], [4, 75, 1.5], [5.5, 74, .5], [6, 70, 2], [8, 74, 2], [10, 70, 1], [11, 65, 1], [12, 69, 4], [16, 67, 1], [17, 70, 1], [18, 74, 2], [20, 79, 2], [22, 75, 2], [24, 74, 1], [25, 72, 1], [26, 67, 2], [28, 69, 4]] },
      b: { chords: 'Bb F Gm Dm Eb Bb Cm F'.split(' '), tune: [[0, 77, 2], [2, 74, 1], [3, 70, 1], [4, 72, 3], [7, 69, 1], [8, 70, 2], [10, 74, 2], [12, 69, 4], [16, 67, 1], [17, 70, 1], [18, 75, 2], [20, 74, 2], [22, 70, 2], [24, 72, 2], [26, 75, 1], [27, 72, 1], [28, 72, 1], [29, 74, .5], [29.5, 72, .5], [30, 69, 2]] },
      c: { chords: 'Eb Bb Cm Gm Eb Bb Cm Ds'.split(' '), tune: [[8, 67, 1.5], [9.5, 65, .5], [10, 63, 2], [12, 62, 4], [16, 67, 2], [18, 70, 2], [20, 65, 3], [23, 62, 1], [24, 63, 2], [26, 67, 2], [28, 66, 4]] },
    },
  };
  const HARBOUR = { // A minor, a lazy dockside swing: walking bass, brushes and distant bells
    beat: 60 / 100, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: tuning.harbourCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Am Am Dm E Am F Dm E'.split(' '), tune: [[0, 69, 1.67], [1.67, 72, .33], [2, 71, 1], [3, 69, 1], [4, 64, 3], [8, 65, 1.67], [9.67, 69, .33], [10, 74, 2], [12, 71, 3], [16, 72, 1.67], [17.67, 71, .33], [18, 69, 2], [20, 72, 1], [21, 69, 1], [22, 65, 2], [24, 65, 1], [25, 69, 1], [26, 74, 2], [28, 68, 3]] },
      b: { chords: 'F C Dm Am F C Dm E'.split(' '), tune: [[0, 77, 1.67], [1.67, 76, .33], [2, 72, 2], [4, 76, 3], [8, 74, 1.67], [9.67, 72, .33], [10, 69, 2], [12, 72, 3], [16, 69, 1], [17, 72, 1], [18, 77, 2], [20, 76, 1.67], [21.67, 74, .33], [22, 72, 2], [24, 74, 1], [25, 72, 1], [26, 69, 2], [28, 71, 3]] },
      c: { chords: 'Am C Dm E Am C F E'.split(' '), tune: [[2, 64, .67], [2.67, 69, .33], [3, 72, 2], [6, 67, 2], [10, 65, .67], [10.67, 69, .33], [11, 74, 1], [12, 71, 2.5], [18, 64, .67], [18.67, 69, .33], [19, 76, 2], [22, 72, 2], [24, 69, 2], [26, 65, 2], [28, 68, 3]] },
    },
  };
  const TRENCHES = { // C minor, slower than walking: far guns, a tolling bell and a tired horn that keeps falling
    beat: 60 / 58, order: ['a', 'b', 'a-', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: tuning.trenchCalm, tense: tuning.winterTense,
    sections: {
      a: { chords: 'Cm Cm Fm Cm Ab Fm Gs G'.split(' '), tune: [[0, 67, 3], [3, 65, 1], [4, 63, 4], [8, 68, 2], [10, 65, 2], [12, 63, 4], [16, 60, 3], [19, 63, 1], [20, 60, 2], [22, 56, 2], [24, 60, 4], [28, 59, 3.5]] },
      b: { chords: 'Ab Eb Fm Cm Ab Cm Fm G'.split(' '), tune: [[0, 72, 3], [3, 68, 1], [4, 67, 4], [8, 65, 3], [11, 68, 1], [12, 63, 4], [16, 68, 2], [18, 63, 2], [20, 67, 4], [24, 65, 2], [26, 60, 2], [28, 62, 3.5]] },
      c: { chords: 'Cm Gm Ab Eb Fm Cm Gs G'.split(' '), tune: [[4, 62, 2], [6, 58, 2], [12, 63, 2], [14, 58, 2], [20, 60, 4], [28, 55, 3.5]] },
    },
  };
  const PLAIN = { // F major with a wide sky: a gallop in the strings and a horn that takes long strides
    beat: 60 / 104, order: ['a', 'b', 'a', 'c', 'b', 'a-', 'c', 'b', 'c-'], calm: tuning.plainCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'F C Dm Bb F Gm Bb C'.split(' '), tune: [[0, 65, 2], [2, 72, 2], [4, 76, 1.5], [5.5, 74, .5], [6, 72, 2], [8, 74, 2], [10, 69, 2], [12, 70, 3.5], [16, 69, 1], [17, 72, 1], [18, 77, 2], [20, 74, 1.5], [21.5, 72, .5], [22, 70, 2], [24, 70, 1], [25, 74, 1], [26, 77, 2], [28, 76, 3.5]] },
      b: { chords: 'Bb F Gm Dm Bb F Gm C'.split(' '), tune: [[0, 74, 3], [3, 77, 1], [4, 72, 4], [8, 70, 2], [10, 74, 2], [12, 69, 4], [16, 77, 2], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 67, 1], [25, 70, 1], [26, 74, 2], [28, 72, 3.5]] },
      c: { chords: 'Dm Bb F C Dm Bb Gm C'.split(' '), tune: [[8, 69, 1], [9, 72, 1], [10, 77, 2], [12, 76, 3.5], [16, 69, 2], [18, 74, 2], [20, 70, 3.5], [24, 70, 1], [25, 74, 1], [26, 79, 2], [28, 76, 3.5]] },
    },
  };
  const RAILWAY = { // A minor over the beat of wheels on rail joints
    beat: 60 / 116, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: tuning.railCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Am Am F C Dm Am E E'.split(' '), tune: [[0, 64, 1], [1, 69, 1], [2, 72, 2], [4, 71, 1], [5, 69, 1], [6, 64, 2], [8, 65, 1], [9, 69, 1], [10, 72, 2], [12, 67, 3.5], [16, 74, 1.5], [17.5, 72, .5], [18, 69, 2], [20, 72, 1], [21, 71, 1], [22, 69, 2], [24, 68, 2], [26, 71, 2], [28, 64, 3.5]] },
      b: { chords: 'F C Dm Am F C Dm E'.split(' '), tune: [[0, 77, 1.5], [1.5, 76, .5], [2, 72, 2], [4, 76, 3], [8, 74, 1.5], [9.5, 72, .5], [10, 69, 2], [12, 72, 3.5], [16, 69, 2], [18, 72, 2], [20, 67, 2], [22, 72, 2], [24, 74, 1], [25, 72, 1], [26, 69, 2], [28, 71, 3.5]] },
      c: { chords: 'Am Em F C Am Dm F E'.split(' '), tune: [[8, 69, 1], [9, 72, 1], [10, 77, 2], [12, 76, 3.5], [20, 74, 1], [21, 72, 1], [22, 69, 2], [24, 69, 2], [26, 65, 2], [28, 68, 3.5]] },
    },
  };
  const FORGE = { // G minor: hammers in the hall, short phrases between the blows
    beat: 60 / 100, order: ['a', 'c', 'b', 'a', 'b', 'c-', 'a', 'b-'], calm: tuning.forgeCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Gm Gm Eb Ds Gm Cm Ds Ds'.split(' '), tune: [[0, 67, 1], [1.5, 67, .5], [2, 70, 2], [4, 69, 1], [5, 67, 1], [6, 62, 2], [8, 67, 1], [9.5, 67, .5], [10, 75, 2], [12, 74, 3.5], [16, 70, 1], [17.5, 69, .5], [18, 67, 2], [20, 72, 1], [21, 75, 1], [22, 72, 2], [24, 69, 2], [26, 66, 2], [28, 69, 3.5]] },
      b: { chords: 'Cm Gm Eb Bb Cm Gm Eb Ds'.split(' '), tune: [[0, 72, 2], [2, 75, 2], [4, 74, 3], [8, 70, 1], [9, 67, 1], [10, 75, 2], [12, 74, 3.5], [16, 72, 1], [17, 74, 1], [18, 75, 2], [20, 74, 2], [22, 70, 2], [24, 67, 2], [26, 70, 2], [28, 69, 3.5]] },
      c: { chords: 'Gm Eb Cm Ds Gm Eb Cm Ds'.split(' '), tune: [[4, 67, 1], [5, 70, 1], [6, 75, 1.5], [12, 74, 1], [13, 69, 1], [14, 66, 1.5], [20, 67, 1], [21, 70, 1], [22, 79, 1.5], [28, 78, 3]] },
    },
  };
  const PASS = { // G major with cold edges: a horn calling across the valley
    beat: 60 / 68, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: tuning.winterCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'G D Em Bm CM G Am D'.split(' '), horn: true, tune: [[0, 67, 3], [3, 69, 1], [4, 74, 4], [8, 71, 2], [10, 67, 2], [12, 66, 4], [16, 64, 2], [18, 67, 2], [20, 71, 4], [24, 72, 2], [26, 69, 2], [28, 66, 3.5]] },
      b: { chords: 'Em Bm CM G Em Am Bm D'.split(' '), horn: true, tune: [[0, 76, 3], [3, 74, 1], [4, 71, 4], [8, 72, 2], [10, 76, 2], [12, 74, 4], [16, 71, 2], [18, 67, 2], [20, 69, 2], [22, 72, 2], [24, 71, 3], [27, 69, 1], [28, 69, 3.5]] },
      c: { chords: 'CM D Em Em CM D Bm D'.split(' '), horn: true, tune: [[2, 67, 2], [4, 69, 4], [8, 71, 3.5], [18, 72, 2], [20, 74, 3], [23, 69, 1], [24, 66, 4], [28, 69, 3.5]] },
    },
  };
  const LIBRARY = { // D minor, a harp among the shelves
    beat: 60 / 72, order: ['a', 'b', 'c', 'a', 'c-', 'b', 'a', 'b-'], calm: tuning.autumnCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Dm Bb Gm A Dm F Gm A'.split(' '), tune: [[0, 69, 2], [2, 74, 1], [3, 72, 1], [4, 70, 3], [7, 65, 1], [8, 67, 2], [10, 70, 2], [12, 69, 3.5], [16, 65, 1], [17, 69, 1], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 70, 1], [25, 67, 1], [26, 62, 2], [28, 64, 3.5]] },
      b: { chords: 'F C Dm Am Bb F Gm A'.split(' '), tune: [[0, 72, 2], [2, 77, 2], [4, 76, 3], [7, 74, 1], [8, 74, 2], [10, 69, 2], [12, 72, 4], [16, 70, 2], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 67, 2], [26, 70, 2], [28, 73, 3.5]] },
      c: { chords: 'Bb C Dm Dm Bb Gm As A'.split(' '), tune: [[2, 65, 2], [4, 67, 4], [8, 69, 3.5], [18, 70, 2], [20, 74, 4], [24, 74, 2], [26, 76, 2], [28, 73, 3.5]] },
    },
  };
  const SHEDS = { // E minor, on tiptoe between the engines
    beat: 60 / 116, order: ['a', 'c', 'b', 'a', 'b', 'c-', 'a', 'c', 'b-'], calm: tuning.townCalm, tense: tuning.townTense,
    sections: {
      a: { chords: 'Em Em Am Bm Em CM Am Bm'.split(' '), tune: [[0, 64, 1], [1, 67, .5], [1.5, 66, .5], [2, 64, 1.5], [4, 71, 2.5], [8, 72, 1], [9, 71, .5], [9.5, 69, .5], [10, 64, 1.5], [12, 66, 2.5], [16, 76, 1], [17, 74, .5], [17.5, 71, .5], [18, 67, 1.5], [20, 72, 1], [21, 76, 1.5], [24, 72, 1.5], [26, 69, 1.5], [28, 71, 2.5]] },
      b: { chords: 'Am Em Bm Em Am CM Bm Bm'.split(' '), tune: [[0, 69, 1.5], [2, 72, 1.5], [4, 71, 2.5], [8, 74, 1], [9, 71, .5], [9.5, 69, .5], [10, 66, 1.5], [12, 67, 2.5], [16, 72, 1], [17, 71, .5], [17.5, 69, .5], [18, 64, 1.5], [20, 67, 2.5], [24, 66, 1.5], [26, 71, 1.5], [28, 74, 2.5]] },
      c: { chords: 'Em Bm CM Am Em D Am Bm'.split(' '), tune: [[4, 66, .5], [4.5, 69, .5], [5, 74, 2], [12, 64, .5], [12.5, 69, .5], [13, 72, 2], [20, 69, .5], [20.5, 74, .5], [21, 78, 2], [28, 71, 2.5]] },
    },
  };
  const MARSH = { // F minor and C minor, slow: water dripping from the reeds
    beat: 60 / 66, order: ['a', 'c', 'b', 'a-', 'b', 'c', 'a', 'b-'], calm: tuning.autumnCalm, tense: tuning.winterTense,
    sections: {
      a: { chords: 'Fm Cm Ab Eb Fm Cm Gs G'.split(' '), tune: [[0, 68, 2], [2, 72, 2], [4, 67, 4], [8, 63, 1], [9, 65, 1], [10, 68, 2], [12, 67, 4], [16, 65, 2], [18, 60, 2], [20, 63, 3], [23, 62, 1], [24, 60, 2], [26, 62, 2], [28, 59, 3.5]] },
      b: { chords: 'Cm Bb Ab Eb Fm Ab Fm G'.split(' '), tune: [[0, 75, 2], [2, 72, 2], [4, 74, 3], [7, 70, 1], [8, 72, 2], [10, 68, 2], [12, 70, 4], [16, 68, 1], [17, 72, 1], [18, 77, 2], [20, 75, 2], [22, 72, 2], [24, 68, 2], [26, 65, 2], [28, 67, 3.5]] },
      c: { chords: 'Cm Cm Fm Cm Ab Bb Fm G'.split(' '), tune: [[4, 63, 1], [5, 67, 1], [6, 72, 2], [12, 67, 1], [13, 65, 1], [14, 63, 2], [20, 65, 4], [26, 68, 2], [28, 71, 3.5]] },
    },
  };
  const OILFIELD = { // D minor, a hard march past the tanks
    beat: 60 / 108, order: ['a', 'b', 'a', 'c', 'b', 'a-', 'c', 'b-'], calm: tuning.marchCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Dm Dm Gm A Dm Bb Gm A'.split(' '), tune: [[0, 62, 1.5], [1.5, 64, .5], [2, 65, 2], [4, 69, 3], [8, 70, 1.5], [9.5, 69, .5], [10, 67, 2], [12, 64, 3.5], [16, 74, 2], [18, 69, 2], [20, 70, 2], [22, 65, 2], [24, 67, 1], [25, 70, 1], [26, 74, 2], [28, 73, 3.5]] },
      b: { chords: 'Bb F Gm Dm Bb C As A'.split(' '), tune: [[0, 74, 1.5], [1.5, 72, .5], [2, 70, 2], [4, 69, 3], [8, 67, 1.5], [9.5, 69, .5], [10, 70, 2], [12, 69, 3.5], [16, 65, 2], [18, 70, 2], [20, 72, 1], [21, 76, 1], [22, 79, 2], [24, 74, 2], [26, 69, 2], [28, 73, 3.5]] },
      c: { chords: 'Dm C Bb A Dm Gm Eb A'.split(' '), tune: [[8, 65, 1], [9, 70, 1], [10, 74, 2], [12, 73, 3.5], [20, 70, 1], [21, 74, 1], [22, 79, 2], [24, 75, 3], [28, 73, 3.5]] },
    },
  };
  const ICEFIELD = { // A minor, very high and very slow, with a ship's horn far out
    beat: 60 / 62, order: ['a', 'b', 'c', 'a-', 'b', 'c', 'a', 'b-'], calm: tuning.winterCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Am Am F C Dm Am Em Em'.split(' '), tune: [[0, 81, 3], [3, 83, 1], [4, 76, 4], [8, 77, 2], [10, 81, 2], [12, 79, 4], [16, 77, 2], [18, 74, 2], [20, 76, 4], [24, 79, 2], [26, 76, 2], [28, 71, 4]] },
      b: { chords: 'F C Dm Am F Em Dm Em'.split(' '), horn: true, tune: [[0, 69, 3], [3, 67, 1], [4, 64, 4], [8, 65, 2], [10, 69, 2], [12, 72, 4], [16, 69, 2], [18, 65, 2], [20, 67, 4], [24, 65, 2], [26, 62, 2], [28, 64, 4]] },
      c: { chords: 'Am Em F G Am C Dm E'.split(' '), tune: [[2, 84, 2], [4, 83, 4], [10, 81, 2], [12, 79, 4], [18, 76, 2], [20, 79, 4], [24, 81, 2], [26, 77, 2], [28, 80, 3.5]] },
    },
  };
  const HILL = { // D minor, a tired march uphill: a tune that climbs step by step and is thrown back
    beat: 60 / 76, order: ['a', 'b', 'c', 'a', 'c-', 'b', 'a', 'b-'], calm: tuning.marchCalm, tense: tuning.marchTense,
    sections: {
      a: { chords: 'Dm Gm Bb F Gm Dm As A'.split(' '), tune: [[0, 62, 2], [2, 65, 2], [4, 67, 3], [7, 69, 1], [8, 70, 2], [10, 74, 2], [12, 72, 4], [16, 70, 2], [18, 67, 2], [20, 65, 4], [24, 64, 2], [26, 62, 2], [28, 61, 3.5]] },
      b: { chords: 'Bb C Dm Dm Gm Bb Gm A'.split(' '), tune: [[0, 74, 3], [3, 72, 1], [4, 76, 3], [7, 74, 1], [8, 77, 4], [12, 74, 4], [16, 70, 2], [18, 74, 2], [20, 74, 1.5], [22, 65, 2], [24, 67, 2], [26, 70, 2], [28, 69, 3.5]] },
      c: { chords: 'Dm C Bb A Gm Dm Eb A'.split(' '), tune: [[4, 64, 2], [6, 67, 2], [12, 64, 4], [18, 62, 2], [20, 65, 3], [23, 64, 1], [24, 63, 2], [26, 67, 2], [28, 64, 3.5]] },
    },
  };
  const SONGS = [VILLAGE, TOWN, WINTER, DESERT, AUTUMN, HARBOUR, TRENCHES, PLAIN, RAILWAY, FORGE, PASS, LIBRARY, SHEDS, MARSH, OILFIELD, ICEFIELD, HILL]; tuning.SONGS = SONGS; // a map says which: song. Ten more are added in tunes-more.js
}
