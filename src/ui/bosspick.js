// Choosing the commander on the start and result screens, and who leads the enemy. The rules are in boss.js.
// The radios are plain markup in index.html (#bosspick), six for each side; only those of the chosen faction are shown. The last choice for each side is kept in this browser.
'use strict';
const bossPicked = () => document.querySelector('input[name=boss]:checked')?.value || null;
let chooseBosses; // right after newBattle() and campaign.begin()
{
  const KEY = 'pixelwar-boss2', box = $('bosspick'), last = Object.fromEntries(Object.keys(FACTIONS).map(k => [k, bossesOf(k)[0] || null])); // who was chosen last, for each side
  const warns = { bennett: '낙하산이 빈 거점을 노립니다', rowan: '전차는 끝까지 잡아야 합니다', hart: '한곳에 모여 있지 마세요', lenz: '기관총으로 돌격을 막으세요', vogel: '정면을 피해 옆으로 돌아가세요', brandt: '전차를 오래 세워 두지 마세요',
    mason: '한 분대씩 끝까지 잡으세요', ashby: '표시된 분대는 잠시 뒤로 빼세요', burke: '좁은 길에 오래 서 있지 마세요', neumann: '울부짖는 로켓 소리가 나면 바로 흩어지세요', richter: '방송이 들리면 원 밖으로 물러나세요', schneider: '대전차포를 미리 세워 두세요',
    volkov: '예비대가 오기 전에 몰아붙이세요', sokolova: '조용할 때 옆을 살피세요', orlov: '포격이 시작되면 원 밖으로 나가세요', morozova: '밤 비행기 소리에 귀를 기울이세요', berezin: '전차 잔해 옆을 내주지 마세요', litvinov: '깃발마다 지킬 분대를 가까이 두세요',
    morisaki: '땅굴 출구를 찾으면 보병으로 밟아 무너뜨리세요', minase: '저격수나 정찰로 길을 먼저 살피세요', togashi: '서약이 끝날 때까지 거리를 두세요', shiomi: '큰 원이 보이면 멀리 물러나세요', hanabusa: '무전이 끊기기 전에 지원을 먼저 쓰세요', oribe: '쏘지 않는 전차는 가짜일지 모릅니다' };
  let kept = null; // the enemy's commander, while the same battle is started again
  const side = () => document.querySelector('input[name=side]:checked')?.value || 'allies';
  try { const v = JSON.parse(localStorage.getItem(KEY)); for (const k in last) if (BOSSES[v?.[k]]?.side === k) last[k] = v[k]; } catch { /* private window: the first ones */ }
  function show() {
    for (const input of box.querySelectorAll('input')) { const on = BOSSES[input.value].side === side(); input.closest('label').hidden = !on; input.disabled = !on; input.checked = on && input.value === last[side()]; }
    explain();
  }
  function explain() {
    const key = bossPicked(), b = BOSSES[key]; if (!b) return;
    $('bossnote').textContent = `${UNITS[key].name}(${b.arms})와 함께 싸웁니다. 전용 능력 ${CALLS[b.call].name}: ${b.about}`;
  }
  box.addEventListener('change', () => { last[side()] = bossPicked(); try { localStorage.setItem(KEY, JSON.stringify(last)); } catch { /* not kept */ } explain(); });
  document.addEventListener('change', e => { if (e.target.name === 'side') show(); });
  show();
  addEventListener('battlefieldready', () => box.querySelectorAll('label').forEach(l => showFace(l.querySelector('canvas'), l.querySelector('input').value, 84))); // facepics.js
  $('again').addEventListener('click', () => { kept = [sideOf(1), battle.boss?.[1] || null]; }, true); // before save.js starts it
  const SUITS = { rush: { allies: ['bennett', 'burke'], axis: ['lenz', 'richter'], soviet: ['volkov', 'sokolova'], japan: ['togashi', 'morisaki'] }, hold: { allies: ['hart', 'mason'], axis: ['vogel', 'neumann'], soviet: ['orlov', 'morozova'], japan: ['minase', 'shiomi'] }, armour: { allies: ['rowan', 'ashby'], axis: ['brandt', 'schneider'], soviet: ['berezin', 'litvinov'], japan: ['oribe', 'hanabusa'] } };
  const suits = t => { const list = SUITS[battle.style?.[t]]?.[sideOf(t)]; return list?.length ? list[Math.random() * list.length | 0] : anyBoss(t); }; // the computer's commander goes with how it fights (styles.js)
  chooseBosses = () => {
    if (battle.saga || undead() || atSea()) { kept = null; return; } // a story battle has its own company
    const watch = watchChosen(), stage = STAGES[battle.stage], foes = bossesOf(sideOf(1)), own = BOSSES[bossPicked()]?.side === sideOf(0) ? bossPicked() : last[sideOf(0)];
    const same = kept && kept[0] === sideOf(1) ? kept[1] : null; kept = null;
    // the enemy of a stage is always the same one, and a mission has its own script instead of a commander
    beginBoss(watch ? suits(0) : own, watch ? suits(1) : battle.mission ? null : stage ? foes[battle.stage % foes.length] : same || suits(1));
    const foe = battle.boss[1], mine = battle;
    if (foe && !watch && battle.style?.[1] === 'plain') setTimeout(() => { if (battle === mine && !battle.over) say(`적은 ${bossTitle(1)}입니다. ${warns[foe]}`); }, 3000); // after what is said at the very start; any other style is told by styleselect.js
  };
}
