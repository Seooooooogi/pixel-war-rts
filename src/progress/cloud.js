// Progress that follows the player: known by a passkey (Face ID, fingerprint), kept by save.py on the machine that serves the game, under /progress.
// What is kept here in the browser stays the truth for the game; this file only compares it with the kept copy and carries changes over in either direction.
// Where there is no /progress (the claude.ai link, a plain folder) the part in the settings stays hidden and nothing else changes.
'use strict';
const cloud = (() => {
  const STATE = 'pixelwar-cloud', KEY = /^pixelwar-(saga(-[a-z]{1,20})?|stages|conquest|records|survival|zombie(-[a-z]{1,20})?|maps)$/, NOT = 'pixelwar-saga-tale'; // NOT: which story was opened last is no progress
  const box = $('cloud'), told = $('cloudtold'), LOOKS = ['초록', '노란', '파란', '붉은', '하얀', '검은', '은빛', '보라'], THINGS = ['전차', '깃발', '철모', '나팔', '다리', '등대', '참호', '화물선'];
  let server = null, user = '', busy = false, again = false, later = false, put = false, last = '', savedAt = 0; // server: what is kept there, { rev, data }. later: something waits until the start screen is open. put: a question was put off
  const tell = text => { told.textContent = text; told.hidden = !text; };
  const read = k => { try { return JSON.parse(k); } catch { return null; } }, same = (a, b) => (a ?? null) === (b ?? null);
  const hash = s => { let a = 0x811c9dc5, b = 0x1b873593; for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); a = Math.imul(a ^ c, 16777619); b = Math.imul(b + c, 2246822519) ^ b >>> 13; } return `${s.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`; };
  let state = { user: '', base: {} }; // base: a mark of what both sides last agreed on, for every key
  try { const v = read(localStorage.getItem(STATE)); if (v && typeof v.user === 'string' && v.base && typeof v.base === 'object') state = v; } catch { /* storage is closed */ }
  const keep = () => localStorage.setItem(STATE, JSON.stringify(state));

  /* ---------- what is here ---------- */
  const onlyDone = text => { const v = read(text); return v?.done && Object.keys(v.done).length ? JSON.stringify({ done: v.done }) : null; }; // of the stages, not the mode and level chosen last
  function here() {
    const all = {};
    for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (!KEY.test(key) || key === NOT) continue; const v = key === 'pixelwar-stages' ? onlyDone(localStorage.getItem(key)) : localStorage.getItem(key); if (v) all[key] = v; }
    return all;
  }
  function lay(key, value) { // write a value that came from there
    if (key === 'pixelwar-stages') localStorage.setItem(key, JSON.stringify({ ...read(localStorage.getItem(key)), done: read(value)?.done || {} }));
    else if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  }

  /* ---------- two versions of one thing ---------- */
  const untouched = text => { const v = read(text); return !v || !v.at && !Object.keys(v.starts || {}).length && !v.company?.members?.length; };
  const better = { // changed on both sides: nothing of either is lost
    stages(a, b) { const done = { ...b.done }; for (const k in a.done) { const x = a.done[k], y = done[k]; if (!y || x.level > y.level || x.level === y.level && x.time < y.time) done[k] = x; } return { done }; },
    records(a, b) { const got = { ...a.got }; for (const k in b.got) got[k] = Math.min(b.got[k], got[k] ?? Infinity); return { ...a, list: [...new Map([...(a.list || []), ...(b.list || [])].map(g => [g.id, g])).values()].sort((x, y) => x.at - y.at).slice(-1000), got }; },
    survival(a, b) { const out = { ...b }; for (const k in a) out[k] = [0, 1, 2, 3].map(l => Math.max(a[k]?.[l] || 0, b[k]?.[l] || 0)); return out; },
    zombie: (a, b) => [0, 1, 2, 3].map(l => (a[l]?.time || 0) >= (b[l]?.time || 0) ? a[l] ?? null : b[l]),
    maps(a, b) { // the same map changed in both places becomes two maps
      const mine = new Map(a.maps.map(m => [m.id, JSON.stringify(m)])), more = b.maps.filter(m => mine.get(m.id) !== JSON.stringify(m)).map(m => mine.has(m.id) ? { ...m, id: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), name: `${m.name} 2` } : m);
      return a.maps.length + more.length > 20 ? null : { ...a, maps: [...a.maps, ...more] };
    },
  };
  function settle(key, mine, theirs) { // the value both sides are to have, or undefined when only the player can say
    const base = state.base[key];
    if (same(mine, theirs)) return mine ?? null;
    if (mine === undefined) return theirs; if (theirs === undefined) return mine;
    if (!read(mine)) return theirs; if (!read(theirs)) return mine; // damaged
    if (key.startsWith('pixelwar-saga') && !base) { if (untouched(mine)) return theirs; if (untouched(theirs)) return mine; }
    if (base === hash(mine)) return theirs; if (base === hash(theirs)) return mine;
    try { const v = better[key.startsWith('pixelwar-zombie') ? 'zombie' : key.slice(9)]?.(read(mine), read(theirs)); return v ? JSON.stringify(v) : undefined; } catch { return undefined; }
  }

  /* ---------- a question over the start screen ---------- */
  const ask = (title, text, choices) => new Promise(done => {
    const layer = document.createElement('div'), sheet = document.createElement('div'), put = (tag, words, to = sheet) => { const e = document.createElement(tag); e.textContent = words; to.append(e); return e; };
    layer.id = 'cloudask'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', title); layer.append(sheet); put('h2', title); if (text) put('p', text);
    choices.forEach(([name, note], k) => { const b = put('button', ''); b.type = 'button'; put('b', name, b); if (note) put('span', note, b); b.addEventListener('click', () => { layer.remove(); done(k); }); });
    layer.addEventListener('keydown', e => e.stopPropagation()); document.body.append(layer); sheet.querySelector('button').focus({ preventScroll: true });
  });
  function outline(key, text) { // one line that tells two versions apart
    const v = read(text); if (key === 'pixelwar-conquest') return v?.now ? `${v.now.turn}번째 턴, 지역 ${Object.values(v.now.owner || {}).filter(o => o === 0).length}곳, 분대 ${v.now.army?.length || 0}개` : `진행 중인 캠페인 없음, 승리 ${v?.wins?.length || 0}번`; if (key === 'pixelwar-maps') return `전장 ${v?.maps?.length || 0}개`;
    const tale = SAGAS[key === 'pixelwar-saga' ? 'home' : key.slice(14)], n = tale?.chapters.length || 0, men = v?.company?.members || [], when = v?.run ? new Date(v.run) : null;
    return `${v?.at >= n ? '끝까지 마침' : `${(v?.at || 0) + 1}장 차례`}, 분대 ${men.length}개${men.some(m => m.rank) ? `(계급 있는 분대 ${men.filter(m => m.rank).length}개)` : ''}${when ? `, ${when.getMonth() + 1}월 ${when.getDate()}일에 시작` : ''}`;
  }

  /* ---------- talking to /progress ---------- */
  async function call(method, path, body, more) {
    const r = await fetch('/progress/' + path, { method, credentials: 'same-origin', cache: 'no-store', headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout?.(20000), ...more });
    if (!r.headers.get('content-type')?.startsWith('application/json')) throw Object.assign(new Error('no save server'), { status: 0 });
    const v = await r.json(); if (!r.ok) throw Object.assign(new Error(v.error), { status: r.status }); return v;
  }
  const quiet = () => !running && !battle.online && !$('panel').hidden && ['home', 'settings', 'records', 'help'].includes(pages.now()) && $('saga').hidden && !$('cloudask') && !$('carrycode').value; // nothing under way that a fresh start would cut off

  async function sync(fresh) { // fresh: ask what is there now, instead of trusting what was there last time
    if (busy) { again = again || fresh; return; }
    busy = true;
    try {
      for (let turn = 0; turn < 4; turn++) {
        if (fresh || !server) { const v = await call('GET', 'me'); server = { rev: v.rev, data: v.data }; user = v.user; if (v.rev) savedAt = v.at * 1000; }
        if (state.user !== user) {
          if (state.user && Object.keys(here()).length) { // somebody else was signed in here
            if (!quiet()) { later = true; break; }
            const k = await ask('이 기기에 다른 패스키로 하던 기록이 있습니다', '', [['내 기록으로 바꾸기', '이 기기에 있던 기록은 지웁니다'], ['합치기', '이 기기에 있던 기록도 내 것으로 가져옵니다']]);
            if (k === 0) for (const key in here()) lay(key, server.data[key] ?? null);
          }
          state = { user, base: {}, on: true }; keep();
        }
        const mine = here(), out = {}, open = [];
        for (const key of new Set([...Object.keys(mine), ...Object.keys(server.data)])) { const v = settle(key, mine[key], server.data[key]); if (v === undefined) open.push(key); else out[key] = v; }
        const lands = () => Object.keys(out).filter(key => !same(out[key], mine[key]));
        if ((open.length || lands().length) && !quiet()) { later = true; for (const key of lands()) delete out[key]; } // those stay as they are on both sides until then
        else {
          later = false;
          for (const key of open) {
            const k = put ? 2 : await ask(key === 'pixelwar-maps' ? '만든 전장이 두 곳에서 다릅니다' : key === 'pixelwar-conquest' ? '점령 캠페인 진행이 두 곳에서 다릅니다' : `"${SAGAS[key === 'pixelwar-saga' ? 'home' : key.slice(14)]?.name || '스토리'}" 진행이 두 곳에서 다릅니다`, '고르지 않은 쪽은 지워집니다.', [['이 기기의 진행으로 계속', outline(key, mine[key])], ['저장된 진행으로 계속', outline(key, server.data[key])], ['나중에 고르기', '그때까지 양쪽 모두 그대로 둡니다']]);
            if (k < 2) out[key] = k ? server.data[key] : mine[key]; else put = true;
          }
          const land = lands();
          if (land.length && JSON.stringify(here()) !== JSON.stringify(mine)) { fresh = false; continue; } // changed meanwhile: look again
          for (const key of land) { lay(key, out[key]); }
          if (land.length) { for (const key of land) if (same(out[key], server.data[key])) state.base[key] = hash(out[key]); keep(); again = 'reload'; }
        }
        const data = { ...server.data, ...out }, change = Object.keys(data).some(key => !same(data[key], server.data[key]));
        if (change) {
          try { const raw = JSON.stringify(data).length; const v = await call('PUT', 'me', { rev: server.rev, data }, { keepalive: raw < 20000 }); server = { rev: v.rev, data }; savedAt = Date.now(); }
          catch (e) { if (e.status !== 409) throw e; fresh = true; continue; }
        }
        for (const key in out) if (out[key] !== null) state.base[key] = hash(out[key]);
        keep(); break;
      }
      if (!state.on) { state.on = true; keep(); } show('in');
    } catch (e) {
      if (e.status === 401) { left(); show('out'); } else if (e.status === 413) { show('in'); tell('기록이 너무 커서 저장하지 못했습니다.'); } else show(state.on ? 'far' : '');
    }
    busy = false; last = mark();
    if (again === 'reload') { try { sessionStorage.setItem(STATE, put ? 'put' : 'new'); } catch { /* only the note is missing */ } location.reload(); return; }
    if (again) { again = false; sync(true); }
  }
  function left() { user = ''; server = null; if (state.on) { state.on = false; keep(); } }
  const mark = () => { try { return hash(JSON.stringify(here())); } catch { return ''; } };

  /* ---------- the passkey ---------- */
  const to64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), from64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const nickname = id => { const b = from64(id); return `${LOOKS[b[0] % 8]} ${THINGS[b[1] % 8]} ${b[2] % 90 + 10}`; };
  async function make() {
    const a = await call('POST', 'start', { kind: 'new' }), name = nickname(a.user);
    const c = await navigator.credentials.create({ publicKey: { challenge: from64(a.challenge), rp: { name: '픽셀 전쟁' }, user: { id: from64(a.user), name: `픽셀 전쟁 (${name})`, displayName: name }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' }, attestation: 'none', timeout: 120000 } });
    await call('POST', 'new', { client: to64(c.response.clientDataJSON), attestation: to64(c.response.attestationObject) });
  }
  async function enter() {
    const a = await call('POST', 'start', { kind: 'in' }), c = await navigator.credentials.get({ publicKey: { challenge: from64(a.challenge), userVerification: 'required', timeout: 120000 } }), r = c.response;
    try { await call('POST', 'in', { id: c.id, client: to64(r.clientDataJSON), auth: to64(r.authenticatorData), signature: to64(r.signature), user: r.userHandle?.byteLength ? to64(r.userHandle) : '' }); }
    catch (e) { if (e.status === 404) PublicKeyCredential.signalUnknownCredential?.({ rpId: location.hostname, credentialId: c.id })?.catch?.(() => {}); throw e; }
  }
  const press = (id, what) => $(id).addEventListener('click', async () => {
    const all = [...box.querySelectorAll('button')]; for (const b of all) b.disabled = true; tell('');
    try { await what(); } catch (e) {
      tell(e.name === 'NotAllowedError' ? '취소했거나 쓸 수 있는 패스키를 찾지 못했습니다.' : e.status === 404 ? '저장된 기록이 없는 패스키입니다. 다른 패스키를 고르거나 새로 만드세요.' : e.status === 429 || e.status === 503 ? '지금은 처리할 수 없습니다. 잠시 뒤에 다시 눌러 주세요.' : '저장 서버에 연결하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.');
    }
    for (const b of all) b.disabled = false;
  });
  press('cloudin', async () => { await enter(); put = false; await sync(true); });
  press('cloudnew', async () => { await make(); put = false; await sync(true); });
  press('cloudout', async () => { await sync(false); await call('POST', 'out', {}); left(); show('out'); tell('로그아웃했습니다. 이 기기에 있는 기록은 그대로 남습니다.'); });
  press('cloudforget', async () => {
    if (await ask('저장된 기록을 지울까요?', '서버에 있는 기록만 지웁니다. 이 기기에 있는 기록은 그대로 남습니다. 되돌릴 수 없습니다.', [['취소'], ['서버에서 지우기']]) !== 1) return;
    await call('POST', 'forget', { sure: true }); user = ''; server = null; state = { user: '', base: {} }; keep(); show('out'); tell('서버에서 지웠습니다. 패스키는 기기의 암호 관리에서 지울 수 있습니다.');
  });

  /* ---------- the part in the settings ---------- */
  function show(how) { // in, out, far: signed in but out of reach, '': there is no save server here
    box.classList.toggle('none', !how); $('cloudsigned').hidden = how === 'out'; $('cloudopen').hidden = how !== 'out'; if (!how) return;
    const t = savedAt && new Date(savedAt);
    $('cloudwho').textContent = how === 'far' ? '지금은 저장 서버에 연결할 수 없습니다. 기록은 이 기기에 남아 있고, 다시 연결되면 저장됩니다.' : `${user ? nickname(user) : ''} 이름으로 저장하고 있습니다.${t ? ` 마지막 저장은 ${t.getMonth() + 1}월 ${t.getDate()}일 ${t.getHours()}시 ${t.getMinutes()}분입니다.` : ''}${put ? ' 다른 진행이 남아 있어 게임을 다시 열면 또 묻습니다.' : ''}`;
    $('cloudout').hidden = $('cloudforget').hidden = how === 'far';
  }
  const able = window === window.top && location.protocol.startsWith('http') && !!window.PublicKeyCredential;
  if (able) {
    addEventListener('battlefieldready', () => {
      try { if (sessionStorage.getItem(STATE)) { put = sessionStorage.getItem(STATE) === 'put'; sessionStorage.removeItem(STATE); const p = document.createElement('p'); p.id = 'cloudnote'; p.setAttribute('role', 'status'); p.textContent = '저장된 진행을 불러왔습니다'; document.body.append(p); setTimeout(() => p.remove(), 5000); } } catch { /* no note */ }
      sync(true);
      let tries = 0;
      setInterval(() => { if (busy || document.hidden) return; if (!server) { if (state.on && ++tries % 15 === 0) sync(true); return; } const m = mark(); if (m !== last) { last = m; sync(false); } else if (later && quiet()) sync(true); }, 4000);
    });
    document.addEventListener('visibilitychange', () => { if (!state.on) return; if (!document.hidden) sync(true); else if (mark() !== last) sync(false); });
    addEventListener('online', () => { if (state.on) sync(true); });
  }
  return { sync, settle, state: () => ({ user, later, busy, rev: server?.rev }) };
})();
