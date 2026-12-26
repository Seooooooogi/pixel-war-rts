// What the player sees and presses in the zombie defence: the sheet of a weapon pit, the air raid button, the figures at the top and the record.
// The rules are in zombie.js, the pictures in zombielook.js; choosing the mode is in stages.js, with the other modes.
// Records are kept in this browser: for each level the longest time held, and how many were shot in that battle.
'use strict';
const yardPicked = () => graveMapOf($('yards')?.querySelector('input:checked')?.value) || GRAVEYARD; // the map chosen for this mode; read by stages.js
let openFire = () => aimStrike('air'); // the button of the air raid; zombiefire.js opens its sheet instead
const SHEETS = [], oneSheet = shut => { for (const f of SHEETS) if (f !== shut) f(); }; // the sheets of this mode, by what closes them: whichever opens closes the others
let padOpen = () => -1, tapPad = () => false; // which pit's sheet is open; tapPad(place in the view, the press) from released() in controls.js: true when it was for a pit
const graveyard = (() => {
  const KEY = 'pixelwar-', LAST = 'pixelwar-yard', LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], menu = $('padmenu'), raid = $('raid'), box = $('zombiebest'), body = document.body.classList;
  const kept = {}; // for each map, by its key, a record for each level
  let open = -1, turning = -1, drawn = '', openedAt = 0;
  for (const { key } of GRAVE_MAPS) {
    kept[key] = LEVELS.map(() => null);
    try { const v = JSON.parse(localStorage.getItem(KEY + key)); kept[key] = kept[key].map((_, l) => v?.[l]?.time > 0 && v[l].kills >= 0 ? { time: +v[l].time, kills: +v[l].kills } : null); } catch { /* private window or damaged: no records yet */ }
  }
  const pads = () => battle.mission.pads, playing = () => undead() && active() && !battle.watch, put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const span = t => `${Math.floor(t / 60)}분 ${Math.floor(t % 60)}초`;

  /* ---------- the sheet of a pit ---------- */
  padOpen = () => playing() ? open >= 0 ? open : turning : -1;
  const BRIEF = { mg: '한 방향을 계속 쏩니다', flame: '가까운 길목을 태웁니다', mortar: '먼 곳의 떼를 터뜨립니다', at: '철모형, 티거를 꿰뚫습니다', quad: '넓은 곳을 쓸어버립니다', how: '가장 큰 한 방, 느립니다' }; // one line each, so the sheet stays low
  const GAIN = { mg: '더 빨리 쏘고 덜 뜨거워집니다', flame: '더 멀리, 더 뜨겁게 태웁니다', mortar: '더 자주, 더 넓게 터집니다', at: '더 세게, 더 여럿을 꿰뚫습니다', quad: '탄창이 커지고 장전이 빨라집니다', how: '더 크게 터지고 더 자주 쏩니다' };
  function fill() { // written again only when something in it has changed
    const p = padAt(open), cash = funds(), costs = p.shut ? [pitPrice()] : p.type ? [padAgain(p), padPrice(p.type, p.level + 1)] : Object.values(GUNS).map(g => g.price[0]),
      key = [open = p.k, p.type, p.level, p.way, p.hp > 0, padWorthNow(p), costs, costs.map(n => cash >= n)].join(); // a place that has become a pit has a new number; not the sum itself, or a mouse would lose its button between press and release
    if (key === drawn) return;
    drawn = key;
    const item = (act, name, line, cost, can) => `<button type="button" data-act="${act}"${can ? '' : ' class="no"'}><b>${name}</b><span>${line}</span><span class="cost">${cost}</span></button>`;
    const head = (name, line) => `<header><b>${name}</b><p>${line}</p><button type="button" data-act="shut">닫기</button></header>`;
    const had = menu.contains(document.activeElement) && document.activeElement.dataset.act;
    if (p.shut) menu.innerHTML = head('새 포좌 자리', '무기를 하나 더 놓을 수 있습니다') + item('dig', '포좌 만들기', '무기는 따로 삽니다', `자금 ${pitPrice()}`, cash >= pitPrice());
    else if (!p.type) menu.innerHTML = head('빈 포좌', '무엇을 놓을까요?') + Object.keys(GUNS).map(k => item(k, GUNS[k].name, BRIEF[k], `자금 ${GUNS[k].price[0]}`, cash >= GUNS[k].price[0])).join('');
    else {
      const g = GUNS[p.type], down = p.hp <= 0, price = padPrice(p.type, p.level + 1), ways = PITS.ways[p.type], way = ways[p.way - 1];
      menu.innerHTML = head(`${g.name} ${p.level}단계`, (isOwn(p) ? '' : '친구가 놓았습니다. ') + (down ? '사수가 쓰러졌습니다' : way ? `${way.name}: ${way.line}` : p.level === 3 ? '두 갈래 중 하나를 고르세요. 나중에 바꾸려면 철거해야 합니다' : g.about))
        + (down ? item('crew', '사수 다시 배치', '주변에 좀비가 없어야 합니다', `자금 ${padAgain(p)}`, cash >= padAgain(p)) : p.level === 3 ? ways.map((w, n) => item(`way${n + 1}`, w.name, w.line, `자금 ${price}`, cash >= price)).join('') : item('raise', `${p.level + 1}단계로 강화`, way ? `피해량 +${Math.round(PITS.more * 100)}%${p.level > 4 ? `, 지금까지 +${Math.round((mightAt(p.level) - 1) * 100)}%` : ''}` : GAIN[p.type], `자금 ${price}`, cash >= price))
        + (g.arc && !down ? item('turn', '방향 바꾸기', '누른 뒤 겨눌 곳을 누르세요', '무료', true) : '') + (isOwn(p) ? item('sell', '철거', '다른 무기를 놓을 수 있게 비웁니다', `자금 +${padBack(p)}`, true) : '');
    }
    if (had) menu.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  }
  const padWorthNow = p => p.type ? padBack(p) : 0;
  function show(k) {
    open = k; drawn = ''; if (k >= 0) turning = -1;
    menu.hidden = k < 0;
    canvas.style.translate = '';
    if (k < 0) return;
    openedAt = performance.now(); oneSheet(shut);
    stopPlacing(); openDig(false); openMake(false); aimStrike(false);
    document.documentElement.style.setProperty('--digup', innerHeight - $('squads').getBoundingClientRect().top + 'px');
    fill();
    if (!phone.matches) return;
    // the sheet must not cover its own pit: the view moves, and where the map ends the whole picture is pushed up under the bar at the top
    const p = padAt(k), q = project(p.x, p.y, 0), room = VH - menu.getBoundingClientRect().height / scale, at = Math.max(30, room - 22);
    if (q.sy - camTop() > at || q.sy - camTop() < 40) { cam.y = q.sy + VH / 2 - Math.min(at, room / 2); hold(); }
    canvas.style.translate = `0 ${-Math.max(0, Math.round((q.sy - camTop() - at) * scale))}px`;
  }
  const shut = () => { if (open >= 0) show(-1); turning = -1; };
  SHEETS.push(shut);
  const failed = why => { hear('no'); say(why); };
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'), k = open; if (!b || !playing() || k < 0 || performance.now() - openedAt < 350) return; // the tap that opened the sheet also ends in a click, on whatever has just appeared under the finger
    const act = b.dataset.act, p = padAt(k), name = p.type && GUNS[p.type].name;
    if (act === 'shut') return show(-1);
    if (act === 'turn') { show(-1); turning = k; hear('tick'); return say(`${name}: 겨눌 곳을 누르세요`); }
    const why = whyNotPad(k, act); // coop.js
    if (why) return failed(why);
    if (!padOrder(k, act)) return;
    hear(act === 'sell' || act === 'dig' ? 'dig' : 'ready');
    const way = act.startsWith('way') && PITS.ways[p.type][act[3] - 1];
    say(act === 'dig' ? '포좌를 만들었습니다. 무기를 고르세요' : way ? `${name}: ${way.name}` : act === 'raise' ? `${name} ${p.level}단계` : act === 'crew' ? `${name}: 사수를 다시 배치했습니다` : act === 'sell' ? `${josa(name, '을', '를')} 철거했습니다` : `${GUNS[act].name} 배치 완료`);
    if (act === 'raise' || act === 'dig' || way) fill(); else show(-1);
  });
  tapPad = (at, a) => {
    if (!playing()) return false;
    if (turning >= 0 && !a.moved) {
      const p = pads()[turning], w = toWorld(at); turning = -1;
      if (Math.hypot(w.x - p.x, w.y - p.y) > 1.5 && p.type) { padOrder(p.k, 'turn', Math.atan2(w.y - p.y, w.x - p.x)); hear('ack'); say(`${GUNS[p.type].name}: 방향을 바꿨습니다`); }
      return true;
    }
    if (a.moved || a.kind === 'order' && chosen().length) return false; // the right button sends the squads picked
    let best = null, near = Math.max(15, 24 / scale);
    for (const p of [...pads(), ...pitSpots()]) { const q = project(p.x, p.y, .7), d = Math.hypot(q.sx - camLeft() - at[0], q.sy - camTop() - at[1]); if (d < near) { near = d; best = p; } }
    const own = squadNear(at, me, near); // a squad right under the finger comes first
    if (!best || own.s && own.d < near - (best.shut ? 9 : 0)) { if (open >= 0) { show(-1); return !own.s; } return false; }
    hear('tick'); show(open === best.k ? -1 : best.k);
    return true;
  };
  for (const id of ['dig', 'raid', 'back', 'open']) $(id).addEventListener('click', () => show(-1));
  $('study').addEventListener('click', () => { show(-1); turning = -1; }); // zombiestudy.js

  const placeFirst = startPlacing;
  startPlacing = kind => { // for fingers the outline starts outside the nearest gate, where the dead come from, and not among the pits
    placeFirst(kind);
    if (!placing?.touch || !undead()) return;
    const own = crewFor(0, 0), g = [...battle.mission.gates].sort((a, b) => Math.hypot(a.x - own.x, a.y - own.y) - Math.hypot(b.x - own.x, b.y - own.y))[0], out = chart.own ? 3 : 3.5;
    placing.x = g.x + (onX(g) ? outward(g) * out : 0); placing.y = g.y + (onX(g) ? 0 : outward(g) * out); if (chart.lines) placing.turn = Math.round(turnBy(facingFor(own, placing.x, placing.y), Math.PI) / (Math.PI / 4)); else if (chart.own) placing.turn = 2; // on a narrow dam only lengthwise
    placing.key = ''; focusOn(placing);
  };

  /* ---------- the air raid ---------- */
  raid.addEventListener('click', () => { raid.blur(); if (playing()) aiming ? aimStrike(false) : openFire(); });
  addEventListener('keydown', e => { // before the keys in gearpick.js: nothing is fitted out here
    if (!playing() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Escape' && (open >= 0 || turning >= 0)) { show(-1); turning = -1; e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (['BracketLeft', 'BracketRight'].includes(e.code)) { e.stopImmediatePropagation(); if (!e.repeat) { show(-1); turning = -1; toggleStudy(); } }
  }, true);

  const news = CALLS.air.done;
  CALLS.air.done = () => undead() ? '폭격기가 곧 도착합니다' : news();

  /* ---------- fresh men: the usual list of units, with what can be had here ---------- */
  const list = makePanels;
  makePanels = () => { // seascreen.js, loaded later, puts the usual units back first
    if (undead()) BUYS.splice(0, BUYS.length, ...BUYS.filter(b => b[0] in TROOPS));
    list();
    if (undead()) for (const b of $('buys').children) b.setAttribute('aria-label', b.getAttribute('aria-label').replace('인력', '자금'));
  };

  /* ---------- every refresh ---------- */
  const names = [...document.querySelectorAll('#stock .name')], titles = names.map(n => [n.textContent, n.parentNode.title]);
  const words = [...digMenu.children].map(b => [b, b.lastElementChild.textContent]);
  const plain = refreshPanels;
  refreshPanels = () => {
    const on = undead();
    if (body.contains('undead') !== on) { // the bar at the top and the menus say what they mean here
      body.toggle('undead', on); raid.hidden = !on;
      ['자금', '', '남은 좀비'].forEach((t, k) => { names[k].textContent = on ? t : titles[k][0]; names[k].parentNode.title = on ? t : titles[k][1]; });
      $('fu').parentNode.style.display = on ? 'none' : ''; $('pop').parentNode.dataset.icon = on ? 'skull' : 'helmet';
      for (const [b, text] of words) { const kind = b.dataset.kind; b.hidden = on && kind !== 'wire' && kind !== 'mine'; b.style.display = b.hidden ? 'none' : ''; b.lastElementChild.textContent = on ? `자금 ${FORT[kind].manpower}` : text; }
      if (!on) { show(-1); turning = -1; }
      makePanels();
    }
    plain();
    if (!on) return;
    const m = battle.mission, saved = kept[chart.key], share = raidShare(), ready = share >= 100;
    if (!queues[me][0]) $('queue').textContent = `병력 생산, 아군 ${`${coop() ? seatMen(seat) : headcount(me)}/${menCap()}`}`;
    $('mpg').textContent = ''; $('pop').textContent = deadCount();
    put(raid.lastElementChild, aiming ? '취소' : ready ? '준비됨' : `${share}%`); raid.style.setProperty('--full', share + '%');
    raid.classList.toggle('ready', ready); raid.setAttribute('aria-pressed', !!aiming);
    if (!playing()) { if (open >= 0) show(-1); } else if (open >= 0) fill();
    if (battle.demo || battle.lesson || m.helped || replaying) return; // helped: coopscreen.js keeps that record. demo.js: nobody's record
    m.before ??= saved[m.level]?.time || 0;
    if (!m.beaten && m.before && battle.time > m.before && !battle.over) { m.beaten = true; hear('promote'); say(`새 기록입니다. 지금까지 ${span(m.before)}가 최고였습니다`); }
    const held = battle.over ? m.end ??= battle.time : battle.time;
    if (held > 5 && held > (saved[m.level]?.time || 0) + (battle.over ? 0 : 5)) { // kept as it goes, so a battle given up counts as far as it came
      saved[m.level] = { time: Math.floor(held), kills: m.kills }; try { localStorage.setItem(KEY + chart.key, JSON.stringify(saved)); } catch { /* not kept */ }
    }
  };

  /* ---------- the record ---------- */
  function best() { const yard = yardPicked(), saved = kept[yard.key]; box.innerHTML = `<p><b>${yard.name} 최고 기록</b></p><p>${LEVELS.map((name, l) => `<span>${name} <b>${saved[l] ? `${span(saved[l].time)}, ${saved[l].kills}마리` : '없음'}</b></span>`).join('')}</p>`; }
  { // the battlefields, as cards, on the page where the battle is set up
    const yards = $('yards'); let last = ''; try { last = localStorage.getItem(LAST) || ''; } catch { /* the first one, then */ }
    yards.insertAdjacentHTML('beforeend', GRAVE_MAPS.map(g => `<label><input type="radio" name="yard" value="${g.key}"${(graveMapOf(last)?.key || 'zombie') === g.key ? ' checked' : ''}><canvas aria-hidden="true"></canvas><b>${g.name}</b><small>${g.about}</small></label>`).join(''));
    addEventListener('battlefieldready', () => yards.querySelectorAll('canvas').forEach((c, k) => mapPreview({ ...GRAVE_MAPS[k], points: [] }, c)));
    yards.addEventListener('change', e => { try { localStorage.setItem(LAST, e.target.value); } catch { /* not kept */ } best(); $('mode').querySelector('input:checked').dispatchEvent(new Event('change', { bubbles: true })); if ($('go').disabled) for (const i of yards.querySelectorAll('input')) i.disabled = true; }); // until this one is drawn
    addEventListener('mapchosen', () => { let was = false; for (const i of yards.querySelectorAll('input')) { was ||= i.disabled; i.disabled = false; } if (was && document.activeElement === document.body) yards.querySelector('input:checked').focus({ preventScroll: true }); });
  }
  new MutationObserver(best).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });
  best();
  $('help').addEventListener('click', () => { if (undead() && !$('panel').hidden) $('missiongoal').innerHTML = MISSIONS.zombie.goals.map(t => goalFor(t, chart)).map(t => `<li>${t}</li>`).join(''); });
  function over() { // from campaign.over(), right after the result is shown
    const m = battle.mission, t = Math.floor(m.end ??= battle.time);
    $('title').textContent = t > m.before && m.before ? `새 기록: ${span(t)}` : `${span(t)} 버팀`;
    $('story').textContent = `${josa(chart.heart, '이', '가')} 무너졌습니다. 좀비 ${m.kills}마리를 처치했습니다.${m.tigersDown ? ` 보스도 ${m.tigersDown}번 쓰러뜨렸습니다.` : ''}${m.before && t <= m.before ? ` 최고 기록은 ${span(m.before)}입니다.` : ''}`;
    best();
  }
  return { over, best };
})();
