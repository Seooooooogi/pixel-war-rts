// How the two machines of an online match reach each other. openWire(code, hear) gives { say(object), close(), state() } or throws an Error to show.
// Messages are small plain objects (under 4 KB as text). They may be lost, doubled or late: lockstep.js and online.js repeat what matters.
//   normally     a small relay next to the page (relay.py), under DUEL_PATH. The game link on claude.ai has none, so there is no online match there
// openWire.most is how many can be in one room at a time, as far as the relay has told.
//   ?net=local   two tabs of one browser, for trying things out; &lag=80&loss=.1 make the line slow and leaky
'use strict';
const DUEL_PATH = 'duel';
let openWire, wireKind;
{
  const asked = new URLSearchParams(location.search);
  let kind = null;
  wireKind = () => kind || (kind = find().catch(() => null)); // 'local', 'relay' or null
  async function find() {
    if (asked.get('net') === 'local') { openWire.most = 9; return 'local'; }
    if (!location.protocol.startsWith('http')) return null;
    const answer = await fetch(new URL(DUEL_PATH, document.baseURI), { cache: 'no-store' });
    openWire.most = +answer.headers.get('X-People') || 3; // one of before 2v2 does not say, and takes three
    return answer.ok && (await answer.text()).trim() === 'pixelwar relay' ? 'relay' : null;
  }

  function local(code, hear) {
    const line = new BroadcastChannel('pixelwar-' + code), late = +asked.get('lag') || 0, loss = +asked.get('loss') || 0;
    line.onmessage = e => { if (Math.random() >= loss) setTimeout(() => hear(JSON.parse(e.data)), late * (.7 + Math.random() * .6)); };
    return { say: m => line.postMessage(JSON.stringify(m)), close: () => line.close(), state: () => 'open' };
  }
  function relay(code, hear) {
    const at = new URL(DUEL_PATH, document.baseURI); at.protocol = at.protocol === 'https:' ? 'wss:' : 'ws:'; at.search = '?room=' + code;
    let line, closed = false, wait = 500;
    (function dial() {
      line = new WebSocket(at);
      line.onopen = () => { wait = 500; };
      line.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); };
      line.onclose = () => { if (!closed) setTimeout(dial, wait = Math.min(5000, wait * 1.6)); };
    })();
    return { say: m => { if (line.readyState === 1 && line.bufferedAmount < 65536) line.send(JSON.stringify(m)); }, close: () => { closed = true; line.close(); }, state: () => line.readyState === 1 ? 'open' : 'lost' };
  }
  const WIRES = { local, relay };
  openWire = async (code, hear) => {
    const kind = await wireKind();
    if (!kind) throw Error('이 주소에서는 온라인 대전을 할 수 없습니다. 온라인 서버가 있는 주소로 들어오세요');
    return WIRES[kind](code, m => { if (m && typeof m === 'object') hear(m); });
  };
}
