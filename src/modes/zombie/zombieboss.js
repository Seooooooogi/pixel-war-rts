// The special ones and the big ones of the zombie defence, and the rules that belong to one of its maps only. Extends DEAD, WAKE and SHARED of zombie.js.
//   crawler   slips under the boards of a gate                    spitter   stops some way off and spits acid at the crews
//   shield    a steel plate: shots do not go through it to others  drowned   out of the water at the marsh light, wet, so flames do little
//   giant     knocks a gate down with one blow and bursts into many  general   stays behind and raises the ones just shot
//   armor     an armoured train at the ghost station: shells the pits from the track and leaves after a while
// Everything here is rules up to "the pictures"; what it keeps is plain data in battle.mission: lobs, rites, splash, rail, deep.
'use strict';
Object.assign(DEAD, { // act(o, dt, m): true when that was all he did in this step. last(o, m): when he falls. low: under the boards. wide: how much further he reaches
  crawler: { name: '기어 다니는 좀비', from: 180, share: [.06, .11], hp: 46, pace: [1.25, 1.6], bite: 8, pay: 5, ball: .6, low: true, news: '기어 다니는 좀비입니다. 바리케이드 밑으로 들어오니 안쪽도 지키세요' },
  spitter: { name: '산성 좀비', from: 330, share: [.035, .07], hp: 72, pace: [.85, 1.1], bite: 8, pay: 8, news: '산성 좀비입니다. 멀찍이 서서 사수에게 산을 뱉으니 먼저 쏘세요', act: spitAcid },
  shield: { name: '방패형 좀비', from: 420, share: [.035, .08], hp: 130, pace: [.8, 1], bite: 14, pay: 10, ball: .3, flak: .5, news: '방패형 좀비입니다. 뒤에 선 좀비까지 가려 주니 포와 불로 치우세요' },
  drowned: { name: '익사체', from: 1e9, hp: 58, pace: [.9, 1.3], bite: 12, pay: 5, fire: .45 },
  giant: { name: '시체 거인', from: 1e9, hp: 1500, pace: [.72, .72], bite: 70, pay: 320, ball: .5, flak: .6, fire: .6, wide: .7, smash: 1e6, boss: true, advice: '나무 문은 한 방에 부수니 닿기 전에 화력을 모으세요', last: burstGiant },
  general: { name: '좀비 장군', from: 1e9, hp: 900, pace: [.95, .95], bite: 24, pay: 300, ball: .7, flak: .7, boss: true, advice: '쓰러진 좀비를 다시 일으키니 박격포와 대전차포로 먼저 노리세요', act: raiseDead },
  armor: { name: '장갑열차', from: 1e9, hp: 2300, pace: [1, 1], bite: 0, pay: 360, boss: true, hard: true, type: 'heavy', advice: '대전차포를 선로 쪽으로 돌려 두세요', last: wreckTrain },
});
SHARED.splice(2, 0, 'shield', 'spitter'); SHARED.push('crawler');
const HAUNT = {
  spit: { reach: 9, every: 3.4, flight: .9, high: 3, wide: 1.4, pad: 20, man: 13, gate: 0 },
  shell: { every: 3.8, flight: 1.1, high: 5, wide: 2.4, pad: 95, man: 60, gate: 80 },
  rite: { stand: 5.5, every: 6, reach: 15, most: 8, health: .6 },       // how far outside the walls the general stops, seconds between two callings, how far they reach, how many rise and with what share of their health
  burst: 14,
  train: { first: 75, every: [78, 54], warn: 16, stop: 15, stay: 6.5, load: [20, 4, 56], armor: 42 }, // every: at first and after ten of them; stop: where its head comes to rest; load: how many ride in it, how many more each time, at most
  deep: { first: 50, every: [42, 26], warn: 5, out: [9, 2.4, 38] },
};
const compassTo = (x, y) => { const a = project(0, 0, 0), b = project(x, y, 0); return COMPASS[(Math.round(Math.atan2((b.sy - a.sy) * 1.6, b.sx - a.sx) / (Math.PI / 4)) + 8) % 8]; };
const manyOf = ([first, more, most], n, m) => Math.round(Math.min(most, first + more * n) * ZOMBIE.level.flow[m.level] * EASE);

/* ---------- what flies at the post ---------- */
function lobAt(m, kind, x0, y0, z0, x, y) { if (!battle.over) (m.lobs ||= []).push({ kind, x0, y0, z0, x, y, at: battle.time }); }
function stepLobs(m) {
  if (!m.lobs?.length) return;
  const down = m.lobs.filter(q => battle.time >= q.at + HAUNT[q.kind].flight); m.lobs = m.lobs.filter(q => battle.time < q.at + HAUNT[q.kind].flight);
  for (const q of down) {
    const w = HAUNT[q.kind], near = o => Math.hypot(o.x - q.x, o.y - q.y) < w.wide;
    for (const p of m.pads) if (p.type && p.hp > 0 && near(p)) hurtPad(p, w.pad);
    for (const g of m.gates) if (w.gate && g.hp > 0 && near(g)) hurtGate(g, w.gate);
    for (const o of ourMen) if (o.hp > 0 && !o.squad.inside && near(o)) { wound(o, w.man * (o.vehicle ? .3 : 1), null); o.squad.hitAgo = 0; if (o.hp <= 0) kill(o); }
    if (q.kind === 'shell') { blasts.push({ x: q.x, y: q.y, age: 0, seed: Math.random() * 99 | 0, size: 1.05, high: 0 }); hear('blast', q.x, q.y); shakeFrom(q.x, q.y, .25); }
    else { m.splash = (m.splash || []).filter(s => battle.time - s.at < 1.2); m.splash.push({ x: q.x, y: q.y, at: battle.time }); hear('gnaw', q.x, q.y); }
  }
}

/* ---------- the special ones ---------- */
function spitAcid(o, dt, m) {
  if (o.prey && Math.hypot(o.prey.x - o.x, o.prey.y - o.y) < 2.5) return false;
  if ((o.peer = (o.peer || 0) - dt) < 0) { // whom: the nearest crew or man of ours
    o.peer = .5 + Math.random() * .3; o.mark = null; let near = HAUNT.spit.reach;
    for (const p of m.pads) if (p.type && p.hp > 0) { const d = Math.hypot(p.x - o.x, p.y - o.y); if (d < near) { near = d; o.mark = [p.x, p.y]; } }
    for (const q of ourMen) if (!q.vehicle && !q.squad.inside) { const d = Math.hypot(q.x - o.x, q.y - o.y); if (d < near) { near = d; o.mark = [q.x, q.y]; } }
  }
  if (!o.mark) return false;
  turn(o, Math.atan2(o.mark[1] - o.y, o.mark[0] - o.x), dt * 6); o.pose = POSE_IDLE;
  if ((o.spat = (o.spat ?? 1) - dt) < 0) { o.spat = HAUNT.spit.every * (.85 + Math.random() * .3); lobAt(m, 'spit', o.x, o.y, 1.5, o.mark[0] + (Math.random() - .5), o.mark[1] + (Math.random() - .5)); }
  return true;
}

/* ---------- the big ones ---------- */
function wakeOnFoot(kind, words) {
  return (m, from) => {
    const g = chart.graves[from], hp = bossHealth(kind, m), o = rouse(kind, ...freeNear(g.x, g.y), 0);
    o.hp = o.max = hp; hear('alarm'); hear('groan', g.x, g.y, { loud: 3 }); shakeFrom(g.x, g.y, .5); tell(`${josa(DEAD[kind].name, '이', '가')} ${graveSide(from)}에서 ${words}`);
  };
}
WAKE.giant = wakeOnFoot('giant', '걸어옵니다. 문에 닿기 전에 쓰러뜨리세요');
WAKE.general = wakeOnFoot('general', '나타났습니다. 쓰러진 좀비가 다시 일어납니다');
function burstGiant(o, m) { // what he was sewn together from
  blasts.push({ x: o.x, y: o.y, age: 0, seed: Math.random() * 99 | 0, size: 1.3, high: 1 });
  for (let n = Math.min(mostDead() - deadCount(), Math.round(HAUNT.burst * EASE)); n > 0; n--) { const a = Math.random() * 6.283, r = .6 + Math.random() * 2.2; rouse('walker', ...freeNear(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r), .6 + Math.random() * .8); }
}
function raiseDead(o, dt, m) {
  const rule = HAUNT.rite;
  if ((o.rite = (o.rite ?? 1.5) - dt) < 0) {
    o.rite = rule.every;
    const near = fallen.filter(f => f.team >= deadFrom() && battle.time - f.at > 1.5 && Math.hypot(f.x - o.x, f.y - o.y) < rule.reach).map(f => [Math.hypot(f.x - o.x, f.y - o.y), f]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(0, Math.min(rule.most, mostDead() - deadCount())));
    for (const [, f] of near) { fallen.splice(fallen.indexOf(f), 1); const q = rouse('walker', f.x, f.y, 1.2); q.hp *= rule.health; }
    if (near.length) { m.rites = (m.rites || []).filter(r => battle.time - r.at < 1.5); m.rites.push({ x: o.x, y: o.y, at: battle.time }); hear('groan', o.x, o.y, { loud: 2 }); }
  }
  if (rimOf(o.x, o.y) > (chart.stand ?? rule.stand) || (o.prey && Math.hypot(o.prey.x - o.x, o.prey.y - o.y) < 3)) return false; // he goes no nearer than he must
  turn(o, Math.atan2(coreAt()[1] - o.y, coreAt()[0] - o.x), dt * 5); o.pose = o.rite > rule.every - 1 ? POSE_WINDUP : POSE_IDLE;
  return true;
}

/* ---------- the ghost station: a train nobody drives ---------- */
const haul = stepTrain; // terrain-more.js: moves it, pushes men off the track and runs down who stays
stepTrain = dt => { if (!undead()) haul(dt); };
const railOf = m => m.rail ||= { at: HAUNT.train.first, n: 0, dir: 1, told: false, iron: false, up: false, left: 0, load: 0, stay: 0 }; // iron: the armoured one is next or here; up: its gun is on the map
function stepGhost(m, dt) {
  const rule = HAUNT.train, r = railOf(m), q = trainNow(), due = ZOMBIE.tiger * (m.tigers + 1);
  if (!q.run) {
    if (!r.told && !r.iron && r.at > due - 40 && bossesAt(m.tigers + 1).includes('armor')) { r.iron = true; r.at = due + .1; } // the armoured one takes the place of the train that would come about then, so it is there when it was promised
    if (!r.told && battle.time > r.at - rule.warn) {
      r.told = true; r.dir = Math.random() < .5 ? 1 : -1; q.n = r.dir > 0 ? 0 : 1; q.warned = true; // drawTrain() lets the lamps blink on that track
      hear('horn', -r.dir * 26, trackOf(r.dir)); tell(`기적이 울립니다. ${compassTo(0, trackOf(r.dir))} 선로로 ${r.iron ? '장갑열차' : '유령 열차'}가 들어옵니다`);
    }
    if (battle.time < r.at) return;
    q.run = { dir: r.dir, x: -r.dir * 39 }; r.left = manyOf(rule.load, r.n, m); r.stay = r.iron ? rule.armor : rule.stay; if (r.iron) r.left >>= 1;
    return;
  }
  const at = q.run.x * q.run.dir, ty = trackOf(q.run.dir), side = Math.sign(ty);
  if (r.iron && !r.up && at - GUN_WAGON > -33) { r.up = true; const o = rouse('armor', -r.dir * 33, ty - side * 1.6, 0); o.hp = o.max = bossHealth('armor', m); Object.assign(o, { vehicle: true, paint: 3, up: 0, turret: 0, shot: 1.5 }); }
  if (at >= rule.stop && r.stay > 0) { // it stands along the wall, and the doors slide open
    r.stay -= dt; r.load += dt * 9;
    for (; r.load >= 1; r.load--) if (r.left > 0 && deadCount() < ZOMBIE.most) { r.left--; const [x, y] = freeNear((Math.random() - .5) * 26, ty - side * (1.9 + Math.random() * .9)); rouse(kindNow(battle.time - ZOMBIE.first), x, y, .5); }
    for (const o of men) if (o.squad.horde !== 'armor') { // nobody stands in its wagons, or he would be under the wheels when it leaves
      const dy = o.y - ty, wide = o.vehicle ? FRONT.train.wide : FRONT.train.room, back = at - o.x * q.run.dir;
      if (Math.abs(dy) < wide && back > -1 && back < FRONT.train.long + 1) { const y = o.y + (dy < 0 ? -1 : 1) * Math.min(4 * dt, wide + .02 - Math.abs(dy)); if (!navAt(o.x, y)) o.y = y; }
    }
    return;
  }
  haul(dt * (at < rule.stop ? clamp((rule.stop + .6 - at) / 9, .12, 1) : clamp((at - rule.stop + 1) / 9, .12, 1)));
  if (!q.run) { r.n++; r.told = r.iron = r.up = false; r.load = 0; r.at = battle.time + lerp(...rule.every, Math.min(1, r.n / 10)); }
}
WAKE.armor = () => {}; // stepGhost() brings it in on time
const GUN_WAGON = 20.1; // how far behind the head, see TRAIN_PARTS
function stepArmor(o, dt) {
  const m = battle.mission, run = battle.train?.run, rule = HAUNT.shell;
  if (!run || run.x * run.dir - GUN_WAGON > 33) { // gone before it was beaten
    const s = o.squad; s.men.splice(s.men.indexOf(o), 1); men.splice(men.indexOf(o), 1); tell('장갑열차가 빠져나갔습니다'); return;
  }
  const ty = trackOf(run.dir), at = run.x * run.dir; o.x = clamp(run.x - run.dir * GUN_WAGON, -33, 33); o.y = ty - Math.sign(ty) * 1.6; o.recoil -= dt;
  if (at < HAUNT.train.stop || railOf(m).stay <= 0) return;
  if (!(o.mark?.hp > 0)) { const list = m.pads.filter(p => p.type && p.hp > 0); o.mark = list.length ? list[Math.random() * list.length | 0] : m.gates.find(g => g.hp > 0) || null; }
  const t = o.mark || { x: 0, y: 0 }, to = Math.atan2(t.y - ty, t.x - o.x);
  o.turret += clamp(turnBy(o.turret, to), -1.6 * dt, 1.6 * dt);
  if ((o.shot -= dt) < 0 && Math.abs(turnBy(o.turret, to)) < .1) { o.shot = rule.every; o.recoil = .25; lobAt(m, 'shell', o.x + Math.cos(to) * 2.5, ty + Math.sin(to) * 2.5, 2.2, t.x + (Math.random() - .5) * 1.6, t.y + (Math.random() - .5) * 1.6); hear('cannon', o.x, o.y); shakeFrom(o.x, o.y, .3); o.mark = null; }
}
function wreckTrain(o, m) { // its wagons burn, and the engine drags them away
  const run = battle.train?.run; railOf(m).stay = 0; railOf(m).left = 0;
  if (wrecks.at(-1)?.x === o.x) wrecks.pop();
  if (run) for (let k = 0; k < 7; k++) blasts.push({ x: run.x - run.dir * (4 + k * 3.8), y: trackOf(run.dir), age: -k * .13, seed: Math.random() * 99 | 0, size: 1.5, high: 1.2 });
}

/* ---------- the marsh light: out of the water ---------- */
function stepDeep(m, dt) {
  const rule = HAUNT.deep, d = m.deep ||= { at: rule.first, n: 0, spots: [], left: 0, load: 0 };
  if (!d.spots.length && battle.time > d.at - rule.warn) {
    const first = Math.random() * chart.shores.length | 0; d.spots = d.n > 4 ? [first, (first + 3 + (Math.random() * (chart.shores.length - 5) | 0)) % chart.shores.length] : [first];
    if (!m.told.drowned) { m.told.drowned = true; hear('alarm'); tell('물에서 거품이 입니다. 익사체가 벽 바로 밑에서 올라옵니다'); }
  }
  if (battle.time < d.at || !d.spots.length) return;
  if (!d.left && !d.load) { d.left = manyOf(rule.out, d.n, m); d.load = .01; }
  d.load += dt * 5;
  for (; d.load >= 1; d.load--) {
    if (d.left <= 0) break;
    d.left--;
    const [x, y] = chart.shores[d.spots[d.left % d.spots.length]], long = (Math.random() - .5) * 6, flat = Math.abs(y) > Math.abs(x);
    if (deadCount() < ZOMBIE.most) rouse('drowned', ...freeNear(x + (flat ? long : Math.random() * .8 * Math.sign(x)), y + (flat ? Math.random() * .8 * Math.sign(y) : long)), 1.5);
  }
  if (d.left <= 0) { d.n++; d.spots = []; d.load = 0; d.left = 0; d.at = battle.time + lerp(...rule.every, Math.min(1, d.n / 12)); }
}
const OWN = {
  train: { step: stepGhost, news(m) { const r = m.rail; return r?.told && !battle.train?.run ? [`${compassTo(0, trackOf(r.dir))} 선로에 ${r.iron ? '장갑열차' : '열차'} ${Math.max(1, Math.ceil(r.at - battle.time))}초`, 'bad'] : r?.stay > 0 && battle.train?.run ? [`${compassTo(0, trackOf(r.dir))} 선로에 ${r.iron ? '장갑열차' : '열차'}가 ${battle.train.run.x * battle.train.run.dir < HAUNT.train.stop ? '들어옵니다' : '섰습니다'}`, 'bad'] : null; } },
  marsh: { step: stepDeep, news: m => m.deep?.spots.length ? [`${[...new Set(m.deep.spots.map(k => compassTo(...chart.shores[k])))].join(', ')} 물가에서 올라옵니다`, 'bad'] : null },
};
savePart('haunt', () => 0, layTrain); // a train that stands still hides what is behind it from the first moment on

/* ---------- the pictures ---------- */
Object.assign(DEAD_LOOKS, {
  crawler: [{ coat: [128, 110, 100], legs: [92, 60, 56], helmet: [70, 58, 54], pack: [150, 62, 56], skin: [176, 206, 128], dead: true }],
  spitter: [{ coat: [112, 122, 84], legs: [70, 78, 62], helmet: [158, 226, 70], pack: [158, 226, 70], skin: [186, 240, 84], plate: [158, 226, 70], dead: true }],
  shield: [{ coat: [96, 104, 112], legs: [62, 68, 76], helmet: [122, 132, 144], pack: [84, 90, 98], skin: [156, 204, 116], pot: true, dead: true }],
  drowned: [{ coat: [84, 116, 124], legs: [58, 82, 92], helmet: [66, 98, 84], pack: [74, 110, 84], skin: [150, 208, 196], dead: true }],
  giant: [{ coat: [150, 126, 106], legs: [86, 74, 70], helmet: [122, 70, 62], pack: [164, 74, 64], skin: [178, 206, 122], dead: true }],
  general: [{ coat: [64, 60, 78], legs: [44, 42, 54], helmet: [52, 50, 64], pack: [120, 40, 46], skin: [124, 236, 176], cap: [196, 58, 52], scarf: [196, 58, 52] }],
});
const FIGURES = { // drawn on their own: larger than a man, or with something in hand. add(at, limb): at(ahead, aside, up)
  shield: { size: 1, box: [84, 64, 42, 44], add(at, limb, yaw) { slab(yaw, .92, 1.06, -.62, .62, .3, 1.95, [134, 144, 156]); slab(yaw, 1.05, 1.1, -.3, .3, 1.35, 1.55, [60, 62, 74]); } },
  giant: { size: 1.85, box: [150, 130, 75, 96], add(at, limb) { const S1 = [196, 214, 140], RAW = [170, 78, 68]; limb(at(.12, 0, 1.35), at(.2, 0, 1.75), .52, .56, [150, 126, 106]); limb(at(-.1, .5, 1.9), at(.1, .62, 1.7), .3, .28, S1); limb(at(-.1, -.5, 1.9), at(.1, -.62, 1.7), .3, .28, [128, 148, 140]); limb(at(.6, .1, 1.5), at(.66, -.1, 1.75), .12, .12, RAW); limb(at(-.25, .28, 2.2), at(-.25, .28, 2.45), .19, .19, S1); } },
  general: { size: 1.3, box: [110, 90, 55, 64], add() {} },
};
const figures = {}; // kind: [direction * POSES + pose]
{
  const plain = bakeEmpty;
  bakeEmpty = () => { // with the other pictures of this mode, when one of its maps is first laid out
    plain();
    for (const kind in FIGURES) {
      const f = FIGURES[kind], k = f.size, look = deadLookAt[kind][0], out = figures[kind] = [];
      newTarget(...f.box);
      for (let dir = 0; dir < DIRS; dir++) for (let pose = 0; pose < POSES; pose++) {
        if (pose >= WALK && ![POSE_IDLE, POSE_WINDUP, ...(kind === 'shield' ? [POSE_CRAWL, POSE_CRAWL2] : [])].includes(pose)) continue;
        const yaw = dir / DIRS * 6.2832, limb = (a, b, r0, r1, c) => drawLimb(a.map(v => v * k), b.map(v => v * k), r0 * k, r1 * k, c), c = Math.cos(yaw), s = Math.sin(yaw);
        clearTarget(); soldier(0, 0, yaw, pose, look, limb);
        if (pose < WALK || pose === POSE_IDLE || pose === POSE_WINDUP) f.add((a, b, z) => [c * a - s * b, s * a + c * b, z], limb, yaw);
        castLimbs(); out[dir * POSES + pose] = cut(outline);
      }
    }
  };
}
function drawBig(o, sx, sy, depth, on, left, top) { // from draw() in main.js: true when he is drawn here and not as a common soldier
  const kind = o.squad.horde; if (kind === 'armor') return true; // on its wagon, see below
  const list = figures[kind]; if (!list) return false;
  const f = list[dirOf(o) * POSES + o.pose] || list[dirOf(o) * POSES]; on.push(f, sx, sy, depth); drawShadow(f, sx, sy, left, top); return true;
}
const ACID = [rgb(196, 246, 92), rgb(140, 206, 60), rgb(84, 140, 46)], FROTH = [rgb(222, 240, 232), rgb(150, 190, 184)], GHOST = [rgb(150, 250, 190), rgb(86, 196, 140)];
function drawHaunt(m, left, top) {
  const spot = (x, y, z) => { const p = project(x, y, z); return [p.sx - left, p.sy - top, p.d]; };
  for (const q of m.lobs || []) {
    const w = HAUNT[q.kind], t = clamp((battle.time - q.at) / w.flight, 0, 1);
    for (let k = 0; k < (q.kind === 'spit' ? 6 : 3); k++) { const u = Math.max(0, t - k * .035), [a, b, d] = spot(lerp(q.x0, q.x, u), lerp(q.y0, q.y, u), lerp(q.z0, .2, u) + u * (1 - u) * 4 * w.high), n = k < 2 ? 3 : 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) dot(a + i, b + j, d + 1, q.kind === 'spit' ? ACID[k >> 1] : INK); }
  }
  for (const s of m.splash || []) { const t = (battle.time - s.at) / 1.1; if (t < 1) for (let k = 0; k < 26; k++) { const a = hash(k, 3) * 6.283, r = (.3 + hash(k, 4)) * Math.min(1, t * 4), [x, y, d] = spot(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, Math.max(0, hash(k, 5) * 1.6 * (t < .35 ? t * 2.8 : 1.35 - t) - .1)); if (hash(k, 6) > t - .2) { dot(x, y, d + .3, ACID[k % 3]); dot(x + 1, y, d + .3, ACID[k % 3]); } } }
  for (const r of m.rites || []) { const t = (battle.time - r.at) / 1.4; if (t < 1) for (let a = 0; a < 6.283; a += .5 / (1 + t * HAUNT.rite.reach)) if (hash(a * 50 | 0, 7) > t * .7) { const far = t * HAUNT.rite.reach, [x, y, d] = spot(r.x + Math.cos(a) * far, r.y + Math.sin(a) * far, .1); dot(x, y, d + .2, GHOST[t > .5 ? 1 : 0]); dot(x + 1, y, d + .2, GHOST[t > .5 ? 1 : 0]); } }
  for (const k of m.deep?.spots || []) { const [x0, y0] = chart.shores[k], flat = Math.abs(y0) > Math.abs(x0); for (let n = 0; n < 34; n++) { const t = (clock * (.7 + hash(n, 2)) + hash(n, 9)) % 1, l = (hash(n, 11) - .5) * 7, o = 1.4 + hash(n, 12) * 2, [x, y, d] = spot(x0 + (flat ? l : Math.sign(x0) * o), y0 + (flat ? Math.sign(y0) * o : l), t * .25); for (let i = 0; i < 2 + (t > .5); i++) { dot(x + i, y, d + .2, FROTH[0]); dot(x + i, y + 1, d + .2, FROTH[1]); } } }
  const o = m.hordes?.armor?.men[0], run = battle.train?.run;
  if (o && run) { const x = run.x - run.dir * GUN_WAGON; if (Math.abs(x) < 34) { const p = project(x, trackOf(run.dir), .75), f = heavyGuns[3 * TANK_DIRS + tankDir(o.turret)] || heavyGuns[tankDir(o.turret)]; drawBody(f, Math.round(p.sx - left - (o.recoil > 0 ? Math.cos(o.turret + .785) * 2 : 0)), Math.round(p.sy) - top, p.d + 1.2); } }
}
function bossBar(o, left, top) { // what he has left; the tiger has the badge of a tank
  const p = project(o.x, o.y, 0), big = { giant: 58, general: 40, armor: 44 }[o.squad.horde], x = Math.round(p.sx) - left, y = Math.round(p.sy) - top - big, w = 34;
  flat(x - w / 2 - 1, y, w + 2, 6, INK); flat(x - w / 2, y + 1, Math.ceil(w * clamp(o.hp / o.max, 0, 1)), 4, RED);
}
{
  const over = MISSION_PLAY.zombie.over, ground = drawMissionGround;
  MISSION_PLAY.zombie.over = (m, left, top) => { over(m, left, top); for (const s of squads) if (s.horde && DEAD[s.horde].boss && s.horde !== 'tiger') for (const o of s.men) bossBar(o, left, top); };
  drawMissionGround = (left, top) => { ground(left, top); if (undead()) drawHaunt(battle.mission, left, top); };
}

// The rule that only the avenue of the dead has: the great surge. Every minute or so a siren, and then a front of them right across the street, as wide as it is and many deep.
// Goes with zombieavenue.js. What it keeps is plain data in battle.mission.surge: at (when the next one comes), n (how many have come), left and load (of the one coming in), told.
const SURGE = {
  first: 38, every: [66, 50], ripe: 12,   // seconds to the first one, and between two at the beginning and after so many of them
  warn: 9, long: 5,                       // seconds from the siren to the first of them, and in which all of them come in
  many: [90, 28, 420],                    // how many come in the first one, how many more each time, at most
  pace: [1.15, .22], from: [-34, 2.6],    // steps of the common ones, more alike than usual so that they stay a front; where they begin and how deep
};
const surgeOf = m => m.surge ||= { at: SURGE.first, n: 0, left: 0, load: 0, told: false };
function stepSurge(m, dt) {
  const r = surgeOf(m), lost = m.gates.every(g => g.hp <= 0 || g.x > chart.lines[0]);
  if (lost !== !!m.fellBack) { m.fellBack = lost; if (lost && !m.told.inner) { m.told.inner = true; hear('alarm'); tell('바깥 벽이 무너졌습니다. 안쪽 벽에서 버티세요'); } }
  if (!r.told && battle.time > r.at - SURGE.warn) { r.told = true; hear('siren'); shakeFrom(chart.lines[0], 0, .35); tell(`${SURGE.warn}초 뒤 좀비 대군이 대로를 가득 메우고 몰려옵니다`); }
  if (battle.time < r.at) return;
  if (r.told && !r.left && !r.load) { r.left = Math.round(manyOf(SURGE.many, r.n, m) * (m.more || 1)); r.load = 0; r.all = r.left; shakeFrom(chart.lines[0], 0, .5); }
  r.load += dt * r.all / SURGE.long;
  let room = mostDead() - deadCount();
  for (; r.load >= 1 && r.left > 0; r.load--) {
    r.left--;
    if (room-- <= 0) continue; // the street is full
    const kind = kindNow(battle.time - ZOMBIE.first), o = rouse(kind, ...freeNear(SURGE.from[0] + Math.random() * SURGE.from[1], (Math.random() * 2 - 1) * (chart.post[1] - .8)), .3 + Math.random() * .5);
    if (kind === 'walker') o.pace = SURGE.pace[0] + Math.random() * SURGE.pace[1];
  }
  if (r.left <= 0) { r.n++; r.left = r.load = 0; r.told = false; r.at = battle.time + lerp(...SURGE.every, Math.min(1, r.n / SURGE.ripe)); }
}
OWN.avenue = {
  step: stepSurge, first: m => m.surge?.told, // first: this news before that of broken gates
  news(m) {
    const r = m.surge; if (!r) return null;
    if (r.told) return r.left > 0 ? ['좀비 대군이 쏟아져 들어옵니다', 'bad'] : [`좀비 대군까지 ${Math.max(1, Math.ceil(r.at - battle.time))}초`, 'bad'];
    const big = ZOMBIE.tiger * (m.tigers + 1) - battle.time, next = Math.ceil(r.at - battle.time);
    return big < ZOMBIE.warn ? null : [`다음 대군까지 ${next}초`, next > 30 ? '' : 'good'];
  },
};
