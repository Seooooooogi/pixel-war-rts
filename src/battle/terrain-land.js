// The rules of the battlefields in maps-campaign.js, beside terrain-more.js. Both sides live by them, and they keep nothing of their own in the battle.
//   runway: k   while a side holds flag k, the aeroplanes it calls (bombers, dive bombers, transports, the scout) are ready twice as soon; in the conquest campaign it may call bombers there without an airfield on the big map
//   drill: k    the infantry that stands on the drill ground round flag k, once it is theirs, gains experience until the first rank
'use strict';
const LANDRULE = {
  runway: { extra: 1, calls: ['dive', 'para', 'drop', 'scout'], pull: .35 }, // seconds more off the wait for every second; pull: how much more the computer wants the flag
  drill: { worth: .011, most: 1, pull: 0 }, // worth: experience in a second, as in VET.need; most: the last rank one can learn there. With more of either, whoever takes the ground first wins the match
};
const landHeld = k => { const p = POINTS[k]; return p.owner !== NONE && p.hold >= 1 && !p.fight ? p.owner : NONE; };
const runwayFor = t => !!chart.runway && !battle.mission && landHeld(chart.runway) === t; // from conquest.js
const landPull = p => battle.mission ? 0 : chart.runway && p === POINTS[chart.runway] ? LANDRULE.runway.pull : chart.drill && p === POINTS[chart.drill] ? LANDRULE.drill.pull : 0; // from groundPull()
function stepLand(dt) { // from stepFront()
  if (battle.mission || battle.lesson) return;
  if (chart.runway) {
    const t = landHeld(chart.runway); if (t === NONE) return;
    const sooner = (list, k) => { if (list && list[k] > battle.time) list[k] -= dt * LANDRULE.runway.extra; };
    sooner(air().ready, t); for (const kind of LANDRULE.runway.calls) sooner(support().ready[kind], t);
  }
  if (chart.drill) {
    const t = landHeld(chart.drill), p = POINTS[chart.drill]; if (t === NONE) return;
    for (const s of squads) if (s.team === t && s.men.length && s.rank < LANDRULE.drill.most && !armored(s) && !s.inside && s.state === 'hold' && nearPoint(s, p, MATCH.radius + 1)) earn(s, dt * LANDRULE.drill.worth * needOf(s, 0) / VET.need[0] * priceOf(s.type));
  }
}
