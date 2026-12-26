// Veteran squads: experience earned in this battle, ten ranks, what each rank gives, and how it is shown.
// Experience is counted in the price of what was destroyed, against the squad's own price, so any unit type in UNITS works without an entry here.
// It belongs to the squad: replacements keep it, and it is gone only when the whole squad is. Both sides live by the same rules.
'use strict';
const VET = {
  need: [1.5, 5, 12, 19, 27, 36, 45, 55, 65, 75], // experience for each rank, in multiples of the squad's own price. One battle brings its best squad to about the fourth; the tenth takes about as long as a story
  ease: .4,                        // those with a slow weapon (seconds between shots over `slow`) need only this share of it
  slow: 2.5,
  // from here on one value for each rank, beginning with none. The ranks after the third add less, or the stronger side would run away with the match
  prize: [1, 1.35, 1.7, 2.05, 2.2, 2.35, 2.5, 2.65, 2.8, 2.95, 3.1], // experience for hurting a squad of that rank, times the usual: the side that is behind catches up
  force: [1, 1.12, 1.24, 1.36, 1.42, 1.48, 1.54, 1.6, 1.66, 1.72, 1.8], // what the computer takes such a squad for, times the usual
  fuel: 1.5,                       // one fuel counts as this much manpower
  scare: .12,                      // a squad frightened from calm to pinned counts as this share of its price
  names: ['', '숙련', '고참', '정예', '백전', '강철', '맹호', '불굴', '무쌍', '영웅', '전설'],
  aim: [1, 1.12, 1.12, 1.12, 1.16, 1.16, 1.16, 1.2, 1.2, 1.2, 1.24],        // chance to hit; mortar shells land closer
  nerve: [1, 1, .75, .75, .75, .68, .68, .68, .62, .62, .56],              // suppression taken
  hurt: [1, 1, .9, .9, .9, .87, .87, .87, .84, .84, .8],                   // damage taken
  pace: [1, 1, 1, 1.15, 1.15, 1.15, 1.19, 1.19, 1.19, 1.23, 1.27],         // rate of fire
  news: ['명중률이 올랐습니다', '제압과 피해를 덜 받습니다', '더 빠르게 사격합니다'], // in turn, rank after rank
  peak: '모든 능력이 올랐습니다',
  show: 1.8,                       // seconds the promotion is shown over the squad
};
LOUD.promote = [.3, .3];
RECIPES.promote = [1, () => notes([[0, 523, .07], [.09, 659, .07], [.18, 784, .28]])];
todo.push('promote');

const priceOf = type => UNITS[type].manpower + UNITS[type].fuel * VET.fuel;
const needOf = (s, rank) => VET.need[rank] * (WEAPONS[(s.member || s).type].every[0] > VET.slow ? VET.ease : 1); // a story squad that mans a ship learns as itself, not as its slow guns
const aimOf = s => battle.aim[s.team] * VET.aim[s.rank] * orderAim(s) * skyAim * windowAim(s);
const paceOf = s => VET.pace[s.rank] * orderFire(s); // boss.js
const prize = q => (priceOf(q.type) + gearWorth(q)) * VET.prize[q.rank];
const TOP_RANK = VET.need.length;
const rankWords = rank => `${rank}단계 ${VET.names[rank]}`;
const rankNews = rank => rank === TOP_RANK ? VET.peak : VET.news[(rank - 1) % 3];
const caughtUp = s => { while (s.rank < TOP_RANK && s.xp >= needOf(s, s.rank)) s.rank++; return s; }; // a squad, or one kept by the story or the campaign: several ranks at once if it comes from before there were ten
const titled = s => s.rank ? `${VET.names[s.rank]} ${s.name}` : s.name;

function earn(s, worth) {
  if (!s || !s.men.length || battle.lesson) return; // no ranks in the first lesson
  s.xp += worth / priceOf(s.type) * (battle.saga && s.member ? SAGA.learn : 1);
  const was = s.rank;
  if (caughtUp(s).rank === was) return;
  s.rose = battle.time;
  if (s.team === me) { hear('promote'); tell(`${s.name}: ${rankWords(s.rank)} 진급, ${s.rank - was > 1 ? '능력이 한꺼번에 올랐습니다' : rankNews(s.rank)}`); }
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
const vetStrength = s => VET.force[s.rank || 0];                     // a remembered squad may have no rank
const breakPoint = s => isGuard(s) ? GUARD.breaks : s.rank > 1 && !isTank(s) ? .5 : isTank(s) ? .28 : .4; // share of the squad left when it pulls out; veterans are worth saving

/* ---------- the picture ---------- */
const CHEVRON = [[2, 0], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [3, 2], [4, 2]];
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111']; // three by five dots each
const rankDots = rank => { // the number of a rank as dots
  const out = [], put = (d, at) => { for (let k = 0; k < 15; k++) if (DIGITS[d][k] === '1') out.push([at + k % 3, k / 3 | 0]); };
  if (rank < 10) put(rank, 0); else { for (let j = 0; j < 5; j++) out.push([0, j]); put(rank % 10, 2); }
  return out;
};
function drawRank(s, x, y) { // x, y: the badge's corner; to its right a stripe over the number of the rank, and for the last one a large 10 in the opposite colours
  const age = battle.time - (s.rose ?? -99), fresh = age < VET.show;
  if (!s.rank) return;
  if (s.rank === TOP_RANK) { flat(x + 14, y - 1, 11, 11, INK); flat(x + 15, y, 9, 9, YELLOW); flat(x + 17, y + 1, 1, 7, INK); flat(x + 19, y + 1, 4, 7, INK); flat(x + 20, y + 2, 2, 5, YELLOW); } // a 10
  else {
    flat(x + 14, y - 1, 7, 11, INK);
    for (const [i, j] of CHEVRON) flat(x + 15 + i, y + j, 1, 1, YELLOW);
    for (const [i, j] of rankDots(s.rank)) flat(x + 16 + i, y + 4 + j, 1, 1, YELLOW);
  }
  if (!fresh) return;
  const up = STILL ? 14 : Math.round(9 + 14 * Math.min(1, age / .7)), cx = x + 6, cy = y - up; // a large stripe rises over the squad
  for (const grow of [1, 0]) for (const [i, j] of CHEVRON) flat(cx - 5 + i * 2 - grow, cy + j * 2 - grow, 2 + grow * 2, 2 + grow * 2, grow ? INK : YELLOW);
}
const stripes = rank => { // the same sign for the pages: a stripe and the number
  const w = rank < 10 ? 10 : 12, dots = [...CHEVRON.map(([i, j]) => [i, j + 1]), ...rankDots(rank).map(([i, j]) => [i + 7, j])];
  return `<svg viewBox="0 0 ${w} 5" width="${w * 2}" height="10" preserveAspectRatio="xMaxYMid slice" fill="currentColor" shape-rendering="crispEdges" role="img" aria-label="${rankWords(rank)}"><path d="${dots.map(([i, j]) => `M${i} ${j}h1v1h-1z`).join('')}"/></svg>`;
};
const rankGives = rank => { // all that a rank brings, in numbers
  const more = v => `+${Math.round((v - 1) * 100)}%`, less = v => `-${Math.round((1 - v) * 100)}%`;
  return [`명중 ${more(VET.aim[rank])}`, VET.pace[rank] > 1 && `사격 속도 ${more(VET.pace[rank])}`, VET.nerve[rank] < 1 && `받는 제압 ${less(VET.nerve[rank])}`, VET.hurt[rank] < 1 && `받는 피해 ${less(VET.hurt[rank])}`].filter(Boolean).join(', ');
};
function showRank(card, s) { // the sign beside the name, and a thin line for the way to the next rank
  let el = card.querySelector('.rank');
  if (!el) { card.insertAdjacentHTML('beforeend', '<i class="xp"><i></i></i>'); card.querySelector('b').insertAdjacentHTML('beforeend', ' <span class="rank"></span>'); el = card.querySelector('.rank'); }
  if (el.dataset.rank !== String(s.rank)) {
    el.dataset.rank = s.rank; el.innerHTML = s.rank ? stripes(s.rank) : '';
    card.title = s.rank ? `${rankWords(s.rank)}: ${rankGives(s.rank)}` : '';
  }
  const from = s.rank ? needOf(s, s.rank - 1) : 0, to = s.rank < TOP_RANK ? needOf(s, s.rank) : 0;
  card.querySelector('.xp i').style.width = (to ? clamp((s.xp - from) / (to - from), 0, 1) * 100 : 100) + '%';
}
