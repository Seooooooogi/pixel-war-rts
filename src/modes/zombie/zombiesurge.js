// The rule that only the avenue of the dead has: the great surge. Every minute or so a siren, and then a front of them right across the street, as wide as it is and many deep.
// Goes with zombieavenue.js. What it keeps is plain data in battle.mission.surge: at (when the next one comes), n (how many have come), left and load (of the one coming in), told.
'use strict';
const SURGE = {
  first: 38, every: [66, 50], ripe: 12,   // seconds to the first one, and between two at the beginning and after so many of them
  warn: 9, long: 5,                       // seconds from the siren to the first of them, and in which all of them come in
  many: [90, 28, 420],                    // how many come in the first one, how many more each time, at most
  pace: [1.15, .22], from: [-34, 2.6],    // steps of the common ones, more alike than usual so that they stay a front; where they begin and how deep
};
const surgeOf = m => m.surge ||= { at: SURGE.first, n: 0, left: 0, load: 0, told: false };
function stepSurge(m, dt) {
  const r = surgeOf(m), lost = m.gates.every(g => g.hp <= 0 || g.x > chart.lines[0]);
  if (lost !== !!m.fellBack) { m.fellBack = lost; if (lost && !m.told.inner) { m.told.inner = true; hear('alarm'); tell('바깥 벽이 무너졌습니다. 안쪽 벽에서 버티세요'); } }
  if (!r.told && battle.time > r.at - SURGE.warn) { r.told = true; hear('siren'); shakeFrom(chart.lines[0], 0, .35); tell(`${SURGE.warn}초 뒤 좀비 대군이 대로를 가득 메우고 몰려옵니다`); }
  if (battle.time < r.at) return;
  if (r.told && !r.left && !r.load) { r.left = Math.round(manyOf(SURGE.many, r.n, m) * (m.more || 1)); r.load = 0; r.all = r.left; shakeFrom(chart.lines[0], 0, .5); }
  r.load += dt * r.all / SURGE.long;
  let room = mostDead() - deadCount();
  for (; r.load >= 1 && r.left > 0; r.load--) {
    r.left--;
    if (room-- <= 0) continue; // the street is full
    const kind = kindNow(battle.time - ZOMBIE.first), o = rouse(kind, ...freeNear(SURGE.from[0] + Math.random() * SURGE.from[1], (Math.random() * 2 - 1) * (chart.post[1] - .8)), .3 + Math.random() * .5);
    if (kind === 'walker') o.pace = SURGE.pace[0] + Math.random() * SURGE.pace[1];
  }
  if (r.left <= 0) { r.n++; r.left = r.load = 0; r.told = false; r.at = battle.time + lerp(...SURGE.every, Math.min(1, r.n / SURGE.ripe)); }
}
OWN.avenue = {
  step: stepSurge, first: m => m.surge?.told, // first: this news before that of broken gates
  news(m) {
    const r = m.surge; if (!r) return null;
    if (r.told) return r.left > 0 ? ['좀비 대군이 쏟아져 들어옵니다', 'bad'] : [`좀비 대군까지 ${Math.max(1, Math.ceil(r.at - battle.time))}초`, 'bad'];
    const big = ZOMBIE.tiger * (m.tigers + 1) - battle.time, next = Math.ceil(r.at - battle.time);
    return big < ZOMBIE.warn ? null : [`다음 대군까지 ${next}초`, next > 30 ? '' : 'good'];
  },
};
