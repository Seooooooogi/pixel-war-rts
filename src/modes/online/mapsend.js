// Maps the player has drawn (mapforge.js) in a match against a friend: the friend does not have them, so the drawing travels through the room first.
// Such a map goes by a key made from its code, 'own:...', the same on both machines; mapKey() and mapOf() in savestate.js know it, and online.js
// passes it on like the number of a built-in map. Whoever misses a map asks for it by its key, piece by piece, until it is whole; either side can
// answer. Nothing that arrives is trusted: forge.fromCode() checks it all, and the key has to come out the same. Loaded before online.js.
'use strict';
const mapPost = (() => {
  const PIECE = 3000, MOST = 20, AGAIN = 700; // letters in one message, pieces of one map, milliseconds until it is asked for again
  const codes = new WeakMap(), lent = new Map(); // of a chart: its code and key; maps that came from a friend, by key
  let box = null; // the one on its way in: { key, list, at }
  const named = code => `own:${saveSum(code)}${code.length.toString(36)}`;
  function sheet(c) { let s = codes.get(c); if (!s) { const code = forge.toCode(c.plan); codes.set(c, s = { code, key: named(code) }); } return s; }
  const isKey = v => typeof v === 'string' && /^own:[a-z0-9]{2,16}$/.test(v), find = key => isKey(key) ? MAPS.find(m => m.custom && sheet(m).key === key) || lent.get(key) : undefined;
  function want(key, say) { // called again and again for as long as the map is missing
    if (!isKey(key) || find(key)) return;
    const at = performance.now();
    if (box?.key !== key) box = { key, list: null, at: -1e9 };
    if (at - box.at < AGAIN) return;
    box.at = at; say({ k: 'mw', m: key, i: box.list ? box.list.flatMap((d, i) => d === null ? [i] : []) : null });
  }
  function hear(m, say) { // true when a map has become whole
    if (m.k === 'mw') {
      const c = find(m.m); if (!c) return false;
      const { code } = sheet(c), n = Math.ceil(code.length / PIECE);
      for (let i = 0; i < n; i++) if (!Array.isArray(m.i) || m.i.includes(i)) say({ k: 'mp', m: m.m, i, n, d: code.slice(i * PIECE, (i + 1) * PIECE) });
      return false;
    }
    if (!box || m.m !== box.key || !(Number.isInteger(m.n) && m.n > 0 && m.n <= MOST) || !Number.isInteger(m.i) || m.i < 0 || m.i >= m.n || typeof m.d !== 'string' || m.d.length > PIECE) return false;
    if (box.list?.length !== m.n) box.list = Array(m.n).fill(null);
    box.list[m.i] = m.d; box.at = performance.now();
    if (box.list.includes(null)) return false;
    const { key, list } = box; box.list = null;
    try {
      const c = forge.chart(forge.fromCode(list.join('')));
      if (sheet(c).key !== key) throw Error('not the map that was asked for');
      c.lent = true; lent.clear(); lent.set(key, c); // one is enough; an older one is asked for again
      return true;
    } catch (e) { console.warn('map not read', e); return false; }
  }
  $('duelsay').insertAdjacentHTML('afterend', '<canvas id="duelmap" aria-hidden="true" hidden></canvas>'); // what the friend has drawn, for the one who cannot see the cards
  let drawn = null;
  function picture(key) { // null: none
    const c = key && find(key), canvas = $('duelmap'); canvas.hidden = !c;
    if (c && c !== drawn && !$('go').disabled) mapPreview(drawn = c, canvas);
  }
  return { key: c => sheet(c).key, isKey, find, want, hear, picture };
})();
