// The screens of the conquest campaign and its progress, kept in this browser. Everything between two battles is drawn in a layer of its own (#war); the battles are ordinary ones that start
// through the same button as every other (#go), as in the story (sagascreen.js). The rules are in conquest.js, the picture of the land in conquestmap.js.
// From outside only the mode's radio button is needed: with [name=mode][value=conquest] chosen, #go opens the layer.
'use strict';
const conquest = (() => {
  const KEY = 'pixelwar-conquest', first = { title: $('title').textContent, story: $('story').textContent }, layer = document.createElement('div'), safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  layer.id = 'war'; layer.hidden = true; document.body.append(layer);
  const levels = () => [...document.querySelectorAll('input[name=level]')], level = () => +document.querySelector('input[name=level]:checked').value, levelName = k => levels()[k]?.parentNode.textContent.trim() || '';
  const chosen = () => $('mode').querySelector('[value=conquest]').checked, clockOf = t => t >= 3600 ? `${Math.floor(t / 3600)}시간 ${Math.floor(t / 60) % 60}분` : `${Math.floor(t / 60)}분 ${Math.round(t) % 60}초`;
  let saved = { now: null, wins: [] }, next = null, undo = null, view = { kind: 'turn' }; // now: the campaign under way; wins: { side, level, turns, at } of every one that was won. undo: the campaign before the battle just lost, and that battle
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY)), s = v?.now;
      if (Array.isArray(v?.wins)) saved.wins = v.wins.filter(w => w && w.turns > 0 && FACTIONS[w.side]).slice(-50);
      if (s && s.v === 1 && FACTIONS[s.side] && Array.isArray(s.army) && s.army.every(m => UNITS[m.type]) && Array.isArray(s.fallen) && s.stock.every(Number.isFinite)) {
        for (const r of WAR_LAND) { if (s.owner[r.id] !== 0 && s.owner[r.id] !== 1) s.owner[r.id] = 1; s.guards[r.id] = clamp(s.guards[r.id] | 0, 0, WAR.guards); } // a region that came later is the enemy's
        s.worn ||= {}; saved.now = s;
      }
    } catch { /* private window or damaged: no campaign yet */ }
  }
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not kept */ } };

  /* ---------- pieces ---------- */
  const nameFor = type => warUnit(saved.now.side, type).name, pips = (n, of, word) => `<span class="pipes" role="img" aria-label="${word} ${of} 가운데 ${n}">${Array.from({ length: of }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const money = ([man, fuel]) => `<span class="cash">${man ? `<u data-icon="man">${man}</u>` : ''}${fuel ? `<u data-icon="fuel">${fuel}</u>` : ''}</span>`;
  const manWords = (m, note = '') => `<canvas aria-hidden="true"></canvas><span><b>${safe(m.name)}</b><small>${m.rank ? `<span class="rank">${stripes(m.rank)}</span> ${VET.names[m.rank]}, ` : ''}${note || (m.fights ? `전투\u00a0${m.fights}번, 처치\u00a0${m.down}` : '첫\u00a0전투')}</small></span>`;
  const drawMen = (root, types) => root.querySelectorAll('[data-face] canvas').forEach((c, k) => unitPortrait(c, faceOf(types[k], saved.now.side)));
  const ordered = list => [...list].sort((a, b) => warWorth(b) - warWorth(a)), skyWords = q => `${q.night ? '밤' : '낮'}, ${document.querySelector(`input[name=fall][value=${q.fall}]`)?.parentNode.textContent.trim() || '맑음'}`;
  const percent = v => `${Math.round(v * 100)}%`;

  /* ---------- the layer: a bar, the land, and a page beside it ---------- */
  function open(to = { kind: 'turn' }) {
    $('panel').hidden = true; document.body.classList.add('inwar'); layer.hidden = false; view = to;
    layer.innerHTML = `<div class="warbar"></div><div class="warfield" tabindex="-1"><div class="warboard"><canvas aria-hidden="true"></canvas>${WAR_LAND.map(r => `<button type="button" class="spot" data-region="${r.id}" style="left:${r.at[0] / WAR_PIC[0] * 100}%;top:${r.at[1] / WAR_PIC[1] * 100}%"><b data-icon="${WAR_KINDS[r.kind].icon}">${r.name}</b><span></span></button>`).join('')}</div></div><aside class="warside" aria-live="polite"></aside>`;
    size(); show(); centre();
  }
  function close() { layer.hidden = true; layer.innerHTML = ''; document.body.classList.remove('inwar'); }
  function size() { // whole pixels of the screen for every pixel of the picture; on a narrow screen the land is wider than the window and slides
    const field = layer.querySelector('.warfield'), board = layer.querySelector('.warboard'); if (!field) return;
    const dpr = window.devicePixelRatio || 1, w = field.clientWidth, h = field.clientHeight; let k = Math.floor(Math.min(w / WAR_PIC[0], h / WAR_PIC[1]) * dpr) / dpr;
    if (WAR_PIC[0] * k < 760) k = Math.ceil(1.6 * dpr) / dpr;
    board.style.width = WAR_PIC[0] * k + 'px'; board.style.height = WAR_PIC[1] * k + 'px';
  }
  addEventListener('resize', size);
  function centre() { // the front in the middle of what is seen
    const field = layer.querySelector('.warfield'), s = saved.now, board = layer.querySelector('.warboard'), id = view.region || s.siege?.to, spots = id ? [WAR_AT[id]] : warTargets(s).map(k => WAR_AT[k]);
    if (!spots.length) return;
    const at = n => spots.reduce((a, r) => a + r.at[n], 0) / spots.length / WAR_PIC[n];
    field.scrollLeft = at(0) * board.offsetWidth - field.clientWidth / 2; field.scrollTop = at(1) * board.offsetHeight - field.clientHeight / 2;
  }
  function show(focus) {
    const s = saved.now, side = layer.querySelector('.warside'), targets = s.over ? [] : warTargets(s), pay = warPay(s), land = Object.values(s.owner).filter(o => o === 0).length, mine = warLinked(s, 0);
    if (s.over) view = { kind: 'end' }; else if (s.siege && !(view.kind === 'muster' && view.job.kind === 'defend')) view = { kind: 'siege' };
    const roomy = v => ['army', 'muster', 'end'].includes(v), back = roomy(layer.dataset.view) && !roomy(view.kind); layer.dataset.view = view.kind; // on a phone these pages take the place of the land (conquest.css)
    const locked = !!(s.siege || s.over), radio = warHas(s, 0, 'radio') > 0, warned = !s.siege && radio && warCan(s, s.threat) ? s.threat.to : null;
    layer.querySelector('.warbar').innerHTML = `<h1><span>점령 캠페인</span> ${s.turn}번째 턴</h1><p class="purse"><span data-icon="man" title="인력"><b>${s.stock[0]}</b> <small>+${pay[0]}</small></span><span data-icon="fuel" title="연료"><b>${s.stock[1]}</b> <small>+${pay[1]}</small></span><span data-icon="flag" title="지역"><b>${land}</b> <small>/ ${WAR_LAND.length}</small></span></p>
      <div class="acts"><button type="button" data-do="turn" ${view.kind === 'turn' ? 'aria-pressed="true"' : ''} ${locked ? 'disabled' : ''}>상황</button><button type="button" data-do="army" ${view.kind === 'army' ? 'aria-pressed="true"' : ''} ${locked ? 'disabled' : ''}>군 ${s.army.length}/${WAR.most}</button><button type="button" data-do="wait" ${locked ? 'disabled' : ''}>턴 넘기기</button><button type="button" data-do="leave">나가기</button></div>`;
    const pick = view.region || view.job?.region || s.siege?.to || null;
    for (const b of layer.querySelectorAll('.spot')) {
      const id = b.dataset.region, own = s.owner[id] === 0, target = targets.includes(id), r = WAR_AT[id];
      b.className = `spot ${own ? 'ours' : 'theirs'}${target ? ' open' : ''}${own && !mine.has(id) ? ' cut' : ''}${id === s.siege?.to || id === warned ? ' hot' : ''}`; b.setAttribute('aria-pressed', id === pick); b.disabled = locked;
      b.lastChild.innerHTML = own ? pips(s.guards[id], WAR.guards, '수비대') : pips(r.strength, 3, '적의 세기');
      b.setAttribute('aria-label', `${r.name}, ${WAR_KINDS[r.kind].name}, ${own ? `아군, 수비대 ${s.guards[id]}` : `적군, 세기 ${r.strength}${target ? ', 공격할 수 있음' : ''}`}`);
    }
    paintWar(layer.querySelector('.warboard canvas'), s, { pick, open: targets, siege: s.siege?.to || warned });
    side.innerHTML = { turn: turnPage, region: regionPage, army: armyPage, muster: musterPage, siege: siegePage, end: endPage, ask: askPage }[view.kind](s); side.scrollTop = 0;
    const drawn = { army: () => [...ordered(s.army).map(m => m.type), ...recruits()], muster: () => view.list.map(m => m.type), end: () => ordered(s.army).map(m => m.type) }[view.kind];
    if (drawn) drawMen(side, drawn());
    const small = side.querySelector('canvas.field'); if (small) smallMap(small, WAR_AT[pick]);
    if (back) { size(); centre(); }
    if (focus) (side.querySelector(focus) || layer.querySelector(focus))?.focus({ preventScroll: true });
  }
  function smallMap(c, r) { // the picture on the card of the same battlefield
    const m = warGround(r), from = m.naval ? document.querySelector(`#seas input[value="${r.map}"]`)?.parentNode.querySelector('canvas') : document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`)?.parentNode.querySelector('canvas');
    if (!from?.width) { c.remove(); return; }
    c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0);
  }

  /* ---------- the pages beside the land ---------- */
  const seen = (s, r) => r.links.some(k => WAR_AT[k].kind === 'post' && s.owner[k] === 0 && warLinked(s, 0).has(k));
  const has = (s, t) => { const p = warPower(s, t, { strength: 1 }), base = warPower({ ...s, turn: 1 }, t, { strength: 1 }); return { cap: p.cap, men: t ? p.men : base.men, fuel: p.fuel, works: p.works, air: p.air }; };
  function turnPage(s) {
    const a = has(s, 0), b = has(s, 1), radio = warHas(s, 0, 'radio') > 0, t = warCan(s, s.threat) ? s.threat : null, yes = v => v ? '있음' : '없음';
    return `<div class="body"><h2>${s.turn === 1 ? '전쟁이 시작됐습니다' : '지금 상황'}</h2>${s.news.length ? `<ul class="news">${s.news.map(n => `<li>${safe(n)}</li>`).join('')}</ul>` : s.turn === 1 ? '<p>적 사령부를 점령하면 이깁니다. 한 턴에 한 지역을 공격할 수 있고, 그 뒤에 적이 반격할 수 있습니다.</p>' : ''}
      <p class="tip">${warTargets(s).length ? '지도에서 밝은 파란 지역을 눌러 공격할 곳을 고르세요.' : ''}</p>
      ${t ? radio ? `<p class="alarm"><b>통신소 보고</b> 이번 턴이 끝나면 적이 ${josa(WAR_AT[t.to].name, '을', '를')} 칩니다. ${WAR_AT[t.from].name}에서 옵니다. 수비대를 늘리거나 그곳을 먼저 빼앗으세요.</p>` : '<p class="alarm">적이 어딘가로 부대를 모으고 있습니다. 통신소를 차지하면 어디를 노리는지 미리 압니다.</p>' : radio && s.turn > WAR.peace ? '<p class="calm">통신소 보고: 이번 턴에는 적의 공격 준비가 보이지 않습니다.</p>' : ''}
      <h3>땅이 전투에 주는 힘</h3><table><thead><tr><td></td><th>아군</th><th>적</th></tr></thead><tbody><tr><th>인력 수입</th><td>${percent(a.men)}</td><td>${percent(b.men)}</td></tr><tr><th>연료 수입</th><td>${percent(a.fuel)}</td><td>${percent(b.fuel)}</td></tr><tr><th>공장 전차</th><td>${a.works}대</td><td>${b.works}대</td></tr><tr><th>폭격, 공수부대</th><td>${yes(a.air)}</td><td>${yes(b.air)}</td></tr><tr><th>병력 상한</th><td>${a.cap}명</td><td>지역마다 다름</td></tr><tr><th>출전 분대</th><td>${warSlots(s)}개</td><td></td></tr></tbody></table>
      <p class="sub">사령부와 이어진 지역만 힘이 됩니다. 길이 끊긴 적의 지역은 항복합니다. 땅을 넓히고 턴이 지날수록 적도 더 단단히 막습니다.</p></div>
      <div class="foot"><button type="button" data-do="ask">처음부터 다시</button></div>`;
  }
  function regionPage(s) {
    const r = WAR_AT[view.region], kind = WAR_KINDS[r.kind], own = s.owner[r.id] === 0, here = warGround(r), target = warTargets(s).includes(r.id), foe = warPower(s, 1, r), why = own ? warWhyNoGuard(s, r.id) : '', fed = warLinked(s, own ? 0 : 1).has(r.id);
    const type = here.naval ? '해상전' : here.indoor ? '실내전' : '';
    const threats = [s.worn[r.id] ? `지난 공격 ${s.worn[r.id]}번으로 이곳의 적이 지쳤습니다` : '', here.indoor || here.naval || !foe.works ? '' : `4분 무렵 공장에서 전차 ${foe.works}대가 옵니다`, foe.air && !here.indoor && !here.naval ? '비행장이 있어 폭격과 공수부대를 부릅니다' : '', here.naval && foe.ports ? `항구 덕분에 구축함이 ${foe.ports}척 더 있습니다` : ''].filter(Boolean);
    return `<div class="body"><p class="sub">${own ? '아군 지역' : '적 지역'}, ${kind.name}</p><h2>${r.name}</h2><canvas class="field" aria-hidden="true"></canvas>
      <p><b data-icon="${kind.icon}" class="gift">${kind.line}</b></p><p>턴마다 ${money(kind.pay)}</p>
      <dl><dt>전장</dt><dd>${here.name}${type ? `, <b>${type}</b>` : ''}</dd>${own ? `<dt>수비대</dt><dd>${s.guards[r.id]} / ${WAR.guards}</dd>` : `<dt>적의 세기</dt><dd>${pips(r.strength, 3, '세기')}</dd><dt>날씨</dt><dd>${here.indoor ? '실내' : skyWords(warSky(s, r))}</dd>`}</dl>
      ${!own && seen(s, r) ? '<p class="calm">옆 관측소가 적을 지켜봅니다. 이곳에서는 적의 조준이 나빠집니다.</p>' : ''}${own ? `<p class="sub">수비대가 많을수록 적이 덜 노리고, 전투를 맡겼을 때 잘 막습니다. 직접 지킬 때는 수비대가 처음부터 함께 싸웁니다.</p>${fed ? '' : '<p class="alarm">사령부와 길이 끊겨 아무것도 보내지 못합니다.</p>'}` : `${threats.length ? `<ul class="news">${threats.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${target ? '' : '<p class="calm">맞닿은 아군 지역이 없어 아직 공격할 수 없습니다.</p>'}`}</div>
      <div class="foot">${own ? `<button type="button" class="main" data-do="guard" ${why ? 'disabled' : ''}>수비대 늘리기 ${money([WAR.guardPrice, 0])}</button>${why ? `<span class="sub">${why}</span>` : ''}` : target ? '<button type="button" class="main" data-do="attack">공격 준비</button>' : ''}<button type="button" data-do="turn">닫기</button></div>`;
  }
  const recruits = () => WAR_TYPES;
  function armyPage(s) {
    const men = ordered(s.army), drilled = warHas(s, 0, 'camp') > 0;
    return `<div class="body"><h2>군, 분대 ${men.length} / ${WAR.most}</h2><p class="sub">살아남은 분대는 계급을 유지한 채 다음 전투로 가고, 전멸하면 돌아오지 않습니다. 전투에서 새로 뽑아 계급을 얻은 분대도 두 개까지 군에 남습니다.</p>
      <ul class="crew">${men.map(m => `<li class="man" data-face>${manWords(m)}<button type="button" class="tiny" data-do="release" data-id="${m.id}" aria-label="${safe(m.name)} 해산">${view.sure === m.id ? '정말 해산' : '해산'}</button></li>`).join('') || '<li>남은 분대가 없습니다. 전투마다 신병 분대 두 개가 나옵니다.</li>'}</ul>
      <h3>분대 모으기${drilled ? ', 훈련소에서 숙련으로 옵니다' : ''}</h3><div class="crew shop">${recruits().map(t => { const why = warWhyNot(s, t); return `<button type="button" class="man${why ? ' no' : ''}" data-face data-do="recruit" data-type="${t}" ${why ? `title="${why}"` : ''}><canvas aria-hidden="true"></canvas><span><b>${nameFor(t)}</b>${t === 'tank' && !warHas(s, 0, 'works') ? '<small>공장 필요</small>' : money(warPrice(s, t))}</span></button>`; }).join('')}</div>
      ${s.fallen.length ? `<h3>기억할 이름</h3><ul class="names">${s.fallen.slice(-30).map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${WAR_AT[m.at]?.name || ''}</span></li>`).join('')}</ul>` : ''}</div><div class="foot"><button type="button" data-do="turn">닫기</button><span class="sub say" role="status">${view.say || ''}</span></div>`;
  }
  function musterPage(s) {
    const { job } = view, r = WAR_AT[job.region], here = warGround(r), slots = warSlots(s), attack = job.kind === 'attack', guests = warPower(s, 0, r).works;
    view.list = here.naval ? [] : ordered(s.army).sort((a, b) => warFits(b, r) - warFits(a, r));
    return `<div class="body"><p class="sub">${attack ? '공격' : '방어'}, ${here.name}${here.indoor ? '' : `, ${skyWords(warSky(s, r))}`}, 난이도 ${levelName(level())}</p><h2>${r.name}</h2>
      <ol class="goals">${(attack || here.naval ? [here.naval ? '★을 더 오래 쥐거나 적의 배를 가라앉혀 적 점수를 0으로 만드세요' : '★을 더 오래 쥐어 적 점수를 0으로 만들거나 적 본부를 점령하세요', `양쪽 모두 ${WAR.score}점으로 시작합니다`] : [`${WAR.until / 60}분을 버티면 지켜 냅니다`, '점수가 0이 되거나 본부를 빼앗기면 이 지역을 잃습니다']).map(t => `<li>${t}</li>`).join('')}</ol>
      ${here.naval ? '<p>바다에서는 군의 분대와 지휘관이 쉬고, 함대가 대신 싸웁니다.</p>' : `<h3>출전할 분대 <span class="count" role="status">${job.picks.length} / ${slots}</span></h3><div class="crew">${view.list.map(m => `<button type="button" class="man" data-face data-do="pick" data-id="${m.id}" aria-pressed="${job.picks.includes(m.id)}" ${warFits(m, r) ? '' : 'disabled'}>${manWords(m, warFits(m, r) ? '' : '건물 안에 못 들어갑니다')}</button>`).join('') || '<p>남은 분대가 없어 신병 분대 두 개가 나갑니다.</p>'}</div><p class="sub">${UNITS[s.boss]?.name || '지휘관'}가 함께 갑니다.${guests && !here.indoor ? ` 4분이 지나면 공장에서 전차 ${guests}대가 차례로 옵니다.` : ''}${!attack && s.guards[r.id] ? ` 수비대 ${s.guards[r.id]}개도 함께 싸웁니다.` : ''} 출전하지 않는 분대는 안전합니다.</p>`}</div>
      <div class="foot"><button type="button" class="main" data-do="fight">출전</button><button type="button" data-do="back">뒤로</button></div>`;
  }
  function siegePage(s) {
    const a = s.siege, r = WAR_AT[a.to], odds = warOdds(s, a, level());
    return `<div class="body"><p class="sub">적의 반격</p><h2>적이 ${josa(r.name, '을', '를')} 공격합니다</h2>${s.news.length ? `<ul class="news">${s.news.map(n => `<li>${safe(n)}</li>`).join('')}</ul>` : ''}<canvas class="field" aria-hidden="true"></canvas>
      <dl><dt>어디서</dt><dd>${WAR_AT[a.from].name}</dd><dt>적의 세기</dt><dd>${pips(a.power, 3, '세기')}</dd><dt>수비대</dt><dd>${s.guards[a.to]} / ${WAR.guards}</dd></dl>
      <p>${WAR_KINDS[r.kind].line}.</p>${r.id === 'home' ? '<p class="alarm"><b>사령부입니다.</b> 빼앗기면 전쟁에서 집니다.</p>' : ''}<p class="sub">직접 지키면 ${warGround(r).naval ? '함대로 싸워 이겨야 합니다' : `${WAR.until / 60}분만 버티면 됩니다`}. 맡기면 전투 없이 결과가 바로 나옵니다.</p></div>
      <div class="foot"><button type="button" class="main" data-do="defend">직접 지키기</button><button type="button" data-do="entrust">수비대에 맡기기, 막을 확률 ${percent(odds)}</button></div>`;
  }
  function askPage() { return '<div class="body"><h2>캠페인을 처음부터 다시 할까요?</h2><p>지금까지 얻은 지역과 군은 지워지고 되돌릴 수 없습니다. 진영과 지휘관을 새로 고릅니다.</p></div><div class="foot"><button type="button" class="main" data-do="turn">계속하기</button><button type="button" data-do="reset">지우고 다시</button></div>'; }
  function endPage(s) {
    const won = s.over === 'won', men = ordered(s.army);
    return `<div class="body"><h2>${won ? '적 사령부를 점령했습니다' : '사령부를 빼앗겼습니다'}</h2><p>${won ? `${s.turn}턴 만에 전쟁이 끝났습니다.` : `${s.turn}턴을 버텼지만 전쟁에서 졌습니다.`}</p>
      <dl><dt>전투</dt><dd>${s.fights}번 가운데 ${s.won}번 승리</dd><dt>전투 시간</dt><dd>${clockOf(s.time)}</dd><dt>차지한 지역</dt><dd>${Object.values(s.owner).filter(o => o === 0).length} / ${WAR_LAND.length}</dd><dt>난이도</dt><dd>${levelName(s.level ?? level())}</dd></dl>
      ${men.length ? `<h3>끝까지 함께한 분대</h3><ul class="crew">${men.map(m => `<li class="man" data-face>${manWords(m)}</li>`).join('')}</ul>` : ''}${s.fallen.length ? `<h3>기억할 이름</h3><ul class="names">${s.fallen.map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${WAR_AT[m.at]?.name || ''}</span></li>`).join('')}</ul>` : ''}</div>
      <div class="foot"><button type="button" class="main" data-do="reset">새 캠페인</button></div>`;
  }

  layer.addEventListener('click', e => {
    const b = e.target.closest('button'), s = saved.now; if (!b || !s) return;
    const id = +b.dataset.id, go = (to, focus = '.foot .main, .foot button') => { view = to; show(focus); };
    if (b.dataset.region) { hear('tick'); go({ kind: 'region', region: b.dataset.region }); return; }
    const act = {
      turn: () => go({ kind: 'turn' }, '[data-do=turn]'), army: () => go({ kind: 'army' }, '[data-do=army]'), ask: () => go({ kind: 'ask' }), leave,
      wait() { warWait(s, level()); save(); go({ kind: 'turn' }, '[data-do=wait]'); centre(); },
      guard() { if (warGuard(s, view.region)) { hear('ack'); save(); } show('[data-do=guard]:not(:disabled), .foot button:not(:disabled)'); },
      recruit() { const m = warRecruit(s, b.dataset.type); hear(m ? 'ready' : 'no'); view.say = m ? `${safe(m.name)} 합류` : warWhyNot(s, b.dataset.type); if (m) save(); const top = layer.querySelector('.body').scrollTop; show(`[data-type=${b.dataset.type}]`); layer.querySelector('.body').scrollTop = top; },
      release() { if (view.sure === id) { s.army = s.army.filter(m => m.id !== id); view.sure = null; save(); } else view.sure = id; const top = layer.querySelector('.body').scrollTop; show(`[data-id="${id}"], .foot button`); layer.querySelector('.body').scrollTop = top; },
      attack() { const r = WAR_AT[view.region]; go({ kind: 'muster', job: { kind: 'attack', region: r.id, picks: warPicks(s, r) } }); },
      defend() { const r = WAR_AT[s.siege.to]; go({ kind: 'muster', job: { kind: 'defend', region: r.id, picks: warPicks(s, r) } }); },
      entrust() { const held = warLeave(s, level()); hear(held ? 'taken' : 'losing'); save(); go({ kind: 'turn' }, '[data-do=turn]'); },
      pick() {
        const { job } = view, on = job.picks.includes(id);
        if (!on && job.picks.length >= warSlots(s)) { hear('no'); layer.querySelector('.count').textContent = `${warSlots(s)}개까지입니다. 먼저 하나를 빼세요`; return; }
        job.picks = on ? job.picks.filter(k => k !== id) : [...job.picks, id]; const top = layer.querySelector('.body').scrollTop; show(`[data-id="${id}"]`); layer.querySelector('.body').scrollTop = top;
      },
      back() { go(s.siege ? { kind: 'siege' } : { kind: 'region', region: view.job.region }); },
      fight() { fight({ ...view.job, sky: warSky(s, WAR_AT[view.job.region]) }); },
      reset() { saved.now = null; save(); leave(); setTimeout(() => pages.show('setup')); },
    }[b.dataset.do];
    act?.();
  });
  layer.addEventListener('keydown', e => { if (e.code !== 'Escape' || !saved.now) return; e.stopPropagation(); if (view.kind === 'turn' || saved.now.siege || saved.now.over) leave(); else { view = { kind: 'turn' }; show('[data-do=turn]'); } });
  { let from = null; // a mouse drags the land when it is larger than the window; a finger does so by itself
    layer.addEventListener('pointerdown', e => { const f = e.target.closest('.warfield'); if (f && e.pointerType === 'mouse' && !e.target.closest('button')) from = [f, e.clientX + f.scrollLeft, e.clientY + f.scrollTop]; });
    addEventListener('pointermove', e => { if (from) { from[0].scrollLeft = from[1] - e.clientX; from[0].scrollTop = from[2] - e.clientY; } }); addEventListener('pointerup', () => { from = null; }); }

  /* ---------- the battle ---------- */
  function fight(job) { // the button that starts every match does it
    const m = warGround(WAR_AT[job.region]), kept = skyPick, begin = () => { next = job; skyPick = job.sky; fresh = true; close(); beginSides(saved.now.side, saved.now.foe); $('go').click(); skyPick = kept; };
    if (m === chart) return begin();
    layer.innerHTML = '<div class="wait" role="status"><b>전장을 그리는 중</b></div>';
    addEventListener('mapchosen', () => setTimeout(begin), { once: true });
    const input = !m.naval && document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    if (!input) return chooseMap(m); // a sea has no card there
    input.disabled = false; input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); // as if its card had been pressed
  }
  const tidy = () => { $('warnews')?.remove(); document.body.classList.remove('warover'); };
  const buttons = () => { $('go').hidden = !undo; $('next').classList.toggle('second', !!undo); }; // only a battle that was lost can be fought again
  const jobOf = g => ({ kind: g.kind, region: g.region, picks: g.picks, sky: battle.sky });
  document.addEventListener('click', e => { // before the buttons' own work
    const b = e.target.closest('#go,#again,#next');
    if (!b || next) return;
    const g = battle.conquest, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (g && b.id === 'again') { if (saved.now?.run === g.run) { next = jobOf(g); beginSides(saved.now.side, saved.now.foe); } return; }
    if (g && battle.over && b.id === 'next') { stop(); $('next').hidden = true; tidy(); toLand(); return; }
    if (g && battle.over === 'lost' && b.id === 'go' && undo) { stop(); tidy(); saved.now = undo.before; save(); const { job } = undo; undo = null; fight(job); return; }
    if (b.id === 'go' && chosen() && (fresh || battle.over)) { stop(); tidy(); if (!saved.now) begin(); toLand(); }
  }, true);
  function begin() { // a new campaign, with what is chosen on the page
    const side = sidePicked(), boss = BOSSES[bossPicked()]?.side === side ? bossPicked() : bossesOf(side)[0];
    beginSides(side, foePicked(side)); saved.now = newWar(side, drawSides()[1], boss); save(); // drawSides() knows who fights whom
  }
  const clear = () => { drop(); picked.clear(); before.clear(); newBattle(); fresh = true; }; // the battle behind it is over and done with, or controls.js would open its result again
  function toLand() { running = false; if (halted) setHalted(false); undo = null; if (!saved.now) begin(); clear(); open(); }
  function leave() { // back to the start screen
    close(); tidy(); running = false; if (halted) setHalted(false);
    clear();
    $('title').textContent = first.title; $('story').textContent = first.story; $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest(); matchSave.read(); dress(); $('go').focus({ preventScroll: true });
  }

  { const was = sidePicked; sidePicked = () => chosen() && saved.now ? saved.now.side : was(); }
  const starts = campaign.begin, over = campaign.over, rest = campaign.rest, bosses = chooseBosses;
  campaign.begin = lv => {
    const job = next; next = null;
    if (!job || !saved.now) return starts(lv);
    $('next').hidden = true; $('go').classList.remove('second'); battle.level = lv;
    const r = WAR_AT[job.region]; if (chart.naval) beginFleet();
    beginConquest(saved.now, job);
    battle.record = { mode: 'conquest', name: '점령 캠페인', rates: !chart.naval, note: `${r.name} ${job.kind === 'attack' ? '공격' : '방어'}` };
    say(`${r.name} ${job.kind === 'attack' ? '공격' : '방어'}`);
  };
  chooseBosses = () => {
    const g = battle.conquest; if (!g) return bosses();
    if (chart.naval) return;
    const foes = bossesOf(sideOf(1)), own = saved.now?.boss;
    beginBoss(BOSSES[own]?.side === sideOf(0) ? own : anyBoss(0), foes[(WAR_LAND.indexOf(WAR_AT[g.region]) + (g.kind === 'defend' ? g.turn : 0)) % foes.length]);
    battle.style = ['plain', warStyle(g)];
  };
  campaign.rest = () => { rest(); dress(); };
  campaign.over = won => {
    const g = battle.conquest;
    if (!g) return over(won);
    const s = saved.now, r = WAR_AT[g.region], counts = s && s.run === g.run && s.turn === g.turn && !s.over && (g.kind === 'defend' ? s.siege?.to === g.region : !s.siege && s.owner[g.region] === 1), names = list => list.map(m => `<b>${safe(m.name)}</b>`).join(', ');
    $('title').textContent = `${r.name}: ${won ? g.kind === 'attack' ? '점령' : '방어 성공' : g.kind === 'attack' ? '공격 실패' : '빼앗김'}`;
    if (battle.how === 'until') $('story').textContent = `${clockOf(g.until)}를 버텨 냈습니다. 아군 ${lost[0]}명과 적군 ${lost[1]}명이 쓰러졌습니다.`;
    tidy(); undo = null;
    let rows = ['이 전투를 시작한 뒤에 캠페인이 달라져서 결과가 지도에 남지 않습니다.'];
    if (counts) {
      const was = warCopy(s), news = conquestAfter(s, won, battle.level);
      if (!won) undo = { before: was, job: jobOf(g) };
      if (s.over === 'won') { saved.wins.push({ side: s.side, level: s.level, turns: s.turn, at: Date.now() }); saved.wins = saved.wins.slice(-50); }
      rows = [...news.land.map(safe), news.up.length && `진급: ${news.up.map(m => `<b>${safe(m.name)}</b> ${VET.names[m.rank]}`).join(', ')}`, news.joined.length && `군에 새로 들어온 분대: ${names(news.joined)}`, news.fallen.length && `돌아오지 못한 분대: ${names(news.fallen)}`, won && !s.over && !chart.naval && `수비대 ${s.guards[r.id]}개가 남았습니다.`, !won && '다시 싸우면 이 전투를 시작하기 전으로 돌아갑니다.'].filter(Boolean);
      save();
    }
    $('story').insertAdjacentHTML('afterend', `<div id="warnews" data-on="result">${rows.map(q => `<p>${q}</p>`).join('')}</div>`);
    document.body.classList.add('warover');
    $('go').textContent = '다시 싸우기'; $('go').classList.remove('second');
    $('next').textContent = '지도로'; $('next').hidden = false; buttons();
    (undo ? $('go') : $('next')).focus({ preventScroll: true });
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
    $('now').textContent = behind ? `${t} 남음. 점수가 줄고 있으니 ★을 빼앗으세요` : `${t}만 더 버티면 지켜 냅니다`; $('now').className = behind ? 'bad' : 'good';
  };
  refreshHud = () => { hud(); if (battle.conquest && !chart.naval) $('pop').textContent = `${fielded(me)}/${battle.conquest.power[me].cap}`; };
  $('help').addEventListener('click', () => { // after controls.js has filled the page
    const g = battle.conquest; if (!g || $('panel').hidden) return;
    $('title').textContent = `${WAR_AT[g.region].name} ${g.kind === 'attack' ? '공격' : '방어'}`;
    if (g.until) $('story').textContent = `${missionClock(g.until - battle.time)} 더 버티면 지켜 냅니다. 지금 점수는 아군 ${Math.ceil(score[0])}, 적 ${Math.ceil(score[1])}입니다.${styleStory()}`;
  });
  function brief() {
    const s = saved.now, wins = saved.wins, best = wins.length ? Math.min(...wins.map(w => w.turns)) : 0;
    $('conquestbrief').innerHTML = `${s && !s.over ? `<p><b>${s.turn}번째 턴</b>, ${FACTIONS[s.side].name}, 지역 ${Object.values(s.owner).filter(o => o === 0).length} / ${WAR_LAND.length}, 군 분대 ${s.army.length}개</p><p>난이도는 전투마다 바꿀 수 있습니다.</p>` : `<p>지역마다 인력, 연료, 전차, 폭격 같은 힘을 줍니다. 무엇부터 빼앗을지 고르고, 적의 반격을 막으며 적 사령부까지 나아가세요.</p><p>살아남은 분대는 계급을 유지한 채 다음 전투로 갑니다. 진행은 이 브라우저에 저장됩니다.</p>`}${wins.length ? `<p>지금까지 ${wins.length}번 이겼습니다. 가장 빠른 승리는 ${best}턴입니다.</p>` : ''}`;
    document.body.classList.toggle('warring', !!s && !s.over);
  }
  function dress() { // the start screen while the campaign is chosen
    brief();
    if (!chosen() || $('levels').hidden || (battle.over && battle.conquest)) return;
    $('title').textContent = '점령 캠페인'; $('story').textContent = `지역 ${WAR_LAND.length}곳으로 된 큰 지도에서 한 곳씩 빼앗아 적 사령부를 점령합니다.`;
    $('go').textContent = saved.now && !saved.now.over ? '캠페인 이어하기' : '캠페인 시작';
  }
  $('mode').addEventListener('change', dress); addEventListener('mapchosen', () => { if (layer.hidden) dress(); }); addEventListener('battlefieldready', dress);
  brief();
  return { state: () => saved, open: toLand };
})();
