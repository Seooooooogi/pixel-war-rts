// Missions: stages with a goal of their own instead of the score. Secure the bridge, escort a convoy, hold the island; five more are in missions-war.js.
// Everything else is the ordinary match: points, supply, raising squads and the computer player all go on as usual.
// battle.mission holds the whole state, so newBattle() clears it. Which stage is which mission is written in STAGES (stages.js).
'use strict';
const MISSION = {
  bridge: { point: 5, hold: 90, limit: 720 },                       // seconds to hold the bridge, seconds allowed
  convoy: { route: [[-20.5, 18], [0, 18], [0, 0], [18, 0], [31, 0]], speed: .8, gap: 6, near: 10, foe: 9, limit: 900, mend: .012, armor: .15, wait: 45, pull: [4.5, 2.5] },
  // speed: a slow walk; near: how close the escort has to be; foe: an enemy this close stops it; mend: health a second beside the escort; armor: share of the damage it takes; wait: seconds before it sets off; pull: how much each side wants the streets ahead
  hold: { point: 5, hold: 480, mercy: 60 },                         // seconds to hold out, seconds the enemy may have the island before all is lost
};
// title, goals and brief: the start screen. stars: the points that keep their star; the others become plain supply points for this battle.
const MISSIONS = {
  bridge: {
    title: '다리 확보', stars: [5], tag: '확보',
    story: '적이 먼저 다리를 차지했습니다. 다리를 빼앗아 1분 30초 동안 지키면 승리합니다.',
    goals: ['적이 지키는 <b>★ 다리</b>에 분대를 세워 점령하세요', '다리를 차지하고 있으면 막대가 차오릅니다. 모두 합쳐 <b>1분 30초</b>를 채우면 이깁니다. 다시 빼앗겨도 채운 만큼은 남습니다', '<b>12분</b> 안에 채우지 못하면 집니다'],
  },
  convoy: {
    title: '호송', stars: [], tag: '호송',
    story: '주포가 고장 난 전차 두 대를 동쪽 끝까지 데려가세요. 한 대라도 도착하면 승리합니다.',
    goals: ['호송 전차는 노란 점선을 따라 <b>스스로</b> 움직입니다. 쏘지는 못합니다', '아군 분대가 <b>옆에 있을 때만</b> 나아가고, 적이 가까이 있으면 멈춥니다. 앞쪽의 적을 먼저 치우세요', '두 대를 모두 잃거나 <b>15분</b>이 지나면 집니다'],
  },
  hold: {
    title: '버티기', stars: [5], tag: '버티기',
    story: '지원군이 올 때까지 8분 동안 호수 섬을 지키세요. 적이 여러 차례 몰려옵니다.',
    goals: ['가운데 <b>★ 호수 섬</b>을 <b>8분</b> 동안 지키면 이깁니다', '적은 갈수록 많이 몰려옵니다. 다음 공격까지 남은 시간이 화면 위에 보입니다', '섬을 빼앗기면 <b>1분</b> 안에 되찾으세요. 그러지 못하면 집니다'],
  },
};
// what each side has at the start besides its first two rifle squads: team, type, x, y, and the way it looks
const MISSION_FORCES = {
  bridge: [[1, 'mg', 12.6, -.6, Math.PI], [1, 'rifle', 10.4, 1.6, Math.PI], [0, 'mg', -15, -3.4, 0], [0, 'assault', -15, 1.6, 0]],
  convoy: [[1, 'mg', 1.6, 1.4, 1.9], [1, 'rifle', -2.4, 3.6, 2], [1, 'rifle', 17.4, 2.6, 2.6], [0, 'mg', -16.6, 21, -.3], [0, 'assault', -15.6, 15.4, -.3]],
  hold: [[0, 'mg', -.6, -1.8, -Math.PI / 2], [0, 'rifle', 2.2, -1.4, -Math.PI / 2], [0, 'rifle', -2.4, 1.2, -Math.PI / 2]],
};
// missions with rules in a file of their own (missions-war.js): begin, step, pull and what the player sees, by name
const MISSION_PLAY = {};
const missionTitle = m => ruleOf(m).title || MISSIONS[m.kind].title; // a chapter may call it something else
const MISSION_WAVES = [ // hold: when, and who comes
  [50, ['rifle', 'assault']], [125, ['rifle', 'mg', 'assault']], [205, ['rifle', 'rifle', 'mortar']],
  [285, ['tank', 'rifle']], [365, ['rifle', 'assault', 'mg']], [425, ['tank', 'assault', 'rifle']],
];

/* ---------- the start of a mission ---------- */
function missionSquad(team, type, x, y, face, name) { // like raise(), but anywhere on the map
  const key = team + type, n = battle.names[key] = (battle.names[key] || 0) + 1, s = addSquad(team, type, name || `${nameOf(team, type)} ${n}`, x, y, face);
  if (!name) for (let k = firstSlot(team); !s.slot; k++) if (!squads.some(o => o !== s && o.team === team && o.slot === k)) s.slot = k;
  return s;
}
const ruleOf = m => m.rule || MISSION[m.kind]; // the numbers of this mission: those above, or what a chapter of a story has made of them
function beginMission(kind, own, forces) { // right after newBattle(). own: what differs from MISSION[kind]; forces: in place of MISSION_FORCES[kind]. Both come from a chapter (saga.js)
  battle.level ??= 1; // some missions go by it
  const rule = own ? { ...MISSION[kind], ...own } : MISSION[kind], m = battle.mission = { kind, done: 0, whole: rule.hold || 0, left: rule.limit || 0, lost: 0, wave: 0, state: '', warned: 0 };
  if (own) m.rule = rule;
  POINTS.forEach((p, k) => { if (p.kind === 'victory' && !(rule.stars || MISSIONS[kind].stars).includes(k)) p.kind = 'manpower'; });
  const give = (t, ...list) => { for (const k of list) Object.assign(POINTS[k], { owner: t, hold: 1, by: t }); };
  if (kind === 'bridge') give(1, 5, 7, 8, 9);
  if (kind === 'convoy' && !rule.held) give(1, 5, 7, 8, 9);
  if (kind === 'hold') { give(0, 2, 5); give(1, 8); for (const s of squads) s.slot = 0; }
  if (rule.held) rule.held.forEach((list, t) => give(t, ...list));
  const placed = (forces || MISSION_FORCES[kind]).map(f => missionSquad(...f));
  if (kind === 'hold') for (const t of [0, 1]) [...placed, ...squads.filter(s => !placed.includes(s))].filter(s => s.team === t).forEach((s, k) => { s.slot = k + 1; }); // the men on the island come first
  if (kind === 'convoy') {
    m.path = convoyPath(rule.route); m.whole = m.path.at(-1)[2]; m.cars = [];
    for (const n of [0, 1]) {
      const at = rule.gap * (1 - n), [x, y, , face] = alongPath(m.path, at), s = addSquad(0, rule.car || 'tank', `${rule.word || '호송 전차'} ${n + 1}`, x, y, face);
      s.convoy = true; s.along = at; Object.assign(s.men[0], { x, y, yaw: face, turret: face, shot: 1e9, coax: 1e9, scan: 1e9 }); // the gun is out of order
      m.cars.push(s);
    }
    m.done = rule.gap;
  }
  MISSION_PLAY[kind]?.begin(m, rule);
  supply(); resetFog();
}

/* ---------- the convoy's way ---------- */
function convoyPath(route) { // along the streets, round whatever stands in them: [x, y, distance so far]
  const out = [], tankNav = chart.indoor ? nav : gridOf('tank');
  const add = (x, y) => { const p = out.at(-1), d = p ? Math.hypot(x - p[0], y - p[1]) : 0; if (!p || d > .01) out.push([x, y, p ? p[2] + d : 0]); };
  for (let k = 1; k < route.length; k++) {
    let [x, y] = k > 1 ? out.at(-1) : freeNear(...route[0], tankNav);
    const goal = freeNear(...route[k], tankNav), field = distanceField(...goal, -1, 1e9, tankNav);
    add(x, y);
    for (let n = 0; n < 600 && Math.hypot(goal[0] - x, goal[1] - y) > .5; n++) { const [dx, dy] = downhill(field, x, y, tankNav); if (!dx && !dy) break; x += dx * .3; y += dy * .3; add(x, y); }
  }
  const soft = out.map((p, k) => { let x = 0, y = 0, n = 0; for (let j = Math.max(0, k - 5); j <= Math.min(out.length - 1, k + 5); j++) { x += out[j][0]; y += out[j][1]; n++; } return [x / n, y / n]; }); // rounded corners
  out.length = 0;
  for (const p of soft) add(...p);
  return out;
}
function alongPath(path, d) { // x, y, index and heading at this distance
  let k = 1;
  while (k < path.length - 1 && path[k][2] < d) k++;
  const a = path[k - 1], b = path[k], q = clamp((d - a[2]) / (b[2] - a[2]), 0, 1);
  return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), k, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
const convoyWord = m => ruleOf(m).word || '호송 전차';
const missionCars = () => battle.mission.cars.filter(s => s.men.length);
function stepConvoy(m, dt) {
  const rule = ruleOf(m), cars = missionCars(), lead = cars[0];
  if (!lead) return;
  const close = (s, r, test) => men.some(o => test(o) && Math.hypot(o.x - s.x, o.y - s.y) < r);
  const escorted = cars.some(c => close(c, rule.near, o => !o.team && !o.squad.convoy && o.squad.state !== 'retreat')), barred = cars.some(c => close(c, rule.foe, o => o.team === 1 && o.squad.state !== 'retreat' && spotted(o.squad, 0)));
  m.state = battle.time < rule.wait ? 'wait' : !escorted ? 'alone' : barred ? 'barred' : 'go';
  cars.forEach((s, k) => {
    const car = s.men[0], to = k ? Math.min(s.along + rule.speed * dt, Math.max(s.along, cars[k - 1].along - rule.gap)) : Math.min(m.whole, s.along + rule.speed * dt);
    if (m.state === 'go') { car.rolled += to - s.along; s.along = to; }
    if (escorted && s.hitAgo > 6) car.hp = Math.min(car.max, car.hp + car.max * rule.mend * dt); // the escort patches it up between fights
    const [x, y, , face] = alongPath(m.path, s.along);
    car.x = x; car.y = y; s.dest = [x, y]; s.face = face; car.yaw += clamp(turnBy(car.yaw, face), -dt * 1.5, dt * 1.5);
    if (m.state === 'go') flatten(car);
  });
  m.done = Math.max(m.done, lead.along);
}

/* ---------- every step ---------- */
function stepMission(dt) { // called from stepMatch() in place of the look at the score
  const m = battle.mission, rule = ruleOf(m), play = MISSION_PLAY[m.kind], p = POINTS[rule.point], end = (over, why) => { battle.over = over; battle.how = 'mission'; m.why = why; };
  score = [MATCH.score, MATCH.score]; // no part in a mission
  if (m.kind === 'hold') {
    const before = m.done;
    m.done += dt;
    if (p.owner === 1) {
      if (!m.lost) { hear('alarm'); tell(`섬을 빼앗겼습니다. 1분 안에 되찾으세요`); }
      if ((m.lost += dt) >= rule.mercy) return end('lost', '적에게 섬을 빼앗기고 제때 되찾지 못했습니다.');
    } else { if (m.lost && p.owner === 0) { m.lost = 0; hear('taken'); tell('섬을 되찾았습니다'); } }
    const next = MISSION_WAVES[m.wave];
    if (next && m.done >= next[0]) {
      const who = m.wave && (battle.level === 0 || (battle.level === 1 && m.wave < MISSION_WAVES.length - 1)) ? next[1].slice(0, -1) : next[1]; // a squad fewer after the first attack: on easy in all of them, on normal in all but the last
      who.forEach((type, k) => raise(1, type, (k - (who.length - 1) / 2) * 3));
      m.wave++; hear('alarm'); tell(m.wave === MISSION_WAVES.length ? '적의 마지막 공격이 시작됐습니다' : `적의 ${m.wave}번째 공격이 시작됐습니다`);
    }
    if (before < rule.hold - 60 && m.done >= rule.hold - 60) tell('지원군이 1분 뒤에 도착합니다');
    if (m.done >= rule.hold && !m.lost) end('won', '지원군이 올 때까지 섬을 지켜 냈습니다.');
    return;
  }
  if (play && !rule.limit) return play.step(m, rule, dt, end);
  m.left = Math.max(0, m.left - dt);
  if (play) {
    play.step(m, rule, dt, end);
    if (battle.over) return;
  } else if (m.kind === 'bridge') {
    m.state = p.fight ? 'fight' : p.owner === 0 ? 'go' : p.owner === 1 ? 'enemy' : 'empty';
    if (m.state === 'go' && (m.done += dt) >= rule.hold) return end('won', '다리를 확보했습니다.');
  } else {
    stepConvoy(m, dt);
    const cars = missionCars();
    if (!cars.length) return end('lost', `${josa(convoyWord(m), '을', '를')} 모두 잃었습니다.`);
    if (cars[0].along >= m.whole - .1) return end('won', `${convoyWord(m)} ${cars.length > 1 ? '두 대가 모두' : '한 대가'} 도착했습니다.`);
  }
  const low = m.left < 60 ? 2 : m.left < 180 ? 1 : 0;
  if (low > m.warned) { m.warned = low; hear('alarm'); tell(`남은 시간이 ${low === 2 ? 1 : 3}분입니다`); }
  if (!m.left && m.state !== 'go') end('lost', play ? play.late : m.kind === 'bridge' ? '시간 안에 다리를 확보하지 못했습니다.' : '시간 안에 도착하지 못했습니다.'); // never cut off while it is going well
}

/* ---------- the computer ---------- */
function missionPull(t, p) { // added to what a point is worth to either side
  const m = battle.mission;
  if (!m) return 0;
  const k = POINTS.indexOf(p), play = MISSION_PLAY[m.kind];
  if (play) return play.pull(m, t, k, p);
  if (m.kind === 'convoy') { // the streets just ahead of the convoy
    const lead = missionCars()[0];
    if (!lead || (t && m.state === 'wait')) return 0; // nobody rushes it before it sets off
    const [x, y] = alongPath(m.path, Math.min(m.whole, lead.along + 9)), d = Math.hypot(p.x - x, p.y - y);
    return d < 14 ? MISSION.convoy.pull[t] * (1 - d / 28) : 0;
  }
  return k !== MISSION[m.kind].point ? 0 : m.kind === 'hold' ? (t ? 4 : 5) : p.owner === t ? 3 : 2.5;
}

/* ---------- what the player sees ---------- */
const missionClock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function missionSpot() { // the place that matters now
  const m = battle.mission, play = MISSION_PLAY[m.kind];
  if (play) return play.spot ? play.spot(m) : warFirst(play.marks(m));
  if (m.kind !== 'convoy') return POINTS[MISSION[m.kind].point];
  return missionCars()[0] || { x: m.path.at(-1)[0], y: m.path.at(-1)[1] };
}
function missionNews() { // what is going on, and what to do about it
  const m = battle.mission;
  if (MISSION_PLAY[m.kind]) return MISSION_PLAY[m.kind].news(m);
  if (m.kind === 'bridge') return { go: ['다리를 지키는 중입니다. 버티세요', 'good'], fight: ['교전 중이라 시간이 멈췄습니다', 'bad'], enemy: ['★ 다리의 적을 몰아내고 점령하세요', ''], empty: ['★ 원 안에 분대를 세워 점령하세요', ''] }[m.state] || ['', ''];
  if (m.kind === 'convoy') return { wait: [`출발까지 ${missionClock(MISSION.convoy.wait - battle.time)}. 앞길을 먼저 치우세요`, ''], go: [`${josa(convoyWord(m), '이', '가')} 나아가는 중입니다`, 'good'], alone: [`멈춤: 분대를 ${convoyWord(m)} 옆에 두세요`, 'bad'], barred: ['멈춤: 가까운 적을 몰아내세요', 'bad'] }[m.state] || ['', ''];
  if (m.lost) return [`${missionClock(MISSION.hold.mercy - m.lost)} 안에 섬을 되찾으세요`, 'bad'];
  const next = MISSION_WAVES[m.wave], p = POINTS[MISSION.hold.point], wait = next ? `다음 공격 ${missionClock(next[0] - m.done)}` : '마지막 공격을 막으세요';
  return p.fight ? [`섬에 적이 들어왔습니다. ${wait}`, 'bad'] : p.owner !== 0 ? ['★ 섬에 분대를 세워 되찾으세요', 'bad'] : [`섬을 지키는 중. ${wait}`, 'good'];
}
function missionAmount() { // the figure beside the bar
  const m = battle.mission;
  if (MISSION_PLAY[m.kind]) return MISSION_PLAY[m.kind].amount(m);
  return m.kind === 'bridge' ? `${missionClock(Math.floor(m.done))} / ${missionClock(m.whole)}` : m.kind === 'convoy' ? `${Math.min(100, Math.floor(m.done / m.whole * 100))}%` : '';
}
function showMission() { // in place of the score at the top; called from refreshScore()
  const m = battle.mission, [text, tone] = missionNews(), left = m.kind === 'hold' ? m.whole - m.done : m.left;
  $('missionname').textContent = missionTitle(m); $('missionbar').style.width = clamp(m.done / m.whole, 0, 1) * 100 + '%';
  $('missionamount').textContent = missionAmount();
  $('missionleft').textContent = missionClock(left); $('missionleft').className = ruleOf(m).limit && left < 60 ? 'drop' : '';
  $('missionleft').previousElementSibling.textContent = MISSION_PLAY[m.kind]?.clock || '남은 시간';
  $('now').textContent = text; $('now').className = tone;
}
function missionStory(over) { // for the pause and result screens
  const m = battle.mission, play = MISSION_PLAY[m.kind];
  if (over) return m.why + (over === 'lost' ? ` ${play ? play.report(m) : m.kind === 'convoy' ? `전체 길의 ${missionAmount()}까지 갔습니다.` : m.kind === 'bridge' ? `다리를 지킨 시간은 ${missionAmount()}입니다.` : `버틴 시간은 ${missionClock(Math.min(m.whole, m.done))}입니다.`}` : '');
  return `${missionTitle(m)}: ${m.kind === 'hold' ? '' : `${missionAmount()}, `}${play?.clock || '남은 시간'} ${missionClock(m.kind === 'hold' ? m.whole - m.done : m.left)}. ${missionNews()[0]}.`;
}
function dotRoute(path, from, to, left, top) { // the way still to go
  for (let d = Math.ceil(from / 1.2) * 1.2; d < to - 2.4; d += 1.2) { const [x, y] = alongPath(path, d); groundDot(x, y, YELLOW, left, top); groundDot(x + .16, y + .16, YELLOW, left, top); }
}
function drawMissionGround(left, top) { // the way still to go, and where it ends
  const m = battle.mission, play = m && MISSION_PLAY[m.kind];
  if (play && !battle.over) return play.ground?.(m, left, top);
  if (!m || m.kind !== 'convoy' || battle.over) return;
  const lead = missionCars()[0], from = lead ? lead.along + 3 : 0, [ex, ey] = m.path.at(-1);
  dotRoute(m.path, from, m.whole, left, top);
  for (let a = 0; a < 6.283; a += .05) groundDot(ex + Math.cos(a) * 2.4, ey + Math.sin(a) * 2.4, YELLOW, left, top);
}
function drawMissionSigns(left, top) { // a star over what matters, and a pointer when the place that matters is out of sight
  const m = battle.mission;
  if (!m || battle.over) return;
  const put = (x, y) => star((i, j, edge) => flat(x + i, y + j, 1, 1, edge ? INK : YELLOW));
  const play = MISSION_PLAY[m.kind];
  if (play) {
    play.over?.(m, left, top);
    for (const q of play.marks(m)) {
      if (q.squad) { const [x, y] = badgeAt(q.squad); put(x - left, y - top - 9); continue; }
      const p = project(q.x, q.y, 5.6); put(Math.round(p.sx) - left, Math.round(p.sy) - top - 9); // over its flag
    }
    if (!play.marks(m).length) return;
  }
  if (m.kind === 'convoy') {
    for (const s of missionCars()) { const [x, y] = badgeAt(s); put(x - left, y - top - 9); }
    const [x, y] = m.path.at(-1), p = project(x, y, 3); put(Math.round(p.sx) - left, Math.round(p.sy) - top);
  }
  const at = missionSpot(), p = project(at.x, at.y, 0), sx = p.sx - left, sy = p.sy - top;
  if (sx > 0 && sy > 0 && sx < VW && sy < VH) return;
  const x = Math.round(clamp(sx, 14, VW - 14)), y = Math.round(clamp(sy, 14, VH - 14)), a = Math.atan2(sy - y, sx - x);
  put(x, y);
  for (let r = 9; r < 13; r++) for (let w = r - 13; w <= 13 - r; w++) flat(Math.round(x + Math.cos(a) * r - Math.sin(a) * w), Math.round(y + Math.sin(a) * r + Math.cos(a) * w), 1, 1, INK);
}
function drawMissionMini() { // the same on the small map
  const m = battle.mission, play = m && MISSION_PLAY[m.kind];
  if (!m || (m.kind !== 'convoy' && !play)) return;
  const at = (x, y) => { const p = project(x, y, 0); return [p.sx / MINI | 0, p.sy / MINI | 0]; }, lead = !play && missionCars()[0];
  mctx.fillStyle = '#ffd60a';
  if (play) play.mini?.(m, (x, y) => mctx.fillRect(...at(x, y), 1, 1));
  else for (let d = lead ? lead.along : 0; d < m.whole; d += 1.6) mctx.fillRect(...at(...alongPath(m.path, d)), 1, 1);
  const put = (x, y) => star((i, j, edge) => { mctx.fillStyle = edge ? '#1c1b19' : '#ffd60a'; mctx.fillRect(x + i, y + j, 1, 1); });
  if (play) { if (!battle.over) for (const q of play.marks(m)) put(...at(q.x, q.y)); return; }
  put(...at(...m.path.at(-1)));
  for (const s of missionCars()) { const [x, y] = at(s.x, s.y); mctx.fillStyle = '#1c1b19'; mctx.fillRect(x - 3, y - 3, 7, 7); mctx.fillStyle = '#ffd60a'; mctx.fillRect(x - 2, y - 2, 5, 5); }
}
