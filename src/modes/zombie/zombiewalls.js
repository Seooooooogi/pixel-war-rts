// Zombie defence: what pay can do for the post itself. Barricades go from wood to steel plate to concrete, and the building in the middle is repaired and reinforced.
//   a gate        g.tier in battle.mission.gates: what its boards are made of, 0 wood when it is missing. It stays when the gate is broken
//   the building  battle.mission.post: { level, fixes, mended }. A level lowers what every blow takes (see hurtBunker below), so house.full, which saves and the online check rely on, is never touched
//   pictures      a barricade's things have two stages for each material: standing and broken (showGate() in zombiedead.js). Round the building stand up to three things made ['post', n]
// What a purchase does is workPost(k, act): '' or the reason why not; postPrice(k, act) says what it costs. The screen gives postOrder(k, act), which travels online too: k is the number of a gate or -1 for the building, act 'fix' or 'raise'. The sheet is in zombiewallscreen.js.
'use strict';
const POSTWORK = {
  gate: {
    name: ['나무', '철판', '콘크리트'], hp: [ZOMBIE.gate, 1500, 2800],
    price: [0, 250, 700], fix: [80, 180, 360], climb: .15, // to make it of this; to put a whole one up again, less when only part of it is gone; and by how much of itself that grows with each whole one paid for, wherever it stands
    blows: [1, 3, 6], every: 1.6,                  // how many blows of a big one it takes, and seconds between two of them
  },
  heart: {
    part: .25, fix: [200, 1.35],                   // share of its health that a repair gives back; price of the first repair, and how many times climbed each next one is
    raise: [500, 1.6], tough: .2,                  // the same for reinforcing; how much more it stands for each level
  },
  hint: [180, 1.5],                                // from this second on, and with so many times the price in hand, a player who has not found any of it is told once
};
const gateFull = g => POSTWORK.gate.hp[g.tier || 0], postOf = m => m.post ||= { level: 0, fixes: 0, mended: 0 };
const climbed = ([first, times], n) => { let v = first; for (; n > 0; n--) v *= times; return dealNow(v); }; // not **: browsers differ in its last digit
function postPrice(k, act) { // 0 when there is nothing to pay for
  const m = battle.mission, rule = POSTWORK.gate, g = m.gates[k], tier = g?.tier || 0;
  if (k === -1) return act === 'raise' ? climbed(POSTWORK.heart.raise, postOf(m).level) : climbed(POSTWORK.heart.fix, postOf(m).fixes);
  return act === 'raise' ? dealNow(rule.price[tier + 1] || 0) : Math.ceil((chart.deal ?? 1) * rule.fix[tier] * (1 + postOf(m).mended * rule.climb) * (1 - g.hp / gateFull(g)));
}
function whyNotPost(k, act) { // a word why not, or nothing when it can be done
  const m = battle.mission, g = m.gates[k], house = bunkerOf();
  if (act !== 'fix' && act !== 'raise' || !g && k !== -1) return '알 수 없는 명령입니다';
  if (k === -1) { if (!house || house.hp <= 0) return '이미 무너졌습니다'; if (act === 'fix' && house.hp >= house.full) return '부서진 곳이 없습니다'; }
  else if (act === 'raise' && !postPrice(k, act)) return '더 강화할 수 없습니다';
  else if (act === 'fix' && g.hp >= gateFull(g)) return '부서진 곳이 없습니다';
  else if (g.hp <= 0 && crowdAt(g.x, g.y, 2.4)) return '문에 좀비가 있습니다';
  return funds() < postPrice(k, act) ? '자금이 모자랍니다' : '';
}
function workPost(k, act) {
  const m = battle.mission, why = whyNotPost(k, act), g = m.gates[k];
  if (why) return why;
  stock[0].manpower -= postPrice(k, act); m.told.walls = true;
  if (k !== -1) { if (act === 'raise') g.tier = (g.tier || 0) + 1; else postOf(m).mended += 1 - g.hp / gateFull(g); g.hp = gateFull(g); showGate(g); return ''; }
  if (act === 'raise') { postOf(m).level++; showPost(); return ''; }
  const house = bunkerOf(); postOf(m).fixes++;
  house.hp = Math.min(house.full, house.hp + house.full * POSTWORK.heart.part);
  if (house.hp >= house.full * .66) { setStage(house, 0); embers = embers.filter(e => e.house !== house); } // as in batter()
  return '';
}
function postOrder(k, act) { // also what the friend's page asks for, so nothing is taken on trust
  if (!undead() || battle.over) return false;
  const why = workPost(k, act);
  if (why && !hushed) { hear('no'); say(why); } // the friend was quicker
  return !why;
}

/* ---------- what changes for the dead ---------- */
const barred = o => battle.mission.gates.some(g => g.hp > 0 && Math.hypot(g.x - o.x, g.y - o.y) < 2.6 && (g.x - o.x) * Math.cos(o.yaw) + (g.y - o.y) * Math.sin(o.yaw) > 0); // a big one on tracks stops before boards that still stand
{
  const blow = hurtGate, bite = hurtBunker, every = stepUndead;
  hurtGate = (g, d) => { // false: a blow of a big one that has not fallen yet
    if (d < 1e5 || !g.tier) return blow(g, d);
    if (battle.time - (g.rammed ?? -9) < POSTWORK.gate.every) return false;
    g.rammed = battle.time; hear('stone', g.x, g.y); blow(g, gateFull(g) / POSTWORK.gate.blows[g.tier] + .01);
  };
  hurtBunker = (d, x, y) => bite(d / (1 + (battle.mission.post?.level || 0) * POSTWORK.heart.tough), x, y);
  stepUndead = dt => {
    every(dt);
    const m = battle.mission, [from, times] = POSTWORK.hint;
    if (!m.told.walls && battle.time > from && !battle.lesson && funds() > POSTWORK.gate.price[1] * times) { m.told.walls = true; tell(`문이나 ${josa(chart.heart, '을', '를')} 누르면 자금으로 고치고 강화할 수 있습니다`); }
  };
}

/* ---------- pictures ---------- */
function gateWorks(stage, px, py, along, seed) { // one piece of a barricade that is no longer wood: 2 steel plate, 4 concrete, 3 and 5 the same broken
  const PLATE = seed % 2 ? [122, 134, 146] : [138, 150, 160], CONCRETE = [178, 174, 162], IRON = [84, 92, 102], hard = stage > 3;
  if (stage % 2) { flattened(px - .5, py - .5, px + .5, py + .5, seed, hard ? CONCRETE : PLATE, hard ? RUBBLE : IRON); if (hard) for (let k = 0; k < 7; k++) sphere(px + (hash(k, seed) - .5) * 1.2, py + (hash(k, seed + 1) - .5) * 1.2, .1, .12 + hash(k, seed + 2) * .14, CONCRETE, 'rough'); return; }
  const P = (u, v, z) => along ? [px + u, py + v, z] : [px + v, py + u, z], wall = (half, thick, low, high, c) => box(px - (along ? half : thick), py - (along ? thick : half), low, px + (along ? half : thick), py + (along ? thick : half), high, c, seed);
  if (hard) {
    wall(.66, .34, 0, .5, CONCRETE); wall(.64, .22, .5, 1.3, CONCRETE);
    for (let u = -.62; u <= .62; u += .04) for (let z = 1.06; z < 1.24; z += .04) plot(...P(u, .24, z), rampOf((u + z + 9) * 2.4 % 1 < .5 ? [238, 190, 62] : [86, 78, 82])[3]); // yellow and black, so that it is told from the walls
    for (const u of [-.4, .4]) capsule(P(u, 0, 1.3), P(u, 0, 1.5), .05, .05, () => IRON, 'solid');
  } else {
    for (const u of [-.5, .5]) capsule(P(u, -.45, .02), P(u, -.05, 1.1), .09, .08, () => WOOD, 'solid'); // props behind it
    wall(.67, .08, .06, 1.36, PLATE);
    for (const z of [.2, .72, 1.24]) for (const u of [-.56, -.2, .2, .56]) sphere(...P(u, .1, z), .055, IRON, 'solid');
  }
  for (let u = -.6; u <= .6; u += .2) { castShadow(...P(u, 0, .4), .24); castShadow(...P(u, 0, 1), .24); }
}
function postThing(n) { // 1 sandbags round the foot of the building, 2 steel plates on its walls, 3 blocks of concrete at its corners. They block no cells, so the ways stay as they are
  const [cx, cy] = coreAt(), CONCRETE = [178, 174, 162], PLATE = [132, 144, 154];
  thing('still', [cx - 3, cy - 3, cx + 3, cy + 3], 2, () => {
    for (const s of [-1, 1]) for (const along of [true, false]) {
      const at = (a, out, z) => along ? [cx + a, cy + s * out, z] : [cx + s * out, cy + a, z];
      if (n === 1) for (let row = 0; row < 2; row++) for (let a = -2 + row * .25; a <= 2.01 - row * .25; a += .5) { capsule(at(a - .12, 2.35, .2 + row * .32), at(a + .12, 2.35, .2 + row * .32), .22, .22, () => (a * 2 + row & 1) ? SAND : [196, 170, 120], 'solid'); castShadow(...at(a, 2.35, .3), .3); }
      if (n === 2 && s > 0) for (const a of [-1.15, 1.15]) { const [x, y] = at(a, 2.02, 0), [w, t] = along ? [.62, .06] : [.06, .62]; box(x - w, y - t, .7, x + w, y + t, 1.6, PLATE, 5); for (const u of [-.48, .48]) for (const z of [.84, 1.46]) sphere(...at(a + u, 2.1, z), .05, [84, 92, 102], 'solid'); }
      if (n === 3 && along) for (const a of [-2.45, 2.45]) { const [x, y] = at(a, 2.45, 0); box(x - .38, y - .38, 0, x + .38, y + .38, .7, CONCRETE, 7); box(x - .26, y - .26, .7, x + .26, y + .26, 1.25, CONCRETE, 9); shadowBox(x - .38, y - .38, x + .38, y + .38, 1); }
    }
  });
}
saveMaker('post', postThing); // savestate.js
function showPost() { // what is still missing for the level reached
  for (let n = things.filter(t => t.made?.[0] === 'post').length + 1; n <= Math.min(3, postOf(battle.mission).level); n++) {
    postThing(n); const t = things.at(-1); t.made = ['post', n]; pictureOf(t);
    const [x0, y0, x1, y1] = t.box; compose(Math.max(0, x0 - 5), Math.max(0, y0 - 5), Math.min(MAP_W, x1 + 5), Math.min(MAP_H, y1 + 5));
  }
}
