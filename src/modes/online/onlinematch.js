// A match against a friend: the match itself, sending the whole battlefield, and time. The room is in online.js.
'use strict';
{
  Object.assign(meeting, { newMatch, onMap, prepare, begin, alone, finish, ask, hand, arrived, hearPiece, clearWait });
  /* ---------- a match ---------- */
  function newMatch() { // on the page that made the room
    if (!meeting.goodGround(duelKind(), mapKey())) return; // the battlefield is still being drawn
    meeting.net.wants = false;
    const kind = duelKind(), K = DUEL_KINDS[kind], ids = meeting.planned(kind), last = meeting.net.match, side = K.coop ? 0 : K.pair ? K.place(ids.indexOf(meeting.net.id))[0] : landSide() ?? (last ? 1 - last.side : Math.random() < .5 ? 0 : 1), own = bossPicked(), theirs = id => BOSSES[meeting.net.peers.get(id)?.boss] ? meeting.net.peers.get(id).boss : null, foe = theirs(ids[1]);
    const flag = meeting.camp(), other = flag && meeting.foeCamp(flag, meeting.net.peers.get(meeting.rival(kind, ids, meeting.net.id))?.camp);
    prepare(meeting.net.match = { n: Math.max(meeting.net.n, ...[...meeting.net.peers.values()].map(p => p.n | 0)) + 1, camps: side ? [other, flag] : [flag, other], ids,
      kind, level: levelNow(), map: mapKey(), night: skyPick.night, fall: skyPick.fall, seed: +meeting.number(), side, style: stylePick.foe, boss: K.pair ? ids.map(id => id === meeting.net.id ? own : theirs(id)) : side ? [foe, own] : [own, foe] });
    meeting.greet();
  }
  function onMap(key, then) { // the right battlefield, as if its card had been pressed
    if (meeting.go.disabled) { addEventListener('mapchosen', () => setTimeout(() => onMap(key, then)), { once: true }); return; }
    const m = mapOf(key), input = document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    if (m === chart) { then(); return; }
    addEventListener('mapchosen', () => setTimeout(() => onMap(key, then)), { once: true });
    if (input) { input.disabled = false; input.checked = true; }
    chooseMap(m);
  }
  function prepare(match) { // the start of the match, the same on both machines; it begins when both have it
    const mine = meeting.net;
    meeting.clear(); meeting.net.n = match.n; meeting.net.match = match; meeting.net.up = meeting.net.need = 0; meeting.net.again = 0; meeting.net.quit = 0; meeting.net.back = false; meeting.net.out = new Set();
    onMap(match.map, () => {
      if (meeting.net !== mine || meeting.net.n !== match.n) return;
      stage(match, () => {
        diceAt = match.seed | 0; if (meeting.camps) beginSides(...match.camps); DUEL_KINDS[match.kind].begin(match);
        Object.assign(battle, { online: match.n, styleTold: !DUEL_KINDS[match.kind].level }, DUEL_KINDS[match.kind].level ? {} : { aim: [1, 1], pay: [1, 1], style: ['plain', 'plain'] });
        air(); support(); airdrop(); fort(); flames(); // made when first asked for, and the two screens ask at different times
      });
      meeting.net.up = match.n; meeting.greet(); meeting.show();
      say(DUEL_KINDS[match.kind].coop ? '함께 지키세요. 노란색이 내 분대, 초록색이 친구 분대입니다' : paired() ? pairWords() : landHello() || `친구와 ${DUEL_KINDS[match.kind].word}. 우리는 ${me ? '파랑' : '노랑'} 깃발${meeting.camps ? ', ' + factionOf(me).name : ''}입니다`);
    });
  }
  function stage(match, fill) { // everything around the battlefield; fill() makes the battle itself
    const picks = [...picked].map(s => s.id), kept = skyPick;
    if (DUEL_KINDS[match.kind].level) document.querySelector(`input[name=level][value="${match.level}"]`).checked = true;
    meeting.tick(match.kind, match.map); // the cards say so too: after a reload the rematch is made from them
    const K = DUEL_KINDS[match.kind], two = K.coop, [own, place] = K.pair ? K.place(match.ids.indexOf(meeting.net.id)) : [two || meeting.net.host ? match.side : 1 - match.side, two && !meeting.net.host ? 1 : 0];
    for (const t of [0, 1]) takePurse(0, t);
    meeting.side(own); seat = place; robots = [false, !!K.pair && !!K.level];
    if (halted) plainHalt(false);
    drop(); before.clear(); picked.clear();
    try { skyPick = { night: !!match.night, fall: match.fall }; withDice(true, fill); } finally { skyPick = kept; }
    takePurse(seat, me);
    fresh = false; lead = Math.sign(starsOf(me) - starsOf(1 - me)); warned = score[me] < 50 ? 2 : score[me] < 100 ? 1 : 0;
    for (const s of mine()) before.set(s, mood(s));
    if (battle.time) for (const s of mine()) { if (picks.includes(s.id)) picked.add(s); } else pick([mine()[0]]);
    if (!picks.length || !battle.time) { const s = mine()[0]; focusOn(s || { x: BASES[me][0], y: BASES[me][1] }); }
    $('next').hidden = true; meeting.go.classList.remove('second'); $('levels').hidden = true; meeting.panel.hidden = true; running = true;
  }
  function begin(epoch, stopped = false, origin = -1) {
    beginDuel({ epoch, origin, others: paired() ? meeting.crew().map(meeting.numberOf) : undefined, say: meeting.say_, onHalt: haltCame, onSplit: () => { if (meeting.leads()) hand(); else ask(meeting.net.n); } });
    duel.halted = stopped; if (halted !== stopped) plainHalt(stopped);
    meeting.greet();
  }
  function alone() { // two friends held a post and one has left: the other goes on, as in a battle for one
    endCoop(); battle.online = undefined; seat = 0; stopPal(); picked.clear();
    const input = $('mode').querySelector('[value=zombie]'); input.checked = true; // what `again` and the start page then offer
    meeting.leave(); input.dispatchEvent(new Event('change', { bubbles: true })); clearWait(); makePanels(); if (running) meeting.panel.hidden = true;
    say('친구가 나갔습니다. 친구의 분대와 자금을 넘겨받아 혼자 지킵니다');
  }
  function finish(won) { // the other side has given up or gone, or this one has
    if (!battle.online || battle.over) return;
    if (won && coop()) { alone(); return; }
    if (coop()) battle.mission.why = '방어에서 나왔습니다.';
    battle.over = won === !me ? 'won' : 'lost'; battle.how = 'quit';
    if (duel) duel.done = true;
  }
  const plainHalt = setHalted; meeting.plainHalt = plainHalt;
  setHalted = on => { if (meeting.live()) duelOrder('halt', on ? 1 : 0); else if (!battle.online) plainHalt(on); else if (!battle.over) holdOrder(['halt', on ? 1 : 0]); };
  function haltCame(on, from) {
    if (halted !== on) plainHalt(on);
    if (from === chair()) return;
    const who = paired() ? josa(meeting.nameFor(meeting.net?.match.ids[from]), '이', '가') : coop() ? '친구가' : '상대가';
    say(on ? `${who} 일시정지했습니다. 진행을 누르면 이어집니다` : `${who} 다시 진행했습니다`);
  }

  /* ---------- the whole battlefield to the other page: it was reloaded, or the two have drifted apart ---------- */
  function ask(n, match = meeting.net.match) { if (meeting.net.n !== n) meeting.net.out = new Set(); if (meeting.net.need !== n) { meeting.net.need = n; meeting.net.n = n; meeting.net.match = match; meeting.net.up = 0; meeting.net.back = false; meeting.greet(); meeting.show(); } }
  async function hand() {
    if (meeting.moving?.out || meeting.able() < 0) return;
    const mine = meeting.net, epoch = Math.max(duel.epoch, meeting.moving?.epoch || 0) + 1, from = meeting.numberOf(meeting.net.id), stopped = duel.halted, text = JSON.stringify({ halted: stopped, state: atRest(() => takeState(meeting.net.match.level)) });
    duel.done = true; meeting.net.need = 0; meeting.moving = { out: true, epoch, from, list: [], todo: [], at: performance.now(), halted: stopped, wait: new Set(meeting.crew()) };
    stage(meeting.net.match, () => putState(JSON.parse(text).state)); // the same way in as over there, so that all have exactly the same
    if (halted !== stopped) plainHalt(stopped);
    if (!meeting.moving.wait.size) { arrived(); return; }
    const all = await packText(text), size = 3000;
    if (meeting.net !== mine || meeting.moving?.epoch !== epoch || !meeting.moving.out) return;
    for (let k = 0; k < all.length; k += size) meeting.moving.list.push(all.slice(k, k + size));
    meeting.moving.todo = meeting.moving.list.map((_, k) => k); meeting.moving.at = performance.now();
  }
  function arrived(id) { // when the last one has it, it goes on
    meeting.moving.wait.delete(id); if (meeting.moving.wait.size) return;
    const { epoch, from, halted: stopped } = meeting.moving; meeting.moving = null; begin(epoch, stopped, from); meeting.show();
  }
  async function hearPiece(m) {
    if (!Number.isInteger(m.e) || !Number.isInteger(m.i) || !(m.n > 0 && m.n < 400) || typeof m.d !== 'string' || !meeting.validMatch(m.m) || !m.m.ids.includes(meeting.net.id) || m.m.ids[m.f] !== m.id || meeting.net.out.has(m.id)) return;
    const older = (e, f) => m.e < e || m.e === e && m.f >= f; // two may have sent theirs at the same time: the one of the first player counts
    if (meeting.net.quit === m.m.n || battle.over && battle.online === m.m.n || duel && older(duel.epoch, duel.origin) || meeting.moving && (m.e < meeting.moving.epoch || m.e === meeting.moving.epoch && m.f > meeting.moving.from)) return;
    if (meeting.moving?.epoch !== m.e || meeting.moving.from !== m.f) { meeting.moving = { epoch: m.e, from: m.f, sender: m.id, list: Array(m.n).fill(null), got: 0, at: 0 }; if (duel) duel.done = true; }
    const box = meeting.moving, mine = meeting.net;
    if (box.whole || m.i >= box.list.length) return;
    if (box.list[m.i] !== null) return; // a knock with one it has: it must not put off asking for the others
    box.list[m.i] = m.d; box.got++; box.at = performance.now();
    if (box.got < box.list.length) return;
    box.whole = true;
    try {
      const text = await unpackText(box.list.join(''));
      if (/[<>\\]|__proto__/.test(text)) throw Error('letters that no battlefield has'); // names end up in the page as HTML
      const { state, halted: stopped } = JSON.parse(text);
      if (meeting.net !== mine || meeting.moving !== box) return;
      meeting.net.match = m.m; meeting.net.n = m.m.n;
      onMap(m.m.map, () => {
        if (meeting.net !== mine || meeting.moving !== box) return;
        try { stage(m.m, () => putState(state)); } catch (e) { console.warn('battlefield not taken over', e); meeting.moving = null; meeting.net.need = 0; ask(m.m.n); return; }
        if (paired()) m.m.ids.forEach((id, c) => { if (id && !battle.pair.chairs[c]) meeting.net.out.add(id); });
        meeting.moving = null; meeting.net.need = 0; meeting.net.up = meeting.net.n; meeting.net.back = false; begin(box.epoch, !!stopped, box.from); meeting.show();
        say('전투 상태를 다시 맞췄습니다');
      });
    } catch (e) { console.warn('battlefield not read', e); meeting.moving = null; }
  }
  function carryPieces(at) {
    if (!meeting.moving) return;
    if (!meeting.moving.out) { if (!meeting.moving.whole && at - meeting.moving.at > 600) { meeting.moving.at = at; meeting.say_({ k: 'miss', e: meeting.moving.epoch, f: meeting.moving.from, i: meeting.moving.list.flatMap((d, i) => d === null ? [i] : []).slice(0, 60) }); } return; }
    if (meeting.moving.todo.length) { for (const i of meeting.moving.todo.splice(0, 2)) meeting.say_({ k: 's', e: meeting.moving.epoch, f: meeting.moving.from, i, n: meeting.moving.list.length, d: meeting.moving.list[i], m: meeting.net.match }); meeting.moving.at = at; }
    else if (meeting.moving.list.length && at - meeting.moving.at > 2500) { meeting.moving.todo = [0]; meeting.moving.at = at; } // no word from over there: knock again
  }

  /* ---------- time ---------- */
  let sat = 0;
  stepOnline = () => { // every frame of an online match
    if (duel) stepDuel();
    if (battle.over && running && !meeting.panel.hidden && !sat) { sat = 1; meeting.panel.hidden = true; } // the menu makes way for the result
    if (!battle.over) sat = 0;
  };
  setInterval(() => {
    if (!meeting.net?.wire) return;
    const at = performance.now();
    if (at - meeting.net.greeted > (meeting.live() ? 1000 : meeting.GREET)) meeting.greet();
    carryPieces(at);
    if (meeting.net.match) meeting.mend();
    if (document.hidden && battle.online) stepOnline(); // no frames are drawn in a tab behind others, but the friend is waiting
    wait(at);
  }, 60);
  function clearWait() { $('duelwait').hidden = true; }
  function wait(at) { // why nothing moves
    const box = $('duelwait'), them = coop() ? '친구' : '상대';
    if (!battle.online || battle.over) { box.hidden = true; return; }
    const lost = meeting.crew().map(id => [id, at - (meeting.net.peers.get(id)?.at ?? -1e9)]).filter(q => q[1] > 2500), many = paired(), list = ids => ids.map(meeting.nameFor).join(', ');
    const silent = lost.length ? Math.min(99, Math.round(Math.max(...lost.map(q => q[1])) / 1000)) : 0;
    const text = meeting.moving ? '전투 상태를 다시 맞추는 중입니다' : silent ? many ? `${list(lost.map(q => q[0]))}: 연결이 끊겼습니다 ${silent}초. 메뉴에서 기다리지 않고 계속할 수 있습니다` : coop() ? `친구와 연결이 끊겼습니다 ${silent}초. 메뉴에서 혼자 이어 갈 수 있습니다` : `상대와 연결이 끊겼습니다. 돌아오기를 기다리는 중 ${silent}초`
      : !duel ? many ? '다른 사람이 전장을 불러오는 중입니다' : `${them}가 전장을 불러오는 중입니다` : duel.waits > .7 ? many ? `기다리는 중입니다: ${list(lateOnes().map(c => meeting.net.match.ids[c]))}` : `${them}를 기다리는 중입니다` : '';
    box.hidden = !text; if (box.textContent !== text) box.textContent = text;
  }
}
