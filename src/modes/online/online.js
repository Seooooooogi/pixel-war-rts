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
const meeting = {}; // what these parts share: online.js, onlinematch.js, onlinepages.js
{
  Object.assign(meeting, { planned, tick, enter, leave, side, greet, leads, strike, mend });
  const KEY = 'pixelwar-duel', GREET = 400, GONE = 5000, panel = $('panel'), go = $('go'); meeting.KEY = KEY; meeting.GREET = GREET; meeting.panel = panel; meeting.go = go;
  // The room this page is in: { code, host, id, wire, peers, order, match, ... }. host: this page made it. peers: what everybody else said last, by id. net.peer: the
  // other one of two. order: ids as they came, kept by the one who made it. match.ids: who plays, by number; the number is what lockstep.js knows a player by
  meeting.net = null;
  meeting.trouble = '';     // why there is no room
  meeting.moving = null;    // a battlefield on its way, out or in
  const chosen = () => $('mode').querySelector('[value=online]').checked, number = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000); meeting.chosen = chosen; meeting.number = number;
  const live = () => !!(duel && !duel.done && battle.online), clear = () => { duel = null; meeting.moving = null; }; meeting.live = live; meeting.clear = clear;
  // the factions (faction.js, from step17) belong to sides: the one who made the room picks for his, the first on the other side for that one, never the same; without that file all of this does nothing
  const camps = typeof FACTIONS === 'object', camp = () => camps && typeof sidePicked === 'function' ? sidePicked() : null; meeting.camps = camps; meeting.camp = camp;
  const NAME = 'pixelwar-name', MOST = 4, tidy = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 8) : ''; meeting.NAME = NAME; meeting.MOST = MOST; meeting.tidy = tidy;
  meeting.ownName = ''; try { meeting.ownName = tidy(localStorage.getItem(NAME)); } catch { /* private window */ }
  const nameFor = id => id === meeting.net?.id ? '나' : tidy(meeting.net?.peers.get(id)?.name) || (meeting.net?.peers.get(id)?.host ? '방장' : `친구 ${numberIn(id)}`); meeting.nameFor = nameFor;
  function numberIn(id) { // for somebody without a name: the place he came in at, which stays his
    if (!meeting.net) return 1;
    if (!meeting.net.nth.has(id)) { const taken = new Set(meeting.net.nth.values()); let k = Math.max(1, meeting.net.order.indexOf(id)); while (taken.has(k)) k++; meeting.net.nth.set(id, k); }
    return meeting.net.nth.get(id);
  }
  friendName = () => { const own = numberOf(meeting.net?.id), K = DUEL_KINDS[meeting.net?.match?.kind]; return paired() && own >= 0 ? nameFor(meeting.net.match.ids.find((id, c) => id && c !== own && K.place(c)[0] === K.place(own)[0])) : '친구'; };
  const roomFor = () => Math.min(MOST, openWire.most - 1); meeting.roomFor = roomFor; // one place stays free for somebody whose old line still hangs in the relay
  const say_ = m => meeting.net?.wire?.say({ ...m, id: meeting.net.id }); meeting.say_ = say_;
  const near = (id, gap = GONE) => id === meeting.net.id || meeting.net.peers.has(id) && performance.now() - meeting.net.peers.get(id).at < gap; meeting.near = near;
  const maker = () => [...meeting.net?.peers.values() || []].find(p => p.host) || null; meeting.maker = maker;
  function friend() { // the other one of two: in a match the one who plays it, otherwise who would
    if (!meeting.net.host) return maker();
    const playing = battle.online && meeting.net.match?.ids.find(id => id && id !== meeting.net.id), next = planned('land').find(id => id && id !== meeting.net.id);
    return (battle.over && !near(playing) ? meeting.net.peers.get(next) : meeting.net.peers.get(playing) || (!playing ? meeting.net.peers.get(next) : null)) || null;
  }
  function planned(kind) { // on the page that made the room: who would play the next match, by number
    const list = meeting.net.order.filter(id => near(id)), many = seatsOf(kind); while (list.length < many) list.push(null);
    const at = 1 + meeting.net.turned % Math.max(1, (many > 2 ? many : list.length) - 1), rest = list.filter((id, k) => k && k !== at);
    if (many === 2) return [list[0], list[at] || null];
    const last = meeting.net.match, flip = last?.kind === kind && last.ids.indexOf(meeting.net.id) % 2 === 0;
    return flip ? [rest[0], list[0], rest[1], list[at]] : [list[0], rest[0], list[at], rest[1]];
  }
  const planGood = (kind, ids) => { const K = DUEL_KINDS[kind], some = ids.filter(id => id).length; return some >= (K.least || 2) && (!K.pair || K.seats < 4 || [0, 1].every(t => ids.some((id, c) => id && K.place(c)[0] === t))); };
  const numberOf = id => meeting.net?.match ? meeting.net.match.ids.indexOf(id) : -1; meeting.numberOf = numberOf;
  const crew = () => (meeting.net.match?.ids || []).filter(id => id && id !== meeting.net.id && !meeting.net.out.has(id)); meeting.crew = crew; // the others who still play this match
  const sameSide = (kind, ids, a, b) => { const K = DUEL_KINDS[kind], x = ids.indexOf(a), y = ids.indexOf(b); return !!(K.coop || K.pair && x >= 0 && y >= 0 && K.place(x)[0] === K.place(y)[0]); };
  const rival = (kind, ids, id) => ids.find(other => other && !sameSide(kind, ids, id, other) && other !== id); meeting.rival = rival; // the first on the other side: his choice counts for it. None where nobody plays that side
  const foeCamp = (own, theirs) => Object.hasOwn(FACTIONS, theirs) && theirs !== own ? theirs : otherSide(own); meeting.foeCamp = foeCamp; // the one who made the room keeps his, whoever has the same gets its usual enemy
  function followCamp(p) { // on a page that joined
    if (!camps || !Object.hasOwn(FACTIONS, p.camp)) return;
    const kind = p.pick?.[3]; if (!Object.hasOwn(DUEL_KINDS, kind) || !Array.isArray(p.plan)) return;
    const first = rival(kind, p.plan, p.id), want = sameSide(kind, p.plan, p.id, meeting.net.id) ? p.camp : foeCamp(p.camp, first === meeting.net.id || !first ? camp() : meeting.net.peers.get(first)?.camp);
    if (camp() === want) return;
    const input = document.querySelector(`#sidepick [value=${want}]`);
    if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  const goodGround = (kind, key) => typeof kind === 'string' && Object.hasOwn(DUEL_KINDS, kind) && DUEL_KINDS[kind].fits(key); meeting.goodGround = goodGround;
  function followKind(pick) { // on the page that joined: what the other one has chosen, so that the battlefield is drawn before the start
    if (!Array.isArray(pick) || !goodGround(pick[3], pick[0]) || go.disabled) return;
    const [key, , , kind, level] = pick, input = Number.isInteger(level) && document.querySelector(`input[name=level][value="${level}"]`);
    if (DUEL_KINDS[kind].level && input) input.checked = true; // for the record shown, and for going on alone
    if (duelKind() === kind && (!DUEL_KINDS[kind].ground || mapKey() === key)) return;
    tick(kind, key); meeting.choice.kind();
  }
  function tick(kind, key) { $('duelkind').querySelector(`[value=${kind}]`).checked = true; DUEL_KINDS[kind].follow?.(key); }
  // both pages must run the same rules and reckon alike
  const stamp = saveSum([saveStamp(), JSON.stringify([UNITS, WEAPONS, MATCH, RULES, VET, SUPPORT, FORT, BOSSES, HQ, DUEL, SHIPS, NAVY, DECK_GUNS, FLEETS, LANDING, WINGS, ZOMBIE, POSTWORK, DEAD, HAUNT, SURGE, PACT, BOUGHT, GUNS, PITS, TROOPS, STUDY, KIT, COOP, PAIR, GRAVE_MAPS.map(m => [m.key, m.first, m.second, m.rate, m.pay, m.grow, String(m.march), String(m.shut), m.stream, m.pierce, m.burn, m.eases, m.core, m.lines, m.crowd, m.press, m.ebbs, m.late, m.deal, m.frail, m.mix, m.toll, m.prize, m.bodies, m.post, m.gates, m.pads, m.graves, m.shores, m.track, m.bosses, m.bases]), Object.entries(SEAS).map(([k, m]) => [k, m.points, m.bases, m.rigs, m.forts, m.mines]), camps && FACTIONS, FORGE, LANDRULE, Object.entries(LANDLAW).map(([k, g]) => [k, g.rule]), MAPS.filter(m => !m.custom).map(m => [m.name, m.points, m.bases, m.lift ? [[0, 0], [3, 7], [-9, 4], [1, 19], [-13, -11]].map(q => m.lift(...q)) : 0]), FRONT]), [step, goAshore, restOf, shipDent, stepSquad, stepMan, stepTank, burst, fire, forge.chart, forge.put, stepShip, stepSea, rip, salvo, launchFan, stepDead, stepTiger, stepGun, forkShot, stepPits, raiseGun, openPit, mightAt, stepUndead, studyPrice, buyStudy, raiseKit, stepSurge, stepPact, fundOrder, buyCharge, takePact, workPost, whyNotPost, postPrice, barred, hurtGate, hurtBunker, openGraves, gateAhead, roadIn, decide, spawnDead, aimOf, windowAim].join(), JSON.stringify(TERRAIN.window), [.3, 1.7, 2.9, 40.1].map(v => [Math.sin(v), Math.atan2(v, 2), Math.exp(v), Math.log(v), Math.pow(v, 1 / 6)])].join()); meeting.stamp = stamp;

  /* ---------- the room ---------- */
  async function enter(code, host, back = null) {
    if (meeting.net) leave();
    meeting.trouble = '연결하는 중입니다'; meeting.show();
    const id = back?.id || number() + number(), mine = meeting.net = { code, host, id, n: 0, up: 0, again: 0, quit: 0, need: 0, peers: new Map(), order: [id], turned: 0, out: new Set(), nth: new Map(), wire: null, match: null, back: !!back, since: performance.now(), greeted: 0, lostAt: 0, get peer() { return friend(); } };
    try {
      const wire = await openWire(code, m => { if (meeting.net === mine) hearPeer(m); });
      if (meeting.net !== mine) { wire.close(); return; }
      meeting.net.wire = wire; meeting.trouble = '';
      try { sessionStorage.setItem(KEY, JSON.stringify({ code, host, id, at: Date.now(), by: new URLSearchParams(location.search).get('room') })); } catch { /* a reload will not find back */ }
      greet();
    } catch (e) { if (meeting.net === mine) meeting.net = null; meeting.trouble = e.message; }
    meeting.show();
  }
  function leave(text = '') { // out of the room, wherever it stands
    const old = meeting.net; meeting.net = null; meeting.trouble = text;
    if (old?.wire) { for (const wait of [0, 150]) setTimeout(() => old.wire.say({ k: 'bye', id: old.id }), wait); setTimeout(() => old.wire.close(), 400); }
    try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ }
    const was = battle.online; clear(); side(0); seat = 0; robots = [false, true];
    if (was) { matchSave.toStart(); matchSave.read(); }
    if (halted) meeting.plainHalt(false); // given up during a pause: the next battle must not start in it
    if (chart.lent) meeting.onMap(+document.querySelector('#maps input:checked')?.value || 0, () => {}); // the friend's map goes with the friend
    meeting.show();
  }
  function side(t) { if (me !== t) { me = t; makePanels(); } document.body.classList.toggle('guest', t === 1); }
  const cutOff = () => meeting.net.wire?.state() !== 'open' || crew().length > 1 && !crew().some(id => near(id)); meeting.cutOff = cutOff;
  const able = () => battle.online && battle.online === meeting.net.n && !battle.over && duel ? meeting.moving?.out ? meeting.moving.epoch : duel.epoch : -1; meeting.able = able; // how new the battlefield is that this page has; -1: none
  function greet() {
    const s = skyPick, key = maker()?.pick?.[0];
    meeting.net.greeted = performance.now();
    say_({ k: 'l', host: meeting.net.host, name: meeting.ownName, v: stamp, boss: bossPicked(), camp: camp(), pick: meeting.net.host ? [mapKey(), s.night, s.fall, duelKind(), levelNow(), landWish()] : null, plan: meeting.net.host ? planned(duelKind()) : null, room: meeting.net.host ? meeting.net.order.filter(id => near(id)) : null, has: mapPost.find(key) ? key : null, n: meeting.net.n, up: meeting.net.up, again: meeting.net.again, quit: meeting.net.quit, out: [...meeting.net.out], need: meeting.net.need, live: live() || meeting.moving ? meeting.net.n : 0, able: able(), over: battle.online && battle.over ? battle.online : 0, match: meeting.net.match });
  }
  function hearPeer(m) {
    if (m.k === 'l') return hearRoom(m);
    const p = meeting.net.peers.get(m.id);
    if (!p) return;
    p.at = performance.now();
    if (m.k === 'o') { if (meeting.moving?.out && m.e === meeting.moving.epoch && m.f === meeting.moving.from) meeting.arrived(m.id); hearTurns(m); }
    else if (m.k === 's') meeting.hearPiece(m);
    else if (m.k === 'mw' || m.k === 'mp') { if (mapPost.hear(m, say_)) { greet(); meeting.show(); } } // a drawn map, asked for or arriving
    else if (m.k === 'miss') { if (meeting.moving?.out && m.e === meeting.moving.epoch && m.f === meeting.moving.from && Array.isArray(m.i)) { meeting.moving.at = performance.now(); meeting.moving.todo = [...new Set([...meeting.moving.todo, ...m.i.filter(i => meeting.moving.list[i] !== undefined)])]; } }
    else if (m.k === 'bye') { strike(m.id); if (!meeting.net) return; meeting.net.peers.delete(m.id); meeting.net.order = meeting.net.order.filter(id => id !== m.id); meeting.clearWait(); meeting.show(); }
  }
  // which of those who still play sends the battlefield to the others when somebody needs it: the one with the newest, and of several the first
  function leads() {
    const mine = able(), c = numberOf(meeting.net.id);
    return mine >= 0 && c >= 0 && crew().every(id => { const p = meeting.net.peers.get(id), his = p && near(id) ? p.able ?? -1 : -1; return his < mine || his === mine && c < numberOf(id); });
  }
  function strike(id) { // somebody has left the match for good
    if (!battle.online || battle.over || !meeting.net.match || id === meeting.net.id || !meeting.net.match.ids.includes(id) || meeting.net.out.has(id)) return;
    if (!DUEL_KINDS[meeting.net.match.kind].pair) { meeting.finish(true); return; }
    const { place } = DUEL_KINDS[meeting.net.match.kind], name = nameFor(id), [t] = place(numberOf(id));
    meeting.net.out.add(id); greet();
    if (meeting.net.match.ids.every((q, c) => !q || place(c)[0] !== t || meeting.net.out.has(q))) { meeting.finish(t !== me); return; } // nobody left on that side
    say(`${josa(name, '이', '가')} 나갔습니다. ${t === me ? '분대와 자원을 넘겨받습니다' : '팀원이 모두 넘겨받습니다'}`);
    if (meeting.moving?.out) meeting.arrived(id); else if (meeting.moving?.sender === id) { meeting.moving = null; meeting.ask(meeting.net.n); }
  }
  function hearRoom(m) {
    if (typeof m.id !== 'string' || m.id === meeting.net.id) return;
    const old = m.host && maker();
    if (m.host && meeting.net.host) { meeting.net.clash = !meeting.net.peers.size; meeting.show(); return; } // two that made a room
    if (old && old.id !== m.id) { if (near(old.id)) return; meeting.net.peers.delete(old.id); } // there is one already
    if (!m.host && !meeting.net.peers.has(m.id) && meeting.net.order.length >= roomFor() && meeting.net.order.filter(id => near(id)).length >= roomFor()) return; // the room is full
    const p = { ...m, at: performance.now() }, n = meeting.net.n; meeting.net.peers.set(m.id, p); meeting.net.clash = !meeting.net.host && !maker();
    if (meeting.net.host) { if (!meeting.net.order.includes(m.id)) meeting.net.order = [...meeting.net.order.filter(id => near(id, 2e4) || meeting.net.match?.ids.includes(id)), m.id]; }
    else if (m.host && Array.isArray(m.room)) {
      meeting.net.order = m.room.filter(id => typeof id === 'string').slice(0, MOST);
      if (meeting.net.order.length >= roomFor() && !meeting.net.order.includes(meeting.net.id) && !battle.online && performance.now() - meeting.net.since > 3000) { leave('방이 가득 찼습니다.'); return; }
    }
    if (p.v !== stamp) { meeting.show(); return; }
    if (!meeting.net.host && p.host && !battle.online) { followCamp(p); followKind(p.pick); }
    if (n && p.n === n && Array.isArray(p.out) && !meeting.net.out.has(p.id)) { if (p.out.includes(meeting.net.id) && !battle.over && battle.online) { meeting.net.quit = n; say('기다리는 시간이 길어 전투에서 빠졌습니다'); meeting.finish(false); } else for (const id of p.out) if (battle.online) strike(id); else if (numberOf(id) >= 0 && id !== meeting.net.id) meeting.net.out.add(id); if (!meeting.net) return; }
    if (n && p.quit === n) { strike(p.id); if (!meeting.net) return; } // gone on alone
    const lack = [p.match?.map, p.pick?.[0]].find(k => mapPost.isKey(k) && !mapPost.find(k)); // a drawn map only the friend has
    if (lack) { mapPost.want(lack, say_); if (lack === p.match?.map) { meeting.show(); return; } } // nothing can be decided about a match without its battlefield
    const offer = validMatch(p.match) && !p.need && p.quit !== p.match.n ? p.match : null;
    if (offer && !offer.ids.includes(meeting.net.id)) { if (p.host && offer.n > n && (!battle.online || battle.over)) { meeting.net.again = !battle.online || meeting.net.again === n ? offer.n : 0; meeting.net.n = offer.n; meeting.net.out = new Set(); meeting.net.back = false; } } // others play; this page is there for the next one
    else if (offer && offer.n > n && (meeting.net.host ? meeting.net.back : true)) { // there is a match this page does not have
      if (p.over === offer.n || p.again === offer.n) { meeting.net.n = meeting.net.again = offer.n; meeting.net.match = offer; meeting.net.back = false; }
      else if (Array.isArray(p.out) && p.out.includes(meeting.net.id)) { meeting.net.n = meeting.net.again = offer.n; meeting.net.back = false; } // the others have gone on without it
      else if (p.live === offer.n) meeting.ask(offer.n, offer); else if (!meeting.net.host) meeting.prepare(offer); else meeting.net.back = false;
    } else if (!offer && performance.now() - meeting.net.since > 3000) meeting.net.back = false;
    if (meeting.net.need && p.over === meeting.net.need && p.quit !== meeting.net.need) { meeting.net.again = meeting.net.need; meeting.net.need = 0; } // it ended meanwhile
    if (p.need === n && n && !meeting.moving && !battle.over && leads()) meeting.hand();
    if (p.need === n && n && meeting.moving?.out && meeting.moving.wait.has(p.id) && meeting.moving.list.length && !meeting.moving.todo.length && performance.now() - meeting.moving.at > 300) meeting.moving.todo = [0]; // it came after everything was sent: with one piece it can ask for the others
    start();
    if (meeting.net.host && meeting.net.wants && ready()) meeting.newMatch();
    meeting.show();
  }
  function start() { // everybody has drawn the battlefield
    const n = meeting.net.n;
    if (meeting.net.up && meeting.net.up === n && !duel && !meeting.net.need && !meeting.moving && battle.online === n && !battle.over && crew().every(id => meeting.net.peers.get(id)?.up === n)) meeting.begin(n * 1000);
  }
  function mend() { // several times a second: what has to go on without a word from anybody
    start();
    if (meeting.net.need && able() < 0 && crew().every(id => !near(id) || !((meeting.net.peers.get(id).able ?? -1) >= 0))) { // nobody has the battlefield any more
      meeting.net.lostAt ||= performance.now();
      if (performance.now() - meeting.net.lostAt > 3500 && crew().some(id => near(id))) { meeting.moving = null; meeting.net.match = null; meeting.net.need = meeting.net.n = meeting.net.up = meeting.net.again = 0; if (battle.online) { matchSave.toStart(); pages.show('setup'); } meeting.show(); }
    } else meeting.net.lostAt = 0;
    if (!paired() || meeting.moving || !live() || !meeting.net.out.size || !leads()) return;
    const left = [...meeting.net.out].map(numberOf).filter(c => battle.pair.chairs[c]);
    if (left.length) { atRest(() => left.forEach(leavePair)); meeting.hand(); } // what was his goes to his partner, and everybody goes on from there
  }
  const validMatch = m => m && Number.isInteger(m.n) && m.n > 0 && goodGround(m.kind, m.map) && Number.isInteger(m.seed) && (m.side === 0 || m.side === 1) && Array.isArray(m.boss) && Object.hasOwn(SKY, m.fall) && Number.isInteger(m.level) && !!document.querySelector(`input[name=level][value="${m.level}"]`)
    && Array.isArray(m.camps) && m.camps.length === 2 && m.camps.every(c => camps ? Object.hasOwn(FACTIONS, c) : c === null) && (!camps || m.camps[0] !== m.camps[1]) && Array.isArray(m.ids) && m.ids.length === seatsOf(m.kind) && m.ids.every(id => id === null || typeof id === 'string') && planGood(m.kind, m.ids); meeting.validMatch = validMatch;
  const here = () => !!meeting.net?.peer && performance.now() - meeting.net.peer.at < GONE; meeting.here = here;
  const awaited = () => planned(duelKind()).filter(id => id && id !== meeting.net.id).map(id => meeting.net.peers.get(id)); meeting.awaited = awaited; // on the page that made the room: with whom the next match would be
  const sending = () => mapPost.isKey(mapKey()) && awaited().some(p => p.has !== mapKey()); meeting.sending = sending; // somebody does not have the drawn map yet
  const enough = () => planGood(duelKind(), planned(duelKind())); meeting.enough = enough;
  const ready = () => enough() && !sending() && awaited().every(p => p.v === stamp && !p.need && p.again === meeting.net.n); meeting.ready = ready; // they have seen the last result, or there was none
}
