// The screens of the story mode and its progress, kept in this browser. Everything is drawn in a layer of its own (#saga); the battles are ordinary ones that start through
// the same button as every other (#go), so nothing here has to know how a battle is run. The rules are in saga.js, the words in saga-script.js.
// From outside only the mode's radio button is needed: with [name=mode][value=story] chosen, #go opens the layer.
'use strict';
const telling = {}; // what these parts share: sagascreen.js, sagaplay.js
{
  Object.assign(telling, { use, page, close, home, forward, muster });
  const KEYS = { home: 'pixelwar-saga' }, CHOICE = 'pixelwar-saga-tale', keyOf = t => KEYS[t] || `pixelwar-saga-${t}`, layer = $('saga'), box = $('sagaradio'), LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], first = { title: $('title').textContent, story: $('story').textContent }; telling.layer = layer; telling.box = box; telling.first = first;
  const blank = () => ({ order: SAGA.order, run: Date.now(), at: 0, company: newCompany(telling.tale), starts: {}, marks: {}, after: null, ends: [] });
  // at: the next chapter; starts: the company before each one that has been played; marks: how each was won; after: the chapter whose last words are still to be read; ends: the ends that have been seen, they outlast going back
  telling.tale = 'home'; telling.saved = undefined; telling.next = null; let open = -1; let asking = false; let part = -1; // part: the part of the story whose chapters are listed, -1 for that of the next chapter. tale: the story whose progress is in `saved`
  try { const t = localStorage.getItem(CHOICE); if (SAGAS[t]) telling.tale = t; } catch { /* private window: the first */ }
  const renewed = v => ({ ...blank(), was: { at: v.at || 0, members: v.company.members.filter(m => UNITS[m.type]), boss: v.company.boss } }); // progress in a story as it was before all of them were written anew: it begins again, and the player may take the veterans along
  function older(t, v) { // progress kept before chapters were added: the next is the one after the last that was won, unless the one after that had been begun
    const list = SAGAS[t].chapters, from = v.order, put = part => Object.fromEntries(Object.entries(part || {}).map(([k, x]) => [placeNow(SAGAS[t], +k, from), x])), begun = v.starts?.[v.at];
    v.at = begun || !v.at ? placeNow(SAGAS[t], v.at, from) : placeNow(SAGAS[t], v.at - 1, from) + 1; v.starts = put(v.starts); v.marks = put(v.marks); if (v.after !== null && v.after !== undefined) v.after = placeNow(SAGAS[t], v.after, from);
    renumber(SAGAS[t], v);
    for (let k = list.length - 1; k >= 0; k--) if (k < v.at && !v.starts[k]) v.starts[k] = sagaCopy(v.starts[k + 1] || v.company); // a chapter that was passed before it was there can be played all the same
  }
  for (const t in SAGAS) try { // brought up to date at once, for the record book reads it too (records.js)
    let v = JSON.parse(localStorage.getItem(keyOf(t)));
    if (!v?.company) continue;
    const strangers = [v.company, ...Object.values(v.starts || {})].filter(c => c?.members?.some(m => m.type in BOSSES)); // in step21 and step22 a commander's guards could end up in the company by mistake
    for (const c of strangers) c.members = c.members.filter(m => !(m.type in BOSSES));
    if ((v.order || 1) < 4) { v = v.at || v.company.members.length ? renewed(v) : null; if (v) v.company.tale = t; } else if (v.order < SAGA.order) older(t, v); else if (!strangers.length) continue;
    if (v) localStorage.setItem(keyOf(t), JSON.stringify(v)); else localStorage.removeItem(keyOf(t));
  } catch { /* private window or damaged */ }
  function load() { telling.saved = blank(); try { const v = JSON.parse(localStorage.getItem(keyOf(telling.tale))); if (v && v.at >= 0 && v.at <= SAGAS[telling.tale].chapters.length && Array.isArray(v.company?.members) && v.company.members.every(m => UNITS[m.type]) && Array.isArray(v.company.fallen)) { telling.saved = { ...telling.saved, ...v }; telling.saved.company.tale = telling.tale; for (const c of [telling.saved.company, ...Object.values(telling.saved.starts)]) c.members.forEach(caughtUp); } } catch { /* private window or damaged: from the beginning */ } }
  load(); sagaTale = () => telling.tale;
  function use(t) { // the other story; also when a match of it is taken up again
    t = SAGAS[t] ? t : 'home';
    if (t !== telling.tale) { telling.tale = t; open = -1; part = -1; asking = false; load(); try { localStorage.setItem(CHOICE, t); } catch { /* not kept */ } }
    const r = document.querySelector(`[name=tale][value=${t}]`); if (r) r.checked = true;
  }
  const save = () => { try { localStorage.setItem(keyOf(telling.tale), JSON.stringify(telling.saved)); } catch { /* not kept */ } }; telling.save = save;
  const chosen = () => document.querySelector('[name=mode][value=story]').checked, level = () => +document.querySelector('input[name=level]:checked').value; telling.chosen = chosen; telling.level = level;
  const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), clockOf = t => `${Math.floor(t / 60)}분 ${Math.round(t) % 60}초`; telling.safe = safe; telling.clockOf = clockOf;
  const at = (n, c = telling.saved.company) => chapterIn(c, n), forkOf = n => SAGAS[telling.tale].forks?.[n], undecided = n => !!forkOf(n)?.ask && !telling.saved.company.path?.[n]; telling.at = at; telling.undecided = undecided; // the chapter on the way of this company; is there still a choice to be made before it?
  const partsOf = () => SAGAS[telling.tale].parts, partAt = n => partsOf().findLastIndex(q => q.from <= Math.min(n, SAGAS[telling.tale].chapters.length - 1) + 1); telling.partAt = partAt; // from: the first chapter of a part, counted from 1

  /* ---------- a picture and a card for a member of the company ---------- */
  function picture(canvas, m) { // the people of the story have faces, the others the picture of their kind (ui.js)
    if (!m.hero || !CAST[m.hero]) { unitPortrait(canvas, faceOf(m.type, SAGAS[telling.tale].side)); return; }
    showFace(canvas, m.hero, 48);
  }
  const nameFor = type => ({ ...UNITS[type], ...FACTIONS[SAGAS[telling.tale].side].units[type]?.unit }).name;
  const manWords = (m, note = '') => `<canvas aria-hidden="true"></canvas><span><b>${safe(m.name)}</b><small>${m.rank ? `<span class="rank" style="display:inline">${stripes(m.rank)}</span> ${VET.names[m.rank]}, ` : ''}${note || (m.fights ? `전투\u00a0${m.fights}번, 처치\u00a0${m.down}` : `${{ ...UNITS[m.type], ...FACTIONS[SAGAS[telling.tale].side].units[m.type]?.unit }.name}, 첫\u00a0전투`)}</small></span>`;
  const drawMen = (root, list) => root.querySelectorAll('.man canvas').forEach((c, k) => picture(c, list[k]));
  const lostOf = c => [...(c.dead || []), ...c.fallen].sort((a, b) => a.chapter - b.chapter); // people of the story and squads, as they were lost
  const ordered = list => [...list].sort((a, b) => sagaWorth(b) - sagaWorth(a));

  /* ---------- pages ---------- */
  function page(html, kind = 'page') { document.body.classList.add('insaga'); layer.className = kind; layer.innerHTML = html; layer.hidden = false; }
  function close() { layer.hidden = true; layer.innerHTML = ''; layer.className = ''; layer.onclick = null; document.body.classList.remove('telling', 'insaga'); }
  function home() { // the chapters and the company
    const done = telling.saved.at >= SAGAS[telling.tale].chapters.length, c = telling.saved.company, men = ordered(c.members), ch = at(telling.saved.at);
    $('panel').hidden = true;
    page(`<div class="sheet"><div class="body"><div><h1>${SAGAS[telling.tale].name}</h1><p class="sub">${SAGAS[telling.tale].sub}. 난이도 ${LEVELS[level()]}</p></div><div class="two">
      <div><h2>이야기</h2>${partsOf().map((act, i) => { const shown = i === (part < 0 ? partAt(telling.saved.at) : part), last = (partsOf()[i + 1]?.from || SAGAS[telling.tale].chapters.length + 1) - 1, won = Math.max(0, Math.min(last, telling.saved.at) - act.from + 1), locked = act.from - 1 > telling.saved.at; return `<button type="button" class="part" data-part="${i}" aria-expanded="${shown}" ${locked ? 'disabled' : ''}><b>${i + 1}부 ${locked ? '' : act.title}</b><small>${act.from}장부터 ${last}장, ${won} / ${last - act.from + 1}</small></button>${shown ? `<ol class="chapters">${SAGAS[telling.tale].chapters.map((_, k) => { if (k < act.from - 1 || k >= last) return ''; const m = telling.saved.marks[k], lock = k > telling.saved.at, parting = k === telling.saved.at && undecided(k), q = at(k); return `<li class="${k === telling.saved.at ? 'now' : ''}"><button type="button" data-k="${k}" ${lock ? 'disabled' : ''} ${k < telling.saved.at ? `aria-expanded="${open === k}"` : ''}><span class="no">${k + 1}장</span><b>${lock ? '아직 모르는 이야기' : parting ? `갈림길: ${forkOf(k).ask.title}` : q.title}</b><small>${lock ? '' : parting ? '어느 쪽으로 갈지 고릅니다' : (forkOf(k) ? '갈림길, ' : '') + q.when + `, <b>${chapterKind(q)}</b>`}</small><span class="state">${m ? `${LEVELS[m.level]}<br>${clockOf(m.time)}` : k === telling.saved.at ? '차례' : lock ? '' : '새로 생긴 장'}</span></button>${open === k && k < telling.saved.at ? `<div class="more">${!m ? '<p>이야기가 지나간 뒤에 더해진 장입니다. 지금 중대로 싸워 볼 수 있고, 이겨도 져도 중대는 그대로입니다.</p><button type="button" class="main" data-do="extra">이 장 해 보기</button>' : asking ? `<p>${k + 1}장을 시작하던 때의 중대로 돌아갑니다. ${k + 1}장부터의 기록과 그 뒤에 얻은 분대, 계급은 지워집니다.</p><button type="button" class="main" data-do="rewind">${k + 1}장부터 다시</button><button type="button" data-do="no">취소</button>` : '<button type="button" data-do="reread">대화 다시 보기</button><button type="button" data-do="ask">이 장부터 다시</button>'}</div>` : ''}</li>`; }).join('')}</ol>` : ''}`; }).join('')}</div>
      <div>${telling.saved.was && !telling.saved.at ? `<div class="was"><p><b>이야기가 서른 장으로 새로 쓰였습니다.</b> 전에 ${telling.saved.was.at}장까지 이긴 중대가 있습니다. 1장부터 시작하되, 그때의 고참 분대와 계급${telling.saved.was.boss ? ', 지휘관' : ''}을 데려올 수 있습니다.</p><button type="button" class="main" data-do="vets">고참들을 데려오기</button><button type="button" data-do="novets">새 중대로 시작</button></div>` : ''}<div id="sagaboss"></div><h2>${SAGAS[telling.tale].unit}${men.length ? `, 분대 ${men.length}개` : ''}</h2>${men.length ? `<ul class="crew">${men.map(m => `<li class="man">${manWords(m)}</li>`).join('')}</ul>` : `<p>${SAGAS[telling.tale].first} 살아남은 분대는 계급을 유지한 채 다음 전투로 가고, 전멸한 분대는 돌아오지 않습니다.</p>`}
      ${lostOf(c).length ? `<h2 style="margin-top:18px">기억할 이름</h2><ul class="names">${lostOf(c).map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${m.chapter + 1}장</span></li>`).join('')}</ul>` : ''}${telling.saved.ends.length ? `<h2 style="margin-top:18px">결말 ${telling.saved.ends.length} / ${SAGAS[telling.tale].ends.length}</h2>${endList()}` : ''}</div></div></div>
      <div class="foot"><button type="button" class="main" data-do="go">${telling.saved.after !== null ? '이야기 계속' : done ? '맺음말 보기' : telling.saved.at || telling.saved.starts[0] ? undecided(telling.saved.at) ? `${telling.saved.at + 1}장 갈림길` : `${telling.saved.at + 1}장 ${ch.title}` : '이야기 시작'}</button><button type="button" data-do="leave">시작 화면으로</button></div></div>`);
    drawMen(layer, men);
    if (typeof sagaBoss === 'function') sagaBoss($('sagaboss'), c, () => { save(); home(); }); // whoever leads the company chooses here; the choice is kept in company.boss
    layer.onclick = e => {
      const b = e.target.closest('button');
      if (!b || $('sagaboss').contains(b)) return;
      const k = +b.dataset.k, what = b.dataset.do;
      if (b.dataset.part) { const i = +b.dataset.part, was = part < 0 ? partAt(telling.saved.at) : part; part = i === was ? partsOf().length : i; open = -1; asking = false; home(); layer.querySelector(`[data-part="${i}"]`).focus({ preventScroll: true }); return; } // one past the last: none is open
      if (what === 'vets' || what === 'novets') { if (what === 'vets') sagaVeterans(telling.saved.company, telling.saved.was); delete telling.saved.was; save(); home(); return; }
      if (what === 'go') forward();
      else if (what === 'leave') telling.leave();
      else if (what === 'ask' || what === 'no') { asking = what === 'ask'; home(); layer.querySelector(asking ? '[data-do=no]' : '[data-do=ask]').focus({ preventScroll: true }); }
      else if (what === 'reread') { const n = open; telling.tell(n, 'intro', () => telling.tell(n, 'outro', home, telling.saved.company), telling.saved.starts[n]); }
      else if (what === 'rewind') { rewind(open); home(); layer.querySelector('.main').focus({ preventScroll: true }); }
      else if (what === 'extra') { const n = open, company = sagaJoin(sagaCopy(telling.saved.company), at(n)); telling.tell(n, 'intro', () => muster(n, company), telling.saved.company); }
      else if (k < telling.saved.at) { open = open === k ? -1 : k; asking = false; home(); layer.querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); }
      else if (k === telling.saved.at) forward();
    };
    layer.querySelector('.main').focus({ preventScroll: true });
  }
  function rewind(n) {
    const start = telling.saved.starts[n];
    part = -1; telling.saved.run = Date.now(); telling.saved.at = n; telling.saved.after = null; telling.saved.company = sagaCopy(start); open = -1; asking = false;
    for (const part of [telling.saved.marks, telling.saved.starts]) for (const k of Object.keys(part)) if (+k >= n) delete part[k];
    save();
  }
  function forward() { // whatever comes next in the story
    if (telling.saved.after !== null) { const n = telling.saved.after; telling.tell(n, 'outro', () => { telling.saved.after = null; save(); if (n + 1 < SAGAS[telling.tale].chapters.length) home(); else ending(); }, telling.saved.company); return; }
    if (telling.saved.at >= SAGAS[telling.tale].chapters.length) return ending();
    const n = telling.saved.at;
    if (undecided(n)) return choose(n);
    const company = sagaJoin(sagaCopy(telling.saved.company), at(n)), start = telling.saved.starts[n] = sagaCopy(telling.saved.company);
    if (forkOf(n)?.ask) delete start.path[n]; // whoever goes back to this chapter chooses again
    save();
    telling.tell(n, 'intro', () => muster(n, company), telling.saved.company);
  }
  function choose(n) { // the player decides where the story goes on
    const ask = forkOf(n).ask, ways = ['a', 'b'].map(w => [w, chapterIn({ tale: telling.tale, path: { [n]: w } }, n), ...ask[w]]);
    $('panel').hidden = true; document.body.classList.remove('telling');
    page(`<div class="sheet" style="max-width:760px"><div class="body"><div><p class="sub">${n + 1}장 갈림길</p><h1>${ask.title}</h1><p style="margin-top:8px">${ask.text}</p></div>
      <div class="ways">${ways.map(([w, ch, what, means]) => `<button type="button" data-way="${w}"><b>${what}</b><span>${means}</span><small>${[groundOf(ch).name, chapterKind(ch)].join(', ')}</small></button>`).join('')}</div>
      <p class="sub">고르지 않은 길은 나중에 이 장부터 다시 시작하면 가 볼 수 있습니다.</p></div>
      <div class="foot"><button type="button" data-do="home">중대 보기</button></div></div>`);
    layer.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      dubHush();
      if (b.dataset.do) return home();
      telling.saved.company.path = { ...telling.saved.company.path, [n]: b.dataset.way }; save(); hear('tick'); forward();
    };
    layer.querySelector('[data-way]').focus({ preventScroll: true });
    dubSay(SAGAS[telling.tale].chapters[n].id, '', ask.text);
  }
  function muster(n, company, picks = sagaPicks(company, at(n, company))) { // who goes, and what for
    const ch = at(n, company), site = groundOf(ch), again = forkOf(n)?.ask && n === telling.saved.at, fits = m => sagaFits(m, ch), men = ordered(company.members).sort((a, b) => fits(b) - fits(a)), heroes = company.members.filter(m => m.hero && fits(m)).slice(0, ch.slots).map(m => m.id);
    $('panel').hidden = true; document.body.classList.remove('telling');
    const show = () => {
      page(`<div class="sheet"><div class="body"><div><h1>${n + 1}장 ${ch.title}</h1><p class="sub">${ch.when}. 난이도 ${LEVELS[level()]}</p></div><ol class="goals">${chapterGoals(ch).map(t => `<li>${t}</li>`).join('')}</ol>
        <div><h2>출전할 분대</h2><p style="margin-bottom:10px">${site.beach ? landWords(ch, company) : site.naval ? `배를 맡을 분대를 ${ch.slots}개까지 고르세요. 계급이 높은 분대일수록 배를 잘 몹니다. 배가 가라앉아도 분대는 구조되어 중대로 돌아옵니다.${company.boss ? ' 지휘관은 항구에서 기다립니다.' : ''}` : `처음부터 함께 싸울 분대를 ${ch.slots}개까지 고르세요. 나머지는 예비대로 남고, 전투 중에 같은 병과를 생산하면 예비대가 먼저 옵니다.${!site.indoor || men.every(fits) ? '' : ' 전차와 포는 건물 안에 들어가지 못해 밖에서 기다립니다.'}`}</p>
        <div class="crew">${men.map(m => `<button type="button" class="man" data-id="${m.id}" aria-pressed="${picks.includes(m.id)}" ${heroes.includes(m.id) ? 'disabled title="이야기의 중심 인물은 늘 함께 갑니다"' : fits(m) ? '' : 'disabled title="이번 전투에는 나갈 수 없습니다"'}>${manWords(m, picks.includes(m.id) && ch.ships ? `${nameFor(ch.ships[picks.indexOf(m.id)])}에 탑니다` : fits(m) ? '' : '이번에는 쉽니다')}</button>`).join('')}</div></div></div>
        <div class="foot"><button type="button" class="main" data-do="fight">출전</button><button type="button" data-do="again">다시 듣기</button>${again ? '<button type="button" data-do="other">다른 길 고르기</button>' : ''}<button type="button" data-do="home">중대 보기</button><span class="count" role="status">${picks.length} / ${ch.slots}</span></div></div>`);
      drawMen(layer, men);
    };
    show();
    layer.onclick = e => {
      const b = e.target.closest('button'), id = +b?.dataset.id;
      if (!b) return;
      if (id) {
        if (picks.includes(id)) picks = picks.filter(p => p !== id); else if (picks.length < ch.slots) picks = [...picks, id];
        else { const c = layer.querySelector('.count'); c.textContent = `${ch.slots}개까지입니다. 먼저 하나를 빼세요`; hear('no'); return; }
        const top = layer.querySelector('.body').scrollTop; show(); layer.querySelector('.body').scrollTop = top; layer.querySelector(`[data-id="${id}"]`).focus({ preventScroll: true });
      } else if (b.dataset.do === 'fight') telling.fight({ n, company, picks: picks.length ? picks : null, run: telling.saved.run });
      else if (b.dataset.do === 'other') { if (telling.saved.company.path) delete telling.saved.company.path[n]; save(); choose(n); }
      else if (b.dataset.do === 'again') telling.tell(n, 'intro', () => muster(n, company, picks), telling.saved.company);
      else home();
    };
    layer.querySelector('.main').focus({ preventScroll: true });
  }
  const endList = () => `<ul class="ends">${SAGAS[telling.tale].ends.map(e => telling.saved.ends.includes(e.id) ? `<li><b>${e.title}</b></li>` : `<li>아직 보지 못한 결말. <span class="sub">${e.hint}</span></li>`).join('')}</ul>`;
  function ending() { // the names, at the end of it all
    const c = telling.saved.company, end = sagaEnd(c), men = ordered(c.members), all = Object.values(telling.saved.marks);
    if (!telling.saved.ends.includes(end.id)) { telling.saved.ends.push(end.id); save(); }
    page(`<div class="sheet" style="max-width:760px"><div class="body"><div><h1>${end.title}</h1><p style="margin-top:8px">${end.text}</p></div>
      <div><h2>${end.back}</h2><ul class="crew">${men.map(m => `<li class="man">${manWords(m)}</li>`).join('')}</ul></div>
      ${lostOf(c).length ? `<div><h2>${end.book}</h2><ul class="names">${lostOf(c).map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${at(m.chapter).title}</span></li>`).join('')}</ul></div>` : `<p>${end.clean}</p>`}
      <p>전투 ${all.length}번에 모두 ${clockOf(all.reduce((a, m) => a + m.time, 0))}가 걸렸습니다.${all.every(m => m.level >= 2) ? ` 모두 ${LEVELS[Math.min(...all.map(m => m.level))]}${all.some(m => m.level === 2) && all.some(m => m.level > 2) ? ' 이상으로' : '으로'} 이겼습니다.` : ''}</p>
      <div><h2>결말 ${telling.saved.ends.length} / ${SAGAS[telling.tale].ends.length}</h2>${endList()}<p class="sub" style="margin-top:8px">목록에서 지난 장을 누르고 "이 장부터 다시"를 고르면 다른 길로 갈 수 있습니다. 본 결말은 지워지지 않습니다.</p></div></div>
      <div class="foot"><button type="button" class="main" data-do="home">이야기 목록으로</button></div></div>`);
    drawMen(layer, men);
    dubSay(at(SAGAS[telling.tale].chapters.length - 1).id, '', end.text);
    layer.onclick = e => { if (e.target.closest('button')) { dubHush(); home(); } };
    layer.querySelector('.main').focus({ preventScroll: true });
  }
}
