// The stories: how a chapter is written, and what all of them share. The stories themselves are in saga-home.js, saga-river.js and saga-east.js, thirty chapters each: only text and numbers.
// The rules are in saga.js, the screens in sagascreen.js and sagaplay.js, the goals that are put into words from the numbers in saga-goals.js.
//
// A line is [who, text], [who, text, flag] or [who, text, flag, only]. The camera goes to that flag (a number in POINTS). Without a name it is told by nobody in particular. only: when it is spoken, see saidTo() in saga.js, and face: the speaker's expression, one of FACE_MOODS in facepics.js.
// Every line has a recording that is found by who speaks and the exact words (dub.js): whoever changes a letter silences it.
//
// A chapter:
//   id, title, when     id also names the file with its recordings, dub/<id>.js
//   map, turned         a name in MAPS, or a sea or house ('naval', 'icesea', 'landing', 'cove', 'abbey', 'sweep'). turned: fought from the enemy's end (maps-turned.js); then flag 9 is where flag 1 was
//   sky                 { night, fall }. foe: the enemy's faction when it is not the usual one
//   mission, task       a name in MISSIONS, and what differs from its numbers in MISSION: flags, seconds (missions-saga.js). Without a mission it is an ordinary battle:
//   score, until        points of both sides to begin with; or seconds to hold out: lasting that long wins
//   aim, pay            times the enemy's own
//   slots, join, away   how many squads go in at the start; who comes to the company before this battle, a name in HEROES or [type, leader]; heroes who are elsewhere this time
//   foes, posts, own    what the enemy has besides two rifle squads; his squads that stand beside a flag from the start, [flag, type, …]; flags that are held from the start, [side, flag, …]
//   lend, ships         squads besides those the player picks, they stay with the company if they live; what the picked squads sail in, in that order
//   sink, guard         the enemy's ship of this kind that decides the battle when it goes down; one's own that must not
//   lively              the map's own rules (trains, tanks from the factory, oil that burns) also hold in a mission
//   todo, intro, outro  the first of the goals; the lines before and after
//   acts                once each, when their cue comes (CUES in saga.js). say: words over the radio, send: ['foe' or 'own', type], stock: manpower and fuel for the player
// A story: name, side, unit, face, foes (who speaks as an enemy), leaders (names for squads that are raised), the words on the screens, parts (from: the number of their first chapter), chapters, forks, end and ends.
//   forks[n]            before the chapter with index n the story parts: way a is chapters[n], way b is `other`. ask: the player chooses; by: the battle before decides, and told says it
//   ends                each has when(company): the first that fits is shown. company.path[n] is the way taken at n, company.fallen the squads that were lost
'use strict';
const CAST = {}, HEROES = {}, SAGAS = {}; // HEROES: those the story cannot do without. If the whole squad falls, its leader comes back with new men and without the rank. Everyone else gets the name of a leader, and never comes back
