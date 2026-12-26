// Zombie defence: what the pay buys late in a battle. Two calls beside the air raid, the raid charged at once, and contracts.
//   barrage, napalm   calls like those of support.js and boss.js (SUPPORT, CALLS, MORE), only on the maps of this mode. Each call makes the next one of its kind dearer
//   charge            fills the gauge of the air raid; the price is for the part that is missing
//   a contract        a stake is put down and a stronger horde comes at once. Whoever beats all of it in time, with the building in the middle still whole enough, gets the stake back several times
// What it keeps is plain data in battle.mission.deals, see dealsOf(). Nothing of it changes a battle in which none of this is bought.
// A zombie that belongs to a contract carries o.pact, its number. Everything goes through callSupport() and fundOrder(), so it works for two as well; for two the prices and the contract are shared.
// Loaded after coopscreen.js: the rules come first, then the pictures, then the sheet that opens from the button of the air raid. The balance tool skips this file.
'use strict';
const BOUGHT = {                                          // price of the first call, times that for each one after
  barrage: { price: 300, more: 1.2 }, napalm: { price: 380, more: 1.2 },
  charge: { kill: 1.6, more: 1.2, least: .15 },           // kill: price of each kill that is still missing; least: share of the full price that is asked at any rate
  pay: .5,                                                // share of the usual pay for whoever dies of these two: they are there to spend on, not to earn with
  keep: .8,                                               // how much of the growing health of the dead their force follows
};
SUPPORT.barrage = { manpower: 300, fuel: 0, first: 0, wait: 7, fuse: 2.8, shells: 24, gap: .24, fall: .7, radius: 7 };
SUPPORT.napalm = { manpower: 380, fuel: 0, first: 0, wait: 7, fuse: 3, spots: 9, apart: 1.95, wide: 1.05, late: .1, lasts: 11, power: 4.5, high: 8, fall: .5, radius: 8 }; // two rows of spots along the line; power: times the usual heat of burning ground
WEAPONS.barrage = { kind: 'mortar', blast: 3.2, soft: 210, pierce: 420, wreck: 0, fear: 0, size: 1.45 };
WEAPONS.napalm = { kind: 'mortar', blast: 2, soft: 60, pierce: 60, wreck: 0, fear: 0, size: .9 };
const PACT = {
  first: 60, wait: [30, 12], warn: 5, long: 5,            // seconds before the first contract, between two (and so many more after each one), until the horde comes, and in which all of it comes in
  hurt: .15,                                              // the contract is lost when the building in the middle loses this share of its health
  every: 20,                                              // seconds between two looks at what a stake is now
  seconds: 12, many: [24, 120],                           // a horde is what would come in so many seconds at this moment; at least and at most
  tough: [1.2, .04],                                      // times the usual health, and more for each contract won
  kinds: {                                                // stake: share of all that was earned so far, at least and at most. The upper limit and the growing wait keep contracts from paying more and more; back: times the stake; mix: who comes, by share
    rush: { name: '질주 떼', about: '질주형 좀비가 한꺼번에 달려듭니다', stake: [.06, 150, 800], back: 2, time: 60, size: 1, mix: [['runner', 1]] },
    iron: { name: '철갑 떼', about: '철모형, 방패형이 장교와 함께 옵니다', stake: [.12, 300, 1500], back: 2.5, time: 95, size: .8, mix: [['officer', .04], ['shield', .3], ['helmet', .66]] },
    chief: { name: '거물 사냥', about: '더 단단한 보스가 졸개를 데리고 옵니다', stake: [.2, 500, 2500], back: 3, time: 160, size: .4, boss: 1.1, mix: [['walker', 1]] },
  },
};
for (const g of GRAVE_MAPS) g.calls = ['air', 'barrage', 'napalm']; // callsOf() in boss.js
const TENS = v => Math.ceil(v / 10) * 10;
const dealsOf = m => m.deals ||= { spent: {}, pact: null, n: 0, won: 0, next: PACT.first, sum: 0, at: -99 }; // spent: how often each was bought; pact: the contract going on; n, won: contracts so far; next: when one can be made again; sum, at: what was earned at the last look, so that a stake does not change under the finger
const spentOn = (m, what) => dealsOf(m).spent[what] || 0;
const dearer = (m, what) => { let k = 1; for (let n = spentOn(m, what); n > 0; n--) k *= BOUGHT[what].more; return k; }; // not **: browsers differ in its last digit
const cheapness = () => chart.deal ?? 1;
const boughtPrice = (m, what) => TENS(BOUGHT[what].price * dearer(m, what) * cheapness());
const chargePrice = m => TENS(raidNeed(m) / (chart.toll ?? 1) * BOUGHT.charge.kill * cheapness() * dearer(m, 'charge') * Math.max(BOUGHT.charge.least, 1 - m.gauge / raidNeed(m)));
const countSpent = (m, what) => { dealsOf(m).spent[what] = spentOn(m, what) + 1; };
const forceNow = () => 1 + (healthNow(battle.time - ZOMBIE.first, battle.mission.level) / healthNow(0, battle.mission.level) - 1) * BOUGHT.keep;
const isBought = kind => kind === 'barrage' || kind === 'napalm';
const firedBy = pad => ({ pad, team: 0, type: 'mortar', men: [], id: -9, rank: 0, state: 'hold' }); // whose kills these are, see reward()

/* ---------- the two calls ---------- */
const stripAt = (a, f, s) => [a.x + Math.cos(a.yaw) * f - Math.sin(a.yaw) * s, a.y + Math.sin(a.yaw) * f + Math.cos(a.yaw) * s]; // f: along the strip, s: to its side
const stripLong = SUPPORT.napalm.apart * (SUPPORT.napalm.spots - 1) / 2;
Object.assign(CALLS, {
  barrage: { name: '집중 포격', key: 'KeyH', letter: 'H', price: SUPPORT.barrage, hint: '포격할 곳', done: () => `${Math.round(SUPPORT.barrage.fuse)}초 뒤 포탄 ${SUPPORT.barrage.shells}발이 떨어집니다` },
  napalm: { name: '네이팜', key: 'KeyN', letter: 'N', price: SUPPORT.napalm, turns: true, across: true, hint: '불태울 곳', done: () => `${SUPPORT.napalm.fuse}초 뒤 불길이 길목을 막습니다` },
});
Object.assign(MORE, {
  barrage: {
    common: true, where: () => '', hit: () => false,
    make(a) {
      const p = SUPPORT.barrage; countSpent(battle.mission, 'barrage'); a.by = firedBy('barrage'); hear('salvo');
      a.marks = Array.from({ length: p.shells }, (_, k) => { const q = Math.random() * 6.283, r = Math.sqrt((k * .618 + Math.random() * .3) % 1) * (p.radius - .8); return [a.x + Math.cos(q) * r, a.y + Math.sin(q) * r, k * p.gap + Math.random() * .12]; }); // evenly over the circle, or luck would leave holes
    },
    step(a, dt, was) {
      a.marks.forEach(([x, y, late], k) => { if (k % 3 === 0 && was + late > .95 && a.left + late <= .95) hear('whistle', x, y); });
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) {
        const [x, y] = a.marks[a.done++], w = WEAPONS.barrage, k = forceNow();
        burst({ x, y, team: a.team, by: a.by, w: { ...w, soft: w.soft * k, pierce: w.pierce * k } }); shakeFrom(x, y, .35);
      }
      a.over = a.done >= a.marks.length;
    },
    zone(a, color, left, top) {
      ringOf(a.x, a.y, SUPPORT.barrage.radius + 1, color, left, top); marker(a.x, a.y, color, left, top);
      for (let k = 0; k < 6; k++) marker(a.x + Math.cos(k * 1.047) * 4.4, a.y + Math.sin(k * 1.047) * 4.4, color, left, top);
    },
    paint(a, color, left, top) {
      if (a.left > 1.5 || STILL || (clock * 6 | 0) % 2) this.zone(a, color, left, top);
      fuseBar(a, a.left > 0 ? a.left / SUPPORT.barrage.fuse : 1 - a.done / a.marks.length, a.left > 0 ? color : AMBER, left, top);
      return false; // the shells on their way down are drawn by drawSupport()
    },
  },
  napalm: { // our own men may stand in it, as with the flamethrowers of the pits
    common: true, where: () => '', hit: () => false,
    make(a) {
      const p = SUPPORT.napalm; countSpent(battle.mission, 'napalm'); a.by = { ...firedBy('napalm'), type: 'flamer' }; a.power = p.power * forceNow();
      a.marks = Array.from({ length: p.spots * 2 }, (_, k) => { const n = k >> 1, s = k % 2 ? 1 : -1; return [...stripAt(a, n * p.apart - stripLong + s * p.apart * .25, s * p.wide), n * p.late + (k % 2) * .05]; });
    },
    step(a, dt, was) {
      const p = SUPPORT.napalm;
      if (was > 2.3 && a.left <= 2.3) { hear('plane', a.x, a.y); }
      while (a.done < a.marks.length && a.left <= -a.marks[a.done][2]) {
        const [x, y] = a.marks[a.done++], w = WEAPONS.napalm; a.by.power = a.power;
        burst({ x, y, team: a.team, by: a.by, w: { ...w, soft: w.soft * forceNow() } }); if (a.done % 6 === 1) { shakeFrom(x, y, .4); hear('flame', x, y); }
        flames(); // flame.js: makes battle.fires if nobody has burnt anything yet
        if (nav[cellAt(x, y)] !== 2 && edgeOf(x, y) < 1) battle.fires.push({ x, y, team: a.team, by: a.by, age: 0, long: p.lasts, seed: Math.random() * 99 | 0 }); // it floats on water too
      }
      a.over = a.left < -3.5;
    },
    zone(a, color, left, top) {
      const p = SUPPORT.napalm, end = stripLong + 1.4, wide = p.wide + 1.1, put = (f, s) => { const q = project(...stripAt(a, f, s), 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top; flat(x, y + 1, 2, 2, INK); flat(x, y, 2, 1, color); };
      for (let f = -end; f <= end; f += .24) { put(f, wide); put(f, -wide); }
      for (let s = -wide; s <= wide; s += .24) { put(-end, s); put(end, s); }
      for (let k = -1; k <= 1; k++) for (const s of [-1, 1]) for (let r = 0; r < 1.1; r += .18) put(k * 5 + .5 - r, s * r); // which way the plane goes
    },
    paint(a, color, left, top) {
      const p = SUPPORT.napalm; if (a.left > 0) { if (a.left > 1.5 || STILL || (clock * 6 | 0) % 2) this.zone(a, color, left, top); fuseBar(a, a.left / p.fuse, color, left, top); }
      const r = 5 - stripLong - p.apart / p.late * a.left; if (Math.abs(r) > 60) return false; // just past the first spot when that one catches fire
      const f = planeFrame(a.team, a.yaw), [x, y] = stripAt(a, r, 0), q = project(x, y, p.high), g = project(x + SHADOW_X * p.high, y + SHADOW_Y * p.high, 0);
      drawShadow(f, Math.round(g.sx) - left, Math.round(g.sy) - top, left, top); drawBody(f, Math.round(q.sx) - left, Math.round(q.sy) - top, q.d + 30);
      return a.left <= 0 && a.done >= a.marks.length;
    },
  },
});
{
  const able = whyNoCall, terms = callTerms, paid = reward;
  callTerms = (t, kind) => undead() && isBought(kind) ? { manpower: boughtPrice(battle.mission, kind), fuel: 0, wait: SUPPORT[kind].wait } : terms(t, kind);
  whyNoCall = (t, kind) => {
    if (!undead() || !isBought(kind)) return able(t, kind);
    if (battle.lesson) return '튜토리얼에서는 폭격만 부를 수 있습니다';
    support().ready[kind] ||= [0, 0]; // a match saved before there were any
    const wait = callWait(t, kind);
    return wait > 0 ? `${CALLS[kind].name}: ${Math.ceil(wait)}초 뒤에 준비됩니다` : funds() < boughtPrice(battle.mission, kind) ? '자금이 모자랍니다' : '';
  };
  reward = o => { // whoever dies of what was bought brings in less, and does not charge the air raid
    if (battle.over || !isBought(o.slain)) return paid(o);
    const m = battle.mission, { gauge, share } = m; m.gauge = raidNeed(m); if (!DEAD[o.squad.horde].boss) m.share = (share || 1) * BOUGHT.pay;
    paid(o); m.gauge = gauge; if (share === undefined) delete m.share; else m.share = share;
  };
}

/* ---------- contracts ---------- */
const stakeOf = (m, kind) => { const [share, least, most] = PACT.kinds[kind].stake; const by = cheapness(); return TENS(clamp(Math.round(dealsOf(m).sum * share / 50) * 50, least * by, most * by)); };
const pactBack = (m, kind) => Math.round(stakeOf(m, kind) * PACT.kinds[kind].back);
const pactMen = m => { const list = [], { pact } = dealsOf(m); if (pact) for (const s of squads) if (s.horde) for (const o of s.men) if (o.pact === pact.n) list.push(o); return list; };
const pactLeft = m => pactMen(m).length + (dealsOf(m).pact?.left || 0);
function whyNotFund(act) { // what stands in the way of the charge or of a contract
  const m = battle.mission;
  if (battle.lesson) return '튜토리얼에서는 쓸 수 없습니다';
  if (act === 'charge') return m.gauge >= raidNeed(m) ? '폭격이 이미 준비됐습니다' : funds() < chargePrice(m) ? '자금이 모자랍니다' : '';
  if (!Object.hasOwn(PACT.kinds, act)) return '알 수 없는 명령입니다';
  const q = dealsOf(m);
  return q.pact ? '이미 계약이 진행 중입니다' : battle.time < q.next ? `${q.n ? '다음' : '첫'} 계약까지 ${Math.ceil(q.next - battle.time)}초 남았습니다` : funds() < stakeOf(m, act) ? '자금이 모자랍니다' : '';
}
function buyCharge() { // like raiseGun(): '' when it is done, otherwise why not
  const m = battle.mission, why = whyNotFund('charge');
  if (why) return why;
  stock[0].manpower -= chargePrice(m); countSpent(m, 'charge'); m.gauge = raidNeed(m); hear('ready'); return '';
}
function takePact(kind) { // the same for a contract
  const m = battle.mission, why = whyNotFund(kind);
  if (why) return why;
  const k = PACT.kinds[kind], q = dealsOf(m), stake = stakeOf(m, kind), t = battle.time - ZOMBIE.first, many = Math.round(clamp(flowNow(t, m.level) / tideNow(t) * PACT.seconds, ...PACT.many) * k.size);
  stock[0].manpower -= stake; q.n++;
  q.pact = { n: q.n, kind, stake, back: Math.round(stake * k.back), at: battle.time + PACT.warn, till: battle.time + PACT.warn + k.time, left: many, all: many, load: 0, whole: m.done, from: Math.random() * chart.graves.length | 0 };
  if (coop()) q.pact.seat = purseAt[0];
  hear('siren'); tell(`계약: ${PACT.warn}초 뒤 ${josa(k.name, '이', '가')} ${graveSide(q.pact.from)}에서 옵니다`); return '';
}
function fundOrder(act) { // 'charge' or the name of a contract; also what the friend's page asks for, so nothing is taken on trust
  if (!undead() || battle.over) return false;
  const why = act === 'charge' ? buyCharge() : takePact(act);
  if (why && !hushed) { hear('no'); say(why); }
  return !why;
}
relayOrder('fundOrder', ['word'], act => !whyNotFund(act)); // lockstep.js
function rousePact(m, kind) { // one of the horde of a contract
  const { pact: a, won } = dealsOf(m), g = chart.graves[a.from], r = Math.sqrt(Math.random()) * 6, w = Math.random() * 6.283;
  const o = rouse(kind, ...(chart.lines ? freeNear(SURGE.from[0] + Math.random() * SURGE.from[1], (Math.random() * 2 - 1) * (chart.post[1] - .8)) : freeNear(g.x + Math.cos(w) * r, g.y + Math.sin(w) * r)), .4 + Math.random() * .6);
  o.max = o.hp *= PACT.tough[0] + PACT.tough[1] * won; o.pact = a.n;
}
function wakeChief(m, k) { // the next big one of this map, stronger than when he comes by himself
  const list = chart.bosses.filter(b => b !== 'armor'), { pact, n } = dealsOf(m), kind = list[n % list.length], was = new Set(men), tigers = m.tigers;
  m.tigers = Math.max(1, tigers); wakeBoss(m, kind, pact.from);
  for (const o of men) if (!was.has(o)) { o.max = o.hp = bossHealth(kind, m) * k.boss; o.pact = pact.n; }
  m.tigers = tigers;
}
function stepPact(m, dt) { // from stepUndead()
  const q = dealsOf(m), a = q.pact;
  if (battle.time > q.at + PACT.every) { q.at = battle.time; q.sum = m.earned; }
  if (!a || battle.time < a.at) return;
  const k = PACT.kinds[a.kind];
  if (k.boss && !a.woke) { a.woke = true; wakeChief(m, k); }
  for (a.load += dt * a.all / PACT.long; a.load >= 1 && a.left > 0; a.load--) {
    a.left--; let pick = Math.random(), kind = k.mix[k.mix.length - 1][0];
    for (const [name, share] of k.mix) if ((pick -= share) < 0) { kind = name; break; }
    rousePact(m, kind);
  }
  const hurt = m.done < a.whole - PACT.hurt, late = battle.time > a.till, beaten = !a.left && !pactMen(m).length;
  if (!hurt && !late && !beaten) return;
  q.pact = null; q.next = battle.time + PACT.wait[0] + PACT.wait[1] * q.n;
  if (beaten) { q.won++; withSeat(a.seat, () => { stock[0].manpower += a.back; }); hear('promote'); tell(`계약 성공. 자금 ${a.back}을 받았습니다`); }
  else { hear('alarm'); tell(hurt ? `계약 실패. ${josa(chart.heart, '이', '가')} 크게 부서졌습니다` : '계약 실패. 시간 안에 막지 못했습니다'); }
}

/* ---------- the pictures ---------- */
{ // a mark over each zombie of the contract, on the ground and on the small map
  const { over, mini } = MISSION_PLAY.zombie;
  MISSION_PLAY.zombie.over = (m, left, top) => {
    over(m, left, top);
    for (const o of pactMen(m)) {
      const p = project(o.x, o.y, 0), x = Math.round(p.sx) - left, y = Math.round(p.sy) - top - (o.vehicle || DEAD[o.squad.horde].boss ? 44 : o.up > 0 ? 14 : 25);
      if (x < -5 || y < -5 || x > VW + 5 || y > VH + 5) continue;
      flat(x - 3, y - 1, 7, 3, INK); flat(x - 2, y + 2, 5, 1, INK); flat(x - 1, y + 3, 3, 1, INK); flat(x - 2, y, 5, 1, AMBER); flat(x - 1, y + 1, 3, 1, AMBER); flat(x, y + 2, 1, 1, AMBER);
    }
  };
  MISSION_PLAY.zombie.mini = m => { mini(m); mctx.fillStyle = '#ffb02e'; for (const o of pactMen(m)) { const p = project(o.x, o.y, 0); mctx.fillRect(p.sx / MINI | 0, p.sy / MINI | 0, 2, 2); } };
}

/* ---------- the sheet, and the figures of the contract that is going on ---------- */
{
  const button = $('raid'), menu = $('firemenu'), pill = $('pact'), title = button.querySelector('b'), put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const playing = () => undead() && active() && !battle.lesson;
  let drawn = '', openedAt = 0;
  const ABOUT = { barrage: '넓은 곳에 포탄을 퍼붓습니다', napalm: `${SUPPORT.napalm.lasts}초 동안 불길로 길목을 막습니다`, air: '폭격기 세 대가 줄지어 폭탄을 떨어뜨립니다', charge: '폭격을 바로 부를 수 있습니다' };
  const open = on => {
    if (menu.hidden === !on) return;
    menu.hidden = !on; button.setAttribute('aria-expanded', on); drawn = '';
    if (!on) return;
    openedAt = performance.now(); oneSheet(shut); stopPlacing(); openDig(false); openMake(false); aimStrike(false); stopPal();
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px'); fill();
  };
  const shut = () => open(false);
  SHEETS.push(shut);
  const clockOf = m => Math.max(0, Math.ceil(battle.time < dealsOf(m).pact.at ? dealsOf(m).pact.at - battle.time : dealsOf(m).pact.till - battle.time));
  const pactLine = m => battle.time < dealsOf(m).pact.at ? `${PACT.kinds[dealsOf(m).pact.kind].name}까지 ${clockOf(m)}초` : `${PACT.kinds[dealsOf(m).pact.kind].name} ${pactLeft(m)}마리, ${clockOf(m)}초`;
  function fill() { // written again only when something in it has changed
    const m = battle.mission, item = (act, name, letter, line, cost, why) => `<button type="button" data-act="${act}"${why ? ' class="no"' : ''}><b>${name}${letter ? `<span class="mouse"> (${letter})</span>` : ''}</b><span>${line}</span><span class="cost">${cost}</span></button>`;
    const calls = ['barrage', 'napalm'].map(k => { const wait = Math.ceil(callWait(me, k)); return item(k, CALLS[k].name, CALLS[k].letter, ABOUT[k], wait > 0 ? `준비 ${wait}초` : `자금 ${boughtPrice(m, k)}`, whyNoCall(me, k)); });
    const full = m.gauge >= raidNeed(m), raid = full ? item('air', '폭격', 'B', ABOUT.air, '준비됨, 무료', whyNoCall(me, 'air')) : item('charge', '폭격 즉시 충전', '', ABOUT.charge, `자금 ${chargePrice(m)}`, whyNotFund('charge')); // one place for both, as the row at the bottom is full on a phone
    const wait = Math.ceil(dealsOf(m).next - battle.time), deals = Object.keys(PACT.kinds).map(k => item(k, PACT.kinds[k].name, '', PACT.kinds[k].about, `${stakeOf(m, k)} 걸고 ${pactBack(m, k)} 받기`, whyNotFund(k)));
    const html = `<header><b>지원</b><p>부를수록 비싸집니다</p><button type="button" data-act="shut">닫기</button></header>${raid}${calls.join('')}<header><b>위험한 계약</b><p>${dealsOf(m).pact ? pactLine(m) : wait > 0 ? `${wait}초 뒤에 할 수 있습니다` : `시간 안에 모두 처치하세요. ${josa(chart.heart, '이', '가')} ${PACT.hurt * 100}% 넘게 부서지면 실패합니다`}</p></header>${deals.join('')}`;
    if (html === drawn) return;
    const had = menu.contains(document.activeElement) && document.activeElement.dataset.act;
    menu.innerHTML = drawn = html;
    if (had) menu.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  }
  openFire = () => { if (battle.lesson) aimStrike('air'); else open(menu.hidden); }; // from the button, in zombiescreen.js
  menu.addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act || !playing() || performance.now() - openedAt < 350) return; // see zombiescreen.js: the tap that opened it
    if (act === 'shut') return open(false);
    if (act === 'air' || isBought(act)) { if (!whyNoCall(me, act)) open(false); return aimStrike(act); } // it says itself why not
    const why = whyNotFund(act);
    if (why) { hear('no'); return say(why); }
    if (!fundOrder(act)) return;
    if (act === 'charge') say('폭격 준비 완료. 떼가 뭉친 곳에 부르세요');
    open(false);
  });
  for (const id of ['dig', 'back', 'open', 'pal']) $(id).addEventListener('click', () => open(false));
  addEventListener('pointerdown', e => { if (e.target === canvas) open(false); }, true);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !menu.hidden) { open(false); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  pill.addEventListener('click', () => { pill.blur(); const m = battle.mission; if (!playing() || !dealsOf(m).pact) return; const [cx, cy] = coreAt(), o = pactMen(m).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0]; focusOn(o || chart.graves[dealsOf(m).pact.from]); }); // to the nearest of them

  const plain = refreshPanels;
  refreshPanels = () => {
    plain(); put(title, undead() && battle.lesson ? '폭격' : '지원');
    const on = undead() && !battle.over && !battle.lesson, m = battle.mission;
    if (!on || !playing() || padOpen() >= 0 || !digMenu.hidden) open(false);
    const deal = on && !!dealsOf(m).pact; if (pill.hidden === deal) pill.hidden = !deal;
    if (!on) return;
    put(button.lastElementChild, aiming ? '취소' : raidShare() >= 100 ? '준비됨' : `폭격 ${raidShare()}%`);
    if (deal) { put(pill.firstElementChild, `계약: ${PACT.kinds[dealsOf(m).pact.kind].name}`); put(pill.lastElementChild, battle.time < dealsOf(m).pact.at ? `${clockOf(m)}초 뒤 도착` : `${pactLeft(m)}마리, ${clockOf(m)}초`); pill.classList.toggle('late', battle.time > dealsOf(m).pact.at && clockOf(m) < 20); }
    if (!menu.hidden) fill();
  };
  const ended = graveyard.over; // the result screen; for two coopscreen.js writes its own
  graveyard.over = () => { ended(); const won = battle.mission.deals?.won; if (won) $('story').textContent += ` 계약은 ${won}번 성공했습니다.`; };
}

// The sheet of a barricade and of the building in the middle: repair, a stronger material, and sending the squads picked there.
// The rules are in zombiewalls.js. It borrows the place and the looks of a weapon pit's sheet (#padmenu, zombiescreen.js), so only one of the two is ever open.
{
  const menu = $('padmenu'), BUILDING = -1, SHUT = null;
  let open = SHUT, built = '', openedAt = 0;
  const playing = () => undead() && active() && !battle.watch && !battle.lesson;
  const spotOf = k => { if (k !== BUILDING) return battle.mission.gates[k]; const [x, y] = coreAt(); return { x, y }; };
  const nameOf = k => { // as in hurtGate()
    if (k === BUILDING) return chart.heart;
    if (chart.words) return `${chart.words[k]} 문`;
    const g = battle.mission.gates[k], a = project(g.x, g.y, 0), o = project(0, 0, 0);
    return `${a.sx < o.sx ? '왼쪽' : '오른쪽'} ${a.sy < o.sy ? '위' : '아래'} 문`;
  };
  function rows(k) { // [act, name, line, price or word, can it be pressed]
    const m = battle.mission, cash = funds(), list = [], price = act => `자금 ${postPrice(k, act)}`, can = act => !whyNotPost(k, act);
    if (k === BUILDING) {
      const house = bunkerOf(), whole = !house || house.hp >= house.full, level = postOf(m).level, less = Math.round((1 - 1 / (1 + (level + 1) * POSTWORK.heart.tough)) * 100);
      list.push(['fix', '수리', whole ? '부서진 곳이 없습니다' : `체력을 ${POSTWORK.heart.part * 100}% 되돌립니다`, whole ? '' : price('fix'), can('fix')]);
      list.push(['raise', `${level + 1}단계 보강`, `받는 피해가 처음보다 ${less}% 줄어듭니다`, price('raise'), can('raise')]);
      if (chosen().some(usesHouse)) list.push(['send', '분대 들여보내기', '고른 분대가 안에서 쏩니다', '무료', true]);
      return list;
    }
    const g = m.gates[k], tier = g.tier || 0, next = POSTWORK.gate.name[tier + 1], whole = g.hp >= gateFull(g);
    list.push(['fix', g.hp > 0 || whole ? '바로 고치기' : '다시 세우기', whole ? '부서진 곳이 없습니다' : '분대가 없어도 한 번에 고칩니다', whole ? '' : price('fix'), can('fix')]);
    list.push(next ? ['raise', `${josa(next, '으로', '로')} 강화`, `체력이 ${POSTWORK.gate.hp[tier + 1]}으로 늘고 보스도 ${POSTWORK.gate.blows[tier + 1]}번은 쳐야 부숩니다`, price('raise'), can('raise')] : ['full', '강화 완료', '더 올릴 단계가 없습니다', '', false]);
    if (chosen().length) list.push(['send', '분대 보내기', '고른 분대가 문 안쪽에 섭니다', '무료', true]);
    return list;
  }
  const lineOf = k => { const m = battle.mission, house = bunkerOf(); if (k === BUILDING) return `체력 ${Math.ceil((house ? house.hp / house.full : 0) * 100)}%${postOf(m).level ? `, 보강 ${postOf(m).level}단계` : ''}`; const g = m.gates[k]; return `${POSTWORK.gate.name[g.tier || 0]} 바리케이드, ${g.hp > 0 ? `체력 ${Math.ceil(g.hp / gateFull(g) * 100)}%` : '부서졌습니다'}`; };
  function fill() { // the buttons stay the same elements while only words and prices change, so that a slow press is not lost
    const list = rows(open), key = open + list.map(r => r[0]).join();
    if (key !== built) {
      const had = menu.contains(document.activeElement) && document.activeElement.dataset.post; built = key;
      menu.innerHTML = '<header><b></b><p></p><button type="button" data-post="shut">닫기</button></header>' + list.map(r => `<button type="button" data-post="${r[0]}"><b></b><span></span><span class="cost"></span></button>`).join('');
      if (had) menu.querySelector(`[data-post="${had}"]`)?.focus({ preventScroll: true });
    }
    const put = (el, text) => { if (el.textContent !== text) el.textContent = text; }, head = menu.firstElementChild;
    put(head.children[0], nameOf(open)); put(head.children[1], lineOf(open));
    list.forEach(([, ...words], n) => { const b = menu.children[n + 1]; for (const j of [0, 1, 2]) put(b.children[j], words[j]); b.classList.toggle('no', !words[3]); });
  }
  function show(k) {
    const was = open; open = k; built = '';
    if (k === SHUT) { if (was !== SHUT) { menu.hidden = true; canvas.style.translate = ''; menu.setAttribute('aria-label', '포좌'); } return; }
    openedAt = performance.now(); oneSheet(shut); menu.hidden = false; canvas.style.translate = ''; menu.setAttribute('aria-label', nameOf(k));
    stopPlacing(); openDig(false); openMake(false); aimStrike(false);
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px');
    fill();
    if (!phone.matches) return;
    const p = spotOf(k), q = project(p.x, p.y, 0), room = VH - menu.getBoundingClientRect().height / scale, at = Math.max(30, room - 22); // as for a pit: the sheet must not cover what it is about
    if (q.sy - camTop() > at || q.sy - camTop() < 40) { cam.y = q.sy + VH / 2 - Math.min(at, room / 2); hold(); }
    canvas.style.translate = `0 ${-Math.max(0, Math.round((q.sy - camTop() - at) * scale))}px`;
  }
  const shut = () => show(SHUT);
  SHEETS.push(shut);
  function send(k) {
    const g = spotOf(k);
    if (k === BUILDING) return siege(bunkerOf());
    const way = onX(g) ? [-outward(g), 0] : [0, -outward(g)]; command(g.x + way[0] * 2, g.y + way[1] * 2, Math.atan2(-way[1], -way[0]));
  }
  menu.addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.post, k = open;
    if (!act || k === SHUT || !playing() || performance.now() - openedAt < 350) return; // the tap that opened it, see zombiescreen.js
    if (act === 'shut') return show(SHUT);
    if (act === 'full') return;
    if (act === 'send') { show(SHUT); return send(k); }
    const why = whyNotPost(k, act);
    if (why) { hear('no'); return say(why); }
    if (!postOrder(k, act)) return;
    hear(act === 'fix' ? 'dig' : 'ready'); say(`${nameOf(k)}: ${act === 'fix' ? k === BUILDING ? '수리했습니다' : '고쳤습니다' : k === BUILDING ? '보강했습니다' : '강화했습니다'}`);
    fill();
  });

  function under(at) { // which of them is there, or SHUT. A weapon pit or a squad of ours that is nearer comes first
    const far = (x, y, z) => { const q = project(x, y, z); return Math.hypot(q.sx - camLeft() - at[0], q.sy - camTop() - at[1]); }, m = battle.mission;
    let near = Math.max(15, 24 / scale), best = SHUT;
    m.gates.forEach((g, k) => { const d = far(g.x, g.y, .7); if (d < near) { near = d; best = k; } });
    if (best === SHUT) { const w = toWorld(at), house = bunkerOf(); if (!house || square(w.x, w.y) > 2.4 && buildingUnder(at) !== house) return SHUT; best = BUILDING; near = 12; }
    if ([...m.pads, ...pitSpots()].some(p => far(p.x, p.y, .7) < near)) return SHUT;
    const own = squadNear(at, me, near); return own.s && own.d < near ? SHUT : best;
  }
  const tap = tapPad;
  tapPad = (at, a) => {
    const turning = padOpen() >= 0 && menu.hidden, was = open;
    if (!playing() || turning || a.moved || a.kind === 'order' || a.kind === 'pan') return tap(at, a);
    const k = under(at);
    if (k === SHUT) { show(SHUT); return tap(at, a) || was !== SHUT; } // a tap beside it closes it, and does nothing else
    if (padOpen() >= 0) tap([-1e4, -1e4], a); // closes the sheet of a pit
    hear('tick'); show(was === k ? SHUT : k);
    return true;
  };
  for (const id of ['dig', 'raid', 'back', 'open', 'pal']) $(id).addEventListener('click', () => show(SHUT));
  addEventListener('keydown', e => { if (e.code === 'Escape' && open !== SHUT && playing()) { show(SHUT); e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  const plain = refreshPanels;
  refreshPanels = () => { plain(); if (open !== SHUT) { if (!playing() || padOpen() >= 0 || !digMenu.hidden) show(SHUT); else fill(); } };
  const over = MISSION_PLAY.zombie.over;
  MISSION_PLAY.zombie.over = (m, left, top) => { // a ring round what the sheet is about
    over(m, left, top);
    if (open === SHUT) return;
    const p = spotOf(open), q = project(p.x, p.y, 0), x = Math.round(q.sx) - left, y = Math.round(q.sy) - top, r = open === BUILDING ? 34 : 24;
    for (let k = 0; k < 90; k += STILL || (clock * 3 | 0) % 2 ? 1 : 3) { const a = k / 90 * 6.2832; flat(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * .6), 2, 1, YELLOW); }
  };
}
