// A mission that begins in the air: paratroopers come down behind the enemy, blow up his flak guns, and every gun that falls opens the sky for the next squad.
// The rules of the drop are in paratroop.js; what a mission is made of is explained at the top of missions-war.js. Everything in m is plain data, so a save keeps it.
'use strict';
MISSION.jump = {
  limit: 720, guns: [7, 8, 9], fuse: 35, wake: 14, more: 6,      // points the guns stand at; seconds a squad needs at one, in all; when the guns begin to fire; seconds until the squad sent for a fallen gun lands
  drops: [[25, -27, 7, 4], [25, 5, 8, 5.5], [24, 27, 9, 7]],     // x, y, the point it is meant for, seconds to the landing
  hunt: [0, 0, 0, 0], call: 45,                                  // by level, squads that set out from the enemy headquarters at once; when the first drop can be called
  held: [[2], [7, 8, 9]], pull: [3, .8],
};
MISSIONS.jump = {
  title: '강하 작전', stars: [], tag: '강하', marks: [[17, -21], [15, -7], [17, 20]],
  story: '공수부대가 강 건너 적 뒤쪽에 내립니다. 대공포 세 문을 모두 부수면 승리합니다.',
  goals: ['전투가 시작되면 세 분대가 <b>적 뒤쪽</b>에 낙하산으로 내립니다. ★가 있는 곳에 대공포가 있습니다', '대공포 원 안에 분대가 <b>35초</b> 머무르면 부서집니다. 원 안에 적이 있으면 멈춥니다', '한 문을 부술 때마다 공수부대가 더 내리고, 그곳에서 <b>병사를 보충할</b> 수 있습니다. 남은 대공포 근처에 부른 공수부대는 내려오다 많이 맞습니다', '<b>12분</b> 안에 세 문을 모두 부수세요'],
};
MISSION_FORCES.jump = [[0, 'mg', -15, 9, 0], [1, 'rifle', 15, -23, Math.PI], [1, 'mg', 18, -19, 0], [1, 'rifle', 12, -5, Math.PI], [1, 'mg', 17, -5, 0], [1, 'rifle', 18, -10, 0], [1, 'rifle', 15, 22, Math.PI], [1, 'mg', 18, 18, 0]];
const jumpGun = k => [POINTS[k].x + .4, POINTS[k].y - 2.6]; // behind the flag, inside its ring
MISSION_PLAY.jump = {
  late: '시간 안에 대공포를 모두 부수지 못했습니다.',
  begin(m, rule) {
    m.whole = rule.guns.length; m.guns = rule.guns.map(k => ({ k, set: 0, at: null, state: '' }));
    battle.jumps = [true, false]; support().ready.para[0] = rule.call;
    for (const [x, y, plan, left] of rule.drops) jumpIn(0, ...freeNear(x, y), { yaw: Math.PI / 2, left, plan });
    for (let k = 0; k < rule.hunt[battle.level]; k++) raise(1, k ? 'assault' : 'rifle', k * 3 - 1.5);
    tell('공수부대가 적 뒤쪽에 내립니다');
  },
  step(m, rule, dt, end) {
    if (!battle.flaks && battle.time >= rule.wake) { battle.flaks = m.guns.filter(g => g.at === null).map(g => { const [x, y] = jumpGun(g.k); return { x, y, team: 1, k: g.k }; }); tell('적 대공포가 깨어났습니다'); } // the first drop came as a surprise
    m.state = '';
    for (const g of m.guns) {
      if (g.at !== null) continue;
      const p = POINTS[g.k], ours = warNear(p.x, p.y, MATCH.radius, warOwn), foe = warNear(p.x, p.y, MATCH.radius, warFoe);
      g.state = ours ? foe ? 'fight' : 'go' : '';
      if (g.state !== 'go') continue;
      if (!g.set) tell(`${p.name}의 대공포에 폭약을 설치합니다`);
      m.state = 'go';
      if ((g.set += dt) < rule.fuse) continue;
      const [x, y] = jumpGun(g.k);
      g.at = battle.time; g.state = ''; m.done++; if (battle.flaks) battle.flaks = battle.flaks.filter(f => f.k !== g.k);
      for (let k = 0; k < 4; k++) blasts.push({ x: x + Math.cos(k * 1.6) * k * .4, y: y + Math.sin(k * 1.6) * k * .4, age: -k * .14, seed: k * 13 + 5, size: 1.5, high: k * .5 });
      scorch(x, y); hear('blast', x, y, { loud: 1.3 }); hear('stone', x, y, { late: .3 });
      if (m.done < m.whole) { jumpIn(0, ...freeNear(p.x + 2.5, p.y + 2), { yaw: Math.PI / 2, left: rule.more, plan: m.guns.find(o => o.at === null).k }); tell(`${p.name}의 대공포를 부쉈습니다. 하늘길이 열려 공수부대가 더 내립니다`); }
    }
    if (m.done >= m.whole) end('won', '적 대공포 세 문을 모두 부쉈습니다.');
  },
  pull(m, t, k) { const g = m.guns.find(q => q.k === k); return !g ? 0 : g.at !== null ? (t ? .5 : -2) : MISSION.jump.pull[t]; },
  marks: m => m.guns.filter(g => g.at === null).map(g => ({ x: POINTS[g.k].x, y: POINTS[g.k].y })),
  news(m) {
    const now = m.guns.find(g => g.state === 'go') || m.guns.find(g => g.state === 'fight');
    return now ? now.state === 'fight' ? ['원 안에 적이 있어 폭약을 설치하지 못합니다', 'bad'] : [`${POINTS[now.k].name} 대공포 파괴까지 ${missionClock(MISSION.jump.fuse - now.set)}`, 'good'] : battle.time < 8 ? ['공수부대가 내려오는 중입니다', ''] : ['★ 대공포 원 안에 분대를 세우세요', ''];
  },
  amount: m => `파괴 ${m.done}/${m.whole}`,
  report: m => `부순 대공포는 ${m.done}문입니다.`,
  ground(m, left, top) {
    if (!flakArt.length) bakeFlak();
    for (const g of m.guns) {
      const [x, y] = jumpGun(g.k), p = project(x, y, 0), sx = Math.round(p.sx) - left, sy = Math.round(p.sy) - top;
      if (sx < -50 || sy < -30 || sx > VW + 50 || sy > VH + 60) continue;
      const f = flakArt[g.at === null ? 0 : 1];
      drawShadow(f, sx, sy, left, top); drawBody(f, sx, sy, p.d);
      if (g.at !== null) smoke({ x, y, at: g.at }, left, top);
    }
  },
  over(m, left, top) { // how far the charge is, above everything
    for (const g of m.guns) if (g.at === null && g.set) {
      const p = project(POINTS[g.k].x, POINTS[g.k].y, 0), x = Math.round(p.sx) - left - 20, y = Math.round(p.sy) - top + 26;
      flat(x - 1, y - 1, 42, 7, INK); flat(x, y, Math.ceil(40 * g.set / MISSION.jump.fuse), 5, g.state === 'fight' ? RED : YELLOW);
    }
  },
};
{ // where a gun has fallen the paratroopers have a place to rally and to be made up to strength, as long as the enemy does not hold it
  const home = restOf;
  restOf = s => {
    if (s.team || battle.mission?.kind !== 'jump') return home(s);
    let best = home(s), top = Math.hypot(best[0] - s.x, best[1] - s.y);
    for (const g of battle.mission.guns) if (g.at !== null && POINTS[g.k].owner !== 1) { const p = POINTS[g.k], d = Math.hypot(p.x - s.x, p.y - s.y); if (d < top) { top = d; best = [p.x, p.y]; } }
    return best;
  };
}
const flakArt = [];
function bakeFlak() { // two long barrels on a round mount behind sandbags, whole and wrecked
  for (const burnt of [0, 1]) {
    newTarget(90, 80, 45, 58); clearTarget();
    const body = burnt ? [66, 62, 62] : TANK_PAINT[1].body, dark = burnt ? [52, 48, 50] : STEEL, sack = burnt ? [120, 104, 80] : [196, 170, 118], rod = (a, b, r0, r1, c) => capsule(a, b, r0, r1, () => c, 'solid');
    for (let k = 0; k < 14; k++) { const a = k * .449; if (burnt && k % 5 === 1) continue; for (const [z, r] of [[.18, 1.95], [.5, 1.9]]) if (!(z > .4 && k % 7 === 3)) rod([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a + .3) * r, Math.sin(a + .3) * r, z], .2, .2, sack); }
    for (let k = 0; k < 4; k++) rod([0, 0, .3], [Math.cos(k * 1.571 + .4) * 1.2, Math.sin(k * 1.571 + .4) * 1.2, .1], .14, .1, dark);
    rod([0, 0, .1], [0, 0, .9], .42, .34, body);
    const up = burnt ? .1 : 1, tip = (s, r) => [-.5 - r * .62, s * .22 - r * .3, 1.15 + r * up * .72];
    for (const s of [-1, 1]) { rod([-.1, s * .22, 1.1], tip(s, 1), .17, .14, body); rod(tip(s, 1), tip(s, burnt ? 1.9 : 3), .09, .07, dark); if (!burnt) rod(tip(s, 3), tip(s, 3.15), .12, .12, dark); }
    slab(-2.7, -.12, .08, -.75, .75, .75, burnt ? 1.3 : 1.75, body);
    flakArt[burnt] = cut(outline);
  }
  useTarget(field);
}
