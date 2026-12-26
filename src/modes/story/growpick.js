// The commander on the story's page: choosing one, and what he learns. Called by sagascreen.js with an empty box, the company and what to do after a change.
'use strict';
function sagaBoss(box, company, changed) {
  const b = company.boss, side = taleOf(company).side, face = (c, name) => showFace(c, name, 84); // facepics.js
  if (!b) {
    const list = Object.keys(BOSSES).filter(k => BOSSES[k].side === side);
    box.innerHTML = `<h2>함께 갈 지휘관을 고르세요</h2><div class="three">${list.map(k => `<button type="button" data-boss="${k}"><canvas aria-hidden="true"></canvas><b>${BOSSES[k].name}</b><small>${CALLS[BOSSES[k].call].name}. ${BOSSES[k].line}</small></button>`).join('')}</div>`;
    box.querySelectorAll('canvas').forEach((c, k) => face(c, list[k]));
  } else {
    const p = BOSSES[b.name], pick = toLearn(b), next = GROWTH.after[b.skills.length];
    box.innerHTML = `<h2>지휘관</h2><div class="chief"><canvas aria-hidden="true"></canvas><div><b>${p.name}</b><p>${b.rank ? `${rankWords(b.rank)} ` : ''}${UNITS[b.name].name}, 전용 능력 ${CALLS[p.call].name}</p>${b.skills.length ? `<p>배운 능력: ${b.skills.map(k => skillOf(k).name).join(', ')}</p>` : ''}${!pick && next ? `<p>${next - b.wins}번 더 이기면 새 능력을 배웁니다</p>` : ''}</div></div>
      ${pick ? `<div class="skills"><p>새 능력을 하나 고르세요</p>${pick.map(k => `<button type="button" data-skill="${k}"><b>${skillOf(k).name}</b><small>${skillOf(k).about}</small></button>`).join('')}</div>` : ''}${b.wins ? '' : '<button type="button" class="again" data-again>다른 지휘관 고르기</button>'}`;
    face(box.querySelector('canvas'), b.name);
  }
  box.onclick = e => {
    const q = e.target.closest('button'); if (!q) return;
    if (q.dataset.boss) company.boss = newChief(q.dataset.boss); else if (q.dataset.skill) chiefLearns(company.boss, q.dataset.skill); else delete company.boss;
    changed();
  };
}
