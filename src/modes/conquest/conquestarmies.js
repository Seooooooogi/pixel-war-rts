// Conquest campaigns with more than two armies: up to four, each for itself. The rules they share with a campaign of two are in conquest.js.
//   s.camps    only in such a campaign: [{ side, home, out }], the player first. side: a name in FACTIONS; home: the region of the headquarters; out: { turn, by } once the army has lost it. s.owner[region] is a place in this list
//   a turn     as usual, but the army that strikes at the player can be any of them, and before the next turn the computer's armies attack each other (warClash). Those fights are decided by dice, nobody plays them
//   the end    an army without its headquarters is gone and its neighbours share its land. The last one left wins; the player has lost as soon as his own headquarters fall
// A campaign of two has no s.camps, so that everything there is as it always was; ask warCamps(s), which knows both.
'use strict';
WAR.many = {
  aim: { 3: 1, 4: 1 }, pay: { 3: 1, 4: 1 },         // times the aim and pay of the computer's armies, by how many have begun: each holds less land than the only enemy of a campaign of two
  clash: .55,                                       // the chance that an army of the computer attacks another one in a turn
  even: .5, lead: .035, least: .2, most: .75,       // how that ends: the chance of the attacker, less for every region that he has more than the other, so that nobody runs away with the war before the player has a say
  siege: 7, base: .4,                               // headquarters are attacked from this turn on, and with this much of the chance
  big: 7,                                           // regions of an army from which it strikes with one squad more
};
// Where the armies sit. homes: the headquarters, the player's first; land: the regions that the third and the fourth begin with. The player has the three of every campaign, the second army all the rest
const WAR_SEATS = {
  3: [{ homes: ['home', 'capital', 'winter'], land: { 2: ['winter', 'pass', 'plain', 'trench', 'rail', 'ice', 'works', 'hill'] } }, { homes: ['home', 'capital', 'depot'], land: { 2: ['depot', 'oasis', 'trench', 'plain', 'hill', 'port', 'yard', 'rail'] } }],
  4: [{ homes: ['home', 'capital', 'winter', 'depot'], land: { 2: ['winter', 'pass', 'plain', 'rail', 'ice', 'works'], 3: ['depot', 'oasis', 'trench', 'hill', 'port', 'yard'] } }],
};
const WAR_BASE = { strength: 3, hard: 1.2, style: 'hold' }; // how any headquarters but the player's are held, as those of a campaign of two

const warCamps = s => s.camps || [{ side: s.side, home: WAR_HOME[0] }, { side: s.foe, home: WAR_HOME[1] }];
const warFoes = s => warCamps(s).map((c, t) => t).filter(t => t && !warCamps(s)[t].out);          // the computer's armies that are still there
const warCount = (s, t) => Object.values(s.owner).filter(o => o === t).length;
const warArmy = (s, t) => s.camps ? FACTIONS[s.camps[t].side].name : t ? '적' : '아군';              // every one of these words ends in a consonant, so the particles after them are the same
const warSeatOf = (s, k) => warCamps(s).findIndex(c => c.home === k && !c.out);                    // whose headquarters a region is, or -1
function warAt(s, k) { // a region as it is in this campaign
  const r = WAR_AT[k], t = s?.camps ? warSeatOf(s, k) : -1;
  if (t > 0) return { ...r, ...WAR_BASE, name: `${warArmy(s, t)} 사령부`, place: r.id === 'capital' ? '' : r.name, hq: true };
  return s?.camps && k === 'capital' ? { ...r, name: '동쪽 사령부' } : r; // it keeps its walls when its army is gone
}
function warSeat(s, rivals) { // three or four armies take their places
  const list = rivals.slice(), n = list.length + 1, plan = WAR_SEATS[n][Math.floor(warDice(s) * WAR_SEATS[n].length)];
  for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(warDice(s) * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
  s.camps = [s.side, ...list].map((side, t) => ({ side, home: plan.homes[t] })); s.foe = list[0];
  for (const [t, land] of Object.entries(plan.land)) for (const k of land) s.owner[k] = +t;
}
const warWell = s => !s.camps || Array.isArray(s.camps) && WAR_SEATS[s.camps.length] && s.camps.every(c => FACTIONS[c?.side] && WAR_AT[c.home]); // a kept campaign that can be read
const warList = names => names.join(', ');

/* ---------- land that changes hands ---------- */
function warCut(s, was, by) { // what an army has lost touch with goes to whoever has cut it off
  const linked = warLinked(s, was), cut = WAR_LAND.filter(q => s.owner[q.id] === was && !linked.has(q.id));
  for (const q of cut) { s.owner[q.id] = by; s.guards[q.id] = 0; if (s.camps) delete s.worn[q.id]; }
  return cut;
}
function warFall(s, t, by) { // an army has lost its headquarters: its neighbours share what it still had, each region to the one that borders on it most, and to whoever took the headquarters if there is no difference
  s.camps[t].out = { turn: s.turn, by };
  const got = {}, living = [0, ...warFoes(s)];
  for (let left = WAR_LAND.filter(r => s.owner[r.id] === t); left.length;) {
    const next = left.map(r => { const near = living.map(q => [r.links.filter(k => s.owner[k] === q).length + (q === by) * .5, q]).filter(q => q[0] >= 1).sort((a, b) => b[0] - a[0]); return [r, near[0]?.[1]]; }).filter(q => q[1] !== undefined);
    if (!next.length) { for (const r of left) next.push([r, by]); }
    for (const [r, q] of next) { s.owner[r.id] = q; s.guards[r.id] = 0; delete s.worn[r.id]; (got[q] ||= []).push(r.name); }
    left = left.filter(r => s.owner[r.id] === t);
  }
  const shares = Object.entries(got).map(([q, names]) => `${warArmy(s, q)} ${names.length}곳`);
  return [`${josa(warArmy(s, t), '이', '가')} 사령부를 잃고 전쟁에서 빠졌습니다.${shares.length ? ` 남은 땅은 ${warList(shares)}으로 나뉘었습니다.` : ''}`, ...got[0] ? [`새로 얻은 땅: ${warList(got[0])}.`] : []];
}
function warClash(s) { // the computer's armies attack each other, one place each at most
  const order = warFoes(s), M = WAR.many, moved = new Set(); // moved: land that has changed hands in this turn is left alone
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(warDice(s) * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const t of order) {
    const chance = warDice(s), pick = warDice(s), roll = warDice(s), camp = s.camps[t];
    if (camp.out || t === s.struck || chance > M.clash) continue; // he has been busy with the player
    const ways = [], own = warCount(s, t);
    for (const b of warLinked(s, t)) for (const a of WAR_AT[b].links) {
      const o = s.owner[a], base = o > 0 && warSeatOf(s, a) === o; if (!o || o === t || moved.has(a) || base && s.turn < M.siege || ways.some(w => w[1] === a)) continue;
      const p = WAR_KINDS[WAR_AT[a].kind].pay; ways.push([(p[0] + p[1] * 2 + 30) * warCount(s, o), a, o, base]);
    }
    if (!ways.length) continue;
    let at = pick * ways.reduce((n, w) => n + w[0], 0);
    const [, to, was, base] = ways.find(w => (at -= w[0]) <= 0) || ways[0], name = warAt(s, to).name;
    if (roll >= clamp(M.even - M.lead * (own - warCount(s, was)), M.least, M.most) * (base ? M.base : 1)) { if (base) s.news.push(`${josa(warArmy(s, t), '이', '가')} ${josa(name, '을', '를')} 공격했지만 점령하지 못했습니다.`); continue; }
    s.owner[to] = t; s.guards[to] = 0; delete s.worn[to]; moved.add(to);
    if (base) { s.news.push(`${josa(warArmy(s, t), '이', '가')} ${josa(name, '을', '를')} 점령했습니다.`, ...warFall(s, was, t)); continue; }
    const cut = warCut(s, was, t); for (const q of cut) moved.add(q.id);
    s.news.push(`${josa(warArmy(s, t), '이', '가')} ${warArmy(s, was)}에게서 ${warList([WAR_AT[to], ...cut].map((q, k, all) => k === all.length - 1 ? josa(q.name, '을', '를') : q.name))} 빼앗았습니다.`);
  }
  s.struck = null;
}
