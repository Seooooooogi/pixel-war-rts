// The rules of the story mode: the company that goes from battle to battle, and what happens in each of them. Nothing here knows the screen or the browser's storage;
// that is sagascreen.js. The words and numbers are in saga-script.js.
// There is more than one story (SAGAS); a company belongs to one of them, company.tale. The rules read it through taleOf and chapterOf, so it does not matter which one the start screen shows.
// battle.saga marks such a battle and holds all of its state, so it is saved with the match and gone with the next newBattle().
'use strict';
const SAGA = { most: 12, order: 3 }; // most: squads the company can have. order: see placeNow()
// a member of the company: id, type, name, hero (a name in HEROES), rank, xp, fights, down (enemies brought down), hurt (times its men were wiped out; only heroes come back)
const newCompany = (tale = 'home') => ({ tale, next: 1, members: [], fallen: [] });
const taleOf = v => SAGAS[v?.tale] || SAGAS.home;     // of a company or of battle.saga; what was saved before there were two has none
const chapterOf = g => { if (g.order !== SAGA.order) { const from = g.order || 1; renumber(taleOf(g), g); g.chapter = placeNow(taleOf(g), g.chapter, from); } return chapterIn(g.company, g.chapter); };
const chapterIn = (c, n) => { const t = taleOf(c); return c?.path?.[n] === 'b' && t.forks?.[n] ? t.forks[n].other : t.chapters[n]; }; // the chapter with this number on the way this company has taken, see saga-forks.js
const sagaEnd = c => ({ ...taleOf(c).end, ...taleOf(c).ends?.find(e => e.when(c)) }); // how the story ends for it
const groundOf = ch => typeof ch.map === 'number' ? MAPS[ch.map] : SEAS[ch.map] || HOUSES[ch.map] || MAPS.find(m => m.name === ch.map); // its battlefield: a number or a name in MAPS, or a sea, which is not among the maps to choose from
// chapters marked `added` came later, between the others: true with order 2, a number with that order. What was kept before then counts without them (from: its order, 1 if it says none); what is kept now says order: SAGA.order
const cameWith = c => c.added === true ? 2 : c.added || 1;
const placeNow = (tale, k, from = 1) => { const old = tale.chapters.filter(c => cameWith(c) <= from); return k < old.length ? tale.chapters.indexOf(old[k]) : tale.chapters.length; };
function renumber(tale, v) { // the names of the lost, in whatever holds companies: a battle, or the progress of a story
  const all = [v.start, v.company, ...Object.values(v.starts || {})];
  for (const c of all) if (c?.fallen) for (const m of c.fallen) if (m.placed !== SAGA.order) { m.chapter = placeNow(tale, m.chapter, m.placed === true ? 2 : m.placed || 1); m.placed = SAGA.order; }
  for (const c of all) if (c?.path) c.path = Object.fromEntries(Object.entries(c.path).map(([k, way]) => [placeNow(tale, +k, v.order || 1), way])); // the ways it has taken go by the number of the chapter too
  v.order = SAGA.order;
}
let sagaTale = () => 'home';                          // the story chosen on the start screen; set by sagascreen.js
const sagaStarts = [], sagaEnds = [];                 // for other files. f(battle.saga, company) once the squads stand on the field; f(company, news, won, battle.saga) after a battle: sentences pushed to news.more are shown
const sagaCopy = v => JSON.parse(JSON.stringify(v));

function sagaRecruit(c, type, leader) { // a new member with a name nobody has had yet
  const LIST = taleOf(c).leaders, used = new Set([...c.members, ...c.fallen].map(m => m.leader)), who = leader || LIST.find(n => !used.has(n)) || `${LIST[c.next % LIST.length]} 2세`;
  const name = { rifle: `${who} 분대`, assault: `${who} 돌격대`, mg: `${who} 기관총반`, mortar: `${who} 박격포반`, at: `${who} 대전차포반`, rocket: `${who} 로켓조`, flamer: `${who} 화염방사조`, medic: `${who} 의무반`, sniper: `저격수 ${who}` }[type] || `${UNITS[type].name} ${who}`;
  const m = { id: c.next++, type, name, leader: who, rank: 0, xp: 0, fights: 0, down: 0, hurt: 0 };
  c.members.push(m);
  return m;
}
function sagaJoin(c, ch) { // before a battle: who comes to the company, and new men in place of the lost
  for (const j of ch.join || []) {
    if (Array.isArray(j)) { if (![...c.members, ...c.fallen].some(m => m.leader === j[1])) sagaRecruit(c, ...j); } else if (!c.members.some(m => m.hero === j)) { c.members.push({ id: c.next++, type: HEROES[j].type, name: HEROES[j].name, hero: j, rank: 0, xp: 0, fights: 0, down: 0, hurt: 0 }); }
  }
  while (c.members.filter(m => sagaFits(m, ch)).length < ch.slots) sagaRecruit(c, c.members.filter(m => m.type === 'rifle').length < 3 ? 'rifle' : 'mg');
  return c;
}
const sagaFits = (m, ch) => { const at = groundOf(ch); return !ch.away?.includes(m.hero) && !(at.indoor ? INDOOR.out.includes(m.type) : at.naval && !at.beach && armored(m)); }; // tanks and guns stay outside a building, and a tank does not go aboard
const sagaWorth = m => (m.hero ? 1000 : 0) + m.rank * 10 + Math.min(9, m.xp / 10);
function sagaPicks(c, ch) { // whom to take along when the player has not chosen: the leaders of the story, then the best, but not all of one kind
  const fit = c.members.filter(m => sagaFits(m, ch)), out = fit.filter(m => m.hero).slice(0, ch.slots), rest = fit.filter(m => !m.hero).sort((a, b) => sagaWorth(b) - sagaWorth(a)), many = t => out.filter(m => m.type === t).length;
  for (const limit of [2, 99]) for (const m of rest) if (out.length < ch.slots && !out.includes(m) && many(m.type) < limit) out.push(m);
  return out.map(m => m.id);
}
const past = c => ({ ...c, best: c.members.filter(m => !m.hero && m.rank).sort((a, b) => sagaWorth(b) - sagaWorth(a))[0], hurt: c.members.filter(m => m.hurt && !m.rank).map(m => m.hero) }); // what a line of the script may ask about

/* ---------- the start of a battle ---------- */
function beginSaga(n, company, picks, run = 0) { // right after newBattle(level), which has to know the side (beginSides); battle.level has to be set for the missions
  const ch = chapterIn(company, n), all = sagaJoin(sagaCopy(company), ch), g = battle.saga = { order: SAGA.order, tale: company.tale || 'home', chapter: n, run, start: all, company: sagaCopy(all), picks: null, reserve: [], sent: [], done: [], until: ch.until || 0 }; // start: the company as it was, for another try; sent: [member, squad] by id, everyone who has been in this battle
  battle.aim[1] *= ch.aim; battle.pay[1] *= ch.pay;
  if (ch.mission) { // on another map than its own: the chapter says who stands where
    const rule = MISSION[ch.mission], was = [MISSION_FORCES[ch.mission], rule.spots, rule.route], clear = ([t, type, x, y, face]) => [t, type, ...freeNear(x, y, type === 'tank' ? gridOf('tank') : nav), face];
    if (ch.forces) MISSION_FORCES[ch.mission] = ch.forces.map(clear);
    if (ch.spots) rule.spots = ch.spots;
    if (ch.route) rule.route = ch.route;
    beginMission(ch.mission);
    if (ch.plain) battle.mission.plain = true;
    [MISSION_FORCES[ch.mission], rule.spots, rule.route] = was;
  } else if (ch.score) score = ch.score.slice();
  g.picks = (picks || []).filter(id => g.company.members.some(m => m.id === id && sagaFits(m, ch))).slice(0, ch.slots);
  if (!g.picks.length) g.picks = sagaPicks(g.company, ch);
  // the company takes the places of the nameless squads that newBattle() and the mission have put there; on the island those come first
  const old = squads.filter(s => !s.team && !s.convoy && (!chart.beach || s.type === 'lander')).sort((a, b) => a.slot - b.slot), places = old.map(s => [s.x, s.y, s.face]), [bx, by] = BASES[0], face = chart.front[0];
  men = men.filter(m => !old.includes(m.squad)); squads = squads.filter(s => !old.includes(s)); battle.report = undefined;
  if (ch.mission !== 'hold') places.sort((a, b) => Math.hypot(a[0] - bx, a[1] - by) - Math.hypot(b[0] - bx, b[1] - by));
  if (ch.ships) g.picks.forEach((id, k) => { // at sea every squad mans a ship
    const s = raise(0, ch.ships[k], [-1.5, 1.5, -4.5, 4.5, 0][k], true), m = g.company.members.find(o => o.id === id);
    enlist(s, m, `${nameOf(0, s.type)} ${m.hero ? CAST[m.hero].name.split(' ')[0] : m.leader}`).slot = k + 1;
  });
  else if (chart.beach) g.picks.forEach((id, k) => sagaBoat(g.company.members.find(o => o.id === id), k)); // saga-land.js
  else g.picks.forEach((id, k) => {
    const m = g.company.members.find(o => o.id === id), tank = armored({ type: m.type }), aside = [-5, 5, 0, -8, 8][Math.max(0, k - places.length)] ?? 0, ahead = chart.out[0] - 2;
    const at = places[k] && !tank ? places[k] : [...freeNear(bx + Math.cos(face) * ahead - Math.sin(face) * aside, by + Math.sin(face) * ahead + Math.cos(face) * aside, tank ? tankNav : nav), face];
    enlist(addSquad(0, m.type, m.name, ...at), m).slot = k + 1;
  });
  g.reserve = g.company.members.filter(m => !g.picks.includes(m.id));
  (ch.lend || []).forEach((type, k) => raise(0, type, [6, -6][k % 2]));
  (ch.foes || []).forEach((type, k) => raise(1, type, [4.5, -4.5, 0, 7][k % 4]));
  for (const [t, ...list] of ch.own || []) for (const k of list) Object.assign(POINTS[k], { owner: t, hold: 1, by: t });
  if (ch.sink) g.prey = squads.find(s => s.team === 1 && s.type === ch.sink)?.id;
  if (ch.guard) g.ward = squads.find(s => !s.team && s.type === ch.guard)?.id;
  for (const f of sagaStarts) f(g, g.company);
  supply(); resetFog();
}
function enlist(s, m, name = m.name) { // this squad is that member
  s.member = m; s.name = name; s.rank = m.rank; s.xp = m.xp;
  battle.saga.sent.push([m.id, s.id]);
  const note = battle.report?.squads[s.id]; if (note) note.name = name; // written down before it had its name
  return s;
}
{
  const plain = raise;
  raise = (team, type, off, guest) => { // a squad raised by the player: a member waiting in reserve comes first, or else somebody new
    const s = plain(team, type, off), g = battle.saga;
    guest ||= type === 'heavy' || atSea(); // a heavy weapon is lent for the battle and goes back, and so is every ship
    if (guest) s.guest = true; // with the company for this battle only, such as a commander's guard
    if (team || !g || guest) return s;
    const m = g.reserve.filter(o => o.type === type).sort((a, b) => sagaWorth(b) - sagaWorth(a))[0];
    g.reserve = g.reserve.filter(o => o !== m);
    return enlist(s, m || sagaRecruit(g.company, type));
  };
}

/* ---------- during it ---------- */
let sagaRadio = () => {}; // the lines of an act; set by sagascreen.js
{
  const plain = stepMatch;
  stepMatch = dt => {
    plain(dt);
    const g = battle.saga;
    if (!g || battle.over) return;
    for (const s of battle.mission?.cut || []) if (!s.convoy && !s.member && s.men.length) enlist(s, sagaRecruit(g.company, s.type)); // cut-off squads that have been found belong to the company now
    chapterOf(g).acts.forEach((act, k) => {
      if (g.done.includes(k) || !(act.when ? act.when() : battle.time >= act.at)) return;
      g.done.push(k);
      (act.send || []).forEach(([t, type], n) => raise(t, type, n * 4));
      if (act.stock) { stock[0].manpower += act.stock[0]; stock[0].fuel += act.stock[1]; }
      sagaRadio(act.say || []);
    });
    if (g.until && battle.time >= g.until) { battle.over = 'won'; battle.how = 'until'; }
    const lostShip = id => id !== undefined && !squads.some(s => s.id === id && s.men.length);
    if (lostShip(g.prey)) { battle.over = 'won'; battle.how = 'sunk'; } else if (lostShip(g.ward)) { battle.over = 'lost'; battle.how = 'sunk'; }
  };
}

/* ---------- afterwards ---------- */
function sagaAfter(won) { // the company as this battle has left it, and what is worth telling. A lost battle changes nothing
  const g = battle.saga, c = sagaCopy(g.company), news = { up: [], fallen: [], back: [], joined: [], left: [], swam: [], more: [] }, ends = () => { for (const f of sagaEnds) f(c, news, won, g); return { company: c, news }; };
  if (!won) return ends();
  for (const [id, squad, aboard] of g.sent) {
    const m = c.members.find(o => o.id === id), s = squads.find(o => o.id === squad && o.men.length), note = battle.report?.squads[squad];
    m.fights++; m.down += note ? note.down + note.tanks : 0;
    if (aboard) { if (!s) news.swam.push(m); } // never came ashore: picked up from the water, or still on board at the end
    else if (s) {
      if (s.rank > m.rank) news.up.push({ ...m, rank: s.rank });
      m.rank = s.rank; m.xp = s.xp;
      if (!g.start.members.some(o => o.id === id)) news.joined.push(m);
    } else if (chapterOf(g).ships) news.swam.push(m); // the ship is lost, those aboard were picked up
    else if (m.hero) { m.rank = 0; m.xp = 0; m.hurt++; news.back.push(m); } else { c.members.splice(c.members.indexOf(m), 1); m.chapter = g.chapter; m.placed = SAGA.order; c.fallen.push(m); news.fallen.push(m); }
  }
  while (c.members.length > SAGA.most) { const m = c.members.filter(o => !o.hero).sort((a, b) => sagaWorth(a) - sagaWorth(b))[0]; c.members.splice(c.members.indexOf(m), 1); news.left.push(m); news.joined = news.joined.filter(o => o !== m); }
  const turn = taleOf(c).forks?.[g.chapter + 1];
  if (turn?.by) { const b = !!turn.by({ time: battle.time }); c.path = { ...c.path, [g.chapter + 1]: b ? 'b' : 'a' }; news.turn = turn.told[+b]; } // this battle has decided where the story goes on
  return ends();
}
