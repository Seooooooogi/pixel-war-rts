// Soldiers' voices: short Korean shouts when the player gives orders and when a squad of the player's meets trouble.
// Only the player's own squads speak, and only about what the player can see, so a shout never gives away anything in the fog.
// Orders call shoutOrder() from controls.js. Everything else is noticed here by comparing the battle with a moment ago, so the rules know nothing of voices.
// The recordings are in voicebank.js.
'use strict';
const SHOUT = {
  style: 'field',   // how they sound: 'field' (shouted outdoors), 'radio' (over a field radio) or 'pixel' (an old game console)
  level: 1.5,       // loudness against the sounds of battle
  squad: 7,         // seconds before the same squad speaks again on its own
  // gap: seconds of quiet before this may be said, after any other shout. again: seconds before the same kind is said again.
  // near: replies to an order are heard well even when the squad is off the screen
  pick: { gap: 3, again: 14, near: true }, move: { gap: 1.5, again: 5, near: true }, attack: { gap: .8, again: 3, near: true }, house: { gap: .8, again: 3, near: true }, siege: { gap: .8, again: 3, near: true }, back: { gap: .3, again: 2.5, near: true },
  tank: { gap: 1, again: 15 }, pinned: { gap: 1.5, again: 12 }, toss: { gap: 1.2, again: 10 }, contact: { gap: 3, again: 20 }, hurt: { gap: 3, again: 15 }, down: { gap: 2, again: 9 }, hold: { gap: 2, again: 5 }, here: { gap: 3, again: 10 },
};
// Squads led by a woman speak with a woman's voice, all others with one of the three men's. The numbers are places in SHOUT_HER (voicebank.js):
// 0 Minji, 1 Sora, 2 Cherry. 로테, 바랴 and 밀라 sound as in their dubbed lines (dub.js), the others have the nearest voice that is free in their story.
const WOMEN = {
  lead: { irena: 2, greta: 0, lotte: 0, varia: 1, mila: 2, dunya: 0, seta: 0, // by their name in HEROES
    rowan: 1, mason: 2, brandt: 2, richter: 0, sokolova: 0, morozova: 2, minase: 0, hanabusa: 1 }, // by their name in BOSSES
  // leaders in a story who have nothing but a name: those that are women's names, and the voices they share
  names: { home: ['클라라', '니나', '헬가', '로자', '리제', '마그다', '베라', '에리카', '한나', '야나', '이다', '소피', '레아', '엘제', '마르타', '아그네스'], east: ['타냐', '다샤', '키라', '리다', '아샤', '세라', '조야', '벨라', '소냐', '타야', '루바'] },
  share: { home: [1, 0, 2], east: [0, 1, 2] },
};
function herVoice(s) { // the number of her voice, or -1 when no woman leads this squad
  const m = s.member, tale = battle.saga?.tale || 'home', k = m && !m.hero ? (WOMEN.names[tale] || []).indexOf((m.leader || '').split(' ')[0]) : -1;
  return k >= 0 ? WOMEN.share[tale][k % WOMEN.share[tale].length] : WOMEN.lead[m ? m.hero : s.type] ?? -1;
}
let shoutOrder; // called from controls.js: kind, and the house when the order was about one
const shoutLog = []; // the latest shouts, for testing and balancing how often they come
{
  let bank = null, out = null, loud = .8, talking = null, last = '', lastEnd = -99;
  const lastKind = {}, lastLine = {}, lastSquad = new WeakMap(), hers = []; // bank, hers[n]: { made, shift }, a recording and how much silence the browser has put in front of it
  try { const v = JSON.parse(localStorage.getItem('pixelwar-voice')); if (v) loud = v.volume; } catch { /* start from the default */ }

  /* ---------- the sound ---------- */
  async function unpack() { // turned back into sound once the sounds of battle are ready
    if (typeof OfflineAudioContext === 'undefined') return;
    while (todo.length) await new Promise(go => setTimeout(go, 200));
    const data = shoutData; shoutData = ''; bank = await wind(data);
  }
  function readyHer(n) { // a woman's voice is unpacked when a squad of hers takes the field, as most battles need one or none
    if (n < 0 || hers[n] || !bank) return;
    const v = SHOUT_HER[n], data = v.data; v.data = ''; hers[n] = {};
    wind(data).then(tape => { hers[n] = tape; }, () => { /* she stays silent */ });
  }
  async function wind(data) {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const made = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(bytes.buffer), d = made.getChannelData(0);
    let k = 0; while (k < 12000 && Math.abs(d[k]) < .3) k++;
    return { made, shift: k < 12000 ? k / made.sampleRate - .05 : 0 };
  }
  function chain(ctx, style, to) { // what a voice passes through; returns where to plug it in
    const filter = (type, hz, q = .7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
    const bend = make => { const w = ctx.createWaveShaper(), c = new Float32Array(2049); for (let k = 0; k < c.length; k++) c[k] = make(k / 1024 - 1); w.curve = c; return w; };
    const line = style === 'radio' ? [filter('highpass', 480), filter('highpass', 480), bend(x => Math.tanh(x * 5) * .62), filter('peaking', 1700, 1), filter('lowpass', 2900), filter('lowpass', 2900)]
      : style === 'pixel' ? [filter('highpass', 220), filter('lowpass', 3200), bend(x => Math.round(Math.tanh(x * 2.2) * 7) / 7 * .8), filter('lowpass', 5200)]
      : [filter('highpass', 170), bend(x => Math.tanh(x * 2.4) * .8), filter('peaking', 2300, .8), filter('lowpass', 7500)];
    for (const n of line) if (n.type === 'peaking') n.gain.value = style === 'radio' ? 5 : 4; // presence, so words stay clear in gunfire
    line.reduce((a, b) => (a.connect(b), b)).connect(to);
    if (style === 'field') { const late = ctx.createDelay(.5), g = ctx.createGain(), dull = filter('lowpass', 1800); late.delayTime.value = .11; g.gain.value = .22; line.at(-1).connect(late); late.connect(dull); dull.connect(g); g.connect(to); } // coming back off the houses
    return line[0];
  }
  function showVolume() { $('shout').value = Math.round(loud * 100); if (out) out.gain.setTargetAtTime(loud * loud * SHOUT.level, audio.currentTime, .03); }
  function pickLine(kind, s) { // not the line this kind used last time, when there is another
    const her = herVoice(s), own = her < 0 ? SHOUT_AT[kind][s.id % 3] : SHOUT_HER[her].at[kind], rest = own.filter(l => l !== lastLine[kind]), from = rest.length ? rest : own;
    return lastLine[kind] = from[Math.random() * from.length | 0];
  }
  function speak(ctx, to, [at, long], when, { rate = 1, gain = 1, hz = 17000, pan = 0, tape = bank } = {}) { // one shout; the way it sounds is laid out anew each time, as only one is heard at once
    const from = ctx.createBufferSource(), g = ctx.createGain(), far = ctx.createBiquadFilter(), side = ctx.createStereoPanner();
    from.buffer = tape.made; from.playbackRate.value = rate; g.gain.value = gain; far.type = 'lowpass'; far.frequency.value = hz; side.pan.value = pan;
    g.connect(far); far.connect(side); side.connect(to); from.connect(chain(ctx, SHOUT.style, g));
    from.start(when, Math.max(0, at + tape.shift - .02), long + .06);
    return { from, end: () => side.disconnect(), hush: now => { g.gain.setTargetAtTime(0, now, .02); from.stop(now + .12); } };
  }
  function shout(kind, s) { // true when it was said
    if (dubOn()) return false; // the story is being told
    if (!bank || !loud || muted || !audio || audio.state !== 'running' || !s || !s.men.length) return false;
    const her = herVoice(s), tape = her < 0 ? bank : hers[her]; readyHer(her);
    if (!tape?.made) return false; // hers is still being unpacked
    const rule = SHOUT[kind], now = audio.currentTime, spot = placed(s.x, s.y);
    const cuts = rule.near && kind !== 'pick' && last === 'pick'; // an order given right after picking a squad is answered at once
    if ((!cuts && now - lastEnd < rule.gap) || now - (lastKind[kind] ?? -99) < rule.again) return false;
    if (!rule.near && (spot.gain < .12 || now - (lastSquad.get(s) ?? -99) < SHOUT.squad)) return false;
    if (!out) { out = audio.createGain(); out.connect(mixer); out.gain.value = loud * loud * SHOUT.level; }
    if (talking && now < lastEnd) talking.hush(now);
    const line = pickLine(kind, s), rate = .98 + Math.random() * .06;
    const said = speak(audio, out, line, now, { rate, gain: rule.near ? Math.max(.6, spot.gain) : spot.gain, hz: rule.near ? 17000 : spot.hz, pan: spot.pan * .7, tape });
    said.from.onended = () => setTimeout(said.end, 400); // after the echo
    talking = said; last = kind; lastEnd = now + line[1] / rate; lastKind[kind] = now; lastSquad.set(s, now);
    shoutLog.push({ kind, now, squad: s.id, her }); if (shoutLog.length > 400) shoutLog.shift();
    return true;
  }

  /* ---------- orders ---------- */
  shoutOrder = (kind, house) => {
    if (battle.over || battle.watch) return;
    const list = chosen().filter(s => kind === 'pick' || kind === 'back' || s.state !== 'retreat');
    let s = list[Math.random() * list.length | 0];
    if (house) { // some may go in while others shell it or take cover beside it
      const goes = list.find(o => o.enter === house || o.inside === house), shells = list.find(o => o.siege === house);
      s = goes || shells || s; kind = goes ? 'house' : shells ? 'siege' : hostile(house) ? 'attack' : 'move';
    }
    shout(kind, s);
  };

  /* ---------- what happens to the squads ---------- */
  let seenBattle = null, own = new Map(), foes = new Map(), flags = [], thrown = new WeakSet();
  const calm = s => s.state !== 'retreat', closest = (x, y, reach) => squads.filter(s => s.team === me && s.men.length && calm(s) && Math.hypot(s.x - x, s.y - y) < reach).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  function notice() { // ten times a second; the most pressing news comes first, as only one is said at a time
    if (!battle || battle.over || battle.watch || !running || halted) return;
    const fresh = seenBattle !== battle, now = battle.time, news = [];
    if (fresh) { seenBattle = battle; own = new Map(); foes = new Map(); thrown = new WeakSet(); } // a new or a loaded battle: what is there already is no news
    for (const b of shells) if (b.w.reach && !thrown.has(b)) { thrown.add(b); if (b.team === me && b.by) news.push(['toss', b.by]); }
    const sighted = squads.filter(s => s.team !== me && s.men.length && shown(s));
    for (const s of squads) {
      if (s.team !== me || !s.men.length) continue;
      readyHer(herVoice(s));
      const was = own.get(s), m = mood(s), near = calm(s) ? sighted.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 24) : [];
      if (!was) { own.set(s, { men: s.men.length, mood: m, met: fresh && near.length ? now : -99, tank: -99 }); if (!fresh) news.push(['here', s]); continue; }
      if (near.some(o => isTank(o) && !lobs(o))) { if (now - was.tank > 30) news.push(['tank', s]); was.tank = now; }
      if (near.length) { if (now - was.met > 15) news.push(['contact', s]); was.met = now; }
      if (m > was.mood) news.push(['pinned', s]);
      if (s.men.length < was.men && calm(s)) news.push(['hurt', s]);
      was.men = s.men.length; was.mood = m;
    }
    for (const [s] of foes) if (s.state === 'gone') { foes.delete(s); if (shownAt(s.x, s.y)) news.push(['down', closest(s.x, s.y, 24)]); }
    for (const s of sighted) foes.set(s, true);
    POINTS.forEach((p, k) => { if (!fresh && p.owner === me && flags[k] !== me && p.kind !== 'base') news.push(['hold', closest(p.x, p.y, MATCH.radius + 3)]); flags[k] = p.owner; });
    const order = Object.keys(SHOUT); news.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
    for (const [kind, s] of news) if (shout(kind, s)) break;
  }

  /* ---------- its own volume; the sound switch and M silence everything ---------- */
  $('shout').addEventListener('input', () => { loud = $('shout').value / 100; showVolume(); try { localStorage.setItem('pixelwar-voice', JSON.stringify({ volume: loud })); } catch { /* not kept */ } });
  $('shout').addEventListener('change', () => { if (bank && out === null && audio) { out = audio.createGain(); out.connect(mixer); } showVolume(); if (bank && audio && loud) speak(audio, out, SHOUT_AT.move[1][0], audio.currentTime); }); // let it be heard
  showVolume();
  unpack().catch(() => { /* the game goes on without voices */ });
  setInterval(notice, 100);
  SHOUT.test = { speak, ready: () => !!bank, hers, readyHer }; // used to make the preview files
}
