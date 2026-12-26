// The map editor: a shelf of the player's own maps (a page of the panel) and a drawing screen on the real battlefield.
// What a drawing is and how it becomes a battlefield is in mapforge.js. The maps stand behind the built-in ones in MAPS, so every list that
// counts from the front (stages, story, songs) stays as it is; they are kept in this browser only and can be handed on as a line of text.
// While drawing, `battle.draft` is set, nobody is on the field and nothing runs. Loaded before ui.js, which wires the page's buttons.
'use strict';
const editing = {}; // what these parts share: editor.js, editordraw.js, editorhand.js
{
  Object.assign(editing, { store, enter, settle, fight, forSave, shelf });
  const KEY = 'pixelwar-maps', MOST = 20, BUILT = MAPS.length, OLD = 80; editing.OLD = OLD;
  const cardsBox = $('maps'), body = document.body; editing.body = body;
  let plans = [], bad = new Set(), guest = null; editing.plans = plans; editing.bad = bad; // bad: ids of maps that cannot be fought on yet. guest: the map of a saved match, no longer on the shelf

  /* ---------- keeping ---------- */
  try { for (const raw of JSON.parse(localStorage.getItem(KEY))?.maps || []) { try { const p = forge.clean(raw); if (plans.length < MOST && !plans.some(q => q.id === p.id)) { plans.push(p); if (raw.bad) bad.add(p.id); } } catch { /* one damaged map does not take the others along */ } } } catch { /* nothing kept, or storage is closed */ }
  function store() {
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, maps: plans.map(p => bad.has(p.id) ? { ...p, bad: true } : p) })); return true; } catch { return false; }
  }
  const all = () => guest ? [...plans, guest] : plans;
  function enter() { // the entries in MAPS and their cards among the battlefields to choose from
    const was = cardsBox.querySelector(':checked');
    MAPS.splice(BUILT, Infinity, ...all().map(p => chart.plan && !battle?.draft && JSON.stringify(chart.plan) === JSON.stringify(p) ? chart : forge.chart(forge.clean(p))));
    for (const l of cardsBox.querySelectorAll('.own')) l.remove();
    all().forEach((p, k) => {
      const l = document.createElement('label'), input = document.createElement('input'), c = document.createElement('canvas'), b = document.createElement('b'), s = document.createElement('small');
      l.className = 'own'; l.dataset.mode = 'free watch survival online'; Object.assign(input, { type: 'radio', name: 'map', value: BUILT + k }); c.setAttribute('aria-hidden', 'true');
      b.textContent = p.name; s.textContent = bad.has(p.id) ? '내 지도. 고칠 곳이 남아 있습니다' : `내 지도. ${FORGE.looks[p.look]}`;
      if (bad.has(p.id)) { input.disabled = true; input.dataset.locked = '1'; }
      l.append(input, c, b, s); cardsBox.append(l);
      if (map) mapPreview(MAPS[BUILT + k], c); // before the start screen is ready mapselect.js does it
    });
    const at = MAPS.indexOf(chart), now = cardsBox.querySelector(`input[value="${at < 0 ? 0 : at}"]`);
    if (now && (!was || !was.isConnected)) now.checked = true;
  }
  function pickCard(n) { // as if it had been pressed
    const input = cardsBox.querySelector(`input[value="${n}"]`);
    input.disabled = false; input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const whenDrawn = f => { if ($('go').disabled) addEventListener('mapchosen', () => setTimeout(() => whenDrawn(f)), { once: true }); else f(); };
  function settle(id) { // after drawing: a finished battlefield behind the menu again, the one the chosen mode needs
    const n = plans.findIndex(p => p.id === id);
    fresh = true; newBattle(); // the draft is over
    if ($('mode').querySelector(':checked').value === 'stages') campaign.rest();
    else pickCard(n < 0 || bad.has(id) ? 0 : BUILT + n);
  }
  function fight(id) {
    whenDrawn(() => {
      const free = $('mode').querySelector('[value=free]');
      if (!free.checked) { free.checked = true; free.dispatchEvent(new Event('change', { bubbles: true })); }
      pickCard(BUILT + plans.findIndex(p => p.id === id)); pages.show('setup');
    });
  }
  function forSave(raw) { // the map of a saved match: its place in MAPS, even if it has been changed or thrown away since
    const p = forge.clean(raw), same = JSON.stringify(p);
    let n = all().findIndex(q => JSON.stringify(q) === same);
    if (n < 0) { guest = p; enter(); n = all().length - 1; }
    return BUILT + n;
  }

  /* ---------- the shelf ---------- */
  const LOOK_NAMES = Object.entries(FORGE.looks), START_NAMES = Object.entries(forge.starts); editing.LOOK_NAMES = LOOK_NAMES;
  const radios = (name, list) => list.map(([k, v], n) => `<label><input type="radio" name="${name}" value="${k}"${n ? '' : ' checked'}>${v.name || v}</label>`).join('');
  $('menu').insertAdjacentHTML('beforeend', '<button type="button" id="mymaps" data-go="forge" data-icon="map"><b>내 지도 만들기</b><span>지형과 건물, 거점을 놓아 만든 지도에서 싸웁니다</span></button>');
  $('more').insertAdjacentHTML('beforebegin', `<div id="shelf" data-on="forge">
    <div id="shelflist"></div><p id="shelfnote" role="status" hidden></p>
    <div id="shelfnew"><h3>새 지도</h3><fieldset><legend>분위기</legend>${radios('forgelook', LOOK_NAMES)}</fieldset><fieldset><legend>밑그림</legend>${radios('forgestart', START_NAMES)}</fieldset>
      <button type="button" id="shelfmake" data-icon="brush">그리기 시작</button></div>
    <div id="shelfcode"><h3>지도 코드로 가져오기</h3><p>다른 기기나 친구에게서 받은 지도 코드를 붙여 넣습니다. 지도는 이 브라우저에만 저장되니, 코드로 옮기거나 보관하세요.</p>
      <textarea id="codein" rows="2" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="지도 코드" placeholder="PXMAP1."></textarea><button type="button" id="codeget">가져오기</button></div></div>`);
  const note = text => { $('shelfnote').hidden = !text; $('shelfnote').textContent = text; }; editing.note = note;
  function shelf() {
    const box = $('shelflist'); box.textContent = '';
    $('shelfmake').disabled = $('codeget').disabled = plans.length >= MOST;
    if (!plans.length) { const p = document.createElement('p'); p.textContent = '아직 만든 지도가 없습니다. 아래에서 분위기와 밑그림을 골라 시작하세요.'; box.append(p); }
    plans.forEach((p, k) => {
      const card = document.createElement('div'); card.className = 'mine'; card.dataset.id = p.id;
      card.innerHTML = `<canvas aria-hidden="true"></canvas><div><b></b><small></small><div class="acts"><button type="button" data-act="fight" class="main">싸우기</button><button type="button" data-act="edit">고치기</button><button type="button" data-act="copy">복제</button><button type="button" data-act="code">코드</button><button type="button" data-act="drop">지우기</button></div></div>`;
      card.querySelector('b').textContent = p.name; card.querySelector('small').textContent = `${FORGE.looks[p.look]}${bad.has(p.id) ? '. 고칠 곳이 남아 싸울 수 없습니다' : ''}`;
      card.querySelector('[data-act=fight]').disabled = bad.has(p.id); card.querySelector('[data-act=copy]').disabled = plans.length >= MOST;
      box.append(card); mapPreview(MAPS[BUILT + k], card.querySelector('canvas'));
    });
    if (plans.length >= MOST) note(`지도는 ${MOST}개까지 저장할 수 있습니다. 새로 만들려면 하나를 지우세요.`);
  }
  $('shelflist').addEventListener('click', e => {
    const b = e.target.closest('button'), card = b?.closest('.mine'), p = card && plans.find(q => q.id === card.dataset.id);
    if (!p) return;
    const act = b.dataset.act; note('');
    if (act === 'fight') fight(p.id);
    else if (act === 'edit') whenDrawn(() => editing.open(p));
    else if (act === 'copy') { const q = { ...forge.copy(p), id: forge.fresh('').id, name: forge.tidyName(p.name.slice(0, FORGE.title - 3) + ' 사본') }; plans.splice(plans.indexOf(p) + 1, 0, q); if (bad.has(p.id)) bad.add(q.id); keep(); enter(); shelf(); }
    else if (act === 'code') {
      const old = card.querySelector('.code');
      if (old) return old.remove();
      const box = document.createElement('div'), area = document.createElement('textarea'), copyIt = document.createElement('button');
      box.className = 'code'; Object.assign(area, { readOnly: true, rows: 3, value: forge.toCode(p) }); area.setAttribute('aria-label', `${p.name} 지도 코드`); Object.assign(copyIt, { type: 'button', textContent: '복사' });
      copyIt.addEventListener('click', async () => {
        area.focus(); area.select(); let done = false;
        try { await navigator.clipboard.writeText(area.value); done = true; } catch { try { done = document.execCommand('copy'); } catch { /* selected at least */ } }
        copyIt.textContent = done ? '복사했습니다' : '선택된 코드를 직접 복사하세요';
      });
      box.append(area, copyIt); card.append(box); area.focus({ preventScroll: true }); area.select();
    } else if (act === 'drop') {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '정말 지우기'; setTimeout(() => { delete b.dataset.sure; b.textContent = '지우기'; }, 4000); return; }
      const here = MAPS.indexOf(chart) - BUILT === plans.indexOf(p); plans.splice(plans.indexOf(p), 1); bad.delete(p.id); keep();
      if (here) { cardsBox.querySelector('input[value="0"]').checked = true; whenDrawn(() => settle('')); }
      enter(); shelf();
    }
  });
  const keep = () => { if (!store()) note('이 브라우저에 저장하지 못했습니다. 창을 닫으면 지도가 사라지니 코드로 옮겨 두세요.'); };
  $('shelfmake').addEventListener('click', () => {
    const v = n => document.querySelector(`input[name=${n}]:checked`).value, p = forge.clean(forge.begin(`내 지도 ${plans.length + 1}`, v('forgelook'), v('forgestart')));
    whenDrawn(() => { plans.push(p); editing.open(p); });
  });
  $('codeget').addEventListener('click', () => {
    let p;
    try { p = forge.fromCode($('codein').value); } catch { note('지도 코드를 읽지 못했습니다. PXMAP1.으로 시작하는 코드를 빠짐없이 붙여 넣었는지 확인하세요.'); return; }
    $('codein').value = ''; note(''); whenDrawn(() => { plans.push(p); editing.open(p); });
  });
}
