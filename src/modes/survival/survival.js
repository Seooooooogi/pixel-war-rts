// Survival: hold the star in the middle of any map against attack after attack, each stronger than the last, for as long as possible.
// It is a mission of its own kind (missions.js): battle.mission.kind is 'survive' and holds the whole state, so it is saved and cleared with the battle.
// Nothing here knows the screen or the browser's storage; the button, the record and the words after the battle are in survivalscreen.js.
// The enemy earns nothing and raises nothing (see whyNot below): every squad it has comes with an attack, and never goes home.
'use strict';
Object.assign(MISSION, {
  survive: {
    point: 5, held: [[2, 5], []], pull: [5, 6], mercy: 45,          // the star, who has what at the start, how much each side wants the star, seconds the enemy may have it
    first: 75, gap: 100, longer: 2, rest: 28,                       // seconds before the first attack and between two, more for each attack, and what is left of it once an attack is beaten
    start: [170, 35],                                               // manpower and fuel on top of the usual start
    force: { from: 2.6, more: 1.4, grow: 1.04, level: [.75, 1, 1.25, 1.56] }, // size of attack n in THREAT: (from + more x n) x grow^n x level x EASE (match.js)
    field: 46,                                                      // enemy men in the field at once, a tank counting as several; the others follow when there is room
    prize: [50, 6, 130], fuel: [10, 1.5, 30],                       // manpower and fuel for an attack withstood: this, more for each attack, at most
    early: 1.5,                                                     // manpower for each second given away by calling the next attack
    ranks: [8, 14, 20], aim: [10, 1.025],                           // attacks from which the enemy's squads are veterans; from attack 10 on they aim better by this much each time
    guns: 7, coffer: [150, 60],                                     // from this attack on the enemy can pay for one bombardment or air raid each time
    gates: [3, 7, 12], near: 11,                                    // attacks from which they come from any one side, from two, from three; and how close to a way in our men make them take another
    works: { bags: 12, wire: 12, mine: 9, bunker: 4 },              // field works allowed, in place of `most` in FORT
  },
});
Object.assign(MISSIONS, {
  survive: {
    title: '생존전', stars: [5], tag: '생존',
    story: '가운데 ★ 거점을 끝까지 지키세요. 적은 갈수록 거세지고, 몇 번째 공격까지 버텼는지가 기록으로 남습니다.',
    goals: ['가운데 <b>★ 거점</b>을 지키세요. 빼앗기면 <b>45초</b> 안에 되찾아야 합니다', '다음 공격의 <b>병과와 방향</b>을 미리 알려 줍니다. 붉은 점선이 적이 올 길입니다', '모래주머니, 철조망, 지뢰, <b>벙커</b>를 다른 모드보다 많이 지을 수 있습니다', '공격을 막을 때마다 인력과 연료를 받습니다. 준비가 됐으면 <b>다음 공격 부르기</b>로 앞당겨 인력을 더 받으세요'],
  },
});
MISSION_FORCES.survive = []; // they stand round the star of whatever map it is, see begin()

// what a squad of each kind counts for in the size of an attack
const THREAT = { rifle: 1.8, mg: 1.8, assault: 2.2, sniper: 1.6, mortar: 2.2, rocket: 1.8, flamer: 2.2, scout: 2.2, tank: 5.5 };
// from: first attack that can be of this kind. lead: always there. rest: the others, in turn, until the attack is large enough
const WAVES = {
  scouts: { name: '정찰대', from: 1, lead: ['rifle'], rest: ['rifle'] },
  storm: { name: '돌격대', from: 2, lead: ['assault'], rest: ['rifle', 'assault'] },
  guns: { name: '화력 지원대', from: 3, lead: ['mg', 'mortar'], rest: ['rifle', 'rifle', 'mg', 'mortar', 'sniper'] },
  fire: { name: '화염 돌격대', from: 4, lead: ['flamer', 'rifle'], rest: ['assault', 'mg', 'rifle', 'flamer'] },
  armour: { name: '기갑 부대', from: 5, lead: ['tank'], rest: ['rifle', 'scout', 'rifle', 'tank', 'rocket'] },
  all: { name: '총공격', from: 10, lead: ['tank', 'assault'], rest: ['rifle', 'mortar', 'flamer', 'tank', 'rifle', 'mg', 'assault'] },
};
const surviving = () => battle.mission?.kind === 'survive';
const waveSize = n => { const f = MISSION.survive.force; return (f.from + f.more * n) * Math.pow(f.grow, n) * f.level[battle.level] * EASE; };
function planWave(n, last) { // who comes, and from where: { kind, list: [type], gates: [index] }
  const rule = MISSION.survive, open = Object.keys(WAVES).filter(k => k !== 'all' && k !== 'scouts' && k !== last && k !== 'armour' && WAVES[k].from <= n);
  const kind = n === 1 ? 'scouts' : n % 10 === 0 ? 'all' : n % 5 === 0 && !chart.indoor ? 'armour' : open[Math.random() * open.length | 0] || 'storm', w = WAVES[kind];
  const list = [], size = waveSize(n), sum = () => list.reduce((a, t) => a + THREAT[t], 0);
  if (n === 1) list.push('rifle', 'rifle'); // the same on every level: time to find one's feet
  else list.push(...w.lead);
  if (n > 1) for (let k = 0; sum() + THREAT[w.rest[k % w.rest.length]] * .5 < size && k < 60; k++) list.push(w.rest[k % w.rest.length]);
  if (chart.indoor) list.forEach((t, k) => { list[k] = inRooms(t); }); // indoor.js
  const ways = battle.mission.gates.map((_, k) => k), many = Math.min(ways.length, rule.gates.filter((from, k) => k && n >= from).length + 1, list.length), gates = [];
  if (n < rule.gates[0]) gates.push(0); else while (gates.length < many) gates.push(ways.splice(Math.random() * ways.length | 0, 1)[0]);
  return { kind, list, gates };
}

/* ---------- the ways in ---------- */
function findGates() { // the enemy's headquarters, and a place near the edge on either side of it, far from ours: [{ x, y, route }]
  const tankNav = chart.indoor ? nav : gridOf('tank'); // on foot indoors
  const p = POINTS[MISSION.survive.point], from = freeNear(p.x, p.y, tankNav), field = distanceField(...from, -1, 1e9, tankNav), ahead = angleTo(p, homeOf(1)), out = [{ x: BASES[1][0], y: BASES[1][1] }];
  for (const side of [-1, 1]) {
    let best = null, top = -1e9;
    for (let off = .9; off <= 2.1; off += .1) for (let r = 16; r < 44; r += 1) {
      const a = ahead + off * side, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (edgeOf(x, y) > .86) break;
      const c = cellAt(x, y);
      if (tankNav[c] || nav[c] || field[c] === 65535 || Math.hypot(x - BASES[0][0], y - BASES[0][1]) < 21) continue;
      const worth = r - Math.abs(off - 1.4) * 8;
      if (worth > top) { top = worth; best = { x, y }; }
    }
    if (best) out.push(best);
  }
  for (const g of out) g.route = convoyPath([[g.x, g.y], [p.x, p.y]]).filter((_, k) => k % 3 === 0).map(([x, y]) => [x, y]); // also what is dotted on the ground
  return out;
}
const COMPASS = ['오른쪽', '오른쪽 아래', '아래쪽', '왼쪽 아래', '왼쪽', '왼쪽 위', '위쪽', '오른쪽 위'];
function gateSide(g) { // where it lies as seen on the screen, from the star
  const p = POINTS[MISSION.survive.point], a = project(p.x, p.y, 0), b = project(g.x, g.y, 0);
  return COMPASS[(Math.round(Math.atan2((b.sy - a.sy) * 1.6, b.sx - a.sx) / (Math.PI / 4)) + 8) % 8];
}
const waveWords = q => { const n = {}; for (const t of q.list) n[t] = (n[t] || 0) + 1; return Object.keys(n).map(t => `${nameOf(1, t)} ${n[t]}`).join(', '); };
const wavePlaces = q => [...new Set(q.gates.map(k => gateSide(battle.mission.gates[k])))].join(', ');

/* ---------- the attacks ---------- */
let survivalNews = () => {}; // after every attack withstood; survivalscreen.js keeps the record
const waveMen = () => squads.filter(s => s.team === 1 && s.men.length && s.wave).length;
function sendWave(m, rule) { // the attack that was announced sets off
  const { list, gates } = m.next, names = m.next.kind;
  m.wave++; m.beaten = false; m.size = list.length + m.waiting.length + waveMen();
  list.forEach((type, k) => m.waiting.push([type, gates[k % gates.length], m.wave]));
  if (m.wave >= rule.guns) Object.assign(stock[1], { manpower: rule.coffer[0], fuel: rule.coffer[1] });
  if (m.wave >= rule.aim[0]) battle.aim[1] *= rule.aim[1];
  m.left = rule.gap + rule.longer * m.wave; m.next = planWave(m.wave + 1, names);
  hear('alarm'); tell(`${m.wave}번째 공격: ${WAVES[names].name}. ${[...new Set(gates.map(k => gateSide(m.gates[k])))].join(', ')}에서 옵니다`);
}
function gateFree(m, k, near) { // our men at a way in make them come another way
  const shut = g => men.some(o => !o.team && Math.hypot(o.x - g.x, o.y - g.y) < near);
  if (!shut(m.gates[k])) return k;
  const other = m.gates.findIndex(g => !shut(g));
  return other < 0 ? k : other;
}
function enterField(m, rule) { // as many of those waiting as there is room for
  const placed = {};
  while (m.waiting.length && fielded(1) + room(m.waiting[0][0]) <= rule.field) {
    const [type, gate, n] = m.waiting.shift(), k = gateFree(m, gate, rule.near), g = m.gates[k], p = POINTS[rule.point], face = angleTo(g, p), i = placed[k] = (placed[k] ?? -1) + 1;
    const off = [0, 3, -3, 6, -6][i % 5], back = (i / 5 | 0) * -2.5, grid = armored({ type }) ? tankNav : nav, [x, y] = freeNear(g.x - Math.sin(face) * off + Math.cos(face) * back, g.y + Math.cos(face) * off + Math.sin(face) * back, grid);
    const s = missionSquad(1, type, x, y, face);
    s.wave = n; s.weary = true; // nobody runs home
    s.rank = rule.ranks.filter(from => n >= from).length;
  }
}
MISSION_PLAY.survive = {
  clock: '다음 공격',
  begin(m, rule) {
    Object.assign(m, { wave: 0, done: 0, whole: 1, left: rule.first, held: 0, lost: 0, waiting: [], size: 0, beaten: true, called: 0 });
    m.gates = findGates(); m.next = planWave(1);
    stock[0].manpower += rule.start[0]; stock[0].fuel += rule.start[1];
    men = men.filter(o => !o.team); squads = squads.filter(s => !s.team); battle.report = undefined; // the enemy comes with the attacks only
    battle.record = { mode: 'survival', name: '생존전', rates: false, note: '첫 공격에 무너짐' }; // for the records screen: no part in the win rates
    const p = POINTS[rule.point], face = angleTo(p, homeOf(1)), at = (a, b) => freeNear(p.x + Math.cos(face) * a - Math.sin(face) * b, p.y + Math.sin(face) * a + Math.cos(face) * b);
    const old = squads.slice();
    squads = [missionSquad(0, 'rifle', ...at(1.5, 2.4), face), missionSquad(0, 'mg', ...at(1, -2), face), ...old]; squads.forEach((s, k) => { s.slot = k + 1; }); // the men at the star come first, and the view begins there
  },
  step(m, rule, dt, end) {
    const p = POINTS[rule.point];
    if (p.owner === 1) {
      if (!m.lost) { hear('alarm'); tell(`★ 거점을 빼앗겼습니다. ${rule.mercy}초 안에 되찾으세요`); }
      if ((m.lost += dt) >= rule.mercy) return end('lost', '적에게 ★ 거점을 빼앗기고 제때 되찾지 못했습니다.');
    } else if (m.lost && p.owner === 0) { m.lost = 0; hear('taken'); tell('★ 거점을 되찾았습니다'); }
    enterField(m, rule);
    const alive = waveMen() + m.waiting.length;
    m.done = m.size ? clamp(1 - alive / m.size, 0, 1) : 0;
    if (!m.beaten && !alive && p.owner === 0) { this.withstood(m, rule); m.left = Math.min(m.left, rule.rest); }
    if ((m.left -= dt) > 0) return;
    if (!m.beaten && p.owner === 0 && !squads.some(s => s.wave && s.men.length && nearPoint(s, p, 9))) this.withstood(m, rule); // some of the last may still be about elsewhere. While they fight over the star the attack is not over, and counts with the next
    sendWave(m, rule);
  },
  withstood(m, rule) {
    const pay = ([from, more, most]) => Math.round(Math.min(most, from + more * m.wave)), a = pay(rule.prize), b = pay(rule.fuel);
    m.beaten = true; m.held = m.wave; stock[0].manpower += a; stock[0].fuel += b;
    if (typeof reportRow === 'function') reportRow('막아 낸 공격', m.held, '');
    battle.record.note = `${m.held}번째 공격까지 버팀`; hear('taken');
    tell(`${m.wave}번째 공격을 막았습니다. 인력 ${a}, 연료 ${b}을 받았습니다`);
    survivalNews(m);
  },
  pull: (m, t, k, p) => k === MISSION.survive.point ? MISSION.survive.pull[t] : t && p.owner !== 0 ? -3 : 0, // the enemy does not stroll about empty flags
  marks: () => [],
  spot: () => POINTS[MISSION.survive.point],
  news(m) {
    const p = POINTS[MISSION.survive.point], coming = `다음: ${WAVES[m.next.kind].name}, ${wavePlaces(m.next)}`;
    if (m.lost) return [`${missionClock(MISSION.survive.mercy - m.lost)} 안에 ★ 거점을 되찾으세요`, 'bad'];
    if (p.owner !== 0) return ['★ 원 안에 분대를 세워 되찾으세요', 'bad'];
    if (p.fight) return ['★ 거점에 적이 들어왔습니다. 몰아내세요', 'bad'];
    if (!m.beaten) return [`${m.wave}번째 공격, 적 ${waveMen() + m.waiting.length}분대 남음. ${coming}`, ''];
    return [`${coming}. ${waveWords(m.next)}`, 'good'];
  },
  amount: m => m.wave ? `${m.wave}번째` : '준비',
  report: m => m.held ? `${m.held}번째 공격까지 막아 냈습니다.` : '첫 공격을 넘기지 못했습니다.',
};
function callWave() { // the player asks for the next attack now: manpower for the time given away
  const m = battle.mission, rule = MISSION.survive;
  if (!surviving() || !m.beaten || m.left < 4 || battle.over) return 0;
  const pay = Math.round((m.left - 3) * rule.early);
  stock[0].manpower += pay; m.left = 3; m.called++;
  return pay;
}

/* ---------- what is different from other battles ---------- */
const worksMost = kind => surviving() ? MISSION.survive.works[kind] ?? FORT[kind].most : FORT[kind].most; // from whyNotDig() and robotBunker()
{
  const plain = whyNot;
  whyNot = (t, type) => t && surviving() ? '공격대로만 옵니다' : plain(t, type);
}
