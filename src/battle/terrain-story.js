// The rules of the battlefields made for the stories. Each rule is an entry in LANDLAW, under the name of the field that a map sets to have it:
//   LANDLAW.tide = { rule: { every: 90 }, step(dt) { ... } };      a map with `tide: ...` lives by it, chart.tide is what the map says about it
// An entry may have any of these. They are called only while the map in play has the field, and never in a battle that wants the plain ground (battle.mission.plain).
//   rule                 its numbers, plain data; online both sides compare them
//   lay()                the map has just been chosen, nothing is drawn yet: make grids that never change
//   reset()              a new battle begins, or a saved one has been put back: put right whatever is not in `battle`
//   step(dt)             once a step; what belongs to the match is plain data in battle.<name>, then it is saved with it
//   cells()              at the end of mapCells(): change nav (men), hard (tanks) and cover. To have it called, use relayGround()
//   ways(reef, grow)     at sea, when the ways of ships have been laid (sea.js): change deepSea or smallSea. reef: the cells that are dry, grow(from, to, r): the same, r cells wider
//   burst(b)             a shell or grenade came down at b.x, b.y, of b.team, with the weapon b.w
//   broke(t, stage)      a thing (cover, tree, prop) was broken
//   pull(t, p)           how much more the computer of side t wants flag p
//   pace(m, ux, uy)      times the speed of a man or vehicle, for a step in that direction
//   sight(m)             times how far he sees
//   hides(s, team)       true: squad s is not seen by that side
//   aim(m, o)            times the chance that m hits o
//   eyes(t, look)        look(x, y, r) lets side t see that spot as if somebody stood there
//   draw(left, top)      on the ground, under the men; late(left, top) over them
//   robot(s, foes)       the computer thinks for squad s: true if it has given the order
'use strict';
const LANDLAW = {};
let groundNow = []; // the entries of the map in play
const groundRules = () => plainMission() ? [] : groundNow;
function layRules() { groundNow = Object.keys(LANDLAW).filter(k => chart[k] && chart.only !== 'zombie').map(k => LANDLAW[k]); for (const g of groundNow) g.lay?.(); } // from layGround(). The zombie maps have rules and fields of their own (zombie.js)
function resetRules() { for (const g of groundRules()) g.reset?.(); } // from resetTerrain()
function stepRules(dt) { for (const g of groundRules()) g.step?.(dt); } // from stepFront()
function cellRules() { for (const g of groundRules()) g.cells?.(); } // from mapCells()
function burstRules(b) { for (const g of groundRules()) g.burst?.(b); } // from burst()
function brokeRules(changes) { for (const g of groundRules()) if (g.broke) for (const [t, stage] of changes) g.broke(t, stage); } // from coverChange()
const pullRules = (t, p) => { let v = 0; for (const g of groundRules()) if (g.pull) v += g.pull(t, p); return v; }; // from groundPull()
const timesOf = (what, ...of) => { let k = 1; for (const g of groundNow) if (g[what] && !plainMission()) k *= g[what](...of); return k; };
const paceRules = (m, ux, uy) => timesOf('pace', m, ux, uy), sightRules = m => timesOf('sight', m), aimRules = (m, o) => timesOf('aim', m, o); // from slopePace(), highSight(), highAim()
const hideRules = (s, team) => groundRules().some(g => g.hides?.(s, team)); // from lurksFrom()
function eyeRules(t, grid) { for (const g of groundRules()) g.eyes?.(t, (x, y, r) => lookBy({ x, y }, grid, x, y, r)); } // from lookAround()
function drawRules(left, top) { for (const g of groundRules()) g.draw?.(left, top); } // from drawTerrain()
function lateRules(left, top) { for (const g of groundRules()) g.late?.(left, top); } // from drawOilSmoke()
const robotRules = (s, foes) => groundRules().some(g => g.robot?.(s, foes)); // from decide()
function relayGround(x, y) { // the ways have changed: walk round it, and nobody is left standing in a wall
  mapCells(); prepareNav();
  for (const m of men) if (!m.squad.inside && !m.squad.riding && gridOf(m.squad.type)[cellAt(m.x, m.y)]) [m.x, m.y] = freeNear(m.x, m.y, gridOf(m.squad.type));
  if (x !== undefined) reroute({ x, y }, -1);
}
savePart('ground', () => 0, () => { resetRules(); if (groundRules().some(g => g.cells)) { mapCells(); prepareNav(); } });
