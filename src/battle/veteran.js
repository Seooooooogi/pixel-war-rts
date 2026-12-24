// Veteran squads: experience earned in this battle, three ranks, what each rank gives, and how it is shown.
// Experience is counted in the price of what was destroyed, against the squad's own price, so any unit type in UNITS works without an entry here.
// It belongs to the squad: replacements keep it, and it is gone only when the whole squad is. Both sides live by the same rules.
'use strict';
const VET = {
  need: [1.5, 5, 12],             // experience for each rank, in multiples of the squad's own price
  ease: .4,                        // those with a slow weapon (seconds between shots over `slow`) need only this share of it
  slow: 2.5,
  prize: .35,                      // extra experience for hurting a veteran, for each of its ranks: the side that is behind catches up
  fuel: 1.5,                       // one fuel counts as this much manpower
  scare: .12,                      // a squad frightened from calm to pinned counts as this share of its price
  names: ['', '숙련', '고참', '정예'],
  aim: [1, 1.12, 1.12, 1.12],      // chance to hit; mortar shells land closer
  nerve: [1, 1, .75, .75],         // suppression taken
  hurt: [1, 1, .9, .9],            // damage taken
  pace: [1, 1, 1, 1.15],           // rate of fire
  news: ['', '명중률이 올랐습니다', '제압과 피해를 덜 받습니다', '더 빠르게 사격합니다'],
  show: 1.8,                       // seconds the promotion is shown over the squad
};
LOUD.promote = [.3, .3];
RECIPES.promote = [1, () => notes([[0, 523, .07], [.09, 659, .07], [.18, 784, .28]])];
todo.push('promote');

const priceOf = type => UNITS[type].manpower + UNITS[type].fuel * VET.fuel;
const needOf = (s, rank) => VET.need[rank] * (armsOf(s).every[0] > VET.slow ? VET.ease : 1);
const aimOf = s => battle.aim[s.team] * VET.aim[s.rank] * orderAim(s) * skyAim * windowAim(s);
const paceOf = s => VET.pace[s.rank] * orderFire(s); // boss.js
const prize = q => (priceOf(q.type) + gearWorth(q)) * (1 + q.rank * VET.prize);
const titled = s => s.rank ? `${VET.names[s.rank]} ${s.name}` : s.name;

function earn(s, worth) {
  if (!s || !s.men.length || battle.lesson) return; // no ranks in the first lesson
  s.xp += worth / priceOf(s.type);
  while (s.rank < 3 && s.xp >= needOf(s, s.rank)) {
    s.rank++; s.rose = battle.time;
    if (s.team === me) { hear('promote'); tell(`${s.name}: ${VET.names[s.rank]} 진급, ${VET.news[s.rank]}`); }
  }
}
function wound(o, damage, by) { // every loss of health from enemy fire goes through here; by: the squad that caused it, if known
  const q = o.squad, had = o.hp;
  o.hp -= damage * VET.hurt[q.rank] * orderHurt(q) * (q.convoy ? q.shield ?? MISSION.convoy.armor : 1);
  if (by && by.team !== q.team) earn(by, (had - Math.max(0, o.hp)) / o.max * prize(q) / q.size);
}
function frighten(q, amount, by) { // and every bit of suppression through here
  const had = q.fear;
  q.fear = Math.min(100, had + amount * VET.nerve[q.rank] * orderNerve(q));
  if (by && by.team !== q.team) earn(by, (q.fear - had) / 100 * VET.scare * prize(q));
}

/* ---------- the computer ---------- */
const vetStrength = s => 1 + (s.rank || 0) * .12;                    // a remembered squad may have no rank
const breakPoint = s => isGuard(s) ? GUARD.breaks : s.rank > 1 && !isTank(s) ? .5 : isTank(s) ? .28 : .4; // share of the squad left when it pulls out; veterans are worth saving

/* ---------- the picture ---------- */
const CHEVRON = [[2, 0], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [3, 2], [4, 2]];
function drawRank(s, x, y) { // x, y: the badge's corner; the stripes stand to its right
  const age = battle.time - (s.rose ?? -99), fresh = age < VET.show;
  if (!s.rank) return;
  const h = s.rank * 4 + 1;
  flat(x + 14, y + 10 - h, 7, h, INK);
  for (let n = 0; n < s.rank; n++) for (const [i, j] of CHEVRON) flat(x + 15 + i, y + 6 - n * 4 + j, 1, 1, YELLOW);
  if (!fresh) return;
  const up = STILL ? 14 : Math.round(9 + 14 * Math.min(1, age / .7)), cx = x + 6, cy = y - up; // a large stripe rises over the squad
  for (const grow of [1, 0]) for (const [i, j] of CHEVRON) flat(cx - 5 + i * 2 - grow, cy + j * 2 - grow, 2 + grow * 2, 2 + grow * 2, grow ? INK : YELLOW);
}
const stripes = rank => `<svg viewBox="0 0 ${rank * 6 - 1} 3" width="${(rank * 6 - 1) * 2}" height="6" shape-rendering="crispEdges" role="img" aria-label="${VET.names[rank]}"><path d="${Array.from({ length: rank }, (_, n) => CHEVRON.map(([i, j]) => `M${n * 6 + i} ${j}h1v1h-1z`).join('')).join('')}"/></svg>`;
function showRank(card, s) { // stripes beside the name, and a thin line for the way to the next rank
  let el = card.querySelector('.rank');
  if (!el) { card.insertAdjacentHTML('beforeend', '<i class="xp"><i></i></i>'); card.querySelector('b').insertAdjacentHTML('beforeend', ' <span class="rank"></span>'); el = card.querySelector('.rank'); }
  if (el.dataset.rank !== String(s.rank)) {
    el.dataset.rank = s.rank; el.innerHTML = s.rank ? stripes(s.rank) : '';
    card.title = s.rank ? `${VET.names[s.rank]}: ${VET.news.slice(1, s.rank + 1).join(', ')}` : '';
  }
  const from = s.rank ? needOf(s, s.rank - 1) : 0, to = s.rank < 3 ? needOf(s, s.rank) : 0;
  card.querySelector('.xp i').style.width = (to ? clamp((s.xp - from) / (to - from), 0, 1) * 100 : 100) + '%';
}
