// Two missions that can only be fought inside a building (indoor.js), as entries in MISSION_PLAY like those in missions-war.js.
//   hostages   four rooms of the government building with people held in them. Whoever goes in alarms the guards, and from then on the clock runs:
//              the room has to be cleared before they drag the people away. Pinned guards stop the clock, so a charge through the wall is the best way in.
//              Freed people follow the nearest squad to the headquarters; left alone with the enemy they are seized again.
//   sweep      a house of its own (maps-house.js), storey by storey up to the roof. Hardly any supply comes in: it is found in the rooms that are taken and on every new storey.
// The hostages are plain data in m.held and no squads: nobody aims at them, and no other rule has to know them.
'use strict';
Object.assign(MISSION, {
  hostages: {
    limit: 1080, need: 3, held: [[1, 3], [4, 6, 7, 9]], pull: [3.5, .5],
    rooms: [ // where they sit, the room, and the point in it
      { name: '국무회의실', at: [-23, -28], room: [-30, -30, -16.5, -16.5], point: 4 }, { name: '문서보관소', at: [28, 23], room: [16.5, 16.5, 30, 30], point: 6 },
      { name: '외무과', at: [-7.5, -28], room: [-12, -30, 4, -16.5], point: 7 }, { name: '통신실', at: [28, 7.5], room: [16.5, -4, 30, 12], point: 9 },
    ],
    grace: [75, 60, 50, 50], again: 25,  // by level: seconds the guards need to drag them away once alarmed; at least so many when they are seized once more
    free: 2,                         // seconds in a cleared room until they stand up
    follow: 16, seize: 3.5, guard: 8, pace: 2.3, // how far they see a squad to follow; an enemy this close seizes them unless a squad of ours is within `guard`; their walk
    more: [['assault', 26.5, 20, -2.4]], // on the hard level: further guards
    hunt: ['rifle', 'assault'], most: [0, 1, 1, 1], // who comes after them when they are freed, and by level how many of these
  },
  sweep: {
    limit: 1500, start: [240, 40], gift: [[120, 15], [160, 20], [240, 30]], // manpower and fuel at the door and on every further storey
    loot: [50, 8], drip: .9,                       // what lies in every room that is taken, and the little that comes in by itself each second
    mend: .6, climb: 2.5, reach: 2.6,              // share of their health the men get back on the stairs, seconds until all go up, how close to the stairs one squad has to be
    alarm: [35, 24, 14, 14], every: [16, 12, 9, 9],      // by level: seconds after the first contact until the roving guards come, and between two orders to them
  },
});
Object.assign(MISSIONS, {
  hostages: {
    title: '인질 구출', stars: [], tag: '구출', marks: [[-23, -25], [25, 23], [-6, -25], [25, 6]],
    story: '적이 정부청사의 방 네 곳에 사람들을 가둬 두었습니다. 세 무리를 본부까지 데려오면 승리합니다.',
    goals: ['★가 있는 <b>방 네 곳</b>에 인질이 있습니다. 방에 들어서면 적이 알아채고 인질을 <b>끌고 가려</b> 합니다. 막대가 다 줄기 전에 방 안의 적을 모두 몰아내세요', '적이 <b>제압되면</b> 막대가 멈춥니다. 문으로 들어가기보다 <b>폭약</b>으로 벽을 뚫고 기습하는 편이 좋습니다', '풀려난 인질은 가까운 분대를 <b>따라옵니다</b>. 아군 본부까지 데려오세요. 두 무리를 잃거나 <b>18분</b>이 지나면 집니다'],
  },
  sweep: {
    title: '건물 소탕', stars: [], tag: '소탕', marks: [[25.5, 9], [17.5, 17.5], [8.5, 25.5]],
    story: '적이 숨은 별관을 1층부터 옥상까지 소탕하세요. 옥상의 무전탑을 점령하면 승리합니다.',
    goals: ['한 층의 <b>방을 모두 점령</b>하면 계단이 열립니다. 한 분대가 계단에 서면 모두 함께 올라가고, 다시 내려올 수 없습니다', '이 건물에는 <b>보급이 거의 없습니다</b>. 방을 점령하거나 새 층에 오르면 인력과 연료를 얻습니다', '후퇴한 분대는 그 층의 <b>계단</b>에서 쉬며 병사를 보충합니다. 싸움이 시작되면 다른 방의 적도 소리를 듣고 옵니다'],
  },
});
Object.assign(MISSION_FORCES, {
  hostages: [[0, 'assault', -20, 20, -.8], [0, 'mg', -25, 19, -.8],
    [1, 'rifle', -24, -23, .8], [1, 'rifle', 24, 23, -2.4], [1, 'rifle', -5, -22, 1.6], [1, 'rifle', 22, 5, 3.1]],
  sweep: [[0, 'assault', 28, 24.5, -2.4], [0, 'mg', 24.5, 28, -2.4]],
});

/* ---------- the hostages ---------- */
const CIVIL_LOOKS = [
  { coat: [226, 220, 204], legs: [84, 84, 98], helmet: [92, 66, 50], pack: [226, 220, 204], skin: [240, 190, 150], civil: true },   // a clerk in his shirt
  { coat: [112, 74, 92], legs: [70, 60, 72], helmet: [150, 104, 62], pack: [112, 74, 92], skin: [240, 190, 150], civil: true },
  { coat: [96, 112, 132], legs: [66, 70, 82], helmet: [184, 180, 172], pack: [96, 112, 132], skin: [236, 186, 148], civil: true },  // an old official
];
let civilAt = 0; // where they begin in TEAMS, 0 before they are drawn; like the dead (zombielook.js) only when they are needed
function civilFrame(o) {
  if (!civilAt) { civilAt = TEAMS.length; TEAMS.push(...CIVIL_LOOKS); bakeSoldiers(civilAt, pose => pose <= POSE_IDLE || pose === POSE_KNEEL); useTarget(field); }
  return soldierFrames[frameOf(civilAt + o.look, dirOf(o), o.pose)];
}
const insideRoom = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
const heldOpen = m => m.held.filter(g => g.state === 'held' || g.state === 'free');
function groupSpot(g) { let x = 0, y = 0; for (const o of g.men) { x += o.x; y += o.y; } g.x = x / g.men.length; g.y = y / g.men.length; }
const whoIn = g => g.called || `${g.name}의 인질`; // what the news calls them; `called` is for the people of a chapter (missions-saga.js)
function leadPeople(m, g, rule, dt) { // freed: after the nearest squad, and home
  let lead = null, least = rule.follow, foe = null, near = 1e9;
  for (const s of squads) {
    if (!s.men.length || s.state === 'retreat') continue;
    const d = Math.hypot(s.x - g.x, s.y - g.y);
    if (s.team) { if (d < rule.seize && !walled(s.x, s.y, g.x, g.y, true)) foe = s; } else { near = Math.min(near, d); if (d < least + (s.id === g.lead ? 3 : 0)) { least = d; lead = s; } }
  }
  if (foe && near > rule.guard) {
    Object.assign(g, { state: 'held', alarmed: true, clear: 0, left: rule.again, whole: rule.again, room: [g.x - 5, g.y - 5, g.x + 5, g.y + 5], loose: true });
    for (const o of g.men) o.pose = POSE_KNEEL;
    hear('losing'); tell(`${josa(whoIn(g), '이', '가')} 다시 붙잡혔습니다`); return;
  }
  const [hx, hy] = BASES[0], home = Math.hypot(g.x - hx, g.y - hy);
  if (home < 6.5) { g.state = 'home'; m.done++; hear('taken'); tell(`${whoIn(g)} 구출 완료. ${rule.need}무리 가운데 ${m.done}무리`); return; }
  g.lead = lead ? lead.id : null;
  if ((g.look -= dt) <= 0) {
    g.look = .5; g.way = null;
    const goal = home < 11 ? [hx, hy] : lead && (least > 3 || lead.state === 'move') ? [lead.x, lead.y] : null; // the last steps they find alone
    if (goal) g.way = distanceField(...freeNear(...goal), -1);
  }
  g.men.forEach((o, k) => {
    const [dx, dy] = g.way ? downhill(g.way, o.x, o.y) : [0, 0], stop = !g.way || g.way[cellAt(o.x, o.y)] < 18 + k * 9;
    if (stop || (!dx && !dy)) { o.pose = POSE_IDLE; return; }
    const x = o.x + dx * rule.pace * dt, y = o.y + dy * rule.pace * dt;
    if (!nav[cellAt(x, y)]) { o.x = x; o.y = y; }
    o.gait += dt * 1.5; o.pose = Math.floor(o.gait % 1 * WALK); o.yaw += turnBy(o.yaw, Math.atan2(dy, dx)) * Math.min(1, dt * 9);
  });
  groupSpot(g);
}
MISSION_PLAY.hostages = {
  late: '시간 안에 인질을 충분히 구하지 못했습니다.',
  begin(m, rule) {
    m.whole = rule.need;
    if (battle.level >= 2) for (const f of rule.more) missionSquad(1, ...f);
    m.guards = squads.filter(s => s.team && rule.rooms.some(r => insideRoom(r.room, s.x, s.y))); // they stay where they are, whatever the enemy's commander plans
    m.held = rule.rooms.map((r, n) => {
      const g = { name: r.name, room: r.room, point: r.point, state: 'held', alarmed: false, clear: 0, left: rule.grace[battle.level], whole: rule.grace[battle.level], look: 0, way: null, lead: null };
      g.men = [0, 1, 2].map(k => { const [x, y] = freeNear(r.at[0] + [0, 1.3, -1.1][k], r.at[1] + [0, .9, 1.1][k]); return { x, y, yaw: angleTo({ x, y }, POINTS[r.point]), pose: POSE_KNEEL, gait: k * .3, look: (n + k) % CIVIL_LOOKS.length }; });
      groupSpot(g);
      return g;
    });
  },
  step(m, rule, dt, end) {
    for (const g of m.held) {
      if (g.state === 'free') { leadPeople(m, g, rule, dt); continue; }
      if (g.state !== 'held') continue;
      let ours = false, awake = false, foes = 0, hit = false;
      for (const s of squads) {
        if (!s.men.length || s.state === 'retreat' || !s.men.some(o => insideRoom(g.room, o.x, o.y) && !(g.loose && walled(o.x, o.y, g.x, g.y, true)))) continue;
        if (s.team) { foes++; if (mood(s) < 2) awake = true; if (s.hitAgo < 1.5) hit = true; } else ours = true;
      }
      g.pinned = foes > 0 && !awake; g.ours = ours;
      if (ours && !g.alarmed && foes) { g.alarmed = true; hear('alarm'); tell(`${g.name}의 적이 알아챘습니다. 인질을 끌고 가기 전에 몰아내세요`); }
      if (ours && !foes) {
        if ((g.clear += dt) < rule.free) continue;
        g.state = 'free'; g.look = 0; g.loose = false; hear('ready'); tell(`${g.name}의 인질이 풀려났습니다. 본부까지 데려오세요`);
        for (const o of g.men) o.pose = POSE_IDLE;
        if (!g.chased) { g.chased = true; rule.hunt.slice(0, rule.most[battle.level]).forEach((type, k) => raise(1, type, k * 3 - 1.5)); }
        continue;
      }
      g.clear = 0;
      g.runs = g.alarmed && awake && (ours || hit || g.loose);
      if (g.runs && (g.left -= dt) <= 0) { g.state = 'lost'; m.lost++; hear('losing'); tell(`${g.name}의 인질이 끌려갔습니다`); }
    }
    if (m.done >= rule.need) end('won', `인질 ${m.done}무리를 구해 냈습니다.`);
    else if (m.held.length - m.lost < rule.need) end('lost', '인질을 너무 많이 잃었습니다.');
  },
  pull(m, t, k) { const g = m.held.find(q => q.point === k && q.state === 'held' && !q.loose); return g ? MISSION.hostages.pull[t] : 0; },
  marks: m => heldOpen(m).map(g => ({ x: g.x, y: g.y, low: true })),
  news(m) {
    const open = heldOpen(m), hot = open.filter(g => g.state === 'held' && g.alarmed).sort((a, b) => a.left - b.left).find(g => g.runs || g.ours || g.loose), free = open.filter(g => g.state === 'free');
    if (hot) return hot.pinned ? [`${hot.name}의 적이 제압됐습니다. 지금 몰아내세요`, 'good'] : [`${hot.name}: ${missionClock(hot.left)} 안에 방 안의 적을 몰아내세요`, 'bad'];
    if (free.length) return free.some(g => g.lead === null) ? ['풀려난 인질 옆으로 분대를 보내세요. 따라옵니다', 'bad'] : [`인질 ${free.length}무리가 따라옵니다. 본부로 데려오세요`, 'good'];
    return ['★ 방을 골라 벽을 폭파하고 기습하세요', ''];
  },
  amount: m => `구출 ${m.done}/${m.whole}`,
  report: m => `구한 인질은 ${m.done}무리입니다.`,
  ground(m, left, top) {
    if (!civilAt) civilFrame(m.held[0].men[0]); // drawn as the battle begins, not when the first of them comes into sight
    for (const g of heldOpen(m)) for (const o of g.men) {
      if (g.state === 'held' && !shownAt(o.x, o.y)) continue; // what they have not seen yet
      const p = project(o.x, o.y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
      if (sx < -40 || sy < -20 || sx > VW + 40 || sy > VH + 40) continue;
      const f = civilFrame(o); drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
    }
  },
  over(m, left, top) { // how long the guards still need
    for (const g of heldOpen(m)) if (g.state === 'held' && g.alarmed) {
      const p = project(g.x, g.y, 0), x = Math.round(p.sx) - left - 16, y = Math.round(p.sy) - top + 8;
      flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * Math.max(0, g.left) / g.whole), 4, g.pinned ? WHITE : g.runs ? RED : AMBER);
    }
  },
};

/* ---------- the house ---------- */
const sweeping = () => battle.mission?.kind === 'sweep';
const storeyNow = () => sweeping() ? battle.mission.storey || 0 : 0; // not set yet while the first squads are put in their places
const offStorey = p => !!chart.storeys && (p === POINTS[10] || (sweeping() && storeyAt(p.x, p.y) > battle.mission.storey)); // not climbed yet: the player does not see that it is there
function setStorey(k) { // the stairs of this storey are the headquarters
  const s = chart.storeys[k];
  BASES[0] = s.at; chart.front[0] = s.face; Object.assign(POINTS[0], { x: s.at[0], y: s.at[1] });
}
savePart('storey', () => 0, () => { if (chart.storeys) setStorey(storeyNow()); }); // in a loaded match
function fillStorey(m) { // the guards of this storey; they are not there before
  for (const [type, x, y, face, from = 0, rove] of chart.storeys[m.storey].guards) if (battle.level >= from) { const s = missionSquad(1, type, x, y, face); if (rove) m.rove.push(s); }
}
const roomsOf = m => chart.storeys[m.storey].rooms;
function climb(m, rule) { // all together, whoever is still on his way as well
  m.storey++; m.clear = 0; m.wait = 0; m.contact = null; m.rove = []; m.rose = battle.time;
  setStorey(m.storey);
  const { at, face, name } = chart.storeys[m.storey];
  squads = squads.filter(s => !s.team); men = men.filter(o => !o.team); // who was left below is out of the story
  squads.forEach((s, k) => {
    dropDig(s); Object.assign(s, { state: 'hold', target: null, siege: null, plan: null, fear: 0, face, x: at[0], y: at[1], dest: at.slice() });
    for (const o of s.men) { o.x = at[0]; o.y = at[1]; }
  });
  squads.forEach((s, k) => {
    const r = k ? 1.8 + k * .3 : 0, a = face + k * 2.4, slots = chooseSlots(s, at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, face, s.men.length);
    s.men.forEach((o, n) => { [o.x, o.y] = slots[n]; Object.assign(o, { goal: null, field: null, moving: false, yaw: face, target: null, hp: Math.min(o.max, o.hp + o.max * rule.mend) }); });
    s.dest = [slots[0][0], slots[0][1]]; s.x = slots[0][0]; s.y = slots[0][1];
  });
  const [more, fuel] = rule.gift[m.storey - 1];
  stock[0].manpower += more; stock[0].fuel += fuel;
  fillStorey(m); resetFog(); hear('taken');
  tell(`${name}에 올라왔습니다. 인력 ${more}과 연료 ${fuel}이 들어왔습니다`);
  if (typeof focusOn === 'function') focusOn({ x: at[0], y: at[1] });
}
MISSION_PLAY.sweep = {
  late: '시간 안에 건물을 소탕하지 못했습니다.',
  begin(m, rule) {
    Object.assign(m, { storey: 0, whole: 9, past: 0, clear: 0, wait: 0, contact: null, rove: [], looted: [], rose: -9 });
    squads = squads.filter(s => !s.team); men = men.filter(o => !o.team); battle.report = undefined; // the two squads every battle begins with
    [stock[0].manpower, stock[0].fuel] = rule.start; battle.pay = [0, 0]; stock[1].manpower = stock[1].fuel = 0;
    fillStorey(m);
  },
  step(m, rule, dt, end) {
    const rooms = roomsOf(m), own = rooms.filter(k => POINTS[k].owner === 0).length, here = chart.storeys[m.storey];
    m.own = own; m.done = m.past + own;
    stock[0].manpower += rule.drip * dt;
    for (const k of rooms) if (POINTS[k].owner === 0 && !m.looted.includes(k)) { m.looted.push(k); stock[0].manpower += rule.loot[0]; stock[0].fuel += rule.loot[1]; }
    if (own === rooms.length && !here.up) return end('won', '옥상의 무전탑까지 건물 전체를 소탕했습니다.');
    if (!squads.some(s => !s.team && s.men.length) && !queues[0].length && stock[0].manpower < termsOf(0, 'rifle').manpower) return end('lost', '분대를 모두 잃었고 새로 부를 인력도 없습니다.');
    if (own === rooms.length && !m.clear) { m.clear = battle.time; hear('ready'); tell(`${here.name} 소탕 완료. 계단이 열렸습니다`); } // it stays open, whatever happens to the rooms now
    if (m.clear) {
      m.wait = squads.some(s => !s.team && s.state !== 'retreat' && s.men.some(o => Math.hypot(o.x - here.up[0], o.y - here.up[1]) < rule.reach)) ? m.wait + dt : 0;
      if (m.wait >= rule.climb) { m.past += rooms.length; climb(m, rule); return; }
    }
    // the guards who go after a noise
    if (m.contact === null) { if (squads.some(s => s.team && (s.hitAgo < 1 || s.target))) m.contact = battle.time; return; }
    if (battle.time - m.contact < rule.alarm[battle.level] || (m.call = (m.call || 0) - dt) > 0) return;
    m.call = rule.every[battle.level];
    const seenNow = knownFoes(1), taken = rooms.map(k => POINTS[k]).filter(p => p.owner === 0);
    for (const s of m.rove) {
      if (!s.men.length || s.state !== 'hold' || mood(s)) continue;
      const near = list => list.slice().sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0], to = near(seenNow) || near(taken);
      if (to && Math.hypot(to.x - s.x, to.y - s.y) > 4 && !men.some(o => !o.team && Math.hypot(o.x - s.x, o.y - s.y) < 10 && clearShot(s, o))) sendTo(s, ...towards(s, to, 3), angleTo(s, to));
    }
  },
  pull: (m, t, k) => roomsOf(m).includes(k) ? 3 : -1000,
  marks: m => m.clear ? [{ x: chart.storeys[m.storey].up[0], y: chart.storeys[m.storey].up[1], low: true }] : roomsOf(m).filter(k => POINTS[k].owner !== 0).map(k => ({ x: POINTS[k].x, y: POINTS[k].y })),
  news(m) {
    const here = chart.storeys[m.storey], left = roomsOf(m).filter(k => POINTS[k].owner !== 0);
    if (m.clear) return m.wait ? ['계단을 오르는 중입니다', 'good'] : ['★ 계단에 분대를 세우면 모두 함께 올라갑니다', 'good'];
    return here.up ? [`${here.name}: ★ ${left.map(k => POINTS[k].name).join(', ')}${left.length ? '을 점령하세요' : ''}`, ''] : ['옥상: ★ 무전탑을 점령하면 승리합니다', ''];
  },
  amount: m => `${chart.storeys[m.storey].name} ${m.own || 0}/${roomsOf(m).length}`,
  report: m => `${chart.storeys[m.storey].name}까지 올라갔습니다.`,
  ground(m, left, top) {
    const { at, up } = chart.storeys[m.storey];
    for (let a = 0; a < 6.283; a += .09) if ((a / .27 | 0) % 2) groundDot(at[0] + Math.cos(a) * 4, at[1] + Math.sin(a) * 4, FLAG[0], left, top); // where they rest and are made up to strength
    if (m.clear) for (let a = 0; a < 6.283; a += .05) groundDot(up[0] + Math.cos(a) * 2.2, up[1] + Math.sin(a) * 2.2, a / 6.283 < m.wait / MISSION.sweep.climb ? WHITE : YELLOW, left, top);
  },
  mini(m) { // the storeys above are not on the small map yet
    mctx.save(); mctx.globalCompositeOperation = 'destination-out';
    for (let k = m.storey + 1; k < chart.storeys.length; k++) {
      const [x0, y0, x1, y1] = chart.storeys[k].box, at = (x, y, z) => { const p = project(x, y, z); return [p.sx / MINI, p.sy / MINI]; };
      mctx.beginPath(); [[x0 - 2, y1 + 2, 0], [x0 - 2, y1 + 2, 5], [x0 - 2, y0 - 2, 5], [x1 + 2, y0 - 2, 5], [x1 + 2, y0 - 2, 0], [x1 + 2, y1 + 2, 0]].forEach((p, n) => mctx[n ? 'lineTo' : 'moveTo'](...at(...p))); mctx.fill();
    }
    mctx.restore();
  },
};
function leadHome(m) { // the computer in the player's place: one squad brings each freed group home
  for (const g of m.held) if (g.state === 'free') {
    const s = squads.filter(s => !s.team && s.men.length && s.state !== 'retreat').sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0], d = s ? Math.hypot(s.x - g.x, s.y - g.y) : 0;
    if (s && !s.target && (g.sent = (g.sent || 0) - 1 / 30) <= 0) { g.sent = 1; const [x, y] = d > 7 ? [g.x, g.y] : towards(s, { x: BASES[0][0], y: BASES[0][1] }, Math.max(0, Math.hypot(BASES[0][0] - s.x, BASES[0][1] - s.y) - 6)); sendTo(s, x, y, s.face); }
  }
}
{
  const lay = layDoors, plan = think, slots = chooseSlots, order = orderMove, fog = drawFog, rings = drawBaseRings, signs = drawBaseSigns, terms = whyNot;
  layDoors = () => { if (chart.storeys) setStorey(storeyNow()); lay(); };           // at the start of a battle
  think = (t, dt) => { // the guards have no commander; the computer in the player's place has to find the stairs
    if (battle.mission?.kind === 'hostages') {
      if (!t) { leadHome(battle.mission); return plan(t, dt); }
      const stay = battle.mission.guards.filter(s => s.men.length); // the plan passes over whoever belongs to a convoy
      for (const s of stay) s.convoy = true;
      plan(t, dt);
      for (const s of stay) delete s.convoy;
      return;
    }
    if (!sweeping()) return plan(t, dt);
    const m = battle.mission;
    if (t) return;
    if (m.clear && battle.time - m.clear > 15) {
      const [x, y] = chart.storeys[m.storey].up, s = squads.filter(s => !s.team && s.state !== 'retreat').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (s && !m.wait && s.state === 'hold') sendTo(s, x, y, s.face);
    }
    plan(t, dt);
  };
  chooseSlots = (s, x, y, face, count) => { // never on another storey
    if (chart.storeys && sweeping()) { const [x0, y0, x1, y1] = chart.storeys[storeyNow()].box; x = clamp(x, x0 + 1, x1 - 1); y = clamp(y, y0 + 1, y1 - 1); }
    return slots(s, x, y, face, count);
  };
  orderMove = (s, x, y, face) => {
    if (chart.storeys && sweeping()) { const [x0, y0, x1, y1] = chart.storeys[storeyNow()].box; if (x < x0 || y < y0 || x > x1 || y > y1) { if (s.team === me) tell(battle.mission.clear ? '계단에 분대를 세우면 다음 층으로 올라갑니다' : '지금 있는 층에서만 움직일 수 있습니다'); return false; } }
    return order(s, x, y, face);
  };
  whyNot = (t, type) => { const why = terms(t, type); return why && sweeping() && !t && (stock[0].manpower < termsOf(0, type).manpower || stock[0].fuel < termsOf(0, type).fuel) && !tooBig(type) ? '모자랍니다. 방을 점령하거나 다음 층에 오르면 들어옵니다' : why; };
  drawBaseRings = (left, top) => { if (!chart.storeys) rings(left, top); };
  drawBaseSigns = (left, top) => { if (!chart.storeys) signs(left, top); };
  drawFog = (left, top) => { fog(left, top); if (chart.storeys && sweeping()) hideStoreys(left, top); };
}
addEventListener('mapchange', () => { if (chart.storeys) borders.length = 0; }); // no lines between the sectors of different storeys
function hideStoreys(left, top) { // blank paper where nobody has been yet, and the new storey appears out of it
  const m = battle.mission, fresh = clamp((battle.time - m.rose) / .7, 0, 1), near = COS / R2, wide = 1 / S / R2;
  if (m.storey === chart.storeys.length - 1 && fresh === 1) return;
  for (let iy = 0, i = 0; iy < VH; iy++) {
    const a = (iy + top + .5 - MAP_OY) / S * SIN / R2;
    for (let ix = 0; ix < VW; ix++, i++) {
      if (vz[i] < -1e8) continue;
      const v = a + vz[i] * near, u = (ix + left + .5 - MAP_OX) * wide, k = storeyAt(v + u, v - u); // the spot on the ground this pixel stands on, as in drawFog()
      if (k > m.storey || (k === m.storey && fresh < 1 && bayerAt(ix + left, iy + top) > fresh)) { view[i] = 0xffffffff; vz[i] = -1e9; }
    }
  }
}
