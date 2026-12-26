// The page "전적과 업적" on the start screen, and the new medals on the result screen. What is counted and kept is in records.js.
// The page is #records in index.html; ui.js opens it like the help. Everything is drawn anew each time it is opened.
'use strict';
{
  const box = $('records'), news = $('medalnews'), panel = $('panel'), TABS = { medals: '업적', rates: '승률', squads: '최고 분대', list: '지난 전투', replays: '다시보기' }, LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'];
  const FALLS = { rain: '비', snow: '눈', mist: '짙은 안개', storm: '뇌우', blizzard: '눈보라', sand: '모래바람' }, PAGE = 20, BEST = 10;
  const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const clock = t => t < 60 ? `${Math.round(t)}초` : `${Math.floor(t / 60)}분 ${Math.round(t) % 60}초`, long = t => t < 3600 ? `${Math.round(t / 60)}분` : `${Math.floor(t / 3600)}시간 ${Math.floor(t % 3600 / 60)}분`;
  const day = at => { const d = new Date(at); return `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const badge = rank => rank ? ` <span class="rank">${stripes(rank)}</span>` : '', leader = g => BOSSES[g.boss]?.name || g.bossName;
  const button = (key, value, name, on) => `<button type="button" data-${key}="${value}" aria-pressed="${on}">${name}</button>`;
  let tab = 'medals', level = -1, shown = PAGE, book;

  function medals() {
    const c = recordBook.facts(), all = MEDALS.flatMap(p => p.list), have = all.filter(m => book.got[m.id]).length;
    return `<p class="sum">업적 ${all.length}개 가운데 <b>${have}개</b>를 달성했습니다.</p>` + MEDALS.map(p => `<h3>${p.part}</h3><ul class="medals">${p.list.map(m => {
      const goal = recordBook.goalOf(m, c), n = Math.min(goal, m.count(c)), got = book.got[m.id];
      return `<li class="${got ? 'got' : ''}"><i data-icon="${m.icon}" aria-hidden="true"></i><div><b>${m.name}</b><span>${m.about}</span>${got ? `<small>${day(got)} 달성</small>` : goal > 1 ? `<small class="way"><i class="bar"><i style="width:${n / goal * 100}%"></i></i>${n}/${goal}</small>` : ''}</div></li>`;
    }).join('')}</ul>`).join('');
  }

  function rates() {
    const list = book.list.filter(g => g.rates && (level < 0 || g.level === level)), won = list.filter(g => g.won), c = recordBook.facts();
    const group = (title, of, known, note = '') => { // known: [key, name] of what the game has, in its own order; anything else follows
      const rows = new Map(known.map(([k, name]) => [k, { name, won: 0, all: 0 }]));
      for (const g of list) { const [k, name] = of(g); if (!k) continue; if (!rows.has(k)) rows.set(k, { name, won: 0, all: 0 }); const r = rows.get(k); r.all++; if (g.won) r.won++; }
      return `<section class="rate"><h3>${title}</h3>${note ? `<p>${note}</p>` : ''}<table><thead><tr><th scope="col">이름</th><th scope="col">승패</th><th scope="col">승률</th></tr></thead><tbody>${[...rows.values()].map(r => `<tr class="${r.all ? '' : 'none'}"><th scope="row">${safe(r.name)}</th><td>${r.all ? `${r.won}승 ${r.all - r.won}패` : '아직 없음'}</td><td>${r.all ? `<i class="bar" aria-hidden="true"><i style="width:${r.won / r.all * 100}%"></i></i><b>${Math.round(r.won / r.all * 100)}%</b>` : ''}</td></tr>`).join('')}</tbody></table></section>`;
    };
    const quick = won.filter(g => !g.mission).sort((a, b) => a.time - b.time)[0], sum = of => list.reduce((n, g) => n + of(g), 0);
    const tiles = [['전투', `${list.length}판`, `${won.length}승 ${list.length - won.length}패`], ['승률', list.length ? `${Math.round(won.length / list.length * 100)}%` : '-', level < 0 ? `최고 ${c.streak}연승` : `${LEVELS[level]} 난이도`],
      ['쓰러뜨린 적', `${sum(g => g.down)}명`, `차량 ${sum(g => g.tanks)}대`], ['가장 빠른 승리', quick ? clock(quick.time) : '-', quick ? quick.map : '임무는 포함하지 않습니다'], ['싸운 시간', long(sum(g => g.time)), `거점 ${sum(g => g.flags)}번 점령`]];
    return `<div class="pick" role="group" aria-label="난이도">${[-1, 0, 1, 2, 3].map(k => button('level', k, k < 0 ? '전체' : LEVELS[k], k === level)).join('')}</div>
      <dl class="tiles">${tiles.map(([name, value, more]) => `<div><dt>${name}</dt><dd><b>${safe(value)}</b><span>${safe(more)}</span></dd></div>`).join('')}</dl>
      <div class="rates">${typeof FACTIONS === 'undefined' ? '' : group('진영', g => [g.side, g.side], Object.entries(FACTIONS).map(([k, f]) => [k, f.name]))}
      ${group('지휘관', g => [g.boss, g.bossName], Object.entries(BOSSES).map(([k, b]) => [k, b.name]), '지휘관을 고른 전투만 집계합니다.')}
      ${group('모드', g => [g.mode, recordBook.modeName(g)], Object.entries(recordBook.modes))}
      ${group('전장', g => [g.map, g.map], MAPS.filter(m => !m.custom).map(m => [m.name, m.name]))}</div>
      <p class="small">포기한 판, 튜토리얼, AI끼리 대전은 집계하지 않습니다.</p>`;
  }

  const topSquads = () => book.list.flatMap(g => g.best.map(s => ({ s, g }))).sort((a, b) => b.s.worth - a.s.worth).slice(0, BEST);
  function squadsPage() {
    const top = topSquads();
    if (!top.length) return '<p class="sum">아직 이름을 올린 분대가 없습니다. 전투를 마치면 가장 잘 싸운 분대가 여기에 남습니다.</p>';
    return `<p class="sum">쓰러뜨린 적의 값과 점령한 거점으로 순위를 매깁니다.</p><ol class="aces">${top.map(({ s, g }, k) => `<li><b class="place">${k + 1}</b><canvas aria-hidden="true"></canvas><div><b>${safe(s.name)}${badge(s.rank)}</b><span>${[s.down && `적 ${s.down}명`, s.tanks && `차량 ${s.tanks}대`, s.flags && `거점 ${s.flags}번`].filter(Boolean).join(', ')}${s.gone ? '. 마지막에 전멸' : ''}</span><small>${safe(g.title || g.map)}, ${LEVELS[g.level]} ${g.won ? '승리' : '패배'}, ${day(g.at)}</small></div></li>`).join('')}</ol>`;
  }
  function faces() { // a picture that this version of the game no longer has is left empty
    const top = topSquads();
    box.querySelectorAll('.aces canvas').forEach((c, k) => { const { s, g } = top[k]; try { unitPortrait(c, typeof faceOf === 'function' ? faceOf(s.type, g.side || 'allies') : lookOf(s.type)); } catch { c.width = c.height = 1; } });
  }

  function battles() {
    const all = book.list.slice().reverse();
    const rows = all.slice(0, shown).map(g => {
      const sky = [g.night && '밤', FALLS[g.fall]].filter(Boolean).join(', '), more = [day(g.at), clock(g.time), g.note || (g.mission ? '' : g.how === 'base' ? (g.won ? '적 본부 점령' : '아군 본부 함락') : `점수 ${g.score[0]} 대 ${g.score[1]}`), typeof FACTIONS === 'undefined' ? '' : FACTIONS[g.side]?.name, leader(g) && `${leader(g)} 지휘관`, sky].filter(Boolean);
      return `<li><b class="${g.won ? 'won' : 'lost'}">${g.rates ? (g.won ? '승' : '패') : '기록'}</b><div><b>${safe(g.title || `${recordBook.modeName(g)}, ${g.map}`)}, ${LEVELS[g.level]}</b><span>${more.map(t => `<i>${safe(t)}</i>`).join(', ')}</span></div></li>`;
    });
    return `${rows.length ? `<ul class="past">${rows.join('')}</ul>${all.length > shown ? `<button type="button" data-more>이전 전투 더 보기 (${all.length - shown}판)</button>` : ''}` : '<p class="sum">아직 마친 전투가 없습니다. 이 화면이 생긴 뒤의 전투부터 기록합니다.</p>'}
      <details class="carry"><summary>다른 기기나 주소로 기록 옮기기</summary><p>기록은 이 브라우저에만 남습니다. 여기서 복사한 코드를 다른 곳의 이 칸에 붙여 넣으면 두 기록이 합쳐집니다.</p>
      <textarea rows="3" aria-label="기록 코드" placeholder="다른 곳에서 복사한 기록을 여기에 붙여 넣으세요"></textarea><div class="pair"><button type="button" data-give>내 기록 복사</button><button type="button" data-take>붙여 넣은 기록 합치기</button></div><p class="said" role="status"></p></details>`;
  }

  function draw() {
    box.innerHTML = `${recordBook.whole() ? '' : '<p class="warn">이 브라우저에 기록을 저장할 수 없습니다. 화면을 닫으면 사라집니다.</p>'}<div class="pick tabs" role="group" aria-label="전적 갈래">${Object.entries(TABS).map(([k, name]) => button('tab', k, name, k === tab)).join('')}</div>${{ medals, rates, squads: squadsPage, list: battles, replays: replays.page }[tab]()}`;
    if (tab === 'squads') faces();
  }
  function open(which) { if (which) tab = which; shown = PAGE; book = recordBook.load(); draw(); }

  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (replays.press(b, () => { if (tab === 'replays' && box.firstChild) draw(); })) return; // replay.js
    const { tab: to, level: lv } = b.dataset, said = box.querySelector('.said'), field = box.querySelector('textarea');
    if (to) { tab = to; shown = PAGE; draw(); box.querySelector(`[data-tab=${to}]`).focus({ preventScroll: true }); }
    else if (lv) { level = +lv; draw(); box.querySelector(`[data-level="${lv}"]`).focus({ preventScroll: true }); }
    else if ('more' in b.dataset) { const at = shown; shown += PAGE; draw(); const li = box.querySelectorAll('.past li')[at]; li.tabIndex = -1; li.focus({ preventScroll: true }); }
    else if ('give' in b.dataset) {
      field.value = recordBook.give(); field.select();
      let done = false; try { await navigator.clipboard.writeText(field.value); done = true; } catch { try { done = document.execCommand('copy'); } catch { /* by hand, then */ } }
      said.textContent = done ? '복사했습니다. 옮길 곳에서 이 칸에 붙여 넣으세요.' : '자동으로 복사하지 못했습니다. 칸 안의 코드를 모두 골라 직접 복사하세요.';
    } else if ('take' in b.dataset) {
      if (!field.value.trim()) { said.textContent = '먼저 복사해 온 기록을 칸에 붙여 넣으세요.'; field.focus(); return; }
      const n = recordBook.take(field.value.trim());
      if (n < 0) { said.textContent = '기록 코드가 아니거나 일부가 잘렸습니다. 다시 복사해 주세요.'; return; }
      book = recordBook.load(); draw(); box.querySelector('.carry').open = true; box.querySelector('.said').textContent = n ? `전투 ${n}판을 합쳤습니다.` : '새로 합칠 전투가 없습니다. 이미 모두 있습니다.';
    }
  });
  new MutationObserver(() => { if (panel.dataset.page === 'records') open(); else if (box.firstChild) box.innerHTML = ''; }).observe(panel, { attributes: true, attributeFilter: ['data-page'] });

  // every result screen, of whatever mode, is #panel appearing over a finished battle (as in report.js, which has closed its counts by now)
  function finish() {
    if (panel.hidden || !battle.over) { news.hidden = true; return; }
    const fresh = recordBook.write(); if (!fresh) return;
    news.hidden = !fresh.length;
    news.innerHTML = fresh.length ? `<b>새 업적</b><ul>${fresh.map(m => `<li><i data-icon="${m.icon}" aria-hidden="true"></i><span><b>${m.name}</b> ${m.about}</span></li>`).join('')}</ul><button type="button">업적 모두 보기</button>` : '';
  }
  news.addEventListener('click', e => { if (e.target.closest('button')) { tab = 'medals'; pages.show('records'); } });
  new MutationObserver(finish).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('battlefieldready', () => recordBook.load()); // medals for stages and chapters won before there was a record book
}
