// The factions; the third, the Soviets, is in soviet.js, the fourth, the Japanese, in japan.js. The Allies move and set up faster, cost less and are quick to refill; the Axis reach further and hit harder, but are fewer, dearer and slower to set up.
// A unit type is the same word for both ('rifle', 'tank'); this table holds only what a faction does differently, and everything else comes from UNITS, WEAPONS, CARS and TANK.
// battle.side = [faction of side 0, faction of side 1] is all there is to it: any two different ones. Saves keep it by themselves.
// Other files read through unitOf, termsOf, armsOf, hullOf and medicOf, never through the tables.
'use strict';
// unit: in place of the same words in UNITS (extra: manpower on top, because maps change the price of vehicles; hp: of each man). arms: in place of those in WEAPONS. hull: in place of those in TANK or CARS.
// line: one short sentence for the player, against the same unit of the other side
const FACTIONS = {
  allies: {
    name: '연합군', line: '빠르고 값싸게 보충합니다', about: '병사가 많고 충원 비용이 쌉니다. 무기를 빨리 설치하고 빨리 쏘지만, 사거리와 한 발의 위력은 조금 떨어집니다',
    units: {
      rifle: { unit: { name: '소총 분대', refill: 17 }, arms: { every: [1.2, 2.45], far: .18 }, line: '5명. 가까울수록 유리하고 충원 비용이 쌉니다' },
      mg: { unit: { name: '기관총반', refill: 22 }, arms: { setup: 2.1, arc: .56, fear: 3.5 }, line: '빨리 설치하지만 쏘는 각도가 좁습니다' },
      assault: { unit: { name: '레인저 분대', refill: 22 }, arms: { range: 9.6, near: .41, far: .16 }, line: '조금 떨어져서도 잘 싸웁니다' },
      sniper: { unit: { name: '저격수' }, arms: { range: 21, every: [6.1, 7.4] }, line: '조금 더 자주 쏩니다' },
      mortar: { unit: { name: '박격포반' }, arms: { range: 23.5, every: [4.5, 5.7], soft: 74, setup: 1.6 }, line: '포탄을 자주 쏘지만 사거리가 짧습니다' },
      at: { unit: { name: '대전차포반', fuel: 10 }, arms: { range: 20, every: [2.6, 3.3], pierce: 194, setup: 2 }, line: '가볍고 빨리 쏩니다' },
      rocket: { unit: { name: '바주카조' }, arms: { every: [4.6, 5.7], pierce: 168, range: 13.5 }, line: '더 멀리서 자주 쏩니다' },
      flamer: { unit: { name: '화염방사조' }, arms: { range: 9, leak: .4 }, line: '불길이 길지만 연료통이 잘 터집니다' },
      medic: { unit: { name: '의무반' }, aid: { heal: 14 }, line: '치료가 빠릅니다' },
      scout: { unit: { name: '정찰차', fuel: 22 }, hull: { hp: 185, speed: 5.4 }, line: '빠르고 약합니다' },
      carrier: { unit: { name: '장갑차', fuel: 36 }, hull: { hp: 355, speed: 4.2 }, line: '빠르고 장갑이 얇습니다' },
      tank: { unit: { name: '셔먼 전차', extra: -20, fuel: 80, time: 24 }, arms: { every: [2.9, 3.7], pierce: 139 }, hull: { hp: 580, speed: 3.15, turret: 2.4 }, line: '싸고 빨라서 옆으로 돌아 싸우기 좋습니다' },
      heavy: { unit: { name: '프리스트 자주포', time: 36 }, arms: { range: 32, least: 11, every: [6.6, 8.2], setup: 3, flight: 2.1, high: 15, blast: 3.4, soft: 105, pierce: 90, wreck: 150, fear: 42, scatter: 2.3, size: 1.3, speed: 0 }, hull: { hp: 520, speed: 2.6, turn: 1.1, turret: 1, armor: [.8, 1.1, 1.5] }, line: '멀리 뒤에서 큰 포탄을 쏩니다. 적이 가까이 붙으면 쏘지 못합니다' },
    },
  },
  axis: {
    name: '독일군', line: '수는 적지만 멀리, 강하게 쏩니다', about: '사거리가 길고 한 발이 강합니다. 대신 병사가 적어 한 명만 잃어도 타격이 크고, 무기 설치가 느리고 비용이 더 듭니다',
    units: {
      rifle: { unit: { name: '척탄병 분대', size: 4, refill: 21, hp: 116 }, arms: { range: 15, near: .53, far: .25, damage: 44 }, line: '4명. 멀리서 잘 맞히고 한 발이 강합니다' },
      mg: { unit: { name: '중기관총반', extra: 5, refill: 25 }, arms: { setup: 2.7, arc: .66, fear: 3.9 }, line: '넓게 제압하지만 설치가 느립니다' },
      assault: { unit: { name: '돌격병 분대', refill: 25 }, arms: { near: .5, far: .14, every: [.85, 1.5] }, line: '가까이 붙어 쉬지 않고 쏩니다' },
      sniper: { unit: { name: '저격수' }, arms: { range: 23, every: [7, 8.6] }, line: '더 멀리서 쏩니다' },
      mortar: { unit: { name: '중박격포반', extra: 10 }, arms: { range: 27, every: [5.6, 7.1], soft: 88, setup: 2.5 }, line: '멀리 강하게 쏘지만 느립니다' },
      at: { unit: { name: '대전차포반', extra: 15, fuel: 20 }, arms: { range: 22.5, every: [3.5, 4.4], pierce: 248, setup: 3.2 }, line: '멀리서도 장갑을 뚫지만 느립니다' },
      rocket: { unit: { name: '판처슈레크조' }, arms: { range: 12.5, every: [5.8, 7.1], pierce: 206 }, line: '한 발이 강하지만 가까이 가야 합니다' },
      flamer: { unit: { name: '화염방사조' }, arms: { range: 8.2, leak: .22, burn: 98 }, line: '불길이 짧고 더 뜨겁습니다' },
      medic: { unit: { name: '위생반' }, aid: { carry: 2.4, wait: 4.5 }, line: '쓰러진 병사를 빨리 일으킵니다' },
      scout: { unit: { name: '장갑정찰차', fuel: 28 }, hull: { hp: 218, speed: 4.7 }, line: '느리고 튼튼합니다' },
      carrier: { unit: { name: '중장갑차', fuel: 42 }, hull: { hp: 410, speed: 3.6 }, line: '느리고 튼튼합니다' },
      tank: { unit: { name: '4호 전차', extra: 15, fuel: 83, time: 26 }, arms: { every: [3.6, 4.5], pierce: 150, range: 17.5 }, hull: { hp: 595, speed: 2.7, turret: 1.9, armor: [.47, 1.08, 1.6] }, line: '앞이 단단하고 포가 강하지만, 옆과 뒤가 약합니다' },
      heavy: { unit: { name: '티거 중전차', extra: 50, fuel: 130, time: 44 }, hull: { hp: 1050, speed: 2.1, turn: 1.05, turret: 1.4, armor: [.36, .72, 1.25] }, line: '앞에서는 거의 뚫리지 않고 포가 가장 강합니다. 대신 느립니다' },
    },
  },
};
const otherSide = side => side === 'axis' || side === 'japan' ? 'allies' : 'axis'; // whom a faction usually fights; whom it fights now is sideOf(1 - t)
const sideOf = t => battle.side?.[t] || (t ? 'axis' : 'allies');
const FLAG_OF = { allies: 0, axis: 1 };               // the place of its pictures: vehicles in the lists of bakeTanks(), ships in NAVY_PAINT
const flagOf = t => FLAG_OF[sideOf(t)];
const WRECK_OF = { soviet: 3 };                       // the place of its burnt vehicles, without an entry the 2 they share
const wreckCoat = k => k.type === 'heavy' ? 2 + k.flag : WRECK_OF[Object.keys(FLAG_OF).find(side => FLAG_OF[side] === k.flag)] ?? 2; // the same for a wreck
const factionOf = t => FACTIONS[sideOf(t)];

/* ---------- who starts on which side ---------- */
let sideNext = null, foeNext = null;                  // set by beginSides() for the next battle only
const beginSides = (own, foe) => { sideNext = FACTIONS[own] ? own : null; foeNext = FACTIONS[foe] && foe !== own ? foe : null; }; // before newBattle(); without foe the usual enemy
function drawSides() { // newBattle() asks here, because it raises the first squads
  const own = sideNext || (typeof sidePicked === 'function' ? sidePicked() : 'allies');
  const foe = foeNext || !sideNext && typeof foePicked === 'function' && foePicked(own) || otherSide(own); // sidepick.js
  sideNext = foeNext = null;
  return [own, foe];
}

/* ---------- what a side has ---------- */
const merged = { allies: {}, axis: {} };               // whole tables, made once, so that a shell in the air can be told by its weapon
function blend(side, part, type, base) {
  const own = FACTIONS[side].units[type]?.[part];
  if (!own || !base) return base;
  const kept = merged[side][part] = merged[side][part] || {};
  return kept[type] || (kept[type] = { ...base, ...own });
}
for (const type of Object.keys(WEAPONS)) WEAPONS[type].kind = type; // compare weapons by kind: w.kind === 'mortar'
const armsFor = (t, type) => blend(sideOf(t), 'arms', type, WEAPONS[type]);
const armsOf = s => armsFor(s.team, s.type);
const hullOf = (type, t) => blend(sideOf(t), 'hull', type, CARS[type] || SHIPS[type] || TANK);
const medicOf = s => blend(sideOf(s.team), 'aid', 'medic', MEDIC);
function unitOf(t, type) { // name, size, room, prices
  const base = UNITS[type], own = factionOf(t).units[type]?.unit;
  return own ? { ...base, ...own, manpower: base.manpower + (own.extra || 0) } : base; // worked out each time: maps change the price of vehicles in UNITS
}
let termsOf = unitOf;                                 // what this side pays for a unit and how long it waits: use it in place of UNITS[type]
const nameOf = (t, type) => unitOf(t, type).name;
const setupOf = s => armsOf(s).setup || 0;
saveKnown('alliesArms', () => merged.allies.arms); saveKnown('axisArms', () => merged.axis.arms);
for (const side of Object.keys(FACTIONS)) for (const type of Object.keys(FACTIONS[side].units)) if (WEAPONS[type]) blend(side, 'arms', type, WEAPONS[type]); // all of them now: a save may name any

/* ---------- how its men look ---------- */
const LOOKS = { allies: { rifle: 0, assault: 2, sniper: 4, medic: MEDIC_LOOK }, axis: { rifle: 1, assault: 3, sniper: 5, medic: MEDIC_LOOK + 1 } }; // index in TEAMS
const lookOf = (t, type, k = 0) => { const own = LOOKS[sideOf(t)], look = own[type] ?? own.rifle; return Array.isArray(look) ? look[Math.min(k, look.length - 1)] : look; }; // k: his place in the squad; a list gives the first men looks of their own. // the man with a launcher or a flame gets his own in handOver()
