// The background music. Like the sounds, it is written out as notes here and played by simple synthesised
// instruments; there are no audio files. Each piece is rendered once in the background when the page opens.
// The start screen has its own theme, and every battlefield its own music (SONGS, in the order of MAPS).
// In battle, eight-bar sections follow one another, each in two layers that fit on top of each other:
// a calm one, and a tense one that fades in while the player's squads fight.
// Only reads the game's state (running, halted, battle, squads, score, chart); nothing here changes the match.
'use strict';
let tuneDuck;
const music = (() => {
  const HZ = 24000, TAIL = 2.6; // the last notes ring on over the start of the next section
  const LEVEL = { theme: .75, calm: .5, tense: .46 };
  let volume = .6;
  try { const v = JSON.parse(localStorage.getItem('pixelwar-music')); if (v && v.volume >= 0 && v.volume <= 1) volume = v.volume; } catch { /* start from the default */ }

  /* ---------- the notes: [beat, pitch, length], pitch 60 is middle C ---------- */
  const CHORDS = { // bass, then the held notes
    Cm: [36, 55, 60, 63], Ab: [32, 56, 60, 63], Eb: [39, 55, 58, 63], EbG: [43, 55, 58, 63], Fm: [41, 56, 60, 65], Bb: [34, 53, 58, 62], BbD: [38, 53, 58, 65],
    Bs: [34, 53, 58, 63], Gm: [43, 55, 58, 62], Gs: [31, 55, 60, 62], G: [31, 55, 59, 62],
    Dm: [38, 57, 62, 65], C: [36, 55, 60, 64], F: [41, 57, 60, 65], As: [33, 57, 62, 64], A: [33, 57, 61, 64],
    Em: [40, 59, 64, 67], Em9: [40, 59, 66, 67], CM: [36, 59, 64, 67], Am: [33, 57, 60, 64], D: [38, 57, 62, 66], Bm: [35, 54, 59, 62],
    Ds: [38, 57, 62, 66], Gd: [43, 58, 62, 67], E: [40, 56, 59, 64],
  };
  const THEME = {
    beat: 60 / 72, chords: 'Eb BbD Cm Ab EbG Fm Bs Bb Cm Gm Ab Eb Fm Cm Ab Bb'.split(' '),
    tune: [[0, 70, 2], [2, 75, 2], [4, 74, 3], [7, 72, 1], [8, 67, 4], [12, 68, 2], [14, 72, 2], [16, 70, 3], [19, 67, 1], [20, 68, 2], [22, 65, 2], [24, 63, 2], [26, 65, 2], [28, 62, 3],
      [32, 67, 2], [34, 72, 2], [36, 74, 3], [39, 70, 1], [40, 72, 2], [42, 75, 2], [44, 79, 4], [48, 77, 2], [50, 72, 2], [52, 75, 3], [55, 74, 1], [56, 72, 2], [58, 68, 2], [60, 70, 3.5]],
  };
  // sections of a song end on a chord that leads back, so any of them can come next; in the order, - marks a
  // section where the calm layer nearly stops, to rest the ear
  const VILLAGE = { // C minor: a slow march of strings and a horn
    beat: 60 / 92, order: ['a', 'b', 'c', 'a', 'd', 'c-', 'b', 'a', 'd', 'c', 'b', 'd-'], calm: marchCalm, tense: marchTense,
    sections: {
      a: { chords: 'Cm Cm Ab Eb Fm Cm Gs G'.split(' '), tune: [[0, 67, 3], [3, 65, 1], [4, 63, 4], [8, 60, 2], [10, 63, 2], [12, 67, 4], [16, 68, 3], [19, 67, 1], [20, 63, 4], [24, 62, 2], [26, 60, 2], [28, 59, 3.5]] },
      b: { chords: 'Ab Bb Eb Cm Ab Fm Gs G'.split(' '), tune: [[0, 72, 3], [3, 70, 1], [4, 74, 3], [7, 72, 1], [8, 70, 4], [12, 67, 4], [16, 72, 2], [18, 75, 2], [20, 72, 2], [22, 68, 2], [24, 67, 2], [26, 72, 2], [28, 71, 2], [30, 74, 1.5]] },
      c: { chords: 'Cm Bb Ab G Cm Bb Fm G'.split(' '), tune: [[16, 63, 2], [18, 67, 2], [20, 65, 3], [23, 62, 1], [24, 60, 2], [26, 65, 2], [28, 62, 3.5]] },
      d: { chords: 'Fm Cm Fm Cm Ab EbG Fm G'.split(' '), tune: [[0, 60, 1], [1, 65, 1], [2, 68, 2], [4, 67, 4], [8, 60, 1], [9, 65, 1], [10, 68, 2], [12, 72, 4], [16, 75, 3], [19, 72, 1], [20, 70, 4], [24, 68, 2], [26, 65, 2], [28, 67, 3.5]] },
    },
  };
  const TOWN = { // D minor, quicker: a creeping bass, plucked strings and short calls on a muted trumpet
    beat: 60 / 112, order: ['a', 'c', 'b', 'a', 'd', 'c-', 'b', 'd', 'a', 'b', 'c', 'd-'], calm: townCalm, tense: townTense,
    sections: {
      a: { chords: 'Dm Dm Bb A Dm Gm Eb A'.split(' '), tune: [[0, 62, 1], [1, 65, .5], [1.5, 64, .5], [2, 62, 1.5], [4, 69, 2.5], [8, 70, 1], [9, 69, .5], [9.5, 67, .5], [10, 65, 1.5], [12, 64, 2.5], [16, 74, 1], [17, 72, .5], [17.5, 70, .5], [18, 69, 1.5], [20, 67, 1], [21, 70, 1.5], [24, 67, 1.5], [26, 63, 1.5], [28, 64, 1], [29, 61, 2]] },
      b: { chords: 'Gm A Dm Bb Gm Dm As A'.split(' '), tune: [[0, 70, 1.5], [2, 74, 1.5], [4, 73, 2.5], [8, 69, 1], [9, 65, .5], [9.5, 67, .5], [10, 69, 1.5], [12, 65, 2.5], [16, 70, 1], [17, 69, .5], [17.5, 67, .5], [18, 62, 1.5], [20, 65, 2.5], [24, 62, 1.5], [26, 64, 1.5], [28, 61, 2.5]] },
      c: { chords: 'Dm C Bb A Dm C Eb A'.split(' '), tune: [[16, 62, .5], [16.5, 65, .5], [17, 69, 2], [20, 67, 1], [21, 64, 2], [24, 67, .5], [24.5, 70, .5], [25, 75, 2], [28, 73, 2.5]] },
      d: { chords: 'F C Gm Dm Bb Gm As A'.split(' '), tune: [[0, 69, 1.5], [2, 72, 1.5], [4, 67, 2.5], [8, 70, 1.5], [10, 67, 1.5], [12, 69, 2.5], [16, 65, 1], [17, 67, .5], [17.5, 69, .5], [18, 70, 1.5], [20, 74, 2.5], [24, 74, 1.5], [26, 69, 1.5], [28, 73, 2.5]] },
    },
  };
  const WINTER = { // E minor, very slow: thin high strings, glassy bells and once a lone horn
    beat: 60 / 66, order: ['a', 'b', 'c', 'a-', 'b', 'a', 'c', 'b-'], calm: winterCalm, tense: winterTense,
    sections: {
      a: { chords: 'Em Em9 CM CM Am Em Bm Bm'.split(' '), tune: [[0, 83, 3], [4, 78, 2], [6, 79, 2], [8, 76, 2], [10, 79, 2], [12, 71, 4], [16, 72, 2], [18, 76, 2], [20, 79, 4], [24, 78, 2], [26, 74, 2], [28, 71, 4]] },
      b: { chords: 'Am Em CM D Am Em CM Bm'.split(' '), tune: [[0, 76, 3], [3, 72, 1], [4, 71, 4], [8, 79, 3], [11, 76, 1], [12, 78, 4], [16, 81, 2], [18, 76, 2], [20, 79, 4], [24, 76, 2], [26, 71, 2], [28, 74, 4]] },
      c: { chords: 'Em Bm Em Bm CM Am Em Bm'.split(' '), horn: true, tune: [[0, 64, 3], [3, 66, 1], [4, 62, 4], [8, 67, 3], [11, 66, 1], [12, 59, 4], [16, 64, 4], [20, 60, 2], [22, 64, 2], [24, 59, 4]] },
    },
  };
  const DESERT = { // on D with a flat second and a sharp third: a drone, a hand drum and a reed that takes its time
    beat: 60 / 84, order: ['a', 'b', 'a', 'c', 'b-', 'c', 'a', 'b', 'c-'], calm: desertCalm, tense: townTense,
    sections: {
      a: { chords: 'Ds Ds Eb Ds Gd Ds Eb Ds'.split(' '), tune: [[0, 62, 1.5], [1.5, 63, .5], [2, 66, 3], [5, 67, .5], [5.5, 66, .5], [6, 63, 2], [8, 67, 2], [10, 70, 1], [11, 67, 1], [12, 66, 4], [16, 70, 1.5], [17.5, 69, .5], [18, 67, 2], [20, 66, 1], [21, 67, .5], [21.5, 66, .5], [22, 63, 2], [24, 63, 1], [25, 66, .5], [25.5, 63, .5], [26, 60, 2], [28, 62, 4]] },
      b: { chords: 'Gd Cm Ds Ds Gd Eb Cm Ds'.split(' '), tune: [[0, 74, 2], [2, 72, 1], [3, 70, 1], [4, 72, 3], [7, 70, 1], [8, 69, 2], [10, 66, 2], [12, 69, 4], [16, 70, 2], [18, 74, 2], [20, 75, 1.5], [21.5, 74, .5], [22, 70, 2], [24, 72, 1], [25, 70, 1], [26, 67, 2], [28, 66, 1], [29, 63, 1], [30, 62, 2]] },
      c: { chords: 'Ds Eb Ds Cm Ds Eb Cm Ds'.split(' '), tune: [[4, 67, 1], [5, 66, 1], [6, 63, 2], [8, 62, 4], [20, 70, 1], [21, 67, 1], [22, 63, 2], [24, 60, 1], [25, 63, 1], [26, 67, 2], [28, 66, 3]] },
    },
  };
  const AUTUMN = { // G minor leaning to B flat: a slow country air over a harp, warm but tired
    beat: 60 / 76, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: autumnCalm, tense: marchTense,
    sections: {
      a: { chords: 'Gm Eb Bb F Gm Eb Cm Ds'.split(' '), tune: [[0, 67, 1], [1, 70, 1], [2, 74, 2], [4, 75, 1.5], [5.5, 74, .5], [6, 70, 2], [8, 74, 2], [10, 70, 1], [11, 65, 1], [12, 69, 4], [16, 67, 1], [17, 70, 1], [18, 74, 2], [20, 79, 2], [22, 75, 2], [24, 74, 1], [25, 72, 1], [26, 67, 2], [28, 69, 4]] },
      b: { chords: 'Bb F Gm Dm Eb Bb Cm F'.split(' '), tune: [[0, 77, 2], [2, 74, 1], [3, 70, 1], [4, 72, 3], [7, 69, 1], [8, 70, 2], [10, 74, 2], [12, 69, 4], [16, 67, 1], [17, 70, 1], [18, 75, 2], [20, 74, 2], [22, 70, 2], [24, 72, 2], [26, 75, 1], [27, 72, 1], [28, 72, 1], [29, 74, .5], [29.5, 72, .5], [30, 69, 2]] },
      c: { chords: 'Eb Bb Cm Gm Eb Bb Cm Ds'.split(' '), tune: [[8, 67, 1.5], [9.5, 65, .5], [10, 63, 2], [12, 62, 4], [16, 67, 2], [18, 70, 2], [20, 65, 3], [23, 62, 1], [24, 63, 2], [26, 67, 2], [28, 66, 4]] },
    },
  };
  const HARBOUR = { // A minor, a lazy dockside swing: walking bass, brushes and distant bells
    beat: 60 / 100, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: harbourCalm, tense: townTense,
    sections: {
      a: { chords: 'Am Am Dm E Am F Dm E'.split(' '), tune: [[0, 69, 1.67], [1.67, 72, .33], [2, 71, 1], [3, 69, 1], [4, 64, 3], [8, 65, 1.67], [9.67, 69, .33], [10, 74, 2], [12, 71, 3], [16, 72, 1.67], [17.67, 71, .33], [18, 69, 2], [20, 72, 1], [21, 69, 1], [22, 65, 2], [24, 65, 1], [25, 69, 1], [26, 74, 2], [28, 68, 3]] },
      b: { chords: 'F C Dm Am F C Dm E'.split(' '), tune: [[0, 77, 1.67], [1.67, 76, .33], [2, 72, 2], [4, 76, 3], [8, 74, 1.67], [9.67, 72, .33], [10, 69, 2], [12, 72, 3], [16, 69, 1], [17, 72, 1], [18, 77, 2], [20, 76, 1.67], [21.67, 74, .33], [22, 72, 2], [24, 74, 1], [25, 72, 1], [26, 69, 2], [28, 71, 3]] },
      c: { chords: 'Am C Dm E Am C F E'.split(' '), tune: [[2, 64, .67], [2.67, 69, .33], [3, 72, 2], [6, 67, 2], [10, 65, .67], [10.67, 69, .33], [11, 74, 1], [12, 71, 2.5], [18, 64, .67], [18.67, 69, .33], [19, 76, 2], [22, 72, 2], [24, 69, 2], [26, 65, 2], [28, 68, 3]] },
    },
  };
  const TRENCHES = { // C minor, slower than walking: far guns, a tolling bell and a tired horn that keeps falling
    beat: 60 / 58, order: ['a', 'b', 'a-', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: trenchCalm, tense: winterTense,
    sections: {
      a: { chords: 'Cm Cm Fm Cm Ab Fm Gs G'.split(' '), tune: [[0, 67, 3], [3, 65, 1], [4, 63, 4], [8, 68, 2], [10, 65, 2], [12, 63, 4], [16, 60, 3], [19, 63, 1], [20, 60, 2], [22, 56, 2], [24, 60, 4], [28, 59, 3.5]] },
      b: { chords: 'Ab Eb Fm Cm Ab Cm Fm G'.split(' '), tune: [[0, 72, 3], [3, 68, 1], [4, 67, 4], [8, 65, 3], [11, 68, 1], [12, 63, 4], [16, 68, 2], [18, 63, 2], [20, 67, 4], [24, 65, 2], [26, 60, 2], [28, 62, 3.5]] },
      c: { chords: 'Cm Gm Ab Eb Fm Cm Gs G'.split(' '), tune: [[4, 62, 2], [6, 58, 2], [12, 63, 2], [14, 58, 2], [20, 60, 4], [28, 55, 3.5]] },
    },
  };
  const PLAIN = { // F major with a wide sky: a gallop in the strings and a horn that takes long strides
    beat: 60 / 104, order: ['a', 'b', 'a', 'c', 'b', 'a-', 'c', 'b', 'c-'], calm: plainCalm, tense: marchTense,
    sections: {
      a: { chords: 'F C Dm Bb F Gm Bb C'.split(' '), tune: [[0, 65, 2], [2, 72, 2], [4, 76, 1.5], [5.5, 74, .5], [6, 72, 2], [8, 74, 2], [10, 69, 2], [12, 70, 3.5], [16, 69, 1], [17, 72, 1], [18, 77, 2], [20, 74, 1.5], [21.5, 72, .5], [22, 70, 2], [24, 70, 1], [25, 74, 1], [26, 77, 2], [28, 76, 3.5]] },
      b: { chords: 'Bb F Gm Dm Bb F Gm C'.split(' '), tune: [[0, 74, 3], [3, 77, 1], [4, 72, 4], [8, 70, 2], [10, 74, 2], [12, 69, 4], [16, 77, 2], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 67, 1], [25, 70, 1], [26, 74, 2], [28, 72, 3.5]] },
      c: { chords: 'Dm Bb F C Dm Bb Gm C'.split(' '), tune: [[8, 69, 1], [9, 72, 1], [10, 77, 2], [12, 76, 3.5], [16, 69, 2], [18, 74, 2], [20, 70, 3.5], [24, 70, 1], [25, 74, 1], [26, 79, 2], [28, 76, 3.5]] },
    },
  };
  const RAILWAY = { // A minor over the beat of wheels on rail joints
    beat: 60 / 116, order: ['a', 'b', 'a', 'c', 'b', 'c-', 'a', 'c', 'b-'], calm: railCalm, tense: marchTense,
    sections: {
      a: { chords: 'Am Am F C Dm Am E E'.split(' '), tune: [[0, 64, 1], [1, 69, 1], [2, 72, 2], [4, 71, 1], [5, 69, 1], [6, 64, 2], [8, 65, 1], [9, 69, 1], [10, 72, 2], [12, 67, 3.5], [16, 74, 1.5], [17.5, 72, .5], [18, 69, 2], [20, 72, 1], [21, 71, 1], [22, 69, 2], [24, 68, 2], [26, 71, 2], [28, 64, 3.5]] },
      b: { chords: 'F C Dm Am F C Dm E'.split(' '), tune: [[0, 77, 1.5], [1.5, 76, .5], [2, 72, 2], [4, 76, 3], [8, 74, 1.5], [9.5, 72, .5], [10, 69, 2], [12, 72, 3.5], [16, 69, 2], [18, 72, 2], [20, 67, 2], [22, 72, 2], [24, 74, 1], [25, 72, 1], [26, 69, 2], [28, 71, 3.5]] },
      c: { chords: 'Am Em F C Am Dm F E'.split(' '), tune: [[8, 69, 1], [9, 72, 1], [10, 77, 2], [12, 76, 3.5], [20, 74, 1], [21, 72, 1], [22, 69, 2], [24, 69, 2], [26, 65, 2], [28, 68, 3.5]] },
    },
  };
  const FORGE = { // G minor: hammers in the hall, short phrases between the blows
    beat: 60 / 100, order: ['a', 'c', 'b', 'a', 'b', 'c-', 'a', 'b-'], calm: forgeCalm, tense: townTense,
    sections: {
      a: { chords: 'Gm Gm Eb Ds Gm Cm Ds Ds'.split(' '), tune: [[0, 67, 1], [1.5, 67, .5], [2, 70, 2], [4, 69, 1], [5, 67, 1], [6, 62, 2], [8, 67, 1], [9.5, 67, .5], [10, 75, 2], [12, 74, 3.5], [16, 70, 1], [17.5, 69, .5], [18, 67, 2], [20, 72, 1], [21, 75, 1], [22, 72, 2], [24, 69, 2], [26, 66, 2], [28, 69, 3.5]] },
      b: { chords: 'Cm Gm Eb Bb Cm Gm Eb Ds'.split(' '), tune: [[0, 72, 2], [2, 75, 2], [4, 74, 3], [8, 70, 1], [9, 67, 1], [10, 75, 2], [12, 74, 3.5], [16, 72, 1], [17, 74, 1], [18, 75, 2], [20, 74, 2], [22, 70, 2], [24, 67, 2], [26, 70, 2], [28, 69, 3.5]] },
      c: { chords: 'Gm Eb Cm Ds Gm Eb Cm Ds'.split(' '), tune: [[4, 67, 1], [5, 70, 1], [6, 75, 1.5], [12, 74, 1], [13, 69, 1], [14, 66, 1.5], [20, 67, 1], [21, 70, 1], [22, 79, 1.5], [28, 78, 3]] },
    },
  };
  const PASS = { // G major with cold edges: a horn calling across the valley
    beat: 60 / 68, order: ['a', 'b', 'c', 'a', 'b-', 'c', 'b', 'a-'], calm: winterCalm, tense: marchTense,
    sections: {
      a: { chords: 'G D Em Bm CM G Am D'.split(' '), horn: true, tune: [[0, 67, 3], [3, 69, 1], [4, 74, 4], [8, 71, 2], [10, 67, 2], [12, 66, 4], [16, 64, 2], [18, 67, 2], [20, 71, 4], [24, 72, 2], [26, 69, 2], [28, 66, 3.5]] },
      b: { chords: 'Em Bm CM G Em Am Bm D'.split(' '), horn: true, tune: [[0, 76, 3], [3, 74, 1], [4, 71, 4], [8, 72, 2], [10, 76, 2], [12, 74, 4], [16, 71, 2], [18, 67, 2], [20, 69, 2], [22, 72, 2], [24, 71, 3], [27, 69, 1], [28, 69, 3.5]] },
      c: { chords: 'CM D Em Em CM D Bm D'.split(' '), horn: true, tune: [[2, 67, 2], [4, 69, 4], [8, 71, 3.5], [18, 72, 2], [20, 74, 3], [23, 69, 1], [24, 66, 4], [28, 69, 3.5]] },
    },
  };
  const LIBRARY = { // D minor, a harp among the shelves
    beat: 60 / 72, order: ['a', 'b', 'c', 'a', 'c-', 'b', 'a', 'b-'], calm: autumnCalm, tense: townTense,
    sections: {
      a: { chords: 'Dm Bb Gm A Dm F Gm A'.split(' '), tune: [[0, 69, 2], [2, 74, 1], [3, 72, 1], [4, 70, 3], [7, 65, 1], [8, 67, 2], [10, 70, 2], [12, 69, 3.5], [16, 65, 1], [17, 69, 1], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 70, 1], [25, 67, 1], [26, 62, 2], [28, 64, 3.5]] },
      b: { chords: 'F C Dm Am Bb F Gm A'.split(' '), tune: [[0, 72, 2], [2, 77, 2], [4, 76, 3], [7, 74, 1], [8, 74, 2], [10, 69, 2], [12, 72, 4], [16, 70, 2], [18, 74, 2], [20, 72, 2], [22, 69, 2], [24, 67, 2], [26, 70, 2], [28, 73, 3.5]] },
      c: { chords: 'Bb C Dm Dm Bb Gm As A'.split(' '), tune: [[2, 65, 2], [4, 67, 4], [8, 69, 3.5], [18, 70, 2], [20, 74, 4], [24, 74, 2], [26, 76, 2], [28, 73, 3.5]] },
    },
  };
  const SHEDS = { // E minor, on tiptoe between the engines
    beat: 60 / 116, order: ['a', 'c', 'b', 'a', 'b', 'c-', 'a', 'c', 'b-'], calm: townCalm, tense: townTense,
    sections: {
      a: { chords: 'Em Em Am Bm Em CM Am Bm'.split(' '), tune: [[0, 64, 1], [1, 67, .5], [1.5, 66, .5], [2, 64, 1.5], [4, 71, 2.5], [8, 72, 1], [9, 71, .5], [9.5, 69, .5], [10, 64, 1.5], [12, 66, 2.5], [16, 76, 1], [17, 74, .5], [17.5, 71, .5], [18, 67, 1.5], [20, 72, 1], [21, 76, 1.5], [24, 72, 1.5], [26, 69, 1.5], [28, 71, 2.5]] },
      b: { chords: 'Am Em Bm Em Am CM Bm Bm'.split(' '), tune: [[0, 69, 1.5], [2, 72, 1.5], [4, 71, 2.5], [8, 74, 1], [9, 71, .5], [9.5, 69, .5], [10, 66, 1.5], [12, 67, 2.5], [16, 72, 1], [17, 71, .5], [17.5, 69, .5], [18, 64, 1.5], [20, 67, 2.5], [24, 66, 1.5], [26, 71, 1.5], [28, 74, 2.5]] },
      c: { chords: 'Em Bm CM Am Em D Am Bm'.split(' '), tune: [[4, 66, .5], [4.5, 69, .5], [5, 74, 2], [12, 64, .5], [12.5, 69, .5], [13, 72, 2], [20, 69, .5], [20.5, 74, .5], [21, 78, 2], [28, 71, 2.5]] },
    },
  };
  const MARSH = { // F minor and C minor, slow: water dripping from the reeds
    beat: 60 / 66, order: ['a', 'c', 'b', 'a-', 'b', 'c', 'a', 'b-'], calm: autumnCalm, tense: winterTense,
    sections: {
      a: { chords: 'Fm Cm Ab Eb Fm Cm Gs G'.split(' '), tune: [[0, 68, 2], [2, 72, 2], [4, 67, 4], [8, 63, 1], [9, 65, 1], [10, 68, 2], [12, 67, 4], [16, 65, 2], [18, 60, 2], [20, 63, 3], [23, 62, 1], [24, 60, 2], [26, 62, 2], [28, 59, 3.5]] },
      b: { chords: 'Cm Bb Ab Eb Fm Ab Fm G'.split(' '), tune: [[0, 75, 2], [2, 72, 2], [4, 74, 3], [7, 70, 1], [8, 72, 2], [10, 68, 2], [12, 70, 4], [16, 68, 1], [17, 72, 1], [18, 77, 2], [20, 75, 2], [22, 72, 2], [24, 68, 2], [26, 65, 2], [28, 67, 3.5]] },
      c: { chords: 'Cm Cm Fm Cm Ab Bb Fm G'.split(' '), tune: [[4, 63, 1], [5, 67, 1], [6, 72, 2], [12, 67, 1], [13, 65, 1], [14, 63, 2], [20, 65, 4], [26, 68, 2], [28, 71, 3.5]] },
    },
  };
  const OILFIELD = { // D minor, a hard march past the tanks
    beat: 60 / 108, order: ['a', 'b', 'a', 'c', 'b', 'a-', 'c', 'b-'], calm: marchCalm, tense: marchTense,
    sections: {
      a: { chords: 'Dm Dm Gm A Dm Bb Gm A'.split(' '), tune: [[0, 62, 1.5], [1.5, 64, .5], [2, 65, 2], [4, 69, 3], [8, 70, 1.5], [9.5, 69, .5], [10, 67, 2], [12, 64, 3.5], [16, 74, 2], [18, 69, 2], [20, 70, 2], [22, 65, 2], [24, 67, 1], [25, 70, 1], [26, 74, 2], [28, 73, 3.5]] },
      b: { chords: 'Bb F Gm Dm Bb C As A'.split(' '), tune: [[0, 74, 1.5], [1.5, 72, .5], [2, 70, 2], [4, 69, 3], [8, 67, 1.5], [9.5, 69, .5], [10, 70, 2], [12, 69, 3.5], [16, 65, 2], [18, 70, 2], [20, 72, 1], [21, 76, 1], [22, 79, 2], [24, 74, 2], [26, 69, 2], [28, 73, 3.5]] },
      c: { chords: 'Dm C Bb A Dm Gm Eb A'.split(' '), tune: [[8, 65, 1], [9, 70, 1], [10, 74, 2], [12, 73, 3.5], [20, 70, 1], [21, 74, 1], [22, 79, 2], [24, 75, 3], [28, 73, 3.5]] },
    },
  };
  const ICEFIELD = { // A minor, very high and very slow, with a ship's horn far out
    beat: 60 / 62, order: ['a', 'b', 'c', 'a-', 'b', 'c', 'a', 'b-'], calm: winterCalm, tense: marchTense,
    sections: {
      a: { chords: 'Am Am F C Dm Am Em Em'.split(' '), tune: [[0, 81, 3], [3, 83, 1], [4, 76, 4], [8, 77, 2], [10, 81, 2], [12, 79, 4], [16, 77, 2], [18, 74, 2], [20, 76, 4], [24, 79, 2], [26, 76, 2], [28, 71, 4]] },
      b: { chords: 'F C Dm Am F Em Dm Em'.split(' '), horn: true, tune: [[0, 69, 3], [3, 67, 1], [4, 64, 4], [8, 65, 2], [10, 69, 2], [12, 72, 4], [16, 69, 2], [18, 65, 2], [20, 67, 4], [24, 65, 2], [26, 62, 2], [28, 64, 4]] },
      c: { chords: 'Am Em F G Am C Dm E'.split(' '), tune: [[2, 84, 2], [4, 83, 4], [10, 81, 2], [12, 79, 4], [18, 76, 2], [20, 79, 4], [24, 81, 2], [26, 77, 2], [28, 80, 3.5]] },
    },
  };
  const HILL = { // D minor, a tired march uphill: a tune that climbs step by step and is thrown back
    beat: 60 / 76, order: ['a', 'b', 'c', 'a', 'c-', 'b', 'a', 'b-'], calm: marchCalm, tense: marchTense,
    sections: {
      a: { chords: 'Dm Gm Bb F Gm Dm As A'.split(' '), tune: [[0, 62, 2], [2, 65, 2], [4, 67, 3], [7, 69, 1], [8, 70, 2], [10, 74, 2], [12, 72, 4], [16, 70, 2], [18, 67, 2], [20, 65, 4], [24, 64, 2], [26, 62, 2], [28, 61, 3.5]] },
      b: { chords: 'Bb C Dm Dm Gm Bb Gm A'.split(' '), tune: [[0, 74, 3], [3, 72, 1], [4, 76, 3], [7, 74, 1], [8, 77, 4], [12, 74, 4], [16, 70, 2], [18, 74, 2], [20, 74, 1.5], [22, 65, 2], [24, 67, 2], [26, 70, 2], [28, 69, 3.5]] },
      c: { chords: 'Dm C Bb A Gm Dm Eb A'.split(' '), tune: [[4, 64, 2], [6, 67, 2], [12, 64, 4], [18, 62, 2], [20, 65, 3], [23, 64, 1], [24, 63, 2], [26, 67, 2], [28, 64, 3.5]] },
    },
  };
  const SONGS = [VILLAGE, TOWN, WINTER, DESERT, AUTUMN, HARBOUR, TRENCHES, PLAIN, RAILWAY, FORGE, PASS, LIBRARY, SHEDS, MARSH, OILFIELD, ICEFIELD, HILL]; // a map says which: song

  /* ---------- the instruments ---------- */
  const breath = ms => new Promise(go => setTimeout(go, ms));
  let echo, noise; // the hall and the hiss, shared by every piece
  function tuneUp() {
    echo = new AudioBuffer({ length: HZ * 2, sampleRate: HZ, numberOfChannels: 2 }); noise = new AudioBuffer({ length: HZ, sampleRate: HZ, numberOfChannels: 1 });
    for (const c of [0, 1]) { const d = echo.getChannelData(c); let soft = 0; for (let i = 0; i < d.length; i++) { soft += (Math.random() * 2 - 1 - soft) * .45; d[i] = soft * Math.exp(-i / HZ / .5); } }
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function band(seconds) {
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * HZ), HZ), out = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain();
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
  function theme() {
    const { beat, chords, tune } = THEME, b = band(chords.length * 4 * beat + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * beat, late = bar >= 8, run = [held[0], held[1], held[2], held[0] + 12, held[2], held[1], held[2], held[1]];
      held.forEach((n, k) => b.strings(at, n, 4 * beat, late ? .05 : .036, (k - 1) * .5));
      b.bass(at, root, 3.8 * beat, .13);
      run.forEach((n, k) => b.harp(at + k * beat / 2, n + 12, k ? .05 : .07, k % 2 ? .4 : -.4));
      if (late) { b.drum(at, root + 12, .16); for (const [t, v] of [[0, .05], [1, .03], [1.5, .025], [2, .045], [3, .03], [3.25, .02], [3.5, .03], [3.75, .02]]) b.snare(at + t * beat, v); }
    }
    for (const [t, n, l] of tune) { b.horn(t * beat, n, l * beat, .13); if (t >= 40) b.horn(t * beat, n - 12, l * beat, .06, 3, .25); }
    return b.done();
  }
  function marchCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .05, (k - 1) * .5));
      b.bass(at, root, 3.7 * BEAT, .14);
      if (bar % 2 === 0) b.drum(at, root + 12, .12);
      if (bar % 4 === 3) for (const [t, v] of [[2, .03], [2.5, .02], [3, .035], [3.25, .02], [3.5, .03], [3.75, .02]]) b.snare(at + t * BEAT, v);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT, .11, 2.4);
    return b.done();
  }
  function marchTense({ chords }, BEAT) {
    const b = band(32 * BEAT + TAIL), HITS = [[0, 1], [.75, .4], [1, .7], [1.5, .45], [2, .9], [2.75, .4], [3, .7], [3.25, .35], [3.5, .5], [3.75, .4]];
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      const walk = [deep, deep, deep, x, deep, deep, deep, y, deep, x]; // low strings, always leaning on the root
      [0, .5, .75, 1, 1.5, 2, 2.5, 2.75, 3, 3.5].forEach((t, k) => { b.bow(at + t * BEAT, walk[k], t % 1 ? .11 : .17, -.25); b.bow(at + t * BEAT, walk[k] + 12, t % 1 ? .05 : .08, .25); });
      for (const [t, v] of HITS) b.snare(at + t * BEAT, v * .1);
      for (const t of bar % 2 ? [0, 1.5, 2, 3, 3.5] : [0, 2]) b.drum(at + t * BEAT, deep, t ? .2 : .3);
      for (const t of bar % 4 === 3 ? [0, 1.5, 3] : [0]) for (const n of [deep, x, z]) b.horn(at + t * BEAT, n, (t || bar % 4 === 3 ? .8 : 1.6) * BEAT, .06, 4, .2);
    }
    return b.done();
  }
  function townCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, next = CHORDS[chords[(bar + 1) % 8]][0], to = next < 36 ? next + 12 : next;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .022, (k - 1) * .5));
      for (const [t, n, v] of [[0, deep, .2], [1, deep + 7, .14], [2, deep, .17], [3, to + (to > deep ? -1 : 1), .14]]) b.bass(at + t * BEAT, n, .5 * BEAT, v); // steps towards the next chord
      for (const t of bar % 2 ? [.5, 1.5, 2.5, 3, 3.5] : [.5, 1.5, 2.5, 3.5]) held.forEach((n, k) => b.harp(at + t * BEAT, n, .055, (k - 1) * .4));
      for (let t = 0; t < 4; t += .5) b.brush(at + t * BEAT, t % 1 ? .05 : .025);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .85, .12, 5);
    return b.done();
  }
  function townTense({ chords }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, last = bar % 4 === 3;
      for (let k = 0; k < 16; k++) { const strong = [0, 3, 6, 8, 11, 14].includes(k), t = at + k * BEAT / 4; if (k % 2 && !strong) continue; b.bow(t, strong ? deep : deep + 12, strong ? .17 : .08, -.25); b.bow(t, [x, y, z][k % 3], strong ? .07 : .04, .3); }
      for (const [t, v] of [[0, .3], [.75, .2], [1.5, .24], [2, .26], [2.75, .18], [3.5, .22]]) b.drum(at + t * BEAT, deep, v);
      for (const [t, v] of [[1, .1], [1.75, .03], [2.25, .03], [3, .1], ...(last ? [[3.25, .05], [3.5, .07], [3.75, .09]] : [])]) b.snare(at + t * BEAT, v);
      for (let t = 0; t < 4; t += .5) b.brush(at + t * BEAT, .05);
      for (const t of last ? [0, .75, 1.5, 2, 2.75] : [0, .75]) for (const n of [deep + 12, y, z]) b.horn(at + t * BEAT, n, .45 * BEAT, .055, 5, .2);
    }
    return b.done();
  }
  function winterCalm({ chords, tune, horn }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT;
      held.forEach((n, k) => b.strings(at, n + (k ? 12 : 0), 4 * BEAT, k ? .032 : .05, (k - 1) * .6));
      b.bass(at, root, 3.8 * BEAT, .13); b.strings(at, root + 12, 4 * BEAT, .05);
      if (bar % 2 === 0) b.drum(at, root, .14);
      if (horn) held.forEach((n, k) => b.bell(at + (1 + k) * BEAT, n + 12, .05, (k - 1) * .5));
    }
    for (const [k, [t, n, l]] of tune.entries()) if (horn) b.horn(t * BEAT, n, l * BEAT, .13, 2.4); else b.bell(t * BEAT, n, .15, k % 2 ? .35 : -.35);
    return b.done();
  }
  function winterTense({ chords }, BEAT) { // a heartbeat under trembling strings
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, x, y, z] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      for (let k = 0; k < 24; k++) { const swell = .6 + .4 * Math.sin((k % 12) / 12 * Math.PI); b.bow(at + k * BEAT / 6, k % 2 ? x : y, .075 * swell, -.35); b.bow(at + k * BEAT / 6, k % 2 ? z : y, .06 * swell, .35); }
      for (const [t, v] of [[0, .34], [.33, .22], [2, .3], [2.33, .2], ...(bar % 4 === 3 ? [[3, .2], [3.33, .22], [3.67, .26]] : [])]) b.drum(at + t * BEAT, deep, v);
      for (let t = 0; t < 4; t++) b.bow(at + t * BEAT, deep, t % 2 ? .13 : .18, 0);
      if (bar % 2) for (const n of [deep, x, y]) b.horn(at + 2 * BEAT, n, 1.8 * BEAT, .065, 4, .2);
      b.snare(at + 3 * BEAT, .035); b.snare(at + 3.67 * BEAT, .05);
    }
    return b.done();
  }
  function desertCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT;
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
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, run = [held[0], held[1], held[2], held[0] + 12, held[2], held[1], held[2], held[1]];
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .032, (k - 1) * .5));
      b.bass(at, root, 1.9 * BEAT, .13); b.bass(at + 2 * BEAT, root + (root < 36 ? 12 : 0), 1.8 * BEAT, .08);
      run.forEach((n, k) => b.harp(at + k * BEAT / 2, n + 12, k ? .045 : .065, k % 2 ? .4 : -.4));
      if (bar % 4 === 0) b.drum(at, root < 36 ? root + 12 : root, .1);
    }
    for (const [t, n, l] of tune) { b.horn(t * BEAT, n, l * BEAT, .1, 2.2); if (l >= 2) b.strings(t * BEAT, n - 12, l * BEAT, .03, .3); }
    return b.done();
  }
  function harbourCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root, next = CHORDS[chords[(bar + 1) % 8]][0], to = next < 36 ? next + 12 : next;
      [[0, deep], [1, held[1] - 12], [2, deep + 7], [3, to + (to > deep ? -1 : 1)]].forEach(([t, n], k) => b.bass(at + t * BEAT, n, .8 * BEAT, k ? .14 : .18));
      held.forEach((n, k) => { b.strings(at, n, 4 * BEAT, .02, (k - 1) * .5); b.harp(at + BEAT, n, .05, (k - 1) * .4); b.harp(at + 2.67 * BEAT, n, .04, (k - 1) * .4); });
      for (const [t, v] of [[0, .03], [1, .05], [1.67, .025], [2, .03], [3, .05], [3.67, .025]]) b.brush(at + t * BEAT, v);
      if (bar % 4 === 0) b.bell(at, held[2] + 12, .06, .5); // a buoy, far out
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .9, .11, 3.6);
    return b.done();
  }
  function trenchCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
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
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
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
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .034, (k - 1) * .5));
      b.bass(at, deep, 1.8 * BEAT, .13); b.bass(at + 2 * BEAT, deep, 1.8 * BEAT, .1);
      for (let t = 0; t < 4; t += 2) for (const [u, v] of [[0, .05], [.25, .035], [1, .03], [1.25, .02]]) { b.brush(at + (t + u) * BEAT, v); b.bow(at + (t + u) * BEAT, u < 1 ? deep : held[0], v * 1.2, u < 1 ? -.3 : .3); } // two axles, then the next two
      if (bar % 2 === 0) b.drum(at, deep, .1);
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .95, .115, 3);
    return b.done();
  }
  function forgeCalm({ chords, tune }, BEAT) {
    const b = band(32 * BEAT + TAIL);
    for (const [bar, name] of chords.entries()) {
      const [root, ...held] = CHORDS[name], at = bar * 4 * BEAT, deep = root < 36 ? root + 12 : root;
      held.forEach((n, k) => b.strings(at, n, 4 * BEAT, .036, (k - 1) * .5));
      for (const [t, n, v] of [[0, deep, .18], [1.5, deep, .1], [2, deep + 7, .13], [3.5, deep, .1]]) b.bass(at + t * BEAT, n, .45 * BEAT, v);
      b.drum(at, deep, .2); b.drum(at + 2 * BEAT, deep, .14);
      for (const [t, v] of bar % 2 ? [[1, .05], [3, .05], [3.5, .03]] : [[1, .05], [3, .05]]) { b.bell(at + t * BEAT, held[2] + 24, v * .55, .4); b.brush(at + t * BEAT, v); } // a small hammer on the anvil
    }
    for (const [t, n, l] of tune) b.horn(t * BEAT, n, l * BEAT * .85, .115, 4);
    return b.done();
  }
  const pieces = {};
  let song = null, writing = 0, ready = false;
  async function write() { // one piece after another; the browser works them out away from the game's own thread
    if (typeof OfflineAudioContext === 'undefined') return;
    tuneUp(); pieces.theme = await theme();
    while (todo.length) await breath(100); // the sounds of battle come first
    ready = true; learn();
  }
  // only the music of the battlefield being played is kept, to spare a phone's memory
  const songNow = () => typeof chart === 'undefined' ? SONGS[0] : SONGS[(chart.song ?? Math.max(0, MAPS.indexOf(chart))) % SONGS.length];
  async function learn() {
    if (!ready || song === songNow()) return;
    song = songNow(); const mine = song, turn = ++writing;
    for (const k in pieces) if (k !== 'theme') delete pieces[k];
    for (const k of new Set(mine.order.map(o => o[0]))) for (const layer of ['calm', 'tense']) {
      const made = await mine[layer](mine.sections[k], mine.beat);
      if (turn !== writing) return; // another map was picked meanwhile
      pieces[k + layer] = made;
    }
  }

  /* ---------- playing it ---------- */
  let out, veil, bus, mode = '', next = 0, count = 0, heat = 0, wait = 0, playing = [];
  const glide = (param, to, time) => param.setTargetAtTime(to, audio.currentTime, time);
  function plug() { // through the same mixer as the sounds, so an explosion pushes the music down for a moment
    out = audio.createGain(); veil = audio.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 11000; veil.connect(out); out.connect(mixer); out.gain.value = 0;
    bus = {}; for (const k of ['theme', 'calm', 'tense']) { bus[k] = audio.createGain(); bus[k].gain.value = 0; bus[k].connect(veil); }
    showVolume();
  }
  function play(piece, to, at, loud = 1) {
    const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = pieces[piece]; g.gain.value = loud; s.connect(g); g.connect(bus[to]); s.start(at);
    playing.push(s); s.onended = () => { playing = playing.filter(o => o !== s); g.disconnect(); };
  }
  function change(to) { // the old piece fades out, the new one starts from its beginning
    for (const s of playing) s.stop(audio.currentTime + 2.5);
    for (const k in bus) glide(bus[k].gain, 0, .5);
    // straight after a match the fanfare is left alone for a while
    wait = audio.currentTime + (mode === 'battle' ? 5 : 1.2); mode = to; next = 0; count = 0; heat = 0;
  }
  // how hard the player's own squads are fighting, 0 to 1; the enemy's are left out so the music gives nothing away
  function danger() {
    const busy = squads.filter(s => s.team === me && s.men.length && (s.target || s.hitAgo < 2.5)).length;
    return Math.min(1, (busy ? .35 + busy * .2 : 0) + (score[me] < 100 || invaded(me) ? .25 : 0));
  }
  function conduct() {
    if (!audio || audio.state !== 'running' || !battle) return;
    if (!out) plug();
    learn().catch(() => { /* this map stays without music */ });
    const want = battle.over || battle.demo || (!running && !battle.time) ? 'theme' : 'battle';
    if (want !== mode) change(want);
    const now = audio.currentTime; if (now < wait) return;
    const name = song ? song.order[count % song.order.length] : '', there = mode === 'theme' ? pieces.theme : pieces[name[0] + 'tense'];
    if (now > next - 1.5 && there) { // line up the next piece a little early, so there is no gap
      const at = Math.max(next, now + .1);
      if (mode === 'theme') { play('theme', 'theme', at); next = at + THEME.chords.length * 4 * THEME.beat; }
      else { play(name[0] + 'calm', 'calm', at, name[1] ? .25 : 1); play(name[0] + 'tense', 'tense', at); next = at + 32 * song.beat; count++; }
    }
    if (mode === 'theme') { glide(bus.theme.gain, LEVEL.theme, .3); glide(veil.frequency, 11000, .2); return; }
    const live = running && !(typeof halted !== 'undefined' && halted), d = live ? danger() : heat; heat += (d - heat) * (d > heat ? .12 : .02); // quick to rise, slow to settle
    glide(bus.calm.gain, LEVEL.calm * (1 - heat * .25), .3); glide(bus.tense.gain, LEVEL.tense * heat, .3);
    glide(veil.frequency, live ? 11000 : 700, .2); // muffled while the game is stopped
  }

  /* ---------- its own volume; the sound switch and M silence everything ---------- */
  let duck = 1; tuneDuck = to => { duck = to; if (out) glide(out.gain, volume * volume * 2 * duck, .15); }; // quieter while the story is read aloud (dub.js)
  function showVolume() { $('tune').value = Math.round(volume * 100); if (out) glide(out.gain, volume * volume * 2 * duck, .05); }
  $('tune').addEventListener('input', () => { volume = $('tune').value / 100; showVolume(); try { localStorage.setItem('pixelwar-music', JSON.stringify({ volume })); } catch { /* not kept */ } });
  showVolume();
  write().catch(() => { /* the game goes on without music */ });
  setInterval(conduct, 200);
  return { pieces, state: () => ({ mode, song: SONGS.indexOf(song), heat, count, playing: playing.length, next }) };
})();
