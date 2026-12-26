// A match against a friend: what the pages show and the buttons do.
'use strict';
{
  Object.assign(meeting, { show });
  /* ---------- the pages ---------- */
  const skyWord = fall => Object.hasOwn(SKY, fall) && document.querySelector(`#sky [value="${fall}"]`)?.parentNode.textContent.trim() || '맑음';
  function show() {
    const inside = !!meeting.net?.wire, host = inside && meeting.net.host, p = meeting.here() ? meeting.net.peer : null, wrong = host ? meeting.awaited().some(q => q.v !== meeting.stamp) : p && p.v !== meeting.stamp, kind = duelKind(), K = DUEL_KINDS[kind], many = !!K.pair;
    const page = meeting.chosen() && !battle.online, c = document.body.classList;
    c.toggle('duelpage', meeting.chosen()); c.toggle('duelin', inside); c.toggle('duelguest', inside && !host); c.toggle('dueling', !!battle.online); for (const k in DUEL_KINDS) c.toggle('duel-' + k, inside && duelKind() === k);
    for (const i of $('seas').querySelectorAll('input')) i.closest('label').hidden = inside && !DUEL_KINDS.naval.fits(i.value);
    c.toggle('cooping', coop()); c.toggle('pairing', paired());
    $('duelalone').hidden = !!battle.over || !(coop() ? !meeting.here() : paired() && !meeting.cutOff() && meeting.crew().some(id => !meeting.near(id))); if (paired()) $('duelalone').textContent = '기다리지 않고 계속하기'; else if (coop()) $('duelalone').textContent = '혼자 이어서 지키기';
    c.toggle('nogo', page && !(host && p && meeting.enough() && !wrong)); showFolk(inside, host);
    $('dueldoor').hidden = inside; $('duelroom').hidden = !inside;
    $('duelnumber').textContent = meeting.net ? meeting.net.code.replace(/(...)/, '$1 ') : ''; $('duelshare').hidden = !host;
    const pick = p?.pick, where = Array.isArray(pick) && meeting.goodGround(pick[3], pick[0]) ? `${mapOf(pick[0]).custom ? '친구가 만든 ' : ''}${mapOf(pick[0]).name}, ${pick[1] ? '밤, ' : ''}${skyWord(pick[2])}` : '';
    if (!battle.online) mapPost.picture(inside && !host && mapPost.isKey(pick?.[0]) ? pick[0] : null);
    $('duelsay').textContent = !inside ? meeting.trouble || '방을 만들어 친구를 초대하거나, 친구가 알려 준 방 번호로 들어가세요.'
      : meeting.net.clash && !p ? (host ? '같은 번호의 방이 이미 있습니다. 나가서 다시 만드세요.' : '이 방에는 만든 사람이 없습니다.')
      : meeting.net.back || meeting.net.need ? '하던 대전에 다시 들어가는 중입니다.'
      : !p ? (host ? '친구에게 초대 주소나 방 번호를 보내세요. 들어오면 여기에 표시됩니다.' : '방을 찾는 중입니다. 번호가 맞는지, 친구가 방을 열어 두었는지 확인하세요.')
      : wrong ? '게임 버전이 다른 사람이 있습니다. 모두 페이지를 새로고침하세요.'
      : host ? (!meeting.enough() ? `${K.word}에는 ${K.least || 2}명 이상 필요합니다. 친구를 더 부르거나 대전 종류를 바꾸세요.` : meeting.sending() ? '친구에게 직접 만든 지도를 보내는 중입니다.' : meeting.ready() ? `${meeting.net.order.filter(id => meeting.near(id)).length > 2 ? '친구들이' : '친구가'} 들어왔습니다. ${K.level ? '전장과 난이도를' : '전장을'} 고르고 시작하세요.` : meeting.awaited().some(q => q.live) ? '다른 사람들이 아직 싸우고 있습니다.' : '친구가 지난 결과를 보고 있습니다.')
      : p.live && !p.match?.ids?.includes(meeting.net.id) ? '다른 사람들이 대전하고 있습니다. 끝날 때까지 기다리세요.'
      : Array.isArray(p.plan) && !p.plan.includes(meeting.net.id) ? `이번에는 다른 사람들이 ${K.word}을 합니다. 자리가 나면 함께할 수 있습니다.`
      : K.level ? `친구가 ${josa(K.word, '을', '를')} 골랐습니다. ${where}, 난이도는 ${levelWord()}입니다. ${K.coop ? '잠시 기다리세요' : `우리는 ${FACTIONS[meeting.camp()]?.name || ''}입니다. 지휘관을 고르고 기다리세요`}.`
      : `친구가 전장을 고르고 있습니다. ${where ? `지금은 ${where}입니다.` : mapPost.isKey(pick?.[0]) ? '직접 만든 지도를 받는 중입니다.' : ''}${meeting.camps ? ` 우리는 ${FACTIONS[meeting.camp()]?.name || ''}입니다.` : ''}${landWord(pick)} ${duelKind() === 'land' || many ? '지휘관을 고르고 기다리세요' : '잠시 기다리세요'}.`;
    if (page && host && !meeting.go.disabled) meeting.go.textContent = meeting.net.wants ? '친구를 기다리는 중' : kind === 'zombie' ? '방어 시작' : K.level ? '전투 시작' : '대전 시작';
    if (battle.online && battle.over && !meeting.panel.hidden) meeting.go.textContent = !p ? paired() ? '방장이나 친구가 나갔습니다' : `${coop() ? '친구' : '상대'}가 나갔습니다` : meeting.net.again === meeting.net.n ? '친구를 기다리는 중' : '한 번 더';
  }
  const levelWord = () => document.querySelector('input[name=level]:checked')?.closest('label').textContent.trim() || '';
  let folkShown = '';
  function showFolk(inside, host) { // who is in the room, and in a match of two against two who fights beside whom
    const box = $('duelfolk'), theirs = meeting.maker()?.pick?.[3], kind = !host && Object.hasOwn(DUEL_KINDS, theirs) ? theirs : duelKind(), K = DUEL_KINDS[kind], ids = inside ? meeting.net.order.filter(id => meeting.near(id)) : [], plan = host ? meeting.planned(kind) : meeting.maker()?.plan;
    const rows = !ids.length || !Array.isArray(plan) ? [] : K.seats === 4 ? [0, 1].map(t => [t ? '파랑 편' : '노랑 편', plan.filter((id, c) => id && K.place(c)[0] === t), t]) : [[K.pair || K.coop ? '함께' : '대전', plan.filter(id => id), 0]], out = ids.filter(id => !plan?.includes(id));
    if (out.length) rows.push(['기다림', out, 2]);
    $('duelturn').hidden = !(host && ids.length > 2 && !battle.online); $('duelturn').textContent = K.seats === 4 ? '편 다시 짜기' : '함께할 친구 바꾸기';
    const key = JSON.stringify(rows.map(([word, list]) => [word, list.map(meeting.nameFor)]));
    if (key === folkShown) return;
    folkShown = key; box.hidden = !rows.length; box.replaceChildren(...rows.map(([word, list, t]) => { const p = document.createElement('p'), b = document.createElement('b'); p.className = 'side' + t; b.textContent = word; p.append(b, ...list.map(id => { const s = document.createElement('span'); const name = meeting.nameFor(id); s.textContent = name + ((meeting.net.host ? id === meeting.net.id : meeting.net.peers.get(id)?.host) && name !== '방장' ? ' (방장)' : ''); return s; })); return p; }));
  }
  $('duelturn').addEventListener('click', () => { meeting.net.turned++; meeting.greet(); show(); });
  $('duelname').value = meeting.ownName; $('duelname').addEventListener('keydown', e => e.stopPropagation());
  $('duelname').addEventListener('input', () => { meeting.ownName = meeting.tidy($('duelname').value); try { localStorage.setItem(meeting.NAME, meeting.ownName); } catch { /* not kept */ } });
  wireKind().then(k => { const small = k && meeting.roomFor() < meeting.MOST; $('duelkind').querySelector('[value=duo]').closest('label').hidden = small; }); // an older relay lets fewer in
  setInterval(() => { if (meeting.chosen() || meeting.net) show(); }, 500);
  $('mode').addEventListener('change', () => { if (!meeting.chosen() && meeting.net) meeting.leave(); meeting.trouble = ''; show(); if (meeting.chosen()) wireKind().then(k => { if (!k && !meeting.net) { meeting.trouble = '이 주소에서는 온라인 대전을 할 수 없습니다. 온라인 서버가 있는 주소로 들어오세요.'; show(); } }); });
  const choice = { kind() { // another kind of match: its battlefield, title and cards, as when another mode is chosen
    $('mode').querySelector('input:checked').dispatchEvent(new Event('change', { bubbles: true }));
  } }; meeting.choice = choice;
  $('duelkind').addEventListener('change', () => choice.kind());
  $('duelmake').addEventListener('click', () => meeting.enter(meeting.number(), true));
  const join = () => { const code = $('duelcode').value.replace(/\D/g, ''); if (code.length !== 6) { meeting.trouble = '방 번호는 숫자 여섯 자리입니다.'; show(); return; } meeting.enter(code, false); };
  $('dueljoin').addEventListener('click', join);
  $('duelcode').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') join(); });
  $('duelout').addEventListener('click', () => meeting.leave());
  $('duelshare').addEventListener('click', async () => {
    const at = new URL(location.href); at.searchParams.set('room', meeting.net.code); at.hash = '';
    const b = $('duelshare'), tell = text => { b.textContent = text; setTimeout(() => { b.textContent = '초대 주소 보내기'; }, 2500); };
    try { if (navigator.share && document.body.classList.contains('touch')) await navigator.share({ title: '픽셀 전쟁 대전', url: at.href }); else { await navigator.clipboard.writeText(at.href); tell('주소를 복사했습니다'); } }
    catch (e) { if (e.name !== 'AbortError') tell(at.href); }
  });

  // the buttons that other files use too: these come first and keep the click to themselves in an online match
  const first = (id, f) => document.addEventListener('click', e => { if (e.target.closest?.('#' + id) && f() !== false) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  first('go', () => {
    if (battle.online && !battle.over) return false; // back into the match
    if (battle.online) { if (meeting.here()) { meeting.net.again = meeting.net.n; if (meeting.net.host) meeting.net.wants = true; meeting.greet(); if (meeting.net.host && meeting.ready()) meeting.newMatch(); } show(); return true; }
    if (!meeting.chosen()) return false;
    if (meeting.net?.host && meeting.here() && meeting.enough()) { meeting.net.again = meeting.net.n; meeting.net.wants = true; if (meeting.ready()) meeting.newMatch(); show(); }
    return true;
  });
  first('help', () => { // the menu does not stop the battle
    if (!battle.online) return false;
    if (battle.over || !meeting.panel.hidden) return true;
    drop(); asking(false);
    $('title').textContent = coop() ? '방어 메뉴' : paired() && robots[1] ? '전투 메뉴' : '대전 메뉴'; $('story').textContent = coop() ? `메뉴를 열어도 전투는 계속됩니다. ${missionStory()}` : `메뉴를 열어도 전투는 계속됩니다. 지금 점수는 아군 ${Math.ceil(score[me])}, 적 ${Math.ceil(score[1 - me])}입니다.`;
    meeting.go.textContent = '돌아가기'; meeting.panel.hidden = false; meeting.go.focus({ preventScroll: true });
    return true;
  });
  first('tohome', () => { if (!battle.online) return false; meeting.leave(); pages.show('home'); return true; });
  first('prev', () => { if (meeting.chosen() && meeting.net && !battle.online && pages.now() === 'setup') meeting.leave(); return false; });
  const asking = on => { $('duelsure').hidden = !on; $('duelquit').hidden = on; };
  $('duelquit').addEventListener('click', () => { asking(true); $('duelstay').focus({ preventScroll: true }); });
  $('duelalone').addEventListener('click', () => { if (battle.over) return; if (coop()) meeting.alone(); else if (paired() && !meeting.cutOff()) { for (const id of meeting.crew()) if (!meeting.near(id)) meeting.strike(id); meeting.clearWait(); meeting.go.click(); } });
  $('duelstay').addEventListener('click', () => asking(false));
  $('duelyes').addEventListener('click', () => { asking(false); meeting.net.quit = meeting.net.n; meeting.greet(); meeting.finish(false); meeting.clearWait(); });

  addEventListener('battlefieldready', () => { // by an invitation, or back after the page was loaded again
    let back = null;
    try { back = JSON.parse(sessionStorage.getItem(meeting.KEY)); } catch { /* none */ }
    const invited = new URLSearchParams(location.search).get('room');
    if (back && !(Date.now() - back.at < 36e5 && /^\d{6}$/.test(back.code))) back = null;
    if (back && /^\d{6}$/.test(invited || '') && (back.by ?? back.code) !== invited) back = null; // a new invitation, opened in the same tab
    if (!back && !/^\d{6}$/.test(invited || '')) return;
    const input = $('mode').querySelector('[value=online]');
    input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); pages.show('setup');
    if (back) meeting.enter(back.code, !!back.host, back); else meeting.enter(invited, false);
  });
}
