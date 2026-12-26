// Zombie defence: what the weapon pits can become once every one of them stands at level 3.
//   two ways     at level 4 each weapon takes one of two ways, for good: p.way is 1 or 2 on the pad, nothing before. To change it, clear the pit
//   no end       every level after that adds a share of damage, and costs more than the one before
//   more pits    each map has two more places. They are no pads until somebody pays: a place has the number PITS.at + n until then, and p.spare = n on the pad it becomes
// All numbers are in PITS. What is bought: raiseGun(k, way), openPit(k), each with whyNoRaise(p, way), whyNoPit(k) and padPrice(type, level), pitPrice().
// State: p.way, p.spare and p.by.might on the pad, and battle.mission.pits = { later, told }. All of it plain data, and an older save goes on without it.
// The weapons themselves are in zombieguns.js, the sheet of a pit in zombiescreen.js.
'use strict';
const PITS = {
  price: { mg: 600, flame: 750, mortar: 800, at: 800, quad: 1500, how: 1800 }, // of level 4, whichever way it goes
  next: [.8, 1.17],                    // level 5 costs this share of level 4, and each one after that so many times the one before
  more: .1,                            // what each level from the fifth on adds, as a share of the damage at level 4
  crew: 4,                             // a fresh crew costs a share of the levels up to this one only
  dig: [2000, 4500],                   // the first and the second new pit, without a weapon
  at: 100, fires: 70,                  // the number of the first place; how many fires may burn at a time before no new ones are laid
  // Whatever a way does not say is as in GUNS at level 3. how: what the bullets are to armour, see softness(); w: another shell from WEAPONS; salvo: shells in a row, seconds between two;
  // embers: fires left where it lands, how far apart, seconds they burn, times the heat of an ordinary one; split: bomblets, how far they fly, which; pop: it goes off where it hits; nth: only each so-manyth round does
  ways: {
    mg: [{ name: '수랭식 총열', line: '과열 없이 쉬지 않고 쏩니다', damage: 74, through: 3, burst: 60, gap: .045, every: .07, heat: 0 },
      { name: '철갑탄', line: '철모와 방패, 강철까지 뚫습니다', damage: 62, through: 5, how: 'pierce' }],
    flame: [{ name: '네이팜', line: '태운 자리가 한참 동안 계속 탑니다', power: 2, embers: [5, 2.2, 8, 3.2] },
      { name: '고압 분사기', line: '훨씬 멀리, 더 자주 뿜습니다', range: 15, arc: 1.4, every: .3, power: 3.6 }],
    mortar: [{ name: '소이탄', line: '떨어진 자리에 불이 남습니다', embers: [4, 1.9, 7, 5] },
      { name: '연속 포격', line: '한 번에 세 발씩 쏩니다', salvo: [3, .28], every: 1.8 }],
    at: [{ name: '고폭탄', line: '맞은 자리에서 터져 떼를 쓸어버립니다', damage: 600, pop: 'padshell' },
      { name: '텅스텐탄', line: '두 배로 세게 꿰뚫습니다. 보스에 강합니다', damage: 1150, through: 14, range: 29, every: 1.35 }],
    quad: [{ name: '탄띠 급탄', line: '장전하느라 멈추는 일이 거의 없습니다', damage: 72, gap: .03, mag: 900, load: 1.5 },
      { name: '시한신관', line: '포탄이 떼 속에서 잇따라 터집니다', damage: 68, mag: 150, pop: 'padflak', nth: 4 }],
    how: [{ name: '집속탄', line: '작은 폭탄 일곱 발이 넓게 흩어져 터집니다', split: [7, 5, 'padlet'], every: 4.4 },
      { name: '초중량탄', line: '훨씬 크게 터집니다. 보스에 강합니다', w: 'padhuge', every: 4.8 }],
  },
  spare: { // x, y and where it points, clear of the walls, the crates and the other pits
    zombie: [[7.2, 3.9, .5], [-7.2, -3.9, .5 - Math.PI]],
    'zombie-station': [[2.3, -4.7, -Math.PI / 2], [-2.3, 4.7, Math.PI / 2]],
    'zombie-marsh': [[3.8, -7.1, -Math.PI / 2], [-3.6, 7.1, Math.PI / 2]],
    'zombie-avenue': [[11.6, -11, Math.PI - .25], [11.6, 11, Math.PI + .25]], // behind the inner wall, where the fight ends
  },
};
for (const type in PITS.ways) for (const way of PITS.ways[type]) Object.setPrototypeOf(way, GUNS[type]);
Object.assign(WEAPONS, {
  padshell: { kind: 'at', blast: 2.9, soft: 260, pierce: 60, wreck: 0, fear: 0, size: .95 },
  padflak: { kind: 'at', blast: 1.9, soft: 120, pierce: 40, wreck: 0, fear: 0, size: .55 },
  padlet: { kind: 'mortar', flight: .55, high: 3.2, blast: 2.8, soft: 300, pierce: 300, wreck: 0, fear: 0, size: .85 },
  padhuge: { kind: 'heavy', flight: 1.5, high: 10, blast: 7.6, soft: 1250, pierce: 6000, wreck: 0, fear: 0, size: 2.9, scatter: .5 },
});
const pitGun = p => p.way ? PITS.ways[p.type][p.way - 1] : GUNS[p.type]; // the numbers this weapon has now
const shellOf = p => WEAPONS[pitGun(p).w || 'pad' + p.type + Math.min(p.level, 3)];
function wayPrice(type, level) { // from level 4 on, see padPrice()
  let v = PITS.price[type];
  for (let l = 5; l <= level; l++) v = Math.round(v * (l === 5 ? PITS.next[0] : PITS.next[1]) / 10) * 10;
  return dealNow(v);
}
const mightAt = level => 1 + Math.max(0, level - 4) * PITS.more;

/* ---------- a level more ---------- */
function whyNoRaise(p, way = 0) {
  if (!p?.type) return '빈 포좌입니다';
  if (p.hp <= 0) return '사수를 먼저 배치하세요';
  if (way && p.level !== 3) return p.level > 3 ? '이미 고른 갈래가 있습니다' : '3단계까지 먼저 강화하세요';
  if (!way && p.level === 3) return '두 갈래 중 하나를 고르세요';
  return funds() < padPrice(p.type, p.level + 1) ? '자금이 모자랍니다' : '';
}
function raiseGun(k, way = 0) { // way: 1 or 2, from level 3 to 4 only
  const p = battle.mission.pads[k], why = whyNoRaise(p, way);
  if (why) return why;
  stock[0].manpower -= padPrice(p.type, ++p.level);
  if (way) p.way = way;
  p.by.might = mightAt(p.level);
  p.hp = ZOMBIE.crew; p.heat = p.burst = 0; p.hot = false; p.mag = val(pitGun(p).mag, p) || 0;
  return '';
}

/* ---------- one pit more ---------- */
const pitsOf = m => m.pits ||= { later: [], told: false };
const pitPrice = () => dealNow(PITS.dig[Math.min(battle.mission.pads.filter(p => p.spare !== undefined).length, PITS.dig.length - 1)]);
function pitSpots() { // the places of this map where nobody has paid yet, in the shape of a pad
  if (!undead() || battle.lesson || battle.demo) return [];
  return (PITS.spare[chart.key] || []).flatMap(([x, y, face], n) => battle.mission.pads.some(p => p.spare === n) ? [] : [{ k: PITS.at + n, x, y, face, shut: true, type: null, level: 0, hp: 0 }]);
}
const padAt = k => k < PITS.at ? battle.mission.pads[k] : battle.mission.pads.find(p => p.spare === k - PITS.at) || pitSpots().find(p => p.k === k); // also by the number of the place it was
const whyNoPit = k => !pitSpots().some(p => p.k === k) ? '이미 만든 포좌입니다' : funds() < pitPrice() ? '자금이 모자랍니다' : '';
function openPit(k) {
  const why = whyNoPit(k);
  if (why) return why;
  const m = battle.mission, { x, y, face } = padAt(k);
  stock[0].manpower -= pitPrice();
  m.pads.push({ k: m.pads.length, x, y, face, yaw: face, type: null, level: 0, hp: 0, spare: k - PITS.at });
  layFloor(m.pads.at(-1)); hear('dig', x, y);
  return '';
}
let floored = false; // boards have been laid that are not on the map itself
function layFloor(p) { // the same boards as under the others
  if (!cleanFloor) return;
  const g = project(p.x, p.y, 0), x0 = Math.max(0, Math.floor(g.sx) - 22), x1 = Math.min(MAP_W, Math.ceil(g.sx) + 23), y0 = Math.max(0, Math.floor(g.sy) - 12), y1 = Math.min(MAP_H, Math.ceil(g.sy) + 13);
  for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) { const q = unproject(ix + .5, iy + .5), c = mapKit.padFloor([p], q.x, q.y, ix, iy), i = iy * MAP_W + ix; if (c && map.kinds[i]) { map.floor[i] = c; map.bare[i] = 1; } }
  floored = true; compose(x0, y0, x1, y1);
}
savePart('pits', () => 0, () => { if (undead()) for (const p of battle.mission.pads) if (p.spare !== undefined) layFloor(p); });

/* ---------- what a way adds to a shot ---------- */
function forkShot(p, g, x, y, late = 0) { // it lands at x, y in so many seconds
  if (g.nth && p.mag % g.nth) return;
  const list = pitsOf(battle.mission).later, at = battle.time + late, by = p.by;
  const round = (n, wide, f) => { const from = Math.random() * 6.283; for (let k = 0; k < n; k++) { const a = from + k / n * 6.283, r = wide * (.45 + Math.random() * .55); f(x + Math.cos(a) * r, y + Math.sin(a) * r); } };
  if (g.pop) list.push({ at, w: g.pop, x, y, by });
  if (g.split) round(g.split[0], g.split[1], (a, b) => list.push({ at, w: g.split[2], from: [x, y], x: a, y: b, by }));
  if (g.embers) { const [n, wide, long, power] = g.embers, hot = { ...by, power }; round(n, wide, (a, b) => list.push({ at, long, x: a, y: b, by: hot })); }
}
function stepPits(m) {
  const q = pitsOf(m);
  if (!q.told && battle.time % 1 < .05 && m.pads.every(p => p.type) && pitSpots().length && funds() >= pitPrice()) { q.told = true; hear('ready'); tell('자물쇠 표시를 누르면 포좌를 하나 더 만들 수 있습니다'); }
  if (!q.later.length) return;
  const due = q.later.filter(b => battle.time >= b.at); q.later = q.later.filter(b => battle.time < b.at);
  for (const b of due) {
    const w = b.w && WEAPONS[b.w], { x, y, by } = b;
    if (!w) { flames(); if (battle.fires.length < PITS.fires && !navAt(x, y) && kindAt(x, y) !== KIND_WATER) battle.fires.push({ x, y, team: 0, by, age: 0, long: b.long, seed: Math.random() * 99 | 0 }); }
    else if (b.from) shells.push({ x0: b.from[0], y0: b.from[1], x, y, age: 0, team: 0, by, w });
    else burst({ x, y, team: 0, by, w });
  }
}
{
  const heal = healGround, booms = stepBooms, hurt = wound;
  healGround = () => { if (floored) { floored = false; freshCraters.push([0, 0]); } heal(); }; // it puts the untouched ground back only if there are marks on it
  stepBooms = m => { booms(m); stepPits(m); };
  wound = (o, d, by) => hurt(o, by?.might ? d * by.might : d, by); // the levels without end: everything this weapon does, its fires and bomblets too
}

/* ---------- signs ---------- */
const PIT_DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function levelSign(p, x, y, color) { // from level 4 on a number instead of stripes, with a mark for the way it went
  const text = String(p.level), w = text.length * 4 + 6;
  x -= w >> 1; y -= 2;
  flat(x, y, w, 9, INK); flat(x + 1, y + 1, 2, 7, p.way === 1 ? AMBER : PIT_BLUE);
  for (let n = 0; n < text.length; n++) for (let i = 0; i < 15; i++) if (PIT_DIGITS[text[n]][i] === '1') flat(x + 5 + n * 4 + i % 3, y + 2 + (i / 3 | 0), 1, 1, color);
}
const PIT_BLUE = rgb(112, 190, 232), PIT_LOCK = ['..###..', '.#...#.', '.#...#.', '#######', '#######', '###.###', '###.###', '#######'];
{
  const over = MISSION_PLAY.zombie.over, ground = drawMissionGround;
  MISSION_PLAY.zombie.over = (m, left, top) => {
    const list = battle.over ? [] : pitSpots(), can = list.length && funds() >= pitPrice(), lift = can && !STILL ? (clock * 3 | 0) % 2 : 0;
    for (const s of list) {
      const p = project(s.x, s.y, 0), x = Math.round(p.sx) - left - 3, y = Math.round(p.sy) - top - 11 - lift;
      for (const [grow, c] of [[1, INK], [0, can ? YELLOW : WHITE]]) PIT_LOCK.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') flat(x + i - grow, y + j - grow, 1 + grow * 2, 1 + grow * 2, c); });
    }
    over(m, left, top);
  };
  drawMissionGround = (left, top) => {
    if (undead()) for (const s of pitSpots()) for (let a = 0; a < 6.283; a += .42) groundDot(s.x + Math.cos(a) * 1.55, s.y + Math.sin(a) * 1.55, WHITE, left, top); // staked out
    ground(left, top);
  };
}
