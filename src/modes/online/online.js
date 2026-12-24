// A match with friends, two or up to four: the room, the invitation, the start, coming back after a lost line or a reloaded page, and the end.
// The match itself is kept in step by lockstep.js, messages travel through wires.js. battle.online marks such a match; newBattle() clears it.
// Everything about the room is sent again and again as a whole (greet), so nothing here depends on a single message arriving.
'use strict';
let stepOnline; // called from frame() in main.js in place of step()
// The kinds of match two friends can play. Another kind needs a line here and a radio with its name in #duelkind (index.html); the room, the way back after a
// reload and the rematch are the same for all. A battlefield travels as its mapKey() (savestate.js) and has to be known to both pages.
//   word      its name on the screen
//   fits      is this a battlefield for it? asked about everything the other page sends
//   begin     makes the battle, on both pages alike and with the shared dice: newBattle() and whatever belongs to it. match: see newMatch() below
//   ground    the battlefield chosen on this page, for stages.js; left out: one of the cards in #maps
//   follow    tick the card of this battlefield: on the page that joined, and after a reload
//   coop      true: the two are on one side, and when one leaves the other goes on alone
//   level     true: there is a computer to fight, so the level is chosen too
//   pair      true: people share a side (team.js). Then also  seats: how many can play, least: how many have to,  place(c): side and seat of player number c
const DUEL_KINDS = {
  land: { word: '지상전', fits: key => Number.isInteger(key) ? !!MAPS[key] && !MAPS[key].custom : mapPost.isKey(key) && !!mapPost.find(key), begin(match) {
    newBattle(1); mapCells(); prepareNav(); beginBoss(...match.boss.map((b, t) => BOSSES[b] && (!BOSSES[b].side || BOSSES[b].side === sideOf(t)) ? b : null));
    battle.record = { mode: 'online', name: '온라인 대전', rates: false };
  } },
  naval: { word: '해상전', fits: key => typeof key === 'string' && Object.hasOwn(SEAS, key) && !SEAS[key].beach, begin() {
    newBattle(1); mapCells(); prepareNav(); sea(); if (chart.floe) freshIce();
    battle.record = { mode: 'online', name: `온라인 해상전: ${chart.name}`, rates: false, note: '' };
  }, ground: () => seaPicked().beach ? STRAIT : seaPicked(), follow(key) { const input = $('seas').querySelector(`[value="${key}"]`); if (input) input.checked = true; } },
  zombie: { word: '좀비 협동', coop: true, level: true, fits: key => typeof key === 'string' && mapOf(key)?.only === 'zombie', begin(match) { // coop.js: both on one side, so nothing is evened out and nobody changes sides
    newBattle(match.level); mapCells(); prepareNav(); beginCoop(match.level);
  }, ground: () => yardPicked(), follow(key) { const input = $('yards').querySelector(`[value="${key}"]`); if (input) input.checked = true; } },
  ally: { word: 'AI 상대 협동', pair: true, level: true, seats: 2, place: c => [0, c], fits: key => DUEL_KINDS.land.fits(key), begin(match) { // the two against the computer, with the chosen level and enemy style
    const kept = stylePick; stylePick = { ...stylePick, foe: Object.hasOwn(STYLES, match.style) ? match.style : 'random' };
    try { newBattle(match.level); } finally { stylePick = kept; }
    battle.level = match.level; mapCells(); prepareNav(); beginPair({ chairs: match.ids.map((id, c) => id && this.place(c)), bosses: match.boss, foe: anyBoss(1) });
    battle.record = { mode: 'team', name: `AI 상대 협동: ${chart.name}`, rates: false };
  } },
  duo: { word: '2대2 대전', pair: true, seats: 4, least: 3, place: c => [c & 1, c >> 1], fits: key => DUEL_KINDS.land.fits(key), begin(match) { // with three, one holds a side alone and gets what one player gets
    newBattle(1); mapCells(); prepareNav(); beginPair({ chairs: match.ids.map((id, c) => id && this.place(c)), bosses: match.boss });
    battle.record = { mode: 'online', name: '온라인 2대2', rates: false };
  } },
};
const seatsOf = kind => DUEL_KINDS[kind].seats || 2;
const levelNow = () => +document.querySelector('input[name=level]:checked').value;
const duelKind = () => $('duelkind').querySelector('input:checked').value; // the kind chosen on this page
{
  const KEY = 'pixelwar-duel', GREET = 400, GONE = 5000, panel = $('panel'), go = $('go');
  // The room this page is in: { code, host, id, wire, peers, order, match, ... }. host: this page made it. peers: what everybody else said last, by id. net.peer: the
  // other one of two. order: ids as they came, kept by the one who made it. match.ids: who plays, by number; the number is what lockstep.js knows a player by
  let net = null;
  let trouble = '';     // why there is no room
  let moving = null;    // a battlefield on its way, out or in
  const chosen = () => $('mode').querySelector('[value=online]').checked, number = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
  const live = () => !!(duel && !duel.done && battle.online), clear = () => { duel = null; moving = null; };
  // the factions (faction.js, from step17) belong to sides: the one who made the room picks for his, the first on the other side for that one, never the same; without that file all of this does nothing
  const camps = typeof FACTIONS === 'object', camp = () => camps && typeof sidePicked === 'function' ? sidePicked() : null;
  const NAME = 'pixelwar-name', MOST = 4, tidy = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 8) : '';
  let ownName = ''; try { ownName = tidy(localStorage.getItem(NAME)); } catch { /* private window */ }
  const nameFor = id => id === net?.id ? '나' : tidy(net?.peers.get(id)?.name) || (net?.peers.get(id)?.host ? '방장' : `친구 ${numberIn(id)}`);
  function numberIn(id) { // for somebody without a name: the place he came in at, which stays his
    if (!net) return 1;
    if (!net.nth.has(id)) { const taken = new Set(net.nth.values()); let k = Math.max(1, net.order.indexOf(id)); while (taken.has(k)) k++; net.nth.set(id, k); }
    return net.nth.get(id);
  }
  friendName = () => { const own = numberOf(net?.id), K = DUEL_KINDS[net?.match?.kind]; return paired() && own >= 0 ? nameFor(net.match.ids.find((id, c) => id && c !== own && K.place(c)[0] === K.place(own)[0])) : '친구'; };
  const roomFor = () => Math.min(MOST, openWire.most - 1); // one place stays free for somebody whose old line still hangs in the relay
  const say_ = m => net?.wire?.say({ ...m, id: net.id });
  const near = (id, gap = GONE) => id === net.id || net.peers.has(id) && performance.now() - net.peers.get(id).at < gap;
  const maker = () => [...net?.peers.values() || []].find(p => p.host) || null;
  function friend() { // the other one of two: in a match the one who plays it, otherwise who would
    if (!net.host) return maker();
    const playing = battle.online && net.match?.ids.find(id => id && id !== net.id), next = planned('land').find(id => id && id !== net.id);
    return (battle.over && !near(playing) ? net.peers.get(next) : net.peers.get(playing) || (!playing ? net.peers.get(next) : null)) || null;
  }
  function planned(kind) { // on the page that made the room: who would play the next match, by number
    const list = net.order.filter(id => near(id)), many = seatsOf(kind); while (list.length < many) list.push(null);
    const at = 1 + net.turned % Math.max(1, (many > 2 ? many : list.length) - 1), rest = list.filter((id, k) => k && k !== at);
    if (many === 2) return [list[0], list[at] || null];
    const last = net.match, flip = last?.kind === kind && last.ids.indexOf(net.id) % 2 === 0;
    return flip ? [rest[0], list[0], rest[1], list[at]] : [list[0], rest[0], list[at], rest[1]];
  }
  const planGood = (kind, ids) => { const K = DUEL_KINDS[kind], some = ids.filter(id => id).length; return some >= (K.least || 2) && (!K.pair || K.seats < 4 || [0, 1].every(t => ids.some((id, c) => id && K.place(c)[0] === t))); };
  const numberOf = id => net?.match ? net.match.ids.indexOf(id) : -1;
  const crew = () => (net.match?.ids || []).filter(id => id && id !== net.id && !net.out.has(id)); // the others who still play this match
  const sameSide = (kind, ids, a, b) => { const K = DUEL_KINDS[kind], x = ids.indexOf(a), y = ids.indexOf(b); return !!(K.coop || K.pair && x >= 0 && y >= 0 && K.place(x)[0] === K.place(y)[0]); };
  const rival = (kind, ids, id) => ids.find(other => other && !sameSide(kind, ids, id, other) && other !== id); // the first on the other side: his choice counts for it. None where nobody plays that side
  const foeCamp = (own, theirs) => Object.hasOwn(FACTIONS, theirs) && theirs !== own ? theirs : otherSide(own); // the one who made the room keeps his, whoever has the same gets its usual enemy
  function followCamp(p) { // on a page that joined
    if (!camps || !Object.hasOwn(FACTIONS, p.camp)) return;
    const kind = p.pick?.[3]; if (!Object.hasOwn(DUEL_KINDS, kind) || !Array.isArray(p.plan)) return;
    const first = rival(kind, p.plan, p.id), want = sameSide(kind, p.plan, p.id, net.id) ? p.camp : foeCamp(p.camp, first === net.id || !first ? camp() : net.peers.get(first)?.camp);
    if (camp() === want) return;
    const input = document.querySelector(`#sidepick [value=${want}]`);
    if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  const goodGround = (kind, key) => typeof kind === 'string' && Object.hasOwn(DUEL_KINDS, kind) && DUEL_KINDS[kind].fits(key);
  function followKind(pick) { // on the page that joined: what the other one has chosen, so that the battlefield is drawn before the start
    if (!Array.isArray(pick) || !goodGround(pick[3], pick[0]) || go.disabled) return;
    const [key, , , kind, level] = pick, input = Number.isInteger(level) && document.querySelector(`input[name=level][value="${level}"]`);
    if (DUEL_KINDS[kind].level && input) input.checked = true; // for the record shown, and for going on alone
    if (duelKind() === kind && (!DUEL_KINDS[kind].ground || mapKey() === key)) return;
    tick(kind, key); choice.kind();
  }
  function tick(kind, key) { $('duelkind').querySelector(`[value=${kind}]`).checked = true; DUEL_KINDS[kind].follow?.(key); }
  // both pages must run the same rules and reckon alike
  const stamp = saveSum([saveStamp(), JSON.stringify([UNITS, WEAPONS, MATCH, RULES, SUPPORT, FORT, BOSSES, HQ, DUEL, SHIPS, NAVY, DECK_GUNS, LANDING, WINGS, ZOMBIE, DEAD, HAUNT, GUNS, TROOPS, COOP, PAIR, GRAVE_MAPS.map(m => [m.key, m.first, m.second, m.rate, m.pay, m.grow, m.post, m.gates, m.pads, m.graves, m.shores, m.track, m.bosses, m.bases]), Object.entries(SEAS).map(([k, m]) => [k, m.points, m.bases, m.rigs, m.forts, m.mines]), camps && FACTIONS, FORGE, MAPS.filter(m => !m.custom).map(m => [m.name, m.points, m.bases, m.lift ? [[0, 0], [3, 7], [-9, 4], [1, 19], [-13, -11]].map(q => m.lift(...q)) : 0]), FRONT]), [step, goAshore, restOf, shipDent, stepSquad, stepMan, stepTank, burst, fire, forge.chart, forge.put, stepShip, stepSea, rip, salvo, launchFan, stepDead, stepTiger, stepGun, stepUndead, decide, spawnDead, aimOf, windowAim].join(), JSON.stringify(TERRAIN.window), [.3, 1.7, 2.9, 40.1].map(v => [Math.sin(v), Math.atan2(v, 2), Math.exp(v), Math.log(v), Math.pow(v, 1 / 6)])].join());

  /* ---------- the room ---------- */
  async function enter(code, host, back = null) {
    if (net) leave();
    trouble = '연결하는 중입니다'; show();
    const id = back?.id || number() + number(), mine = net = { code, host, id, n: 0, up: 0, again: 0, quit: 0, need: 0, peers: new Map(), order: [id], turned: 0, out: new Set(), nth: new Map(), wire: null, match: null, back: !!back, since: performance.now(), greeted: 0, lostAt: 0, get peer() { return friend(); } };
    try {
      const wire = await openWire(code, m => { if (net === mine) hearPeer(m); });
      if (net !== mine) { wire.close(); return; }
      net.wire = wire; trouble = '';
      try { sessionStorage.setItem(KEY, JSON.stringify({ code, host, id, at: Date.now(), by: new URLSearchParams(location.search).get('room') })); } catch { /* a reload will not find back */ }
      greet();
    } catch (e) { if (net === mine) net = null; trouble = e.message; }
    show();
  }
  function leave(text = '') { // out of the room, wherever it stands
    const old = net; net = null; trouble = text;
    if (old?.wire) { for (const wait of [0, 150]) setTimeout(() => old.wire.say({ k: 'bye', id: old.id }), wait); setTimeout(() => old.wire.close(), 400); }
    try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ }
    const was = battle.online; clear(); side(0); seat = 0; robots = [false, true];
    if (was) { matchSave.toStart(); matchSave.read(); }
    if (halted) plainHalt(false); // given up during a pause: the next battle must not start in it
    if (chart.lent) onMap(+document.querySelector('#maps input:checked')?.value || 0, () => {}); // the friend's map goes with the friend
    show();
  }
  function side(t) { if (me !== t) { me = t; makePanels(); } document.body.classList.toggle('guest', t === 1); }
  const cutOff = () => net.wire?.state() !== 'open' || crew().length > 1 && !crew().some(id => near(id));
  const able = () => battle.online && battle.online === net.n && !battle.over && duel ? moving?.out ? moving.epoch : duel.epoch : -1; // how new the battlefield is that this page has; -1: none
  function greet() {
    const s = skyPick, key = maker()?.pick?.[0];
    net.greeted = performance.now();
    say_({ k: 'l', host: net.host, name: ownName, v: stamp, boss: bossPicked(), camp: camp(), pick: net.host ? [mapKey(), s.night, s.fall, duelKind(), levelNow(), landWish()] : null, plan: net.host ? planned(duelKind()) : null, room: net.host ? net.order.filter(id => near(id)) : null, has: mapPost.find(key) ? key : null, n: net.n, up: net.up, again: net.again, quit: net.quit, out: [...net.out], need: net.need, live: live() || moving ? net.n : 0, able: able(), over: battle.online && battle.over ? battle.online : 0, match: net.match });
  }
  function hearPeer(m) {
    if (m.k === 'l') return hearRoom(m);
    const p = net.peers.get(m.id);
    if (!p) return;
    p.at = performance.now();
    if (m.k === 'o') { if (moving?.out && m.e === moving.epoch && m.f === moving.from) arrived(m.id); hearTurns(m); }
    else if (m.k === 's') hearPiece(m);
    else if (m.k === 'mw' || m.k === 'mp') { if (mapPost.hear(m, say_)) { greet(); show(); } } // a drawn map, asked for or arriving
    else if (m.k === 'miss') { if (moving?.out && m.e === moving.epoch && m.f === moving.from && Array.isArray(m.i)) { moving.at = performance.now(); moving.todo = [...new Set([...moving.todo, ...m.i.filter(i => moving.list[i] !== undefined)])]; } }
    else if (m.k === 'bye') { strike(m.id); if (!net) return; net.peers.delete(m.id); net.order = net.order.filter(id => id !== m.id); clearWait(); show(); }
  }
  // which of those who still play sends the battlefield to the others when somebody needs it: the one with the newest, and of several the first
  function leads() {
    const mine = able(), c = numberOf(net.id);
    return mine >= 0 && c >= 0 && crew().every(id => { const p = net.peers.get(id), his = p && near(id) ? p.able ?? -1 : -1; return his < mine || his === mine && c < numberOf(id); });
  }
  function strike(id) { // somebody has left the match for good
    if (!battle.online || battle.over || !net.match || id === net.id || !net.match.ids.includes(id) || net.out.has(id)) return;
    if (!DUEL_KINDS[net.match.kind].pair) { finish(true); return; }
    const { place } = DUEL_KINDS[net.match.kind], name = nameFor(id), [t] = place(numberOf(id));
    net.out.add(id); greet();
    if (net.match.ids.every((q, c) => !q || place(c)[0] !== t || net.out.has(q))) { finish(t !== me); return; } // nobody left on that side
    say(`${josa(name, '이', '가')} 나갔습니다. ${t === me ? '분대와 자원을 넘겨받습니다' : '한편이 모두 넘겨받습니다'}`);
    if (moving?.out) arrived(id); else if (moving?.sender === id) { moving = null; ask(net.n); }
  }
  function hearRoom(m) {
    if (typeof m.id !== 'string' || m.id === net.id) return;
    const old = m.host && maker();
    if (m.host && net.host) { net.clash = !net.peers.size; show(); return; } // two that made a room
    if (old && old.id !== m.id) { if (near(old.id)) return; net.peers.delete(old.id); } // there is one already
    if (!m.host && !net.peers.has(m.id) && net.order.length >= roomFor() && net.order.filter(id => near(id)).length >= roomFor()) return; // the room is full
    const p = { ...m, at: performance.now() }, n = net.n; net.peers.set(m.id, p); net.clash = !net.host && !maker();
    if (net.host) { if (!net.order.includes(m.id)) net.order = [...net.order.filter(id => near(id, 2e4) || net.match?.ids.includes(id)), m.id]; }
    else if (m.host && Array.isArray(m.room)) {
      net.order = m.room.filter(id => typeof id === 'string').slice(0, MOST);
      if (net.order.length >= roomFor() && !net.order.includes(net.id) && !battle.online && performance.now() - net.since > 3000) { leave('방이 가득 찼습니다.'); return; }
    }
    if (p.v !== stamp) { show(); return; }
    if (!net.host && p.host && !battle.online) { followCamp(p); followKind(p.pick); }
    if (n && p.n === n && Array.isArray(p.out) && !net.out.has(p.id)) { if (p.out.includes(net.id) && !battle.over && battle.online) { net.quit = n; say('기다리는 시간이 길어 전투에서 빠졌습니다'); finish(false); } else for (const id of p.out) if (battle.online) strike(id); else if (numberOf(id) >= 0 && id !== net.id) net.out.add(id); if (!net) return; }
    if (n && p.quit === n) { strike(p.id); if (!net) return; } // gone on alone
    const lack = [p.match?.map, p.pick?.[0]].find(k => mapPost.isKey(k) && !mapPost.find(k)); // a drawn map only the friend has
    if (lack) { mapPost.want(lack, say_); if (lack === p.match?.map) { show(); return; } } // nothing can be decided about a match without its battlefield
    const offer = validMatch(p.match) && !p.need && p.quit !== p.match.n ? p.match : null;
    if (offer && !offer.ids.includes(net.id)) { if (p.host && offer.n > n && (!battle.online || battle.over)) { net.again = !battle.online || net.again === n ? offer.n : 0; net.n = offer.n; net.out = new Set(); net.back = false; } } // others play; this page is there for the next one
    else if (offer && offer.n > n && (net.host ? net.back : true)) { // there is a match this page does not have
      if (p.over === offer.n || p.again === offer.n) { net.n = net.again = offer.n; net.match = offer; net.back = false; }
      else if (Array.isArray(p.out) && p.out.includes(net.id)) { net.n = net.again = offer.n; net.back = false; } // the others have gone on without it
      else if (p.live === offer.n) ask(offer.n, offer); else if (!net.host) prepare(offer); else net.back = false;
    } else if (!offer && performance.now() - net.since > 3000) net.back = false;
    if (net.need && p.over === net.need && p.quit !== net.need) { net.again = net.need; net.need = 0; } // it ended meanwhile
    if (p.need === n && n && !moving && !battle.over && leads()) hand();
    if (p.need === n && n && moving?.out && moving.wait.has(p.id) && moving.list.length && !moving.todo.length && performance.now() - moving.at > 300) moving.todo = [0]; // it came after everything was sent: with one piece it can ask for the others
    start();
    if (net.host && net.wants && ready()) newMatch();
    show();
  }
  function start() { // everybody has drawn the battlefield
    const n = net.n;
    if (net.up && net.up === n && !duel && !net.need && !moving && battle.online === n && !battle.over && crew().every(id => net.peers.get(id)?.up === n)) begin(n * 1000);
  }
  function mend() { // several times a second: what has to go on without a word from anybody
    start();
    if (net.need && able() < 0 && crew().every(id => !near(id) || !((net.peers.get(id).able ?? -1) >= 0))) { // nobody has the battlefield any more
      net.lostAt ||= performance.now();
      if (performance.now() - net.lostAt > 3500 && crew().some(id => near(id))) { moving = null; net.match = null; net.need = net.n = net.up = net.again = 0; if (battle.online) { matchSave.toStart(); pages.show('setup'); } show(); }
    } else net.lostAt = 0;
    if (!paired() || moving || !live() || !net.out.size || !leads()) return;
    const left = [...net.out].map(numberOf).filter(c => battle.pair.chairs[c]);
    if (left.length) { atRest(() => left.forEach(leavePair)); hand(); } // what was his goes to his partner, and everybody goes on from there
  }
  const validMatch = m => m && Number.isInteger(m.n) && m.n > 0 && goodGround(m.kind, m.map) && Number.isInteger(m.seed) && (m.side === 0 || m.side === 1) && Array.isArray(m.boss) && Object.hasOwn(SKY, m.fall) && Number.isInteger(m.level) && !!document.querySelector(`input[name=level][value="${m.level}"]`)
    && Array.isArray(m.camps) && m.camps.length === 2 && m.camps.every(c => camps ? Object.hasOwn(FACTIONS, c) : c === null) && (!camps || m.camps[0] !== m.camps[1]) && Array.isArray(m.ids) && m.ids.length === seatsOf(m.kind) && m.ids.every(id => id === null || typeof id === 'string') && planGood(m.kind, m.ids);
  const here = () => !!net?.peer && performance.now() - net.peer.at < GONE;
  const awaited = () => planned(duelKind()).filter(id => id && id !== net.id).map(id => net.peers.get(id)); // on the page that made the room: with whom the next match would be
  const sending = () => mapPost.isKey(mapKey()) && awaited().some(p => p.has !== mapKey()); // somebody does not have the drawn map yet
  const enough = () => planGood(duelKind(), planned(duelKind()));
  const ready = () => enough() && !sending() && awaited().every(p => p.v === stamp && !p.need && p.again === net.n); // they have seen the last result, or there was none

  /* ---------- a match ---------- */
  function newMatch() { // on the page that made the room
    if (!goodGround(duelKind(), mapKey())) return; // the battlefield is still being drawn
    net.wants = false;
    const kind = duelKind(), K = DUEL_KINDS[kind], ids = planned(kind), last = net.match, side = K.coop ? 0 : K.pair ? K.place(ids.indexOf(net.id))[0] : landSide() ?? (last ? 1 - last.side : Math.random() < .5 ? 0 : 1), own = bossPicked(), theirs = id => BOSSES[net.peers.get(id)?.boss] ? net.peers.get(id).boss : null, foe = theirs(ids[1]);
    const flag = camp(), other = flag && foeCamp(flag, net.peers.get(rival(kind, ids, net.id))?.camp);
    prepare(net.match = { n: Math.max(net.n, ...[...net.peers.values()].map(p => p.n | 0)) + 1, camps: side ? [other, flag] : [flag, other], ids,
      kind, level: levelNow(), map: mapKey(), night: skyPick.night, fall: skyPick.fall, seed: +number(), side, style: stylePick.foe, boss: K.pair ? ids.map(id => id === net.id ? own : theirs(id)) : side ? [foe, own] : [own, foe] });
    greet();
  }
  function onMap(key, then) { // the right battlefield, as if its card had been pressed
    if (go.disabled) { addEventListener('mapchosen', () => setTimeout(() => onMap(key, then)), { once: true }); return; }
    const m = mapOf(key), input = document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    if (m === chart) { then(); return; }
    addEventListener('mapchosen', () => setTimeout(() => onMap(key, then)), { once: true });
    if (input) { input.disabled = false; input.checked = true; }
    chooseMap(m);
  }
  function prepare(match) { // the start of the match, the same on both machines; it begins when both have it
    const mine = net;
    clear(); net.n = match.n; net.match = match; net.up = net.need = 0; net.again = 0; net.quit = 0; net.back = false; net.out = new Set();
    onMap(match.map, () => {
      if (net !== mine || net.n !== match.n) return;
      stage(match, () => {
        diceAt = match.seed | 0; if (camps) beginSides(...match.camps); DUEL_KINDS[match.kind].begin(match);
        Object.assign(battle, { online: match.n, styleTold: !DUEL_KINDS[match.kind].level }, DUEL_KINDS[match.kind].level ? {} : { aim: [1, 1], pay: [1, 1], style: ['plain', 'plain'] });
        air(); support(); airdrop(); fort(); flames(); // made when first asked for, and the two screens ask at different times
      });
      net.up = match.n; greet(); show();
      say(DUEL_KINDS[match.kind].coop ? '함께 지키세요. 노랑이 내 분대, 초록이 친구 분대입니다' : paired() ? pairWords() : landHello() || `친구와 ${DUEL_KINDS[match.kind].word}. 우리는 ${me ? '파랑' : '노랑'} 깃발${camps ? ', ' + factionOf(me).name : ''}입니다`);
    });
  }
  function stage(match, fill) { // everything around the battlefield; fill() makes the battle itself
    const picks = [...picked].map(s => s.id), kept = skyPick;
    if (DUEL_KINDS[match.kind].level) document.querySelector(`input[name=level][value="${match.level}"]`).checked = true;
    tick(match.kind, match.map); // the cards say so too: after a reload the rematch is made from them
    const K = DUEL_KINDS[match.kind], two = K.coop, [own, place] = K.pair ? K.place(match.ids.indexOf(net.id)) : [two || net.host ? match.side : 1 - match.side, two && !net.host ? 1 : 0];
    for (const t of [0, 1]) takePurse(0, t);
    side(own); seat = place; robots = [false, !!K.pair && !!K.level];
    if (halted) plainHalt(false);
    drop(); before.clear(); picked.clear();
    try { skyPick = { night: !!match.night, fall: match.fall }; withDice(true, fill); } finally { skyPick = kept; }
    takePurse(seat, me);
    fresh = false; lead = Math.sign(starsOf(me) - starsOf(1 - me)); warned = score[me] < 50 ? 2 : score[me] < 100 ? 1 : 0;
    for (const s of mine()) before.set(s, mood(s));
    if (battle.time) for (const s of mine()) { if (picks.includes(s.id)) picked.add(s); } else pick([mine()[0]]);
    if (!picks.length || !battle.time) { const s = mine()[0]; focusOn(s || { x: BASES[me][0], y: BASES[me][1] }); }
    $('next').hidden = true; go.classList.remove('second'); $('levels').hidden = true; panel.hidden = true; running = true;
  }
  function begin(epoch, stopped = false, origin = -1) {
    beginDuel({ epoch, origin, others: paired() ? crew().map(numberOf) : undefined, say: say_, onHalt: haltCame, onSplit: () => { if (leads()) hand(); else ask(net.n); } });
    duel.halted = stopped; if (halted !== stopped) plainHalt(stopped);
    greet();
  }
  function alone() { // two friends held a post and one has left: the other goes on, as in a battle for one
    endCoop(); battle.online = undefined; seat = 0; stopPal(); picked.clear();
    const input = $('mode').querySelector('[value=zombie]'); input.checked = true; // what `again` and the start page then offer
    leave(); input.dispatchEvent(new Event('change', { bubbles: true })); clearWait(); makePanels(); if (running) panel.hidden = true;
    say('친구가 나갔습니다. 친구의 분대와 자금을 넘겨받아 혼자 지킵니다');
  }
  function finish(won) { // the other side has given up or gone, or this one has
    if (!battle.online || battle.over) return;
    if (won && coop()) { alone(); return; }
    if (coop()) battle.mission.why = '방어에서 나왔습니다.';
    battle.over = won === !me ? 'won' : 'lost'; battle.how = 'quit';
    if (duel) duel.done = true;
  }
  const plainHalt = setHalted;
  setHalted = on => { if (live()) duelOrder('halt', on ? 1 : 0); else if (!battle.online) plainHalt(on); else if (!battle.over) holdOrder(['halt', on ? 1 : 0]); };
  function haltCame(on, from) {
    if (halted !== on) plainHalt(on);
    if (from === chair()) return;
    const who = paired() ? josa(nameFor(net?.match.ids[from]), '이', '가') : coop() ? '친구가' : '상대가';
    say(on ? `${who} 일시정지했습니다. 진행을 누르면 이어집니다` : `${who} 다시 진행했습니다`);
  }

  /* ---------- the whole battlefield to the other page: it was reloaded, or the two have drifted apart ---------- */
  function ask(n, match = net.match) { if (net.n !== n) net.out = new Set(); if (net.need !== n) { net.need = n; net.n = n; net.match = match; net.up = 0; net.back = false; greet(); show(); } }
  async function hand() {
    if (moving?.out || able() < 0) return;
    const mine = net, epoch = Math.max(duel.epoch, moving?.epoch || 0) + 1, from = numberOf(net.id), stopped = duel.halted, text = JSON.stringify({ halted: stopped, state: atRest(() => takeState(net.match.level)) });
    duel.done = true; net.need = 0; moving = { out: true, epoch, from, list: [], todo: [], at: performance.now(), halted: stopped, wait: new Set(crew()) };
    stage(net.match, () => putState(JSON.parse(text).state)); // the same way in as over there, so that all have exactly the same
    if (halted !== stopped) plainHalt(stopped);
    if (!moving.wait.size) { arrived(); return; }
    const all = await packText(text), size = 3000;
    if (net !== mine || moving?.epoch !== epoch || !moving.out) return;
    for (let k = 0; k < all.length; k += size) moving.list.push(all.slice(k, k + size));
    moving.todo = moving.list.map((_, k) => k); moving.at = performance.now();
  }
  function arrived(id) { // when the last one has it, it goes on
    moving.wait.delete(id); if (moving.wait.size) return;
    const { epoch, from, halted: stopped } = moving; moving = null; begin(epoch, stopped, from); show();
  }
  async function hearPiece(m) {
    if (!Number.isInteger(m.e) || !Number.isInteger(m.i) || !(m.n > 0 && m.n < 400) || typeof m.d !== 'string' || !validMatch(m.m) || !m.m.ids.includes(net.id) || m.m.ids[m.f] !== m.id || net.out.has(m.id)) return;
    const older = (e, f) => m.e < e || m.e === e && m.f >= f; // two may have sent theirs at the same time: the one of the first player counts
    if (net.quit === m.m.n || battle.over && battle.online === m.m.n || duel && older(duel.epoch, duel.origin) || moving && (m.e < moving.epoch || m.e === moving.epoch && m.f > moving.from)) return;
    if (moving?.epoch !== m.e || moving.from !== m.f) { moving = { epoch: m.e, from: m.f, sender: m.id, list: Array(m.n).fill(null), got: 0, at: 0 }; if (duel) duel.done = true; }
    const box = moving, mine = net;
    if (box.whole || m.i >= box.list.length) return;
    if (box.list[m.i] !== null) return; // a knock with one it has: it must not put off asking for the others
    box.list[m.i] = m.d; box.got++; box.at = performance.now();
    if (box.got < box.list.length) return;
    box.whole = true;
    try {
      const text = await unpackText(box.list.join(''));
      if (/[<>\\]|__proto__/.test(text)) throw Error('letters that no battlefield has'); // names end up in the page as HTML
      const { state, halted: stopped } = JSON.parse(text);
      if (net !== mine || moving !== box) return;
      net.match = m.m; net.n = m.m.n;
      onMap(m.m.map, () => {
        if (net !== mine || moving !== box) return;
        try { stage(m.m, () => putState(state)); } catch (e) { console.warn('battlefield not taken over', e); moving = null; net.need = 0; ask(m.m.n); return; }
        if (paired()) m.m.ids.forEach((id, c) => { if (id && !battle.pair.chairs[c]) net.out.add(id); });
        moving = null; net.need = 0; net.up = net.n; net.back = false; begin(box.epoch, !!stopped, box.from); show();
        say('전투를 다시 맞췄습니다');
      });
    } catch (e) { console.warn('battlefield not read', e); moving = null; }
  }
  function carryPieces(at) {
    if (!moving) return;
    if (!moving.out) { if (!moving.whole && at - moving.at > 600) { moving.at = at; say_({ k: 'miss', e: moving.epoch, f: moving.from, i: moving.list.flatMap((d, i) => d === null ? [i] : []).slice(0, 60) }); } return; }
    if (moving.todo.length) { for (const i of moving.todo.splice(0, 2)) say_({ k: 's', e: moving.epoch, f: moving.from, i, n: moving.list.length, d: moving.list[i], m: net.match }); moving.at = at; }
    else if (moving.list.length && at - moving.at > 2500) { moving.todo = [0]; moving.at = at; } // no word from over there: knock again
  }

  /* ---------- time ---------- */
  let sat = 0;
  stepOnline = () => { // every frame of an online match
    if (duel) stepDuel();
    if (battle.over && running && !panel.hidden && !sat) { sat = 1; panel.hidden = true; } // the menu makes way for the result
    if (!battle.over) sat = 0;
  };
  setInterval(() => {
    if (!net?.wire) return;
    const at = performance.now();
    if (at - net.greeted > (live() ? 1000 : GREET)) greet();
    carryPieces(at);
    if (net.match) mend();
    if (document.hidden && battle.online) stepOnline(); // no frames are drawn in a tab behind others, but the friend is waiting
    wait(at);
  }, 60);
  function clearWait() { $('duelwait').hidden = true; }
  function wait(at) { // why nothing moves
    const box = $('duelwait'), them = coop() ? '친구' : '상대';
    if (!battle.online || battle.over) { box.hidden = true; return; }
    const lost = crew().map(id => [id, at - (net.peers.get(id)?.at ?? -1e9)]).filter(q => q[1] > 2500), many = paired(), list = ids => ids.map(nameFor).join(', ');
    const silent = lost.length ? Math.min(99, Math.round(Math.max(...lost.map(q => q[1])) / 1000)) : 0;
    const text = moving ? '전투를 다시 맞추는 중입니다' : silent ? many ? `${list(lost.map(q => q[0]))}: 연결이 끊겼습니다 ${silent}초. 메뉴에서 기다리지 않고 계속할 수 있습니다` : coop() ? `친구와 연결이 끊겼습니다 ${silent}초. 메뉴에서 혼자 이어 갈 수 있습니다` : `상대와 연결이 끊겼습니다. 돌아오기를 기다리는 중 ${silent}초`
      : !duel ? many ? '다른 사람이 전장을 그리는 중입니다' : `${them}가 전장을 그리는 중입니다` : duel.waits > .7 ? many ? `기다리는 중입니다: ${list(lateOnes().map(c => net.match.ids[c]))}` : `${them}를 기다리는 중입니다` : '';
    box.hidden = !text; if (box.textContent !== text) box.textContent = text;
  }

  /* ---------- the pages ---------- */
  const skyWord = fall => Object.hasOwn(SKY, fall) && document.querySelector(`#sky [value="${fall}"]`)?.parentNode.textContent.trim() || '맑음';
  function show() {
    const inside = !!net?.wire, host = inside && net.host, p = here() ? net.peer : null, wrong = host ? awaited().some(q => q.v !== stamp) : p && p.v !== stamp, kind = duelKind(), K = DUEL_KINDS[kind], many = !!K.pair;
    const page = chosen() && !battle.online, c = document.body.classList;
    c.toggle('duelpage', chosen()); c.toggle('duelin', inside); c.toggle('duelguest', inside && !host); c.toggle('dueling', !!battle.online); for (const k in DUEL_KINDS) c.toggle('duel-' + k, inside && duelKind() === k);
    for (const i of $('seas').querySelectorAll('input')) i.closest('label').hidden = inside && !DUEL_KINDS.naval.fits(i.value);
    c.toggle('cooping', coop()); c.toggle('pairing', paired());
    $('duelalone').hidden = !!battle.over || !(coop() ? !here() : paired() && !cutOff() && crew().some(id => !near(id))); if (paired()) $('duelalone').textContent = '기다리지 않고 계속하기'; else if (coop()) $('duelalone').textContent = '혼자 이어서 지키기';
    c.toggle('nogo', page && !(host && p && enough() && !wrong)); showFolk(inside, host);
    $('dueldoor').hidden = inside; $('duelroom').hidden = !inside;
    $('duelnumber').textContent = net ? net.code.replace(/(...)/, '$1 ') : ''; $('duelshare').hidden = !host;
    const pick = p?.pick, where = Array.isArray(pick) && goodGround(pick[3], pick[0]) ? `${mapOf(pick[0]).custom ? '친구가 만든 ' : ''}${mapOf(pick[0]).name}, ${pick[1] ? '밤, ' : ''}${skyWord(pick[2])}` : '';
    if (!battle.online) mapPost.picture(inside && !host && mapPost.isKey(pick?.[0]) ? pick[0] : null);
    $('duelsay').textContent = !inside ? trouble || '방을 만들어 친구를 초대하거나, 친구가 알려 준 방 번호로 들어가세요.'
      : net.clash && !p ? (host ? '같은 번호의 방이 이미 있습니다. 나가서 다시 만드세요.' : '이 방에는 만든 사람이 없습니다.')
      : net.back || net.need ? '하던 대전에 다시 들어가는 중입니다.'
      : !p ? (host ? '친구에게 초대 주소나 방 번호를 보내세요. 들어오면 여기에 표시됩니다.' : '방을 찾는 중입니다. 번호가 맞는지, 친구가 방을 열어 두었는지 확인하세요.')
      : wrong ? '게임 버전이 다른 사람이 있습니다. 모두 페이지를 새로고침하세요.'
      : host ? (!enough() ? `${K.word}에는 ${K.least || 2}명부터 필요합니다. 친구를 더 부르거나 대전 종류를 바꾸세요.` : sending() ? '친구에게 직접 만든 지도를 보내는 중입니다.' : ready() ? `${net.order.filter(id => near(id)).length > 2 ? '친구들이' : '친구가'} 들어왔습니다. ${K.level ? '전장과 난이도를' : '전장을'} 고르고 시작하세요.` : awaited().some(q => q.live) ? '다른 사람들이 아직 싸우고 있습니다.' : '친구가 지난 결과를 보고 있습니다.')
      : p.live && !p.match?.ids?.includes(net.id) ? '다른 사람들이 대전하고 있습니다. 끝날 때까지 기다리세요.'
      : Array.isArray(p.plan) && !p.plan.includes(net.id) ? `이번에는 다른 사람들이 ${K.word}을 합니다. 자리가 나면 함께할 수 있습니다.`
      : K.level ? `친구가 ${josa(K.word, '을', '를')} 골랐습니다. ${where}, 난이도는 ${levelWord()}입니다. ${K.coop ? '잠시 기다리세요' : `우리는 ${FACTIONS[camp()]?.name || ''}입니다. 지휘관을 고르고 기다리세요`}.`
      : `친구가 전장을 고르고 있습니다. ${where ? `지금은 ${where}입니다.` : mapPost.isKey(pick?.[0]) ? '직접 만든 지도를 받는 중입니다.' : ''}${camps ? ` 우리는 ${FACTIONS[camp()]?.name || ''}입니다.` : ''}${landWord(pick)} ${duelKind() === 'land' || many ? '지휘관을 고르고 기다리세요' : '잠시 기다리세요'}.`;
    if (page && host && !go.disabled) go.textContent = net.wants ? '친구를 기다리는 중' : kind === 'zombie' ? '방어 시작' : K.level ? '전투 시작' : '대전 시작';
    if (battle.online && battle.over && !panel.hidden) go.textContent = !p ? paired() ? '방장이나 친구가 나갔습니다' : `${coop() ? '친구' : '상대'}가 나갔습니다` : net.again === net.n ? '친구를 기다리는 중' : '한 번 더';
  }
  const levelWord = () => document.querySelector('input[name=level]:checked')?.closest('label').textContent.trim() || '';
  let folkShown = '';
  function showFolk(inside, host) { // who is in the room, and in a match of two against two who fights beside whom
    const box = $('duelfolk'), theirs = maker()?.pick?.[3], kind = !host && Object.hasOwn(DUEL_KINDS, theirs) ? theirs : duelKind(), K = DUEL_KINDS[kind], ids = inside ? net.order.filter(id => near(id)) : [], plan = host ? planned(kind) : maker()?.plan;
    const rows = !ids.length || !Array.isArray(plan) ? [] : K.seats === 4 ? [0, 1].map(t => [t ? '파랑 편' : '노랑 편', plan.filter((id, c) => id && K.place(c)[0] === t), t]) : [[K.pair || K.coop ? '함께' : '대전', plan.filter(id => id), 0]], out = ids.filter(id => !plan?.includes(id));
    if (out.length) rows.push(['기다림', out, 2]);
    $('duelturn').hidden = !(host && ids.length > 2 && !battle.online); $('duelturn').textContent = K.seats === 4 ? '편 다시 짜기' : '함께할 친구 바꾸기';
    const key = JSON.stringify(rows.map(([word, list]) => [word, list.map(nameFor)]));
    if (key === folkShown) return;
    folkShown = key; box.hidden = !rows.length; box.replaceChildren(...rows.map(([word, list, t]) => { const p = document.createElement('p'), b = document.createElement('b'); p.className = 'side' + t; b.textContent = word; p.append(b, ...list.map(id => { const s = document.createElement('span'); const name = nameFor(id); s.textContent = name + ((net.host ? id === net.id : net.peers.get(id)?.host) && name !== '방장' ? ' (방장)' : ''); return s; })); return p; }));
  }
  $('duelturn').addEventListener('click', () => { net.turned++; greet(); show(); });
  $('duelname').value = ownName; $('duelname').addEventListener('keydown', e => e.stopPropagation());
  $('duelname').addEventListener('input', () => { ownName = tidy($('duelname').value); try { localStorage.setItem(NAME, ownName); } catch { /* not kept */ } });
  wireKind().then(k => { const small = k && roomFor() < MOST; $('duelkind').querySelector('[value=duo]').closest('label').hidden = small; }); // an older relay lets fewer in
  setInterval(() => { if (chosen() || net) show(); }, 500);
  $('mode').addEventListener('change', () => { if (!chosen() && net) leave(); trouble = ''; show(); if (chosen()) wireKind().then(k => { if (!k && !net) { trouble = '이 주소에서는 온라인 대전을 할 수 없습니다. 온라인 서버가 있는 주소로 들어오세요.'; show(); } }); });
  const choice = { kind() { // another kind of match: its battlefield, title and cards, as when another mode is chosen
    $('mode').querySelector('input:checked').dispatchEvent(new Event('change', { bubbles: true }));
  } };
  $('duelkind').addEventListener('change', () => choice.kind());
  $('duelmake').addEventListener('click', () => enter(number(), true));
  const join = () => { const code = $('duelcode').value.replace(/\D/g, ''); if (code.length !== 6) { trouble = '방 번호는 숫자 여섯 자리입니다.'; show(); return; } enter(code, false); };
  $('dueljoin').addEventListener('click', join);
  $('duelcode').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') join(); });
  $('duelout').addEventListener('click', () => leave());
  $('duelshare').addEventListener('click', async () => {
    const at = new URL(location.href); at.searchParams.set('room', net.code); at.hash = '';
    const b = $('duelshare'), tell = text => { b.textContent = text; setTimeout(() => { b.textContent = '초대 주소 보내기'; }, 2500); };
    try { if (navigator.share && document.body.classList.contains('touch')) await navigator.share({ title: '픽셀 전쟁 대전', url: at.href }); else { await navigator.clipboard.writeText(at.href); tell('주소를 복사했습니다'); } }
    catch (e) { if (e.name !== 'AbortError') tell(at.href); }
  });

  // the buttons that other files use too: these come first and keep the click to themselves in an online match
  const first = (id, f) => document.addEventListener('click', e => { if (e.target.closest?.('#' + id) && f() !== false) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  first('go', () => {
    if (battle.online && !battle.over) return false; // back into the match
    if (battle.online) { if (here()) { net.again = net.n; if (net.host) net.wants = true; greet(); if (net.host && ready()) newMatch(); } show(); return true; }
    if (!chosen()) return false;
    if (net?.host && here() && enough()) { net.again = net.n; net.wants = true; if (ready()) newMatch(); show(); }
    return true;
  });
  first('help', () => { // the menu does not stop the battle
    if (!battle.online) return false;
    if (battle.over || !panel.hidden) return true;
    drop(); asking(false);
    $('title').textContent = coop() ? '방어 메뉴' : paired() && robots[1] ? '전투 메뉴' : '대전 메뉴'; $('story').textContent = coop() ? `메뉴를 열어도 전투는 계속됩니다. ${missionStory()}` : `메뉴를 열어도 전투는 계속됩니다. 지금 점수는 아군 ${Math.ceil(score[me])}, 적 ${Math.ceil(score[1 - me])}입니다.`;
    go.textContent = '돌아가기'; panel.hidden = false; go.focus({ preventScroll: true });
    return true;
  });
  first('tohome', () => { if (!battle.online) return false; leave(); pages.show('home'); return true; });
  first('prev', () => { if (chosen() && net && !battle.online && pages.now() === 'setup') leave(); return false; });
  const asking = on => { $('duelsure').hidden = !on; $('duelquit').hidden = on; };
  $('duelquit').addEventListener('click', () => { asking(true); $('duelstay').focus({ preventScroll: true }); });
  $('duelalone').addEventListener('click', () => { if (battle.over) return; if (coop()) alone(); else if (paired() && !cutOff()) { for (const id of crew()) if (!near(id)) strike(id); clearWait(); go.click(); } });
  $('duelstay').addEventListener('click', () => asking(false));
  $('duelyes').addEventListener('click', () => { asking(false); net.quit = net.n; greet(); finish(false); clearWait(); });

  addEventListener('battlefieldready', () => { // by an invitation, or back after the page was loaded again
    let back = null;
    try { back = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* none */ }
    const invited = new URLSearchParams(location.search).get('room');
    if (back && !(Date.now() - back.at < 36e5 && /^\d{6}$/.test(back.code))) back = null;
    if (back && /^\d{6}$/.test(invited || '') && (back.by ?? back.code) !== invited) back = null; // a new invitation, opened in the same tab
    if (!back && !/^\d{6}$/.test(invited || '')) return;
    const input = $('mode').querySelector('[value=online]');
    input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); pages.show('setup');
    if (back) enter(back.code, !!back.host, back); else enter(invited, false);
  });
}
