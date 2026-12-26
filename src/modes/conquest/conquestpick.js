// How many armies fight for the land in a new conquest campaign, and which: chosen on the start page above the enemy's faction, which counts only in a campaign of two (foepick.js). The rules are in conquestarmies.js.
'use strict';
{
  const KEY = 'pixelwar-armies', keys = Object.keys(FACTIONS), boxes = { armies: $('armypick'), rivals: $('rivalpick') }, own = () => document.querySelector('input[name=side]:checked').value; // the choice is kept in this browser
  const pick = { armies: 2, out: 'random' };                    // out: who stays away from a war of three
  try { const v = JSON.parse(localStorage.getItem(KEY)); if ([2, 3, 4].includes(v?.armies)) pick.armies = v.armies; if (keys.includes(v?.out)) pick.out = v.out; } catch { /* private window or damaged: as above */ }
  const names = list => list.map(k => FACTIONS[k].name), NOTES = { 2: () => '적 한 군과 겨룹니다', 3: () => '세 군이 저마다 따로 싸웁니다. 다른 군끼리도 땅을 빼앗고, 마지막까지 사령부를 지킨 군이 이깁니다', 4: () => `${names(keys.filter(k => k !== own())).join(', ')}과 한꺼번에 겨룹니다. 다른 군끼리도 땅을 빼앗고, 마지막까지 사령부를 지킨 군이 이깁니다` };
  boxes.armies.insertAdjacentHTML('beforeend', [[2, '1대1'], [3, '3파전'], [4, '4파전']].map(([n, word]) => `<label><input type="radio" name="armies" value="${n}">${word}</label>`).join('') + '<p class="note"></p>');
  boxes.rivals.insertAdjacentHTML('beforeend', ['random', ...keys].map(k => `<label><input type="radio" name="rivals" value="${k}"><span></span></label>`).join(''));
  function show() { // the pairs that can be met by the faction that is chosen; each is known by who stays away
    const out = pick.out === own() ? 'random' : pick.out;
    for (const input of boxes.armies.querySelectorAll('input')) input.checked = +input.value === pick.armies;
    boxes.armies.querySelector('.note').textContent = NOTES[pick.armies]();
    for (const input of boxes.rivals.querySelectorAll('input')) {
      input.checked = input.value === out; input.closest('label').hidden = input.disabled = input.value === own();
      input.nextSibling.textContent = input.value === 'random' ? '무작위' : names(keys.filter(k => k !== own() && k !== input.value)).join(', ');
    }
  }
  for (const box of Object.values(boxes)) box.addEventListener('change', e => { if (e.target.name === 'armies') pick.armies = +e.target.value; else pick.out = e.target.value; show(); try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch { /* not kept */ } });
  document.addEventListener('change', e => { if (e.target.name === 'side') show(); });
  warring.rivals = side => { // for newWar(): the other armies, or null for a campaign of two
    if (pick.armies < 3) return null;
    const list = keys.filter(k => k !== side), out = pick.armies === 4 ? null : list.includes(pick.out) ? pick.out : list[Math.random() * list.length | 0];
    return list.filter(k => k !== out);
  };
  show();
}
