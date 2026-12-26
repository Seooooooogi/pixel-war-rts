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

/* ---------- several squads tied into one group ---------- */
// s.group: 1 to 9, or nothing. A squad is in one group at most. Like s.slot it is part of the battle, so it is saved and comes back after a reload online;
// it travels as orderGroup() (lockstep.js), nothing in the rules goes by it, and only the owner's screen shows it. A key with a group picks the group, any other key its squad as before.
function orderGroup(s, n) {
  if (!(Number.isInteger(n) && n > 0 && n < 10)) n = 0;
  if ((s.group || 0) === n) return false;
  if (n) s.group = n; else delete s.group;
  return true;
}
const tiedIn = n => mine().filter(s => s.group === n);
const tiedUp = n => { const all = tiedIn(n), out = all.filter(s => !s.riding); return out.length ? out : all.slice(0, 1); }; // those that can take orders: whoever rides goes where the half-track goes
function tiedNow() { // the group that is picked, whole and with nobody else, or 0
  const list = chosen(), n = list[0]?.group, up = n ? tiedUp(n) : [];
  return n && up.length === list.length && up.every(s => picked.has(s)) ? n : 0;
}
function pickGroup(n, add) { // false: there is no such group
  const list = tiedUp(n);
  if (!list.length) return false;
  if (add) pick(list.every(s => picked.has(s)) ? list : list.filter(s => !picked.has(s)), true);
  else {
    if (tiedNow() === n) focusOn({ x: list.reduce((a, s) => a + s.x, 0) / list.length, y: list.reduce((a, s) => a + s.y, 0) / list.length });
    pick(list);
  }
  return true;
}
function freeTie(list) { // the number for the button: the group that is being enlarged, or that of a squad in it, so that its key goes on picking that squad
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9], free = all.filter(n => tiedIn(n).every(s => list.includes(s)));
  return all.find(n => tiedIn(n).length > 1 && tiedIn(n).every(s => list.includes(s))) || list.map(s => s.slot).sort((a, b) => a - b).find(n => free.includes(n)) || free[0] || 9;
}
function tieGroup(n, more) { // more: the squads join those already in it
  const list = chosen();
  if (!list.length) { hear('no'); say(seamen() ? '먼저 묶을 배를 고르세요' : '먼저 묶을 분대를 고르세요'); return; }
  n ||= freeTie(list);
  const others = tiedIn(n).filter(s => !list.includes(s)), count = list.length + (more ? others.length : 0);
  if (!more) for (const s of others) orderGroup(s, 0);
  for (const s of list) orderGroup(s, n);
  hear('tick'); setMulti(false);
  say(count === 1 ? `${list[0].name}: ${n}번 부대로 지정했습니다` : `${seamen() ? `배 ${count}척을` : `분대 ${count}개를`} ${n}번 부대로 묶었습니다`);
}
function untieGroup(n) { for (const s of tiedIn(n)) orderGroup(s, 0); hear('tick'); say(`${n}번 부대를 풀었습니다`); }
let tiesShown = '';
function refreshGroups() { // from refreshPanels(): the row of groups, and the number on each card
  const list = mine(), now = tiedNow(), ties = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, list.filter(s => s.group === n).length]).filter(t => t[1]), key = ties.join(' ') + (seamen() ? 's' : ''), row = $('groups'), tie = $('tie');
  if (key !== tiesShown) { tiesShown = key; $('ties').innerHTML = ties.map(([n, k]) => `<button type="button" data-g="${n}" aria-label="${n}번 부대, ${seamen() ? `배 ${k}척` : `분대 ${k}개`}"><b>${n}</b><span>${seamen() ? `${k}척` : `${k}분대`}</span></button>`).join(''); }
  for (const b of $('ties').children) b.setAttribute('aria-pressed', +b.dataset.g === now);
  tie.hidden = !now && chosen().length < 2; tie.firstChild.data = now ? '풀기' : '묶기'; tie.querySelector('span').hidden = !!now;
  row.hidden = tie.hidden && !ties.length; row.classList.toggle('wide', row.scrollWidth > row.clientWidth + 1);
  list.forEach((s, k) => { const b = $('cards').children[k]; if (b && b.dataset.g !== String(s.group || '')) b.dataset.g = s.group || ''; });
}
const TIE_DIGITS = ['010110010010111', '111001111100111', '111001011001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111']; // three by five
function drawTie(s, x, y) { // from drawBadges(): the number of the group, right of the badge and of its rank
  if (!s.group || s.team !== me || !isOwn(s) || battle.watch) return;
  const at = x + (!s.rank ? 14 : s.rank === TOP_RANK ? 25 : 21);
  flat(at, y - 1, 7, 11, INK); flat(at + 1, y, 5, 9, YELLOW);
  for (let k = 0; k < 15; k++) if (TIE_DIGITS[s.group - 1][k] === '1') flat(at + 2 + k % 3, y + 2 + (k / 3 | 0), 1, 1, INK);
}
{
  const row = $('groups');
  row.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !active()) return;
    if (b.id !== 'tie') pickGroup(+b.dataset.g, e.shiftKey || multi); else if (tiedNow()) untieGroup(tiedNow()); else tieGroup();
    b.blur();
  });
  row.addEventListener('pointerdown', e => { // a finger drags a group to the battlefield as it does a card, see controls.js
    const n = +e.target.closest('button')?.dataset.g, s = n && tiedUp(n)[0];
    if (e.pointerType !== 'touch' || !s || !active() || act) return;
    usesTouch(); openMake(false);
    act = { kind: 'send', card: true, group: n, squad: s, screen: [e.clientX, e.clientY], last: [e.clientX, e.clientY], moved: false, id: e.pointerId };
  });
  row.addEventListener('pointermove', e => { if (act && act.group && act.moved && act.id === e.pointerId && !row.hasPointerCapture(e.pointerId)) row.setPointerCapture(e.pointerId); });
  row.addEventListener('contextmenu', e => e.preventDefault()); // a long press
  // Tab held and a number. Ctrl and a number does the same where it arrives: in a browser on Windows it goes to another tab, and the page cannot stop that
  let tab = false;
  addEventListener('keydown', e => { // before controls.js, for which the number alone picks a squad
    if (e.metaKey || e.altKey || !active() || battle.watch || teaching && battle.teaches !== 'groups') return;
    if (e.code === 'Tab' && !e.ctrlKey) { tab = true; if (chosen().length) e.preventDefault(); return; } // with nobody picked it goes from button to button, as everywhere
    const n = (tab || e.ctrlKey) && /^Digit([1-9])$/.exec(e.code);
    if (!n) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (tab) document.activeElement?.blur(); // Tab had gone to a button, and Space would press it
    if (!e.repeat) tieGroup(+n[1], e.shiftKey);
  }, true);
  addEventListener('keyup', e => { if (e.code === 'Tab') tab = false; }, true);
  addEventListener('blur', () => { tab = false; }); // Alt and Tab: the release never comes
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
