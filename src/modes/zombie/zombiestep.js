// Zombie defence: pay, the air raid, fresh men, every step, and what is different from other battles.
'use strict';
/* ---------- pay, chains and the air raid ---------- */
const raidNeed = m => (ZOMBIE.bombs.need + ZOMBIE.bombs.more * m.raids) * (chart.toll ?? 1);
function reward(o) { // one of them is down
  if (battle.over) return;
  const m = battle.mission, k = DEAD[o.squad.horde], pay = k.pay * ((k.boss ? chart.prize : 0) || (chart.pay ?? 1)) * ZOMBIE.level.pay[m.level] / EASE * (m.share || 1), by = o.slain || 'other'; // the fewer they are, the more each brings in
  if (k === DEAD.bomber) m.booms.push({ x: o.x, y: o.y, at: battle.time + .12, by });
  if (k.last) k.last(o, m);
  if (by === 'self') return; // he got where he wanted to go
  m.kills++; m.earned += pay; stock[0].manpower += pay; m.tally[by] = (m.tally[by] || 0) + 1;
  m.chain = battle.time - m.chainAt < ZOMBIE.bombs.chain ? m.chain + 1 : 1; m.chainAt = battle.time; m.best = Math.max(m.best, m.chain);
  if (by !== 'raid') { const was = m.gauge; m.gauge = Math.min(raidNeed(m), m.gauge + (k.boss ? 40 : 1) * (1 + Math.min(m.chain, 60) / 60)); if (was < raidNeed(m) && m.gauge >= raidNeed(m)) { hear('ready'); tell('폭격 준비 완료. 떼가 뭉친 곳에 부르세요'); } }
  if (k.boss) { shakeFrom(o.x, o.y, 1); tell(`${josa(k.name, '을', '를')} 쓰러뜨렸습니다. 자금 ${Math.round(pay)}을 받았습니다`); m.tigersDown = (m.tigersDown || 0) + 1; }
}
function stepBooms(m) { // what the bomber carried: it spares nobody
  const now = m.booms.filter(b => battle.time >= b.at); m.booms = m.booms.filter(b => battle.time < b.at);
  for (const b of now) {
    burst({ x: b.x, y: b.y, team: NONE, by: { pad: b.by, team: 0, type: 'mortar', men: [], id: -9, rank: 0, state: 'hold' }, w: WEAPONS.deadbomb });
    for (const g of m.gates) if (Math.hypot(g.x - b.x, g.y - b.y) < 3.4) hurtGate(g, 260);
    for (const p of m.pads) if (p.type && p.hp > 0 && Math.hypot(p.x - b.x, p.y - b.y) < 3) hurtPad(p, 130);
    if (square(b.x, b.y) < 4) hurtBunker(70, b.x, b.y);
  }
}
function callRaid(x, y, yaw) { // three planes side by side
  const m = battle.mission; m.gauge = 0; m.raids++;
  for (const [k, off] of ZOMBIE.bombs.lines.entries()) { const cx = x - Math.sin(yaw) * off, cy = y + Math.cos(yaw) * off; air().list.push({ team: 0, x: cx, y: cy, yaw, left: ZOMBIE.bombs.fuse + Math.abs(k - 1) * .25, dropped: 0, felled: [], heard: k !== 1, warned: new Map(), marks: Array.from({ length: AIR.bombs }, (_, n) => bombAt(cx, cy, yaw, n, AIR.scatter)) }); }
  return true;
}

/* ---------- fresh men ---------- */
const troopTerms = type => { const u = unitOf(0, type), [manpower, time] = TROOPS[type] || [9999, 1]; return { ...u, manpower, time, fuel: 0 }; };
function whyNoTroops(type) {
  if (!(type in TROOPS)) return '여기서는 뽑을 수 없습니다';
  if (queues[0].length >= ZOMBIE.troops.queue) return '대기열이 가득 찼습니다';
  if (headcount(0) + missing(0) + room(type, 0) > menCap()) return '진지가 가득 찼습니다';
  return funds() < TROOPS[type][0] ? '자금이 모자랍니다' : '';
}
function stepTroops(dt) { // they come out of the bunker, as from a headquarters
  const q = queues[0][0];
  if (!q || (q.left -= dt) > 0) return;
  queues[0].shift();
  const s = missionSquad(0, q.type, ...freeNear(BASES[0][0], BASES[0][1] + 1, gridOf(q.type)), chart.lines ? Math.PI : Math.PI / 2);
  hear('ready'); tell(`${s.name} 도착`);
}

function restock(m) { // the two first squads are never gone for good
  for (const type of ['rifle', 'flamer']) if (!squads.some(s => !s.team && s.type === type && s.men.length)) { // lost: others come up from the bunker
    m.gone ||= {}; m.gone[type] ??= battle.time;
    if (battle.time - m.gone[type] > ZOMBIE.back) { delete m.gone[type]; const s = missionSquad(0, type, ...freeNear(BASES[0][0], BASES[0][1]), .8); hear('ready'); tell(`${s.name} 도착`); }
  }
}

/* ---------- every step ---------- */
function stepUndead(dt) {
  const m = battle.mission, house = bunkerOf();
  m.left = battle.time; stock[0].fuel = 999; score = [MATCH.score, MATCH.score];
  spawnDead(m, dt); stepRising(m); stepBooms(m); stepLobs(m); OWN[chart.own]?.step(m, dt);
  for (const p of m.pads) if (p.type && p.hp > 0) stepGun(p, dt);
  for (const s of squads) if (!s.team && s.state === 'hold' && s.men.length) { // hands on the boards, once nothing bites
    const g = m.gates.find(g => g.hp < gateFull(g) && Math.hypot(g.x - s.x, g.y - s.y) < 4.5);
    s.mends = !!g && battle.time - (g.hitAt ?? -9) > 1.2 && !crowdAt(g.x, g.y, 2.4);
    if (s.mends) { g.hp = Math.min(gateFull(g), g.hp + mendNow() * s.men.length * dt); showGate(g); if ((s.knock = (s.knock || 0) - dt) < 0) { s.knock = .5; hear('dig', g.x, g.y); } }
  }
  stepTroops(dt);
  stepPact(m, dt); // zombiefire.js
  restock(m);
  if (battle.time - m.chainAt > ZOMBIE.bombs.chain && m.gauge < raidNeed(m)) { m.chain = 0; m.gauge = Math.max(0, m.gauge - ZOMBIE.bombs.fade * dt); }
  if ((m.moan = (m.moan || 0) - dt) < 0) { m.moan = 1.4 + Math.random() * 2.2; const all = squads.filter(s => s.horde && s.men.length), s = all[Math.random() * all.length | 0]; if (s) { const o = s.men[Math.random() * s.men.length | 0]; hear('groan', o.x, o.y); } }
  m.done = house ? Math.max(0, house.hp / house.full) : 0;
  battle.record.note = `${missionClock(Math.floor(battle.time))} 버팀, ${m.kills}마리 처치`;
  if (!house || house.hp <= 0) { battle.over = 'lost'; battle.how = 'mission'; m.why = `${josa(chart.heart, '이', '가')} 무너졌습니다.`; }
}
MISSION_PLAY.zombie = {
  clock: '버틴 시간',
  begin: beginZombies,
  step() {}, pull: () => 0, marks: () => [], spot: () => { const [x, y] = chart.view || coreAt(); return { x, y }; },
  news(m) {
    const rules = OWN[chart.own], counts = q => !m.fellBack || q.x > chart.lines[0] + 5; // fellBack: the outer wall is lost, and nobody is sent there any more
    const broken = m.gates.filter(g => g.hp <= 0 && counts(g)).length, down = m.pads.filter(p => p.type && p.hp <= 0 && counts(p)).length;
    if (battle.time - (m.soreAt ?? -9) < 2) return [`${josa(chart.heart, '이', '가')} 공격받고 있습니다`, 'bad'];
    if (battle.time < ZOMBIE.first) return [battle.lesson ? '노란 표시를 따라 해 보세요' : '포좌를 눌러 무기를 놓으세요', ''];
    if (rules?.first?.(m)) return rules.news(m);
    if (down) return [`쓰러진 사수 ${down}곳. 포좌를 눌러 다시 배치하세요`, 'bad'];
    if (broken) return [`문 ${broken}곳이 뚫렸습니다. 문을 누르거나 분대를 세워 고치세요`, 'bad'];
    if (battle.lesson) return ['노란 표시를 따라 해 보세요', '']; // nothing comes by itself in one
    const t = battle.time - ZOMBIE.first, x = t % (tideOf().rise + tideOf().ebb), big = ZOMBIE.tiger * (m.tigers + 1) - battle.time, side = [...new Set(m.open.slice(0, 2).map(graveSide))].join(', ');
    const own = OWN[chart.own]?.news?.(m); if (own) return own;
    if (big < ZOMBIE.warn) return [`${bossesAt(m.tigers + 1).map(k => DEAD[k].name).join(', ')}까지 ${Math.ceil(big)}초`, 'bad'];
    return x > tideOf().rise ? ['잠시 잦아듭니다. 지금 고치고 강화하세요', 'good'] : [`${side}에서 몰려옵니다`, ''];
  },
  amount: m => `${chart.heart.split(' ').at(-1)} ${Math.ceil(m.done * 100)}%`,
  report: m => `${missionClock(Math.floor(battle.time))} 동안 좀비 ${m.kills}마리를 처치했습니다.`,
};

/* ---------- what is different from other battles ---------- */
{
  const match = stepMatch, whole = step, squad = stepSquad, man = stepMan, tank = stepTank, aim = pickTarget, fell = kill, hurt = wound, look = lookAround, bite = bulletBite, cover = coverBlast, hit = batter, burn = scorch, buyable = whyNot, digging = whyNotDig, calls = whyNoStrike, other = whyNoCall, spot = whyNotThere, fly = callStrike, scald0 = scald, crates = stepAirdrops, terms = termsOf;
  stepMatch = dt => undead() ? stepUndead(dt) : match(dt);
  step = dt => { if (undead()) { gridDead(); ourMen = men.filter(o => !o.team); officers = battle.mission.hordes?.officer?.men || []; } whole(dt); };
  stepSquad = (s, dt) => { if (!s.horde) return squad(s, dt); s.fear = 0; s.seenAt = battle.time; if (s.men.length) { s.x = s.men[0].x; s.y = s.men[0].y; } };
  stepMan = (o, dt) => o.squad.horde ? stepDead(o, dt) : man(o, dt);
  stepTank = (o, dt) => o.squad.horde === 'armor' ? stepArmor(o, dt) : o.squad.horde ? stepTiger(o, dt) : tank(o, dt);
  pickTarget = o => { // our squads: the nearest few first, and the first of them in the line of fire
    if (!undead()) return aim(o);
    const s = o.squad, r = s.type === 'flamer' && !torch(o) || s.type === 'rocket' && !launcher(o) ? WEAPONS.carbine.range : rangeOf(s), near = [], arc = s.type === 'mg' && armsOf(s).arc;
    if (o.vehicle || launcher(o)) { for (const q of squads) if (q.horde && DEAD[q.horde].boss) for (const big of q.men) if (Math.hypot(big.x - o.x, big.y - o.y) < r && clearShot(o, big)) return big; if (!o.vehicle) return null; } // what the armour-piercing weapons are for
    for (const q of squads) if (q.horde && !DEAD[q.horde].hard) for (const e of q.men) { const d = Math.hypot(e.x - o.x, e.y - o.y); if (d < r && (!arc || Math.abs(turnBy(s.face, angleTo(o, e))) < arc)) near.push([d + Math.random() * 2, e]); }
    near.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < Math.min(6, near.length); k++) if (clearShot(o, near[k][1])) return near[k][1];
    return null;
  };
  wound = (o, d, by) => { hurt(o, d, by); if (o.squad.horde && o.hp <= 0) o.slain ||= by?.pad || (by ? by.type : o.blown || 'raid'); };
  kill = o => {
    const inside = undead() && o.squad.men.includes(o); fell(o);
    if (!inside) return;
    if (o.squad.horde) reward(o); else if (!o.vehicle && !battle.fires?.some(f => Math.hypot(f.x - o.x, f.y - o.y) < 1.5)) layDown(battle.mission, o.x, o.y);
  };
  lookAround = t => { if (!undead()) return look(t); seen[t].fill(1); for (const s of squads) s.seenAt = battle.time; };
  bulletBite = (w, o, m) => o.squad.horde ? softness(o, 'ball') : bite(w, o, m);
  scald = (o, d, by) => scald0(o, o.squad.horde ? d * (by?.power || 1) * (DEAD[o.squad.horde].fire ?? 1) : d, by);
  coverBlast = (...a) => undead() ? [] : cover(...a);                                              // the post is not worn down by our own shells
  batter = (house, d, from) => { if (!undead() || (from && from.team === undefined)) hit(house, d, from); }; // only their blows count, see hurtBunker()
  scorch = (x, y) => { if (!undead() || (freshCraters.length < 40 && rimOf(x, y) > 1)) burn(x, y); };
  stepAirdrops = dt => { if (!undead()) crates(dt); };
  whyNot = (t, type) => undead() ? whyNoTroops(type) : buyable(t, type);
  termsOf = (t, type) => undead() && !t ? troopTerms(type) : terms(t, type);
  whyNotDig = (t, kind) => undead() && kind !== 'wire' && kind !== 'mine' ? '여기서는 철조망과 지뢰만 놓을 수 있습니다' : undead() && funds() < FORT[kind].manpower ? '자금이 모자랍니다' : digging(t, kind);
  whyNoStrike = t => !undead() ? calls(t) : battle.mission.gauge < raidNeed(battle.mission) ? `폭격 준비 ${raidShare()}%` : '';
  whyNoCall = (t, kind) => undead() && kind !== 'air' ? '여기서는 폭격만 부를 수 있습니다' : other(t, kind);
  whyNotThere = (t, x, y) => !undead() ? spot(t, x, y) : edgeOf(x, y) > .97 ? '전장 밖입니다' : '';
  callStrike = (t, x, y, yaw = flightTo(t, x, y)) => !undead() ? fly(t, x, y, yaw) : whyNoStrike(t) || whyNotThere(t, x, y) ? false : callRaid(x, y, yaw);
}
const raidShare = () => Math.floor(battle.mission.gauge / raidNeed(battle.mission) * 100);
savePart('undead', () => 0, () => { deadWays = null; if (undead()) for (const g of battle.mission.gates) showGate(g); });
