// Weapons bought for a squad during the battle: an automatic weapon against men or a tube against tanks, one of them to a squad, for good.
// Rifle squads can have either, assault squads only the tube: their submachine guns do more up close than a longer gun would. It is handed out in their own supplied territory and takes a few seconds, which do not count under fire.
// The first man or men of the squad carry it; when one falls the next picks it up, so it is gone only when the whole squad is. Both sides and the computer live by the same rules.
// squad.gear is the kind it has ('auto' or 'tube'), squad.gearing = { kind, left } what is on its way. That is all there is to it, so a save keeps it by itself.
'use strict';
const GEAR = {
  time: 6, calm: 2,                // seconds to hand it out; seconds without being hit before the clock runs
  pickup: 1.4,                     // seconds for the next man to take it from a fallen one
  types: { auto: ['rifle'], tube: ['rifle', 'assault'] },
  from: 100, pause: 50, most: 3,   // the computer: when it starts to buy automatic weapons, seconds between two purchases, squads with one at a time
};
// carriers: men who carry one; brace: seconds to set it up after halting; side: what he shoots at men and while he reloads, '' for the squad's own weapon; the rest as in WEAPONS
WEAPONS.bar = { range: 14.5, near: .3, far: .12, damage: 30, fear: 2.6, every: [1.4, 2.2], burst: 4, gap: .12, sound: 'coax' };
WEAPONS.lmg = { range: 17, near: .28, far: .175, damage: 35, fear: 3.7, every: [1.9, 2.6], burst: 7, gap: .08, brace: 1.2, spray: true, sound: 'mg' };
WEAPONS.bazooka = { range: 12, perch: 1.5, every: [7.5, 9], aim: 1.4, blast: 1.1, soft: 22, pierce: 110, wreck: 25, fear: 8, size: .5, speed: 24, sure: .92, fade: .026, side: 'carbine' };
WEAPONS.faust = { range: 10, perch: 1, every: [12, 14], aim: .9, blast: 1.2, soft: 25, pierce: 200, wreck: 40, fear: 10, size: .5, speed: 20, sure: .95, fade: .025, side: '' };
for (const kind of ['bar', 'lmg']) WEAPONS[kind].kind = kind;
for (const kind of ['bazooka', 'faust']) WEAPONS[kind].kind = 'rocket'; // they sound and fly like one
const GEARS = {
  allies: {
    auto: { name: '자동소총', arms: 'bar', carriers: 2, manpower: 70, fuel: 10, line: '두 명이 씁니다. 멈추면 바로 쏠 수 있습니다' },
    tube: { name: '바주카', arms: 'bazooka', carriers: 1, manpower: 60, fuel: 5, line: '전차를 멀리서 자주 쏩니다. 바주카를 든 병사는 약한 카빈을 씁니다' },
  },
  axis: {
    auto: { name: '경기관총', arms: 'lmg', carriers: 1, manpower: 70, fuel: 10, line: '한 명이 씁니다. 멀리서도 제압하지만 멈춘 뒤 잠깐 거치해야 합니다' },
    tube: { name: '판처파우스트', arms: 'faust', carriers: 1, manpower: 60, fuel: 5, line: '가까이서 한 방으로 전차를 크게 부숩니다. 다시 쏘기까지 오래 걸립니다' },
  },
};
const gearFor = (t, kind) => GEARS[sideOf(t)][kind];
const takesGear = (s, kind) => !s.convoy && (kind ? GEAR.types[kind].includes(s.type) : Object.values(GEAR.types).some(list => list.includes(s.type)));
const gearOf = s => s.gear ? gearFor(s.team, s.gear) : null;
const gearWorth = s => { const g = gearOf(s); return g ? g.manpower + g.fuel * VET.fuel : 0; };
function gearArms(m) { // the special weapon in this man's hands, if any
  const g = gearOf(m.squad);
  return g && m.squad.men.indexOf(m) < g.carriers ? WEAPONS[g.arms] : null;
}
const tubeArms = s => s.gear === 'tube' ? WEAPONS[gearOf(s).arms] : null;
const shotReach = m => { const w = gearArms(m); return !w || w.pierce ? rangeOf(m.squad) : w.range * highReach(m); }; // how far he shoots, in place of rangeOf(squad)
const tankReach = s => { const w = tubeArms(s), o = s.target; return w && o && Math.hypot(o.x - s.x, o.y - s.y) > w.range * .7 ? w.range : WEAPONS.grenade.reach; }; // how close a squad on foot has to come to its target, a tank: once it is near, the grenades come on top

/* ---------- buying ---------- */
const onOwnLand = s => { if (nearPoint(s, homeOf(s.team), 10)) return true; const p = POINTS[sectorOf[cellAt(s.x, s.y)]]; return p.owner === s.team && (p.supplied || p.kind === 'base'); };
function whyNotGear(s, kind) {
  const g = gearFor(s.team, kind), st = stock[s.team];
  return battle.lesson ? '튜토리얼에서는 쓸 수 없습니다' : !s.men.length || !takesGear(s) ? '소총 분대와 돌격 분대만 장비를 받을 수 있습니다' : !takesGear(s, kind) ? `${josa(g.name, '은', '는')} 소총 분대만 받을 수 있습니다` : s.gear || s.gearing ? '한 분대에 장비는 하나만 줄 수 있습니다'
    : s.state === 'retreat' ? '후퇴 중에는 받을 수 없습니다' : s.riding ? '차에서 내린 뒤 받을 수 있습니다' : !onOwnLand(s) ? '본부와 이어진 아군 구역에서만 받을 수 있습니다'
    : st.manpower < g.manpower ? '인력이 모자랍니다' : st.fuel < g.fuel ? '연료가 모자랍니다' : '';
}
function orderGear(s, kind) { // pays at once
  if (whyNotGear(s, kind)) return false;
  const g = gearFor(s.team, kind), st = stock[s.team];
  st.manpower -= g.manpower; st.fuel -= g.fuel;
  s.gearing = { kind, left: GEAR.time };
  return true;
}
function stepGear(s, dt) { // from stepSquad()
  if (s.gearing && s.hitAgo > GEAR.calm && s.state !== 'retreat' && (s.gearing.left -= dt) <= 0) {
    s.gear = s.gearing.kind; s.gearing = null;
    if (s.team === me) { hear('ready'); tell(`${s.name}: ${josa(gearOf(s).name, '을', '를')} 받았습니다`); }
  }
  const g = gearOf(s);
  if (!g) return;
  const look = GEAR_LOOKS[sideOf(s.team)][s.type][s.gear], w = WEAPONS[g.arms];
  for (let k = 0; k < g.carriers && k < s.men.length; k++) {
    const m = s.men[k];
    if (m.look !== look) { m.look = look; m.burst = 0; m.shot = Math.max(m.shot, GEAR.pickup); }
    if (w.brace) m.brace = m.moving ? w.brace : Math.max(0, (m.brace || 0) - dt);
  }
}

/* ---------- shooting ---------- */
const tubeReady = m => battle.time >= (m.tubeAt || 0);
function tubeTarget(m) { // from pickTarget(): a vehicle within its reach, if there is one
  const w = gearArms(m), s = m.squad;
  if (!w || !w.pierce) return null;
  let best = null, score = -1e9;
  if (tubeReady(m)) for (const o of men) {
    if (o.team === m.team || !o.vehicle || !spotted(o.squad, m.team)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > w.range * highReach(m) + (s.inside ? w.perch : 0)) continue;
    const v = -d + (isTank(o.squad) ? 4 : 0) + (o.squad === s.target ? 12 : 0) + (o === m.target ? 2 : 0) - (o.squad.state === 'retreat' ? 5 : 0);
    if (v > score && clearShot(m, o)) { score = v; best = o; }
  }
  return best;
}
const gearAim = (m, o) => { const w = gearArms(m); return w && w.pierce && o.vehicle && tubeReady(m) ? w.aim : 0; }; // seconds on a new target
function gearShot(m, o, scared) { // from stepMan(), when he would fire; false: with his own rifle after all
  const w = gearArms(m), wait = k => (w.every[0] + Math.random() * (w.every[1] - w.every[0])) * k;
  if (!w) return false;
  if (w.pierce) {
    if (!o.vehicle || !tubeReady(m) || Math.hypot(o.x - m.x, o.y - m.y) > w.range * highReach(m) + (m.squad.inside ? w.perch : 0)) {
      if (!w.side) return false;
      if (o.squad && isTank(o.squad)) return true; // a carbine is no use against it
      const side = WEAPONS[w.side]; fire(m, o, side); m.shot = (side.every[0] + Math.random() * (side.every[1] - side.every[0])) * (scared === 2 ? 2 : scared ? 1.4 : 1);
      return true;
    }
    if (scared === 2) { m.shot = .5; return true; }
    launch(m, o, w, scared);
    m.tubeAt = battle.time + wait(scared ? 1.5 : 1); m.shot = 1.2; m.target = null;
    return true;
  }
  if (m.brace > 0) { m.burst = 0; return true; }
  if (!m.burst) m.burst = w.burst;
  fire(m, o, w); m.burst--;
  m.shot = m.burst ? w.gap : wait(scared === 2 ? 2 : scared ? 1.4 : 1);
  return true;
}

/* ---------- the picture ---------- */
const GEAR_LOOKS = {}; // index in TEAMS, by side, squad and kind
for (const side of Object.keys(GEARS)) { GEAR_LOOKS[side] = {}; for (const type of GEAR.types.tube) {
  const base = TEAMS[LOOKS[side][type]], tube = GEARS[side].tube.arms;
  GEAR_LOOKS[side][type] = { auto: GEAR.types.auto.includes(type) ? TEAMS.push({ ...base, auto: true }) - 1 : -1, tube: TEAMS.push({ ...base, ...(tube === 'faust' ? { faust: [150, 140, 92] } : { smg: false, launcher: [104, 116, 66] }) }) - 1 };
} }
const GEAR_SIGN = { auto: ['.....##', '#######', '..#..#.', '.#...#.'], tube: ['....##.', '#######', '#######', '....##.'] };
function drawGear(s, x, y) { // left of the badge: its weapon, or how far the handing out has come
  if (s.gearing) { flat(x - 11, y + 2, 9, 5, INK); flat(x - 10, y + 3, Math.round(7 * (1 - s.gearing.left / GEAR.time)), 3, YELLOW); return; }
  if (!s.gear || rushing(s)) return;
  flat(x - 11, y + 2, 9, 6, INK);
  GEAR_SIGN[s.gear].forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') flat(x - 10 + i, y + 3 + j, 1, 1, WHITE); });
}

/* ---------- the computer ---------- */
function robotGear(t, own, foes) { // from think(): a tube for whoever is near the front once tanks have shown up, and automatic weapons in quiet times
  if (battle.lesson || battle.guard[t]) return;
  const next = (battle.gearNext = battle.gearNext || [0, 0]);
  if (battle.time < next[t]) return;
  const has = kind => own.filter(s => s.gear === kind || s.gearing?.kind === kind).length, tanks = foes.filter(isTank).length;
  const kind = (tanks || battle.armour?.[t]) && has('tube') < Math.max(1, Math.min(2, tanks)) ? 'tube' : battle.time > GEAR.from && has('auto') < GEAR.most ? 'auto' : null;
  if (!kind) return;
  // the best squad that is whole enough and not in a fight
  const s = own.filter(o => o.men.length >= o.size * .6 && o.hitAgo > 4 && !whyNotGear(o, kind)).sort((a, b) => (b.rank - a.rank) || b.men.length - a.men.length)[0];
  if (s && orderGear(s, kind)) next[t] = battle.time + GEAR.pause;
}
