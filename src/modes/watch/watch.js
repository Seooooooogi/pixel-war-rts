// Watching: the computer leads both sides on equal terms and the player only looks on.
// battle.watch marks such a match. newBattle() makes a fresh `battle`, so every other match is an ordinary one again without any tidying up.
// It is never a stage (campaign.begin() does nothing in this mode), so nothing is recorded.
'use strict';
let stepFast, stepWatch;                                        // called from frame() in main.js
let watchChosen, beginWatch, pauseWatch, showWatch, endWatch;   // called from controls.js
{
  const SIDES = [FACTIONS.allies.name, FACTIONS.axis.name], SPEEDS = [1, 2, 4], BUDGET = 24; // BUDGET: milliseconds a frame may spend on fighting
  const PLAYERS = new Set(['alarm', 'losing', 'ready', 'promote', 'siren']); // sounds that call the player to do something
  const first = { title: $('title').textContent, story: $('story').textContent, us: $('usname').textContent, them: $('themname').textContent };
  let speed = 1, on = false, beat = 0, known = null;

  $('watch').innerHTML = `<table><thead><tr><th></th>${['병력', '전차', '인력', '연료', '손실'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${SIDES.map((name, t) => `<tr><th scope="row"><i class="side s${t}"></i>${name}<small></small></th>${'<td></td>'.repeat(5)}</tr>`).join('')}</tbody></table>
    <div id="speeds" role="group" aria-label="속도">${SPEEDS.map(n => `<button type="button" data-n="${n}" aria-pressed="${n === 1}" aria-label="${n}배 속도">${n}배</button>`).join('')}</div><button id="watchquit" type="button">관전 끝내기</button>`;
  const kinds = $('watch').querySelectorAll('tbody small');
  const rows = [...$('watch').querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('td')]);
  const nameSides = () => { for (const t of [0, 1]) { SIDES[t] = FACTIONS[sideOf(t)].name; $('watch').querySelectorAll('tbody th')[t].childNodes[1].data = SIDES[t]; } }; // any two of the factions
  $('speeds').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    speed = +b.dataset.n; b.blur();
    for (const o of $('speeds').children) o.setAttribute('aria-pressed', o === b);
  });
  $('watchquit').addEventListener('click', quit);

  const loud = hear;
  hear = (name, ...rest) => { if (!battle.watch || !PLAYERS.has(name)) loud(name, ...rest); };

  watchChosen = () => $('mode').querySelector(':checked').value === 'watch';
  beginWatch = () => { // right after newBattle()
    battle.watch = true; battle.aim = [1, 1]; battle.pay = [1, 1];
    known = null;
    const p = project(POINTS[5].x, POINTS[5].y, 0); cam.x = p.sx; cam.y = p.sy; hold(); // the middle star
    dress();
  };
  function dress() { // the page looks different while watching
    const now = !!battle.watch && !battle.demo; // demo.js: the battle behind the menu
    if (now && SIDES.some((name, t) => name !== FACTIONS[sideOf(t)].name)) { nameSides(); on = false; }
    if (on === now) return;
    on = now;
    document.body.classList.toggle('watching', on);
    $('usname').textContent = on ? SIDES[me] : first.us; $('themname').textContent = on ? SIDES[1 - me] : first.them;
  }
  stepFast = dt => { // the same small steps as always, only more of them; a slow machine does fewer
    const from = performance.now();
    for (let n = 0; n < speed && !battle.over && (!n || performance.now() - from < BUDGET); n++) step(dt);
  };
  stepWatch = dt => { // every frame
    dress();
    if (!on || !running || halted || (beat -= dt) > 0) return;
    beat = .25; if (!replaying || replaying.watch) report(); // a battle of the player's own has its own words
  };

  /* ---------- what is said ---------- */
  const subject = word => word + ((word.charCodeAt(word.length - 1) - 0xAC00) % 28 ? '이' : '가');
  const tanks = t => squads.filter(s => s.team === t && s.type === 'tank' && s.men.length).length;
  function report() { // compares the battlefield with a moment ago; the most important change is told
    const now = { owner: POINTS.map(p => p.owner), tanks: [tanks(0), tanks(1)], heavy: [0, 1].map(t => !!heavyOf(t)), inside: [0, 1].map(t => homeOf(t).raid > 0), calls: [0, 1].map(t => Object.fromEntries(Object.keys(CALLS).map(kind => [kind, MORE[kind] ? support().ready[kind]?.[t] ?? 0 : callWait(t, kind)]))), down: things.filter(t => t.name && t.stage > 1), low: score.map(v => v < 50 ? 2 : v < 100 ? 1 : 0), ahead: Math.sign(starsOf(0) - starsOf(1)), crates: [airdrop().made, ...airdrop().taken] }, was = known;
    known = now;
    if (!was) return;
    const news = [];
    for (const t of [0, 1]) if (now.inside[t] && !was.inside[t]) news.push(`${subject(SIDES[1 - t])} ${SIDES[t]} 본부에 들어갔습니다`);
    for (const t of [0, 1]) if (now.low[t] > was.low[t]) news.push(`${SIDES[t]} 점수가 ${now.low[t] === 2 ? 50 : 100}점 아래로 떨어졌습니다`);
    if (now.ahead && now.ahead !== was.ahead) news.push(`${subject(SIDES[now.ahead > 0 ? 0 : 1])} ★을 더 많이 차지했습니다`);
    for (const t of [0, 1]) if (now.heavy[t] !== was.heavy[t]) news.push(`${SIDES[t]} ${nameOf(t, 'heavy')} ${now.heavy[t] ? '등장' : '파괴'}`);
    for (const t of [0, 1]) if (now.tanks[t] !== was.tanks[t]) news.push(now.tanks[t] > was.tanks[t] ? `${SIDES[t]} 전차 등장` : `${SIDES[t]} 전차 파괴`);
    for (const t of [0, 1]) for (const [kind, word] of [['air', '폭격기 출격'], ['guns', '포병 사격'], ['scout', '정찰기 출격'], ['drop', '공수부대 강하'], ['para', '공수부대 강하'], ['rush', '돌격 명령'], ['repair', '긴급 수리'], ['creep', '이동 탄막'], ['stand', '사수 명령'], ['dive', '급강하 폭격'], ...Object.keys(MORE).filter(k => MORE[k].robot).map(k => [k, CALLS[k].name])]) if (now.calls[t][kind] > was.calls[t][kind]) news.push(`${SIDES[t]} ${word}`);
    POINTS.forEach((p, k) => { if (p.owner !== was.owner[k] && p.owner !== NONE) news.push(`${subject(SIDES[p.owner])} ${p.name} 점령`); });
    for (const t of [0, 1]) if (now.crates[t + 1] > was.crates[t + 1]) news.push(`${subject(SIDES[t])} 보급품을 챙겼습니다`);
    if (now.crates[0] > was.crates[0]) news.push('보급기가 보급품을 떨어뜨립니다');
    for (const t of now.down) if (!was.down.includes(t)) news.push(`${subject(t.name)} 무너졌습니다`);
    if (news.length) toast(news[0]);
  }
  showWatch = (d, rate, left) => { // with every refresh of the panels. d: how many more stars the first side holds
    const ahead = SIDES[d > 0 ? me : 1 - me], behind = SIDES[d > 0 ? 1 - me : me];
    $('now').className = '';
    $('now').textContent = !d ? '★ 수가 같아 점수가 멈췄습니다' : phone.matches ? `${behind} 1분에 ${rate}점 감소, ${left}분 뒤 ${ahead} 승리` : `${behind} 점수가 1분에 ${rate}점씩 줄어듭니다. 이대로면 ${left}분 안에 ${ahead} 승리`;
    const home = [0, 1].map(homeOf).find(p => p.raid); // a headquarters being taken matters more than the stars
    if (home && !battle.over) $('now').textContent = home.fight ? `${SIDES[home.owner]} 본부에서 교전 중` : `${SIDES[home.owner]} 본부를 뺏기는 중. ${secondsLeft(home)}초 뒤 ${SIDES[1 - home.owner]} 승리`;
    kinds.forEach((el, t) => { el.textContent = `${styleOf(t).name}${bossOf(t) ? `, ${bossOf(t).name}` : ''}`; });
    rows.forEach((cells, t) => [`${fielded(t)}/${MATCH.cap}`, tanks(t), Math.floor(stock[t].manpower), Math.floor(stock[t].fuel), lost[t]].forEach((v, k) => { cells[k].textContent = v; }));
    [...$('stars').children].forEach((b, k) => { const p = POINTS.filter(q => q.kind === 'victory')[k]; b.setAttribute('aria-label', `${p.name}, ${SIDES[p.owner] || '중립'}. 누르면 그곳을 봅니다`); });
  };
  pauseWatch = () => { $('story').textContent = `지금 점수는 ${SIDES[0]} ${Math.ceil(score[0])}, ${SIDES[1]} ${Math.ceil(score[1])}입니다. 화면을 끌거나 미니맵을 눌러 둘러보고, 점수 옆 ★을 누르면 그 깃발로 갑니다.`; };

  /* ---------- the end ---------- */
  endWatch = () => { // the result, in place of the player's own
    const t = Math.round(battle.time), won = battle.over === 'won' ? 0 : 1;
    hear('won');
    $('title').textContent = `${SIDES[won]} 승리`; // and how each side fought
    const kind = t => `${SIDES[t]}은 ${styleOf(t).name}`;
    $('story').textContent = `${battle.how === 'base' ? `${SIDES[1 - won]} 본부를 점령했습니다. ` : score[1 - won] <= 0 ? `★을 더 오래 지켜 ${SIDES[1 - won]} 점수를 0으로 만들었습니다. ` : ''}${Math.floor(t / 60)}분 ${t % 60}초 동안 ${SIDES[0]} ${lost[0]}명과 ${SIDES[1]} ${lost[1]}명이 쓰러졌습니다. ${kind(0)}, ${kind(1)}이었습니다.`;
    $('goal').hidden = true; $('more').open = false; $('levels').hidden = false;
    $('go').textContent = '다시 하기'; $('panel').hidden = false; $('go').focus({ preventScroll: true });
  };
  function quit() { // back to the start screen
    if (battle.over || !running) return;
    running = false; if (halted) setHalted(false);
    drop(); newBattle(); fresh = true; dress();
    $('title').textContent = first.title; $('story').textContent = first.story;
    $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    $('toast').classList.remove('show');
    campaign.rest(); $('go').focus({ preventScroll: true });
  }
}
