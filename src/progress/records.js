// The record book: every finished battle of the player, kept in this browser, and the medals earned with them.
// It writes one entry whenever a result screen opens (see the end) and reads battle.report for what the squads did. The first lesson, watching two computers and battles given up are not written.
// A mode of its own may set battle.record = { mode: 'survival', name: '생존전', rates: false, note: '12번째 공격까지 버팀' } at any time before the end:
//   mode, name: what it is called; rates: false keeps it out of the win rates; note: a few words for the list of battles.
// The screen is in recordpage.js.
'use strict';
// count(c): how far the player has come; the medal is given at `goal` (a number, or a function where it depends on what the game has). c: see facts()
const MEDALS = (() => {
  const plainWin = g => g.won && !g.mission && g.rates; // a whole battle for the score or the headquarters
  const some = test => c => c.won.some(test) ? 1 : 0;
  const kinds = (list, of) => new Set(list.map(of).filter(Boolean)).size;
  const total = (list, of) => list.reduce((n, g) => n + of(g), 0);
  const FOUL = ['storm', 'blizzard', 'sand'];
  return [
  { part: '승리', list: [
    { id: 'first', icon: 'flag', name: '첫 승리', about: '전투에서 한 번 이기기', count: c => c.won.length, goal: 1 },
    { id: 'ten', icon: 'flag', name: '믿음직한 지휘관', about: '전투에서 10번 이기기', count: c => c.won.length, goal: 10 },
    { id: 'fifty', icon: 'flag', name: '백전노장', about: '전투에서 50번 이기기', count: c => c.won.length, goal: 50 },
    { id: 'streak', icon: 'swords', name: '파죽지세', about: '5번 연달아 이기기', count: c => c.streak, goal: 5 },
    { id: 'hard', icon: 'helmet', name: '어려운 길', about: '어려움 이상에서 이기기', count: some(g => g.level >= 2), goal: 1 },
    { id: 'stages', icon: 'flag', name: '전선 돌파', about: '모든 스테이지 완료하기', count: c => c.stages, goal: () => STAGES.length },
    { id: 'story', icon: 'book', name: '집으로 가는 길', about: '연합군 스토리를 끝까지 마치기', count: c => c.chapters, goal: () => SAGAS.home.chapters.length },
    { id: 'river', icon: 'book', name: '강 건너에서', about: '독일군 스토리를 끝까지 마치기', count: c => c.river, goal: () => SAGAS.river.chapters.length },
    { id: 'east', icon: 'book', name: '동쪽에서 온 길', about: '소련군 스토리를 끝까지 마치기', count: c => c.east, goal: () => SAGAS.east.chapters.length },
    { id: 'isle', icon: 'book', name: '섬에 남은 이름', about: '일본군 스토리를 끝까지 마치기', count: c => c.isle, goal: () => SAGAS.isle?.chapters.length || 30 },
    { id: 'conquest', icon: 'map', name: '온 땅을 하나로', about: '점령 캠페인에서 적 사령부를 점령하기', count: c => c.conquests, goal: 1 },
    { id: 'fourway', icon: 'flag', name: '마지막 깃발', about: '점령 캠페인 4파전에서 이기기', count: c => c.fourways, goal: 1 },
    { id: 'ends', icon: 'book', name: '다른 길로', about: '모든 스토리의 결말을 모두 보기', count: c => c.ends, goal: () => Object.values(SAGAS).reduce((n, s) => n + s.ends.length, 0) },
  ] },
  { part: '이기는 방법', list: [
    { id: 'base', icon: 'flag', name: '본부 함락', about: '적 본부를 점령해 이기기', count: some(g => g.how === 'base'), goal: 1 },
    { id: 'behind', icon: 'swords', name: '역전승', about: '점수가 80점 넘게 뒤졌다가 이기기', count: some(g => plainWin(g) && g.behind > 80), goal: 1 },
    { id: 'close', icon: 'swords', name: '구사일생', about: '아군 점수가 30점 이하일 때 이기기', count: some(g => plainWin(g) && g.how === 'score' && g.score[0] <= 30), goal: 1 },
    { id: 'clean', icon: 'man', name: '모두 함께', about: '보통 이상에서 분대를 하나도 잃지 않고 이기기. 임무는 포함하지 않습니다', count: some(g => plainWin(g) && g.level > 0 && !g.wiped), goal: 1 },
    { id: 'fast', icon: 'play', name: '번개 작전', about: '보통 이상에서 7분 안에 이기기. 임무는 포함하지 않습니다', count: some(g => plainWin(g) && g.level > 0 && g.time <= 420), goal: 1 },
    { id: 'foot', icon: 'man', name: '두 발로', about: '전차와 차량을 한 대도 부르지 않고 이기기. 임무는 포함하지 않습니다', count: some(g => plainWin(g) && !g.cars), goal: 1 },
  ] },
  { part: '분대', list: [
    { id: 'ace', icon: 'helmet', name: '에이스 분대', about: '한 전투에서 한 분대로 적 40명 쓰러뜨리기', count: c => c.down, goal: 40 },
    { id: 'hunter', icon: 'helmet', name: '전차 사냥꾼', about: '한 전투에서 한 분대로 차량 3대 파괴하기', count: c => c.tanks, goal: 3 },
    { id: 'elite', icon: 'helmet', name: '최정예', about: '분대를 3단계 정예까지 키우기', count: c => c.rank, goal: 3 },
    { id: 'legend', icon: 'helmet', name: '살아 있는 전설', about: '분대를 10단계 전설까지 키우기', count: c => c.rank, goal: 10 },
    { id: 'foes', icon: 'swords', name: '화력 우세', about: '적 병사를 모두 합쳐 1000명 쓰러뜨리기', count: c => total(c.all, g => g.down), goal: 1000 },
    { id: 'scrap', icon: 'guns', name: '고철 수집가', about: '적 차량을 모두 합쳐 50대 파괴하기', count: c => total(c.all, g => g.tanks), goal: 50 },
    { id: 'flags', icon: 'flag', name: '깃발 수집가', about: '거점을 모두 합쳐 200번 점령하기', count: c => total(c.all, g => g.flags), goal: 200 },
  ] },
  { part: '두루 겪기', list: [
    { id: 'maps', icon: 'scout', name: '어디서든', about: '모든 전장에서 이기기', count: c => kinds(c.won.filter(g => c.maps.includes(g.map)), g => g.map), goal: c => c.maps.length },
    { id: 'hardmaps', icon: 'scout', name: '전장의 주인', about: '모든 전장에서 어려움 이상으로 이기기', count: c => kinds(c.won.filter(g => g.level >= 2 && c.maps.includes(g.map)), g => g.map), goal: c => c.maps.length },
    { id: 'bosses', icon: 'air', name: '모든 지휘관', about: '지휘관마다 한 번씩 이기기', count: c => kinds(c.won.filter(g => g.boss in BOSSES), g => g.boss), goal: () => Object.keys(BOSSES).length },
    { id: 'sides', icon: 'swords', name: '양쪽의 전쟁', about: '연합군과 독일군으로 한 번씩 이기기', count: c => kinds(c.won.filter(g => g.side === 'allies' || g.side === 'axis'), g => g.side), goal: 2, when: () => typeof FACTIONS !== 'undefined' },
    { id: 'soviet', icon: 'flag', name: '세 번째 깃발', about: '소련군으로 이기기', count: some(g => g.side === 'soviet'), goal: 1 },
    { id: 'japan', icon: 'flag', name: '바다 건너의 깃발', about: '일본군으로 이기기', count: some(g => g.side === 'japan'), goal: 1 },
    { id: 'styles', icon: 'eye', name: '적을 알고', about: '돌격형, 방어형, 기갑형 적을 한 번씩 이기기', count: c => kinds(c.won.filter(g => ['rush', 'hold', 'armour'].includes(g.style)), g => g.style), goal: 3 },
    { id: 'night', icon: 'eye', name: '야간 작전', about: '밤에 이기기', count: some(g => g.night), goal: 1 },
    { id: 'storm', icon: 'smoke', name: '악천후', about: '뇌우, 눈보라, 모래바람 가운데 하나에서 이기기', count: some(g => FOUL.includes(g.fall)), goal: 1 },
  ] },
  ].map(p => ({ ...p, list: p.list.filter(m => !m.when || m.when()) }));
})();

const recordBook = (() => {
  const KEY = 'pixelwar-records', MOST = 1000; // battles kept; about 0.4 KB each. Medals stay when an old battle goes
  const MODES = { stages: '스테이지', free: '자유 전투', story: '스토리' };
  let whole = true; // the last attempt to write worked
  let kept = { list: [], got: {} }; // list: the battles, oldest first. got: when each medal was earned

  /* ---------- reading and writing: whatever comes from outside is taken apart and put together again ---------- */
  const number = (v, most = 1e6) => Number.isFinite(v) ? Math.min(most, Math.max(0, v)) : 0, text = (v, most = 60) => typeof v === 'string' ? v.slice(0, most) : '';
  function entry(g) {
    if (!g || typeof g !== 'object' || !text(g.id) || !(g.at > 0 && g.at < 8e15) || !text(g.map)) return null;
    return { id: text(g.id), at: g.at, won: g.won === true, how: text(g.how, 12), time: number(g.time), mode: text(g.mode, 20), name: text(g.name), title: text(g.title), note: text(g.note, 80), rates: g.rates !== false, map: text(g.map), mission: text(g.mission, 20),
      level: [0, 1, 2, 3].includes(g.level) ? g.level : 1, side: text(g.side, 20), boss: text(g.boss, 20), bossName: text(g.bossName), style: text(g.style, 20), night: g.night === true, fall: text(g.fall, 12),
      score: [number(g.score?.[0]), number(g.score?.[1])], behind: number(g.behind), down: number(g.down), tanks: number(g.tanks), flags: number(g.flags), wiped: number(g.wiped), lost: number(g.lost), cars: number(g.cars), top: [number(g.top?.[0]), number(g.top?.[1]), number(g.top?.[2], TOP_RANK)],
      best: (Array.isArray(g.best) ? g.best : []).slice(0, 3).filter(s => s && text(s.type, 20)).map(s => ({ type: text(s.type, 20), name: text(s.name), rank: Math.round(number(s.rank, TOP_RANK)), down: number(s.down), tanks: number(s.tanks), flags: number(s.flags), lost: number(s.lost), worth: number(s.worth), gone: s.gone === true })) };
  }
  function book(v) {
    const got = {}; for (const p of MEDALS) for (const m of p.list) if (v?.got?.[m.id] > 0 && v.got[m.id] < 8e15) got[m.id] = v.got[m.id];
    return { list: (Array.isArray(v?.list) ? v.list : []).map(entry).filter(Boolean), got };
  }
  function join(a, b) { // two books into one: every battle once, every medal on its earlier day
    const got = { ...a.got }; for (const k in b.got) got[k] = Math.min(b.got[k], got[k] ?? Infinity);
    return { list: [...new Map([...a.list, ...b.list].map(g => [g.id, g])).values()].sort((x, y) => x.at - y.at).slice(-MOST), got };
  }
  const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }; // null: nothing there, damaged, or storage is closed
  const load = () => { kept = join(kept, book(stored(KEY))); }; // another tab may have written since
  function save() { try { localStorage.setItem(KEY, JSON.stringify(kept)); whole = true; } catch { whole = false; } }

  /* ---------- medals ---------- */
  function facts() {
    const all = kept.list, rated = all.filter(g => g.rates), top = k => Math.max(0, ...all.map(g => g.top[k])), done = stored('pixelwar-stages')?.done || {};
    let run = 0, streak = 0; for (const g of rated) { run = g.won ? run + 1 : 0; streak = Math.max(streak, run); }
    return { all, rated, won: rated.filter(g => g.won), streak, run, down: top(0), tanks: top(1), rank: top(2), maps: MAPS.filter(m => !m.custom).map(m => m.name),
      stages: STAGES.filter(s => done[s.id]).length, conquests: stored('pixelwar-conquest')?.wins?.length || 0, fourways: stored('pixelwar-conquest')?.wins?.filter?.(w => w?.armies === 4).length || 0, chapters: number(stored('pixelwar-saga')?.at, SAGAS.home.chapters.length), river: number(stored('pixelwar-saga-river')?.at, SAGAS.river.chapters.length), east: number(stored('pixelwar-saga-east')?.at, SAGAS.east.chapters.length), isle: number(stored('pixelwar-saga-isle')?.at, SAGAS.isle?.chapters.length || 30), ends: ['pixelwar-saga', 'pixelwar-saga-river', 'pixelwar-saga-east', 'pixelwar-saga-isle'].reduce((n, k) => n + (stored(k)?.ends?.length || 0), 0) }; // what was won before there was a record book counts here
  }
  const goalOf = (m, c) => typeof m.goal === 'function' ? m.goal(c) : m.goal;
  function award() { // the medals that are new now
    const c = facts(), fresh = MEDALS.flatMap(p => p.list).filter(m => !kept.got[m.id] && m.count(c) >= goalOf(m, c));
    for (const m of fresh) kept.got[m.id] = Date.now();
    return fresh;
  }

  /* ---------- a battle is over ---------- */
  function describe() {
    const r = battle.report || { sides: [{}, {}], squads: {}, flow: [] }, dead = undead(), us = dead ? {} : r.sides[me], own = dead ? [] : Object.values(r.squads).filter(n => (n.team || 0) === me), own3 = own.filter(n => n.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, 3);
    const rule = battle.record || {}, stage = STAGES[battle.stage], ch = battle.saga && chapterOf(battle.saga), mission = battle.mission?.kind || '', mode = rule.mode || (ch ? 'story' : stage ? 'stages' : 'free');
    return entry({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: Date.now(), won: didWin(), how: battle.how, time: Math.round(battle.time), mode, name: rule.name || '', note: rule.note || '', rates: rule.rates,
      title: ch ? `${battle.saga.chapter + 1}장 ${ch.title}` : stage ? `스테이지 ${battle.stage + 1} ${mission ? MISSIONS[mission].title : chart.name}` : '', map: chart.name, mission,
      level: battle.level ?? +document.querySelector('input[name=level]:checked').value, side: typeof sideOf === 'function' ? sideOf(me) : 'allies', boss: battle.boss?.[me] || '', bossName: bossOf(me)?.name || '', style: battle.style?.[1 - me] || '', night: battle.sky?.night, fall: battle.sky?.fall,
      score: [score[me], score[1 - me]].map(Math.ceil), behind: mission ? 0 : Math.round(Math.max(0, ...r.flow.map(f => f[2 - me] - f[1 + me]))), down: us.down, tanks: us.tanks, flags: us.flags, wiped: us.wiped, lost: lost[me],
      cars: own.filter(n => n.vehicle).length, top: ['down', 'tanks', 'rank'].map(k => Math.max(0, ...own.map(n => n[k]))), best: own3 });
  }
  function write() { // returns the new medals, or null when there is nothing to write
    if (!battle.over || battle.lesson || battle.watch || battle.recorded) return null;
    battle.recorded = true;
    load(); kept = join(kept, { list: [describe()], got: {} });
    const fresh = award(); save();
    return fresh;
  }

  /* ---------- to another browser: the whole book as one piece of text ---------- */
  const give = () => JSON.stringify({ pixelwar: 1, ...kept });
  function take(words) { // how many battles were new, or -1 when it is no record book
    let v; try { v = JSON.parse(words); } catch { return -1; }
    if (v?.pixelwar !== 1 || !Array.isArray(v.list)) return -1;
    load(); const had = new Set(kept.list.map(g => g.id));
    kept = join(kept, book(v)); award(); save();
    return kept.list.filter(g => !had.has(g.id)).length;
  }
  return { write, give, take, facts, goalOf, load() { load(); if (award().length) save(); return kept; }, modeName: g => g.name || MODES[g.mode] || g.mode, modes: MODES, whole: () => whole };
})();
