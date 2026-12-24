// The six commanders of the Soviets: the same three things for each as in boss.js (who he is, his guards, one call nobody else has), and the calls in the shape of bossmore.js.
//   volkov    reserve  two rifle squads run up from the headquarters        morozova  night    small planes that nobody hears coming, over ground nobody needs to see
//   sokolova  cloak    squads the enemy does not see until they fire        berezin   salvage  a tank made out of a wreck
//   orlov     stalk    one shell after the other at whoever shows himself   litvinov  raid     an enemy flag gives nothing for a while, and pays the raiders
// Loaded after sovietlook.js, so that the looks before these keep their numbers in saved battles.
'use strict';
Object.assign(BOSSES, {
  volkov: { side: 'soviet', name: '볼코프 장군', short: '볼코프', call: 'reserve', arms: '카빈', line: '예비대를 한꺼번에 보냅니다',
    about: '본부에서 소총병 두 분대가 고른 곳으로 달려갑니다' },
  sokolova: { side: 'soviet', name: '소콜로바 대위', short: '소콜로바', call: 'cloak', arms: '장거리 소총', line: '보이지 않게 다가갑니다',
    about: '원 안의 보병이 22초 동안 숨어 움직입니다. 쏘거나 들키면 풀리고, 첫 사격은 더 정확합니다' },
  orlov: { side: 'soviet', name: '오를로프 대령', short: '오를로프', call: 'stalk', arms: '경기관총', line: '모습을 드러낸 적을 하나씩 쏩니다',
    about: '원 안에 보이는 적에게 20초 동안 포탄을 한 발씩 떨어뜨립니다' },
  morozova: { side: 'soviet', name: '모로조바 소령', short: '모로조바', call: 'night', arms: '자동소총', line: '소리 없이 날아와 폭탄을 떨어뜨립니다',
    about: '작은 폭격기 세 대가 경고 없이 지나갑니다. 보이지 않는 곳도 고를 수 있습니다' },
  berezin: { side: 'soviet', name: '베레진 대령', short: '베레진', call: 'salvage', arms: '기관단총', line: '부서진 전차를 되살립니다',
    about: '어느 편 것이든 전차와 차량 잔해를 고쳐 아군으로 씁니다' },
  litvinov: { side: 'soviet', name: '리트비노프 소령', short: '리트비노프', call: 'raid', arms: '산탄총', line: '적의 보급로를 끊습니다',
    about: '적 거점 하나의 보급을 35초 동안 끊고 자원을 빼앗습니다' },
});
for (const key of bossesOf(SOVIET)) { // as at the top of boss.js
  const { pace = 1, ...arms } = GUARD_ARMS[BOSSES[key].arms];
  WEAPONS[key] = { ...arms, kind: key };
  UNITS[key] = { name: `${BOSSES[key].short} 호위대`, size: 5, manpower: 260, fuel: 0, refill: 26, time: 0, pace };
}
{ // the commander in a grey fur collar and a red-banded cap, his guards in white smocks
  const skin = [240, 190, 150], at = TEAMS.length;
  TEAMS.push({ coat: [150, 118, 78], legs: [150, 118, 78], helmet: [122, 112, 104], pack: [98, 74, 54], skin, cap: [188, 62, 50], smg: true }, { coat: [226, 218, 196], legs: [128, 100, 68], helmet: [88, 106, 66], pack: [98, 74, 54], skin, scarf: [188, 62, 50] });
  for (const key of bossesOf(SOVIET)) LOOKS[SOVIET][key] = [at, at + 1];
}
SUPPORT.reserve = { manpower: 240, fuel: 0, first: 120, wait: 160, fuse: 4, squads: 2, hurry: 14, radius: 3 };                             // hurry: seconds they run as under a rush order
SUPPORT.cloak = { manpower: 55, fuel: 0, first: 60, wait: 95, fuse: .6, lasts: 22, radius: 7, found: 5, hold: 9, aim: 1.3, burst: 3 };       // found: an enemy this close finds them; hold: they let the enemy come this close; aim, burst: the first seconds of their fire
SUPPORT.stalk = { manpower: 105, fuel: 25, first: 130, wait: 100, fuse: 3.5, lasts: 20, every: 1.75, radius: 8.5, fall: .8, miss: 1.5, off: 14 }; // miss: how far a shell can land from the man it is meant for
SUPPORT.night = { manpower: 95, fuel: 20, first: 125, wait: 105, fuse: 5, planes: 3, gap: 2.4, bombs: 3, apart: 2.5, aside: 1.7, radius: 5, high: 6.5, speed: 8, fall: .7, off: 14 };
SUPPORT.salvage = { manpower: 100, fuel: 10, first: 60, wait: 60, fuse: 6, radius: 3, help: 14, heal: .6, stays: 110, tank: ['tank', 'heavy'] }; // help: how near an own squad must be, heal: what it starts with, stays: how long wrecks lie about for him
SUPPORT.raid = { manpower: 45, fuel: 0, first: 80, wait: 85, fuse: 3, lasts: 35, radius: 4.5, manpowerTake: 1.7, fuelTake: .45, clear: 8 };      // Take: a second, clear: seconds a squad has to stand there to end it
WEAPONS.stalker = { blast: 2.2, soft: 74, pierce: 84, wreck: 60, fear: 30, size: 1 };
WEAPONS.moth = { blast: 2, soft: 63, pierce: 60, wreck: 60, fear: 38, size: .85 };
LOUD.reserve = [.5, .5]; LOUD.cloak = [.4, .4]; LOUD.glide = [.4, .5]; LOUD.weld = [.4, .4]; LOUD.raid = [.5, .4];
RECIPES.reserve = [1, () => { const f = Array.from({ length: 3 }, filter), v = [1, 1.26, 1.5].map(() => turning()); return wave(1.9, t => { let s = 0; for (let k = 0; k < 3; k++) s += f[k].push(v[k]([150, 178, 205][k] * (1 + .1 * Math.sin(t * 5 + k)) * slope(.9, 1.15, t, .5)) * 1.4 + hiss() * .2, 900 + k * 260, 2.4).band; return Math.tanh(s * 1.3) * Math.min(1, t / .25) * Math.min(1, (1.9 - t) / .8); }); }]; // many men shouting as they run
RECIPES.cloak = [1, () => notes([[0, 1960, .06], [.1, 2350, .05], [.17, 1960, .05], [.3, 2350, .1]], { edge: .35 })]; // a bird that is no bird
RECIPES.glide = [1, () => { const f = filter(), g = filter(); return wave(3.2, t => (f.push(hiss(), 620 + 160 * Math.sin(t * 9), 4).band + g.push(hiss(), 1500, 6).band * .4) * Math.min(1, t / 1.2) * Math.min(1, (3.2 - t) / 1.2) * .8); }]; // wind in the wires, the engine is off
RECIPES.weld = [1, () => { const f = filter(), s = turning(); return wave(1.6, t => { const on = Math.sin(t * 13) + Math.sin(t * 31) > -.3 ? 1 : 0; return (f.push(hiss(), 5200, 1.5).band * .7 + s(118) * .18) * on * Math.min(1, (1.6 - t) / .2) + (t > 1.2 ? Math.sin(t * 5400) * Math.exp(-(t - 1.2) / .06) * .5 : 0); }); }];
RECIPES.raid = [1, () => notes([[0, 330, .1], [.14, 294, .1], [.28, 220, .3]], { edge: .8 })];
todo.push('reserve', 'cloak', 'glide', 'weld', 'raid');

/* ---------- what other files ask ---------- */
const cloaked = s => (s.cloak || 0) > battle.time;                                                                                       // until something gives them away, see its step
const cloaks = s => canRush(s) && s.type !== 'mortar' && s.type !== 'at';                                                                       // nobody hides a gun
const sprang = s => battle.time - (s.sprang ?? -99) < SUPPORT.cloak.burst;
const cloakHides = (s, t) => cloaked(s) && !men.some(m => m.team === t && Math.hypot(m.x - s.x, m.y - s.y) < SUPPORT.cloak.found);           // from lookAround()
const cloakHolds = (s, d) => cloaked(s) && d > SUPPORT.cloak.hold && !s.target;                                                             // from pickTarget(): not yet
const wreckStay = () => battle.boss?.some(b => BOSSES[b]?.call === 'salvage') ? SUPPORT.salvage.stays : 45;                                 // from step()
const raided = p => !!battle.support && battle.support.list.some(a => a.kind === 'raid' && a.live && POINTS[a.point] === p);                 // from supply()
const wreckAt = (x, y) => wrecks.filter(k => (SUPPORT.salvage.tank.includes(k.type) || k.type in CARS) && battle.time - k.at > 2 && !k.taken).map(k => [Math.hypot(k.x - x, k.y - y), k]).filter(q => q[0] < SUPPORT.salvage.radius).sort((a, b) => a[0] - b[0])[0]?.[1];
const revived = k => SUPPORT.salvage.tank.includes(k.type) ? 'tank' : k.type;
const reserved = (a, t) => a.team !== t || a.done ? 0 : a.kind === 'reserve' ? SUPPORT.reserve.squads * unitOf(t, 'rifle').size : a.kind === 'salvage' ? room(revived(a.wreck), t) : 0; // from dropping(): who is on the way counts for the cap
const foeFlagAt = (t, x, y) => POINTS.findIndex(p => p.kind !== 'base' && p.owner === 1 - t && Math.hypot(p.x - x, p.y - y) < SUPPORT.raid.radius);
const nightRun = (a, k) => { const p = SUPPORT.night, side = (k - (p.planes - 1) / 2) * p.aside; return [a.x - Math.sin(a.yaw) * side, a.y + Math.cos(a.yaw) * side, k * p.gap]; }; // the middle of one plane's row, and how long after the first it is there

{ // the kinds of squad that choose their target in their own way (rockets, a tube) hold their fire as well
  const plain = pickTarget;
  pickTarget = m => { const o = plain(m); return o && cloakHolds(m.squad, Math.hypot(o.x - m.x, o.y - m.y)) ? null : o; };
}

/* ---------- the calls ---------- */
Object.assign(MORE, {
  reserve: {
    quiet: true, every: 2.5, poor: true, zone: ringZone('reserve'),
    not: t => headcount(t) + missing(t) + SUPPORT.reserve.squads * unitOf(t, 'rifle').size > MATCH.cap ? '두 분대가 들어올 자리가 없습니다' : '',
    where: (t, x, y) => { const [i, j] = freeNear(x, y); return Math.hypot(i - x, j - y) > 2.5 ? '갈 수 없는 곳입니다' : ''; },
    make(a) { if (a.team === me) hear('reserve'); },
    step(a) {
      if (!a.done && a.left <= 0) {
        const p = SUPPORT.reserve; a.done = 1;
        for (let k = 0; k < p.squads; k++) {
          const s = raise(a.team, 'rifle', k ? 1.8 : -1.8), side = k ? 1.6 : -1.6;
          s.rushed = battle.time + p.hurry;
          sendTo(s, ...freeNear(clamp(a.x - Math.sin(a.yaw) * side, -33, 33), clamp(a.y + Math.cos(a.yaw) * side, -33, 33)), a.yaw, false);
          if (a.plan !== undefined) s.plan = POINTS[a.plan];
        }
        if (a.team === me) { hear('ready'); tell('예비대 두 분대가 본부를 나섭니다'); }
      }
      a.over = a.left < -1;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { if (a.team === me && a.left > -1) { ringOf(a.x, a.y, SUPPORT.reserve.radius, color, left, top, 2); marker(a.x, a.y, color, left, top); } return true; },
    robot(t, own) { // to the star that needs them most, once there is room for both squads
      const goal = POINTS.map((p, k) => [p.kind !== 'victory' ? -1 : (p.owner === t ? 0 : 1.5) + (p.fight ? 1 : 0) - own.filter(s => s.plan === p).length * .4 + Math.random() * .5, k]).sort((a, b) => b[0] - a[0])[0];
      const [x, y] = freeNear(POINTS[goal[1]].x, POINTS[goal[1]].y), save = support().save = support().save || [0, 0];
      if (MORE.reserve.not(t)) return;
      if (whyNoCall(t, 'reserve')) { if (battle.time > save[t] + 30 && stock[t].manpower > 120) save[t] = battle.time + 45; return; } // hold back the next squad for a moment, see bossSaving()
      if (goal[0] > -1 && callSupport(t, 'reserve', x, y)) { save[t] = 0; support().list.at(-1).plan = goal[1]; laterOn(t, 'reserve', 45); }
    },
  },
  cloak: {
    quiet: true, every: 1.3, zone: ringZone('cloak'),
    where: (t, x, y) => inCall(t, 'cloak', x, y).some(cloaks) ? '' : '원 안에 숨을 수 있는 보병이 없습니다',
    step(a) {
      const p = SUPPORT.cloak;
      if (!a.done && a.left <= 0) {
        a.done = 1;
        for (const s of inCall(a.team, 'cloak', a.x, a.y)) if (cloaks(s)) { s.cloak = battle.time + p.lasts; s.hushed = battle.time; s.seenAt = -99; }
        if (a.team === me) hear('cloak');
      }
      if (a.done) for (const s of squads) {
        if (s.team !== a.team || !cloaked(s)) continue;
        if ((s.loud ?? -99) > s.hushed + .3) { s.cloak = 0; s.sprang = battle.time; } // the first shots
        else if (s.state === 'retreat' || !cloakHides(s, 1 - s.team)) { s.cloak = 0; if (s.team === me && s.state !== 'retreat') tell(`${s.name}: 들켰습니다`); }
      }
      a.over = a.left < -p.lasts - 1;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { return a.team !== me || a.left < -1 || flash(a, color, left, top); },
    robot(t, own, foes) { // two squads or more on their way to where the enemy is, before the first shot
      const near = foes.filter(o => !armored(o));
      for (const s of own) {
        if (!canRush(s) || rear(s.type) || atBase(s) || s.state !== 'move' || s.hitAgo < 3) continue;
        const group = own.filter(o => cloaks(o) && o.state === 'move' && Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.cloak.radius), d = Math.min(...near.map(o => Math.hypot(o.x - s.x, o.y - s.y)), 99);
        if (group.length < 2 || d > 24 || d < 11) continue;
        if (callSupport(t, 'cloak', s.x, s.y)) { laterOn(t, 'cloak', 25); return; }
      }
    },
  },
  stalk: { // slow, but it lasts: whoever stays in the circle and can be seen is shelled again and again
    every: 2, zone: (a, color, left, top) => { ringOf(a.x, a.y, SUPPORT.stalk.radius, color, left, top, 2.4); marker(a.x, a.y, color, left, top); },
    where: (t, x, y) => tooClose(t, x, y, SUPPORT.stalk.off),
    make(a) { a.next = 0; hear('salvo'); if (a.team !== me) { hear('siren'); tell('적 포병이 이 일대를 지켜봅니다. 원 밖으로 나가거나 눈에 띄지 마세요'); } },
    step(a, dt, was) {
      const p = SUPPORT.stalk;
      if (a.left > -p.lasts) dodgeGuns(a, dt);
      while (a.left <= p.fall - a.next && a.next < p.lasts) { // a.next: when the next shell is due to land, in seconds after the first
        const list = squads.filter(s => s.team !== a.team && s.men.length && !s.riding && spotted(s, a.team) && Math.hypot(s.x - a.x, s.y - a.y) < p.radius);
        if (list.length) {
          const s = list[Math.random() * list.length | 0], m = s.men[Math.random() * s.men.length | 0], q = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.miss;
          a.marks.push([m.x + Math.cos(q) * r, m.y + Math.sin(q) * r, a.next]);
        }
        a.next += p.every;
      }
      for (const [x, y, late] of a.marks) if (was + late > .6 && a.left + late <= .6) hear('whistle', x, y);
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) { const [x, y] = a.marks[a.done++]; shellLands(x, y, a.team, WEAPONS.stalker); }
      a.over = a.left < -p.lasts - 1;
    },
    hit: (a, s) => Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.stalk.radius + .5,
    end: a => a.left + SUPPORT.stalk.lasts,
    out: (a, s) => { const way = Math.hypot(s.x - a.x, s.y - a.y) > .5 ? angleTo(a, s) : flightTo(a.team, a.x, a.y), r = SUPPORT.stalk.radius + 2.5; return [a.x + Math.cos(way) * r, a.y + Math.sin(way) * r]; },
    paint(a, color, left, top) {
      const p = SUPPORT.stalk;
      if (a.left > 2 || STILL || a.left < 0 || (clock * 6 | 0) % 2) this.zone(a, color, left, top);
      if (a.left > -p.lasts) fuseBar(a, a.left > 0 ? a.left / p.fuse : 1 + a.left / p.lasts, a.left > 0 ? color : AMBER, left, top);
      return false;
    },
    robot(t, own, foes) { // where the enemy holds on and its own men can see him
      if (own.length < 3) return;
      const p = SUPPORT.stalk, near = foes.filter(o => !o.ghost && o.state === 'hold');
      let best = null, top = 1.5 * styleOf(t).calls;
      for (const o of near) {
        if (whyNotHere(t, 'stalk', o.x, o.y)) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < p.radius - 1 ? bombWorth(s) * (armored(s) ? .5 : crewed(s.type) ? 1.3 : 1) : 0), 0);
        if (v > top) { top = v; best = o; }
      }
      if (best && callSupport(t, 'stalk', best.x, best.y)) laterOn(t, 'stalk', 40);
    },
  },
  night: { // no siren and no marked ground for the other side: only the planes themselves, low and slow
    quiet: true, every: 2.2,
    where: (t, x, y) => { const [bx, by] = BASES[1 - t]; return Math.hypot(x - bx, y - by) < SUPPORT.night.off ? '적 본부 가까이는 폭격할 수 없습니다' : ''; },
    make(a) {
      const p = SUPPORT.night;
      for (let k = 0; k < p.planes; k++) { const [x, y, late] = nightRun(a, k); for (let n = 0; n < p.bombs; n++) { const f = (n - (p.bombs - 1) / 2) * p.apart; a.marks.push([x + Math.cos(a.yaw) * f + (Math.random() - .5) * .9, y + Math.sin(a.yaw) * f + (Math.random() - .5) * .9, late + n * p.apart / p.speed]); } }
    },
    step(a, dt, was) {
      const p = SUPPORT.night;
      if (a.left < -.2) dodgeGuns(a, dt); // the first bombs are the warning
      for (let k = 0; k < p.planes; k++) if (was + k * p.gap > 1.8 && a.left + k * p.gap <= 1.8) heardBy(a, 'glide');
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) { const [x, y] = a.marks[a.done++]; shellLands(x, y, a.team, WEAPONS.moth); }
      a.over = a.left < -p.gap * p.planes - 5;
    },
    hit: (a, s) => Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.night.radius,
    end: a => a.left + SUPPORT.night.gap * SUPPORT.night.planes,
    out: (a, s) => { const n = (s.y - a.y) * Math.cos(a.yaw) - (s.x - a.x) * Math.sin(a.yaw), way = a.yaw + (n < 0 ? -1 : 1) * Math.PI / 2; return [s.x + Math.cos(way) * 5, s.y + Math.sin(way) * 5]; },
    zone(a, color, left, top) {
      const p = SUPPORT.night, long = p.apart * (p.bombs - 1) / 2 + 1.6, wide = p.aside * (p.planes - 1) / 2 + 1.6;
      const put = (f, s) => { const q = project(a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * s, a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * s, 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); };
      for (let f = -long; f <= long; f += .3) { put(f, wide); put(f, -wide); }
      for (let s = -wide; s <= wide; s += .3) { put(-long, s); put(long, s); }
    },
    paint(a, color, left, top) {
      const p = SUPPORT.night;
      if (a.team === me && a.left > 0) this.zone(a, color, left, top);
      for (let k = 0; k < p.planes; k++) {
        const [mx, my, late] = nightRun(a, k), r = (-a.left - late) * p.speed - p.apart * (p.bombs - 1) / 2 + .8;
        if (Math.abs(r) > 60) continue;
        const f = mothFrame(a.team, a.yaw), x = mx + Math.cos(a.yaw) * r, y = my + Math.sin(a.yaw) * r, q = project(x, y, p.high), g = project(x + SHADOW_X * p.high, y + SHADOW_Y * p.high, 0);
        if (q.sx - left < -60 || q.sx - left > VW + 60 || q.sy - top < -60 || q.sy - top > VH + 120 || a.team !== me && !shownAt(clamp(x, -34, 34), clamp(y, -34, 34))) continue;
        drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 30);
      }
      for (const [x, y, late] of a.marks) { const t = a.left + late; if (t <= 0 || t > p.fall || a.team !== me && !shownAt(x, y)) continue; const q = project(x, y, p.high * t / p.fall); flat(Math.round(q.sx) - left - 1, Math.round(q.sy) - top - 2, 2, 4, INK); }
      return true;
    },
    robot(t, own, foes) { // squads close together, also where they were last seen a moment ago
      if (own.length < 3) return;
      const near = foes.filter(o => o.state === 'hold' && (!o.ghost || battle.time - o.at < 8));
      let best = null, top = 1.15 * styleOf(t).calls;
      for (const o of near) for (const q of near) {
        const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
        if (Math.hypot(o.x - q.x, o.y - q.y) > SUPPORT.night.radius * 1.5 || whyNotHere(t, 'night', x, y)) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - x, s.y - y) < SUPPORT.night.radius - 1 ? bombWorth(s) * (armored(s) ? .4 : crewed(s.type) ? 1.35 : 1) * (s.inside ? .7 : 1) : 0), 0);
        if (v > top) { top = v; best = [x, y, o === q ? flightTo(t, x, y) : angleTo(o, q)]; }
      }
      if (best && callSupport(t, 'night', ...best)) laterOn(t, 'night', 35);
    },
  },
  salvage: {
    quiet: true, every: 1.5,
    zone: (a, color, left, top) => { const q = wreckAt(a.x, a.y), k = q && shownAt(q.x, q.y) ? q : null; ringOf(k ? k.x : a.x, k ? k.y : a.y, k ? 2 : SUPPORT.salvage.radius, color, left, top, 2); if (k) return; for (const w of wrecks) if (wreckAt(w.x, w.y) === w && shownAt(w.x, w.y)) ringOf(w.x, w.y, 2, YELLOW, left, top, 2); }, // where nothing is chosen yet: what could be
    not: t => wrecks.some(k => seen[t][cellAt(k.x, k.y)] && wreckAt(k.x, k.y) === k) ? '' : '고칠 만한 잔해가 없습니다',
    where(t, x, y) {
      const p = SUPPORT.salvage, k = wreckAt(x, y);
      return !k || !seen[t][cellAt(k.x, k.y)] ? '전차나 차량 잔해를 고르세요' : !squads.some(s => s.team === t && s.men.length && !armored(s) && s.state !== 'retreat' && Math.hypot(s.x - k.x, s.y - k.y) < p.help) ? '잔해 가까이에 아군 보병이 있어야 합니다' : headcount(t) + missing(t) + room(revived(k), t) > MATCH.cap ? '병력 한도에 닿았습니다' : '';
    },
    make(a) { const k = wreckAt(a.x, a.y); a.wreck = k; k.taken = true; a.x = k.x; a.y = k.y; heardBy(a, 'weld'); },
    step(a, dt, was) {
      const p = SUPPORT.salvage, k = a.wreck;
      if (was > 3.5 && a.left <= 3.5) heardBy(a, 'weld');
      if (!a.done && a.left <= 0) {
        a.done = 1; wrecks = wrecks.filter(w => w !== k);
        const type = revived(k), [x, y] = freeNear(k.x, k.y, gridOf(type)), s = missionSquad(a.team, type, x, y, k.hull);
        for (const m of s.men) m.hp = m.max * p.heal;
        heardBy(a, 'wrench'); tell(a.team === me ? `${josa(s.name, '이', '가')} 잔해에서 되살아났습니다` : shownAt(x, y) ? '적이 잔해를 고쳐 다시 씁니다' : '');
      }
      a.over = a.left < -1;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) {
      if (a.left <= 0 || a.team !== me && !shownAt(a.x, a.y)) return true;
      ringOf(a.x, a.y, 2, color, left, top, 2);
      const q = project(a.x, a.y, 2.6), x = Math.round(q.sx) - left - 16, y = Math.round(q.sy) - top;
      flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * (1 - a.left / SUPPORT.salvage.fuse)), 4, color);
      if (STILL || (clock * 9 | 0) % 3) { const s = project(a.x + Math.sin(clock * 3) * .7, a.y + .9, .8), i = Math.round(s.sx) - left, j = Math.round(s.sy) - top; flat(i - 1, j - 1, 3, 3, WHITE); flat(i - 3 + (clock * 20 | 0) % 6, j + 2, 1, 2, YELLOW); }
      return true;
    },
    robot(t) { // whatever lies about where its men are; tanks first
      const k = wrecks.filter(w => wreckAt(w.x, w.y) === w && !whyNotHere(t, 'salvage', w.x, w.y) && !(battle.time - w.at > SUPPORT.salvage.stays - 3)).sort((a, b) => (revived(b) === 'tank') - (revived(a) === 'tank'))[0];
      if (k && callSupport(t, 'salvage', k.x, k.y)) laterOn(t, 'salvage', 20);
    },
  },
  raid: {
    every: 3, zone: (a, color, left, top) => { const p = POINTS[foeFlagAt(a.team ?? me, a.x, a.y)]; ringOf(p ? p.x : a.x, p ? p.y : a.y, p ? 2.4 : SUPPORT.raid.radius, color, left, top, 2); }, quiet: true,
    where: (t, x, y) => { const k = foeFlagAt(t, x, y); return k < 0 ? '적이 가진 거점을 고르세요' : !POINTS[k].supplied ? '이미 보급이 끊긴 거점입니다' : ''; },
    make(a) { a.point = foeFlagAt(a.team, a.x, a.y); [a.x, a.y] = [POINTS[a.point].x, POINTS[a.point].y]; a.clear = 0; },
    step(a, dt) {
      const p = SUPPORT.raid, q = POINTS[a.point], foe = 1 - a.team;
      if (!a.done && a.left <= 0) {
        a.done = 1;
        if (q.owner === foe) { a.live = true; supply(); hear('raid', a.x, a.y); tell(a.team === me ? `유격대가 ${q.name}의 보급을 끊었습니다` : `적 유격대가 ${q.name}의 보급을 끊었습니다. 분대를 깃발 옆에 세우면 물러갑니다`); }
      }
      if (a.live) {
        for (const [kind, take] of [['manpower', p.manpowerTake], ['fuel', p.fuelTake]]) { const n = Math.min(stock[foe][kind], take * dt * battle.pay[a.team]); stock[foe][kind] -= n; stock[a.team][kind] += n; }
        a.clear = squads.some(s => s.team === foe && standsAt(s, q)) ? a.clear + dt : Math.max(0, a.clear - dt / 2);
        if (a.clear >= p.clear || a.left < -p.lasts || q.owner !== foe) { a.live = false; supply(); if (q.owner === foe) tell(a.team === me ? `${q.name}의 유격대가 물러났습니다` : `${q.name}의 보급이 다시 이어졌습니다`); }
      }
      a.over = a.done && !a.live;
    },
    hit: () => false, end: () => 0, out: (a, s) => [s.x, s.y],
    paint(a, color, left, top) { // a broken line over the flag, and how long it still lasts
      if (!a.live && a.team !== me) return true;
      ringOf(a.x, a.y, 2.4, color, left, top, 2.6);
      if (!a.live) return true;
      const p = SUPPORT.raid, q = project(a.x, a.y, 4.6), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top, share = Math.min(1 + a.left / p.lasts, 1 - a.clear / p.clear);
      flat(x - 11, y - 5, 23, 14, INK); for (const s of [-1, 1]) { flat(x + (s > 0 ? 3 : -9), y - 2, 7, 1, WHITE); flat(x + (s > 0 ? 3 : -9), y + 1, 7, 1, WHITE); flat(x + (s > 0 ? 9 : -9), y - 2, 1, 4, WHITE); }
      flat(x, y - 4, 1, 3, color); flat(x, y + 1, 1, 3, color);
      flat(x - 9, y + 6, Math.ceil(19 * Math.max(0, share)), 2, color);
      return true;
    },
    robot(t, own, foes) { // the flag that takes most others with it, where nobody seems to stand
      let best = -1, top = .9;
      POINTS.forEach((p, k) => {
        if (p.owner !== 1 - t || p.kind === 'base' || !p.supplied || foes.some(o => nearPoint(o, p, 5))) return;
        const v = 1 + (p.kind === 'fuel' ? .6 : 0) + p.links.filter(n => POINTS[n].owner === 1 - t && POINTS[n].kind !== 'base').length * .3 + Math.random() * .5;
        if (v > top) { top = v; best = k; }
      });
      if (best >= 0 && callSupport(t, 'raid', POINTS[best].x, POINTS[best].y)) laterOn(t, 'raid', 30);
    },
  },
});
Object.assign(CALLS, {
  reserve: { name: '예비대 투입', key: 'Digit0', letter: '0', price: SUPPORT.reserve, hint: '예비대가 갈 곳', done: () => `소총병 두 분대가 ${SUPPORT.reserve.fuse}초 뒤 본부를 나섭니다` },
  cloak: { name: '위장 전진', key: 'Digit0', letter: '0', price: SUPPORT.cloak, hint: '숨길 보병', done: () => `${SUPPORT.cloak.lasts}초 동안 숨습니다. 적이 가까이 올 때까지 쏘지 않습니다` },
  stalk: { name: '감시 포격', key: 'Digit0', letter: '0', price: SUPPORT.stalk, hint: '지켜볼 곳', done: () => `${Math.round(SUPPORT.stalk.fuse)}초 뒤부터 원 안에 보이는 적을 노립니다` },
  night: { name: '야간 폭격대', key: 'Digit0', letter: '0', price: SUPPORT.night, turns: true, hint: '몰래 폭격할 곳', done: () => `${SUPPORT.night.fuse}초 뒤 조용히 지나갑니다` },
  salvage: { name: '잔해 되살리기', key: 'Digit0', letter: '0', price: SUPPORT.salvage, hint: '되살릴 잔해', done: () => `${SUPPORT.salvage.fuse}초 뒤에 움직입니다` },
  raid: { name: '보급로 습격', key: 'Digit0', letter: '0', price: SUPPORT.raid, hint: '습격할 적 거점', done: () => `${SUPPORT.raid.fuse}초 뒤 보급이 끊깁니다` },
});

/* ---------- the picture ---------- */
const mothFrames = [];
function mothFrame(team, yaw) { // two wings one above the other, so it cannot be taken for any other plane
  const d = ((Math.round(yaw / 6.2832 * PLANE_DIRS) % PLANE_DIRS) + PLANE_DIRS) % PLANE_DIRS, k = team * PLANE_DIRS + d;
  if (mothFrames[k]) return mothFrames[k];
  const a = d / PLANE_DIRS * 6.2832, P = (f, s, z) => [Math.cos(a) * f - Math.sin(a) * s, Math.sin(a) * f + Math.cos(a) * s, z], { body, band } = TANK_PAINT[team], rod = (x, y, r0, r1, c) => capsule(P(...x), P(...y), r0, r1, () => c, 'solid');
  newTarget(120, 100, 60, 55); clearTarget();
  slab(a, -.4, .45, -2.6, 2.6, .72, .82, body);
  rod([-2.3, 0, 1.05], [-.3, 0, .95], .12, .3, body); rod([-.3, 0, .95], [1.15, 0, .9], .3, .24, body); rod([1.2, 0, .9], [1.4, 0, .9], .2, .12, STEEL);
  for (const f of [.05, -.65]) rod([f, 0, 1.25], [f, 0, 1.3], .16, .15, [98, 74, 54]); // two heads
  for (const s of [-1, 1]) for (const f of [-.3, .35]) rod([f, s * 1.9, .8], [f + .1, s * 1.9, 1.75], .05, .05, BOOT);
  slab(a, -.3, .6, -2.9, 2.9, 1.75, 1.86, body); for (const s of [-1, 1]) slab(a, -.28, .58, s > 0 ? 1.8 : -2.3, s > 0 ? 2.3 : -1.8, 1.8, 1.9, band);
  slab(a, -2.45, -1.95, -.9, .9, 1.1, 1.18, body); slab(a, -2.5, -2.05, -.07, .07, 1.1, 1.75, band);
  mothFrames[k] = cut(outline);
  useTarget(field);
  return mothFrames[k];
}
function drawSovietMarks(s, x, y) { // beside the squad's badge, from drawBossMarks(): a leaf on squads in hiding, only for their own side
  if (!cloaked(s) || s.team !== me && !battle.watch) return;
  flat(x - 11, y, 9, 9, INK); for (const [i, j, w] of [[6, 1, 1], [4, 2, 3], [3, 3, 4], [2, 4, 5], [2, 5, 4], [2, 6, 2], [1, 7, 1]]) flat(x - 11 + i, y + j, w, 1, YELLOW);
}
