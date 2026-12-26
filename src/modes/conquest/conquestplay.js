// The conquest campaign around a battle: starting it, what it brings, and the usual screens. The layer with the land is in conquestscreen.js.
'use strict';
let conquest;
{
  Object.assign(warring, { fight, leave });
  /* ---------- the battle ---------- */
  const sides = (job, s = warring.saved.now) => [s.side, warCamps(s)[job.foe || warFoeOf(s, job)].side]; // the two factions of a battle
  function fight(job) { // the button that starts every match does it
    const m = warGround(WAR_AT[job.region]), kept = skyPick, begin = () => { warring.next = job; skyPick = job.sky; fresh = true; warring.close(); beginSides(...sides(job)); $('go').click(); skyPick = kept; };
    if (m === chart) return begin();
    warring.layer.innerHTML = '<div class="wait" role="status"><b>전장을 불러오는 중</b></div>';
    addEventListener('mapchosen', () => setTimeout(begin), { once: true });
    const input = !m.naval && document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    if (!input) return chooseMap(m); // a sea has no card there
    input.disabled = false; input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); // as if its card had been pressed
  }
  const tidy = () => { $('warnews')?.remove(); document.body.classList.remove('warover'); };
  const buttons = () => { $('go').hidden = !warring.undo; $('next').classList.toggle('second', !!warring.undo); }; // only a battle that was lost can be fought again
  const jobOf = g => ({ kind: g.kind, region: g.region, picks: g.picks, sky: battle.sky, foe: g.foe });
  document.addEventListener('click', e => { // before the buttons' own work
    const b = e.target.closest('#go,#again,#next');
    if (!b || warring.next) return;
    const g = battle.conquest, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (g && b.id === 'again') { if (warring.saved.now?.run === g.run) { warring.next = jobOf(g); beginSides(...sides(warring.next)); } return; }
    if (g && battle.over && b.id === 'next') { stop(); $('next').hidden = true; tidy(); toLand(); return; }
    if (g && battle.over === 'lost' && b.id === 'go' && warring.undo) { stop(); tidy(); warring.saved.now = warring.undo.before; warring.save(); const { job } = warring.undo; warring.undo = null; fight(job); return; }
    if (b.id === 'go' && warring.chosen() && (fresh || battle.over)) { stop(); tidy(); if (!warring.saved.now) begin(); toLand(); }
  }, true);
  function begin() { // a new campaign, with what is chosen on the page
    const side = sidePicked(), boss = BOSSES[bossPicked()]?.side === side ? bossPicked() : bossesOf(side)[0];
    const rivals = warring.rivals(side); // conquestpick.js: null for a war of two
    beginSides(side, foePicked(side)); warring.saved.now = newWar(side, rivals || drawSides()[1], boss); warring.save(); // drawSides() knows who fights whom
  }
  const clear = () => { drop(); picked.clear(); before.clear(); newBattle(); fresh = true; }; // the battle behind it is over and done with, or controls.js would open its result again
  function toLand() { running = false; if (halted) setHalted(false); warring.undo = null; if (!warring.saved.now) begin(); clear(); warring.open(); }
  function leave() { // back to the start screen
    warring.close(); tidy(); running = false; if (halted) setHalted(false);
    clear();
    $('title').textContent = warring.first.title; $('story').textContent = warring.first.story; $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest(); matchSave.read(); dress(); $('go').focus({ preventScroll: true });
  }

  { const was = sidePicked; sidePicked = () => warring.chosen() && warring.saved.now ? warring.saved.now.side : was(); }
  const starts = campaign.begin, over = campaign.over, rest = campaign.rest, bosses = chooseBosses;
  campaign.begin = lv => {
    const job = warring.next; warring.next = null;
    if (!job || !warring.saved.now) return starts(lv);
    $('next').hidden = true; $('go').classList.remove('second'); battle.level = lv;
    const r = warAt(warring.saved.now, job.region); if (chart.naval) beginFleet();
    beginConquest(warring.saved.now, job);
    battle.record = { mode: 'conquest', name: '점령 캠페인', rates: !chart.naval, note: `${r.name} ${job.kind === 'attack' ? '공격' : '방어'}` };
    say(`${r.name} ${job.kind === 'attack' ? '공격' : '방어'}`);
  };
  chooseBosses = () => {
    const g = battle.conquest; if (!g) return bosses();
    if (chart.naval) return;
    const foes = bossesOf(sideOf(1)), own = warring.saved.now?.boss;
    beginBoss(BOSSES[own]?.side === sideOf(0) ? own : anyBoss(0), foes[(WAR_LAND.indexOf(WAR_AT[g.region]) + (g.kind === 'defend' ? g.turn : 0)) % foes.length]);
    battle.style = ['plain', warStyle(g)];
  };
  campaign.rest = () => { rest(); dress(); };
  campaign.over = won => {
    const g = battle.conquest;
    if (!g) return over(won);
    const s = warring.saved.now, r = warAt(s?.run === g.run ? s : null, g.region), counts = s && s.run === g.run && s.turn === g.turn && !s.over && (g.kind === 'defend' ? s.siege?.to === g.region : !s.siege && s.owner[g.region] === (g.foe || 1)), names = list => list.map(m => `<b>${warring.safe(m.name)}</b>`).join(', ');
    $('title').textContent = `${r.name}: ${won ? g.kind === 'attack' ? '점령' : '방어 성공' : g.kind === 'attack' ? '공격 실패' : '빼앗김'}`;
    if (battle.how === 'until') $('story').textContent = `${warring.clockOf(g.until)}를 버텨 냈습니다. 아군 ${lost[0]}명과 적군 ${lost[1]}명이 쓰러졌습니다.`;
    tidy(); warring.undo = null;
    let rows = ['이 전투를 시작한 뒤에 캠페인 진행이 달라져서 결과가 지도에 반영되지 않습니다.'];
    if (counts) {
      const was = warCopy(s), news = conquestAfter(s, won, battle.level);
      if (!won) warring.undo = { before: was, job: jobOf(g) };
      if (s.over === 'won') { warring.saved.wins.push({ side: s.side, level: s.level, turns: s.turn, at: Date.now(), ...s.camps && { armies: s.camps.length } }); warring.saved.wins = warring.saved.wins.slice(-50); }
      rows = [...news.land.map(warring.safe), news.up.length && `진급: ${news.up.map(m => `<b>${warring.safe(m.name)}</b> ${rankWords(m.rank)}`).join(', ')}`, news.joined.length && `군에 새로 들어온 분대: ${names(news.joined)}`, news.fallen.length && `돌아오지 못한 분대: ${names(news.fallen)}`, won && !s.over && !chart.naval && `수비대 ${s.guards[r.id]}개가 남았습니다.`, !won && '다시 싸우면 이 전투를 시작하기 전으로 돌아갑니다.'].filter(Boolean);
      warring.save();
    }
    $('story').insertAdjacentHTML('afterend', `<div id="warnews" data-on="result">${rows.map(q => `<p>${q}</p>`).join('')}</div>`);
    document.body.classList.add('warover');
    $('go').textContent = '다시 싸우기'; $('go').classList.remove('second');
    $('next').textContent = '지도로'; $('next').hidden = false; buttons();
    (warring.undo ? $('go') : $('next')).focus({ preventScroll: true });
    brief();
  };
  new MutationObserver(() => { // after the one of the story, which puts both buttons back
    if (!$('panel').hidden && battle.conquest && battle.over) { buttons(); return; }
    if (document.body.classList.contains('warover')) { $('go').hidden = false; $('next').classList.remove('second'); }
    if (!$('panel').hidden) tidy();
  }).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- in the usual screens ---------- */
  const scores = refreshScore, hud = refreshHud;
  refreshScore = () => {
    scores();
    const g = battle.conquest;
    if (!g?.until || battle.over || baseNews()) return;
    const behind = starsOf(0) < starsOf(1), t = missionClock(g.until - battle.time);
    $('now').textContent = behind ? `${t} 남음. 점수가 줄고 있으니 ★을 빼앗으세요` : `${t}만 더 버티면 방어에 성공합니다`; $('now').className = behind ? 'bad' : 'good';
  };
  refreshHud = () => { hud(); if (battle.conquest && !chart.naval) $('pop').textContent = `${fielded(me)}/${battle.conquest.power[me].cap}`; };
  $('help').addEventListener('click', () => { // after controls.js has filled the page
    const g = battle.conquest; if (!g || $('panel').hidden) return;
    $('title').textContent = `${WAR_AT[g.region].name} ${g.kind === 'attack' ? '공격' : '방어'}`;
    if (g.until) $('story').textContent = `${missionClock(g.until - battle.time)} 더 버티면 방어에 성공합니다. 지금 점수는 아군 ${Math.ceil(score[0])}, 적 ${Math.ceil(score[1])}입니다.${styleStory()}`;
  });
  function brief() {
    const s = warring.saved.now, wins = warring.saved.wins, best = wins.length ? Math.min(...wins.map(w => w.turns)) : 0;
    $('conquestbrief').innerHTML = `${s && !s.over ? `<p><b>${s.turn}번째 턴</b>, ${s.camps ? `${s.camps.length}파전, ` : ''}${FACTIONS[s.side].name}, 지역 ${Object.values(s.owner).filter(o => o === 0).length} / ${WAR_LAND.length}, 군 분대 ${s.army.length}개</p><p>난이도는 전투마다 바꿀 수 있습니다.</p>` : `<p>지역마다 인력, 연료, 전차, 폭격 같은 혜택을 줍니다. 어디부터 빼앗을지 고르고, 적의 반격을 막으며 적 사령부까지 나아가세요. 3파전과 4파전에서는 다른 군끼리도 땅을 다툽니다.</p><p>살아남은 분대는 계급을 유지한 채 다음 전투로 갑니다. 진행은 이 브라우저에 저장됩니다.</p>`}${wins.length ? `<p>지금까지 ${wins.length}번 이겼습니다. 가장 빠른 승리는 ${best}턴입니다.</p>` : ''}`;
    document.body.classList.toggle('warring', !!s && !s.over);
  }
  function dress() { // the start screen while the campaign is chosen
    brief();
    if (!warring.chosen() || $('levels').hidden || (battle.over && battle.conquest)) return;
    $('title').textContent = '점령 캠페인'; $('story').textContent = `지역 ${WAR_LAND.length}곳으로 된 큰 지도에서 한 곳씩 빼앗아 적 사령부를 점령합니다. 네 군까지 함께 겨룰 수 있습니다.`;
    $('go').textContent = warring.saved.now && !warring.saved.now.over ? '캠페인 이어하기' : '캠페인 시작';
  }
  $('mode').addEventListener('change', dress); addEventListener('mapchosen', () => { if (warring.layer.hidden) dress(); }); addEventListener('battlefieldready', dress);
  brief();
  conquest = { state: () => warring.saved, open: toLand };
}
