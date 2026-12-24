// Choosing what to build and where: the menu, its keys, and the outline that shows the spot.
// Mouse: pick a kind, then click the ground; pressing and dragging turns it; right click or Esc calls it off; with Shift the same kind can be placed again.
// Touch: the outline appears before the squad and follows the finger; buttons under it turn it, build it or call it off.
'use strict';
let placing = null; // { kind, x, y, face (chosen by hand) or undefined, turn, id: pointer that is down, touch, at: page position, why, key }
const placeIdle = new Set(); // fingers that went down while another was placing: they do nothing until they are lifted
const FORT_KEYS = [['bags', 'KeyK', 'K', '강한 엄폐물'], ['wire', 'KeyL', 'L', '보병을 느리게'], ['mine', 'KeyP', 'P', '밟으면 터짐'], ['bunker', 'Semicolon', ';', '들어가 싸우는 진지'], ['charge', 'Backslash', '\\', '벽에 구멍을 냄']];
const digButton = $('dig'), digMenu = $('digmenu');
const crewFor = (x, y) => chosen().filter(s => digs(s) && s.state !== 'retreat').sort((a, b) => (a.dig || []).length - (b.dig || []).length || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
const canPlace = () => active() && (!battle.lesson || battle.teaches === 'dig') && !battle.watch;
digMenu.innerHTML = FORT_KEYS.map(([kind, , key, use]) => `<button type="button" data-kind="${kind}"><b>${FORT[kind].name}<span class="mouse"> (${key})</span></b><span>${use}</span><span>인력 ${FORT[kind].manpower}${FORT[kind].fuel ? `\n연료 ${FORT[kind].fuel}` : ''}</span></button>`).join('');

function openDig(on) {
  digMenu.hidden = !on; digButton.setAttribute('aria-expanded', on);
  if (on) { aimStrike(false); openCalls(false); openMake(false); document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px'); }
}
function startPlacing(kind) {
  const s = crewFor(0, 0), why = !s ? '먼저 소총 분대나 돌격 분대를 고르세요' : whyNotDig(me, kind);
  if (why) { hear('no'); say(why); return; }
  const touch = document.body.classList.contains('touch');
  drop(); openDig(false); hear('tick');
  aimStrike(false); // only one thing is aimed at a time
  placing = { kind, x: null, y: null, turn: 0, id: null, touch, at: hoverPage };
  if (touch) { // before the squad, where it is easy to see
    const [x, y] = [s.x + Math.cos(s.face) * 3, s.y + Math.sin(s.face) * 3];
    placing.x = clamp(x, -HALF, HALF); placing.y = clamp(y, -HALF, HALF); placing.at = null;
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px');
    const p = project(placing.x, placing.y, 0); if (Math.abs(p.sx - cam.x) > VW * .4 || Math.abs(p.sy - cam.y) > VH * .35) focusOn(placing);
  }
  say(kind === 'charge' ? touch ? '안쪽 벽 위로 끌어 맞추세요' : '뚫을 벽을 클릭하세요' : touch ? '땅을 끌어 자리를 맞추세요' : '지을 곳을 클릭하세요. 누른 채 끌면 방향이 바뀝니다');
  document.body.classList.add('placing');
}
function stopPlacing(news) {
  if (!placing) return;
  if (placing.id !== null) placeIdle.add(placing.id);
  placing = null; document.body.classList.remove('placing');
  if (news) say('짓기를 취소했습니다');
}
function siteNow() { // the work as it would stand now
  const s = crewFor(placing.x, placing.y);
  if (!s) return null;
  if (placing.kind === 'charge') return { kind: 'charge', team: me, ...aimCharge(s, placing.x, placing.y, placing.turn % 2), down: [false], by: s }; // indoor.js
  const face = placing.face ?? facingFor(s, placing.x, placing.y) + placing.turn * Math.PI / 4;
  return { kind: placing.kind, team: me, x: placing.x, y: placing.y, face: placing.kind === 'bunker' ? bunkerSquare(face) : face, down: [false], by: s };
}
function checkSite(w) { // the reason why not, worked out again only when something moved
  const key = [w.x * 5 | 0, w.y * 5 | 0, w.face * 9 | 0, battle.time * 2 | 0].join();
  if (key !== placing.key) { placing.key = key; placing.why = whyNotDig(me, w.kind) || whyNotSite(w); }
  return placing.why;
}
function putDown(more) {
  const w = placing.x !== null && siteNow();
  if (!w) return;
  placing.key = ''; const why = checkSite(w), s = w.by;
  if (why || !orderDig(s, w.kind, w.x, w.y, w.face, true)) { hear('no'); say(why || '여기에는 지을 수 없습니다'); placing.face = undefined; return; }
  hear('ack'); say(`${s.name}: ${josa(FORT[w.kind].name, '을', '를')} ${(s.dig || []).length > 1 ? '이어서 짓습니다' : '지으러 갑니다'}`);
  if (more) { placing.face = undefined; placing.key = ''; } else stopPlacing();
}

let hoverPage = null; // where the mouse last was over the ground
const groundAt = ([x, y]) => inside(canvas, { clientX: x, clientY: y }) && !(phone.matches && y > $('squads').getBoundingClientRect().top);
function followPointer(e) {
  const at = [e.clientX, e.clientY], w = toWorld(toView(e));
  if (placing.id !== null && !placing.touch) { // the button is held: the spot stays, the row turns
    if (Math.hypot(at[0] - placing.at[0], at[1] - placing.at[1]) > 14) placing.face = Math.atan2(w.y - placing.y, w.x - placing.x);
    return;
  }
  if (placing.touch) { // the outline keeps its distance to the finger, so that it is never hidden under it
    const was = toWorld(toView({ clientX: placing.at[0], clientY: placing.at[1] }));
    placing.x = clamp(placing.x + w.x - was.x, -HALF, HALF); placing.y = clamp(placing.y + w.y - was.y, -HALF, HALF); placing.at = at; return;
  }
  placing.at = at; if (groundAt(at)) { placing.x = w.x; placing.y = w.y; }
}
// these run before the handlers in controls.js, which must not see the pointer that places
{
  const early = (type, f) => addEventListener(type, f, { capture: true, passive: false }), keep = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  early('pointerdown', e => {
    if (e.target !== canvas) { if (placing && e.target.closest?.('#cards')) stopPlacing(); return; }
    if (!digMenu.hidden) openDig(false);
    if (placeIdle.size) { placeIdle.add(e.pointerId); keep(e); return; }
    if (!placing || !active()) return;
    wake(); keep(e);
    if (placing.id !== null) { placeIdle.add(e.pointerId); return; }
    if (e.button || e.ctrlKey) { placeIdle.add(e.pointerId); stopPlacing(true); return; }
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      usesTouch(); placing.touch = true;
      const w = toWorld(toView(e)), far = placing.x === null || Math.hypot(w.x - placing.x, w.y - placing.y) > 6;
      if (far) { placing.x = w.x; placing.y = w.y; } // a tap elsewhere brings the outline there
      placing.at = [e.clientX, e.clientY];
    } else { placing.touch = false; followPointer(e); }
    placing.id = e.pointerId;
  });
  early('pointermove', e => {
    if (e.pointerType !== 'touch') hoverPage = e.target === canvas ? [e.clientX, e.clientY] : null;
    if (placeIdle.has(e.pointerId)) { keep(e); return; }
    if (!placing || (placing.id !== null ? e.pointerId !== placing.id : e.target !== canvas || e.pointerType === 'touch')) return;
    keep(e); hover = null; followPointer(e);
  });
  early('pointerup', e => {
    if (placeIdle.delete(e.pointerId)) { keep(e); return; }
    if (!placing || e.pointerId !== placing.id) return;
    keep(e); followPointer(e); placing.id = null;
    if (!placing.touch) putDown(e.shiftKey);
  });
  early('pointercancel', e => { if (placeIdle.delete(e.pointerId)) keep(e); else if (placing && e.pointerId === placing.id) { keep(e); placing.id = null; } });
  early('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || !canPlace()) return;
    const k = FORT_KEYS.find(k => k[1] === e.code);
    if (k) placing && placing.kind === k[0] ? stopPlacing(true) : (stopPlacing(), startPlacing(k[0]));
    else if (e.code === 'KeyI') { stopPlacing(); openDig(digMenu.hidden); }
    else if (e.code === 'Escape' && (placing || !digMenu.hidden)) { keep(e); openDig(false); stopPlacing(true); }
  });
}
digButton.addEventListener('click', () => { digButton.blur(); if (!canPlace()) return; stopPlacing(); openDig(digMenu.hidden); });
digMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (b && canPlace()) { b.blur(); startPlacing(b.dataset.kind); } });
$('open').addEventListener('click', () => openDig(false));
$('digyes').addEventListener('click', () => { if (placing) putDown(false); });
$('digturn').addEventListener('click', () => { if (placing) { placing.turn = placing.kind === 'bunker' ? (placing.turn + 2) % 8 : (placing.turn + 1) % 4; placing.key = ''; } }); // half a turn is enough for a row; a bunker has a front and a back
$('digno').addEventListener('click', () => stopPlacing(true));

function carryPlacing(dt) { // each frame: a finger at the edge of the ground scrolls it
  if (!placing) return;
  if (!canPlace() || !crewFor(0, 0)) { stopPlacing(); return; }
  if (placing.id === null || !placing.touch) { // the view may have moved under a resting mouse
    if (placing.id === null && !placing.touch && placing.at && groundAt(placing.at)) { const w = toWorld(toView({ clientX: placing.at[0], clientY: placing.at[1] })); placing.x = w.x; placing.y = w.y; }
    return;
  }
  const [x, y] = placing.at, r = canvas.getBoundingClientRect(), low = phone.matches ? $('squads').getBoundingClientRect().top : r.bottom, right = Math.min(r.right, innerWidth), edge = 40, wasX = camLeft(), wasY = camTop();
  const push = (a, b, v) => clamp(v < a + edge ? (v - a - edge) / edge : v > b - edge ? (v - b + edge) / edge : 0, -1, 1);
  cam.x += push(r.left, right, x) * 240 * dt; cam.y += push(r.top, low, y) * 190 * dt; hold();
  if (wasX !== camLeft() || wasY !== camTop()) { const p = project(placing.x, placing.y, 0), q = unprojectMap(p.sx + camLeft() - wasX, p.sy + camTop() - wasY); placing.x = q.x; placing.y = q.y; }
}
function drawPlacing(left, top) {
  if (!placing || placing.x === null) return;
  const w = siteNow();
  if (w) drawRow(w, checkSite(w) ? RED : COVER_COLORS[3], left, top);
}
function refreshPlacing() { // from refreshPanels()
  const none = !crewFor(0, 0);
  if (none && !digMenu.hidden && !canPlace()) openDig(false);
  digButton.classList.toggle('no', none);
  if (!digMenu.hidden) for (const b of digMenu.children) b.classList.toggle('no', none || !!whyNotDig(me, b.dataset.kind));
  if (placing) $('digyes').disabled = !!placing.why;
}
function fortWords(s) { // the line on the squad's card
  if (!s.dig) return ['적 시설 걷어내는 중', ''];
  const w = s.dig[0];
  return s.busy ? [`${FORT[w.kind].name} ${Math.floor(w.done * 100)}%`, 'good'] : s.state === 'move' ? ['지으러 가는 중', ''] : ['짓다가 멈춤', 'warn'];
}
