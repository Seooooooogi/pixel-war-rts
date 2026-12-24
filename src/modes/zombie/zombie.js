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
  tough: [300, .0018, 1200, .000006],                         // from this second on their health grows by this share a second; and from the third number on by this share more for each second squared, or a post with every weapon at its best would stand for ever
  level: { flow: [.72, 1, 1.3, 1.62], health: [.9, 1, 1.12, 1.4], pay: [1.15, 1, .92, .74] },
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
  runner: { name: '질주형 좀비', from: 120, share: [.14, .24], hp: 36, pace: [2.7, 3.3], bite: 9, pay: 4, news: '질주형 좀비가 섞였습니다. 빈 방향이 없는지 보세요' },
  helmet: { name: '철모형 좀비', from: 240, share: [.1, .24], hp: 120, pace: [.75, 1], bite: 18, pay: 8, ball: .3, news: '철모형 좀비입니다. 총알이 잘 통하지 않으니 불과 포를 쓰세요' },
  bomber: { name: '자폭형 좀비', from: 360, share: [.04, .08], hp: 85, pace: [1.2, 1.5], bite: 0, pay: 9, news: '자폭형 좀비입니다. 떼 속에 있을 때 먼저 터뜨리세요' },
  officer: { name: '좀비 장교', from: 480, share: [.012, .02], hp: 260, pace: [.9, 1.1], bite: 20, pay: 25, most: 4, news: '좀비 장교가 나타났습니다. 둘레의 좀비가 빨라집니다' },
  tiger: { name: '좀비 티거', from: 300, hp: 1400, pace: [1, 1], bite: 0, pay: 320, boss: true, hard: true, type: 'heavy', advice: '대전차포나 대공포를 준비하세요' },
}; // more of them, and the other big ones, in zombieboss.js
// price of the weapon and of its second and third level. Lists hold one value a level. arc: half the angle it covers from where it points; none: all round
const GUNS = {
  mg: { name: '중기관총', about: '한 방향을 계속 쏩니다. 오래 쏘면 과열됩니다', price: [130, 130, 240], arc: .8, range: [17, 18, 19.5], damage: [31, 36, 42], through: [0, 1, 2], burst: 9, gap: [.085, .07, .055], every: .4, heat: [.019, .015, .0115], cool: .13 },
  flame: { name: '화염방사기', about: '짧지만 불길이 길목을 태웁니다', price: [180, 170, 300], arc: 1.15, range: [8.6, 9.8, 11], every: [2.1, 1.7, 1.3], power: [1, 1.35, 1.8] },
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
    goals: ['가운데 <b>무전 벙커</b>가 부서지면 끝입니다', '좀비를 처치하면 <b>자금</b>이 들어옵니다. 노란 표시가 있는 <b>포좌</b>를 눌러 무기를 놓고, 놓은 무기를 눌러 강화하거나 방향을 바꾸세요', '문의 <b>바리케이드</b>가 부서지면 소총 분대나 화염방사조를 곁에 세워 고치세요', '<b>생산</b>에서 자금으로 <b>분대와 전차</b>를 뽑습니다. 가운데 건물 곁에 있으면 줄어든 병사도 자금으로 채웁니다', '연달아 처치하면 <b>폭격</b>이 차오릅니다. 가득 차면 원하는 곳에 부르세요', '쓰러진 아군은 8초 뒤 <b>좀비로 일어납니다</b>. 불에 태우면 일어나지 않습니다'],
  },
});
MISSION_FORCES.zombie = [];
const undead = () => battle.mission?.kind === 'zombie';
const funds = () => Math.floor(stock[0].manpower);
const deadCount = () => squads.reduce((n, s) => n + (s.horde ? s.men.length : 0), 0);
const bunkerOf = () => things.find(t => t.name === chart.heart);
// Every map of this mode is a chart with only: 'zombie' and a key of its own. The rules read these from it, so the maps may differ in all of them:
//   heart   name of the building in the middle that has to be held          post    half the length of the post along x and along y
//   gate    half the width of a gate                                       gates   where they are, on the walls of the post
//   pads    { x, y, face } of the weapon pits                              graves  { x, y, way? } where the dead come out; way: what a heavy one drives along to its gate
//   rate, pay, grow  times how many come, what each brings in and how fast their health grows, 1 when left out
//   first, second  where the first two squads stand, clear of the pits; stand  how far outside the walls the general stops. Both may be left out
//   bosses  their order                                                    own     name of the rules that only this map has, see OWN in zombieboss.js
const square = (x, y) => Math.max(Math.abs(x), Math.abs(y)), rimOf = (x, y) => Math.max(Math.abs(x) - chart.post[0], Math.abs(y) - chart.post[1]); // how far from the middle; how far outside the walls, below 0 inside
const onX = g => Math.abs(g.x) > chart.post[0] - .5; // does this gate stand on one of the two walls across x?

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
  missionSquad(0, 'rifle', ...(chart.first || [3.4, 4.2]), .8); missionSquad(0, 'flamer', ...(chart.second || [-4.2, .5]), 3.1);
  for (const k of [0, 2]) armPad(m.pads[k], 'mg');
  deadWays = null;
}
let deadWays = null; // how far every spot is from the bunker, with the gates open; worked out again whenever it is missing
function waysIn() {
  if (deadWays) return deadWays;
  const kept = [];
  for (let c = 0; c < NAV * NAV; c++) if (nav[c]) { const x = NAV0 + (c % NAV + .5) * CELL, y = NAV0 + ((c / NAV | 0) + .5) * CELL; if (square(x, y) < 2.6) { kept.push(c, nav[c]); nav[c] = 0; } } // to its middle, or they would all come to one side of it
  deadWays = distanceField(0, 0, -1);
  for (let k = 0; k < kept.length; k += 2) nav[kept[k]] = kept[k + 1];
  return deadWays;
}

/* ---------- where and when they come ---------- */
function tideNow(t) { const d = ZOMBIE.tide, x = t % (d.rise + d.ebb); return x < d.rise ? lerp(d.low, d.high, x / d.rise) : d.calm; }
const flowNow = (t, level) => { const [a, b, c] = ZOMBIE.flow; return (a + b * t + c * t * t) * (chart.rate ?? 1) * ZOMBIE.level.flow[level] * EASE * tideNow(t) * (battle.mission.more || 1); }; // EASE: match.js
const healthNow = (t, level) => (1 + (Math.max(0, t - ZOMBIE.tough[0]) * ZOMBIE.tough[1] + Math.max(0, t - ZOMBIE.tough[2]) * Math.max(0, t - ZOMBIE.tough[2]) * ZOMBIE.tough[3]) * (chart.grow ?? 1)) * ZOMBIE.level.health[level] * EASE * (battle.mission.tough || 1); // more, tough, share: coop.js
function graveSide(k) { // where a grave lies, as seen on the screen
  const g = chart.graves[k], a = project(0, 0, 0), b = project(g.x, g.y, 0);
  return COMPASS[(Math.round(Math.atan2((b.sy - a.sy) * 1.6, b.sx - a.sx) / (Math.PI / 4)) + 8) % 8];
}
function openGraves(m) { // every so often other graves open: neighbours first, and more of them as time goes by
  const all = chart.graves, count = all.length, ring = all.map((g, k) => k).sort((a, b) => Math.atan2(all[a].y, all[a].x) - Math.atan2(all[b].y, all[b].x));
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
  const o = { squad: s, team: 1, look: deadLook(kind), vehicle: false, turret: 0, rolled: 0, coax: 0, prey: null, x, y, yaw: Math.atan2(-y, -x), max: hp, hp, goal: null, field: null, gait: Math.random(), pace: k.pace[0] + Math.random() * (k.pace[1] - k.pace[0]), pose: POSE_CRAWL, shot: 0, recoil: 0, burst: 0, scan: 0, target: null, stuck: 0, moving: true, think: Math.random() * .2, up: slow, bite: Math.random() * .6 };
  s.men.push(o); men.push(o);
  return o;
}
function spawnDead(m, dt) {
  const t = battle.time - ZOMBIE.first;
  if (t < 0) return;
  if (battle.time > m.turnAt) openGraves(m);
  const room = ZOMBIE.most - deadCount();
  m.purse = Math.min(m.purse + flowNow(t, m.level) * dt, 12);
  for (let n = Math.min(room, Math.floor(m.purse), 4); n > 0; n--) { // never many in one step
    m.purse--;
    const g = chart.graves[Math.random() < .12 ? Math.random() * chart.graves.length | 0 : m.open[Math.random() * m.open.length | 0]], a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 4.6;
    rouse(kindNow(t), ...freeNear(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r));
  }
  for (const kind in DEAD) if (DEAD[kind].news && t > DEAD[kind].from && !m.told[kind]) { m.told[kind] = true; hear('alarm'); tell(DEAD[kind].news); }
  const next = bossesAt(m.tigers + 1), name = next.map((k, i) => i < next.length - 1 ? josa(DEAD[k].name, '과', '와') : DEAD[k].name).join(' ');
  if (battle.time > ZOMBIE.tiger * (m.tigers + 1) - ZOMBIE.warn && (m.warnedOf || 0) <= m.tigers) { m.warnedOf = m.tigers + 1; hear('siren'); tell(`${ZOMBIE.warn}초 뒤 ${josa(name, '이', '가')} 옵니다. ${DEAD[next[0]].advice}`); }
  if (battle.time > ZOMBIE.tiger * (m.tigers + 1)) { m.tigers++; next.forEach((kind, k) => wakeBoss(m, kind, m.open[k * 2 % m.open.length] ?? 0)); }
}
const SHARED = ['officer', 'bomber', 'helmet', 'runner']; // whoever comes among the common ones; zombieboss.js adds to it
function kindNow(t) {
  let pick = Math.random();
  for (const kind of SHARED) {
    const k = DEAD[kind];
    if (t < k.from) continue;
    pick -= lerp(...k.share, Math.min(1, (t - k.from) / 300));
    if (pick < 0) return k.most && (battle.mission.hordes?.[kind]?.men.length || 0) >= k.most ? 'walker' : kind;
  }
  return 'walker';
}

/* ---------- the dead ---------- */
const deadGrid = new Map(), deadKey = (x, y) => (Math.floor(y / 1.3) + 200) * 512 + Math.floor(x / 1.3) + 200; // who is near whom, made anew every step
function gridDead() { for (const c of deadGrid.values()) c.length = 0; for (const s of squads) if (s.horde && !DEAD[s.horde].boss) for (const o of s.men) { const k = deadKey(o.x, o.y), c = deadGrid.get(k); if (c) c.push(o); else deadGrid.set(k, [o]); } }
function crowdAt(x, y, r) { // how many of them stand within r
  let n = 0; const w = Math.ceil(r / 1.3);
  for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) { const c = deadGrid.get(deadKey(x + i * 1.3, y + j * 1.3)); if (c) for (const o of c) if (Math.hypot(o.x - x, o.y - y) < r) n++; }
  return n;
}
const HULL_GAP = 1.3; // they stand round a tank, not in it
let ourMen = [], officers = []; // of this step
const gateAhead = (m, x, y) => m.gates.find(g => g.hp > 0 && (onX(g) ? Math.abs(y - g.y) < chart.gate + .7 && Math.sign(x) === Math.sign(g.x) && Math.abs(x) > chart.post[0] - .3 && Math.abs(x) < chart.post[0] + 1 : Math.abs(x - g.x) < chart.gate + .7 && Math.sign(y) === Math.sign(g.y) && Math.abs(y) > chart.post[1] - .3 && Math.abs(y) < chart.post[1] + 1));
function decide(o, m) { // where to, and what is within reach of his teeth: { man } or { pad } or { gate } or bunker
  o.prey = null; o.foe = '';
  const closed = !DEAD[o.squad.horde].low && gateAhead(m, o.x, o.y), out = square(o.x, o.y);
  let near = 4.5, man = null;
  for (const q of ourMen) { const d = Math.hypot(q.x - o.x, q.y - o.y) - (q.vehicle ? HULL_GAP : 0); if (d < near && (d < 1.2 || (!closed && straight(o, [q.x, q.y])))) { near = d; man = q; } }
  if (closed && !(man && near < 1.2)) { o.foe = 'gate'; o.at = m.gates.indexOf(closed); o.way = onX(closed) ? [-Math.sign(o.x), 0] : [0, -Math.sign(o.y)]; }
  else if (man) { o.foe = 'man'; o.prey = man; o.way = [(man.x - o.x) / (near || 1), (man.y - o.y) / (near || 1)]; }
  else {
    if (rimOf(o.x, o.y) < 0) for (const p of m.pads) if (p.type && p.hp > 0) { const d = Math.hypot(p.x - o.x, p.y - o.y); if (d < near) { near = d; o.foe = 'pad'; o.at = p.k; o.way = [(p.x - o.x) / (d || 1), (p.y - o.y) / (d || 1)]; } }
    if (!o.foe) { if (out < 3.1) { o.foe = 'bunker'; o.way = [-o.x / (out || 1), -o.y / (out || 1)]; } else o.way = downhill(waysIn(), o.x, o.y); }
  }
  o.quick = officers.some(q => q !== o && Math.hypot(q.x - o.x, q.y - o.y) < 7) ? 1.45 : 1;
}
function stepDead(o, dt) {
  const m = battle.mission, k = DEAD[o.squad.horde];
  if (o.up > 0) { o.up -= dt; o.pose = o.up > .55 ? (o.up * 3 | 0) % 2 ? POSE_CRAWL : POSE_CRAWL2 : 0; return; }
  if ((o.think -= dt) < 0 || !o.way) { o.think = .2 + Math.random() * .16; decide(o, m); }
  if (o.prey && o.prey.hp <= 0) { o.prey = null; o.foe = ''; }
  if (k.act && k.act(o, dt, m)) { o.rest = battle.time; return; } // he has something of his own to do, see zombieboss.js
  const pad = o.foe === 'pad' ? m.pads[o.at] : null, gate = o.foe === 'gate' ? m.gates[o.at] : null;
  const reach = o.prey ? Math.hypot(o.prey.x - o.x, o.prey.y - o.y) < 1.15 + (k.wide || 0) + (o.prey.vehicle ? HULL_GAP : 0) : pad ? pad.hp > 0 && Math.hypot(pad.x - o.x, pad.y - o.y) < 1.75 : gate ? gate.hp > 0 && rimOf(o.x, o.y) < .75 : o.foe === 'bunker' && square(o.x, o.y) < 2.75;
  let [tx, ty] = o.way, px = 0, py = 0;
  if (reach) {
    if (k === DEAD.bomber) { o.slain = 'self'; wound(o, 1e6, null); kill(o); return; }
    if ((o.bite -= dt) < 0) {
      o.bite = .75 + Math.random() * .35;
      if (o.prey) { wound(o.prey, k.bite * (o.prey.vehicle ? ZOMBIE.troops.bitten : 1), null); o.prey.squad.hitAgo = 0; if (o.prey.hp <= 0) kill(o.prey); }
      else if (pad) hurtPad(pad, k.bite);
      else if (gate) hurtGate(gate, k.smash || k.bite);
      else hurtBunker(k.bite * .35, o.x, o.y); // concrete: once they are at the wall there are some seconds left to drive them off
      hear('gnaw', o.x, o.y);
    }
    tx *= .15; ty *= .15;
  }
  const key = deadKey(o.x, o.y);
  for (let j = -512; j <= 512; j += 512) for (let i = -1; i <= 1; i++) { const c = deadGrid.get(key + j + i); if (c) for (const q of c) { const dx = o.x - q.x, dy = o.y - q.y, dd = dx * dx + dy * dy; if (q === o || dd > 1 || dd < 1e-6) continue; const e = Math.sqrt(dd), f = (1 - e) / e * .9; px += dx * f; py += dy * f; } }
  const v = o.pace * o.quick * snagged(o) * dt, vx = tx + px, vy = ty + py, n = Math.max(1, Math.hypot(vx, vy)), x0 = o.x, y0 = o.y;
  let nx = o.x + vx / n * v, ny = o.y + vy / n * v;
  const shut = !k.low && rimOf(x0, y0) > -.1 && gateAhead(m, nx, ny); // nobody gets past boards that still stand
  if (shut) { if (onX(shut)) { if (Math.abs(nx) < chart.post[0] + .5) nx = x0; } else if (Math.abs(ny) < chart.post[1] + .5) ny = y0; }
  if (!navAt(nx, o.y) || navAt(o.x, o.y)) o.x = nx; if (!navAt(o.x, ny) || navAt(o.x, o.y)) o.y = ny;
  const went = Math.hypot(o.x - x0, o.y - y0);
  o.gait = (o.gait + (reach ? dt * 1.6 : went / (k === DEAD.runner ? 2.1 : 1.6))) % 1; o.pose = k.low ? o.gait < .5 ? POSE_CRAWL : POSE_CRAWL2 : Math.floor(o.gait * WALK) % WALK;
  turn(o, Math.atan2(o.way[1], o.way[0]), dt * 6);
}
function hurtPad(p, d) { p.hp -= d; p.hitAt = battle.time; if (p.hp <= 0) { p.hp = 0; p.fell = battle.time; hear('alarm'); tell(`${GUNS[p.type].name} 사수가 쓰러졌습니다. 포좌를 눌러 다시 배치하세요`); const m = battle.mission; for (const s of [-.7, .7]) layDown(m, p.x + s, p.y + .4, lookOf(0, 'mg')); } }
function hurtGate(g, d) {
  if (g.hp <= 0) return;
  g.hp = Math.max(0, g.hp - d); g.hitAt = battle.time;
  if (!g.hp) { const at = project(g.x, g.y, 0), o = project(0, 0, 0); hear('collapse', g.x, g.y, { loud: .5 }); hear('alarm'); tell(`${at.sx < o.sx ? '왼쪽' : '오른쪽'} ${at.sy < o.sy ? '위' : '아래'} 문이 뚫렸습니다`); }
  showGate(g);
}
function showGate(g) { // its three pieces fall one after the other
  const own = things.filter(t => t.kind === 'barrier' && Math.hypot(middle(t).x - g.x, middle(t).y - g.y) < 2.5), stand = Math.ceil(g.hp / ZOMBIE.gate * own.length - .01);
  own.forEach((t, k) => { const stage = k < stand ? 0 : 1; if (t.stage !== stage) { t.stage = stage; pictureOf(t); const [x0, y0, x1, y1] = t.box; compose(Math.max(0, x0 - 5), Math.max(0, y0 - 5), Math.min(MAP_W, x1 + 5), Math.min(MAP_H, y1 + 5)); hear('snap', g.x, g.y); } }); // they block no cells, so the ways stay as they are
}
function hurtBunker(d, x, y) { // gathered into blows worth hearing
  const m = battle.mission, house = bunkerOf();
  m.sore += d; m.soreAt = battle.time;
  if (m.sore < 24 || !house || house.hp <= 0) return;
  batter(house, m.sore, { x, y }); m.sore = 0;
}
function layDown(m, x, y, look) { m.rising.push({ x, y, at: battle.time + ZOMBIE.rise }); if (look !== undefined) fallen.push({ x, y, team: look, dir: Math.random() * DIRS | 0, at: battle.time, who: -1 }); }
function stepRising(m) { // our own dead
  for (const r of m.rising) {
    if (men.some(o => o.raised > r.at - ZOMBIE.rise && Math.hypot(o.x - r.x, o.y - r.y) < 2)) { r.at = 0; continue; } // the medics were quicker
    if (battle.fires?.some(f => Math.hypot(f.x - r.x, f.y - r.y) < 1.5)) { r.at = 0; continue; } // burnt: he stays down
    if (battle.time < r.at || r.at === 0) continue;
    r.at = 0;
    const k = fallen.findIndex(f => f.team < deadFrom() && Math.hypot(f.x - r.x, f.y - r.y) < .6);
    if (k >= 0) fallen.splice(k, 1);
    rouse('walker', r.x, r.y, 1); hear('groan', r.x, r.y);
    if (!m.told.risen) { m.told.risen = true; tell('쓰러진 아군이 좀비로 일어났습니다. 불에 태우면 막을 수 있습니다'); }
  }
  m.rising = m.rising.filter(r => r.at > 0);
}

/* ---------- the big one ---------- */
function roadIn(g) { // from a grave through the nearest gate to the wall of the building in the middle
  if (g.way) return g.way.map(p => p.slice());
  const gate = battle.mission.gates.slice().sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0], u = Math.sign(gate.x), v = Math.sign(gate.y), far = Math.hypot(gate.x, gate.y);
  return gate.x && gate.y ? [onX(gate) ? [gate.x + u * 4.6, gate.y] : [gate.x, gate.y + v * 4.6], [gate.x, gate.y], [gate.x / far * 5, gate.y / far * 5]] : [[u * 14, v * 14], [u * 5, v * 5]];
}
const bossesAt = n => [chart.bosses[(n - 1) % 3], ...(n > 3 ? [chart.bosses[n % 3]] : [])]; // which of them come the n-th time: from the fourth on two at once
const bossHealth = (kind, m) => DEAD[kind].hp * (1 + (m.tigers - 1) * (m.tigers > 3 ? .6 : .8)) * ZOMBIE.level.health[m.level] * EASE * (m.tough || 1);
function wakeBoss(m, kind, from) { WAKE[kind](m, from); }
const WAKE = { tiger: wakeTiger };
function wakeTiger(m, from) {
  const g = chart.graves[from], path = roadIn(g);
  const o = rouse('tiger', g.x, g.y, 0), hp = bossHealth('tiger', m);
  Object.assign(o, { vehicle: true, paint: 3, hp, max: hp, up: 0, turret: o.yaw, path, leg: 0, ram: 0 });
  shakeFrom(g.x, g.y, .7); hear('alarm'); hear('blast', g.x, g.y); tell(`좀비 티거가 ${graveSide(from)}에서 밀고 들어옵니다`);
}
const cube = v => v * v * v; // not **: browsers differ in its last digit
function stepTiger(o, dt) { // it knows no way round and fires nothing: it drives over whatever is in front of it
  const m = battle.mission, [gx, gy] = o.path[o.leg], d = Math.hypot(gx - o.x, gy - o.y), last = o.leg === o.path.length - 1, off = turnBy(o.yaw, last && d < .6 ? Math.atan2(-o.y, -o.x) : Math.atan2(gy - o.y, gx - o.x));
  if (d < 1.2 && !last) { o.leg++; return; }
  o.recoil -= dt; o.yaw += clamp(off, -.7 * dt, .7 * dt); o.turret = o.yaw + Math.sin(battle.time * .5 + o.squad.id) * .3;
  if (d > .6) { const v = o.pace * cube(Math.max(0, Math.cos(off))) * dt; o.x += Math.cos(o.yaw) * v; o.y += Math.sin(o.yaw) * v; o.rolled += v; }
  else if ((o.ram -= dt) < 0) { o.ram = 2.3; hurtBunker(46, o.x * .5, o.y * .5); shakeFrom(o.x, o.y, .5); hear('stone', o.x, o.y); }
  for (const g of m.gates) if (g.hp > 0 && Math.hypot(g.x - o.x, g.y - o.y) < 3.4) { hurtGate(g, 1e6); shakeFrom(g.x, g.y, .6); }
  for (const p of m.pads) if (p.type && p.hp > 0 && Math.hypot(p.x - o.x, p.y - o.y) < 3) hurtPad(p, 150 * dt);
  for (const q of ourMen) if (q.hp > 0 && Math.hypot(q.x - o.x, q.y - o.y) < (q.vehicle ? 4 : 2.2)) { wound(q, (q.vehicle ? 90 : 260) * dt, null); q.squad.hitAgo = 0; if (q.hp <= 0) kill(q); }
}

/* ---------- the weapons in the pits ---------- */
function noteGun(p) { // its own line in the report after the battle, like a squad's
  const m = battle.mission, n = m.sold = (m.sold || 0) + 1, kind = { how: 'heavy', quad: 'at', flame: 'flamer' }[p.type] || p.type;
  p.by.id = -10 - n;
  if (battle.report) battle.report.squads[p.by.id] = { team: 0, type: kind, name: `${GUNS[p.type].name} 포좌`, look: lookOf(0, kind), vehicle: p.type === 'how', down: 0, tanks: 0, flags: 0, lost: 0, worth: 0, rank: 0, gone: false };
}
const padPrice = (type, level) => GUNS[type].price[level - 1];
const padWorth = p => GUNS[p.type].price.slice(0, p.level).reduce((a, b) => a + b, 0);
const padAgain = p => Math.round(padWorth(p) * ZOMBIE.again), padBack = p => Math.round(padWorth(p) * ZOMBIE.sell * (p.hp > 0 ? 1 : .5));
function armPad(p, type) { Object.assign(p, { type, level: 1, hp: ZOMBIE.crew, shot: .8, scan: 0, heat: 0, hot: false, burst: 0, mag: GUNS[type].mag?.[0] || 0, recoil: 0, prey: null, by: { pad: type, team: 0, type: { mg: 'mg', flame: 'flamer', mortar: 'mortar', at: 'at' }[type] || 'at', men: [], id: 0, rank: 0, state: 'hold' } }); noteGun(p); }
// what the player may do with a pit. Each returns a word why not, or nothing when it is done
function buyGun(k, type) {
  const m = battle.mission, p = m.pads[k], price = padPrice(type, 1);
  if (p.type) return '이미 무기가 있습니다';
  if (funds() < price) return '자금이 모자랍니다';
  stock[0].manpower -= price; armPad(p, type); return '';
}
function raiseGun(k) {
  const p = battle.mission.pads[k];
  if (!p.type || p.hp <= 0 || p.level > 2) return '더 강화할 수 없습니다';
  const price = padPrice(p.type, p.level + 1);
  if (funds() < price) return '자금이 모자랍니다';
  stock[0].manpower -= price; p.level++; p.hp = ZOMBIE.crew; p.heat = 0; p.hot = false; p.mag = GUNS[p.type].mag?.[p.level - 1] || 0; return '';
}
function turnGun(k, face) { const p = battle.mission.pads[k]; p.face = face; p.prey = null; p.scan = 0; return ''; }
function crewGun(k) {
  const p = battle.mission.pads[k], price = padAgain(p);
  if (!p.type || p.hp > 0) return '사수가 있습니다';
  if (crowdAt(p.x, p.y, 2)) return '포좌에 좀비가 있습니다';
  if (funds() < price) return '자금이 모자랍니다';
  stock[0].manpower -= price; p.hp = ZOMBIE.crew; p.shot = 1; return '';
}
function sellGun(k) { const p = battle.mission.pads[k]; if (!p.type) return '빈 포좌입니다'; stock[0].manpower += padBack(p); Object.assign(p, { type: null, level: 0, hp: 0, prey: null, by: null }); return ''; }

const val = (v, p) => Array.isArray(v) ? v[p.level - 1] : v;
function preyFor(p, g) { // the nearest it may shoot at, not always the very nearest, so that a crew does not waste its fire on one man
  const reach = val(g.range, p), list = [];
  for (const s of squads) if (s.horde) for (const o of s.men) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d > reach || (g.arc && Math.abs(turnBy(p.face, angleTo(p, o))) > g.arc)) continue;
    const big = DEAD[s.horde].boss, v = d + Math.random() * 4 + (p.type === 'at' ? (big ? -60 : s.horde === 'helmet' || s.horde === 'officer' || s.horde === 'shield' ? -14 : 0) : DEAD[s.horde].hard ? 30 : s.horde === 'bomber' ? -3 : s.horde === 'helmet' && p.type === 'mg' ? 4 : 0);
    list.push([v, o]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < Math.min(6, list.length); k++) if (clearShot(p, list[k][1])) return list[k][1];
  return null;
}
function crowdFor(p, g, blast) { // where a shell does most: a few of them at random, and whoever stands round them; aimed ahead of their steps
  const reach = val(g.range, p), all = []; let best = null, top = 0;
  for (const s of squads) if (s.horde) for (const o of s.men) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < reach && d > g.least) all.push(o); }
  for (let k = 0; k < Math.min(14, all.length); k++) { const o = all[Math.random() * all.length | 0], v = DEAD[o.squad.horde].boss ? 14 : crowdAt(o.x, o.y, blast * .8) + 1.5 * square(o.x, o.y) / -40; if (v > top || !best) { top = v; best = o; } }
  return best;
}
const padMuzzle = (p, pose, type) => muzzles[frameOf(lookOf(0, type), dirOf(p), pose)];
function tracer(p, mz, x, y, big) { const a = project(p.x, p.y, 0), b = project(x, y, .9); shots.push({ x0: Math.round(a.sx) + mz[0], y0: Math.round(a.sy) + mz[1], d0: a.d + mz[2], x1: b.sx, y1: b.sy, d1: b.d, age: 0, long: Math.hypot(x - p.x, y - p.y) / (big ? 60 : 95), big }); }
const softness = (o, how) => o.vehicle ? { ball: .06, shell: .8 }[how] : DEAD[o.squad.horde]?.[how] ?? 1;
function strike(o, amount, how, p) { if (o.hp <= 0) return; wound(o, amount * softness(o, how) * (.85 + Math.random() * .3), p.by); if (o.hp <= 0) kill(o); }
function line(p, yaw, far, wide, most, each) { // whoever stands in the way of a shot, nearest first
  const c = Math.cos(yaw), s = Math.sin(yaw), hit = [];
  for (const q of squads) if (q.horde) for (const o of q.men) { const dx = o.x - p.x, dy = o.y - p.y, on = dx * c + dy * s; if (on > .5 && on < far && Math.abs(dx * s - dy * c) < (o.vehicle ? 1.6 : wide)) hit.push([on, o]); }
  hit.sort((a, b) => a[0] - b[0]);
  const got = hit.slice(0, most), shield = p.type === 'at' ? -1 : got.findIndex(h => h[1].squad.horde === 'shield'); if (shield >= 0) got.length = shield + 1; // steel plate: only a shell goes through it to those behind
  for (const h of got) each(h[1]);
  return got.length ? got[got.length - 1][0] : 0;
}
function stepGun(p, dt) {
  const g = GUNS[p.type]; p.recoil -= dt;
  if (p.hp < ZOMBIE.crew && battle.time - (p.hitAt ?? -9) > 5) p.hp = Math.min(ZOMBIE.crew, p.hp + 14 * dt);
  if (p.type === 'mg') { p.heat = Math.max(0, p.heat - g.cool * dt * (p.hot ? 1.8 : 1)); if (p.hot && p.heat < .2) p.hot = false; }
  if (p.type === 'flame' && p.fired > 0) { p.fired -= dt; return; } // the jet sweeps by itself, see stepFlames()
  if ((p.scan -= dt) < 0 || (p.prey && p.prey.hp <= 0)) { p.scan = .25 + Math.random() * .15; p.prey = g.least ? crowdFor(p, g, WEAPONS['pad' + p.type + p.level].blast) : preyFor(p, g); }
  const o = p.prey; p.shot -= dt;
  if (!o) { p.burst = 0; if (p.type === 'quad' && p.mag < val(g.mag, p) && p.shot < -2) { p.mag = val(g.mag, p); } if (g.arc) turn(p, p.face, dt * 3); return; }
  const to = angleTo(p, o); turn(p, to, dt * (p.type === 'how' ? 3 : 8));
  if (p.shot > 0 || p.hot || Math.abs(turnBy(p.yaw, to)) > .25) return;
  if (p.type === 'mg') {
    if (!p.burst) p.burst = g.burst;
    const yaw = to + (Math.random() - .5) * .09, d = Math.hypot(o.x - p.x, o.y - p.y), far = line(p, yaw, val(g.range, p), .5, 1 + val(g.through, p), q => strike(q, val(g.damage, p), 'ball', p)) || d + 2;
    tracer(p, padMuzzle(p, POSE_MG_FIRE, 'mg'), p.x + Math.cos(yaw) * far, p.y + Math.sin(yaw) * far); p.recoil = .07; hear('mg', p.x, p.y);
    p.heat += val(g.heat, p); if (p.heat >= 1) { p.hot = true; p.burst = 0; }
    p.shot = --p.burst > 0 ? val(g.gap, p) : g.every;
  } else if (p.type === 'quad') {
    p.shot = 0;
    for (let n = 0; n < 2 && p.shot <= 0; n++) { // four barrels: two rounds at a time, and the whole gun sways across the crowd
      const yaw = p.yaw + Math.sin(battle.time * 2.6 + p.k) * g.sway * .5 + (Math.random() - .5) * g.sway, r = val(g.range, p) * .95, far = line(p, yaw, r, .6, 1 + val(g.through, p), q => strike(q, val(g.damage, p), q.vehicle ? 'shell' : 'flak', p)) || r * (.6 + Math.random() * .4);
      const x = p.x + Math.cos(yaw) * far, y = p.y + Math.sin(yaw) * far;
      tracer(p, gunMuzzle('quad', p.yaw, p.mag & 3), x, y); if (p.mag % 5 === 0) puffs.push({ x, y, age: -far / 95, seed: Math.random() * 99 | 0, hit: false });
      p.mag--;
    }
    p.recoil = .05; hear('flak', p.x, p.y); p.shot = p.mag > 0 ? g.gap * 2 : val(g.load, p); if (p.mag <= 0) p.mag = val(g.mag, p);
  } else if (p.type === 'at') {
    const r = val(g.range, p), far = line(p, to, r, .65, val(g.through, p), q => strike(q, val(g.damage, p) * (q.vehicle ? 1.25 : 1), 'shell', p)) || Math.hypot(o.x - p.x, o.y - p.y), x = p.x + Math.cos(to) * far, y = p.y + Math.sin(to) * far;
    tracer(p, padMuzzle(p, POSE_AT, 'at'), x, y, true); blasts.push({ x, y, age: -far / 60, seed: Math.random() * 99 | 0, size: .45, high: .6 }); hear('at', p.x, p.y); p.recoil = .2; p.shot = val(g.every, p);
  } else if (p.type === 'flame') {
    flames().push({ m: p, by: p.by, team: 0, x: p.x, y: p.y, yaw: to, far: Math.min(val(g.range, p), Math.hypot(o.x - p.x, o.y - p.y) + 2), to: o.squad, house: null, age: 0, hit: false, seed: Math.random() * 99 | 0 });
    p.by.power = val(g.power, p); p.moving = false; p.fired = WEAPONS.flamer.long; hear('flame', p.x, p.y); p.shot = val(g.every, p);
  } else { // mortar and howitzer
    const w = WEAPONS['pad' + p.type + p.level], a = Math.random() * 6.28, r = Math.random() * w.scatter, slow = o.vehicle || o.up > 0 || battle.time - (o.rest ?? -9) < .1 ? 0 : o.pace * w.flight * .85, [ux, uy] = o.way || [0, 0];
    shells.push({ x0: p.x, y0: p.y, x: o.x + ux * slow + Math.cos(a) * r, y: o.y + uy * slow + Math.sin(a) * r, age: 0, team: 0, by: p.by, w });
    p.recoil = .3; hear(p.type === 'how' ? 'cannon' : 'mortar', p.x, p.y); hear('whistle', o.x, o.y, { late: .6 }); if (p.type === 'how') { shakeFrom(p.x, p.y, .3); const mz = gunMuzzle('how', p.yaw); shots.push({ ...flashAt(p, mz) }); }
    p.shot = val(g.every, p) * (.9 + Math.random() * .2);
  }
}
const flashAt = (p, mz) => { const a = project(p.x, p.y, 0), x = Math.round(a.sx) + mz[0], y = Math.round(a.sy) + mz[1]; return { x0: x, y0: y, d0: a.d + mz[2], x1: x + Math.cos(p.yaw + .785) * 40, y1: y + Math.sin(p.yaw + .785) * 20 - 26, d1: a.d + 9, age: 0, long: 9, big: true }; }; // only the flash: the shell itself is drawn on its way

/* ---------- pay, chains and the air raid ---------- */
const raidNeed = m => ZOMBIE.bombs.need + ZOMBIE.bombs.more * m.raids;
function reward(o) { // one of them is down
  if (battle.over) return;
  const m = battle.mission, k = DEAD[o.squad.horde], pay = k.pay * (chart.pay ?? 1) * ZOMBIE.level.pay[m.level] / EASE * (m.share || 1), by = o.slain || 'other'; // the fewer they are, the more each brings in
  if (k === DEAD.bomber) m.booms.push({ x: o.x, y: o.y, at: battle.time + .12, by });
  if (k.last) k.last(o, m);
  if (by === 'self') return; // he got where he wanted to go
  m.kills++; m.earned += pay; stock[0].manpower += pay; m.tally[by] = (m.tally[by] || 0) + 1;
  m.chain = battle.time - m.chainAt < ZOMBIE.bombs.chain ? m.chain + 1 : 1; m.chainAt = battle.time; m.best = Math.max(m.best, m.chain);
  if (by !== 'raid') { const was = m.gauge; m.gauge = Math.min(raidNeed(m), m.gauge + (k.boss ? 40 : 1) * (1 + Math.min(m.chain, 60) / 60)); if (was < raidNeed(m) && m.gauge >= raidNeed(m)) { hear('ready'); tell('폭격 준비 완료. 떼가 뭉친 곳에 부르세요'); } }
  if (k.boss) { shakeFrom(o.x, o.y, 1); tell(`${josa(k.name, '을', '를')} 쓰러뜨렸습니다. 자금 ${Math.round(pay)}을 받았습니다`); m.tigersDown = (m.tigersDown || 0) + 1; }
}
function stepBooms(m) { // what the bomber carried: it spares nobody
  const now = m.booms.filter(b => battle.time >= b.at); m.booms = m.booms.filter(b => battle.time < b.at);
  for (const b of now) {
    burst({ x: b.x, y: b.y, team: NONE, by: { pad: b.by, team: 0, type: 'mortar', men: [], id: -9, rank: 0, state: 'hold' }, w: WEAPONS.deadbomb });
    for (const g of m.gates) if (Math.hypot(g.x - b.x, g.y - b.y) < 3.4) hurtGate(g, 260);
    for (const p of m.pads) if (p.type && p.hp > 0 && Math.hypot(p.x - b.x, p.y - b.y) < 3) hurtPad(p, 130);
    if (square(b.x, b.y) < 4) hurtBunker(70, b.x, b.y);
  }
}
function callRaid(x, y, yaw) { // three planes side by side
  const m = battle.mission; m.gauge = 0; m.raids++;
  for (const [k, off] of ZOMBIE.bombs.lines.entries()) { const cx = x - Math.sin(yaw) * off, cy = y + Math.cos(yaw) * off; air().list.push({ team: 0, x: cx, y: cy, yaw, left: ZOMBIE.bombs.fuse + Math.abs(k - 1) * .25, dropped: 0, felled: [], heard: k !== 1, warned: new Map(), marks: Array.from({ length: AIR.bombs }, (_, n) => bombAt(cx, cy, yaw, n, AIR.scatter)) }); }
  return true;
}

/* ---------- fresh men ---------- */
const troopTerms = type => { const u = unitOf(0, type), [manpower, time] = TROOPS[type] || [9999, 1]; return { ...u, manpower, time, fuel: 0 }; };
function whyNoTroops(type) {
  if (!(type in TROOPS)) return '여기서는 뽑을 수 없습니다';
  if (queues[0].length >= ZOMBIE.troops.queue) return '대기열이 가득 찼습니다';
  if (headcount(0) + missing(0) + room(type, 0) > ZOMBIE.troops.cap) return '진지가 가득 찼습니다';
  return funds() < TROOPS[type][0] ? '자금이 모자랍니다' : '';
}
function stepTroops(dt) { // they come out of the bunker, as from a headquarters
  const q = queues[0][0];
  if (!q || (q.left -= dt) > 0) return;
  queues[0].shift();
  const s = missionSquad(0, q.type, ...freeNear(BASES[0][0], BASES[0][1] + 1, gridOf(q.type)), Math.PI / 2);
  hear('ready'); tell(`${s.name} 도착`);
}

function restock(m) { // the two first squads are never gone for good
  for (const type of ['rifle', 'flamer']) if (!squads.some(s => !s.team && s.type === type && s.men.length)) { // lost: others come up from the bunker
    m.gone ||= {}; m.gone[type] ??= battle.time;
    if (battle.time - m.gone[type] > ZOMBIE.back) { delete m.gone[type]; const s = missionSquad(0, type, ...freeNear(BASES[0][0], BASES[0][1]), .8); hear('ready'); tell(`${s.name} 도착`); }
  }
}

/* ---------- every step ---------- */
function stepUndead(dt) {
  const m = battle.mission, house = bunkerOf();
  m.left = battle.time; stock[0].fuel = 999; score = [MATCH.score, MATCH.score];
  spawnDead(m, dt); stepRising(m); stepBooms(m); stepLobs(m); OWN[chart.own]?.step(m, dt);
  for (const p of m.pads) if (p.type && p.hp > 0) stepGun(p, dt);
  for (const s of squads) if (!s.team && s.state === 'hold' && s.men.length) { // hands on the boards, once nothing bites
    const g = m.gates.find(g => g.hp < ZOMBIE.gate && Math.hypot(g.x - s.x, g.y - s.y) < 4.5);
    s.mends = !!g && battle.time - (g.hitAt ?? -9) > 1.2 && !crowdAt(g.x, g.y, 2.4);
    if (s.mends) { g.hp = Math.min(ZOMBIE.gate, g.hp + ZOMBIE.mend * s.men.length * dt); showGate(g); if ((s.knock = (s.knock || 0) - dt) < 0) { s.knock = .5; hear('dig', g.x, g.y); } }
  }
  stepTroops(dt);
  restock(m);
  if (battle.time - m.chainAt > ZOMBIE.bombs.chain && m.gauge < raidNeed(m)) { m.chain = 0; m.gauge = Math.max(0, m.gauge - ZOMBIE.bombs.fade * dt); }
  if ((m.moan = (m.moan || 0) - dt) < 0) { m.moan = 1.4 + Math.random() * 2.2; const all = squads.filter(s => s.horde && s.men.length), s = all[Math.random() * all.length | 0]; if (s) { const o = s.men[Math.random() * s.men.length | 0]; hear('groan', o.x, o.y); } }
  m.done = house ? Math.max(0, house.hp / house.full) : 0;
  battle.record.note = `${missionClock(Math.floor(battle.time))} 버팀, ${m.kills}마리 처치`;
  if (!house || house.hp <= 0) { battle.over = 'lost'; battle.how = 'mission'; m.why = `${josa(chart.heart, '이', '가')} 무너졌습니다.`; }
}
MISSION_PLAY.zombie = {
  clock: '버틴 시간',
  begin: beginZombies,
  step() {}, pull: () => 0, marks: () => [], spot: () => ({ x: 0, y: 0 }),
  news(m) {
    const broken = m.gates.filter(g => g.hp <= 0).length, down = m.pads.filter(p => p.type && p.hp <= 0).length;
    if (battle.time - (m.soreAt ?? -9) < 2) return [`${josa(chart.heart, '이', '가')} 공격받고 있습니다`, 'bad'];
    if (battle.time < ZOMBIE.first) return ['포좌를 눌러 무기를 놓으세요', ''];
    if (down) return [`쓰러진 사수 ${down}곳. 포좌를 눌러 다시 배치하세요`, 'bad'];
    if (broken) return [`문 ${broken}곳이 뚫렸습니다. 분대를 세워 고치세요`, 'bad'];
    const t = battle.time - ZOMBIE.first, x = t % (ZOMBIE.tide.rise + ZOMBIE.tide.ebb), big = ZOMBIE.tiger * (m.tigers + 1) - battle.time, side = [...new Set(m.open.slice(0, 2).map(graveSide))].join(', ');
    const own = OWN[chart.own]?.news?.(m); if (own) return own;
    if (big < ZOMBIE.warn) return [`${bossesAt(m.tigers + 1).map(k => DEAD[k].name).join(', ')}까지 ${Math.ceil(big)}초`, 'bad'];
    return x > ZOMBIE.tide.rise ? ['잠시 잦아듭니다. 지금 고치고 강화하세요', 'good'] : [`${side}에서 몰려옵니다`, ''];
  },
  amount: m => `${chart.heart.split(' ').at(-1)} ${Math.ceil(m.done * 100)}%`,
  report: m => `${missionClock(Math.floor(battle.time))} 동안 좀비 ${m.kills}마리를 처치했습니다.`,
};

/* ---------- what is different from other battles ---------- */
{
  const match = stepMatch, whole = step, squad = stepSquad, man = stepMan, tank = stepTank, aim = pickTarget, fell = kill, hurt = wound, look = lookAround, bite = bulletBite, cover = coverBlast, hit = batter, burn = scorch, buyable = whyNot, digging = whyNotDig, calls = whyNoStrike, other = whyNoCall, spot = whyNotThere, fly = callStrike, scald0 = scald, crates = stepAirdrops, terms = termsOf;
  stepMatch = dt => undead() ? stepUndead(dt) : match(dt);
  step = dt => { if (undead()) { gridDead(); ourMen = men.filter(o => !o.team); officers = battle.mission.hordes?.officer?.men || []; } whole(dt); };
  stepSquad = (s, dt) => { if (!s.horde) return squad(s, dt); s.fear = 0; s.seenAt = battle.time; if (s.men.length) { s.x = s.men[0].x; s.y = s.men[0].y; } };
  stepMan = (o, dt) => o.squad.horde ? stepDead(o, dt) : man(o, dt);
  stepTank = (o, dt) => o.squad.horde === 'armor' ? stepArmor(o, dt) : o.squad.horde ? stepTiger(o, dt) : tank(o, dt);
  pickTarget = o => { // our squads: the nearest few first, and the first of them in the line of fire
    if (!undead()) return aim(o);
    const s = o.squad, r = s.type === 'flamer' && !torch(o) || s.type === 'rocket' && !launcher(o) ? WEAPONS.carbine.range : rangeOf(s), near = [], arc = s.type === 'mg' && armsOf(s).arc;
    if (o.vehicle || launcher(o)) { for (const q of squads) if (q.horde && DEAD[q.horde].boss) for (const big of q.men) if (Math.hypot(big.x - o.x, big.y - o.y) < r && clearShot(o, big)) return big; if (!o.vehicle) return null; } // what the armour-piercing weapons are for
    for (const q of squads) if (q.horde && !DEAD[q.horde].hard) for (const e of q.men) { const d = Math.hypot(e.x - o.x, e.y - o.y); if (d < r && (!arc || Math.abs(turnBy(s.face, angleTo(o, e))) < arc)) near.push([d + Math.random() * 2, e]); }
    near.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < Math.min(6, near.length); k++) if (clearShot(o, near[k][1])) return near[k][1];
    return null;
  };
  wound = (o, d, by) => { hurt(o, d, by); if (o.squad.horde && o.hp <= 0) o.slain ||= by?.pad || (by ? by.type : o.blown || 'raid'); };
  kill = o => {
    const inside = undead() && o.squad.men.includes(o); fell(o);
    if (!inside) return;
    if (o.squad.horde) reward(o); else if (!o.vehicle && !battle.fires?.some(f => Math.hypot(f.x - o.x, f.y - o.y) < 1.5)) layDown(battle.mission, o.x, o.y);
  };
  lookAround = t => { if (!undead()) return look(t); seen[t].fill(1); for (const s of squads) s.seenAt = battle.time; };
  bulletBite = (w, o, m) => o.squad.horde ? softness(o, 'ball') : bite(w, o, m);
  scald = (o, d, by) => scald0(o, o.squad.horde ? d * (by?.power || 1) * (DEAD[o.squad.horde].fire ?? 1) : d, by);
  coverBlast = (...a) => undead() ? [] : cover(...a);                                              // the post is not worn down by our own shells
  batter = (house, d, from) => { if (!undead() || (from && from.team === undefined)) hit(house, d, from); }; // only their blows count, see hurtBunker()
  scorch = (x, y) => { if (!undead() || (freshCraters.length < 40 && rimOf(x, y) > 1)) burn(x, y); };
  stepAirdrops = dt => { if (!undead()) crates(dt); };
  whyNot = (t, type) => undead() ? whyNoTroops(type) : buyable(t, type);
  termsOf = (t, type) => undead() && !t ? troopTerms(type) : terms(t, type);
  whyNotDig = (t, kind) => undead() && kind !== 'wire' && kind !== 'mine' ? '여기서는 철조망과 지뢰만 놓을 수 있습니다' : undead() && funds() < FORT[kind].manpower ? '자금이 모자랍니다' : digging(t, kind);
  whyNoStrike = t => !undead() ? calls(t) : battle.mission.gauge < raidNeed(battle.mission) ? `폭격 준비 ${raidShare()}%` : '';
  whyNoCall = (t, kind) => undead() && kind !== 'air' ? '여기서는 폭격만 부를 수 있습니다' : other(t, kind);
  whyNotThere = (t, x, y) => !undead() ? spot(t, x, y) : edgeOf(x, y) > .97 ? '전장 밖입니다' : '';
  callStrike = (t, x, y, yaw = flightTo(t, x, y)) => !undead() ? fly(t, x, y, yaw) : whyNoStrike(t) || whyNotThere(t, x, y) ? false : callRaid(x, y, yaw);
}
const raidShare = () => Math.floor(battle.mission.gauge / raidNeed(battle.mission) * 100);
savePart('undead', () => 0, () => { deadWays = null; if (undead()) for (const g of battle.mission.gates) showGate(g); });
