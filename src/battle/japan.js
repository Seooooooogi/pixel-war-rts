// The Japanese, the fourth faction: light weapons that are quick to use, thin armour, and men who wait in hiding and go in with the bayonet.
// Their table stands beside those of faction.js and soviet.js and is read the same way. What they alone can do is here as well:
//   wait     infantry that keeps still and quiet in cover is not seen until somebody comes close, and hits better with its first shots
//   grit     the fewer men a squad has left, the less it can be frightened
//   blade    their riflemen and assault troops strike harder hand to hand
//   thrown   a charge thrown at a tank instead of a rocket (thrown: true in WEAPONS): strong, and very short
// The commanders are in japanboss.js, the pictures in japanlook.js.
'use strict';
const JAPAN = 'japan';
const AMBUSH = { still: 5, quiet: 7, found: 6.5, burst: 3, aim: 1.15, share: .5 }; // seconds without moving and without firing; how near an enemy finds them; for how long the first shots are better, and how much; share of the men who need cover
const GRIT = { least: .7 };                                                       // what is left of a scare for the last man of a squad
const BLADES_OF = { rifle: 1.05, assault: 1.25 };                                // times the damage of a blow
FACTIONS[JAPAN] = {
  name: '일본군', line: '숨어서 기다리다 바짝 붙어 싸웁니다', about: '엄폐물 옆에 가만히 있는 보병은 적이 가까이 오기 전까지 보이지 않습니다. 무기가 가볍고 빠르며 백병전에 강하고, 병사를 잃어도 덜 흔들립니다. 대신 전차와 대전차포가 약합니다',
  units: {
    rifle: { unit: { name: '보병 분대', refill: 19 }, arms: { range: 14.5, every: [1.4, 2.6], near: .45, far: .22, damage: 38 }, line: '5명. 엄폐물 옆에 숨어 기다리고, 총검으로 맞붙으면 강합니다' },
    mg: { unit: { name: '92식 기관총', refill: 23 }, arms: { range: 19.5, near: .225, far: .12, setup: 2.5, arc: .5, fear: 3.9, burst: 5, gap: .15, every: [1.6, 2.2] }, line: '멀리서 정확하게 쏩니다. 무거워 설치가 느리고 각도가 좁습니다' },
    assault: { unit: { name: '착검 돌격대', size: 5, refill: 20 }, arms: { range: 8, near: .48, far: .13, damage: 27, burst: 3, every: [1, 1.7] }, line: '5명. 기관단총이 적은 대신 백병전에서 가장 강합니다' },
    sniper: { unit: { name: '저격병' }, arms: { range: 21.5, every: [6.5, 7.9] }, line: '엄폐물 옆에 숨으면 적이 가까이 와야 들킵니다' },
    mortar: { unit: { name: '척탄통반', extra: -30, refill: 20 }, arms: { range: 18, least: 4, every: [3.3, 4.3], setup: .8, flight: 1.2, high: 7, blast: 2, soft: 62, pierce: 26, wreck: 36, fear: 25, scatter: 1.5, size: .75 }, line: '한 사람이 드는 작은 박격포입니다. 멈추면 바로 쏘지만 사거리가 짧습니다' },
    at: { unit: { name: '속사포반', extra: -30, fuel: 8 }, arms: { range: 20, every: [2.1, 2.7], pierce: 146, soft: 34, wreck: 70, setup: 1.8 }, line: '작고 값싸고 빨리 쏘지만 관통력이 약합니다. 옆을 노리세요' },
    rocket: { unit: { name: '폭뢰조', size: 4, extra: -10, refill: 23, pace: 1.12 }, arms: { range: 7, perch: 1, every: [6.4, 7.8], aim: .6, blast: 1.3, soft: 30, pierce: 260, wreck: 60, fear: 12, size: .7, speed: 11, sure: .98, fade: .02, thrown: true }, line: '4명. 폭약을 손으로 던져 전차를 크게 부숩니다. 숨어서 기다려야 합니다' },
    flamer: { unit: { name: '화염방사조' }, arms: { range: 8.3, leak: .24, burn: 94 }, line: '불길은 보통이지만, 숨어서 기다리면 무섭습니다' },
    medic: { unit: { name: '위생조', extra: -10 }, aid: { heal: 11, wait: 5 }, line: '값이 싸고, 쓰러진 병사를 조금 더 자주 일으킵니다' },
    para: { unit: { name: '공정대', refill: 23, hp: 96 }, arms: { range: 11.5, near: .52, far: .17, damage: 30, every: [.95, 1.7], burst: 2, gap: .14 }, line: '5명. 내린 자리에 숨어 기다릴 수 있습니다' }, // read by paratroop.js
    scout: { unit: { name: '경장갑차', extra: -30, fuel: 19 }, hull: { hp: 165, speed: 5 }, line: '작고 값쌉니다' },
    carrier: { unit: { name: '병력 수송차', extra: -15, fuel: 34 }, hull: { hp: 335, speed: 4.1 }, line: '빠르지만 장갑이 얇습니다. 한 분대를 태웁니다' },
    tank: { unit: { name: '치하 전차', extra: -65, fuel: 70, time: 22 }, arms: { range: 16, every: [2.8, 3.6], pierce: 126, soft: 68 }, hull: { hp: 530, speed: 3.4, turret: 2.2, armor: [.62, 1.12, 1.6] }, line: '값이 가장 싸고 빨리 나오지만, 장갑과 포가 모두 가장 약합니다' },
    heavy: { unit: { name: '15cm 자주포', extra: -70, fuel: 88, time: 34 }, arms: { range: 17.5, every: [7, 8.6], blast: 3.4, soft: 112, pierce: 185, wreck: 260, fear: 46, size: 1.3, speed: 38 }, hull: { hp: 480, speed: 2.6, turn: 1.2, turret: .95, armor: [.8, 1.25, 1.7] }, line: '큰 포탄을 눈앞의 적에게 직접 쏩니다. 건물도 무너뜨리지만 차체가 약합니다' },
  },
};
FLAG_OF[JAPAN] = 5; WRECK_OF[JAPAN] = 8;            // its places among the pictures of vehicles; the wreck of the heavy one is 2 + 5, see wreckCoat()
merged[JAPAN] = {};
for (const type of Object.keys(FACTIONS[JAPAN].units)) if (WEAPONS[type]) blend(JAPAN, 'arms', type, WEAPONS[type]);
saveKnown('japanArms', () => merged[JAPAN].arms);

/* ---------- weapons for a squad ---------- */
WEAPONS.nambu = { range: 16, near: .31, far: .155, damage: 32, fear: 2.9, every: [1.6, 2.3], burst: 5, gap: .11, brace: .4, sound: 'mg', kind: 'nambu' };
WEAPONS.satchel = { range: 5.6, perch: .8, every: [12, 14], aim: .5, blast: 1.2, soft: 26, pierce: 235, wreck: 50, fear: 10, size: .6, speed: 11, sure: .97, fade: .02, side: '', thrown: true, kind: 'rocket' };
GEARS[JAPAN] = {
  auto: { name: '96식 경기관총', arms: 'nambu', carriers: 1, manpower: 65, fuel: 10, line: '한 명이 씁니다. 멈추면 금방 쏠 수 있고 정확합니다' },
  tube: { name: '흡착 폭뢰', arms: 'satchel', carriers: 1, manpower: 50, fuel: 0, line: '바짝 붙어 한 방으로 전차를 크게 부숩니다. 멀리서는 쓸 수 없습니다' },
};
{ // a charge flies in an arc, and nothing gives the thrower away but his arm
  const plain = launch;
  launch = (m, o, w, scared) => {
    if (!w.thrown) return plain(m, o, w, scared);
    const d = Math.hypot(o.x - m.x, o.y - m.y), sure = Math.random() < (w.sure - d * w.fade) * Math.min(1.15, aimOf(m.squad)) * (o.squad.state !== 'hold' ? .88 : 1) * (scared ? .6 : 1), miss = sure ? .5 : 3.2;
    let x = o.x + (Math.random() - .5) * miss, y = o.y + (Math.random() - .5) * miss;
    const wall = firstWall(m, { x, y }), struck = sure && !wall ? o : null;
    if (wall) [x, y] = wall;
    const long = Math.hypot(x - m.x, y - m.y) / w.speed;
    rounds.push({ x, y, from: [m.x, m.y], left: long, long, team: m.team, by: m.squad, w, struck });
    betray(m.squad); m.recoil = .2; hear('toss', m.x, m.y);
  };
}

/* ---------- lying in wait ---------- */
const japanese = s => s.team < 2 && sideOf(s.team) === JAPAN;
const inWait = s => (s.wait || 0) >= AMBUSH.still && s.state === 'hold' && !s.inside && s.men.length > 0 && battle.time - (s.loud ?? -99) > AMBUSH.quiet && japanese(s);
const waitHides = (s, t) => inWait(s) && !men.some(m => m.team === t && Math.hypot(m.x - s.x, m.y - s.y) < AMBUSH.found);                           // from lookAround()
const waitAim = s => { if (chart.ambush || !japanese(s)) return 1; if (inWait(s)) s.waited = battle.time; return battle.time - (s.waited ?? -99) < AMBUSH.burst ? AMBUSH.aim : 1; }; // from orderAim(); behind the hedges of terrain.js all sides have the like
const gritOf = s => !japanese(s) || armored(s) ? 1 : (s.sworn || 0) > battle.time ? 0 : GRIT.least + (1 - GRIT.least) * Math.min(1, s.men.length / s.size); // from orderNerve(); sworn: japanboss.js
const bladeOf = s => japanese(s) ? BLADES_OF[s.type] || 1 : 1;                                                                                   // from blowOf()
{
  const plain = stepSquad;
  stepSquad = (s, dt) => {
    plain(s, dt);
    if (!japanese(s) || armored(s) || (s.waitLook = (s.waitLook || 0) - dt) > 0) return;
    s.waitLook = .5;
    const still = s.men.length && s.state === 'hold' && !s.inside && !s.riding && !s.busy && !s.horde && !s.convoy && !s.men.some(m => m.moving || m.rival)
      && s.men.filter(m => coverFacing(m.x, m.y, s.face) > 1).length >= s.men.length * AMBUSH.share && !POINTS.some(p => p.owner !== s.team && standsAt(s, p)); // whoever takes a flag is seen
    s.wait = still ? (s.wait || 0) + .5 : 0;
  };
}
