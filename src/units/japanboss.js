// The six commanders of the Japanese: the same three things for each as in boss.js (who he is, his guards, one call nobody else has), and the calls in the shape of bossmore.js.
//   morisaki  tunnel     whoever leaves the headquarters comes up at the far end     shiomi    broadside  a few huge shells from a ship, slow and scattered
//   minase    snare      mines laid quietly, several rows at once                    hanabusa  jam        no calls into a circle, and the enemy's orders come late
//   togashi   oath       no fear for a while, and all of it at once afterwards       oribe     decoy      a tank of straw that draws fire
// Loaded after japanlook.js, so that the looks before these keep their numbers in saved battles.
'use strict';
Object.assign(BOSSES, {
  morisaki: { side: 'japan', name: '모리사키 대좌', short: '모리사키', call: 'tunnel', arms: '기관단총', line: '땅굴로 병사를 보냅니다',
    about: '고른 곳에 땅굴 출구를 엽니다. 45초 동안 본부를 나서는 보병이 그곳에서 바로 나옵니다' },
  minase: { side: 'japan', name: '미나세 소좌', short: '미나세', call: 'snare', arms: '장거리 소총', line: '지뢰를 한꺼번에 깔아 둡니다',
    about: '고른 곳에 보이지 않는 지뢰 세 줄을 소리 없이 묻습니다' },
  togashi: { side: 'japan', name: '도가시 중좌', short: '도가시', call: 'oath', arms: '산탄총', line: '두려움을 잊으라고 명령합니다',
    about: '원 안의 보병이 16초 동안 전혀 제압되지 않습니다. 쓰러진 병사마다 인력을 조금 받지만, 끝나면 미뤄 둔 두려움이 한꺼번에 밀려옵니다' },
  shiomi: { side: 'japan', name: '시오미 대좌', short: '시오미', call: 'broadside', arms: '자동소총', line: '먼바다에서 큰 포탄을 쏩니다',
    about: '전함이 거대한 포탄 여섯 발을 천천히 쏩니다. 넓게 흩어지고 건물도 무너집니다' },
  hanabusa: { side: 'japan', name: '하나부사 대위', short: '하나부사', call: 'jam', arms: '카빈', line: '적의 무전을 끊습니다',
    about: '25초 동안 적은 원 안에 지원을 부르지 못하고, 생산과 지원 준비가 멈춥니다' },
  oribe: { side: 'japan', name: '오리베 소좌', short: '오리베', call: 'decoy', arms: '경기관총', line: '가짜 전차로 적을 속입니다',
    about: '적의 눈에는 진짜로 보이는 허수아비 전차를 세웁니다. 쏘지도 움직이지도 못합니다' },
});
for (const key of bossesOf(JAPAN)) { // as at the top of boss.js
  const { pace = 1, ...arms } = GUARD_ARMS[BOSSES[key].arms];
  WEAPONS[key] = { ...arms, kind: key };
  UNITS[key] = { name: `${BOSSES[key].short} 호위대`, size: 5, manpower: 260, fuel: 0, refill: 26, time: 0, pace };
}
{ // the commander in a plain cap and a long coat with a sabre, his guards in capes the colour of straw
  const skin = [240, 190, 150], at = TEAMS.length;
  TEAMS.push({ coat: [150, 140, 84], legs: [150, 140, 84], helmet: [168, 156, 96], pack: [92, 70, 50], skin, cap: [112, 78, 52], smg: true, sabre: [92, 74, 66] }, { coat: [210, 190, 126], legs: [138, 126, 78], helmet: [126, 120, 70], pack: [120, 92, 60], skin, wraps: [214, 190, 136], flap: [244, 232, 190], scarf: [112, 78, 52] });
  for (const key of bossesOf(JAPAN)) LOOKS[JAPAN][key] = [at, at + 1];
}
SUPPORT.tunnel = { manpower: 80, fuel: 0, first: 90, wait: 110, fuse: 5, lasts: 45, radius: 3, off: 15, clear: 7, dig: 2.5, gain: 8, door: 9 };   // door: how close to the headquarters they go down, clear: no enemy this close when it is dug, dig: seconds under the ground, gain: how much shorter the way has to become
SUPPORT.snare = { manpower: 85, fuel: 10, first: 60, wait: 95, fuse: 3, rows: 3, apart: 2.3, radius: 4.2, clear: 6 };                          // apart: from one row to the next
SUPPORT.oath = { manpower: 65, fuel: 0, first: 75, wait: 100, fuse: .4, lasts: 16, radius: 7, pay: 14, after: 62 };                            // pay: manpower for a man who falls, after: suppression when it is over
SUPPORT.broadside = { manpower: 130, fuel: 35, first: 165, wait: 125, fuse: 6, shells: 6, gap: 2, radius: 6.5, fall: .8, off: 15 };
SUPPORT.jam = { manpower: 60, fuel: 5, first: 90, wait: 100, fuse: 1, lasts: 25, radius: 10 };
SUPPORT.decoy = { manpower: 45, fuel: 0, first: 60, wait: 80, fuse: 3, lasts: 50, radius: 2, off: 13, clear: 6, hp: .5 };                       // hp: share of a real one
WEAPONS.naval = { blast: 3.7, soft: 112, pierce: 170, wreck: 230, fear: 58, size: 1.8 };
LOUD.dirt = [.4, .4]; LOUD.oath = [.5, .5]; LOUD.farguns = [.55, .5]; LOUD.static = [.35, .4]; LOUD.hammer = [.35, .4];
RECIPES.dirt = [1, () => { const f = filter(), g = filter(); return wave(1.3, t => { let v = 0; for (const at of [0, .32, .7]) if (t > at) v += Math.exp(-(t - at) / .09); return Math.tanh(f.push(hiss(), 520).low * 3 * v + g.push(hiss(), 2100, 1.2).band * v * .3); }); }]; // spades in wet earth
RECIPES.oath = [1, () => { const a = turning(), b = turning(), f = filter(); return wave(2.2, t => { let v = 0; for (const at of [0, .55, 1.1]) if (t > at) v += Math.exp(-(t - at) / .28) * Math.min(1, (t - at) / .006); return Math.tanh((a(82) + b(123) * .4 + f.push(hiss(), 300).low * .8) * v); }); }]; // three slow beats on a big drum
RECIPES.farguns = [1, () => { const f = filter(), s = turning(); return wave(3, t => Math.tanh((f.push(hiss(), 150).low * 4 + s(slope(48, 30, t, 1))) * Math.min(1, t / .02) * Math.exp(-t / .9))); }]; // one salvo far out at sea
RECIPES.static = [1, () => { const f = filter(), s = turning(); return wave(1.7, t => (f.push(hiss(), 1800 + 1200 * Math.sin(t * 17), 3).band * .9 + s(900 + 500 * Math.sin(t * 6)) * .15) * (Math.sin(t * 43) > -.4 ? 1 : .2) * Math.min(1, t / .03) * Math.min(1, (1.7 - t) / .3)); }];
RECIPES.hammer = [1, () => notes([[0, 420, .04], [.18, 400, .04], [.36, 430, .04], [.6, 410, .06]], { edge: .5 })]; // wood on wood
todo.push('dirt', 'oath', 'farguns', 'static', 'hammer');

/* ---------- what other files ask ---------- */
const callsLive = (kind, t) => (battle.support?.list || []).filter(a => a.kind === kind && a.team === t && a.live);
const jammedAt = (t, x, y) => callsLive('jam', 1 - t).some(a => Math.hypot(a.x - x, a.y - y) < SUPPORT.jam.radius); // may side t call something down there?
{
  const here = whyNotHere, there = whyNotThere, hurt = wound;
  whyNotHere = (t, kind, x, y) => jammedAt(t, x, y) ? '무전이 끊겨 이곳에는 부를 수 없습니다' : here(t, kind, x, y);
  whyNotThere = (t, x, y) => jammedAt(t, x, y) ? '무전이 끊겨 이곳에는 부를 수 없습니다' : there(t, x, y); // airstrike.js
  wound = (o, damage, by) => hurt(o, damage, o.squad.sham ? null : by); // nobody is promoted for shooting at straw
}

/* ---------- the calls ---------- */
const standsBy = (s, x, y, r) => s.men.some(m => Math.hypot(m.x - x, m.y - y) < r);
const dotRow = (x, y, n, d, color) => { for (let k = 0; k < n; k++) dot(x + k, y, d, color); };
const snareRows = a => { // rows across the way the enemy comes; one that finds no room is tried a little further along
  const p = SUPPORT.snare, out = [];
  for (let k = 0; k < p.rows; k++) for (const aside of [k % 2 ? 1 : -1, k % 2 ? -1 : 1, 3, -3, 5, -5]) {
    const f = (k - (p.rows - 1) / 2) * p.apart, w = { kind: 'mine', team: a.team, x: a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * aside, y: a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * aside, face: a.yaw, down: Array(piecesOf('mine')).fill(false), known: false, by: null };
    if (!whyNotSite(w)) { out.push(w); break; }
  }
  return out;
};
const downTunnel = s => canRush(s) && !s.convoy && !s.horde && s.state === 'move' && s.dest && standsBy(s, ...restOf(s), SUPPORT.tunnel.door);
Object.assign(MORE, {
  tunnel: {
    quiet: true, every: 2, zone: ringZone('tunnel'),
    where(t, x, y) {
      const p = SUPPORT.tunnel, [bx, by] = BASES[1 - t], [i, j] = freeNear(x, y);
      return Math.hypot(x - bx, y - by) < p.off ? '적 본부 근처에는 팔 수 없습니다' : Math.hypot(i - x, j - y) > 2 || kindAt(x, y) === KIND_WATER ? '땅을 팔 수 없는 곳입니다' : !seen[t][cellAt(x, y)] ? '아군 시야 안에서만 고를 수 있습니다' : squads.some(s => s.team !== t && s.men.length && spotted(s, t) && Math.hypot(s.x - x, s.y - y) < p.clear) ? '적이 너무 가깝습니다' : '';
    },
    make(a) { a.under = []; heardBy(a, 'dirt'); },
    step(a) {
      const p = SUPPORT.tunnel;
      if (!a.done && a.left <= 0) { a.done = 1; a.live = true; heardBy(a, 'dirt'); if (a.team === me) tell('땅굴이 뚫렸습니다. 본부를 나서는 보병이 이곳에서 나옵니다'); }
      if (!a.live) { a.over = a.left < -1; return; }
      for (const s of squads) { // from the door of the headquarters to the far end, if that is on the way
        if (s.team !== a.team || !downTunnel(s) || a.under.some(u => u.s === s)) continue;
        const d = Math.hypot(s.dest[0] - s.x, s.dest[1] - s.y), left = Math.hypot(s.dest[0] - a.x, s.dest[1] - a.y);
        if (left + p.gain < d) a.under.push({ s, at: battle.time + p.dig });
      }
      for (const u of a.under) {
        if (u.gone || battle.time < u.at) continue;
        u.gone = true;
        const s = u.s, plan = s.plan, target = s.target;
        if (!canRush(s) || s.state !== 'move') continue; // called back meanwhile
        const [x, y] = s.dest, face = s.face, spots = chooseSlots(s, a.x, a.y, angleTo(a, { x, y }), s.men.length);
        s.men.forEach((m, k) => { [m.x, m.y] = freeNear(...(spots[k] || [a.x, a.y])); m.rival = null; m.spot0 = null; });
        s.x = a.x; s.y = a.y; sendTo(s, x, y, face, false); s.plan = plan; s.target = target;
        puffs.push(...[0, 1, 2, 3].map(k => ({ x: a.x + (k % 2 ? .6 : -.6), y: a.y + (k > 1 ? .6 : -.6), age: -k * .08, seed: k * 17, hit: false }))); heardBy(a, 'dirt');
      }
      a.under = a.under.filter(u => !u.gone);
      const found = squads.some(s => s.team !== a.team && !armored(s) && standsBy(s, a.x, a.y, 2.2));
      if (found || a.left < -p.lasts) { a.live = false; a.over = true; heardBy(a, 'stone'); if (a.team === me) tell(found ? '적이 땅굴을 찾아 무너뜨렸습니다' : '땅굴이 닫혔습니다'); else if (found) tell('적 땅굴을 무너뜨렸습니다'); }
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { // a dark hole with earth around it
      if (a.team !== me && !shownAt(a.x, a.y)) return true;
      const q = project(a.x, a.y, 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top, open = a.left > 0 ? 1 - a.left / SUPPORT.tunnel.fuse : 1;
      const w = Math.round(9 * open) + 2;
      for (let j = -5; j <= 5; j++) { const r = Math.round(w * Math.sqrt(Math.max(0, 1 - j * j / 30))); dotRow(x - r - 3, y + j, r * 2 + 6, q.d, SMOKE[2]); }
      for (let j = -3; j <= 3; j++) { const r = Math.round(w * Math.sqrt(Math.max(0, 1 - j * j / 12)) * .8); dotRow(x - r, y + j, r * 2, q.d + .1, INK); }
      if (a.team === me) ringOf(a.x, a.y, 1.8, color, left, top, 2);
      if (a.team === me && a.live) fuseBar(a, 1 + a.left / SUPPORT.tunnel.lasts, color, left, top);
      return true;
    },
    robot(t, own, foes) { // when men stand at home or are on their way there, to the star that is fought over
      const home = own.filter(s => canRush(s) && (atBase(s) || s.state === 'retreat')).length + queues[t].length;
      if (home < 2) return;
      let best = null, top = 0;
      for (const p of POINTS) {
        if (p.kind !== 'victory') continue;
        const face = chart.front[t], [x, y] = freeNear(p.x - Math.cos(face) * 5, p.y - Math.sin(face) * 5), far = Math.hypot(x - BASES[t][0], y - BASES[t][1]);
        if (far < 16 || whyNotHere(t, 'tunnel', x, y)) continue;
        const v = far * .05 + (p.fight ? 1 : 0) + (p.owner === t ? 0 : .6) + Math.random() * .5;
        if (v > top) { top = v; best = [x, y]; }
      }
      if (best && callSupport(t, 'tunnel', ...best)) laterOn(t, 'tunnel', 30);
    },
  },
  snare: {
    quiet: true, every: 2.4,
    where(t, x, y) {
      const p = SUPPORT.snare;
      return Math.hypot(x - BASES[1 - t][0], y - BASES[1 - t][1]) < FORT.home + 5 ? '적 본부 근처에는 묻을 수 없습니다' : !seen[t][cellAt(x, y)] ? '아군 시야 안에서만 고를 수 있습니다' : squads.some(s => s.team !== t && s.men.length && spotted(s, t) && Math.hypot(s.x - x, s.y - y) < p.clear) ? '적이 너무 가깝습니다' : !snareRows({ team: t, x, y, yaw: flightTo(t, x, y) }).length ? '묻을 자리가 없습니다' : '';
    },
    make(a) { if (a.team === me) hear('dig', a.x, a.y); },
    step(a) {
      if (!a.done && a.left <= 0) {
        a.done = 1; const rows = snareRows(a);
        for (const w of rows) { w.id = fort().next++; fort().works.push(w); raiseWork(w); }
        if (a.team === me) { hear('click', a.x, a.y); tell(rows.length ? `지뢰 ${rows.length}줄을 묻었습니다` : '자리가 막혀 묻지 못했습니다'); }
      }
      a.over = a.left < -.5;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    zone(a, color, left, top) {
      const p = SUPPORT.snare;
      for (let k = 0; k < p.rows; k++) { const f = (k - (p.rows - 1) / 2) * p.apart, side = k % 2 ? 1 : -1; for (let n = -2.2; n <= 2.2; n += .3) groundDot(a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * (side + n), a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * (side + n), color, left, top); }
    },
    paint(a, color, left, top) { if (a.team === me && a.left > 0) this.zone(a, color, left, top); return true; },
    robot(t, own, foes) { // in front of a star of its own, or of the place it is on its way to lose
      let best = null, top = .4;
      for (const p of POINTS) {
        if (p.kind !== 'victory' || p.owner !== t) continue;
        const face = flightTo(t, p.x, p.y), x = p.x + Math.cos(face) * 5.5, y = p.y + Math.sin(face) * 5.5;
        if (Math.abs(x) > 32 || Math.abs(y) > 32 || whyNotHere(t, 'snare', x, y) || fort().works.some(w => w.kind === 'mine' && w.team === t && Math.hypot(w.x - x, w.y - y) < 4)) continue;
        const v = foes.filter(o => nearPoint(o, p, 24)).length * .3 + (own.some(s => nearPoint(s, p, 10)) ? .3 : 0) + Math.random() * .5;
        if (v > top) { top = v; best = [x, y]; }
      }
      if (best && callSupport(t, 'snare', ...best)) laterOn(t, 'snare', 30);
    },
  },
  oath: {
    quiet: true, every: 1.3, zone: ringZone('oath'), paint: flash,
    where: (t, x, y) => inCall(t, 'oath', x, y).length ? '' : '원 안에 아군 보병이 없습니다',
    step(a) {
      const p = SUPPORT.oath;
      if (!a.done && a.left <= 0) {
        a.done = 1; a.who = inCall(a.team, 'oath', a.x, a.y).map(s => ({ s, n: s.men.length }));
        for (const { s } of a.who) { s.sworn = battle.time + p.lasts; s.fear = 0; }
        heardBy(a, 'oath');
      }
      if (a.done && a.left > -p.lasts) for (const u of a.who) { // what a man was worth
        if (u.s.men.length < u.n) stock[a.team].manpower += (u.n - u.s.men.length) * p.pay;
        u.n = u.s.men.length;
      }
      if (a.done && a.left <= -p.lasts) { for (const { s } of a.who) if (s.men.length && s.state !== 'retreat' && !(s.sworn > battle.time + 1)) s.fear = Math.max(s.fear, p.after); a.over = true; }
    },
    robot(t, own, foes) { // two squads or more in a fight that begins to pin them, but not yet lost
      const near = foes.filter(o => !o.ghost);
      for (const s of own) {
        if (!canRush(s) || s.hitAgo > 2 || rear(s.type)) continue;
        const group = own.filter(o => canRush(o) && o.hitAgo < 5 && Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.oath.radius);
        if (group.length < 2 || group.reduce((n, o) => n + o.fear, 0) / group.length < 22 || group.reduce((n, o) => n + o.men.length / o.size, 0) / group.length < .55 || !near.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 16)) continue;
        if (callSupport(t, 'oath', s.x, s.y)) { laterOn(t, 'oath', 25); return; }
      }
    },
  },
  broadside: { // each of them can be heard coming, and none falls quite where it should
    every: 2.2, zone: (a, color, left, top) => { ringOf(a.x, a.y, SUPPORT.broadside.radius + 1.5, color, left, top); ringOf(a.x, a.y, SUPPORT.broadside.radius * .5, color, left, top, 3); marker(a.x, a.y, color, left, top); },
    where: (t, x, y) => tooClose(t, x, y, SUPPORT.broadside.off),
    make(a) {
      const p = SUPPORT.broadside;
      a.marks = Array.from({ length: p.shells }, (_, k) => { const q = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.radius; return [a.x + Math.cos(q) * r, a.y + Math.sin(q) * r, k * p.gap + Math.random() * .4]; });
      hear('farguns'); if (a.team !== me) { hear('siren'); tell('적 전함이 포를 돌립니다. 넓은 원에서 멀리 벗어나세요'); }
    },
    step(a, dt, was) {
      const p = SUPPORT.broadside;
      if (a.left > -p.gap * p.shells) dodgeGuns(a, dt);
      for (const [x, y, late] of a.marks) { if (was + late > 3 && a.left + late <= 3) hear('farguns'); if (was + late > .95 && a.left + late <= .95) hear('whistle', x, y); }
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) { const [x, y] = a.marks[a.done++]; shellLands(x, y, a.team, WEAPONS.naval); }
      a.over = a.done >= a.marks.length;
    },
    hit: (a, s) => Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.broadside.radius + (s.inside ? 1 : 2.4),
    end: a => a.left + SUPPORT.broadside.gap * SUPPORT.broadside.shells,
    out: (a, s) => { const way = Math.hypot(s.x - a.x, s.y - a.y) > .5 ? angleTo(a, s) : flightTo(a.team, a.x, a.y), r = SUPPORT.broadside.radius + 4.5; return [a.x + Math.cos(way) * r, a.y + Math.sin(way) * r]; },
    paint(a, color, left, top) {
      if (a.left > 2 || STILL || (clock * 5 | 0) % 2) this.zone(a, color, left, top);
      fuseBar(a, a.left > 0 ? a.left / SUPPORT.broadside.fuse : 1 - a.done / a.marks.length, a.left > 0 ? color : AMBER, left, top);
      return false;
    },
    robot(t, own, foes) { // houses full of men and guns that have dug in
      if (own.length < 4) return;
      const p = SUPPORT.broadside, near = foes.filter(o => !o.ghost && o.state === 'hold' && !own.some(s => Math.hypot(s.x - o.x, s.y - o.y) < 6));
      let best = null, top = 1.35 * styleOf(t).calls;
      for (const o of near) {
        if (whyNotHere(t, 'broadside', o.x, o.y)) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < p.radius ? bombWorth(s) * (armored(s) ? .5 : crewed(s.type) || s.inside ? 1.4 : 1) : 0), 0);
        if (v > top) { top = v; best = o; }
      }
      if (best && callSupport(t, 'broadside', best.x, best.y)) laterOn(t, 'broadside', 40);
    },
  },
  jam: {
    quiet: true, every: 2, zone: ringZone('jam'),
    where: () => '',
    step(a, dt) {
      const p = SUPPORT.jam, foe = 1 - a.team;
      if (!a.done && a.left <= 0) { a.done = 1; a.live = true; if (a.team === me) hear('static'); else { hear('static'); tell(`적이 무전을 끊었습니다. ${p.lasts}초 동안 생산과 지원 준비가 멈춥니다`); } }
      if (a.live) {
        const pair = battle.pair?.sides[foe];                                      // team.js: two people, two lines
        for (const line of pair?.lines || [queues[foe]]) if (line[0]) line[0].left += pair && aloneOn(foe) ? dt * 2 : dt; // orders wait
        for (const kind of Object.keys(support().ready)) if (support().ready[kind][foe] > battle.time) support().ready[kind][foe] += dt;
        if (air().ready?.[foe] > battle.time) air().ready[foe] += dt;
        if (a.left < -p.lasts) a.live = false;
      }
      a.over = a.done && !a.live;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { // a ring that breaks up and closes again; the other side sees where it cannot call
      const p = SUPPORT.jam;
      if (a.left > 0 && a.team !== me) return true;
      ringOf(a.x, a.y, p.radius, color, left, top, STILL || (clock * 3 | 0) % 2 ? 2 : 3.4);
      if (a.live) fuseBar(a, 1 + a.left / p.lasts, color, left, top);
      return true;
    },
    robot(t, own, foes) { // over its own men, where most of them stand against somebody
      const near = foes.filter(o => !o.ghost);
      let best = null, top = 2.6;
      for (const s of own) {
        if (s.state === 'retreat' || atBase(s) || !near.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 18)) continue;
        const v = own.reduce((n, o) => n + (Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.jam.radius ? strength(o) : 0), 0);
        if (v > top) { top = v; best = s; }
      }
      if (best && callSupport(t, 'jam', best.x, best.y)) laterOn(t, 'jam', 30);
    },
  },
  decoy: {
    quiet: true, every: 2.3, zone: ringZone('decoy'),
    where(t, x, y) {
      const p = SUPPORT.decoy, [bx, by] = BASES[1 - t], [i, j] = freeNear(x, y, tankNav);
      return Math.hypot(x - bx, y - by) < p.off ? '적 본부 근처에는 세울 수 없습니다' : Math.hypot(i - x, j - y) > 1.5 ? '전차가 설 수 없는 곳입니다' : !seen[t][cellAt(x, y)] ? '아군 시야 안에서만 고를 수 있습니다' : squads.some(s => s.team !== t && s.men.length && spotted(s, t) && Math.hypot(s.x - x, s.y - y) < p.clear) ? '적이 너무 가깝습니다' : '';
    },
    make(a) { if (a.team === me) hear('hammer', a.x, a.y); },
    step(a) {
      const p = SUPPORT.decoy;
      if (!a.done && a.left <= 0) {
        a.done = 1;
        const [x, y] = freeNear(a.x, a.y, tankNav), s = a.squad = addSquad(a.team, 'tank', nameOf(a.team, 'tank'), x, y, a.yaw); // to the enemy a tank like any other
        s.convoy = s.sham = true; s.shield = 1; if (a.seat !== undefined) s.seat = a.seat; Object.assign(s.men[0], { shot: 1e9, coax: 1e9 }); // it takes no orders and holds no shell, but its turret turns
        s.men[0].hp = s.men[0].max * p.hp; if (a.team === me) tell('허수아비 전차를 세웠습니다');
      }
      const s = a.squad;
      if (!s) return;
      if (!s.men.length) { // straw and boards: no wreck to climb behind or to mend, and nobody lost
        const at = wrecks.findIndex(k => k.type === 'tank' && Math.hypot(k.x - s.x, k.y - s.y) < 1.5 && battle.time - k.at < 1);
        if (at >= 0) wrecks.splice(at, 1);
        lost[a.team]--; tell(a.team === me ? '허수아비 전차가 부서졌습니다' : '적 전차는 짚으로 만든 가짜였습니다'); a.over = true;
      } else if (a.left < -p.lasts) { squads = squads.filter(o => o !== s); men = men.filter(m => m.squad !== s); for (const t of [0, 1]) memory[t].delete(s); for (const o of squads) if (o.target === s) o.target = null; for (const m of men) if (m.target?.squad === s) m.target = null; heardBy(a, 'snap'); a.over = true; }
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { if (a.team === me) { if (a.left > 0) ringOf(a.x, a.y, 2, color, left, top, 2); else if (a.squad) fuseBar(a, 1 + a.left / SUPPORT.decoy.lasts, color, left, top); } return true; },
    robot(t, own, foes) { // beside the flag its men are fighting for, a little to the side
      const near = foes.filter(o => !o.ghost);
      for (const s of own) {
        if (armored(s) || s.state === 'retreat' || atBase(s)) continue;
        const o = near.find(o => { const d = Math.hypot(o.x - s.x, o.y - s.y); return d < 18 && d > 8; });
        if (!o) continue;
        const face = angleTo(s, o), side = Math.random() < .5 ? 1 : -1, x = s.x - Math.sin(face) * side * 4, y = s.y + Math.cos(face) * side * 4;
        if (!whyNotHere(t, 'decoy', x, y) && callSupport(t, 'decoy', x, y, face)) { laterOn(t, 'decoy', 25); return; }
      }
    },
  },
});
Object.assign(CALLS, {
  tunnel: { name: '땅굴', key: 'Digit0', letter: '0', price: SUPPORT.tunnel, hint: '출구를 팔 곳', done: () => `${SUPPORT.tunnel.fuse}초 뒤에 뚫립니다. 본부에서 보병을 보내세요` },
  snare: { name: '덫밭', key: 'Digit0', letter: '0', price: SUPPORT.snare, turns: true, hint: '지뢰를 묻을 곳', done: () => `${SUPPORT.snare.fuse}초 뒤에 모두 묻습니다` },
  oath: { name: '결사 서약', key: 'Digit0', letter: '0', price: SUPPORT.oath, hint: '보병이 모인 곳', done: () => `${SUPPORT.oath.lasts}초 동안 두려움을 잊습니다` },
  broadside: { name: '함포 사격', key: 'Digit0', letter: '0', price: SUPPORT.broadside, hint: '포격할 곳', done: () => `${SUPPORT.broadside.fuse}초 뒤부터 큰 포탄이 떨어집니다` },
  jam: { name: '무전 교란', key: 'Digit0', letter: '0', price: SUPPORT.jam, hint: '지원을 막을 곳', done: () => `${SUPPORT.jam.lasts}초 동안 적의 무전이 끊깁니다` },
  decoy: { name: '허수아비 전차', key: 'Digit0', letter: '0', price: SUPPORT.decoy, turns: true, hint: '가짜 전차를 세울 곳', done: () => `${SUPPORT.decoy.fuse}초 뒤에 세워집니다` },
});

/* ---------- the picture ---------- */
function drawJapanMarks(s, x, y) { // beside the squad's badge, from drawBossMarks(): a leaf while it lies in wait, a flame while it has sworn, a straw on the tank that is none; only for their own side
  if (!japanese(s) || s.team !== me && !battle.watch) return;
  const put = (rows, color) => { flat(x - 11, y, 9, 9, INK); for (const [i, j, w] of rows) flat(x - 11 + i, y + j, w, 1, color); };
  if ((s.sworn || 0) > battle.time) put([[4, 1, 1], [3, 2, 2], [3, 3, 3], [2, 4, 4], [2, 5, 5], [2, 6, 5], [3, 7, 3]], AMBER);
  else if (s.sham) put([[1, 1, 7], [1, 3, 7], [1, 5, 7], [1, 7, 7]], AMBER);
  else if (inWait(s)) put([[6, 1, 1], [4, 2, 3], [3, 3, 4], [2, 4, 5], [2, 5, 4], [2, 6, 2], [1, 7, 1]], YELLOW);
}
