// The background music: playing it, and its volume. How it works and the notes themselves are in tunes.js.
'use strict';
let music;
{
  /* ---------- playing it ---------- */
  let out, veil, bus, mode = '', next = 0, count = 0, heat = 0, wait = 0, playing = [];
  const glide = (param, to, time) => param.setTargetAtTime(to, audio.currentTime, time);
  function plug() { // through the same mixer as the sounds, so an explosion pushes the music down for a moment
    out = audio.createGain(); veil = audio.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 11000; veil.connect(out); out.connect(mixer); out.gain.value = 0;
    bus = {}; for (const k of ['theme', 'calm', 'tense']) { bus[k] = audio.createGain(); bus[k].gain.value = 0; bus[k].connect(veil); }
    showVolume();
  }
  function play(piece, to, at, loud = 1) {
    const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = tuning.pieces[piece]; g.gain.value = loud; s.connect(g); g.connect(bus[to]); s.start(at);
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
    tuning.learn().catch(() => { /* this map stays without music */ });
    const want = battle.over || battle.demo || (!running && !battle.time) ? 'theme' : 'battle';
    if (want !== mode) change(want);
    const now = audio.currentTime; if (mode === 'theme' && !tuning.pieces.theme && now > next - 25) tuning.compose().catch(() => { /* quiet from here on */ });
    if (now < wait) return;
    const name = tuning.song ? tuning.song.order[count % tuning.song.order.length] : '', there = mode === 'theme' ? tuning.pieces.theme : tuning.pieces[name[0] + 'tense'];
    if (now > next - 1.5 && there) { // line up the next piece a little early, so there is no gap
      const at = Math.max(next, now + .1);
      if (mode === 'theme') { const t = tuning.theme; play('theme', 'theme', at); next = at + t.chords.length * (t.meter || 4) * t.beat; delete tuning.pieces.theme; tuning.turn = (tuning.turn + 1) % tuning.THEMES.length; keep(); }
      else { play(name[0] + 'calm', 'calm', at, name[1] ? .25 : 1); play(name[0] + 'tense', 'tense', at); next = at + 32 * tuning.song.beat; count++; }
    }
    if (mode === 'theme') { glide(bus.theme.gain, tuning.LEVEL.theme, .3); glide(veil.frequency, 11000, .2); return; }
    const live = running && !(typeof halted !== 'undefined' && halted), d = live ? danger() : heat; heat += (d - heat) * (d > heat ? .12 : .02); // quick to rise, slow to settle
    glide(bus.calm.gain, tuning.LEVEL.calm * (1 - heat * .25), .3); glide(bus.tense.gain, tuning.LEVEL.tense * heat, .3);
    glide(veil.frequency, live ? 11000 : 700, .2); // muffled while the game is stopped
  }

  /* ---------- its own volume; the sound switch and M silence everything ---------- */
  let duck = 1; tuneDuck = to => { duck = to; if (out) glide(out.gain, tuning.volume * tuning.volume * 2 * duck, .15); }; // quieter while the story is read aloud (dub.js)
  const keep = () => { try { localStorage.setItem('pixelwar-music', JSON.stringify({ volume: tuning.volume, turn: tuning.turn })); } catch { /* not kept */ } };
  function showVolume() { $('tune').value = Math.round(tuning.volume * 100); if (out) glide(out.gain, tuning.volume * tuning.volume * 2 * duck, .05); }
  $('tune').addEventListener('input', () => { tuning.volume = $('tune').value / 100; showVolume(); keep(); });
  showVolume();
  tuning.write().catch(() => { /* the game goes on without music */ });
  setInterval(conduct, 200);
  music = { pieces: tuning.pieces, state: () => ({ mode, song: tuning.SONGS.indexOf(tuning.song), heat, count, playing: playing.length, next }) };
}
