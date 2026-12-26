// What makes each battlefield a different fight. Both sides live by the same rules, and flags, bridges and headquarters stay where they were.
//   ford    the village: vehicles cross the river only by the bridge, and men wade slowly through the fords
//   rooms   the town: a squad in a house that overlooks a flag takes and holds it from the window
//   ice     the winter forest: shells break holes in the ice, which freeze over again
//   gale    the desert: a sandstorm sweeps over the field again and again, and nobody sees far
//   ambush  the hedgerows: a squad that keeps still behind a hedge is not seen, and its first shots hit better
//   port    the harbour: supply crates land on the quay between the canals all the time, and headquarters pay less
// Everything that belongs to a match is plain data in battle.ice, battle.gale and s.lurk, so it is saved with it.
'use strict';
const TERRAIN = {
  wade: .5,                                              // walking speed in a ford
  rooms: 7.5,                                            // how far from the flag such a house may be
  window: { allies: 1.35, soviet: 1.9, japan: 1.5 },                 // in the town the riflemen of these factions hit so much better from a house: only a few men have a view from there, which favours the Axis, whose single men shoot best
  ice: { hole: 1.35, freeze: 70, most: 8, cold: 45 },    // size of a hole, seconds until it is closed, how many at once, damage to a man who falls in
  gale: { first: 110, every: 150, lasts: 40, warn: 10, sight: .6 }, // sight: on top of the sandstorm in weather.js
  ambush: { still: 4, quiet: 6, hedge: 2.4, found: 5.5, burst: 3, aim: 1.5 }, // seconds without moving and without firing; how near the hedge; how near an enemy finds them; for how long the first shots are better, and how much
  port: { first: 60, every: [50, 70], strip: 6.6 },
};
Object.assign(MAPS[0], { ford: (x, y) => onFord(y) && Math.abs(x - streamX(y)) < streamHalf(y) + .2, about: '강을 사이에 둔 싸움. 차량은 다리로만 건너고 보병은 여울에서 느려진다', hint: '차량은 다리로만 강을 건넙니다. 여울에서는 보병이 느려집니다' });
Object.assign(MAPS[1], { rooms: true, sight: .8, about: '건물을 차지해 창가에서 거점을 점령하는 근접전', hint: '깃발이 보이는 가까운 건물에 들어가면 안에서도 거점을 점령할 수 있습니다' });
Object.assign(MAPS[2], { ice: true, about: '포탄이 떨어지면 얼음이 깨져 길이 끊기는 호수', hint: '포탄이 떨어지면 호수의 얼음이 깨집니다. 구멍은 1분쯤 지나면 다시 얼어붙습니다' });
Object.assign(MAPS[3], { gale: true, about: '모래폭풍이 반복해서 불어와 시야를 가리는 사막', hint: '모래폭풍이 불면 시야가 크게 줄어듭니다. 그때가 다가갈 기회입니다. 두 바위 언덕 위에서는 더 멀리 보이고 더 잘 맞힙니다' });
Object.assign(MAPS[4], { ambush: true, about: '산울타리 뒤에 숨어 기다리다 먼저 쏘는 매복전', hint: '산울타리 옆에 가만히 있는 보병은 적에게 보이지 않습니다' });
Object.assign(MAPS[5], { port: true, income: .8, about: '가운데 부두에 계속 떨어지는 보급 상자를 두고 다투는 항구', hint: '본부 보급이 적습니다. 가운데 부두에 떨어지는 상자를 차지하세요' });

function resetTerrain() { // from newBattle(), once the ground has healed
  if (iceLaid) { mapCells(); prepareNav(); }
  layDoors(); // indoor.js
  resetRules(); // terrain-story.js
}
function stepTerrain(dt) { // called once a step
  if (!battle.told && battle.time > 2) { battle.told = true; if (chart.hint && !battle.lesson && !battle.mission) tell(chart.hint); }
  if (battle.ice?.length && battle.time - battle.ice[0].at > TERRAIN.ice.freeze) { battle.ice.shift(); mapCells(); prepareNav(); }
  if (chart.indoor) stepIndoor(dt); // indoor.js
  stepFront(dt); // terrain-more.js
  if (chart.gale) stepGale();
  if (chart.ambush && (battle.lurkLook = (battle.lurkLook || 0) - dt) < 0) { battle.lurkLook = .5; stepLurk(.5); }
}

/* ---------- the town ---------- */
const roomsAt = (s, p) => !!chart.rooms && p.kind !== 'base' && !!s.inside && !isBunker(s.inside) && s.state !== 'retreat' && gapTo(s.inside, p.x, p.y) < TERRAIN.rooms;

const windowAim = s => chart.rooms && s.inside && !isBunker(s.inside) && s.type === 'rifle' && TERRAIN.window[sideOf(s.team)] || 1; // read by aimOf(), veteran.js

/* ---------- the ice ---------- */
let iceLaid = false; // the walking map has holes in it
const onIce = (x, y) => !!chart.ice && kindAt(x, y) === KIND_WATER;
function iceCells(h) {
  const out = [], r = TERRAIN.ice.hole;
  for (let y = -r; y <= r; y += CELL) for (let x = -r; x <= r; x += CELL) if (Math.hypot(x, y) <= r) out.push(cellAt(h.x + x, h.y + y));
  return out;
}
function iceCut() { // at the end of mapCells()
  iceLaid = !!battle.ice?.length;
  if (iceLaid) for (const h of battle.ice) for (const c of iceCells(h)) nav[c] = hard[c] = 1;
}
function breakIce(b) { // from burst(): a shell or a thrown grenade came down on the ice
  const list = battle.ice ||= [], { x, y } = b, rule = TERRAIN.ice;
  if (list.some(h => Math.hypot(h.x - x, h.y - y) < rule.hole * 1.3) || shutsOff(new Set(iceCells(b)))) return;
  if (list.length >= rule.most) list.shift();
  list.push({ x, y, at: battle.time });
  mapCells(); prepareNav(); hear('crate', x, y);
  for (const m of men.slice()) if (!m.vehicle && !m.squad.inside && nav[cellAt(m.x, m.y)]) {
    if (m.team !== b.team && Math.hypot(m.x - x, m.y - y) < rule.hole) { wound(m, rule.cold, b.by); if (m.hp <= 0) { kill(m); continue; } }
    [m.x, m.y] = freeNear(m.x, m.y);
  }
  reroute({ x, y }, -1);
}
savePart('ice', () => 0, () => { if (battle.ice?.length) { mapCells(); prepareNav(); } });

/* ---------- the desert ---------- */
const galeAt = t => { const g = TERRAIN.gale, since = t - g.first; return since >= 0 && since % g.every < g.lasts; };
const galeReach = () => battle.gale?.on ? TERRAIN.gale.sight : 1; // times how far everyone sees
function stepGale() {
  const g = battle.gale ||= { on: false, warned: false, rest: null }, on = galeAt(battle.time);
  if (!on && !g.warned && galeAt(battle.time + TERRAIN.gale.warn)) { g.warned = true; tell('곧 모래폭풍이 붑니다'); }
  if (on === g.on) return;
  g.on = on;
  if (on) { g.rest = { ...battle.sky }; applySky({ night: g.rest.night, fall: 'sand' }); tell('모래폭풍입니다. 가까이 가야 보입니다'); }
  else { g.warned = false; applySky(g.rest); tell('모래폭풍이 지나갔습니다'); }
}

/* ---------- the hedgerows ---------- */
const lurking = s => !!chart.ambush && (s.lurk || 0) >= TERRAIN.ambush.still && s.state === 'hold' && !s.inside && battle.time - (s.loud ?? -99) > TERRAIN.ambush.quiet;
function stepLurk(dt) {
  const hedges = things.filter(t => t.kind === 'hedge' && !t.stage);
  for (const s of squads) {
    const still = s.men.length && s.state === 'hold' && !s.inside && !s.riding && !armored(s) && !s.busy && !s.men.some(m => m.moving);
    s.lurk = still && s.men.filter(m => hedges.some(t => coverGap(t, m.x, m.y) < TERRAIN.ambush.hedge)).length * 2 >= s.men.length ? (s.lurk || 0) + dt : 0;
  }
}
function robotLurk(s, foes) { // at a flag it has won, one squad at a time lies in wait behind a hedge. True while it does
  const p = s.plan;
  if (!chart.ambush || !p || p.kind === 'base' || p.owner !== s.team || p.hold < 1 || armored(s) || s.inside || s.type === 'mortar' || s.state !== 'hold' || !nearPoint(s, p, 12)) return false;
  if (s.lurk > 0) return Math.random() < (p.kind === 'victory' ? .97 : .9); // until it is needed elsewhere
  if (s.target || foes.some(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 17) || squads.some(o => o !== s && o.team === s.team && o.lair === POINTS.indexOf(p) && o.men.length && o.plan === p)) return false;
  const face = chart.front[s.team], spots = things.filter(t => t.kind === 'hedge' && !t.stage).map(t => middle(t)).filter(c => Math.hypot(c.x - p.x, c.y - p.y) < 10);
  if (!spots.length || Math.random() < .3) return false;
  const front = c => Math.cos(face) * (c.x - p.x) + Math.sin(face) * (c.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y) * .5; // rather on the side the enemy comes from
  const c = spots.sort((a, b) => front(b) - front(a))[Math.floor(Math.random() * Math.min(3, spots.length))];
  s.lair = POINTS.indexOf(p); // a number, so that it can be saved
  sendTo(s, c.x - Math.cos(face) * 1.4, c.y - Math.sin(face) * 1.4, face);
  return true;
}
const lurksFrom = (s, team) => reedsHide(s, team) || hideRules(s, team) || lurking(s) && !men.some(m => m.team === team && Math.hypot(m.x - s.x, m.y - s.y) < TERRAIN.ambush.found); // read by lookAround()
function lurkAim(s) { // read by fire(): times the chance to hit
  if (!chart.ambush) return 1;
  if (lurking(s)) s.sprung = battle.time;
  return battle.time - (s.sprung ?? -99) < TERRAIN.ambush.burst ? TERRAIN.ambush.aim : 1;
}

/* ---------- the picture ---------- */
const HOLE_TONES = [rgb(26, 44, 66), rgb(38, 62, 86), rgb(66, 98, 122), rgb(226, 238, 246)];
function drawTerrain(left, top) { // holes in the ice, closing from the edge
  if (chart.indoor) drawIndoors(left, top);
  drawRules(left, top); // terrain-story.js
  if (chart.train) drawTrain(left, top);
  for (const h of battle.ice || []) {
    const p = project(h.x, h.y, 0), cx = Math.round(p.sx), cy = Math.round(p.sy), size = TERRAIN.ice.hole * (1 - .45 * Math.max(0, (battle.time - h.at) / TERRAIN.ice.freeze - .4)), rx = size * S * 1.12, ry = rx * SIN, seed = Math.round(h.x * 7 + h.y * 13);
    for (let j = -Math.ceil(ry) - 2; j <= ry + 2; j++) for (let i = -Math.ceil(rx) - 2; i <= rx + 2; i++) {
      const x = cx + i, y = cy + j, sx = x - left, sy = y - top;
      if (sx < 0 || sy < 0 || sx >= VW || sy >= VH) continue;
      const k = y * MAP_W + x, r = Math.hypot(i / rx, j / ry) + (noise(Math.atan2(j, i) * 2.2 + seed, 3) - .5) * .4;
      if (r > 1.05 || map.kinds[k] !== KIND_WATER || map.zb[k] !== groundZ[k]) continue;
      view[sy * VW + sx] = HOLE_TONES[r > .88 ? 3 : j < -ry * .35 ? 0 : hash(x >> 1, y + (STILL ? 0 : Math.floor(clock * 3))) > .93 ? 2 : 1];
    }
  }
}
