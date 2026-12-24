// What the player sees and presses of the zombie defence for two: the button about the friend, signals on the ground and the best time held together.
// The button and the signals serve two on one side of an ordinary match too (team.js, teamscreen.js).
// The rules are in coop.js, the room in online.js. The best time comes from the record book (records.js), so there is nothing more to keep.
'use strict';
let stopPal, friendName = () => '친구'; // online.js: the friend has left; what he calls himself, plain letters only
{
  const button = $('pal'), menu = $('palmenu'), body = document.body.classList, LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'];
  let pinging = false, drawn = '', openedAt = 0;
  const beside = () => coop() || !!pairOn(me) && !aloneOn(me), playing = () => beside() && active(), ping = on => { pinging = on; body.toggle('pinging', on); };
  const open = on => {
    menu.hidden = !on; button.setAttribute('aria-expanded', on); drawn = '';
    if (!on) return;
    openedAt = performance.now(); ping(false); stopPlacing(); openDig(false); openMake(false); aimStrike(false);
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px'); fill();
  };
  stopPal = () => { open(false); ping(false); };
  function fill() {
    const their = 1 - seat, purse = sharesOf(me).purses[their], cash = Math.floor(purse.manpower), fuel = Math.floor(purse.fuel), n = squads.reduce((n, s) => n + (s.team === me && s.seat === their ? s.men.length : 0), 0), pair = paired();
    const gifts = pair ? [['gift', '인력', PAIR.gift.manpower, stock[me].manpower], ['fuel', '연료', PAIR.gift.fuel, stock[me].fuel]] : [['gift', '자금', COOP.gift, funds()]], can = gifts.map(g => g[3] >= g[2]), key = [cash, pair && fuel, n, can, friendName()].join();
    if (key === drawn) return;
    drawn = key;
    const had = menu.contains(document.activeElement) && document.activeElement.dataset.act;
    menu.innerHTML = `<header><b>${friendName()}</b><p>${pair ? `인력 ${cash}, 연료 ${fuel}` : `자금 ${cash}`}, 병사 ${n}명</p><button type="button" data-act="shut">닫기</button></header><button type="button" data-act="ping"><b>신호 보내기</b><span>누른 뒤 보여 줄 곳을 누르세요</span></button>${gifts.map(([act, what, sum], k) => `<button type="button" data-act="${act}"${can[k] ? '' : ' class="no"'}><b>${what} ${sum} 보내기</b><span>내 ${what}에서 바로 건너갑니다</span></button>`).join('')}`;
    if (had) menu.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  }
  button.addEventListener('click', () => { button.blur(); if (playing()) open(menu.hidden); });
  menu.addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act || !playing() || performance.now() - openedAt < 350) return; // see zombiescreen.js: the tap that opened it
    if (act === 'shut') return open(false);
    if (act === 'ping') { open(false); ping(true); hear('tick'); return say('친구에게 보여 줄 곳을 누르세요'); }
    if (paired()) {
      const fuel = act === 'fuel', what = fuel ? '연료' : '인력', sum = fuel ? PAIR.gift.fuel : PAIR.gift.manpower;
      if (stock[me][fuel ? 'fuel' : 'manpower'] < sum) { hear('no'); return say(`${josa(what, '이', '가')} 모자랍니다`); }
      if (fuel) giveFuel(me, sum); else giveFunds(me, sum);
      hear('ack'); return say(`한편에게 ${what} ${sum}을 보냈습니다`);
    }
    if (funds() < COOP.gift) { hear('no'); return say('자금이 모자랍니다'); }
    giveFunds(me, COOP.gift); hear('ack'); say(`친구에게 자금 ${COOP.gift}을 보냈습니다`);
  });
  for (const id of ['dig', 'raid', 'open', 'back']) $(id).addEventListener('click', () => { if (!menu.hidden) open(false); ping(false); });
  // before the handlers in controls.js, which must not take the press for an order
  let held = null;
  const early = (type, f) => addEventListener(type, f, { capture: true, passive: false }), keep = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  early('pointerdown', e => {
    if (e.target !== canvas) return;
    if (!menu.hidden) open(false);
    if (!pinging || !playing()) return;
    keep(e); held = e.pointerId; ping(false);
    if (e.button || e.ctrlKey) return say('신호를 취소했습니다');
    const w = toWorld(toView(e)); sendPing(me, w.x, w.y); hear('ack'); say('신호를 보냈습니다');
  });
  for (const type of ['pointerup', 'pointercancel']) early(type, e => { if (e.pointerId === held) { held = null; keep(e); } });
  early('keydown', e => { if (e.code === 'Escape' && playing() && (pinging || !menu.hidden)) { keep(e); stopPal(); } });

  const tap = tapPad;
  tapPad = (at, a) => { const did = tap(at, a); if (did && !menu.hidden) open(false); return did; };

  /* ---------- signals ---------- */
  const PLAY = MISSION_PLAY.zombie, over = PLAY.over, small = PLAY.mini, plans = drawPlans, chartlet = drawMini, fresh = () => pingsOf(me).filter(q => battle.time - q.at < COOP.ping), toneOf = q => q.by === seat ? YELLOW : PAL;
  PLAY.over = (m, left, top) => { over(m, left, top); drawPings(left, top); };
  drawPlans = (left, top) => { plans(left, top); if (paired()) drawPings(left, top); };
  function drawPings(left, top) {
    for (const q of fresh()) {
      const p = project(q.x, q.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top, tone = toneOf(q), beat = STILL ? .5 : clock * 1.6 % 1;
      for (let k = 0; k < 80; k++) { const a = k / 80 * 6.2832, r = 8 + beat * 14; flat(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * .55), 2, 1, tone); }
      const x = clamp(sx, 10, VW - 11), y = clamp(sy, 24, VH - 8), lift = STILL ? 0 : Math.round(Math.abs(beat - .5) * 6); // an exclamation mark, at the edge of the picture when the spot is out of sight
      flat(x - 4, y - 20 - lift, 9, 17, INK); flat(x - 2, y - 18 - lift, 5, 8, tone); flat(x - 2, y - 8 - lift, 5, 3, tone);
    }
  }
  PLAY.mini = m => { small(m); miniPings(); };
  drawMini = () => { chartlet(); if (paired()) miniPings(); };
  function miniPings() { for (const q of fresh()) { const p = project(q.x, q.y, 0), r = (clock * 4 | 0) % 2 + 3; mctx.fillStyle = '#1c1b19'; mctx.fillRect((p.sx / MINI | 0) - r - 1, (p.sy / MINI | 0) - r - 1, r * 2 + 3, r * 2 + 3); mctx.fillStyle = q.by === seat ? '#ffd60a' : '#76c478'; mctx.fillRect((p.sx / MINI | 0) - r, (p.sy / MINI | 0) - r, r * 2 + 1, r * 2 + 1); } }

  /* ---------- every refresh ---------- */
  const plain = refreshPanels;
  refreshPanels = () => {
    const on = beside() && !battle.over;
    if (button.hidden === on) { button.hidden = !on; if (!on) stopPal(); }
    plain();
    if (on && !menu.hidden) { if (padOpen() >= 0 || !digMenu.hidden) open(false); else fill(); }
  };

  /* ---------- the best time held together ---------- */
  const span = t => `${Math.floor(t / 60)}분 ${Math.floor(t % 60)}초`, box = $('coopbest');
  const bestOf = (level, before = Infinity) => recordBook.load().list.slice(0, before).filter(g => g.mode === 'coop' && g.level === level && g.map === (coop() ? chart : yardPicked()).name).reduce((a, g) => Math.max(a, g.time), 0);
  function show() { box.innerHTML = `<p><b>${yardPicked().name}, 함께 세운 최고 기록</b></p><p>${LEVELS.map((name, l) => `<span>${name} <b>${bestOf(l) ? span(bestOf(l)) : '없음'}</b></span>`).join('')}</p>`; }
  addEventListener('battlefieldready', show); addEventListener('mapchosen', show);
  new MutationObserver(show).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });
  const ended = graveyard.over;
  graveyard.over = () => { // the result screen; the battle itself is written down just after this
    if (!coop()) return ended();
    const m = battle.mission, t = Math.floor(battle.time), was = bestOf(m.level, battle.recorded ? -1 : undefined); // the book already has this one
    m.before = 0; ended();
    $('title').textContent = was && t > was ? `새 기록: ${span(t)}` : `함께 ${span(t)} 버팀`;
    $('story').textContent = `${battle.how === 'quit' ? '방어에서 나왔습니다. 친구가 이어서 지킵니다.' : m.why} 둘이서 좀비 ${m.kills}마리를 처치했습니다.${m.tigersDown ? ` 보스도 ${m.tigersDown}번 쓰러뜨렸습니다.` : ''}${was && t <= was ? ` 최고 기록은 ${span(was)}입니다.` : ''}`;
  };
  $('coopgo').addEventListener('click', () => { // from the page of the defence for one
    $('duelkind').querySelector('[value=zombie]').checked = true;
    $('menu').querySelector('[data-value=online]').click();
  });
}
