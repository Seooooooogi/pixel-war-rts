// The battlefields once more with the two sides changed about: the same ground, but the player begins where the enemy used to. For the stories, so that a second battle on a map is another battle.
// Only the headquarters and the order of the flags are turned. The supply links are the same from either end, so flag k becomes flag 10 - k.
// They are in HOUSES (maps-house.js), for they are not among the maps to choose from; a saved match finds them there by `mode`. turnedMap(m) gives the one that belongs to m.
'use strict';
const turnedMap = m => HOUSES[`turned:${m.name}`];
for (const m of [...MAPS, HOUSES.abbey]) {
  const points = [...m.points].reverse(), last = points.length - 1, mode = `turned:${m.name}`;
  points[0] = { ...points[0], name: m.points[0].name }; points[last] = { ...points[last], name: m.points[last].name };
  HOUSES[mode] = { ...m, mode, points, bases: [...m.bases].reverse(), front: [...m.front].reverse(), out: [...m.out].reverse(), song: m.song ?? MAPS.indexOf(m) };
}
