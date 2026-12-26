// The story mode around a battle: what is said, the battle itself, the radio, and the usual screens. The pages are in sagascreen.js.
'use strict';
let saga;
{
  Object.assign(telling, { tell, fight, leave });
  const sides = ch => beginSides(SAGAS[telling.tale].side, ch.foe); // foe: the enemy's faction when it is not the usual one
  /* ---------- what is said before and after ---------- */
  function ground(ch, then) { // the battlefield of a chapter under its own sky, quiet
    const m = groundOf(ch), ready = () => {
      const kept = skyPick; skyPick = ch.sky; running = false; if (halted) setHalted(false);
      drop(); picked.clear(); before.clear(); sides(ch); newBattle(telling.level()); fresh = true; skyPick = kept;
      lightGoal.fill(4); then();
    };
    if (m === chart) return ready();
    telling.page('<div class="card" role="status"><b>전장을 그리는 중</b></div>', '');
    addEventListener('mapchosen', () => setTimeout(ready), { once: true });
    if (m.naval || !MAPS.includes(m)) return chooseMap(m); // has no card
    const input = document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    input.disabled = false; input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); // as if its card had been pressed
  }
  let look = null; // where the camera is going while they talk
  function pan() { if (!document.body.classList.contains('telling')) { look = null; return; } if (look) { cam.x += (look.x - cam.x) * (STILL ? 1 : .06); cam.y += (look.y - cam.y) * (STILL ? 1 : .06); hold(); } requestAnimationFrame(pan); }
  function tell(n, part, then, company) {
    const ch = telling.at(n), lines = ch[part].filter(l => saidTo(company || newCompany(telling.tale), l)), opens = SAGAS[telling.tale].parts.findIndex(q => q.from === n + 1);
    $('panel').hidden = true;
    ground(ch, () => {
      let k = part === 'intro' ? -1 : 0, seen = 5, dark = false; // the title first. seen: the flag they stand at; dark: this part of the talk is not on the battlefield
      const was = document.body.classList.contains('telling');
      document.body.classList.add('telling');
      const turn = () => {
        const [who, text, , only] = lines[k] || [];
        const line = lines[Math.max(0, k)], at = line[2] === 0 && line[3] ? undefined : line[2]; // a 0 in front of an expression only fills the gap
        if (at !== undefined) { seen = at; dark = false; } // without a place they stay where they are
        if (line[3]?.scene) dark = line[3].scene === 'dark';
        const to = POINTS[seen], p = project(to.x, to.y, 0); look = { x: p.sx, y: p.sy + (phone.matches ? 60 : 40) };
        if (k <= 0) { cam.x = look.x; cam.y = look.y; hold(); }
        const buttons = `<div class="row"><span class="sub">${k < 0 ? '' : `${k + 1} / ${lines.length}`}</span><button type="button" class="skip">건너뛰기</button><button type="button" class="main">${k < lines.length - 1 ? '다음' : '계속'}</button></div>`;
        if (k < 0) telling.page(`<div class="card">${opens < 0 ? '' : `<p class="opens">${opens + 1}부 ${SAGAS[telling.tale].parts[opens].title}</p>`}<p>${n + 1}장</p><h1>${ch.title}</h1><p>${ch.when}</p><div class="row" style="margin-top:16px"><button type="button" class="main">시작</button></div></div>`, 'talk');
        else telling.page(`<div class="talkbox ${who ? SAGAS[telling.tale].foes.includes(who) ? 'foe' : '' : 'told'}">${who ? '<canvas aria-hidden="true"></canvas>' : ''}<div>${who ? `<p class="who"><b>${CAST[who].name}</b><span class="sub">${CAST[who].role}</span></p>` : ''}<p class="said" aria-live="polite">${telling.safe(text)}</p>${buttons}</div></div><p class="where">${n + 1}장 ${ch.title}${dark ? '' : `<span>, ${ch.when}</span>`}</p>`, dark ? 'talk dark' : 'talk');
        if (who) showFace(telling.layer.querySelector('canvas'), who, 176, only?.face);
        telling.layer.querySelector('.main').focus({ preventScroll: true });
        if (k < 0) { dubSay.ready(ch.id); readyFaces([...ch.intro, ...ch.acts.flatMap(a => a.say || []), ...ch.outro].filter(l => l[0]).map(l => [l[0], l[3]?.face])); } else dubSay(ch.id, who, text);
      };
      telling.layer.onclick = null; turn(); if (!was) pan();
      let last = 0;
      telling.layer.onclick = e => {
        if (e.target.closest('.skip')) k = lines.length; else { if (e.timeStamp - last < 180) return; last = e.timeStamp; k++; } // a double tap is one step
        if (k < lines.length) { hear('tick'); turn(); } else { telling.layer.onclick = null; dubHush(); document.body.classList.remove('telling'); then(); }
      };
    });
  }

  /* ---------- the battle ---------- */
  function fight(job) { // the button that starts every match does it
    const ch = telling.at(job.n, job.company), kept = skyPick, start = () => { telling.next = job; skyPick = ch.sky; fresh = true; telling.close(); sides(ch); $('go').click(); skyPick = kept; };
    if (groundOf(ch) === chart) start(); else ground(ch, start);
  }
  const jobOf = g => ({ n: g.chapter, company: g.start, picks: g.picks, run: g.run });
  document.addEventListener('click', e => { // before the buttons' own work
    const b = e.target.closest('#go,#again,#next');
    if (!b) return;
    const g = battle.saga, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (g && (b.id !== 'go' || battle.over)) telling.use(g.tale);
    if (b.id === 'next') { if (g && battle.over) { stop(); $('next').hidden = true; tidy(); battle.over === 'won' ? telling.forward() : telling.muster(g.chapter, g.start, g.picks); } return; }
    if (telling.next) return;
    if (g && b.id === 'again') { telling.next = jobOf(g); sides(chapterOf(g)); return; } // save.js keeps the sky
    if (b.id === 'go' && g && battle.over === 'lost' && telling.chosen()) { stop(); tidy(); fight(jobOf(g)); return; }
    if (b.id === 'go' && telling.chosen() && (fresh || battle.over)) { stop(); tidy(); telling.home(); }
  }, true);
  const tidy = () => { $('saganews')?.remove(); document.body.classList.remove('sagaover'); };
  function leave() { // back to the start screen
    telling.close(); tidy(); running = false; if (halted) setHalted(false);
    drop(); picked.clear(); before.clear(); newBattle(); fresh = true;
    $('title').textContent = telling.first.title; $('story').textContent = telling.first.story; $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest(); matchSave.read(); dress(); $('go').focus({ preventScroll: true });
  }

  const begin = campaign.begin, over = campaign.over, rest = campaign.rest;
  campaign.begin = lv => {
    const job = telling.next; telling.next = null; queue.length = 0; quiet();
    if (!job) return begin(lv);
    $('next').hidden = true; $('go').classList.remove('second');
    battle.level = lv; beginSaga(job.n, job.company, job.picks, job.run);
    say(`${job.n + 1}장. ${telling.at(job.n, job.company).title}`);
  };
  campaign.rest = () => { rest(); dress(); };
  { const resumed = campaign.resumed; campaign.resumed = k => { if (battle.saga && !(battle.saga.order >= 4)) throw Error('a match of the story as it was before'); if (battle.saga) chapterOf(battle.saga); resumed(k); }; } // a match kept before chapters were added
  campaign.over = won => {
    const g = battle.saga;
    if (!g) return over(won);
    telling.use(g.tale);
    const n = g.chapter, ch = chapterOf(g), { company, news } = sagaAfter(won), own = g.run === telling.saved.run && n === telling.saved.at, extra = g.run === telling.saved.run && n < telling.saved.at && !telling.saved.marks[n], names = list => list.map(m => `<b>${telling.safe(m.name)}</b>`).join(', ');
    quiet(); queue.length = 0;
    $('title').textContent = `${n + 1}장 ${ch.title}: ${won ? '승리' : '패배'}`;
    if (battle.how === 'sunk') $('story').textContent = `${won ? '적 항공모함을 가라앉혔습니다' : '지켜야 할 항공모함을 잃었습니다'}. ${telling.clockOf(battle.time)} 동안 적의 배 ${sea().sunk[0]}척을 가라앉히고 ${sea().sunk[1]}척을 잃었습니다.`;
    if (battle.how === 'until') $('story').textContent = `${telling.clockOf(g.until)}를 버텨 냈습니다. ${atSea() ? `적의 배 ${sea().sunk[0]}척을 가라앉히고 ${sea().sunk[1]}척을 잃었습니다` : `아군 ${lost[0]}명과 적군 ${lost[1]}명이 쓰러졌습니다`}.`;
    tidy();
    const rows = extra && won ? ['이야기가 지나간 뒤에 더해진 장이라 중대는 전투 전 그대로입니다.'] : won ? [news.up.length && `진급: ${news.up.map(m => `<b>${telling.safe(m.name)}</b> ${rankWords(m.rank)}`).join(', ')}`, news.fallen.length && `돌아오지 못한 분대: ${names(news.fallen)}`, news.back.length && `${names(news.back)}: 분대원을 모두 잃고 지휘관만 돌아왔습니다. 새 병사를 받아 계급 없이 다시 시작합니다.`, news.swam.length && `배를 잃었지만 구조된 분대: ${names(news.swam)}`, news.joined.length && `새로 중대에 남은 분대: ${names(news.joined)}`, news.left.length && `중대는 분대 ${SAGA.most}개까지입니다. ${names(news.left)}${news.left.length > 1 ? ' 등' : ''}은 다른 중대로 옮겼습니다.`, ...news.more.map(telling.safe)].filter(Boolean) : ['중대는 출전하기 전 그대로입니다. 이 전투에서 잃은 분대도 돌아옵니다.', ...news.more.map(telling.safe)];
    if (own && news.turn) rows.push(`<b>갈림길:</b> ${news.turn}`);
    if (won && !own && !extra) rows.push('이 전투를 시작한 뒤에 이야기를 되돌렸기 때문에 기록에는 남지 않습니다.');
    $('story').insertAdjacentHTML('afterend', `<div id="saganews" data-on="result">${rows.map(r => `<p>${r}</p>`).join('') || '<p>한 분대도 잃지 않았습니다.</p>'}</div>`);
    if (won && own) {
      telling.saved.company = company; telling.saved.starts[n] ??= g.start; telling.saved.marks[n] = { level: battle.level, time: battle.time }; telling.saved.at = n + 1; telling.saved.after = n; telling.save();
    } else if (won && extra) { telling.saved.marks[n] = { level: battle.level, time: battle.time }; telling.saved.after = n; telling.save(); }
    document.body.classList.add('sagaover');
    $('go').textContent = '다시 싸우기'; $('go').hidden = won; // a battle that is won is over; from the list it can be begun again
    $('next').textContent = won ? '이야기 계속' : '편성 바꾸기'; $('next').hidden = false; $('go').classList.remove('second'); $('next').classList.toggle('second', !won);
    (won ? $('next') : $('go')).focus({ preventScroll: true });
    brief();
  };
  new MutationObserver(() => { if ($('panel').hidden || !(battle.saga && battle.over)) { $('go').hidden = false; $('next').classList.remove('second'); if (!$('panel').hidden) tidy(); } }).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- the radio ---------- */
  const queue = []; let left = 0, spoken = 0;
  function quiet() { dubHush(); telling.box.hidden = true; left = 0; document.body.classList.remove('radioing'); }
  sagaRadio = lines => { if (lines) queue.push(...lines); else { queue.length = 0; quiet(); } }; // without lines: be silent
  telling.box.addEventListener('click', () => { left = 0; });
  setInterval(() => { // it waits while the battle stands still
    if (!battle.saga || battle.over || !running) { if (!telling.box.hidden) { telling.box.hidden = true; dubHush(); } return; }
    if (halted) return;
    if (left > 0) { telling.box.hidden = false; left -= .2; return; }
    if (!queue.length) { if (!telling.box.hidden || document.body.classList.contains('radioing')) quiet(); return; }
    const [who, text, , only] = queue.shift();
    telling.box.innerHTML = `<canvas width="48" height="48" aria-hidden="true"></canvas><p><b>${CAST[who].name}</b>${telling.safe(text)}</p>`;
    showFace(telling.box.querySelector('canvas'), who, 72, only?.face);
    telling.box.classList.toggle('foe', SAGAS[battle.saga.tale || telling.tale].foes.includes(who)); telling.box.hidden = false; left = Math.max(4, 2 + text.length * .11); hear('tick');
    const mine = ++spoken; dubSay(chapterOf(battle.saga).id, who, text).then(long => { if (long && mine === spoken && left > 0) left = Math.max(left, long + .5); }); // the box stays until it is said
    document.body.classList.add('radioing'); document.body.style.setProperty('--radio', telling.box.offsetHeight + 'px');
  }, 200);

  /* ---------- in the usual screens ---------- */
  const scores = refreshScore;
  refreshScore = () => {
    scores();
    const g = battle.saga;
    if (!g?.until || battle.over || baseNews()) return;
    const behind = starsOf(0) < starsOf(1), t = missionClock(g.until - battle.time);
    $('now').textContent = behind ? (phone.matches ? `${t} 남음. 점수가 줄고 있으니 ★을 빼앗으세요` : `${t}만 더 버티면 이깁니다. 점수가 줄고 있으니 ★을 빼앗으세요`) : `${t}만 더 버티면 이깁니다`;
    $('now').className = behind ? 'bad' : 'good';
  };
  $('help').addEventListener('click', () => { // after controls.js has filled the page
    const g = battle.saga;
    $('panel').classList.toggle('goals', !!(g || battle.mission));
    if (!g || $('panel').hidden) return;
    telling.use(g.tale);
    const ch = chapterOf(g);
    $('title').textContent = `${g.chapter + 1}장 ${ch.title}`; $('missiongoal').innerHTML = chapterGoals(ch).map(t => `<li>${t}</li>`).join('');
    if (g.until) $('story').textContent = `${missionClock(g.until - battle.time)} 더 버티면 이깁니다. 지금 점수는 아군 ${Math.ceil(score[0])}, 적 ${Math.ceil(score[1])}입니다.`;
  });
  function brief() {
    const c = telling.saved.company, ch = telling.at(telling.saved.at), fork = telling.undecided(telling.saved.at);
    $('sagabrief').innerHTML = telling.saved.at || telling.saved.starts[0] ? `<p><b>${ch ? `${telling.saved.at + 1}장 ${fork ? '갈림길' : ch.title}` : '모든 장을 마쳤습니다'}</b>${ch ? ` 차례입니다. ${fork ? '어느 쪽으로 갈지 고릅니다' : ch.when}` : telling.saved.ends.length ? `. 결말 ${telling.saved.ends.length} / ${SAGAS[telling.tale].ends.length}` : ''}</p><p>${josa(SAGAS[telling.tale].unit, '은', '는')} 분대 ${c.members.length || sagaJoin(newCompany(telling.tale), SAGAS[telling.tale].chapters[0]).members.length}개${c.fallen.length ? `, 잃은 분대 ${c.fallen.length}개` : ''}입니다.</p>` : `<p>${SAGAS[telling.tale].blurb}</p><p>살아남은 분대는 계급을 유지한 채 다음 전투로 가고, 전멸한 분대는 돌아오지 않습니다.</p>`;
  }
  function dress() { // the start screen while the story is chosen
    brief();
    if (!telling.chosen() || $('levels').hidden || (battle.over && battle.saga)) return;
    $('title').textContent = SAGAS[telling.tale].name; $('story').textContent = SAGAS[telling.tale].start;
    $('go').textContent = telling.saved.at || telling.saved.starts[0] ? '스토리 이어하기' : '스토리 시작';
  }
  const choice = $('talepick'); // which story
  choice.insertAdjacentHTML('beforeend', Object.entries(SAGAS).map(([t, s]) => `<label><canvas width="48" height="48" aria-hidden="true"></canvas><input type="radio" name="tale" value="${t}"><span><b>${s.name}</b><small>${FACTIONS[s.side].name}. ${s.line}</small></span></label>`).join(''));
  choice.addEventListener('change', e => { telling.use(e.target.value); dress(); });
  addEventListener('battlefieldready', () => choice.querySelectorAll('canvas').forEach((c, k) => showFace(c, Object.values(SAGAS)[k].face, 48)), { once: true });
  telling.use(telling.tale);
  $('mode').addEventListener('change', dress); addEventListener('mapchosen', () => { if (telling.layer.hidden) dress(); }); addEventListener('battlefieldready', dress);
  brief();
  saga = { home: telling.home, state: () => telling.saved };
}
