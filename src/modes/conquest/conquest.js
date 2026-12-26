// The rules of the conquest campaign: a land of regions, taken one by one. Each region is one of the game's battlefields and gives something while it is held and linked to the headquarters.
// Nothing here knows the screen or the browser's storage; that is conquestscreen.js. The picture of the land is in conquestmap.js.
//   a turn     the player attacks one region next to his own (a battle) or waits; then the enemy may strike back at one of the player's regions; then both are paid
//   s          the whole campaign, plain data, see newWar(). s.owner[region] is 0 for the player, 1 for the enemy
//   battle.conquest   marks a battle of the campaign and holds all of its state, so it is saved with the match and gone with the next newBattle()
// The two sides here are the player and the computer; which factions they are is s.side and s.foe, names in FACTIONS. With three or four armies there is s.camps as well and s.owner goes up to 3: conquestarmies.js.
// A battle always has two sides, the player and one army of the computer: battle.conquest.foe is its number in s.owner.
'use strict';
const WAR = {
  stock: [220, 30], army: ['rifle', 'rifle', 'mg'], most: 8,         // at the start; most: squads in the army
  slots: 3, slotsMost: 5,                                          // squads that go into a battle, one more for every training ground
  guards: 3, guardPrice: 100,                                      // squads that can hold a region, and manpower for one
  cap: [27, 1, 40],                                                // men on the field: at the start, for every region, at most
  men: [.92, .04], fuel: [.7, .22, 1.6],                           // the player's income in a battle: without anything, for every farm (or oil field), at most
  foeCap: [24, 4], foeMen: [.8, .035], foeFuel: [.55, .17, 1.4],   // the enemy's: cap is without anything, for every step of the region's strength
  foeAim: [1, .97, 1.05, 1.08], foePay: [1, .9, 1, 1.1],              // for a region of strength 1, 2, 3
  grow: [.01, .16],                                                // the enemy earns more every turn, at most this much
  brace: [.015, .2],                                               // and aims and earns more for every region that the player has taken, at most this much: the army grows with them
  tank: 240, tanks: 2,                                             // seconds until the first tank from a works comes, and how many come in a battle
  ships: [2, 1],                                                   // destroyers more in a sea battle for the ports a side holds, at most
  score: 230, until: 420,                                          // points of both sides; seconds to hold out when a region is defended
  post: .92,                                                       // times the enemy's aim in a region next to an observation post of the player
  tire: [.06, .18],                                                // every attack that fails takes this much off his aim and pay in that region until it is taken, at most the second
  raid: { aim: 1.2, pay: 1.3, squads: 2 },                         // when he strikes back: times his aim and pay, and squads he has from the start besides one for every step of his strength
  fourth: .9,                                                      // times the enemy's aim and pay on the level above hard: one lost battle leads to the next here, so the whole step would be too much
  peace: 2, strike: [.34, .46, .56, .64],                          // turns without a counter-attack; the chance of one in a turn, by level
  odds: { base: .24, guard: .2, power: .1, level: [.08, 0, -.05, -.1], least: .05, most: .88 }, // for a region left to its guards
};
// what a region is good for. pay: manpower and fuel for the campaign every turn. n: how much it counts in a battle as a farm
const WAR_KINDS = {
  base: { name: '사령부', icon: 'house', pay: [90, 10], line: '빼앗기면 전쟁에서 집니다' },
  farm: { name: '농촌', icon: 'man', pay: [45, 0], farm: 1, line: '전투 중에 인력이 더 빨리 모입니다' },
  city: { name: '도시', icon: 'man', pay: [80, 10], farm: 2, line: '전투 중에 인력이 훨씬 빨리 모입니다' },
  oil: { name: '유전', icon: 'fuel', pay: [0, 30], oil: 1, line: '전투 중에 연료가 더 빨리 모입니다' },
  works: { name: '공장', icon: 'gear', pay: [10, 10], line: '전투마다 4분이 지나면 전차가 한 대 옵니다. 군에 전차를 둘 수 있습니다' },
  air: { name: '비행장', icon: 'air', pay: [10, 10], line: '전투에서 폭격과 공수부대를 부를 수 있습니다' },
  camp: { name: '훈련소', icon: 'helmet', pay: [15, 0], line: '출전 분대가 하나 늘고, 새로 모집한 분대가 숙련 계급으로 들어옵니다' },
  radio: { name: '통신소', icon: 'scout', pay: [15, 5], line: '적이 다음에 공격할 곳을 미리 알 수 있습니다' },
  post: { name: '관측소', icon: 'eye', pay: [15, 0], line: '맞닿은 지역에서 싸울 때 적의 명중률이 떨어집니다' },
  port: { name: '항구', icon: 'anchor', pay: [30, 15], line: '해전에서 구축함이 한 척 더 나옵니다' },
};
// at: on the picture (480 x 280). map: a name in MAPS, or a sea in SEAS. strength: 1 to 3, how well the enemy holds it. hard: times his aim and pay there, so that regions of one strength are about as hard (measured with war-sim.js). land: how it looks. sign: what stands on it in the picture, if it is not that of its kind. sky: the weather there, one of these in turn. style: how the enemy fights there (styles.js)
const WAR_LAND = [
  { id: 'home', name: '출발 기지', map: '강변 마을', kind: 'base', at: [42, 148], strength: 1, land: 'grass', sky: ['clear'], links: ['hedge', 'marsh'], own: true },
  { id: 'hedge', name: '산울타리 마을', map: '가을 산울타리', kind: 'farm', at: [96, 92], strength: 1, land: 'autumn', sky: ['clear', 'mist'], links: ['home', 'marsh', 'pass', 'plain'], own: true },
  { id: 'marsh', name: '갈대 습지', map: '갈대 습지', kind: 'farm', at: [98, 200], strength: 1, land: 'marsh', sky: ['mist', 'rain', 'clear'], links: ['home', 'hedge', 'trench', 'oasis'], own: true },
  { id: 'pass', name: '구름 고개', map: '구름 고개', kind: 'radio', at: [150, 40], strength: 1, land: 'snow', sky: ['clear', 'snow'], links: ['hedge', 'plain', 'winter'], style: 'hold' },
  { id: 'plain', name: '벌판 비행장', map: '벌판 비행장', kind: 'air', at: [160, 112], strength: 1, hard: 1.1, land: 'wheat', sky: ['clear', 'storm'], links: ['hedge', 'pass', 'trench', 'rail'] },
  { id: 'trench', name: '참호 훈련장', map: '참호 훈련장', kind: 'camp', at: [166, 174], strength: 1, hard: 1.06, land: 'mud', sky: ['rain', 'clear'], links: ['marsh', 'plain', 'oasis', 'rail', 'hill', 'depot'], style: 'hold' },
  { id: 'oasis', name: '사막 유전', map: '사막 유전', kind: 'oil', at: [156, 240], strength: 1, hard: 1.2, land: 'desert', sky: ['clear', 'sand'], links: ['marsh', 'trench', 'depot'], style: 'rush' },
  { id: 'winter', name: '얼음 숲 비행장', map: '얼음 숲 비행장', kind: 'air', at: [226, 48], strength: 2, hard: .86, land: 'snow', sky: ['clear', 'snow', 'blizzard'], links: ['pass', 'rail', 'ice', 'works'] },
  { id: 'rail', name: '철교 마을', map: '철교', kind: 'farm', at: [228, 120], strength: 2, hard: 1.06, land: 'grass', sky: ['clear', 'rain'], links: ['plain', 'trench', 'winter', 'works', 'yard', 'hill'] },
  { id: 'depot', name: '저유소', map: '사막 저유소', kind: 'oil', sign: 'tanks', at: [228, 222], strength: 2, hard: 1.05, land: 'desert', sky: ['clear', 'sand'], links: ['oasis', 'trench', 'hill', 'yard', 'port'], style: 'armour' },
  { id: 'hill', name: '무명 고지', map: '무명 고지', kind: 'post', at: [230, 171], strength: 2, land: 'mud', sky: ['clear', 'rain', 'mist'], links: ['trench', 'rail', 'depot', 'yard'], style: 'hold' },
  { id: 'ice', name: '얼음 바다', map: 'icesea', kind: 'port', at: [302, 26], strength: 2, land: 'sea', sky: ['clear', 'snow'], links: ['winter', 'library'] },
  { id: 'works', name: '전차 공장', map: '전차 공장', kind: 'works', at: [296, 92], strength: 2, hard: 1.08, land: 'grass', sky: ['clear', 'rain'], links: ['winter', 'rail', 'yard', 'library', 'town'], style: 'armour' },
  { id: 'yard', name: '차량기지', map: '조차장', kind: 'works', sign: 'yard', at: [292, 162], strength: 2, hard: .97, land: 'wheat', sky: ['clear'], links: ['rail', 'hill', 'depot', 'works', 'port', 'town', 'subway'] },
  { id: 'port', name: '운하 항구', map: '운하 항구', kind: 'port', at: [296, 236], strength: 2, hard: 1.06, land: 'marsh', sky: ['clear', 'rain', 'mist'], links: ['depot', 'yard', 'strait', 'subway'] },
  { id: 'strait', name: '바위 해협', map: 'naval', kind: 'port', at: [378, 254], strength: 3, land: 'sea', sky: ['clear', 'mist'], links: ['port', 'capital'] },
  { id: 'library', name: '도서관 거리', map: '도서관', kind: 'radio', sign: 'library', at: [366, 58], strength: 3, hard: 1.15, land: 'autumn', sky: ['clear'], links: ['ice', 'works', 'town', 'capital'], style: 'hold' },
  { id: 'town', name: '대도시', map: '시가지 교차로', kind: 'city', at: [364, 124], strength: 3, land: 'grass', sky: ['clear', 'rain'], links: ['works', 'yard', 'library', 'subway', 'capital'], style: 'hold' },
  { id: 'subway', name: '지하 훈련소', map: '지하철역', kind: 'camp', sign: 'metro', at: [366, 190], strength: 3, hard: 1.03, land: 'wheat', sky: ['clear'], links: ['yard', 'port', 'town', 'capital'] },
  { id: 'capital', name: '적 사령부', map: '정부청사', kind: 'base', at: [436, 134], strength: 3, hard: 1.2, land: 'grass', sky: ['clear'], links: ['library', 'town', 'subway', 'strait'], style: 'hold' },
];
const WAR_AT = Object.fromEntries(WAR_LAND.map(r => [r.id, r])), WAR_HOME = ['home', 'capital']; // the headquarters of the player and of the enemy
const warGround = r => SEAS[r.map] || MAPS.find(m => m.name === r.map);
const warCopy = v => JSON.parse(JSON.stringify(v));
const WAR_PRICE = Object.fromEntries(Object.entries(UNITS).map(([k, u]) => [k, [u.manpower, u.fuel]])); // before any map has changed the price of vehicles
const WAR_TYPES = ['rifle', 'mg', 'assault', 'sniper', 'mortar', 'at', 'rocket', 'flamer', 'medic', 'tank'];                                         // what the army can be raised from
const WAR_NAMES = ['샛별', '쇠망치', '회색 늑대', '붉은 매', '북극성', '느티나무', '번개', '모닥불', '종소리', '바윗골', '밤나무', '호랑이', '파수꾼', '나침반', '소나기', '두루미', '화약통', '메아리', '서리꽃', '방앗간', '돌다리', '검은 곰', '흰 수염', '등불'];

/* ---------- the campaign ---------- */
// army: the squads that go from battle to battle: id, type, name, rank, xp, fights, down. worn[region]: attacks that failed there. guards[region]: squads that hold it. threat: what the enemy means to do after this turn; siege: what he is doing, until it is answered
function newWar(side, foe, boss, seed = Date.now() % 1e9) { // foe: a faction, or a list of two or three for a war of more armies
  const s = { v: 1, run: Date.now(), seed, side, foe: Array.isArray(foe) ? foe[0] : foe, boss, turn: 1, level: null, owner: {}, guards: {}, worn: {}, stock: WAR.stock.slice(), army: [], next: 1, fallen: [], threat: null, siege: null, news: [], fights: 0, won: 0, time: 0, over: null };
  for (const r of WAR_LAND) { s.owner[r.id] = r.own ? 0 : 1; s.guards[r.id] = r.id === 'home' ? 2 : r.own ? 1 : 0; }
  if (Array.isArray(foe) && foe.length > 1) warSeat(s, foe);
  for (const type of WAR.army) warJoin(s, type);
  return s;
}
function warDice(s) { s.seed = s.seed + 0x6D2B79F5 | 0; let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } // kept with the campaign: opening the page again changes nothing
const warUnit = (side, type) => ({ ...UNITS[type], ...FACTIONS[side].units[type]?.unit });
const warPrice = (s, type) => [WAR_PRICE[type][0] + (warUnit(s.side, type).extra || 0), warUnit(s.side, type).fuel ?? WAR_PRICE[type][1]];
function warJoin(s, type, rank = 0, xp = 0) { // a new squad in the army, with a name nobody has had yet
  const used = new Set([...s.army, ...s.fallen].map(m => m.nick)), nick = WAR_NAMES.find(n => !used.has(n)) || `제${s.next}`;
  const m = { id: s.next++, type, nick, name: `${nick} ${warUnit(s.side, type).name}`, rank, xp, fights: 0, down: 0 };
  s.army.push(m);
  return m;
}
function warLinked(s, t, without) { // the regions of a side that hang together with its headquarters; only those give anything. without: as if this one were lost
  const out = new Set(), home = warCamps(s)[t].home, next = s.owner[home] === t ? [home] : [];
  while (next.length) { const k = next.pop(); if (out.has(k) || k === without) continue; out.add(k); for (const n of WAR_AT[k].links) if (s.owner[n] === t) next.push(n); }
  return out;
}
const warHas = (s, t, kind) => [...warLinked(s, t)].filter(k => WAR_AT[k].kind === kind).length;
const warTargets = s => WAR_LAND.filter(r => s.owner[r.id] !== 0 && r.links.some(k => s.owner[k] === 0 && warLinked(s, 0).has(k))).map(r => r.id); // only from where supply reaches
const warPay = s => [...warLinked(s, 0)].reduce((a, k) => a.map((v, n) => v + WAR_KINDS[WAR_AT[k].kind].pay[n]), [0, 0]);
const warSlots = s => Math.min(WAR.slotsMost, WAR.slots + warHas(s, 0, 'camp'));
const warFits = (m, r) => !warGround(r).naval && !(warGround(r).indoor && INDOOR.out.includes(m.type));
const warWorth = m => m.rank * 10 + Math.min(9, m.xp / 10);
function warPicks(s, r) { // whom to take when the player has not chosen: the best, but not all of one kind
  const fit = s.army.filter(m => warFits(m, r)).sort((a, b) => warWorth(b) - warWorth(a)), out = [];
  for (const limit of [2, 99]) for (const m of fit) if (out.length < warSlots(s) && !out.includes(m) && out.filter(o => o.type === m.type).length < limit) out.push(m);
  return out.map(m => m.id);
}
function warSky(s, r) { const list = r.sky; return { night: hash(s.turn * 3 + r.at[0], r.at[1]) > .82 && !warGround(r).indoor, fall: list[Math.floor(hash(s.turn + r.at[0], r.at[1] + 7) * list.length)] }; }
function warPower(s, t, r) { // what the land gives a side in a battle for region r
  const own = [...warLinked(s, t)].map(k => WAR_KINDS[WAR_AT[k].kind]), n = warCount(s, t), sum = f => own.reduce((a, k) => a + (k[f] || 0), 0), kinds = f => own.filter(k => k === WAR_KINDS[f]).length;
  const brace = 1 + clamp(WAR.brace[0] * (warCount(s, 0) - 3), 0, WAR.brace[1]), up = (1 + Math.min(WAR.grow[1], WAR.grow[0] * (s.turn - 1))) * brace, w = r.strength, many = s.camps?.length, crowd = k => many ? WAR.many[k][many] : 1, hard = (r.hard || 1) * (1 - Math.min(WAR.tire[1], WAR.tire[0] * (s.worn[r.id] || 0)));
  const all = { works: Math.min(WAR.tanks, kinds('works')), air: kinds('air') > 0, ports: Math.min(WAR.ships[t ? 1 : 0], kinds('port')) };
  const seen = t && r.links?.some(k => WAR_AT[k].kind === 'post' && s.owner[k] === 0 && warLinked(s, 0).has(k)) ? WAR.post : 1;
  return t ? { ...all, cap: Math.min(WAR.cap[2], WAR.foeCap[0] + WAR.foeCap[1] * w + (n >> 2)), men: (WAR.foeMen[0] + WAR.foeMen[1] * sum('farm')) * WAR.foePay[w] * up * hard * crowd('pay'), fuel: Math.min(WAR.foeFuel[2], WAR.foeFuel[0] + WAR.foeFuel[1] * sum('oil')), aim: WAR.foeAim[w] * hard * brace * seen * crowd('aim') }
    : { ...all, cap: Math.min(WAR.cap[2], WAR.cap[0] + WAR.cap[1] * Math.max(0, n - 3)), men: WAR.men[0] + WAR.men[1] * sum('farm'), fuel: Math.min(WAR.fuel[2], WAR.fuel[0] + WAR.fuel[1] * sum('oil')), aim: 1 };
}

/* ---------- between the battles ---------- */
const warWhyNot = (s, type) => { const [man, fuel] = warPrice(s, type); return s.army.length >= WAR.most ? `군에는 분대를 ${WAR.most}개까지 둘 수 있습니다` : type === 'tank' && !warHas(s, 0, 'works') ? '공장이 있어야 합니다' : s.stock[0] < man ? '인력이 모자랍니다' : s.stock[1] < fuel ? '연료가 모자랍니다' : ''; };
function warRecruit(s, type) {
  if (warWhyNot(s, type)) return null;
  const [man, fuel] = warPrice(s, type), drilled = warHas(s, 0, 'camp') > 0;
  s.stock[0] -= man; s.stock[1] -= fuel;
  return warJoin(s, type, drilled ? 1 : 0, drilled ? VET.need[0] : 0);
}
const warWhyNoGuard = (s, k) => s.owner[k] !== 0 ? '아군 지역이 아닙니다' : s.guards[k] >= WAR.guards ? '수비대가 가득 찼습니다' : s.stock[0] < WAR.guardPrice ? '인력이 모자랍니다' : '';
function warGuard(s, k) { if (warWhyNoGuard(s, k)) return false; s.stock[0] -= WAR.guardPrice; s.guards[k]++; return true; }
const warOdds = (s, a, level) => { const o = WAR.odds; return clamp(o.base + o.guard * s.guards[a.to] - o.power * (a.power - 1) + o.level[level], o.least, o.most); }; // that the guards hold without the player
const warCan = (s, a) => !!a && s.owner[a.to] === 0 && s.owner[a.from] === (a.by || 1) && warLinked(s, a.by || 1).has(a.from); // the place it was to come from may have been taken
function warPlan(s, level) { // at the start of a turn: what the enemy means to do after it
  s.threat = null;
  if (s.turn <= WAR.peace || warDice(s) > WAR.strike[level]) return;
  const ways = [];
  for (const t of warFoes(s)) for (const b of warLinked(s, t)) for (const a of WAR_AT[b].links) if (s.owner[a] === 0) { const p = WAR_KINDS[WAR_AT[a].kind]; ways.push([(a === 'home' ? 150 : p.pay[0] + p.pay[1] * 2 + 30) / (1 + s.guards[a]), a, b, t]); }
  if (!ways.length) return;
  let roll = warDice(s) * ways.reduce((n, w) => n + w[0], 0);
  const w = ways.find(q => (roll -= q[0]) <= 0) || ways[0];
  s.threat = { to: w[1], from: w[2], power: 1 + (s.turn > 6) + (warCount(s, w[3]) > (s.camps ? WAR.many.big - 1 : 8)), roll: warDice(s), by: w[3] };
}
function warTurnEnds(s, level) { // the player has done what he wanted: the enemy moves, or the next turn begins
  if (s.over) return;
  if (warCan(s, s.threat)) { s.siege = s.threat; s.threat = null; if (s.camps) s.struck = s.siege.by; } else warTurn(s, level);
}
function warTurn(s, level) {
  if (s.camps) warClash(s);
  s.turn++; s.siege = null;
  const pay = warPay(s); s.stock = s.stock.map((v, n) => Math.min(1500, v + pay[n]));
  warPlan(s, level);
}
function warWait(s, level) { s.news = ['이번 턴은 쉬었습니다.']; warTurnEnds(s, level); }
function warTaken(s, k, guards) { // the player has won a region: what it brings, and which regions of the enemy are cut off now
  const news = [], r = warAt(s, k), pay = WAR_KINDS[r.kind].pay, was = s.owner[k], base = warSeatOf(s, k) === was;
  s.owner[k] = 0; s.guards[k] = guards; delete s.worn[k];
  if (base && warFoes(s).length < 2) { s.over = 'won'; if (s.camps) s.camps[was].out = { turn: s.turn, by: 0 }; return [`${s.camps ? '마지막 남은 ' : ''}${r.name}를 점령했습니다. 전쟁이 끝났습니다.`]; }
  s.stock = s.stock.map((v, n) => v + pay[n]);
  news.push(`${r.name} 점령. ${WAR_KINDS[r.kind].line}.`);
  if (base) return [...news, ...warFall(s, was, 0)];
  const cut = warCut(s, was, 0);
  if (cut.length) news.push(`사령부와 길이 끊긴 ${cut.map(q => q.name).join(', ')}의 ${warArmy(s, was)}이 항복했습니다.`);
  return news;
}
function warLost(s, k, by = 1) {
  s.owner[k] = by; s.guards[k] = 0;
  if (k === WAR_HOME[0]) { s.over = 'lost'; return [s.camps ? `${warArmy(s, by)}에게 사령부를 빼앗겨 전쟁에서 졌습니다.` : '사령부를 빼앗겨 전쟁에서 졌습니다.']; }
  const linked = warLinked(s, 0), cut = WAR_LAND.filter(q => s.owner[q.id] === 0 && !linked.has(q.id));
  return [`${warArmy(s, by)}이 ${josa(warAt(s, k).name, '을', '를')} 빼앗았습니다.`, ...cut.length ? [`${cut.map(q => q.name).join(', ')}: 사령부와 길이 끊겨 혜택을 얻지 못합니다.`] : []];
}
function warLeave(s, level) { // the guards are left alone with it
  const a = s.siege; if (!a) return null;
  const held = a.roll < warOdds(s, a, level);
  s.news = held ? [`${warAt(s, a.to).name} 수비대가 ${warArmy(s, a.by || 1)}의 공격을 막아 냈습니다.`] : warLost(s, a.to, a.by);
  if (held) s.guards[a.to] = Math.max(0, s.guards[a.to] - 1);
  s.siege = null;
  if (!s.over) warTurn(s, level);
  return held;
}

/* ---------- a battle of the campaign ---------- */
function beginConquest(s, job) { // right after newBattle(level), which has to know the sides. job: { kind: 'attack' or 'defend', region, picks }
  const r = warAt(s, job.region), here = warGround(r), attack = job.kind === 'attack', foe = warFoeOf(s, job), strong = attack ? r.strength : s.siege?.power || 1, power = [warPower(s, 0, r), warPower(s, foe, attack ? r : { strength: strong })];
  if (!attack) { power[1].aim *= WAR.raid.aim; power[1].men *= WAR.raid.pay; }
  const g = battle.conquest = { run: s.run, turn: s.turn, kind: job.kind, region: r.id, picks: (job.picks || warPicks(s, r)).filter(id => s.army.some(m => m.id === id && warFits(m, r))).slice(0, warSlots(s)), power, sent: [], tanks: [0, 0], until: attack || here.naval ? 0 : WAR.until, foe, hq: !!r.hq };
  for (const t of [0, 1]) { battle.pay[t] *= power[t].men; battle.aim[t] *= power[t].aim; }
  if (battle.level > 2) { battle.aim[1] *= WAR.fourth; battle.pay[1] *= WAR.fourth; }
  score = score.map(() => WAR.score);
  if (here.naval) { for (const t of [0, 1]) for (let k = 0; k < power[t].ports; k++) raise(t, 'destroyer', [4.5, -4.5][k], true); return g; }
  if (!here.indoor) battle.jumps = power.map(p => p.air); // paratroopers need an airfield too, see paratroop.js
  // the army takes the places of the nameless squads that newBattle() has put there
  const old = squads.filter(q => !q.team), places = old.map(q => [q.x, q.y, q.face]), [bx, by] = BASES[0], face = chart.front[0], list = g.picks.map(id => s.army.find(m => m.id === id));
  men = men.filter(m => !old.includes(m.squad)); squads = squads.filter(q => !old.includes(q)); battle.report = undefined;
  while (list.length < 2) list.push(null); // whoever has no army left gets recruits
  list.forEach((m, k) => {
    const type = m ? m.type : 'rifle', tank = armored({ type }), aside = [-5, 5, 0, -8, 8][Math.max(0, k - places.length)], ahead = chart.out[0] - 2;
    const at = places[k] && !tank ? places[k] : [...freeNear(bx + Math.cos(face) * ahead - Math.sin(face) * aside, by + Math.sin(face) * ahead + Math.cos(face) * aside, tank ? tankNav : nav), face];
    const q = addSquad(0, type, m ? m.name : `${nameOf(0, type)} ${k + 1}`, ...at); q.slot = k + 1;
    if (m) { q.rank = m.rank; q.xp = m.xp; g.sent.push([m.id, q.id]); }
  });
  if (attack) { for (let k = 0; k < strong; k++) raise(1, ['rifle', 'mg', 'rifle'][k], [4.5, -4.5, 7][k]); for (const k of [7, 8, 9]) warFlag(k, 1); } else {
    for (let k = 0; k < s.guards[r.id]; k++) raise(0, ['rifle', 'mg', 'rifle'][k], [6, -6, 8][k]);
    for (let k = 0; k < strong + WAR.raid.squads; k++) raise(1, ['rifle', 'assault', 'mg', 'rifle', 'rocket'][k], [4.5, -4.5, 7, -7, 9][k]);
    for (const k of [1, 2, 3]) warFlag(k, 0);
  }
  supply(); resetFog();
  return g;
}
const warFlag = (k, t) => Object.assign(POINTS[k], { owner: t, hold: 1, by: t });
const warFoeOf = (s, job) => (job.kind === 'attack' ? s.owner[job.region] : s.siege?.by) || 1; // which army of the computer a battle is against
const warStyle = g => g.kind === 'defend' ? 'rush' : g.hq ? WAR_BASE.style : WAR_AT[g.region].style || 'plain';
{
  const plain = stepMatch, terms = whyNot, strike = whyNoStrike;
  stepMatch = dt => {
    plain(dt);
    const g = battle.conquest;
    if (!g || battle.over) return;
    g.power.forEach((p, t) => {
      const more = stock[t].gain[1] * (p.fuel - 1); stock[t].fuel = Math.max(0, stock[t].fuel + more * dt); stock[t].gain[1] += more; // worked out afresh in every step
      if (g.tanks[t] < p.works && !chart.indoor && !chart.naval && battle.time >= WAR.tank * (1 + g.tanks[t]) / (t ? EASE : 1)) { g.tanks[t]++; const s = raise(t, 'tank', g.tanks[t] * 3, true); s.guest = true; if (t === me) { hear('ready'); tell(`공장에서 ${s.name} 도착`); } }
    });
    if (g.until && battle.time >= g.until) { battle.over = 'won'; battle.how = 'until'; }
  };
  whyNot = (t, type) => { const g = battle.conquest; return terms(t, type) || (g && !chart.naval && headcount(t) + missing(t) + room(type, t) > g.power[t].cap ? '병력 상한에 닿았습니다' : ''); };
  for (const k of ['para', 'drop']) if (MORE[k]?.not) { const no = MORE[k].not; MORE[k] = { ...MORE[k], not: t => no(t) || (battle.conquest && fielded(t) + dropping(t) + missing(t) + unitOf(t, 'para').size > battle.conquest.power[t].cap ? '병력 상한에 닿았습니다' : '') }; }
  whyNoStrike = t => battle.conquest && !battle.conquest.power[t].air && !runwayFor(t) ? chart.runway ? '활주로 한가운데를 차지해야 폭격을 부를 수 있습니다' : '비행장을 차지해야 폭격을 부를 수 있습니다' : strike(t);
}
function conquestAfter(s, won, level) { // the campaign as this battle has left it. Changes s; returns what is worth telling
  const g = battle.conquest, r = warAt(s, g.region), attack = g.kind === 'attack', news = { up: [], fallen: [], joined: [], land: [] }, alive = id => squads.find(q => q.id === id && q.men.length);
  s.fights++; if (won) s.won++; s.time += Math.round(battle.time);
  s.level = s.level === null ? level : Math.min(s.level, level); // the easiest level that was used
  for (const [id, squad] of g.sent) {
    const m = s.army.find(o => o.id === id), q = alive(squad), note = battle.report?.squads[squad];
    if (!m) continue;
    m.fights++; m.down += note ? note.down + note.tanks : 0;
    if (q) { if (q.rank > m.rank) news.up.push({ ...m, rank: q.rank }); m.rank = q.rank; m.xp = q.xp; } else { s.army.splice(s.army.indexOf(m), 1); m.at = r.id; s.fallen.push(m); news.fallen.push(m); }
  }
  // the squads raised during the battle: the best may join the army, the others stay as guards
  const sent = new Set(g.sent.map(q => q[1])), rest = chart.naval ? [] : squads.filter(q => !q.team && q.men.length && !sent.has(q.id) && !q.guest && !isGuard(q) && !q.convoy && q.type !== 'heavy').sort((a, b) => warWorth(b) - warWorth(a));
  if (won) for (const q of rest.slice(0, 2)) if (q.rank && s.army.length < WAR.most) { rest.splice(rest.indexOf(q), 1); news.joined.push(warJoin(s, q.type, q.rank, q.xp)); }
  const guards = clamp(Math.ceil(rest.length / 2), 1, WAR.guards);
  if (won) news.land = attack ? warTaken(s, r.id, guards) : (s.guards[r.id] = guards, [`${r.name}에서 ${warArmy(s, g.foe || 1)}을 물리쳤습니다.`]);
  else if (attack) { s.worn[r.id] = (s.worn[r.id] || 0) + 1; news.land = [`${r.name} 공격에 실패했습니다. 그곳의 적도 지쳐서 다음 공격은 조금 쉬워집니다.`]; } else news.land = warLost(s, r.id, g.foe);
  s.news = news.land.slice(); s.siege = null;
  if (!s.over) attack ? warTurnEnds(s, level) : warTurn(s, level);
  return news;
}
