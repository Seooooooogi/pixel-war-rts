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
// A chapter may call the flags of its battlefield by other names, those its people use. That is a copy of the battlefield, kept here in the same way: a saved match finds it by `mode`, and groundOf() in saga.js gives it.
for (const tale of Object.values(SAGAS)) for (const ch of [...tale.chapters, ...Object.values(tale.forks || {}).map(f => f.other)]) if (ch.names) {
  const { names, ...rest } = ch, m = groundOf(rest), mode = `named:${ch.id}`;
  HOUSES[mode] = { ...m, mode, points: m.points.map((p, k) => names[k] ? { ...p, name: names[k] } : p), hint: m.hint && Object.entries(names).reduce((s, [k, name]) => s.replaceAll(m.points[k].name, name), m.hint), song: m.song ?? MAPS.indexOf(m) };
}
