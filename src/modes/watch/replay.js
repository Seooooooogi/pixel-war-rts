// A finished battle once more, from its beginning. What is kept are no pictures but the battlefield at the start, the length of every step and every order:
// the same rules then work out the same battle again (lockstep.js does so for two friends). Every half minute the whole battlefield is written down as well.
// It is where the timeline jumps to, and if the battle comes out differently there, as after a change of the rules, it goes on from what was written.
//   replaying    (savestate.js) null, or the battle being shown. battle.watch is then true for everything but the rules, so nothing can be ordered
//   battle.tape  { id, n }: the recording a battle belongs to and how many steps of it lie behind, so that a match taken up again goes on in the same one
// For other code: whatever the player does to the battlefield has to go through relayOrder() (lockstep.js), also in modes that are never played online.
// Whatever a step writes into the browser's storage, a record for instance, has to be left out while `replaying`.
'use strict';
let stepReplay; // called from frame() in main.js
const replays = (() => {
  const EVERY = 30, WRITE = 10, KEEP = 10, LOOSE = 2, BUDGET = 22; // seconds between two whole battlefields, and between two writes; finished battles kept, and unfinished ones; milliseconds a frame may spend
  const SPEEDS = [1, 2, 4, 8], LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], panel = $('panel'), body = document.body.classList;
  const clockOf = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  /* ---------- where they are kept ---------- */
  // IndexedDB, in this browser only: `battles` says what each one was, `parts` holds the half minutes. Without it the last battle lives as long as the page
  let whole = true, list = []; // whole: the browser keeps them. list: what `battles` holds
  const loose = new Map(); // by id: the parts of recordings begun on this page, for a browser that keeps nothing
  const base = new Promise((done, fail) => { const r = indexedDB.open('pixelwar-replays', 1); r.onupgradeneeded = () => { r.result.createObjectStore('battles', { keyPath: 'id' }); r.result.createObjectStore('parts', { keyPath: ['id', 'k'] }); }; r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => fail(r.error); });
  const whenKept = base.then(db => new Promise((done, fail) => { const r = db.transaction('battles').objectStore('battles').getAll(); r.onsuccess = () => { list = [...r.result.filter(m => !list.some(o => o.id === m.id)), ...list]; done(); }; r.onerror = () => fail(r.error); })).catch(e => { whole = false; console.warn('replays are not kept', e); });
  async function change(f) { // f gets both stores; false when nothing could be written
    if (!whole) return false;
    const db = await base;
    return new Promise(done => { const t = db.transaction(['battles', 'parts'], 'readwrite'); t.oncomplete = () => done(true); t.onerror = t.onabort = () => done(false); f(t.objectStore('battles'), t.objectStore('parts')); });
  }
  const reach = id => IDBKeyRange.bound([id, 0], [id, 1e9]);
  async function partsOf(id) {
    if (loose.has(id)) return loose.get(id);
    if (!whole) return [];
    const db = await base;
    return new Promise((done, fail) => { const r = db.transaction('parts').objectStore('parts').getAll(reach(id)); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  }
  async function forget(id) { list = list.filter(m => m.id !== id); loose.delete(id); await change((battles, parts) => { battles.delete(id); parts.delete(reach(id)); }); }
  async function write(meta, some) { // when there is no room, the oldest go first
    const put = () => change((battles, parts) => { battles.put(meta); for (const p of some) parts.put({ id: meta.id, k: p.k, n: p.n, t: p.t, sum: p.sum, who: p.who, state: p.state, steps: Uint16Array.from(p.steps), orders: p.orders }); });
    while (!await put()) { const old = list.filter(m => m.id !== meta.id && !m.keep).sort((a, b) => a.at - b.at)[0]; if (!old || !whole) return false; await forget(old.id); }
    return true;
  }
  function tidy() {
    const old = done => list.filter(m => !!m.done === done && !m.keep && m.id !== tape?.id).sort((a, b) => b.at - a.at), room = tape && list.some(m => m.id === tape.id && !m.keep) ? 1 : 0, last = tape && list.find(m => m.id === tape.id)?.done;
    for (const m of [...old(true).slice(whole ? KEEP - (last ? room : 0) : 1), ...old(false).slice(whole ? LOOSE : 0)]) forget(m.id);
  }
  async function pack(text) { const bytes = new TextEncoder().encode(text); return typeof CompressionStream === 'function' ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) : bytes; }
  async function unpack(bytes) { return bytes[0] === 0x1f ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(bytes); }

  /* ---------- writing a battle down ---------- */
  let tape = null, owed = 0; // tape: { id, battle, online, parts, part, meta, ready }. owed: what is left of a step after rounding it to whole milliseconds
  const taped = () => tape && tape.battle === battle && tape.online === battle.online;
  function begin() { // a new battle; or one taken up again, sent by the friend or gone on with alone, which goes on in its own recording
    air(); support(); airdrop(); fort(); flames(); // made when first asked for: they have to be there before the battlefield is written down
    if (!battle.tape && !battle.online) diceAt = Math.random() * 4294967296 | 0;
    const { id, n } = battle.tape ||= { id: `${(diceAt >>> 0).toString(36)}-${battle.online ? 'duel' : Date.now().toString(36)}`, n: 0 }; // two friends come to the same name
    const known = tape?.id === id ? tape.parts : loose.get(id), meta = list.find(m => m.id === id && !m.done) || { id, at: Date.now(), done: false, keep: false };
    tape = { id, battle, online: battle.online, parts: known ? upTo(known, n) : [], part: null, meta, ready: Promise.resolve() };
    loose.delete(id); loose.set(id, tape.parts); while (loose.size > 3) loose.delete(loose.keys().next().value);
    if (!list.includes(meta)) list.push(meta);
    if (!known && n) { // the page has been opened anew since: its beginning is in the browser
      const own = tape; loose.delete(id);
      own.ready = whenKept.then(() => partsOf(id)).then(old => { own.parts.unshift(...upTo(old, n)); own.parts.forEach((p, k) => { p.k = k; }); loose.set(id, own.parts); }).catch(() => { /* it begins here, then */ });
    }
    owed = 0; mark(); tidy();
  }
  function upTo(parts, n) { // without what came after step n
    return parts.filter(p => p.n < n).map(p => p.n + p.steps.length <= n ? p : { ...p, steps: Array.from(p.steps).slice(0, n - p.n), orders: p.orders.filter(o => o[0] < n - p.n) });
  }
  const newWays = () => { if (!battle.online) for (const m of men) if (m.field) m.field = saveRoute; }; // routes are not written down but found anew, at sea sometimes slightly other ones: so the battle itself finds them anew here too. Online the friend's page would not
  function mark() { // the whole battlefield, and a new part from there
    newWays();
    const old = tape.part, text = JSON.stringify(atRest(() => takeState(battle.level ?? +document.querySelector('input[name=level]:checked').value)));
    const part = tape.part = { k: tape.parts.length, n: battle.tape.n, t: battle.time, sum: atRest(duelSum), who: [me, seat, [...robots]], state: null, steps: [], orders: [] };
    part.packed = pack(text).then(bytes => { part.state = bytes; }); part.wrote = battle.time; tape.parts.push(part);
    if (old) put(tape, [old]);
  }
  async function put(own, some) {
    await own.ready; await Promise.all(some.map(p => p.packed));
    own.meta.parts = own.parts.length; if (!own.meta.done) own.meta.at = Date.now();
    return write({ ...own.meta }, some);
  }
  function finish() { // the battle is over
    const own = tape, r = battle.report, ch = battle.saga && chapterOf(battle.saga), stage = STAGES[battle.stage], kind = battle.mission?.kind; tape = null;
    if (battle.tape.n < 60) { forget(own.id); return; } // over before it began
    Object.assign(own.meta, { done: true, at: Date.now(), from: own.parts[0].t, to: battle.time, map: chart.name, level: battle.level ?? +document.querySelector('input[name=level]:checked').value,
      title: battle.record?.name || (battle.watch ? 'AI끼리 대전' : ch ? `${battle.saga.chapter + 1}장 ${ch.title}` : stage ? `스테이지 ${battle.stage + 1} ${kind ? MISSIONS[kind].title : ''}`.trim() : '자유 전투'),
      result: battle.watch ? `${factionOf(battle.over === 'won' ? 0 : 1).name} 승리` : undead() || surviving() ? '' : didWin() ? '승리' : '패배', side: battle.watch ? '' : factionOf(me).name,
      sky: { night: !!battle.sky?.night, fall: battle.sky?.fall || 'clear' }, stamp: meeting.stamp, save: saveStamp(), stars: battle.mission ? [] : (r?.stars || []).filter(Boolean).flatMap(s => s.filter(q => q[1] < 2 && q[0] > 0)) });
    own.ready.then(() => { own.meta.from = own.parts[0].t; });
    last = own.meta; put(own, own.parts.slice(-1)).then(tidy);
  }
  let last = null; // the battle that ended last on this page

  taping = {
    local(name, kinds, args, plain) { // lockstep.js: an order given on this page, outside an online match
      if (replaying) return false;
      if (!taped() || battle.over) return plain(...args);
      tape.part.orders.push([tape.part.steps.length, name, ...kinds.map((k, n) => args[n] === undefined ? null : k === 'side' ? args[n] : CARRY[k].put(args[n]))]);
      return withDice(true, () => plain(...args));
    },
    sent(order, from) { if (!replaying && taped() && !battle.over) tape.part.orders.push([tape.part.steps.length, '', order, from]); }, // of an online match, from whichever side
  };
  relayOrder('callWave', [], () => true); // survival.js: never played online, but it has to be written down

  const plain = step;
  step = dt => {
    if (replaying || !running || battle.lesson || battle.demo || battle.draft) return plain(dt);
    if (battle.over) { if (taped()) finish(); return plain(dt); }
    if (!taped()) begin(); else if (battle.time - tape.part.t >= EVERY) mark();
    let ms = 0; // of an online match every step has the same length
    if (!battle.online) { owed += dt * 1000; ms = clamp(Math.round(owed), 0, 60000); owed -= ms; if (!ms) return; }
    const { part } = tape; part.steps.push(ms); battle.tape.n++;
    if (ms) withDice(true, () => plain(ms / 1000)); else plain(dt);
    if (battle.over) { part.steps.pop(); battle.tape.n--; finish(); }
    else if (battle.time - part.wrote >= WRITE) { part.wrote = battle.time; put(tape, [part]); }
  };
  const hurry = () => { if (taped() && !battle.over) put(tape, [tape.part]); };
  addEventListener('pagehide', hurry); document.addEventListener('visibilitychange', () => { if (document.hidden) hurry(); });

  /* ---------- showing it ---------- */
  let hush = false, opening = false, drawn = 0; // hush: going to another place on the timeline, without sounds and words
  const loud = hear, words = say, radio = sagaRadio;
  hear = (...a) => { if (!hush) loud(...a); };
  say = text => { if (!hush) words(text); };
  sagaRadio = lines => { if (!lines || !hush && !(replaying?.speed > 2)) radio(lines); };

  const TAKE = { squad: v => squads.find(s => s.id === v && s.men.length), house: v => things.find(h => h.rect && h.rect[0] === v[0] && h.rect[1] === v[1] && (h.hp > 0 || h.oil && !h.stage)), post: v => CARRY.post.take(v), flag: v => !!v };
  TAKE.own = TAKE.squad;
  function give([, name, ...sent]) {
    if (!name) return carryOut(...sent);
    const r = relays.get(name); if (!r) return;
    const args = r.kinds.map((k, n) => sent[n] === null || sent[n] === undefined ? undefined : TAKE[k] ? TAKE[k](sent[n]) : sent[n]);
    if (args.every((v, n) => v !== undefined || (sent[n] ?? null) === null)) r.plain(...args);
  }
  const asRules = f => { // the rules see the battle as it was; everything else sees one that is only watched
    const own = battle; own.watch = replaying.watch; own.online = replaying.online;
    try { return withDice(true, f); } finally { own.watch = true; own.online = undefined; }
  };
  const texts = new Map(); // by part: the battlefield there as text, or true while it is being unpacked
  function stateOf(k) { // null: not yet
    const have = texts.get(k);
    if (typeof have === 'string') { texts.delete(k); texts.set(k, have); return JSON.parse(have); }
    if (!have) { const R = replaying; texts.set(k, true); unpack(R.parts[k].state).then(t => { if (replaying !== R) return; texts.set(k, t); for (const o of texts.keys()) if (texts.size > 3 && o !== k && texts.get(o) !== true) texts.delete(o); }).catch(e => { if (replaying === R) quit(e); }); }
    return null;
  }
  function seatOf([side, place, bots]) { for (const t of [0, 1]) takePurse(0, t); meeting.side(side); seat = place; robots = [...bots]; }
  function place(k, state) { // the battlefield as it was written down at the start of part k
    const R = replaying;
    seatOf(R.parts[k].who); state.map = R.map; putState(state); takePurse(seat, me);
    Object.assign(R, { k, i: 0, battle, watch: battle.watch, online: battle.online, owed: 0 }); battle.watch = true; battle.online = undefined;
    picked.clear(); before.clear(); sagaRadio(null);
  }
  function forward() { // one step. Seconds of the battle, 0 at the end, null when it has to wait
    const R = replaying, p = R.parts[R.k];
    if (R.i === 0 || !R.gave) asRules(() => { for (const o of p.orders) if (o[0] === R.i) give(o); });
    R.gave = true;
    if (R.i >= p.steps.length) {
      const next = R.parts[R.k + 1]; if (!next) return 0;
      asRules(newWays);
      if (atRest(duelSum) === next.sum && String(next.who) === String(p.who)) { R.k++; R.i = 0; R.gave = false; return forward(); }
      const state = stateOf(R.k + 1); if (!state) return null;
      R.mended = (R.mended || 0) + 1; place(R.k + 1, state); R.gave = false; return forward();
    }
    const dt = p.steps[R.i] ? p.steps[R.i] / 1000 : DUEL.tick;
    asRules(() => step(dt)); R.i++; R.gave = false;
    if (battle.over) { battle.over = null; R.i = p.steps.length; R.gave = true; } // by other rules than then: on with the next part
    return dt;
  }
  stepReplay = dt => { // every frame
    const R = replaying, from = performance.now();
    if (battle !== R.battle) return drop_(); // another battle has begun
    const late = () => performance.now() - from > BUDGET;
    if (R.goal !== null) {
      let k = R.parts.findLastIndex(p => p.t <= R.goal); if (k < 0) k = 0;
      if (R.goal < battle.time || k > R.k) { const state = stateOf(k); if (!state) return; hush = true; place(k, state); hush = false; R.gave = false; }
      hush = true; let went = 1;
      try { while (battle.time < R.goal && went && !late()) went = forward(); } finally { hush = false; }
      if (battle.time >= R.goal || went === 0) { R.goal = null; R.owed = 0; if (went === 0) end(); }
    } else if (!halted && !R.ended) {
      R.owed = Math.min(R.owed + dt * R.speed, .4);
      while (R.owed > 0) { const went = forward(); if (went === null) break; if (!went) { end(); break; } R.owed -= went; if (late()) break; }
    }
    if (++drawn % 6 === 0) line();
  };
  function end() { const R = replaying; R.ended = true; line(); if (!halted) setHalted(true); toast(`다시보기가 끝났습니다${R.meta.result ? `. ${R.meta.result}` : ''}`); }
  const halt = setHalted;
  setHalted = on => { const R = replaying; if (R?.ended && !on) { R.ended = false; R.goal = R.meta.from; } halt(on); };
  function go(t) { const R = replaying; R.goal = clamp(t, R.meta.from, R.meta.to); R.ended = false; line(); }

  /* ---------- the bar under the battlefield ---------- */
  $('squads').insertAdjacentHTML('beforeend', `<div id="replay" role="group" aria-label="다시보기"><div class="way"><input id="replayat" type="range" step="1" aria-label="시간"><span class="marks" aria-hidden="true"></span></div>
    <button id="replayplay" type="button" data-icon="pause" aria-label="일시정지"></button><button type="button" data-by="-10">-10초</button><button type="button" data-by="10">+10초</button>
    <span id="replayspeeds" role="group" aria-label="속도">${SPEEDS.map(n => `<button type="button" data-n="${n}" aria-pressed="${n === 1}" aria-label="${n}배 속도">${n}배</button>`).join('')}</span><button id="replayfog" type="button" aria-pressed="false">안개</button><b id="replaytime"></b></div>`);
  $('tools').insertAdjacentHTML('beforeend', '<button id="replayquit" type="button" data-icon="left">다시보기 끝내기</button>');
  const at = $('replayat'), bar = $('replay');
  function line() {
    const R = replaying, t = R.goal ?? battle.time;
    if (!R.held) at.value = t;
    $('replaytime').textContent = `${clockOf(R.held ? +at.value : t)} / ${clockOf(R.meta.to)}`;
    $('replayplay').dataset.icon = halted ? 'play' : 'pause'; $('replayplay').setAttribute('aria-label', halted ? '재생' : '일시정지');
  }
  at.addEventListener('input', () => { if (!replaying) return; replaying.held = true; go(+at.value); });
  at.addEventListener('change', () => { if (!replaying) return; replaying.held = false; go(+at.value); at.blur(); });
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'), R = replaying; if (!b || !R) return;
    b.blur();
    if (b.id === 'replayplay') setHalted(!halted);
    else if (b.id === 'replayfog') { R.fog = !R.fog; b.setAttribute('aria-pressed', R.fog); }
    else if (b.dataset.by) go((R.goal ?? battle.time) + +b.dataset.by);
    else if (b.dataset.n) speed(b.getAttribute('aria-pressed') === 'true' ? SPEEDS[(SPEEDS.indexOf(+b.dataset.n) + 1) % SPEEDS.length] : +b.dataset.n); // a narrow screen shows only the one that is on: pressing it takes the next
    line();
  });
  function speed(n) { replaying.speed = n; for (const b of $('replayspeeds').children) b.setAttribute('aria-pressed', +b.dataset.n === n); }
  $('replayquit').addEventListener('click', () => quit());

  /* ---------- in and out ---------- */
  function onMap(m, then) { // draws the battlefield without touching what is chosen on the start page
    const again = () => addEventListener('mapchosen', () => setTimeout(() => onMap(m, then)), { once: true });
    if ($('go').disabled) return again();
    if (m === chart) return then();
    again(); chooseMap(m);
  }
  async function watch(id, tell = () => {}) { // tell: where to say why it cannot be shown
    const meta = list.find(m => m.id === id), why = whyNotShown(meta);
    if (replaying || opening) return;
    if (why) return tell(why);
    opening = true; tell('전장을 불러오는 중입니다');
    const kept = battle.over && !fresh, back = { chart, who: [me, seat, robots], page: pages.now(), cam: [cam.x, cam.y], state: null, over: battle.over, go: $('go').hidden };
    if (kept) { battle.over = null; back.state = JSON.stringify(atRest(() => takeState(battle.level ?? 1))); battle.over = back.over; } // putState() takes none that is over
    try {
      const parts = (await partsOf(id)).filter(p => p.state).sort((a, b) => a.n - b.n), first = JSON.parse(await unpack(parts[0].state)), map = first.drawn ? myMaps.forSave(first.drawn) : first.map;
      if (!mapOf(map)) throw Error('no such map');
      onMap(mapOf(map), () => {
        opening = false; tell('');
        if (panel.hidden || running && !battle.over) return; // something else has been started meanwhile
        replaying = { meta, parts, map, back, k: 0, i: 0, speed: 1, owed: 0, goal: null, fog: false, ended: false, held: false }; texts.clear();
        try {
          if (halted) setHalted(false);
          drop(); place(0, first); fresh = false; running = true;
          body.add('replaying'); panel.hidden = true; $('replayfog').hidden = !!replaying.watch; $('replayfog').setAttribute('aria-pressed', false); speed(1);
          at.min = Math.floor(meta.from); at.max = Math.ceil(meta.to); const long = at.max - at.min || 1;
          bar.querySelector('.marks').innerHTML = meta.stars.map(([t, who]) => `<i class="o${+who}" style="left:${(t - at.min) / long * 100}%"></i>`).join('');
          const own = !replaying.watch && squads.find(s => s.team === me && s.men.length), p = own || POINTS[5] || { x: 0, y: 0 }; focusOn(p);
          draw(); refreshPanels(); line();
          toast(meta.stamp === meeting.stamp ? '전투를 처음부터 다시 봅니다' : '이전 버전에서 한 전투라 조금 다르게 보일 수 있습니다');
        } catch (e) { quit(e, tell); }
      });
    } catch (e) { opening = false; console.warn('replay not opened', e); tell('이 전투는 열 수 없습니다.'); }
  }
  const whyNotShown = m => !m ? '이 전투는 이제 남아 있지 않습니다.' : m.save !== saveStamp() ? '게임이 바뀌어서 이 전투는 이제 볼 수 없습니다.' : meeting.net ? '친구와 연결된 동안에는 볼 수 없습니다. 방에서 나온 뒤 전적의 다시보기에서 보세요.' : '';
  function drop_() { replaying = null; hush = false; texts.clear(); body.remove('replaying'); sagaRadio(null); }
  function quit(e = null, tell = null) { // back to the page it was opened from
    const { back } = replaying; if (e) console.warn('replay broken off', e);
    running = false; if (halted) halt(false);
    drop(); picked.clear(); before.clear(); seatOf(back.who); battle.over = null; drop_(); $('toast').classList.remove('show');
    onMap(back.chart, () => {
      try {
        if (!back.state) throw null;
        putState(JSON.parse(back.state)); battle.over = back.over; takePurse(seat, me); fresh = false; running = true; panel.hidden = false; $('go').hidden = back.go;
      } catch (e) { if (e) console.warn('result not restored', e); matchSave.toStart(); }
      [cam.x, cam.y] = back.cam; hold();
      setTimeout(() => { if (back.page !== pages.now() && back.page === 'records') pages.show('records'); if (e) (tell || toast)('이 전투는 끝까지 열 수 없습니다.'); });
    });
  }

  /* ---------- on the result screen and in the record book ---------- */
  $('report').insertAdjacentHTML('beforebegin', '<div id="replaylast" data-on="result" hidden><button type="button" data-icon="play">전투 다시보기</button><p role="status"></p></div>');
  const box = $('replaylast'), said = text => { box.lastChild.textContent = text; };
  box.firstChild.addEventListener('click', () => { if (last) watch(last.id, said); });
  new MutationObserver(() => {
    if (panel.hidden || replaying || !battle.over) return;
    box.hidden = !last || battle.tape?.id !== last.id; said('');
    if (!box.hidden && last.note === undefined) { last.note = battle.record?.note || ''; if (list.includes(last)) change(battles => battles.put({ ...last })); } // the mode has written it by now
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });

  const FALLS = { rain: '비', snow: '눈', mist: '짙은 안개', storm: '뇌우', blizzard: '눈보라', sand: '모래바람' }, safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let asked = ''; // the one whose button to throw it away has been pressed once
  function page() { // the tab of recordpage.js
    const all = list.filter(m => m.done).sort((a, b) => b.at - a.at);
    const rows = all.map(m => {
      const d = new Date(m.at), old = m.save !== saveStamp(), t = Math.round(m.to), more = [`${d.getMonth() + 1}월 ${d.getDate()}일`, `${Math.floor(t / 60)}분 ${t % 60}초`, m.note, m.side, [m.sky.night && '밤', FALLS[m.sky.fall]].filter(Boolean).join(', ')].filter(Boolean);
      return `<li><b class="${m.result === '승리' ? 'won' : ''}">${{ 승리: '승', 패배: '패' }[m.result] || (m.result ? 'AI' : '기록')}</b><div><b>${safe(m.title.includes(m.map) ? m.title : `${m.title}, ${m.map}`)}, ${LEVELS[m.level] || ''}</b><span>${more.map(q => `<i>${safe(q)}</i>`).join(', ')}</span>${old ? '<span>게임이 바뀌어서 이제 볼 수 없습니다</span>' : m.stamp !== meeting.stamp ? '<span>이전 버전에서 한 전투라 조금 다르게 보일 수 있습니다</span>' : ''}</div>
        <p>${old ? '' : `<button type="button" data-replay="${safe(m.id)}" data-icon="play">보기</button>`}<button type="button" data-hold="${safe(m.id)}" aria-pressed="${!!m.keep}">${m.keep ? '보관 중' : '보관'}</button><button type="button" data-throw="${safe(m.id)}">${asked === m.id ? '정말 지우기' : '지우기'}</button></p></li>`;
    });
    return `<p class="sum">${whole ? `최근에 끝낸 전투 ${KEEP}판을 처음부터 다시 볼 수 있습니다. 오래 남기려면 보관을 누르세요. 이 브라우저에만 저장됩니다.` : '이 브라우저에는 저장할 수 없어서 마지막 전투만 화면을 닫을 때까지 볼 수 있습니다.'}</p><p class="said" role="status"></p>${rows.length ? `<ul class="past replays">${rows.join('')}</ul>` : '<p class="sum">아직 다시 볼 전투가 없습니다. 전투를 마치면 여기에 나옵니다.</p>'}`;
  }
  function press(b, draw) { // a button of that tab; true when it was one
    const { replay, hold: held, throw: gone } = b.dataset, m = list.find(q => q.id === (replay || held || gone)), tell = text => { const p = $('records').querySelector('.said'); if (p) p.textContent = text; };
    if (!m) return false;
    if (gone && asked !== gone) { asked = gone; draw(); $('records').querySelector(`[data-throw="${gone}"]`)?.focus({ preventScroll: true }); return true; }
    asked = '';
    if (replay) watch(replay, tell);
    else if (held) { m.keep = !m.keep; change(battles => battles.put({ ...m })); draw(); $('records').querySelector(`[data-hold="${held}"]`)?.focus({ preventScroll: true }); }
    else forget(m.id).then(draw);
    return true;
  }
  whenKept.then(tidy);
  return { page, press, watch, get list() { return list; }, get tape() { return tape; }, partsOf };
})();
