// Zombie defence: one small post in a graveyard, held against an endless horde. Every kill pays, and the pay buys weapons for the eight pits.
// A special mission like survival.js: battle.mission.kind is 'zombie' and holds the whole state as plain data, so it is saved and cleared with the battle.
//   the horde      men of team 1 in one large squad a kind (s.horde is its name in DEAD). They share one map of ways to the bunker, so 200 of them cost little
//   the weapons    m.pads: not squads but plain data, one entry a pit. Tables in GUNS; what they do is in stepGuns()
//   the gates      m.gates: four barricades with health. They stop the dead, never our own men
//   the pay        stock[0].manpower, so that mines, wire and fresh men are paid from it too
// Nothing here knows the screen: pictures are in zombielook.js, the buttons and the record in zombiescreen.js.
'use strict';
const ZOMBIE = {
  most: 200,                                                  // of them at once, so that a phone keeps up
  start: 320, first: 8,                                       // pay at the start, seconds before the first of them climb out
  tide: { rise: 90, ebb: 20, low: .55, high: 1.35, calm: .28 }, // the pressure grows for so long and eases for so long: times the usual flow at the start and end of the rise, and in the ebb
  flow: [.6, .0135, .000011],                                // of them a second: at the start, more for each second, more for each second squared
  tough: [300, .0018, 660, .000009],                          // from this second on their health grows by this share a second; and from the third number on by this share more for each second squared, or a post with every weapon at its best would stand for ever
  level: { flow: [.72, 1, 1.3, 1.62], health: [.9, 1, 1.12, 1.4], pay: [1.15, 1, .92, .74], late: [.75, 1, 1, 1] }, // late: times what the last two numbers of tough add
  gate: 700, crew: 280, mend: 7,                              // health of a barricade and of a weapon's crew; what one man repairs a second
  rise: 8, back: 45,                                          // seconds until a fallen man of ours gets up again, and until a lost squad is replaced
  tiger: 300, warn: 45,                                       // seconds between two of the big ones, and how long before it is announced
  bombs: { need: 150, more: 60, chain: 2.5, fade: 1.2, fuse: 2.6, lines: [-4.6, 0, 4.6] }, // kills for the first air raid, more for each one after, seconds without a kill that break a chain, what a second without one costs, seconds to the bombs
  troops: { cap: 30, queue: 3, bitten: .22 },                 // men in the post at most (a tank counts for six), orders at a time, and how much of a bite goes through armour
  sell: .6, again: .3,                                        // share of the price that comes back, and that a fresh crew costs
};
// from: second of their first coming; share: how many of all [then, five minutes later]; ball, blast, fire: how much of bullets, blasts and flames reaches them; hall: how far they see a man
const DEAD = {
  walker: { name: '좀비 보병', from: 0, hp: 62, pace: [.8, 1.35], bite: 13, pay: 4 },
  runner: { name: '질주형 좀비', from: 120, share: [.14, .24], hp: 36, pace: [2.7, 3.3], bite: 9, pay: 4, news: '질주형 좀비가 섞였습니다. 비어 있는 방향이 없는지 살피세요' },
  helmet: { name: '철모형 좀비', from: 240, share: [.1, .24], hp: 120, pace: [.75, 1], bite: 18, pay: 8, ball: .3, news: '철모형 좀비입니다. 총알이 잘 통하지 않으니 불과 포를 쓰세요' },
  bomber: { name: '자폭형 좀비', from: 360, share: [.04, .08], hp: 85, pace: [1.2, 1.5], bite: 0, pay: 9, news: '자폭형 좀비입니다. 떼 속에 있을 때 먼저 터뜨리세요' },
  officer: { name: '좀비 장교', from: 480, share: [.012, .02], hp: 260, pace: [.9, 1.1], bite: 20, pay: 25, most: 4, news: '좀비 장교가 나타났습니다. 주변의 좀비가 빨라집니다' },
  tiger: { name: '좀비 티거', from: 300, hp: 1400, pace: [1, 1], bite: 0, pay: 320, boss: true, hard: true, type: 'heavy', advice: '대전차포나 대공포를 준비하세요' },
}; // more of them, and the other big ones, in zombieboss.js
// price of the weapon and of its second and third level. Lists hold one value a level. arc: half the angle it covers from where it points; none: all round
const GUNS = {
  mg: { name: '중기관총', about: '한 방향을 계속 쏩니다. 오래 쏘면 과열됩니다', price: [130, 130, 240], arc: .8, range: [17, 18, 19.5], damage: [31, 36, 42], through: [0, 1, 2], burst: 9, gap: [.085, .07, .055], every: .4, heat: [.019, .015, .0115], cool: .13 },
  flame: { name: '화염방사기', about: '사거리는 짧지만 불길로 길목을 태웁니다', price: [180, 170, 300], arc: 1.15, range: [8.6, 9.8, 11], every: [2.1, 1.7, 1.3], power: [1, 1.35, 1.8] },
  mortar: { name: '박격포', about: '뭉친 떼를 멀리서 터뜨립니다. 가까이는 못 쏩니다', price: [200, 180, 320], range: [26, 27, 28], least: 6.5, every: [3.4, 2.7, 1.9] },
  at: { name: '대전차포', about: '철모형과 티거를 꿰뚫습니다. 떼에는 약합니다', price: [190, 180, 320], arc: .75, range: [24, 25, 26], every: [2.3, 1.9, 1.5], damage: [260, 380, 540], through: [3, 5, 8] },
  quad: { name: '4연장 대공포', about: '넓은 곳을 순식간에 쓸어버립니다. 탄창을 자주 갑니다', price: [480, 380, 620], arc: 1.1, range: [18, 19, 20], damage: [46, 54, 64], through: [1, 2, 3], gap: .045, mag: [70, 95, 130], load: [5, 4.4, 3.6], sway: .34 },
  how: { name: '자주포', about: '화면이 흔들리는 큰 한 방. 가장 비싸고 느립니다', price: [560, 460, 760], range: [31, 32, 33], least: 8.5, every: [7, 6, 4.8] },
};
// what can be raised here for pay: price and seconds. Their numbers are cheap beside the pits', but they are bitten, and whoever falls gets up again on the other side
const TROOPS = { rifle: [120, 9], assault: [150, 10], mg: [150, 11], flamer: [190, 12], medic: [130, 10], rocket: [170, 11], tank: [750, 20] };
for (const [k, blast, soft] of [[1, 2.5, 95], [2, 2.8, 125], [3, 3.1, 165]]) WEAPONS['padmortar' + k] = { kind: 'mortar', flight: 1.5, high: 11, blast, soft, pierce: 90, wreck: 0, fear: 0, size: .8 + k * .1, scatter: .7 };
for (const [k, blast, soft] of [[1, 4.6, 300], [2, 5.2, 400], [3, 5.8, 540]]) WEAPONS['padhow' + k] = { kind: 'heavy', flight: 1.35, high: 9, blast, soft, pierce: 700, wreck: 0, fear: 0, size: 1.8 + k * .15, scatter: .6 };
WEAPONS.deadbomb = { kind: 'mortar', blast: 3, soft: 170, pierce: 60, wreck: 0, fear: 24, size: 1.05 };
LOUD.flak = [.34, .04]; LOUD.groan = [.16, 1.1]; LOUD.gnaw = [.2, .12];
RECIPES.flak = [3, () => gun({ time: .5, sharp: .006, body: .05, from: 2600, to: 380, thump: 120, tail: .12 })];
RECIPES.gnaw = [3, () => { const f = filter(); return wave(.16, t => f.push(hiss(), slope(900, 240, t, .03), 1.5).band * Math.exp(-t / .035)); }]; // on boards and concrete
RECIPES.groan = [4, () => { // a dry throat: a low rough tone that sags
  const a = filter(), b = filter(), s = turning(), low = 62 + Math.random() * 34, long = 1.1 + Math.random() * .7;
  return wave(long, t => { const hz = low * (1.25 - t / long * .45) * (1 + .04 * Math.sin(t * 31)), raw = Math.tanh(s(hz) * 4) + hiss() * .35, open = Math.sin(Math.min(1, t / long) * 3.1416); return (a.push(raw, 420 + open * 300, 3).band + b.push(raw, 1150, 4).band * .35) * open; });
}];
todo.push('flak', 'gnaw', 'groan');

Object.assign(MISSION, { zombie: { point: 5 } });
Object.assign(MISSIONS, {
  zombie: {
    title: '좀비 디펜스', stars: [], tag: '좀비',
    story: '묘지 한가운데의 무전 벙커를 지키세요. 좀비가 사방에서 끝없이 일어납니다. 얼마나 버텼는지가 기록으로 남습니다.',
    goals: ['가운데 <b>무전 벙커</b>가 부서지면 끝입니다',
      '좀비를 처치하면 <b>자금</b>이 들어옵니다. 노란 표시가 있는 <b>포좌</b>를 눌러 무기를 놓고, 놓은 무기를 눌러 강화하거나 방향을 바꾸세요',
      '3단계 무기는 <b>두 갈래</b> 중 하나로 강화하고, 그 뒤로는 끝없이 강화합니다. <b>자물쇠 표시</b>를 누르면 포좌를 더 만듭니다',
      '문의 <b>바리케이드</b>를 누르면 고치거나 <b>철판, 콘크리트</b>로 강화합니다. 가운데 건물도 눌러서 <b>수리하고 보강</b>합니다',
      '<b>생산</b>에서 자금으로 <b>분대와 전차</b>를 뽑습니다. 그 안의 <b>강화와 연구</b>에서 포좌와 분대를 더 강하게 만듭니다',
      '<b>지원</b>에서 포격과 네이팜을 부릅니다. <b>폭격</b>은 좀비를 연달아 처치하면 무료로 충전됩니다',
      '<b>계약</b>에 판돈을 걸면 더 센 떼가 옵니다. 시간 안에 모두 처치하면 몇 배로 돌려받습니다',
      '쓰러진 아군은 8초 뒤 <b>좀비로 일어납니다</b>. 불에 태우면 일어나지 않습니다'],
  },
});
MISSION_FORCES.zombie = [];
const goalFor = (t, g) => (g.swap || []).reduce((t, [a, b]) => t.replace(a, b), t.replace('무전 벙커', g.heart)); // a line of the list of what to do, as it reads on this map
const undead = () => battle.mission?.kind === 'zombie';
const lateShut = () => battle.lesson && battle.teaches !== 'late'; // what is sold late in a battle stays shut in every lesson but its own (lessons.js)
const funds = () => Math.floor(stock[0].manpower);
const deadCount = () => squads.reduce((n, s) => n + (s.horde ? s.men.length : 0), 0);
const bunkerOf = () => things.find(t => t.name === chart.heart);
// Every map of this mode is a chart with only: 'zombie' and a key of its own. The rules read these from it, so the maps may differ in all of them:
//   heart   name of the building in the middle that has to be held          post    half the length of the post along x and along y
//   gate    half the width of a gate                                       gates   where they are, on the walls of the post
//   pads    { x, y, face } of the weapon pits                              graves  { x, y, way? } where the dead come out; way: what a heavy one drives along to its gate
//   rate, pay, grow  times how many come, what each brings in and how fast their health grows, 1 when left out
//   first, second  where the first two squads stand, clear of the pits; stand  how far outside the walls the general stops. Both may be left out
//   core    the middle that has to be held, when it is not the origin          lines   x of each wall across a street, the outer one first: they come from smaller x only. Every gate stands on one of them
//   march   (o) => the way one of them goes while he is far off, or nothing     words   what each gate is called; view: where the camera starts
//   crowd, press, ebbs  instead of most, flow, tide in ZOMBIE                             frail, mix, toll  times their health, the share of the special ones, and the kills an air raid takes
//   stream  how many there may be before the steady flow waits; what else comes may fill it up to crowd
//   pierce, burn, eases  times the men a shell of the anti-tank gun goes through (rounded up), the heat of the flamethrower, and for each level what bullets do to armour
//   swap    [from, to] in the texts of what to do; tips: other words when a kind first comes
//   late    like grow, for the part that begins with the third number of ZOMBIE.tough    deal    times every price of what is bought late: levels from the fourth on, new pits, gates, building, support, contracts, research
//   prize   like pay, for the big ones only                                    bodies  how many of the fallen stay on the ground
//   No name may be one of LANDLAW (terrain-story.js), as tide and thin are: a map that has such a field lives by that rule
//   bosses  their order                                                    own     name of the rules that only this map has, see OWN in zombieboss.js
const MIDDLE = [0, 0], coreAt = () => chart.core || MIDDLE, mostDead = () => chart.crowd ?? ZOMBIE.most, tideOf = () => chart.ebbs || ZOMBIE.tide, dealNow = v => Math.ceil(v * (chart.deal ?? 1) / 10) * 10; // a price of what is bought late, on this map
const square = (x, y) => { const c = coreAt(); return Math.max(Math.abs(x - c[0]), Math.abs(y - c[1])); }, rimOf = (x, y) => chart.lines ? chart.lines[0] - x : Math.max(Math.abs(x) - chart.post[0], Math.abs(y) - chart.post[1]); // how far from the middle; how far outside the walls, below 0 inside
const onX = g => !!chart.lines || Math.abs(g.x) > chart.post[0] - .5; // does this gate stand on one of the two walls across x?
const outward = g => chart.lines ? -1 : Math.sign(onX(g) ? g.x : g.y), outOf = (g, x, y) => chart.lines ? g.x - x : rimOf(x, y); // which way is out at this gate; how far outside its wall

/* ---------- the beginning ---------- */
function beginZombies(m) {
  const level = battle.level ?? 1;
  battle.side = ['allies', 'axis']; battle.aim = [1.5, EASE]; battle.report = undefined; // our men know this place: they aim better than elsewhere
  men = []; squads = []; battle.names = {};
  for (const p of POINTS) Object.assign(p, { owner: 0, hold: 1, by: 0 }); // no flags in this battle, and no borders between sectors
  for (const s of stock) Object.assign(s, { manpower: 0, fuel: 999 });
  stock[0].manpower = ZOMBIE.start;
  Object.assign(m, {
    left: 0, done: 1, whole: 1, kills: 0, earned: 0, tally: {}, purse: 0, level, open: [], turnAt: 0, told: {}, tigers: 0, news: '', sore: 0,
    gauge: 0, chain: 0, chainAt: -9, best: 0, raids: 0, rising: [], booms: [], back: [],
    gates: chart.gates.map(([x, y]) => ({ x, y, hp: ZOMBIE.gate })),
    pads: chart.pads.map((p, k) => ({ k, x: p.x, y: p.y, face: p.face, yaw: p.face, type: null, level: 0, hp: 0 })),
  });
  battle.record = { mode: 'zombie', name: '좀비 디펜스', rates: false, note: '버티지 못함' };
  missionSquad(0, 'rifle', ...(chart.first || [3.4, 4.2]), chart.lines ? Math.PI : .8); missionSquad(0, 'flamer', ...(chart.second || [-4.2, .5]), 3.1);
  for (const k of [0, 2]) armPad(m.pads[k], 'mg');
  deadWays = null;
}
let deadWays = null; // how far every spot is from the bunker, with the gates open; worked out again whenever it is missing
function waysIn() {
  if (deadWays) return deadWays;
  const kept = [];
  for (let c = 0; c < NAV * NAV; c++) if (nav[c]) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; if (square(x, y) < 2.6) { kept.push(c, nav[c]); nav[c] = 0; } } // to its middle, or they would all come to one side of it
  deadWays = distanceField(...coreAt(), -1);
  for (let k = 0; k < kept.length; k += 2) nav[kept[k]] = kept[k + 1];
  return deadWays;
}

/* ---------- where and when they come ---------- */
function tideNow(t) { const d = tideOf(), x = t % (d.rise + d.ebb); return x < d.rise ? lerp(d.low, d.high, x / d.rise) : d.calm; }
const flowNow = (t, level) => { const [a, b, c] = chart.press || ZOMBIE.flow; return (a + b * t + c * t * t) * (chart.rate ?? 1) * ZOMBIE.level.flow[level] * EASE * tideNow(t) * (battle.mission.more || 1); }; // EASE: match.js
const growOf = (v, level) => v?.[level] ?? v ?? 1; // one value for all levels, or one for each
const healthNow = (t, level) => (1 + (Math.max(0, t - ZOMBIE.tough[0]) * ZOMBIE.tough[1] * growOf(chart.grow, level) + Math.max(0, t - ZOMBIE.tough[2]) * Math.max(0, t - ZOMBIE.tough[2]) * ZOMBIE.tough[3] * growOf(chart.late ?? chart.grow, level) * ZOMBIE.level.late[level])) * (chart.frail ?? 1) * ZOMBIE.level.health[level] * EASE * (battle.mission.tough || 1); // more, tough, share: coop.js
function graveSide(k) { // where a grave lies, as seen on the screen
  const g = chart.graves[k], a = project(...coreAt(), 0), b = project(g.x, g.y, 0);
  return COMPASS[(Math.round(Math.atan2((b.sy - a.sy) * 1.6, b.sx - a.sx) / (Math.PI / 4)) + 8) % 8];
}
function openGraves(m) { // every so often other graves open: neighbours first, and more of them as time goes by
  const all = chart.graves, count = all.length, ring = all.map((g, k) => k).sort((a, b) => Math.atan2(all[a].y, all[a].x) - Math.atan2(all[b].y, all[b].x));
  if (chart.lines) { const k = Math.random() * count | 0; m.open = all.map((g, n) => (n + k) % count); m.turnAt = battle.time + 45; return; } // across the whole street at all times
  const many = Math.min(count - 2, 2 + Math.floor(battle.time / 110)), was = m.open[0], from = (ring.indexOf(was ?? ring[Math.random() * count | 0]) + 2 + (Math.random() * (count - 3) | 0)) % count;
  m.open = [];
  for (let k = 0; k < many; k++) { const far = k > 1 && k % 2; m.open.push(ring[(from + (far ? (count >> 1) + (k >> 1) : (k + 1 >> 1))) % count]); }
  m.open = [...new Set(m.open)];
  m.turnAt = battle.time + 45;
}
const hordeOf = kind => { // the squad all of one kind belong to
  const m = battle.mission, list = m.hordes ||= {};
  let s = list[kind];
  if (!s) s = list[kind] = { id: squadId++, team: 1, type: DEAD[kind].type || 'rifle', horde: kind, name: DEAD[kind].name, men: [], fear: 0, hitAgo: 9, state: 'move', face: 0, x: 0, y: 0, dest: [0, 0], setup: 0, refill: 0, target: null, slot: 0, plan: null, think: 0, flank: 0, size: 14, xp: 0, rank: 0 };
  if (!squads.includes(s)) { s.state = 'move'; s.seenAt = battle.time; squads.push(s); }
  return s;
};
function rouse(kind, x, y, slow = 1.3) { // one more of them, climbing out for so many seconds
  const k = DEAD[kind], s = hordeOf(kind), hp = k.hp * healthNow(battle.time, battle.mission.level) * (.85 + Math.random() * .3);
  const o = { squad: s, team: 1, look: deadLook(kind), vehicle: false, turret: 0, rolled: 0, coax: 0, prey: null, x, y, yaw: Math.atan2(coreAt()[1] - y, coreAt()[0] - x), max: hp, hp, goal: null, field: null, gait: Math.random(), pace: k.pace[0] + Math.random() * (k.pace[1] - k.pace[0]), pose: POSE_CRAWL, shot: 0, recoil: 0, burst: 0, scan: 0, target: null, stuck: 0, moving: true, think: Math.random() * .2, up: slow, bite: Math.random() * .6 };
  s.men.push(o); men.push(o);
  return o;
}
function spawnDead(m, dt) {
  const t = battle.time - ZOMBIE.first;
  if (t < 0) return;
  if (battle.time > m.turnAt) openGraves(m);
  const room = Math.min(mostDead(), chart.stream ?? 1e9) - deadCount();
  m.purse = Math.min(m.purse + flowNow(t, m.level) * dt, 12);
  for (let n = Math.min(room, Math.floor(m.purse), 4); n > 0; n--) { // never many in one step
    m.purse--;
    const g = chart.graves[Math.random() < .12 ? Math.random() * chart.graves.length | 0 : m.open[Math.random() * m.open.length | 0]], a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 4.6;
    rouse(kindNow(t), ...freeNear(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r));
  }
  for (const kind in DEAD) if (DEAD[kind].news && t > DEAD[kind].from && !m.told[kind]) { m.told[kind] = true; hear('alarm'); tell(chart.tips?.[kind] || DEAD[kind].news); }
  const next = bossesAt(m.tigers + 1), name = next.map((k, i) => i < next.length - 1 ? josa(DEAD[k].name, '과', '와') : DEAD[k].name).join(' ');
  if (battle.time > ZOMBIE.tiger * (m.tigers + 1) - ZOMBIE.warn && (m.warnedOf || 0) <= m.tigers) { m.warnedOf = m.tigers + 1; hear('siren'); tell(`${ZOMBIE.warn}초 뒤 ${josa(name, '이', '가')} 옵니다. ${next.some(k => DEAD[k].hard) && m.pads.every(p => p.type && p.type !== 'at' && p.type !== 'quad') ? '빈 포좌가 없으니 하나를 철거하고 대전차포를 놓으세요' : DEAD[next[0]].advice}`); }
  if (battle.time > ZOMBIE.tiger * (m.tigers + 1)) { m.tigers++; next.forEach((kind, k) => wakeBoss(m, kind, m.open[k * 2 % m.open.length] ?? 0)); }
}
const SHARED = ['officer', 'bomber', 'helmet', 'runner']; // whoever comes among the common ones; zombieboss.js adds to it
function kindNow(t) {
  let pick = Math.random();
  for (const kind of SHARED) {
    const k = DEAD[kind];
    if (t < k.from) continue;
    pick -= lerp(...k.share, Math.min(1, (t - k.from) / 300)) * (chart.mix ?? 1);
    if (pick < 0) return k.most && (battle.mission.hordes?.[kind]?.men.length || 0) >= k.most ? 'walker' : kind;
  }
  return 'walker';
}
