// The game as an app: full screen, how to put it on the home screen, moving progress to another device, and keeping the screen awake in a battle.
// There is no service worker on purpose: the game is always fetched afresh, so a new version shows at the next start.
'use strict';
let screenCovered = false; // the panel hides the whole battlefield, so frame() need not paint it
(() => {
  const box = $('app'), framed = window !== window.top, asApp = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches && !document.fullscreenElement;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, touch = matchMedia('(pointer:coarse)').matches;

  /* ---------- full screen: not on an iPhone, where only the home screen icon gives it ---------- */
  const full = $('full'), root = document.documentElement, FULL = root.requestFullscreen ? 'requestFullscreen' : 'webkitRequestFullscreen';
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if ((document.fullscreenEnabled || document.webkitFullscreenEnabled) && !asApp) {
    const name = () => { full.textContent = isFull() ? '전체 화면 끝내기' : '전체 화면으로'; };
    const refused = () => { $('appnote').textContent = '여기서는 전체 화면을 켤 수 없습니다.'; $('appnote').hidden = false; full.hidden = true; };
    full.hidden = false; name();
    full.addEventListener('click', () => {
      try { Promise.resolve(isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : root[FULL]({ navigationUI: 'hide' })).catch(refused); } catch { refused(); }
    });
    for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, name);
  }

  /* ---------- the home screen ---------- */
  const how = asApp ? '' : framed ? (touch ? '이 링크에서는 홈 화면에 앱으로 추가할 수 없습니다. 게임 주소를 브라우저에서 직접 열어 주세요.' : '')
    : apple ? '사파리의 공유 버튼을 누르고(안 보이면 … 안에 있습니다) <b>홈 화면에 추가</b>를 고르세요. 그 아이콘으로 열면 주소창 없이 전체 화면으로 열립니다. 기록은 사파리와 따로 저장되니, 하던 기록은 아래에서 옮기세요.'
    : touch ? '브라우저 메뉴에서 <b>홈 화면에 추가</b>나 <b>앱 설치</b>를 고르세요. 그 아이콘으로 열면 주소창 없이 열립니다.' : '';
  $('apphow').innerHTML = how; $('apphow').hidden = !how;
  box.querySelector('.screen').hidden = !how && full.hidden;

  /* ---------- progress as text: everything kept in this browser but the battle under way ---------- */
  const code = $('carrycode'), told = $('carrytold'), HEAD = 'PW1:', OURS = k => k.startsWith('pixelwar-') && k !== 'pixelwar-match' && k !== 'pixelwar-cloud';
  const tell = text => { told.textContent = text; told.hidden = false; };
  function pack() {
    const all = {};
    for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (OURS(key)) all[key] = localStorage.getItem(key); }
    let raw = ''; for (const b of new TextEncoder().encode(JSON.stringify(all))) raw += String.fromCharCode(b);
    return HEAD + btoa(raw);
  }
  function unpack(text) { // null when it is not whole
    try {
      const t = text.replace(/\s/g, ''); if (!t.startsWith(HEAD)) return null;
      const all = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(HEAD.length)), c => c.charCodeAt(0)))), keys = Object.keys(all);
      return keys.length && keys.every(k => OURS(k) && typeof all[k] === 'string') ? all : null;
    } catch { return null; }
  }
  $('carryout').addEventListener('click', async () => {
    try { code.value = pack(); } catch { tell('이 브라우저에는 저장된 기록이 없습니다.'); return; }
    code.focus({ preventScroll: true }); code.select();
    try { await navigator.clipboard.writeText(code.value); tell('복사했습니다. 옮길 곳에서 게임을 열고 설정의 이 칸에 붙여 넣은 뒤 불러오기를 누르세요.'); }
    catch { tell('위 코드를 모두 복사해서 옮길 곳의 이 칸에 붙여 넣고 불러오기를 누르세요.'); }
  });
  let sure = '';
  $('carryin').addEventListener('click', () => {
    const all = unpack(code.value);
    if (!all) { sure = ''; tell(code.value.trim() ? '기록 코드가 아니거나 일부가 빠졌습니다. 처음부터 끝까지 다시 복사해 주세요.' : '복사한 코드를 먼저 위 칸에 붙여 넣으세요.'); return; }
    if (sure !== code.value) { sure = code.value; tell('여기 있던 기록과 설정은 지워지고 붙여 넣은 기록으로 바뀝니다. 계속하려면 불러오기를 한 번 더 누르세요.'); return; }
    try { for (const k in all) localStorage.setItem(k, all[k]); } catch { tell('이 브라우저에는 저장할 수 없습니다.'); return; }
    location.reload();
  });
  code.addEventListener('input', () => { sure = ''; told.hidden = true; });
  code.addEventListener('keydown', e => e.stopPropagation()); // letters here are no battle keys

  /* ---------- the screen stays on during a battle ---------- */
  let lock = null, asking = false;
  async function awake() {
    const want = running && $('panel').hidden && !document.hidden;
    if (asking || want === !!lock) return;
    asking = true;
    try { if (want) { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } else { const l = lock; lock = null; await l.release(); } } catch { /* refused, as when the battery is low: ask again next time */ }
    asking = false;
  }
  if (navigator.wakeLock) setInterval(awake, 3000);

  /* ---------- nothing is painted behind a page that fills the screen ---------- */
  const panel = $('panel'), page = panel.querySelector('section');
  new MutationObserver(() => { screenCovered = false; }).observe(panel, { attributes: true, attributeFilter: ['data-page', 'hidden'] });
  setInterval(() => {
    const r = !panel.hidden && page.getBoundingClientRect();
    screenCovered = !!r && r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight;
  }, 250);
})();
