// Missions on the five newer maps: stop the supply trucks, bring back the cut-off squads, blow up the depots, break through the trenches, beat the tanks.
// Each is an entry in MISSION_PLAY (missions.js), so missions.js knows none of them by name:
//   begin(m, rule)          right after the squads are placed; m is battle.mission, rule its numbers in MISSION
//   step(m, rule, dt, end)  every step; end('won' or 'lost', why) finishes the battle. The clock itself runs in stepMission() when the rule has a limit
//   pull(m, t, k, p)        what a point is worth to side t beyond the usual
//   marks(m)                the places that matter now, [{ x, y, squad? }]: stars on the field and the small map, and a pointer when the first is out of sight
//   news, amount, report    the line under the bar, the figure beside it, and the sentence after a defeat
//   ground(m, left, top)    optional, what lies on the ground
// Everything in m is plain data or a squad, so a saved match keeps it.
'use strict';
Object.assign(MISSION, {
  raid: { route: [[2, 30], [3, 17], [8, 3], [16, -5], [25, -4]], trucks: [70, 145, 220, 290, 360, 430], need: 4, slip: 3, speed: [.95, .95, 1.15, 1.15], block: 4.5, shield: 2.2, held: [[], [7, 8, 9]], pull: [4, 1.5] },
  // trucks: when each sets off; speed: by level; need: how many must be destroyed; slip: how many getting through loses it; block: they stop for men this close ahead; shield: times the damage they take
  rescue: { limit: 720, spots: [['rifle', 9, -23], ['rifle', -6, -23], ['assault', -13, -13], ['rifle', -22, -3]], need: 3, reach: 6, foe: 9, aid: 10, hunt: ['assault', 'rifle', 'assault', 'mg'], most: [0, 3, 4, 4], shield: .03, held: [[2], [4, 7, 8, 9]], pull: [3, .5] },
  // reach: how close help must come; aid: seconds it takes to get them on their feet, with no enemy closer than foe; hunt: who sets out after them each time, and by level how many of these
  sabotage: { limit: 840, points: [7, 8, 9], fuse: 15, held: [[1, 2, 3], [7, 8, 9]], pull: [2.5, .5] },          // fuse: seconds a squad needs at a depot, in all
  breach: { limit: 330, points: [5, 8, 9], keep: 20, more: 240, held: [[2], [5, 7, 8, 9]], pull: [4, 2.5] }, // keep: seconds to hold each line; more: seconds gained by it
  armour: { limit: 780, need: 5, help: 2, every: [120, 80, 50, 50], most: [2, 2, 3, 3], held: [[], []] },           // every: by level, seconds between enemy tanks sent from the rear, while fewer than `most` are on the field; help: a tank of our own comes for every so many destroyed
});
Object.assign(MISSIONS, {
  raid: {
    title: '수송대 차단', stars: [], tag: '차단', marks: [[2, 27], [25, -4]],
    story: '적 수송차 여섯 대가 차례로 사막을 가로지릅니다. 네 대를 부수면 승리합니다.',
    goals: ['수송차는 노란 점선을 따라 <b>적 본부</b>로 갑니다. 안개 속에서도 위치가 ★로 보입니다', '길 위에 분대를 세우면 수송차가 <b>멈춥니다</b>. 소총도 통하지만 로켓조와 대전차포가 훨씬 빠릅니다', '여섯 대 가운데 <b>네 대</b>를 부수면 이기고, <b>세 대</b>가 빠져나가면 집니다'],
  },
  rescue: {
    title: '낙오병 구출', stars: [], tag: '구출', marks: [[9, -23], [-6, -23], [-13, -13], [-22, -3]],
    story: '산울타리 너머에 아군 네 분대가 고립됐습니다. 세 분대를 본부까지 데려오면 승리합니다.',
    goals: ['★가 있는 곳에 낙오한 분대가 숨어 있습니다. 아군 분대가 <b>옆에 10초</b> 머무르면 합류합니다. 가까운 적을 먼저 몰아내세요', '합류한 분대에 이동 명령을 내려 <b>아군 본부</b>까지 데려오세요. 지쳐서 후퇴는 못 하고, 보통 난이도부터는 적이 뒤쫓아 옵니다', '<b>12분</b> 안에 <b>세 분대</b>가 돌아오면 이깁니다. 두 분대를 잃으면 집니다'],
  },
  sabotage: {
    title: '창고 폭파', stars: [], tag: '폭파', marks: [[18.4, -20.6], [16.4, -3.4], [18.4, 21]],
    story: '운하 건너편에 적 창고가 세 곳 있습니다. 모두 폭파하면 승리합니다.',
    goals: ['★가 있는 <b>창고 세 곳</b>에 분대를 보내세요. 순서는 상관없습니다', '원 안에 분대가 <b>15초</b> 머무르면 창고가 터집니다. 원 안에 적이 있으면 멈추지만, 채운 만큼은 남습니다', '창고가 터질 때마다 적의 연료가 사라집니다. <b>14분</b> 안에 모두 폭파하세요'],
  },
  breach: {
    title: '참호 돌파', stars: [], tag: '돌파', marks: [[0, 0], [14.6, -3.2], [15, 21.4]],
    story: '적 참호선을 차례로 뚫고 들어가 뒤쪽의 포대를 빼앗으면 승리합니다.',
    goals: ['<b>큰 폭파 구덩이</b>, <b>적 보급 참호</b>, <b>적 포대</b>를 차례로 점령하세요. 지금 갈 곳에 ★가 뜹니다', '점령한 채 <b>20초</b>를 지키면 돌파에 성공합니다. 그 뒤에는 다시 빼앗겨도 괜찮습니다', '시간은 5분 30초뿐이지만, 한 곳을 돌파할 때마다 <b>4분</b>이 늘고 지원 분대가 옵니다'],
  },
  armour: {
    title: '전차전', stars: [], tag: '전차전', marks: [[8, 8], [-8, -8]],
    story: '숨을 곳 없는 벌판에서 적 전차가 계속 몰려옵니다. 다섯 대를 부수면 승리합니다.',
    goals: ['<b>13분</b> 안에 적 전차 <b>다섯 대</b>를 부수세요. 두 대를 부술 때마다 아군 전차가 한 대 옵니다', '전차는 앞이 단단하고 옆과 뒤가 약합니다. 한 대가 맞서는 동안 다른 한 대를 <b>옆</b>으로 보내세요', '대전차포와 로켓조가 부순 전차도 포함됩니다. 눈에 보이는 적 전차에는 ★가 뜹니다'],
  },
});
Object.assign(MISSION_FORCES, {
  raid: [[0, 'rocket', -20, 6, 0], [1, 'mg', 9, 1, Math.PI], [1, 'rifle', 4, 15, Math.PI]],
  rescue: [[0, 'assault', 17, 19, -2.3], [0, 'mg', 19, 17, -2.3], [1, 'rifle', -5, -18, .8], [1, 'mg', -9, -20, .8], [1, 'mg', -9, -10, .8], [1, 'rifle', -14, -8, .8], [1, 'rifle', -18, 1, .8], [1, 'mg', -20, 3, .8]],
  sabotage: [[0, 'assault', -23, 2, 0], [0, 'mg', -24, -3, 0], [0, 'rifle', -22, -6, 0], [1, 'rifle', 16, -19, Math.PI], [1, 'mg', 15, -2.4, Math.PI], [1, 'rifle', 16, 19.5, Math.PI]],
  breach: [[0, 'assault', -24, 4, 0], [0, 'mg', -24, -4, 0], [0, 'mortar', -25, -1, 0], [1, 'rifle', 3, .5, Math.PI], [1, 'mg', 11, -1.4, Math.PI], [1, 'rifle', 15, 18, Math.PI]],
  armour: [[0, 'at', 18, 18, -2.36], [0, 'rocket', 15, 15, -2.36], [0, 'tank', 17, 13, -2.36], [0, 'tank', 13, 17, -2.36], [1, 'tank', -17, -13, .78], [1, 'tank', -13, -17, .78]],
});
const warNear = (x, y, r, test) => men.some(o => test(o) && o.squad.state !== 'retreat' && Math.hypot(o.x - x, o.y - y) < r);
const warOwn = o => !o.team && !o.squad.convoy, warFoe = o => o.team === 1;
const warFirst = list => list[0] || { x: POINTS[5].x, y: POINTS[5].y };

/* ---------- the supply trucks ---------- */
MISSION_PLAY.raid = {
  clock: '다음 차', // in place of the time left
  begin(m, rule) { m.path = convoyPath(rule.route); m.length = m.path.at(-1)[2]; m.trucks = []; m.sent = 0; m.slipped = 0; m.whole = rule.need; },
  step(m, rule, dt, end) {
    if (m.sent < rule.trucks.length && battle.time >= rule.trucks[m.sent]) {
      const [x, y, , face] = alongPath(m.path, 0), s = addSquad(1, 'carrier', `적 수송차 ${m.sent + 1}`, x, y, face);
      s.convoy = true; s.along = 0; s.shield = rule.shield; s.met = true; Object.assign(s.men[0], { x, y, yaw: face, turret: face, shot: 1e9, scan: 1e9 }); // no gunner on board
      m.trucks.push(s); m.sent++; hear('alarm'); tell(`${m.sent}번째 수송차가 출발했습니다`);
    }
    for (const s of m.trucks) {
      const car = s.men[0];
      if (!car) { m.done++; s.counted = true; tell(`수송차를 부쉈습니다. ${rule.need}대 가운데 ${m.done}대`); continue; }
      const [ax, ay] = alongPath(m.path, Math.min(m.length, s.along + 2.5));
      s.barred = warNear(ax, ay, rule.block, warOwn) || m.trucks.some(o => o !== s && o.men.length && o.along > s.along && o.along - s.along < 6);
      const to = s.barred ? s.along : Math.min(m.length, s.along + rule.speed[battle.level] * dt);
      car.rolled += to - s.along; s.along = to;
      const [x, y, , face] = alongPath(m.path, to);
      car.x = x; car.y = y; s.x = x; s.y = y; s.dest = [x, y]; s.face = face; car.yaw += clamp(turnBy(car.yaw, face), -dt * 1.5, dt * 1.5); car.turret = car.yaw;
      if (!s.barred) flatten(car);
      if (to >= m.length - .1) { s.counted = true; men.splice(men.indexOf(car), 1); s.men = []; s.state = 'gone'; m.slipped++; hear('losing'); tell(`수송차가 빠져나갔습니다. ${rule.slip}대 가운데 ${m.slipped}대`); }
    }
    m.trucks = m.trucks.filter(s => !s.counted);
    m.left = m.sent < rule.trucks.length ? Math.max(0, rule.trucks[m.sent] - battle.time) : 0;
    if (m.done >= rule.need) end('won', `적 수송차 ${m.done}대를 부쉈습니다.`);
    else if (m.slipped >= rule.slip) end('lost', `적 수송차 ${m.slipped}대가 빠져나갔습니다.`);
  },
  pull(m, t, k, p) { // the ground just ahead of the first truck, or where the next will come by
    const s = m.trucks[0], [x, y] = alongPath(m.path, s ? Math.min(m.length, s.along + 7) : m.length * .45), d = Math.hypot(p.x - x, p.y - y);
    return d < 16 ? MISSION.raid.pull[t] * (1 - d / 32) : 0;
  },
  marks: m => m.trucks.length ? m.trucks.map(s => ({ x: s.x, y: s.y, squad: s })) : [],
  spot: m => { const [x, y] = alongPath(m.path, m.trucks[0] ? m.trucks[0].along : m.length * .45); return { x, y }; },
  news(m) {
    const [text, tone] = !m.trucks.length ? ['점선 길목에 분대를 먼저 세우세요', ''] : m.trucks.some(s => s.barred) ? ['수송차가 막혀 멈췄습니다. 지금 부수세요', 'good'] : ['★ 수송차의 길을 막고 부수세요', 'bad'];
    return [`${text}. 놓침 ${m.slipped}/${MISSION.raid.slip}`, tone];
  },
  amount: m => `파괴 ${m.done}/${m.whole}`,
  report: m => `부순 수송차는 ${m.done}대입니다.`,
  ground(m, left, top) { dotRoute(m.path, m.trucks.length ? Math.min(...m.trucks.map(s => s.along)) + 2 : 0, m.length, left, top); },
  mini(m, dotAt) { for (let d = 0; d < m.length; d += 1.6) dotAt(...alongPath(m.path, d)); },
};

/* ---------- the cut-off squads ---------- */
MISSION_PLAY.rescue = {
  late: '시간 안에 세 분대를 데려오지 못했습니다.',
  begin(m, rule) {
    m.whole = rule.need; m.found = [];
    m.cut = rule.spots.map(([type, x, y], k) => {
      const s = addSquad(0, type, `낙오 분대 ${k + 1}`, ...freeNear(x, y), chart.front[1]);
      s.convoy = true; s.shield = rule.shield; s.weary = true; s.aid = 0; // nobody commands them yet, and they lie low
      return s;
    });
  },
  step(m, rule, dt, end) {
    m.state = '';
    for (const s of m.cut) if (s.convoy && s.men.length && warNear(s.x, s.y, rule.reach, warOwn)) {
      if (warNear(s.x, s.y, rule.foe, o => o.team === 1 && spotted(o.squad, 0))) { m.state = m.state || 'fight'; continue; }
      m.state = 'aid'; m.aid = rule.aid - s.aid;
      if ((s.aid += dt) < rule.aid) continue;
      m.state = ''; rule.hunt.slice(0, rule.most[battle.level]).forEach((type, k) => raise(1, type, k * 3 - 1.5));
      s.convoy = false; s.shield = 1; s.fear = 0;
      for (let k = firstSlot(0); !s.slot; k++) if (!squads.some(o => o !== s && !o.team && o.men.length && o.slot === k)) s.slot = k;
      hear('ready'); tell(`${s.name} 합류. ${rule.most[battle.level] ? '적이 뒤쫓습니다. ' : ''}본부까지 데려오세요`);
    }
    for (const s of m.cut) if (!s.convoy && s.men.length && !m.found.includes(s.id) && atBase(s)) { m.found.push(s.id); s.weary = false; hear('taken'); tell(`${s.name} 구출 완료`); }
    for (const s of m.cut) if (!s.men.length && !s.counted) { s.counted = true; if (!m.found.includes(s.id)) { hear('losing'); m.lost++; } }
    m.done = m.found.length;
    if (m.done >= rule.need) end('won', '고립된 아군을 구해 냈습니다.');
    else if (m.cut.length - m.lost < rule.need) end('lost', '낙오한 분대를 너무 많이 잃었습니다.');
  },
  open: m => m.cut.filter(s => s.men.length && !m.found.includes(s.id)),
  pull(m, t, k, p) { return MISSION_PLAY.rescue.open(m).some(s => s.convoy && Math.hypot(s.x - p.x, s.y - p.y) < 6) ? MISSION.rescue.pull[t] : 0; },
  marks: m => MISSION_PLAY.rescue.open(m).map(s => ({ x: s.x, y: s.y, squad: s })),
  news(m) {
    const open = MISSION_PLAY.rescue.open(m), joined = open.filter(s => !s.convoy).length;
    if (m.state) return m.state === 'aid' ? [`낙오 분대를 돌보는 중. 합류까지 ${missionClock(m.aid)}`, 'good'] : ['낙오 분대 가까이에 적이 있습니다. 먼저 몰아내세요', 'bad'];
    return joined ? [`합류한 ${joined}개 분대를 아군 본부로 데려오세요`, 'good'] : ['★ 낙오한 분대 옆으로 아군 분대를 보내세요', ''];
  },
  amount: m => `구출 ${m.done}/${m.whole}`,
  report: m => `구출한 분대는 ${m.done}개입니다.`,
  ground(m, left, top) {
    for (const s of MISSION_PLAY.rescue.open(m)) if (s.convoy) for (let a = 0; a < 6.283; a += .05) if ((a / .2 | 0) % 2) groundDot(s.x + Math.cos(a) * MISSION.rescue.reach, s.y + Math.sin(a) * MISSION.rescue.reach, YELLOW, left, top);
  },
};

/* ---------- the depots ---------- */
const depotArt = [];
function bakeDepots() { // crates and drums, whole and burnt out
  for (const burnt of [0, 1]) {
    newTarget(90, 70, 45, 48); clearTarget();
    const wood = burnt ? [70, 60, 56] : [182, 138, 88], drum = burnt ? [84, 70, 66] : [176, 74, 52], lid = burnt ? [60, 54, 54] : [214, 112, 78];
    const box = (x, y, z, h) => slab(0, x - .75, x + .75, y - .65, y + .65, z, z + h, wood, 0, (a, q) => (Math.floor(q * 4) % 3 ? 0 : -1));
    box(-1.5, -.9, 0, burnt ? .5 : 1.15); box(.2, -1, 0, burnt ? .35 : 1.15); if (!burnt) box(-.7, -.95, 1.15, 1.05);
    for (const [x, y] of [[-1.6, .8], [-.7, 1], [.2, .8], [1.5, .1], [1.6, -.8]]) { const h = burnt ? .5 : 1.15; capsule([x, y, .1], [x, y, h - .1], .4, .4, () => drum, 'solid'); capsule([x, y, h - .1], [x, y, h], .32, .3, () => lid, 'solid'); }
    depotArt[burnt] = cut(outline);
  }
  useTarget(field);
}
const depotSpot = k => [POINTS[k].x + .4, POINTS[k].y - 2.6]; // behind the flag, inside its ring
MISSION_PLAY.sabotage = {
  late: '시간 안에 창고를 모두 폭파하지 못했습니다.',
  begin(m, rule) { m.whole = rule.points.length; m.depots = rule.points.map(k => ({ k, set: 0, at: null, state: '' })); },
  step(m, rule, dt, end) {
    m.state = '';
    for (const d of m.depots) {
      if (d.at !== null) continue;
      const p = POINTS[d.k], ours = warNear(p.x, p.y, MATCH.radius, warOwn), foe = warNear(p.x, p.y, MATCH.radius, warFoe);
      d.state = ours ? foe ? 'fight' : 'go' : '';
      if (d.state !== 'go') continue;
      if (!d.set) tell(`${p.name}에 폭약을 설치합니다`);
      m.state = 'go';
      if ((d.set += dt) < rule.fuse) continue;
      const [x, y] = depotSpot(d.k);
      d.at = battle.time; d.state = ''; m.done++; stock[1].fuel = 0;
      for (let k = 0; k < 6; k++) blasts.push({ x: x + Math.cos(k * 1.1) * k * .4, y: y + Math.sin(k * 1.1) * k * .4, age: -k * .12, seed: k * 13 + 5, size: 1.8, high: k * .4 });
      scorch(x, y); hear('blast', x, y, { loud: 1.4 }); hear('stone', x, y, { late: .3 }); tell(`${p.name} 폭파. 적의 연료가 사라졌습니다`);
    }
    if (m.done >= m.whole) end('won', '적 창고 세 곳을 모두 폭파했습니다.');
  },
  pull(m, t, k, p) { const d = m.depots.find(q => q.k === k); return !d ? 0 : d.at !== null ? (t ? 0 : -3) : t ? MISSION.sabotage.pull[1] : d.set ? 4 : p.links.some(n => POINTS[n].owner === 0) ? MISSION.sabotage.pull[0] : -1; },
  marks: m => m.depots.filter(d => d.at === null).map(d => ({ x: POINTS[d.k].x, y: POINTS[d.k].y })),
  news(m) {
    const now = m.depots.find(d => d.state === 'go') || m.depots.find(d => d.state === 'fight');
    return !now ? ['★ 창고 원 안에 분대를 세우세요', ''] : now.state === 'fight' ? ['원 안에 적이 있어 폭약을 설치하지 못합니다', 'bad'] : [`${POINTS[now.k].name} 폭파까지 ${missionClock(MISSION.sabotage.fuse - now.set)}`, 'good'];
  },
  amount: m => `폭파 ${m.done}/${m.whole}`,
  report: m => `폭파한 창고는 ${m.done}곳입니다.`,
  ground(m, left, top) {
    if (!depotArt.length) bakeDepots();
    for (const d of m.depots) {
      const [x, y] = depotSpot(d.k), p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
      if (sx < -50 || sy < -30 || sx > VW + 50 || sy > VH + 60) continue;
      const f = depotArt[d.at === null ? 0 : 1];
      drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
      if (d.at !== null) smoke({ x, y, at: d.at }, left, top);
    }
  },
  over(m, left, top) { // how far the charge is, above everything
    for (const d of m.depots) if (d.at === null && d.set) {
      const p = project(POINTS[d.k].x, POINTS[d.k].y, 0), x = Math.round(p.sx) - left - 20, y = Math.round(p.sy) - top + 26;
      flat(x - 1, y - 1, 42, 7, INK); flat(x, y, Math.ceil(40 * d.set / MISSION.sabotage.fuse), 5, d.state === 'fight' ? RED : YELLOW);
    }
  },
};

/* ---------- the trench lines ---------- */
MISSION_PLAY.breach = {
  late: '시간 안에 적의 방어선을 뚫지 못했습니다.',
  begin(m, rule) { m.whole = rule.points.length; m.line = 0; m.kept = 0; },
  step(m, rule, dt, end) {
    const p = POINTS[rule.points[m.line]];
    m.state = p.fight ? 'fight' : p.owner === 0 ? 'go' : 'enemy';
    if (m.state === 'go' && (m.kept += dt) >= rule.keep) {
      m.line++; m.kept = 0;
      if (m.line === m.whole) { m.done = m.whole; return end('won', '적의 방어선을 모두 뚫었습니다.'); }
      m.left += rule.more; m.warned = 0; m.state = '';
      const s = raise(0, m.line === 1 ? 'assault' : 'rifle'); // help from the rear for whoever keeps going
      hear('taken'); tell(`${p.name} 돌파. ${s.name}이 합류했고 시간이 4분 늘었습니다`);
    }
    m.done = m.line + m.kept / rule.keep;
  },
  pull(m, t, k) { return k === MISSION.breach.points[m.line] ? MISSION.breach.pull[t] : 0; },
  marks: m => { const p = POINTS[MISSION.breach.points[m.line]]; return p ? [{ x: p.x, y: p.y }] : []; },
  news(m) {
    const name = POINTS[MISSION.breach.points[Math.min(m.line, m.whole - 1)]].name;
    return m.state === 'go' ? [`${name} 돌파까지 ${missionClock(MISSION.breach.keep - m.kept)}. 버티세요`, 'good'] : m.state === 'fight' ? ['교전 중이라 시간이 멈췄습니다', 'bad'] : [`★ ${josa(name, '을', '를')} 점령하세요`, ''];
  },
  amount: m => `돌파 ${m.line}/${m.whole}`,
  report: m => `돌파한 곳은 ${m.line}곳입니다.`,
};

/* ---------- the tanks ---------- */
MISSION_PLAY.armour = {
  late: '시간 안에 적 전차를 충분히 부수지 못했습니다.',
  begin(m, rule) { m.whole = rule.need; m.prey = []; m.next = rule.every[battle.level]; },
  step(m, rule, dt, end) {
    for (const s of squads) if (s.team === 1 && isTank(s) && !m.prey.includes(s)) m.prey.push(s);
    if (m.prey.filter(s => s.men.length).length >= rule.most[battle.level]) m.next = Math.max(m.next, 20); // the next is not on top of them the moment one is gone
    else if ((m.next -= dt) <= 0) { m.next = rule.every[battle.level]; m.prey.push(raise(1, 'tank')); hear('alarm'); tell('적 전차가 한 대 더 출발했습니다'); }
    const gone = m.prey.filter(s => !s.men.length);
    if (gone.length) { m.prey = m.prey.filter(s => s.men.length); for (const s of gone) if (++m.done % rule.help === 0 && m.done < rule.need) raise(0, 'tank'); hear('taken'); tell(`적 전차 파괴. ${rule.need}대 가운데 ${Math.min(rule.need, m.done)}대`); }
    if (m.done >= rule.need) end('won', `적 전차 ${m.done}대를 부쉈습니다.`);
  },
  pull: () => 0,
  marks: m => m.prey.filter(s => s.men.length && shown(s)).map(s => ({ x: s.x, y: s.y, squad: s })),
  news(m) {
    const seen = MISSION_PLAY.armour.marks(m).length;
    return [seen ? `적 전차 ${seen}대가 보입니다. 옆이나 뒤를 노리세요` : '적 전차를 찾으세요', seen ? 'bad' : ''];
  },
  amount: m => `파괴 ${m.done}/${m.whole}`,
  report: m => `부순 적 전차는 ${m.done}대입니다.`,
};
