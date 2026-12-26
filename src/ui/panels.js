// The panels around the battlefield: sound switch, the way to win, squad cards, buying and messages.
'use strict';
/* ---------- sound switch ---------- */
function showSound() { $('sound').textContent = muted || !volume ? '소리 끔' : '소리 켬'; $('sound').setAttribute('aria-pressed', !muted && volume > 0); $('volume').value = muted ? 0 : Math.round(volume * 100); }
function toggleSound() { muted = !muted; if (!muted && !volume) volume = .7; setVolume(); showSound(); hear('ack'); }
$('sound').addEventListener('click', () => { toggleSound(); $('sound').blur(); });
$('volume').addEventListener('input', () => { volume = $('volume').value / 100; muted = volume === 0; setVolume(); showSound(); });
$('volume').addEventListener('change', () => hear('rifle'));
showSound();

/* ---------- the way to win, kept in sight ---------- */
let lead = 0, warned = 0;
function refreshScore() {
  document.body.classList.toggle('mission', !!battle.mission);
  if (battle.mission) return showMission();
  const us = starsOf(me), them = starsOf(1 - me), d = us - them, rate = Math.round(Math.abs(d) * MATCH.drain * 60), left = Math.ceil(score[d > 0 ? 1 - me : me] / (Math.abs(d) * MATCH.drain * 60));
  $('us').textContent = Math.ceil(score[me]); $('them').textContent = Math.ceil(score[1 - me]);
  POINTS.filter(p => p.kind === 'victory').forEach((p, k) => { const b = $('stars').children[k]; b.className = 'o' + p.owner; b.setAttribute('aria-label', `${p.name}, ${p.owner === NONE ? '중립' : p.owner === me ? '아군' : '적'}. 누르면 그곳을 봅니다`); });
  $('now').className = d > 0 ? 'good' : d < 0 ? 'bad' : '';
  $('now').textContent = phone.matches && d ? (d > 0 ? `적 점수 1분에 ${rate}점 감소, ${left}분 안에 승리` : `아군 점수 1분에 ${rate}점 감소, ★을 빼앗으세요`) : d > 0 ? `적 점수가 1분에 ${rate}점씩 줄어듭니다. 이대로면 ${left}분 안에 승리` : d < 0 ? `아군 점수가 1분에 ${rate}점씩 줄어듭니다. ★을 빼앗으세요` : us ? '★ 수가 같아 점수가 멈췄습니다. 하나 더 차지하세요' : atSea() ? '★을 더 많이 차지하세요' : '★을 더 많이 차지하거나 적 본부를 점령하세요';
  const news = !battle.watch && baseNews(); // more urgent than the stars
  if (battle.watch) showWatch(d, rate, left); else if (news) [$('now').textContent, $('now').className] = news;
  $('us').className = d < 0 ? 'drop' : ''; $('them').className = d > 0 ? 'drop' : '';
  if (!running || battle.over || battle.watch) return;
  if (Math.sign(d) !== lead) { lead = Math.sign(d); if (d < 0) { hear('alarm'); say(chart.beach && !me && battle.time < 5 ? '상륙정을 골라 해변을 누르세요. ★을 빼앗을 때까지 아군 점수가 줄어듭니다' : '적이 ★을 더 많이 차지했습니다. 아군 점수가 줄어듭니다'); } else if (d > 0) say('★을 더 많이 차지했습니다. 적 점수가 줄어듭니다'); }
  const low = score[me] < 50 ? 2 : score[me] < 100 ? 1 : 0;
  if (low > warned) { warned = low; hear('alarm'); say(`아군 점수가 ${low === 2 ? 50 : 100}점 아래입니다. 0점이 되면 집니다`); }
}
$('stars').innerHTML = POINTS.filter(p => p.kind === 'victory').map(p => `<button type="button" title="${p.name}"><svg viewBox="-1 -1 13 12" width="26" height="24" shape-rendering="crispEdges" aria-hidden="true"></svg></button>`).join('');
for (const svg of $('stars').querySelectorAll('svg')) { let out = ''; star((i, j, edge) => { out += `<path class="${edge ? 'edge' : 'fill'}" d="M${i + 5} ${j + 5}h1v1h-1z"/>`; }); svg.innerHTML = out; }
$('mission').addEventListener('click', () => { focusOn(missionSpot()); $('mission').blur(); });
$('stars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const p = POINTS.filter(p => p.kind === 'victory')[[...$('stars').children].indexOf(b)], q = project(p.x, p.y, 0); cam.x = q.sx; cam.y = q.sy; hold(); b.blur(); });

/* ---------- panels ---------- */
let toastTimer = 0;
function say(text) { if (!battle.watch) toast(text); } // these are written for the player; a spectator gets watch.js's own
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }
const BUYS = [['rifle', 'KeyQ', 'Q'], ['mg', 'KeyE', 'E'], ['assault', 'KeyT', 'T'], ['sniper', 'KeyC', 'C'], ['mortar', 'KeyG', 'G'], ['at', 'KeyZ', 'Z'], ['rocket', 'KeyV', 'V'], ['flamer', 'Comma', ','], ['medic', 'Period', '.'], ['scout', 'KeyY', 'Y'], ['carrier', 'KeyU', 'U'], ['tank', 'KeyX', 'X'], ['heavy', 'Slash', '/']];
function order(type) { if (battle.watch) return; const why = whyNot(me, type); if (why) { hear('no'); say(why); } else { buy(me, type); hear('ack'); say(`준비 중: ${nameOf(me, type)}`); } }
function makePanels() {
  $('buys').innerHTML = BUYS.map(([type, , key]) => { const u = termsOf(me, type); return `<button type="button" data-type="${type}" aria-label="${nameOf(me, type)}, 인력 ${u.manpower}${u.fuel ? `, 연료 ${u.fuel}` : ''}"><canvas class="face" aria-hidden="true"></canvas><kbd class="mouse">${key}</kbd><b>${nameOf(me, type)}</b><span><u class="man">${u.manpower}</u>${u.fuel ? `<u class="fuel">${u.fuel}</u>` : ''}</span></button>`; }).join('');
  $('buys').dataset.side = sideOf(me);
  for (const b of $('buys').children) b.title = factionOf(0).units[b.dataset.type]?.line || '';
  drawFaces($('buys'), BUYS.map(b => b[0])); paintSides(); // ui.js, sidepick.js
}
addEventListener('mapchange', makePanels); // prices can differ from map to map
$('buys').addEventListener('click', e => { const b = e.target.closest('button'); if (b && active()) { order(b.dataset.type); b.blur(); } });
$('cards').addEventListener('click', e => { const b = e.target.closest('button'), s = b && mine().find(q => q.slot === +b.dataset.k); if (s) { if (picked.has(s) && picked.size === 1) focusOn(s); pick([s], e.shiftKey || multi); b.blur(); } });
$('back').addEventListener('click', () => { retreat(); $('back').blur(); });
function describe(s) {
  if (!s.men.length) return ['전멸', 'bad'];
  if (s.state === 'retreat') return ['후퇴 중', ''];
  if (brawling(s)) return ['백병전 중', 'warn']; // melee.js
  if (s.riding) return ['장갑차에 탐', 'good'];
  if (s.board) return ['장갑차로 가는 중', ''];
  if (s.type in CARS) return describeCar(s);
  if (isShip(s)) return describeShip(s); // seascreen.js
  if (s.dig || s.busy) return fortWords(s);
  if (s.siege) return ['건물 포격 중', ''];
  if (s.enter) return ['건물로 가는 중', ''];
  if (isTank(s)) { const h = healthOf(s); return s.state === 'move' ? ['이동 중', ''] : s.setup > 0 ? ['포격 준비 중', ''] : atBase(s) && h < 1 ? ['수리 중', ''] : h < .4 ? ['파손 심함', 'bad'] : h < .75 ? ['파손됨', 'warn'] : ['정상', 'good']; }
  const m = mood(s);
  if (m === 2) return ['고착, 후퇴하세요', 'bad'];
  if (m === 1) return ['제압당함', 'warn'];
  if (s.gearing) return s.hitAgo > GEAR.calm ? [`장비 받는 중 ${Math.ceil(s.gearing.left)}초`, 'good'] : ['총격에 보급 멈춤', 'warn'];
  if (s.inside && s.men.length && POINTS.some(p => (p.owner !== me || p.hold < 1) && standsAt(s, p))) return ['건물에서 점령 중', 'good'];
  if (s.inside) return s.setup > 0 && crewed(s.type) ? ['설치 중', ''] : s.inside.hp < s.inside.full * .35 ? [isBunker(s.inside) ? '벙커 붕괴 직전' : '건물 붕괴 직전', 'bad'] : [isBunker(s.inside) ? '벙커 안' : '건물 안', 'good'];
  if (s.state === 'move') return ['이동 중', ''];
  if (s.saves) return ['부상병 구하는 중', 'good'];
  if (s.tends) return ['치료 중', 'good'];
  if (atBase(s) && s.men.length < s.size && !invaded(me)) return stock[me].manpower >= termsOf(me, s.type).refill ? ['병사 보충 중', ''] : ['인력 부족', 'warn'];
  if (crewed(s.type) && s.setup > 0) return ['설치 중', ''];
  const at = POINTS.find(p => (p.owner !== me || p.hold < 1) && standsAt(s, p));
  if (at) return at.fight ? [at.kind === 'base' ? '본부 쟁탈 중' : '거점 쟁탈 중', 'warn'] : [at === homeOf(1 - me) ? '적 본부 점령 중' : at === homeOf(me) ? '본부 되찾는 중' : '점령 중', at === homeOf(1 - me) ? 'good' : ''];
  if (lurking(s) || inWait(s)) return ['매복 중', 'good'];
  const c = Math.round(s.men.reduce((a, x) => a + coverFacing(x.x, x.y, s.face), 0) / s.men.length);
  return [['노출됨', '엄폐 없음', '약한 엄폐', '강한 엄폐'][c], ['bad', '', 'warn', 'good'][c]];
}
const before = new Map();
const SHORT = { rifle: '소총', mg: '기관', assault: '돌격', sniper: '저격', mortar: '박격', at: '대전', rocket: '로켓', flamer: '화염', medic: '의무', scout: '정찰', carrier: '장갑', tank: '전차', para: '공수' }; // on narrow cards
for (const k in BOSSES) SHORT[k] = '호위';
let shownCard = null;
function fitCards(cards, list) { // on a phone the cards become narrower before the row has to scroll, so that every squad stays one tap away
  const each = cards.clientWidth / (list.length || 1), narrow = phone.matches && each < 118;
  cards.classList.toggle('narrow', narrow); cards.classList.toggle('tiny', narrow && each < 76);
  cards.classList.toggle('wide', cards.scrollWidth > cards.clientWidth + 1); // only a row that overflows scrolls sideways
  const one = picked.size === 1 ? [...picked][0] : null;
  if (one !== shownCard && !(act && act.card)) { // a squad chosen on the ground: bring its card into view
    shownCard = one;
    const b = one && cards.children[list.indexOf(one)];
    if (b && b.offsetLeft < cards.scrollLeft) cards.scrollLeft = b.offsetLeft; else if (b && b.offsetLeft + b.offsetWidth > cards.scrollLeft + cards.clientWidth) cards.scrollLeft = b.offsetLeft + b.offsetWidth - cards.clientWidth;
  }
}
function refreshPanels() {
  if (hover && !act && active() && chosen().length) {
    const w = spotAt(hover), foe = squadAt(hover, 1 - me), own = squadAt(hover, me);
    aimedCar = foe ? null : ridable(own);
    aimed = !foe && !aimedCar && chosen().some(usesHouse) ? houseAt(hover) : null;
    canvas.style.cursor = foe || aimed ? 'crosshair' : own ? 'pointer' : 'default';
    plan = foe || own || aimed ? null : planAt(w.x, w.y);
  } else if (!act && active()) { plan = null; aimed = null; aimedCar = null; canvas.style.cursor = hover && squadAt(hover, me) ? 'pointer' : 'default'; }
  const list = mine(), cards = $('cards'), key = list.map(s => `${s.id}${s.name}/${s.slot}`).join();
  for (const s of picked) if (!s.men.length) picked.delete(s);
  if (cards.dataset.key !== key) {
    cards.dataset.key = key;
    cards.innerHTML = list.map(s => `<button type="button" data-k="${s.slot}"><canvas class="face" aria-hidden="true"></canvas><b><span class="full">${s.slot}. ${s.name}</span><span class="short">${s.slot} ${s.type === 'heavy' ? (lobs(s) ? '자주' : '티거') : SHORT[s.cargo || s.type] || s.name}</span></b><span class="pips"></span><span class="how"></span></button>`).join('');
    drawFaces(cards, list.map(s => s.type));
  }
  fitCards(cards, list);
  list.forEach((s, k) => {
    const b = cards.children[k], [how, tone] = describe(s), m = mood(s);
    b.setAttribute('aria-pressed', picked.has(s)); b.setAttribute('aria-label', `${s.slot}. ${s.name}, ${how}`);
    const pips = armored(s) ? Array.from({ length: 5 }, (_, i) => `<i class="${healthOf(s) > i / 5 ? 'on' : ''}"></i>`).join('') : Array.from({ length: s.size }, (_, i) => `<i class="${i < s.men.length ? (s.men[i].hp > 55 ? 'on' : 'hurt') : ''}"></i>`).join('');
    if (b.pips !== pips) b.querySelector('.pips').innerHTML = b.pips = pips;
    showRank(b, s); showGear(b, s); // gearpick.js
    b.querySelector('.how').textContent = how; b.querySelector('.how').className = 'how ' + tone;
    if (m > (before.get(s) || 0)) say(`${s.name}: ${m === 2 ? '고착됐습니다. 후퇴하세요' : '제압당했습니다'}`);
    before.set(s, m);
  });
  refreshPlacing();
  refreshCars(); refreshGear(); refreshGroups(); // squadorder.js
  $('back').disabled = !chosen().some(s => s.state !== 'retreat');
  const st = stock[me], plus = n => `+${Math.round(n * 60)}`;
  $('mp').textContent = Math.floor(st.manpower); $('mpg').textContent = `${plus(st.gain[0])}/분`;
  $('fu').textContent = Math.floor(st.fuel); $('fug').textContent = `${plus(st.gain[1])}/분`;
  $('pop').textContent = `${fielded(me)}/${MATCH.cap}`;
  refreshScore(); refreshStrike();
  const q = queues[me][0];
  $('queue').textContent = q ? `${nameOf(me, q.type)} ${Math.ceil(q.left)}초${queues[me].length > 1 ? ` · 대기 ${queues[me].length - 1}` : ''}` : atSea() && !(chart.beach && me) ? chart.beach ? '상륙 준비' : '함선 건조' : '병력 생산';
  $('open').textContent = q ? `생산 ${Math.ceil(q.left)}초` : '생산';
  for (const b of $('buys').children) b.classList.toggle('no', !!whyNot(me, b.dataset.type));
  refreshHud(); // ui.js
  if (battle.over && $('panel').hidden && battle.watch) endWatch();
  else if (battle.over && $('panel').hidden && !document.body.classList.contains('insaga')) {
    const t = Math.round(battle.time), won = didWin();
    hear(won ? 'won' : 'lost'); $('goal').hidden = won; $('more').open = false;
    $('title').textContent = won ? '승리' : '패배';
    $('story').textContent = `${battle.mission ? missionStory(battle.over) : battle.how === 'quit' ? (won ? '상대가 대전을 포기했습니다.' : '대전을 포기했습니다.') : battle.how === 'base' ? (won ? '적 본부를 점령했습니다.' : '적이 아군 본부를 점령했습니다.') : won ? '★을 더 오래 지켜 적 점수를 0으로 만들었습니다.' : '적이 ★을 더 오래 지켜 아군 점수가 0이 됐습니다.'} ${Math.floor(t / 60)}분 ${t % 60}초, ${atSea() ? `아군 배 ${sea().sunk[1 - me]}척과 적 배 ${sea().sunk[me]}척이 가라앉았습니다.` : `아군 ${lost[me]}명과 적군 ${lost[1 - me]}명이 쓰러졌습니다.${styleStory()}`}`;
    $('levels').hidden = false;
    $('go').textContent = '다시 하기'; $('panel').hidden = false; $('go').focus({ preventScroll: true });
    campaign.over(won);
  }
}
let fresh = true;
$('go').addEventListener('click', () => {
  if (fresh || battle.over) {
    const level = +document.querySelector('input[name=level]:checked').value;
    newBattle(level); campaign.begin(level); setStyles(watchChosen()); chooseBosses(); before.clear(); picked.clear(); fresh = false; lead = warned = 0;
    if (watchChosen()) beginWatch(); else { pick([mine()[0]]); focusOn(mine()[0]); }
  }
  if (!battle.time && !undead() && document.body.classList.contains('touch')) say(seamen() ? '배를 끌어 갈 곳에 놓으세요' : '분대를 끌어 갈 곳에 놓으세요');
  $('levels').hidden = true; $('panel').hidden = true; running = true; $('go').blur();
});
$('help').addEventListener('click', () => { if (battle.over || !running) return; running = false; $('title').textContent = '잠시 멈춤'; $('story').textContent = battle.mission ? missionStory() : `지금 점수는 아군 ${Math.ceil(score[me])}, 적 ${Math.ceil(score[1 - me])}입니다. 적 점수를 먼저 0으로 만들거나 적 본부를 점령하면 이깁니다.${styleStory()}`; $('goal').hidden = false; $('more').open = true; $('go').textContent = '이어서 하기'; if (battle.watch) pauseWatch(); $('panel').hidden = false; $('go').focus({ preventScroll: true }); });
