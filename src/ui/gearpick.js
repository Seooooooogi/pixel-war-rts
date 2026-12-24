// Choosing a weapon for the squads picked: the button beside the other orders, its small menu, the keys [ and ], and the mark on a squad's card.
'use strict';
const GEAR_KEYS = [['auto', 'BracketLeft', '['], ['tube', 'BracketRight', ']']];
const gearButton = $('gear'), gearMenu = $('gearmenu');
const gearSquads = () => chosen().filter(s => takesGear(s) && !s.gear && !s.gearing);
const canGear = () => active() && !battle.lesson && !battle.watch;
function nameGears() { // the two factions have different ones
  if (gearMenu.dataset.side === sideOf(me)) return;
  gearMenu.dataset.side = sideOf(me);
  gearMenu.innerHTML = GEAR_KEYS.map(([kind, , key]) => { const g = gearFor(me, kind); return `<button type="button" data-kind="${kind}" data-icon="${kind}"><b>${g.name}<span class="mouse"> (${key})</span></b><span>${g.line}</span><span class="cost">인력 ${g.manpower}, 연료 ${g.fuel}</span></button>`; }).join('');
}
function openGear(on) {
  gearMenu.hidden = !on; gearButton.setAttribute('aria-expanded', on);
  if (!on) return;
  nameGears(); stopPlacing(); openDig(false); aimStrike(false); openCalls(false); openMake(false);
  document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px');
}
function giveGear(kind) { // every squad picked that can have it, as far as the stock goes
  const list = gearSquads(), first = chosen()[0], given = list.filter(s => orderGear(s, kind));
  if (given.length) {
    hear('ack'); openGear(false);
    say(`${given.length > 1 ? `${given.length}개 분대` : given[0].name}: ${GEAR.time}초 뒤 ${josa(gearFor(me, kind).name, '을', '를')} 받습니다`);
  } else { hear('no'); say(first ? whyNotGear(list.find(s => takesGear(s, kind)) || list[0] || first, kind) : '먼저 소총 분대나 돌격 분대를 고르세요'); }
}
gearButton.addEventListener('click', () => { gearButton.blur(); if (canGear()) openGear(gearMenu.hidden); });
gearMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (b && canGear()) { b.blur(); giveGear(b.dataset.kind); } });
for (const id of ['open', 'strike', 'dig']) $(id).addEventListener('click', () => openGear(false));
canvas.addEventListener('pointerdown', () => { if (!gearMenu.hidden) openGear(false); }, true);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || !canGear()) return;
  const k = GEAR_KEYS.find(k => k[1] === e.code);
  if (k) giveGear(k[0]); else if (e.code === 'Escape') openGear(false);
});
function refreshGear() { // from refreshPanels()
  const list = canGear() ? gearSquads() : [];
  gearButton.hidden = !list.length;
  if (!list.length && !gearMenu.hidden) openGear(false);
  gearButton.classList.toggle('no', list.length > 0 && !list.some(s => !whyNotGear(s, 'auto') || !whyNotGear(s, 'tube')));
  if (!gearMenu.hidden) for (const b of gearMenu.children) b.classList.toggle('no', !list.some(s => !whyNotGear(s, b.dataset.kind)));
}
function showGear(card, s) {
  let el = card.querySelector('.gearmark');
  if (!el) { card.querySelector('b').insertAdjacentHTML('beforeend', '<span class="gearmark"></span>'); el = card.querySelector('.gearmark'); }
  if ((el.dataset.icon || '') === (s.gear || '')) return;
  if (s.gear) { el.dataset.icon = s.gear; el.title = gearOf(s).name; } else delete el.dataset.icon;
}
