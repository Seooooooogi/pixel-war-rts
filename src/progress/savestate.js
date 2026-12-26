// The whole state of a match as text, and back again. Nothing here knows the screen or the browser's storage; that is save.js.
// Everything reachable from a "part" is kept by itself: objects, arrays, Maps, Sets, and who points at whom. So a new property on a squad,
// a man, a shell, a point or `battle` needs nothing. Only three things have to be announced, from the file of the feature itself:
//   savePart(name, take, put)   a top-level variable of its own:  savePart('mines', () => mines, v => { mines = v; });
//   saveKnown(name, table)      a fixed table whose entries are pointed at:  saveKnown('GADGETS', () => GADGETS);
//   saveMaker(name, make)       a thing put on the map during a match, which carries made: [name, ...args]
// Loading starts from newBattle(), so whatever an older save does not mention has its normal value for a new match.
'use strict';
let replaying = null; // the finished battle being shown again, or null: replay.js. Here because the rules run without the screen too
const SAVE_VERSION = 1; // raise it when a value keeps its name but changes its meaning
const saveParts = new Map(), saveTables = new Map(), saveMakers = new Map();
const savePart = (name, take, put) => { saveParts.set(name, { take, put }); };
const saveKnown = (name, table) => { saveTables.set(name, table); };
const saveMaker = (name, make) => { saveMakers.set(name, make); };

/* ---------- objects to a flat list and back ---------- */
// A value is itself, or [n] for the n-th object of the list, ['@', table, key] for an entry of a fixed table, ['#', word] for what JSON lacks.
const saveOdd = { undefined, NaN, Infinity, '-Infinity': -Infinity };
const saveRoute = new Uint16Array(NAV * NAV).fill(65535); // stands in for a walking route: whoever walks finds it blank and works it out afresh
function packState(roots) {
  const list = [], number = new Map(), known = new Map(), odd = new Set();
  for (const [name, table] of saveTables) { const t = table(); if (t) for (const key of Object.keys(t)) if (t[key] && typeof t[key] === 'object') known.set(t[key], ['@', name, key]); }
  const waiting = [];
  const pack = (v, where) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : ['#', String(v)];
    if (v === undefined) return ['#', 'undefined'];
    if (typeof v !== 'object') { odd.add(where); return ['#', 'undefined']; }
    if (known.has(v)) return known.get(v);
    if (v instanceof Uint16Array && v.length === NAV * NAV) return ['#', 'route'];
    if (!number.has(v)) { number.set(v, list.length); list.push(null); waiting.push([v, where]); }
    return [number.get(v)];
  };
  const out = {};
  for (const name of Object.keys(roots)) out[name] = pack(roots[name], name);
  for (let n = 0; n < waiting.length; n++) { // a queue, not recursion: squads, men and targets form long chains
    const [v, where] = waiting[n];
    if (Array.isArray(v)) list[n] = { a: Array.from(v, x => pack(x, where + '[]')) };
    else if (v instanceof Map) list[n] = { m: [...v].map(([k, x]) => [pack(k, where + ' key'), pack(x, where + ' value')]) };
    else if (v instanceof Set) list[n] = { s: [...v].map(x => pack(x, where + ' entry')) };
    else if (ArrayBuffer.isView(v)) { const runs = []; for (const x of v) runs.length && runs[runs.length - 2] === x ? runs[runs.length - 1]++ : runs.push(x, 1); list[n] = { t: v.constructor.name, r: runs }; }
    else {
      const proto = Object.getPrototypeOf(v), o = {};
      if (proto && proto !== Object.prototype) odd.add(where); // something of the browser's, such as an element: only its plain values, if any
      for (const key of Object.keys(v)) if (typeof v[key] === 'function') odd.add(`${where}.${key}`); else o[key] = pack(v[key], `${where}.${key}`);
      list[n] = { o };
    }
  }
  if (odd.size) console.warn('not saved:', [...odd].slice(0, 8).join(', '));
  return { list, parts: out };
}
function unpackState({ list, parts }) {
  const kinds = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
  const made = list.map(n => n.a ? [] : n.m ? new Map() : n.s ? new Set() : n.t ? kinds[n.t].from(n.r.flatMap((x, k) => k % 2 ? [] : new Array(n.r[k + 1]).fill(x))) : {});
  const open = v => {
    if (!Array.isArray(v)) return v;
    if (v[0] === '#') { if (v[1] === 'route') return saveRoute; if (!Object.hasOwn(saveOdd, v[1])) throw Error('unknown value ' + v[1]); return saveOdd[v[1]]; }
    const got = v[0] === '@' ? saveTables.get(v[1])?.()?.[v[2]] : made[v[0]];
    if (!got) throw Error('nothing left of ' + v.join(' ')); // a weapon or a place that this version no longer has
    return got;
  };
  list.forEach((n, k) => {
    const to = made[k];
    if (n.a) for (const x of n.a) to.push(open(x));
    else if (n.m) for (const [a, b] of n.m) to.set(open(a), open(b));
    else if (n.s) for (const x of n.s) to.add(open(x));
    else if (n.o) for (const key of Object.keys(n.o)) to[key] = open(n.o[key]);
  });
  return Object.fromEntries(Object.entries(parts).map(([name, v]) => [name, open(v)]));
}

/* ---------- does a save fit this game? ---------- */
function saveSum(text) { let h = 2166136261; for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 16777619); return (h >>> 0).toString(36); }
// new properties of a squad or a man would be missing from an old save, so a change in how they are made ends it
const saveStamp = () => `${SAVE_VERSION}-${saveSum([addSquad, addMan, newBattle].join('\n').replaceAll('EASE * ', ''))}`; // the level's strength is a number in the save, no change of its shape: matches from before EASE go on
const saveLayout = () => saveSum(JSON.stringify([chart.points, chart.bases, things.filter(t => !t.made).map(t => [t.kind, t.rect, t.full])]));

/* ---------- a whole match ---------- */
const mapKey = () => chart.key || chart.only || chart.mode || (chart.custom ? mapPost.key(chart) : MAPS.indexOf(chart)), mapOf = key => graveMapOf(key) || HOUSES[key] || mapPost.find(key) || SEAS[key] || MAPS[key]; // a map made for one mode goes by the name of the mode
function takeState(level) {
  const roots = {};
  for (const [name, part] of saveParts) roots[name] = part.take();
  return { map: mapKey(), drawn: chart.plan, layout: saveLayout(), level, added: things.filter(t => t.made).map(t => t.made), ...packState(roots) };
}
function putState(state) { // the right map has to be loaded; throws when the save does not fit, and then newBattle() has to clean up
  if (mapOf(state.map) !== chart) throw Error('another map');
  newBattle(state.level);
  while (things.length && things[things.length - 1].made) things.pop();
  if (saveLayout() !== state.layout) throw Error('the map has changed');
  for (const [name, ...args] of state.added) { const n = things.length; if (!saveMakers.has(name)) throw Error('no maker for ' + name); saveMakers.get(name)(...args); if (things.length !== n + 1) throw Error(name + ' has to make one thing'); things[n].made = [name, ...args]; }
  const parts = unpackState(state);
  for (const [name, part] of saveParts) if (name in parts) part.put(parts[name]);
  const sound = n => typeof n === 'number' && Number.isFinite(n);
  for (const m of men) if (![m.x, m.y, m.hp, m.yaw].every(sound) || !m.squad?.men.includes(m)) throw Error('a damaged man');
  for (const s of squads) if (!UNITS[s.type] || ![s.x, s.y, s.fear].every(sound)) throw Error('a damaged squad');
  if (![battle.time, ...score, ...stock.flatMap(s => [s.manpower, s.fuel])].every(sound) || battle.over) throw Error('a damaged match');
}

saveKnown('WEAPONS', () => WEAPONS); saveKnown('UNITS', () => UNITS); saveKnown('POINTS', () => POINTS); saveKnown('TREES', () => TREES); saveKnown('MAPS', () => MAPS);
saveKnown('things', () => things); saveKnown('STAGES', () => typeof STAGES === 'undefined' ? null : STAGES);

// the ground comes first, because nothing can stand on it before it is there
savePart('craters', () => freshCraters, list => { for (const [x, y] of list) scorch(x, y); }); // the same marks appear again at the same spots
{
  const FIXED = new Set(['kind', 'rect', 'height', 'draw', 'stages', 'id', 'box', 'crush', 'tree', 'full', 'name', 'made']); // what the map itself gives a thing; all else belongs to the match
  savePart('things', () => {
    const out = new Map();
    for (const t of things) {
      const own = Object.fromEntries(Object.entries(t).filter(([key, v]) => !FIXED.has(key) && v != null && typeof v !== 'function'));
      if (own.stage || own.hp !== t.full || Object.keys(own).some(key => key !== 'stage' && key !== 'hp')) out.set(t, own);
    }
    return out;
  }, list => {
    for (const t of things) { delete t.shaken; t.posts = null; }
    for (const [t, own] of list) { Object.assign(t, own); if (t.tree) t.tree.down = t.stage > 0; }
    compose(); mapCells(); prepareNav();
  });
}
savePart('points', () => POINTS.map(p => ({ ...p })), list => list.forEach((p, k) => Object.assign(POINTS[k], p)));
savePart('battle', () => battle, v => { battle = v; });
savePart('squads', () => squads, v => { squads = v; });
savePart('men', () => men, v => { men = v; });
savePart('squadId', () => squadId, v => { squadId = v; });
savePart('fallen', () => fallen, v => { fallen = v; });
savePart('wrecks', () => wrecks, v => { wrecks = v; });
savePart('shells', () => shells, v => { shells = v; });
savePart('rounds', () => rounds, v => { rounds = v; });
savePart('trails', () => trails, v => { trails = v; });
savePart('lost', () => lost, v => { lost = v; });
savePart('stock', () => stock, v => { stock = v; });
savePart('score', () => score, v => { score = v; });
savePart('queues', () => queues, v => { queues = v; });
savePart('tick', () => tick, v => { tick = v; });
savePart('fog', () => ({ seen, memory, fogClock, fogTurn }), v => {
  seen.forEach((g, t) => g.set(v.seen[t]));
  memory.forEach((m, t) => { m.clear(); for (const [s, g] of v.memory[t]) m.set(s, g); });
  fogClock = v.fogClock; fogTurn = v.fogTurn; soften(); light.set(lightGoal);
});
savePart('embers', () => wreckOf === battle ? embers : [], v => { sameBattle(); embers = v; }); // ruins go on smoking; bricks and dust in the air are let go
