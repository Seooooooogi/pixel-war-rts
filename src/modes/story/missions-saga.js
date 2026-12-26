// Missions that can be fought on any battlefield with flags, for the chapters of the stories. What an entry in MISSION_PLAY is made of is explained at the top of missions-war.js.
//   seize   take one flag from the enemy and hold it for a while
//   keep    hold one flag against attack after attack
//   lines   take three flags in turn, each for a moment; every one brings time and help
//   deed    stand at three places for some seconds each: what is done there is a word in DEEDS
//   leave   take the flag at the far end and bring so many squads out there
//   chase   find the squad that moves from flag to flag, and break it
//   fetch   people who carry no arms wait at some places; they follow the nearest squad home, as the hostages do (missions-indoor.js)
// The chapter says where, in `task`: numbers of flags and whatever else differs from MISSION below. It is kept in battle.mission.rule, see ruleOf() in missions.js. taskGoals() puts the rules into words for the player.
'use strict';
Object.assign(MISSION, {
  seize: { limit: 720, hold: 90, back: [[25, ['rifle']], [55, ['assault', 'rifle']]], pull: [3, 2.5] }, // back: after so many seconds in our hands these come to take it back, once each
  keep: { hold: 420, mercy: 60, pull: [5, 4], waves: [ // when, as a share of the whole time, and who comes
    [.1, ['rifle', 'assault']], [.26, ['rifle', 'mg', 'assault']], [.43, ['rifle', 'rifle', 'mortar']], [.6, ['tank', 'rifle']], [.76, ['rifle', 'assault', 'mg']], [.89, ['tank', 'assault', 'rifle']]] },
  lines: { limit: 330, keep: 20, more: 240, help: ['assault', 'rifle'], pull: [4, 2.5] },
  deed: { limit: 780, fuse: 20, deed: 'blow', answer: [['rifle'], ['assault']], pull: [2.5, .5] }, // answer: whom the enemy sends when the first is done, and the second
  leave: { limit: 720, need: 3, reach: 5, exit: 9, keep: 20, bar: ['rifle', 'mg'], chase: 75, hunts: 5, hunt: ['rifle', 'assault'], pull: [4, 1.5] }, // who: the name of a squad lent for this battle that has to be among them, and is not to be lost; via: a flag to be taken first; then `bar` comes to stand in the way. exit: the number of a flag, which has to be held for `keep` seconds; reach: this close to it a squad is out. chase: seconds between the squads that come after them from the rear, hunt in turn, hunts of them
  chase: { limit: 720, party: ['assault', 'rifle', 'mg'], rank: 3, shield: .35, stay: 55, flights: 1, pull: [3.5, 1], called: '적 지휘 분대' }, // called: what the news calls the squad that matters; party: that squad and those with it; shield: share of the damage it takes; stay: seconds at one flag; flights: so often it breaks away when half of it is down, and somebody new joins it
  fetch: { limit: 720, need: 3, called: '피난민', reach: 5, foe: 9, aid: 12, hunt: ['assault', 'rifle'], most: [0, 1, 2, 2], again: 30, follow: 16, seize: 3.5, guard: 8, pace: 2.3, pull: [3, .5] }, // called: who they are; aid: seconds beside them, with no enemy closer than foe, until they get up; the rest as with the hostages
});
// what is done at the three places. todo: for the goals; now: while it goes on; done: afterwards; art: crates that blow up, or nothing but a mark
const DEEDS = {
  blow: { title: '폭파', name: '폭약 설치', todo: '폭파하세요', now: '폭약을 설치합니다', done: '폭파했습니다', art: true },
  burn: { title: '소각', name: '소각 준비', todo: '불태우세요', now: '불을 놓을 준비를 합니다', done: '불태웠습니다', art: true },
  search: { title: '수색', name: '수색', todo: '수색하세요', now: '수색을 시작합니다', done: '모두 살폈습니다' },
  clear: { title: '대피', name: '대피', todo: '찾아가 사람들을 내보내세요', now: '사람들을 내보냅니다', done: '사람들이 모두 빠져나갔습니다' },
  wire: { title: '연결', name: '전화선 연결', todo: '찾아가 전화선을 이으세요', now: '전화선을 잇습니다', done: '전화선을 이었습니다' },
  gather: { title: '회수', name: '짐 싣기', todo: '찾아가 짐을 실어 보내세요', now: '짐을 싣습니다', done: '짐을 모두 실어 보냈습니다' },
};
const taskMinutes = s => s % 60 ? `${s / 60 | 0 ? `${s / 60 | 0}분 ` : ''}${s % 60}초` : `${s / 60}분`;
const taskNames = list => list.map(p => `<b>${p.name}</b>`).join(', ');
const TASK_GOALS = {
  seize: (r, P) => [`<b>★ ${P[r.points[0]].name}</b>에 분대를 세워 점령하세요`, `차지하고 있는 동안 막대가 찹니다. 모두 합쳐 <b>${taskMinutes(r.hold)}</b> 동안 지키면 이깁니다. 도로 빼앗겨도 지킨 시간은 남습니다`, `<b>${taskMinutes(r.limit)}</b> 안에 끝내지 못하면 집니다`],
  keep: (r, P) => [`<b>★ ${P[r.points[0]].name}</b>${josa(P[r.points[0]].name, '을', '를').slice(P[r.points[0]].name.length)} <b>${taskMinutes(r.hold)}</b> 동안 지키면 이깁니다`, '적은 여러 차례 몰려옵니다. 다음 공격까지 남은 시간이 화면 위에 보입니다', '빼앗기면 <b>1분</b> 안에 되찾으세요. 그러지 못하면 집니다'],
  lines: (r, P) => [`${taskNames(r.points.map(k => P[k]))} 순서로 점령하세요. 지금 갈 곳에 ★가 뜹니다`, `점령한 채 <b>${r.keep}초</b>를 지키면 뚫은 것입니다. 그 뒤에는 다시 빼앗겨도 괜찮습니다`, `시간은 ${taskMinutes(r.limit)}이고, 한 곳을 뚫을 때마다 <b>${taskMinutes(r.more)}</b>이 늘고 지원 분대가 옵니다`],
  deed: (r, P) => [`${taskNames(r.points.map(k => P[k]))}: ★가 있는 세 곳을 모두 ${DEEDS[r.deed].todo}. 순서는 상관없습니다`, `원 안에 분대가 <b>${r.fuse}초</b> 머무르면 됩니다. 원 안에 적이 있으면 멈추고, 그때까지 한 일은 남습니다`, `<b>${taskMinutes(r.limit)}</b> 안에 모두 끝내세요`],
  fetch: r => [`★가 있는 곳에 ${josa(r.called, '이', '가')} 숨어 있습니다. 가까운 적을 몰아내고 분대가 <b>옆에 ${r.aid}초</b> 머무르면 따라나섭니다`, `${josa(r.called, '은', '는')} 싸우지 못합니다. 가까운 분대를 <b>따라오니</b> 아군 본부까지 앞장서세요. 혼자 두면 적에게 붙잡힙니다`, `<b>${taskMinutes(r.limit)}</b> 안에 <b>${r.need}무리</b>가 돌아오면 이깁니다. 모두 ${r.spots.length}무리가 기다립니다`],
  leave: (r, P) => r.who ? [`${r.via ? `<b>${P[r.via].name}</b>, ` : ''}<b>${P[r.exit].name}</b> ${r.via ? '차례로 점령하세요. 마지막 곳을' : '을 점령해'} <b>${r.keep}초</b> 지키면 길이 열립니다. 그곳으로 <b>${r.who}</b>${r.need > 1 ? `${/[0-9]/.test(r.who) || (r.who.charCodeAt(r.who.length - 1) - 44032) % 28 ? '과' : '와'} 다른 분대 <b>${r.need - 1}개</b>를` : josa(r.who, '을', '를').slice(r.who.length)} 데려가면 이깁니다`, `머리 위에 ★가 있는 ${josa(r.who, '이', '가')} 전멸하면 집니다. 뒤에 두고 앞길을 먼저 치우세요. 뒤에서는 추격대가 따라옵니다`, `<b>${taskMinutes(r.limit)}</b> 안에 빠져나가지 못하면 집니다`] : [`★가 있는 <b>${P[r.exit].name}</b>${josa(P[r.exit].name, '을', '를').slice(P[r.exit].name.length)} 점령하면 길이 열립니다. 그곳으로 분대 <b>${r.need}개</b>를 데려가면 이깁니다`, '열린 노란 원 안에 들어선 분대는 전장을 빠져나갑니다. 적을 모두 쓰러뜨릴 필요는 없습니다. 뒤에서 추격대가 따라옵니다', `<b>${taskMinutes(r.limit)}</b> 안에 빠져나가지 못하면 집니다`],
  convoy: r => [`${r.word || '호송 전차'} 두 대가 노란 점선을 따라 <b>스스로</b> 움직입니다. 쏘지는 못합니다`, '아군 분대가 <b>옆에 있을 때만</b> 나아가고, 적이 가까이 있으면 멈춥니다. 앞을 먼저 치우세요', `한 대라도 도착하면 이깁니다. 두 대를 모두 잃거나 <b>${taskMinutes(r.limit)}</b>이 지나면 집니다`],
  raid: r => ['적 수송차가 노란 점선을 따라 지나갑니다. 안개 속에서도 위치가 ★로 보입니다', '길 위에 분대를 세우면 수송차가 <b>멈춥니다</b>. 소총도 통하지만 로켓조와 대전차포가 훨씬 빠릅니다', `모두 ${r.trucks.length}대 가운데 <b>${r.need}대</b>를 부수면 이기고, <b>${r.slip}대</b>가 빠져나가면 집니다`],
  rescue: r => ['★가 있는 곳에 고립된 분대가 있습니다. 아군 분대가 <b>옆에 10초</b> 머무르면 합류합니다. 가까운 적을 먼저 몰아내세요', '합류한 분대에 이동 명령을 내려 <b>아군 본부</b>까지 데려오세요. 지쳐서 후퇴는 못 합니다', `<b>${taskMinutes(r.limit)}</b> 안에 <b>${r.need}개 분대</b>가 돌아오면 이깁니다. 모두 ${r.spots.length}개 분대가 기다립니다`],
  armour: r => [`<b>${taskMinutes(r.limit)}</b> 안에 적 전차 <b>${r.need}대</b>를 부수세요. 두 대를 부술 때마다 아군 전차가 한 대 옵니다`, '전차는 앞이 단단하고 옆과 뒤가 약합니다. 한 대가 맞서는 동안 다른 한 대를 <b>옆</b>으로 보내세요', '대전차포와 로켓조가 부순 전차도 함께 셉니다'],
  jump: (r, P) => ['전투가 시작되면 공수부대 세 분대가 <b>적 뒤쪽</b>에 낙하산으로 내립니다', `${taskNames(r.guns.map(k => P[k]))}에 대공포가 있습니다. 원 안에 분대가 <b>${r.fuse}초</b> 머무르면 부서집니다. 원 안에 적이 있으면 멈춥니다`, '한 문을 부술 때마다 공수부대가 더 내리고, 그곳에서 <b>병사를 보충할</b> 수 있습니다', `<b>${taskMinutes(r.limit)}</b> 안에 세 문을 모두 부수세요`],
  chase: r => [`<b>${r.called}</b>${josa(r.called, '이', '가').slice(r.called.length)} 거점을 옮겨 다닙니다. 지금 있거나 향하는 곳에 ★가 뜹니다`, '그 분대를 쓰러뜨리면 이깁니다. 후퇴하지 않지만 호위와 함께 싸웁니다', `<b>${taskMinutes(r.limit)}</b> 안에 쓰러뜨리지 못하면 집니다`],
};
const TASK_KINDS = Object.keys(TASK_GOALS);
const taskGoals = (kind, task, ground) => TASK_GOALS[kind]({ ...MISSION[kind], ...task }, ground.points);
for (const [kind, title] of [['seize', '점령'], ['keep', '사수'], ['lines', '돌파'], ['deed', '작전'], ['leave', '탈출'], ['chase', '추격'], ['fetch', '구출']]) MISSIONS[kind] = { title, tag: title, stars: [], goals: [], story: '' };
for (const kind of ['seize', 'keep', 'lines', 'deed', 'leave', 'chase', 'fetch']) MISSION_FORCES[kind] = [];

/* ---------- a chapter's battlefield ---------- */
// Everything a chapter says of places it says in numbers of flags; here they become places on the map that is loaded. posts: [[flag, type, type…]…] are the enemy's squads beside the flags.
const flagSpot = v => typeof v === 'number' ? [POINTS[v].x, POINTS[v].y] : v;
function beside(k, n, team) { // the n-th place beside a flag, on the side from which the others will come
  const p = POINTS[k], [bx, by] = BASES[1 - team], a = Math.atan2(by - p.y, bx - p.x), side = [0, 3, -3, 5.5, -5.5][n % 5], out = n ? .4 : 2;
  return [p.x + Math.cos(a) * out - Math.sin(a) * side, p.y + Math.sin(a) * out + Math.cos(a) * side, a];
}
function offFlag(k, far) { // a place off to the side of a flag, whichever side has more room
  const p = POINTS[k], a = Math.atan2(BASES[0][1] - p.y, BASES[0][0] - p.x) + Math.PI / 2, d = Math.abs(p.x + Math.cos(a) * far) > 27 || Math.abs(p.y + Math.sin(a) * far) > 27 ? -far : far;
  return freeNear(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
}
const POSTS = { // who stands where when the chapter does not say
  seize: r => [[r.points[0], 'mg', 'rifle', 'rifle']], keep: () => [], lines: r => r.points.map((k, n) => [k, ...[['rifle'], ['mg'], ['rifle', 'mg']][n % 3]]), deed: r => r.points.map((k, n) => [k, n === 1 ? 'mg' : 'rifle']),
  leave: r => [[5, 'rifle', 'mg'], [r.exit, 'mg', 'rifle']], chase: r => r.points.slice(0, 3).map((k, n) => [k, ...[['mg'], ['rifle', 'mg'], ['rifle']][n]]), convoy: r => [[5, 'mg', 'rifle'], [8, 'rifle']], raid: () => [[5, 'mg', 'rifle']], rescue: r => r.spots.filter(s => typeof s[1] === 'number').map((s, n) => [s[1], ...[['rifle', 'mg'], ['rifle']][n % 2]]),
  armour: () => [[8, 'tank'], [5, 'tank']], fetch: r => POSTS.rescue(r), jump: r => r.guns.map(k => [k, 'rifle', 'mg']),
};
function beginTask(ch) { // from beginSaga(): the mission of a chapter that has a task
  const kind = ch.mission, own = { ...ch.task }, all = { ...MISSION[kind], ...own }, line = (list, t) => list.flatMap(([k, ...types]) => types.map((type, n) => { const [x, y, a] = beside(k, n, t); return [t, type, ...freeNear(x, y, armored({ type }) ? gridOf('tank') : nav), a]; }));
  if (all.points || own.exit) own.held ||= [[], kind === 'keep' ? [8] : [...new Set([...(all.points || []), 8])].filter(k => k > 0 && k < 10)];
  own.held ||= [[2], [8, 7, 9]];
  if (kind === 'seize' || kind === 'keep') own.stars = [all.points[0]];
  if (kind === 'convoy' || kind === 'raid') own.route = all.route.map(flagSpot);
  const forces = [...line(ch.posts || POSTS[kind](all), 1)]; // before the spots become places
  if (kind === 'rescue' || kind === 'fetch') own.spots = all.spots.map(([type, at, y]) => [type, ...(y !== undefined ? [at, y] : typeof at === 'number' ? flagSpot(at) : offFlag(...at))]); // [type, flag], [type, [flag, so far to its side]] or [type, x, y]
  if (kind === 'jump') own.drops = all.guns.map((k, n) => { const [x, y, a] = beside(k, 0, 1); return [x - Math.cos(a) * 8, y - Math.sin(a) * 8, k, 4 + n * 1.5]; });
  if (kind === 'deed') own.title = DEEDS[all.deed].title;
  beginMission(kind, own, forces);
  if (all.guests) battle.mission.cut.forEach((s, k) => { s.name = `${all.guests} ${k + 1}`; }); // rescue: they go back to where they belong, see saga.js
}
const taskPoint = m => POINTS[ruleOf(m).points[0]];
const oneMark = p => [{ x: p.x, y: p.y }];

MISSION_PLAY.seize = {
  get late() { return `시간 안에 ${josa(taskPoint(battle.mission).name, '을', '를')} 차지하지 못했습니다.`; },
  begin(m, rule) { m.whole = rule.hold; },
  step(m, rule, dt, end) {
    const p = POINTS[rule.points[0]];
    m.state = p.fight ? 'fight' : p.owner === 0 ? 'go' : p.owner === 1 ? 'enemy' : 'empty';
    const next = rule.back[m.wave];
    if (next && m.done >= next[0]) { m.wave++; if (battle.level || m.wave > 1) { next[1].forEach((type, k) => raise(1, type, k * 4 - 2)); hear('alarm'); tell('적이 되찾으러 옵니다'); } }
    if (m.state === 'go' && (m.done += dt) >= rule.hold) end('won', `${josa(p.name, '을', '를')} 차지했습니다.`);
  },
  pull(m, t, k, p) { return k === ruleOf(m).points[0] ? p.owner === t ? 3 : 2.5 : 0; },
  marks: m => oneMark(taskPoint(m)),
  news(m) { const n = taskPoint(m).name; return { go: [`${josa(n, '을', '를')} 지키는 중입니다. 버티세요`, 'good'], fight: ['교전 중이라 시간이 멈췄습니다', 'bad'], enemy: [`★ ${n}의 적을 몰아내고 점령하세요`, ''], empty: ['★ 원 안에 분대를 세워 점령하세요', ''] }[m.state] || ['', '']; },
  amount: m => `${missionClock(Math.floor(m.done))} / ${missionClock(m.whole)}`,
  report: m => `지킨 시간은 ${missionClock(Math.floor(m.done))}입니다.`,
};

MISSION_PLAY.keep = {
  begin(m, rule) { m.whole = rule.hold; m.left = rule.hold; Object.assign(POINTS[rule.points[0]], { owner: 0, hold: 1, by: 0 }); },
  step(m, rule, dt, end) {
    const p = POINTS[rule.points[0]], before = m.done, waves = rule.waves;
    m.done += dt; m.left = Math.max(0, rule.hold - m.done);
    if (p.owner === 1) {
      if (!m.lost) { hear('alarm'); tell(`${josa(p.name, '을', '를')} 빼앗겼습니다. 1분 안에 되찾으세요`); }
      if ((m.lost += dt) >= rule.mercy) return end('lost', `적에게 ${josa(p.name, '을', '를')} 빼앗기고 제때 되찾지 못했습니다.`);
    } else if (m.lost && p.owner === 0) { m.lost = 0; hear('taken'); tell(`${josa(p.name, '을', '를')} 되찾았습니다`); }
    const next = waves[m.wave];
    if (next && m.done >= next[0] * rule.hold) {
      const who = m.wave && next[1].length > 1 && (battle.level === 0 || (battle.level === 1 && m.wave < waves.length - 1)) ? next[1].slice(0, -1) : next[1]; // a squad fewer after the first attack, as on the island
      who.forEach((type, k) => raise(1, type, (k - (who.length - 1) / 2) * 3));
      m.wave++; hear('alarm'); tell(m.wave === waves.length ? '적의 마지막 공격이 시작됐습니다' : `적의 ${m.wave}번째 공격이 시작됐습니다`);
    }
    if (before < rule.hold - 60 && m.done >= rule.hold - 60) tell('이제 1분 남았습니다');
    if (m.done >= rule.hold && !m.lost) end('won', `${josa(p.name, '을', '를')} 끝까지 지켜 냈습니다.`);
  },
  pull: (m, t, k) => k === ruleOf(m).points[0] ? ruleOf(m).pull[t] : 0,
  marks: m => oneMark(taskPoint(m)),
  news(m) {
    const rule = ruleOf(m), p = taskPoint(m), next = rule.waves[m.wave], wait = next ? `다음 공격 ${missionClock(next[0] * rule.hold - m.done)}` : '마지막 공격을 막으세요';
    if (m.lost) return [`${missionClock(rule.mercy - m.lost)} 안에 ${josa(p.name, '을', '를')} 되찾으세요`, 'bad'];
    return p.fight ? [`${p.name}에 적이 들어왔습니다. ${wait}`, 'bad'] : p.owner !== 0 ? [`★ ${p.name}에 분대를 세워 되찾으세요`, 'bad'] : [`${josa(p.name, '을', '를')} 지키는 중. ${wait}`, 'good'];
  },
  amount: () => '',
  report: m => `버틴 시간은 ${missionClock(Math.min(m.whole, m.done))}입니다.`,
};

MISSION_PLAY.lines = {
  late: '시간 안에 적의 방어선을 뚫지 못했습니다.',
  begin(m, rule) { m.whole = rule.points.length; m.line = 0; m.kept = 0; },
  step(m, rule, dt, end) {
    const p = POINTS[rule.points[m.line]];
    m.state = p.fight ? 'fight' : p.owner === 0 ? 'go' : 'enemy';
    if (m.state === 'go' && (m.kept += dt) >= rule.keep) {
      m.line++; m.kept = 0;
      if (m.line === m.whole) { m.done = m.whole; return end('won', '적의 방어선을 모두 뚫었습니다.'); }
      m.left += rule.more; m.warned = 0; m.state = '';
      const s = raise(0, rule.help[m.line - 1] || 'rifle');
      hear('taken'); tell(`${p.name} 돌파. ${josa(s.name, '이', '가')} 왔고 ${taskMinutes(rule.more)}이 늘었습니다`);
    }
    m.done = m.line + m.kept / rule.keep;
  },
  pull: (m, t, k) => k === ruleOf(m).points[m.line] ? ruleOf(m).pull[t] : 0,
  marks: m => { const p = POINTS[ruleOf(m).points[m.line]]; return p ? oneMark(p) : []; },
  news(m) {
    const name = POINTS[ruleOf(m).points[Math.min(m.line, m.whole - 1)]].name;
    return m.state === 'go' ? [`${name} 돌파까지 ${missionClock(ruleOf(m).keep - m.kept)}. 버티세요`, 'good'] : m.state === 'fight' ? ['교전 중이라 시간이 멈췄습니다', 'bad'] : [`★ ${josa(name, '을', '를')} 점령하세요`, ''];
  },
  amount: m => `돌파 ${m.line}/${m.whole}`,
  report: m => `돌파한 곳은 ${m.line}곳입니다.`,
};

const deedOf = m => DEEDS[ruleOf(m).deed];
MISSION_PLAY.deed = {
  late: '시간 안에 세 곳을 모두 끝내지 못했습니다.',
  begin(m, rule) { m.whole = rule.points.length; m.depots = rule.points.map(k => ({ k, set: 0, at: null, state: '' })); },
  step(m, rule, dt, end) {
    const deed = deedOf(m);
    m.state = '';
    for (const d of m.depots) {
      if (d.at !== null) continue;
      const p = POINTS[d.k], ours = warNear(p.x, p.y, MATCH.radius, warOwn), foe = warNear(p.x, p.y, MATCH.radius, warFoe);
      d.state = ours ? foe ? 'fight' : 'go' : '';
      if (d.state !== 'go') continue;
      if (!d.set) tell(`${p.name}: ${deed.now}`);
      m.state = 'go';
      if ((d.set += dt) < rule.fuse) continue;
      const [x, y] = depotSpot(d.k);
      d.at = battle.time; d.state = ''; m.done++; hear('taken'); tell(`${p.name}: ${deed.done}`);
      if (battle.level || m.done > 1) (rule.answer[m.done - 1] || []).forEach((type, k) => raise(1, type, k * 4 - 2));
      if (!deed.art) continue;
      for (let k = 0; k < 6; k++) blasts.push({ x: x + Math.cos(k * 1.1) * k * .4, y: y + Math.sin(k * 1.1) * k * .4, age: -k * .12, seed: k * 13 + 5, size: 1.6, high: k * .4 });
      scorch(x, y); hear('blast', x, y, { loud: 1.2 });
    }
    if (m.done >= m.whole) end('won', '세 곳을 모두 끝냈습니다.');
  },
  pull(m, t, k, p) { const d = m.depots.find(q => q.k === k); return !d ? 0 : d.at !== null ? (t ? 0 : -3) : t ? ruleOf(m).pull[1] : d.set ? 4 : p.links.some(n => POINTS[n].owner === 0) ? ruleOf(m).pull[0] : -1; },
  marks: m => m.depots.filter(d => d.at === null).map(d => ({ x: POINTS[d.k].x, y: POINTS[d.k].y })),
  news(m) {
    const now = m.depots.find(d => d.state === 'go') || m.depots.find(d => d.state === 'fight');
    return !now ? ['★ 원 안에 분대를 세우세요', ''] : now.state === 'fight' ? ['원 안에 적이 있어 멈췄습니다. 먼저 몰아내세요', 'bad'] : [`${POINTS[now.k].name} ${deedOf(m).name}까지 ${missionClock(ruleOf(m).fuse - now.set)}`, 'good'];
  },
  amount: m => `${m.done}/${m.whole}`,
  report: m => `끝낸 곳은 ${m.done}곳입니다.`,
  ground(m, left, top) { if (deedOf(m).art) MISSION_PLAY.sabotage.ground(m, left, top); },
  over(m, left, top) {
    for (const d of m.depots) if (d.at === null && d.set) {
      const p = project(POINTS[d.k].x, POINTS[d.k].y, 0), x = Math.round(p.sx) - left - 20, y = Math.round(p.sy) - top + 26;
      flat(x - 1, y - 1, 42, 7, INK); flat(x, y, Math.ceil(40 * d.set / ruleOf(m).fuse), 5, d.state === 'fight' ? RED : YELLOW);
    }
  },
};

MISSION_PLAY.leave = {
  late: '시간 안에 빠져나가지 못했습니다.',
  begin(m, rule) { m.whole = rule.need; m.out = []; m.hunt = 0; m.ward = null; [m.x, m.y] = freeNear(POINTS[rule.exit].x, POINTS[rule.exit].y); }, // out: [squad, rank, xp] of those who are away; saga.js reads it. ward: the squad named in `who`; it comes with the company, see wardIn()
  step(m, rule, dt, end) {
    if (m.hunt < rule.hunts && battle.time > (m.hunt + 1) * rule.chase) { m.hunt++; if (battle.level || m.hunt % 2) { raise(1, rule.hunt[m.hunt % rule.hunt.length]); if (m.hunt === 1) tell('적 추격대가 나타났습니다'); } }
    const via = POINTS[rule.via], way = POINTS[rule.exit];
    if (via && !m.past) { if (via.owner === 0 && !via.fight) { m.past = true; rule.bar.forEach((type, k) => raise(1, type, k * 4 - 2)); hear('taken'); tell(`${josa(via.name, '을', '를')} 지났습니다. 이제 ${way.name}입니다`); } }
    m.kept = m.open ? rule.keep : (!via || m.past) && way.owner === 0 && !way.fight ? Math.min(rule.keep, (m.kept || 0) + dt) : m.kept || 0;
    if (!m.open && m.kept >= rule.keep) { m.open = true; hear('ready'); tell(`${way.name} 쪽 길이 열렸습니다`); }
    m.state = m.open ? 'go' : ''; // once open it stays open, also when the enemy is back at the flag: whoever is late can still slip through
    if (m.state) for (const s of squads) if (!s.team && s.men.length && !s.convoy && !s.riding && s.state !== 'retreat' && Math.hypot(s.x - m.x, s.y - m.y) < rule.reach) {
      m.out.push([s.id, s.rank, s.xp]); if (s === m.ward) m.safe = true;
      men = men.filter(o => o.squad !== s); s.men = []; s.state = 'gone'; hear('taken'); tell(`${josa(s.name, '이', '가')} 빠져나갔습니다`);
    }
    m.done = rule.who ? Math.min(m.out.length, m.safe ? m.whole : m.whole - 1) : m.out.length;
    if (m.done >= m.whole) end('won', rule.who ? `${josa(rule.who, '이', '가')} 무사히 빠져나갔습니다.` : `분대 ${m.done}개가 적진을 빠져나갔습니다.`);
    else if (m.ward && !m.safe && !m.ward.men.length) end('lost', `${josa(rule.who, '을', '를')} 잃었습니다.`);
  },
  pull(m, t, k, p) { const via = ruleOf(m).via; if (via && !m.past) return k === via ? ruleOf(m).pull[t] : 0; const far = Math.hypot(p.x - m.x, p.y - m.y); return ruleOf(m).pull[t] * clamp(1 - far / 60, 0, 1); },
  marks: m => [...oneMark(ruleOf(m).via && !m.past ? POINTS[ruleOf(m).via] : m), ...(m.ward?.men.length ? [{ x: m.ward.x, y: m.ward.y, squad: m.ward }] : [])],
  news(m) {
    const rule = ruleOf(m);
    if (rule.via && !m.past) return [`★ 먼저 ${josa(POINTS[rule.via].name, '을', '를')} 점령하세요`, ''];
    if (!m.state) return m.kept && !m.open && POINTS[rule.exit].owner === 0 ? [`길이 열릴 때까지 ${missionClock(rule.keep - m.kept)}. ${josa(POINTS[rule.exit].name, '을', '를')} 지키세요`, 'good'] : [`★ ${josa(POINTS[rule.exit].name, '을', '를')} 점령해 길을 여세요`, m.open ? 'bad' : ''];
    return [rule.who && !m.safe ? `길이 열렸습니다. ${josa(rule.who, '을', '를')} 노란 원으로 보내세요` : `길이 열렸습니다. 노란 원으로 분대 ${m.whole - m.done}개를 더 보내세요`, 'good'];
  },
  far: m => m.open ? .7 + .3 * m.done / m.whole : m.past || !ruleOf(m).via ? .3 + .4 * (m.kept || 0) / ruleOf(m).keep : 0, // for the story's cues (saga.js)
  amount: m => `탈출 ${m.done}/${m.whole}`,
  report: m => `빠져나간 분대는 ${m.out.length}개입니다.`,
  ground(m, left, top) { const r = ruleOf(m).reach; for (let a = 0; a < 6.283; a += .04) if ((a / .2 | 0) % 2) groundDot(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, YELLOW, left, top); },
};
function wardIn() { // from beginSaga(), once the company stands in the field: the squad that has to be brought out
  const m = battle.mission, who = m?.kind === 'leave' && ruleOf(m).who;
  if (!who) return;
  m.ward = raise(0, ruleOf(m).type || 'rifle', 0, true); m.ward.name = who; m.ward.shield = .5;
  const note = battle.report?.squads[m.ward.id]; if (note) note.name = who;
}

MISSION_PLAY.fetch = {
  late: '시간 안에 다 데려오지 못했습니다.',
  begin(m, rule) {
    m.whole = rule.need;
    m.held = rule.spots.map(([, x, y], n) => {
      const g = { name: '', called: rule.called, room: [0, 0, 0, 0], point: POINTS.indexOf(POINTS.slice(1, 10).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]), state: 'held', alarmed: false, clear: 0, left: rule.again, whole: rule.again, look: 0, way: null, lead: null };
      g.men = [0, 1, 2].map(k => { const [px, py] = freeNear(x + [0, 1.3, -1.1][k], y + [0, .9, 1.1][k]); return { x: px, y: py, yaw: n + k * 2, pose: POSE_KNEEL, gait: k * .3, look: (n + k) % CIVIL_LOOKS.length }; });
      groupSpot(g);
      return g;
    });
  },
  step(m, rule, dt, end) {
    m.state = '';
    for (const g of m.held) {
      if (g.state === 'free') { leadPeople(m, g, rule, dt); continue; }
      if (g.state !== 'held') continue;
      const ours = warNear(g.x, g.y, rule.reach, warOwn), foe = warNear(g.x, g.y, g.alarmed ? 5 : rule.foe, o => o.team === 1 && spotted(o.squad, 0));
      g.runs = g.alarmed && foe; g.pinned = false; g.ours = ours;
      if (g.runs && !ours && (g.left -= dt) <= 0) { g.state = 'lost'; m.lost++; hear('losing'); tell(`${josa(g.called, '이', '가')} 끌려갔습니다`); continue; }
      if (!ours) continue;
      if (foe) { m.state = m.state || 'fight'; continue; }
      m.state = 'aid'; m.aid = rule.aid - g.clear;
      if ((g.clear += dt) < rule.aid) continue;
      m.state = ''; g.state = 'free'; g.look = 0; g.loose = g.alarmed = false; hear('ready'); tell(`${josa(g.called, '이', '가')} 따라나섭니다. 본부까지 앞장서세요`);
      for (const o of g.men) o.pose = POSE_IDLE;
      if (!g.chased) { g.chased = true; rule.hunt.slice(0, rule.most[battle.level]).forEach((type, k) => raise(1, type, k * 3 - 1.5)); }
    }
    if (m.done >= rule.need) end('won', `${rule.called} ${m.done}무리를 데려왔습니다.`);
    else if (m.held.length - m.lost < rule.need) end('lost', `${josa(rule.called, '을', '를')} 너무 많이 잃었습니다.`);
  },
  pull(m, t, k) { return m.held.some(g => g.point === k && g.state === 'held') ? ruleOf(m).pull[t] : 0; },
  marks: m => heldOpen(m).map(g => ({ x: g.x, y: g.y, low: true })),
  news(m) {
    const who = ruleOf(m).called, open = heldOpen(m), hot = open.find(g => g.state === 'held' && g.runs), free = open.filter(g => g.state === 'free');
    if (m.state) return m.state === 'aid' ? [`${josa(who, '을', '를')} 안심시키는 중. ${missionClock(m.aid)}`, 'good'] : [`${who} 가까이에 적이 있습니다. 먼저 몰아내세요`, 'bad'];
    if (hot) return [`${josa(who, '이', '가')} 붙잡혔습니다. ${missionClock(hot.left)} 안에 적을 몰아내세요`, 'bad'];
    if (free.length) return free.some(g => g.lead === null) ? [`${who} 옆으로 분대를 보내세요. 따라옵니다`, 'bad'] : [`${who} ${free.length}무리가 따라옵니다. 본부로 데려오세요`, 'good'];
    return [`★ ${who} 옆으로 분대를 보내세요`, ''];
  },
  amount: m => `구출 ${m.done}/${m.whole}`,
  report: m => `데려온 ${josa(ruleOf(m).called, '은', '는')} ${m.done}무리입니다.`,
  ground: (m, left, top) => MISSION_PLAY.hostages.ground(m, left, top), over: (m, left, top) => MISSION_PLAY.hostages.over(m, left, top),
};

MISSION_PLAY.chase = {
  get late() { return `${josa(ruleOf(battle.mission).called, '을', '를')} 놓쳤습니다.`; },
  begin(m, rule) {
    const p = POINTS[rule.points[0]];
    m.whole = 1; m.at = 0; m.wait = rule.stay; m.fled = 0; m.dash = 0;
    m.party = rule.party.map((type, k) => {
      const s = addSquad(1, type, k ? '적 호위 분대' : rule.called, ...freeNear(p.x + k * 2.4, p.y - k * 2, type === 'tank' ? gridOf('tank') : nav), chart.front[1]);
      s.convoy = true; s.shield = k ? 1 : rule.shield; if (!k) s.rank = Math.max(s.rank, rule.rank); // convoy: the enemy's usual orders pass them by
      return s;
    });
  },
  step(m, rule, dt, end) {
    const head = m.party[0];
    if (m.fled < rule.flights && head.men.length && head.men.length <= head.size / 2) { // they break off and run, and somebody comes to meet them
      m.fled++; m.dash = 14; m.wait = rule.stay; head.shield = .06; head.fear = 0;
      const far = k => { const p = POINTS[k], near = squads.filter(s => !s.team && s.men.length).map(s => Math.hypot(s.x - p.x, s.y - p.y)); return Math.min(60, ...near); };
      m.at = rule.points.map((k, n) => n).sort((a, b) => far(rule.points[b]) - far(rule.points[a]))[0];
      const p = POINTS[rule.points[m.at]]; m.party.forEach((s, k) => { if (s.men.length) sendTo(s, clamp(p.x + k * 2.4, -31, 31), clamp(p.y - k * 2, -31, 31), chart.front[1]); });
      const s = raise(1, 'rifle'); if (s) { s.convoy = true; m.party.push(s); sendTo(s, clamp(p.x + 3, -31, 31), clamp(p.y + 3, -31, 31), chart.front[1]); }
      hear('losing'); tell(`${josa(rule.called, '이', '가')} ${p.name} 쪽으로 달아납니다`);
    }
    if (m.dash > 0 && (m.dash -= dt) <= 0) head.shield = rule.shield;
    if (!m.party[0].men.length) { m.done = 1; return end('won', `${josa(rule.called, '을', '를')} 쓰러뜨렸습니다.`); }
    if ((m.wait -= dt) > 0) return;
    m.wait = rule.stay; m.at = (m.at + 1) % rule.points.length;
    const p = POINTS[rule.points[m.at]];
    m.party.forEach((s, k) => { if (s.men.length) sendTo(s, clamp(p.x + k * 2.4, -31, 31), clamp(p.y - k * 2, -31, 31), chart.front[1]); });
    tell(`${josa(rule.called, '이', '가')} ${p.name} 쪽으로 움직입니다`);
  },
  pull: (m, t, k) => k === ruleOf(m).points[m.at] ? ruleOf(m).pull[t] : 0,
  marks(m) { const s = m.party[0]; return !s.men.length ? [] : shown(s) ? [{ x: s.x, y: s.y, squad: s }] : oneMark(POINTS[ruleOf(m).points[m.at]]); },
  news: m => shown(m.party[0]) ? [`★ ${josa(ruleOf(m).called, '이', '가')} 보입니다. 지금 치세요`, 'bad'] : [`${josa(ruleOf(m).called, '은', '는')} ${POINTS[ruleOf(m).points[m.at]].name} 쪽에 있습니다`, ''],
  far: m => m.fled ? .5 + .5 * m.done : .5 - .5 * m.party[0].men.length / m.party[0].size,
  amount: m => { const s = m.party[0]; return s.men.length && shown(s) ? `남은 적 ${s.men.length}명` : ''; },
  report: () => '',
};
