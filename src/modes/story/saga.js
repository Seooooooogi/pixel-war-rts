// The rules of the story mode: the company that goes from battle to battle, and what happens in each of them. Nothing here knows the screen or the browser's storage;
// that is sagascreen.js. The words and numbers are in saga-script.js.
// There is more than one story (SAGAS); a company belongs to one of them, company.tale. The rules read it through taleOf and chapterOf, so it does not matter which one the start screen shows.
// battle.saga marks such a battle and holds all of its state, so it is saved with the match and gone with the next newBattle().
'use strict';
const SAGA = { most: 12, order: 4, learn: .6, veterans: 3, soft: [1, 1, 1, .85] }; // soft: by level, times the enemy's aim and income, or some chapters could not be won on the hardest; most: squads the company can have. order: see placeNow(). learn: experience in a story, times the usual, for it is long. veterans: squads that can come along from a story as it was before order 4, see sagaVeterans()
// a member of the company: id, type, name, hero (a name in HEROES), rank, xp, fights, down (enemies brought down), hurt (times its men were wiped out; only heroes come back)
const newCompany = (tale = 'home') => ({ tale, next: 1, members: [], fallen: [] });
const taleOf = v => SAGAS[v?.tale] || SAGAS.home;     // of a company or of battle.saga; what was saved before there were two has none
const chapterOf = g => { if (g.order !== SAGA.order) { const from = g.order || SAGA.order; renumber(taleOf(g), g); g.chapter = placeNow(taleOf(g), g.chapter, from); } return chapterIn(g.company, g.chapter); };
const chapterIn = (c, n) => { const t = taleOf(c); return c?.path?.[n] === 'b' && t.forks?.[n] ? t.forks[n].other : t.chapters[n]; }; // the chapter with this number on the way this company has taken, see saga-forks.js
const sagaEnd = c => ({ ...taleOf(c).end, ...taleOf(c).ends?.find(e => e.when(c)) }); // how the story ends for it
const groundOf = ch => { if (ch.names) return HOUSES[`named:${ch.id}`]; const m = SEAS[ch.map] || HOUSES[ch.map] || MAPS.find(m => m.name === ch.map); return ch.turned ? turnedMap(m) : m; }; // its battlefield: a name in MAPS, or a sea or a house, which are not among the maps to choose from. turned: seen from the enemy's side; names: { 5: '...' } what its flags are called in this chapter (both maps-turned.js)
// With order 4 all the stories were written anew, thirty chapters each; what was kept before then can only lend its veterans (sagascreen.js). Chapters put between the others later are marked `added` with the order they came with. What was kept before counts without them (from: its order); what is kept now says order: SAGA.order
const cameWith = c => c.added || 4;
const placeNow = (tale, k, from = 4) => { const old = tale.chapters.filter(c => cameWith(c) <= from); return k < old.length ? tale.chapters.indexOf(old[k]) : tale.chapters.length; };
function renumber(tale, v) { // the names of the lost, in whatever holds companies: a battle, or the progress of a story
  const all = [v.start, v.company, ...Object.values(v.starts || {})];
  for (const c of all) if (c?.fallen) for (const m of [...c.fallen, ...(c.dead || [])]) if (m.placed !== SAGA.order) { m.chapter = placeNow(tale, m.chapter, m.placed || 4); m.placed = SAGA.order; }
  for (const c of all) if (c?.path) c.path = Object.fromEntries(Object.entries(c.path).map(([k, way]) => [placeNow(tale, +k, v.order || 4), way])); // the ways it has taken go by the number of the chapter too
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
    if (Array.isArray(j)) { if (![...c.members, ...c.fallen].some(m => m.leader === j[1])) sagaRecruit(c, ...j); } else if (!c.members.some(m => m.hero === j) && !c.dead?.some(d => d.hero === j)) { c.members.push({ id: c.next++, type: HEROES[j].type, name: HEROES[j].name, hero: j, rank: 0, xp: 0, fights: 0, down: 0, hurt: 0, ...c.vets?.[j] }); }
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
// the fourth entry of a line says when it is spoken: way '9b' (the company took way b at chapter 9), fell: at least so many squads were lost for good, whole: none was, hurt: this hero's squad was once wiped out
const saidTo = (c, l) => { const q = l[3]; return !q || (!q.way || (c.path?.[parseInt(q.way) - 1] || 'a') === q.way.at(-1)) && (!q.fell || c.fallen.length >= q.fell) && (!q.whole || !c.fallen.length) && (!q.hurt || c.members.some(m => m.hero === q.hurt && m.hurt)); };
function sagaVeterans(c, old) { // a new company with the ranks of one from before order 4: its heroes when they join, its best squads and its commander at once
  c.vets = Object.fromEntries(old.members.filter(m => m.hero && m.rank).map(m => [m.hero, { rank: m.rank, xp: m.xp, fights: m.fights, down: m.down }]));
  for (const m of old.members.filter(m => !m.hero && m.rank).sort((a, b) => sagaWorth(b) - sagaWorth(a)).slice(0, SAGA.veterans)) c.members.push({ ...m, id: c.next++ });
  if (old.boss) c.boss = { ...old.boss, wins: GROWTH.after[old.boss.skills.length - 1] || 0 }; // what he knows he knows; the next thing takes as long as for everybody
  return c;
}

/* ---------- the start of a battle ---------- */
function beginSaga(n, company, picks, run = 0) { // right after newBattle(level), which has to know the side (beginSides); battle.level has to be set for the missions
  const ch = chapterIn(company, n), all = sagaJoin(sagaCopy(company), ch), g = battle.saga = { order: SAGA.order, tale: company.tale || 'home', chapter: n, run, start: all, company: sagaCopy(all), picks: null, reserve: [], sent: [], done: [], until: ch.until || 0 }; // start: the company as it was, for another try; sent: [member, squad] by id, everyone who has been in this battle
  const soft = SAGA.soft[battle.level] ?? 1; battle.aim[1] *= ch.aim * soft; battle.pay[1] *= ch.pay * soft;
  if (ch.starved) { battle.pay[0] = 0; Object.assign(stock[0], { manpower: 0, fuel: 0 }); } // cut off: nothing comes in, and nobody takes the place of the lost
  if (ch.mission) {
    if (TASK_KINDS.includes(ch.mission)) beginTask(ch); else beginMission(ch.mission); // missions-saga.js; the hostages and the house with its storeys are at home on their own maps
    if (!ch.lively) battle.mission.plain = true; // no trains and no finished tanks to upset a mission
  } else if (ch.score) score = ch.score.slice();
  g.picks = (picks || []).filter(id => g.company.members.some(m => m.id === id && sagaFits(m, ch))).slice(0, ch.slots);
  if (!g.picks.length) g.picks = sagaPicks(g.company, ch);
  // the company takes the places of the nameless squads that newBattle() and the mission have put there; on the island those come first
  const old = squads.filter(s => !s.team && !s.convoy && (!chart.beach || s.type === 'lander')).sort((a, b) => a.slot - b.slot), places = old.map(s => [s.x, s.y, s.face]), [bx, by] = BASES[0], face = chart.front[0];
  men = men.filter(m => !old.includes(m.squad)); squads = squads.filter(s => !old.includes(s)); battle.report = undefined;
  places.sort((a, b) => Math.hypot(a[0] - bx, a[1] - by) - Math.hypot(b[0] - bx, b[1] - by));
  if (ch.mission === 'keep') places.splice(0, places.length, ...[0, 1, 2, 3, 4].map(k => { const [x, y, a] = beside(ch.task.points[0], k, 0); return [...freeNear(x, y), a]; })); // they are already there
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
  g.reserve = g.company.members.filter(m => !g.picks.includes(m.id)); wardIn();
  (ch.lend || []).forEach((type, k) => raise(0, type, [6, -6][k % 2]));
  (ch.foes || []).forEach((type, k) => raise(1, type, [4.5, -4.5, 0, 7][k % 4]));
  for (const [t, ...list] of ch.own || []) for (const k of list) Object.assign(POINTS[k], { owner: t, hold: 1, by: t });
  for (const [k, ...types] of ch.mission ? [] : ch.posts || []) types.forEach((type, n) => { const [x, y, a] = beside(k, n, 1); missionSquad(1, type, ...freeNear(x, y, armored({ type }) ? gridOf('tank') : nav), a); }); // squads that already stand in the field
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
let sagaRadio = () => {}; // the lines of an act; set by sagaplay.js
const sagaGone = g => g.sent.filter(([, id, aboard]) => !aboard && !squads.some(s => s.id === id && s.men.length) && !battle.mission?.out?.some(o => o[0] === id)).length;
const CUES = { // what an act waits for: one of these words with its number
  at: v => battle.time >= v, stars: v => starsOf(0) >= v, point: v => POINTS[v].owner === 0, foePoint: v => POINTS[v].owner === 1, done: v => (battle.mission?.done || 0) >= v, part: v => { const m = battle.mission, g = battle.saga; return (m ? MISSION_PLAY[m.kind]?.far?.(m) ?? m.done / m.whole : g.until ? battle.time / g.until : 0) >= v; },
  lost: v => sagaGone(battle.saga) >= v, foeScore: v => score[1] < v, ownScore: v => score[0] < v, sunk: v => atSea() && sea().sunk[0] >= v,
};
const cueMet = act => Object.keys(CUES).every(k => act[k] === undefined || CUES[k](act[k]));
{
  const plain = stepMatch;
  stepMatch = dt => {
    plain(dt);
    const g = battle.saga;
    if (!g || battle.over) return;
    for (const s of (!battle.mission?.rule?.guests && battle.mission?.cut) || []) if (!s.convoy && !s.member && s.men.length) enlist(s, sagaRecruit(g.company, s.type)); // cut-off squads that have been found belong to the company now
    chapterOf(g).acts.forEach((act, k) => {
      if (g.done.includes(k) || !cueMet(act)) return;
      g.done.push(k);
      (act.send || []).forEach(([t, type], n) => raise(t === 'foe' ? 1 : 0, type, n * 4));
      if (act.stock) { stock[0].manpower += act.stock[0]; stock[0].fuel += act.stock[1]; }
      sagaRadio((act.say || []).filter(l => saidTo(g.company, l)));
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
    const m = c.members.find(o => o.id === id), gone = battle.mission?.out?.find(o => o[0] === squad), s = gone ? { rank: gone[1], xp: gone[2] } : squads.find(o => o.id === squad && o.men.length), note = battle.report?.squads[squad];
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
  for (const [hero, heir] of Object.entries(chapterOf(g).dies || {})) { // the story takes one of its people. The squad goes on, with its rank, under another name
    const m = c.members.find(o => o.hero === hero); (c.dead ||= []).push({ hero, name: CAST[hero].name, rank: m?.rank || 0, chapter: g.chapter, placed: SAGA.order });
    if (m) { delete m.hero; m.name = heir; m.leader = heir.split(' ')[0]; }
  }
  const turn = taleOf(c).forks?.[g.chapter + 1];
  if (turn?.by) { const b = !!turn.by({ time: battle.time, fell: news.fallen.length + news.back.length }); c.path = { ...c.path, [g.chapter + 1]: b ? 'b' : 'a' }; news.turn = turn.told[+b]; } // this battle has decided where the story goes on
  return ends();
}
