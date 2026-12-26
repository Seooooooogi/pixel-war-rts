// Calling support: the button opens a menu of what CALLS in support.js lists (or its key: B, H, N, J), then a spot on the ground.
// Mouse: click a spot; pressing and dragging also turns the line of bombs or smoke. Right click, Esc or the button calls it off.
// Touch: the marked ground follows the finger and the call is made where it is let go; a second finger calls it off.
'use strict';
let aiming = null; // while a spot is being picked: { kind: a name in CALLS, at: page position or null, id: pointer, touch, spot, yaw }
const ignored = new Set(); // fingers still down after a strike was called off: they must not move squads or the view
const strikeButton = $('strike'), callMenu = $('calls');
function aimStrike(on) { // on: a name in CALLS, or false
  openCalls(false);
  if (on && battle.watch) return; // nothing to call when only looking on
  if (on) { const why = whyNoCall(me, on); if (why) { hear('no'); say(why); return; } }
  if (!on && !aiming) return;
  if (on) { stopPlacing(); openDig(false); drop(); openMake(false); say(document.body.classList.contains('touch') ? `${CALLS[on].hint}에 손가락을 대고 자리를 맞춘 뒤 떼세요` : `${josa(CALLS[on].hint, '을', '를')} 클릭하세요${CALLS[on].turns ? '. 누른 채 끌면 방향이 바뀝니다' : ''}`); hear('tick'); }
  aiming = on ? { kind: on, at: null, id: null, touch: false, spot: null } : null;
  document.body.classList.toggle('aiming', !!on);
  refreshStrike();
}
function callOff() { if (aiming.id !== null) ignored.add(aiming.id); aimStrike(false); say('지원 요청을 취소했습니다'); }
const lineAt = () => ({ ...aiming.spot, yaw: aiming.yaw ?? usualYaw(me, aiming.kind, aiming.spot.x, aiming.spot.y) });
function overGround([x, y]) { return inside(canvas, { clientX: x, clientY: y }) && !(phone.matches && y > $('squads').getBoundingClientRect().top); }
function track(e) {
  const at = [e.clientX, e.clientY], w = toWorld(toView(e));
  if (aiming.id !== null && !aiming.touch) { // the button is held: the spot stays, the line turns
    if (Math.hypot(at[0] - aiming.at[0], at[1] - aiming.at[1]) > 14) aiming.yaw = Math.atan2(w.y - aiming.spot.y, w.x - aiming.spot.x);
    return;
  }
  aiming.at = at; aiming.spot = overGround(at) ? w : null;
}
function letGo() {
  if (!aiming.spot) { callOff(); return; }
  const a = lineAt(), why = whyNoCall(me, aiming.kind) || whyNotHere(me, aiming.kind, a.x, a.y);
  if (why) { hear('no'); say(why); aiming.id = null; aiming.yaw = undefined; if (aiming.touch) aiming.spot = null; return; } // try another spot
  callSupport(me, aiming.kind, a.x, a.y, a.yaw); hear('ack'); say(CALLS[aiming.kind].done());
  aimStrike(false);
}
// these run before the handlers in controls.js, which must not see the pointer that aims
const grab = (type, f) => addEventListener(type, f, { capture: true, passive: false });
const mineOnly = e => { e.stopImmediatePropagation(); e.preventDefault(); };
grab('pointerdown', e => {
  if (e.target !== canvas) { if (aiming && e.target.closest?.('#cards')) aimStrike(false); return; }
  if (ignored.size) { ignored.add(e.pointerId); mineOnly(e); return; }
  if (!aiming || !active()) return;
  wake(); mineOnly(e);
  if (aiming.id !== null) { ignored.add(e.pointerId); callOff(); return; } // a second finger
  if (e.button || e.ctrlKey) { ignored.add(e.pointerId); callOff(); return; }
  if (e.pointerType === 'touch') usesTouch();
  canvas.setPointerCapture(e.pointerId);
  aiming.touch = e.pointerType === 'touch'; track(e); aiming.id = e.pointerId;
});
grab('pointermove', e => {
  if (ignored.has(e.pointerId)) { mineOnly(e); return; }
  if (!aiming || (aiming.id !== null ? e.pointerId !== aiming.id : e.target !== canvas)) return;
  mineOnly(e); hover = null; track(e);
});
grab('pointerup', e => {
  if (ignored.delete(e.pointerId)) { mineOnly(e); return; }
  if (!aiming || e.pointerId !== aiming.id) return;
  mineOnly(e); track(e); letGo();
});
grab('pointercancel', e => { if (ignored.delete(e.pointerId)) mineOnly(e); else if (aiming && e.pointerId === aiming.id) { mineOnly(e); aimStrike(false); } });
grab('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !active()) return;
  const kind = e.code === 'Quote' ? callsOf(me).find(k => k === learnedCall(me)) : callsOf(me).find(k => CALLS[k].key === e.code); // the commander's own comes first; Quote: the one he has learned
  if (kind && !e.repeat) aiming?.kind === kind ? callOff() : aimStrike(kind);
  else if (e.code === 'Escape' && (aiming || callsOpen())) { mineOnly(e); aiming ? callOff() : openCalls(false); }
});
strikeButton.addEventListener('click', () => { strikeButton.blur(); if (active()) aiming ? callOff() : openCalls(!callsOpen()); });

/* ---------- the menu ---------- */
const callsOpen = () => callMenu.classList.contains('open');
function openCalls(on) {
  if (on) { stopPlacing(); openDig(false); drop(); openMake(false); callMenu.style.left = strikeButton.getBoundingClientRect().left + 'px'; callMenu.style.bottom = innerHeight - strikeButton.getBoundingClientRect().top + 6 + 'px'; }
  callMenu.classList.toggle('open', on); strikeButton.setAttribute('aria-expanded', on);
  if (on) refreshStrike();
}
let menuFor = null;
function fillCalls() { // the calls of the player's commander, whenever he has changed
  const list = callsOf(me), key = `${battle.boss || ''}${callsOf(me)}`;
  if (key === menuFor) return;
  menuFor = key; openCalls(false); makePanels(); // what he makes cheaper
  callMenu.innerHTML = (bossOf(me) ? `<p class="who">${bossTitle(me)}${bossOf(1 - me) ? `<span>, 적은 ${bossOf(1 - me).name}</span>` : ''}</p>` : '') + list.map(kind => [kind, CALLS[kind]]).map(([kind, c]) => `<button type="button" data-call="${kind}"${MORE[kind] && !MORE[kind].common ? ' class="own"' : ''}><b>${c.name}<span class="mouse"> (${kind === learnedCall(me) ? "'" : c.letter})</span></b><span></span></button>`).join('');
}
callMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (b && active()) { b.blur(); aimStrike(b.dataset.call); } });
addEventListener('pointerdown', e => { if (callsOpen() && !e.target.closest?.('#calls, #strike')) openCalls(false); }, true);

function carryStrike(dt) { // each frame: a finger held at the edge of the ground scrolls it, and the mark stays under the finger
  if (!aiming) return;
  if (!active()) { aimStrike(false); return; }
  if (!aiming.at || (aiming.id !== null && !aiming.touch)) return;
  if (aiming.id !== null && aiming.touch) {
    const [x, y] = aiming.at, r = canvas.getBoundingClientRect(), low = phone.matches ? $('squads').getBoundingClientRect().top : r.bottom, right = Math.min(r.right, innerWidth), edge = 40;
    const push = (a, b, v) => clamp(v < a + edge ? (v - a - edge) / edge : v > b - edge ? (v - b + edge) / edge : 0, -1, 1);
    if (aiming.spot) { cam.x += push(r.left, right, x) * 240 * dt; cam.y += push(r.top, low, y) * 190 * dt; hold(); }
  }
  if (aiming.spot) aiming.spot = toWorld(toView({ clientX: aiming.at[0], clientY: aiming.at[1] })); // the view may have moved
}
function drawAim(left, top) {
  if (!aiming || !aiming.spot) return;
  const a = lineAt();
  drawCallZone(aiming.kind, a, whyNotHere(me, aiming.kind, a.x, a.y) ? RED : WHITE, left, top);
}
function refreshStrike() { // the button tells how many can be called now; the menu tells the price or the wait of each
  fillCalls();
  const kinds = callsOf(me), able = kinds.filter(k => !whyNoCall(me, k)).length, soon = Math.min(...kinds.map(k => callWait(me, k))), put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  if (callsOpen() && !active()) openCalls(false);
  put(strikeButton.lastElementChild, aiming ? '눌러서 취소' : able ? `${able}가지 가능` : soon > 0 ? `준비 ${Math.ceil(soon)}초` : '자원 부족');
  strikeButton.setAttribute('aria-pressed', !!aiming); strikeButton.classList.toggle('no', !able && !aiming);
  if (callsOpen()) for (const b of callMenu.querySelectorAll('button')) {
    const kind = b.dataset.call, p = callTerms(me, kind), wait = callWait(me, kind);
    put(b.lastElementChild, wait > 0 ? `준비 ${Math.ceil(wait)}초` : !p.manpower ? whyNoCall(me, kind) ? '지금은 불가' : '바로 출격' : `인력 ${p.manpower}${p.fuel ? `\n연료 ${p.fuel}` : ''}`); b.classList.toggle('no', !!whyNoCall(me, kind));
  }
}
