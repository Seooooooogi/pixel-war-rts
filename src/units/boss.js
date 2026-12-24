// Commanders: each takes the field himself with a guard squad of his own and brings one call nobody else has, beside the four every side has.
// Six lead the Allies, six the Axis; the calls of the last three of each are in bossmore.js. battle.boss = [name in BOSSES or null, the same for the enemy]; battle.away = [when his squad comes back, or null].
// A side without a commander (null, or no battle.boss at all: old saves, the lesson, the story, the enemy of a mission) has the four calls and no guard squad.
// The guards take what is meant for the commander: he is the last to fall. When all are gone he comes back after GUARD.back seconds with new men, and until then his call is out of reach.
// Rules, the computer's use and the picture are here; choosing one is in bosspick.js, the factions are in faction.js.
'use strict';
const GUARD = { back: 90, breaks: .5, worth: 1.25 }; // breaks: share of the squad left when the computer pulls it out, worth: against a rifle squad
const BOSSES = {
  bennett: { side: 'allies', name: '베넷 대령', short: '베넷', call: 'drop', arms: '기관단총', line: '하늘에서 분대를 내립니다',
    about: '소총 분대가 낙하산으로 원하는 곳에 내립니다' },
  rowan: { side: 'allies', name: '로언 소령', short: '로언', call: 'repair', arms: '자동소총', line: '싸우는 전차를 고칩니다',
    about: '원 안의 전차와 차량을 싸우는 중에도 고칩니다' },
  hart: { side: 'allies', name: '하트 준장', short: '하트', call: 'creep', arms: '장거리 소총', line: '포탄을 앞세우고 들어갑니다',
    about: '포탄이 앞으로 걸어가며 길을 엽니다' },
  mason: { side: 'allies', name: '메이슨 대령', short: '메이슨', call: 'muster', arms: '카빈', line: '싸우는 자리에서 병사를 채웁니다',
    about: '원 안의 보병 분대에 병사가 두 명까지 달려오고, 다친 병사도 조금 회복합니다' },
  ashby: { side: 'allies', name: '애시비 소령', short: '애시비', call: 'focus', arms: '경기관총', line: '한곳에 화력을 모읍니다',
    about: '원 안의 적이 11초 동안 더 크게 다치고 더 쉽게 묶입니다' },
  burke: { side: 'allies', name: '버크 중령', short: '버크', call: 'burn', arms: '산탄총', line: '불길로 길을 끊습니다',
    about: '긴 불길이 9초 동안 타오릅니다. 아군은 불길을 지나도 다치지 않습니다' },
  lenz: { side: 'axis', name: '렌츠 대령', short: '렌츠', call: 'rush', arms: '기관단총', line: '보병을 한꺼번에 몰아붙입니다',
    about: '원 안의 보병이 10초 동안 빨라지고 제압을 덜 받습니다' },
  vogel: { side: 'axis', name: '포겔 장군', short: '포겔', call: 'stand', arms: '자동소총', line: '한 발도 물러서지 않습니다',
    about: '원 안의 보병이 14초 동안 덜 다치고 거의 묶이지 않습니다' },
  brandt: { side: 'axis', name: '브란트 소령', short: '브란트', call: 'dive', arms: '장거리 소총', line: '급강하 폭격기로 전차를 부숩니다',
    about: '3초 만에 큰 폭탄 하나를 정확히 떨어뜨립니다' },
  neumann: { side: 'axis', name: '노이만 대령', short: '노이만', call: 'volley', arms: '경기관총', line: '로켓을 한꺼번에 쏟아붓습니다',
    about: '로켓 열두 발이 2초 안에 모두 떨어집니다' },
  richter: { side: 'axis', name: '리히터 소령', short: '리히터', call: 'dread', arms: '카빈', line: '목소리로 적을 얼어붙게 합니다',
    about: '확성기 방송이 6초 동안 원 안의 적 보병을 겁주어 제압합니다' },
  schneider: { side: 'axis', name: '슈나이더 대령', short: '슈나이더', call: 'surge', arms: '산탄총', line: '전차를 앞세워 돌파합니다',
    about: '원 안의 전차와 차량이 15초 동안 빨리 달리고 주포를 빨리 쏘며 덜 다칩니다' },
};
// the guards: men with better weapons than a rifle squad, in six kinds, one of each on both sides; pace: how fast they walk
const GUARD_ARMS = {
  '기관단총': { range: 10, near: .45, far: .15, damage: 25, fear: 1.6, every: [.9, 1.6], burst: 4, gap: .09, sound: 'smg', pace: 1.12 },
  '자동소총': { range: 14, near: .39, far: .17, damage: 33, fear: 2.8, every: [1.4, 2.2], burst: 3, gap: .13, sound: 'mg' },
  '장거리 소총': { range: 16.5, near: .6, far: .38, damage: 43, fear: 2.6, every: [1.2, 2.2], burst: 1, sound: 'rifle' },
  '카빈': { range: 13, near: .48, far: .19, damage: 30, fear: 2.2, every: [.9, 1.7], burst: 2, gap: .15, sound: 'rifle', pace: 1.06 },
  '경기관총': { range: 15.5, near: .225, far: .105, damage: 33, fear: 3.2, every: [1.5, 2.3], burst: 5, gap: .1, sound: 'mg', pace: .94 },
  '산탄총': { range: 9, near: .85, far: .42, damage: 54, fear: 5, every: [1.1, 1.8], burst: 1, sound: 'scatter', pace: 1.14 },
};
for (const [key, b] of Object.entries(BOSSES)) { // the unit type has the commander's key; it is never bought
  const { pace = 1, ...arms } = GUARD_ARMS[b.arms];
  WEAPONS[key] = { ...arms, kind: key };
  UNITS[key] = { name: `${b.short} 호위대`, size: 5, manpower: 260, fuel: 0, refill: 26, time: 0, pace };
}
const isGuard = s => s.type in BOSSES;
{ // two looks a side: the commander in a peaked cap and a long coat, and his guards
  const skin = [240, 190, 150], at = TEAMS.length;
  TEAMS.push(
    { coat: [214, 178, 116], legs: [214, 178, 116], helmet: [186, 150, 92], pack: [104, 78, 52], skin, cap: [84, 62, 44], smg: true }, { coat: [176, 142, 80], legs: [128, 104, 72], helmet: [112, 130, 64], pack: [214, 190, 132], skin, scarf: [236, 226, 204] },
    { coat: [156, 166, 172], legs: [156, 166, 172], helmet: [128, 140, 148], pack: [58, 50, 50], skin, cap: [168, 52, 46], smg: true }, { coat: [112, 128, 134], legs: [80, 92, 106], helmet: [78, 88, 94], pack: [150, 104, 74], skin, scarf: [168, 62, 54], pot: true });
  const first = { allies: at, axis: at + 2 }; // where a side's two looks begin
  for (const [key, b] of Object.entries(BOSSES)) { const k = first[b.side] ?? at; LOOKS[b.side][key] = [k, k + 1]; }
}
SUPPORT.drop = { manpower: 280, fuel: 30, first: 180, wait: 210, fuse: 7, fall: 4, off: 18, size: 5, high: 12, speed: 17, radius: 3 };  // fall: seconds under the parachute
SUPPORT.rush = { manpower: 95, fuel: 0, first: 75, wait: 110, fuse: .4, lasts: 10, radius: 7, speed: 1.25, aim: 1.08, nerve: .5, calm: 30 }; // nerve: suppression taken, calm: what is left of it at the moment of the call
SUPPORT.repair = { manpower: 45, fuel: 5, first: 110, wait: 60, fuse: .4, lasts: 9, radius: 7, heal: .05, convoy: .5 };                    // heal: share of the whole a second
SUPPORT.creep = { manpower: 140, fuel: 40, first: 150, wait: 110, fuse: 5, rows: 5, each: 3, step: 3, half: 4, gap: 1.9, fall: .7, off: 14, radius: 7 }; // rows of shells, each a step further on; half: half the width
SUPPORT.stand = { manpower: 70, fuel: 0, first: 75, wait: 95, fuse: .4, lasts: 14, radius: 7, hurt: .62, nerve: .35, speed: .75, calm: 30 };      // hurt: damage taken
SUPPORT.dive = { manpower: 75, fuel: 20, first: 120, wait: 85, fuse: 3.4, off: 9, radius: 2.6, high: 13, low: 3.5, speed: 17, fall: .3 };      // high, low: the plane's height before and at the drop
WEAPONS.diver = { blast: 2.6, soft: 100, pierce: 400, wreck: 260, fear: 45, size: 1.6 };
WEAPONS.creeper = { blast: 2.3, soft: 72, pierce: 80, wreck: 60, fear: 32, size: 1 };
LOUD.pea = [.4, .5]; LOUD.wrench = [.4, .3];
RECIPES.pea = [1, () => { const s = turning(), f = filter(); return wave(.8, t => (s(2350 + 90 * Math.sin(t * 190)) * .5 + f.push(hiss(), 2600, 5).band * .5) * Math.min(1, t / .02) * Math.min(1, (.8 - t) / .1)); }]; // an officer's whistle
LOUD.stand = [.5, .4]; LOUD.dive = [.45, .5];
RECIPES.stand = [1, () => notes([[0, 392, .16], [.18, 392, .16], [.36, 523, .34]], { edge: .7 })]; // a short call on a bugle
RECIPES.dive = [1, () => { const a = turning(), b = turning(), f = filter(); return wave(3.4, t => { const hz = slope(330, 760, t, 1.5) * (t > 2.9 ? .8 : 1); return Math.tanh((a(hz) + b(hz * 1.51) * .5 + f.push(hiss(), 900).low * .5) * Math.min(1, t / .8) * Math.min(1, (3.4 - t) / .5)); }); }]; // the howl of a plane coming straight down
RECIPES.wrench = [1, () => notes([[0, 1180, .03], [.13, 1240, .03], [.3, 1180, .05]], { edge: .8 })];
todo.push('pea', 'wrench', 'stand', 'dive');

/* ---------- who has what ---------- */
const PLAIN_CALLS = ['air', 'guns', 'smoke', 'scout'];
const bossTitle = t => bossOf(t)?.name || '';
const bossOf = t => BOSSES[battle.boss?.[t]] || null;
const callsOf = t => chart.sides ? chart.sides[t] : chart.calls ? chart.calls : chart.indoor ? indoorCalls(t) : bossOf(t) ? [bossOf(t).call, ...(learnedCall(t) ? [learnedCall(t)] : []), ...PLAIN_CALLS] : PLAIN_CALLS; // growth.js
const bossesOf = side => Object.keys(BOSSES).filter(k => BOSSES[k].side === side);
const anyBoss = t => { const list = bossesOf(sideOf(t)); return list[Math.random() * list.length | 0]; };
function beginBoss(own, foe) { // right after newBattle(), which has settled the sides; a name in BOSSES or null. Each comes with his squad
  battle.boss = [own, foe].map(k => BOSSES[k] ? k : null); battle.away = [null, null];
  for (const t of [0, 1]) if (battle.boss[t]) {
    const old = battle.mission && !battle.saga && squads.filter(s => s.team === t && s.type === 'rifle' && !s.convoy).pop(); // a mission counts its squads: there he takes the place of one
    if (old) { squads = squads.filter(s => s !== old); men = men.filter(m => m.squad !== old); }
    const s = callGuard(t);
    if (old) { s.slot = old.slot; s.face = old.face; chooseSlots(s, old.x, old.y, old.face, s.men.length).forEach((p, k) => { [s.men[k].x, s.men[k].y] = p; s.men[k].yaw = old.face; }); s.dest = [old.x, old.y]; s.x = old.x; s.y = old.y; }
  }
}
const guardOf = t => battle.boss?.[t] ? squads.find(s => s.team === t && s.type === battle.boss[t] && s.men.length) : undefined;
const guardWait = t => battle.boss?.[t] && !guardOf(t) ? Math.max(.1, (battle.away[t] ?? battle.time + backOf(t)) - battle.time) : 0; // seconds until he is back; 0 while he is on the field
function callGuard(t) {
  const s = raise(t, battle.boss[t], 0, true); // true: not one of the company in a story (saga.js)
  s.name = UNITS[s.type].name; battle.away[t] = null; // one of his kind: no number
  if (skilled(t, 'sixth')) { s.size++; const p = chooseSlots(s, s.x, s.y, s.face, s.size)[s.size - 1]; addMan(s, p[0], p[1]); }
  return s;
}
function standIn(o) { // from kill(): a guard throws himself in front of his commander
  const s = o.squad, mate = isGuard(s) && s.men[0] === o && s.men[s.men.length - 1];
  if (!mate || mate === o) return o;
  o.hp = Math.max(1, mate.hp); mate.hp = 0;
  return mate;
}
const rushing = s => (s.rushed || 0) > battle.time, mending = s => (s.mended || 0) > battle.time, standing = s => (s.stood || 0) > battle.time;
const orderPace = s => rushing(s) ? SUPPORT.rush.speed : standing(s) ? SUPPORT.stand.speed : surging(s) ? SUPPORT.surge.speed : 1, orderFire = s => surging(s) ? SUPPORT.surge.fire : 1, orderAim = s => rushing(s) ? SUPPORT.rush.aim : 1; // what an order from the commander changes
const orderNerve = s => (rushing(s) ? SUPPORT.rush.nerve : 1) * (standing(s) ? SUPPORT.stand.nerve : 1) * (marked(s) ? SUPPORT.focus.nerve : 1) * (isGuard(s) && skilled(s.team, 'calm') ? GROWTH.calm : 1), orderHurt = s => (standing(s) && s.state !== 'retreat' ? SUPPORT.stand.hurt : 1) * (marked(s) ? SUPPORT.focus.hurt : 1) * (surging(s) ? SUPPORT.surge.hurt : 1);

/* ---------- the calls ---------- */
const canRush = s => s.men.length > 0 && !armored(s) && !s.riding && s.state !== 'retreat';
const canMend = s => s.men.length > 0 && armored(s);
const inCall = (t, kind, x, y) => squads.filter(s => s.team === t && (kind === 'repair' ? canMend(s) : canRush(s)) && Math.hypot(s.x - x, s.y - y) < SUPPORT[kind].radius);
const dropping = t => (battle.support?.list || []).reduce((n, a) => n + (a.kind === 'drop' && a.team === t && a.left > 0 ? SUPPORT.drop.size : 0), guardWait(t) ? UNITS[battle.boss[t]].size + skilled(t, 'sixth') : 0); // men in the air count for the cap, and so does a guard squad on its way back
const creepAt = (a, f, s) => [a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * s, a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * s]; // f: along the way the shells walk, s: to its side
const creepLong = SUPPORT.creep.step * (SUPPORT.creep.rows - 1) / 2;
// MORE: what support.js has to know about each: why it cannot be called at all or there, what a call holds, one step of it, and the marked ground
Object.assign(MORE, {
  drop: {
    not: t => fielded(t) + dropping(t) + missing(t) + SUPPORT.drop.size > MATCH.cap ? '병력 한도에 닿았습니다' : '',
    where: (t, x, y) => { const [bx, by] = BASES[1 - t]; return Math.hypot(x - bx, y - by) < SUPPORT.drop.off ? '적 본부 가까이에는 내릴 수 없습니다' : nav[cellAt(x, y)] || kindAt(x, y) === KIND_WATER ? '내릴 땅이 없습니다' : ''; },
    make: a => { a.marks = Array.from({ length: SUPPORT.drop.size }, (_, k) => { const q = k * 1.257 + a.yaw, r = k ? 2.6 : .3; return [...freeNear(clamp(a.x + Math.cos(q) * r, -33, 33), clamp(a.y + Math.sin(q) * r, -33, 33)), k * .3]; }); if (a.team !== me) tell('적 공수 분대가 내려옵니다'); },
    step(a, dt, was) {
      if (was > 6.3 && a.left <= 6.3) hear('plane', a.x, a.y, { loud: .8 });
      if (a.left > 0 || a.done) { a.over = a.left < -4; return; }
      a.done = 1; land(a);
    },
  },
  rush: {
    where: (t, x, y) => inCall(t, 'rush', x, y).length ? '' : '원 안에 아군 보병이 없습니다',
    step(a) {
      if (!a.done && a.left <= 0) { a.done = 1; for (const s of inCall(a.team, 'rush', a.x, a.y)) { s.rushed = battle.time + SUPPORT.rush.lasts; s.fear = Math.min(s.fear, SUPPORT.rush.calm); } if (a.team === me || shownAt(a.x, a.y)) hear('pea', a.x, a.y); }
      a.over = a.left < -1;
    },
  },
  stand: {
    where: (t, x, y) => inCall(t, 'stand', x, y).length ? '' : '원 안에 아군 보병이 없습니다',
    step(a) {
      if (!a.done && a.left <= 0) { a.done = 1; for (const s of inCall(a.team, 'stand', a.x, a.y)) { s.stood = battle.time + SUPPORT.stand.lasts; s.fear = Math.min(s.fear, SUPPORT.stand.calm); } if (a.team === me || shownAt(a.x, a.y)) hear('stand', a.x, a.y); }
      a.over = a.left < -1;
    },
  },
  dive: { // one heavy bomb on one spot, soon after the call: for a tank that stands still
    where: (t, x, y) => { const [bx, by] = BASES[1 - t]; return Math.hypot(x - bx, y - by) < SUPPORT.dive.off ? '적 본부 가까이는 폭격할 수 없습니다' : !seen[t][cellAt(x, y)] ? '아군이 보는 곳만 고를 수 있습니다' : ''; },
    make(a) { hear('dive', a.x, a.y); if (a.team !== me) tell('급강하 폭격기입니다. 표시에서 벗어나세요'); },
    step(a, dt) {
      if (a.left > .4) dodgeGuns(a, dt);
      if (!a.done && a.left <= 0) { a.done = 1; shellLands(a.x, a.y, a.team, WEAPONS.diver); }
      a.over = a.left < -3.5;
    },
    hit: (a, s) => Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.dive.radius + .8,
    end: a => a.left + .5,
    out: (a, s) => { const q = Math.hypot(s.x - a.x, s.y - a.y) > .3 ? angleTo(a, s) : flightTo(1 - a.team, a.x, a.y) + Math.PI, r = SUPPORT.dive.radius + 3; return [a.x + Math.cos(q) * r, a.y + Math.sin(q) * r]; },
  },
  repair: {
    where: (t, x, y) => { const list = inCall(t, 'repair', x, y); return !list.length ? '원 안에 아군 전차나 차량이 없습니다' : list.every(s => healthOf(s) >= 1) ? '고칠 곳이 없습니다' : ''; },
    step(a) {
      if (!a.done && a.left <= 0) { a.done = 1; for (const s of inCall(a.team, 'repair', a.x, a.y)) s.mended = battle.time + SUPPORT.repair.lasts; if (a.team === me || shownAt(a.x, a.y)) hear('wrench', a.x, a.y); }
      a.over = a.left < -1;
    },
  },
  creep: {
    where: (t, x, y) => { const [bx, by] = BASES[1 - t]; return Math.hypot(x - bx, y - by) < SUPPORT.creep.off ? '적 본부 가까이는 포격할 수 없습니다' : !seen[t][cellAt(x, y)] ? '아군이 보는 곳만 고를 수 있습니다' : ''; },
    make(a) {
      const p = SUPPORT.creep;
      a.marks = Array.from({ length: p.rows * p.each }, (_, k) => { const row = k / p.each | 0, lane = k % p.each - (p.each - 1) / 2; return [...creepAt(a, row * p.step - creepLong + (Math.random() - .5) * 1.2, lane * p.half * .72 + (Math.random() - .5) * 1.4), row * p.gap + k % p.each * .3 + Math.random() * .2]; });
      hear('salvo'); if (a.team !== me) { hear('siren'); tell('적 탄막이 다가옵니다. 붉은 길에서 옆으로 벗어나세요'); }
    },
    step(a, dt, was) {
      if (a.left > -SUPPORT.creep.gap * SUPPORT.creep.rows) dodgeGuns(a, dt);
      for (const [x, y, late] of a.marks) if (was + late > .95 && a.left + late <= .95) hear('whistle', x, y);
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) { const [x, y] = a.marks[a.done++]; shellLands(x, y, a.team, WEAPONS.creeper); }
      a.over = a.done >= a.marks.length;
    },
    // for dodgeGuns(): is a squad on ground that is still to be shelled, when does it end, and which way is out
    hit: (a, s) => { const dx = s.x - a.x, dy = s.y - a.y, f = dx * Math.cos(a.yaw) + dy * Math.sin(a.yaw), n = dy * Math.cos(a.yaw) - dx * Math.sin(a.yaw), row = Math.max(0, Math.ceil(-a.left / SUPPORT.creep.gap)) * SUPPORT.creep.step - creepLong; return Math.abs(n) < SUPPORT.creep.half + (s.inside ? .5 : 1.8) && f > row - 3 && f < creepLong + 2.5; },
    end: a => a.left + SUPPORT.creep.gap * SUPPORT.creep.rows,
    out: (a, s) => { const f = (s.x - a.x) * Math.cos(a.yaw) + (s.y - a.y) * Math.sin(a.yaw), n = (s.y - a.y) * Math.cos(a.yaw) - (s.x - a.x) * Math.sin(a.yaw); return creepAt(a, f, (n < 0 ? -1 : 1) * (SUPPORT.creep.half + 3.5)); },
  },
});
Object.assign(CALLS, {
  drop: { name: '공수 분대', key: 'Digit0', letter: '0', price: SUPPORT.drop, hint: '내릴 곳', done: () => `소총 분대가 ${SUPPORT.drop.fuse}초 뒤에 내립니다` },
  rush: { name: '돌격 명령', key: 'Digit0', letter: '0', price: SUPPORT.rush, hint: '보병이 모인 곳', done: () => `보병이 ${SUPPORT.rush.lasts}초 동안 몰아붙입니다` },
  stand: { name: '사수 명령', key: 'Digit0', letter: '0', price: SUPPORT.stand, hint: '버틸 곳', done: () => `보병이 ${SUPPORT.stand.lasts}초 동안 버팁니다` },
  dive: { name: '급강하 폭격', key: 'Digit0', letter: '0', price: SUPPORT.dive, hint: '폭탄 하나를 떨어뜨릴 곳', done: () => '급강하 폭격기가 내려옵니다' },
  repair: { name: '긴급 수리', key: 'Digit0', letter: '0', price: SUPPORT.repair, hint: '고칠 전차', done: () => `${SUPPORT.repair.lasts}초 동안 고칩니다. 싸우면서도 고쳐집니다` },
  creep: { name: '이동 탄막', key: 'Digit0', letter: '0', price: SUPPORT.creep, turns: true, hint: '탄막이 지나갈 곳', done: () => `${SUPPORT.creep.fuse}초 뒤부터 포탄이 앞으로 걸어갑니다` },
});
function land(a) { // the parachutists come down where they were seen falling, and take cover from there
  const n = battle.names[a.team + 'drop'] = (battle.names[a.team + 'drop'] || 0) + 1, face = chart.front[a.team];
  const s = missionSquad(a.team, 'rifle', a.x, a.y, face, `공수 분대 ${n}`);
  for (let k = 1; !s.slot; k++) if (!squads.some(o => o !== s && o.team === s.team && o.men.length && o.slot === k)) s.slot = k;
  s.men.forEach((m, k) => {
    const goal = [m.x, m.y], [x, y] = a.marks[k] || goal;
    m.x = x; m.y = y; m.goal = goal; m.field = distanceField(goal[0], goal[1], cellAt(x, y)); m.moving = true;
  });
  s.state = 'move';
  if (a.plan !== undefined) s.plan = POINTS[a.plan];
  if (a.team === me) { hear('ready'); tell(`${s.name} 도착`); }
}
function stepBosses(dt) { // at the end of stepSupport()
  for (const t of [0, 1]) if (battle.boss?.[t] && !guardOf(t)) {
    if (battle.away[t] === null) { battle.away[t] = battle.time + backOf(t); if (t === me) tell(`${josa(bossTitle(t), '이', '가')} 쓰러졌습니다. ${backOf(t)}초 뒤에 새 호위대와 돌아옵니다`); }
    else if (battle.time >= battle.away[t]) { callGuard(t); if (t === me) { hear('ready'); tell(`${josa(bossTitle(t), '이', '가')} 돌아왔습니다`); } }
  }
  for (const s of squads) if (mending(s)) for (const m of s.men) m.hp = Math.min(m.max, m.hp + m.max * SUPPORT.repair.heal * (s.convoy ? SUPPORT.repair.convoy : 1) * dt);
}

/* ---------- the computer ---------- */
function robotBoss(t, own, foes, due) { // due(kind, seconds): is it time to think about that call, and could it be made; from robotSupport()
  if (due('rush', 1.2)) robotRush(t, own, foes);
  if (due('stand', 1.2)) robotStand(t, own, foes);
  if (due('dive', 1.5)) robotDive(t, own, foes);
  if (due('repair', 1.5)) robotRepair(t, own);
  if (due('creep', 2.2)) robotCreep(t, own, foes);
  if (due('drop', 3, true)) robotDrop(t, own, foes);
  for (const kind in MORE) if (MORE[kind].robot && due(kind, MORE[kind].every)) MORE[kind].robot(t, own, foes); // bossmore.js
}
function robotRush(t, own, foes) { // two squads or more in a fight close by: to win it, or to get out of being held down
  const near = foes.filter(o => !o.ghost);
  for (const s of own) {
    if (!canRush(s) || rear(s.type) || atBase(s) || !near.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 14)) continue;
    const group = own.filter(o => canRush(o) && !rear(o.type) && Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.rush.radius && (o.hitAgo < 2 || o.target));
    if (group.length < 2) continue;
    const ours = group.reduce((n, o) => n + strength(o), 0), theirs = near.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 15).reduce((n, o) => n + strength(o), 0);
    if (!(group.some(o => mood(o)) || group.length > 2 || group.some(o => o.target)) || ours < theirs * .7) continue;
    if (callSupport(t, 'rush', s.x, s.y)) { laterOn(t, 'rush', 30); return; }
  }
}
function robotStand(t, own, foes) { // two squads that hold their ground against as many or more
  const near = foes.filter(o => !o.ghost), firm = own.filter(o => canRush(o) && !atBase(o) && o.state === 'hold' && o.hitAgo < 2);
  for (const s of firm) {
    const group = firm.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.stand.radius);
    if (group.length < 2) continue;
    const ours = group.reduce((n, o) => n + strength(o), 0), theirs = near.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 17).reduce((n, o) => n + strength(o), 0);
    if (theirs < ours * .7 && !group.some(o => mood(o))) continue;
    if (callSupport(t, 'stand', s.x, s.y)) { laterOn(t, 'stand', 30); return; }
  }
}
function robotDive(t, own, foes) { // a tank or a gun that stands still, or squads close around one spot
  let best = null, top = 1.15;
  const near = foes.filter(o => !o.ghost && o.state === 'hold');
  for (const o of near) {
    if (whyNotHere(t, 'dive', o.x, o.y) || air().list.some(a => a.team === t && inZone(a, o))) continue;
    const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < SUPPORT.dive.radius ? bombWorth(s) * (isTank(s) ? 1.3 : crewed(s.type) || s.inside ? 1.2 : 1) : 0), 0);
    if (v > top) { top = v; best = o; }
  }
  if (best && callSupport(t, 'dive', best.x, best.y)) laterOn(t, 'dive', 35);
}
function robotRepair(t, own) {
  const s = own.filter(o => canMend(o) && healthOf(o) < .6 && !(atBase(o) && o.state === 'hold')).sort((a, b) => priceOf(b.type) - priceOf(a.type))[0];
  if (s && callSupport(t, 'repair', s.x, s.y)) laterOn(t, 'repair', 25);
}
function robotCreep(t, own, foes) { // along the line through squads that sit still
  if (own.length < 4) return;
  const near = foes.filter(o => !o.ghost && o.state === 'hold' && !support().list.some(a => a.team === t && a.marks.length && Math.hypot(a.x - o.x, a.y - o.y) < 8));
  let best = null, top = 1.2;
  for (const o of near) for (const q of near) {
    const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
    if (Math.hypot(o.x - q.x, o.y - q.y) > creepLong * 2 + 2 || whyNotHere(t, 'creep', x, y)) continue;
    let yaw = o === q ? flightTo(t, x, y) : angleTo(o, q);
    if (Math.abs(turnBy(yaw, flightTo(t, x, y))) > Math.PI / 2) yaw += Math.PI; // away from the own side
    const a = { x, y, yaw, left: 0 }, v = near.reduce((n, s) => n + (MORE.creep.hit(a, s) ? bombWorth(s) * (armored(s) ? .5 : crewed(s.type) ? 1.2 : 1) : 0), 0);
    if (v > top) { top = v; best = [x, y, yaw]; }
  }
  if (best && callSupport(t, 'creep', ...best)) laterOn(t, 'creep', 40);
}
function robotDrop(t, own, foes) { // onto a flag nobody seems to hold, best of all a star
  if (own.length < 4 || battle.lesson || MORE.drop.not(t)) return;
  const home = chart.front[t];
  let best = null, top = .6;
  POINTS.forEach((p, k) => {
    if (p.kind === 'base' || p.owner === t || (battle.mission && t && p.kind !== 'victory')) return;
    const [x, y] = freeNear(p.x - Math.cos(home) * 2, p.y - Math.sin(home) * 2), guard = foes.filter(o => nearPoint(o, p, 13)).reduce((n, o) => n + strength(o), 0);
    if (guard > .8 || whyNotHere(t, 'drop', x, y)) return;
    const v = (p.kind === 'victory' ? 3 : 1) - guard * 1.5 - own.filter(o => o.plan === p && o.state !== 'retreat').length * 1.2 + (p.owner === 1 - t ? .5 : 0) + Math.random() * .8;
    if (v > top) { top = v; best = [x, y, k]; }
  });
  const u = support(), save = u.save = u.save || [0, 0];
  if (best && whyNoCall(t, 'drop')) { if (battle.time > save[t] + 40) save[t] = battle.time + 20; return; } // hold back the next squad for a moment, see bossSaving()
  if (best && callSupport(t, 'drop', best[0], best[1])) { save[t] = 0; support().list[support().list.length - 1].plan = best[2]; laterOn(t, 'drop', 50); }
}
const bossSaving = t => (battle.support?.save?.[t] || 0) > battle.time && stock[t].manpower < callTerms(t, 'drop').manpower;

/* ---------- the picture ---------- */
let jumpChute = null;
function bakeJump() { // a parachute for one man: smaller than the crate's, fastened at his shoulders
  newTarget(50, 70, 25, 60); clearTarget();
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3; capsule([0, 0, 1.9], [Math.cos(a) * .95, Math.sin(a) * .95, 3.5], .03, .03, () => [120, 108, 92], 'solid'); }
  for (let h = 0; h <= 1.571; h += .12) for (let a = 0; a < 6.283; a += .12 / Math.max(.2, Math.cos(h))) { const r = Math.cos(h) * 1.05; sphere(Math.cos(a) * r, Math.sin(a) * r, 3.5 + Math.sin(h) * .75, .13, Math.floor(a / 1.0472) % 2 ? [236, 228, 206] : [204, 184, 132], 'solid'); }
  for (let a = 0; a < 6.283; a += .3) for (let r = .15; r < 1.05; r += .25) castShadow(Math.cos(a) * r, Math.sin(a) * r, 3.6, .2, 1, 0);
  jumpChute = cut(outline);
  useTarget(field);
}
const diveFrames = [];
function diveFrame(team, yaw) { // one engine, bent wings and fixed wheels, so it cannot be taken for the other planes
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = team * PLANE_DIRS + d;
  if (diveFrames[k]) return diveFrames[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], { body, band } = TANK_PAINT[team], rod = (x, y, r0, r1, c) => capsule(P(...x), P(...y), r0, r1, () => c, 'solid');
  newTarget(120, 100, 60, 55); clearTarget();
  for (let f = -.45; f <= .5; f += .16) for (const s of [-1, 1]) { rod([f, s * .3, 1], [f, s * 1.2, .7], .12, .12, body); rod([f, s * 1.2, .7], [f, s * 2.5, 1.05], .12, .1, body); rod([f, s * 2.5, 1.05], [f, s * 3.3, 1.27], .1, .09, band); }
  for (const s of [-1, 1]) { rod([.35, s * 1.2, .65], [.4, s * 1.2, .2], .16, .13, body); rod([.4, s * 1.2, .12], [.4, s * 1.2, .12], .2, .2, BOOT); }
  rod([-2.8, 0, 1.2], [-.4, 0, 1.05], .16, .36, body); rod([-.4, 0, 1.05], [1.6, 0, .98], .38, .32, body); rod([1.65, 0, .98], [1.75, 0, .98], .28, .16, STEEL); rod([-.4, 0, 1.4], [.5, 0, 1.38], .22, .22, [150, 190, 206]);
  slab(a, -2.85, -2.3, -1.1, 1.1, 1.2, 1.3, body); slab(a, -2.9, -2.3, -.08, .08, 1.2, 2, band);
  diveFrames[k] = cut(outline);
  useTarget(field);
  return diveFrames[k];
}
function drawBossZone(kind, a, color, left, top) { // the ground a call will reach
  const p = SUPPORT[kind];
  if (MORE[kind].zone) { MORE[kind].zone(a, color, left, top); return; }
  if (kind !== 'creep') { ringOf(a.x, a.y, p.radius, color, left, top, 2); if (kind === 'drop') for (let k = 0; k < p.size; k++) { const q = k * 1.257 + a.yaw, r = k ? 2.6 : .3; marker(a.x + Math.cos(q) * r, a.y + Math.sin(q) * r, color, left, top); } return; }
  const put = (f, s) => { const q = project(...creepAt(a, f, s), 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); }, end = creepLong + 2, wide = p.half + 1;
  for (let f = -end; f <= end; f += .24) { put(f, wide); put(f, -wide); }
  for (let s = -wide; s <= wide; s += .24) { put(-end, s); put(end, s); }
  for (let r = 0; r < p.rows; r++) for (const s of [-1, 1]) for (let k = 0; k < 1.8; k += .2) put(r * p.step - creepLong + 1.2 - k, s * k * .55); // arrows: which way it walks
}
function drawBossCall(a, left, top) { // true when this file has drawn it
  const p = SUPPORT[a.kind], color = a.team !== me ? RED : YELLOW;
  if (MORE[a.kind].paint) return MORE[a.kind].paint(a, color, left, top);
  if (a.kind === 'rush' || a.kind === 'repair' || a.kind === 'stand') {
    if (a.left <= 0 && (a.team === me || shownAt(a.x, a.y))) ringOf(a.x, a.y, p.radius * (STILL ? 1 : Math.min(1, -a.left * 2 + .2)), color, left, top, 2);
    return true;
  }
  if (a.kind === 'creep') {
    if (a.left > 2 || STILL || (clock * 6 | 0) % 2) drawBossZone('creep', a, color, left, top);
    const q = project(a.x + p.half + 1, a.y + p.half + 1, 0), x = Math.round(q.sx) - left - 16, y = Math.round(q.sy) - top + 14;
    flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * (a.left > 0 ? a.left / p.fuse : 1 - a.done / a.marks.length)), 4, a.left > 0 ? color : AMBER);
    return false; // the shells on their way down are the same as in a barrage
  }
  if (a.kind === 'dive') {
    if (a.left > 0 && (STILL || (clock * 8 | 0) % 2)) { drawBossZone('dive', a, color, left, top); marker(a.x, a.y, color, left, top); }
    const t = a.left, yaw = a.yaw, r = -t * p.speed * (t > 0 ? .8 : 1.2), high = t > 0 ? lerp(p.low, p.high, Math.min(1, t / 2)) : lerp(p.low, p.high, Math.min(1, -t / 2.5)); // down along the line of flight, and up again
    if (Math.abs(r) < 60) {
      const f = diveFrame(a.team, yaw), x = a.x + Math.cos(yaw) * r, y = a.y + Math.sin(yaw) * r, q = project(x, y, high), g = project(x + SHADOW_X * high, y + SHADOW_Y * high, 0);
      drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 32);
    }
    if (t > 0 && t < p.fall) { const q = project(a.x, a.y, p.low * t / p.fall); flat(Math.round(q.sx) - left - 2, Math.round(q.sy) - top - 3, 4, 6, INK); }
    return true;
  }
  if (a.kind !== 'drop') return false;
  if (a.left > 0) { if (STILL || a.left > 3 || (clock * 6 | 0) % 2) ringOf(a.x, a.y, p.radius, color, left, top, 2); }
  if (!jumpChute) bakeJump();
  a.marks.forEach(([x, y, late], k) => {
    const up = Math.max(0, (a.left - late) / p.fall); // the first are down a moment before the squad is there
    if (a.left <= 0 || up > 1) return;
    const high = up * p.high, sway = STILL ? 0 : Math.sin(a.left * 2.2 + k) * .3 * Math.min(1, up * 3), q = project(x + sway, y - sway, high), g = project(x + sway + SHADOW_X * high, y - sway + SHADOW_Y * high, 0);
    const man = soldierFrames[frameOf(lookOf(a.team, 'rifle'), 2, POSE_IDLE)], sx = Math.round(q.sx) - left, sy = Math.round(q.sy) - top;
    drawShadow(man, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top);
    drawBody(man, sx, sy, q.d + 20); if (up > 0 && up < .93) { drawShadow(jumpChute, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(jumpChute, sx, sy, q.d + 20); }
  });
  const r = (p.fall - a.left) * p.speed;
  if (Math.abs(r) < 66) {
    const f = parcelPlane(a.yaw, a.team), x = a.x + Math.cos(a.yaw) * r, y = a.y + Math.sin(a.yaw) * r, q = project(x, y, p.high), g = project(x + SHADOW_X * p.high, y + SHADOW_Y * p.high, 0);
    drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 32);
  }
  return true;
}
function drawBossMarks(s, x, y) { // left of a squad's badge: two arrows up while it storms, a shield while it stands firm, a cross while it is being repaired
  drawMoreMarks(s, x, y); // bossmore.js
  if (rushing(s)) { const lift = STILL ? 0 : (clock * 5 | 0) % 2; flat(x - 9, y - 1, 7, 10, INK); for (const j of [0, 4]) for (const [i, k] of [[2, 0], [1, 1], [3, 1], [0, 2], [4, 2], [2, 1]]) flat(x - 8 + i, y + 1 + j + k - lift, 1, 1, YELLOW); }
  if (standing(s)) { flat(x - 11, y, 9, 10, INK); flat(x - 10, y + 1, 7, 4, WHITE); flat(x - 9, y + 5, 5, 2, WHITE); flat(x - 8, y + 7, 3, 1, WHITE); flat(x - 7, y + 8, 1, 1, WHITE); }
  if (mending(s)) { flat(x - 11, y, 9, 9, INK); flat(x - 8, y + 1, 3, 7, WHITE); flat(x - 10, y + 3, 7, 3, WHITE); }
}
function drawGuardBadge(s, x, y) { // a star in the squad's badge
  [[6, 1, 1], [6, 2, 1], [5, 3, 3], [2, 4, 9], [4, 5, 5], [4, 6, 5], [3, 7, 3], [7, 7, 3]].forEach(([i, j, w]) => flat(x + i, y + j, w, 1, INK));
}
