// Choosing whom to fight on the start and result screens: the enemy's faction in a free battle or a campaign, and both factions when the computer plays both sides.
// Everywhere else the enemy is the usual one, otherSide() in faction.js. Two sides never have the same faction. The choice is kept in this browser.
'use strict';
let foePicked, campPicked; // foePicked(own): the enemy's faction for a new battle, or null for the usual one, asked by drawSides(); campPicked(): that of the first side while watching, asked by sidepick.js
{
  const KEY = 'pixelwar-foe', keys = Object.keys(FACTIONS), pick = { foe: 'random', yellow: 'allies', blue: 'axis' }, boxes = { foe: $('foepick'), yellow: $('campyellow'), blue: $('campblue') };
  const mode = () => $('mode').querySelector(':checked').value, own = () => document.querySelector('input[name=side]:checked').value, any = not => { const list = keys.filter(k => k !== not); return list[Math.random() * list.length | 0]; };
  let kept = null; // the enemy's faction while the same battle is started again
  try { const v = JSON.parse(localStorage.getItem(KEY)); for (const k in pick) if (v?.[k] === 'random' || keys.includes(v?.[k])) pick[k] = v[k]; } catch { /* private window or damaged: as above */ }
  function show() { // what is chosen, and nobody against himself
    if (pick.yellow !== 'random' && pick.yellow === pick.blue) pick.blue = otherSide(pick.yellow);
    const now = { ...pick, foe: pick.foe === own() ? 'random' : pick.foe };
    for (const [g, box] of Object.entries(boxes)) for (const input of box.querySelectorAll('input')) { input.checked = input.value === now[g]; if (g === 'foe') input.closest('label').hidden = input.disabled = input.value === own(); }
    boxes.foe.querySelector('.note').textContent = now.foe === 'random' ? `${mode() === 'conquest' ? '캠페인마다' : '판마다'} ${keys.filter(k => k !== own()).map(k => FACTIONS[k].name).join('이나 ')} 가운데 하나를 만납니다` : `${FACTIONS[now.foe].name}: ${FACTIONS[now.foe].line}`;
    for (const g of ['yellow', 'blue']) $('style' + g).querySelector('legend').textContent = `${pick[g] === 'random' ? g === 'yellow' ? '노랑' : '파랑' : FACTIONS[pick[g]].name} 성격`;
  }
  for (const [g, box] of Object.entries(boxes)) {
    box.insertAdjacentHTML('beforeend', ['random', ...keys].map(k => `<label><input type="radio" name="foe${g}" value="${k}">${k === 'random' ? '무작위' : FACTIONS[k].name}</label>`).join('') + (g === 'foe' ? '<p class="note"></p>' : ''));
    box.addEventListener('change', e => {
      const v = e.target.value, other = { yellow: 'blue', blue: 'yellow' }[g];
      if (other && v !== 'random' && pick[other] === v) pick[other] = pick[g] === 'random' || pick[g] === v ? otherSide(v) : pick[g]; // the two change places
      pick[g] = v; show();
      try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch { /* not kept */ }
    });
  }
  document.addEventListener('change', e => { if (['side', 'mode'].includes(e.target.name)) show(); });
  $('again').addEventListener('click', () => { kept = [sideOf(0), sideOf(1)]; }, true); // before save.js starts it
  campPicked = () => kept && battle.watch ? kept[0] : pick.yellow === 'random' ? any(pick.blue) : pick.yellow;
  foePicked = side => {
    const same = kept; kept = null;
    if (!['free', 'watch', 'conquest'].includes(mode())) return null;
    if (same && same[0] === side) return same[1];
    const v = mode() === 'watch' ? pick.blue : pick.foe;
    return v === 'random' || v === side ? any(side) : v;
  };
  show();
}
{ // a portrait of one of the Soviets or the Japanese may be asked for before they are all drawn: sovietlook.js, japanlook.js
  const plain = unitPortrait;
  unitPortrait = (canvas, n) => { if (n.look >= FIRST_JAPAN && !n.vehicle) readyJapan(); else if (n.look >= FIRST_SOVIET && !n.vehicle) readySoviets(); plain(canvas, n); };
}
