// What the player sees of the survival mode beyond the mission bar: the record on the start screen, the button that calls the next attack,
// the ways the enemy will come, and the words after the battle. The rules are in survival.js; choosing the mode is in stages.js, with the other modes.
// Records are kept in this browser: for each map, by its name, the most attacks withstood on each level.
'use strict';
const survival = (() => {
  const KEY = 'pixelwar-survival', LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], button = $('nextwave'), box = $('survivalbest');
  let saved = {};
  try { const v = JSON.parse(localStorage.getItem(KEY)); for (const m of MAPS) if (Array.isArray(v?.[m.name])) saved[m.name] = LEVELS.map((_, l) => l).map(l => Number.isInteger(v[m.name][l]) && v[m.name][l] > 0 ? v[m.name][l] : 0); } catch { /* private window or damaged: no records yet */ }
  const best = (level, name = chart.name) => saved[name]?.[level] || 0;

  /* ---------- the record ---------- */
  survivalNews = m => { // kept at once, so a match given up or left counts as far as it came
    const level = battle.level;
    m.before ??= best(level); // what there was to beat when this battle began
    if (replaying || m.held <= best(level)) return;
    saved[chart.name] = LEVELS.map((_, l) => l).map(l => l === level ? m.held : best(l));
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not kept */ }
    if (m.before && m.held === m.before + 1) setTimeout(() => { if (surviving() && !battle.over) say(`새 기록입니다. 지금까지 ${m.before}번째가 최고였습니다`); }, 2700); // after the news of the attack itself
  };
  function show() {
    const all = MAPS.map(m => [m.name, Math.max(...LEVELS.map((_, l) => l).map(l => best(l, m.name)))]).filter(q => q[1]).sort((a, b) => b[1] - a[1])[0];
    box.innerHTML = `<p><b>${chart.name} 최고 기록</b></p><p>${LEVELS.map((name, l) => `<span>${name} <b>${best(l) ? `${best(l)}번째` : '없음'}</b></span>`).join('')}</p>${all && all[0] !== chart.name ? `<p>모든 전장에서 가장 오래 버틴 기록은 ${all[0]} ${all[1]}번째 공격입니다.</p>` : ''}`;
  }
  for (const name of ['mapchosen', 'battlefieldready']) addEventListener(name, show);
  new MutationObserver(show).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });
  show();

  /* ---------- during the battle ---------- */
  const plain = showMission;
  showMission = () => {
    plain();
    const m = battle.mission, on = surviving() && m.beaten && m.left >= 4 && !battle.over;
    if (button.hidden === on) button.hidden = !on;
    if (on) button.lastChild.textContent = `인력 +${Math.round((m.left - 3) * MISSION.survive.early)}`;
  };
  button.addEventListener('click', () => {
    button.blur();
    if (!running || battle.over) return;
    const pay = callWave();
    if (pay) { button.hidden = true; hear('ack'); say(`다음 공격을 불렀습니다. 인력 ${pay}을 받았습니다`); }
  });
  $('help').addEventListener('click', () => { if (surviving() && !$('panel').hidden) $('missiongoal').innerHTML = MISSIONS.survive.goals.map(t => `<li>${t}</li>`).join(''); });

  const telling = m => !battle.over && (m.beaten || m.left < 30); // only while it helps to prepare
  function pointer(x, y, color, left, top) { // an arrow at the edge of the picture towards a place out of sight
    const p = project(x, y, 0), sx = p.sx - left, sy = p.sy - top;
    if (sx > 0 && sy > 0 && sx < VW && sy < VH) return false;
    const px = Math.round(clamp(sx, 14, VW - 14)), py = Math.round(clamp(sy, 14, VH - 14)), a = Math.atan2(sy - py, sx - px), c = Math.cos(a), s = Math.sin(a);
    for (const [grow, tone] of [[2, INK], [0, color]]) for (let r = -5 - grow; r <= 7 + grow; r += .5) { const half = (7 + grow - r) * .55; for (let w = -half; w <= half; w += .5) flat(Math.round(px + c * r - s * w), Math.round(py + s * r + c * w), 1, 1, tone); }
    return true;
  }
  Object.assign(MISSION_PLAY.survive, {
    ground(m, left, top) { // the way the next attack will take
      if (!telling(m)) return;
      const beat = STILL ? 0 : Math.floor(clock * 4) % 4; // the dashes run towards the star
      for (const k of m.next.gates) m.gates[k].route.forEach(([x, y], n) => {
        if ((n + 4 - beat) % 4 > 1) return;
        const p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
        flat(sx - 2, sy - 1, 5, 4, INK); flat(sx - 1, sy, 3, 2, RED);
      });
    },
    over(m, left, top) {
      if (telling(m)) for (const k of m.next.gates) {
        const g = m.gates[k];
        if (!pointer(g.x, g.y, RED, left, top)) marker(g.x, g.y, RED, left, top);
      }
      const p = POINTS[MISSION.survive.point]; pointer(p.x, p.y, YELLOW, left, top);
    },
    mini(m) {
      if (!telling(m)) return;
      mctx.fillStyle = '#de4a3a';
      for (const k of m.next.gates) m.gates[k].route.forEach(([x, y], n) => { if (n % 4 < 2) { const p = project(x, y, 0); mctx.fillRect(p.sx / MINI | 0, p.sy / MINI | 0, 2, 2); } });
    },
  });

  /* ---------- afterwards ---------- */
  function over() { // from campaign.over(), right after the result is shown
    const m = battle.mission, first = m.before ?? best(battle.level);
    $('title').textContent = m.held > first ? `새 기록: ${m.held}번째 공격까지` : `${m.held}번째 공격까지 버팀`;
    if (!m.held) $('title').textContent = '첫 공격에 무너짐';
    if (m.held && m.held <= first) $('story').textContent += m.held === first ? ' 최고 기록과 같습니다.' : ` 최고 기록은 ${first}번째 공격입니다.`;
    show();
  }
  return { over, best };
})();
