// The Soviets, the third faction: many men, cheap and quick to replace, slower and rougher weapons, and big guns.
// Their table stands beside those of faction.js and is read the same way. What they alone can do is here as well:
//   muster   a rifle squad beside its own supplied flag gets new men there, not only at the headquarters
//   ptr      the anti-tank rifle, a long shot instead of a rocket (tracer: true in WEAPONS)
//   salvo    the rocket truck fires all its rockets at one place, one after the other, and then takes long to load
// The commanders are in sovietboss.js, the pictures in sovietlook.js.
'use strict';
const MUSTER = { types: ['rifle'], reach: 6, calm: 6, every: 12, price: 1.5 }; // reach: how close to the flag, calm: seconds without being hit, every: seconds for a man, price: times his usual one
const SOVIET = 'soviet';
FACTIONS[SOVIET] = {
  name: '소련군', line: '수가 많고 전선에서 보충합니다', about: '병사가 가장 많고 충원 비용이 가장 쌉니다. 소총 분대는 아군 깃발 옆에서도 보충됩니다. 대신 한 발이 약하고, 무거운 무기는 설치와 장전이 느립니다',
  units: {
    rifle: { unit: { name: '소총병 분대', size: 6, refill: 18, hp: 84, extra: 30 }, arms: { every: [1.45, 2.8], near: .43, far: .19, damage: 36 }, line: '6명. 한 발은 약하지만 수가 많고, 아군 깃발 옆에서도 천천히 보충됩니다' },
    mg: { unit: { name: '맥심 기관총', refill: 20 }, arms: { setup: 2.6, near: .185, far: .09, arc: .6, fear: 4.1, burst: 9, every: [1.6, 2.2] }, line: '한 번에 오래 쏘지만, 바퀴 달린 무거운 총이라 설치가 느립니다' },
    assault: { unit: { name: '근위 돌격대', size: 5, refill: 19 }, arms: { range: 8.6, near: .5, far: .12, damage: 25, burst: 6, gap: .07 }, line: '5명. 가슴에 강철판을 대고 가까이서 총알을 퍼붓습니다' },
    sniper: { unit: { name: '저격조' }, arms: { range: 20.5, every: [5.6, 6.8], damage: 116 }, line: '가까이 가야 하지만 가장 자주 쏩니다' },
    mortar: { unit: { name: '중박격포반', extra: 15 }, arms: { range: 26, least: 9, every: [7.3, 9], setup: 3.2, blast: 3.2, soft: 100, pierce: 62, wreck: 110, fear: 42, size: 1.2, flight: 1.9 }, line: '120mm 포탄은 넓게 터지고 건물도 부수지만, 자주 쏘지 못합니다' },
    at: { unit: { name: '야포반', extra: 5 }, arms: { range: 21, every: [2.9, 3.7], pierce: 188, soft: 70, blast: 1.7, wreck: 130, fear: 19, size: .65, setup: 3 }, line: '전차와 보병을 모두 쏩니다. 관통력은 조금 약합니다' },
    rocket: { unit: { name: '대전차총조', refill: 24 }, arms: { range: 16, every: [2.7, 3.4], aim: .9, pierce: 84, soft: 30, blast: .5, wreck: 10, fear: 6, size: .28, speed: 75, sure: 1, fade: .013, tracer: true }, line: '긴 총으로 멀리서 자주 쏩니다. 한 발은 약하니 옆이나 뒤를 노리세요' },
    flamer: { unit: { name: '화염방사조' }, arms: { range: 8.4, leak: .12, burn: 86 }, line: '연료통이 배낭처럼 보여 잘 터지지 않습니다' },
    medic: { unit: { name: '위생반', size: 3, extra: 10 }, aid: { heal: 9.5 }, line: '3명이 한꺼번에 여럿을 돌봅니다' },
    para: { unit: { name: '낙하산병 분대', size: 6, refill: 21, hp: 86 }, arms: { range: 9.8, near: .46, far: .13, damage: 23, every: [1, 1.7], burst: 5, gap: .08, sound: 'smg' }, line: '6명. 기관단총이라 가까이서 강하고 멀리서는 약합니다' }, // read by paratroop.js, once that is there
    scout: { unit: { name: '소형 장갑차', extra: -25, fuel: 20 }, hull: { hp: 170, speed: 5.2 }, line: '작고 값쌉니다' },
    carrier: { unit: { name: '수송 장갑차', fuel: 38 }, hull: { hp: 375, speed: 4 }, line: '빌려 온 반궤도 차량입니다. 한 분대를 태웁니다' },
    tank: { unit: { name: 'T-34 전차', extra: -10, fuel: 80, time: 23 }, arms: { every: [3.5, 4.4], pierce: 144, soft: 78 }, hull: { hp: 575, speed: 3.4, turret: 1.7, armor: [.46, .84, 1.5] }, line: '가장 빠르고 옆 장갑도 비스듬해 잘 버팁니다. 대신 천천히 쏩니다' },
    heavy: { unit: { name: '카튜샤 로켓차', extra: -40, fuel: 100, time: 34 }, arms: { range: 33, least: 13, every: [19, 23], setup: 3.4, flight: 1.9, high: 13, blast: 2.3, soft: 66, pierce: 52, wreck: 70, fear: 26, scatter: 4.4, size: .95, speed: 0, salvo: 12, gap: .15 }, hull: { hp: 270, speed: 3.5, turn: 1.5, turret: .9, armor: [1.1, 1.3, 1.5] }, line: '로켓 열두 발을 한꺼번에 쏟아붓습니다. 장전이 길고 차체가 약합니다' },
  },
};
FLAG_OF[SOVIET] = 4; // 2 and 3 are the places of the wrecks, see heavy.js
merged[SOVIET] = {};
for (const type of Object.keys(FACTIONS[SOVIET].units)) if (WEAPONS[type]) blend(SOVIET, 'arms', type, WEAPONS[type]);
saveKnown('sovietArms', () => merged[SOVIET].arms);

/* ---------- weapons for a squad ---------- */
WEAPONS.dp = { range: 15.6, near: .29, far: .145, damage: 32, fear: 3.1, every: [1.7, 2.4], burst: 6, gap: .095, brace: .6, sound: 'mg', kind: 'dp' };
WEAPONS.ptr = { range: 13.5, perch: 1.5, every: [4.4, 5.4], aim: 1, blast: .5, soft: 20, pierce: 66, wreck: 8, fear: 6, size: .28, speed: 75, sure: 1, fade: .016, side: '', tracer: true, kind: 'rocket' };
GEARS[SOVIET] = {
  auto: { name: '원반 기관총', arms: 'dp', carriers: 1, manpower: 60, fuel: 10, line: '한 명이 씁니다. 멈추면 금방 거치하고 길게 쏩니다' },
  tube: { name: '대전차총', arms: 'ptr', carriers: 1, manpower: 55, fuel: 0, line: '멀리서 자주 쏩니다. 전차는 옆이나 뒤에서 쏘아야 뚫립니다' },
};
LOUD.ptr = [.6, .04]; LOUD.katyusha = [.65, .4];
RECIPES.ptr = [3, () => gun({ time: 1.1, sharp: .008, body: .1, from: 5200, to: 300, thump: 95, tail: .3 })];
RECIPES.katyusha = [1, () => { // a row of rockets tearing away, each a little higher than the last
  const f = Array.from({ length: 6 }, filter), s = turning();
  return wave(3.3, t => { let v = 0; for (let k = 0; k < 6; k++) { const a = t - k * .3; if (a > 0) v += f[k].push(hiss(), slope(700 + k * 60, 2300, a, .5), 3).band * Math.min(1, a / .05) * Math.exp(-a / .5) * 2.4; } return Math.tanh(v + s(62) * .35 * Math.min(1, t / .1) * Math.exp(-t / 1.1)); });
}];
todo.push('ptr', 'katyusha');
function tracerShot(m, x, y, long) { // from launch(): the round is on its way already, this is what is seen and heard of it
  const mz = muzzles[frameOf(m.look, dirOf(m), m.pose)], a = project(...feetOf(m), 0), b = project(x, y, 1);
  shots.push({ x0: Math.round(a.sx) + mz[0], y0: Math.round(a.sy) + mz[1], d0: a.d + mz[2], x1: b.sx, y1: b.sy, d1: b.d + 1, age: 0, long, big: true });
  betray(m.squad); m.recoil = .2; hear('ptr', m.x, m.y);
}

/* ---------- the rocket truck ---------- */
{
  const single = lob;
  lob = (m, o) => {
    const w = armsOf(m.squad), q = o.squad;
    if (!w.salvo) return single(m, o);
    const cx = q ? q.x : o.x, cy = q ? q.y : o.y, wide = w.scatter * (!q || q.state === 'hold' ? 1 : 1.25) / aimOf(m.squad);
    for (let k = 0; k < w.salvo; k++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * wide; shells.push({ x0: m.x, y0: m.y, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, age: -k * w.gap, team: m.team, by: m.squad, w }); }
    m.recoil = .25; hear('katyusha', m.x, m.y); hear('whistle', cx, cy, { late: w.flight - .95 });
  };
}

/* ---------- new men at the flag ---------- */
const musterAt = s => MUSTER.types.includes(s.type) && sideOf(s.team) === SOVIET && s.men.length > 0 && s.men.length < s.size && s.state === 'hold' && !s.inside && !s.riding && !s.convoy && !battle.lesson && s.hitAgo > MUSTER.calm && !atBase(s) && !working(s)
  && POINTS.find(p => p.kind !== 'base' && p.owner === s.team && p.supplied && !p.fight && nearPoint(s, p, MUSTER.reach)) || null;
{
  const plain = stepSquad;
  stepSquad = (s, dt) => {
    plain(s, dt);
    const p = s.team < 2 && s.men.length < s.size && musterAt(s);
    if (!p) { if (s.muster) s.muster = 0; return; }
    const price = Math.round(termsOf(s.team, s.type).refill * MUSTER.price), home = chart.front[s.team];
    s.muster = Math.min(MUSTER.every, (s.muster || 0) + dt);
    if (s.muster < MUSTER.every || stock[s.team].manpower < price) return;
    s.muster = 0; stock[s.team].manpower -= price;
    const m = addMan(s, ...freeNear(p.x - Math.cos(home) * 2.5, p.y - Math.sin(home) * 2.5)), q = chooseSlots(s, s.x, s.y, s.face, s.size).find(q => s.men.every(o => o === m || Math.hypot(o.x - q[0], o.y - q[1]) > .8)) || [s.x, s.y];
    m.goal = [q[0], q[1]]; m.field = distanceField(q[0], q[1], cellAt(m.x, m.y)); m.moving = true;
  };
}
