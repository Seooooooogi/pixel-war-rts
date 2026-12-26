// A commander who grows with the story: after some of the victories he learns one of two things, and they stay with him from battle to battle.
// company.boss = { name, wins, skills, rank, xp } is kept by the story (saga.js); battle.grown = [skills of side 0, of side 1] holds during a battle.
// Only the rules are here. What a skill does is asked for by boss.js, support.js and airaim.js; choosing is in growpick.js.
'use strict';
const GROWTH = {
  after: [1, 4, 8, 13, 18, 24],        // victories after which there is something to learn
  calm: .55,                           // suppression the guards take
  wait: .7, price: .6,                 // times the usual, for the commander's own calls
  back: 50,                            // seconds until a lost guard squad returns, in place of GUARD.back
  heal: .02, near: 8, quiet: 5,        // share of the whole a second, for infantry this close that has not been hit for so long
  foe: { home: 1.3, river: 1.35, east: 1.3, each: .04 }, // the enemy's aim and pay in a story battle with a commander, times the usual, for each story; each: more for every skill he has learned
};
const SKILLS = {
  sixth: { name: '여섯 번째 호위병', about: '호위대가 한 명 늘어 여섯 명이 됩니다' },
  calm: { name: '흔들리지 않는 호위대', about: '호위대가 제압을 절반쯤만 받습니다' },
  swift: { name: '빠른 준비', about: '전용 능력을 30% 빨리 다시 씁니다' },
  thrift: { name: '아끼는 살림', about: '전용 능력에 드는 인력과 연료가 40% 줄어듭니다' },
  care: { name: '야전 치료', about: '호위대 가까이에서 쉬는 보병이 천천히 회복합니다' },
  hurry: { name: '서두르는 귀환', about: `호위대가 전멸해도 ${GROWTH.back}초 만에 돌아옵니다` },
};
const skilled = (t, k) => !!battle.grown?.[t]?.includes(k); // k: a key of SKILLS, or the name of another commander whose call he has learned
const learnedFrom = t => battle.grown?.[t]?.find(k => k in BOSSES);
const learnedCall = t => battle.boss?.[t] && learnedFrom(t) ? BOSSES[learnedFrom(t)].call : null;
const backOf = t => skilled(t, 'hurry') ? GROWTH.back : GUARD.back;
function callTerms(t, kind) { // price and waiting time of a call for this side
  const p = CALLS[kind].price;
  if (!MORE[kind] || MORE[kind].common || !battle.grown?.[t]?.length) return p;
  const k = skilled(t, 'thrift') ? GROWTH.price : 1, five = v => Math.round(v * k / 5) * 5;
  return { ...p, manpower: five(p.manpower), fuel: five(p.fuel), wait: p.wait * (skilled(t, 'swift') ? GROWTH.wait : 1) };
}
const skillOf = k => SKILLS[k] || { name: CALLS[BOSSES[k].call].name, about: `${BOSSES[k].name}의 능력을 배웁니다. ${BOSSES[k].about}` };
const mateNames = name => { const list = bossesOf(BOSSES[name].side), at = list.indexOf(name); return [1, 2].map(k => list[(at + k) % list.length]); }; // the two after him, so that somebody can learn from everyone
const skillChoice = b => [['sixth', 'calm'], ['swift', 'thrift'], mateNames(b.name), ['care', 'hurry']][b.skills.length] || Object.keys(SKILLS).filter(k => !b.skills.includes(k)).slice(0, 2); // what he can learn next, two at a time; in the end, of what he has let go by
const toLearn = b => b && b.skills.length < GROWTH.after.length && b.wins >= GROWTH.after[b.skills.length] ? skillChoice(b) : null;
const newChief = name => ({ name, wins: 0, skills: [], rank: 0, xp: 0 });

sagaStarts.push((g, company) => { // his squad joins the company on the field
  const b = company.boss;
  if (atSea()) return; // he waits in the harbour
  if (!b || !BOSSES[b.name] || BOSSES[b.name].side !== sideOf(0)) return;
  battle.grown = [b.skills.slice(), []];
  beginBoss(b.name, null);
  const s = guardOf(0); s.rank = b.rank || 0; s.xp = b.xp || 0;
  const more = (GROWTH.foe[company.tale] || GROWTH.foe.home) + GROWTH.foe.each * b.skills.length; battle.aim[1] *= more; battle.pay[1] *= more;
});
sagaEnds.push((company, news, won, g) => { // a lost battle changes nothing, as for everybody else
  const b = company.boss;
  if (!won || !b || !atSea() && battle.boss?.[0] !== b.name) return;
  const name = BOSSES[b.name].name, s = atSea() ? { rank: b.rank, xp: b.xp } : guardOf(0);
  if (s && s.rank > b.rank) news.more.push(`${UNITS[b.name].name}가 ${rankWords(s.rank)} 계급으로 진급했습니다`);
  if (!s) news.more.push(`${name}의 호위대는 전멸해 새 병사로 보충합니다. 배운 능력은 그대로입니다`);
  b.wins++; b.rank = s ? s.rank : 0; b.xp = s ? s.xp : 0;
  if (toLearn(b)) news.more.push(`${josa(name, '이', '가')} 새 능력을 배울 수 있습니다. 이야기 화면에서 고르세요`);
});
{ // the field dressing, once a step
  const plain = stepMatch;
  stepMatch = dt => {
    plain(dt);
    for (const t of [0, 1]) if (skilled(t, 'care')) {
      const c = guardOf(t); if (!c || c.riding) continue;
      for (const s of squads) if (s.team === t && !armored(s) && s.hitAgo > GROWTH.quiet && Math.hypot(s.x - c.x, s.y - c.y) < GROWTH.near) for (const m of s.men) m.hp = Math.min(m.max, m.hp + m.max * GROWTH.heal * dt);
    }
  };
}
function chiefLearns(b, k) { if (toLearn(b)?.includes(k)) b.skills.push(k); }
