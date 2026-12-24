// The map editor: fingers and mouse, the bars and the signs on the field.
'use strict';
let myMaps;
{
  Object.assign(editing, { tools });
  /* ---------- fingers and mouse ---------- */
  const spot = e => { const v = toView(e), w = toWorld(v); return { v, w: [w.x, w.y] }; };
  function cancel() { // call off what is being done, as if it had never begun
    const a = editing.act2; editing.act2 = null; editing.over = null;
    if (a?.before && a.before !== editing.text()) { editing.replace(editing.textual(a.before)); editing.sync(); }
  }
  const grip2 = () => { const [a, b] = [...editing.touches.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, wide: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
  function begun(e) {
    $('forgelist').hidden = true; $('forgecheck').setAttribute('aria-expanded', 'false');
    if (document.activeElement === $('forgename')) $('forgename').blur();
    if (e.pointerType === 'touch') { usesTouch(); editing.touches.set(e.pointerId, [e.clientX, e.clientY]); }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already let go */ }
    if (editing.touches.size === 2) { cancel(); editing.act2 = { kind: 'pinch', ...grip2() }; return; }
    if (editing.act2 || editing.touches.size > 2) return;
    const { v, w } = spot(e), pan = { kind: 'pan', id: e.pointerId, last: [e.clientX, e.clientY], moved: false };
    if (e.button) { editing.act2 = pan; return; }
    if (editing.tab === 'soil') { editing.act2 = { kind: 'soil', id: e.pointerId, before: editing.text(), last: w }; editing.daub(w, w); return; }
    if (editing.tab === 'hill') { const table = editing.heightNow(), at = editing.heapSpot(e, table); editing.act2 = { kind: 'hill', id: e.pointerId, before: editing.text(), last: at, table }; editing.heaped = performance.now(); editing.pace = Math.max(editing.pace, 250); editing.heap(at, at); editing.over = { brush: at }; return; }
    if (editing.tab === 'erase') { editing.act2 = { kind: 'erase', id: e.pointerId, before: editing.text() }; rub(v); return; }
    if (editing.kindNow()) { editing.act2 = { kind: 'put', id: e.pointerId, from: w }; editing.over = { list: editing.pairOf(editing.itemAt(w, w)) }; return; }
    if (editing.tab === 'rules') { editing.act2 = pan; return; }
    const k = editing.pointUnder(v);
    if (k >= 0) { editing.choose2({ point: k }); editing.act2 = { kind: 'point', id: e.pointerId, before: editing.text(), k, off: [editing.plan.points[k][0] - w[0], editing.plan.points[k][1] - w[1]] }; return; }
    const it = editing.tab === 'hand' && editing.itemUnder(v);
    if (it) { editing.choose2({ item: it }); editing.act2 = { kind: 'item', id: e.pointerId, it, from: w }; return; }
    editing.act2 = { ...pan, empty: true };
  }
  function rub(v) { const it = editing.itemUnder(v); if (it) { editing.erase(it); editing.sync(); } }
  function moved2(e) {
    if (editing.touches.has(e.pointerId)) editing.touches.set(e.pointerId, [e.clientX, e.clientY]);
    const a = editing.act2;
    if (!a) { if (e.pointerType !== 'touch' && editing.kindNow()) { const { w } = spot(e); editing.over = { list: editing.pairOf(editing.itemAt(w, w)) }; } else if (e.pointerType !== 'touch' && editing.tab === 'soil') editing.over = { brush: spot(e).w }; else if (e.pointerType !== 'touch' && editing.tab === 'hill') editing.over = { brush: editing.heapSpot(e, editing.heightNow()) }; else editing.over = null; return; }
    if (a.kind === 'pinch') {
      if (editing.touches.size < 2) return;
      const g = grip2(), way = stretched(g.wide / a.wide);
      cam.x -= (g.x - a.x) / scale; cam.y -= (g.y - a.y) / scale; hold(); a.x = g.x; a.y = g.y;
      if (way) { zoomAt(way, g.x, g.y); a.wide = g.wide; }
      return;
    }
    if (a.id !== e.pointerId) return;
    if (a.kind === 'pan') { cam.x -= (e.clientX - a.last[0]) / scale; cam.y -= (e.clientY - a.last[1]) / scale; if (Math.hypot(e.clientX - a.last[0], e.clientY - a.last[1]) > 1) a.moved = true; a.last = [e.clientX, e.clientY]; hold(); return; }
    const { v, w } = spot(e);
    if (a.kind === 'soil') { editing.daub(w, a.last); a.last = w; editing.over = { brush: w }; }
    else if (a.kind === 'hill') { const at = editing.heapSpot(e, a.table); if (Math.hypot(at[0] - a.last[0], at[1] - a.last[1]) > .7) { editing.heap(at, a.last); a.last = at; } editing.over = { brush: at }; }
    else if (a.kind === 'erase') rub(v);
    else if (a.kind === 'put') editing.over = { list: editing.pairOf(editing.itemAt(w, a.from)) };
    else if (a.kind === 'point') { editing.movePoint(a.k, editing.snap(clamp(w[0] + a.off[0], -34, 34)), editing.snap(clamp(w[1] + a.off[1], -34, 34))); }
    else if (a.kind === 'item') { const next = editing.shifted(a.it, editing.snap(w[0] - a.from[0]), editing.snap(w[1] - a.from[1])); a.next = editing.keyOf(next) === editing.keyOf(a.it) ? null : next; editing.over = a.next ? { list: editing.pairOf(a.next), rest: editing.others(editing.pairOf(a.it).map(editing.keyOf)) } : null; }
  }
  function ended(e, off) {
    const last = editing.touches.delete(e.pointerId) && !editing.touches.size, a = editing.act2;
    if (!a) return;
    if (a.kind === 'pinch') { if (last || !editing.touches.size) editing.act2 = null; return; }
    if (a.id !== e.pointerId) return;
    if (off) return cancel();
    editing.act2 = null; const was = editing.over; editing.over = null;
    if (a.kind === 'pan') { if (a.empty && !a.moved) editing.choose2(null); return; }
    if (a.kind === 'put') return editing.place(was?.list[0] || editing.itemAt(a.from, a.from));
    if (a.kind === 'item') { if (a.next) editing.swap(a.it, a.next); return; }
    if (a.kind === 'soil') editing.drown();
    if (a.kind === 'hill') editing.sync();
    if (editing.plan.hills && (a.kind === 'soil' || a.kind === 'point')) { editing.plan.hills = forgeHill.settle(editing.plan); editing.sync(); }
    if (a.before !== editing.text()) { editing.past.push(a.before); if (editing.past.length > editing.OLD) editing.past.shift(); editing.ahead = []; if (a.kind === 'point') { editing.sync(); editing.choose2({ point: a.k }); } editing.later(); editing.buttons(); }
  }
  const early = (type, f) => addEventListener(type, e => { if (editing.forging() && e.target === canvas) { e.stopImmediatePropagation(); e.preventDefault(); f(e); } }, { capture: true, passive: false });
  early('pointerdown', begun); early('pointermove', moved2); early('pointerup', e => ended(e)); early('pointercancel', e => ended(e, true));
  early('pointerleave', () => { if (!editing.act2) editing.over = null; });
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'radio' && e.target.type !== 'range') { // letters typed into a name are not orders
      if (e.code === 'Escape' || (e.code === 'Enter' && e.target.id === 'forgename')) e.target.blur();
      if (e.code !== 'Escape' || editing.forging() || pages.now() === 'forge') e.stopImmediatePropagation(); // Escape still leaves the other pages
      return;
    }
    if (!editing.forging()) return;
    const n = /^Digit([1-8])$/.exec(e.code), mod = e.metaKey || e.ctrlKey;
    if (mod && (e.code === 'KeyZ' || e.code === 'KeyY')) e.shiftKey || e.code === 'KeyY' ? editing.step2(editing.ahead, editing.past) : editing.step2(editing.past, editing.ahead);
    else if (mod || e.altKey) return;
    else if (KEYS[e.code]) return; // the view, see controls.js
    else if (e.code === 'KeyR') editing.turnPicked();
    else if (e.code === 'Delete' || e.code === 'Backspace') editing.dropPicked();
    else if (e.code === 'Escape') { if (editing.act2) cancel(); else if (editing.picked2) editing.choose2(null); else if (editing.tab !== 'hand') { editing.tab = 'hand'; tools(); } }
    else if (e.code === 'BracketLeft' || e.code === 'BracketRight') { editing.brush = clamp(editing.brush + (e.code === 'BracketLeft' ? -1 : 1), 0, 2); tools(); }
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomMiddle(1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomMiddle(-1);
    else if (n) { editing.tab = editing.TABS[n[1] - 1][0]; tools(); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  /* ---------- the bars ---------- */
  const faces = new Map(); // small pictures of the things, made once for each look
  function face(c, kind) {
    const key = editing.plan.look + kind;
    if (!faces.has(key)) {
      const T = FORGE.things[kind], it = T.line ? [kind, -2, 0, 2, 0] : [kind, 0, 0, 0], a = things.length, b = TREES.length, out = document.createElement('canvas');
      let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; const dots = new Map(), put = (n, color, d) => { const o = dots.get(n); if (o && o[1] >= d) return; dots.set(n, [color, d]); const x = n % MAP_W, y = n / MAP_W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
      if (T.ground) { // only a mark on the ground: draw the ground itself
        const p = forge.chart({ ...forge.fresh('', editing.plan.look), items: [it] }), keptKinds = kinds; kinds = new Uint8Array(MAP_W * MAP_H);
        for (let y = MAP_OY - 16; y < MAP_OY + 16; y++) for (let x = MAP_OX - 24; x < MAP_OX + 24; x++) { const g = unproject(x + .5, y + .5); put(y * MAP_W + x, p.ground(g.x, g.y, x, y, y * MAP_W + x), 0); }
        kinds = keptKinds;
      } else {
        const now = lifted; lifted = null; // on level ground, whatever the battlefield looks like
        forge.put(it, editing.plan.look);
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
    const p = forge.chart({ ...forge.fresh('', editing.plan.look), cells: letter.repeat(FORGE.side ** 2) }), w = c.width = 36, h = c.height = 20, img = new ImageData(w, h), px = new Uint32Array(img.data.buffer), kept = kinds;
    kinds = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = unproject(MAP_OX + x - 18, MAP_OY + y - 10); px[y * w + x] = p.ground(g.x, g.y, x, y, y * w + x); }
    kinds = kept; c.getContext('2d').putImageData(img, 0, 0);
  }
  function mound(c, height) { // a small sign: as many steps as the hill is high
    const p = forge.chart(forge.fresh('', editing.plan.look)), w = c.width = 40, h = c.height = 24, img = new ImageData(w, h), px = new Uint32Array(img.data.buffer), kept = kinds, steps = height / 6;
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
    const key = editing.plan.hills + (editing.plan.hills === editing.shown.hills);
    if (!editing.plan.hills) return;
    if (ringsOf !== key) {
      ringsOf = key; rings = [];
      const { lift } = forgeHill.shape(editing.plan.hills), high = new Float32Array(NAV * NAV).map((_, c) => lift(NAV0 + (c % NAV + .5) * CELL, NAV0 + ((c / NAV | 0) + .5) * CELL)), level = c => (high[c] + .1) / 1.2 | 0, over = (x, y, c) => Math.max(0, high[c] - (lifted ? lifted(x, y) : 0)); // over: while a stroke goes on, the ground in the picture may lag behind
      for (let j = 1; j < NAV; j++) for (let i = 1; i < NAV; i++) { const c = j * NAV + i, n = level(c), x = NAV0 + i * CELL, y = NAV0 + j * CELL; if (n !== level(c - 1)) rings.push([x, y + CELL / 2, Math.max(n, level(c - 1)), over(x, y + CELL / 2, c)]); if (n !== level(c - NAV)) rings.push([x + CELL / 2, y, Math.max(n, level(c - NAV)), over(x + CELL / 2, y, c)]); }
    }
    for (const [x, y, n, z] of rings) mark(x, y, RING_TONES[Math.min(n, 3) - 1], left, top, z);
  }
  function tools() { // the row above the tabs
    const box = $('forgeset'), row = html => { box.innerHTML = html; }, key = `${editing.tab}/${editing.plan.look}`;
    for (const b of $('forgetabs').children) b.setAttribute('aria-pressed', b.dataset.tab === editing.tab);
    if (editing.tab !== 'hand' && editing.tab !== 'points') editing.choose2(null);
    box.dataset.tab = editing.tab; editing.over = null;
    if (editing.tab === 'soil') {
      if (editing.plan.look === 'winter' && editing.soil === 'f') editing.soil = '~';
      row(`<div class="chips">${Object.entries(FORGE.soil).filter(([k]) => !(editing.plan.look === 'winter' && k === 'f')).map(([k, name]) => `<button type="button" data-soil="${k}" aria-pressed="${k === editing.soil}"><canvas aria-hidden="true"></canvas>${editing.plan.look === 'winter' && k === '~' ? '얼음' : name}</button>`).join('')}</div><div class="sizes" role="group" aria-label="붓 굵기">${editing.BRUSHES.map(([name], k) => `<button type="button" data-brush="${k}" aria-pressed="${k === editing.brush}">${name}</button>`).join('')}</div>`);
      box.querySelectorAll('[data-soil]').forEach(b => swatch(b.firstChild, b.dataset.soil));
    } else if (editing.tab === 'hill') {
      row(`<div class="chips">${Object.entries(FORGE.hill.heights).map(([k, [name]]) => `<button type="button" data-rise="${k}" aria-pressed="${k === editing.rise2}"><canvas aria-hidden="true"></canvas>${name}</button>`).join('')}</div><div class="sizes" role="group" aria-label="붓 굵기">${editing.BRUSHES.map(([name], k) => `<button type="button" data-brush="${k}" aria-pressed="${k === editing.brush}">${name}</button>`).join('')}</div>`);
      box.querySelectorAll('[data-rise]').forEach(b => mound(b.firstChild, FORGE.hill.heights[b.dataset.rise][1]));
    } else if (editing.KINDS[editing.tab]) {
      row(`<div class="chips">${editing.KINDS[editing.tab].map(k => `<button type="button" data-kind="${k}" aria-pressed="${k === editing.kindNow()}"><canvas aria-hidden="true"></canvas>${FORGE.things[k].name}</button>`).join('')}</div><button type="button" data-do="turn">돌리기</button>`);
      box.querySelectorAll('[data-kind]').forEach(b => face(b.firstChild, b.dataset.kind));
    } else if (editing.tab === 'points') row(`<div class="chips">${chart.points.map((p, k) => `<button type="button" data-point="${k}"><i data-kind-of="${p.kind}"></i>${p.name}</button>`).join('')}</div>`);
    else if (editing.tab === 'rules') row(`<div class="chips">${editing.LOOK_NAMES.map(([k, name]) => `<button type="button" data-look="${k}" aria-pressed="${k === editing.plan.look}">${name}</button>`).join('')}</div><div class="chips">${Object.entries(FORGE.rules).map(([k, [name, about]]) => `<button type="button" data-rule="${k}" aria-pressed="${editing.plan.rules.includes(k)}" title="${about}">${name}</button>`).join('')}</div>`);
    else row('');
    if (key !== tools.key) { tools.key = key; box.scrollLeft = 0; }
    editing.usual();
  }
  $('forgetabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { editing.tab = b.dataset.tab; tools(); b.blur(); } });
  $('forgeset').addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (!b) return;
    if (d.soil) editing.soil = d.soil; else if (d.rise) editing.rise2 = d.rise; else if (d.brush) editing.brush = +d.brush; else if (d.kind) editing.kinds2[editing.tab] = d.kind;
    else if (d.do) { editing.turnPicked(); return editing.hint(editing.turn ? '세로로 놓습니다' : '가로로 놓습니다'); }
    else if (d.point) { editing.choose2({ point: +d.point }); editing.look(editing.plan.points[d.point]); return; }
    else if (d.look) { editing.change(() => { editing.plan.look = d.look; }); return tools(); }
    else if (d.rule) { editing.change(() => { editing.plan.rules = editing.plan.rules.includes(d.rule) ? editing.plan.rules.filter(r => r !== d.rule) : [...editing.plan.rules, d.rule]; }); tools(); return editing.hint(editing.plan.rules.includes(d.rule) ? FORGE.rules[d.rule][1] : `${FORGE.rules[d.rule][0]} 규칙을 껐습니다`); }
    for (const o of box2(b)) o.setAttribute('aria-pressed', o === b);
    editing.usual(); b.blur();
  });
  const box2 = b => b.parentNode.children;
  $('forgepick').addEventListener('click', e => { const d = e.target.closest('button')?.dataset.do; if (d === 'turn') editing.turnPicked(); else if (d === 'drop') editing.dropPicked(); });
  $('forgezoom').children[0].addEventListener('click', () => zoomMiddle(1)); $('forgezoom').children[1].addEventListener('click', () => zoomMiddle(-1));
  $('forgeundo').addEventListener('click', () => editing.step2(editing.past, editing.ahead)); $('forgeredo').addEventListener('click', () => editing.step2(editing.ahead, editing.past));
  $('forgetwin').addEventListener('click', () => { editing.paired = !editing.paired; editing.buttons(); editing.hint(editing.paired ? '이제부터 반대편에도 똑같이 놓입니다' : '대칭을 껐습니다. 한쪽만 바뀝니다'); });
  $('forgecheck').addEventListener('click', () => { const l = $('forgelist'); if (editing.late) editing.finish(); l.hidden = !l.hidden; $('forgecheck').setAttribute('aria-expanded', !l.hidden); if (!l.hidden) editing.listFaults(); });
  $('forgename').addEventListener('input', () => editing.later(500));
  $('forgeback').addEventListener('click', () => leave(false)); $('forgefight').addEventListener('click', () => leave(true));
  function leave(battleNext) {
    cancel(); editing.finish();
    const id = editing.home.id;
    if (battleNext && editing.bad.has(id)) { $('forgelist').hidden = true; $('forgecheck').click(); return; }
    clearTimeout(editing.late); editing.plan = editing.shown = null; editing.choose2(null); editing.touches.clear(); $('forgelist').hidden = true;
    editing.body.classList.remove('forging'); $('forge').hidden = true;
    editing.enter(); editing.shelf(); $('panel').hidden = false;
    queueMicrotask(() => { // after ui.js has noticed the panel
      if (battleNext) { fresh = true; newBattle(); editing.fight(id); } else { pages.show('forge'); editing.settle(id); }
    });
  }
  new ResizeObserver(() => { if (editing.forging()) { fit(); hold(); } }).observe($('forgebox')); new ResizeObserver(() => { if (editing.forging()) { fit(); hold(); } }).observe($('forgetop'));
  addEventListener('pagehide', () => { if (editing.forging() && editing.late) editing.finish(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && editing.forging() && editing.late && !editing.act2) editing.finish(); });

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
    if (!editing.forging()) return plainLesson(left, top);
    if (editing.tab === 'hill') contours(left, top);
    if (editing.tab === 'points') chart.points.forEach((p, k) => { for (const n of p.links) if (n > k) { const q = chart.points[n], m = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 1.1); for (let i = 3; i < m - 2; i++) mark(lerp(p.x, q.x, i / m), lerp(p.y, q.y, i / m), WHITE, left, top); } });
    for (const f of editing.faults) if (f.level === 2) for (let a = 0; a < 6.283; a += .08) mark(f.at[0] + Math.cos(a) * 3, f.at[1] + Math.sin(a) * 3, RED, left, top);
    if (editing.picked2?.item && !editing.over) for (const it of editing.pairOf(editing.picked2.item)) outline(it, YELLOW, left, top);
    if (editing.picked2?.point >= 0) { const [x, y] = editing.plan.points[editing.picked2.point]; for (let a = 0; a < 6.283; a += .06) mark(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, YELLOW, left, top); }
    if (editing.over?.list) { const color = editing.whyNot2(editing.over.list, editing.over.rest || editing.plan.items) ? RED : YELLOW; for (const it of editing.over.list) outline(it, color, left, top); }
    if (editing.over?.brush && editing.tab === 'hill') for (const s of editing.paired ? [1, -1] : [1]) { // a ring where the top will be
      const R = Math.max(1.1, editing.BRUSHES[editing.brush][1] * 1.3), top = FORGE.hill.heights[editing.rise2][1] * FORGE.hill.step;
      for (let a = 0; a < 6.283; a += .3 / R) { const x = editing.over.brush[0] * s + Math.cos(a) * R, y = editing.over.brush[1] * s + Math.sin(a) * R; mark(x, y, YELLOW, left, top, Math.max(0, top - (lifted ? lifted(x, y) : 0))); }
    } else if (editing.over?.brush) for (const s of editing.paired ? [1, -1] : [1]) { const R = Math.max(.9, editing.BRUSHES[editing.brush][1]); for (let a = 0; a < 6.283; a += .3 / R) mark(editing.over.brush[0] * s + Math.cos(a) * R, editing.over.brush[1] * s + Math.sin(a) * R, YELLOW, left, top); }
  };

  editing.enter();
  addEventListener('battlefieldready', () => { editing.shelf(); });
  $('mymaps').addEventListener('click', () => { editing.note(''); editing.shelf(); });
  myMaps = { forSave: editing.forSave, get plans() { return editing.plans; }, get plan() { return editing.plan; }, get faults() { return editing.faults; }, open: id => editing.open(editing.plans.find(p => p.id === id)) };
}
