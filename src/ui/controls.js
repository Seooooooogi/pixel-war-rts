// Selecting and ordering squads: what lies under the pointer, orders, mouse, trackpad and fingers. The signs on the ground are in signs.js.
'use strict';
/* ---------- finding things under the pointer ---------- */
const toView = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - padX) / scale, (e.clientY - r.top - padY) / scale]; };
const toWorld = ([vx, vy]) => unprojectMap(vx + camLeft(), vy + camTop());
function unprojectMap(sx, sy) { const u = (sx - MAP_OX) / S, v = (sy - MAP_OY) / (S * SIN), [x, y] = chart.lift ? hitGround(heightsOf(chart), chart.most, (u + v) / R2, (v - u) / R2) : [(u + v) / R2, (v - u) / R2]; return { x: clamp(x, -HALF, HALF), y: clamp(y, -HALF, HALF) }; }
const squadAt = (at, team) => squadNear(at, team, 13).s;
function squadNear([vx, vy], team, reach, only) {
  let best = null;
  for (const s of squads) {
    if (only && s !== only || s.team !== team || !s.men.length || !shown(s) || s.riding || s.horde || ((s.convoy || !isOwn(s)) && s.team === me)) continue;
    const [bx, by] = badgeAt(s);
    if (Math.abs(vx + camLeft() - bx) < 9 && Math.abs(vy + camTop() - by - 6) < 10) return { s, d: 0 };
    for (const m of s.men) { const p = project(m.x, m.y, 0), d = Math.hypot(p.sx - camLeft() - vx, p.sy - 10 - camTop() - vy) - (m.vehicle ? 12 : 0); if (d < reach) { reach = d; best = s; } }
  }
  return { s: best, d: reach };
}
const pickedAt = new WeakMap(); // when each squad was last chosen, to take turns where several stand on one spot
let picks = 0;
function tapOwn(at) { // the squad a tap means. One already chosen gains nothing from being tapped, so its neighbours come first
  const near = touchReach(), house = buildingUnder(at), guest = house && guestOf(house), foe = squadNear(at, 1 - me, near), on = [];
  for (const s of mine()) {
    if (s.riding) continue;
    const d = squadNear(at, me, near * 1.3, s);
    if (d.s) on.push({ s, d: d.d });
  }
  const hit = on.filter(o => o.d === 0), sure = hit.length ? hit : on.filter(o => o.d < near && !(foe.s && foe.d < o.d));
  if (sure.length) {
    if (multi) return sure.sort((a, b) => a.d - b.d)[0].s;
    const others = sure.filter(o => !picked.has(o.s));
    if (!others.length || picked.size > 1) return sure.sort((a, b) => a.d - b.d)[0].s;
    if (others.length < sure.length) others.sort((a, b) => (pickedAt.get(a.s) || 0) - (pickedAt.get(b.s) || 0)); else others.sort((a, b) => a.d - b.d);
    return others[0].s;
  }
  if (foe.s || flagAt(at, true)) return null;
  if (guest && guest.team === me && (multi || !picked.has(guest))) return guest;
  const by = on.filter(o => !picked.has(o.s)).sort((a, b) => a.d - b.d)[0]; // a near miss
  return by && !house ? by.s : null;
}
function pick(list, add) { if (list.length > 1) list = list.filter(s => !s.riding); if (!add) picked.clear(); for (const s of list) add && picked.has(s) ? picked.delete(s) : (picked.add(s), pickedAt.set(s, ++picks)); plan = null; if (list.length) { hear('tick'); shoutOrder('pick'); } }

/* ---------- orders ---------- */
function facingFor(s, x, y) { // look at the nearest enemy, or the way the squad is heading
  let near = 24, face = Math.hypot(x - s.x, y - s.y) > 1 ? Math.atan2(y - s.y, x - s.x) : s.face;
  for (const o of squads) if (o.team !== s.team && o.men.length && shown(o)) { const d = Math.hypot(o.x - x, o.y - y); if (d < near) { near = d; face = Math.atan2(o.y - y, o.x - x); } }
  return face;
}
function spread(list, x, y, face) { // several squads line up side by side
  return list.map((s, k) => { const off = (k - (list.length - 1) / 2) * (seamen() ? 6.5 : 5); return [s, x - Math.sin(face) * off, y + Math.cos(face) * off]; });
}
function planAt(x, y, face) {
  const list = chosen().filter(s => s.state !== 'retreat');
  if (!list.length) return null;
  const f = face ?? facingFor(list[0], x, y), slots = [];
  let arc = null, arcType = 'mg';
  for (const [s, px, py] of spread(list, x, y, f)) { const got = chooseSlots(s, px, py, f, s.men.length); slots.push(...got); if (armsOf(s).arc) { arc = got[0]; arcType = s.type; } }
  return { x, y, face: f, slots, arc, arcType, drag: face !== undefined };
}
function command(x, y, face) {
  const list = chosen(), f = face ?? (list[0] && facingFor(list[0], x, y));
  let any = false;
  for (const [s, px, py] of spread(list, x, y, f)) any = orderMove(s, px, py, f) || any;
  if (any) { orders.push({ x, y, at: clock, color: WHITE }); hear('ack'); shoutOrder('move'); }
  plan = null;
}
function siege(house) {
  let any = false;
  for (const s of chosen()) any = useHouse(s, house) || any;
  if (any) { hear('ack'); shoutOrder('house', house); }
  const c = middle(house); if (any) orders.push({ x: c.x, y: c.y, at: clock, color: goesIn(house) ? YELLOW : RED });
  plan = null;
}
function attack(enemy) {
  let any = false;
  for (const s of chosen()) any = orderAttack(s, enemy) || any;
  if (any) { hear('ack'); shoutOrder('attack'); }
  if (any) orders.push({ x: enemy.x, y: enemy.y, at: clock, color: RED });
  plan = null;
}
function retreat() { let any = false; for (const s of chosen()) any = orderRetreat(s) || any; if (any) { hear('retreat'); shoutOrder('back'); } if (any) say(seamen() ? '항구로 돌아갑니다. 항구에서 배를 고칩니다' : '후퇴합니다. 본부에서 인력을 써서 병사를 보충합니다'); plan = null; }

/* ---------- mouse, trackpad and touch ---------- */
// Mouse: left picks, right orders. Touch: a squad (or its card) is dragged to where it should go; dragging bare ground moves the view.
let act = null, multi = false;
const fingers = new Map();
const boxSign = $('box'), active = () => running && !battle.over;
const touchReach = () => Math.max(13, 24 / scale);
const inside = (el, e) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
const drop = () => { act = null; plan = null; aimed = null; aimedCar = null; boxSign.style.display = 'none'; };
function touched(at) { // the squad under a finger, the nearer one when two sides are close together
  const own = squadNear(at, me, touchReach()), foe = squadNear(at, 1 - me, touchReach());
  return !foe.s || (own.s && own.d <= foe.d) ? { own: own.s } : { foe: foe.s };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!active()) return;
  const touch = e.pointerType === 'touch';
  if (touch) { usesTouch(); openMake(false); fingers.set(e.pointerId, [e.clientX, e.clientY]); }
  if (touch && fingers.size === 2) { // a second finger: zoom, or call off a drag
    if (act && act.kind === 'send' && act.moved) say('이동을 취소했습니다');
    drop(); act = { kind: 'pinch', ...grip() }; canvas.setPointerCapture(e.pointerId); return;
  }
  if (act) return;
  canvas.setPointerCapture(e.pointerId);
  const right = e.button === 2 || (e.button === 0 && e.ctrlKey), at = toView(e), own = touch && !battle.watch && touched(at).own;
  act = { kind: battle.watch ? 'pan' : own ? 'send' : touch ? 'touch' : e.button === 1 ? 'pan' : right ? 'order' : 'select', squad: own, from: at, screen: [e.clientX, e.clientY], last: [e.clientX, e.clientY], world: toWorld(at), moved: false, id: e.pointerId };
  if (act.kind === 'select') plan = null;
  if (e.button === 1) e.preventDefault();
});
function grip() { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, wide: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }
function pinch() {
  const g = grip(), step = stretched(g.wide / act.wide);
  cam.x -= (g.x - act.x) / scale; cam.y -= (g.y - act.y) / scale;
  if (step) { zoomAt(step, g.x, g.y); act.wide = g.wide; }
  act.x = g.x; act.y = g.y; hold();
}
let hover = null;
function moved(e) {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  const at = toView(e);
  if (!act) { hover = e.pointerType === 'touch' ? null : at; return; }
  if (act.kind === 'pinch') { if (fingers.size === 2) pinch(); return; }
  if (e.pointerId !== act.id) return;
  if (!act.moved && Math.hypot(e.clientX - act.screen[0], e.clientY - act.screen[1]) > 10 && !(act.group && $('groups').classList.contains('wide') && Math.abs(e.clientY - act.screen[1]) < 10)) { // a row of groups that scrolls sideways
    act.moved = true;
    if (act.group) { if (!tiedUp(act.group).every(s => picked.has(s))) pickGroup(act.group, multi); } // squadorder.js
    else if (act.kind === 'send' && !picked.has(act.squad)) pick([act.squad], multi);
  }
  if (!act.moved) return;
  if (act.kind === 'send') act.last = [e.clientX, e.clientY]; // carry() does the rest each frame
  else if (act.kind === 'pan' || act.kind === 'touch') { cam.x -= (e.clientX - act.last[0]) / scale; cam.y -= (e.clientY - act.last[1]) / scale; act.last = [e.clientX, e.clientY]; hold(); }
  else if (act.kind === 'select') {
    const x0 = Math.min(e.clientX, act.screen[0]), y0 = Math.min(e.clientY, act.screen[1]);
    boxSign.style.cssText = `display:block;left:${x0}px;top:${y0}px;width:${Math.abs(e.clientX - act.screen[0])}px;height:${Math.abs(e.clientY - act.screen[1])}px`;
  } else { const w = toWorld(at); act.face = Math.atan2(w.y - act.world.y, w.x - act.world.x); plan = planAt(act.world.x, act.world.y, act.face); }
}
function goalOf([x, y]) { // what a dragged squad would do if it were let go here
  const e = { clientX: x, clientY: y };
  if (inside(mini, e)) { const r = mini.getBoundingClientRect(); return { ...unprojectMap((x - r.left) / r.width * MAP_W, (y - r.top) / r.height * MAP_H) }; }
  if (!inside(canvas, e) || (phone.matches && y > $('squads').getBoundingClientRect().top)) return null;
  const at = toView(e), near = touched(at), house = !near.foe && chosen().some(usesHouse) && houseAt(at);
  if (near.own && near.own === act.squad && !act.card && Math.hypot(x - act.screen[0], y - act.screen[1]) < 34) return null; // back where it started
  if (!act.card && Math.hypot(x - act.screen[0], y - act.screen[1]) < 22) return null; // a finger that slipped, not an order
  const ride = near.own && near.own !== act.squad ? ridable(near.own) : null;
  return { ...spotAt(at), foe: near.foe, house: ride ? null : house || null, ride };
}
function carry(dt) { // each frame of a drag: scroll at the edges, show where the squad would stand
  if (!act || act.kind !== 'send' || !act.moved) return;
  const [x, y] = act.last, r = canvas.getBoundingClientRect(), low = phone.matches ? $('squads').getBoundingClientRect().top : r.bottom, right = Math.min(r.right, innerWidth), edge = 46;
  if (y > r.top && y < low && !inside(mini, { clientX: x, clientY: y })) {
    const push = (a, b, v) => v < a + edge ? (v - a - edge) / edge : v > b - edge ? (v - b + edge) / edge : 0;
    const px = push(r.left, right, x), py = act.card && !act.clear ? 0 : push(r.top, low, y);
    if (y < low - edge) act.clear = true; // a card starts at the lower edge; do not scroll until the finger has left it
    cam.x += px * 260 * dt; cam.y += py * 210 * dt; hold();
  }
  const g = act.goal = goalOf(act.last), key = g && !g.foe && !g.house && !g.ride ? `${g.x * 4 | 0},${g.y * 4 | 0}` : '';
  aimed = g && g.house || null; aimedCar = g && g.ride || null;
  if (!key) plan = null; else if (key !== act.key) plan = planAt(g.x, g.y);
  act.key = key;
}
function drawCarry(left, top) { // a dashed line from the squad to the finger, and a ring wide enough to show around it
  if (!act || act.kind !== 'send' || !act.moved || !act.goal) return;
  const g = act.goal, to = g.foe || g.ride || (g.house ? middle(g.house) : g), b = project(to.x, to.y, 0), color = g.foe || (g.house && !goesIn(g.house)) ? RED : YELLOW;
  for (const s of chosen()) {
    if (s.state === 'retreat') continue;
    const a = project(s.x, s.y, 0), d = Math.hypot(b.sx - a.sx, b.sy - a.sy);
    for (let r = 10 + clock * 14 % 8; r < d - 14; r += 8) for (let k = 0; k < 4; k++) flat(Math.round(lerp(a.sx, b.sx, (r + k) / d)) - left, Math.round(lerp(a.sy, b.sy, (r + k) / d)) - top, 2, 2, color);
  }
  const wide = Math.max(20, 36 / scale);
  for (let k = 0; k < 96; k++) { const x = Math.round(b.sx - left + Math.cos(k / 96 * 6.2832) * wide), y = Math.round(b.sy - top + Math.sin(k / 96 * 6.2832) * wide * .6); flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); }
}
function released(e) {
  fingers.delete(e.pointerId);
  if (act && act.kind === 'pinch') { if (!fingers.size) act = null; return; }
  if (!act || e.pointerId !== act.id) return;
  const a = act, at = toView(e);
  if (!active()) { drop(); return; }
  if (!a.card && tapPad(at, a)) { drop(); return; } // zombiescreen.js
  if (a.kind === 'send') {
    if (!a.moved) { const s = !a.card && (tapOwn(at) || a.squad); drop(); if (s) pick([s], multi); return; }
    a.last = [e.clientX, e.clientY]; const g = goalOf(a.last); drop();
    if (!g) return;
    if (!chosen().some(s => s.state !== 'retreat')) { hear('no'); say('후퇴 중에는 명령할 수 없습니다'); return; }
    if (g.foe) attack(g.foe); else if (g.ride) boardCar(g.ride); else if (g.house) siege(g.house); else command(g.x, g.y);
    setMulti(false); return;
  }
  const own = a.kind === 'touch' && !a.moved && tapOwn(at), to = a.moved ? a.world : spotAt(at), house = !a.moved && houseAt(at);
  act = null; boxSign.style.display = 'none';
  if (own) { pick([own], multi); return; }
  if (a.kind === 'select' && a.moved) {
    const x0 = Math.min(at[0], a.from[0]) + camLeft(), x1 = Math.max(at[0], a.from[0]) + camLeft(), y0 = Math.min(at[1], a.from[1]) + camTop(), y1 = Math.max(at[1], a.from[1]) + camTop();
    pick(mine().filter(s => s.men.some(m => { const p = project(m.x, m.y, 0); return p.sx > x0 && p.sx < x1 && p.sy - 8 > y0 && p.sy - 8 < y1; })), e.shiftKey);
  } else if (a.kind === 'select') { const s = squadAt(at, me); pick(s ? [s] : [], e.shiftKey); }
  else if (a.kind === 'order' || (a.kind === 'touch' && !a.moved)) {
    const foe = !a.moved && (a.kind === 'touch' ? touched(at).foe : squadAt(at, 1 - me));
    if (!chosen().length) say(a.kind === 'touch' ? (seamen() ? '배를 끌어 갈 곳에 놓으세요' : '분대를 끌어 갈 곳에 놓으세요') : seamen() ? '먼저 배를 선택하세요' : '먼저 분대를 선택하세요');
    else if (foe) attack(foe); else if (!a.moved && rideAt(at)) boardCar(rideAt(at)); else if (house && chosen().some(usesHouse)) siege(house); else command(to.x, to.y, a.moved ? a.face : undefined);
    if (a.kind === 'touch') setMulti(false);
  }
}
function calledOff(e) { fingers.delete(e.pointerId); if (!act || act.kind === 'pinch' || act.id === e.pointerId) { if (act && act.kind === 'pinch' && fingers.size) return; drop(); } }
for (const el of [canvas, $('cards'), $('groups')]) { el.addEventListener('pointermove', moved); el.addEventListener('pointerup', released); el.addEventListener('pointercancel', calledOff); }
// a second finger anywhere else on the screen also calls off a drag
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && act && act.kind === 'send' && act.id !== e.pointerId && e.target !== canvas) { if (act.moved) say('이동을 취소했습니다'); drop(); } }, true);
canvas.addEventListener('pointerleave', () => { hover = null; if (!act) plan = null; });
// a card is dragged up onto the ground in the same way; dragging it sideways scrolls the row
$('cards').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'), s = b && mine().find(q => q.slot === +b.dataset.k);
  if (e.pointerType !== 'touch' || !s || !active() || act) return;
  usesTouch(); openMake(false);
  act = { kind: 'send', card: true, squad: s, screen: [e.clientX, e.clientY], last: [e.clientX, e.clientY], moved: false, id: e.pointerId };
});
$('cards').addEventListener('pointermove', e => { if (act && act.card && act.moved && act.id === e.pointerId && !$('cards').hasPointerCapture(e.pointerId)) $('cards').setPointerCapture(e.pointerId); });

/* ---------- buttons for fingers ---------- */
function usesTouch() { document.body.classList.add('touch'); }
if (matchMedia('(pointer:coarse)').matches) usesTouch();
function setMulti(on) { multi = on; $('multi').setAttribute('aria-pressed', on); }
function openMake(on) { $('make').classList.toggle('open', on); $('open').setAttribute('aria-expanded', on); }
$('multi').addEventListener('click', () => { setMulti(!multi); if (multi) say('분대를 차례로 누르세요. 그중 하나를 끌면 함께 움직입니다'); });
$('all').addEventListener('click', () => pick(mine().filter(s => s.men.length)));
$('open').addEventListener('click', () => openMake(!$('make').classList.contains('open')));
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.code]) { down.add(e.code); e.preventDefault(); return; }
  if (!active()) return;
  const n = /^Digit([1-9])$/.exec(e.code), make = BUYS.find(b => b[1] === e.code);
  if (n && pickGroup(+n[1], e.shiftKey)) return;
  if (n) { const s = mine().find(q => q.slot === +n[1]); if (s) { if (picked.has(s) && picked.size === 1) focusOn(s); pick([s], e.shiftKey); } }
  else if (make) { if (e.code === 'Slash') e.preventDefault(); order(make[0]); } // some browsers search the page with it
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyR') retreat();
  else if (e.code === 'KeyF') pick(mine().filter(s => s.men.length));
  else if (e.code === 'Escape') pick([]);
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
function focusOn(s) { const p = project(s.x, s.y, 0); cam.x = p.sx; cam.y = p.sy; hold(); }
