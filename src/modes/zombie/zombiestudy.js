// Zombie defence: what the funds buy besides weapons for the pits: research for the whole post, room for more men, and better arms and armour for a squad.
// The rules come first and know nothing of the screen; the sheet, the button and the marks on a squad are below them.
//   m.study (battle.mission)  steps bought: { ammo, cool, mend, pay, room }. For two players the research serves both, but each has a room of his own: room0, room1
//   s.kit                     { arms, coat }: steps this squad has. It stays with the squad through refills and is gone with its last man
// Both are plain data, made only when something is bought, so matches from before go on. Read them through studied(), menCap(), mendNow() and kitOf().
// Whoever changes how a pit shoots, what a kill pays or how much a man takes needs nothing here: all of it is laid round stepGun(), reward() and wound().
'use strict';
// first: price of the first step; grow: every further one costs so many times the one before; most: how many there are; each: what one of them adds
const STUDY = {
  ammo: { name: '탄약', first: 800, grow: 1.75, most: 99, each: .04 },                // damage of pits and squads; without an end, so that there is always something to buy
  cool: { name: '냉각', first: 700, grow: 1.8, most: 5, each: .04, chill: .1 },       // times as quick to load; chill: the same for a machine gun that cools down
  mend: { name: '수리', first: 400, grow: 1.8, most: 5, each: .3 },                   // mending gates, and crews that get well by themselves
  pay: { name: '처치 보상', first: 1500, grow: 1.7, most: 3, each: .03, raid: .12 },   // funds, and what a kill adds to the air raid. Funds alone would only add to what lies about unused: it pays itself back when bought early, and later the raids are what it is for
  room: { name: '막사', first: 600, grow: 1.8, most: 5, each: 6, pair: 4 },           // men; pair: for each of two players
};
// one value for each step, beginning with none. price: times what the squad itself costs
const KIT = {
  arms: { name: '무장', gain: [1, 1.25, 1.5, 1.8], price: [1.5, 3, 6] },             // damage
  coat: { name: '방어구', gain: [1, .8, .65, .55], price: [1.5, 3, 6] },             // share of the damage that comes through
};

/* ---------- research ---------- */
const studyKey = kind => kind === 'room' && coop() ? 'room' + purseAt[0] : kind;
const studied = kind => { const list = battle.mission?.study; return !list ? 0 : kind === 'room' && !coop() ? Math.max(list.room || 0, list.room0 || 0, list.room1 || 0) : list[studyKey(kind)] || 0; }; // alone, perhaps after the friend has left: the larger of the two rooms
function studyPrice(kind) { let price = STUDY[kind].first; for (let n = studied(kind); n > 0; n--) price *= STUDY[kind].grow; return dealNow(price); }
const whyNotStudy = kind => !Object.hasOwn(STUDY, kind) ? '알 수 없는 명령입니다' : studied(kind) >= STUDY[kind].most ? '더 올릴 단계가 없습니다' : funds() < studyPrice(kind) ? '자금이 모자랍니다' : '';
function buyStudy(kind) { // the next step. Like raiseGun(): returns why not, or nothing when it is done
  const why = whyNotStudy(kind), step = studied(kind) + 1;
  if (why) return why;
  stock[0].manpower -= studyPrice(kind);
  (battle.mission.study ||= {})[studyKey(kind)] = step;
  if (coop() && kind !== 'room') toldFriend(0, purseAt[0], 'ready', `친구가 ${STUDY[kind].name} 연구를 ${step}단계로 올렸습니다`);
  return '';
}
const menCap = () => coop() ? COOP.cap + STUDY.room.pair * studied('room') : ZOMBIE.troops.cap + STUDY.room.each * studied('room'); // of the player whose funds are in stock[0]
const mendNow = () => ZOMBIE.mend * (1 + STUDY.mend.each * studied('mend')); // what one man repairs a second

/* ---------- arms and armour of a squad ---------- */
const kitOf = (s, kind) => s.kit?.[kind] || 0;
const takesKit = (s, kind) => !s.team && s.type in TROOPS && (kind !== 'arms' || s.type !== 'medic'); // medics hardly shoot
const kitPrice = (s, kind) => TROOPS[s.type][0] * KIT[kind].price[kitOf(s, kind)];
const whyNotKit = (s, kind) => !Object.hasOwn(KIT, kind) ? '알 수 없는 명령입니다' : !s.men.length || !takesKit(s, kind) ? '의무반은 방어구만 받을 수 있습니다' : kitOf(s, kind) >= KIT[kind].price.length ? '더 올릴 단계가 없습니다' : funds() < kitPrice(s, kind) ? '자금이 모자랍니다' : '';
function raiseKit(s, kind) { // one step; returns why not, or nothing
  const why = whyNotKit(s, kind);
  if (why) return why;
  stock[0].manpower -= kitPrice(s, kind);
  s.kit = { arms: kitOf(s, 'arms'), coat: kitOf(s, 'coat'), [kind]: kitOf(s, kind) + 1 };
  return '';
}

/* ---------- orders: what a player presses, also what the friend's page asks for, so nothing is taken on trust. Named in lockstep.js ---------- */
function studyOrder(kind, step) { // step: the one meant, so that two friends who press at once, or one who presses twice before it is carried out, do not pay for two
  if (!undead() || battle.over) return false;
  const why = step !== studied(kind) + 1 ? '이미 연구했습니다' : buyStudy(kind);
  if (why && !hushed) { hear('no'); say(why); }
  return !why;
}
function kitOrder(s, kind, step) {
  if (!undead() || battle.over) return false;
  const why = step !== kitOf(s, kind) + 1 ? '이미 강화했습니다' : raiseKit(s, kind);
  if (why && !hushed) { hear('no'); say(why); }
  return !why;
}

/* ---------- what it does ---------- */
{
  const hurt = wound, gun = stepGun, paid = reward;
  wound = (o, d, by) => hurt(o, !undead() ? d : o.squad.horde ? by && !by.horde ? d * (1 + STUDY.ammo.each * studied('ammo')) * KIT.arms.gain[kitOf(by, 'arms')] : d : d * KIT.coat.gain[kitOf(o.squad, 'coat')], by); // by: a squad, or the crew of a pit
  stepGun = (p, dt) => {
    const cool = studied('cool'), mend = studied('mend'), was = p.hp;
    if (cool && p.type === 'mg') p.heat = Math.max(0, p.heat - GUNS.mg.cool * STUDY.cool.chill * cool * dt); // quicker shots would only heat it
    else if (cool && p.shot > 0 && !(p.fired > 0)) p.shot -= STUDY.cool.each * cool * dt;
    gun(p, dt);
    if (mend && p.hp > was) p.hp = Math.min(ZOMBIE.crew, p.hp + (p.hp - was) * STUDY.mend.each * mend);
  };
  reward = o => {
    const m = battle.mission, n = studied('pay'), earned = m.earned, gauge = m.gauge;
    paid(o);
    if (!n || battle.over) return;
    const more = (m.earned - earned) * STUDY.pay.each * n;
    m.earned += more; stock[0].manpower += more; // coop.js, laid round this, gives the friend the same
    if (m.gauge > gauge && m.gauge < raidNeed(m)) m.gauge = Math.min(raidNeed(m) - .01, m.gauge + (m.gauge - gauge) * STUDY.pay.raid * n); // the last bit comes from a kill, which is when it is announced
  };
}

/* ---------- the sheet and its button ---------- */
let toggleStudy = () => {}; // the keys [ and ], from zombiescreen.js
{
  const button = $('study'), menu = $('studymenu'), playing = () => undead() && active() && !battle.watch, percent = v => Math.round(v * 100);
  const GIVES = { // what a kind of research gives once it stands at step n
    ammo: n => `포좌와 분대 피해 +${percent(STUDY.ammo.each * n)}%`,
    cool: n => `장전 +${percent(STUDY.cool.each * n)}%, 총열 냉각 +${percent(STUDY.cool.chill * n)}%`,
    mend: n => `문 수리, 사수 회복 +${percent(STUDY.mend.each * n)}%`,
    pay: n => `자금 +${percent(STUDY.pay.each * n)}%, 폭격 충전 +${percent(STUDY.pay.raid * n)}%`,
    room: n => `병력 상한 ${coop() ? COOP.cap + STUDY.room.pair * n : ZOMBIE.troops.cap + STUDY.room.each * n}명`,
  };
  const KITS = { arms: n => `피해 +${percent(KIT.arms.gain[n] - 1)}%`, coat: n => `받는 피해 -${percent(1 - KIT.coat.gain[n])}%` };
  const able = kind => chosen().filter(s => takesKit(s, kind)), rising = kind => able(kind).filter(s => kitOf(s, kind) < KIT[kind].price.length).sort((a, b) => kitOf(a, kind) - kitOf(b, kind)); // those furthest behind first, for when the funds do not go round
  let drawn = '', openedAt = 0, hinted = null, pressed = false;
  const asked = new Map(), again = key => { const now = performance.now(), was = asked.get(key); if (was && now - was < 2000) return true; asked.set(key, now); return false; }; // online an order takes a moment, and until then the sheet shows the old step: a second press on it is not a second order
  function open(on) {
    if (menu.hidden === !on) return;
    menu.hidden = !on; button.setAttribute('aria-expanded', on); drawn = '';
    if (!on) return;
    openedAt = performance.now(); oneSheet(shut); pressed = false; asked.clear(); stopPlacing(); openDig(false); openMake(false); aimStrike(false); stopPal?.();
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px'); fill();
  }
  const shut = () => open(false);
  SHEETS.push(shut);
  toggleStudy = () => { if (playing()) open(menu.hidden); };
  function fill() { // written again only when something in it has changed. Not the funds themselves: they change with every kill, and a button that is replaced while the mouse is down on it gets no click
    const cash = funds(), list = chosen(), dues = Object.keys(KIT).map(k => { const up = rising(k); return up.length ? cash >= kitPrice(up[0], k) : ''; }), key = [list.map(s => [s.id, kitOf(s, 'arms'), kitOf(s, 'coat')]), dues, ...Object.keys(STUDY).map(k => [studied(k), cash >= studyPrice(k)])].join();
    if (pressed || key === drawn) return;
    drawn = key;
    const item = (act, name, line, cost, can) => `<button type="button" data-act="${act}" class="${can ? '' : 'no'}${cost === '완료' ? ' full' : ''}"><b>${name}</b><span class="cost" aria-label="${cost > 0 ? '자금 ' : ''}${cost}">${cost}</span><span>${line}</span></button>`;
    const had = menu.contains(document.activeElement) && document.activeElement.dataset.act;
    menu.innerHTML = '<header><b>강화와 연구</b><p>숫자는 필요한 자금입니다</p><button type="button" data-act="shut">닫기</button></header>'
      + Object.keys(STUDY).map(k => { const n = studied(k), full = n >= STUDY[k].most, price = studyPrice(k); return item(k, `${STUDY[k].name} ${full ? n : n + 1}단계`, GIVES[k](full ? n : n + 1), full ? '완료' : price, !full && cash >= price); }).join('')
      + `<p>${!list.length ? '고른 분대가 없습니다' : list.length > 1 ? `고른 분대 ${list.length}개` : `${list[0].slot}. ${list[0].name}`}</p>`
      + Object.keys(KIT).map(k => {
        const all = able(k), up = rising(k), low = up.length && kitOf(up[0], k), same = up.every(s => kitOf(s, k) === low), cost = up.reduce((n, s) => n + kitPrice(s, k), 0), one = up.length && kitPrice(up[0], k);
        return !all.length ? item(k, `분대 ${KIT[k].name}`, list.length ? '의무반은 방어구만 받습니다' : '분대를 먼저 고르세요', '', false)
          : !up.length ? item(k, `분대 ${KIT[k].name} ${KIT[k].price.length}단계`, KITS[k](KIT[k].price.length), '완료', false)
          : item(k, same ? `분대 ${KIT[k].name} ${low + 1}단계` : `분대 ${KIT[k].name}`, same ? KITS[k](low + 1) : `${up.length}개 분대를 한 단계씩 올립니다`, cost, cash >= one);
      }).join('');
    if (had) menu.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  }
  const failed = why => { hear('no'); say(why); };
  function equip(kind) { // every squad picked, as far as the funds go
    const list = able(kind), up = rising(kind); let left = funds(), n = 0;
    if (!chosen().length) return failed('먼저 분대를 고르세요');
    if (!up.length) return failed(list.length ? '더 올릴 단계가 없습니다' : '의무반은 방어구만 받을 수 있습니다');
    for (const s of up) { const price = kitPrice(s, kind), step = kitOf(s, kind) + 1; if (price > left) continue; if (again(`${s.id} ${kind} ${step}`)) return; if (kitOrder(s, kind, step)) { left -= price; n++; } } // counted here: online an order is carried out a moment later
    if (!n) return failed('자금이 모자랍니다');
    hear('ready'); say(n < up.length ? `자금이 모자라 ${n}개 분대만 ${josa(KIT[kind].name, '을', '를')} 강화했습니다` : n > 1 ? `${n}개 분대의 ${josa(KIT[kind].name, '을', '를')} 강화했습니다` : `${up[0].name}: ${KIT[kind].name} 강화 완료`);
  }
  button.addEventListener('click', () => { button.blur(); toggleStudy(); });
  menu.addEventListener('pointerdown', () => { pressed = true; });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (pressed) setTimeout(() => { pressed = false; }); }, true); // after the click
  menu.addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act || !playing() || performance.now() - openedAt < 350) return; // the tap that opened it, see zombiescreen.js
    if (act === 'shut') return open(false);
    if (act in KIT) { equip(act); return fill(); }
    const why = whyNotStudy(act), step = studied(act) + 1;
    if (why) return failed(why);
    if (again(`${act} ${step}`) || !studyOrder(act, step)) return;
    hear('ready'); say(act === 'room' ? `막사 증설 완료. ${GIVES.room(step)}` : `${STUDY[act].name} 연구 ${step}단계 완료`); fill();
  });
  for (const id of ['dig', 'raid', 'open', 'back']) $(id).addEventListener('click', () => open(false));
  canvas.addEventListener('pointerdown', () => open(false), true);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !menu.hidden && playing()) { open(false); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  const plain = refreshPanels;
  refreshPanels = () => {
    plain();
    if (!menu.hidden) { if (!playing() || padOpen() >= 0 || !digMenu.hidden || !$('palmenu').hidden) open(false); else fill(); }
    if (!playing() || hinted === battle || battle.time < 180 || battle.mission.study) return;
    if (funds() >= STUDY.ammo.first * 1.5) { hinted = battle; say('자금이 넉넉합니다. 생산의 강화와 연구에서 진지와 분대를 강화하세요'); }
  };
}

/* ---------- the marks on a squad: a column of dots for its arms, one for its armour ---------- */
{
  const STEEL = rgb(158, 202, 222), gear = drawGear, card = showGear;
  drawGear = (s, x, y) => { // left of the badge, where other battles show a weapon that was handed out
    if (!undead() || !s.kit) return gear(s, x, y);
    flat(x - 9, y - 1, 8, 11, INK);
    for (const [at, kind, tone] of [[-8, 'arms', YELLOW], [-4, 'coat', STEEL]]) for (let k = 0; k < kitOf(s, kind); k++) flat(x + at, y + 7 - k * 3, 2, 2, tone);
  };
  showGear = (b, s) => {
    card(b, s);
    const key = s.kit ? `${s.kit.arms}${s.kit.coat}` : '';
    let el = b.querySelector('.kit');
    if (!el) { if (!key) return; b.insertAdjacentHTML('beforeend', '<i class="kit"></i>'); el = b.querySelector('.kit'); }
    if (el.dataset.key === key) return;
    el.dataset.key = key; el.hidden = !key;
    const dots = (n, x) => Array.from({ length: n }, (_, k) => `M${x} ${6 - k * 3}h2v2h-2z`).join('');
    el.innerHTML = key && `<svg viewBox="0 0 7 9" width="14" height="18" shape-rendering="crispEdges" role="img" aria-label="무장 ${s.kit.arms}단계, 방어구 ${s.kit.coat}단계"><path fill="#ffd60a" d="${dots(s.kit.arms, 1)}"/><path fill="#9ecade" d="${dots(s.kit.coat, 4)}"/></svg>`;
  };
}
