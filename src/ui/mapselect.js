// Choosing the battlefield on the start and result screens, with a small picture of each.
'use strict';
let chooseMap; // chooseMap(a map): draw it, then 'mapchosen' tells that it is ready
let mapPreview; // also draws the pictures of the missions, see stages.js
{
  const SMALL = 6, box = $('maps');
  function preview(m, canvas) { // the ground, the houses and trees as simple shapes, and the flags
    const w = canvas.width = Math.ceil(MAP_W / SMALL), h = canvas.height = Math.ceil(MAP_H / SMALL), g = canvas.getContext('2d'), img = g.createImageData(w, h), out = new Uint32Array(img.data.buffer);
    const now = chart, kept = things.splice(0), trees = TREES.splice(0);
    chart = m; newTarget(1, 1, 0, 0); // ground() writes kinds[]; keep it off the real one
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = ((x + .5) * SMALL - MAP_OX) / S, v = ((y + .5) * SMALL - MAP_OY) / (S * SIN);
      out[y * w + x] = m.ground((u + v) / R2, (v - u) / R2, x, y, 0);
    }
    g.putImageData(img, 0, 0);
    m.place();
    const shapes = things.splice(0), spots = TREES.splice(0);
    things.push(...kept); TREES.push(...trees); chart = now; useTarget(field);
    const at = (x, y, z) => { const p = projectMap(x, y, z + (m.lift ? heightIn(heightsOf(m), x, y) : 0)); return [p[0] / SMALL, p[1] / SMALL]; };
    const face = (color, ...pts) => { g.fillStyle = color; g.beginPath(); pts.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](...p)); g.fill(); };
    for (const t of spots) { const [x, y] = at(t.x, t.y, 2); g.fillStyle = '#2c4636'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); }
    for (const t of shapes) if (t.hp) {
      const [x0, y0, x1, y1] = t.rect, z = t.height - 4;
      face('#4a3a3a', at(x0, y1, z), at(x1, y1, z), at(x1, y0, z), at(x1, y0, 0), at(x1, y1, 0), at(x0, y1, 0));
      face(m.roof || '#a8603f', at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z));
    }
    m.points.forEach((p, k) => {
      const [x, y] = at(p.x, p.y, 0).map(Math.round);
      if (p.kind === 'victory') star((i, j, edge) => { g.fillStyle = edge ? '#1c1b19' : '#fff'; g.fillRect(x + i, y + j, 1, 1); });
      if (p.kind === 'base') hut((i, j, edge) => { g.fillStyle = edge ? '#1c1b19' : `rgb(${OWNER[k ? 1 : 0]})`; g.fillRect(x + i, y + j, 1, 1); });
    });
  }
  mapPreview = preview;
  const projectMap = (x, y, z) => [MAP_OX + (x - y) / R2 * S, MAP_OY + ((x + y) / R2 * SIN - z * COS) * S];
  function nameFlags() { // the texts that mention this map's flags
    const stars = POINTS.filter(p => p.kind === 'victory');
    $('starnames').innerHTML = stars.map(p => `<b>${p.name}</b>`).join(', ');
    stars.forEach((p, k) => { $('stars').children[k].title = p.name; });
    canvas.setAttribute('aria-label', `위에서 비스듬히 내려다본 전장, ${chart.name}`);
  }
  function choose(m) {
    if (m === chart) return;
    const text = $('go').textContent;
    running = false; $('go').disabled = true; $('go').textContent = '전장을 불러오는 중';
    for (const input of box.querySelectorAll('input')) input.disabled = true;
    requestAnimationFrame(() => setTimeout(() => { // let the words appear first
      loadMap(m); newBattle(); picked.clear(); plan = aimed = null; fresh = true; // 'fresh' makes the start button begin a new match
      const p = project(...BASES[0], 0); cam.x = p.sx; cam.y = p.sy; hold(); nameFlags();
      $('go').disabled = false; $('go').textContent = text;
      for (const input of box.querySelectorAll('input')) { input.disabled = !!input.dataset.locked; if (input.checked) input.focus({ preventScroll: true }); }
      dispatchEvent(new Event('mapchosen'));
    }, 30));
  }
  chooseMap = choose;
  box.insertAdjacentHTML('beforeend', MAPS.map((m, k) => `${m.army && m.army !== MAPS[k - 1].army ? `<h3>${FACTIONS[m.army].name} 스토리 전장</h3>` : ''}<label><input type="radio" name="map" value="${k}"${k ? '' : ' checked'}><canvas aria-hidden="true"></canvas><b>${m.name}</b><small>${m.about}</small></label>`).join(''));
  const seen = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); preview(MAPS[[...box.querySelectorAll('canvas')].indexOf(e.target)], e.target); } }); // the pictures of the story's battlefields are drawn when somebody scrolls down to them, or the page would take twice as long to start
  const later = c => { c.width = Math.ceil(MAP_W / SMALL); c.height = Math.ceil(MAP_H / SMALL); seen.observe(c); };
  box.addEventListener('change', e => choose(MAPS[+e.target.value]));
  addEventListener('battlefieldready', () => { box.querySelectorAll('canvas').forEach((c, k) => MAPS[k].army ? later(c) : preview(MAPS[k], c)); nameFlags(); });
}
