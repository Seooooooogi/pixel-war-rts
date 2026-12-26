// The numbers of the squads: on their cards, for the keys 1 to 9 and for the order of the row.
//   1        always the commander's guard, wherever there is a commander. While he is away the number waits for him, and nobody else gets it
//   others   the lowest free number, as before; the player puts them in another order by dragging a card along the row, or with Alt and a number
// Rules for other code: whatever gives a squad a number by itself begins to look at firstSlot(side, seat). Numbers given in any other way are put right by
// keepFirst(), once a step. s.slot is part of the battle: saved with it, and the same on every machine of an online match, so orderPlace() travels like
// any other order (lockstep.js). Nothing in the rules goes by it.
// Loaded after team.js, which is the last to change raise() and stepBosses(), and before lockstep.js.
'use strict';

/* ---------- the rules ---------- */
const chiefName = (t, seat) => { const S = battle.pair?.sides[t]; return (S ? S.boss[seat] : battle.boss?.[t]) || null; }; // whose guard has number 1 there
const firstSlot = (t, seat) => chiefName(t, seat) ? 2 : 1;
const rowOf = (t, seat) => squads.filter(s => s.team === t && s.men.length && !s.convoy && s.slot > 0 && s.seat === seat).sort((a, b) => a.slot - b.slot || a.id - b.id);
function guardFirst(t, seat) {
  const chief = chiefName(t, seat);
  if (!chief) return;
  const guard = squads.find(s => s.team === t && s.type === chief && s.men.length && s.seat === seat), front = squads.some(s => s !== guard && s.team === t && s.slot === 1 && s.men.length && !s.convoy && s.seat === seat);
  if (guard && guard.slot === 1 && !front || !guard && !front) return;
  const row = rowOf(t, seat).filter(s => s !== guard);
  if (guard) guard.slot = 1;
  row.reduce((least, s) => { s.slot = Math.max(s.slot, least); return s.slot + 1; }, 2); // the others keep their order and move up only as far as they must
}
function keepFirst() { for (const t of [0, 1]) if (battle.pair?.sides[t]) { guardFirst(t, 0); guardFirst(t, 1); } else guardFirst(t); }
function orderPlace(s, n) { // the squad goes where number n is now, and those between move over by one
  const row = rowOf(s.team, s.seat), chief = chiefName(s.team, s.seat), at = row.indexOf(s), low = row[0]?.type === chief ? 1 : 0;
  if (at < low) return false; // the guard itself stays
  const to = clamp(row.filter(o => o.slot <= n).length - 1, low, row.length - 1);
  if (to === at) return false;
  const slots = row.map(o => o.slot);
  row.splice(at, 1); row.splice(to, 0, s); row.forEach((o, k) => { o.slot = slots[k]; });
  return true;
}
{
  const begin = beginBoss, bosses = stepBosses;
  beginBoss = (...a) => { begin(...a); keepFirst(); };
  stepBosses = dt => { bosses(dt); keepFirst(); };
}

/* ---------- a card dragged along the row ---------- */
{
  const row = $('cards'), HOLD = 350; // milliseconds a finger rests on a card before it can be moved in a row that scrolls
  // no function declarations in here: the balance tool puts all files into one function, where those would replace others of the same name
  let sort = null, quiet = false; // sort: { s, id, touch, from: page position, on: is it being moved?, to: the squad whose place it would take, timer }
  const isChief = s => s.type === chiefName(s.team, s.seat);
  const inRow = e => { const r = row.getBoundingClientRect(); return e.clientY > r.top - 14 && e.clientY < r.bottom + 14; };
  const settle = () => { for (const b of row.children) { b.style.transform = ''; b.classList.remove('lifted'); } row.classList.remove('sorting'); };
  const stop = () => { if (!sort) return; clearTimeout(sort.timer); sort = null; settle(); };
  const lift = (e) => {
    if (isChief(sort.s)) { if (!sort.told) say('호위대는 늘 1번입니다'); sort.told = true; return; }
    sort.on = true; row.classList.add('sorting');
    if (act?.card) { act.moved = false; plan = null; aimed = null; aimedCar = null; } // not on its way to the battlefield after all
    if (e) show(e);
  };
  const show = (e) => { // the card under the pointer, the others in the places they would have
    const list = mine(), at = list.indexOf(sort.s), cards = [...row.children], low = isChief(list[0]) ? 1 : 0;
    if (at < 0 || cards.length !== list.length) { stop(); return; }
    const box = row.getBoundingClientRect(), dx = e.clientX - sort.from[0], dy = row.classList.contains('wide') || phone.matches ? 0 : e.clientY - sort.from[1];
    const x = e.clientX - box.left + row.scrollLeft, y = e.clientY - box.top, off = b => Math.abs(b.offsetLeft + b.offsetWidth / 2 - x) + 3 * Math.abs(b.offsetTop + b.offsetHeight / 2 - y);
    let to = at;
    cards.forEach((b, k) => { if (k >= low && off(b) < off(cards[to])) to = k; });
    sort.to = to === at ? null : list[to];
    const order = cards.map((b, k) => k); order.splice(at, 1); order.splice(to, 0, at);
    order.forEach((k, place) => { const b = cards[k], q = cards[place]; b.classList.toggle('lifted', k === at); b.style.transform = k === at ? `translate(${dx}px,${dy}px)` : k === place ? '' : `translate(${q.offsetLeft - b.offsetLeft}px,${q.offsetTop - b.offsetTop}px)`; });
  };
  const place = (s, n) => { if (orderPlace(s, n)) { hear('tick'); say(`${s.name}: 순서를 바꿨습니다`); } };
  row.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'), s = b && mine().find(q => q.slot === +b.dataset.k);
    if (!s || sort || !active() || e.button) return;
    sort = { s, id: e.pointerId, touch: e.pointerType === 'touch', from: [e.clientX, e.clientY], on: false, to: null, timer: 0 };
    if (sort.touch && row.classList.contains('wide')) sort.timer = setTimeout(() => { if (sort && !sort.on) { lift(); if (sort.on) { hear('tick'); row.children[mine().indexOf(sort.s)]?.classList.add('lifted'); } } }, HOLD);
  });
  addEventListener('pointermove', e => { // before controls.js, which would take it for a move order
    if (!sort || e.pointerId !== sort.id) return;
    const dx = Math.abs(e.clientX - sort.from[0]), dy = Math.abs(e.clientY - sort.from[1]);
    if (!active()) { stop(); return; }
    if (!sort.on) {
      if (sort.timer && Math.max(dx, dy) > 8) { clearTimeout(sort.timer); if (row.classList.contains('wide')) { stop(); return; } } // it scrolls, or the card goes up to the battlefield
      if (dx > 8 && dx > dy && inRow(e)) lift();
      if (!sort.on) return;
    }
    if (!inRow(e)) { // off the row: a finger takes the squad to the battlefield, a mouse has let the card go
      settle(); sort.on = false; sort.to = null;
      if (!sort.touch) stop();
      return;
    }
    if (!row.hasPointerCapture(e.pointerId)) try { row.setPointerCapture(e.pointerId); } catch { /* it has just been lifted */ }
    show(e); e.stopPropagation();
  }, true);
  addEventListener('pointerup', e => {
    if (!sort || e.pointerId !== sort.id) return;
    const { on, s, to } = sort;
    stop();
    if (!on) return;
    quiet = true; setTimeout(() => { quiet = false; }, 60); // the click that follows is not a choice
    if (act?.card) drop();
    if (to && s.men.length) place(s, to.slot);
    e.stopPropagation();
  }, true);
  addEventListener('pointercancel', e => { if (sort && e.pointerId === sort.id) stop(); }, true);
  addEventListener('blur', stop);
  row.addEventListener('click', e => { if (quiet) { quiet = false; e.stopImmediatePropagation(); } }, true);
  row.addEventListener('touchmove', e => { if (sort?.on) e.preventDefault(); }, { passive: false }); // the row must not scroll away under it
  row.addEventListener('contextmenu', e => { if (sort?.touch) e.preventDefault(); }); // a long press
  addEventListener('keydown', e => {
    const n = e.altKey && !e.metaKey && !e.ctrlKey && /^Digit([1-9])$/.exec(e.code);
    if (!n || !active() || battle.watch) return;
    e.preventDefault();
    const list = chosen(), s = list[0];
    if (list.length !== 1) { hear('no'); say('번호를 바꿀 분대를 하나만 고르세요'); return; }
    if (isChief(s) || +n[1] < firstSlot(s.team, s.seat)) { hear('no'); say('1번은 늘 호위대입니다'); return; }
    place(s, +n[1]);
  });
}
