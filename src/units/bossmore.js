// Six more commanders' calls, in the same shape as those of boss.js: MORE says what each does, CALLS what the player reads. Who has which is in BOSSES.
//   Allies  muster  fresh men for the squads in a circle        focus  everything hits the enemies in a circle harder      burn   a curtain of fire
//   Axis    volley  twelve rockets nearly at once               dread  a loudspeaker that wears down the enemy's nerve      surge  vehicles that storm
// Beside where, make, step, hit, end and out (see boss.js) a call here brings: robot(t, own, foes), when the computer uses it, thought about every `every` seconds;
// zone, the ground it will reach; paint, how it looks once it is called (true: drawn, false: its shells still fall as in a barrage); quiet: nothing on the small map.
'use strict';
SUPPORT.muster = { manpower: 90, fuel: 0, first: 90, wait: 85, fuse: 1.5, radius: 7, most: 2, heal: .35, calm: 40 };                                    // most: men for one squad, heal: share of the whole for the others
SUPPORT.focus = { manpower: 75, fuel: 0, first: 75, wait: 90, fuse: .6, lasts: 11, radius: 6.5, hurt: 1.4, nerve: 1.3 };                                 // hurt, nerve: damage and suppression the marked ones take
SUPPORT.burn = { manpower: 110, fuel: 30, first: 135, wait: 100, fuse: 3.2, spots: 7, apart: 1.55, late: .12, lasts: 9, fall: .6, off: 13, radius: 5.4 }; // late: seconds from one pot to the next, from the middle outwards
SUPPORT.volley = { manpower: 125, fuel: 35, first: 150, wait: 105, fuse: 4.5, shells: 12, gap: .17, radius: 6.2, fall: .8, off: 14 };
SUPPORT.dread = { manpower: 80, fuel: 0, first: 75, wait: 95, fuse: 1, lasts: 6, radius: 7, fear: 24, walls: .75 };                                      // fear: suppression a second; walls: the share that gets into a building, where half as much stays, since a squad calms down by itself (RULES.calm)
SUPPORT.surge = { manpower: 50, fuel: 5, first: 90, wait: 75, fuse: .4, lasts: 15, radius: 7, speed: 1.3, fire: 1.5, hurt: .65 };
WEAPONS.firepot = { blast: 1.4, soft: 26, pierce: 12, wreck: 20, fear: 22, size: .6 };
WEAPONS.rocketeer = { blast: 2.2, soft: 64, pierce: 62, wreck: 60, fear: 36, size: 1.1 };
LOUD.scatter = [.34, .04]; LOUD.howl = [.5, .5]; LOUD.babble = [.4, .5]; LOUD.muster = [.45, .5]; LOUD.focus = [.4, .4]; LOUD.surge = [.5, .5];
RECIPES.scatter = [3, () => gun({ time: .8, sharp: .008, body: .07, from: 3400, to: 420, thump: 130, tail: .2 })]; // a shotgun
RECIPES.howl = [1, () => { const f = filter(), s = turning(), r = turning(); return wave(3.2, t => { let v = 0; for (let k = 0; k < 6; k++) { const a = t - k * .28; if (a > 0) v += Math.exp(-a / .6) * Math.min(1, a / .05); } return Math.tanh((f.push(hiss(), slope(1500, 420, t, 1.2), 1.5).band * 1.6 + s(slope(620, 250, t, 1.4)) * .45 + r(slope(655, 262, t, 1.4)) * .35) * v * .7); }); }]; // rockets leaving their rails, one after the other
RECIPES.babble = [1, () => { const s = turning(), f = filter(), n = filter(); return wave(2.6, t => { const word = Math.sin(t * 21) * Math.sin(t * 7.3) > -.15 ? 1 : 0, on = n.push(word, 14).low; return Math.tanh(f.push(s(165 + 38 * Math.sin(t * 5.1) + 16 * Math.sin(t * 13)) * 1.6 + hiss() * .12, 1250 + 500 * Math.sin(t * 9.7), 3).band * 3 * on) * Math.min(1, t / .05) * Math.min(1, (2.6 - t) / .2); }); }]; // a voice out of a tin horn, no words
RECIPES.muster = [1, () => notes([[0, 523, .09], [.12, 523, .05], [.2, 659, .09], [.33, 784, .26]], { edge: .9 })];
RECIPES.focus = [1, () => notes([[0, 988, .04], [.09, 988, .04], [.18, 1319, .16]], { edge: .6 })];
RECIPES.surge = [1, () => { const f = filter(), a = turning(); return wave(1.5, t => { const hz = slope(28, 74, t, .7); return Math.tanh((a(hz) * .9 + f.push(hiss(), 320).low * 2) * (.6 + .4 * Math.sin(t * hz * 6.2832)) * Math.min(1, t / .1) * Math.min(1, (1.5 - t) / .4)); }); }]; // an engine pushed hard
todo.push('scatter', 'howl', 'babble', 'muster', 'focus', 'surge');

/* ---------- what an order changes: asked for by orderPace() and its relatives in boss.js ---------- */
const marked = s => (s.marked || 0) > battle.time, surging = s => (s.surged || 0) > battle.time;

/* ---------- the calls ---------- */
const canMuster = s => canLoot(s) && s.men.length < s.size;
const wantsMen = s => canMuster(s) || canLoot(s) && s.men.some(m => m.hp < m.max * .6);
const foesIn = (t, kind, x, y) => squads.filter(s => s.team !== t && s.men.length && !s.riding && Math.hypot(s.x - x, s.y - y) < SUPPORT[kind].radius);
const eyesOn = (t, x, y) => seen[t][cellAt(x, y)] ? '' : '아군 시야 안에서만 고를 수 있습니다';
const tooClose = (t, x, y, off) => { const [bx, by] = BASES[1 - t]; return Math.hypot(x - bx, y - by) < off ? '적 본부 근처에는 포격할 수 없습니다' : eyesOn(t, x, y); };
const heardBy = (a, sound) => { if (a.team === me || shownAt(a.x, a.y)) hear(sound, a.x, a.y); };
const alongFire = (a, s) => { const dx = s.x - a.x, dy = s.y - a.y; return [dx * Math.cos(a.yaw) + dy * Math.sin(a.yaw), dy * Math.cos(a.yaw) - dx * Math.sin(a.yaw)]; }; // along the curtain and across it
const flash = (a, color, left, top) => { if (a.left <= 0 && (a.team === me || shownAt(a.x, a.y))) ringOf(a.x, a.y, SUPPORT[a.kind].radius * (STILL ? 1 : Math.min(1, -a.left * 2 + .2)), color, left, top, 2); return true; }; // an order that has been given
const ringZone = kind => (a, color, left, top) => ringOf(a.x, a.y, SUPPORT[kind].radius, color, left, top, 2);
const fuseBar = (a, share, color, left, top) => { const r = SUPPORT[a.kind].radius, q = project(a.x + r, a.y + r, 0), x = Math.round(q.sx) - left - 16, y = Math.round(q.sy) - top + 12; flat(x - 1, y - 1, 34, 6, INK); flat(x, y, Math.ceil(32 * share), 4, color); };
Object.assign(MORE, {
  muster: {
    quiet: true, every: 1.5, zone: ringZone('muster'), paint: flash,
    where: (t, x, y) => squads.some(s => s.team === t && wantsMen(s) && Math.hypot(s.x - x, s.y - y) < SUPPORT.muster.radius) ? '' : '원 안에 병사가 모자라거나 다친 분대가 없습니다',
    step(a) {
      const p = SUPPORT.muster;
      if (!a.done && a.left <= 0) {
        a.done = 1; heardBy(a, 'muster');
        for (const s of squads) {
          if (s.team !== a.team || !canLoot(s) || Math.hypot(s.x - a.x, s.y - a.y) >= p.radius) continue;
          s.fear = Math.min(s.fear, p.calm);
          for (const m of s.men) m.hp = Math.min(m.max, m.hp + m.max * p.heal);
          const bx = s.x - Math.cos(s.face) * 2, by = s.y - Math.sin(s.face) * 2, [x, y] = walled(s.x, s.y, bx, by, true) ? [s.x, s.y] : [bx, by]; // from behind, where the enemy is not, but never through a wall
          for (let k = 0; k < p.most && s.men.length < s.size && fielded(s.team) < MATCH.cap; k++) joinSquad(s, x, y); // airdrop.js
        }
      }
      a.over = a.left < -1;
    },
    robot(t, own) { // a place where at least three men are missing, away from home, where filling up is cheaper
      let best = null, top = 2.4;
      for (const s of own) {
        if (!canMuster(s) || atBase(s)) continue;
        const v = own.reduce((n, o) => n + (canLoot(o) && !atBase(o) && Math.hypot(o.x - s.x, o.y - s.y) < SUPPORT.muster.radius ? Math.min(SUPPORT.muster.most, o.size - o.men.length) + o.men.reduce((h, m) => h + Math.min(SUPPORT.muster.heal, 1 - m.hp / m.max), 0) * .4 : 0), 0);
        if (v > top) { top = v; best = s; }
      }
      if (best && callSupport(t, 'muster', best.x, best.y)) laterOn(t, 'muster', 25);
    },
  },
  focus: {
    quiet: true, every: 1.3, zone: ringZone('focus'), paint: flash,
    where: (t, x, y) => eyesOn(t, x, y) || (foesIn(t, 'focus', x, y).some(s => spotted(s, t)) ? '' : '원 안에 보이는 적이 없습니다'),
    step(a) {
      if (!a.done && a.left <= 0) { a.done = 1; for (const s of foesIn(a.team, 'focus', a.x, a.y)) s.marked = battle.time + SUPPORT.focus.lasts; heardBy(a, 'focus'); if (a.team !== me && foesIn(a.team, 'focus', a.x, a.y).length) tell('적이 집중 사격을 시작합니다. 표시된 분대를 뒤로 빼세요'); }
      a.over = a.left < -1;
    },
    robot(t, own, foes) { // where two or more of its squads already have somebody in their sights
      const near = foes.filter(o => !o.ghost && !marked(o) && o.state !== 'retreat');
      let best = null, top = 1.1;
      for (const o of near) {
        const guns = own.filter(s => !mood(s) && Math.hypot(s.x - o.x, s.y - o.y) < rangeOf(s) && (s.target === o || (armored(o) ? armsOf(s).pierce > 100 : s.men.some(m => m.target)))).length; // rifles do nothing to a tank
        if (guns < 2) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < SUPPORT.focus.radius ? strength(s) : 0), 0) * Math.min(1.3, guns / 2.5);
        if (v > top) { top = v; best = o; }
      }
      if (best && callSupport(t, 'focus', best.x, best.y)) laterOn(t, 'focus', 30);
    },
  },
  burn: { // his own men may walk through it, as they may behind the creeping barrage
    every: 2,
    where: (t, x, y) => tooClose(t, x, y, SUPPORT.burn.off),
    make(a) {
      const p = SUPPORT.burn;
      a.marks = Array.from({ length: p.spots }, (_, k) => (k + 1 >> 1) * (k % 2 ? 1 : -1)).map((n, k) => [a.x + Math.cos(a.yaw) * n * p.apart + (Math.random() - .5) * .3, a.y + Math.sin(a.yaw) * n * p.apart + (Math.random() - .5) * .3, k * p.late]);
      hear('salvo'); if (a.team !== me) { hear('siren'); tell('적이 불길을 떨어뜨립니다. 붉은 띠에서 벗어나세요'); }
    },
    step(a, dt) {
      const p = SUPPORT.burn;
      dodgeGuns(a, dt);
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) {
        const [x, y] = a.marks[a.done++];
        shellLands(x, y, a.team, WEAPONS.firepot);
        flames(); // flame.js: makes battle.fires if nobody has burnt anything yet
        if (nav[cellAt(x, y)] !== 2 && kindAt(x, y) !== KIND_WATER) battle.fires.push({ x, y, team: a.team, by: null, age: 0, long: p.lasts, seed: Math.random() * 99 | 0 });
      }
      a.over = a.left < -p.lasts;
    },
    hit: (a, s) => { const [f, n] = alongFire(a, s), p = SUPPORT.burn; return !s.inside && Math.abs(n) < 2.2 && Math.abs(f) < p.apart * (p.spots - 1) / 2 + 1.8; },
    end: a => a.left + SUPPORT.burn.lasts,
    out: (a, s) => { const [f, n] = alongFire(a, s), home = turnBy(a.yaw, flightTo(1 - a.team, a.x, a.y)) > 0 ? -1 : 1, side = Math.abs(n) > .8 ? Math.sign(n) : home; return [a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * side * 5, a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * side * 5]; },
    zone(a, color, left, top) {
      const p = SUPPORT.burn, end = p.apart * (p.spots - 1) / 2 + 1.1, put = (f, s) => { const q = project(a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * s, a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * s, 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); };
      for (let f = -end; f <= end; f += .24) { put(f, 1.2); put(f, -1.2); }
      for (let s = -1.2; s <= 1.2; s += .24) { put(-end, s); put(end, s); }
    },
    paint(a, color, left, top) {
      if (a.left > 0) { if (a.left > 2 || STILL || (clock * 6 | 0) % 2) this.zone(a, color, left, top); fuseBar(a, a.left / SUPPORT.burn.fuse, color, left, top); }
      return false;
    },
    robot(t, own, foes) { // through men who hold their ground outside, along their line
      if (own.length < 4) return;
      const near = foes.filter(o => !o.ghost && !armored(o) && !o.inside && o.state === 'hold');
      let best = null, top = 1.2;
      for (const o of near) for (const q of near) {
        const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
        if (Math.hypot(o.x - q.x, o.y - q.y) > SUPPORT.burn.radius * 2 || whyNotHere(t, 'burn', x, y)) continue;
        const a = { x, y, yaw: o === q ? usualYaw(t, 'burn', x, y) : angleTo(o, q) }, v = near.reduce((n, s) => n + (MORE.burn.hit(a, s) ? bombWorth(s) * (crewed(s.type) ? 1.35 : 1) : 0), 0);
        if (v > top) { top = v; best = [x, y, a.yaw]; }
      }
      if (best && callSupport(t, 'burn', ...best)) laterOn(t, 'burn', 35);
    },
  },
  volley: { // as heavy as a barrage, but all of it at once: whoever has not run by then is in the middle of it
    every: 2.2, zone: (a, color, left, top) => { ringOf(a.x, a.y, SUPPORT.volley.radius + 1, color, left, top); for (let k = 0; k < 3; k++) marker(a.x + Math.cos(k * 2.094 + a.yaw) * 2.6, a.y + Math.sin(k * 2.094 + a.yaw) * 2.6, color, left, top); },
    where: (t, x, y) => tooClose(t, x, y, SUPPORT.volley.off),
    make(a) {
      const p = SUPPORT.volley;
      a.marks = Array.from({ length: p.shells }, (_, k) => { const q = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.radius; return [a.x + Math.cos(q) * r, a.y + Math.sin(q) * r, k * p.gap + Math.random() * .1]; });
      hear('howl'); if (a.team !== me) { hear('siren'); tell('적 로켓이 한꺼번에 날아옵니다. 붉은 원에서 바로 벗어나세요'); }
    },
    step(a, dt, was) {
      const p = SUPPORT.volley;
      if (a.left > 0) dodgeGuns(a, dt);
      if (was > 1 && a.left <= 1) hear('whistle', a.x, a.y);
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) { const [x, y] = a.marks[a.done++]; shellLands(x, y, a.team, WEAPONS.rocketeer); }
      a.over = a.done >= a.marks.length;
    },
    hit: (a, s) => Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.volley.radius + (s.inside ? .5 : 1.8),
    end: a => a.left + SUPPORT.volley.gap * SUPPORT.volley.shells,
    out: (a, s) => { const way = Math.hypot(s.x - a.x, s.y - a.y) > .5 ? angleTo(a, s) : flightTo(a.team, a.x, a.y), r = SUPPORT.volley.radius + 4; return [a.x + Math.cos(way) * r, a.y + Math.sin(way) * r]; },
    paint(a, color, left, top) {
      if (a.left > 2 || STILL || (clock * 6 | 0) % 2) this.zone(a, color, left, top);
      fuseBar(a, a.left > 0 ? a.left / SUPPORT.volley.fuse : 1 - a.done / a.marks.length, a.left > 0 ? color : AMBER, left, top);
      return false;
    },
    robot(t, own, foes) { // squads that sit still close together, unless something else is already on its way there
      if (own.length < 4) return;
      const p = SUPPORT.volley, near = foes.filter(o => !o.ghost && o.state === 'hold' && !air().list.some(a => a.team === t && inZone(a, o)) && !support().list.some(a => a.team === t && a.kind === 'guns' && inBarrage(a, o)));
      let best = null, top = 1.25 * styleOf(t).calls;
      for (const o of near) for (const q of near) {
        const x = (o.x + q.x) / 2, y = (o.y + q.y) / 2;
        if (Math.hypot(o.x - q.x, o.y - q.y) > p.radius * 1.6 || whyNotHere(t, 'volley', x, y)) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - x, s.y - y) < p.radius ? bombWorth(s) * (armored(s) ? .4 : crewed(s.type) ? 1.25 : 1) : 0), 0);
        if (v > top) { top = v; best = [x, y]; }
      }
      if (best && callSupport(t, 'volley', ...best)) laterOn(t, 'volley', 40);
    },
  },
  dread: { // hurts nobody; men in cover hear it as well as men in the open
    every: 1.4, zone: ringZone('dread'),
    where: (t, x, y) => eyesOn(t, x, y),
    make(a) { if (a.team !== me) tell('적이 심리전 방송을 시작합니다. 원 밖으로 물러나면 진정됩니다'); },
    step(a, dt, was) {
      const p = SUPPORT.dread;
      if (a.left > -p.lasts) dodgeGuns(a, dt);
      for (const at of [0, -2.7]) if (was > at && a.left <= at) heardBy(a, 'babble');
      if (a.left <= 0 && a.left > -p.lasts) for (const s of foesIn(a.team, 'dread', a.x, a.y)) if (!armored(s) && s.state !== 'retreat') frighten(s, p.fear * (s.inside ? p.walls : 1) * dt, null);
      a.over = a.left < -p.lasts;
    },
    hit: (a, s) => !armored(s) && !s.inside && Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.dread.radius + .5,
    end: a => a.left + SUPPORT.dread.lasts,
    out: (a, s) => { const way = Math.hypot(s.x - a.x, s.y - a.y) > .5 ? angleTo(a, s) : flightTo(a.team, a.x, a.y), r = SUPPORT.dread.radius + 2; return [a.x + Math.cos(way) * r, a.y + Math.sin(way) * r]; },
    paint(a, color, left, top) { // rings that run outwards, as from a horn
      const p = SUPPORT.dread;
      ringOf(a.x, a.y, p.radius, color, left, top, 3);
      if (a.left <= 0 && !STILL) for (const k of [0, .5]) ringOf(a.x, a.y, p.radius * ((battle.time * .7 + k) % 1), color, left, top, 5);
      return true;
    },
    robot(t, own, foes) { // before or during an attack on infantry that holds on, if its own men are there to use it
      const near = foes.filter(o => !o.ghost && !armored(o) && o.state === 'hold');
      let best = null, top = 1.5;
      for (const o of near) {
        if (whyNotHere(t, 'dread', o.x, o.y) || own.filter(s => !mood(s) && s.state !== 'retreat' && Math.hypot(s.x - o.x, s.y - o.y) < 17).reduce((n, s) => n + strength(s), 0) < 1.4) continue;
        const v = near.reduce((n, s) => n + (Math.hypot(s.x - o.x, s.y - o.y) < SUPPORT.dread.radius ? strength(s) * (s.inside ? .3 : crewed(s.type) ? 1.3 : 1) : 0), 0);
        if (v > top) { top = v; best = o; }
      }
      if (best && callSupport(t, 'dread', best.x, best.y)) laterOn(t, 'dread', 30);
    },
  },
  surge: {
    quiet: true, every: 1.4, zone: ringZone('surge'), paint: flash,
    where: (t, x, y) => squads.some(s => s.team === t && canMend(s) && !s.convoy && Math.hypot(s.x - x, s.y - y) < SUPPORT.surge.radius) ? '' : '원 안에 아군 전차나 차량이 없습니다',
    step(a) {
      if (!a.done && a.left <= 0) { a.done = 1; for (const s of squads) if (s.team === a.team && canMend(s) && !s.convoy && Math.hypot(s.x - a.x, s.y - a.y) < SUPPORT.surge.radius) s.surged = battle.time + SUPPORT.surge.lasts; heardBy(a, 'surge'); }
      a.over = a.left < -1;
    },
    robot(t, own, foes) { // the dearest vehicle that has somebody to shoot at, unless it is about to be pulled out
      const near = foes.filter(o => !o.ghost), s = own.filter(o => canMend(o) && !o.convoy && o.state !== 'retreat' && healthOf(o) > .4 && near.some(q => Math.hypot(q.x - o.x, q.y - o.y) < 16)).sort((a, b) => priceOf(b.type) - priceOf(a.type))[0];
      if (s && callSupport(t, 'surge', s.x, s.y)) laterOn(t, 'surge', 30);
    },
  },
});
Object.assign(CALLS, {
  muster: { name: '긴급 충원', key: 'Digit0', letter: '0', price: SUPPORT.muster, hint: '병사를 보충할 분대', done: () => `분대마다 병사를 ${SUPPORT.muster.most}명까지 보충합니다` },
  focus: { name: '집중 사격', key: 'Digit0', letter: '0', price: SUPPORT.focus, hint: '노릴 적', done: () => `${SUPPORT.focus.lasts}초 동안 표시된 적이 피해를 더 받습니다` },
  burn: { name: '화염 장막', key: 'Digit0', letter: '0', price: SUPPORT.burn, turns: true, across: true, hint: '불길로 막을 곳', done: () => `${Math.round(SUPPORT.burn.fuse)}초 뒤 불길이 일어납니다` },
  volley: { name: '로켓 일제 사격', key: 'Digit0', letter: '0', price: SUPPORT.volley, hint: '로켓을 쏟아부을 곳', done: () => `로켓 ${SUPPORT.volley.shells}발이 ${SUPPORT.volley.fuse}초 뒤 한꺼번에 떨어집니다` },
  dread: { name: '심리전 방송', key: 'Digit0', letter: '0', price: SUPPORT.dread, hint: '겁줄 적', done: () => `${SUPPORT.dread.lasts}초 동안 원 안의 적 보병이 점점 얼어붙습니다` },
  surge: { name: '전차 돌격', key: 'Digit0', letter: '0', price: SUPPORT.surge, hint: '돌격할 전차', done: () => `${SUPPORT.surge.lasts}초 동안 빠르게 달리고 빠르게 쏩니다` },
});

/* ---------- the picture ---------- */
function drawMoreMarks(s, x, y) { // beside the squad's badge, from drawBossMarks(): a sight on whoever is marked, arrows forward on a vehicle that storms
  if (marked(s) && (STILL || (clock * 5 | 0) % 4)) {
    flat(x - 11, y, 9, 9, INK); flat(x - 7, y + 1, 1, 7, RED); flat(x - 10, y + 4, 7, 1, RED);
    for (const [i, j] of [[-9, 2], [-5, 2], [-9, 6], [-5, 6]]) flat(x + i, y + j, 1, 1, WHITE);
  }
  if (surging(s)) { const on = STILL ? 0 : (clock * 6 | 0) % 2; flat(x - 11, y + 1, 9, 7, INK); for (const j of [0, 4]) for (const [i, k] of [[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]]) flat(x - 10 + i + j, y + 2 + k, 1, 1, on === (j ? 1 : 0) ? WHITE : YELLOW); }
}
