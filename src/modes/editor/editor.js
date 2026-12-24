// The map editor: a shelf of the player's own maps (a page of the panel) and a drawing screen on the real battlefield.
// What a drawing is and how it becomes a battlefield is in mapforge.js. The maps stand behind the built-in ones in MAPS, so every list that
// counts from the front (stages, story, songs) stays as it is; they are kept in this browser only and can be handed on as a line of text.
// While drawing, `battle.draft` is set, nobody is on the field and nothing runs. Loaded before ui.js, which wires the page's buttons.
'use strict';
const myMaps = (() => {
  const KEY = 'pixelwar-maps', MOST = 20, BUILT = MAPS.length, OLD = 80;
  const cardsBox = $('maps'), body = document.body;
  let plans = [], bad = new Set(), guest = null; // bad: ids of maps that cannot be fought on yet. guest: the map of a saved match, no longer on the shelf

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
  const LOOK_NAMES = Object.entries(FORGE.looks), START_NAMES = Object.entries(forge.starts);
  const radios = (name, list) => list.map(([k, v], n) => `<label><input type="radio" name="${name}" value="${k}"${n ? '' : ' checked'}>${v.name || v}</label>`).join('');
  $('menu').insertAdjacentHTML('beforeend', '<button type="button" id="mymaps" data-go="forge" data-icon="map"><b>내 지도 만들기</b><span>지형과 건물, 거점을 놓아 만든 지도에서 싸웁니다</span></button>');
  $('more').insertAdjacentHTML('beforebegin', `<div id="shelf" data-on="forge">
    <div id="shelflist"></div><p id="shelfnote" role="status" hidden></p>
    <div id="shelfnew"><h3>새 지도</h3><fieldset><legend>분위기</legend>${radios('forgelook', LOOK_NAMES)}</fieldset><fieldset><legend>밑그림</legend>${radios('forgestart', START_NAMES)}</fieldset>
      <button type="button" id="shelfmake" data-icon="brush">그리기 시작</button></div>
    <div id="shelfcode"><h3>지도 코드로 가져오기</h3><p>다른 기기나 친구에게서 받은 지도 코드를 붙여넣습니다. 지도는 이 브라우저에만 저장되니, 코드로 옮기거나 보관하세요.</p>
      <textarea id="codein" rows="2" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="지도 코드" placeholder="PXMAP1."></textarea><button type="button" id="codeget">가져오기</button></div></div>`);
  const note = text => { $('shelfnote').hidden = !text; $('shelfnote').textContent = text; };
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
    if (plans.length >= MOST) note(`지도는 ${MOST}개까지 둡니다. 새로 만들려면 하나를 지우세요.`);
  }
  $('shelflist').addEventListener('click', e => {
    const b = e.target.closest('button'), card = b?.closest('.mine'), p = card && plans.find(q => q.id === card.dataset.id);
    if (!p) return;
    const act = b.dataset.act; note('');
    if (act === 'fight') fight(p.id);
    else if (act === 'edit') whenDrawn(() => open(p));
    else if (act === 'copy') { const q = { ...forge.copy(p), id: forge.fresh('').id, name: forge.tidyName(p.name.slice(0, FORGE.title - 3) + ' 사본') }; plans.splice(plans.indexOf(p) + 1, 0, q); if (bad.has(p.id)) bad.add(q.id); keep(); enter(); shelf(); }
    else if (act === 'code') {
      const old = card.querySelector('.code');
      if (old) return old.remove();
      const box = document.createElement('div'), area = document.createElement('textarea'), copyIt = document.createElement('button');
      box.className = 'code'; Object.assign(area, { readOnly: true, rows: 3, value: forge.toCode(p) }); area.setAttribute('aria-label', `${p.name} 지도 코드`); Object.assign(copyIt, { type: 'button', textContent: '복사' });
      copyIt.addEventListener('click', async () => {
        area.focus(); area.select(); let done = false;
        try { await navigator.clipboard.writeText(area.value); done = true; } catch { try { done = document.execCommand('copy'); } catch { /* selected at least */ } }
        copyIt.textContent = done ? '복사했습니다' : '선택된 글을 직접 복사하세요';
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
    whenDrawn(() => { plans.push(p); open(p); });
  });
  $('codeget').addEventListener('click', () => {
    let p;
    try { p = forge.fromCode($('codein').value); } catch { note('지도 코드를 읽지 못했습니다. PXMAP1.으로 시작하는 글을 빠짐없이 붙여넣었는지 확인하세요.'); return; }
    $('codein').value = ''; note(''); whenDrawn(() => { plans.push(p); open(p); });
  });

  /* ---------- the drawing screen ---------- */
  const TABS = [['hand', '고르기', 'hand'], ['soil', '땅', 'brush'], ['hill', '언덕', 'hill'], ['build', '건물', 'house'], ['cover', '엄폐', 'bags'], ['points', '거점', 'flag'], ['rules', '규칙', 'book'], ['erase', '지우개', 'erase']];
  const KINDS = { build: ['house', 'manor', 'church', 'ruin', 'tent'], cover: ['tree', 'rock', 'wall', 'bags', 'hedge', 'fence', 'crate', 'hay', 'wire', 'trench', 'crater'] };
  const BRUSHES = [['가늘게', .8], ['보통', 1.9], ['굵게', 3.4]];
  const HINTS = {
    hill: ['높이를 고르고 끕니다. 비탈은 저절로 완만해집니다. 오른쪽 단추로 끌면 화면이 움직입니다', '높이를 고르고 끕니다. 비탈은 저절로 완만해집니다'],
    hand: ['물건이나 깃발을 끌어 옮깁니다. 빈 땅을 끌면 화면이 움직입니다', '물건이나 깃발을 끌어 옮깁니다. 두 손가락으로 화면을 움직이고 크기를 바꿉니다'], soil: ['칠할 땅을 고르고 끕니다. 오른쪽 단추로 끌면 화면이 움직입니다', '칠할 땅을 고르고 끕니다. 화면은 두 손가락으로 움직입니다'],
    one: ['누른 곳에 놓습니다. R로 돌립니다', '손가락을 대고 자리를 맞춘 뒤 떼면 놓입니다'], line: ['끌어서 길이를 정합니다', '끌어서 길이를 정합니다'], points: ['깃발을 끌어 옮깁니다. 점선은 보급이 이어지는 길입니다', '깃발을 끌어 옮깁니다. 점선은 보급이 이어지는 길입니다'], rules: ['이 지도에서만 통하는 규칙과 분위기를 고릅니다', '이 지도에서만 통하는 규칙과 분위기를 고릅니다'], erase: ['지울 물건을 누르거나 문지릅니다', '지울 물건을 누르거나 문지릅니다'],
  };
  body.insertAdjacentHTML('beforeend', `<div id="forge" hidden>
    <div id="forgetop"><button type="button" id="forgeback" data-icon="left" aria-label="내 지도로 돌아가기"><span>내 지도</span></button><input id="forgename" type="text" maxlength="${FORGE.title}" aria-label="지도 이름" autocomplete="off" spellcheck="false">
      <button type="button" id="forgeundo" data-icon="back" aria-label="되돌리기" title="되돌리기 (Ctrl+Z)"></button><button type="button" id="forgeredo" data-icon="redo" aria-label="다시 하기" title="다시 하기 (Ctrl+Shift+Z)"></button>
      <button type="button" id="forgetwin" data-icon="twin" aria-pressed="true" title="한쪽에 놓으면 반대편에도 똑같이 놓입니다"><span>대칭</span></button><button type="button" id="forgecheck" data-icon="flag" aria-expanded="false"><span></span></button><button type="button" id="forgefight" data-icon="swords"><span>싸우기</span></button></div>
    <div id="forgelist" hidden></div>
    <div id="forgezoom"><button type="button" aria-label="확대">+</button><button type="button" aria-label="축소">−</button></div>
    <div id="forgepick" hidden><b></b><button type="button" data-do="turn">돌리기</button><button type="button" data-do="drop">지우기</button></div>
    <div id="forgebox"><p id="forgesay" role="status"></p><div id="forgeset"></div><div id="forgetabs" role="group" aria-label="도구">${TABS.map(([k, name, icon]) => `<button type="button" data-tab="${k}" data-icon="${icon}">${name}</button>`).join('')}</div></div></div>`);

  let plan = null, home = null, shown = null, tab = 'soil', soil = '~', rise2 = 'mid', brush = 1, kinds2 = { build: 'house', cover: 'tree' }, turn = 0, paired = true;
  let past = [], ahead = [], picked2 = null, act2 = null, over = null, late = 0, faults = [], fresh2 = false, told = 0;
  const touches = new Map(), keyOf = it => it.join(), forging = () => !!plan;
  const kindNow = () => kinds2[tab], text = () => JSON.stringify(plan), textual = s => forge.clean(JSON.parse(s));
  const hint = (s, wrong) => { $('forgesay').textContent = s; $('forgesay').classList.toggle('wrong', !!wrong); clearTimeout(told); if (wrong) told = setTimeout(usual, 3200); };
  function usual() { const k = kindNow(), h = HINTS[k ? FORGE.things[k].line ? 'line' : 'one' : tab]; hint(h[body.classList.contains('touch') ? 1 : 0]); }

  function open(p) {
    home = p; plan = forge.copy(p); past = []; ahead = []; picked2 = null; act2 = null; faults = []; fresh2 = true;
    note(''); body.classList.add('forging'); $('forge').hidden = false; $('forgename').value = plan.name; $('panel').hidden = true;
    if (tab === 'rules' || tab === 'erase') tab = 'soil';
    reload(); tools(); buttons();
    const q = project(0, 0, 0); cam.x = q.sx; cam.y = q.sy; fit(); hold();
  }
  function reload() { // the whole battlefield anew
    loadMap(forge.chart(plan));
    newBattle(); battle.draft = true; squads = []; men = []; picked.clear(); drop();
    for (const o of POINTS) if (o.kind !== 'base') { o.owner = NONE; o.hold = 0; }
    // which things belong to which item is only known when they are built one at a time
    things.length = 0; TREES.length = 0; shown = { cells: plan.cells, hills: plan.hills, look: plan.look, items: new Map() };
    for (const it of plan.items) build(it);
    compose(); later(0);
  }
  function build(it) {
    const a = things.length, b = TREES.length;
    forge.put(it, plan.look);
    for (let k = a; k < things.length; k++) pictureOf(things[k]);
    shown.items.set(keyOf(it), { it, things: things.slice(a), trees: TREES.slice(b) });
  }
  function groundBox(x0, y0, x1, y1, more) { // on hills: as much further up as the highest of them
    const now = lifted; lifted = null; const b = screenBox([x0 - more, y0 - more, x1 + more, y1 + more], 0); lifted = now;
    if (chart.lift) b[1] = Math.max(0, b[1] - Math.ceil(chart.most * COS * S));
    return b;
  }
  function reground([x0, y0, x1, y1]) {
    useTarget(field);
    for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) {
      const i = iy * MAP_W + ix;
      if (!ground[i]) continue;
      const g = unproject(ix + .5, iy + .5), c = chart.ground(g.x, g.y, ix, iy, i);
      if (!c) continue;
      map.floor[i] = c; groundZ[i] = (g.x + g.y) / R2 * COS - (chart.sunk ? chart.sunk() * 2 : 0);
    }
  }
  function reshape(boxes, soilBoxes) { // the hills have changed: what stands there is built anew at its new height
    if (plan.hills === shown.hills) return false;
    const N = FORGE.side, a = forgeHill.read(shown.hills), b = forgeHill.read(plan.hills), at = v => (v - N / 2) * FORGE.wide, tops = Math.max(...a, ...b) * FORGE.hill.step;
    const halves = [[N, N, -1, -1], [N, N, -1, -1]]; // a stroke and its twin lie far apart: a box for each half of the field
    for (let k = 0; k < N * N; k++) if (a[k] !== b[k]) { const i = k % N, j = k / N | 0, q = halves[i - j > 0 ? 1 : 0]; q[0] = Math.min(q[0], i); q[1] = Math.min(q[1], j); q[2] = Math.max(q[2], i); q[3] = Math.max(q[3], j); }
    let rs = halves.filter(q => q[2] >= 0).map(q => [at(q[0]) - 2, at(q[1]) - 2, at(q[2] + 1) + 2, at(q[3] + 1) + 2]);
    if (rs.length > 1 && gap(...rs) < 0) rs = [rs[0].map((v, k) => k < 2 ? Math.min(v, rs[1][k]) : Math.max(v, rs[1][k]))];
    for (const [key, old] of shown.items) {
      const o = forge.rectOf(old.it); o[2] += old.things.reduce((a, t) => Math.max(a, t.height), 5) * SHADOW_X; // its shadow lies on the slope, too
      if (rs.every(r => gap(o, r) >= 2)) continue;
      shown.items.delete(key);
      for (const t of old.things) { boxes.push(t.box); things.splice(things.indexOf(t), 1); }
      for (const t of old.trees) TREES.splice(TREES.indexOf(t), 1);
    }
    shown.hills = plan.hills; chart.refresh(); layOut(chart); layGround();
    for (const r of rs) { const box = groundBox(...r, 0); box[1] = Math.max(0, box[1] - Math.ceil(tops * COS * S)); soilBoxes.push(box); }
    return true;
  }
  function sync() { // makes the battlefield show the plan, touching only what is different
    if (plan.look !== shown.look) return reload();
    const N = FORGE.side, soilBoxes = [], boxes = [], moved = reshape(boxes, soilBoxes), want = new Map(plan.items.map(it => [keyOf(it), it]));
    if (!moved) { chart.refresh(); layOut(chart); }
    if (plan.cells !== shown.cells) {
      let i0 = N, j0 = N, i1 = -1, j1 = -1;
      for (let k = 0; k < N * N; k++) if (plan.cells[k] !== shown.cells[k]) { const i = k % N, j = k / N | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
      const at = v => (v - N / 2) * FORGE.wide;
      soilBoxes.push(groundBox(at(i0), at(j0), at(i1 + 1), at(j1 + 1), 3)); shown.cells = plan.cells;
    }
    for (const [key, old] of shown.items) if (!want.has(key)) {
      shown.items.delete(key);
      for (const t of old.things) { boxes.push(t.box); things.splice(things.indexOf(t), 1); }
      for (const t of old.trees) TREES.splice(TREES.indexOf(t), 1);
      if (FORGE.things[old.it[0]].ground) soilBoxes.push(groundBox(...forge.rectOf(old.it), 2.6));
    }
    for (const [key, it] of want) if (!shown.items.has(key)) { build(it); boxes.push(...shown.items.get(key).things.map(t => t.box)); if (FORGE.things[it[0]].ground) soilBoxes.push(groundBox(...forge.rectOf(it), 2.6)); }
    for (const b of soilBoxes) reground(b);
    const list = [...soilBoxes, ...boxes];
    if (list.length) { const u = list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), grow = ([a, b, c, d]) => [Math.max(0, a - 5), Math.max(0, b - 5), Math.min(MAP_W, c + 5), Math.min(MAP_H, d + 5)], area = b => (b[2] - b[0]) * (b[3] - b[1]); if (area(u) < list.reduce((a, b) => a + area(b), 0) * 1.5) compose(...grow(u)); else for (const b of list) compose(...grow(b)); }
    later();
  }
  function later(wait = 220) { clearTimeout(late); late = setTimeout(finish, wait); }
  function finish() { // what takes longer waits until the hand rests: grass, water, paths, supply, the check, keeping
    if (!forging()) return;
    if (act2 && act2.kind !== 'pan') return later();
    clearTimeout(late); late = 0;
    useTarget(field); map.tufts = growTufts(); scene = null;
    openGround(); mapCells(); prepareNav(); prepareSectors();
    faults = forge.check();
    const stuck = faults.some(f => f.level === 2);
    if (stuck) bad.add(home.id); else bad.delete(home.id);
    plan.name = forge.tidyName($('forgename').value);
    Object.assign(home, forge.copy(plan));
    if (!store() && fresh2) { fresh2 = false; hint('이 브라우저에 저장하지 못했습니다. 나가기 전에 코드로 옮겨 두세요', true); }
    buttons();
  }
  function buttons() {
    $('forgeundo').disabled = !past.length; $('forgeredo').disabled = !ahead.length; $('forgetwin').setAttribute('aria-pressed', paired);
    const n = faults.filter(f => f.level === 2).length, m = faults.length - n, b = $('forgecheck');
    b.className = n ? 'stop' : m ? 'mind' : 'fine'; b.lastElementChild.textContent = n ? `고칠 곳 ${n}` : m ? `참고 ${m}` : '이상 없음';
    $('forgefight').disabled = !!n;
    if (!$('forgelist').hidden) listFaults();
  }
  function listFaults() {
    const box = $('forgelist'); box.textContent = '';
    if (!faults.length) { const p = document.createElement('p'); p.textContent = '고칠 곳이 없습니다. 바로 싸울 수 있습니다.'; box.append(p); }
    for (const f of [...faults].sort((a, b) => b.level - a.level)) { const b = document.createElement('button'); b.type = 'button'; b.className = f.level === 2 ? 'stop' : 'mind'; b.textContent = f.text; b.addEventListener('click', () => look(f.at)); box.append(b); }
  }
  const look = ([x, y]) => { const p = project(x, y, 0); cam.x = p.sx; cam.y = p.sy; hold(); };

  /* ---------- changing the plan ---------- */
  function change(f) { // one step that can be undone
    const before = text(); f(); if (plan.hills) plan.hills = forgeHill.settle(plan);
    if (text() === before) return false;
    past.push(before); if (past.length > OLD) past.shift(); ahead = [];
    sync(); buttons(); return true;
  }
  function step2(from, to) { if (!from.length || act2) return; to.push(text()); const name = plan.name; replace(textual(from.pop())); plan.name = name; choose2(null); sync(); tools(); buttons(); }
  const replace = p => Object.assign(plan, p); // the battlefield holds on to this very object
  const others = keys => plan.items.filter(it => !keys.includes(keyOf(it)));
  const pairOf = it => paired ? [it, forge.twin(it)].filter((a, k, l) => !k || keyOf(a) !== keyOf(l[0])) : [it];
  const gap = ([a, b, c, d], [e, f, g, h]) => Math.max(a - g, e - c, b - h, f - d); // below 0: they overlap
  function whyNot2(list, rest) { // may these new items stand here, next to the rest?
    if (rest.length + list.length > FORGE.most) return `물건은 ${FORGE.most}개까지 놓습니다`;
    if (list[0][0] === 'trench' && rest.filter(it => it[0] === 'trench').length + list.length > FORGE.mostTrenches) return '참호가 너무 많습니다';
    for (const it of list) {
      const T = FORGE.things[it[0]], r = forge.rectOf(it), ends = T.line ? [[it[1], it[2]], [it[3], it[4]]] : [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]], mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
      if (ends.some(([x, y]) => edgeOf(x, y) > .94)) return '전장 밖입니다';
      if (!T.wet && [...ends, mid].some(([x, y]) => '~fb'.includes(chart.soil(x, y)))) return '물이나 다리 위에는 놓을 수 없습니다';
      if (!T.solid && !T.wet && it[0] !== 'tree') continue;
      if (plan.points.some(([x, y]) => gap([x, y, x, y], r) < (T.solid ? 1.2 : .6))) return '깃발에 너무 가깝습니다';
      if (T.solid && [...rest, ...list.filter(o => o !== it)].some(o => FORGE.things[o[0]].solid && gap(forge.rectOf(o), r) < .3)) return '다른 건물과 겹칩니다';
    }
    return '';
  }
  function place(it) {
    let list = pairOf(it), why = whyNot2(list, plan.items);
    if (why === '다른 건물과 겹칩니다' && list.length > 1 && !whyNot2([it], plan.items)) why = '반대편 짝과 겹칩니다. 가운데에서 떨어뜨리거나 대칭을 끄세요';
    if (why) { hint(why, true); return; }
    const have = new Set(plan.items.map(keyOf)); list = list.filter(o => !have.has(keyOf(o)));
    change(() => { plan.items = [...plan.items, ...list]; }); hear('ack');
  }
  function swap(it, next) { // move or turn an item, with its twin
    const old = pairOf(it).map(keyOf), list = pairOf(next), rest = others(old), why = whyNot2(list, rest);
    if (why) { hint(why, true); return false; }
    change(() => { plan.items = [...rest, ...list]; }); choose2({ item: next }); return true;
  }
  function erase(it) { const gone = pairOf(it).map(keyOf); plan.items = others(gone); }
  const snap = (v, by = .5) => Math.round(v / by) * by, inField = v => clamp(v, -35, 35);
  function itemAt([x, y], [a, b]) { // the thing being held over: a line from where the finger came down, or one piece
    const kind = kindNow(), T = FORGE.things[kind];
    if (!T.line) return [kind, snap(inField(x)), snap(inField(y)), T.fixed ? 0 : turn];
    let x0 = snap(inField(a)), y0 = snap(inField(b)), x1 = snap(inField(x)), y1 = snap(inField(y));
    if (Math.hypot(x1 - x0, y1 - y0) < 1.5) { [x0, x1, y0, y1] = turn ? [x0, x0, y0 - 2, y0 + 2] : [x0 - 2, x0 + 2, y0, y0]; } // only pressed: a short piece
    else if (T.line === 'axis') { if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) y1 = y0; else x1 = x0; }
    return [kind, x0, y0, x1, y1];
  }
  function daub([x, y], [a, b]) { // from the last spot to this one
    const N = FORGE.side, W = FORGE.wide, R = BRUSHES[brush][1], steps = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / .7)), cells = [...plan.cells];
    const dab = (i, j) => { if (i >= 0 && j >= 0 && i < N && j < N) { cells[j * N + i] = soil; if (paired) cells[(N - 1 - j) * N + N - 1 - i] = soil; } };
    for (let k = 0; k <= steps; k++) {
      const px = lerp(a, x, k / steps), py = lerp(b, y, k / steps); dab(...forge.placeOf(px, py));
      for (let j = 0; j < N; j++) { const cy = (j + .5 - N / 2) * W; if (Math.abs(cy - py) > R) continue; for (let i = 0; i < N; i++) { const cx = (i + .5 - N / 2) * W; if (Math.hypot(cx - px, cy - py) < R) dab(i, j); } }
    }
    const next = cells.join('');
    if (next !== plan.cells) { plan.cells = next; sync(); }
  }
  function heap([x, y], [a, b]) { // from the last spot to this one: the cells under the brush get the chosen height
    const N = FORGE.side, W = FORGE.wide, R = Math.max(1.1, BRUSHES[brush][1] * 1.3), steps = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / 1.2)), cells = new Set();
    for (let k = 0; k <= steps; k++) for (const s of paired ? [1, -1] : [1]) {
      const px = lerp(a, x, k / steps) * s, py = lerp(b, y, k / steps) * s;
      for (let n = 0; n < N * N; n++) if (Math.hypot((n % N + .5 - N / 2) * W - px, ((n / N | 0) + .5 - N / 2) * W - py) < R) cells.add(n);
    }
    const next = forgeHill.raise(plan, cells, FORGE.hill.heights[rise2][1]);
    if (next === plan.hills) return;
    plan.hills = next;
    const now = performance.now(); // the lines of equal height follow the finger, the picture as often as this machine manages
    if (now - heaped > pace) { sync(); heaped = performance.now(); pace = heaped - now > 300 ? Infinity : (heaped - now) * 4; } // too slow for that: only when the finger lifts
  }
  let heaped = 0, pace = 0;
  function heapSpot(e, table) { // where the new hilltop will be seen under the pointer; on ground that is higher already, that ground as it was when the stroke began, or the brush would run away from the finger
    const [vx, vy] = toView(e), g = unproject(vx + camLeft(), vy + camTop()), top = FORGE.hill.heights[rise2][1] * FORGE.hill.step, h = Math.max(top, table ? hitGround(table, FORGE.hill.top * FORGE.hill.step + .05, g.x, g.y)[2] : 0);
    return [clamp(g.x + h * forgeHill.CLIMB, -36, 36), clamp(g.y + h * forgeHill.CLIMB, -36, 36)];
  }
  const heightNow = () => chart.lift ? heightsOf(chart) : null;
  function drown() { // what now stands in water goes away
    const rest = plan.items.filter(it => { const r = forge.rectOf(it); return FORGE.things[it[0]].wet || !'~fb'.includes(chart.soil((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)); });
    if (rest.length < plan.items.length) { plan.items = rest; sync(); }
  }

  /* ---------- what lies under the pointer ---------- */
  const reach = () => body.classList.contains('touch') ? 26 / scale : 9;
  function pointUnder([vx, vy]) {
    let best = -1, near = reach() + 5;
    plan.points.forEach(([x, y], k) => { const p = project(x, y, 0), dx = Math.abs(p.sx - camLeft() - vx), up = p.sy - camTop() - vy, d = dx + Math.max(0, up - 52, -up - 4); if (d < near) { near = d; best = k; } });
    return best;
  }
  function itemUnder([vx, vy]) {
    const ix = Math.round(vx + camLeft()), iy = Math.round(vy + camTop()), at = iy * MAP_W + ix, g = unproject(ix, iy);
    let best = null, top = -1e9;
    for (const { it, things: own } of shown.items.values()) {
      for (const t of own) { const b = t.box; if (ix < b[0] || ix >= b[2] || iy < b[1] || iy >= b[3]) continue; const p = pictureOf(t), k = p.i.indexOf(at); if (k >= 0 && p.d[k] > top) { top = p.d[k]; best = it; } }
      if (it[0] === 'tree') { const q = project(it[1], it[2], 3.6); if (Math.hypot(q.sx - ix, (q.sy - iy) * .8) < 20 && q.d > top) { top = q.d; best = it; } }
    }
    if (best) return best;
    let near = body.classList.contains('touch') ? 2.2 : 1.3;
    for (const { it } of shown.items.values()) { // low and flat ones: by the ground
      const [, a, b, c, d] = it, line = forge.isLine(it), t = line ? clamp(((g.x - a) * (c - a) + (g.y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1) : 0, far = line ? Math.hypot(g.x - lerp(a, c, t), g.y - lerp(b, d, t)) : Math.hypot(g.x - a, g.y - b);
      if (far < near) { near = far; best = it; }
    }
    return best;
  }
  function choose2(w) { // {item} or {point}
    picked2 = w; const box = $('forgepick'); box.hidden = !w;
    if (!w) return;
    const T = w.item && FORGE.things[w.item[0]];
    box.firstElementChild.textContent = T ? T.name : chart.points[w.point].name; box.querySelector('[data-do=turn]').hidden = !T || !!T.fixed; box.querySelector('[data-do=drop]').hidden = !T;
  }
  function turnPicked() {
    if (!picked2?.item) { turn = 1 - turn; usual(); return; }
    const it = picked2.item, T = FORGE.things[it[0]];
    if (T.fixed) return;
    if (T.line) { const [k, a, b, c, d] = it, mx = (a + c) / 2, my = (b + d) / 2, r = v => Math.round(v * 10) / 10; swap(it, [k, r(mx - (b - my)), r(my + (a - mx)), r(mx - (d - my)), r(my + (c - mx))]); } else swap(it, [it[0], it[1], it[2], it[3] ? 0 : 1]);
  }
  function dropPicked() { const it = picked2?.item; if (it) { choose2(null); change(() => erase(it)); } }
  const shifted = (it, dx, dy) => forge.isLine(it) ? [it[0], ...it.slice(1).map((v, k) => Math.round((v + (k % 2 ? dy : dx)) * 10) / 10)] : [it[0], snap(inField(it[1] + dx)), snap(inField(it[2] + dy)), it[3]];
  function movePoint(k, x, y) { plan.points[k] = [x, y]; if (paired && k !== 5) plan.points[10 - k] = [-x + 0, -y + 0]; chart.refresh(); layOut(chart); }

  /* ---------- fingers and mouse ---------- */
  const spot = e => { const v = toView(e), w = toWorld(v); return { v, w: [w.x, w.y] }; };
  function cancel() { // call off what is being done, as if it had never begun
    const a = act2; act2 = null; over = null;
    if (a?.before && a.before !== text()) { replace(textual(a.before)); sync(); }
  }
  const grip2 = () => { const [a, b] = [...touches.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, wide: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
  function begun(e) {
    $('forgelist').hidden = true; $('forgecheck').setAttribute('aria-expanded', 'false');
    if (document.activeElement === $('forgename')) $('forgename').blur();
    if (e.pointerType === 'touch') { usesTouch(); touches.set(e.pointerId, [e.clientX, e.clientY]); }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already let go */ }
    if (touches.size === 2) { cancel(); act2 = { kind: 'pinch', ...grip2() }; return; }
    if (act2 || touches.size > 2) return;
    const { v, w } = spot(e), pan = { kind: 'pan', id: e.pointerId, last: [e.clientX, e.clientY], moved: false };
    if (e.button) { act2 = pan; return; }
    if (tab === 'soil') { act2 = { kind: 'soil', id: e.pointerId, before: text(), last: w }; daub(w, w); return; }
    if (tab === 'hill') { const table = heightNow(), at = heapSpot(e, table); act2 = { kind: 'hill', id: e.pointerId, before: text(), last: at, table }; heaped = performance.now(); pace = Math.max(pace, 250); heap(at, at); over = { brush: at }; return; }
    if (tab === 'erase') { act2 = { kind: 'erase', id: e.pointerId, before: text() }; rub(v); return; }
    if (kindNow()) { act2 = { kind: 'put', id: e.pointerId, from: w }; over = { list: pairOf(itemAt(w, w)) }; return; }
    if (tab === 'rules') { act2 = pan; return; }
    const k = pointUnder(v);
    if (k >= 0) { choose2({ point: k }); act2 = { kind: 'point', id: e.pointerId, before: text(), k, off: [plan.points[k][0] - w[0], plan.points[k][1] - w[1]] }; return; }
    const it = tab === 'hand' && itemUnder(v);
    if (it) { choose2({ item: it }); act2 = { kind: 'item', id: e.pointerId, it, from: w }; return; }
    act2 = { ...pan, empty: true };
  }
  function rub(v) { const it = itemUnder(v); if (it) { erase(it); sync(); } }
  function moved2(e) {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    const a = act2;
    if (!a) { if (e.pointerType !== 'touch' && kindNow()) { const { w } = spot(e); over = { list: pairOf(itemAt(w, w)) }; } else if (e.pointerType !== 'touch' && tab === 'soil') over = { brush: spot(e).w }; else if (e.pointerType !== 'touch' && tab === 'hill') over = { brush: heapSpot(e, heightNow()) }; else over = null; return; }
    if (a.kind === 'pinch') {
      if (touches.size < 2) return;
      const g = grip2(), way = stretched(g.wide / a.wide);
      cam.x -= (g.x - a.x) / scale; cam.y -= (g.y - a.y) / scale; hold(); a.x = g.x; a.y = g.y;
      if (way) { zoomAt(way, g.x, g.y); a.wide = g.wide; }
      return;
    }
    if (a.id !== e.pointerId) return;
    if (a.kind === 'pan') { cam.x -= (e.clientX - a.last[0]) / scale; cam.y -= (e.clientY - a.last[1]) / scale; if (Math.hypot(e.clientX - a.last[0], e.clientY - a.last[1]) > 1) a.moved = true; a.last = [e.clientX, e.clientY]; hold(); return; }
    const { v, w } = spot(e);
    if (a.kind === 'soil') { daub(w, a.last); a.last = w; over = { brush: w }; }
    else if (a.kind === 'hill') { const at = heapSpot(e, a.table); if (Math.hypot(at[0] - a.last[0], at[1] - a.last[1]) > .7) { heap(at, a.last); a.last = at; } over = { brush: at }; }
    else if (a.kind === 'erase') rub(v);
    else if (a.kind === 'put') over = { list: pairOf(itemAt(w, a.from)) };
    else if (a.kind === 'point') { movePoint(a.k, snap(clamp(w[0] + a.off[0], -34, 34)), snap(clamp(w[1] + a.off[1], -34, 34))); }
    else if (a.kind === 'item') { const next = shifted(a.it, snap(w[0] - a.from[0]), snap(w[1] - a.from[1])); a.next = keyOf(next) === keyOf(a.it) ? null : next; over = a.next ? { list: pairOf(a.next), rest: others(pairOf(a.it).map(keyOf)) } : null; }
  }
  function ended(e, off) {
    const last = touches.delete(e.pointerId) && !touches.size, a = act2;
    if (!a) return;
    if (a.kind === 'pinch') { if (last || !touches.size) act2 = null; return; }
    if (a.id !== e.pointerId) return;
    if (off) return cancel();
    act2 = null; const was = over; over = null;
    if (a.kind === 'pan') { if (a.empty && !a.moved) choose2(null); return; }
    if (a.kind === 'put') return place(was?.list[0] || itemAt(a.from, a.from));
    if (a.kind === 'item') { if (a.next) swap(a.it, a.next); return; }
    if (a.kind === 'soil') drown();
    if (a.kind === 'hill') sync();
    if (plan.hills && (a.kind === 'soil' || a.kind === 'point')) { plan.hills = forgeHill.settle(plan); sync(); }
    if (a.before !== text()) { past.push(a.before); if (past.length > OLD) past.shift(); ahead = []; if (a.kind === 'point') { sync(); choose2({ point: a.k }); } later(); buttons(); }
  }
  const early = (type, f) => addEventListener(type, e => { if (forging() && e.target === canvas) { e.stopImmediatePropagation(); e.preventDefault(); f(e); } }, { capture: true, passive: false });
  early('pointerdown', begun); early('pointermove', moved2); early('pointerup', e => ended(e)); early('pointercancel', e => ended(e, true));
  early('pointerleave', () => { if (!act2) over = null; });
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'radio' && e.target.type !== 'range') { // letters typed into a name are not orders
      if (e.code === 'Escape' || (e.code === 'Enter' && e.target.id === 'forgename')) e.target.blur();
      if (e.code !== 'Escape' || forging() || pages.now() === 'forge') e.stopImmediatePropagation(); // Escape still leaves the other pages
      return;
    }
    if (!forging()) return;
    const n = /^Digit([1-8])$/.exec(e.code), mod = e.metaKey || e.ctrlKey;
    if (mod && (e.code === 'KeyZ' || e.code === 'KeyY')) e.shiftKey || e.code === 'KeyY' ? step2(ahead, past) : step2(past, ahead);
    else if (mod || e.altKey) return;
    else if (KEYS[e.code]) return; // the view, see controls.js
    else if (e.code === 'KeyR') turnPicked();
    else if (e.code === 'Delete' || e.code === 'Backspace') dropPicked();
    else if (e.code === 'Escape') { if (act2) cancel(); else if (picked2) choose2(null); else if (tab !== 'hand') { tab = 'hand'; tools(); } }
    else if (e.code === 'BracketLeft' || e.code === 'BracketRight') { brush = clamp(brush + (e.code === 'BracketLeft' ? -1 : 1), 0, 2); tools(); }
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomMiddle(1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomMiddle(-1);
    else if (n) { tab = TABS[n[1] - 1][0]; tools(); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  /* ---------- the bars ---------- */
  const faces = new Map(); // small pictures of the things, made once for each look
  function face(c, kind) {
    const key = plan.look + kind;
    if (!faces.has(key)) {
      const T = FORGE.things[kind], it = T.line ? [kind, -2, 0, 2, 0] : [kind, 0, 0, 0], a = things.length, b = TREES.length, out = document.createElement('canvas');
      let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; const dots = new Map(), put = (n, color, d) => { const o = dots.get(n); if (o && o[1] >= d) return; dots.set(n, [color, d]); const x = n % MAP_W, y = n / MAP_W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
      if (T.ground) { // only a mark on the ground: draw the ground itself
        const p = forge.chart({ ...forge.fresh('', plan.look), items: [it] }), keptKinds = kinds; kinds = new Uint8Array(MAP_W * MAP_H);
        for (let y = MAP_OY - 16; y < MAP_OY + 16; y++) for (let x = MAP_OX - 24; x < MAP_OX + 24; x++) { const g = unproject(x + .5, y + .5); put(y * MAP_W + x, p.ground(g.x, g.y, x, y, y * MAP_W + x), 0); }
        kinds = keptKinds;
      } else {
        const now = lifted; lifted = null; // on level ground, whatever the battlefield looks like
        forge.put(it, plan.look);
        for (const t of things.splice(a)) { const p = pictureOf(t, 0); p.i.forEach((n, k) => put(n, p.c[k], p.d[k])); }
        lifted = now;
        for (const t of TREES.splice(b)) { const f = treeKinds[t.kind].frames[0]; for (let k = 0; k < f.n; k++) put((MAP_OY + f.y[k]) * MAP_W + MAP_OX + f.x[k], f.c[k], 1e3 + f.d[k]); }
      }
      out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; const g = out.getContext('2d'), img = g.createImageData(out.width, out.height), px = new Uint32Array(img.data.buffer);
      for (const [n, [color]] of dots) px[((n / MAP_W | 0) - y0) * out.width + n % MAP_W - x0] = color;
      g.putImageData(img, 0, 0); faces.set(key, out);
    }
    const f = faces.get(key); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0);
  }
  function swatch(c, letter) {
    const p = forge.chart({ ...forge.fresh('', plan.look), cells: letter.repeat(FORGE.side ** 2) }), w = c.width = 36, h = c.height = 20, img = new ImageData(w, h), px = new Uint32Array(img.data.buffer), kept = kinds;
    kinds = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = unproject(MAP_OX + x - 18, MAP_OY + y - 10); px[y * w + x] = p.ground(g.x, g.y, x, y, y * w + x); }
    kinds = kept; c.getContext('2d').putImageData(img, 0, 0);
  }
  function mound(c, height) { // a small sign: as many steps as the hill is high
    const p = forge.chart(forge.fresh('', plan.look)), w = c.width = 40, h = c.height = 24, img = new ImageData(w, h), px = new Uint32Array(img.data.buffer), kept = kinds, steps = height / 6;
    kinds = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const g = unproject(MAP_OX + x - 20, MAP_OY + y - 12), color = p.ground(g.x, g.y, x, y, y * w + x);
      let shade = 1;
      for (let n = 1; n <= steps; n++) { const R = 18 - n * 4 + (3 - steps) * 2, u = (x - 19.5) / R, v = y - 17 + n * 4, top = u * u + (v / R * 2) ** 2 < 1; if (top) shade = 1 + n * .12; else if (Math.abs(u) < 1 && v > 0 && v < Math.sqrt(1 - u * u) * R / 2 + 4) shade = u < -.2 ? .8 : u < .4 ? .6 : .45; }
      px[y * w + x] = rgb((color & 255) * shade, (color >> 8 & 255) * shade, (color >> 16 & 255) * shade);
    }
    kinds = kept; c.getContext('2d').putImageData(img, 0, 0);
  }
  const RING_TONES = [rgb(168, 214, 240), rgb(250, 246, 226), rgb(255, 170, 84)];
  let rings = [], ringsOf = null;
  function contours(left, top) { // lines of equal height, while hills are being drawn: one for each step of the heights to choose from
    const key = plan.hills + (plan.hills === shown.hills);
    if (!plan.hills) return;
    if (ringsOf !== key) {
      ringsOf = key; rings = [];
      const { lift } = forgeHill.shape(plan.hills), high = new Float32Array(NAV * NAV).map((_, c) => lift(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL)), level = c => (high[c] + .1) / 1.2 | 0, over = (x, y, c) => Math.max(0, high[c] - (lifted ? lifted(x, y) : 0)); // over: while a stroke goes on, the ground in the picture may lag behind
      for (let j = 1; j < NAV; j++) for (let i = 1; i < NAV; i++) { const c = j * NAV + i, n = level(c), x = NAV0 + i * CELL, y = NAV0 + j * CELL; if (n !== level(c - 1)) rings.push([x, y + CELL / 2, Math.max(n, level(c - 1)), over(x, y + CELL / 2, c)]); if (n !== level(c - NAV)) rings.push([x + CELL / 2, y, Math.max(n, level(c - NAV)), over(x + CELL / 2, y, c)]); }
    }
    for (const [x, y, n, z] of rings) mark(x, y, RING_TONES[Math.min(n, 3) - 1], left, top, z);
  }
  function tools() { // the row above the tabs
    const box = $('forgeset'), row = html => { box.innerHTML = html; }, key = `${tab}/${plan.look}`;
    for (const b of $('forgetabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    if (tab !== 'hand' && tab !== 'points') choose2(null);
    box.dataset.tab = tab; over = null;
    if (tab === 'soil') {
      if (plan.look === 'winter' && soil === 'f') soil = '~';
      row(`<div class="chips">${Object.entries(FORGE.soil).filter(([k]) => !(plan.look === 'winter' && k === 'f')).map(([k, name]) => `<button type="button" data-soil="${k}" aria-pressed="${k === soil}"><canvas aria-hidden="true"></canvas>${plan.look === 'winter' && k === '~' ? '얼음' : name}</button>`).join('')}</div><div class="sizes" role="group" aria-label="붓 굵기">${BRUSHES.map(([name], k) => `<button type="button" data-brush="${k}" aria-pressed="${k === brush}">${name}</button>`).join('')}</div>`);
      box.querySelectorAll('[data-soil]').forEach(b => swatch(b.firstChild, b.dataset.soil));
    } else if (tab === 'hill') {
      row(`<div class="chips">${Object.entries(FORGE.hill.heights).map(([k, [name]]) => `<button type="button" data-rise="${k}" aria-pressed="${k === rise2}"><canvas aria-hidden="true"></canvas>${name}</button>`).join('')}</div><div class="sizes" role="group" aria-label="붓 굵기">${BRUSHES.map(([name], k) => `<button type="button" data-brush="${k}" aria-pressed="${k === brush}">${name}</button>`).join('')}</div>`);
      box.querySelectorAll('[data-rise]').forEach(b => mound(b.firstChild, FORGE.hill.heights[b.dataset.rise][1]));
    } else if (KINDS[tab]) {
      row(`<div class="chips">${KINDS[tab].map(k => `<button type="button" data-kind="${k}" aria-pressed="${k === kindNow()}"><canvas aria-hidden="true"></canvas>${FORGE.things[k].name}</button>`).join('')}</div><button type="button" data-do="turn">돌리기</button>`);
      box.querySelectorAll('[data-kind]').forEach(b => face(b.firstChild, b.dataset.kind));
    } else if (tab === 'points') row(`<div class="chips">${chart.points.map((p, k) => `<button type="button" data-point="${k}"><i data-kind-of="${p.kind}"></i>${p.name}</button>`).join('')}</div>`);
    else if (tab === 'rules') row(`<div class="chips">${LOOK_NAMES.map(([k, name]) => `<button type="button" data-look="${k}" aria-pressed="${k === plan.look}">${name}</button>`).join('')}</div><div class="chips">${Object.entries(FORGE.rules).map(([k, [name, about]]) => `<button type="button" data-rule="${k}" aria-pressed="${plan.rules.includes(k)}" title="${about}">${name}</button>`).join('')}</div>`);
    else row('');
    if (key !== tools.key) { tools.key = key; box.scrollLeft = 0; }
    usual();
  }
  $('forgetabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; tools(); b.blur(); } });
  $('forgeset').addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (!b) return;
    if (d.soil) soil = d.soil; else if (d.rise) rise2 = d.rise; else if (d.brush) brush = +d.brush; else if (d.kind) kinds2[tab] = d.kind;
    else if (d.do) { turnPicked(); return hint(turn ? '세로로 놓습니다' : '가로로 놓습니다'); }
    else if (d.point) { choose2({ point: +d.point }); look(plan.points[d.point]); return; }
    else if (d.look) { change(() => { plan.look = d.look; }); return tools(); }
    else if (d.rule) { change(() => { plan.rules = plan.rules.includes(d.rule) ? plan.rules.filter(r => r !== d.rule) : [...plan.rules, d.rule]; }); tools(); return hint(plan.rules.includes(d.rule) ? FORGE.rules[d.rule][1] : `${FORGE.rules[d.rule][0]} 규칙을 껐습니다`); }
    for (const o of box2(b)) o.setAttribute('aria-pressed', o === b);
    usual(); b.blur();
  });
  const box2 = b => b.parentNode.children;
  $('forgepick').addEventListener('click', e => { const d = e.target.closest('button')?.dataset.do; if (d === 'turn') turnPicked(); else if (d === 'drop') dropPicked(); });
  $('forgezoom').children[0].addEventListener('click', () => zoomMiddle(1)); $('forgezoom').children[1].addEventListener('click', () => zoomMiddle(-1));
  $('forgeundo').addEventListener('click', () => step2(past, ahead)); $('forgeredo').addEventListener('click', () => step2(ahead, past));
  $('forgetwin').addEventListener('click', () => { paired = !paired; buttons(); hint(paired ? '이제부터 반대편에도 똑같이 놓입니다' : '대칭을 껐습니다. 한쪽만 바뀝니다'); });
  $('forgecheck').addEventListener('click', () => { const l = $('forgelist'); if (late) finish(); l.hidden = !l.hidden; $('forgecheck').setAttribute('aria-expanded', !l.hidden); if (!l.hidden) listFaults(); });
  $('forgename').addEventListener('input', () => later(500));
  $('forgeback').addEventListener('click', () => leave(false)); $('forgefight').addEventListener('click', () => leave(true));
  function leave(battleNext) {
    cancel(); finish();
    const id = home.id;
    if (battleNext && bad.has(id)) { $('forgelist').hidden = true; $('forgecheck').click(); return; }
    clearTimeout(late); plan = shown = null; choose2(null); touches.clear(); $('forgelist').hidden = true;
    body.classList.remove('forging'); $('forge').hidden = true;
    enter(); shelf(); $('panel').hidden = false;
    queueMicrotask(() => { // after ui.js has noticed the panel
      if (battleNext) { fresh = true; newBattle(); fight(id); } else { pages.show('forge'); settle(id); }
    });
  }
  new ResizeObserver(() => { if (forging()) { fit(); hold(); } }).observe($('forgebox')); new ResizeObserver(() => { if (forging()) { fit(); hold(); } }).observe($('forgetop'));
  addEventListener('pagehide', () => { if (forging() && late) finish(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && forging() && late && !act2) finish(); });

  /* ---------- signs on the field ---------- */
  const mark = (x, y, color, left, top, z = 0) => { const p = project(x, y, z), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top; flat(sx, sy + 1, 2, 1, INK); flat(sx, sy, 2, 1, color); };
  function frameOf2([x0, y0, x1, y1], color, left, top, more = .3) {
    const a = x0 - more, b = y0 - more, c = x1 + more, d = y1 + more;
    for (let x = a; x <= c; x += .3) { mark(x, b, color, left, top); mark(x, d, color, left, top); } for (let y = b; y <= d; y += .3) { mark(a, y, color, left, top); mark(c, y, color, left, top); }
  }
  function outline(it, color, left, top) {
    if (FORGE.things[it[0]].line === 'free') { const [, a, b, c, d] = it, n = Math.ceil(Math.hypot(c - a, d - b) / .3) || 1, u = -(d - b) / n * 1.6, v = (c - a) / n * 1.6; for (let k = 0; k <= n; k++) for (const s of [-1, 1]) mark(lerp(a, c, k / n) + u * s, lerp(b, d, k / n) + v * s, color, left, top); } else frameOf2(forge.rectOf(it), color, left, top);
  }
  const plainLesson = drawLesson;
  drawLesson = (left, top) => {
    if (!forging()) return plainLesson(left, top);
    if (tab === 'hill') contours(left, top);
    if (tab === 'points') chart.points.forEach((p, k) => { for (const n of p.links) if (n > k) { const q = chart.points[n], m = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 1.1); for (let i = 3; i < m - 2; i++) mark(lerp(p.x, q.x, i / m), lerp(p.y, q.y, i / m), WHITE, left, top); } });
    for (const f of faults) if (f.level === 2) for (let a = 0; a < 6.283; a += .08) mark(f.at[0] + Math.cos(a) * 3, f.at[1] + Math.sin(a) * 3, RED, left, top);
    if (picked2?.item && !over) for (const it of pairOf(picked2.item)) outline(it, YELLOW, left, top);
    if (picked2?.point >= 0) { const [x, y] = plan.points[picked2.point]; for (let a = 0; a < 6.283; a += .06) mark(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, YELLOW, left, top); }
    if (over?.list) { const color = whyNot2(over.list, over.rest || plan.items) ? RED : YELLOW; for (const it of over.list) outline(it, color, left, top); }
    if (over?.brush && tab === 'hill') for (const s of paired ? [1, -1] : [1]) { // a ring where the top will be
      const R = Math.max(1.1, BRUSHES[brush][1] * 1.3), top = FORGE.hill.heights[rise2][1] * FORGE.hill.step;
      for (let a = 0; a < 6.283; a += .3 / R) { const x = over.brush[0] * s + Math.cos(a) * R, y = over.brush[1] * s + Math.sin(a) * R; mark(x, y, YELLOW, left, top, Math.max(0, top - (lifted ? lifted(x, y) : 0))); }
    } else if (over?.brush) for (const s of paired ? [1, -1] : [1]) { const R = Math.max(.9, BRUSHES[brush][1]); for (let a = 0; a < 6.283; a += .3 / R) mark(over.brush[0] * s + Math.cos(a) * R, over.brush[1] * s + Math.sin(a) * R, YELLOW, left, top); }
  };

  enter();
  addEventListener('battlefieldready', () => { shelf(); });
  $('mymaps').addEventListener('click', () => { note(''); shelf(); });
  return { forSave, get plans() { return plans; }, get plan() { return plan; }, get faults() { return faults; }, open: id => open(plans.find(p => p.id === id)) };
})();
