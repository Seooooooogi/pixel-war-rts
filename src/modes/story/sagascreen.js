// The screens of the story mode and its progress, kept in this browser. Everything is drawn in a layer of its own (#saga); the battles are ordinary ones that start through
// the same button as every other (#go), so nothing here has to know how a battle is run. The rules are in saga.js, the words in saga-script.js.
// From outside only the mode's radio button is needed: with [name=mode][value=story] chosen, #go opens the layer.
'use strict';
const saga = (() => {
  const KEYS = { home: 'pixelwar-saga' }, CHOICE = 'pixelwar-saga-tale', keyOf = t => KEYS[t] || `pixelwar-saga-${t}`, layer = $('saga'), box = $('sagaradio'), LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], first = { title: $('title').textContent, story: $('story').textContent };
  const blank = () => ({ order: SAGA.order, run: Date.now(), at: 0, company: newCompany(tale), starts: {}, marks: {}, after: null, ends: [] });
  // at: the next chapter; starts: the company before each one that has been played; marks: how each was won; after: the chapter whose last words are still to be read; ends: the ends that have been seen, they outlast going back
  let tale = 'home', saved, next = null, open = -1, asking = false; // tale: the story whose progress is in `saved`
  try { const t = localStorage.getItem(CHOICE); if (SAGAS[t]) tale = t; } catch { /* private window: the first */ }
  function older(t, v) { // progress kept before chapters were added between the first eight: the next is the one after the last that was won, unless the one after that had been begun
    const list = SAGAS[t].chapters, from = v.order || 1, put = part => Object.fromEntries(Object.entries(part || {}).map(([k, x]) => [placeNow(SAGAS[t], +k, from), x])), begun = v.starts?.[v.at];
    v.at = begun || !v.at ? placeNow(SAGAS[t], v.at, from) : placeNow(SAGAS[t], v.at - 1, from) + 1; v.starts = put(v.starts); v.marks = put(v.marks); if (v.after !== null && v.after !== undefined) v.after = placeNow(SAGAS[t], v.after, from);
    renumber(SAGAS[t], v);
    for (let k = list.length - 1; k >= 0; k--) if (k < v.at && !v.starts[k]) v.starts[k] = sagaCopy(v.starts[k + 1] || v.company); // a chapter that was passed before it was there can be played all the same
  }
  for (const t in SAGAS) try { // brought up to date at once, for the record book reads it too (records.js)
    const v = JSON.parse(localStorage.getItem(keyOf(t)));
    if (!v?.company) continue;
    const strangers = [v.company, ...Object.values(v.starts || {})].filter(c => c?.members?.some(m => m.type in BOSSES)); // in step21 and step22 a commander's guards could end up in the company by mistake
    for (const c of strangers) c.members = c.members.filter(m => !(m.type in BOSSES));
    if ((v.order || 1) < SAGA.order) older(t, v); else if (!strangers.length) continue;
    localStorage.setItem(keyOf(t), JSON.stringify(v));
  } catch { /* private window or damaged */ }
  function load() { saved = blank(); try { const v = JSON.parse(localStorage.getItem(keyOf(tale))); if (v && v.at >= 0 && v.at <= SAGAS[tale].chapters.length && Array.isArray(v.company?.members) && v.company.members.every(m => UNITS[m.type]) && Array.isArray(v.company.fallen)) { saved = { ...saved, ...v }; saved.company.tale = tale; } } catch { /* private window or damaged: from the beginning */ } }
  load(); sagaTale = () => tale;
  function use(t) { // the other story; also when a match of it is taken up again
    t = SAGAS[t] ? t : 'home';
    if (t !== tale) { tale = t; open = -1; asking = false; load(); try { localStorage.setItem(CHOICE, t); } catch { /* not kept */ } }
    const r = document.querySelector(`[name=tale][value=${t}]`); if (r) r.checked = true;
  }
  const save = () => { try { localStorage.setItem(keyOf(tale), JSON.stringify(saved)); } catch { /* not kept */ } };
  const chosen = () => document.querySelector('[name=mode][value=story]').checked, level = () => +document.querySelector('input[name=level]:checked').value;
  const safe = text => String(text).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), clockOf = t => `${Math.floor(t / 60)}분 ${Math.round(t) % 60}초`;
  const kindOf = ch => ch.tag ? ch.tag : groundOf(ch).indoor ? '실내전' : groundOf(ch).naval ? '해상전' : '';
  const at = (n, c = saved.company) => chapterIn(c, n), forkOf = n => SAGAS[tale].forks?.[n], undecided = n => !!forkOf(n)?.ask && !saved.company.path?.[n]; // the chapter on the way of this company; is there still a choice to be made before it?
  const goalsOf = ch => ch.goals || MISSIONS[ch.mission].goals;

  /* ---------- a picture and a card for a member of the company ---------- */
  function picture(canvas, m) { // the people of the story have faces, the others the picture of their kind (ui.js)
    if (!m.hero || !CAST[m.hero]) { unitPortrait(canvas, faceOf(m.type, SAGAS[tale].side)); return; }
    showFace(canvas, m.hero, 48);
  }
  const nameFor = type => ({ ...UNITS[type], ...FACTIONS[SAGAS[tale].side].units[type]?.unit }).name;
  const manWords = (m, note = '') => `<canvas aria-hidden="true"></canvas><span><b>${safe(m.name)}</b><small>${m.rank ? `<span class="rank" style="display:inline">${stripes(m.rank)}</span> ${VET.names[m.rank]}, ` : ''}${note || (m.fights ? `전투\u00a0${m.fights}번, 처치\u00a0${m.down}` : `${{ ...UNITS[m.type], ...FACTIONS[SAGAS[tale].side].units[m.type]?.unit }.name}, 첫\u00a0전투`)}</small></span>`;
  const drawMen = (root, list) => root.querySelectorAll('.man canvas').forEach((c, k) => picture(c, list[k]));
  const ordered = list => [...list].sort((a, b) => sagaWorth(b) - sagaWorth(a));

  /* ---------- pages ---------- */
  function page(html, kind = 'page') { document.body.classList.add('insaga'); layer.className = kind; layer.innerHTML = html; layer.hidden = false; }
  function close() { layer.hidden = true; layer.innerHTML = ''; layer.className = ''; layer.onclick = null; document.body.classList.remove('telling', 'insaga'); }
  function home() { // the chapters and the company
    const done = saved.at >= SAGAS[tale].chapters.length, c = saved.company, men = ordered(c.members), ch = at(saved.at);
    $('panel').hidden = true;
    page(`<div class="sheet"><div class="body"><div><h1>${SAGAS[tale].name}</h1><p class="sub">${SAGAS[tale].sub}. 난이도 ${LEVELS[level()]}</p></div><div class="two">
      <div><h2>이야기</h2><ol class="chapters">${SAGAS[tale].chapters.map((_, k) => { const m = saved.marks[k], lock = k > saved.at, parting = k === saved.at && undecided(k), q = at(k); return `<li class="${k === saved.at ? 'now' : ''}"><button type="button" data-k="${k}" ${lock ? 'disabled' : ''} ${k < saved.at ? `aria-expanded="${open === k}"` : ''}><span class="no">${k + 1}장</span><b>${lock ? '아직 모르는 이야기' : parting ? `갈림길: ${forkOf(k).ask.title}` : q.title}</b><small>${lock ? '' : parting ? '어느 쪽으로 갈지 고릅니다' : (forkOf(k) ? '갈림길, ' : '') + q.when + (kindOf(q) && !parting ? `, <b>${kindOf(q)}</b>` : '')}</small><span class="state">${m ? `${LEVELS[m.level]}<br>${clockOf(m.time)}` : k === saved.at ? '차례' : lock ? '' : '새로 생긴 장'}</span></button>${open === k && k < saved.at ? `<div class="more">${!m ? '<p>이야기가 지나간 뒤에 더해진 장입니다. 지금 중대로 싸워 볼 수 있고, 이겨도 져도 중대는 그대로입니다.</p><button type="button" class="main" data-do="extra">이 장 해 보기</button>' : asking ? `<p>${k + 1}장을 시작하던 때의 중대로 돌아갑니다. ${k + 1}장부터의 기록과 그 뒤에 얻은 분대, 계급은 지워집니다.</p><button type="button" class="main" data-do="rewind">${k + 1}장부터 다시</button><button type="button" data-do="no">취소</button>` : '<button type="button" data-do="reread">대화 다시 보기</button><button type="button" data-do="ask">이 장부터 다시</button>'}</div>` : ''}</li>`; }).join('')}</ol></div>
      <div><div id="sagaboss"></div><h2>${SAGAS[tale].unit}${men.length ? `, 분대 ${men.length}개` : ''}</h2>${men.length ? `<ul class="crew">${men.map(m => `<li class="man">${manWords(m)}</li>`).join('')}</ul>` : `<p>${SAGAS[tale].first} 살아남은 분대는 계급을 유지한 채 다음 전투로 가고, 전멸한 분대는 돌아오지 않습니다.</p>`}
      ${c.fallen.length ? `<h2 style="margin-top:18px">기억할 이름</h2><ul class="names">${c.fallen.map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${m.chapter + 1}장</span></li>`).join('')}</ul>` : ''}${saved.ends.length ? `<h2 style="margin-top:18px">결말 ${saved.ends.length} / ${SAGAS[tale].ends.length}</h2>${endList()}` : ''}</div></div></div>
      <div class="foot"><button type="button" class="main" data-do="go">${saved.after !== null ? '이야기 계속' : done ? '맺음말 보기' : saved.at || saved.starts[0] ? undecided(saved.at) ? `${saved.at + 1}장 갈림길` : `${saved.at + 1}장 ${ch.title}` : '이야기 시작'}</button><button type="button" data-do="leave">시작 화면으로</button></div></div>`);
    drawMen(layer, men);
    if (typeof sagaBoss === 'function') sagaBoss($('sagaboss'), c, () => { save(); home(); }); // whoever leads the company chooses here; the choice is kept in company.boss
    layer.onclick = e => {
      const b = e.target.closest('button');
      if (!b || $('sagaboss').contains(b)) return;
      const k = +b.dataset.k, what = b.dataset.do;
      if (what === 'go') forward();
      else if (what === 'leave') leave();
      else if (what === 'ask' || what === 'no') { asking = what === 'ask'; home(); layer.querySelector(asking ? '[data-do=no]' : '[data-do=ask]').focus({ preventScroll: true }); }
      else if (what === 'reread') { const n = open; tell(n, 'intro', () => tell(n, 'outro', home, saved.company), saved.starts[n]); }
      else if (what === 'rewind') { rewind(open); home(); layer.querySelector('.main').focus({ preventScroll: true }); }
      else if (what === 'extra') { const n = open, company = sagaJoin(sagaCopy(saved.company), at(n)); tell(n, 'intro', () => muster(n, company), saved.company); }
      else if (k < saved.at) { open = open === k ? -1 : k; asking = false; home(); layer.querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); }
      else if (k === saved.at) forward();
    };
    layer.querySelector('.main').focus({ preventScroll: true });
  }
  function rewind(n) {
    const start = saved.starts[n];
    saved.run = Date.now(); saved.at = n; saved.after = null; saved.company = sagaCopy(start); open = -1; asking = false;
    for (const part of [saved.marks, saved.starts]) for (const k of Object.keys(part)) if (+k >= n) delete part[k];
    save();
  }
  function forward() { // whatever comes next in the story
    if (saved.after !== null) { const n = saved.after; tell(n, 'outro', () => { saved.after = null; save(); if (n + 1 < SAGAS[tale].chapters.length) home(); else ending(); }, saved.company); return; }
    if (saved.at >= SAGAS[tale].chapters.length) return ending();
    const n = saved.at;
    if (undecided(n)) return choose(n);
    const company = sagaJoin(sagaCopy(saved.company), at(n)), start = saved.starts[n] = sagaCopy(saved.company);
    if (forkOf(n)?.ask) delete start.path[n]; // whoever goes back to this chapter chooses again
    save();
    tell(n, 'intro', () => muster(n, company), saved.company);
  }
  function choose(n) { // the player decides where the story goes on
    const ask = forkOf(n).ask, ways = ['a', 'b'].map(w => [w, chapterIn({ tale, path: { [n]: w } }, n), ...ask[w]]);
    $('panel').hidden = true; document.body.classList.remove('telling');
    page(`<div class="sheet" style="max-width:760px"><div class="body"><div><p class="sub">${n + 1}장 갈림길</p><h1>${ask.title}</h1><p style="margin-top:8px">${ask.text}</p></div>
      <div class="ways">${ways.map(([w, ch, what, means]) => `<button type="button" data-way="${w}"><b>${what}</b><span>${means}</span><small>${[groundOf(ch).name, kindOf(ch) || (ch.mission ? MISSIONS[ch.mission].tag : ch.until ? '버티기' : '점수 싸움')].join(', ')}</small></button>`).join('')}</div>
      <p class="sub">고르지 않은 길은 나중에 이 장부터 다시 시작하면 가 볼 수 있습니다.</p></div>
      <div class="foot"><button type="button" data-do="home">중대 보기</button></div></div>`);
    layer.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      dubHush();
      if (b.dataset.do) return home();
      saved.company.path = { ...saved.company.path, [n]: b.dataset.way }; save(); hear('tick'); forward();
    };
    layer.querySelector('[data-way]').focus({ preventScroll: true });
    dubSay(SAGAS[tale].chapters[n].id, '', ask.text);
  }
  function muster(n, company, picks = sagaPicks(company, at(n, company))) { // who goes, and what for
    const ch = at(n, company), site = groundOf(ch), again = forkOf(n)?.ask && n === saved.at, fits = m => sagaFits(m, ch), men = ordered(company.members).sort((a, b) => fits(b) - fits(a)), heroes = company.members.filter(m => m.hero && fits(m)).slice(0, ch.slots).map(m => m.id);
    $('panel').hidden = true; document.body.classList.remove('telling');
    const show = () => {
      page(`<div class="sheet"><div class="body"><div><h1>${n + 1}장 ${ch.title}</h1><p class="sub">${ch.when}. 난이도 ${LEVELS[level()]}</p></div><ol class="goals">${goalsOf(ch).map(t => `<li>${t}</li>`).join('')}</ol>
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
      } else if (b.dataset.do === 'fight') fight({ n, company, picks: picks.length ? picks : null, run: saved.run });
      else if (b.dataset.do === 'other') { if (saved.company.path) delete saved.company.path[n]; save(); choose(n); }
      else if (b.dataset.do === 'again') tell(n, 'intro', () => muster(n, company, picks), saved.company);
      else home();
    };
    layer.querySelector('.main').focus({ preventScroll: true });
  }
  const endList = () => `<ul class="ends">${SAGAS[tale].ends.map(e => saved.ends.includes(e.id) ? `<li><b>${e.title}</b></li>` : `<li>아직 보지 못한 결말. <span class="sub">${e.hint}</span></li>`).join('')}</ul>`;
  function ending() { // the names, at the end of it all
    const c = saved.company, end = sagaEnd(c), men = ordered(c.members), all = Object.values(saved.marks);
    if (!saved.ends.includes(end.id)) { saved.ends.push(end.id); save(); }
    page(`<div class="sheet" style="max-width:760px"><div class="body"><div><h1>${end.title}</h1><p style="margin-top:8px">${end.text}</p></div>
      <div><h2>${end.back}</h2><ul class="crew">${men.map(m => `<li class="man">${manWords(m)}</li>`).join('')}</ul></div>
      ${c.fallen.length ? `<div><h2>${end.book}</h2><ul class="names">${c.fallen.map(m => `<li>${m.rank ? VET.names[m.rank] + ' ' : ''}${safe(m.name)} <span class="sub">${at(m.chapter).title}</span></li>`).join('')}</ul></div>` : `<p>${end.clean}</p>`}
      <p>전투 ${all.length}번에 모두 ${clockOf(all.reduce((a, m) => a + m.time, 0))}가 걸렸습니다.${all.every(m => m.level >= 2) ? ` 모두 ${LEVELS[Math.min(...all.map(m => m.level))]}${all.some(m => m.level === 2) && all.some(m => m.level > 2) ? ' 이상으로' : '으로'} 이겼습니다.` : ''}</p>
      <div><h2>결말 ${saved.ends.length} / ${SAGAS[tale].ends.length}</h2>${endList()}<p class="sub" style="margin-top:8px">목록에서 지난 장을 누르고 "이 장부터 다시"를 고르면 다른 길로 갈 수 있습니다. 본 결말은 지워지지 않습니다.</p></div></div>
      <div class="foot"><button type="button" class="main" data-do="home">이야기 목록으로</button></div></div>`);
    drawMen(layer, men);
    dubSay(at(SAGAS[tale].chapters.length - 1).id, '', end.text);
    layer.onclick = e => { if (e.target.closest('button')) { dubHush(); home(); } };
    layer.querySelector('.main').focus({ preventScroll: true });
  }

  /* ---------- what is said before and after ---------- */
  function ground(ch, then) { // the battlefield of a chapter under its own sky, quiet
    const m = groundOf(ch), ready = () => {
      const kept = skyPick; skyPick = ch.sky; running = false; if (halted) setHalted(false);
      drop(); picked.clear(); before.clear(); newBattle(level()); fresh = true; skyPick = kept;
      lightGoal.fill(4); then();
    };
    if (m === chart) return ready();
    page('<div class="card" role="status"><b>전장을 그리는 중</b></div>', '');
    addEventListener('mapchosen', () => setTimeout(ready), { once: true });
    if (m.naval || !MAPS.includes(m)) return chooseMap(m); // has no card
    const input = document.querySelector(`#maps input[value="${MAPS.indexOf(m)}"]`);
    input.disabled = false; input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); // as if its card had been pressed
  }
  let look = null; // where the camera is going while they talk
  function pan() { if (!document.body.classList.contains('telling')) { look = null; return; } if (look) { cam.x += (look.x - cam.x) * (STILL ? 1 : .06); cam.y += (look.y - cam.y) * (STILL ? 1 : .06); hold(); } requestAnimationFrame(pan); }
  function tell(n, part, then, company) {
    const ch = at(n), what = past(company || newCompany(tale)), lines = ch[part].map(l => typeof l === 'function' ? l(what) : l).filter(Boolean);
    $('panel').hidden = true;
    ground(ch, () => {
      let k = part === 'intro' ? -1 : 0; // the title first
      const was = document.body.classList.contains('telling');
      document.body.classList.add('telling');
      const turn = () => {
        const [who, text, spot] = lines[k] || [];
        const to = POINTS[(k < 0 ? lines[0][2] : spot) ?? 5], p = project(to.x, to.y, 0); look = { x: p.sx, y: p.sy + (phone.matches ? 60 : 40) };
        if (k <= 0) { cam.x = look.x; cam.y = look.y; hold(); }
        const buttons = `<div class="row"><span class="sub">${k < 0 ? '' : `${k + 1} / ${lines.length}`}</span><button type="button" class="skip">건너뛰기</button><button type="button" class="main">${k < lines.length - 1 ? '다음' : '계속'}</button></div>`;
        if (k < 0) page(`<div class="card"><p>${n + 1}장</p><h1>${ch.title}</h1><p>${ch.when}</p><div class="row" style="margin-top:16px"><button type="button" class="main">시작</button></div></div>`, 'talk');
        else page(`<div class="talkbox ${who ? SAGAS[tale].foes.includes(who) ? 'foe' : '' : 'told'}">${who ? '<canvas aria-hidden="true"></canvas>' : ''}<div>${who ? `<p class="who"><b>${CAST[who].name}</b><span class="sub">${CAST[who].role}</span></p>` : ''}<p class="said" aria-live="polite">${safe(text)}</p>${buttons}</div></div><p class="where">${n + 1}장 ${ch.title}<span>, ${ch.when}</span></p>`, 'talk');
        if (who) showFace(layer.querySelector('canvas'), who, 176);
        layer.querySelector('.main').focus({ preventScroll: true });
        if (k < 0) dubSay.ready(ch.id); else dubSay(ch.id, who, text);
      };
      layer.onclick = null; turn(); if (!was) pan();
      let last = 0;
      layer.onclick = e => {
        if (e.target.closest('.skip')) k = lines.length; else { if (e.timeStamp - last < 180) return; last = e.timeStamp; k++; } // a double tap is one step
        if (k < lines.length) { hear('tick'); turn(); } else { layer.onclick = null; dubHush(); document.body.classList.remove('telling'); then(); }
      };
    });
  }

  /* ---------- the battle ---------- */
  function fight(job) { // the button that starts every match does it
    const ch = at(job.n, job.company), kept = skyPick, start = () => { next = job; skyPick = ch.sky; fresh = true; close(); $('go').click(); skyPick = kept; };
    if (groundOf(ch) === chart) start(); else ground(ch, start);
  }
  const jobOf = g => ({ n: g.chapter, company: g.start, picks: g.picks, run: g.run });
  document.addEventListener('click', e => { // before the buttons' own work
    const b = e.target.closest('#go,#again,#next');
    if (!b) return;
    const g = battle.saga, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (g && (b.id !== 'go' || battle.over)) use(g.tale);
    if (b.id === 'next') { if (g && battle.over) { stop(); $('next').hidden = true; tidy(); battle.over === 'won' ? forward() : muster(g.chapter, g.start, g.picks); } return; }
    if (next) return;
    if (g && b.id === 'again') { next = jobOf(g); return; } // save.js keeps the sky
    if (b.id === 'go' && g && battle.over === 'lost' && chosen()) { stop(); tidy(); fight(jobOf(g)); return; }
    if (b.id === 'go' && chosen() && (fresh || battle.over)) { stop(); tidy(); home(); }
  }, true);
  const tidy = () => { $('saganews')?.remove(); document.body.classList.remove('sagaover'); };
  function leave() { // back to the start screen
    close(); tidy(); running = false; if (halted) setHalted(false);
    drop(); picked.clear(); before.clear(); newBattle(); fresh = true;
    $('title').textContent = first.title; $('story').textContent = first.story; $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest(); matchSave.read(); dress(); $('go').focus({ preventScroll: true });
  }

  const begin = campaign.begin, over = campaign.over, rest = campaign.rest;
  campaign.begin = lv => {
    const job = next; next = null; queue.length = 0; quiet();
    if (!job) return begin(lv);
    $('next').hidden = true; $('go').classList.remove('second');
    battle.level = lv; beginSaga(job.n, job.company, job.picks, job.run);
    say(`${job.n + 1}장. ${at(job.n, job.company).title}`);
  };
  campaign.rest = () => { rest(); dress(); };
  { const resumed = campaign.resumed; campaign.resumed = k => { if (battle.saga) chapterOf(battle.saga); resumed(k); }; } // a match kept before chapters were added
  campaign.over = won => {
    const g = battle.saga;
    if (!g) return over(won);
    use(g.tale);
    const n = g.chapter, ch = chapterOf(g), { company, news } = sagaAfter(won), own = g.run === saved.run && n === saved.at, extra = g.run === saved.run && n < saved.at && !saved.marks[n], names = list => list.map(m => `<b>${safe(m.name)}</b>`).join(', ');
    quiet(); queue.length = 0;
    $('title').textContent = `${n + 1}장 ${ch.title}: ${won ? '승리' : '패배'}`;
    if (battle.how === 'sunk') $('story').textContent = `${won ? '적 항공모함을 가라앉혔습니다' : '지켜야 할 항공모함을 잃었습니다'}. ${clockOf(battle.time)} 동안 적의 배 ${sea().sunk[0]}척을 가라앉히고 ${sea().sunk[1]}척을 잃었습니다.`;
    if (battle.how === 'until') $('story').textContent = `${clockOf(g.until)}를 버텨 냈습니다. ${atSea() ? `적의 배 ${sea().sunk[0]}척을 가라앉히고 ${sea().sunk[1]}척을 잃었습니다` : `아군 ${lost[0]}명과 적군 ${lost[1]}명이 쓰러졌습니다`}.`;
    tidy();
    const rows = extra && won ? ['이야기가 지나간 뒤에 더해진 장이라 중대는 전투 전 그대로입니다.'] : won ? [news.up.length && `진급: ${news.up.map(m => `<b>${safe(m.name)}</b> ${VET.names[m.rank]}`).join(', ')}`, news.fallen.length && `돌아오지 못한 분대: ${names(news.fallen)}`, news.back.length && `${names(news.back)}: 분대원을 모두 잃고 지휘관만 돌아왔습니다. 새 병사를 받아 계급 없이 다시 시작합니다.`, news.swam.length && `배를 잃었지만 구조된 분대: ${names(news.swam)}`, news.joined.length && `새로 중대에 남은 분대: ${names(news.joined)}`, news.left.length && `중대는 분대 ${SAGA.most}개까지입니다. ${names(news.left)}${news.left.length > 1 ? ' 등' : ''}은 다른 중대로 옮겼습니다.`, ...news.more.map(safe)].filter(Boolean) : ['중대는 출전하기 전 그대로입니다. 이 전투에서 잃은 분대도 돌아옵니다.', ...news.more.map(safe)];
    if (own && news.turn) rows.push(`<b>갈림길:</b> ${news.turn}`);
    if (won && !own && !extra) rows.push('이 전투를 시작한 뒤에 이야기를 되돌렸기 때문에 기록에는 남지 않습니다.');
    $('story').insertAdjacentHTML('afterend', `<div id="saganews" data-on="result">${rows.map(r => `<p>${r}</p>`).join('') || '<p>한 분대도 잃지 않았습니다.</p>'}</div>`);
    if (won && own) {
      saved.company = company; saved.starts[n] ??= g.start; saved.marks[n] = { level: battle.level, time: battle.time }; saved.at = n + 1; saved.after = n; save();
    } else if (won && extra) { saved.marks[n] = { level: battle.level, time: battle.time }; saved.after = n; save(); }
    document.body.classList.add('sagaover');
    $('go').textContent = '다시 싸우기'; $('go').hidden = won; // a battle that is won is over; from the list it can be begun again
    $('next').textContent = won ? '이야기 계속' : '편성 바꾸기'; $('next').hidden = false; $('go').classList.remove('second'); $('next').classList.toggle('second', !won);
    (won ? $('next') : $('go')).focus({ preventScroll: true });
    brief();
  };
  new MutationObserver(() => { if ($('panel').hidden || !(battle.saga && battle.over)) { $('go').hidden = false; $('next').classList.remove('second'); if (!$('panel').hidden) tidy(); } }).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- the radio ---------- */
  const queue = []; let left = 0, spoken = 0;
  function quiet() { dubHush(); box.hidden = true; left = 0; document.body.classList.remove('radioing'); }
  sagaRadio = lines => { queue.push(...lines); };
  box.addEventListener('click', () => { left = 0; });
  setInterval(() => { // it waits while the battle stands still
    if (!battle.saga || battle.over || !running) { if (!box.hidden) { box.hidden = true; dubHush(); } return; }
    if (halted) return;
    if (left > 0) { box.hidden = false; left -= .2; return; }
    if (!queue.length) { if (!box.hidden || document.body.classList.contains('radioing')) quiet(); return; }
    const [who, text] = queue.shift();
    box.innerHTML = `<canvas width="48" height="48" aria-hidden="true"></canvas><p><b>${CAST[who].name}</b>${safe(text)}</p>`;
    showFace(box.querySelector('canvas'), who, 72);
    box.classList.toggle('foe', SAGAS[tale].foes.includes(who)); box.hidden = false; left = Math.max(4, 2 + text.length * .11); hear('tick');
    const mine = ++spoken; dubSay(chapterOf(battle.saga).id, who, text).then(long => { if (long && mine === spoken && left > 0) left = Math.max(left, long + .5); }); // the box stays until it is said
    document.body.classList.add('radioing'); document.body.style.setProperty('--radio', box.offsetHeight + 'px');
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
    use(g.tale);
    const ch = chapterOf(g);
    $('title').textContent = `${g.chapter + 1}장 ${ch.title}`; $('missiongoal').innerHTML = goalsOf(ch).map(t => `<li>${t}</li>`).join('');
    if (g.until) $('story').textContent = `${missionClock(g.until - battle.time)} 더 버티면 이깁니다. 지금 점수는 아군 ${Math.ceil(score[0])}, 적 ${Math.ceil(score[1])}입니다.`;
  });
  function brief() {
    const c = saved.company, ch = at(saved.at), fork = undecided(saved.at);
    $('sagabrief').innerHTML = saved.at || saved.starts[0] ? `<p><b>${ch ? `${saved.at + 1}장 ${fork ? '갈림길' : ch.title}` : '모든 장을 마쳤습니다'}</b>${ch ? ` 차례입니다. ${fork ? '어느 쪽으로 갈지 고릅니다' : ch.when}` : saved.ends.length ? `. 결말 ${saved.ends.length} / ${SAGAS[tale].ends.length}` : ''}</p><p>${josa(SAGAS[tale].unit, '은', '는')} 분대 ${c.members.length || sagaJoin(newCompany(tale), SAGAS[tale].chapters[0]).members.length}개${c.fallen.length ? `, 잃은 분대 ${c.fallen.length}개` : ''}입니다.</p>` : `<p>${SAGAS[tale].blurb}</p><p>살아남은 분대는 계급을 유지한 채 다음 전투로 가고, 전멸한 분대는 돌아오지 않습니다.</p>`;
  }
  function dress() { // the start screen while the story is chosen
    brief();
    if (!chosen() || $('levels').hidden || (battle.over && battle.saga)) return;
    $('title').textContent = SAGAS[tale].name; $('story').textContent = SAGAS[tale].start;
    $('go').textContent = saved.at || saved.starts[0] ? '스토리 이어하기' : '스토리 시작';
  }
  const choice = $('talepick'); // which story
  choice.insertAdjacentHTML('beforeend', Object.entries(SAGAS).map(([t, s]) => `<label><canvas width="48" height="48" aria-hidden="true"></canvas><input type="radio" name="tale" value="${t}"><span><b>${s.name}</b><small>${FACTIONS[s.side].name}. ${s.line}</small></span></label>`).join(''));
  choice.addEventListener('change', e => { use(e.target.value); dress(); });
  addEventListener('battlefieldready', () => choice.querySelectorAll('canvas').forEach((c, k) => showFace(c, Object.values(SAGAS)[k].face, 48)), { once: true });
  use(tale);
  $('mode').addEventListener('change', dress); addEventListener('mapchosen', () => { if (layer.hidden) dress(); }); addEventListener('battlefieldready', dress);
  brief();
  return { home, state: () => saved };
})();
