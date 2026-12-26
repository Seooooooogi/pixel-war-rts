// Going on with an unfinished match. It is kept in this browser every few seconds and when the page is left, and offered on the start screen.
// One match is kept. It is forgotten once it has been won or lost, and replaced when another match has been saved.
// A save that does not fit (an updated game, a map that is gone) is thrown away with a word to the player. One that only fails to open is kept, for the fault may lie with the page and not with the save; the next match replaces it.
'use strict';
const matchSave = (() => {
  const KEY = 'pixelwar-match', EVERY = 10, GUARD = 5; // seconds of fighting between two saves; and how long a match just taken up is watched for errors
  const LEVELS = ['쉬움', '보통', '어려움', '매우 어려움'], button = $('resume'), note = $('resumenote'), picks = name => document.querySelector(`input[name=${name}]:checked`);
  const first = { title: $('title').textContent, story: $('story').textContent, go: $('go').textContent };
  let kept = null, at = 0, guard = 0, whole = true; // kept: the save on offer. whole: the last attempt to write worked

  const worth = () => !fresh && battle.time > 0 && !battle.over && !battle.lesson && !battle.watch && !battle.online; // a match only watched must not replace one's own
  function write() {
    if (!worth()) return false;
    at = battle.time;
    try {
      const time = Math.round(battle.time), stage = battle.conquest ? `점령 캠페인 ${WAR_AT[battle.conquest.region].name}, ` : battle.saga ? `스토리 ${battle.saga.chapter + 1}장, ` : battle.stage === undefined ? '' : `스테이지 ${battle.stage + 1}, `;
      const label = `${stage}${chart.name}, ${LEVELS[+picks('level').value]}, ${Math.floor(time / 60)}분 ${time % 60}초. ${undead() ? `${Math.floor(battle.mission.kills)}마리 처치` : surviving() ? `생존전 ${battle.mission.wave ? `${battle.mission.wave}번째 공격` : '준비 중'}` : battle.mission ? `임무 ${MISSIONS[battle.mission.kind].title}` : `점수는 아군 ${Math.ceil(score[0])}, 적 ${Math.ceil(score[1])}`}`;
      localStorage.setItem(KEY, JSON.stringify({ stamp: saveStamp(), label, mode: picks('mode')?.value, cam: [cam.x, cam.y], state: takeState(+picks('level').value) }));
      return whole = true;
    } catch (e) { console.warn('match not saved', e); return whole = false; } // full, private window, or a value that cannot be written
  }
  function forget() { kept = null; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } offer(); }
  function read() {
    let text = null;
    try { text = localStorage.getItem(KEY); } catch { /* storage is closed */ }
    if (!text) { kept = null; offer(); return; }
    try { kept = JSON.parse(text); } catch { kept = {}; }
    if (kept?.stamp === saveStamp() && kept.state) { offer(); return; }
    const old = !!kept?.stamp; // or it is no save at all
    forget(); offer(old ? '게임이 새로워져서 전에 하던 판은 이어할 수 없습니다. 새 판을 시작하세요.' : '저장된 판을 불러오지 못했습니다. 새 판을 시작하세요.');
  }
  function offer(text = '') {
    button.hidden = !kept; if (kept) button.querySelector('span').textContent = kept.label;
    note.hidden = !text; note.textContent = text;
  }

  function resume() {
    if (!kept) return;
    if (kept.state.drawn) try { kept.state.map = myMaps.forSave(kept.state.drawn); } catch (e) { return fail(e, true); } // a map of the player's own, as it was then
    if ($('go').disabled) { addEventListener('mapchosen', () => setTimeout(resume), { once: true }); return; } // a battlefield is still being drawn
    const own = [...GRAVE_MAPS.map(g => g.key), ...Object.keys(HOUSES), ...Object.keys(SEAS)].includes(kept.state.map), map = !own && document.querySelector(`#maps input[value="${+kept.state.map}"]`); // own: a map that has no card
    if (!own && (!map || !MAPS[kept.state.map])) return fail(Error('no such map'), true);
    if (mapOf(kept.state.map) !== chart) { // as if its card had been pressed; then once more from the top
      addEventListener('mapchosen', () => setTimeout(resume), { once: true });
      if (own) { chooseMap(mapOf(kept.state.map)); return; }
      map.disabled = false; map.checked = true; map.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const { state, mode, cam: view } = kept;
    try {
      for (const [name, value] of [['level', state.level], ['mode', mode]]) {
        const input = document.querySelector(`input[name=${name}][value="${value}"]`);
        if (input && !input.checked) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); }
      }
      if ($('go').disabled) { addEventListener('mapchosen', () => setTimeout(resume), { once: true }); return; } // the mode has chosen another map
      putState(state); keepFirst(); campaign.resumed(battle.stage);
      drop(); picked.clear(); before.clear(); for (const s of mine()) before.set(s, mood(s)); // no news about what was known already
      lead = Math.sign(starsOf(0) - starsOf(1)); warned = score[0] < 50 ? 2 : score[0] < 100 ? 1 : 0;
      cam.x = +view[0] || cam.x; cam.y = +view[1] || cam.y; hold();
      $('next').hidden = true; $('levels').hidden = true; $('panel').hidden = true; button.blur();
      fresh = false; running = true; setHalted(true); // standing still, so the player can look around first
      draw(); refreshPanels(); // a save that cannot even be shown is found out here
    } catch (e) { return fail(e); }
    at = battle.time; guard = GUARD; note.hidden = true;
    say(document.body.classList.contains('touch') ? '하던 판입니다. 진행을 누르면 이어집니다' : '하던 판입니다. Space를 누르면 이어집니다');
  }
  function fail(e, lost = false) { // lost: no use trying again
    console.warn('match not restored', e);
    guard = 0; at = 0; toStart();
    if (lost) { forget(); offer('저장된 판을 불러오지 못했습니다. 새 판을 시작하세요.'); }
    else { read(); offer('하던 판을 열지 못했습니다. 저장은 그대로 있으니 페이지를 새로 고친 뒤 다시 이어 보세요.'); }
  }
  function toStart() { // the start screen as it is after opening the page
    running = false; if (halted) setHalted(false);
    drop(); picked.clear(); before.clear(); newBattle(); fresh = true;
    $('title').textContent = first.title; $('story').textContent = first.story; $('go').textContent = first.go;
    $('goal').hidden = false; $('more').open = false; $('levels').hidden = false; $('panel').hidden = false;
    campaign.rest();
  }

  const plain = step;
  step = dt => { // the fighting itself is untouched; this looks at it afterwards
    if (replaying) return plain(dt);
    if (guard > 0) { guard -= dt; try { plain(dt); } catch (e) { fail(e); return; } } else plain(dt);
    if (battle.over) { if (!battle.lesson && !battle.watch && at) { at = 0; forget(); } }
    else if (battle.time < at) at = 0; // another match has begun
    else if (battle.time - at > EVERY) { at = battle.time; (typeof requestIdleCallback === 'function' ? requestIdleCallback : setTimeout)(write, { timeout: 500 }); } // when the picture has been drawn and there is time left
  };
  button.addEventListener('click', resume);
  $('keep').addEventListener('click', () => {
    if (!write()) { say('이 브라우저에는 저장할 수 없습니다. 이어서 해 주세요'); return; }
    toStart(); read(); button.focus({ preventScroll: true }); $('panel').scrollTop = 0; $('panel').firstElementChild.scrollTop = 0;
  });
  /* ---------- giving a match up ---------- */
  const ask = on => { $('sure').hidden = !on; $('giveup').hidden = on; $('giveup').setAttribute('aria-expanded', on); };
  $('giveup').addEventListener('click', () => { ask(true); $('stay').focus({ preventScroll: true }); $('sure').scrollIntoView({ block: 'nearest' }); });
  $('stay').addEventListener('click', () => { ask(false); $('giveup').focus({ preventScroll: true }); });
  for (const id of ['help', 'go']) $(id).addEventListener('click', () => ask(false)); // the question never waits for the next time
  $('again').addEventListener('click', () => { // the same stage or map, level and weather; nothing counts as won or lost
    const picked = skyPick, sky = battle.sky, styles = stylePick, same = battle.style;
    forget(); at = 0; if (halted) setHalted(false);
    drop(); fresh = true; skyPick = sky; if (same) stylePick = { foe: same[1] }; // the button that starts a match does the rest
    $('go').click(); skyPick = picked; stylePick = styles;
  });
  $('other').addEventListener('click', () => {
    ask(false); toStart(); at = 0; forget();
    $('panel').scrollTop = 0; $('panel').firstElementChild.scrollTop = 0; $('go').focus({ preventScroll: true });
  });
  addEventListener('pagehide', write);
  document.addEventListener('visibilitychange', () => { if (document.hidden) write(); }); // on a phone this is often the last word
  addEventListener('battlefieldready', () => { read(); if (kept) button.focus({ preventScroll: true }); });
  return { write, resume, read, forget, toStart };
})();
