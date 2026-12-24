// The story read aloud. Every line of saga-script.js and saga-river.js has a recording, in one file per chapter: assets/dub/<chapter id>.js, fetched when the chapter is opened.
// A recording is found by who speaks and the exact words, so a line that is reworded falls silent until it is recorded again; nothing else breaks. dubMissing collects such lines.
// Lines that contain the name of a squad or a number are kept in two halves, the changing beginning and the rest (tails).
// How the recordings are made: the notes folder of this step.
'use strict';
const DUB = { level: 1.25, duck: .4, keep: 3 }; // loudness against the rest; what is left of the music while somebody speaks; chapters kept in memory
let dubSay, dubHush, dubPack, dubOn = () => false; // say(chapter id, who, text): a promise of its length in seconds, 0 when there is nothing to hear. dubPack is called by the files in dub/
const dubMissing = new Set(), dubLog = []; // for testing
{
  const packs = new Map(), waiting = new Map();
  let loud = .9, out = null, turn = 0, now = [], till = 0;
  try { const v = JSON.parse(localStorage.getItem('pixelwar-dub')); if (v && v.volume >= 0 && v.volume <= 1) loud = v.volume; } catch { /* start from the default */ }
  const keyOf = text => { let h = 0x811c9dc5; for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193) >>> 0; return h.toString(36); };

  dubPack = (id, pack) => { packs.set(id, pack); while (packs.size > DUB.keep) packs.delete(packs.keys().next().value); };
  function load(id) { // a script and not fetch(), so that it also works from a file on the disk
    if (packs.has(id)) return Promise.resolve(packs.get(id));
    if (!waiting.has(id)) waiting.set(id, new Promise(done => {
      const s = document.createElement('script'), end = () => { waiting.delete(id); s.remove(); done(packs.get(id)); };
      s.src = `assets/dub/${id}.js`; s.onload = s.onerror = end; document.head.append(s);
    }));
    return waiting.get(id);
  }
  function find(pack, who, text) { // the recordings to be played one after another
    const at = t => pack.lines[keyOf(`${who}|${t}`)], whole = at(text);
    if (whole) return [whole];
    const tail = (pack.tails || []).find(t => text.endsWith(t) && at(t)), head = tail && at(text.slice(0, -tail.length).trim());
    return tail ? [head, at(tail)].filter(Boolean) : null; // an unknown name or number is left out, the rest makes sense without it
  }
  const decode = text => audio.decodeAudioData(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer);
  function plug() { if (out) return; out = audio.createGain(); out.connect(mixer); showVolume(); }
  function showVolume() { $('dub').value = Math.round(loud * 100); if (out) out.gain.setTargetAtTime(loud * loud * DUB.level, audio.currentTime, .03); }

  dubHush = () => {
    turn++; till = 0;
    for (const [from, g] of now) { g.gain.setTargetAtTime(0, audio.currentTime, .025); from.stop(audio.currentTime + .15); }
    now = []; if (typeof tuneDuck === 'function') tuneDuck(1);
  };
  dubSay = async (id, who, text) => {
    dubHush();
    const mine = turn, pack = await load(id);
    if (mine !== turn || !pack || !loud || muted) return 0;
    const clips = find(pack, who, text);
    if (!clips) { dubMissing.add(`${id}|${who}|${text}`); return 0; }
    for (let k = 0; k < 20 && (!audio || audio.state !== 'running'); k++) await new Promise(go => setTimeout(go, 50)); // the first press has only just woken it
    if (mine !== turn || !audio || audio.state !== 'running') return 0;
    let made; try { made = await Promise.all(clips.map(decode)); } catch { return 0; }
    if (mine !== turn) return 0;
    plug(); if (typeof tuneDuck === 'function') tuneDuck(DUB.duck);
    let at = audio.currentTime + .06;
    now = made.map(b => { const from = audio.createBufferSource(), g = audio.createGain(); from.buffer = b; from.connect(g); g.connect(out); from.start(at); at += b.duration; return [from, g]; });
    till = at; now.at(-1)[0].onended = () => { if (mine === turn) dubHush(); };
    dubLog.push({ id, who, text, long: at - audio.currentTime }); if (dubLog.length > 200) dubLog.shift();
    return at - audio.currentTime;
  };
  dubSay.ready = load; dubSay.key = keyOf;
  dubOn = () => !!audio && audio.currentTime < till;

  $('dub').addEventListener('input', () => { loud = $('dub').value / 100; showVolume(); try { localStorage.setItem('pixelwar-dub', JSON.stringify({ volume: loud })); } catch { /* not kept */ } });
  showVolume();
}
