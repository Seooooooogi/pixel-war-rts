// Choosing how the enemy fights on the start and result screens, and telling the player which style it turned out to be.
// The styles themselves are in styles.js. A stage has its own in STAGES (style: 'rush'), so nothing is chosen there.
'use strict';
let styleStory; // called from controls.js: a sentence about the enemy for the pause and result screens
{
  const KEY = 'pixelwar-style', groups = Object.keys(stylePick), order = ['random', ...RANDOM_STYLES, 'plain'];
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    for (const g of groups) if (order.includes(v?.[g])) stylePick[g] = v[g];
  } catch { /* private window or damaged: a surprise each time */ }
  for (const g of groups) {
    const box = $('style' + g);
    box.insertAdjacentHTML('beforeend', order.map(k => `<label><input type="radio" name="style${g}" value="${k}"${stylePick[g] === k ? ' checked' : ''}>${k === 'random' ? '무작위' : STYLES[k].name}</label>`).join('') + '<p class="note"></p>');
    const explain = () => { const k = stylePick[g]; box.querySelector('.note').textContent = k === 'random' ? '판마다 돌격형, 방어형, 기갑형 가운데 하나가 나옵니다' : STYLES[k].about; };
    explain();
    box.addEventListener('change', e => {
      stylePick = { ...stylePick, [g]: e.target.value };
      explain();
      try { localStorage.setItem(KEY, JSON.stringify(stylePick)); } catch { /* not kept */ }
    });
  }

  const shows = () => battle.style && battle.style[1] !== 'plain' && !battle.watch && !battle.lesson && !battle.mission && !chart.naval && !chart.indoor; // the advice is for fighting in the open
  styleStory = () => shows() ? ` 적은 ${STYLES[battle.style[1]].name}입니다.${battle.over ? '' : ` ${STYLES[battle.style[1]].about}. ${STYLES[battle.style[1]].tip}.`}` : '';
  const TELL = 7, plain = step; // seconds into the match, when the first words on the screen are gone
  step = dt => {
    plain(dt);
    if (battle.time < TELL || battle.styleTold || battle.over) return;
    battle.styleTold = true;
    if (shows()) say(`정찰 보고: 적은 ${STYLES[battle.style[1]].name}${bossOf(1) ? `, ${bossTitle(1)}` : ''}. ${STYLES[battle.style[1]].tip}`);
  };
}
