// Snipers: a marksman and a spotter. One slow, sure shot that cover hardly stops, from further away than any other gun, and further still from a window.
// Only the first man shoots; if he falls, the other takes the rifle. Weak up close and useless against tanks.
'use strict';
WEAPONS.sniper = { range: 22, perch: 5, near: .45, far: .8, damage: 125, fear: 14, every: [6.6, 8], burst: 1, aim: 1.4, hit: [1.05, 1, .8, .6, .5] }; // perch: extra reach from a building, aim: seconds on a new target, hit: takes the place of RULES.hit
UNITS.sniper = { name: '저격수', size: 2, manpower: 260, fuel: 0, refill: 70, time: 20 };
SIGHT.sniper = 23; SIGHT.perch = 28; // what the spotter sees, outside and from a window
TEAMS.push( // looks 4 and 5: hooded smocks in dull colours, long rifles with a telescope
  { coat: [122, 140, 74], legs: [112, 116, 72], helmet: [98, 118, 62], pack: [150, 146, 92], skin: [240, 190, 150], scope: true },
  { coat: [132, 144, 146], legs: [92, 102, 114], helmet: [104, 116, 122], pack: [84, 88, 100], skin: [240, 190, 150], scope: true });
LOUD.sniper = [.5, .04];
RECIPES.sniper = [3, () => gun({ time: 1.3, sharp: .006, body: .06, from: 6200, to: 520, thump: 150, tail: .34 })];
todo.unshift('sniper');

const rear = type => crewed(type) || type === 'sniper' || type === 'rocket' || type === 'medic'; // those who fight from behind the line
const rangeOf = s => armsOf(s).range * highReach(s) + (s.inside && armsOf(s).perch || 0);
const marksman = m => m.squad.type === 'sniper' && m.squad.men[0] === m;
// whom to shoot first: other snipers, then the man at a crewed weapon, whatever the distance
const worth = (o, d, cover) => -d * .3 - cover * 1.5 + (o.squad.type === 'sniper' ? 12 : crewed(o.squad.type) && o.squad.men[0] === o ? 9 : torch(o) ? 8 : 0);
function swapPost(m, p) { // the spotter gives up his window when the marksman needs it
  const mate = m.squad.men.find(o => o !== m && o.post === p);
  if (mate) takePost(mate, m.post);
}

/* ---------- the computer ---------- */
function robotRaise(own, foes, want) { // one sniper once there is a line to stand behind; sooner against enemy snipers or dug-in crews
  if (own.some(s => s.type === 'sniper') || own.length < 3) return want;
  return own.length > 3 || foes.some(o => o.type === 'sniper') || foes.filter(o => crewed(o.type)).length > 1 ? 'sniper' : want;
}
function nestFor(s, p) { // a house within shot of p, but not right beside it; the shortest walk wins
  let best = null, least = 1e9;
  for (const t of things) {
    if (!(t.hp > t.full * .5) || guestOf(t) || squads.some(o => o !== s && o.team === s.team && o.enter === t)) continue;
    const gap = gapTo(t, p.x, p.y), d = gapTo(t, s.x, s.y) + Math.abs(gap - 11) * .5;
    if (gap < 4 || gap > 22 || d > least || !postsOf(t).some(q => clearShot(q, p))) continue;
    least = d; best = t;
  }
  return best;
}
function robotSniper(s, own, foes) { // true when a sniper has to save himself
  if (s.type !== 'sniper') return false;
  const near = foes.filter(o => !o.ghost && Math.hypot(o.x - s.x, o.y - s.y) < 9);
  if ((s.men.length < s.size && s.hitAgo < 4) || (near.length && !own.some(o => o !== s && !rear(o.type) && Math.hypot(o.x - s.x, o.y - s.y) < 10))) {
    if (!atBase(s)) { orderRetreat(s); return true; }
  }
  return false;
}
function robotHunt(s, own, foes) { // riflemen and assault troops go after a sniper who stands alone
  if (s.inside || s.enter || s.target || mood(s) || (s.type !== 'assault' && s.type !== 'rifle') || s.men.length < 3) return false;
  const reach = s.type === 'assault' ? 32 : 25, prey = foes.find(o => (o.type === 'sniper' || rocketPrey(o, own)) && Math.hypot(o.x - s.x, o.y - s.y) < reach);
  if (!prey) { s.hunt = null; return false; }
  if (s.hunt && s.state === 'move') return true; // on the way
  if (own.filter(o => o !== s && o.hunt && o.state === 'move').length > 1 || foes.filter(o => o !== prey && Math.hypot(o.x - prey.x, o.y - prey.y) < 9).reduce((a, o) => a + strength(o), 0) > 1.2) return false;
  if (s.plan && s.plan.owner !== s.team && nearPoint(s, s.plan, MATCH.radius + 1) && s.hitAgo > 2) return false; // taking a flag comes first
  s.hunt = prey; s.plan = null;
  if (prey.ghost) sendTo(s, prey.x, prey.y, angleTo(s, prey)); else orderAttack(s, prey);
  return true;
}
