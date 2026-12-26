// The map editor: the drawing screen, changing the plan, and what lies under the pointer. The shelf is in editor.js.
'use strict';
{
  Object.assign(editing, { usual, open, sync, later, finish, buttons, listFaults, change, step2, whyNot2, place, swap, erase, itemAt, daub, heap, heapSpot, drown, pointUnder, itemUnder, choose2, turnPicked, dropPicked, movePoint });
  /* ---------- the drawing screen ---------- */
  const TABS = [['hand', '고르기', 'hand'], ['soil', '땅', 'brush'], ['hill', '언덕', 'hill'], ['build', '건물', 'house'], ['cover', '엄폐', 'bags'], ['points', '거점', 'flag'], ['rules', '규칙', 'book'], ['erase', '지우개', 'erase']]; editing.TABS = TABS;
  const KINDS = { build: ['house', 'manor', 'church', 'ruin', 'tent'], cover: ['tree', 'rock', 'wall', 'bags', 'hedge', 'fence', 'crate', 'hay', 'wire', 'trench', 'crater'] }; editing.KINDS = KINDS;
  const BRUSHES = [['가늘게', .8], ['보통', 1.9], ['굵게', 3.4]]; editing.BRUSHES = BRUSHES;
  const HINTS = {
    hill: ['높이를 고른 뒤 땅을 끌어 칠합니다. 비탈은 자동으로 완만해집니다. 오른쪽 버튼으로 끌면 화면이 움직입니다', '높이를 고른 뒤 땅을 끌어 칠합니다. 비탈은 자동으로 완만해집니다'],
    hand: ['물건이나 깃발을 끌어 옮깁니다. 빈 땅을 끌면 화면이 움직입니다', '물건이나 깃발을 끌어 옮깁니다. 두 손가락으로 화면을 움직이고 크기를 바꿉니다'], soil: ['칠할 땅을 고른 뒤 끌어서 칠합니다. 오른쪽 버튼으로 끌면 화면이 움직입니다', '칠할 땅을 고른 뒤 끌어서 칠합니다. 화면은 두 손가락으로 움직입니다'],
    one: ['누른 곳에 놓습니다. R로 돌립니다', '손가락을 대고 자리를 맞춘 뒤 떼면 놓입니다'], line: ['끌어서 길이를 정합니다', '끌어서 길이를 정합니다'], points: ['깃발을 끌어 옮깁니다. 점선은 보급이 이어지는 길입니다', '깃발을 끌어 옮깁니다. 점선은 보급이 이어지는 길입니다'], rules: ['이 지도에서만 통하는 규칙과 분위기를 고릅니다', '이 지도에서만 통하는 규칙과 분위기를 고릅니다'], erase: ['지울 물건을 누르거나 문지릅니다', '지울 물건을 누르거나 문지릅니다'],
  };
  editing.body.insertAdjacentHTML('beforeend', `<div id="forge" hidden>
    <div id="forgetop"><button type="button" id="forgeback" data-icon="left" aria-label="내 지도로 돌아가기"><span>내 지도</span></button><input id="forgename" type="text" maxlength="${FORGE.title}" aria-label="지도 이름" autocomplete="off" spellcheck="false">
      <button type="button" id="forgeundo" data-icon="back" aria-label="되돌리기" title="되돌리기 (Ctrl+Z)"></button><button type="button" id="forgeredo" data-icon="redo" aria-label="다시 하기" title="다시 하기 (Ctrl+Shift+Z)"></button>
      <button type="button" id="forgetwin" data-icon="twin" aria-pressed="true" title="한쪽에 놓으면 반대편에도 똑같이 놓입니다"><span>대칭</span></button><button type="button" id="forgecheck" data-icon="flag" aria-expanded="false"><span></span></button><button type="button" id="forgefight" data-icon="swords"><span>싸우기</span></button></div>
    <div id="forgelist" hidden></div>
    <div id="forgezoom"><button type="button" aria-label="확대">+</button><button type="button" aria-label="축소">−</button></div>
    <div id="forgepick" hidden><b></b><button type="button" data-do="turn">돌리기</button><button type="button" data-do="drop">지우기</button></div>
    <div id="forgebox"><p id="forgesay" role="status"></p><div id="forgeset"></div><div id="forgetabs" role="group" aria-label="도구">${TABS.map(([k, name, icon]) => `<button type="button" data-tab="${k}" data-icon="${icon}">${name}</button>`).join('')}</div></div></div>`);

  editing.plan = null; editing.home = null; editing.shown = null; editing.tab = 'soil'; editing.soil = '~'; editing.rise2 = 'mid'; editing.brush = 1; let kinds2 = { build: 'house', cover: 'tree' }; editing.turn = 0; editing.paired = true; editing.kinds2 = kinds2;
  editing.past = []; editing.ahead = []; editing.picked2 = null; editing.act2 = null; editing.over = null; editing.late = 0; editing.faults = []; let fresh2 = false; let told = 0;
  const touches = new Map(), keyOf = it => it.join(), forging = () => !!editing.plan; editing.touches = touches; editing.keyOf = keyOf; editing.forging = forging;
  const kindNow = () => kinds2[editing.tab], text = () => JSON.stringify(editing.plan), textual = s => forge.clean(JSON.parse(s)); editing.kindNow = kindNow; editing.text = text; editing.textual = textual;
  const hint = (s, wrong) => { $('forgesay').textContent = s; $('forgesay').classList.toggle('wrong', !!wrong); clearTimeout(told); if (wrong) told = setTimeout(usual, 3200); }; editing.hint = hint;
  function usual() { const k = kindNow(), h = HINTS[k ? FORGE.things[k].line ? 'line' : 'one' : editing.tab]; hint(h[editing.body.classList.contains('touch') ? 1 : 0]); }

  function open(p) {
    editing.home = p; editing.plan = forge.copy(p); editing.past = []; editing.ahead = []; editing.picked2 = null; editing.act2 = null; editing.faults = []; fresh2 = true;
    editing.note(''); editing.body.classList.add('forging'); $('forge').hidden = false; $('forgename').value = editing.plan.name; $('panel').hidden = true;
    if (editing.tab === 'rules' || editing.tab === 'erase') editing.tab = 'soil';
    reload(); editing.tools(); buttons();
    const q = project(0, 0, 0); cam.x = q.sx; cam.y = q.sy; fit(); hold();
  }
  function reload() { // the whole battlefield anew
    loadMap(forge.chart(editing.plan));
    newBattle(); battle.draft = true; squads = []; men = []; picked.clear(); drop();
    for (const o of POINTS) if (o.kind !== 'base') { o.owner = NONE; o.hold = 0; }
    // which things belong to which item is only known when they are built one at a time
    things.length = 0; TREES.length = 0; editing.shown = { cells: editing.plan.cells, hills: editing.plan.hills, look: editing.plan.look, items: new Map() };
    for (const it of editing.plan.items) build(it);
    compose(); later(0);
  }
  function build(it) {
    const a = things.length, b = TREES.length;
    forge.put(it, editing.plan.look);
    for (let k = a; k < things.length; k++) pictureOf(things[k]);
    editing.shown.items.set(keyOf(it), { it, things: things.slice(a), trees: TREES.slice(b) });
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
    if (editing.plan.hills === editing.shown.hills) return false;
    const N = FORGE.side, a = forgeHill.read(editing.shown.hills), b = forgeHill.read(editing.plan.hills), at = v => (v - N / 2) * FORGE.wide, tops = Math.max(...a, ...b) * FORGE.hill.step;
    const halves = [[N, N, -1, -1], [N, N, -1, -1]]; // a stroke and its twin lie far apart: a box for each half of the field
    for (let k = 0; k < N * N; k++) if (a[k] !== b[k]) { const i = k % N, j = k / N | 0, q = halves[i - j > 0 ? 1 : 0]; q[0] = Math.min(q[0], i); q[1] = Math.min(q[1], j); q[2] = Math.max(q[2], i); q[3] = Math.max(q[3], j); }
    let rs = halves.filter(q => q[2] >= 0).map(q => [at(q[0]) - 2, at(q[1]) - 2, at(q[2] + 1) + 2, at(q[3] + 1) + 2]);
    if (rs.length > 1 && gap(...rs) < 0) rs = [rs[0].map((v, k) => k < 2 ? Math.min(v, rs[1][k]) : Math.max(v, rs[1][k]))];
    for (const [key, old] of editing.shown.items) {
      const o = forge.rectOf(old.it); o[2] += old.things.reduce((a, t) => Math.max(a, t.height), 5) * SHADOW_X; // its shadow lies on the slope, too
      if (rs.every(r => gap(o, r) >= 2)) continue;
      editing.shown.items.delete(key);
      for (const t of old.things) { boxes.push(t.box); things.splice(things.indexOf(t), 1); }
      for (const t of old.trees) TREES.splice(TREES.indexOf(t), 1);
    }
    editing.shown.hills = editing.plan.hills; chart.refresh(); layOut(chart); layGround();
    for (const r of rs) { const box = groundBox(...r, 0); box[1] = Math.max(0, box[1] - Math.ceil(tops * COS * S)); soilBoxes.push(box); }
    return true;
  }
  function sync() { // makes the battlefield show the plan, touching only what is different
    if (editing.plan.look !== editing.shown.look) return reload();
    const N = FORGE.side, soilBoxes = [], boxes = [], moved = reshape(boxes, soilBoxes), want = new Map(editing.plan.items.map(it => [keyOf(it), it]));
    if (!moved) { chart.refresh(); layOut(chart); }
    if (editing.plan.cells !== editing.shown.cells) {
      let i0 = N, j0 = N, i1 = -1, j1 = -1;
      for (let k = 0; k < N * N; k++) if (editing.plan.cells[k] !== editing.shown.cells[k]) { const i = k % N, j = k / N | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
      const at = v => (v - N / 2) * FORGE.wide;
      soilBoxes.push(groundBox(at(i0), at(j0), at(i1 + 1), at(j1 + 1), 3)); editing.shown.cells = editing.plan.cells;
    }
    for (const [key, old] of editing.shown.items) if (!want.has(key)) {
      editing.shown.items.delete(key);
      for (const t of old.things) { boxes.push(t.box); things.splice(things.indexOf(t), 1); }
      for (const t of old.trees) TREES.splice(TREES.indexOf(t), 1);
      if (FORGE.things[old.it[0]].ground) soilBoxes.push(groundBox(...forge.rectOf(old.it), 2.6));
    }
    for (const [key, it] of want) if (!editing.shown.items.has(key)) { build(it); boxes.push(...editing.shown.items.get(key).things.map(t => t.box)); if (FORGE.things[it[0]].ground) soilBoxes.push(groundBox(...forge.rectOf(it), 2.6)); }
    for (const b of soilBoxes) reground(b);
    const list = [...soilBoxes, ...boxes];
    if (list.length) { const u = list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), grow = ([a, b, c, d]) => [Math.max(0, a - 5), Math.max(0, b - 5), Math.min(MAP_W, c + 5), Math.min(MAP_H, d + 5)], area = b => (b[2] - b[0]) * (b[3] - b[1]); if (area(u) < list.reduce((a, b) => a + area(b), 0) * 1.5) compose(...grow(u)); else for (const b of list) compose(...grow(b)); }
    later();
  }
  function later(wait = 220) { clearTimeout(editing.late); editing.late = setTimeout(finish, wait); }
  function finish() { // what takes longer waits until the hand rests: grass, water, paths, supply, the check, keeping
    if (!forging()) return;
    if (editing.act2 && editing.act2.kind !== 'pan') return later();
    clearTimeout(editing.late); editing.late = 0;
    useTarget(field); map.tufts = growTufts(); scene = null;
    openGround(); mapCells(); prepareNav(); prepareSectors();
    editing.faults = forge.check();
    const stuck = editing.faults.some(f => f.level === 2);
    if (stuck) editing.bad.add(editing.home.id); else editing.bad.delete(editing.home.id);
    editing.plan.name = forge.tidyName($('forgename').value);
    Object.assign(editing.home, forge.copy(editing.plan));
    if (!editing.store() && fresh2) { fresh2 = false; hint('이 브라우저에 저장하지 못했습니다. 나가기 전에 코드로 옮겨 두세요', true); }
    buttons();
  }
  function buttons() {
    $('forgeundo').disabled = !editing.past.length; $('forgeredo').disabled = !editing.ahead.length; $('forgetwin').setAttribute('aria-pressed', editing.paired);
    const n = editing.faults.filter(f => f.level === 2).length, m = editing.faults.length - n, b = $('forgecheck');
    b.className = n ? 'stop' : m ? 'mind' : 'fine'; b.lastElementChild.textContent = n ? `고칠 곳 ${n}` : m ? `참고 ${m}` : '이상 없음';
    $('forgefight').disabled = !!n;
    if (!$('forgelist').hidden) listFaults();
  }
  function listFaults() {
    const box = $('forgelist'); box.textContent = '';
    if (!editing.faults.length) { const p = document.createElement('p'); p.textContent = '고칠 곳이 없습니다. 바로 싸울 수 있습니다.'; box.append(p); }
    for (const f of [...editing.faults].sort((a, b) => b.level - a.level)) { const b = document.createElement('button'); b.type = 'button'; b.className = f.level === 2 ? 'stop' : 'mind'; b.textContent = f.text; b.addEventListener('click', () => look(f.at)); box.append(b); }
  }
  const look = ([x, y]) => { const p = project(x, y, 0); cam.x = p.sx; cam.y = p.sy; hold(); }; editing.look = look;

  /* ---------- changing the plan ---------- */
  function change(f) { // one step that can be undone
    const before = text(); f(); if (editing.plan.hills) editing.plan.hills = forgeHill.settle(editing.plan);
    if (text() === before) return false;
    editing.past.push(before); if (editing.past.length > editing.OLD) editing.past.shift(); editing.ahead = [];
    sync(); buttons(); return true;
  }
  function step2(from, to) { if (!from.length || editing.act2) return; to.push(text()); const name = editing.plan.name; replace(textual(from.pop())); editing.plan.name = name; choose2(null); sync(); editing.tools(); buttons(); }
  const replace = p => Object.assign(editing.plan, p); editing.replace = replace; // the battlefield holds on to this very object
  const others = keys => editing.plan.items.filter(it => !keys.includes(keyOf(it))); editing.others = others;
  const pairOf = it => editing.paired ? [it, forge.twin(it)].filter((a, k, l) => !k || keyOf(a) !== keyOf(l[0])) : [it]; editing.pairOf = pairOf;
  const gap = ([a, b, c, d], [e, f, g, h]) => Math.max(a - g, e - c, b - h, f - d); // below 0: they overlap
  function whyNot2(list, rest) { // may these new items stand here, next to the rest?
    if (rest.length + list.length > FORGE.most) return `물건은 ${FORGE.most}개까지 놓을 수 있습니다`;
    if (list[0][0] === 'trench' && rest.filter(it => it[0] === 'trench').length + list.length > FORGE.mostTrenches) return '참호가 너무 많습니다';
    for (const it of list) {
      const T = FORGE.things[it[0]], r = forge.rectOf(it), ends = T.line ? [[it[1], it[2]], [it[3], it[4]]] : [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]], mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
      if (ends.some(([x, y]) => edgeOf(x, y) > .94)) return '전장 밖입니다';
      if (!T.wet && [...ends, mid].some(([x, y]) => '~fb'.includes(chart.soil(x, y)))) return '물이나 다리 위에는 놓을 수 없습니다';
      if (!T.solid && !T.wet && it[0] !== 'tree') continue;
      if (editing.plan.points.some(([x, y]) => gap([x, y, x, y], r) < (T.solid ? 1.2 : .6))) return '깃발에 너무 가깝습니다';
      if (T.solid && [...rest, ...list.filter(o => o !== it)].some(o => FORGE.things[o[0]].solid && gap(forge.rectOf(o), r) < .3)) return '다른 건물과 겹칩니다';
    }
    return '';
  }
  function place(it) {
    let list = pairOf(it), why = whyNot2(list, editing.plan.items);
    if (why === '다른 건물과 겹칩니다' && list.length > 1 && !whyNot2([it], editing.plan.items)) why = '반대편 짝과 겹칩니다. 가운데에서 떨어뜨리거나 대칭을 끄세요';
    if (why) { hint(why, true); return; }
    const have = new Set(editing.plan.items.map(keyOf)); list = list.filter(o => !have.has(keyOf(o)));
    change(() => { editing.plan.items = [...editing.plan.items, ...list]; }); hear('ack');
  }
  function swap(it, next) { // move or turn an item, with its twin
    const old = pairOf(it).map(keyOf), list = pairOf(next), rest = others(old), why = whyNot2(list, rest);
    if (why) { hint(why, true); return false; }
    change(() => { editing.plan.items = [...rest, ...list]; }); choose2({ item: next }); return true;
  }
  function erase(it) { const gone = pairOf(it).map(keyOf); editing.plan.items = others(gone); }
  const snap = (v, by = .5) => Math.round(v / by) * by, inField = v => clamp(v, -35, 35); editing.snap = snap;
  function itemAt([x, y], [a, b]) { // the thing being held over: a line from where the finger came down, or one piece
    const kind = kindNow(), T = FORGE.things[kind];
    if (!T.line) return [kind, snap(inField(x)), snap(inField(y)), T.fixed ? 0 : editing.turn];
    let x0 = snap(inField(a)), y0 = snap(inField(b)), x1 = snap(inField(x)), y1 = snap(inField(y));
    if (Math.hypot(x1 - x0, y1 - y0) < 1.5) { [x0, x1, y0, y1] = editing.turn ? [x0, x0, y0 - 2, y0 + 2] : [x0 - 2, x0 + 2, y0, y0]; } // only pressed: a short piece
    else if (T.line === 'axis') { if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) y1 = y0; else x1 = x0; }
    return [kind, x0, y0, x1, y1];
  }
  function daub([x, y], [a, b]) { // from the last spot to this one
    const N = FORGE.side, W = FORGE.wide, R = BRUSHES[editing.brush][1], steps = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / .7)), cells = [...editing.plan.cells];
    const dab = (i, j) => { if (i >= 0 && j >= 0 && i < N && j < N) { cells[j * N + i] = editing.soil; if (editing.paired) cells[(N - 1 - j) * N + N - 1 - i] = editing.soil; } };
    for (let k = 0; k <= steps; k++) {
      const px = lerp(a, x, k / steps), py = lerp(b, y, k / steps); dab(...forge.placeOf(px, py));
      for (let j = 0; j < N; j++) { const cy = (j + .5 - N / 2) * W; if (Math.abs(cy - py) > R) continue; for (let i = 0; i < N; i++) { const cx = (i + .5 - N / 2) * W; if (Math.hypot(cx - px, cy - py) < R) dab(i, j); } }
    }
    const next = cells.join('');
    if (next !== editing.plan.cells) { editing.plan.cells = next; sync(); }
  }
  function heap([x, y], [a, b]) { // from the last spot to this one: the cells under the brush get the chosen height
    const N = FORGE.side, W = FORGE.wide, R = Math.max(1.1, BRUSHES[editing.brush][1] * 1.3), steps = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / 1.2)), cells = new Set();
    for (let k = 0; k <= steps; k++) for (const s of editing.paired ? [1, -1] : [1]) {
      const px = lerp(a, x, k / steps) * s, py = lerp(b, y, k / steps) * s;
      for (let n = 0; n < N * N; n++) if (Math.hypot((n % N + .5 - N / 2) * W - px, ((n / N | 0) + .5 - N / 2) * W - py) < R) cells.add(n);
    }
    const next = forgeHill.raise(editing.plan, cells, FORGE.hill.heights[editing.rise2][1]);
    if (next === editing.plan.hills) return;
    editing.plan.hills = next;
    const now = performance.now(); // the lines of equal height follow the finger, the picture as often as this machine manages
    if (now - editing.heaped > editing.pace) { sync(); editing.heaped = performance.now(); editing.pace = editing.heaped - now > 300 ? Infinity : (editing.heaped - now) * 4; } // too slow for that: only when the finger lifts
  }
  editing.heaped = 0; editing.pace = 0;
  function heapSpot(e, table) { // where the new hilltop will be seen under the pointer; on ground that is higher already, that ground as it was when the stroke began, or the brush would run away from the finger
    const [vx, vy] = toView(e), g = unproject(vx + camLeft(), vy + camTop()), top = FORGE.hill.heights[editing.rise2][1] * FORGE.hill.step, h = Math.max(top, table ? hitGround(table, FORGE.hill.top * FORGE.hill.step + .05, g.x, g.y)[2] : 0);
    return [clamp(g.x + h * forgeHill.CLIMB, -36, 36), clamp(g.y + h * forgeHill.CLIMB, -36, 36)];
  }
  const heightNow = () => chart.lift ? heightsOf(chart) : null; editing.heightNow = heightNow;
  function drown() { // what now stands in water goes away
    const rest = editing.plan.items.filter(it => { const r = forge.rectOf(it); return FORGE.things[it[0]].wet || !'~fb'.includes(chart.soil((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)); });
    if (rest.length < editing.plan.items.length) { editing.plan.items = rest; sync(); }
  }

  /* ---------- what lies under the pointer ---------- */
  const reach = () => editing.body.classList.contains('touch') ? 26 / scale : 9;
  function pointUnder([vx, vy]) {
    let best = -1, near = reach() + 5;
    editing.plan.points.forEach(([x, y], k) => { const p = project(x, y, 0), dx = Math.abs(p.sx - camLeft() - vx), up = p.sy - camTop() - vy, d = dx + Math.max(0, up - 52, -up - 4); if (d < near) { near = d; best = k; } });
    return best;
  }
  function itemUnder([vx, vy]) {
    const ix = Math.round(vx + camLeft()), iy = Math.round(vy + camTop()), at = iy * MAP_W + ix, g = unproject(ix, iy);
    let best = null, top = -1e9;
    for (const { it, things: own } of editing.shown.items.values()) {
      for (const t of own) { const b = t.box; if (ix < b[0] || ix >= b[2] || iy < b[1] || iy >= b[3]) continue; const p = pictureOf(t), k = p.i.indexOf(at); if (k >= 0 && p.d[k] > top) { top = p.d[k]; best = it; } }
      if (it[0] === 'tree') { const q = project(it[1], it[2], 3.6); if (Math.hypot(q.sx - ix, (q.sy - iy) * .8) < 20 && q.d > top) { top = q.d; best = it; } }
    }
    if (best) return best;
    let near = editing.body.classList.contains('touch') ? 2.2 : 1.3;
    for (const { it } of editing.shown.items.values()) { // low and flat ones: by the ground
      const [, a, b, c, d] = it, line = forge.isLine(it), t = line ? clamp(((g.x - a) * (c - a) + (g.y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1) : 0, far = line ? Math.hypot(g.x - lerp(a, c, t), g.y - lerp(b, d, t)) : Math.hypot(g.x - a, g.y - b);
      if (far < near) { near = far; best = it; }
    }
    return best;
  }
  function choose2(w) { // {item} or {point}
    editing.picked2 = w; const box = $('forgepick'); box.hidden = !w;
    if (!w) return;
    const T = w.item && FORGE.things[w.item[0]];
    box.firstElementChild.textContent = T ? T.name : chart.points[w.point].name; box.querySelector('[data-do=turn]').hidden = !T || !!T.fixed; box.querySelector('[data-do=drop]').hidden = !T;
  }
  function turnPicked() {
    if (!editing.picked2?.item) { editing.turn = 1 - editing.turn; usual(); return; }
    const it = editing.picked2.item, T = FORGE.things[it[0]];
    if (T.fixed) return;
    if (T.line) { const [k, a, b, c, d] = it, mx = (a + c) / 2, my = (b + d) / 2, r = v => Math.round(v * 10) / 10; swap(it, [k, r(mx - (b - my)), r(my + (a - mx)), r(mx - (d - my)), r(my + (c - mx))]); } else swap(it, [it[0], it[1], it[2], it[3] ? 0 : 1]);
  }
  function dropPicked() { const it = editing.picked2?.item; if (it) { choose2(null); change(() => erase(it)); } }
  const shifted = (it, dx, dy) => forge.isLine(it) ? [it[0], ...it.slice(1).map((v, k) => Math.round((v + (k % 2 ? dy : dx)) * 10) / 10)] : [it[0], snap(inField(it[1] + dx)), snap(inField(it[2] + dy)), it[3]]; editing.shifted = shifted;
  function movePoint(k, x, y) { editing.plan.points[k] = [x, y]; if (editing.paired && k !== 5) editing.plan.points[10 - k] = [-x + 0, -y + 0]; chart.refresh(); layOut(chart); }
}
