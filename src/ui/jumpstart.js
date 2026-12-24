// A battle that begins in the air: chosen on the start screen of a free battle or of one that is only watched ("시작 방식").
// Both sides then have, beside their usual squads at the headquarters, a squad of paratroopers on its way to each star, coming down on its own side of it.
// The drop itself is in paratroop.js. Nothing here has to be saved: once begun, the drops are part of the battle.
'use strict';
function beginJumps() { // right after newBattle(), when it is settled which sides fight
  const stars = POINTS.map((p, k) => [p, k]).filter(([p]) => p.kind === 'victory').slice(0, CHUTE.most);
  for (const t of [0, 1]) {
    const [bx, by] = BASES[t], near = stars.map(([p, k]) => [Math.hypot(p.x - bx, p.y - by), p, k]).sort((a, b) => a[0] - b[0]);
    near.forEach(([d, p, k], n) => {
      for (const back of [8, 10, 6, 12, 4]) { // steps from the star towards home
        const [x, y] = freeNear(p.x + (bx - p.x) / d * Math.min(back, d - 6), p.y + (by - p.y) / d * Math.min(back, d - 6));
        if (JUMP_RULES.where(t, x, y)) continue;
        jumpIn(t, x, y, { yaw: Math.atan2(by - p.y, bx - p.x) + Math.PI / 2, left: 6 + n * 1.5, plan: k });
        return;
      }
    });
  }
}
{
  const KEY = 'pixelwar-start', box = $('startpick'), plain = chooseBosses, picked = () => box.querySelector('input:checked').value === 'jump';
  const fits = () => !chart.indoor && !chart.naval && !battle.mission && !battle.saga && battle.stage === undefined && (watchChosen() || $('mode').querySelector('[value=free]').checked);
  try { if (localStorage.getItem(KEY) === 'jump') box.querySelector('[value=jump]').checked = true; } catch { /* private window: from the headquarters */ }
  const explain = () => { box.querySelector('.note').textContent = chart.indoor ? '실내 전장에서는 강하할 수 없어 본부에서 시작합니다' : picked() ? '양쪽 모두 공수부대가 ★마다 한 분대씩 낙하산으로 내리며 시작합니다' : '본부에서 두 분대로 시작합니다'; };
  box.addEventListener('change', () => { try { localStorage.setItem(KEY, picked() ? 'jump' : 'base'); } catch { /* not kept */ } explain(); });
  addEventListener('mapchange', explain); explain();
  chooseBosses = () => { // controls.js calls it once a match of any kind has been set up
    plain();
    if (picked() && fits()) { beginJumps(); say('양쪽 공수부대가 ★ 가까이 내립니다'); }
    const own = support().list.find(a => a.free && a.team === me);
    if (own) queueMicrotask(() => focusOn(own)); // look at them first, not at the headquarters
  };
}
