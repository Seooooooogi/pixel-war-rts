// A match against a friend: the room, the invitation, the start, coming back after a lost line or a reloaded page, and the end.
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
const DUEL_KINDS = {
  land: { word: '지상전', fits: key => Number.isInteger(key) ? !!MAPS[key] && !MAPS[key].custom : mapPost.isKey(key) && !!mapPost.find(key), begin(match) {
    newBattle(1); mapCells(); prepareNav(); beginBoss(...match.boss.map((b, t) => BOSSES[b] && (!BOSSES[b].side || BOSSES[b].side === sideOf(t)) ? b : null));
    battle.record = { mode: 'online', name: '온라인 대전', rates: false };
  } },
  naval: { word: '해상전', fits: key => typeof key === 'string' && Object.hasOwn(SEAS, key) && !SEAS[key].beach, begin() {
    newBattle(1); mapCells(); prepareNav(); sea(); if (chart.floe) freshIce();
    battle.record = { mode: 'online', name: `온라인 해상전: ${chart.name}`, rates: false, note: '' };
  }, ground: () => seaPicked().beach ? STRAIT : seaPicked(), follow(key) { const input = $('seas').querySelector(`[value="${key}"]`); if (input) input.checked = true; } },
  zombie: { word: '좀비 협동', coop: true, fits: key => typeof key === 'string' && mapOf(key)?.only === 'zombie', begin(match) { // coop.js: both on one side, so nothing is evened out and nobody changes sides
    newBattle(match.level); mapCells(); prepareNav(); beginCoop(match.level);
  }, ground: () => yardPicked(), follow(key) { const input = $('yards').querySelector(`[value="${key}"]`); if (input) input.checked = true; } },
};
const levelNow = () => +document.querySelector('input[name=level]:checked').value;
const duelKind = () => $('duelkind').querySelector('input:checked').value; // the kind chosen on this page
{
  const KEY = 'pixelwar-duel', GREET = 400, GONE = 5000, panel = $('panel'), go = $('go');
  let net = null;       // the room this page is in: { code, host, id, wire, peer, ... }
  let trouble = '';     // why there is no room
  let moving = null;    // a battlefield on its way, out or in
  const chosen = () => $('mode').querySelector('[value=online]').checked, number = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
  const live = () => !!(duel && !duel.done && battle.online), clear = () => { duel = null; moving = null; };
  // the factions (faction.js, from step17): each picks his own; when both pick the same, the one who joined gets its usual enemy; without that file all of this does nothing
  const camps = typeof FACTIONS === 'object', camp = () => camps && typeof sidePicked === 'function' ? sidePicked() : null;
  function followCamp(theirs) { // on the page that joined
    if (!camps || !Object.hasOwn(FACTIONS, theirs) || camp() !== theirs) return;
    const input = document.querySelector(`#sidepick [value=${otherSide(theirs)}]`);
    if (input) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  const goodGround = (kind, key) => typeof kind === 'string' && Object.hasOwn(DUEL_KINDS, kind) && DUEL_KINDS[kind].fits(key);
  function followKind(pick) { // on the page that joined: what the other one has chosen, so that the battlefield is drawn before the start
    if (!Array.isArray(pick) || !goodGround(pick[3], pick[0]) || go.disabled) return;
    const [key, , , kind, level] = pick, input = [0, 1, 2].includes(level) && document.querySelector(`input[name=level][value="${level}"]`);
    if (kind === 'zombie' && input) input.checked = true; // for the record shown, and for going on alone
    if (duelKind() === kind && (kind === 'land' || mapKey() === key)) return;
    tick(kind, key); choice.kind();
  }
  function tick(kind, key) { $('duelkind').querySelector(`[value=${kind}]`).checked = true; DUEL_KINDS[kind].follow?.(key); }
  // both pages must run the same rules and reckon alike
  const stamp = saveSum([saveStamp(), JSON.stringify([UNITS, WEAPONS, MATCH, RULES, SUPPORT, FORT, BOSSES, HQ, DUEL, SHIPS, NAVY, DECK_GUNS, LANDING, WINGS, ZOMBIE, DEAD, HAUNT, GUNS, TROOPS, COOP, GRAVE_MAPS.map(m => [m.key, m.first, m.second, m.rate, m.pay, m.grow, m.post, m.gates, m.pads, m.graves, m.shores, m.track, m.bosses, m.bases]), Object.entries(SEAS).map(([k, m]) => [k, m.points, m.bases, m.rigs, m.forts, m.mines]), camps && FACTIONS, FORGE, MAPS.filter(m => !m.custom).map(m => [m.name, m.points, m.bases, m.lift ? [[0, 0], [3, 7], [-9, 4], [1, 19], [-13, -11]].map(q => m.lift(...q)) : 0]), FRONT]), [step, goAshore, restOf, shipDent, stepSquad, stepMan, stepTank, burst, fire, forge.chart, forge.put, stepShip, stepSea, rip, salvo, launchFan, stepDead, stepTiger, stepGun, stepUndead, decide, spawnDead].join(), [.3, 1.7, 2.9, 40.1].map(v => [Math.sin(v), Math.atan2(v, 2), Math.exp(v), Math.log(v), Math.pow(v, 1 / 6)])].join());

  /* ---------- the room ---------- */
  async function enter(code, host, back = null) {
    if (net) leave();
    trouble = '연결하는 중입니다'; show();
    const id = back?.id || number() + number(), mine = net = { code, host, id, n: 0, up: 0, again: 0, quit: 0, need: 0, peer: null, wire: null, match: null, back: !!back, since: performance.now(), greeted: 0 };
    try {
      const wire = await openWire(code, m => { if (net === mine) hearPeer(m); });
      if (net !== mine) { wire.close(); return; }
      net.wire = wire; trouble = '';
      try { sessionStorage.setItem(KEY, JSON.stringify({ code, host, id, at: Date.now() })); } catch { /* a reload will not find back */ }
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
  function greet() {
    const s = skyPick;
    net.greeted = performance.now();
    net.wire?.say({ k: 'l', id: net.id, host: net.host, v: stamp, boss: bossPicked(), camp: camp(), pick: net.host ? [mapKey(), s.night, s.fall, duelKind(), levelNow(), landWish()] : null, has: mapPost.find(net.peer?.pick?.[0]) ? net.peer.pick[0] : null, up: net.up, again: net.again, quit: net.quit, need: net.need, live: live() || moving ? net.n : 0, over: battle.online && battle.over ? net.n : 0, match: net.match });
  }
  function hearPeer(m) {
    if (m.k === 'l') return hearRoom(m);
    if (!net.peer) return;
    net.peer.at = performance.now();
    if (m.k === 'o') { if (moving?.out && m.e === moving.epoch) arrived(); hearTurns(m); }
    else if (m.k === 's') hearPiece(m);
    else if (m.k === 'mw' || m.k === 'mp') { if (mapPost.hear(m, m => net.wire?.say(m))) { greet(); show(); } } // a drawn map, asked for or arriving
    else if (m.k === 'miss') { if (moving?.out && m.e === moving.epoch && Array.isArray(m.i)) { moving.at = performance.now(); moving.todo = [...new Set([...moving.todo, ...m.i.filter(i => moving.list[i] !== undefined)])]; } }
    else if (m.k === 'bye' && m.id === net.peer.id) { net.peer = null; finish(true); clearWait(); show(); }
  }
  function hearRoom(m) {
    if (typeof m.id !== 'string' || m.id === net.id) return;
    if (m.host === net.host) { if (!net.peer) { net.clash = true; show(); } return; } // two that made, or two that joined
    if (net.peer && net.peer.id !== m.id) { if (performance.now() - net.peer.at < GONE) return; } // the seat is taken
    const p = net.peer = { ...m, at: performance.now() }, n = net.n; net.clash = false;
    if (p.v !== stamp) { show(); return; }
    if (!net.host && !battle.online) { followCamp(p.camp); followKind(p.pick); }
    if (n && p.quit === n) { finish(true); if (!net) return; } // gone on alone
    const lack = [p.match?.map, p.pick?.[0]].find(k => mapPost.isKey(k) && !mapPost.find(k)); // a drawn map only the friend has
    if (lack) { mapPost.want(lack, m => net.wire?.say(m)); if (lack === p.match?.map) { show(); return; } } // nothing can be decided about a match without its battlefield
    const offer = validMatch(p.match) && !p.need ? p.match : null;
    if (offer && (net.host ? net.back : offer.n > n)) { // there is a match this page does not have
      if (p.over === offer.n) { net.n = net.again = offer.n; net.match = offer; net.back = false; } else if (p.live === offer.n) ask(offer.n, offer); else if (!net.host) prepare(offer); else net.back = false;
    } else if (!offer) net.back = false;
    if (net.need && p.over === net.need) { net.again = net.need; net.need = 0; } // it ended meanwhile
    else if (net.need && !p.up) { moving = null; net.match = null; net.need = net.n = net.up = net.again = 0; if (battle.online) { matchSave.toStart(); pages.show('setup'); } } // nobody has the battlefield any more
    if (live() && p.need === net.n && !moving) hand();
    if (net.up && net.up === net.n && p.up === net.n && !duel && !net.need && !moving && battle.online === net.n && !battle.over) begin(net.n * 1000);
    if (net.host && net.wants && ready()) newMatch();
    show();
  }
  const validMatch = m => m && Number.isInteger(m.n) && m.n > 0 && goodGround(m.kind, m.map) && Number.isInteger(m.seed) && (m.side === 0 || m.side === 1) && (!camps || Array.isArray(m.camps) && m.camps.every(k => Object.hasOwn(FACTIONS, k)) && m.camps[0] !== m.camps[1]) && Array.isArray(m.boss) && Object.hasOwn(SKY, m.fall) && (!DUEL_KINDS[m.kind].coop || [0, 1, 2].includes(m.level));
  const here = () => !!net?.peer && performance.now() - net.peer.at < GONE;
  const sending = () => mapPost.isKey(mapKey()) && net.peer?.has !== mapKey(); // the friend does not have the drawn map yet
  const ready = () => here() && net.peer.v === stamp && !sending() && !net.peer.need && net.peer.again === net.n; // the friend has seen the last result, or there was none

  /* ---------- a match ---------- */
  function newMatch() { // on the page that made the room
    if (!goodGround(duelKind(), mapKey())) return; // the battlefield is still being drawn
    net.wants = false;
    const last = net.match, side = DUEL_KINDS[duelKind()].coop ? 0 : landSide() ?? (last ? 1 - last.side : Math.random() < .5 ? 0 : 1), own = bossPicked(), foe = BOSSES[net.peer.boss] ? net.peer.boss : null;
    const flag = camp(), friend = net.peer.camp, two = flag && [flag, Object.hasOwn(FACTIONS, friend) && friend !== flag ? friend : otherSide(flag)];
    prepare(net.match = { n: net.n + 1, camps: two && (side ? [two[1], two[0]] : two), // of side 0 and side 1
      kind: duelKind(), level: levelNow(), map: mapKey(), night: skyPick.night, fall: skyPick.fall, seed: +number(), side, boss: side ? [foe, own] : [own, foe] });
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
    clear(); net.n = match.n; net.match = match; net.up = net.need = 0; net.again = 0; net.quit = 0; net.back = false;
    onMap(match.map, () => {
      if (net !== mine || net.n !== match.n) return;
      stage(match, () => {
        diceAt = match.seed | 0; if (camps) beginSides(...match.camps); DUEL_KINDS[match.kind].begin(match);
        Object.assign(battle, { online: match.n, styleTold: true }, DUEL_KINDS[match.kind].coop ? {} : { aim: [1, 1], pay: [1, 1], style: ['plain', 'plain'] });
        air(); support(); airdrop(); fort(); flames(); // made when first asked for, and the two screens ask at different times
      });
      net.up = match.n; greet(); show();
      say(DUEL_KINDS[match.kind].coop ? '함께 지키세요. 노랑이 내 분대, 초록이 친구 분대입니다' : landHello() || `친구와 ${DUEL_KINDS[match.kind].word}. 우리는 ${me ? '파랑' : '노랑'} 깃발${camps ? ', ' + factionOf(me).name : ''}입니다`);
    });
  }
  function stage(match, fill) { // everything around the battlefield; fill() makes the battle itself
    const picks = [...picked].map(s => s.id), kept = skyPick;
    if (DUEL_KINDS[match.kind].coop) document.querySelector(`input[name=level][value="${match.level}"]`).checked = true;
    tick(match.kind, match.map); // the cards say so too: after a reload the rematch is made from them
    const two = DUEL_KINDS[match.kind].coop; side(two || net.host ? match.side : 1 - match.side); seat = two && !net.host ? 1 : 0; takePurse(0); robots = [false, false];
    if (halted) plainHalt(false);
    drop(); before.clear(); picked.clear();
    try { skyPick = { night: !!match.night, fall: match.fall }; withDice(true, fill); } finally { skyPick = kept; }
    takePurse(seat);
    fresh = false; lead = Math.sign(starsOf(me) - starsOf(1 - me)); warned = score[me] < 50 ? 2 : score[me] < 100 ? 1 : 0;
    for (const s of mine()) before.set(s, mood(s));
    if (battle.time) for (const s of mine()) { if (picks.includes(s.id)) picked.add(s); } else pick([mine()[0]]);
    if (!picks.length || !battle.time) { const s = mine()[0]; focusOn(s || { x: BASES[me][0], y: BASES[me][1] }); }
    $('next').hidden = true; go.classList.remove('second'); $('levels').hidden = true; panel.hidden = true; running = true;
  }
  function begin(epoch, stopped = false) {
    beginDuel({ epoch, say: m => net?.wire?.say(m), onHalt: haltCame, onSplit: () => { if (net.host) hand(); else ask(net.n); } });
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
  setHalted = on => { if (live()) duelOrder('halt', on ? 1 : 0); else if (!battle.online) plainHalt(on); };
  function haltCame(on, team) {
    if (halted !== on) plainHalt(on);
    if (team !== chair()) say(on ? coop() ? '친구가 일시정지했습니다. 진행을 누르면 이어집니다' : '상대가 일시정지했습니다. 진행을 누르면 이어집니다' : `${coop() ? '친구' : '상대'}가 다시 진행했습니다`);
  }

  /* ---------- the whole battlefield to the other page: it was reloaded, or the two have drifted apart ---------- */
  function ask(n, match = net.match) { if (net.need !== n) { net.need = n; net.n = n; net.match = match; net.up = 0; net.back = false; greet(); show(); } }
  async function hand() {
    const mine = net, epoch = duel.epoch + 1, stopped = duel.halted, text = JSON.stringify({ halted: stopped, state: withPurse(0, () => takeState(net.match.level ?? 1)) });
    if (moving) return;
    duel.done = true; moving = { out: true, epoch, list: [], todo: [], at: performance.now(), halted: stopped };
    stage(net.match, () => putState(JSON.parse(text).state)); // the same way in as over there, so that both have exactly the same
    if (halted !== stopped) plainHalt(stopped);
    const all = await packText(text), size = 3000;
    if (net !== mine || moving?.epoch !== epoch) return;
    for (let k = 0; k < all.length; k += size) moving.list.push(all.slice(k, k + size));
    moving.todo = moving.list.map((_, k) => k); moving.at = performance.now();
  }
  function arrived() { const { epoch, halted: stopped } = moving; moving = null; begin(epoch, stopped); show(); }
  async function hearPiece(m) {
    if (!Number.isInteger(m.e) || !Number.isInteger(m.i) || !(m.n > 0 && m.n < 400) || typeof m.d !== 'string' || !validMatch(m.m)) return;
    if ((duel && m.e <= duel.epoch) || (moving && (moving.out || m.e < moving.epoch))) return;
    if (moving?.epoch !== m.e) { moving = { epoch: m.e, list: Array(m.n).fill(null), got: 0, at: 0 }; if (duel) duel.done = true; }
    const box = moving, mine = net;
    if (box.whole || m.i >= box.list.length) return;
    if (box.list[m.i] === null) { box.list[m.i] = m.d; box.got++; }
    box.at = performance.now();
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
        moving = null; net.need = 0; net.up = net.n; net.back = false; begin(box.epoch, !!stopped); show();
        say('전투를 다시 맞췄습니다');
      });
    } catch (e) { console.warn('battlefield not read', e); moving = null; }
  }
  function carryPieces(at) {
    if (!moving) return;
    if (!moving.out) { if (!moving.whole && at - moving.at > 600) { moving.at = at; net.wire.say({ k: 'miss', e: moving.epoch, i: moving.list.flatMap((d, i) => d === null ? [i] : []).slice(0, 60) }); } return; }
    if (moving.todo.length) { for (const i of moving.todo.splice(0, 2)) net.wire.say({ k: 's', e: moving.epoch, i, n: moving.list.length, d: moving.list[i], m: net.match }); moving.at = at; }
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
    if (document.hidden && battle.online) stepOnline(); // no frames are drawn in a tab behind others, but the friend is waiting
    wait(at);
  }, 60);
  function clearWait() { $('duelwait').hidden = true; }
  function wait(at) { // why nothing moves
    const box = $('duelwait'), them = coop() ? '친구' : '상대';
    if (!battle.online || battle.over) { box.hidden = true; return; }
    const silent = net.peer ? at - net.peer.at : 0, text = moving ? '전투를 다시 맞추는 중입니다' : silent > 2500 ? coop() ? `친구와 연결이 끊겼습니다 ${Math.round(silent / 1000)}초. 메뉴에서 혼자 이어 갈 수 있습니다` : `상대와 연결이 끊겼습니다. 돌아오기를 기다리는 중 ${Math.round(silent / 1000)}초` : !duel ? `${them}가 전장을 그리는 중입니다` : duel.waits > .7 ? `${them}를 기다리는 중입니다` : '';
    box.hidden = !text; if (box.textContent !== text) box.textContent = text;
  }

  /* ---------- the pages ---------- */
  const skyWord = fall => Object.hasOwn(SKY, fall) && document.querySelector(`#sky [value="${fall}"]`)?.parentNode.textContent.trim() || '맑음';
  function show() {
    const inside = !!net?.wire, host = inside && net.host, p = here() ? net.peer : null, wrong = p && p.v !== stamp;
    const page = chosen() && !battle.online, c = document.body.classList;
    c.toggle('duelpage', chosen()); c.toggle('duelin', inside); c.toggle('duelguest', inside && !host); c.toggle('dueling', !!battle.online); for (const k in DUEL_KINDS) c.toggle('duel-' + k, inside && duelKind() === k);
    for (const i of $('seas').querySelectorAll('input')) i.closest('label').hidden = inside && !DUEL_KINDS.naval.fits(i.value);
    c.toggle('cooping', coop()); $('duelalone').hidden = !coop() || !!battle.over || here();
    c.toggle('nogo', page && !(host && p && !wrong));
    $('dueldoor').hidden = inside; $('duelroom').hidden = !inside;
    $('duelnumber').textContent = net ? net.code.replace(/(...)/, '$1 ') : ''; $('duelshare').hidden = !host;
    const pick = p?.pick, where = Array.isArray(pick) && goodGround(pick[3], pick[0]) ? `${mapOf(pick[0]).custom ? '친구가 만든 ' : ''}${mapOf(pick[0]).name}, ${pick[1] ? '밤, ' : ''}${skyWord(pick[2])}` : '';
    if (!battle.online) mapPost.picture(inside && !host && mapPost.isKey(pick?.[0]) ? pick[0] : null);
    $('duelsay').textContent = !inside ? trouble || '방을 만들어 친구를 초대하거나, 친구가 알려 준 방 번호로 들어가세요.'
      : net.clash && !p ? (host ? '같은 번호의 방이 이미 있습니다. 나가서 다시 만드세요.' : '이 방에는 만든 사람이 없습니다.')
      : net.back || net.need ? '하던 대전에 다시 들어가는 중입니다.'
      : !p ? (host ? '친구에게 초대 주소나 방 번호를 보내세요. 들어오면 여기에 표시됩니다.' : '방을 찾는 중입니다. 번호가 맞는지, 친구가 방을 열어 두었는지 확인하세요.')
      : wrong ? '두 사람의 게임 버전이 다릅니다. 둘 다 페이지를 새로고침하세요.'
      : host ? (sending() ? '친구에게 직접 만든 지도를 보내는 중입니다.' : ready() ? `친구가 들어왔습니다. ${duelKind() === 'zombie' ? '전장과 난이도를' : '전장을'} 고르고 시작하세요.` : '친구가 지난 결과를 보고 있습니다.') : duelKind() === 'zombie' ? `친구가 좀비 협동을 골랐습니다. ${where}, 난이도는 ${['쉬움', '보통', '어려움'][levelNow()]}입니다. 잠시 기다리세요.` : `친구가 전장을 고르고 있습니다. ${where ? `지금은 ${where}입니다.` : mapPost.isKey(pick?.[0]) ? '직접 만든 지도를 받는 중입니다.' : ''}${camps ? ` 우리는 ${FACTIONS[camp()]?.name || ''}입니다.` : ''}${landWord(pick)} ${duelKind() === 'land' ? '지휘관을 고르고 기다리세요' : '잠시 기다리세요'}.`;
    if (page && host && !go.disabled) go.textContent = net.wants ? '친구를 기다리는 중' : duelKind() === 'zombie' ? '방어 시작' : '대전 시작';
    if (battle.online && battle.over && !panel.hidden) go.textContent = !p ? `${coop() ? '친구' : '상대'}가 나갔습니다` : net.again === net.n ? '친구를 기다리는 중' : '한 번 더';
  }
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
    if (net?.host && here()) { net.again = net.n; net.wants = true; if (ready()) newMatch(); show(); }
    return true;
  });
  first('help', () => { // the menu does not stop the battle
    if (!battle.online) return false;
    if (battle.over || !panel.hidden) return true;
    drop(); asking(false);
    $('title').textContent = coop() ? '방어 메뉴' : '대전 메뉴'; $('story').textContent = coop() ? `메뉴를 열어도 전투는 계속됩니다. ${missionStory()}` : `메뉴를 열어도 전투는 계속됩니다. 지금 점수는 아군 ${Math.ceil(score[me])}, 적 ${Math.ceil(score[1 - me])}입니다.`;
    go.textContent = '돌아가기'; panel.hidden = false; go.focus({ preventScroll: true });
    return true;
  });
  first('tohome', () => { if (!battle.online) return false; leave(); pages.show('home'); return true; });
  first('prev', () => { if (chosen() && net && !battle.online && pages.now() === 'setup') leave(); return false; });
  const asking = on => { $('duelsure').hidden = !on; $('duelquit').hidden = on; };
  $('duelquit').addEventListener('click', () => { asking(true); $('duelstay').focus({ preventScroll: true }); });
  $('duelalone').addEventListener('click', () => { if (coop() && !battle.over) alone(); });
  $('duelstay').addEventListener('click', () => asking(false));
  $('duelyes').addEventListener('click', () => { asking(false); net.quit = net.n; greet(); finish(false); clearWait(); });

  addEventListener('battlefieldready', () => { // by an invitation, or back after the page was loaded again
    let back = null;
    try { back = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* none */ }
    const invited = new URLSearchParams(location.search).get('room');
    if (back && !(Date.now() - back.at < 36e5 && /^\d{6}$/.test(back.code))) back = null;
    if (!back && !/^\d{6}$/.test(invited || '')) return;
    const input = $('mode').querySelector('[value=online]');
    input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); pages.show('setup');
    if (back) enter(back.code, !!back.host, back); else enter(invited, false);
  });
}
